/*
 * Laser tag in the Emporium's main tower, T5-7 (docs/emporium-plan.md Phase 9, the owner's calls, 2026-12-03: three
 * linked levels of cover and neon walls, the stairs and open shafts between them; played on foot in walk mode with a
 * laser blaster; drones that dodge and hide; a round against the clock; nothing attacks you). DOM-free (on
 * `DOM_FREE`), its randomness the seed's only (`arcadeRng`, kept on the state), tested in tests/lasertag.test.ts. The
 * arena is drawn by lasertag3d.ts (in the inside's chunk), the round run and shown by lasertag-ui.ts.
 *
 * - **The arena**: the three floors' belt round the core (the middle, `KEEP`, left clear for the lifts and the
 *   stairs), its cover `COVER` (low walls to shoot over, tall neon panels to hide behind) on each floor's plate,
 *   turned with it; the open shafts are complexplan.ts `CX_VOIDS`. Their feet, `tagFeet()`, stop you
 *   (complexinside.ts).
 * - **The drones** fly a web of points over each level (`NODES`, `EDGES`), and up and down the shafts between them.
 *   Three kinds (`KINDS`): slower ones worth less, quicker ones that dodge more and score more. Aimed at (your sight's
 *   line passing near one it can see you from), one may dodge aside (`DODGE`); seen too long, or after a dodge, it
 *   hides: off to a point you can't see from where you are, a while there, then out again.
 * - **Your blaster**: the button fires (one shot each `FIRE_GAP`), along the camera's line; the first thing it meets
 *   stops it (cover, a floor's slab but at its openings, the core). A drone tagged scores its kind's points, more in a
 *   run of tags close together (`COMBO`); it's gone a moment, then back somewhere out of your sight.
 * - **The round**: `ROUND` seconds. Nothing shoots back, and there's no health: a round only ends on the clock (or
 *   when you leave the arena: lasertag-ui.ts).
 */
import { arcadeRng } from './arcade';
import { TOWERS, towerTurn } from './complex';
import { CX_FLIGHTS, CX_VOIDS, HOLE_FROM, coreR, toLocal, toWorld, towerFloorId, towerY } from './complexplan';

const main = TOWERS.find((t) => t.id === 'main')!;

/** The arena's floors (the main tower's, 0-based: T5-7) */
export const TAG_FLOORS = [4, 5, 6];
/** The clear height under each floor's ceiling (the floor to floor less the slab) */
export const CLEAR = main.fh - 0.1;
/** A floor's walking height and turn; a point on its plate in the world, and back */
export const tagY = (i: number) => towerY(main, i);
export const tagTurn = (i: number) => towerTurn(main, i);
export const onTag = (i: number, lx: number, lz: number) => toWorld(main.cx, main.cz, tagTurn(i), lx, lz);
export const offTag = (i: number, x: number, z: number) => toLocal(main.cx, main.cz, tagTurn(i), x, z);
export const TAG_TOWER = { cx: main.cx, cz: main.cz, half: main.half, core: coreR(main) } as const;
/** The middle kept clear of cover (the core, its lift doors, the stairs and their ways on), on the plate */
export const KEEP = { x: 3.8, z: 3.2 } as const;
/** How far in from the glass you can walk (complexinside.ts `GLASS_IN`) */
const EDGE = main.half - 0.18;

