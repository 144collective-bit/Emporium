/*
 * Port Meridian's map (docs/meridian-plan.md; DOM-free, tested in tests/meridian.test.ts): the cyberpunk port built
 * for driving and combat, written from the owner's description. 900 x 900 tiles, the sea to the east.
 *
 * The road plan, in the manner of the owner's own example map (2026-11-28: "match the map I gave you", after a first
 * try that was "just concentric circles"): an irregular web, nothing ruled and nothing round a single centre. A few
 * main roads laid by hand sweep across the city in long bends and meet at angles; the roundabouts stand off-centre,
 * Meridian Spire in the middle of the biggest; the blocks between are cut by small streets that wander (a lattice
 * pulled out of true by a slow wave, so no two blocks are alike), ending on the main roads in T-junctions; a river
 * meanders across the north and runs out to the harbour down its concrete channel; two railways cross on viaducts;
 * parks are whole blocks; one sky road snakes over it all from the motorway's north side to its south. It's laid out
 * to be driven: long fast bends on the main roads, tight wandering streets off them.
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
const RING_NORTH: P[] = [[60, -392], [-30, -391], [-120, -390]];
const RING_SOUTH: P[] = [[60, 392], [-30, 391], [-120, 390]];
const RING_WEST: P[] = [[-120, 390], [-250, 392], [-350, 372], [-392, 300], [-395, 150], [-390, 0], [-392, -150], [-385, -300], [-340, -372], [-250, -392], [-120, -390]];
const MOTORWAY = [
  street('ring-east', 'motorway', 1, RING_EAST),
  ramp('ring-north', 'motorway', 1, 0, RING_NORTH),
  ramp('ring-south', 'motorway', 1, 0, RING_SOUTH),
  street('ring-west', 'motorway', 0, RING_WEST),
];
/** The land inside the motorway */
const INSIDE: P[] = [...RING_EAST, ...RING_SOUTH.slice(1), ...RING_WEST.slice(1, -1), ...[...RING_NORTH].reverse().slice(0, -1)];
const ringLines = () => [curveOf(RING_EAST), curveOf(RING_NORTH), curveOf(RING_SOUTH), curveOf(RING_WEST)];
/** A point put on the motorway where it's nearest */
const onRing = (p: P) => snapTo(ringLines(), p);

/* ---------- The roundabouts: off-centre, the Spire in the biggest ---------- */

