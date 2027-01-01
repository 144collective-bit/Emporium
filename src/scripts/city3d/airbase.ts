/*
 * Northgate Air Base (docs/military-plan.md, the owner's call, 2026-11): a large base and airfield in the north-west,
 * from the west wall to just past its runway's east end. It was the whole north to Crestmont's hills till the owner's
 * call of 2026-12-03 (docs/airbase-shrink-plan.md): the line pulled back, one gate on its east side, the wall's gate
 * moved along the wall, the camp re-laid beside the barracks. DOM-free (the drawing, walking, the street plan and the
 * tests read it).
 *
 * The numbers are the plans' lines, signed off 2026-11-19 (`docs/military-map.png`) and 2026-12-03
 * (`docs/airbase-shrink-map.png`), in fixed world numbers; only where the base meets the wall (the wall gate's yard)
 * are they worked out from the wall, so it holds against whatever world a test run sets (`npm run test:wide`).
 *
 * - `FENCE`: the fence's closed line, wandering (no straight rectangle of land meets another). Chain-link with wire
 *   on top, see-through (the owner's pick), solid for walking, driving and the camera (`AIRBASE_SOLIDS`).
 * - `GATES`: the main gate in the fence's east side, shut, facing east; its drive (`GATE_DRIVE`) runs out to the north
 *   avenue's country road (`ns0-n`), which runs on north to its own turning loop, as `ns3-n` does.
 * - `VISITORS`, `VISITOR_CENTRE`: the visitors' car park and centre outside the south-east corner (a place, coming soon).
 * - `AVENUE`, `WALL_ROAD`, `WALL_GATE`: the avenue in from the main gate to the apron, the road north off it to the
 *   wall's gate, and that gate (the wall stays solid behind its doors: docs/wall-plan.md).
 * - `KEPT`: the lots kept clear (the airfield and the camp).
 */
import { CAMERAS, FLOOD, FLOODS, WALL_INNER } from './wall';
import type { Box } from './solids';
import type { Pt } from './streetplan';
import type { Rect } from './tiles';

/** The wall's inside face along the north (from `EXT`: the wall gate's yard meets it wherever the world ends) */
const WALL_N = WALL_INNER[1];

/** How wide the wall gate is, and the yard either side of it inside the fence */
const GATE_W = 30;
const YARD = 21;
/**
 * The wall's gate: in the gap between two of the wall's floodlights (with no camera in it) nearest x -106 (on the
 * site's own world the gap between the floodlights at -124 and -88; it stood at x -34 till the base was made smaller,
 * docs/airbase-shrink-plan.md), so nothing on the wall moves; its gatehouse 12 deep
 * (x0, z0, x1, z1)
 */
export const WALL_GATE: Rect = (() => {
  const want = -106;
  const xs = FLOODS.filter((f) => f.side === 'n')
    .map((f) => f.x)
    .sort((a, b) => a - b);
  let best: Rect | null = null;
  for (let i = 1; i < xs.length; i++) {
    const [a, b] = [xs[i - 1] + FLOOD.w / 2, xs[i] - FLOOD.w / 2];
    const c = (a + b) / 2;
    if (b - a < GATE_W + 2 || CAMERAS.some((k) => k.side === 'n' && k.x > c - GATE_W / 2 - 1 && k.x < c + GATE_W / 2 + 1)) continue;
    if (!best || Math.abs(c - want) < Math.abs((best[0] + best[2]) / 2 - want)) best = [c - GATE_W / 2, WALL_N + 2, c + GATE_W / 2, WALL_N + 14];
  }
  if (!best) throw new Error('no gap in the wall for its gate');
  return best;
})();

/**
 * The base's wall on the fence's line (docs/military-plan.md Phase 6, the owner's call: the chain-link fence became a
 * large concrete wall): its height (over a truck: the base hidden from the street, its tall buildings over it) and how
 * thick its precast panels are. The line keeps its fence's names (`FENCE`, `FENCE_RUNS`): only what stands on it changed
 */
export const FENCE_H = 4.5;
export const FENCE_T = 0.3;
/** The wall's precast panels' width (a joint between each), and its capping's overhang either side */
export const WALL_PANEL = 3;
export const WALL_CAP = 0.08;
/** The piers each side of a gate's opening (square, a little taller than the wall) */
export const PIER = 1.0;
export const PIER_H = 5.0;
/**
 * A point in a gate's own frame: `a` along its opening and `d` out of the base from its middle, turned by its `ry`
 * (ry 0: a gate in a south side, a east and d south; a quarter turn: one in an east side, a north and d east)
 */
export const gatePt = (g: Gate, a: number, d: number): Pt => [g.x + a * Math.cos(g.ry) + d * Math.sin(g.ry), g.z - a * Math.sin(g.ry) + d * Math.cos(g.ry)];
/** ...and a world point in that frame: [a, d] */
export const inGate = (g: Gate, x: number, z: number): Pt => [(x - g.x) * Math.cos(g.ry) - (z - g.z) * Math.sin(g.ry), (x - g.x) * Math.sin(g.ry) + (z - g.z) * Math.cos(g.ry)];
/** The rect of a box given in a gate's frame (a0, d0, a1, d1) */
const gateRect = (g: Gate, a0: number, d0: number, a1: number, d1: number): Rect => {
  const [p, q] = [gatePt(g, a0, d0), gatePt(g, a1, d1)];
  return [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1])];
};
/** A gate's two piers' centres: on its line, just outside its opening */
export const piersOf = (g: Gate): Pt[] => [gatePt(g, -g.half - PIER / 2, 0), gatePt(g, g.half + PIER / 2, 0)];

/**
 * The fence, a closed line, clockwise from the south-west corner: the south side 44 north of where the stadium stood
 * (removed 2026-11-22) to its corner by the visitors' centre, the east side past the runway's east approach lights
 * (they reach x -60) and some 40 west of the north avenue's country road (docs/airbase-shrink-plan.md: it stood west
 * of Crestmont's hills till then), the north side with the wall gate's yard running up to the wall, the west side
 * clear of the wall's floodlights
 */
