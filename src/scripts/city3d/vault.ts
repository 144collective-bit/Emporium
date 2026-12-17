/*
 * Over low things (animation Phase 5, DOM-free, tested in tests/vault.test.ts;
 * the owner's calls: low things only, over and down, never standing on top):
 * Jump at something low straight ahead and Degen goes over it to the far
 * side, a vault for what's waist-high, a climb (hands on the top, pulled up,
 * over and down) for what's up to about head height.
 *
 * - `LOW_THINGS`: what can be gone over, from the data that knows their real
 *   heights (the solids' boxes elsewhere are rough, for the camera): The
 *   Trenches' jersey barriers, the yards' concrete kerbs and the dumpsters,
 *   Westlake Park's walls, hedges, beds and planters, downtown's alley
 *   crates, pallets and bins, and the hedges and low walls along the
 *   blocks' edges onto open land (verges.ts). Never a building, a car, a kiosk or a stall.
 * - `overAhead()`: the nearest low thing straight ahead within reach, thin
 *   enough to go over, and where he'd land (walk.ts checks the way and the
 *   landing are clear).
 * - `overAt()`: where he is a share `u` of the way over (along, and up off
 *   the ground), and `overPose()` the keyed pose there: knees tucked, leant
 *   over it, his hands planted on its top by the arm IK.
 * - **High walls** (docs/climb-plan.md Phase 1): a wall marked to climb
 *   (climbable.ts: Degen's compound's, the police yard's, the Armoury's
 *   blast walls, the mansions', Sunridge's perimeter and block walls) taller
 *   than that, up to `OVER.wall` (twice his height and a little: the
 *   compound's from the road outside it), is the kind `wall`: come at squarely
 *   whatever way he ran at it, and climbed in stages (wallclimb.ts), which
 *   `overAt()` and `overPose()` hand on to. Never the city's wall, the air
 *   base's, a building, a car or anything not marked.
 * - **Fences** (Phase 2): marked `fence`, up to `OVER.fence`, the same
 *   climb with its face gone up and down hand over hand where the top's out
 *   of a jump's reach. A marked **run** (climbable.ts: the line a wall or
 *   fence stands on, and its real thickness) is gone over by its line, not
 *   its boxes: slanted runs, chains of small boxes, a box wider than its
 *   fence.
 */
import * as THREE from 'three';
import type { Box } from './solids';
import { ALLEY_PROPS } from './downtown';
import { VERGE_SOLIDS } from './verges';
import { BARRIERS, DUMPSTER, DUMPSTERS, JERSEY, barrierRect } from './grit';
import { GARDEN_LOW } from './gardens';
import { EDGES, edgeSolid } from './streetwall';
import { type Pose, reachArm, torsoFrame } from './skeleton';
import { type ClimbKind, climbKind, climbRun, tagClimb, tagSegs } from './climbable';
import { COMPOUND_WALLS } from './home';
import { POLICE_YARD_WALLS } from './civic';
import { ARMOURY_WALLS } from './solids';
import { MANSION_WALLS } from './mansions';
import { SUN_WALLS } from './sunridge';
import { FENCE_RUNS as LOT9_RUNS, FENCE_T as LOT9_T, fenceBoxes as lot9Boxes } from './lot9';
import { COURT_FENCE_RUNS } from './southyard';
import { COMMONS_FENCES } from './commons';
import { THE_BLOCK, blockFence } from './projects';
import { FENCE_SOLIDS as AIRPORT_FENCE } from './airfield';
import { BUND_WALLS } from './docksport';
import { wallAt, wallPlan, wallPose, type WallHold } from './wallclimb';

export const LOW_THINGS: Box[] = [
  ...BARRIERS.map((j): Box => [...barrierRect(j), JERSEY.h]),
  ...DUMPSTERS.map((d): Box => [...d.rect, DUMPSTER.h]),
  ...EDGES.map((e) => edgeSolid(e) as Box),
  ...GARDEN_LOW,
  ...ALLEY_PROPS.map((p): Box => [...p.box, p.h]),
  // (the hedges and low walls along the blocks' edges onto open land, verges.ts)
  ...VERGE_SOLIDS,
];
const key = (b: Box) => `${b[0].toFixed(3)},${b[1].toFixed(3)},${b[2].toFixed(3)},${b[3].toFixed(3)}`;
const LOW_KEYS = new Set(LOW_THINGS.map(key));
/** Whether a solid's box is one of the low things (matched by its plan's numbers: the grids hold their own copies, and a box on the south's rolling ground has its top lifted) */
export const isLow = (b: Box) => LOW_KEYS.has(key(b));

