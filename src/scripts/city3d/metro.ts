/*
 * The Sector 7 Metro (docs/growth-plan.md Phases 8 and 9; DOM-free, tested
 * in tests/metro.test.ts): an elevated line on a viaduct from the kart park
 * in the north, down the east ring avenue's median over downtown's east side
 * and the river to South Bank; there it bends west (the owner's call, with
 * The Trenches) and runs south of the town's south row and on over Trench
 * Avenue's median to The Trenches, and on (docs/docks-plan.md Phase 2, the
 * owner's call: "metro via the docks") over the highway to Southbank Docks,
 * round a bend north, over the river on the red steel arch, round onto the
 * north bank avenue's median east into Uptown, and up the one-way pair's
 * street to Uptown station. The Airport's branch carries straight on south
 * from the bend.
 *
 * - **Tracks** (`TRACKS`): centre lines on the ground plan, `main` (north to
 *   south, then round the bend and west) and `branch` (from the switch,
 *   `SWITCH_S` along main, south to the Airport); a place on them is a track
 *   and a distance along it (`s`), `pointOn()` turns it into a point and the
 *   way the track runs there.
 * - **Stations** (`STATIONS`): each a platform beside its track (on the
 *   left of the way the track runs, the side `PLATFORM_SIDE`), a stair tower
 *   on the ground with its door at street level (where you board: "Metro"),
 *   the way out of the door (`face`). Starlight Mall's is built into the
 *   mall's Skywalk over the east ring avenue (`inside`, docs/mall-plan.md
 *   "One mall" Phase 2): its platform floor, door and glass lift are the
 *   mall's (malllink.ts), its door up on the platform.
 * - **Pillars** (`PILLARS`): along the tracks wherever the ground under them
 *   is clear: an avenue's median (clear of its junctions), or open land off
 *   every road; never in the river; never more than 12 apart where they can
 *   stand. Where the line runs over a street with no median, portal frames
 *   (`PORTALS`: a leg each side, on the blocks' edges), and over the river to
 *   Uptown the arch (`ARCH`), its deck hung from it (`HANGERS`).
 * - **Crestmont's spur** (`crest`, docs/crestmont-plan.md Phase 9): from the
 *   main line north of Starlight Mall station east round the highway's north-east corner and south
 *   to Crestmont station by the Flats (`CREST`). It leaves the main line
 *   facing north: a train between it and Starlight Mall (or anywhere south)
 *   runs on north past it and turns round (`TURN`, `TURN_S`).
 * - **The train** shuttles on a timetable from the clock (`trainAt()`, the
 *   same for everyone; `METRO_CLOCK`, `metroNow()`; `nextTrain()` for a
 *   station's board): Crestmont, Starlight Mall, Downtown, South Bank, The Trenches,
 *   Southbank Docks, Kart Park, Uptown, back through Kart Park, the Docks and The Trenches to South Bank, out to the
 *   Airport, back, and up to Starlight Mall. A ride (`rideAt()`) goes straight to the
 *   station you pick (from the west to the Airport it turns round at South
 *   Bank), and the train carries on its timetable from there
 *   (`timetableAt()`).
 *
 * - **Its height** (`trackY()`, docs/highway-plan.md Phase 2): the deck at
 *   `DECK_Y` but where it crosses the raised ring highway and its ramps,
 *   where it rises to `HIGH_Y` over them on eased climbs (`RISE`) and stays
 *   up between two near each other (`PLATEAUS`); a station beside a climb is
 *   raised with it (Starlight Mall, Southbank Docks, Kart Park, the Airport).
 *
 * Built over the avenues' medians and on open land clear of the pads and
 * the blocks, so nothing that exists moves.
 */
import { MEDIAN, NS_ROADS, RING_HI, RIVER, WIDEN } from './layout';
import { DOCKS_NAME, EL_STATION, EL_X } from './docks';
import { PLAN, distToStreet, type Street } from './streetplan';
import { AVENUE_Z, NS_X } from './trenches';
import type { Box } from './solids';
import { LINK_LIFT, LINK_Z } from './mall';
import { BUILT, baked } from './baked';
import { DECK_HALF as RING_HALF, DECK_Y as RING_DECK, ringS } from './viaduct';

export type Pt = [number, number];
export type TrackId = 'main' | 'branch' | 'crest';

/** The east ring avenue the line runs down (x) */
export const LINE_X = NS_ROADS[NS_ROADS.length - 1].c;
/** The viaduct: the top of its deck, its half width, how thick the deck is */
export const DECK_Y = 5.2;
export const DECK_HALF = 1.0;
export const DECK_T = 0.5;
/** The deck's height where it crosses the raised ring highway and its ramps: the tallest in its traffic under it with room */
export const HIGH_Y = 7.4;
/** Pillar half width (in a median, 0.5 across) */
export const PILLAR_HALF = 0.25;
/** The platforms: from the deck's edge out, 2 wide, either side of the station's middle along the track */
export const PLATFORM = { from: DECK_HALF, to: DECK_HALF + 2, half: 5.2 };
/** A platform's floor over the deck: the train's floor (metro3d.ts `PLATFORM_Y`) */
export const PLATFORM_UP = 0.4;
/** Which side of the track the platforms are on: the left of the way the track runs (-1; +1 is its right) */
export const PLATFORM_SIDE = -1;

/** Where the line splits (z on the east avenue): the branch carries on south, the main line bends west */
export const SWITCH_Z = 116 + WIDEN;
/** The bend's radius: it comes out of it running west along Trench Avenue */
export const BEND_R = AVENUE_Z - SWITCH_Z;
/** The north end of the main line (where Starlight Mall's station was until it moved into the Skywalk, and Kart Park's before; trains to and from Crestmont turn round by it, `TURN_S`) */
export const NORTH_END = -204;
/**
 * West of The Trenches (docs/docks-plan.md Phase 2, the owner's pick: "metro via the docks"; Uptown's extension of
 * docs/finance-plan.md Phase 7 rerouted): on west along Trench Avenue's line past West Street, over row W and the
 * highway's west side, across Dock Road to Southbank Docks station on the east quay, round a bend north (`WEST_R`) at
 * `WEST_END` onto the docks' line (`EL_X`, docks.ts), over the south bank avenue and the river on the red arch with
 * nothing in the water (`ARCH`), round a bend east (`NORTH_R`) onto the north bank avenue's median (`RING_HI`), east
 * along it over the highway's junction into Uptown, round a bend north (`UP_R`) into the one-way pair's northbound
 * street at `UP_X`, and up it on portal frames (`PORTALS`) to Uptown station, the line's end at `UP_END` (z)
 */