export const FENCE: Pt[] = [
  // The south side
  [-730, -330], [-640, -318], [-520, -326], [-400, -312], [-300, -318], [-200, -306], [-110, -312], [-52, -306],
  // The east side (its north end east of the yard, wherever the wall's gap stands)
  [-42, -380], [-45, -470], [-38, -560], [-50, -650], [Math.max(-44, WALL_GATE[2] + YARD + 20), -728],
  // The north side, the wall gate's yard up to the wall's face
  [WALL_GATE[2] + YARD, -736], [WALL_GATE[2] + YARD, WALL_N], [WALL_GATE[0] - YARD, WALL_N], [WALL_GATE[0] - YARD, -736], [Math.min(-300, WALL_GATE[0] - YARD - 40), -738], [-450, -732], [-600, -736], [-700, -730],
  // The west side
  [-722, -650], [-732, -560], [-724, -460], [-732, -380],
];
/** How many of its runs are the south side (its first 8 points), and the east side (the next five) */
const SOUTH_RUNS = 7;
const EAST_RUNS = 5;
/** Where the yard meets the wall: no fence along the wall itself (the wall closes it) */
const ALONG_WALL = (a: Pt, b: Pt) => a[1] === WALL_N && b[1] === WALL_N;

/** Is x, z inside the base's fence (even-odd) */
export function inAirbase(x: number, z: number): boolean {
  let inside = false;
  for (let i = 0, j = FENCE.length - 1; i < FENCE.length; j = i++) {
    const [xi, zi] = FENCE[i];
    const [xj, zj] = FENCE[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
/** The fence's box (x0, z0, x1, z1) */
export const AIRBASE_RECT: Rect = [Math.min(...FENCE.map((p) => p[0])), Math.min(...FENCE.map((p) => p[1])), Math.max(...FENCE.map((p) => p[0])), Math.max(...FENCE.map((p) => p[1]))];

/** Where the fence's south side crosses x (its z) */
export function southFenceZ(x: number): number {
  for (let i = 0; i < SOUTH_RUNS; i++) {
    const [a, b] = [FENCE[i], FENCE[i + 1]];
    if (x >= a[0] && x <= b[0]) return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
  }
  throw new Error(`no south fence at x ${x}`);
}

/** Where the fence's east side crosses z (its x) */
export function eastFenceX(z: number): number {
  for (let i = SOUTH_RUNS; i < SOUTH_RUNS + EAST_RUNS; i++) {
    const [a, b] = [FENCE[i], FENCE[i + 1]];
    if (z <= a[1] && z >= b[1]) return a[0] + ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]);
  }
  throw new Error(`no east fence at z ${z}`);
}
/** The east side's ends (z: its south corner, its north end) */
export const EAST_SPAN: [number, number] = [FENCE[SOUTH_RUNS][1], FENCE[SOUTH_RUNS + EAST_RUNS][1]];
/** How far east of the east side x, z is (0 at the wall; −1 west of it, or north or south of the side's ends) */
export function eastOfFence(x: number, z: number): number {
  if (z > FENCE[SOUTH_RUNS][1] || z < FENCE[SOUTH_RUNS + EAST_RUNS][1]) return -1;
  return Math.max(-1, x - eastFenceX(z));
}

/** A gate in the fence: the middle of its opening on the fence's line, the opening's half width, which way it faces, shut */
export interface Gate {
  id: 'main';
  name: string;
  x: number;
  z: number;
  half: number;
  /** Its turn about y: 0 faces south (out of a south side), a quarter turn east (`gatePt()`) */
  ry: number;
}
/** The main gate: in the east side, facing east to the north avenue's country road (docs/airbase-shrink-plan.md: it
 * stood on that road's own line in the south side, and a service gate on `ns3-n`, till the base was made smaller) */
const MAIN_GATE_Z = -404;
export const GATES: Gate[] = [{ id: 'main', name: 'Main gate', x: eastFenceX(MAIN_GATE_Z), z: MAIN_GATE_Z, half: 5, ry: Math.PI / 2 }];
export const MAIN_GATE = GATES[0];

/** How far out from its gate the apron runs (to the barrier and past it), where its drive takes over */
export const APRON_OUT = 8.4;
/** The north avenue's country road's line (`ns0-n`, rural.ts), and its asphalt's west edge (the visitors' drive's end too) */
const NS0_EDGE = -6.2;
/** The main gate's drive, from its apron east to the country road (x0, z0, x1, z1): the base's own, as the visitors' is */
export const GATE_DRIVE: Rect = [MAIN_GATE.x + APRON_OUT, MAIN_GATE.z - 3.5, NS0_EDGE, MAIN_GATE.z + 3.5];
/** No country road ends at a gate any more (rural.ts `ruralSplit()` still reads it: the two that did, `ns0-n` and
 * `ns3-n`, run to their own turning loops again) */
export const GATE_ROAD_ENDS: Record<string, number> = {};

/**
 * The crack in the fence (the owner's call, 2026-12-17, docs/airbase-breakin-plan.md): a stretch of its south side's
 * west run fallen in, near the south-west corner, wide enough for a tank or a truck to drive out of; a dirt path in
 * through it from the fields, round the firing range to the base. On the fence's line at x, its opening half `half`
 */
const BREACH_X = -690;
export const BREACH = { x: BREACH_X, z: southFenceZ(BREACH_X), half: 3.2 };
/** The fence in straight runs (each edge of its line, but along the wall), broken at the gates and the crack */
export const FENCE_RUNS: [Pt, Pt][] = (() => {
  const out: [Pt, Pt][] = [];
  for (let i = 0; i < FENCE.length; i++) {
    const [a, b] = [FENCE[i], FENCE[(i + 1) % FENCE.length]];
    if (ALONG_WALL(a, b)) continue;
    // (a gate on this run: the run in two, either side of its opening)
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
    const len = Math.hypot(dx, dz);
    const along = (q: { x: number; z: number }) => ((q.x - a[0]) * dx + (q.z - a[1]) * dz) / len;
    const on = (q: { x: number; z: number }) => along(q) > 0 && along(q) < len && Math.abs((q.x - a[0]) * dz - (q.z - a[1]) * dx) / len < 0.01;
    const g = GATES.find(on);
    const at = (d: number): Pt => [a[0] + (dx * d) / len, a[1] + (dz * d) / len];
    if (on(BREACH)) {
      // (the crack: the run broken either side of it, no piers)
      out.push([a, at(along(BREACH) - BREACH.half)], [at(along(BREACH) + BREACH.half), b]);
      continue;
    }
    if (!g) {
      out.push([a, b]);
      continue;
    }
    // (the wall meets each pier: the run stops at its outer face)
    out.push([a, at(along(g) - g.half - PIER)], [at(along(g) + g.half + PIER), b]);
  }
  return out;
})();

/** A straight run as thin boxes: one along x or z; a slanting one in pieces barely wider than the fence */
export function runBoxes([a, b]: [Pt, Pt], h = FENCE_H, t = FENCE_T): Box[] {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const n = Math.max(1, Math.ceil(Math.min(Math.abs(dx), Math.abs(dz)) / 0.3));
  const out: Box[] = [];
  for (let k = 0; k < n; k++) {
    const [p, q]: [Pt, Pt] = [
      [a[0] + (dx * k) / n, a[1] + (dz * k) / n],
      [a[0] + (dx * (k + 1)) / n, a[1] + (dz * (k + 1)) / n],
    ];
    out.push([Math.min(p[0], q[0]) - t / 2, Math.min(p[1], q[1]) - t / 2, Math.max(p[0], q[0]) + t / 2, Math.max(p[1], q[1]) + t / 2, h]);
  }
  return out;
}

/** Each gate's guardhouse, inside the fence past one end of its opening (x0, z0, x1, z1), and its height */
export const GUARDHOUSE_H = 3.1;
/** The checkpoint's canopy over the way in, outside each gate (the second polish, 2026-12-04): a flat roof on four
 * posts, from `out[0]` to `out[1]` out from the gate's line and `side` past the opening each side, its underside at `h`
 * (over the piers), its posts `post` square at `postA` past the opening */
export const CANOPY = { out: [1.8, 7.2] as [number, number], side: 1.5, h: 5.2, top: 5.5, post: 0.3, postA: 1.1 };
export const canopyPostsOf = (g: Gate): Pt[] => [-1, 1].flatMap((s) => [CANOPY.out[0] + 0.6, CANOPY.out[1] - 0.6].map((d) => gatePt(g, s * (g.half + CANOPY.postA), d)));
export const guardhouseOf = (g: Gate): Rect => gateRect(g, g.half + 1.2, -5.5, g.half + 5.2, -1.5);
/** Each gate's barrier arm (down, outside its shut gate), from its post past the opening's other end */
export const BARRIER_Y = 1.0;
export const barrierOf = (g: Gate): [Pt, Pt] => [gatePt(g, -g.half - 0.6, 1.2), gatePt(g, g.half, 1.2)];

/** The base's name on a low wall outside the main gate, beside the way in past its fence and facing out along it
 * (x0, z0, x1, z1), and its height */
export const SIGN_WALL: Rect = gateRect(MAIN_GATE, MAIN_GATE.half + 2, 4.6, MAIN_GATE.half + 12, 5.1);
export const SIGN_WALL_H = 1.5;

/** The visitors' car park outside the base's south-east corner, west of the road (clear of where the stadium's car park's loop was, -251) */
export const VISITORS: Rect = [-90, -298, -20, -262];
/** Its drive from the north avenue's country road (x0, z0, x1, z1: across to the road's verge) */
export const VISITORS_DRIVE: Rect = [-20, -284, NS0_EDGE, -277];
/** The visitors' centre, along the car park's north edge (a place, coming soon), its roof a viewing terrace */
export const VISITOR_CENTRE: Rect = [-62, -298, -32, -286];
/** Its height: its roof's terrace over the wall's top (Phase 6, the owner's call: raised so you see over the wall) */
export const VISITOR_CENTRE_H = 6.2;
/**
 * The way up to its terrace (Phase 6, the owner's call: a stair you climb): a straight flight up its west face, from
 * the car park at its south foot to a landing at its north-west corner, level with the roof, and the roof inside its
 * rail. Each a rect (x0, z0, x1, z1) you stand on; the flight's floor rises from its foot (z1) to its head (z0)
 */
export const VISITOR_STAIR = { rect: [VISITOR_CENTRE[0] - 1.7, VISITOR_CENTRE[1] + 2.5, VISITOR_CENTRE[0] - 0.3, VISITOR_CENTRE[3] - 1.1] as Rect, steps: 14 };
export const VISITOR_LANDING: Rect = [VISITOR_STAIR.rect[0], VISITOR_CENTRE[1] + 0.3, VISITOR_CENTRE[0] + 0.5, VISITOR_STAIR.rect[1]];
/** The terrace you walk on: the roof inside its rail */
export const VISITOR_TERRACE: Rect = [VISITOR_CENTRE[0] + 0.3, VISITOR_CENTRE[1] + 0.3, VISITOR_CENTRE[2] - 0.3, VISITOR_CENTRE[3] - 0.3];
/** How far from a floor someone still stands on it (a step up or down), and how high up they're on the way up */
const CLIMB_REACH = 0.8;
const CLIMB_UP = 0.6;
const onR = (r: Rect, x: number, z: number) => x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3];
/** The flight's floor at z (over the street: 0.035 at its foot, the roof's level at its head) */
export const stairY = (z: number) => {
  const [, z0, , z1] = VISITOR_STAIR.rect;
  return 0.035 + (VISITOR_CENTRE_H - 0.035) * Math.max(0, Math.min(1, (z1 - z) / (z1 - z0)));
};
/** The floors at a point someone `y` high could stand on (within a step of theirs) */
function standOn(x: number, z: number, y: number): number[] {
  const out: number[] = [];
  if (onR(VISITOR_STAIR.rect, x, z)) out.push(stairY(z));
  if (onR(VISITOR_LANDING, x, z) || onR(VISITOR_TERRACE, x, z)) out.push(VISITOR_CENTRE_H);
  return out.filter((f) => Math.abs(f - y) <= CLIMB_REACH);
}
/** The floor under a point for someone `yNow` high on the way up or up there (groundheight.ts's `visitors` layer), or null */
export function visitorsFloorAt(x: number, z: number, yNow: number): number | null {
  if (x < VISITOR_STAIR.rect[0] - 1 || x > VISITOR_CENTRE[2] || z < VISITOR_CENTRE[1] || z > VISITOR_STAIR.rect[3] + 1) return null;
  const ys = standOn(x, z, yNow);
  return ys.length ? Math.max(...ys) : null;
}
/** Is someone `y` high on the stair or the terrace, off the ground (walk.ts then asks only `visitorsWall()`) */
export const visitorsUp = (x: number, z: number, y: number) => y > CLIMB_UP && standOn(x, z, y).length > 0;
/** Up there, where someone (radius `m`, feet at `y`) can't step: off the flight, the landing and the terrace (their rails) */
export function visitorsWall(x: number, z: number, y: number, m = 0): boolean {
  for (const [dx, dz] of [[0, 0], [m, 0], [-m, 0], [0, m], [0, -m]]) if (!standOn(x + dx, z + dz, y).length) return true;
  return false;
}

