/*
 * Inside the Emporium complex, walked (docs/emporium-plan.md Phase 4, the owner's calls, 2026-12-01: walked in
 * mall-style, every floor of the three towers and their roofs reached, empty floors finished halls with their game's
 * spot saying coming soon). DOM-free, tested in tests/complexinside.test.ts; where the buildings stand is complex.ts, the
 * outside's drawing towers.ts and podiums.ts, the inside's detail complexinside3d.ts (its own chunk).
 *
 * - **The floors** (`CX_FLOORS`): the main podium's grand hall (P1, walked into through the grand front's doors and the
 *   side doors), its mezzanine and dome gallery (P2, P3: rings round the open hall, a bridge from each to the core's
 *   lifts); the glass galleries over the closed streets on P2 into the side podiums' upper floors; every floor of the
 *   three towers (a turned square round its core, the sky bridges between them at T8 and T16) and each tower's roof
 *   round its crown, railed. Each is what you stand on (`areas`, the bridges over anything, `over`), less what's open
 *   below (`holes`) and what's solid (`solid`: the cores, the lift houses, the crown's legs); its flights (`stairs`)
 *   walked onto from it.
 * - **The stairs** (`CX_FLIGHTS`): straight flights from one floor to the next inside each zone of more than one floor,
 *   on alternate sides of the core; the grand hall's up to the mezzanine and the mezzanine's up to the dome gallery.
 * - `cxFloorAt()` is the floor under a point for someone `yNow` high (groundheight.ts's `complex` layer); `cxWall()`
 *   keeps him on the floor he's on (walk.ts); the grand hall's walls are solids (complex.ts `centreSolids()`).
 * - **The lifts** (`CX_LIFTS`): four in the main tower's core, two in each twin's (one picker each, skylift-ui.ts);
 *   `cxPlaces()` their doors' prompts and the zones' coming-soon spots, `cxArrival()` where a ride lets you out.
 * - `cxCameraAt()`: the floor you're on's ceiling and glass for the walk camera (the podiums' are complex.ts's).
 */
import { BRIDGE, BRIDGES, CX_DOORWAYS, GALLERIES, MAIN_PODIUM, PODIUM, PODIUMS, PODIUM_H, TOWERS, doorwayRect, towerFloorY, towerRoof, towerTurn, type Tower } from './complex';
export { CX_DOORWAYS, doorwayRect };

type Rect = [number, number, number, number];
type Pt = [number, number];
type TowerId = Tower['id'];

/** The slab the complex stands on (world.ts `SLAB`): heights here are the world's */
const S = 0.15;

/** A shape on a floor: a rounded rectangle, a box turned `th` round x, z (its local x0..x1, z0..z1), a circle */
export type Shape = { k: 'rr'; rect: Rect; r: number } | { k: 'tb'; cx: number; cz: number; th: number; b: Rect } | { k: 'c'; cx: number; cz: number; r: number };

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
export function inShape(s: Shape, x: number, z: number): boolean {
  if (s.k === 'c') return (x - s.cx) ** 2 + (z - s.cz) ** 2 <= s.r * s.r;
  if (s.k === 'tb') {
    const [lx, lz] = toLocal(s.cx, s.cz, s.th, x, z);
    return lx >= s.b[0] && lx <= s.b[1] && lz >= s.b[2] && lz <= s.b[3];
  }
  const [x0, z0, x1, z1] = s.rect;
  const qx = Math.abs(x - (x0 + x1) / 2) - ((x1 - x0) / 2 - s.r);
  const qz = Math.abs(z - (z0 + z1) / 2) - ((z1 - z0) / 2 - s.r);
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - s.r <= 0;
}

