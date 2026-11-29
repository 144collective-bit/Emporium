/*
 * Port Meridian's map (docs/meridian-plan.md; DOM-free, tested in tests/meridian.test.ts): the cyberpunk port built
 * for driving and combat, written from the owner's description. 900 x 900 tiles, the sea to the east.
 *
 * The road plan is the owner's own example map, traced (2026-11-28; after rings and spokes, "just concentric
 * circles", and a plan in its manner, "closer to my map: trace its main roads more literally"): its two roundabouts
 * where it has them (Meridian Spire in the upper one), its main roads read off its picture point by point (`at()`),
 * its river across the north and its two railways, its parks. One more roundabout stands by the harbour, which the
 * map doesn't have, and the sea, the port and the motorway round the city are ours. The blocks between the main roads
 * are cut by small streets that run in long smooth bends (a lattice turned by a slow swirl and pulled by a slow
 * wave), ending on the main roads in T-junctions. One sky road snakes over it all.
 *
 * The same every time (the small streets grow from a seed). Real junctions, slip roads and buildings come with the
 * later steps. Every name is made up.
 */
import { cleanMap, curveOf, inPoly, type CityMap } from '../citymap';

export const PORT_MERIDIAN = 'port-meridian';

type P = [number, number];
type Lv = -1 | 0 | 1;
type Raw = { id: string; kind: string; level: Lv; to?: Lv; pts: P[] };
const street = (id: string, kind: string, level: Lv, pts: P[]): Raw => ({ id, kind, level, pts });
/** A ramp: a street that starts on one level and ends on another */
const ramp = (id: string, kind: string, from: Lv, to: Lv, pts: P[]): Raw => ({ id, kind, level: from, to, pts });
const r1 = (v: number) => Math.round(v * 10) / 10;
const dist = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** The nearest point of some lines to p */
function snapTo(lines: readonly P[][], p: P): P {
  let best: P = p;
  let d = Infinity;
  for (const line of lines)
    for (let i = 1; i < line.length; i++) {
      const [ax, az] = line[i - 1];
      const [bx, bz] = line[i];
      const len2 = (bx - ax) ** 2 + (bz - az) ** 2 || 1;
      const t = Math.min(1, Math.max(0, ((p[0] - ax) * (bx - ax) + (p[1] - az) * (bz - az)) / len2));
      const q: P = [ax + (bx - ax) * t, az + (bz - az) * t];
      if (dist(p, q) < d) [best, d] = [[r1(q[0]), r1(q[1])], dist(p, q)];
    }
  return best;
}
/** How far a point is from some lines */
const offLines = (lines: readonly P[][], p: P) => dist(p, snapTo(lines, p));

/* ---------- The sea, and the motorway round the city ---------- */

const SEA: P[] = [[450, -450], [330, -450], [312, -330], [330, -200], [300, -128], [242, -112], [226, -40], [230, 40], [250, 110], [310, 130], [335, 220], [312, 340], [330, 450], [450, 450]];
// The motorway: on its deck along the east (over the harbour's mouth), coming down to the ground at each end of its
// west half
const RING_EAST: P[] = [[60, -392], [200, -380], [270, -330], [288, -220], [285, -110], [283, 0], [285, 110], [290, 230], [270, 330], [200, 385], [60, 392]];
// (the two ramps are short, so the roads that reach the motorway from the north and the south meet it on the ground)
const RING_NORTH: P[] = [[60, -392], [34, -392], [8, -391]];
const RING_SOUTH: P[] = [[60, 392], [34, 392], [8, 391]];
const RING_WEST: P[] = [[8, 391], [-120, 390], [-250, 392], [-350, 372], [-392, 300], [-395, 150], [-390, 0], [-392, -150], [-385, -300], [-340, -372], [-250, -392], [-120, -390], [8, -391]];
const MOTORWAY = [
  street('ring-east', 'motorway', 1, RING_EAST),
  ramp('ring-north', 'motorway', 1, 0, RING_NORTH),
  ramp('ring-south', 'motorway', 1, 0, RING_SOUTH),
  street('ring-west', 'motorway', 0, RING_WEST),
];
/** The land inside the motorway */
const INSIDE: P[] = [...RING_EAST, ...RING_SOUTH.slice(1), ...RING_WEST.slice(1, -1), ...[...RING_NORTH].reverse().slice(0, -1)];
/** A point put on the motorway's ground half */
const onGround = (p: P) => snapTo([curveOf(RING_WEST)], p);

/* ---------- The roundabouts: where the owner's map has them, and one by the harbour ---------- */

/**
 * The owner's example map, traced (2026-11-28: "closer to my map: trace its main roads more literally"). Its picture
 * is 576 wide and 625 tall; `at(u, v)` is where a point of it falls on the land inside the motorway. Each main road
 * below is read off it, the points in the picture's own numbers.
 */
const at = (u: number, v: number): P => [r1(-385 + u * 1.024), r1(-385 + v * 1.232)];

/** Meridian Spire, in the middle of the Circus: the map's upper roundabout (its radius is the Spire's own `loop`: maplandmarks.ts) */
export const CENTRE: P = at(203, 187);
export const CIRCUS_R = 38;
/** The other roundabouts: the map's lower one, and one where the roads meet by the harbour */
export const HUBS: { id: string; at: P; r: number }[] = [
  { id: 'south-circus', at: at(265, 530), r: 24 },
  { id: 'lantern-circus', at: [150, 40], r: 18 },
];
const CIRCLES = [{ at: CENTRE, r: CIRCUS_R }, ...HUBS];
/** A circle as a closed street */
const circle = (c: P, r: number, n: number): P[] => {
  const pts = Array.from({ length: n }, (_, i): P => [r1(c[0] + Math.cos((i / n) * Math.PI * 2) * r), r1(c[1] + Math.sin((i / n) * Math.PI * 2) * r)]);
  return [...pts, pts[0]];
};
const ROUNDABOUTS = [street('circus', 'avenue', 0, circle(CENTRE, CIRCUS_R, 20)), ...HUBS.map((h) => street(h.id, 'avenue', 0, circle(h.at, h.r, 14)))];

