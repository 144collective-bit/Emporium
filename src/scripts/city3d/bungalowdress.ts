/*
 * The bungalow quarter done up (docs/bungalows-plan.md, the owner's ask, 2026-12-08: "do up the bungalows' streets:
 * drives, porches, gardens, a bit of life"): each bungalow's own choices, seeded by its id (`bungalow-3`) so they're the
 * same every time, its front laid as its wall's gaps say, what's about solid, and its people. DOM-free, drawing-only but
 * for the solids and the people (council3d.ts draws it, in the estate's lazy chunk; the solids are joined and the people
 * added there, on the main thread), tested in tests/bungalowdress.test.ts.
 *
 * - The drive and the path where the front wall is gapped for them (villageplots.ts `gapsOf()`): the drive in front of
 *   the garage, the path in by the porch and along to the step (they were drawn mirrored, off the gaps, before).
 * - The drive's surface (concrete, tarmac, block paving or two strips), the front garden's (a lawn with a border along
 *   the wall, a rockery, gravel or paved), a small tree, a conifer or a bird bath in a corner of some.
 * - The lived-in look: curtains, nets or blinds; pots by the door, a hanging basket on a bracket, milk on the step, a
 *   gnome, a satellite dish.
 * - At the back: a bench against the back wall or a table and chairs on the patio, a barbecue, a greenhouse where
 *   there's room, a bird feeder, washing on the line.
 * - A bit of life by day: someone over the border, someone on the back bench, neighbours over the wall, and people
 *   walking home up the path and in.
 *
 * Positions are in a bungalow's drawn frame (council3d.ts `BUNG_PIECES`, 8 wide: the house from x -4 to 1.4, its
 * garage from 1.4 to 4, the front at v 0, v out of it), mirrored where its garage is to its left and stretched to its
 * frontage: `at(s, x, v)` is that point in the world.
 */
import { BUNGALOW, BUNGALOWS, type Bungalow } from './council';
import { inLot, lotUV, ownerAt, plots } from './villageplots';
import { CURTAINS, rollsOf } from './terracedress';
import { PLAN, onSlab } from './streetplan';
import { southLift } from './southground';
import type { ParkPerson } from './parklife';
import type { Idle } from './idle';
import type { Box } from './solids';

type Pt = [number, number];

export { CURTAINS };
export type Drive = 'concrete' | 'tarmac' | 'blocks' | 'strips';
export type Garden = 'border' | 'rockery' | 'gravel' | 'paved';
export type Feature = 'tree' | 'conifer' | 'bath';
export type Window = 'curtains' | 'nets' | 'blinds';

/** The drawn bungalow's width (council3d.ts `BW`) */
export const BW = 8;
/** Where things are on the drawn bungalow (its x, v): council3d.ts `BUNG_PIECES` and villageplots.ts `gapsOf()` */
export const SPOT = {
  /** The house's ends, the garage's */
  house: [-4, 1.4] as const,
  garage: [1.4, 4] as const,
  /** How far back the garage's front stands */
  garageBack: 0.6,
  /** The front door's middle and half width, the step's depth out */
  door: -0.1,
  doorHalf: 0.33,
  step: 0.43,
  /** The porch's posts (x, v) */
  posts: [[-0.7, 0.74], [0.5, 0.74]] as Pt[],
  /** The front windows (middle, width, sill, head) */
  windows: [{ x: -2.6, w: 1.8, y0: 0.45, y1: 1.45 }, { x: 0.9, w: 0.6, y0: 0.55, y1: 1.35 }],
  /** The wall's gaps' middles: the drive's (in front of the garage), the path's (by the porch) */
  drive: 2.7,
  path: -1.3,
  /** The drive's drawn width, the path's */
  driveW: 2.4,
  pathW: 0.8,
  /** The path's turn along to the step: how far out it runs, from the path's outer edge to past the door */
  apron: { v0: 0.43, v1: 1.0, x0: -1.7, x1: 0.4 },
  /** The two bins by the house's corner (x0, x1, v0, v1) */
  bins: [-3.8, -2.7, 0.27, 0.83] as const,
  /** The back door's middle, the back windows' */
  backDoor: -1.0,
  backWindows: [-2.8, 0.4],
} as const;