export interface CxFloor {
  id: string;
  /** Its lifts' tower (the shared levels: the tower whose core's in it) */
  tower: TowerId;
  /** Its name in the lifts' picker, and the coming-soon spot's (the zone's: the plan's table) */
  name: string;
  zone: string | null;
  y: number;
  areas: Shape[];
  over: Shape[];
  /** The flights from and to it: walked onto (the walls'), their heights their own (not the floor's) */
  stairs: Shape[];
  holes: Shape[];
  solid: Shape[];
  /** Its lifts' core (round), the doors on it, where its zone's spot stands */
  core: { cx: number; cz: number; r: number };
  spot: Pt | null;
  /** The tower floor's turn and index (null: a podium's floor or a roof) */
  turn: number;
  index: number | null;
}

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

/* ---------- The levels ---------- */

const mid = ([x0, z0, x1, z1]: Rect): Pt => [(x0 + x1) / 2, (z0 + z1) / 2];
const [MX, MZ] = mid(MAIN_PODIUM);
/** A podium's floor `k`'s top (P1 the ground's, over its plinth: towers.ts and podiums.ts draw their plates there) */
export const podY = (k: number) => S + PODIUM.plinth + k * PODIUM.floor + 0.012;
/** A tower's floor `i`'s top, and its roof's (on its roof's slab) */
export const towerY = (t: Tower, i: number) => S + towerFloorY(t, i);
export const roofY = (t: Tower) => S + towerRoof(t) + 0.06;
/** A tower's core's radius (towers.ts draws it `half` × 0.24) */
export const coreR = (t: Tower) => t.half * 0.24;
/** The side podiums' cores (podiums.ts: the twins' come down through them wider) */
export const SIDE_CORE_R = 1.5;
/** The open hall under the main podium's upper floors (towers.ts cuts the rings round it) */
export const ATRIUM_R = 5.5;
/** How far in from the glass you stand */
const GLASS_IN = 0.18;
const ROOF_RAIL_IN = 0.3;
const inset = ([x0, z0, x1, z1]: Rect, d: number): Rect => [x0 + d, z0 + d, x1 - d, z1 - d];
const rrIn = (rect: Rect): Shape => ({ k: 'rr', rect: inset(rect, GLASS_IN), r: PODIUM.r - GLASS_IN });
const box = (cx: number, cz: number, th: number, b: Rect): Shape => ({ k: 'tb', cx, cz, th, b });

/** The galleries' floors on P2, from podium to podium (towers.ts draws their slabs' tops level with it) */
export const GALLERY_FLOORS: Rect[] = GALLERIES.map((g): Rect => [g.x0 - 0.4, g.z0 + GLASS_IN, g.x1 + 0.4, g.z1 - GLASS_IN]);
/** The bridges from the mezzanine and the dome gallery to the core's south door, over the open hall */
export const CORE_BRIDGE = { w: 1.4, z0: MZ + 1.3, z1: MZ + ATRIUM_R + 0.25 };

/* ---------- The zones (the plan's table: the floors' names till their games come) ---------- */

/** Each tower's zones, 1-based floors from and to, their names (short: the picker's labels) */
const ZONES: Record<TowerId, [number, number, string][]> = {
  main: [
    [1, 4, 'The Cabinets'],
    [5, 7, 'Laser tag'],
    [8, 8, 'Bridge lounge'],
    [9, 10, 'The lanes'],
    [11, 13, 'Mini golf'],
    [14, 15, 'Hall of fame'],
    [16, 16, 'Holo gallery'],
    [17, 19, 'Drone hangar'],
    [20, 22, 'Free-run'],
    [23, 25, 'Studio and club'],
    [26, 31, 'Sky lounges'],
    [32, 34, 'Sky deck'],
  ],
  west: [
    [1, 4, 'Pool hall'],
    [5, 6, 'Darts lounge'],
    [7, 7, 'Skill alley'],
    [8, 8, 'Sky bridge'],
    [9, 12, 'Retro museum'],
    [13, 15, 'Skill alley'],
    [16, 16, 'Sky bridge'],
    [17, 22, 'Sky lounges'],
  ],
  east: [
    [1, 4, 'Racing sims'],
    [5, 7, 'Holo theatre'],
    [8, 8, 'Sky bridge'],
    [9, 12, 'Rhythm hall'],
    [13, 15, 'VR rooms'],
    [16, 16, 'Sky bridge'],
    [17, 22, 'Sky lounges'],
  ],
};
/** A tower's floor's zone (`i` 0-based) */
export const zoneOf = (t: TowerId, i: number) => ZONES[t].find(([a, b]) => i + 1 >= a && i + 1 <= b)!;