/** All the base's land: the fence's box out to the visitors' car park and the two drives' ends on the country road
 * (the camp's chunk's land, districts.ts, and the kept land's box, landuse.ts: both lie east of the fence's box since
 * the base was made smaller) */
export const AIRBASE_LAND: Rect = [AIRBASE_RECT[0], AIRBASE_RECT[1], Math.max(AIRBASE_RECT[2], VISITORS[2], VISITORS_DRIVE[2], GATE_DRIVE[2]), VISITORS[3]];

/** The tree on the island at each of the visitors' car park's bay rows' west end (the loop's polish, 2026-12-05;
 * written out, to keep the boot light: airbase.test.ts holds them to airbasedress.ts `VISITOR_BAY_ROWS`) */
export const VISITOR_TREES: [number, number, number][] = [
  [-88.55, -276, 0.7],
  [-88.55, -267.2, 0.7],
];

/** Where you stand in front of the visitors' centre (its door faces the car park, south) */
export const VISITOR_SPAWN = { x: -47, z: -283, yaw: 0 };

/**
 * The base's avenue (docs/airbase-shrink-plan.md Phase 2): in from the main gate's apron, west along the north of the
 * HQ and the barracks, then bending north-west to the apron's east side (it ran north from the old main gate to the
 * wall's gate till the base was made smaller). The base's own road: not in the street plan
 */