/**
 * A line with the roundabouts cut out of it: it stops on a roundabout's circle and starts again on its far side, so
 * a road joins a roundabout rather than running through its middle. The pieces left.
 */
function cutByCircles(pts: readonly P[]): P[][] {
  const inOf = (p: P) => CIRCLES.find((c) => dist(c.at, p) < c.r) ?? null;
  /** Where the piece from `inside` to `outside` crosses the circle */
  const edge = (c: { at: P; r: number }, inside: P, outside: P): P => {
    let [lo, hi] = [0, 1];
    for (let n = 0; n < 24; n++) {
      const t = (lo + hi) / 2;
      if (dist(c.at, [inside[0] + (outside[0] - inside[0]) * t, inside[1] + (outside[1] - inside[1]) * t]) < c.r) lo = t;
      else hi = t;
    }
    return [r1(inside[0] + (outside[0] - inside[0]) * hi), r1(inside[1] + (outside[1] - inside[1]) * hi)];
  };
  const out: P[][] = [];
  let run: P[] = [];
  for (let i = 0; i < pts.length; i++) {
    const h = inOf(pts[i]);
    const before = i ? inOf(pts[i - 1]) : null;
    if (!h) {
      if (before) run = [edge(before, pts[i - 1], pts[i])];
      run.push(pts[i]);
    } else if (i && !before && run.length) {
      run.push(edge(h, pts[i], pts[i - 1]));
      out.push(run);
      run = [];
    }
  }
  if (run.length > 1) out.push(run);
  return out.filter((p) => p.length > 1 && dist(p[0], p[p.length - 1]) > 3);
}

/* ---------- The harbour's front and the port's quays ---------- */

const FRONT: P[] = [[212, -118], [210, -60], [212, 0], [214, 60], [222, 118]];
const QUAY_NORTH: P[] = [[212, -118], [228, -180], [222, -250], [208, -330]];
const QUAY_SOUTH: P[] = [[222, 118], [246, 190], [240, 270], [214, 340]];

/* ---------- The main roads, traced from the owner's map ---------- */

const [SOUTH, LANTERN] = [HUBS[0].at, HUBS[1].at];
// Into the Circus (the map's upper roundabout): from the west edge, from the north, from the west-south-west; out of
// it east in the long curve under the river, and south down the map's one straight-ish road
const WEST_IN: P[] = [onGround([-392, -268]), at(60, 110), at(110, 130), at(150, 152), CENTRE];
const NORTH_ROAD: P[] = [CENTRE, at(215, 100), at(240, 40), onGround(at(228, 0))];
const WEST_OUT: P[] = [CENTRE, at(110, 215), at(60, 235), onGround([-392, -77])];
const GREAT_CURVE: P[] = [CENTRE, at(300, 217), at(360, 212), at(430, 213), at(500, 222), at(552, 232), snapTo([curveOf(FRONT)], [212, -100])];
const SPINE: P[] = [CENTRE, at(190, 264), at(210, 337), at(194, 410)];
// Across the middle (the map's long road beside its railway), from the west edge to the harbour's roundabout
const CROSS_ROAD: P[] = [onGround([-394, 150]), at(100, 464), at(200, 462), at(300, 455), at(380, 440), at(470, 400), LANTERN];
const CROSS_LINE = curveOf(CROSS_ROAD);
SPINE.push(snapTo([CROSS_LINE], at(197, 462)));
const GREAT_LINE = curveOf(GREAT_CURVE);
// Out of South Circus (the map's lower roundabout): north in the arc through the middle to the Great Curve; east to
// the quay; west past Arrivals; south, and south-east, to the motorway
const CENTRE_ARC: P[] = [SOUTH, at(262, 455), at(255, 400), at(250, 330), at(270, 270), snapTo([GREAT_LINE], at(300, 217))];
const EAST_ROAD: P[] = [SOUTH, at(350, 520), at(420, 500), at(480, 470), at(542, 450), snapTo([curveOf(QUAY_SOUTH)], [236, 160])];
const EAST_LINE = curveOf(EAST_ROAD);
const ARRIVALS_WAY: P[] = [SOUTH, at(170, 520), at(100, 507), at(44, 486), onGround([-394, 200])];
const ARRIVALS_LINE = curveOf(ARRIVALS_WAY);
const SOUTH_ROAD: P[] = [SOUTH, at(267, 580), onGround(at(270, 630))];
const SOUTH_EAST: P[] = [SOUTH, at(340, 590), onGround(at(380, 630))];
// The roads down the west side and the east (the map's, beside its long parks), and the ones in the north-east
const WEST_SIDE: P[] = [snapTo([curveOf(WEST_OUT)], at(60, 235)), at(62, 300), at(65, 400), snapTo([CROSS_LINE], at(70, 465))];
const WEST_MID: P[] = [snapTo([curveOf(WEST_OUT)], at(128, 210)), at(128, 300), at(130, 400), snapTo([CROSS_LINE], at(135, 463))];
const EAST_SIDE: P[] = [snapTo([GREAT_LINE], at(366, 212)), at(372, 256), at(375, 300), at(378, 380), snapTo([CROSS_LINE], at(378, 441))];
const NORTH_CROSS: P[] = [snapTo([curveOf(NORTH_ROAD)], at(240, 40)), at(300, 32), at(400, 60), at(480, 90), at(542, 100), snapTo([curveOf(QUAY_NORTH)], [224, -240])];
const NORTH_EAST: P[] = [at(480, 90), [150, -310], [185, -326], [208, -330]];
const LANTERN_ROAD: P[] = [snapTo([GREAT_LINE], at(493, 221)), [112, -70], [138, -18], LANTERN];
const LANTERN_SOUTH: P[] = [LANTERN, [160, 100], snapTo([EAST_LINE], [140, 182])];
const HARBOUR_LINK: P[] = [LANTERN, [182, 34], snapTo([curveOf(FRONT)], [214, 26])];