/* ---------- The stairs ---------- */

/** A tower's flights' place on its plate: along the core's side, `x0`..`x1` out from it, `run` long */
const TOWER_STAIR: Record<'main' | 'twin', { x0: number; x1: number; run: number }> = {
  main: { x0: 2.4, x1: 3.3, run: 3.0 },
  twin: { x0: 1.6, x1: 2.4, run: 2.8 },
};
/** How far up the flight the floor above opens over it (below, its slab's still over the flight's foot) */
const HOLE_FROM = 0.6;

const towerById = (id: TowerId) => TOWERS.find((t) => t.id === id)!;
const towerFloorId = (t: TowerId, i: number) => `${t}:t${i + 1}`;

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
/** A flight's footprint, and the floor above's opening over it */
export const flightShape = (f: CxFlight): Shape => box(f.cx, f.cz, f.th, f.b);
export const flightHole = (f: CxFlight): Shape => box(f.cx, f.cz, f.th, [f.b[0] - 0.05, f.b[1] + 0.05, f.b[2] + HOLE_FROM, f.b[3]]);
/** The floor over a flight opens over it (the grand hall's flight is in the open hall already) */
export const holed = (f: CxFlight) => f.upper !== 'main:p2';
/** The opening's corners in the world (towers.ts cuts the floor's slab, its floor and the ceiling under it there) */
export function holeCorners(f: CxFlight): Pt[] {
  const [x0, x1, z0, z1] = [f.b[0] - 0.05, f.b[1] + 0.05, f.b[2] + HOLE_FROM, f.b[3]];
  return ([[x0, z0], [x1, z0], [x1, z1], [x0, z1]] as Pt[]).map(([lx, lz]) => toWorld(f.cx, f.cz, f.th, lx, lz));
}

/* ---------- The floors ---------- */

