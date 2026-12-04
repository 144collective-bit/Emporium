/*
 * Inside the Emporium complex, walked (docs/emporium-plan.md Phase 4, the owner's calls, 2026-12-01: walked in
 * mall-style, every floor of the three towers and their roofs reached, empty floors finished halls with their game's
 * spot saying coming soon). DOM-free, tested in tests/complexinside.test.ts; loaded near the complex (the owner's call,
 * 2026-12-02), answering complexplan.ts's hooks (what the boot holds: the stairs, the levels, the reach); where the
 * buildings stand is complex.ts, the outside's drawing towers.ts and podiums.ts, the inside's detail complexinside3d.ts.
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
 * - **The lifts**, their doors' prompts and the zones' coming-soon spots: complexlifts.ts (loaded near the complex).
 */
import { BRIDGE, BRIDGES, CX_DOORWAYS, GALLERIES, MAIN_PODIUM, PODIUM, PODIUMS, TOWERS, doorwayRect, towerTurn, type Tower } from './complex';
import { hallBlocks } from './arcadehall';
import { FAME_FLOORS, dailyFoot, fameFeet } from './halloffame';
import { hallFeet } from './poolhall';
import { GAME_FLOORS, laneFeet, westFeet } from './gamefloors';
import { simFeet } from './simrig';
import { theatreFeet, theatreSeat } from './theatre';
import { eastFeet } from './eastfloors';
import { SKY_FLOORS, skyFeet, skySeat } from './skyfloors';
import { miniFeet } from './minigolf';
import { hangarFeet } from './drone';
import { BAND, BAR_UP, CEIL, FREE_FLOORS, HEAD, LEDGE_UP, freeFeet } from './freerun';
import { TAG_FLOORS, tagFeet } from './lasertag';
import { ATRIUM_R, CX_FLIGHTS, CX_VOIDS, HOLE_FROM, complexOpen, coreR, holed, inComplex, podY, roofY, setCxHooks, toLocal, toWorld, towerFloorId, towerY, zoneOf, type CxFlight } from './complexplan';
export { CX_DOORWAYS, doorwayRect };
export { ATRIUM_R, CX_FLIGHTS, CX_VOIDS, complexOpen, coreR, holeCorners, holed, inComplex, podY, roofY, setComplexOpen, toLocal, toWorld, towerY, zoneOf, ZONE_STARTS } from './complexplan';
export type { CxFlight } from './complexplan';

type Rect = [number, number, number, number];
type Pt = [number, number];
type TowerId = Tower['id'];


/** A shape on a floor: a rounded rectangle, a box turned `th` round x, z (its local x0..x1, z0..z1), a circle */
export type Shape = { k: 'rr'; rect: Rect; r: number } | { k: 'tb'; cx: number; cz: number; th: number; b: Rect } | { k: 'c'; cx: number; cz: number; r: number };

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
  /** Its lifts' tower */
  tower: TowerId;
  /** A tower's floor's zone (`zoneOf()`; null: a podium's floor or a roof) */
  zone: number | null;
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

/* ---------- The levels ---------- */

const mid = ([x0, z0, x1, z1]: Rect): Pt => [(x0 + x1) / 2, (z0 + z1) / 2];
const [MX, MZ] = mid(MAIN_PODIUM);
/** The side podiums' cores (podiums.ts: the twins' come down through them wider) */
export const SIDE_CORE_R = 1.5;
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