// Along the water and inside the motorway: an embankment road on each bank of the river (west of the North Road the
// road in from the west is the south bank's; east of the Centre Arc the Great Curve is), and a road inside the
// motorway across the south. Side streets end on these, as they'd otherwise have nothing to meet there
const NORTH_LINE = curveOf(NORTH_ROAD);
const SOUTH_BANK: P[] = [snapTo([NORTH_LINE], [-166, -262]), [-112, -236], [-72, -186], [-50, -150], snapTo([GREAT_LINE], [-40, -124])];
const NORTH_BANK: P[] = [snapTo([NORTH_LINE], [-150, -322]), [-96, -292], [-30, -226], [30, -208], [70, -200], [118, -196], [165, -186], [205, -176], snapTo([curveOf(QUAY_NORTH)], [228, -180])];
const SOUTH_FRONT: P[] = [snapTo([ARRIVALS_LINE], [-230, 262]), [-222, 316], [-170, 348], [-110, 352], snapTo([curveOf(SOUTH_EAST)], [-46, 334])];

// More for streets to end on: a wharf road round each half of the port by the water, a road inside the motorway in
// the north-west, and one along The Burn's north edge
const WHARF_NORTH: P[] = [[208, -330], [250, -322], [286, -302], [296, -250], [290, -206], snapTo([curveOf(QUAY_NORTH)], [224, -198])];
const WHARF_SOUTH: P[] = [snapTo([curveOf(QUAY_SOUTH)], [230, 140]), [276, 150], [306, 196], [308, 260], [290, 314], [250, 338], [214, 340]];
const WEST_FRONT: P[] = [snapTo([curveOf(WEST_IN)], [-350, -258]), [-364, -200], [-368, -130], snapTo([curveOf(WEST_OUT)], [-366, -86])];
const YARD_SOUTH: P[] = [[214, 340], [202, 290], [186, 220], snapTo([EAST_LINE], [176, 172])];
const BURN_ROAD: P[] = [snapTo([curveOf(SOUTH_EAST)], [-70, 306]), [-20, 284], [70, 268], [150, 280], snapTo([curveOf(YARD_SOUTH)], [198, 275])];

/** A road laid by hand, cut where it meets a roundabout: one street, or a numbered piece each side of one */
const named = (id: string, kind: string, pts: P[]): Raw[] => cutByCircles(pts).map((p, n, all) => street(all.length > 1 ? `${id}-${n + 1}` : id, kind, 0, p));
const MAIN: Raw[] = [
  ...named('west-in', 'avenue', WEST_IN),
  ...named('north-road', 'avenue', NORTH_ROAD),
  ...named('west-out', 'avenue', WEST_OUT),
  ...named('great-curve', 'avenue', GREAT_CURVE),
  ...named('spine', 'avenue', SPINE),
  ...named('cross-road', 'avenue', CROSS_ROAD),
  ...named('centre-arc', 'avenue', CENTRE_ARC),
  ...named('east-road', 'avenue', EAST_ROAD),
  ...named('arrivals-way', 'avenue', ARRIVALS_WAY),
  ...named('south-road', 'avenue', SOUTH_ROAD),
  ...named('south-east', 'avenue', SOUTH_EAST),
  ...named('north-cross', 'avenue', NORTH_CROSS),
  ...named('west-side', 'street', WEST_SIDE),
  ...named('west-mid', 'street', WEST_MID),
  ...named('east-side', 'street', EAST_SIDE),
  ...named('north-east', 'street', NORTH_EAST),
  ...named('lantern-road', 'street', LANTERN_ROAD),
  ...named('lantern-south', 'street', LANTERN_SOUTH),
  ...named('harbour-link', 'avenue', HARBOUR_LINK),
  ...named('south-bank', 'street', SOUTH_BANK),
  ...named('north-bank', 'street', NORTH_BANK),
  ...named('south-front', 'street', SOUTH_FRONT),
  ...named('wharf-north', 'street', WHARF_NORTH),
  ...named('wharf-south', 'street', WHARF_SOUTH),
  ...named('west-front', 'street', WEST_FRONT),
  ...named('burn-road', 'street', BURN_ROAD),
];

/* ---------- The river, its channel, the railways, the sky road ---------- */

/** The river's middle, as the map has it: in at the west, up round the north-west park, then east across the north as far as its channel */
const RIVER_LINE: P[] = [[-450, -231], at(0, 125), at(60, 70), at(132, 36), at(195, 60), at(270, 95), at(330, 150), at(400, 165), at(435, 170)];
const RIVER_W = 15;
/** Water as an outline: a line widened to `w` */
function widened(line: readonly P[], w: number): P[] {
  const side = (s: number) =>
    line.map((p, i): P => {
      const a = line[Math.max(0, i - 1)];
      const b = line[Math.min(line.length - 1, i + 1)];
      const len = dist(a, b) || 1;
      return [r1(p[0] - ((b[1] - a[1]) / len) * (w / 2) * s), r1(p[1] + ((b[0] - a[0]) / len) * (w / 2) * s)];
    });
  return [...side(1), ...side(-1).reverse()];
}
const RIVER_POLY = widened(curveOf(RIVER_LINE), RIVER_W);
/** The river's lower stretch: a drained concrete channel, to drive along, out to the harbour */
const CHANNEL_LINE: P[] = [at(435, 170), at(485, 174), at(530, 182), [205, -150], [254, -122]];
const WATERWAYS = [street('channel', 'channel', -1, CHANNEL_LINE)];