function buildFloors(): CxFloor[] {
  const main = TOWERS[0];
  const mainCore = { cx: main.cx, cz: main.cz, r: coreR(main) };
  const out: CxFloor[] = [];
  const bridgeZ = (z: number) => [z + BRIDGE.gap / 2 + 0.12, z + BRIDGE.gap / 2 + BRIDGE.w - 0.12];
  const coreBridge = box(MX, MZ, 0, [-CORE_BRIDGE.w / 2, CORE_BRIDGE.w / 2, CORE_BRIDGE.z0 - MZ, CORE_BRIDGE.z1 - MZ]);
  const atrium: Shape = { k: 'c', cx: MX, cz: MZ, r: ATRIUM_R };
  const core = (c: { cx: number; cz: number; r: number }): Shape => ({ k: 'c', ...c, r: c.r + 0.02 });
  // The main podium: the grand hall (its walls are solids; its doorways stood in), the mezzanine with the galleries
  // and the side podiums' upper floors on its level, the dome gallery
  out.push({ id: 'main:p1', tower: 'main', name: 'Grand hall', zone: 'Grand hall', y: podY(0), areas: [{ k: 'rr', rect: MAIN_PODIUM, r: PODIUM.r }, ...CX_DOORWAYS.map((d): Shape => ({ k: 'rr', rect: doorwayRect(d), r: 0 }))], over: [], stairs: [], holes: [], solid: [core(mainCore)], core: mainCore, spot: [MX + 3.6, MZ + 3.4], turn: 0, index: null });
  out.push({ id: 'main:p2', tower: 'main', name: 'Mezzanine', zone: 'Mezzanine', y: podY(1), areas: [rrIn(MAIN_PODIUM), ...GALLERY_FLOORS.map((rect): Shape => ({ k: 'rr', rect, r: 0 }))], over: [coreBridge], stairs: [], holes: [atrium], solid: [core(mainCore)], core: mainCore, spot: [MX + 4.4, MZ + 7.2], turn: 0, index: null });
  out.push({ id: 'main:p3', tower: 'main', name: 'Dome gallery', zone: 'Dome gallery', y: podY(2), areas: [rrIn(MAIN_PODIUM)], over: [coreBridge], stairs: [], holes: [atrium], solid: [core(mainCore)], core: mainCore, spot: [MX + 4.4, MZ + 7.2], turn: 0, index: null });
  for (const id of ['west', 'east'] as const) {
    const [cx, cz] = mid(PODIUMS[id]);
    const c = { cx, cz, r: SIDE_CORE_R };
    for (const k of [1, 2]) out.push({ id: `${id}:p${k + 1}`, tower: id, name: k === 1 ? 'Galleries' : 'Upper floor', zone: null, y: podY(k), areas: [rrIn(PODIUMS[id])], over: [], stairs: [], holes: [], solid: [core(c)], core: c, spot: null, turn: 0, index: null });
  }
  // The towers' floors and roofs
  for (const t of TOWERS) {
    const H = t.half;
    const c = { cx: t.cx, cz: t.cz, r: coreR(t) };
    for (let i = 0; i < t.floors; i++) {
      const th = towerTurn(t, i);
      const name = zoneOf(t.id, i)[2];
      const over: Shape[] = [];
      // (the sky bridges: their walkways from this tower's glass to the other's)
      for (const br of BRIDGES) if (br.floor === i && (t.id === 'main' || br.twin === t.id)) for (const s of [-1, 1]) {
        const [za, zb] = bridgeZ(0).map((d) => br.z + s * d).sort((p, q) => p - q);
        over.push({ k: 'rr', rect: [br.x0, za, br.x1, zb], r: 0 });
      }
      out.push({
        id: towerFloorId(t.id, i),
        tower: t.id,
        name: `${i + 1} · ${name}`,
        zone: name,
        y: towerY(t, i),
        areas: [box(t.cx, t.cz, th, [-H + GLASS_IN, H - GLASS_IN, -H + GLASS_IN, H - GLASS_IN])],
        over,
        stairs: [],
        holes: [],
        solid: [core(c)],
        core: c,
        spot: toWorld(t.cx, t.cz, th, 0, -(H - (t.id === 'main' ? 2.0 : 1.6))),
        turn: th,
        index: i,
      });
    }
    const th = towerTurn(t, t.floors);
    const legs = [-1, 1].flatMap((sx) => [-1, 1].map((sz): Shape => ({ k: 'c', ...xz(toWorld(t.cx, t.cz, th, sx * (H - 0.2), sz * (H - 0.2))), r: 0.3 })));
    out.push({ id: `${t.id}:roof`, tower: t.id, name: 'Roof', zone: null, y: roofY(t), areas: [box(t.cx, t.cz, th, [-H + ROOF_RAIL_IN, H - ROOF_RAIL_IN, -H + ROOF_RAIL_IN, H - ROOF_RAIL_IN])], over: [], stairs: [], holes: [], solid: [core(c), ...legs], core: c, spot: null, turn: th, index: null });
  }
  // Each flight is stood on from both its floors, and opens the one above over it
  for (const f of CX_FLIGHTS) {
    for (const id of [f.lower, f.upper]) out.find((q) => q.id === id)!.stairs.push(flightShape(f));
    if (holed(f)) out.find((q) => q.id === f.upper)!.holes.push(flightHole(f));
  }
  return out.sort((p, q) => p.y - q.y);
}
const xz = ([cx, cz]: Pt) => ({ cx, cz });
export const CX_FLOORS: CxFloor[] = buildFloors();
export const cxFloor = (id: string) => CX_FLOORS.find((f) => f.id === id)!;