/** Cover: a box on floor `floor`'s plate (`b` x0, z0, x1, z1), `h` high (a low wall to shoot over; a tall panel) */
export interface Cover {
  floor: number;
  b: [number, number, number, number];
  h: number;
}
export const LOW = 0.55;
export const TALL = CLEAR - 0.02;
const c = (floor: number, x0: number, z0: number, x1: number, z1: number, h: number): Cover => ({ floor, b: [x0, z0, x1, z1], h });
export const COVER: Cover[] = [
  // T5 (you come in here): low walls across each side, panels at the corners
  c(4, -1.4, 4.4, 1.4, 4.7, LOW),
  c(4, -4.9, 3.9, -4.3, 4.5, TALL),
  c(4, 4.3, 4.6, 4.9, 5.2, TALL),
  c(4, -1.4, -4.7, 1.4, -4.4, LOW),
  c(4, 4.3, -4.5, 4.9, -3.9, TALL),
  c(4, -4.9, -5.2, -4.3, -4.6, TALL),
  c(4, 4.7, -1.2, 5.0, 1.2, LOW),
  c(4, -5.0, -1.2, -4.7, 1.2, LOW),
  // T6 (its shafts down at the north-west and south-east corners)
  c(5, -2.8, 4.5, -0.6, 4.8, LOW),
  c(5, 1.2, 4.2, 1.8, 4.8, TALL),
  c(5, 3.6, 5.0, 5.4, 5.3, LOW),
  c(5, 0.6, -4.8, 2.8, -4.5, LOW),
  c(5, -1.8, -4.8, -1.2, -4.2, TALL),
  c(5, -5.4, -5.3, -3.6, -5.0, LOW),
  c(5, 4.6, 0.6, 5.2, 1.2, TALL),
  c(5, 4.6, -2.0, 4.9, -0.4, LOW),
  c(5, -5.2, -1.2, -4.6, -0.6, TALL),
  c(5, -4.9, 0.4, -4.6, 2.0, LOW),
  // T7 (its shafts down at the north-east and south-west)
  c(6, -1.0, 4.3, 1.0, 4.6, LOW),
  c(6, -4.9, 4.6, -4.3, 5.2, TALL),
  c(6, -1.0, -4.6, 1.0, -4.3, LOW),
  c(6, 4.3, -5.2, 4.9, -4.6, TALL),
  c(6, 4.6, -1.6, 4.9, 0.2, LOW),
  c(6, 4.8, 1.4, 5.4, 2.0, TALL),
  c(6, -4.9, -0.2, -4.6, 1.6, LOW),
  c(6, -5.4, -2.0, -4.8, -1.4, TALL),
];
/** What stands on the floors, for the walls (complexinside.ts): `b` x0, z0, x1, z1 on the plate */
export const tagFeet = () => COVER.map((q) => ({ floor: q.floor, b: q.b }));
/** The open shafts through the arena's floors (complexplan.ts `CX_VOIDS`, on their floor's plate: x0, x1, z0, z1) */
export const TAG_VOIDS = CX_VOIDS.filter((v) => v.tower === 'main' && TAG_FLOORS.includes(v.floor));
/** Where a round starts: the pad south of the core on T5, by the lift you come out of */
export const TAG_START = { floor: 4, lx: 0, lz: -3.5 };
export function tagStart() {
  const [x, z] = onTag(TAG_START.floor, TAG_START.lx, TAG_START.lz);
  return { x, z, y: tagY(TAG_START.floor) };
}

/* ---------- The world's pieces, for the shots and the sight lines ---------- */

type V3 = { x: number; y: number; z: number };
const inRect = (lx: number, lz: number, [x0, x1, z0, z1]: [number, number, number, number]) => lx > x0 && lx < x1 && lz > z0 && lz < z1;
/** Whether floor `i`'s slab is open at x, z (a shaft, or the stairs up into it) */
export function slabOpen(i: number, x: number, z: number): boolean {
  const [lx, lz] = offTag(i, x, z);
  if (TAG_VOIDS.some((v) => v.floor === i && inRect(lx, lz, v.b))) return true;
  const id = towerFloorId('main', i);
  return CX_FLIGHTS.some((f) => {
    if (f.upper !== id) return false;
    const [fx, fz] = toLocal(f.cx, f.cz, f.th, x, z);
    return inRect(fx, fz, [f.b[0] - 0.05, f.b[1] + 0.05, f.b[2] + HOLE_FROM, f.b[3]]);
  });
}
/** The slabs a shot can meet: the arena's floor, the two between its levels, its ceiling */
const SLABS = [4, 5, 6, 7];
/**
 * How far along a ray (from `o`, along the unit `d`, at most `max`) it goes before it meets the arena: cover, a
 * slab (but at its openings), the core, the glass
 */
