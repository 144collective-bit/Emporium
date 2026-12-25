/*
 * Ironside Works (the owner's name; docs/industry-plan.md; the owner's call: the industrial quarter in the west, on the
 * south bank past Riverside Raceway, between the riverside road and the wall). Phase 1: the land and the streets.
 * DOM-free, tested in tests/industry.test.ts. Step 1a is this file alone: nothing in the city reads it yet (the street
 * plan, the land, the lamps and the drawing take it up in the steps after).
 *
 * - **The land** (`IRON_EDGE`): the draft map's wandering outline (docs/industry-map.png, signed off 2026-12-11), a
 *   street's width off the raceway's west side and clear of the wall's floodlights. `inIronside()`.
 * - **The streets** (`IRON_STREETS`): Ironside Road in from the riverside road (`ew4-w`) at a junction of its own
 *   (`JUNCTION`: the plan's second choice, taken because the road's turning loop, which the draft left from, stands
 *   here only at today's size of world; in the wide test the road runs on past), down to its ring (`iron-ring`), a
 *   wandering loop round the power station's land, bending round the knoll on its east; and three short lanes off the
 *   ring into the yards (the water works' drive, the scrapyard's gate, the depot's). One lane each way.
 * - **The blocks** (`IRON_BLOCKS`): the land the streets leave, a sidewalk round each: the ring's inside (the power
 *   station), the north (the water works), the west (the cannery, the sawmill, the scrapyard), the south (the tip, the
 *   depot, the cottages) and the east (the foundry, the knoll, the cement works). The lanes run into their blocks,
 *   which are cut round them. The riverside road's loop and its stub keep their own ground (`LOOP_CLEAR`).
 * - **The footpaths** (`IRON_PATHS`): through the back of every yard and on from each lane's end, so nothing is a
 *   dead end on foot. For walking and bikes.
 * - **Lamps** (`IRON_LAMPS`): sodium, along the sidewalks.
 *
 * Fixed world numbers, today's (south of the river after both widenings: no `SOUTH_SHIFT` / `WIDEN` to add). West of
 * the old edge (x -680) it stands on the strip out to the wall, which is there at every size of world; nothing here
 * reads the edge. Names are made up.
 */
import { LANE, WALK_W } from './layout';

export type Pt = [number, number];
export type Rect = [number, number, number, number];

/** The district's name (the owner's): its signs and its places */
export const IRONSIDE_NAME = 'Ironside Works';

/** Its streets: one lane each way */
export const HALF = LANE;
const W = WALK_W;
/** A street's middle to the far side of its sidewalk */
const IN = HALF + W;

/* ---------- The land ---------- */

/** The quarter's edge, wandering (the draft's): a street's width off the raceway, clear of the wall's floodlights */
export const IRON_EDGE: Pt[] = [
  [-748, 146], [-720, 143], [-690, 145], [-668, 143], [-640, 144], [-612, 162], [-598, 166],
  [-596, 200], [-599, 236], [-595, 268], [-598, 300], [-594, 326], [-600, 340],
  [-640, 343], [-690, 339], [-722, 344], [-746, 338], [-749, 290], [-745, 240], [-750, 190],
];
export const IRONSIDE_RECT: Rect = [Math.min(...IRON_EDGE.map((p) => p[0])), Math.min(...IRON_EDGE.map((p) => p[1])), Math.max(...IRON_EDGE.map((p) => p[0])), Math.max(...IRON_EDGE.map((p) => p[1]))];