/** Meridian Spire, in the middle of the Circus (its radius is the Spire's own `loop`: maplandmarks.ts) */
export const CENTRE: P = [-70, -90];
export const CIRCUS_R = 38;
/** The other roundabouts: where each stands and how big it is */
export const HUBS: { id: string; at: P; r: number }[] = [
  { id: 'south-circus', at: [-10, 215], r: 22 },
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

/* ---------- The main roads: laid by hand, each a long bend, meeting at angles ---------- */

const [SOUTH, LANTERN] = [HUBS[0].at, HUBS[1].at];
// Out of the Circus: north to the motorway; west in a long sweep to it; the Great Curve east then south, through
// Lantern Circus and on to the motorway; south down to South Circus
const NORTH_ROAD: P[] = [CENTRE, [-62, -150], [-52, -200], [-70, -250], [-88, -310], onRing([-98, -391])];
const WEST_SWEEP: P[] = [CENTRE, [-125, -100], [-190, -132], [-250, -138], [-300, -118], [-345, -128], onRing([-392, -150])];
const GREAT_CURVE: P[] = [CENTRE, [-20, -92], [40, -72], [96, -40], [132, 2], LANTERN, [166, 72], [178, 135], [168, 215], [146, 290], [128, 345], onRing([120, 391])];
const SPINE: P[] = [CENTRE, [-74, -40], [-80, 28], [-70, 90], [-52, 150], [-26, 196], SOUTH];
// Out of South Circus: west to the motorway past Arrivals; east to the Great Curve; south to the motorway
const ARRIVALS_WAY: P[] = [SOUTH, [-50, 212], [-120, 198], [-200, 172], [-262, 172], [-320, 190], onRing([-394, 202])];
const SOUTH_ROAD: P[] = [SOUTH, [-12, 250], [-24, 310], [-28, 350], onRing([-30, 391])];
const GREAT_LINE = curveOf(GREAT_CURVE);
const SPINE_LINE = curveOf(SPINE);
const WEST_LINE = curveOf(WEST_SWEEP);
const ARRIVALS_LINE = curveOf(ARRIVALS_WAY);
const NORTH_LINE = curveOf(NORTH_ROAD);
const SOUTH_LINE = curveOf(SOUTH_ROAD);
const EAST_LINK: P[] = [SOUTH, [20, 208], [72, 186], [124, 168], snapTo([GREAT_LINE], [174, 150])];
// Across the north, from the motorway to the quay; across the middle in two halves that meet the Spine apart from
// each other (two T-junctions, not a crossroads)
const NORTH_CROSS: P[] = [onRing([-390, -262]), [-330, -250], [-262, -262], [-190, -238], [-120, -246], snapTo([NORTH_LINE], [-72, -252]), [-10, -232], [60, -236], [125, -222], [180, -196], snapTo([curveOf(QUAY_NORTH)], [228, -182])];
const MID_WEST: P[] = [onRing([-392, 2]), [-338, 14], [-290, 8], [-230, -8], [-170, 6], [-120, 26], snapTo([SPINE_LINE], [-80, 28])];
const MID_EAST: P[] = [snapTo([SPINE_LINE], [-68, 96]), [-20, 78], [40, 80], [92, 70], LANTERN];
const HARBOUR_LINK: P[] = [LANTERN, [180, 36], snapTo([curveOf(FRONT)], [214, 26])];
// The west side's own road, north to south, from the West Sweep to the Arrivals Way
const WEST_SIDE: P[] = [snapTo([WEST_LINE], [-300, -118]), [-312, -60], [-290, 8], [-282, 70], [-296, 130], snapTo([ARRIVALS_LINE], [-290, 180])];
// The east side's: from the Great Curve down to the East Link, crossing the middle road
const EAST_SIDE: P[] = [snapTo([GREAT_LINE], [96, -40]), [84, 16], [92, 70], [78, 122], snapTo([curveOf(EAST_LINK)], [80, 184])];
// Two more ways out: north-east to the quay, south-west to the motorway
const NORTH_EAST: P[] = [[125, -222], [160, -272], [188, -310], [208, -330]];
// Two bridges over the river, each a street of its own from the roads south of it to the North Cross
const MILL_BRIDGE: P[] = [snapTo([WEST_LINE], [-250, -138]), [-238, -190], [-262, -262]];
const FERRY_BRIDGE: P[] = [snapTo([GREAT_LINE], [40, -72]), [18, -126], [-2, -180], [-10, -232]];
const SOUTH_WEST: P[] = [snapTo([ARRIVALS_LINE], [-200, 172]), [-226, 232], [-214, 300], [-190, 350], onRing([-182, 392])];

/** A road laid by hand, cut where it meets a roundabout: one street, or a numbered piece each side of one */
const named = (id: string, kind: string, pts: P[]): Raw[] => cutByCircles(pts).map((p, n, all) => street(all.length > 1 ? `${id}-${n + 1}` : id, kind, 0, p));
const MAIN: Raw[] = [
  ...named('north-road', 'avenue', NORTH_ROAD),
  ...named('west-sweep', 'avenue', WEST_SWEEP),
  ...named('great-curve', 'avenue', GREAT_CURVE),
  ...named('spine', 'avenue', SPINE),
  ...named('arrivals-way', 'avenue', ARRIVALS_WAY),
  ...named('south-road', 'avenue', SOUTH_ROAD),
  ...named('east-link', 'avenue', EAST_LINK),
  ...named('north-cross', 'avenue', NORTH_CROSS),
  ...named('mid-west', 'avenue', MID_WEST),
  ...named('mid-east', 'avenue', MID_EAST),
  ...named('harbour-link', 'avenue', HARBOUR_LINK),
  ...named('west-side', 'street', WEST_SIDE),
  ...named('east-side', 'street', EAST_SIDE),
  ...named('north-east', 'street', NORTH_EAST),
  ...named('south-west', 'street', SOUTH_WEST),
  ...named('mill-bridge', 'street', MILL_BRIDGE),
  ...named('ferry-bridge', 'street', FERRY_BRIDGE),
];
// The Great Curve ends under the motorway's deck (the south-east): it climbs to it over its last stretch
{
  const last = MAIN.filter((s) => s.id.startsWith('great-curve')).at(-1)!;
  if (offLines([curveOf(RING_EAST)], last.pts[last.pts.length - 1]) < 2 && last.pts.length > 3) {
    const up = ramp('great-curve-up', 'avenue', 0, 1, last.pts.slice(-3));
    last.pts = last.pts.slice(0, -2);
    MAIN.push(up);
  }
}

/* ---------- The river, its channel, the railways, the sky road ---------- */

/** The river's middle: in from the hills, meandering across the north between the West Sweep and the North Cross, as far as its channel */
const RIVER_LINE: P[] = [[-450, -212], [-400, -188], [-352, -204], [-300, -180], [-248, -200], [-196, -176], [-150, -196], [-104, -172], [-40, -186], [10, -160], [58, -178]];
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
const CHANNEL_LINE: P[] = [[58, -178], [104, -158], [150, -150], [192, -126], [240, -102]];
const WATERWAYS = [street('channel', 'channel', -1, CHANNEL_LINE)];

/** Two railways on viaducts, as the example map has them: one across the north-east, one across the south that bends up to the harbour */
const RAIL_NORTH: P[] = [[-150, -368], [-60, -330], [40, -296], [130, -262], [210, -236], [262, -226]];
const RAIL_SOUTH: P[] = [[-372, 118], [-262, 112], [-150, 128], [-40, 122], [60, 124], [140, 104], [190, 66], [206, 30]];
const RAILWAYS = [street('north-line', 'rail', 1, RAIL_NORTH), street('south-line', 'rail', 1, RAIL_SOUTH)];

/** The sky road: one long snake over the city from the motorway's deck in the north to its deck in the south-east */
const SKYWAY_LINE: P[] = [snapTo([curveOf(RING_NORTH)], [22, -391]), [34, -320], [8, -240], [-14, -160], [22, -80], [62, -10], [36, 70], [30, 150], [72, 232], [120, 300], [166, 352], snapTo([curveOf(RING_EAST)], [202, 386])];
const SKY = [street('skyway', 'motorway', 1, SKYWAY_LINE)];

/* ---------- Parks and plazas: whole blocks, placed on purpose ---------- */

const ZONES: { id: string; use: string; poly: P[] }[] = [
  { id: 'west-park', use: 'park', poly: [[-238, -96], [-172, -104], [-158, -46], [-226, -34]] },
  { id: 'north-park', use: 'park', poly: [[-204, -346], [-136, -352], [-128, -296], [-198, -284]] },
  { id: 'south-park', use: 'park', poly: [[-12, 112], [38, 106], [44, 166], [-2, 176]] },
  { id: 'east-park', use: 'park', poly: [[100, 232], [140, 224], [134, 280], [96, 276]] },
  { id: 'lantern-plaza', use: 'plaza', poly: [[166, -22], [194, -26], [196, 8], [170, 12]] },
  { id: 'spire-plaza', use: 'plaza', poly: [[-20, -62], [22, -54], [10, -18], [-28, -26]] },
];

/* ---------- Districts: the same six, where they were, their edges following the main roads ---------- */

const DISTRICTS: { id: string; kind: string; name: string; poly: P[] }[] = [
  { id: 'lantern-row', kind: 'oldtown', name: 'Lantern Row', poly: [[96, -146], [204, -150], [214, -60], [218, 112], [176, 150], [80, 184], [78, 122], [92, 70], [84, 16], [96, -40]] },
  { id: 'breakwater-north', kind: 'port', name: 'Breakwater', poly: [[205, -388], [300, -386], [318, -330], [300, -130], [240, -114], [204, -150], [198, -300]] },
  { id: 'breakwater-south', kind: 'port', name: 'Breakwater', poly: [[246, 114], [310, 134], [333, 220], [310, 345], [205, 384], [200, 300], [216, 180]] },
  { id: 'arrivals', kind: 'arrivals', name: 'Arrivals', poly: [[-386, 208], [-262, 186], [-232, 240], [-244, 384], [-350, 370], [-390, 300]] },
  { id: 'burn', kind: 'wasteland', name: 'The Burn', poly: [[-204, 232], [-48, 240], [-40, 300], [-44, 380], [-176, 380], [-200, 300]] },
  { id: 'spires', kind: 'towers', name: 'The Spires', poly: [[-250, -160], [60, -150], [96, -40], [84, 16], [92, 70], [78, 122], [80, 184], [-10, 215], [-120, 198], [-250, 60]] },
  { id: 'ironside', kind: 'industry', name: 'Ironside', poly: [[-386, -386], [200, -386], [204, -150], [60, -150], [-250, -160], [-250, 60], [-296, 130], [-386, 190]] },
];
const polyOf = (id: string) => DISTRICTS.find((d) => d.id === id)!.poly;

/* ---------- Arrivals, the port's own roads, The Burn's track ---------- */

const SPAWN: P = [-340, 246];
const PAD: P = [-340, 272];
const LOCAL = [
  // Arrivals' own road: off the Arrivals Way, round past the pad's front and back onto it (never a dead end)
  street('arrivals-road', 'street', 0, [snapTo([ARRIVALS_LINE], [-312, 188]), [-322, 212], [-340, 228], [-358, 216], snapTo([ARRIVALS_LINE], [-362, 196])]),
  street('harbour-front', 'avenue', 0, FRONT),
  street('quay-north', 'avenue', 0, QUAY_NORTH),
  street('quay-south', 'avenue', 0, QUAY_SOUTH),
  street('yard-south', 'street', 0, [[214, 340], [196, 300], snapTo([GREAT_LINE], [166, 240])]),
  // The Burn's one track, across the open ground from the south-west road to the South Road
  street('burn-track', 'lane', 0, [snapTo([curveOf(SOUTH_WEST)], [-212, 300]), [-160, 322], [-96, 300], snapTo([SOUTH_LINE], [-22, 306])]),
];

/* ---------- The small streets: a lattice pulled out of true, so they wander and no two blocks are alike ---------- */

/** Where the piece from a to b crosses a line (null when it doesn't; an end resting on the line isn't a crossing) */
function crossOf(a: P, b: P, line: readonly P[]): P | null {
  for (let i = 1; i < line.length; i++) {
    const [c, d] = [line[i - 1], line[i]];
    const den = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]);
    if (Math.abs(den) < 1e-9) continue;
    const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / den;
    const u = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / den;
    if (t > 0.02 && t < 0.98 && u >= 0 && u <= 1) return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  }
  return null;
}