export const AVENUE_HALF = 5;
const AVENUE_Z = MAIN_GATE.z;
export const AVENUE: Pt[] = [
  [MAIN_GATE.x - 10, AVENUE_Z],
  [-150, AVENUE_Z],
  [-190, -440],
  [-200, -470],
];
/** The base's lesser roads' half width */
export const ROAD_HALF = 3.5;
/**
 * The wall road: north off the avenue, past the runway's east end between two of its approach lights (they stand
 * every 15 from x -117: at -87 and -72 here), bending short of the north side to the line of the wall's gate and up
 * its yard to it (wherever the wall's gap stands, however far off the wall: `npm run test:wide`)
 */
const WALL_ROAD_X = -79.5;
const WALL_GATE_X = (WALL_GATE[0] + WALL_GATE[2]) / 2;
export const WALL_ROAD: Pt[] = [
  [WALL_ROAD_X, AVENUE_Z - AVENUE_HALF],
  [WALL_ROAD_X, -700],
  [WALL_GATE_X, -718],
  [WALL_GATE_X, WALL_GATE[3]],
];

/** The lots kept clear (the plans' layout): nothing else is built on them */
export const KEPT: { id: string; phase: 2 | 3; rect: Rect }[] = [
  { id: 'airfield', phase: 2, rect: [-690, -640, -110, -420] },
  { id: 'fuel', phase: 2, rect: [-575, -490, -520, -450] },
  { id: 'parade', phase: 3, rect: [-102, -362, -58, -324] },
  { id: 'hq', phase: 3, rect: [-102, -394, -58, -370] },
  { id: 'barracks', phase: 3, rect: [-262, -388, -112, -324] },
  { id: 'services', phase: 3, rect: [-310, -352, -270, -332] },
  { id: 'motorpool', phase: 3, rect: [-420, -400, -335, -328] },
  { id: 'range', phase: 3, rect: [-716, -420, -600, -340] },
];

/** What's solid from the boot: the wall, its shut gates and their piers, the guardhouses, the barriers' posts, the visitors' centre */
export const AIRBASE_SOLIDS: Box[] = [
  ...FENCE_RUNS.flatMap((r) => runBoxes(r)),
  // (each gate shut: a steel sliding gate across its opening, between its piers)
  ...GATES.flatMap((g) => runBoxes([gatePt(g, -g.half, 0), gatePt(g, g.half, 0)])),
  ...GATES.flatMap((g) => piersOf(g).map(([x, z]): Box => [x - PIER / 2, z - PIER / 2, x + PIER / 2, z + PIER / 2, PIER_H])),
  ...GATES.map((g): Box => [...guardhouseOf(g), GUARDHOUSE_H]),
  ...GATES.flatMap((g) => canopyPostsOf(g).map(([x, z]): Box => [x - CANOPY.post / 2, z - CANOPY.post / 2, x + CANOPY.post / 2, z + CANOPY.post / 2, CANOPY.h])),
  ...GATES.map((g): Box => {
    const [p] = barrierOf(g);
    return [p[0] - 0.2, p[1] - 0.2, p[0] + 0.2, p[1] + 0.2, BARRIER_Y + 0.2];
  }),
  [...VISITOR_CENTRE, VISITOR_CENTRE_H],
  // (the stair's flight past its first steps and its landing, solid from the ground: nobody walks under them; the
  // foot's open, to step onto)
  [VISITOR_STAIR.rect[0], VISITOR_LANDING[1], VISITOR_STAIR.rect[2], VISITOR_STAIR.rect[3] - 1.4, VISITOR_CENTRE_H],
  [...SIGN_WALL, SIGN_WALL_H],
  // (the cars parked in the visitors' bays: you walk round them)
];

