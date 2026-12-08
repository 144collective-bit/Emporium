/*
 * The Emporium complex's inside, what the boot needs of it (docs/emporium-plan.md Phase 4; the owner's call,
 * 2026-12-02: the walking rules load near the complex, the boot's budget kept). DOM-free: the stairs (`CX_FLIGHTS`, which
 * towers.ts cuts the floors over), the levels' heights, the complex's reach, the doorways' live switch, and the hooks
 * walk.ts and groundheight.ts ask, answered once complexinside.ts (what you stand on and what stops you) and
 * complexlifts.ts (the lifts, the walk camera's boxes) are loaded: index.ts loads them as you come near. Till then
 * nothing inside stops or holds you (the grand hall's walls are solids, complex.ts), and nothing upstairs is reached.
 */
import type { ArcadeSave } from './tycoon';
import { MAIN_PODIUM, PODIUM, PODIUMS, TOWERS, towerFloorY, towerRoof, towerTurn, type Tower } from './complex';

type Rect = [number, number, number, number];
type Pt = [number, number];
type TowerId = Tower['id'];

/** The slab the complex stands on (world.ts `SLAB`): heights here are the world's */
const S = 0.15;

/** A point into a turned frame (towers.ts `loc()` the other way) */
export function toLocal(cx: number, cz: number, th: number, x: number, z: number): Pt {
  const [dx, dz, c, s] = [x - cx, z - cz, Math.cos(th), Math.sin(th)];
  return [dx * c - dz * s, dx * s + dz * c];
}
/** A turned frame's point in the world (towers.ts `loc()`) */
export function toWorld(cx: number, cz: number, th: number, lx: number, lz: number): Pt {
  const [c, s] = [Math.cos(th), Math.sin(th)];
  return [cx + lx * c + lz * s, cz - lx * s + lz * c];
}

/* ---------- The levels ---------- */

const [MX, MZ] = [(MAIN_PODIUM[0] + MAIN_PODIUM[2]) / 2, (MAIN_PODIUM[1] + MAIN_PODIUM[3]) / 2];
/** A podium's floor `k`'s top (P1 the ground's, over its plinth: towers.ts and podiums.ts draw their plates there) */
export const podY = (k: number) => S + PODIUM.plinth + k * PODIUM.floor + 0.012;
/** A tower's floor `i`'s top, and its roof's (on its roof's slab) */
export const towerY = (t: Tower, i: number) => S + towerFloorY(t, i);
export const roofY = (t: Tower) => S + towerRoof(t) + 0.06;
/** A tower's core's radius (towers.ts draws it `half` × 0.24) */
export const coreR = (t: Tower) => t.half * 0.24;
/** The open hall under the main podium's upper floors (towers.ts cuts the rings round it) */
export const ATRIUM_R = 5.5;

/* ---------- The zones (the plan's table; their names, the floors' till their games come, are complexlifts.ts's) ---------- */

/** Each tower's zones, by the 1-based floor each starts at */
export const ZONE_STARTS: Record<TowerId, number[]> = {
  main: [1, 5, 8, 9, 11, 14, 16, 17, 20, 23, 26, 32],
  west: [1, 5, 7, 8, 9, 13, 16, 17],
  east: [1, 5, 8, 9, 13, 16, 17],
};
/** A tower's floor's zone, its place in `ZONE_STARTS` (`i` 0-based) */
export const zoneOf = (t: TowerId, i: number) => ZONE_STARTS[t].filter((a) => a <= i + 1).length - 1;

/* ---------- The stairs ---------- */

/** A straight flight up from floor `lower` to `upper`: a box turned `th`, rising along its local z from z0 to z1 */
export interface CxFlight {
  lower: string;
  upper: string;
  cx: number;
  cz: number;
  th: number;
  b: Rect;
  y0: number;
  y1: number;
}
/** A tower's flights' place on its plate: along the core's side, `x0`..`x1` out from it, `run` long */
const TOWER_STAIR: Record<'main' | 'twin', { x0: number; x1: number; run: number }> = {
  main: { x0: 2.4, x1: 3.3, run: 3.0 },
  twin: { x0: 1.6, x1: 2.4, run: 2.8 },
};
/** How far up the flight the floor above opens over it (below, its slab's still over the flight's foot) */
export const HOLE_FROM = 0.6;
export const towerFloorId = (t: TowerId, i: number) => `${t}:t${i + 1}`;