/** Over the river, or on its bank */
const overRiver = (p: P) => inPoly(RIVER_POLY, p) || offLines([[...RIVER_POLY, RIVER_POLY[0]]], p) < 9;

/** A seeded generator (the same map every time) */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** How a web is grown */
interface Web {
  id: string;
  /** The land it grows on, and where on it nothing grows */
  poly: P[];
  keepOut(p: P): boolean;
  /** The lattice's step, how far a crossing wanders by chance, how far the slow wave pulls it, how many links are left out */
  step: number;
  jitter: number;
  wave: number;
  skip: number;
  kinds: [string, string];
  seed: number;
}

/** The slow wave that pulls the lattice out of true: how far a point is moved, a share of `wave` */
const waveAt = (x: number, z: number, wave: number): P => [wave * (0.62 * Math.sin(z / 140 + 1.3) + 0.38 * Math.sin((x + z) / 92)), wave * (0.62 * Math.sin(x / 152 + 0.4) + 0.38 * Math.cos((x - z) / 97))];

/**
 * The swirl: the lattice turned about the map's middle by an angle that changes with the distance out and across
 * the map, so the streets of one part of the city run a different way from the next part's (no two-way grid)
 */
const swirl = (x: number, z: number, much: number): P => {
  const a = much * (0.5 * Math.sin(Math.hypot(x, z) / 240 + 0.6) + 0.22 * Math.sin(x / 190 - 1.1));
  return [x * Math.cos(a) - z * Math.sin(a), x * Math.sin(a) + z * Math.cos(a)];
};