/** The city's own walls to climb (the lazy districts mark theirs as they load: climbable.ts) */
export const HIGH_WALLS: Box[] = [...COMPOUND_WALLS, ...POLICE_YARD_WALLS, ...ARMOURY_WALLS, ...MANSION_WALLS, ...SUN_WALLS];
tagClimb(HIGH_WALLS, 'wall');
/** ...and low walls the list above misses (Phase 3), gone over by their height: the Docks' fuel bund (the lazy districts mark theirs: the churchyard's wall, the front walls, the pub's and the High Road's, Crestmont's gateway wings) */
export const LOW_WALLS: Box[] = [...BUND_WALLS];
tagClimb(LOW_WALLS, 'wall');
/**
 * ...and its fences (Phase 2): Lot 9's chain-link and Endswood's ball court's by their runs (they slant; the old kart
 * park's went with the park, docs/kart-harbour-plan.md Phase 8, and Riverside Raceway's is marked as its venue's solids join the city's, index.ts), the Commons' cage and half-courts, The Block's court and the airport's
 */
export const HIGH_FENCES: Box[] = [...COMMONS_FENCES.map((f) => f as Box), ...blockFence().map((f): Box => [...f, THE_BLOCK.fenceH]), ...AIRPORT_FENCE.map((f) => f as Box)];
tagClimb(HIGH_FENCES, 'fence');
export const FENCE_RUNS = [...LOT9_RUNS.map((r) => ({ kind: 'fence' as const, a: r[0], b: r[1], t: LOT9_T, boxes: lot9Boxes(r) })), ...COURT_FENCE_RUNS];
tagSegs(FENCE_RUNS);
/** Whether a solid's box is a wall or a fence marked to climb */
export const isWall = (b: Box) => climbKind(b) !== null;

/**
 * The rules: how far ahead a low thing can be (from his middle to its near
 * face, tiles), how high over his ground it must be to need going over
 * (`min`), the highest he vaults (`vault`) and climbs (`climb`), how thick
 * it can be along the way (`deep`), how square on he must come at it (the
 * cosine against its face, `square`), how far past it he lands (from its far
 * face to his middle), and how long each takes: a vault `vaultT` seconds
 * (plus `perTile` a tile of thickness), a climb `climbT`; a landing at most
 * `drop` lower or higher than where he set off; his feet (the figure's
 * root) go over its top by `clear` (a vault's, a climb's: below it, his
 * knees tucked lift his feet over it). A wall marked to climb: the highest
 * (`wall`) and thickest (`wallDeep`) he goes over, how much room on its top
 * either side of him his hands need (`wallWide`), how far over the ground
 * he lands on its top must be (`wallFar`: a wall from that side too) and
 * how much lower than where he set off that ground may be (`wallDrop`); a
 * fence marked to climb the same, up to `fence` high
 */
export const OVER = { reach: 0.66, min: 0.19, vault: 0.58, climb: 0.97, deep: 1.0, square: 0.55, land: 0.33, vaultT: 0.55, climbT: 1.05, perTile: 0.2, drop: 0.35, clear: [-0.2, -0.155], wall: 2.0, wallDeep: 0.55, wallWide: 0.2, wallFar: 0.6, wallDrop: 0.45, fence: 2.7 };

/** How far round a marked run's box still counts as it (a chain of small boxes along a fence has gaps between them) */
const RUN_PAD = 0.06;

export type OverKind = 'vault' | 'climb' | 'wall' | 'fence';
/** Whether a way over is a climb in stages (wallclimb.ts): a high wall's or a fence's */
export const staged = (o: { kind: OverKind } | null | undefined): boolean => !!o && (o.kind === 'wall' || o.kind === 'fence');
export interface Over {
  kind: OverKind;
  box: Box;
  /** The way he goes (yaw), from where to where on the ground (world) */
  dir: number;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  /** How far along the way the thing's near and far faces are (tiles from the start) */
  near: number;
  far: number;
  /** Its top (world) and how high that is over his ground */
  top: number;
  h: number;
  /** Seconds it takes */
  dur: number;
  /** The ground where he set off and where he lands (`overLand()` sets the landing's), and how far along the way that is */
  g0: number;
  g1: number;
  len: number;
  /** A wall's: the way he was going when he came at it (he turns square to it as he runs in) */
  from?: number;
  /** A fence's: held and stood in anywhere up its faces (wallclimb.ts) */
  mesh?: boolean;
}