export interface BungDress {
  home: string;
  /** Its garage to its left (the drawn frame mirrored) */
  mirror: boolean;
  /** How far out its front garden runs: inside the front wall (or to the lawn's edge, whichever is nearer) */
  wall: number;
  /** The front wall's line */
  wallLine: number;
  drive: Drive;
  garden: Garden;
  /** Its corner's tree, conifer or bird bath (drawn x, v), or none */
  feature: { kind: Feature; x: number; v: number } | null;
  /** The rockery's middle (drawn x, v) where it has one */
  rockery: Pt | null;
  window: Window;
  curtain: number;
  pots: number;
  basket: boolean;
  milk: boolean;
  /** A gnome (drawn x, v) in its border or rockery */
  gnome: Pt | null;
  dish: 'garage' | 'chimney' | null;
  /** On the patio: a bench against the back wall facing the garden, or a table and two chairs */
  sit: 'bench' | 'table' | null;
  bbq: boolean;
  /** The greenhouse's middle (the world's) and the way it's turned (the lot's), where there's room */
  greenhouse: { at: Pt; rot: number } | null;
  feeder: Pt | null;
  washing: boolean;
}

/** The sizes of what's about */
export const KIT = {
  bath: { r: 0.22, h: 0.75 },
  tree: { r: 0.12, h: 2.2, crown: 0.6 },
  conifer: { r: 0.32, h: 1.7 },
  rockery: { r: 0.6, h: 0.32 },
  bench: { w: 1.0, d: 0.42 },
  table: { r: 0.4 },
  bbq: { w: 0.5, d: 0.4, h: 0.85 },
  greenhouse: { w: 1.9, d: 1.3, h: 1.9 },
  feeder: { h: 1.45 },
  /** A border's depth inside the wall */
  border: 0.5,
} as const;

/** The drawn bungalow's x to its lot's u (its frame mirrored where its garage is to its left, stretched to its frontage) */
export const uOf = (s: Bungalow, x: number) => (s.garageLeft ? -1 : 1) * x * (s.w / BW);
/** A point of a bungalow: x along the drawn bungalow, v out of its front */
export const at = (s: Bungalow, x: number, v: number): Pt => inLot(s, uOf(s, x), v);
/** A world point in a bungalow's drawn frame */
export const xvOf = (s: Bungalow, p: Pt): Pt => {
  const [u, v] = lotUV(s, p);
  return [u / ((s.garageLeft ? -1 : 1) * (s.w / BW)), v];
};
const near = (p: Pt, q: Pt) => Math.hypot(p[0] - q[0], p[1] - q[1]);

/** Its front wall's line: the nearest of its own walls' points across its front (or the lot's front, with none) */
function wallLineOf(s: Bungalow): number {
  let v = Infinity;
  for (const f of plots().fences)
    if (f.home === s.id && f.kind === 'wall')
      for (let i = 0; i + 1 < f.pts.length; i++)
        for (let t = 0; t <= 1; t += 0.1) {
          const q: Pt = [f.pts[i][0] + (f.pts[i + 1][0] - f.pts[i][0]) * t, f.pts[i][1] + (f.pts[i + 1][1] - f.pts[i][1]) * t];
          const [u, w] = lotUV(s, q);
          if (Math.abs(u) < s.w / 2 && w > 1) v = Math.min(v, w);
        }
  return Number.isFinite(v) ? v : BUNGALOW.front;
}
/** Its front garden's edge: inside its wall, and no farther out than its lawn (council3d.ts) */
const wallOf = (line: number) => Math.min(line - 0.12, BUNGALOW.front - 0.05);

/** The front garden's two beds of ground either side of the path (drawn x), out to the wall */
export const BEDS = (wall: number) => [
  { x0: SPOT.house[0] + 0.05, x1: SPOT.path - SPOT.pathW / 2 - 0.08, v0: 0.05, v1: wall },
  { x0: SPOT.path + SPOT.pathW / 2 + 0.08, x1: SPOT.drive - SPOT.driveW / 2 - 0.08, v0: 0.05, v1: wall },
];