export function rayArena(o: V3, d: V3, max: number): number {
  let best = max;
  // (the slabs: a floor's top, flat; its turn only for where its openings are)
  if (Math.abs(d.y) > 1e-6) {
    for (const i of SLABS) {
      const y = i === 7 ? tagY(7) - 0.1 : tagY(i);
      const t = (y - o.y) / d.y;
      if (t > 1e-4 && t < best) {
        const [x, z] = [o.x + d.x * t, o.z + d.z * t];
        if (i === 4 || i === 7 || !slabOpen(i, x, z)) best = t;
      }
    }
  }
  // (the core: a round column through all three)
  {
    const [px, pz] = [o.x - main.cx, o.z - main.cz];
    const a = d.x * d.x + d.z * d.z;
    if (a > 1e-9) {
      const b = px * d.x + pz * d.z;
      const cc = px * px + pz * pz - TAG_TOWER.core * TAG_TOWER.core;
      const disc = b * b - a * cc;
      if (disc >= 0) {
        const t = (-b - Math.sqrt(disc)) / a;
        if (t > 1e-4 && t < best) best = t;
      }
    }
  }
  // (the cover, and the glass: each floor's in its own turned frame)
  for (const i of TAG_FLOORS) {
    const y0 = tagY(i);
    const th = tagTurn(i);
    const [lx, lz] = toLocal(main.cx, main.cz, th, o.x, o.z);
    const [ex, ez] = toLocal(0, 0, th, d.x, d.z);
    for (const q of COVER) {
      if (q.floor !== i) continue;
      const t = slab3(lx, o.y, lz, ex, d.y, ez, q.b[0], y0, q.b[1], q.b[2], y0 + q.h, q.b[3]);
      if (t !== null && t > 1e-4 && t < best) best = t;
    }
    // (the glass: where the ray leaves the plate, if it's on this level then)
    for (const [k, e] of [
      [lx, ex],
      [lz, ez],
    ] as const) {
      if (Math.abs(e) < 1e-9) continue;
      const t = ((e > 0 ? main.half : -main.half) - k) / e;
      const y = o.y + d.y * t;
      if (t > 1e-4 && t < best && y >= y0 && y < y0 + main.fh) best = t;
    }
  }
  return best;
}
/** A ray's entry into a box (null: it misses) */
function slab3(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): number | null {
  let t0 = -Infinity;
  let t1 = Infinity;
  for (const [o, d, a, b] of [
    [ox, dx, x0, x1],
    [oy, dy, y0, y1],
    [oz, dz, z0, z1],
  ]) {
    if (Math.abs(d) < 1e-12) {
      if (o <= a || o >= b) return null;
      continue;
    }
    const [ta, tb] = [(a - o) / d, (b - o) / d];
    t0 = Math.max(t0, Math.min(ta, tb));
    t1 = Math.min(t1, Math.max(ta, tb));
  }
  return t1 >= t0 && t1 > 0 ? Math.max(t0, 0) : null;
}
/** Whether b's in sight from a (nothing of the arena between them) */
export function sees(a: V3, b: V3): boolean {
  const [dx, dy, dz] = [b.x - a.x, b.y - a.y, b.z - a.z];
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-6) return true;
  return rayArena(a, { x: dx / len, y: dy / len, z: dz / len }, len) >= len - 1e-3;
}

/* ---------- The drones' web ---------- */

/** How high over its floor a drone hovers at a point */
export const HOVER = 0.85;
/** A point of the web: its level, where it is in the world */
export interface Node {
  level: number;
  x: number;
  y: number;
  z: number;
}
const NODE_STEP = 0.95;
/** Clear of tall cover by this, low cover flown over */
const NODE_CLEAR = 0.32;
function buildNodes(): Node[] {
  const out: Node[] = [];
  for (const i of TAG_FLOORS) {
    const n = Math.floor((2 * EDGE - 0.8) / NODE_STEP);
    for (let a = 0; a <= n; a++)
      for (let b = 0; b <= n; b++) {
        const [lx, lz] = [-EDGE + 0.4 + a * NODE_STEP, -EDGE + 0.4 + b * NODE_STEP];
        if (Math.abs(lx) < KEEP.x - 0.2 && Math.abs(lz) < KEEP.z - 0.2) continue;
        if (Math.hypot(lx, lz) < TAG_TOWER.core + 0.6) continue;
        if (COVER.some((q) => q.floor === i && q.h > LOW && lx > q.b[0] - NODE_CLEAR && lx < q.b[2] + NODE_CLEAR && lz > q.b[1] - NODE_CLEAR && lz < q.b[3] + NODE_CLEAR)) continue;
        const [x, z] = onTag(i, lx, lz);
        out.push({ level: i, x, y: tagY(i) + HOVER, z });
      }
    // (and over each shaft down from this level and up into it: the ways between levels)
    for (const v of TAG_VOIDS) {
      if (v.floor !== i) continue;
      const [x, z] = onTag(i, (v.b[0] + v.b[1]) / 2, (v.b[2] + v.b[3]) / 2);
      out.push({ level: i, x, y: tagY(i) + HOVER, z });
      out.push({ level: i - 1, x, y: tagY(i - 1) + HOVER, z });
    }
  }
  return out;
}
export const NODES: Node[] = buildNodes();
/** Which points each flies on to (along its level, clear of the arena between; up or down a shaft) */
export const EDGES: number[][] = NODES.map((a, i) =>
  NODES.flatMap((b, j) => {
    if (i === j) return [];
    if (a.level === b.level) return Math.hypot(a.x - b.x, a.z - b.z) < NODE_STEP * 1.5 && sees(a, b) ? [j] : [];
    return Math.abs(a.level - b.level) === 1 && Math.hypot(a.x - b.x, a.z - b.z) < 0.05 ? [j] : [];
  }),
);