/** The complex's reach (a quick test first): the three podiums and what's between */
const BOUNDS: Rect = [PODIUMS.west[0] - 1, Math.min(PODIUMS.west[1], MAIN_PODIUM[1]) - 1, PODIUMS.east[2] + 1, Math.max(PODIUMS.west[3], MAIN_PODIUM[3]) + 1];
const inBounds = (x: number, z: number) => x > BOUNDS[0] && x < BOUNDS[2] && z > BOUNDS[1] && z < BOUNDS[3];

/** Floor `f` there to stand on at x, z (no margin) */
export function onFloor(f: CxFloor, x: number, z: number): boolean {
  if (f.solid.some((s) => inShape(s, x, z))) return false;
  if (f.over.some((s) => inShape(s, x, z))) return true;
  return f.areas.some((s) => inShape(s, x, z)) && !f.holes.some((s) => inShape(s, x, z));
}
/** Somewhere to be from floor `f`: on it, or on one of its flights */
const walkable = (f: CxFloor, x: number, z: number) => onFloor(f, x, z) || (f.stairs.some((s) => inShape(s, x, z)) && !f.solid.some((s) => inShape(s, x, z)));

/** How far over a floor you still stand on it (a step), and how high over it you're still on it (under the next) */
const STEP = 0.5;
const BAND_UP = 1.25;
const BAND_DOWN = 0.35;
/** The floors someone `y` high is on the level of */
function levelFloors(y: number): CxFloor[] {
  const out: CxFloor[] = [];
  for (const f of CX_FLOORS) {
    if (f.y - BAND_DOWN > y) break;
    if (y < f.y + BAND_UP) out.push(f);
  }
  return out;
}
/** A flight's height at x, z (null: off it) */
export function flightY(f: CxFlight, x: number, z: number): number | null {
  const [lx, lz] = toLocal(f.cx, f.cz, f.th, x, z);
  const [x0, x1, z0, z1] = f.b;
  if (lx < x0 || lx > x1 || lz < z0 || lz > z1) return null;
  return f.y0 + ((lz - z0) / (z1 - z0)) * (f.y1 - f.y0);
}

/** The floor under x, z for someone `yNow` high: the highest floor or stair there at most a step over him (null: none) */
export function cxFloorAt(x: number, z: number, yNow: number): number | null {
  if (!inBounds(x, z)) return null;
  let best: number | null = null;
  for (const f of CX_FLOORS) {
    if (f.y > yNow + STEP) break;
    if (onFloor(f, x, z)) best = f.y;
  }
  for (const f of CX_FLIGHTS) {
    const y = flightY(f, x, z);
    if (y !== null && y <= yNow + STEP && (best === null || y > best)) best = y;
  }
  return best;
}

/* ---------- What keeps you on your floor ---------- */

/** A rail: a line he doesn't cross while `y0`..`y1` high (a stair's sides, an opening's edge, the doorways shut) */
export interface CxRail {
  a: Pt;
  b: Pt;
  y0: number;
  y1: number;
}
function buildRails(): CxRail[] {
  const out: CxRail[] = [];
  for (const f of CX_FLIGHTS) {
    const [x0, x1, z0, z1] = f.b;
    const w = (lx: number, lz: number) => toWorld(f.cx, f.cz, f.th, lx, lz);
    // Its sides, from the floor below to the one above; its top end, under it on the floor below; the opening's
    // foot end, on the floor above
    for (const lx of [x0, x1]) out.push({ a: w(lx, z0), b: w(lx, z1), y0: f.y0 - BAND_DOWN, y1: f.y1 + BAND_UP });
    out.push({ a: w(x0, z1), b: w(x1, z1), y0: f.y0 - BAND_DOWN, y1: f.y0 + 0.8 });
    if (holed(f)) out.push({ a: w(x0 - 0.05, z0 + HOLE_FROM), b: w(x1 + 0.05, z0 + HOLE_FROM), y0: f.y1 - BAND_DOWN, y1: f.y1 + BAND_UP });
  }
  return out;
}
export const CX_RAILS: CxRail[] = buildRails();
/** The doorways shut (the owner's live settings: the Emporium closed) */
const STATE = { open: true };
export function setComplexOpen(on: boolean) {
  STATE.open = on;
}
export const complexOpen = () => STATE.open;
const SHUT: CxRail[] = CX_DOORWAYS.map((d) => {
  const [x0, z0, x1, z1] = doorwayRect(d, 0);
  return { a: [x0, z0] as Pt, b: [x1, z1] as Pt, y0: -1, y1: podY(0) + BAND_UP };
});