function buildFlights(): CxFlight[] {
  const out: CxFlight[] = [];
  for (const t of TOWERS) {
    const st = TOWER_STAIR[t.id === 'main' ? 'main' : 'twin'];
    for (let i = 0; i < t.floors - 1; i++) {
      // (inside a zone only: a zone of one floor has none)
      if (zoneOf(t.id, i) !== zoneOf(t.id, i + 1)) continue;
      // (each on the other side of the core from the one below, so the floor's way up isn't over its way down)
      const s = i % 2 ? -1 : 1;
      const th = (towerTurn(t, i) + towerTurn(t, i + 1)) / 2;
      out.push({ lower: towerFloorId(t.id, i), upper: towerFloorId(t.id, i + 1), cx: t.cx, cz: t.cz, th, b: [s > 0 ? st.x0 : -st.x1, s > 0 ? st.x1 : -st.x0, -st.run / 2, st.run / 2], y0: towerY(t, i), y1: towerY(t, i + 1) });
    }
  }
  // The grand hall's, up to the mezzanine: out from the core westward over the open hall to the ring's edge; the
  // mezzanine's, up to the dome gallery: along its north side, rising east
  out.push({ lower: 'main:p1', upper: 'main:p2', cx: MX, cz: MZ, th: -Math.PI / 2, b: [-0.5, 0.5, 2.4, ATRIUM_R + 0.12], y0: podY(0), y1: podY(1) });
  out.push({ lower: 'main:p2', upper: 'main:p3', cx: MX, cz: MZ, th: Math.PI / 2, b: [6.5, 7.5, -1.6, 1.6], y0: podY(1), y1: podY(2) });
  return out;
}
export const CX_FLIGHTS: CxFlight[] = buildFlights();
/** The floor over a flight opens over it (the grand hall's flight is in the open hall already) */
export const holed = (f: CxFlight) => f.upper !== 'main:p2';
/** The opening's corners in the world (towers.ts cuts the floor's slab, its floor and the ceiling under it there) */
export function holeCorners(f: CxFlight): Pt[] {
  const [x0, x1, z0, z1] = [f.b[0] - 0.05, f.b[1] + 0.05, f.b[2] + HOLE_FROM, f.b[3]];
  return ([[x0, z0], [x1, z0], [x1, z1], [x0, z1]] as Pt[]).map(([lx, lz]) => toWorld(f.cx, f.cz, f.th, lx, lz));
}

/* ---------- The laser tag arena's openings ---------- */

/**
 * Open shafts through a floor with no flight in them (docs/emporium-plan.md Phase 9: the laser tag arena's three
 * levels, the main tower's T5-7, joined by openings to shoot up and down through): floor `floor`'s (0-based) slab cut
 * at `b` (x0, x1, z0, z1, on its plate, turned with it). towers.ts cuts them as it does a flight's; complexinside.ts
 * makes them holes (a wall to walk into) and lasertag3d.ts rails them.
 */
export interface CxVoid {
  tower: TowerId;
  floor: number;
  b: Rect;
}
export const CX_VOIDS: CxVoid[] = [
  { tower: 'main', floor: 5, b: [-5.4, -3.9, 3.9, 5.4] },
  { tower: 'main', floor: 5, b: [3.9, 5.4, -5.4, -3.9] },
  { tower: 'main', floor: 6, b: [3.9, 5.4, 3.9, 5.4] },
  { tower: 'main', floor: 6, b: [-5.4, -3.9, -5.4, -3.9] },
  // (the sky deck's drop under its glass floor, Phase 14: skyfloors.ts; each round the glass as it falls on that floor,
  // the plates turning a little a floor down, so it leans the twist's way)
  { tower: 'main', floor: 32, b: [-2.2, 2.47, 3.13, 5.67] },
  { tower: 'main', floor: 31, b: [-2.1, 2.64, 3.05, 5.73] },
];
/** The sky deck's glass floor on the main tower's T34 (Phase 14): an opening in the slab as drawn, walked on as floor */
export const CX_GLASS: CxVoid[] = [{ tower: 'main', floor: 33, b: [-2.2, 2.2, 3.3, 5.5] }];

/* ---------- The complex's reach, its doorways' switch, the hooks ---------- */

/** The complex's reach: the three podiums and what's between, `pad` round (its rules loaded `LOAD_PAD` out: index.ts) */
const BOUNDS: Rect = [PODIUMS.west[0] - 1, Math.min(PODIUMS.west[1], MAIN_PODIUM[1]) - 1, PODIUMS.east[2] + 1, Math.max(PODIUMS.west[3], MAIN_PODIUM[3]) + 1];
export const inComplex = (x: number, z: number, pad = 0) => x > BOUNDS[0] - pad && x < BOUNDS[2] + pad && z > BOUNDS[1] - pad && z < BOUNDS[3] + pad;
export const LOAD_PAD = 14;
/**
 * Whether one of the city's solids (solids.ts, flat boxes with a top, [4]) stops someone `y` high (his feet) in the
 * complex: not when it's under his feet. The side podiums are solid to their first floor (complex.ts
 * `podiumSolids()`): up on their floors and the twins' above, he was always "in" one, walk.ts took that for stuck
 * and let every step through, and nothing held him (he walked out through the twins' glass and fell). Outside the
 * complex every solid stops him, as ever
 */