/* ---------- The round ---------- */

/** The round's length, the blaster's rate */
export const ROUND = 60;
export const FIRE_GAP = 0.22;
/** How far a shot goes; a drone's size to a shot (wider with touch's help) */
export const RANGE = 16;
export const DRONE_R = 0.2;
export const ASSIST_R = 0.36;
/** How many drones are up at once; how long a tagged one is gone */
export const LIVE = 6;
export const RESPAWN = 1.4;
/** A run of tags each within `gap` of the last: each worth `step` more, up to `max` times */
export const COMBO = { gap: 3.5, step: 0.25, max: 2 };
/** A dodge: how near your sight's line must pass, how fast it goes aside, for how long, and the wait before another */
export const DODGE = { near: 0.55, speed: 3.2, time: 0.28, wait: 1.1, far: 0.7 };
/** Seen this long it goes to hide; it stays hidden this long */
export const EXPOSED = 2.6;
export const HIDDEN: [number, number] = [0.9, 2.2];
/** The kinds: how fast each flies, how likely it dodges, its points, and when in the round it comes */
export const KINDS = {
  drifter: { speed: 0.9, dodge: 0.25, points: 100, from: 0, colour: '#00eaff' },
  darter: { speed: 1.5, dodge: 0.55, points: 150, from: 0, colour: '#ff2bd6' },
  ace: { speed: 2.2, dodge: 0.85, points: 250, from: 20, colour: '#ffd36a' },
} as const;
export type Kind = keyof typeof KINDS;

export interface Drone {
  id: number;
  kind: Kind;
  /** Where it is: on its way from point `from` to `to`, `f` of the way */
  from: number;
  to: number;
  f: number;
  /** Pushed aside by a dodge (it eases back), and the dodge's push */
  off: { x: number; z: number };
  push: { x: number; z: number; t: number };
  x: number;
  y: number;
  z: number;
  mode: 'fly' | 'hide' | 'down';
  /** Time seen, the time left hidden or down, the wait before it can dodge again */
  seen: number;
  wait: number;
  dodgeIn: number;
  /** Its way to a hiding point, when it's going to hide */
  path: number[];
}
export interface TagInput {
  /** The sight's line: from the camera, along its look (unit) */
  origin: V3;
  dir: V3;
  /** The button held, and touch's help with the aim */
  fire: boolean;
  assist?: boolean;
}
export type TagEvent = { k: 'shot'; to: V3; hit: number | null } | { k: 'tag'; id: number; points: number; combo: number } | { k: 'dodge'; id: number } | { k: 'back'; id: number };
export interface TagState {
  rng: () => number;
  t: number;
  phase: 'play' | 'done';
  drones: Drone[];
  score: number;
  tags: number;
  shots: number;
  combo: number;
  lastTag: number;
  cool: number;
  nextId: number;
  /** This step's happenings, for the drawing and the sound */
  ev: TagEvent[];
  hud: string;
}