/** The nearest a point is to a run */
export function toRun(x: number, z: number, [a, b]: [Pt, Pt]) {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - (a[0] + dx * t), z - (a[1] + dz * t));
}
const inR = (r: Rect, x: number, z: number, m: number) => x > r[0] - m && x < r[2] + m && z > r[1] - m && z < r[3] + m;
/** How far trees keep from the fence (its belt either side), and from the avenue's middle */
export const FENCE_CLEAR = 4;
export const AVENUE_CLEAR = AVENUE_HALF + 4;
/**
 * The base's land kept clear of trees (landuse.ts `KEEPS`), `m` further: the fence's line, the gate and its drive, the
 * visitors' area and its drive, the avenue and the kept lots. The rest of it keeps its woods (round the shelters)
 */
export function airbaseKeep(x: number, z: number, m = 0): boolean {
  if (FENCE_RUNS.some((r) => toRun(x, z, r) < FENCE_CLEAR + m)) return true;
  if (
    GATES.some((g) => {
      const [a, d] = inGate(g, x, z);
      return Math.abs(a) < g.half + 8 + m && d > -10 - m && d < APRON_OUT + m;
    })
  )
    return true;
  for (let i = 1; i < AVENUE.length; i++) if (toRun(x, z, [AVENUE[i - 1], AVENUE[i]]) < AVENUE_CLEAR + m) return true;
  for (const road of [WALL_ROAD, SERVICE_ROAD]) for (let i = 1; i < road.length; i++) if (toRun(x, z, [road[i - 1], road[i]]) < ROAD_HALF + 2.5 + m) return true;
  // (the approach lights past the runway's east end, outside its lot)
  if (Math.abs(z - RUNWAY.z) < 4 + m && x > APPROACH[1][0] - 2 - m && x < APPROACH[1][1] + 2 + m) return true;
  // (Phase 3's outside its lots: the water tower, the watchtowers)
  if (Math.hypot(x - WATER_TOWER.x, z - WATER_TOWER.z) < WATER_TOWER.r + 3 + m) return true;
  if (WATCHTOWERS.some(([wx, wz]) => Math.hypot(x - wx, z - wz) < 4 + m)) return true;
  return [VISITORS, VISITORS_DRIVE, GATE_DRIVE, WALL_GATE, ...KEPT.map((k) => k.rect)].some((r) => inR(r, x, z, 2 + m));
}

/** How far x, z is from the fence's line (any run of it) */
export const fromFence = (x: number, z: number) => Math.min(...FENCE_RUNS.map((r) => toRun(x, z, r)));

/** The lamps' spacing along the south fence (inside it, reaching to it: the side the town sees), and their foot (on the
 * open ground, as the country roads' are) */
export const FENCE_LAMP_GAP = 90;
const LAMP_Y = 0.02;
/**
 * The base's lamps (x, z, ry, y; world.ts `addLamp()`: ry 0 reaches east, a quarter turn north): along the inside of
 * the south fence, every `FENCE_LAMP_GAP`, short of its east corner; one outside each gate, by its barrier's post,
 * over the way in; and round the visitors' car park
 */
export const AIRBASE_LAMPS: [number, number, number, number][] = (() => {
  const out: [number, number, number, number][] = [];
  for (let x = FENCE[0][0] + FENCE_LAMP_GAP / 2; x < FENCE[SOUTH_RUNS][0] - 20; x += FENCE_LAMP_GAP) out.push([x, southFenceZ(x) - 2.5, -Math.PI / 2, LAMP_Y]);
  // (out past the checkpoint's canopy)
  for (const g of GATES) out.push([...gatePt(g, -g.half - 2.2, CANOPY.out[1] + 2.4), g.ry, LAMP_Y]);
  for (const x of [VISITORS[0] + 8, (VISITORS[0] + VISITORS[2]) / 2, VISITORS[2] - 8]) out.push([x, VISITORS[3] - 2, Math.PI / 2, LAMP_Y]);
  return out;
})();

/* ---------- The airfield (docs/military-plan.md Phase 2): the plan's signed-off layout ---------- */

/** The runway: west to east at z, its half width; the approach lights out past each end */
export const RUNWAY = { x0: -620, x1: -120, z: -540, half: 6 };
export const APPROACH: [number, number][] = [
  [-680, RUNWAY.x0 - 3],
  [RUNWAY.x1 + 3, -60],
];
/** The parallel taxiway south of the runway, its connectors to it (x), and the north taxiway with its links */
export const TAXIWAY = { x0: -610, x1: -130, z: -516, half: 3.5 };
export const CONNECTORS = [-600, -480, -370, -250, -140];
export const NORTH_TAXI = { x0: -580, x1: -140, z: -578, half: 3 };
export const NORTH_LINKS = [-580, -360, -140];
/** The nine hardened shelters in threes on stubs north of the north taxiway (their middles; each 16 wide, 20 deep) */
export const SHELTER = { w: 16, d: 20, h: 6.5 };
export const SHELTERS: Pt[] = [-560, -520, -480, -380, -340, -300, -220, -180, -140].map((x, i) => [x, i % 2 ? -612 : -606] as Pt);
/** The main apron, the three hangars along its south side (each 40 by 26), the control tower, the fire station, the fuel farm */
export const APRON: Rect = [-470, -508, -200, -462];
export const HANGARS: Rect[] = [
  [-460, -458, -420, -432],
  [-400, -458, -360, -432],
  [-340, -458, -300, -432],
];
export const HANGAR_H = 11;
export const TOWER: Pt = [-262, -452];
/** The tower's cab's top (under the Emporium's roof, 12.5) */
export const TOWER_TOP = 11.6;
export const FIRE_STATION: Rect = [-238, -462, -214, -446];
export const FUEL_FARM: Rect = [-575, -490, -520, -450];
/** The airfield's chunk's land (districts.ts `airbase-field`: airbasefield3d.ts draws it in strips across it), out to
 * the east approach lights' end */