/** The map's two railways, on viaducts: one across the north-east, one beside the Cross Road that bends up to the harbour */
const RAIL_NORTH: P[] = [at(215, 5), at(318, 51), at(415, 95), at(503, 132), at(576, 162), [258, -170]];
const RAIL_SOUTH: P[] = [[-372, 128], at(100, 449), at(200, 447), at(300, 441), at(376, 425), at(454, 390), [112, 62], [124, 14], [160, -4], [206, -10]];
const RAILWAYS = [street('north-line', 'rail', 1, RAIL_NORTH), street('south-line', 'rail', 1, RAIL_SOUTH)];

/** The sky road: one long snake over the city from the motorway's deck in the north-east to its deck in the south-east */
const SKYWAY_LINE: P[] = [snapTo([curveOf(RING_EAST)], [96, -390]), [60, -320], [20, -240], [-10, -160], [26, -80], [64, -10], [40, 70], [34, 150], [74, 232], [122, 300], [166, 352], snapTo([curveOf(RING_EAST)], [202, 386])];
const SKY = [street('skyway', 'motorway', 1, SKYWAY_LINE)];

/* ---------- The slip roads and the ways into the channel (R3: every level reached from the streets) ---------- */

const [SKY_LINE, EAST_DECK] = [curveOf(SKYWAY_LINE), curveOf(RING_EAST)];
/**
 * A slip road: off a deck at its head, down to a ground road at its foot, which it meets square. Each was found by
 * searching the finished street plan for a way down that passes over nothing while it's low and lands a block from
 * any junction (tests/meridian.test.ts holds them to that), so the small streets were left as they are.
 */
/** A point `back` tiles out from `foot` on a road's line, square to the road, on the side `from` is */
function squareTo(road: P[], foot: P, from: P, back: number): P {
  let best = 1;
  for (let i = 1; i < road.length; i++) if (offLines([[road[i - 1], road[i]]], foot) < offLines([[road[best - 1], road[best]]], foot)) best = i;
  const [a, b] = [road[best - 1], road[best]];
  const len = dist(a, b) || 1;
  const n: P = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len];
  const side = Math.sign(n[0] * (from[0] - foot[0]) + n[1] * (from[1] - foot[1])) || 1;
  return [r1(foot[0] + n[0] * side * back), r1(foot[1] + n[1] * side * back)];
}
/**
 * A point a little way from `to` towards `from`, when `from` is far off: a curve through points very unevenly
 * spaced overshoots at the short piece, and this evens them
 */
const leadIn = (from: P, to: P): P[] => (dist(from, to) > 34 ? [[r1(to[0] + ((from[0] - to[0]) / dist(from, to)) * 15), r1(to[1] + ((from[1] - to[1]) / dist(from, to)) * 15)]] : []);
const slip = (id: string, deck: P[], ground: P[], pts: P[]): Raw => {
  const foot = snapTo([ground], pts[pts.length - 1]);
  // (its last stretch square to the road it meets; a point of its line too near that stretch is left out, or the
  // line would kink there)
  const square = squareTo(ground, foot, pts[pts.length - 2], 12);
  const way = [snapTo([deck], pts[0]), ...pts.slice(1, -1).filter((q) => dist(q, square) > 20)];
  return ramp(id, 'slip', 1, 0, [...way, ...leadIn(way[way.length - 1], square), square, foot]);
};
/** A way into the channel: off a ground road, down a cut in the bank, onto the channel's floor */
const dive = (id: string, ground: P[], pts: P[]): Raw => {
  const head = snapTo([ground], pts[0]);
  const square = squareTo(ground, head, pts[1], 12);
  const way = pts.slice(1).filter((q) => dist(q, square) > 20);
  return ramp(id, 'slip', 0, -1, [head, square, ...leadIn(way[0], square), ...way]);
};
const QUAY_NORTH_LINE = curveOf(QUAY_NORTH);
export const SLIPS: Raw[] = [
  // Off the sky road: at its north end, a pair either side where it crosses the Great Curve, a pair in the south
  slip('sky-off-north', SKY_LINE, curveOf(NORTH_EAST), [[73.2, -345.9], [75.7, -328.9], [111.3, -296.7], [121.2, -286.8]]),
  slip('sky-off-curve-east', SKY_LINE, GREAT_LINE, [[52.5, -39.2], [53.4, -56.4], [55.3, -104.4], [56.6, -122.5]]),
  // (the west one swings round to the south before it lands, so it never turns sharply at its foot)
  slip('sky-off-curve-west', SKY_LINE, GREAT_LINE, [[32.2, -69], [16.3, -75.4], [-30, -83], [-46, -88], [-59, -117.6]]),
  slip('sky-off-south-west', SKY_LINE, EAST_LINE, [[39.7, 168.5], [35.3, 185.1], [1.7, 234.8], [-0.7, 248.3]]),
  slip('sky-off-south-east', SKY_LINE, EAST_LINE, [[114.9, 290.8], [114.4, 273.6], [91.5, 218.1], [85.6, 206.3]]),
  // Off the motorway's deck, down to the port and the harbour's front
  slip('ring-off-north-port', EAST_DECK, QUAY_NORTH_LINE, [[285.4, -259.6], [274.4, -272.8], [222.8, -303.4], [212.3, -306.8]]),
  slip('ring-off-channel', EAST_DECK, QUAY_NORTH_LINE, [[287.3, -157.7], [276.6, -144.3], [229.6, -134.5], [217.2, -134.4]]),
  slip('ring-off-harbour', EAST_DECK, curveOf(FRONT), [[286.8, 142.1], [275.8, 128.9], [234.6, 104.3], [219.5, 101.5]]),
  slip('ring-off-south-port', EAST_DECK, curveOf(WHARF_SOUTH), [[286.2, 273.8], [274.5, 286.5], [234.3, 331], [228.9, 340.5]]),
  // Into the channel, off the Great Curve: one near its head, one near its mouth
  dive('channel-in-west', GREAT_LINE, [[98.2, -116.8], [102.5, -143.6], [90, -159], [75.9, -168.3]]),
  dive('channel-in-east', GREAT_LINE, [[178.5, -99.5], [183.2, -127.5], [198.8, -137.4], [214.6, -138.7]]),
];