/** How far p is from a line (closed: its last point joined to its first) */
export function distTo(line: Pt[], p: Pt, closed = false): number {
  let best = Infinity;
  const n = line.length;
  for (let i = closed ? 0 : 1; i < n; i++) {
    const [a, b] = [line[(i + n - 1) % n], line[i]];
    const [vx, vz] = [b[0] - a[0], b[1] - a[1]];
    const l2 = vx * vx + vz * vz;
    const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vz) / l2)) : 0;
    best = Math.min(best, Math.hypot(p[0] - a[0] - vx * t, p[1] - a[1] - vz * t));
  }
  return best;
}
/** Is p inside a closed outline */
export function inside(poly: Pt[], p: Pt): boolean {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [a, b] = [poly[i], poly[j]];
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) hit = !hit;
  }
  return hit;
}
/** Is x, z on the quarter's land (`m` round it, or in from its edge if negative) */
export function inIronside(x: number, z: number, m = 0): boolean {
  if (x < IRONSIDE_RECT[0] - m || x > IRONSIDE_RECT[2] + m || z < IRONSIDE_RECT[1] - m || z > IRONSIDE_RECT[3] + m) return false;
  const p: Pt = [x, z];
  const d = distTo(IRON_EDGE, p, true);
  return inside(IRON_EDGE, p) ? m >= 0 || d > -m : d < m;
}

/** How far x, z is outside the quarter's land (0 on it): the ground's worn round it (ground.ts) */
export const ironDist = (x: number, z: number) => (inside(IRON_EDGE, [x, z]) ? 0 : distTo(IRON_EDGE, [x, z], true));

/**
 * The riverside road's turning loop and its stub (rural.ts: there at today's size of world, where the road ends at
 * x -654.3): its middle and how far round it the quarter's blocks keep off, so the loop, its verge and its fence stay
 * as they are
 */
export const LOOP_CLEAR = { at: [-654.3, 155] as Pt, r: 12.5, stub: [-654.3, 137] as Pt };

/* ---------- The streets ---------- */

/** The riverside road's line (`ew4-w`, z) and where Ironside Road leaves it: east of the loop, clear of its kerb */
export const RIVER_ROAD_Z = 137;
export const JUNCTION: Pt = [-636, RIVER_ROAD_Z];
/** Where Ironside Road crosses the riverside road's fence, its verge and its ditch (x0, z0, x1, z1: ruralfence.ts leaves a gap) */
export const IRON_GAP: Rect = [JUNCTION[0] - HALF - W - 1.2, RIVER_ROAD_Z + HALF, JUNCTION[0] + HALF + W + 1.2, RIVER_ROAD_Z + 8];

/** The ring, from where Ironside Road meets it (its north-east corner): down its east side round the knoll, west along
 * the south, up the west and back along the north by the tanks. Closed: its last point is its first */
const RING: Pt[] = [
  [-652, 180], [-651, 204], [-658, 224], [-660, 250], [-655, 276], [-652, 298], [-656, 310], [-676, 314],
  [-694, 310], [-703, 300], [-706, 268], [-702, 236], [-707, 206], [-703, 188], [-692, 180], [-684, 178.8], [-672, 177],
];
/** Where each lane leaves the ring (a corner of it: Tank Lane's on a straight, so the traffic turning there has no
 * bend to round as well) */
const AT = { works: 15, scrap: 10, depot: 7 } as const;
/** The corner kept sharp: where Ironside Road meets the ring, a junction's three arms (a lane leaves from the middle
 * of its corner's bend, `bendAt()`) */
const SHARP: number[] = [0];
/**
 * A line's corners rounded: each bend eased over `back` along its two sides (less on a short side) in a few short
 * chords, but the corners in `keep` (and an open line's ends). `of[k]` is where corner k's points are in the line
 */