/** A flight's footprint, and the floor above's opening over it */
export const flightShape = (f: CxFlight): Shape => box(f.cx, f.cz, f.th, f.b);
export const flightHole = (f: CxFlight): Shape => box(f.cx, f.cz, f.th, [f.b[0] - 0.05, f.b[1] + 0.05, f.b[2] + HOLE_FROM, f.b[3]]);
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
  out.push({ id: 'main:p1', tower: 'main', zone: null, y: podY(0), areas: [{ k: 'rr', rect: MAIN_PODIUM, r: PODIUM.r }, ...CX_DOORWAYS.map((d): Shape => ({ k: 'rr', rect: doorwayRect(d), r: 0 }))], over: [], stairs: [], holes: [], solid: [core(mainCore)], core: mainCore, spot: null, turn: 0, index: null });
  out.push({ id: 'main:p2', tower: 'main', zone: null, y: podY(1), areas: [rrIn(MAIN_PODIUM), ...GALLERY_FLOORS.map((rect): Shape => ({ k: 'rr', rect, r: 0 }))], over: [coreBridge], stairs: [], holes: [atrium], solid: [core(mainCore)], core: mainCore, spot: null, turn: 0, index: null });
  out.push({ id: 'main:p3', tower: 'main', zone: null, y: podY(2), areas: [rrIn(MAIN_PODIUM)], over: [coreBridge], stairs: [], holes: [atrium], solid: [core(mainCore)], core: mainCore, spot: [MX + 4.4, MZ + 7.2], turn: 0, index: null });
  for (const id of ['west', 'east'] as const) {
    const [cx, cz] = mid(PODIUMS[id]);
    const c = { cx, cz, r: SIDE_CORE_R };
    for (const k of [1, 2]) out.push({ id: `${id}:p${k + 1}`, tower: id, zone: null, y: podY(k), areas: [rrIn(PODIUMS[id])], over: [], stairs: [], holes: [], solid: [core(c)], core: c, spot: null, turn: 0, index: null });
  }
  // The towers' floors and roofs
  for (const t of TOWERS) {
    const H = t.half;
    const c = { cx: t.cx, cz: t.cz, r: coreR(t) };
    for (let i = 0; i < t.floors; i++) {
      const th = towerTurn(t, i);
      const over: Shape[] = [];
      // (the sky bridges: their walkways from this tower's glass to the other's)
      for (const br of BRIDGES) if (br.floor === i && (t.id === 'main' || br.twin === t.id)) for (const s of [-1, 1]) {
        const [za, zb] = bridgeZ(0).map((d) => br.z + s * d).sort((p, q) => p - q);
        over.push({ k: 'rr', rect: [br.x0, za, br.x1, zb], r: 0 });
      }
      out.push({
        id: towerFloorId(t.id, i),
        tower: t.id,
        zone: zoneOf(t.id, i),
        y: towerY(t, i),
        areas: [box(t.cx, t.cz, th, [-H + GLASS_IN, H - GLASS_IN, -H + GLASS_IN, H - GLASS_IN])],
        over,
        stairs: [],
        holes: [],
        // (the hall of fame's boards and cases on the main tower's 14 and 15: halloffame.ts)
        // (and the west's pool tables and darts' backboards on its floors 1 to 6: poolhall.ts)
        // (and the laser tag arena's cover on its 5 to 7: lasertag.ts)
        solid: [core(c), ...(t.id === 'main' ? [...fameFeet(), ...tagFeet(), ...laneFeet(), ...miniFeet(), ...hangarFeet(), ...freeFeet('pane'), ...skyFeet('main')] : t.id === 'west' ? [...hallFeet(), ...westFeet(), ...skyFeet('west')] : [...simFeet(), ...theatreFeet(), ...eastFeet(), ...skyFeet('east')]).filter((q) => q.floor === i).map((q) => box(t.cx, t.cz, th, [q.b[0], q.b[2], q.b[1], q.b[3]]))],
        core: c,
        spot: (t.id === 'main' && (i === FAME_FLOORS.boards || i === FAME_FLOORS.cases || TAG_FLOORS.includes(i) || GAME_FLOORS.main.includes(i))) || (t.id === 'west' && GAME_FLOORS.west.includes(i)) || (t.id === 'east' && GAME_FLOORS.east.includes(i)) || SKY_FLOORS[t.id].includes(i) ? null : toWorld(t.cx, t.cz, th, 0, -(H - (t.id === 'main' ? 2.0 : 1.6))),
        turn: th,
        index: i,
      });
    }
    const th = towerTurn(t, t.floors);
    const legs = [-1, 1].flatMap((sx) => [-1, 1].map((sz): Shape => ({ k: 'c', ...xz(toWorld(t.cx, t.cz, th, sx * (H - 0.2), sz * (H - 0.2))), r: 0.3 })));
    out.push({ id: `${t.id}:roof`, tower: t.id, zone: null, y: roofY(t), areas: [box(t.cx, t.cz, th, [-H + ROOF_RAIL_IN, H - ROOF_RAIL_IN, -H + ROOF_RAIL_IN, H - ROOF_RAIL_IN])], over: [], stairs: [], holes: [], solid: [core(c), ...legs], core: c, spot: null, turn: th, index: null });
  }
  // Each flight is stood on from both its floors, and opens the one above over it
  for (const f of CX_FLIGHTS) {
    for (const id of [f.lower, f.upper]) out.find((q) => q.id === id)!.stairs.push(flightShape(f));
    if (holed(f)) out.find((q) => q.id === f.upper)!.holes.push(flightHole(f));
  }
  // The laser tag arena's open shafts (complexplan.ts `CX_VOIDS`): holes in their floor, a wall to walk into
  for (const v of CX_VOIDS) {
    const t = TOWERS.find((q) => q.id === v.tower)!;
    out.find((q) => q.id === towerFloorId(v.tower, v.floor))!.holes.push(box(t.cx, t.cz, towerTurn(t, v.floor), v.b));
  }
  return out.sort((p, q) => p.y - q.y);
}
const xz = ([cx, cz]: Pt) => ({ cx, cz });
export const CX_FLOORS: CxFloor[] = buildFloors();
export const cxFloor = (id: string) => CX_FLOORS.find((f) => f.id === id)!;