/**
 * A web of small streets: a lattice of crossings, each moved by the slow wave and a little by chance, linked along
 * its rows and columns with some links left out, every crossing that would be a dead end taken away, then each
 * unbroken run made one street. A crossing near a road laid by hand is pulled onto it, and a run may end there (a
 * T-junction), never nearer another such join than a block; so nothing is a dead end, and the web hangs off the main
 * roads.
 */
function webOf(w: Web, hand: readonly Raw[]): Raw[] {
  const rnd = seeded(w.seed);
  // (the roads a small street may end on: not a roundabout, which only the main roads join)
  const joinable = hand.filter((s) => s.level === 0 && !s.to && s.kind !== 'channel' && s.kind !== 'motorway' && s.kind !== 'rail' && !ROUNDABOUTS.includes(s));
  const lines = joinable.map((s) => curveOf(s.pts));
  /**
   * Where those roads already meet something: their own ends, and any point one was drawn through that lies on
   * another (a road laid across another meets it at a point of its own). A new join keeps a block off them too
   */
  const ends = joinable.flatMap((s, n) => [s.pts[0], s.pts[s.pts.length - 1], ...s.pts.slice(1, -1).filter((q) => lines.some((line, m) => m !== n && offLines([line], q) < 1.5))]);
  const x0 = Math.min(...w.poly.map((p) => p[0]));
  const z0 = Math.min(...w.poly.map((p) => p[1]));
  // (a few rows and columns past the land each way: the swirl turns the lattice's corners in and out of it)
  const PAD_N = w.wave ? 5 : 0;
  const nx = Math.ceil((Math.max(...w.poly.map((p) => p[0])) - x0) / w.step) + 1 + PAD_N * 2;
  const nz = Math.ceil((Math.max(...w.poly.map((p) => p[1])) - z0) / w.step) + 1 + PAD_N * 2;
  const key = (i: number, j: number) => i * 1000 + j;
  const nodes = new Map<number, P>();
  /** The crossings pulled onto a road laid by hand: a run may end there, on that road */
  const anchored = new Map<number, P>();
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      const [sx, sz] = swirl(x0 + (i - PAD_N + 0.5 + (rnd() - 0.5) * 2 * w.jitter) * w.step, z0 + (j - PAD_N + 0.5 + (rnd() - 0.5) * 2 * w.jitter) * w.step, w.wave ? 1 : 0);
      const [wx, wz] = waveAt(sx, sz, w.wave);
      const p: P = [r1(sx + wx), r1(sz + wz)];
      if (!inPoly(w.poly, p) || w.keepOut(p)) continue;
      const near = snapTo(lines, p);
      if (dist(near, p) < w.step * 0.4) {
        // (not within a block of another join already made: junctions keep their distance)
        if ([...anchored.values(), ...ends].some((a) => dist(a, near) < Math.max(16, w.step * 0.62))) continue;
        anchored.set(key(i, j), near);
        nodes.set(key(i, j), near);
      } else nodes.set(key(i, j), p);
    }
  // Links: 0 along a row (to i + 1), 1 along a column (to j + 1)
  const links = new Set<string>();
  /** Where a link crosses a road laid by hand */
  const crossings: P[] = [];
  for (const k of nodes.keys()) {
    const [i, j] = [Math.floor(k / 1000), k % 1000];
    const free = (o: number) => {
      if (!nodes.has(o) || (anchored.has(k) && anchored.has(o)) || rnd() < w.skip) return false;
      const [a, b] = [nodes.get(k)!, nodes.get(o)!];
      // (not too long a reach, and nothing in the way half way along)
      const mid: P = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      // (a street may bridge the river; nothing else in the way is crossed)
      if (dist(a, b) >= w.step * 1.9 || (w.keepOut(mid) && !overRiver(mid))) return false;
      // Where it crosses a main road is a junction too: a block off the joins and the crossings already there
      const at = lines.map((line) => crossOf(a, b, line)).find((c) => c);
      if (at) {
        if ([...anchored.values(), ...ends, ...crossings].some((e) => dist(e, at) < Math.max(16, w.step * 0.5))) return false;
        crossings.push(at);
      }
      return true;
    };
    if (free(key(i + 1, j))) links.add(`${k}:0`);
    if (free(key(i, j + 1))) links.add(`${k}:1`);
  }
  const linksOf = (k: number) => {
    const [i, j] = [Math.floor(k / 1000), k % 1000];
    return [`${k}:0`, `${k}:1`, `${key(i - 1, j)}:0`, `${key(i, j - 1)}:1`].filter((l) => links.has(l));
  };
  for (let again = true; again; ) {
    again = false;
    for (const k of [...nodes.keys()]) {
      const mine = linksOf(k);
      if (mine.length >= (anchored.has(k) ? 1 : 2)) continue;
      for (const l of mine) links.delete(l);
      nodes.delete(k);
      again = true;
    }
  }
  // Runs: along each row, then each column
  const out: Raw[] = [];
  for (const dir of [0, 1] as const) {
    const [outer, inner] = dir === 0 ? [nz, nx] : [nx, nz];
    for (let a = 0; a < outer; a++) {
      let run: P[] = [];
      for (let b = 0; b <= inner; b++) {
        const k = dir === 0 ? key(b, a) : key(a, b);
        const next = dir === 0 ? key(b + 1, a) : key(a, b + 1);
        if (links.has(`${k}:${dir}`)) {
          if (!run.length) run.push(nodes.get(k)!);
          run.push(nodes.get(next)!);
          // (a run ends where it joins a main road: the street on the far side is another street, so each meets the
          // road as it comes, with no kink carried through)
          if (anchored.has(next) && run.length > 1) {
            out.push(street(`${w.id}-${dir ? 'c' : 'r'}${a}-${out.length}`, w.kinds[(a + dir) % 3 === 0 ? 1 : 0], 0, run));
            run = [];
          }
        } else if (run.length) {
          out.push(street(`${w.id}-${dir ? 'c' : 'r'}${a}-${out.length}`, w.kinds[(a + dir) % 3 === 0 ? 1 : 0], 0, run));
          run = [];
        }
      }
    }
  }
  return out;
}