export function rounded(ctrl: Pt[], keep: number[], closed = true, back = 6, chords = 4): { pts: Pt[]; of: number[][] } {
  const n = ctrl.length;
  const pts: Pt[] = [];
  const of: number[][] = [];
  for (let k = 0; k < n; k++) {
    const [a, p, c] = [ctrl[(k + n - 1) % n], ctrl[k], ctrl[(k + 1) % n]];
    if (keep.includes(k) || (!closed && (k === 0 || k === n - 1))) {
      of.push([pts.length]);
      pts.push(p);
      continue;
    }
    const [la, lc] = [Math.hypot(p[0] - a[0], p[1] - a[1]), Math.hypot(c[0] - p[0], c[1] - p[1])];
    const t = Math.min(back, la * 0.45, lc * 0.45);
    const [s, e]: Pt[] = [
      [p[0] + ((a[0] - p[0]) * t) / la, p[1] + ((a[1] - p[1]) * t) / la],
      [p[0] + ((c[0] - p[0]) * t) / lc, p[1] + ((c[1] - p[1]) * t) / lc],
    ];
    const ix: number[] = [];
    for (let j = 0; j <= chords; j++) {
      const u = j / chords;
      const [w0, w1, w2] = [(1 - u) * (1 - u), 2 * u * (1 - u), u * u];
      ix.push(pts.length);
      pts.push([+(w0 * s[0] + w1 * p[0] + w2 * e[0]).toFixed(3), +(w0 * s[1] + w1 * p[1] + w2 * e[1]).toFixed(3)]);
    }
    of.push(ix);
  }
  return { pts, of };
}
/** The ring's line: its corners eased, so it bends round the land rather than turning at each */
const RING_LINE = rounded(RING, SHARP);
/** Ironside Road's: off the riverside road, round the east of its loop and down to the ring's corner */
const ROAD_LINE = rounded([JUNCTION, [-637, 151], [-641, 164], [-647, 173], RING[0]], [], false);
/** The middle of the ring's bend at a corner (on its line: where a footpath leaves it) */
const bendAt = (k: number): Pt => RING_LINE.pts[RING_LINE.of[k][RING_LINE.of[k].length >> 1]];

export interface IronStreet {
  id: string;
  name: string;
  pts: Pt[];
  half: number;
  loop?: boolean;
}
export const IRON_STREETS: IronStreet[] = [
  // (round the loop's east side and down to the ring)
  { id: 'iron-road', name: 'Ironside Road', pts: ROAD_LINE.pts, half: HALF },
  { id: 'iron-ring', name: 'Ironside Road', pts: [...RING_LINE.pts, RING_LINE.pts[0]], half: HALF, loop: true },
  { id: 'iron-works', name: 'Tank Lane', pts: [bendAt(AT.works), [-690, 166.5]], half: HALF },
  { id: 'iron-scrap', name: 'Breakers Lane', pts: [bendAt(AT.scrap), [-722, 270]], half: HALF },
  { id: 'iron-depot', name: 'Depot Lane', pts: [bendAt(AT.depot), [-674, 330]], half: HALF },
];
const street = (id: string) => IRON_STREETS.find((s) => s.id === id)!;
/** The lanes: each ends in its yard (its last point), a footpath on from there */
export const IRON_LANES = ['iron-works', 'iron-scrap', 'iron-depot'].map(street);

export interface IronCrossing {
  id: string;
  at: Pt;
  streets: string[];
  lights: boolean;
}
export const IRON_CROSSINGS: IronCrossing[] = [
  { id: 'iron-ew4', at: JUNCTION, streets: ['ew4-w', 'iron-road'], lights: false },
  { id: 'iron-road-ring', at: RING[0], streets: ['iron-road', 'iron-ring'], lights: false },
  ...IRON_LANES.map((l): IronCrossing => ({ id: `${l.id}-ring`, at: l.pts[0], streets: [l.id, 'iron-ring'], lights: false })),
];
/** How near p is to any of the quarter's streets' middles */
export const toStreet = (p: Pt) => Math.min(...IRON_STREETS.map((s) => distTo(s.pts, p)));

/* ---------- The footpaths ---------- */

/** A footpath's width (walked and cycled: bollards where one meets a street) */
export const PATH_W = 1.4;
export const IRON_PATHS: { id: string; pts: Pt[] }[] = [
  // Round the knoll's back from the ring's east side to the cottages
  { id: 'knoll', pts: [bendAt(1), [-632, 214], [-616, 238], [-606, 262], [-603, 300], [-612, 322]] },
  // From the ring's south-east corner through the cottages to meet it
  { id: 'cottages', pts: [bendAt(6), [-640, 318], [-624, 322], [-612, 322]] },
  // On from Breakers Lane's end up the wall's side to Tank Lane's end
  { id: 'wallside', pts: [street('iron-scrap').pts[1], [-738, 262], [-742, 226], [-736, 196], [-724, 176], street('iron-works').pts[1]] },
  // On from Depot Lane's end west behind the tip
  { id: 'tip', pts: [street('iron-depot').pts[1], [-700, 334], [-730, 332]] },
  // From the ring's south-west out to the tip
  { id: 'mound', pts: [bendAt(8), [-712, 322], [-730, 332]] },
];