export const UP_X = NS_X[1];
export const UP_R = 6;
export const UP_END = 46;
export const WEST_R = 8;
export const WEST_END = EL_X + WEST_R;
export const NORTH_R = 5.5;
/**
 * The Airport's branch (since the airport moved out to the world's south edge, docs/airport-plan.md Phase 3 step 2):
 * straight on south from the switch down the avenue's median to `BRANCH.south`, a quarter bend east (`BRANCH.r`),
 * and east along `BRANCH.z` over the airport's old land and the highway's bend, over Airport Drive, to the station
 * by the drive just north of the terminal's forecourt, the line's end at `AIRPORT_END` (x)
 */
export const BRANCH = { south: 256, r: 20, z: 276 };
export const AIRPORT_END = 324;
/**
 * Crestmont's spur (docs/crestmont-plan.md Phase 9, the owner's call): off the main line just south of Starlight Mall
 * station (Kart Park's until the park moved west) (`CREST.z`), a tight bend east (`CREST.r`) into the corridor between Kart Road and the ring highway's north
 * side (`CREST.corridor`), east past the kart park's old land, round outside the highway's north-east corner on a bend about its
 * own centre (`CREST.cx`, `CREST.cz`), south down the strip between the highway and Alder Way (`CREST.x`), and a tight
 * bend east over Alder Way into the block kept for it (crest-0-0) to Crestmont station, the line's end at `CREST_END`
 * (x). It leaves the main line facing north: a run from it to anywhere but Starlight Mall turns round there.
 */
export const CREST = { z: -192, r: 9, corridor: -183, cx: 205, cz: -100, x: 288, south: -46.5, station: -36.5 };
export const CREST_END = 320;

export interface Track {
  id: TrackId;
  pts: Pt[];
  /** Distance along it to each point */
  cum: number[];
  len: number;
}
const track = (id: TrackId, pts: Pt[]): Track => {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { id, pts, cum, len: cum[cum.length - 1] };
};
/** The bend: a quarter circle from running south to running west, about every half tile */
const BEND: Pt[] = Array.from({ length: 45 }, (_, k): Pt => {
  const a = ((k + 1) / 45) * (Math.PI / 2);
  return [LINE_X - BEND_R + BEND_R * Math.cos(a), SWITCH_Z + BEND_R * Math.sin(a)];
});
/** A quarter circle about (cx, cz) from angle a0 to a1, about every half tile, its first point left out */
const arc = (cx: number, cz: number, r: number, a0: number, a1: number): Pt[] =>
  Array.from({ length: 45 }, (_, k): Pt => {
    const a = a0 + ((k + 1) / 45) * (a1 - a0);
    return [cx + r * Math.cos(a), cz + r * Math.sin(a)];
  });
export const TRACKS: Record<TrackId, Track> = {
  main: track('main', [
    [LINE_X, NORTH_END],
    [LINE_X, SWITCH_Z],
    ...BEND,
    [WEST_END, AVENUE_Z],
    // (west to north at the docks; north to east on the north bank; east to north into Uptown)
    ...arc(WEST_END, AVENUE_Z - WEST_R, WEST_R, Math.PI / 2, Math.PI),
    [EL_X, RING_HI + NORTH_R],
    ...arc(EL_X + NORTH_R, RING_HI + NORTH_R, NORTH_R, Math.PI, (3 * Math.PI) / 2),
    [UP_X - UP_R, RING_HI],
    ...arc(UP_X - UP_R, RING_HI - UP_R, UP_R, Math.PI / 2, 0),
    [UP_X, UP_END],
  ]),
  branch: track('branch', [[LINE_X, SWITCH_Z], [LINE_X, BRANCH.south], ...arc(LINE_X + BRANCH.r, BRANCH.south, BRANCH.r, Math.PI, Math.PI / 2), [AIRPORT_END, BRANCH.z]]),
  crest: track('crest', [
    [LINE_X, CREST.z],
    ...arc(LINE_X + CREST.r, CREST.z, CREST.r, Math.PI, Math.PI / 2),
    [CREST.cx, CREST.corridor],
    ...arc(CREST.cx, CREST.cz, CREST.x - CREST.cx, -Math.PI / 2, 0),
    [CREST.x, CREST.south],
    ...arc(CREST.x + CREST.r, CREST.south, CREST.r, Math.PI, Math.PI / 2),
    [CREST_END, CREST.station],
  ]),
};
/** The switch: how far along the main line the branch leaves it (the branch starts there, at its 0) */
export const SWITCH_S = SWITCH_Z - NORTH_END;
/** Where Crestmont's spur leaves the main line (its 0) */
export const CREST_S = CREST.z - NORTH_END;
/** How far along the main line each spur leaves it */
const JUNCTION: Record<Exclude<TrackId, 'main'>, number> = { branch: SWITCH_S, crest: CREST_S };

/**
 * A point on a track `s` along it, and the way the track runs there (unit).
 * Past either end it carries on straight (a train's cars reaching past a
 * station at the end of the line); the branch before its start is the main
 * line north of the switch.
 */
export function pointOn(id: TrackId, s: number): { at: Pt; dir: Pt } {
  if (id !== 'main' && s < 0) return pointOn('main', JUNCTION[id] + s);
  const t = TRACKS[id];
  let i = 1;
  while (i < t.pts.length - 1 && t.cum[i] < s) i++;
  const [a, b] = [t.pts[i - 1], t.pts[i]];
  const l = t.cum[i] - t.cum[i - 1] || 1;
  const f = (s - t.cum[i - 1]) / l;
  return { at: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], dir: [(b[0] - a[0]) / l, (b[1] - a[1]) / l] };
}
/** The side normal of the way a track runs: +1 its right, -1 its left (travelling +x, right is +z) */
export const sideOf = (dir: Pt, side: number): Pt => [-dir[1] * side, dir[0] * side];
/** How far along a track a point is (its nearest point on it) */
export function along(id: TrackId, p: Pt) {
  const t = TRACKS[id];
  let best = { s: 0, d: Infinity };
  for (let i = 1; i < t.pts.length; i++) {
    const [a, b] = [t.pts[i - 1], t.pts[i]];
    const v: Pt = [b[0] - a[0], b[1] - a[1]];
    const l2 = v[0] * v[0] + v[1] * v[1];
    const f = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * v[0] + (p[1] - a[1]) * v[1]) / l2)) : 0;
    const d = Math.hypot(p[0] - (a[0] + v[0] * f), p[1] - (a[1] + v[1] * f));
    if (d < best.d) best = { s: t.cum[i - 1] + Math.sqrt(l2) * f, d };
  }
  return best.s;
}