/* ---------- Parks and plazas: the map's green blocks ---------- */

const ZONES: { id: string; use: string; poly: P[] }[] = [
  // The long park down the west side, the pair south of the Cross Road, the one by the Circus, the big one in the east
  { id: 'west-park', use: 'park', poly: [at(18, 258), at(48, 255), at(50, 378), at(20, 382)] },
  { id: 'cross-park', use: 'park', poly: [[-296, 204], [-200, 200], [-198, 230], [-292, 222]] },
  { id: 'north-park', use: 'park', poly: [at(126, 84), at(180, 80), at(184, 114), at(130, 120)] },
  { id: 'east-park', use: 'park', poly: [at(390, 284), at(455, 280), at(458, 362), at(394, 366)] },
  { id: 'lantern-plaza', use: 'plaza', poly: [[166, -22], [194, -26], [196, 8], [170, 12]] },
  { id: 'spire-plaza', use: 'plaza', poly: [[-160, -100], [-134, -96], [-136, -66], [-164, -70]] },
];

/* ---------- Districts: the same six, their edges following the main roads ---------- */

const DISTRICTS: { id: string; kind: string; name: string; poly: P[] }[] = [
  { id: 'lantern-row', kind: 'oldtown', name: 'Lantern Row', poly: [[100, -96], [204, -96], [214, -60], [218, 112], [176, 160], [110, 180], [96, 108], [120, 40], [104, -40]] },
  { id: 'breakwater-north', kind: 'port', name: 'Breakwater', poly: [[205, -388], [300, -386], [318, -330], [300, -130], [240, -114], [204, -150], [198, -300]] },
  { id: 'breakwater-south', kind: 'port', name: 'Breakwater', poly: [[246, 114], [310, 134], [333, 220], [310, 345], [205, 384], [200, 300], [216, 180]] },
  { id: 'arrivals', kind: 'arrivals', name: 'Arrivals', poly: [[-390, 206], [-300, 236], [-232, 262], [-244, 384], [-350, 370], [-390, 300]] },
  // The Burn: open ground in the south-east, between the South-East road and the port
  { id: 'burn', kind: 'wasteland', name: 'The Burn', poly: [[-20, 300], [70, 285], [190, 300], [196, 380], [10, 384]] },
  { id: 'spires', kind: 'towers', name: 'The Spires', poly: [[-300, -250], [-60, -250], [60, -136], [104, -40], [120, 40], [96, 108], [4, 157], [-78, 176], [-283, 186], [-330, 60], [-330, -100]] },
  { id: 'ironside', kind: 'industry', name: 'Ironside', poly: [[-386, -386], [200, -386], [204, -140], [60, -136], [-60, -250], [-300, -250], [-386, -200]] },
];
const polyOf = (id: string) => DISTRICTS.find((d) => d.id === id)!.poly;

/* ---------- Arrivals, the port's own roads, The Burn's track ---------- */

const SPAWN: P = [-340, 250];
const PAD: P = [-340, 276];
const LOCAL = [
  // Arrivals' own road: off the Arrivals Way, round past the pad's front and back onto it (never a dead end)
  street('arrivals-road', 'street', 0, [snapTo([ARRIVALS_LINE], [-312, 228]), [-320, 242], [-340, 238], [-358, 230], snapTo([ARRIVALS_LINE], [-364, 208])]),
  street('harbour-front', 'avenue', 0, FRONT),
  street('quay-north', 'avenue', 0, QUAY_NORTH),
  street('quay-south', 'avenue', 0, QUAY_SOUTH),
  street('yard-south', 'street', 0, YARD_SOUTH),
  // The Burn's one track, across the open ground from the South-East road to the port's yard road
  street('burn-track', 'lane', 0, [snapTo([curveOf(SOUTH_EAST)], at(340, 590)), [30, 332], [110, 338], [170, 318], snapTo([curveOf(YARD_SOUTH)], [202, 290])]),
];

/* ---------- The small streets: each branches off a road at a right angle, follows the roads' lie, and ends in a T ---------- */

/** Near an outline's edge, or inside it */
const inOrNear = (poly: P[], p: P, reach: number) => inPoly(poly, p) || offLines([[...poly, poly[0]]], p) < reach;
/** Where no small street goes: the water, a roundabout, a park, the arrivals pad, the land's edge by the motorway, The Burn */
const offLimits = (p: P) =>
  inPoly(SEA, p) ||
  inOrNear(RIVER_POLY, p, 9) ||
  offLines([curveOf(CHANNEL_LINE)], p) < 22 ||
  CIRCLES.some((c) => dist(c.at, p) < c.r + 12) ||
  ZONES.some((z) => inOrNear(z.poly, p, 8)) ||
  dist(p, PAD) < 36 ||
  // (outside the motorway's loop, but for the port, whose wharves lie out past its deck)
  (!inPoly(INSIDE, p) && !['breakwater-north', 'breakwater-south'].some((d) => inOrNear(polyOf(d), p, 12))) ||
  // (the motorway where it's on the ground or coming down to it: under its deck a street may pass)
  offLines([curveOf(RING_WEST), curveOf(RING_NORTH), curveOf(RING_SOUTH)], p) < 24 ||
  inOrNear(polyOf('burn'), p, 6);

/**
 * The rules a small street is grown by (the owner, 2026-11-28, on a web that crossed itself at shallow angles and
 * doubled back: "messy road design... this is the foundation of the city so it has to be right"). All in tiles and
 * degrees. tests/meridian.test.ts holds the finished map to them.
 */