function dressOf(s: Bungalow): BungDress {
  const home = s.id;
  const r = rollsOf(`bungalow:${home}`);
  const pick = <T>(list: readonly T[], weights: readonly number[]): T => {
    const x = r() * weights.reduce((t, w) => t + w, 0);
    let a = 0;
    for (let i = 0; i < list.length; i++) if (x < (a += weights[i])) return list[i];
    return list[list.length - 1];
  };
  const wallLine = wallLineOf(s);
  const wall = wallOf(wallLine);
  const drive = pick(['concrete', 'tarmac', 'blocks', 'strips'] as const, [3, 3, 3, 2]);
  const garden = pick(['border', 'rockery', 'gravel', 'paved'] as const, [4, 3, 2, 2]);
  const window = pick(['curtains', 'nets', 'blinds'] as const, [4, 4, 2]);
  const curtain = Math.floor(r() * CURTAINS.length);
  const kind = pick(['tree', 'conifer', 'bath', null] as const, [2, 2, 2, 3]);
  const pots = r() < 0.65 ? (r() < 0.5 ? 1 : 2) : 0;
  const basket = r() < 0.5;
  const milk = r() < 0.3;
  const wantsGnome = r() < 0.4;
  const dish = pick(['garage', 'chimney', null] as const, [2, 1, 5]);
  const sit = pick(['bench', 'table', null] as const, [4, 3, 2]);
  const bbq = r() < 0.35;
  const wantsGreenhouse = r() < 0.5;
  const wantsFeeder = r() < 0.4;
  const washing = r() < 0.45;
  // The rockery in the bed under the big window, past the bins; a corner's feature in the other bed (or, with no
  // rockery, the outer corner by the wall)
  const [A, B] = BEDS(wall);
  const rockery: Pt | null = garden === 'rockery' ? [(A.x0 + A.x1) / 2, (SPOT.bins[3] + wall) / 2 + 0.05] : null;
  const feature = kind && wall > 1.9 ? { kind, ...(rockery ? { x: (B.x0 + B.x1) / 2 + 0.35, v: wall - 0.55 } : { x: A.x0 + 0.5, v: wall - 0.55 }) } : null;
  // A gnome in the border (by the wall, in the bed by the door) or at the rockery's foot
  const gnome: Pt | null = !wantsGnome ? null : garden === 'border' ? [B.x0 + 0.35, wall - 0.25] : rockery ? [rockery[0] + 0.5, rockery[1] - 0.45] : null;
  // At the back: the patio's things (villageplots.ts lays it), clear of the line, the shed and the trees
  const P = plots();
  const things = [...P.lines, ...P.trees].filter((t) => t.home === home).map((t) => t.at);
  const sheds = P.sheds.filter((t) => t.home === home).map((t) => t.at);
  const clear = (p: Pt, d: number, shed = d + 0.9) => things.every((q) => near(p, q) > d) && sheds.every((q) => near(p, q) > shed);
  const mine = (p: Pt) => ownerAt(p) === home;
  let greenhouse: BungDress['greenhouse'] = null;
  if (wantsGreenhouse) {
    const { w, d } = KIT.greenhouse;
    for (const [x, v] of [[-2.6, -11.2], [2.4, -11.2], [-2.6, -9.6], [2.4, -9.6], [0, -11.4]] as Pt[]) {
      const c = at(s, x, v);
      const corners = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([a, b]) => at(s, x + a * 1.1, v + b * 1.15));
      if (clear(c, 1.9, 2.5) && mine(c) && corners.every(mine)) {
        greenhouse = { at: c, rot: Math.atan2(s.face[0], s.face[1]) };
        break;
      }
    }
  }
  let feeder: Pt | null = null;
  if (wantsFeeder)
    for (const [x, v] of [[-0.2, -7.6], [-3.0, -7.8], [1.8, -7.6]] as Pt[]) {
      const c = at(s, x, v);
      if (clear(c, 1.3) && mine(c) && (!greenhouse || near(c, greenhouse.at) > 1.9)) {
        feeder = c;
        break;
      }
    }
  return { home, mirror: s.garageLeft, wall, wallLine, drive, garden, feature, rockery, window, curtain, pots, basket, milk, gnome, dish, sit, bbq, greenhouse, feeder, washing };
}

/** Every bungalow's dress */
export const BUNG_DRESS: BungDress[] = BUNGALOWS.map(dressOf);
export const BUNG_DRESS_OF = new Map(BUNG_DRESS.map((d) => [d.home, d]));
const OF = new Map(BUNGALOWS.map((s) => [s.id, s]));

/* ---------- On the patio (the drawn frame: the back wall at v = -depth) ---------- */