const segDist = ([ax, az]: Pt, [bx, bz]: Pt, x: number, z: number) => {
  const [dx, dz] = [bx - ax, bz - az];
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
};
const RING = Array.from({ length: 8 }, (_, k): Pt => [Math.cos((k * Math.PI) / 4), Math.sin((k * Math.PI) / 4)]);

/**
 * Whether someone `y` high (his feet) stepping to x, z, `m` round, is stopped: off the edge of the floor he's on (its
 * glass, an opening, a core), or across a rail. Only once he's on one of the complex's floors (outside, the city's
 * solids; the grand hall's walls are solids too)
 */
export function cxWall(x: number, z: number, y: number, m = 0): boolean {
  if (!inBounds(x, z)) return false;
  for (const r of CX_RAILS) if (y >= r.y0 && y < r.y1 && segDist(r.a, r.b, x, z) < m) return true;
  if (!STATE.open) for (const r of SHUT) if (y >= r.y0 && y < r.y1 && segDist(r.a, r.b, x, z) < m) return true;
  const fs = levelFloors(y).filter((f) => f.id !== 'main:p1');
  if (!fs.some((f) => walkable(f, x, z))) {
    // (on none: outside, or stepping off one: off if he was near enough to have been on it)
    return fs.some((f) => RING.some(([dx, dz]) => walkable(f, x - dx * m * 2, z - dz * m * 2)));
  }
  return RING.some(([dx, dz]) => !fs.some((f) => walkable(f, x + dx * m, z + dz * m)));
}

/* ---------- The lifts ---------- */

export interface CxLift {
  tower: TowerId;
  name: string;
  /** The floors it stops at, lowest first */
  stops: string[];
}
export const CX_LIFTS: CxLift[] = TOWERS.map((t) => ({
  tower: t.id,
  name: t.id === 'main' ? 'The Emporium' : t.id === 'west' ? 'West tower' : 'East tower',
  stops: CX_FLOORS.filter((f) => f.tower === t.id).map((f) => f.id),
}));
export const cxLift = (t: TowerId) => CX_LIFTS.find((l) => l.tower === t)!;

/** The lift's stop someone `y` high is at (null: none of its floors) */
export function cxStopAt(t: TowerId, y: number): string | null {
  return cxLift(t).stops.find((id) => {
    const f = cxFloor(id);
    return y >= f.y - BAND_DOWN && y < f.y + BAND_UP;
  }) ?? null;
}

/** The doors round a floor's core, north, east, south, west: each one's spot in front of it and the way out of it */
const DOOR_OUT = 0.45;
const DIRS: { dx: number; dz: number; yaw: number }[] = [
  { dx: 0, dz: -1, yaw: 0 },
  { dx: 1, dz: 0, yaw: -Math.PI / 2 },
  { dx: 0, dz: 1, yaw: Math.PI },
  { dx: -1, dz: 0, yaw: Math.PI / 2 },
];
/** A clear spot `m` round on floor `f` */
export const clearOn = (f: CxFloor, x: number, z: number, m: number) => onFloor(f, x, z) && RING.every(([dx, dz]) => onFloor(f, x + dx * m, z + dz * m)) && !CX_RAILS.some((r) => f.y >= r.y0 && f.y < r.y1 && segDist(r.a, r.b, x, z) < m);
/** A floor's lift doors you can stand at (south first) */
export function liftDoors(f: CxFloor): { x: number; z: number; yaw: number }[] {
  return [2, 1, 3, 0].map((k) => DIRS[k]).flatMap(({ dx, dz, yaw }) => {
    const [x, z] = [f.core.cx + dx * (f.core.r + DOOR_OUT), f.core.cz + dz * (f.core.r + DOOR_OUT)];
    return clearOn(f, x, z, 0.3) ? [{ x, z, yaw }] : [];
  });
}
/** Where a ride to floor `id` lets you out (`y` over the slab, as walk.ts `placeAt()`) */
export function cxArrival(id: string): { x: number; z: number; y: number; yaw: number } {
  const f = cxFloor(id);
  const d = liftDoors(f)[0];
  return { x: d.x, z: d.z, y: f.y - S, yaw: d.yaw };
}