/** A bollard (as Endswood's footpaths': endswood.ts `BOLLARD`) */
export const BOLLARD = { r: 0.12, h: 0.85 };
/** The bollards: a pair where a footpath leaves a street or a lane's end, on the sidewalk, either side of the path */
export const IRON_BOLLARDS: Pt[] = IRON_PATHS.flatMap((f) => {
  const out: Pt[] = [];
  for (const end of [0, 1]) {
    const [e, n] = end ? [f.pts[f.pts.length - 1], f.pts[f.pts.length - 2]] : [f.pts[0], f.pts[1]];
    if (toStreet(e) > 0.01) continue;
    const l = Math.hypot(n[0] - e[0], n[1] - e[1]);
    const [ux, uz] = [(n[0] - e[0]) / l, (n[1] - e[1]) / l];
    // (far enough along the path that both stand on the sidewalk, clear of the kerb, however the path leaves)
    const at = (t: number, k: number): Pt => [+(e[0] + ux * t - uz * k * (PATH_W / 2 + 0.22)).toFixed(3), +(e[1] + uz * t + ux * k * (PATH_W / 2 + 0.22)).toFixed(3)];
    let t = HALF + 0.45;
    while (t < HALF + 2 && [-1, 1].some((k) => toStreet(at(t, k)) < HALF + 0.3)) t += 0.1;
    for (const k of [-1, 1]) out.push(at(t, k));
  }
  return out;
});
/** What's solid: the bollards (x0, z0, x1, z1, height: solids.ts) */
export const IRON_SOLIDS: [number, number, number, number, number][] = IRON_BOLLARDS.map(([x, z]) => [x - BOLLARD.r, z - BOLLARD.r, x + BOLLARD.r, z + BOLLARD.r, BOLLARD.h]);

/* ---------- The blocks ---------- */

/** A line moved `d` to its right as it runs (mitred at its corners; closed: a loop's) */
export function offsetLine(pts: Pt[], d: number, closed = false): Pt[] {
  const n = pts.length;
  const dir = (i: number): Pt => {
    const [a, b] = [pts[(i + n) % n], pts[(i + 1) % n]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  };
  return pts.map((p, i): Pt => {
    const before = closed || i > 0 ? dir(i - 1) : dir(i);
    const after = closed || i < n - 1 ? dir(i) : dir(i - 1);
    // (to the right of a line running along u, seen from above with z to the south: -uz, ux)
    const [nx, nz] = [-(before[1] + after[1]), before[0] + after[0]];
    const l = Math.hypot(nx, nz) || 1;
    // (the mitre: further out at a corner, so each side stays `d` off its own run; capped at a sharp one)
    const k = Math.min(2, 1 / Math.max(0.2, (nx / l) * -before[1] + (nz / l) * before[0]));
    return [p[0] + (nx / l) * d * k, p[1] + (nz / l) * d * k];
  });
}
/** Where the line from p along u first crosses a closed outline (how far along; Infinity if it never does) */
function reach(p: Pt, u: Pt, poly: Pt[]) {
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const [a, b] = [poly[i], poly[(i + 1) % poly.length]];
    const [vx, vz] = [b[0] - a[0], b[1] - a[1]];
    const den = u[0] * vz - u[1] * vx;
    if (Math.abs(den) < 1e-9) continue;
    const t = ((a[0] - p[0]) * vz - (a[1] - p[1]) * vx) / den;
    const w = ((a[0] - p[0]) * u[1] - (a[1] - p[1]) * u[0]) / den;
    if (t > 0.2 && w >= -1e-9 && w <= 1 + 1e-9) best = Math.min(best, t);
  }
  return best;
}
/** The ground a lane takes out of its block: from where each of its kerbs' far sides meets the ring's (`kerb`), up one
 * side, round its end and back down the other */