const inBounds = (x: number, z: number) => inComplex(x, z);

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
export const BAND_UP = 1.25;
export const BAND_DOWN = 0.35;
/** The floors someone `y` high is on the level of */
export function levelFloors(y: number): CxFloor[] {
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
  // (the free-run's ledges, stood on: freerun.ts)
  for (const r of LEDGES) if (r.top <= yNow + STEP && (best === null || r.top > best) && inShape(r.shape, x, z)) best = r.top;
  return best;
}

/* ---------- The free-run's pieces (freerun.ts, docs/emporium-plan.md Phase 12) ---------- */

const mainT = TOWERS.find((t) => t.id === 'main')!;
interface Raised {
  floor: number;
  /** The floor's height and the piece's top (a beam's underside), world */
  y: number;
  top: number;
  shape: Shape;
  /** On the plate: x0, z0, x1, z1 */
  b: [number, number, number, number];
}
const raisedOf = (kind: 'ledge' | 'bar' | 'beam'): Raised[] =>
  freeFeet(kind).map((p) => ({ floor: p.floor, y: towerY(mainT, p.floor), top: towerY(mainT, p.floor) + p.h, shape: box(mainT.cx, mainT.cz, towerTurn(mainT, p.floor), [p.b[0], p.b[2], p.b[1], p.b[3]]), b: p.b }));
const LEDGES = raisedOf('ledge');
const BARS = raisedOf('bar');
const BEAMS = raisedOf('beam');
/** Within `m` of a shape */
const nearShape = (s: Shape, x: number, z: number, m: number) => inShape(s, x, z) || (m > 0 && RING.some(([dx, dz]) => inShape(s, x + dx * m, z + dz * m)));
/** A free-run beam over someone `y` high (his feet) at x, z, `m` round: he passes under it only crouched or sliding */
export function cxDuck(x: number, z: number, y: number, m = 0): boolean {
  return BEAMS.some((r) => y >= r.y - BAND_DOWN && y < r.top && nearShape(r.shape, x, z, m));
}
/**
 * The free-run's bars on the floor someone `y` high is on, as vault.ts's boxes on its plate (x0, z0, x1, z1, the top's
 * height in the world) with the plate's middle and turn: walk.ts goes over them as it does a low thing outside
 */
export function cxLows(y: number): { cx: number; cz: number; th: number; boxes: [number, number, number, number, number][] } | null {
  const on = BARS.filter((r) => y >= r.y - BAND_DOWN && y < r.y + BAND_UP);
  if (!on.length) return null;
  return { cx: mainT.cx, cz: mainT.cz, th: towerTurn(mainT, on[0].floor), boxes: on.map((r) => [...r.b, r.top]) };
}