export interface Station {
  id: string;
  name: string;
  track: TrackId;
  /** The platform's middle, along its track */
  s: number;
  /** The stair tower on the ground (x0, z0, x1, z1), and its door at street level */
  tower: [number, number, number, number];
  door: { x: number; z: number };
  /** The way you face walking out of the door (unit, on the ground) */
  face: Pt;
  /** Which side of the track its platform is on (`PLATFORM_SIDE` but where the ground's only clear on the other) */
  side?: 1 | -1;
  /**
   * Built into a building (Starlight Mall's, in the Skywalk: malllink.ts): its platform, lift and door are the
   * building's, metro3d.ts draws none of its own; its door is up on the platform floor, `y` over the slab, and its
   * `tower` is the lift's shaft
   */
  inside?: { y: number };
}
/** A stair tower 2.4 by 2.5 beside the east avenue, its west face at x 69.6, centred on z; its door facing west */
/** The Airport's station's middle along its track (east of Airport Drive) */
const AIRPORT_STATION_X = 312;
/** Crestmont station's middle along its track (past Alder Way) */
const CREST_STATION_X = 312;
const eastTower = (z: number): Pick<Station, 'tower' | 'door' | 'face'> => ({ tower: [69.6, z - 1.25, 72, z + 1.25], door: { x: 69.2, z }, face: [-1, 0] });
/** Uptown station's middle (z, over the pair's street at `UP_X`) */
const UPTOWN_Z = 52.5;
/** Southbank Docks' station on the east quay: its platform south of the track, its tower on the quay, its door facing north */
const docksTower: Pick<Station, 'tower' | 'door' | 'face'> = { tower: [EL_STATION - 1.2, AVENUE_Z + 5.3, EL_STATION + 1.2, AVENUE_Z + 7.8], door: { x: EL_STATION, z: AVENUE_Z + 4.9 }, face: [0, -1] };
/** The Trenches' station on Trench Avenue: its platform south of the track, the tower on the block's sidewalk edge, its door facing north */
const TRENCH_X = -93;
/** Kart Park's station on the north bank avenue's median west of the highway (docs/kart-west-plan.md Phase 1) */
const KART_STATION_X = -246;
const NORTH_AVENUE_Z = 64.5;
const kartTower: Pick<Station, 'tower' | 'door' | 'face'> = { tower: [KART_STATION_X - 1.2, NORTH_AVENUE_Z - 7.8, KART_STATION_X + 1.2, NORTH_AVENUE_Z - 5.3], door: { x: KART_STATION_X, z: NORTH_AVENUE_Z - 4.9 }, face: [0, 1] };
const trenchTower: Pick<Station, 'tower' | 'door' | 'face'> = { tower: [TRENCH_X - 1.2, AVENUE_Z + 5.3, TRENCH_X + 1.2, AVENUE_Z + 7.8], door: { x: TRENCH_X, z: AVENUE_Z + 4.9 }, face: [0, -1] };

/** Starlight Mall station's middle (z): in the Skywalk over the east ring avenue, its platform floor east of the track */
const STARLIGHT_Z = (LINK_Z[0] + LINK_Z[1]) / 2;
export const STATIONS: Station[] = [
  // (in Starlight Mall's Skywalk over the east ring avenue, docs/mall-plan.md "One mall" Phase 2, the owner's call: it
  // was at the main line's north end past the ring highway; the door on its platform, the lift its tower)
  {
    id: 'starlight',
    name: 'Starlight Mall',
    track: 'main',
    s: STARLIGHT_Z - NORTH_END,
    tower: LINK_LIFT,
    door: { x: LINE_X + DECK_HALF + 1.1, z: STARLIGHT_Z },
    face: [1, 0],
    inside: { y: HIGH_Y + PLATFORM_UP - 0.15 },
  },
  { id: 'downtown', name: 'Downtown', track: 'main', s: 33 - NORTH_END, ...eastTower(37.5) },
  { id: 'southbank', name: 'South Bank', track: 'main', s: 109 + WIDEN - NORTH_END, ...eastTower(109.5 + WIDEN) },
  { id: 'trenches', name: 'The Trenches', track: 'main', s: along('main', [TRENCH_X, AVENUE_Z]), ...trenchTower },
  { id: 'docks', name: DOCKS_NAME, track: 'main', s: along('main', [EL_STATION, AVENUE_Z]), ...docksTower },
  // (on the north bank avenue's median west of the ring highway, a walk up to the kart park's gate: its platform north
  // of the track (running east), its tower north of that on the open land, the door facing the avenue)
  { id: 'kart', name: 'Kart Park', track: 'main', s: along('main', [KART_STATION_X, NORTH_AVENUE_Z]), ...kartTower },
  // (by Airport Drive just north of the terminal's forecourt: its platform north of the track (running east), its tower
  // north of that, the door facing the track and the forecourt; taxis stop for it on the drive)
  { id: 'airport', name: 'Airport', track: 'branch', s: along('branch', [AIRPORT_STATION_X, BRANCH.z]), tower: [AIRPORT_STATION_X - 1.25, BRANCH.z - 7.5, AIRPORT_STATION_X + 1.25, BRANCH.z - 5.1], door: { x: AIRPORT_STATION_X, z: BRANCH.z - 4.7 }, face: [0, 1] },
  // (over the one-way pair's northbound street by the plaza's café terrace: its platform east of the track, over the
  // street's sidewalk, its tower on the terrace north of the café's kiosk, the door facing the cross street)
  { id: 'uptown', name: 'Uptown', track: 'main', s: along('main', [UP_X, UPTOWN_Z]), tower: [UP_X + 2.85, UPTOWN_Z - 4.9, UP_X + 5.25, UPTOWN_Z - 2.4], door: { x: UP_X + 4.05, z: UPTOWN_Z - 5.3 }, face: [0, -1], side: 1 },
  // (on the block kept for it past Alder Way: its platform north of the track (running east), its tower north of that,
  // the door facing north onto the block's lawn)
  { id: 'crestmont', name: 'Crestmont', track: 'crest', s: along('crest', [CREST_STATION_X, CREST.station]), tower: [CREST_STATION_X - 1.25, CREST.station - 5.6, CREST_STATION_X + 1.25, CREST.station - 3.2], door: { x: CREST_STATION_X, z: CREST.station - 6 }, face: [0, -1] },
];
const station = (id: string) => STATIONS.find((s) => s.id === id)!;
/** Where a station's platform is: its middle and the way its track runs there */
export const stationAt = (st: Station) => pointOn(st.track, st.s);
/** Which side of its track a station's platform is on */
export const sideAt = (st: Station) => st.side ?? PLATFORM_SIDE;