/** A set of rules streets are grown by */
export interface Rules {
  step: number;
  bend: number;
  min: number;
  max: number;
  meet: number;
  aside: number;
  clearStart: number;
  apart: number;
  gaps: readonly number[];
  setBack: number;
  most: number;
}
export const GROW: Rules = {
  /** How far a street is traced at a step, and the furthest it bends in one (so it never kinks) */
  step: 4,
  bend: 7,
  /** The shortest and longest a street may be */
  min: 22,
  max: 300,
  /** The least angle a street meets another at: near square */
  meet: 62,
  /** How close a street may come to another without joining it (no two run side by side), past its first stretch */
  aside: 13,
  clearStart: 17,
  /** The least distance between two junctions on one road */
  apart: 17,
  /** How far apart side streets leave a main road, a side street, and a back street */
  gaps: [42, 40, 40, 42, 44],
  /** How far along a side street its first back street leaves (so a back street runs a block behind the main road) */
  setBack: 30,
  /** The most streets grown */
  most: 420,
};
/** Lantern Row's lanes (the owner's pick: tight crooked lanes, much denser than the rest): short blocks, lanes that wander */
export const ROW: Rules = { step: 3, bend: 11, min: 12, max: 130, meet: 56, aside: 8, clearStart: 10, apart: 11, gaps: [20, 18, 18, 18, 20, 20], setBack: 12, most: 170 };
/** Breakwater's yard roads: straight, close, between the quays and the wharves */
export const DOCK: Rules = { step: 4, bend: 3, min: 14, max: 150, meet: 66, aside: 9, clearStart: 12, apart: 12, gaps: [24, 22, 22], setBack: 16, most: 130 };
/** Which rules a grown street was laid by, from its id's first part */
export const RULES: Record<string, Rules> = { st: GROW, row: ROW, dock: DOCK };

interface Seg {
  a: P;
  b: P;
}
/** Every road's pieces, filed by the squares of a grid they pass, to find what's near a point quickly */
class Near {
  private cells = new Map<number, Seg[]>();
  private static readonly CELL = 26;
  private key = (cx: number, cz: number) => (cx + 64) * 512 + (cz + 64);
  add(line: readonly P[]) {
    for (let i = 1; i < line.length; i++) {
      const seg = { a: line[i - 1], b: line[i] };
      const [x0, x1] = [Math.min(seg.a[0], seg.b[0]), Math.max(seg.a[0], seg.b[0])];
      const [z0, z1] = [Math.min(seg.a[1], seg.b[1]), Math.max(seg.a[1], seg.b[1])];
      for (let cx = Math.floor(x0 / Near.CELL); cx <= Math.floor(x1 / Near.CELL); cx++)
        for (let cz = Math.floor(z0 / Near.CELL); cz <= Math.floor(z1 / Near.CELL); cz++) {
          const k = this.key(cx, cz);
          if (!this.cells.has(k)) this.cells.set(k, []);
          this.cells.get(k)!.push(seg);
        }
    }
  }
  /** The pieces within `reach` of a point's square */
  around(p: P, reach: number): Seg[] {
    const out = new Set<Seg>();
    for (let cx = Math.floor((p[0] - reach) / Near.CELL); cx <= Math.floor((p[0] + reach) / Near.CELL); cx++)
      for (let cz = Math.floor((p[1] - reach) / Near.CELL); cz <= Math.floor((p[1] + reach) / Near.CELL); cz++) for (const s of this.cells.get(this.key(cx, cz)) ?? []) out.add(s);
    return [...out];
  }
}
/** The nearest point of a piece to p */
const onSeg = (s: Seg, p: P): P => {
  const len2 = (s.b[0] - s.a[0]) ** 2 + (s.b[1] - s.a[1]) ** 2 || 1;
  const t = Math.min(1, Math.max(0, ((p[0] - s.a[0]) * (s.b[0] - s.a[0]) + (p[1] - s.a[1]) * (s.b[1] - s.a[1])) / len2));
  return [s.a[0] + (s.b[0] - s.a[0]) * t, s.a[1] + (s.b[1] - s.a[1]) * t];
};
/** Where the piece from a to b crosses a piece (a share along a to b; null when it doesn't) */
function hitOf(a: P, b: P, s: Seg): number | null {
  const den = (b[0] - a[0]) * (s.b[1] - s.a[1]) - (b[1] - a[1]) * (s.b[0] - s.a[0]);
  if (Math.abs(den) < 1e-9) return null;
  const t = ((s.a[0] - a[0]) * (s.b[1] - s.a[1]) - (s.a[1] - a[1]) * (s.b[0] - s.a[0])) / den;
  const u = ((s.a[0] - a[0]) * (b[1] - a[1]) - (s.a[1] - a[1]) * (b[0] - a[0])) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : null;
}
/** The angle between two ways, as lines (0 to 90 degrees) */
const between = (ax: number, az: number, bx: number, bz: number) => {
  const c = Math.abs(ax * bx + az * bz) / ((Math.hypot(ax, az) || 1) * (Math.hypot(bx, bz) || 1));
  return (Math.acos(Math.min(1, c)) * 180) / Math.PI;
};

/**
 * The small streets, grown from the roads laid by hand. A side street leaves its parent road at a right angle from
 * a point clear of every junction, then follows the lie of the roads round it (at each step it heads along or square
 * to the nearest roads' own direction, whichever is nearer the way it's going, bending a little at most), and ends
 * where it meets another road, which must be near square; it never crosses one. A line that would meet at a slant,
 * run alongside another road, land near a junction, or run into the water, a park or a roundabout is not laid at
 * all. Side streets then grow back streets the same way, a block behind the road, and those grow more. So every
 * junction a small street makes is a T, near square, and a block from the next.
 */