export const AIRFIELD_RECT: Rect = [-700, -640, -40, -440];


/** The fire station's height, the fuel farm's tanks (x, z middles, radius, height) and its bund wall's height */
export const FIRE_H = 5.2;
export const FUEL_TANKS: [number, number, number, number][] = [
  [-562, -478, 4.6, 6],
  [-547, -478, 4.6, 6],
  [-562, -462, 4.6, 6],
  [-547, -462, 4.6, 6],
  [-530, -470, 3.2, 4.4],
];
export const BUND_H = 1.1;
/** Which hangar stands open, a transport inside (Phase 2's parked aircraft) */
export const OPEN_HANGAR = 1;
/** The tower's footprint (its base building) and its shaft's (x0, z0, x1, z1) */
export const TOWER_BASE: Rect = [TOWER[0] - 6, TOWER[1] - 4, TOWER[0] + 6, TOWER[1] + 4];
export const TOWER_SHAFT: Rect = [TOWER[0] - 1.8, TOWER[1] - 1.8, TOWER[0] + 1.8, TOWER[1] + 1.8];

/**
 * The base's hangar (docs/airbase-aircraft-plan.md Phase 5): the open hangar walked into and flown out of. Its walls a
 * shell (the back, the sides, the door panels stacked at each end of the opening), its roof a ceiling for flying
 * (`BASE_HANGAR_ROOF`, under the hall's ceiling); your own aircraft from it stands in its east half, nose to the doors
 * (`BASE_HANGAR_SPOT`); the door in its east wall, near the front, opens the hangar's menu (`BASE_HANGAR_DOOR`); the
 * Northgate panel's Hangar walks you in on the apron there, looking in (`BASE_HANGAR_SPAWN`)
 */
const OPEN = HANGARS[OPEN_HANGAR];
/** The hall's walls' height inside, and the door panels' width */
export const HANGAR_WALL = HANGAR_H - 2.2;
export const HANGAR_DOOR_W = (OPEN[2] - OPEN[0] - 2) / 6;
export const BASE_HANGAR_SHELL: Box[] = [
  [OPEN[0], OPEN[3] - 0.4, OPEN[2], OPEN[3], HANGAR_H],
  [OPEN[0], OPEN[1], OPEN[0] + 0.4, OPEN[3], HANGAR_H],
  [OPEN[2] - 0.4, OPEN[1], OPEN[2], OPEN[3], HANGAR_H],
  [OPEN[0] + 0.4, OPEN[1] + 0.1, OPEN[0] + 0.4 + HANGAR_DOOR_W, OPEN[1] + 0.4, HANGAR_WALL - 0.5],
  [OPEN[2] - 0.4 - HANGAR_DOOR_W, OPEN[1] + 0.1, OPEN[2] - 0.4, OPEN[1] + 0.4, HANGAR_WALL - 0.5],
];
export const BASE_HANGAR_ROOF: Box = [OPEN[0] + 0.4, OPEN[1], OPEN[2] - 0.4, OPEN[3] - 0.4, HANGAR_WALL - 0.3];
export const BASE_HANGAR_SPOT = { x: OPEN[0] + 27, z: OPEN[1] + 12, yaw: Math.PI / 2 };
export const BASE_HANGAR_DOOR = { x: OPEN[2] + 0.55, z: OPEN[1] + 3.6 };
export const BASE_HANGAR_SPAWN = (() => {
  const [x, z] = [BASE_HANGAR_DOOR.x + 1.6, OPEN[1] - 2.6];
  return { x, z, yaw: Math.atan2(-(BASE_HANGAR_SPOT.x - x), -(BASE_HANGAR_SPOT.z - z)) };
})();

/** The airfield's buildings' solids (in `AIRBASE_SOLIDS`): for flying, the camera and anything that reaches them */
export const AIRFIELD_SOLIDS: Box[] = [
  ...HANGARS.filter((_, i) => i !== OPEN_HANGAR).map((h): Box => [...h, HANGAR_H]),
  ...BASE_HANGAR_SHELL,
  [...TOWER_BASE, 3.6],
  [...TOWER_SHAFT, TOWER_TOP],
  [...FIRE_STATION, FIRE_H],
  ...FUEL_TANKS.map(([x, z, r, h]): Box => [x - r, z - r, x + r, z + r, h]),
  ...SHELTERS.map(([x, z]): Box => [x - SHELTER.w / 2, z - SHELTER.d, x + SHELTER.w / 2, z, SHELTER.h]),
];

/* ---------- The base itself (docs/military-plan.md Phase 3): the plan's signed-off layout ---------- */

/** The parade ground (east of the barracks, inside the main gate: docs/airbase-shrink-plan.md), its three flagpoles along its north edge and the monument by the HQ */
export const PARADE: Rect = [-102, -362, -58, -324];
export const FLAGPOLES: Pt[] = [-96, -80, -64].map((x) => [x, -360] as Pt);
export const FLAG_H = 9;
export const MONUMENT: Pt = [-80, -366];
/** The HQ facing the parade ground (its door south), three storeys */
export const HQ: Rect = [-102, -394, -58, -370];
export const HQ_H = 9.6;
/** Twelve barracks blocks, three rows of four, two storeys, their doors south */
export const BARRACKS: Rect[] = [0, 1, 2].flatMap((r) => [0, 1, 2, 3].map((c): Rect => [-262 + c * 40, -336 - r * 26, -232 + c * 40, -324 - r * 26]));
export const BARRACKS_H = 6.4;
/** West of the barracks: the mess hall (x0, z0, x1, z1, height; the gym and the medical centre went when the base was
 * made smaller, docs/airbase-shrink-plan.md) */