export function create(seed: number): TagState {
  const s: TagState = { rng: arcadeRng(seed), t: 0, phase: 'play', drones: [], score: 0, tags: 0, shots: 0, combo: 0, lastTag: -99, cool: 0, nextId: 0, ev: [], hud: '' };
  for (let k = 0; k < LIVE; k++) s.drones.push(spawn(s, null, k));
  hudOf(s);
  return s;
}
/** A kind for a new drone: drifters and darters, aces once the round's on a while */
function kindFor(s: TagState, k: number): Kind {
  if (s.t >= KINDS.ace.from && s.rng() < 0.3) return 'ace';
  return k % 2 === 0 || s.rng() < 0.4 ? 'darter' : 'drifter';
}
/** A new drone, at a point away from `eye` and out of its sight (any point at the start) */
function spawn(s: TagState, eye: V3 | null, k: number): Drone {
  let n = Math.floor(s.rng() * NODES.length);
  if (eye) {
    for (let tries = 0; tries < 40; tries++) {
      const c2 = Math.floor(s.rng() * NODES.length);
      const p = NODES[c2];
      if (EDGES[c2].length && Math.hypot(p.x - eye.x, p.y - eye.y, p.z - eye.z) > 3 && !sees(eye, p)) {
        n = c2;
        break;
      }
    }
  }
  while (!EDGES[n].length) n = (n + 1) % NODES.length;
  const p = NODES[n];
  return { id: s.nextId++, kind: kindFor(s, k), from: n, to: n, f: 1, off: { x: 0, z: 0 }, push: { x: 0, z: 0, t: 0 }, x: p.x, y: p.y, z: p.z, mode: 'fly', seen: 0, wait: 0, dodgeIn: 0, path: [] };
}
/** The way to the nearest point out of `eye`'s sight from `n`, a few hops at most (empty: none near) */
function hideWay(n: number, eye: V3): number[] {
  const prev = new Map<number, number>([[n, -1]]);
  let front = [n];
  for (let hop = 0; hop < 6 && front.length; hop++) {
    const next: number[] = [];
    for (const a of front)
      for (const b of EDGES[a]) {
        if (prev.has(b)) continue;
        prev.set(b, a);
        if (!sees(eye, NODES[b])) {
          const way = [b];
          for (let q = a; q !== n && q !== -1; q = prev.get(q)!) way.unshift(q);
          return way;
        }
        next.push(b);
      }
    front = next;
  }
  return [];
}

function hudOf(s: TagState) {
  const left = Math.max(0, Math.ceil(ROUND - s.t));
  s.hud = s.phase === 'done' ? `Time · ${s.tags} tagged` : `${left}s · ${s.tags} tagged${s.combo > 1 ? ` · ×${(1 + COMBO.step * (s.combo - 1)).toFixed(2).replace(/0$/, '')}` : ''}`;
}