/**
 * The low thing to go over straight ahead of (x, z) going `dir`, his ground
 * `ground` there: the nearest in reach, high enough to need it, low enough
 * to go over, thin enough, come at squarely; among `boxes` (the solids near
 * him), only low things count, and nothing else may stand in front of it
 */
export function overAhead(x: number, z: number, dir: number, ground: number, boxes: Box[], radius: number, low: (b: Box) => boolean = isLow, high: (b: Box) => ClimbKind | null = climbKind): Over | null {
  const dx = Math.sin(dir);
  const dz = Math.cos(dir);
  let best: Over | null = null;
  let nearest = Infinity;
  for (const b of boxes) {
    const tall = high(b);
    // (a piece of a marked run: it's the line it stands on he goes over, not the piece's box; a chain of small boxes has gaps the way mustn't slip through)
    const run = tall ? climbRun(b) : null;
    const pad = run ? RUN_PAD : 0;
    // (the ray along the way through the box: where it goes in and out)
    let t0 = -Infinity;
    let t1 = Infinity;
    let nx = 0;
    let nz = 0;
    let miss = false;
    for (const [o, d, lo, hi, ax] of [
      [x, dx, b[0] - pad, b[2] + pad, 0],
      [z, dz, b[1] - pad, b[3] + pad, 1],
    ] as const) {
      if (Math.abs(d) < 1e-9) {
        if (o < lo || o > hi) miss = true;
        continue;
      }
      let a = (lo - o) / d;
      let c = (hi - o) / d;
      if (a > c) [a, c] = [c, a];
      if (a > t0) {
        t0 = a;
        nx = ax === 0 ? -Math.sign(d) : 0;
        nz = ax === 1 ? -Math.sign(d) : 0;
      }
      t1 = Math.min(t1, c);
    }
    if (miss || t0 > t1 || t1 < 0 || t0 > OVER.reach + radius || t0 < -radius) continue;
    if (t0 >= nearest) continue;
    nearest = t0;
    // (a low wall's solid may be under its real top: its coping, its railings, the hedge behind it)
    const top = b[4] + (run?.rise ?? 0);
    const h = top - ground;
    let deep: number | null = null;
    if (run) {
      const len = Math.hypot(run.b[0] - run.a[0], run.b[1] - run.a[1]);
      const tx = (run.b[0] - run.a[0]) / len;
      const tz = (run.b[1] - run.a[1]) / len;
      let side = -(x - run.a[0]) * tz + (z - run.a[1]) * tx;
      [nx, nz] = side < 0 ? [tz, -tx] : [-tz, tx];
      side = Math.abs(side);
      const c = -(nx * dx + nz * dz);
      // (where the way crosses its middle, along it: past its end is only the last piece's corner)
      const u = c > 1e-6 ? (x + (dx * side) / c - run.a[0]) * tx + (z + (dz * side) / c - run.a[1]) * tz : -1;
      if (u < -0.1 || u > len + 0.1) {
        best = null;
        continue;
      }
      t0 = (side - run.t / 2) / c;
      t1 = (side + run.t / 2) / c;
      deep = run.t;
    }
    // (something else in front of it, or the nearest thing isn't one to go over: nothing)
    const cos = -(nx * dx + nz * dz);
    if ((!low(b) && !tall) || h < OVER.min || cos < OVER.square) {
      best = null;
      continue;
    }
    if (h > OVER.climb) {
      // A wall or a fence to climb: square on to it from where he stands, its top wide enough there for his hands
      best = tall && h <= (tall === 'fence' ? OVER.fence : OVER.wall) ? wallAhead(tall, x, z, dir, ground, b, top, t0 * cos, nx, nz, deep ?? (nx !== 0 ? b[2] - b[0] : b[3] - b[1]), radius, boxes, high) : null;
      continue;
    }
    if (t1 - t0 > OVER.deep) {
      best = null;
      continue;
    }
    const kind: OverKind = h <= OVER.vault ? 'vault' : 'climb';
    const end = t1 + OVER.land + radius;
    best = {
      kind,
      box: b,
      dir,
      x0: x,
      z0: z,
      x1: x + dx * end,
      z1: z + dz * end,
      near: Math.max(0, t0),
      far: t1,
      top,
      h,
      dur: kind === 'vault' ? OVER.vaultT + OVER.perTile * end : OVER.climbT + OVER.perTile * Math.max(0, end - 1.5),
      g0: ground,
      g1: ground,
      len: end,
    };
  }
  return best;
}