/* ---------- Its height: up over the raised ring highway (docs/highway-plan.md Phase 2) ---------- */

/** What the el keeps over the highway's surface (its deck's and its ramps'): the tallest vehicle, its own depth, room */
const OVER = HIGH_Y - RING_DECK;
/** Its climb up to `HIGH_Y` and down again, eased in and out (about 6% at its steepest) */
export const RISE = 55;
/** Two climbs closer than this along a track are one: it stays up between them (over the docks and the arch) */
const MERGE = 180;
/** How near the highway a point must be for its ramps to be looked at */
const RAMP_LOOK = 130;

/**
 * How high the el's deck must be over a point on the ground (0: anything goes): over the raised highway and its ramps,
 * and through Starlight Mall's Skywalk over the east ring avenue (docs/mall-plan.md, "One mall": its platform floor is
 * the deck's height, malllink.ts), level a little past its glass ends
 */
/** The highway's ramps (the plan's ramp streets: the interchanges' since docs/exits-plan.md 7a2), as the line rises
 * over them and stands its pillars clear of them */
const RAMPS = PLAN.streets.filter((st) => st.kind === 'ramp' && st.ys).map((st) => ({ pts: st.pts, ys: st.ys!, half: st.half }));
function needAt(p: Pt) {
  if (Math.abs(p[0] - LINE_X) < 3 && p[1] > LINK_Z[0] - 2 && p[1] < LINK_Z[1] + 2) return HIGH_Y;
  const { o } = ringS(p[0], p[1]);
  if (Math.abs(o) > RAMP_LOOK) return 0;
  let need = Math.abs(o) < RING_HALF + 1.5 ? HIGH_Y : 0;
  for (const r of RAMPS)
    for (let i = 0; i < r.pts.length; i++) if (Math.hypot(r.pts[i][0] - p[0], r.pts[i][1] - p[1]) < r.half + 1.5) need = Math.max(need, r.ys[i] + OVER);
  return need;
}
/** The track's raised stretches (from, to along it; past an end where it's up there): flat at `HIGH_Y`, eased down over `RISE` either side */
function makePlateaus(): Record<TrackId, [number, number][]> {
  const out = {} as Record<TrackId, [number, number][]>;
  // The main line first: the spurs start where they leave it
  for (const id of ['main', 'branch', 'crest'] as TrackId[]) {
    const t = TRACKS[id];
    let runs: [number, number][] = [];
    let start: number | null = null;
    for (let s = 0; s <= t.len + 1e-9; s += 0.5) {
      const up = needAt(pointOn(id, s).at) > DECK_Y + 1e-6;
      if (up && start === null) start = s;
      if (!up && start !== null) {
        runs.push([start - 1, s]);
        start = null;
      }
    }
    if (start !== null) runs.push([start - 1, Infinity]);
    // A spur leaving the main line up there starts up there
    if (id !== 'main' && trackY('main', JUNCTION[id], out) > DECK_Y + 1e-6) runs.push([-Infinity, 0]);
    for (let pass = 0; pass < 3; pass++) {
      // A station beside a climb is raised with it (its platform level, a little either side)
      for (const st of STATIONS) {
        if (st.track !== id) continue;
        const [a, b] = [st.s - PLATFORM.half - 2, st.s + PLATFORM.half + 2];
        for (const r of runs) if (b > r[0] - RISE && a < r[1] + RISE) [r[0], r[1]] = [Math.min(r[0], a), Math.max(r[1], b)];
      }
      // Near an end: up to it
      for (const r of runs) {
        if (r[0] - RISE < 0) r[0] = -Infinity;
        if (r[1] + RISE > t.len) r[1] = Infinity;
      }
      runs.sort((p, q) => p[0] - q[0]);
      runs = runs.reduce<[number, number][]>((m, r) => {
        const last = m.at(-1);
        if (last && r[0] - last[1] < MERGE) last[1] = Math.max(last[1], r[1]);
        else m.push([r[0], r[1]]);
        return m;
      }, []);
    }
    out[id] = runs;
  }
  return out;
}
/** The plateaus as plain data for the page (their open ends, infinities, as null) and back */
type PackedPlateaus = Record<string, [number | null, number | null][]>;
export const packPlateaus = (p: Record<TrackId, [number, number][]>): PackedPlateaus =>
  Object.fromEntries(Object.entries(p).map(([id, runs]) => [id, runs.map(([a, b]) => [Number.isFinite(a) ? a : null, Number.isFinite(b) ? b : null])])) as PackedPlateaus;
const unpackPlateaus = (p: PackedPlateaus) => Object.fromEntries(Object.entries(p).map(([id, runs]) => [id, runs.map(([a, b]) => [a ?? -Infinity, b ?? Infinity])])) as Record<TrackId, [number, number][]>;
/**
 * (worked out when the site is built, `baked()`: walking every track half a tile at a time against the highway's
 * ramps took a visitor's phone over a second before the city began to build; tests/baked.test.ts holds the two the same)
 */