/** A step of `dt` seconds with your input (`eye` where the camera is: the drones hide from it) */
export function step(s: TagState, dt: number, input: TagInput): void {
  s.ev = [];
  if (!(dt > 0)) return;
  dt = Math.min(dt, 0.1);
  if (s.phase === 'done') return;
  s.t += dt;
  const eye = input.origin;
  // The drones
  for (let k = 0; k < s.drones.length; k++) {
    const d = s.drones[k];
    if (d.mode === 'down') {
      d.wait -= dt;
      if (d.wait <= 0) {
        s.drones[k] = spawn(s, eye, k);
        s.ev.push({ k: 'back', id: s.drones[k].id });
      }
      continue;
    }
    const kd = KINDS[d.kind];
    // (along its way: on to the next point once there)
    const a = NODES[d.from];
    const b = NODES[d.to];
    const len = Math.max(0.05, Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z));
    if (d.mode === 'hide' && d.f >= 1 && !d.path.length) {
      d.wait -= dt;
      if (d.wait <= 0) (d.mode = 'fly'), (d.seen = 0);
    } else d.f += (kd.speed * dt) / len;
    if (d.f >= 1) {
      d.f = d.mode === 'hide' && !d.path.length ? 1 : 0;
      if (d.f === 0) {
        const prev = d.from;
        d.from = d.to;
        if (d.path.length) d.to = d.path.shift()!;
        else {
          // (roaming: on to a point it hasn't just come from, if there is one)
          const opts = EDGES[d.from];
          const fresh = opts.filter((o) => o !== prev);
          const pick = fresh.length ? fresh : opts;
          d.to = pick[Math.floor(s.rng() * pick.length)];
        }
      }
    }
    // (a dodge's push, and easing back onto its line)
    if (d.push.t > 0) {
      d.off.x += d.push.x * dt;
      d.off.z += d.push.z * dt;
      d.push.t -= dt;
    } else {
      const ease = Math.exp(-2.5 * dt);
      d.off.x *= ease;
      d.off.z *= ease;
    }
    const o = Math.hypot(d.off.x, d.off.z);
    if (o > DODGE.far) (d.off.x *= DODGE.far / o), (d.off.z *= DODGE.far / o);
    const p = NODES[d.from];
    const q = NODES[d.to];
    const f = Math.min(1, d.f);
    d.x = p.x + (q.x - p.x) * f + d.off.x;
    d.y = p.y + (q.y - p.y) * f + Math.sin((s.t + d.id) * 2.1) * 0.05;
    d.z = p.z + (q.z - p.z) * f + d.off.z;
    // Seen: too long, and it goes to hide
    const inSight = sees(eye, d);
    d.seen = inSight ? d.seen + dt : Math.max(0, d.seen - dt);
    d.dodgeIn -= dt;
    if (d.mode === 'fly' && inSight) {
      // (your sight's line passing near: it may dodge aside, across the line)
      const [rx, ry, rz] = [d.x - eye.x, d.y - eye.y, d.z - eye.z];
      const along = rx * input.dir.x + ry * input.dir.y + rz * input.dir.z;
      if (along > 0 && d.dodgeIn <= 0) {
        const [cx, cy, cz] = [rx - input.dir.x * along, ry - input.dir.y * along, rz - input.dir.z * along];
        if (Math.hypot(cx, cy, cz) < DODGE.near) {
          d.dodgeIn = DODGE.wait;
          if (s.rng() < kd.dodge) {
            // (sideways to the line, on the floor's plane, away from it, or either way if it's dead on)
            let [sx, sz] = [-input.dir.z, input.dir.x];
            const n = Math.hypot(sx, sz) || 1;
            [sx, sz] = [sx / n, sz / n];
            const side = cx * sx + cz * sz;
            const sign = Math.abs(side) > 0.02 ? Math.sign(side) : s.rng() < 0.5 ? -1 : 1;
            d.push = { x: sx * sign * DODGE.speed, z: sz * sign * DODGE.speed, t: DODGE.time };
            s.ev.push({ k: 'dodge', id: d.id });
            d.seen = EXPOSED;
          }
        }
      }
      if (d.seen >= EXPOSED) {
        const way = hideWay(d.to, eye);
        if (way.length) {
          d.mode = 'hide';
          d.path = way;
          d.wait = HIDDEN[0] + s.rng() * (HIDDEN[1] - HIDDEN[0]);
        }
        d.seen = 0;
      }
    }
  }
  // Your blaster
  s.cool -= dt;
  if (input.fire && s.cool <= 0) {
    s.cool = FIRE_GAP;
    s.shots++;
    const reach = rayArena(input.origin, input.dir, RANGE);
    const r = input.assist ? ASSIST_R : DRONE_R;
    let hit: Drone | null = null;
    let hitT = reach;
    for (const d of s.drones) {
      if (d.mode === 'down') continue;
      const [rx, ry, rz] = [d.x - eye.x, d.y - eye.y, d.z - eye.z];
      const along = rx * input.dir.x + ry * input.dir.y + rz * input.dir.z;
      if (along <= 0 || along >= hitT) continue;
      if (Math.hypot(rx - input.dir.x * along, ry - input.dir.y * along, rz - input.dir.z * along) < r) {
        hit = d;
        hitT = along;
      }
    }
    const to = { x: eye.x + input.dir.x * hitT, y: eye.y + input.dir.y * hitT, z: eye.z + input.dir.z * hitT };
    s.ev.push({ k: 'shot', to, hit: hit?.id ?? null });
    if (hit) {
      s.combo = s.t - s.lastTag <= COMBO.gap ? s.combo + 1 : 1;
      s.lastTag = s.t;
      const mult = Math.min(COMBO.max, 1 + COMBO.step * (s.combo - 1));
      const points = Math.round(KINDS[hit.kind].points * mult);
      s.score += points;
      s.tags++;
      s.ev.push({ k: 'tag', id: hit.id, points, combo: s.combo });
      hit.mode = 'down';
      hit.wait = RESPAWN;
    }
  }
  if (s.t - s.lastTag > COMBO.gap) s.combo = 0;
  if (s.t >= ROUND) s.phase = 'done';
  hudOf(s);
}
export const score = (s: TagState) => s.score;
export const over = (s: TagState) => s.phase === 'done';