/** Near an outline's edge, or inside it */
const inOrNear = (poly: P[], p: P, reach: number) => inPoly(poly, p) || offLines([[...poly, poly[0]]], p) < reach;
/** Where no small street goes, whichever web: the water, a roundabout, a park, the arrivals pad, the land's edge by the motorway */
const offLimits = (p: P) =>
  inPoly(SEA, p) ||
  inOrNear(RIVER_POLY, p, 9) ||
  offLines([curveOf(CHANNEL_LINE)], p) < 22 ||
  CIRCLES.some((c) => dist(c.at, p) < c.r + 11) ||
  ZONES.some((z) => inOrNear(z.poly, p, 8)) ||
  dist(p, PAD) < 36 ||
  !inPoly(INSIDE, p) ||
  offLines(ringLines(), p) < 26;

const WEBS: Web[] = [
  // The city: streets that wander, a lane now and then; not in Lantern Row, the port or The Burn, which have their own
  {
    id: 'st',
    poly: INSIDE,
    keepOut: (p) => offLimits(p) || ['lantern-row', 'breakwater-north', 'breakwater-south', 'burn'].some((d) => inOrNear(polyOf(d), p, 6)),
    step: 35,
    jitter: 0.1,
    wave: 32,
    skip: 0.12,
    kinds: ['street', 'lane'],
    seed: 11,
  },
  // Lantern Row: the old town, tight and crooked
  { id: 'row', poly: polyOf('lantern-row'), keepOut: offLimits, step: 25, jitter: 0.24, wave: 12, skip: 0.2, kinds: ['lane', 'path'], seed: 23 },
  // Breakwater: straight yard roads between the stacks
  { id: 'dock-n', poly: polyOf('breakwater-north'), keepOut: offLimits, step: 22, jitter: 0.06, wave: 0, skip: 0.12, kinds: ['street', 'lane'], seed: 37 },
  { id: 'dock-s', poly: polyOf('breakwater-south'), keepOut: offLimits, step: 22, jitter: 0.06, wave: 0, skip: 0.12, kinds: ['street', 'lane'], seed: 41 },
];