/** The prompts on the floors someone `y` high is on the level of: the lifts' doors and the zones' coming-soon spots */
export function cxPlaces(y: number): { id: string; x: number; z: number; label: string }[] {
  return levelFloors(y).flatMap((f) => [
    ...liftDoors(f).map((d) => ({ id: `cx-lift:${f.tower}`, x: d.x, z: d.z, label: 'Lift' })),
    ...(f.spot && f.zone ? [{ id: `cx-soon:${f.id}`, x: f.spot[0], z: f.spot[1], label: f.zone }] : []),
  ]);
}
/** The tower's floor someone `y` high is on, at x, z (null: none of its) */
export function cxFloorOf(t: TowerId, x: number, z: number, y: number): CxFloor | null {
  return levelFloors(y).find((f) => f.tower === t && onFloor(f, x, z)) ?? null;
}

/* ---------- The walk camera, inside ---------- */

type CamBox = [number, number, number, number, number, number];
const camCache = new Map<string, CamBox[]>();
/** A turned square's edge in pieces, each piece's box from `y0` to `y1` (skipping where `skip` stands) */
function edgeBoxes(cx: number, cz: number, th: number, H: number, y0: number, y1: number, skip: Shape[]): CamBox[] {
  const out: CamBox[] = [];
  const n = Math.ceil((2 * H) / 0.6);
  for (let k = 0; k < 4; k++) {
    for (let j = 0; j < n; j++) {
      const u0 = -H + (j * 2 * H) / n;
      const u1 = u0 + (2 * H) / n;
      const at = (u: number): Pt => (k === 0 ? [u, -H] : k === 1 ? [H, u] : k === 2 ? [u, H] : [-H, u]);
      const [a, b] = [toWorld(cx, cz, th, ...at(u0)), toWorld(cx, cz, th, ...at(u1))];
      const m: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      if (skip.some((s) => inShape(s, m[0], m[1]))) continue;
      out.push([Math.min(a[0], b[0]) - 0.04, Math.min(a[1], b[1]) - 0.04, Math.max(a[0], b[0]) + 0.04, Math.max(a[1], b[1]) + 0.04, y1, y0]);
    }
  }
  return out;
}
/** The walk camera's boxes on the tower's floor someone's on at x, z, `y` high: its glass and its ceiling */
export function cxCameraAt(x: number, z: number, y: number): CamBox[] {
  if (!inBounds(x, z) || y < PODIUM_H) return [];
  const f = levelFloors(y).find((q) => q.index !== null && onFloor(q, x, z));
  if (!f) return [];
  let boxes = camCache.get(f.id);
  if (!boxes) {
    const t = towerById(f.tower);
    const H = t.half;
    const top = f.index! + 1 < t.floors ? towerY(t, f.index! + 1) : roofY(t);
    const reach = H * Math.SQRT2;
    boxes = [...edgeBoxes(t.cx, t.cz, f.turn, H, f.y - 0.1, top, f.over.filter((s) => s.k === 'rr')), [t.cx - reach, t.cz - reach, t.cx + reach, t.cz + reach, top + 0.05, top - 0.12]];
    camCache.set(f.id, boxes);
  }
  return boxes;
}