/**
 * The climb over wall `b` from (x, z), its face `gap` away along its normal
 * (`nx`, `nz`, pointing back at him): straight through it, to the far side;
 * nothing if it's too thick, or its top stops within a hand's width of him
 * either side (unless another marked wall as high carries on there)
 */
function wallAhead(kind: ClimbKind, x: number, z: number, from: number, ground: number, b: Box, top: number, gap: number, nx: number, nz: number, deep: number, radius: number, boxes: Box[], high: (b: Box) => ClimbKind | null): Over | null {
  if (deep > OVER.wallDeep) return null;
  const near = Math.max(0, gap);
  const mid = near + deep / 2;
  // (along its top either side of where he goes over)
  for (const side of [-1, 1]) {
    const px = x - nx * mid + nz * side * OVER.wallWide;
    const pz = z - nz * mid - nx * side * OVER.wallWide;
    if (
      !boxes.some((w) => {
        if (!high(w) || Math.abs(w[4] - b[4]) > 0.06) return false;
        const pad = climbRun(w) ? RUN_PAD : 0;
        return px >= w[0] - pad && px <= w[2] + pad && pz >= w[1] - pad && pz <= w[3] + pad;
      })
    )
      return null;
  }
  const end = near + deep + OVER.land + radius;
  const o: Over = { kind, mesh: kind === 'fence', box: b, dir: Math.atan2(-nx, -nz), x0: x, z0: z, x1: x - nx * end, z1: z - nz * end, near, far: near + deep, top, h: top - ground, dur: 0, g0: ground, g1: ground, len: end, from };
  o.dur = wallPlan(o).dur;
  return o;
}

/**
 * The ground he'd land on is `g1`: whether he can (near his own ground for
 * a vault or a climb; for a wall, its top still a wall from that side and
 * the drop from his hands not too far), the wall's time worked out for it
 */
export function overLand(o: Over, g1: number): boolean {
  o.g1 = g1;
  if (!staged(o)) return Math.abs(g1 - o.g0) <= OVER.drop;
  if (o.top - g1 < OVER.wallFar || o.g0 - g1 > OVER.wallDrop) return false;
  o.dur = wallPlan(o).dur;
  return true;
}

const ease = (u: number) => u * u * (3 - 2 * u);
/** How far over he is at share `u`, as (along the way 0..1, the tuck 0..1, the hands down 0..1) */
function phases(o: Over, u: number) {
  if (o.kind === 'vault') {
    // Steady along; tucked and the hands on it over the middle
    const along = u * 0.85 + ease(u) * 0.15;
    const tuck = THREE.MathUtils.smoothstep(u, 0.03, 0.22) * (1 - THREE.MathUtils.smoothstep(u, 0.62, 0.88));
    const hands = THREE.MathUtils.smoothstep(u, 0.12, 0.25) * (1 - THREE.MathUtils.smoothstep(u, 0.55, 0.7));
    return { along, tuck, hands };
  }
  // A climb: up the near face slowly, over the top quickly, down the far side
  const atWall = Math.max(0, o.near - 0.28) / Math.max(1e-3, Math.hypot(o.x1 - o.x0, o.z1 - o.z0));
  const along = u < 0.45 ? atWall * ease(u / 0.45) : atWall + (1 - atWall) * ease((u - 0.45) / 0.55);
  const tuck = THREE.MathUtils.smoothstep(u, 0.2, 0.5) * (1 - THREE.MathUtils.smoothstep(u, 0.72, 0.95));
  const hands = THREE.MathUtils.smoothstep(u, 0.05, 0.22) * (1 - THREE.MathUtils.smoothstep(u, 0.45, 0.58));
  return { along, tuck, hands };
}

/**
 * Where he is a share `u` (0..1) of the way over: on the ground along the
 * way (world x, z) and how high off the ground under the start and the
 * landing (`g0`, `g1`) his feet are: clear of the top while he's over it
 */
export function overAt(o: Over, u: number, g0: number, g1: number): { x: number; z: number; y: number; face: number } {
  if (staged(o)) return wallAt(o, u * o.dur);
  const { along } = phases(o, u);
  const len = Math.hypot(o.x1 - o.x0, o.z1 - o.z0);
  const s = along * len;
  const base = g0 + (g1 - g0) * along;
  // (his feet over the top while he's across it, eased up to it and down from it)
  // (up from where he sets off at the earliest, down by the landing)
  // (a vault's legs come up early, out in front: up earlier)
  const lo = Math.max(0, o.near - 0.8);
  const over = THREE.MathUtils.smoothstep(s, lo, Math.max(lo + 0.1, o.near - (o.kind === 'vault' ? 0.42 : 0.25))) * (1 - THREE.MathUtils.smoothstep(s, o.far + 0.05, Math.max(o.far + 0.15, len)));
  const clear = o.kind === 'vault' ? OVER.clear[0] : OVER.clear[1];
  const up = Math.max(0, o.top + clear - base) * over;
  return { x: o.x0 + (o.x1 - o.x0) * along, z: o.z0 + (o.z1 - o.z0) * along, y: base + up, face: o.dir };
}