function grow(hand: readonly Raw[], R: Rules, how: { prefix: string; kinds: [string, string]; region(p: P): boolean; crooked: number }, known: P[] | null): { streets: Raw[]; joins: P[] } {
  const near = new Near();
  /** Every junction there is: where roads end or meet, and where each new street starts and ends */
  const joins: P[] = [];
  /**
   * The T-junctions the small streets have made, each with the way a street would run on through it: a street on
   * the road's other side may start from exactly there, making a square crossroads, rather than a second junction a
   * few tiles along (a junction counts for both sides of its road)
   */
  const tees: { at: P; through: P; used: boolean }[] = [];
  /** The roads small streets may leave and meet, each with its line */
  const parents: { line: P[]; gen: number; lane: boolean }[] = [];
  for (const s of hand) {
    if (s.level !== 0 || s.to !== undefined || s.kind === 'channel' || s.kind === 'rail') continue;
    const line = curveOf(s.pts);
    near.add(line);
    joins.push(line[0], line[line.length - 1]);
    if (s.kind !== 'motorway' && !ROUNDABOUTS.includes(s)) parents.push({ line, gen: 0, lane: false });
  }
  // (where two roads laid by hand cross or touch along their length is a junction too; a later growing is told the
  // junctions the earlier ones found and made)
  if (known) joins.push(...known);
  else
    for (let i = 0; i < parents.length; i++)
      for (let j = i + 1; j < parents.length; j++)
        for (const p of parents[i].line) if (offLines([parents[j].line], p) < 2.5) joins.push(p);

  /** The lie of the roads at a point: the direction the nearest main roads run, the nearer counting for more (an angle, as a line) */
  const mains = parents.map((p) => p.line.filter((_, i) => i % 3 === 0 || i === p.line.length - 1));
  const lieAt = (p: P) => {
    let [cx, sx] = [0, 0];
    for (const line of mains)
      for (let i = 1; i < line.length; i++) {
        const [a, b] = [line[i - 1], line[i]];
        const d = dist(p, onSeg({ a, b }, p));
        if (d > 170) continue;
        const w = 1 / (d + 10) ** 3;
        // (as a line, not an arrow: twice the angle, so two roads running opposite ways agree)
        const t = 2 * Math.atan2(b[1] - a[1], b[0] - a[0]);
        cx += w * Math.cos(t);
        sx += w * Math.sin(t);
      }
    // (crooked: the lie itself wanders from place to place, so an old town's lanes do)
    return Math.atan2(sx, cx) / 2 + how.crooked * Math.sin(p[0] / 23 + p[1] / 31);
  };

  /** Traces a street from `from` heading `dir` (a unit vector); null when it can't be laid by the rules */
  function trace(from: P, dir: P): P[] | null {
    const pts: P[] = [from];
    let [dx, dz] = dir;
    let p = from;
    for (let run = 0; run < R.max; run += R.step) {
      // Along or square to the lie of the roads, whichever is nearer the way it's going
      const lie = lieAt(p);
      let turn = Infinity;
      for (const a of [lie, lie + Math.PI / 2, lie + Math.PI, lie - Math.PI / 2]) {
        const d = Math.atan2(Math.sin(a - Math.atan2(dz, dx)), Math.cos(a - Math.atan2(dz, dx)));
        if (Math.abs(d) < Math.abs(turn)) turn = d;
      }
      const most = (R.bend * Math.PI) / 180;
      const way = Math.atan2(dz, dx) + Math.max(-most, Math.min(most, turn));
      [dx, dz] = [Math.cos(way), Math.sin(way)];
      const q: P = [p[0] + dx * R.step, p[1] + dz * R.step];
      // Does this step meet a road?
      let hit: { t: number; s: Seg } | null = null;
      for (const s of near.around(q, R.step + 2)) {
        const t = hitOf(p, q, s);
        // (not its own parent, just as it leaves)
        if (t === null || (run < R.step * 2 && t < 0.5 && dist(onSeg(s, from), from) < 1)) continue;
        if (!hit || t < hit.t) hit = { t, s };
      }
      if (hit) {
        const end: P = [r1(p[0] + (q[0] - p[0]) * hit.t), r1(p[1] + (q[1] - p[1]) * hit.t)];
        if (between(dx, dz, hit.s.b[0] - hit.s.a[0], hit.s.b[1] - hit.s.a[1]) < R.meet) return null;
        if (run + R.step * hit.t < R.min || joins.some((j) => dist(j, end) < R.apart)) return null;
        // (a kept point just short of the end would hook the curve as it arrives: the street comes in as it was traced)
        if (pts.length > 1 && dist(pts[pts.length - 1], end) < 7) pts.pop();
        pts.push(end);
        return pts;
      }
      if (offLimits(q) || !how.region(q)) return null;
      // Alongside another road without joining it: not laid (but for its own parent, as it leaves)
      if (run >= R.clearStart) {
        // (a road lying across its way, about to be met square, is fine; one running its way isn't)
        for (const s of near.around(q, R.aside)) if (dist(onSeg(s, q), q) < R.aside && between(dx, dz, s.b[0] - s.a[0], s.b[1] - s.a[1]) < R.meet) return null;
      }
      p = q;
      // (a point every third step is kept: the street is the smooth curve through them)
      if ((run / R.step) % 3 === 2) pts.push([r1(q[0]), r1(q[1])]);
    }
    return null;
  }

  const out: Raw[] = [];
  for (let n = 0; n < parents.length && out.length < R.most; n++) {
    const par = parents[n];
    if (par.gen >= R.gaps.length) continue;
    const gap = R.gaps[par.gen];
    const lengths = [0];
    for (let i = 1; i < par.line.length; i++) lengths.push(lengths[i - 1] + dist(par.line[i], par.line[i - 1]));
    const total = lengths[lengths.length - 1];
    // Along the parent, a street's width apart, first one side then the other, each from a point clear of junctions
    for (let k = 0, d = par.gen ? R.setBack : gap / 2; d < total - R.apart && out.length < R.most; k++, d += gap / 2) {
      // (each side in turn, half a gap on: junctions on the two sides are staggered, so they're T's, never crossroads)
      const side = (k + n) % 2 ? 1 : -1;
      let i = 1;
      while (i < par.line.length - 1 && lengths[i] < d) i++;
      const t = (d - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
      const [a, b] = [par.line[i - 1], par.line[i]];
      const from: P = [r1(a[0] + (b[0] - a[0]) * t), r1(a[1] + (b[1] - a[1]) * t)];
      const len = dist(a, b) || 1;
      const dir: P = [(-(b[1] - a[1]) / len) * side, ((b[0] - a[0]) / len) * side];
      let start = from;
      let tee: (typeof tees)[number] | null = null;
      if (joins.some((j) => dist(j, from) < R.apart)) {
        // Too near a junction to make another: but opposite a T already there, it can make that a crossroads
        tee = tees.find((t) => !t.used && dist(t.at, from) < R.apart && t.through[0] * dir[0] + t.through[1] * dir[1] > 0.8 && offLines([par.line], t.at) < 1.5) ?? null;
        if (!tee || joins.some((j) => j !== tee!.at && dist(j, tee!.at) < R.apart)) continue;
        start = tee.at;
      }
      const pts = trace(start, dir);
      if (!pts) continue;
      if (tee) tee.used = true;
      const lane = par.gen >= 2 || (par.gen === 1 && out.length % 3 === 0);
      const s = street(`${how.prefix}-${out.length + 1}`, how.kinds[lane ? 1 : 0], 0, pts);
      out.push(s);
      const line = curveOf(pts);
      near.add(line);
      // (its two ends: junctions, and T's a street opposite may run on from; one that started from a T used it up)
      const last = line.length - 1;
      const inLen = dist(line[last], line[last - 1]) || 1;
      tees.push({ at: pts[pts.length - 1], through: [(line[last][0] - line[last - 1][0]) / inLen, (line[last][1] - line[last - 1][1]) / inLen], used: false });
      if (!tee) tees.push({ at: pts[0], through: [-dir[0], -dir[1]], used: false });
      joins.push(pts[0], pts[pts.length - 1]);
      parents.push({ line, gen: par.gen + 1, lane });
    }
  }
  return { streets: out, joins };
}

/** The map's streets, grown once (the growing takes a moment: every call after the first has them already) */
let grown: Raw[] | null = null;

export const portMeridian = (): CityMap => {
  const hand = [...MOTORWAY, ...ROUNDABOUTS, ...MAIN, ...SKY, ...WATERWAYS, ...RAILWAYS, ...LOCAL];
  if (!grown) {
    // The city's streets first, then Lantern Row's lanes and the port's yard roads, each by its own rules, each
    // ending on what was laid before it
    const [row, docks] = [polyOf('lantern-row'), [polyOf('breakwater-north'), polyOf('breakwater-south')]];
    // (a little past each district's edge: the roads round it, which its streets end on, run along that edge)
    const inRow = (p: P) => inOrNear(row, p, 14);
    const inDocks = (p: P) => docks.some((d) => inOrNear(d, p, 12));
    const city = grow(hand, GROW, { prefix: 'st', kinds: ['street', 'lane'], region: (p) => !inPoly(row, p) && !docks.some((d) => inPoly(d, p)), crooked: 0 }, null);
    const lanes = grow([...hand, ...city.streets], ROW, { prefix: 'row', kinds: ['lane', 'path'], region: inRow, crooked: 0.3 }, city.joins);
    const yards = grow([...hand, ...city.streets, ...lanes.streets], DOCK, { prefix: 'dock', kinds: ['street', 'lane'], region: inDocks, crooked: 0 }, lanes.joins);
    grown = [...city.streets, ...lanes.streets, ...yards.streets];
  }
  const map = cleanMap({
    id: PORT_MERIDIAN,
    name: 'Port Meridian',
    size: [900, 900],
    theme: 'neon',
    sky: 'night',
    spawn: { at: SPAWN, yaw: Math.PI },
    // The land rises gently to the west
    hills: [
      { id: 'west-rise', at: [-420, -60], radius: 200, height: 12 },
      { id: 'south-rise', at: [-430, 110], radius: 120, height: 7 },
    ],
    water: [
      // The sea, with the harbour's basin cut in between the two halves of the port
      { id: 'sea', kind: 'sea', poly: SEA },
      // The river: in from the hills and across the north, as far as its channel
      { id: 'river', kind: 'river', poly: widened(RIVER_LINE, RIVER_W) },
    ],
    // (the slip roads last: they were fitted to the streets as grown, and no street grows from one)
    streets: [...hand, ...grown, ...SLIPS],
    zones: ZONES,
    districts: DISTRICTS,
    places: [
      { id: 'arrivals', kind: 'airport', name: 'Arrivals', at: PAD, yaw: Math.PI },
      { id: 'meridian-spire', kind: 'landmark', name: 'Meridian Spire', at: CENTRE, yaw: 0 },
      { id: 'the-needle', kind: 'landmark', name: 'The Needle', at: HUBS[0].at, yaw: 0 },
      { id: 'great-lantern', kind: 'landmark', name: 'The Great Lantern', at: HUBS[1].at, yaw: 0 },
      { id: 'ironside-station', kind: 'station', name: 'Ironside', at: RAIL_NORTH[1], yaw: 0 },
      { id: 'quay-station', kind: 'station', name: 'North Quay', at: RAIL_NORTH[4], yaw: 0 },
      { id: 'west-end-station', kind: 'station', name: 'West End', at: RAIL_SOUTH[1], yaw: 0 },
      { id: 'spine-station', kind: 'station', name: 'Spine Halt', at: RAIL_SOUTH[2], yaw: 0 },
      { id: 'harbour-station', kind: 'station', name: 'Harbour', at: RAIL_SOUTH[9], yaw: 0 },
      { id: 'bank-jump', kind: 'jump', name: 'Bank Jump', at: [40, 316], yaw: -0.6 },
      { id: 'scrap-jump', kind: 'jump', name: 'Scrap Jump', at: [120, 356], yaw: 1.2 },
      { id: 'gap-jump', kind: 'jump', name: 'The Gap', at: [160, 306], yaw: -1.57 },
    ],
  });
  if (!map) throw new Error('port-meridian: no map');
  return map;
};