/**
 * The highest someone's feet go at x, z, `y` high on the free-run's band: his head (`HEAD`) under the ceiling, the
 * floor above's slab (`CEIL` under its top). A jump off a ledge stops there (walk.ts), never up through the slab onto
 * the floor above. Null off the band (elsewhere a jump from the floor never reaches the slab over it)
 */
export function cxCeil(x: number, z: number, y: number): number | null {
  for (const i of FREE_FLOORS) {
    const f = towerY(mainT, i);
    if (y < f - BAND_DOWN || y >= f + BAND_UP) continue;
    const [lx, lz] = toLocal(mainT.cx, mainT.cz, towerTurn(mainT, i), x, z);
    return Math.max(Math.abs(lx), Math.abs(lz)) >= BAND.IN - 0.3 ? towerY(mainT, i + 1) - CEIL - HEAD : null;
  }
  return null;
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
/** What stands on the floors (arcadehall.ts `hallBlocks()`) */
const BLOCKS = [...hallBlocks(), { floor: 'main:p1' as const, rect: dailyFoot() }];
const SHUT: CxRail[] = CX_DOORWAYS.map((d) => {
  const [x0, z0, x1, z1] = doorwayRect(d, 0);
  return { a: [x0, z0] as Pt, b: [x1, z1] as Pt, y0: -1, y1: podY(0) + BAND_UP };
});

export const segDist = ([ax, az]: Pt, [bx, bz]: Pt, x: number, z: number) => {
  const [dx, dz] = [bx - ax, bz - az];
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
};
export const RING = Array.from({ length: 8 }, (_, k): Pt => [Math.cos((k * Math.PI) / 4), Math.sin((k * Math.PI) / 4)]);

/**
 * Whether someone `y` high (his feet) stepping to x, z, `m` round, is stopped: off the edge of the floor he's on (its
 * glass, an opening, a core), or across a rail. Only once he's on one of the complex's floors (outside, the city's
 * solids; the grand hall's walls are solids too)
 */
export function cxWall(x: number, z: number, y: number, m = 0, overBars = false): boolean {
  if (!inBounds(x, z)) return false;
  // (the free-run's ledges to his feet until they're near the top, its bars until they're near theirs: freerun.ts;
  // over a bar on the way over one, walk.ts `tryOver()`)
  for (const r of LEDGES) if (y >= r.y - BAND_DOWN && y < r.top - LEDGE_UP && nearShape(r.shape, x, z, m)) return true;
  if (!overBars) for (const r of BARS) if (y >= r.y - BAND_DOWN && y < r.top - BAR_UP && nearShape(r.shape, x, z, m)) return true;
  for (const r of CX_RAILS) if (y >= r.y0 && y < r.y1 && segDist(r.a, r.b, x, z) < m) return true;
  if (!complexOpen()) for (const r of SHUT) if (y >= r.y0 && y < r.y1 && segDist(r.a, r.b, x, z) < m) return true;
  const lv = levelFloors(y);
  // (what stands on the floor: the arcade's cabinets, its snack bar and benches, the mezzanine's lounges: arcadehall.ts)
  for (const b of BLOCKS) if (x > b.rect[0] - m && x < b.rect[2] + m && z > b.rect[1] - m && z < b.rect[3] + m && lv.some((f) => f.id === b.floor)) return true;
  const fs = lv.filter((f) => f.id !== 'main:p1');
  if (!fs.some((f) => walkable(f, x, z))) {
    // (on none: outside, or stepping off one: off if he was near enough to have been on it)
    return fs.some((f) => RING.some(([dx, dz]) => walkable(f, x - dx * m * 2, z - dz * m * 2)));
  }
  return RING.some(([dx, dz]) => !fs.some((f) => walkable(f, x + dx * m, z + dz * m)));
}

// (complexplan.ts's hooks answered from here on: walk.ts's walls, the ground's `complex` layer)
setCxHooks({ wall: cxWall, floorAt: cxFloorAt, duck: cxDuck, lows: cxLows, ceil: cxCeil, seat: (x, z, y, stand) => theatreSeat(x, z, y, stand) ?? skySeat(x, z, y, stand) });