export const PLATEAUS: Record<TrackId, [number, number][]> = baked('metro-plateaus', BUILT ? undefined : makePlateaus, packPlateaus, unpackPlateaus);
/** The el's deck's height `s` along a track (a spur before its start is the main line) */
export function trackY(id: TrackId, s: number, plateaus: Record<TrackId, [number, number][]> = PLATEAUS): number {
  if (id !== 'main' && s < 0) return trackY('main', JUNCTION[id] + s, plateaus);
  let u = 0;
  for (const [a, b] of plateaus[id] ?? []) {
    const d = s < a ? a - s : s > b ? s - b : 0;
    if (d < RISE) u = Math.max(u, 0.5 + 0.5 * Math.cos((Math.PI * d) / RISE));
  }
  return DECK_Y + (HIGH_Y - DECK_Y) * u;
}
/** How steeply the deck climbs `s` along a track, going the way the track runs */
export const trackSlope = (id: TrackId, s: number) => (trackY(id, s + 0.25) - trackY(id, s - 0.25)) / 0.5;
/** A station's platform deck's height (level along it) */
export const stationY = (st: Station) => trackY(st.track, st.s);

/* ---------- West of The Trenches: portal frames and the arch ---------- */

/**
 * The red steel arch over the river (moved to the docks, docs/docks-plan.md Phase 2), nothing standing in the water:
 * two ribs either side of the deck (`half` off the track), springing from the ground at `z0` (south, on the docks' east
 * quay at the avenue's sidewalk) and `z1` (north, on the north bank's promenade), its crown `top` over the ground (well
 * under what flies over), the deck hung from it on hangers every `hang`
 */
export const ARCH = { x: EL_X, z0: 142, z1: 70.3, half: 2.75, top: 16, hang: 4, rib: 0.35 };
/** The ribs' height over the ground at z (0 at the feet) */
export const archY = (z: number) => {
  const u = (ARCH.z0 - z) / (ARCH.z0 - ARCH.z1);
  return u <= 0 || u >= 1 ? 0 : ARCH.top * 4 * u * (1 - u);
};
/** Portal frames holding the deck where the line runs over a street with no median: two legs `half` off the track (the arch's feet first) */
export const PORTAL = { half: ARCH.half, leg: 0.25 };
export const PORTALS: { track: TrackId; s: number; at: Pt }[] = (
  [
    [ARCH.x, ARCH.z0],
    [ARCH.x, ARCH.z1],
    [UP_X, RING_HI - UP_R],
    [UP_X, UP_END + 0.4],
  ] as Pt[]
).map((p) => {
  const s = along('main', p);
  return { track: 'main', s, at: pointOn('main', s).at };
});
/** Where the arch holds the deck up between its feet (on hangers, or on posts from the ribs near the feet) */
export const HANGERS: number[] = (() => {
  const [a, b] = [along('main', [ARCH.x, ARCH.z0]), along('main', [ARCH.x, ARCH.z1])];
  const n = Math.ceil((b - a) / ARCH.hang);
  return Array.from({ length: n - 1 }, (_, i) => a + ((b - a) * (i + 1)) / n);
})();

/* ---------- Pillars ---------- */

const ROADS = PLAN.streets
  .filter((s) => s.kind !== 'alley')
  // (with its bounds out as far as `clearFor()` looks: a point outside them is off it, no need to measure)
  .map((s) => {
    const m = s.half + PILLAR_HALF + 0.3;
    const xs = s.pts.map((p) => p[0]);
    const zs = s.pts.map((p) => p[1]);
    return { s, box: [Math.min(...xs) - m, Math.min(...zs) - m, Math.max(...xs) + m, Math.max(...zs) + m] };
  });
/**
 * Can a pillar stand here: in an avenue's median clear of every other road, or on open ground off every road; over
 * the river only in the median of the bridge it crosses on (the east avenue's, river plan step 1); never under the arch
 */
function clearFor(p: Pt) {
  // (between the arch's feet its deck hangs from it: nothing stands under it)
  if (Math.abs(p[0] - ARCH.x) < 0.5 && p[1] > ARCH.z1 - 1 && p[1] < ARCH.z0 + 1) return false;
  const wet = p[1] > RIVER[0] - 0.5 && p[1] < RIVER[1] + 0.5;
  // (clear of the raised highway's deck, three lanes each way since docs/exits-plan.md Phase 3: where a line crosses
  // the ring its pillars stand past it; and of the ramps: viaduct.ts)
  const ringO = Math.abs(ringS(p[0], p[1]).o);
  if (ringO < RING_HALF + PILLAR_HALF + 0.3) return false;
  if (ringO < RAMP_LOOK)
    for (const r of RAMPS)
      for (let i = 1; i < r.pts.length; i++) {
        const [a, b] = [r.pts[i - 1], r.pts[i]];
        const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
        const f = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
        if (Math.hypot(p[0] - a[0] - f * dx, p[1] - a[1] - f * dz) < r.half + PILLAR_HALF + 0.4) return false;
      }
  let median: Street | null = null;
  for (const { s, box } of ROADS) {
    if (p[0] < box[0] || p[0] > box[2] || p[1] < box[1] || p[1] > box[3]) continue;
    const d = distToStreet(s, p);
    if (d > s.half + PILLAR_HALF + 0.3) continue;
    // In the middle of an avenue: its median
    if (s.kind === 'avenue' && d + PILLAR_HALF <= MEDIAN / 2 + 1e-6 && !median) {
      median = s;
      continue;
    }
    return false;
  }
  return !wet || median !== null;
}
/** Pillars down each track: at each end of every stretch they can stand on and evenly between, never more than 12 apart there */
const makePillars = (): { track: TrackId; s: number; at: Pt }[] =>
  (Object.values(TRACKS) as Track[]).flatMap((t) => {
  const step = 0.25;
  // The branch shares its first stretch with the main line's pillars north of the switch: it starts a little way out
  const s0 = t.id === 'branch' ? 2.5 : 0.5;
  const runs: [number, number][] = [];
  let start: number | null = null;
  for (let s = s0; s <= t.len - 0.5 + 1e-9; s += step) {
    const ok = clearFor(pointOn(t.id, s).at);
    if (ok && start === null) start = s;
    if ((!ok || s + step > t.len - 0.5) && start !== null) {
      runs.push([start, ok ? s : s - step]);
      start = null;
    }
  }
  return runs.flatMap(([a, b]) => {
    const n = b - a < 2 ? 0 : Math.ceil((b - a) / 12);
    return (n ? Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n) : [(a + b) / 2]).map((s) => ({ track: t.id, s, at: pointOn(t.id, s).at }));
  });
});
/**
 * (worked out when the site is built, `baked()`: every quarter tile of every track measured against every street
 * was the slowest thing a visitor's phone did before the city began to build; they're the same pillars, held so by
 * tests/baked.test.ts)
 */