export const SERVICES: { id: 'mess'; rect: Rect; h: number }[] = [{ id: 'mess', rect: [-310, -352, -270, -332], h: 5.2 }];
/** The motor pool, west of the mess hall: its yard, its shed along the north side, and the service road in to its
 * east side, off the avenue's bend and round the north of the barracks */
export const MOTOR_POOL: Rect = [-420, -400, -335, -328];
export const MOTOR_SHED: Rect = [-414, -398, -340, -384];
export const MOTOR_SHED_H = 6;
export const SERVICE_ROAD: Pt[] = [
  [AVENUE[1][0], AVENUE[1][1]],
  [-268, -397],
  [-322, -372],
  [MOTOR_POOL[2], -364],
];
/** The water tower: its legs' footprint half, its tank (from, to, radius) and its cap's top */
export const WATER_TOWER = { x: -120, z: -432, half: 2.6, tank: [8, 11.2] as [number, number], r: 3.4, top: 12.1 };
/** The firing range (scenery: lanes, the berm the lanes face, the range house; no targets, nothing on show) */
export const RANGE: Rect = [-716, -420, -600, -340];
export const BERM: Rect = [-716, -418, -706, -342];
export const BERM_H = 4;
export const RANGE_HOUSE: Rect = [-612, -396, -600, -364];
/** The wall gate's gatehouse against the wall (its blast doors shut on its south face) */
export const GATEHOUSE_H = 9;

/** The watchtowers: every so far round the fence, 6 inside it, clear of the gates and the wall gate's yard (x, z) */
export const TOWER_GAP = 300;
export const WATCHTOWER_H = 8;
export const WATCHTOWERS: Pt[] = (() => {
  const out: Pt[] = [];
  let run = 0;
  let next = TOWER_GAP / 2;
  for (const [a, b] of FENCE_RUNS) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    while (next <= run + len) {
      const t = (next - run) / len;
      const [x, z] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      // (6 in from the fence, on its inside)
      const [nx, nz] = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len];
      const p: Pt = inAirbase(x + nx * 6, z + nz * 6) ? [x + nx * 6, z + nz * 6] : [x - nx * 6, z - nz * 6];
      // (in a corner, nearer the next run than its own: a little further on instead)
      if (FENCE_RUNS.some((r) => toRun(p[0], p[1], r) < 5.5)) {
        next += 15;
        continue;
      }
      if (!GATES.some((g) => Math.hypot(p[0] - g.x, p[1] - g.z) < 30) && !(p[0] > WALL_GATE[0] - 40 && p[0] < WALL_GATE[2] + 40 && p[1] < -720)) out.push(p);
      next += TOWER_GAP;
    }
    run += len;
  }
  return out;
})();

/** The lamp standards down both sides of the avenue's straight, from the main gate to its bend (added to the city's
 * lamps): the north side's reach south over it, the south side's north */
export const AVENUE_LAMP_GAP = 40;
export const AVENUE_LAMPS: [number, number, number, number][] = (() => {
  const out: [number, number, number, number][] = [];
  for (let x = AVENUE[0][0] - 12; x > AVENUE[1][0] + 4; x -= AVENUE_LAMP_GAP)
    for (const s of [-1, 1]) out.push([x, AVENUE_Z + s * (AVENUE_HALF + 1.2), s < 0 ? -Math.PI / 2 : Math.PI / 2, 0.02]);
  return out;
})();

/** The base's other roads' lamps (the polish, 2026-12-04; added to the city's lamps): down the east side of the wall
 * road's straight every `ROAD_LAMP_GAP`, reaching west over it, none within `RUNWAY_CLEAR` of the runway's line (it
 * crosses the approach lights there); and one by the gate's drive, half way out, reaching south over it */
export const ROAD_LAMP_GAP = 50;
export const RUNWAY_CLEAR = 45;
export const ROAD_LAMPS: [number, number, number, number][] = (() => {
  const out: [number, number, number, number][] = [];
  const [[x, z0], [, z1]] = WALL_ROAD;
  for (let z = z0 - 30; z > z1 + 10; z -= ROAD_LAMP_GAP) if (Math.abs(z - RUNWAY.z) > RUNWAY_CLEAR) out.push([x + ROAD_HALF + 1.2, z, Math.PI, 0.02]);
  out.push([(GATE_DRIVE[0] + GATE_DRIVE[2]) / 2, GATE_DRIVE[1] - 1.2, -Math.PI / 2, 0.02]);
  return out;
})();

/* ---------- At night (docs/military-plan.md Phase 4) ---------- */

/** The apron's floodlight masts, between and beside the hangars (x, z), their height (under the Emporium's 12.5) */
export const APRON_MASTS: Pt[] = [
  [-410, -461],
  [-350, -461],
  [-284, -461],
];
export const MAST_H = 10.5;
/** Their pools of light on the apron (x, z, size: world.ts `addPool()`, at the boot, as the airport's) */
export const BASE_POOLS: [number, number, number][] = APRON_MASTS.flatMap(([x, z]) => [8, 17].map((d): [number, number, number] => [x, z - d, 13]));
/** The camp's own lamps (the lit camp, 2026-12-04; added to the city's lamps): up the spine path at each barracks row's
 * path, at the front row's two other gaps, at the two back rows' ends, by the mess hall's terrace, along the south
 * edge of the motor pool's yard and down the east side of the parade ground, each reaching over its path or yard */