function cut(l: IronStreet, kerb: Pt[]): Pt[] {
  const [a, b] = l.pts;
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [ux, uz] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
  const at = (t: number, side: number): Pt => [a[0] + ux * t - uz * side * IN, a[1] + uz * t + ux * side * IN];
  // (a hair past the meeting point, so the corner stays a sidewalk's width off both streets)
  const from = (side: number) => reach(at(0, side), [ux, uz], kerb) + 0.01;
  // (its right side out, across its end a sidewalk past it, its left side back)
  return [at(from(1), 1), at(len + IN, 1), at(len + IN, -1), at(from(-1), -1)];
}

export interface IronBlock {
  id: string;
  /** What stands on it in the phases after (the draft's) */
  name: string;
  /** Its outline inside its sidewalk, counter-clockwise from above as streetplan.ts's (west side going south first) */
  poly: Pt[];
  walk: number;
}
/** The ring's two kerbs' far sides: inside it and outside (the ring runs clockwise from above: its right is inside) */
const RING_IN = offsetLine(RING_LINE.pts, IN, true);
const RING_FAR = offsetLine(RING_LINE.pts, -IN, true);
/** The outside's points round one corner of the ring, in the ring's order */
const out = (k: number): Pt[] => RING_LINE.of[k].map((i) => RING_FAR[i]);
/** Ironside Road's east side, from clear of the riverside road down to the ring */
const ROAD_EAST = offsetLine(ROAD_LINE.pts, -IN);
/** And its west side: the strip between it, the ring and the loop's clearing is the north block's */
const ROAD_WEST = offsetLine(ROAD_LINE.pts, IN);
/** Its sides' points round one of its corners */
const roadEast = (k: number): Pt[] => ROAD_LINE.of[k].map((i) => ROAD_EAST[i]);
const roadWest = (k: number): Pt[] => ROAD_LINE.of[k].map((i) => ROAD_WEST[i]);
/**
 * Where two blocks meet along the ring's outer kerb between a and b (in the ring's order): each one's last point on the
 * kerb and a point straight out from it (`da`, `db` out), their sidewalks just touching between
 */