export const PILLARS: { track: TrackId; s: number; at: Pt }[] = baked('metro-pillars', BUILT ? undefined : makePillars);
/** The longest a span may be between supports, and the owner's exception (docs/exits-plan.md 7a3, the owner's call
 * (a), 2026-12-11): where the line crosses an interchange there's no ground for a pillar between its frontage roads
 * and the deck, so those spans run to 24, carried on deeper girders (metro-draw.ts) */
export const SPAN = { most: 18, long: 24 };
/** The spans over `SPAN.most` (the interchanges' crossings): their track and from, to along it */
export const LONG_SPANS: { track: TrackId; s0: number; s1: number }[] = (Object.keys(TRACKS) as TrackId[]).flatMap((id) => {
  const ss = [...PILLARS, ...PORTALS].filter((p) => p.track === id).map((p) => p.s).concat(id === 'main' ? HANGERS : []).sort((a, b) => a - b);
  const all = id !== 'main' ? [0, ...ss] : ss;
  return all.flatMap((s, i) => (i && s - all[i - 1] > SPAN.most + 0.1 ? [{ track: id, s0: all[i - 1], s1: s }] : []));
});
/**
 * A portal frame where a track runs along over an old ramp by the ring and no pillar can stand for more than 18 (the
 * Crestmont spur over exit 2's old slip, since the deck's third lanes put the slips out: docs/exits-plan.md Phase 3): a
 * leg each side of the ramp, at the spot nearest the gap's middle where both stand clear (`clearFor()`)
 */
/** How many of `PORTALS` are the north-south lines' own (their legs either side in x, as they were built); a spur's,
 * after them, stand across their track */
export const LINE_PORTALS = PORTALS.length;
/** A portal frame's leg (k: -1 or 1) */
export function portalLeg(i: number, k: number): Pt {
  const p = PORTALS[i];
  if (i < LINE_PORTALS) return [p.at[0] + k * PORTAL.half, p.at[1]];
  const { dir } = pointOn(p.track, p.s);
  return [p.at[0] - dir[1] * PORTAL.half * k, p.at[1] + dir[0] * PORTAL.half * k];
}
const makeSpurPortals = (): { track: TrackId; s: number; at: Pt }[] => {
  const out: { track: TrackId; s: number; at: Pt }[] = [];
  for (const t of Object.values(TRACKS) as Track[]) {
    const ss = [...PILLARS, ...PORTALS].filter((p) => p.track === t.id).map((p) => p.s);
    const all = (t.id !== 'main' ? [0, ...ss] : ss).sort((a, b) => a - b);
    for (let i = 1; i < all.length; i++) {
      const [a, b] = [all[i - 1], all[i]];
      if (b - a <= 18) continue;
      const mid = (a + b) / 2;
      let found: { track: TrackId; s: number; at: Pt } | null = null;
      for (let d = 0; d < (b - a) / 2 - 1 && !found; d += 0.25)
        for (const s of [mid - d, mid + d]) {
          const { at, dir } = pointOn(t.id, s);
          const legs = [-1, 1].map((k): Pt => [at[0] - dir[1] * PORTAL.half * k, at[1] + dir[0] * PORTAL.half * k]);
          // (each leg clear as a pillar would be, and off every street's sidewalk too)
          const offWalks = (q: Pt) => ROADS.every(({ s: st }) => distToStreet(st, q) > st.half + 0.8 + PORTAL.leg);
          if (legs.every((q) => clearFor(q) && offWalks(q))) {
            found = { track: t.id, s, at };
            break;
          }
        }
      if (found) out.push(found);
    }
  }
  return out;
};
/** (worked out when the site is built, as the pillars are: `baked()`) */
export const SPUR_PORTALS: { track: TrackId; s: number; at: Pt }[] = baked('metro-portals', BUILT ? undefined : makeSpurPortals);
PORTALS.push(...SPUR_PORTALS);

/** The land under Crestmont's spur where nothing grows (the outskirts' trees, the Flats' palms): a box every few tiles along it, past the main line */
export const SPUR_CLEAR: [number, number, number, number][] = (() => {
  const out: [number, number, number, number][] = [];
  for (let s = 12; s <= TRACKS.crest.len; s += 5) {
    const [x, z] = pointOn('crest', s).at;
    out.push([x - 4, z - 4, x + 4, z + 4]);
  }
  return out;
})();
/** Under Crestmont's spur (`SPUR_CLEAR`) */
export const underSpur = (x: number, z: number) => SPUR_CLEAR.some((r) => x > r[0] && x < r[2] && z > r[1] && z < r[3]);

/** What's solid: the pillars, the portals' legs (the arch's feet among them) and the stair towers (the deck is overhead) */
export const METRO_SOLIDS: Box[] = [
  ...PILLARS.map(({ track, s, at: [x, z] }): Box => [x - PILLAR_HALF, z - PILLAR_HALF, x + PILLAR_HALF, z + PILLAR_HALF, trackY(track, s)]),
  ...PORTALS.flatMap(({ track, s }, i) =>
    [-1, 1].map((k): Box => {
      const [lx, lz] = portalLeg(i, k);
      return [lx - PORTAL.leg, lz - PORTAL.leg, lx + PORTAL.leg, lz + PORTAL.leg, trackY(track, s)];
    })
  ),
  ...STATIONS.map((s): Box => [...s.tower, stationY(s) + 2.2]),
];

/* ---------- The train and its timetable ---------- */

/**
 * The train: its length (two cars), top speed, how hard it pulls away and brakes, how long it waits at a station;
 * on the runs out to the Airport and back, the long way out to the world's south edge, it goes faster (`express`)
 */