const BACK = -BUNGALOW.depth;
/** The bench: against the back wall under the big back window, facing the garden */
export const BENCH_AT: Pt = [SPOT.backWindows[0], BACK - 0.32];
/** The table and its two chairs, out on the patio */
export const TABLE_AT: Pt = [SPOT.backWindows[0] + 0.2, BACK - 1.25];
/** The barbecue, by the garage's back corner */
export const BBQ_AT: Pt = [1.05, BACK - 0.7];

/* ---------- Solid ---------- */

const GROUND = 0.15;
const square = (p: Pt, r: number, h: number): Box => [p[0] - r, p[1] - r, p[0] + r, p[1] + r, GROUND + h];
/** What's about made solid (the bird baths, the trees' trunks, the conifers, the rockeries, the greenhouses, the
 * barbecues): on the ground, lifted with it, joined on the main thread as the estate's chunk loads (council3d.ts) */
export const BUNG_SOLIDS: Box[] = BUNG_DRESS.flatMap((d) => {
  const s = OF.get(d.home)!;
  const out: Box[] = [];
  if (d.feature) {
    const p = at(s, d.feature.x, d.feature.v);
    if (d.feature.kind === 'bath') out.push(square(p, KIT.bath.r, KIT.bath.h));
    if (d.feature.kind === 'tree') out.push(square(p, KIT.tree.r, KIT.tree.h));
    if (d.feature.kind === 'conifer') out.push(square(p, KIT.conifer.r * 0.8, KIT.conifer.h));
  }
  if (d.rockery) out.push(square(at(s, d.rockery[0], d.rockery[1]), KIT.rockery.r * 0.8, KIT.rockery.h));
  if (d.greenhouse) {
    // (two boxes along its length: near enough its turned footprint)
    const { w, d: dd, h } = KIT.greenhouse;
    const [ox, oz] = [Math.cos(d.greenhouse.rot), -Math.sin(d.greenhouse.rot)];
    for (const k of [-0.25, 0.25]) out.push(square([d.greenhouse.at[0] + ox * w * k, d.greenhouse.at[1] + oz * w * k], Math.max(w / 4, dd / 2) * 0.95, h));
  }
  if (d.bbq) out.push(square(at(s, BBQ_AT[0], BBQ_AT[1]), KIT.bbq.w / 2, KIT.bbq.h));
  return out;
});

/* ---------- Its people ---------- */

/** By day: nine till seven */
const day = (h: number) => h >= 9 && h < 19;
/** On the land */
export const footY = ([x, z]: Pt) => GROUND + southLift(x, z);
/** The way someone in a bungalow's frame faces, as the crowd's (0 is +z, PI / 2 is +x): `a` turned in its frame (0 out
 * of the front, PI / 2 towards +x as drawn) */
export function heading(s: Bungalow, a: number) {
  const m = s.garageLeft ? -1 : 1;
  const [nx, nz] = s.face;
  const [dx, dv] = [Math.sin(a) * m, Math.cos(a)];
  return Math.atan2(nz * dx + nx * dv, -nx * dx + nz * dv);
}
/** How far out the kerb is in front of a bungalow at drawn x: where the block's slab ends (council3d.ts `kerbAhead()`) */
export function kerbV(s: Bungalow, x: number, line: number): number | null {
  for (let v = line + 0.1; v < line + 3; v += 0.02) if (!onSlab(PLAN, at(s, x, v))) return v;
  return null;
}
/** The pavement's middle in front of a bungalow at drawn x: between its wall's outer face and the kerb, or none where
 * there's no room to stand */