function seam(a: Pt, b: Pt, da: number, db: number): [Pt[], Pt[]] {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [ux, uz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  const at = (t: number, o: number): Pt => [a[0] + ux * t + uz * o, a[1] + uz * t - ux * o];
  const g = W + 0.075;
  return [
    [at(l / 2 - g, 0), at(l / 2 - g, da)],
    [at(l / 2 + g, db), at(l / 2 + g, 0)],
  ];
}
/** An outline turned to run counter-clockwise from above (west side going south first) */
const ccw = (poly: Pt[]): Pt[] => (poly.reduce((a, p, i) => a + p[0] * poly[(i + 1) % poly.length][1] - poly[(i + 1) % poly.length][0] * p[1], 0) > 0 ? [...poly].reverse() : poly);
const [works, scrap, depot] = IRON_LANES.map((l) => cut(l, RING_FAR));
/** A lane's way out of its block with the ring's kerb either side of its mouth: the outside's points round its corner
 * before the lane (in the ring's order), the cut round the lane, and the points after */
function mouth(k: number, l: IronStreet, c: Pt[]): Pt[] {
  const ix = RING_LINE.of[k];
  const mid = ix.length >> 1;
  const clear = (i: number) => distTo(l.pts, RING_FAR[i]) > IN + 0.05;
  return [...ix.slice(0, mid).filter(clear).map((i) => RING_FAR[i]), c[3], c[2], c[1], c[0], ...ix.slice(mid + 1).filter(clear).map((i) => RING_FAR[i])];
}
/** The seams on the ring's outside: east and south, south and west, west and north */
const SE = seam(out(5)[3], out(5)[4], 4, 4);
const SW = seam(out(9)[0], out(9)[1], 4, 1.5);
const NW = seam(out(13)[out(13).length - 1], out(14)[0], 4, 6.5);
export const IRON_BLOCKS: IronBlock[] = (
  [
    // Inside the ring
    ['iron-core', 'The power station', RING_IN],
    // North, west of the riverside road's loop: along the edge, round Tank Lane, along the ring's north side to
    // Ironside Road (the corner where their kerbs meet cut off blunt, so its sidewalk stays off the asphalt), and back
    // under the loop's clearing
    ['iron-north', 'The water works', [[-745, 149], [-746, 173], [-712, 173.5], ...NW[1], ...out(14), ...mouth(AT.works, IRON_LANES[0], works), ...out(16), [-654.4, 177.05], [-652.5, 176.3], roadWest(3)[4], [-660, 170.5], [-669.5, 171], [-670.5, 160], [-668.5, 147.5], [-690, 148.5], [-720, 146.5]]],
    // West, along the wall's side: from under the water works down to the tip, round Breakers Lane
    ['iron-west', 'The cannery, the sawmill and the scrapyard', [[-746, 177.5], [-743, 240], [-746, 300], [-712, 303], ...SW[1], ...out(9).slice(1), ...mouth(AT.scrap, IRON_LANES[1], scrap), ...out(11), ...out(12), ...out(13), ...NW[0], [-712, 177]]],
    // South: the tip in its west corner, along under the ring to the cottages, round Depot Lane
    ['iron-south', 'The tip, the depot and the cottages', [[-746, 306], [-745, 336], [-722, 340.5], [-690, 336], [-640, 340], [-602, 337], [-598, 325], [-600, 303.2], ...SE[1], out(5)[4], ...out(6), ...mouth(AT.depot, IRON_LANES[2], depot), ...out(8), out(9)[0], ...SW[0], [-712, 306.6]]],
    // East, towards the raceway: down Ironside Road's and the ring's east side, back up inside the edge
    ['iron-east', 'The foundry, the knoll and the cement works', [...roadEast(2), ...roadEast(3), [-649.4, 180.8], ...out(1), ...out(2), ...out(3), ...out(4), ...out(5).slice(0, 4), ...SE[0], [-600, 300.5], [-597, 268], [-601, 236], [-598, 200], [-600, 168.5], [-612, 164.5]]],
  ] as [string, string, Pt[]][]
).map(([id, name, poly]) => ({ id, name, poly: ccw(poly), walk: W }));

/* ---------- Lamps ---------- */

/** The sidewalks' top (world.ts SLAB) */
const SLAB_Y = 0.15;
const LAMP_GAP = 18;
/** Lamps: x, z, the way the arm reaches (over the street), the foot's height; sodium (lampposts.ts) */
export const IRON_LAMPS: [number, number, number, number][] = (() => {
  const out: [number, number, number, number][] = [];
  const mouths = [...IRON_CROSSINGS.map((c) => c.at), ...IRON_PATHS.flatMap((p) => [p.pts[0], p.pts[p.pts.length - 1]])];
  const off = HALF + 0.45;
  let n = 0;
  for (const s of [street('iron-road'), street('iron-ring')]) {
    let next = LAMP_GAP / 2;
    let run = 0;
    for (let i = 1; i < s.pts.length; i++) {
      const [a, b] = [s.pts[i - 1], s.pts[i]];
      const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const [ux, uz] = [(b[0] - a[0]) / seg, (b[1] - a[1]) / seg];
      for (; next < run + seg; next += LAMP_GAP) {
        const d = next - run;
        // (each side in turn, on the sidewalk just in from the kerb; the other side where the first has no sidewalk, is
        // at a crossing or a path's mouth, or is pinched by a bend)
        for (const side of n % 2 ? [1, -1] : [-1, 1]) {
          const p: Pt = [a[0] + ux * d - uz * side * off, a[1] + uz * d + ux * side * off];
          // (a lamp's arm reaches along cos ry, -sin ry: world.ts buildLamps(); back over the street)
          const arm: Pt = [uz * side, -ux * side];
          if (toStreet(p) < off - 0.01 || toStreet([p[0] + arm[0] * 0.4, p[1] + arm[1] * 0.4]) > off - 0.35) continue;
          if (mouths.some((m) => Math.hypot(m[0] - p[0], m[1] - p[1]) < 4)) continue;
          if (!IRON_BLOCKS.some((k) => !inside(k.poly, p) && distTo(k.poly, p, true) < W - 0.2)) continue;
          out.push([+p[0].toFixed(3), +p[1].toFixed(3), Math.atan2(-arm[1], arm[0]), SLAB_Y]);
          n++;
          break;
        }
      }
      run += seg;
    }
  }
  return out;
})();