export const TRAIN = { len: 10, speed: 14, accel: 2.5, dwell: 8, express: 24 };
/** How long it stops to turn round at South Bank on a ride from The Trenches to the Airport, or past Crestmont's spur */
export const TURN_STOP = 2;
/**
 * Where a train to or from Crestmont turns round on the main line (docs/mall-plan.md "One mall" Phase 2): Starlight
 * Mall station moved south into the Skywalk, and the spur leaves the main line facing north, so between the two the
 * train runs on north past the spur (its back clear of it) and turns round there, where the old station was. Not a
 * station: its runs are to and from `TURN`
 */
export const TURN = 'turn';
export const TURN_S = CREST_S - TRAIN.len / 2 - 1.5;

/**
 * A run from one distance to another (either way): how far along it is t
 * seconds in (0 to its length), easing out of one station and into the next
 */
export function runAt(dist: number, t: number, v = TRAIN.speed) {
  const d = Math.abs(dist);
  const { accel: a } = TRAIN;
  // Long enough to reach full speed, or a triangle profile
  const ta = Math.min(v / a, Math.sqrt(d / a));
  const vmax = a * ta;
  const cruise = Math.max(0, (d - a * ta * ta) / vmax);
  const total = 2 * ta + cruise;
  const s = (() => {
    if (t <= 0) return 0;
    if (t >= total) return d;
    if (t < ta) return 0.5 * a * t * t;
    if (t < ta + cruise) return 0.5 * a * ta * ta + vmax * (t - ta);
    const u = total - t;
    return d - 0.5 * a * u * u;
  })();
  return { s, total, speed: t > 0 && t < total ? (t < ta ? a * t : t < ta + cruise ? vmax : a * (total - t)) : 0 };
}

/** Where the run west begins along the main line (past The Trenches' station: on to the Docks and Uptown) */
const WEST_S = along('main', [TRENCH_X, AVENUE_Z]) + 1;
/** How fast a run goes: the express out on the Airport's branch and out to Uptown */
export const speedOf = (run: { pieces: { track: TrackId; s0: number; s1: number }[] }) =>
  run.pieces.some((p) => p.track !== 'main' || Math.max(p.s0, p.s1) > WEST_S) ? TRAIN.express : TRAIN.speed;

/** A piece of a run: along one track from one distance to another */
export interface Piece {
  track: TrackId;
  s0: number;
  s1: number;
}
/** A run between two stations without stopping: its pieces in order, and its length */
export interface Run {
  from: string;
  to: string;
  pieces: Piece[];
  len: number;
}
const runOf = (from: string, to: string, pieces: Piece[]): Run => ({ from, to, pieces, len: pieces.reduce((a, p) => a + Math.abs(p.s1 - p.s0), 0) });
/** Is a main-line station north of the switch (the branch is straight on from there) */
const northOfSwitch = (st: Station) => st.track === 'main' && st.s <= SWITCH_S;

/**
 * The runs from one station to another: straight there on one track, or
 * through the switch between the main line north of it and the branch; from
 * the west of the bend to the branch (or back) it runs to South Bank and
 * turns round there
 */
export function runsBetween(a: string, b: string): Run[] {
  const A = station(a);
  const B = station(b);
  if (A.track === B.track) return [runOf(a, b, [{ track: A.track, s0: A.s, s1: B.s }])];
  // Crestmont's spur leaves the main line facing north, north of Starlight Mall: on north past it to turn round
  // (`TURN_S`), then down the spur or the main line; through Starlight Mall for the rest
  if (A.track === 'crest' || B.track === 'crest') {
    if (a === 'starlight') return [runOf(a, TURN, [{ track: 'main', s0: A.s, s1: TURN_S }]), runOf(TURN, b, [{ track: 'main', s0: TURN_S, s1: CREST_S }, { track: 'crest', s0: 0, s1: B.s }])];
    if (b === 'starlight') return [runOf(a, TURN, [{ track: 'crest', s0: A.s, s1: 0 }, { track: 'main', s0: CREST_S, s1: TURN_S }]), runOf(TURN, b, [{ track: 'main', s0: TURN_S, s1: B.s }])];
    // (through Starlight Mall without stopping: the run there carried on to the turn round, or the one from there
    // started at it)
    if (A.track === 'crest') {
      const [first, ...rest] = runsBetween('starlight', b);
      return [runsBetween(a, 'starlight')[0], runOf(TURN, first.to, [{ ...first.pieces[0], s0: TURN_S }, ...first.pieces.slice(1)]), ...rest];
    }
    const before = runsBetween(a, 'starlight');
    const last = before[before.length - 1];
    const end = last.pieces[last.pieces.length - 1];
    return [...before.slice(0, -1), runOf(last.from, TURN, [...last.pieces.slice(0, -1), { ...end, s1: TURN_S }]), runsBetween('starlight', b)[1]];
  }
  if (A.track === 'main' && northOfSwitch(A)) return [runOf(a, b, [{ track: 'main', s0: A.s, s1: SWITCH_S }, { track: 'branch', s0: 0, s1: B.s }])];
  if (B.track === 'main' && northOfSwitch(B)) return [runOf(a, b, [{ track: 'branch', s0: A.s, s1: 0 }, { track: 'main', s0: SWITCH_S, s1: B.s }])];
  return [...runsBetween(a, 'southbank'), ...runsBetween('southbank', b)];
}

/** Where a run puts the train `d` along it (past either end it carries on along its first or last piece's track): its track, distance and way */
export function placeOn(run: Run, d: number): { track: TrackId; s: number; dir: 1 | -1 } {
  let left = d;
  for (let i = 0; i < run.pieces.length; i++) {
    const p = run.pieces[i];
    const l = Math.abs(p.s1 - p.s0);
    const dir = p.s1 >= p.s0 ? 1 : -1;
    if (left <= l || i === run.pieces.length - 1) return { track: p.track, s: p.s0 + dir * (left < 0 && i > 0 ? 0 : left), dir };
    left -= l;
  }
  const p = run.pieces[0];
  return { track: p.track, s: p.s0, dir: p.s1 >= p.s0 ? 1 : -1 };
}