export const portMeridian = (): CityMap => {
  const hand = [...MOTORWAY, ...ROUNDABOUTS, ...MAIN, ...SKY, ...WATERWAYS, ...RAILWAYS, ...LOCAL];
  // (each web hangs off the roads laid by hand and off the webs grown before it)
  const grown: Raw[] = [];
  for (const w of WEBS) grown.push(...webOf(w, [...hand, ...grown]));
  const map = cleanMap({
    id: PORT_MERIDIAN,
    name: 'Port Meridian',
    size: [900, 900],
    theme: 'neon',
    sky: 'night',
    spawn: { at: SPAWN, yaw: Math.PI },
    // The land rises gently to the west
    hills: [
      { id: 'west-rise', at: [-400, -90], radius: 260, height: 13 },
      { id: 'burn-rise', at: [-430, 90], radius: 140, height: 8 },
      { id: 'slag-heap', at: [-300, -300], radius: 45, height: 7 },
    ],
    water: [
      // The sea, with the harbour's basin cut in between the two halves of the port
      { id: 'sea', kind: 'sea', poly: SEA },
      // The river: in from the hills and across the north, as far as its channel
      { id: 'river', kind: 'river', poly: widened(RIVER_LINE, RIVER_W) },
    ],
    streets: [...hand, ...grown],
    zones: ZONES,
    districts: DISTRICTS,
    places: [
      { id: 'arrivals', kind: 'airport', name: 'Arrivals', at: PAD, yaw: Math.PI },
      { id: 'meridian-spire', kind: 'landmark', name: 'Meridian Spire', at: CENTRE, yaw: 0 },
      { id: 'ironside-station', kind: 'station', name: 'Ironside', at: RAIL_NORTH[1], yaw: 0 },
      { id: 'quay-station', kind: 'station', name: 'North Quay', at: RAIL_NORTH[4], yaw: 0 },
      { id: 'west-end-station', kind: 'station', name: 'West End', at: RAIL_SOUTH[1], yaw: 0 },
      { id: 'spine-station', kind: 'station', name: 'Spine Halt', at: RAIL_SOUTH[3], yaw: 0 },
      { id: 'harbour-station', kind: 'station', name: 'Harbour', at: RAIL_SOUTH[7], yaw: 0 },
      { id: 'bank-jump', kind: 'jump', name: 'Bank Jump', at: [-150, 270], yaw: -0.6 },
      { id: 'scrap-jump', kind: 'jump', name: 'Scrap Jump', at: [-110, 350], yaw: 1.2 },
      { id: 'gap-jump', kind: 'jump', name: 'The Gap', at: [-70, 262], yaw: -1.57 },
    ],
  });
  if (!map) throw new Error('port-meridian: no map');
  return map;
};