export const CAMP_LAMPS: [number, number, number, number][] = (() => {
  const out: [number, number, number, number][] = [];
  const y = 0.02;
  const gap = (c: number) => (BARRACKS[c][2] + BARRACKS[c + 1][0]) / 2;
  for (const r of [0, 1, 2]) {
    const z = BARRACKS[r * 4][3] + 2.7;
    out.push([gap(1) + 1.8, z, Math.PI, y]);
    if (r === 0) for (const c of [0, 2]) out.push([gap(c), z, Math.PI / 2, y]);
    else out.push([BARRACKS[0][0] - 1.5, z, 0, y], [BARRACKS[3][2] + 1.5, z, Math.PI, y]);
  }
  const m = SERVICES[0].rect;
  out.push([(m[0] + m[2]) / 2 + 7, m[3] + 7, Math.PI / 2, y]);
  for (const x of [MOTOR_POOL[0] + 20, MOTOR_POOL[2] - 25]) out.push([x, MOTOR_POOL[3] + 0.9, Math.PI / 2, y]);
  for (const z of [PARADE[3] - 10, PARADE[1] + 10]) out.push([PARADE[2] + 1.2, z, Math.PI, y]);
  return out;
})();
/**
 * The base's pools of light at night, other than the apron masts' (x, z, size; written out, to keep the boot light:
 * airbase.test.ts holds each by what it lights): under the gate's canopy; the camp's doors (the HQ's portico, the mess
 * hall's, the motor shed's front, the range house's, either side of the wall gate's doors); the airfield's (the fire
 * station, the tower's door, the open hangar's mouth, the pump house); the visitors' centre's door; each
 * shelter's stub, under the lamp over its doors
 */
export const DOOR_POOLS: [number, number, number][] = [
  [-38.3, -404, 11],
  [-80, -365.5, 8],
  [-290, -330, 7],
  [-396, -381.5, 9],
  [-358, -381.5, 9],
  [-606, -362, 5],
  [-226, -465, 9],
  [-262, -458, 6],
  [-380, -461, 11],
  [-538.2, -483.1, 4],
  [-47, -284, 7],
  ...SHELTERS.map(([x, z]): [number, number, number] => [x, z + 4, 7]),
  // (the wall gate's, either side of its doors, worked out: it stands at the world's edge, which the wide world moves)
  ...[-9.6, 9.6].map((d): [number, number, number] => [(WALL_GATE[0] + WALL_GATE[2]) / 2 + d, WALL_GATE[3] + 2.2, 6]),
];
/** The jeeps parked behind the HQ, beside the avenue (x0, z0, x1, z1; nose west), on their concrete pad */
export const JEEP_H = 1.7;
export const PARKED_JEEPS: Rect[] = [0, 1, 2].map((k): Rect => [(HQ[0] + HQ[2]) / 2 + 4.5 + k * 5, HQ[1] - 4.3, (HQ[0] + HQ[2]) / 2 + 8.3 + k * 5, HQ[1] - 2.5]);
/**
 * The motor pool's tanks and ATVs (docs/airbase-aircraft-plan.md Phase 4; the tanks' barrels the owner's exception,
 * 2026-12-11: parked and driven as scenery, never firing, never turned on anyone): in rows on the yard south of the
 * trucks, noses south (x, z middles; their size). The ATVs are ridden as the bikes are (the garage's Dune Mule)
 */
export const TANK = { L: 4.9, W: 2.12, H: 1.7 };
export const ATV = { L: 1.2, W: 0.68, H: 0.72 };
export const PARKED_TANKS: Pt[] = [-405, -395, -385].map((x): Pt => [x, MOTOR_POOL[3] - 17]);
export const PARKED_ATVS: Pt[] = [-353, -350.5, -348].map((x): Pt => [x, MOTOR_POOL[3] - 17]);
/** The camp's planted trees (x, z, size; broadleaf, added to the city's trees at the boot): along the avenue's
 * straight clear of its lamps and the HQ, down the parade ground's and the HQ's west side, between the barracks rows
 * at the gaps between their blocks (clear of the rows' loops), and either end of the mess hall's terrace */
export const BASE_TREES: [number, number, number][] = [
  ...[-92, -118, -132].map((x): [number, number, number] => [x, AVENUE_Z - AVENUE_HALF - 2.4, 0.9]),
  ...[-118, -132].map((x): [number, number, number] => [x, AVENUE_Z + AVENUE_HALF + 2.4, 0.9]),
  ...[PARADE[3] - 6, (PARADE[1] + PARADE[3]) / 2, PARADE[1] + 6, HQ[3] - 6, HQ[1] + 6].map((z): [number, number, number] => [PARADE[0] - 3.5, z, 0.85]),
  ...[1, 2].flatMap((r) => [0, 2].map((c): [number, number, number] => [(BARRACKS[c][2] + BARRACKS[c + 1][0]) / 2, (BARRACKS[(r - 1) * 4][1] + BARRACKS[r * 4][3]) / 2, 0.8])),
  ...[SERVICES[0].rect[0] + 4, SERVICES[0].rect[2] - 4].map((x): [number, number, number] => [x, SERVICES[0].rect[3] + 3.5, 0.8]),
];
/** The base's buildings' solids (in `SOLIDS`) */
export const BASE_SOLIDS: Box[] = [
  ...APRON_MASTS.map(([x, z]): Box => [x - 0.3, z - 0.3, x + 0.3, z + 0.3, MAST_H]),
  [...HQ, HQ_H],
  ...BARRACKS.map((r): Box => [...r, BARRACKS_H]),
  ...SERVICES.map(({ rect, h }): Box => [...rect, h]),
  [...MOTOR_SHED, MOTOR_SHED_H],
  // (nose south: their length along z)
  [WATER_TOWER.x - WATER_TOWER.r, WATER_TOWER.z - WATER_TOWER.r, WATER_TOWER.x + WATER_TOWER.r, WATER_TOWER.z + WATER_TOWER.r, WATER_TOWER.top],
  [...BERM, BERM_H],
  [...RANGE_HOUSE, 4],
  [...WALL_GATE, GATEHOUSE_H],
  ...WATCHTOWERS.map(([x, z]): Box => [x - 1.6, z - 1.6, x + 1.6, z + 1.6, WATCHTOWER_H]),
  ...FLAGPOLES.map(([x, z]): Box => [x - 0.15, z - 0.15, x + 0.15, z + 0.15, FLAG_H]),
  [MONUMENT[0] - 1.6, MONUMENT[1] - 1.6, MONUMENT[0] + 1.6, MONUMENT[1] + 1.6, 6],
];