/** The timetable's stops: from Crestmont to Starlight Mall, down to South Bank, out through The Trenches, the Docks and Kart Park to Uptown and back, out to the Airport and back, and up again */
const STOPS = ['crestmont', 'starlight', 'downtown', 'southbank', 'trenches', 'docks', 'kart', 'uptown', 'kart', 'docks', 'trenches', 'southbank', 'airport', 'southbank', 'downtown', 'starlight'];
/** Each run on the timetable, and how long it stands before it (at a station, or a turn round between two: `TURN_STOP`) */
export const LEGS = STOPS.flatMap((from, i) =>
  runsBetween(from, STOPS[(i + 1) % STOPS.length]).map((run, k) => ({ run, time: runAt(run.len, 0, speedOf(run)).total, dwell: k ? TURN_STOP : TRAIN.dwell }))
);
/** One round trip, in seconds */
export const ROUND_TRIP = LEGS.reduce((a, l) => a + l.dwell + l.time, 0);
/**
 * The timetable's clock: seconds on from the wall clock (a ride moves the train on: metro3d.ts sets it), shared so
 * what reads the timetable (the Skywalk's board, malllink3d.ts) sees the train that's drawn
 */
export const METRO_CLOCK = { offset: 0 };
export const metroNow = () => Date.now() / 1000 + METRO_CLOCK.offset;

/** Where the train is: its middle (track, distance, the way it faces along the track), its speed, the station it's standing at */
export interface TrainAt {
  run: Run;
  /** How far along its run (its middle) */
  d: number;
  track: TrackId;
  s: number;
  dir: 1 | -1;
  speed: number;
  at: string | null;
}

/** Where the train is at time t (seconds, any clock) on the timetable */
export function trainAt(t: number): TrainAt {
  let k = ((t % ROUND_TRIP) + ROUND_TRIP) % ROUND_TRIP;
  for (const l of LEGS) {
    if (k < l.dwell) return { run: l.run, d: 0, ...placeOn(l.run, 0), speed: 0, at: l.run.from === TURN ? null : l.run.from };
    k -= l.dwell;
    if (k < l.time) {
      const r = runAt(l.run.len, k, speedOf(l.run));
      return { run: l.run, d: r.s, ...placeOn(l.run, r.s), speed: r.speed, at: null };
    }
    k -= l.time;
  }
  const l = LEGS[0];
  return { run: l.run, d: 0, ...placeOn(l.run, 0), speed: 0, at: l.run.from };
}

/** A car of the train (0 the front, 1 the back) `off` along the train from its middle: its point and heading on the ground, its deck's height and how steeply it climbs the way it faces */
export function carAt(tr: { run: Run; d: number }, off: number) {
  const pl = placeOn(tr.run, tr.d + off);
  const p = pointOn(pl.track, pl.s);
  return { at: p.at, dir: [p.dir[0] * pl.dir, p.dir[1] * pl.dir] as Pt, y: trackY(pl.track, pl.s), climb: trackSlope(pl.track, pl.s) * pl.dir };
}

/**
 * When the timetable has the train pull in at a station having come the way
 * a ride ended (its last run's last piece): the time into the round trip,
 * so after a ride it carries on from there
 */
export function timetableAt(stationId: string, last: Piece) {
  const way = Math.sign(last.s1 - last.s0);
  let k = 0;
  let fallback = -1;
  for (const l of LEGS) {
    k += l.dwell + l.time;
    if (l.run.to !== stationId) continue;
    const p = l.run.pieces[l.run.pieces.length - 1];
    if (p.track === last.track && Math.sign(p.s1 - p.s0) === way) return (k % ROUND_TRIP) + 1e-3;
    if (fallback < 0) fallback = (k % ROUND_TRIP) + 1e-3;
  }
  return fallback;
}

/** What a station's board says (no numbers: words for how near): the train standing there, coming in, due, or on its way; and where it goes next */
export type NextTrain = { status: 'BOARDING' | 'ARRIVING' | 'DUE' | 'ON ITS WAY'; to: string };
/** How near (seconds off) a train is "arriving", and "due" */
export const ARRIVING = 20;
export const DUE = 75;
/** The next train at a station at time t (any clock): where it stands, or the next to come in there, and its next stop */
export function nextTrain(stationId: string, t: number): NextTrain {
  const k = ((t % ROUND_TRIP) + ROUND_TRIP) % ROUND_TRIP;
  // (the legs twice round, from the start, so the next arrival is found past the round trip's end)
  const legs = [...LEGS, ...LEGS];
  /** Where a run from the station goes next: past a turn round, the one after it */
  const onward = (i: number) => {
    let j = i;
    while (legs[j].run.to === TURN) j++;
    return station(legs[j].run.to).name;
  };
  let at = 0;
  for (let i = 0; i < legs.length; i++) {
    const l = legs[i];
    // Standing there before this run
    if (l.run.from === stationId && k >= at && k < at + l.dwell) return { status: 'BOARDING', to: onward(i) };
    at += l.dwell + l.time;
    // Coming in at the end of this run
    if (l.run.to === stationId && at > k) {
      const off = at - k;
      return { status: off <= ARRIVING ? 'ARRIVING' : off <= DUE ? 'DUE' : 'ON ITS WAY', to: onward(i + 1) };
    }
  }
  return { status: 'ON ITS WAY', to: station(stationId).name };
}

/** A ride from one station to another: its runs (with a stop to turn round between two), how long it takes, and where the train is t seconds in */
export function rideAt(from: string, to: string, t: number) {
  const runs = runsBetween(from, to);
  const times = runs.map((r) => runAt(r.len, 0, speedOf(r)).total);
  const total = times.reduce((a, b) => a + b, 0) + TURN_STOP * (runs.length - 1);
  let k = Math.max(0, t);
  for (let i = 0; i < runs.length; i++) {
    const run = runs[i];
    if (k <= times[i] || i === runs.length - 1) {
      const r = runAt(run.len, Math.min(k, times[i]), speedOf(run));
      return { run, d: r.s, ...placeOn(run, r.s), speed: r.speed, total, runs };
    }
    k -= times[i];
    if (k < TURN_STOP) return { run, d: run.len, ...placeOn(run, run.len), speed: 0, total, runs };
    k -= TURN_STOP;
  }
  const run = runs[runs.length - 1];
  return { run, d: run.len, ...placeOn(run, run.len), speed: 0, total, runs };
}