export function pavementV(s: Bungalow, x: number, line: number): number | null {
  const k = kerbV(s, x, line);
  const out = line + 0.1;
  return k !== null && k - out > 0.55 ? (out + k) / 2 : null;
}
function person(s: Bungalow, x: number, v: number, a: number, act: Idle['act'], y = 0): Idle {
  const p = at(s, x, v);
  return { x: p[0], z: p[1], ry: heading(s, a), act, when: day, y: footY(p) + y };
}
/** The seat's height over the ground (the garden kit's benches') */
export const SEAT = 0.45;
export const BUNG_IDLE: Idle[] = BUNG_DRESS.flatMap((d, i) => {
  const s = OF.get(d.home)!;
  const [A] = BEDS(d.wall);
  const list: Idle[] = [];
  // Someone over the border, facing it (one house in three with a border or a rockery)
  if (i % 3 === 0 && (d.garden === 'border' || d.rockery)) {
    if (d.rockery) list.push(person(s, d.rockery[0] - 0.9, d.rockery[1], Math.PI / 2, 'look'));
    else list.push(person(s, (A.x0 + A.x1) / 2, d.wall - KIT.border - 0.4, 0, 'look'));
  }
  // Someone on the back bench (every other bench)
  if (d.sit === 'bench' && i % 2 === 1) list.push(person(s, BENCH_AT[0], BENCH_AT[1], Math.PI, 'sit', SEAT));
  // Two neighbours over the front wall: one in the garden, one on the pavement (one house in five, its bed clear)
  if (i % 5 === 2 && d.garden !== 'border' && !d.rockery) {
    const x = (A.x0 + A.x1) / 2;
    const pv = pavementV(s, x, d.wallLine);
    if (pv !== null) list.push(person(s, x, d.wall - 0.45, 0, 'chat'), person(s, x, pv, Math.PI, 'chat'));
  }
  return list;
});

/** The walk's legs */
export function legsOf(walk: Pt[]) {
  const legs = walk.slice(1).map((p, i) => near(p, walk[i]));
  return { legs, len: legs.reduce((a, b) => a + b, 0) };
}
/** The point `s` along a way and the way it heads */
export function alongWalk(walk: Pt[], s: number): { p: Pt; dir: Pt } {
  const { legs, len } = legsOf(walk);
  let d = Math.max(0, Math.min(len, s));
  for (let i = 0; i < legs.length; i++) {
    if (d <= legs[i] || i === legs.length - 1) {
      const [a, b] = [walk[i], walk[i + 1]];
      const L = legs[i] || 1;
      const k = Math.min(1, d / L);
      return { p: [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], dir: [(b[0] - a[0]) / L, (b[1] - a[1]) / L] };
    }
    d -= legs[i];
  }
  return { p: walk[0], dir: [0, 1] };
}
/** A walker's way home (the world's): along the pavement from the far side of the path, in through the path's gap, along
 * the apron to the step; or none where the pavement isn't found */
export function walkOf(s: Bungalow, line: number): Pt[] | null {
  const pv = pavementV(s, SPOT.path, line);
  const far = SPOT.house[0] - 2;
  const pf = pavementV(s, far, line);
  if (pv === null || pf === null) return null;
  const mid = (SPOT.apron.v0 + SPOT.apron.v1) / 2;
  return [at(s, far, pf), at(s, SPOT.path, pv), at(s, SPOT.path, mid), at(s, SPOT.door, mid), at(s, SPOT.door, SPOT.step + 0.12)];
}
/** The walker's pace, the wait on the pavement, the time indoors */
export const PACE = 0.5;
export const WAIT = 8;
export const INDOORS = 40;
/** Out of the world (indoors) */
export const AWAY = -1e5;
/** Who walks home: one bungalow in four */
export const WALKS = BUNG_DRESS.filter((_, i) => i % 4 === 1).flatMap((d) => {
  const walk = walkOf(OF.get(d.home)!, d.wallLine);
  return walk ? [{ home: d.home, walk }] : [];
});
export const BUNG_MOVERS: ParkPerson[] = WALKS.map(({ walk }, i) => {
  const { len } = legsOf(walk);
  const leg = len / PACE;
  const cycle = 2 * leg + WAIT + INDOORS;
  return {
    id: `bungalow-walker-${i}`,
    trim: true,
    at(t, out) {
      // Home: up the path and in; indoors a while; out: back along the pavement; a wait at the far end
      const k = (t + i * 23) % cycle;
      if (k >= leg && k < leg + INDOORS) {
        out.x = AWAY;
        out.z = AWAY;
        out.clip = 'look';
        out.speed = 0;
        return out;
      }
      const back = k >= leg + INDOORS;
      const q = back ? k - leg - INDOORS : k;
      const waiting = q >= leg;
      const sd = back ? (waiting ? 0 : len - q * PACE) : q * PACE;
      const { p, dir } = alongWalk(walk, sd);
      out.x = p[0];
      out.z = p[1];
      out.ry = Math.atan2(back ? -dir[0] : dir[0], back ? -dir[1] : dir[1]);
      out.y = footY(p);
      out.clip = waiting ? 'look' : 'walk';
      out.speed = waiting ? 0 : PACE;
      return out;
    },
  };
});