const mRoot = new THREE.Matrix4();
const mTorso = new THREE.Matrix4();
const vHand = new THREE.Vector3();
const qYaw = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);
/**
 * The keyed pose a share `u` of the way over, `a` 0..1 of it over whatever
 * pose is set: the knees tucked up, leant into it, his hands planted on its
 * top either side of the way (the arm IK, from where his figure stands: `x`,
 * `y`, `z`, facing `face` at `scale`), then the arms out for the landing
 */
export function overPose(p: Pose, o: Over, u: number, a: number, x: number, y: number, z: number, face: number, scale: number): WallHold | null | void {
  if (a <= 0) return;
  if (staged(o)) return wallPose(p, o, u * o.dur, a, x, y, z, face, scale);
  const { tuck, hands } = phases(o, u);
  const k = tuck * a;
  const climb = o.kind === 'climb';
  // (a vault swings the tucked legs out to his right, past the hand planted on his left: a speed vault)
  for (const [i, l] of p.legs.entries()) {
    l.fwd += ((climb ? 1.5 : 1.5) - l.fwd) * k;
    l.bend += ((climb ? 2.1 : 1.0) - l.bend) * k;
    l.out += ((climb ? 0.12 : i === 0 ? 0.45 : -0.1) - l.out) * k;
    l.foot = (l.foot ?? 0) * (1 - k) - 0.2 * k;
    l.toe = (l.toe ?? 0) * (1 - k);
    l.footYaw = (l.footYaw ?? 0) * (1 - k);
    l.footRoll = (l.footRoll ?? 0) * (1 - k);
  }
  p.lean += ((climb ? 0.55 : 0.8) - p.lean) * Math.max(k, hands * a);
  p.bob *= 1 - a;
  p.twist += ((climb ? 0 : -0.25) * k - p.twist) * a;
  p.side += ((climb ? 0 : -0.3) * k - p.side) * a;
  p.sway = (p.sway ?? 0) * (1 - a);
  p.turn = (p.turn ?? 0) * (1 - a) + (climb ? 0 : 0.45) * k;
  p.headPitch += (0.25 - p.headPitch) * hands * a;
  // Out for balance, before and after (a vault's free right arm all the way)
  for (const [i, l] of p.arms.entries()) {
    const out = (climb || i === 1 ? 1 - hands : 1) * Math.max(k, 0.3 * a);
    l.fwd += (0.5 - l.fwd) * out;
    l.out += ((i ? 0.7 : 0.7) - l.out) * out;
    l.bend += (0.5 - l.bend) * out;
  }
  if (hands * a < 0.02) return;
  // The hands on its top, either side of the way, just past the near face (world), into the torso frame
  mRoot.compose(new THREE.Vector3(x, y, z), qYaw.setFromAxisAngle(UP, face), new THREE.Vector3(scale, scale, scale)).invert();
  torsoFrame(p, mTorso);
  mTorso.invert();
  const dx = Math.sin(o.dir);
  const dz = Math.cos(o.dir);
  const at = o.near + 0.12;
  for (const i of climb ? ([0, 1] as const) : ([1] as const)) {
    // (arms[0] is the rig's -x arm: his right when he faces +z; a vault plants only his left)
    const side = i === 0 ? -1 : 1;
    const wx = o.x0 + dx * at + dz * side * 0.16;
    const wz = o.z0 + dz * at - dx * side * 0.16;
    vHand.set(wx, o.top + 0.03, wz).applyMatrix4(mRoot).applyMatrix4(mTorso);
    const before = { ...p.arms[i] };
    reachArm(p, i, vHand);
    // (blended in as the hands come down)
    const w = hands * a;
    const l = p.arms[i];
    l.fwd = before.fwd + (l.fwd - before.fwd) * w;
    l.out = before.out + (l.out - before.out) * w;
    l.bend = before.bend + (l.bend - before.bend) * w;
    l.twist = (before.twist ?? 0) + ((l.twist ?? 0) - (before.twist ?? 0)) * w;
  }
}