/**
 * A step someone `y` high (his feet) may take to x, z while walk.ts has him stuck (in a wall's margin, under a beam
 * stood up): in the complex only onto floor at his own level (a flight's step down, not over an edge or an opening).
 * Stuck, every step was let through, and he walked off his floor through the glass or into the openings
 */
export const cxStuckStep = (x: number, z: number, y: number) => {
  if (!inComplex(x, z)) return true;
  const f = HOOKS.floorAt(x, z, y);
  return f !== null && f > y - 0.35;
};
export const solidStops = (b: readonly number[], x: number, z: number, y: number) => !inComplex(x, z) || b[4] > y + 0.05;

/** The doorways shut (the owner's live settings: the Emporium closed) */
const STATE = { open: true };
export function setComplexOpen(on: boolean) {
  STATE.open = on;
}
export const complexOpen = () => STATE.open;
/** The save, for the hall of fame's boards and the daily board (hallfame3d.ts; set by index.ts) */
let saveOf: () => ArcadeSave | null = () => null;
export const setCxSave = (f: () => ArcadeSave | null) => void (saveOf = f);
export const cxSave = () => saveOf();

type CamBox = [number, number, number, number, number, number];
/** What walk.ts and groundheight.ts ask of the complex, answered by the rules once loaded (complexinside.ts, complexlifts.ts) */
interface CxHooks {
  wall: (x: number, z: number, y: number, m: number, overBars?: boolean) => boolean;
  floorAt: (x: number, z: number, yNow: number) => number | null;
  /** A free-run beam he must duck under there (complexinside.ts `cxDuck()`) */
  duck: (x: number, z: number, y: number, m: number) => boolean;
  /** The free-run's bars on his floor, on its plate (complexinside.ts `cxLows()`) */
  lows: (y: number) => { cx: number; cz: number; th: number; boxes: [number, number, number, number, number][] } | null;
  /** The highest his feet go under the ceiling on the free-run's band (complexinside.ts `cxCeil()`; null: no limit) */
  ceil: (x: number, z: number, y: number) => number | null;
  /** The seat to sit on near someone `y` high at x, z (the east tower's theatre: theatre.ts `theatreSeat()`), its hips
   * `h` over the floor; `stand` how far in front of it he stands to sit */
  seat: (x: number, z: number, y: number, stand: number) => { x: number; z: number; ry: number; h: number } | null;
  camera: (x: number, z: number, y: number) => CamBox[];
  camTop: (x: number, z: number, y: number) => number | null;
}
const HOOKS: CxHooks = { wall: () => false, floorAt: () => null, duck: () => false, lows: () => null, ceil: () => null, seat: () => null, camera: () => [], camTop: () => null };
export const setCxHooks = (h: Partial<CxHooks>) => void Object.assign(HOOKS, h);
/** Whether someone `y` high stepping to x, z, `m` round, is stopped inside the complex (complexinside.ts `cxWall()`) */
export const cxWall = (x: number, z: number, y: number, m = 0, overBars = false) => inComplex(x, z) && HOOKS.wall(x, z, y, m, overBars);
/** A free-run beam he must duck under at x, z (complexinside.ts `cxDuck()`) */
export const cxDuck = (x: number, z: number, y: number, m = 0) => inComplex(x, z) && HOOKS.duck(x, z, y, m);
/** The free-run's bars on the floor someone `y` high is on, near x, z (complexinside.ts `cxLows()`) */
export const cxLows = (x: number, z: number, y: number) => (inComplex(x, z) ? HOOKS.lows(y) : null);
/** The highest someone `y` high at x, z goes under the free-run's ceiling (complexinside.ts `cxCeil()`; null: no limit) */
export const cxCeil = (x: number, z: number, y: number) => (inComplex(x, z) ? HOOKS.ceil(x, z, y) : null);
/** The theatre's seat to sit on near someone `y` high at x, z (complexinside.ts, theatre.ts `theatreSeat()`) */
export const cxSeat = (x: number, z: number, y: number, stand: number) => (inComplex(x, z) ? HOOKS.seat(x, z, y, stand) : null);
/** The floor under x, z inside the complex for someone `yNow` high (complexinside.ts `cxFloorAt()`; null: none) */
export const cxFloorAt = (x: number, z: number, yNow: number) => (inComplex(x, z) ? HOOKS.floorAt(x, z, yNow) : null);
/** The walk camera's boxes round someone at x, z, `y` high in the complex (complexlifts.ts `cameraAt()`) */
export const cxCameraAt = (x: number, z: number, y: number): CamBox[] => (inComplex(x, z) ? HOOKS.camera(x, z, y) : []);
/** The walk camera's highest there (a sky bridge's low roof: complexlifts.ts `cameraTop()`; null, none) */
export const cxCamTop = (x: number, z: number, y: number): number | null => (inComplex(x, z) ? HOOKS.camTop(x, z, y) : null);
