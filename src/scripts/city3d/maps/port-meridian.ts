/*
 * Port Meridian's map (docs/meridian-plan.md; DOM-free, tested in tests/meridian.test.ts): the cyberpunk port built
 * for driving and combat, written from the owner's description. 900 x 900 tiles, the sea to the east.
 *
 * The road plan as redone (the owner's call, 2026-11-28, "R1": a flowing plan like a real city's map, not a grid):
 * Meridian Spire stands in the middle of a grand roundabout, the Circus; six avenues, the spokes, run out from it in
 * long curves; streets ring it, crossed by short radial streets that are staggered from ring to ring so they meet
 * the rings in T-junctions; big roundabouts, the hubs, stand where spokes cross the second and fourth rings; one sky
 * road rings the centre and three sky spokes run out from it to the motorway round the city; a river winds round the
 * north side between two rings and runs out to the harbour down its concrete channel; a raised railway crosses from
 * west to east past the Spire; parks and plazas are whole blocks. The port keeps its own straight yard roads.
 *
 * Everything is worked out from a few numbers (the centre, the rings' radii, the spokes' bearings), the same every
 * time. Buildings, real junctions, slip roads and the spirals at the hubs come with the later steps. Every name is
 * made up.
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

/* ---------- The plan's numbers ---------- */

/** The centre: Meridian Spire */
export const CENTRE: P = [-40, -20];
/** The Circus: the grand roundabout round the Spire (its radius is the Spire's own `loop`: maplandmarks.ts) */
export const CIRCUS_R = 38;
/** The rings' radii, the first out from the Circus; the second and fourth are avenues, the others streets */
export const RINGS = [78, 126, 176, 226] as const;
/** A fifth ring, an arc round the west only (the sea and the port are to the east) */
const OUTER_ARC = 284;
/** The spokes' bearings in degrees (0 east, 90 south: the map's z runs south) */
export const SPOKES = [10, 70, 130, 190, 250, 310] as const;
/** The sky ring's radius, and the sky spokes' bearings */
const SKY_R = 158;
const SKY_SPOKES = [40, 160, 280] as const;
/** A hub's radius, and where the hubs stand: [ring, spoke] */
export const HUB_R = 15;
export const HUBS: [number, number][] = [
  [1, 0],
  [1, 2],
  [1, 4],
  [3, 1],
  [3, 3],
];
/** The river's radius where it runs round the north between the third and fourth rings, and the bearings it does so between */
const RIVER = { r: 201, from: 205, to: 335, channelFrom: 305, w: 16 } as const;

const rad = (deg: number) => (deg * Math.PI) / 180;
const polar = (r: number, a: number): P => [r1(CENTRE[0] + Math.cos(a) * r), r1(CENTRE[1] + Math.sin(a) * r)];
/** A spoke's bearing at a radius: it swings a little each way as it runs out, so it's a long curve, never a ruled line */
const spokeAt = (i: number, r: number) => rad(SPOKES[((i % 6) + 6) % 6]) + (i >= 6 ? Math.PI * 2 : 0) + 0.085 * Math.sin(r / 90 + (i % 6) * 1.7);
/** A ring's radius at a bearing: a little out of round */
const ringAt = (k: number, a: number) => RINGS[k] * (1 + 0.035 * Math.sin(3 * a + k * 1.3));
/** A bearing a share `f` of the way from spoke i to the next, at a radius */
const between = (i: number, f: number, r: number) => spokeAt(i, r) + (spokeAt(i + 1, r) - spokeAt(i, r)) * f;

/* ---------- The sea, the land's edge and the motorway round the city ---------- */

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

/* ---------- The harbour's front and the port's quays (drawn by hand: straight yard roads) ---------- */

const FRONT: P[] = [[212, -118], [210, -60], [212, 0], [214, 60], [222, 118]];
const QUAY_NORTH: P[] = [[212, -118], [228, -180], [222, -250], [208, -330]];
const QUAY_SOUTH: P[] = [[222, 118], [246, 190], [240, 270], [214, 340]];

/* ---------- Roundabouts: the Circus and the hubs ---------- */

/** A circle as a closed street */
const circle = (c: P, r: number, n: number): P[] => {
  const pts = Array.from({ length: n }, (_, i): P => [r1(c[0] + Math.cos((i / n) * Math.PI * 2) * r), r1(c[1] + Math.sin((i / n) * Math.PI * 2) * r)]);
  return [...pts, pts[0]];
};
const hubAt = ([k, i]: [number, number]): P => {
  const a = spokeAt(i, RINGS[k]);
  return polar(ringAt(k, a), a);
};
const HUB_CENTRES = HUBS.map(hubAt);
const ROUNDABOUTS = [street('circus', 'avenue', 0, circle(CENTRE, CIRCUS_R, 20)), ...HUB_CENTRES.map((c, n) => street(`hub-${n + 1}`, 'avenue', 0, circle(c, HUB_R, 12)))];

/**
 * A line with the roundabouts cut out of it: it stops on a roundabout's circle and starts again on its far side, so
 * a road joins a roundabout rather than running through its middle. The pieces left, each two points or more.
 */
function cutByHubs(pts: readonly P[]): P[][] {
  const hubOf = (p: P) => HUB_CENTRES.find((c) => dist(c, p) < HUB_R) ?? null;
  /** Where the piece from `inside` to `outside` crosses the hub's circle */
  const edge = (c: P, inside: P, outside: P): P => {
    let [lo, hi] = [0, 1];
    for (let n = 0; n < 24; n++) {
      const t = (lo + hi) / 2;
      if (dist(c, [inside[0] + (outside[0] - inside[0]) * t, inside[1] + (outside[1] - inside[1]) * t]) < HUB_R) lo = t;
      else hi = t;
    }
    return [r1(inside[0] + (outside[0] - inside[0]) * hi), r1(inside[1] + (outside[1] - inside[1]) * hi)];
  };
  const out: P[][] = [];
  let run: P[] = [];
  for (let i = 0; i < pts.length; i++) {
    const h = hubOf(pts[i]);
    const before = i ? hubOf(pts[i - 1]) : null;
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

/* ---------- The spokes ---------- */

/** A spoke's points from the Circus out to the land's edge: the motorway, or the harbour's front */
function spokeLine(i: number): P[] {
  const pts: P[] = [];
  for (let r = CIRCUS_R; r < 620; r += 18) {
    const p = polar(r, spokeAt(i, r));
    if (!inPoly(INSIDE, p) || inPoly(SEA, p) || p[0] > 206) break;
    pts.push(p);
  }
  // (it ends on what it reaches: the harbour's front to the east, the motorway elsewhere)
  const last = pts[pts.length - 1];
  const end = last[0] > 170 && Math.abs(last[1]) < 130 ? snapTo([curveOf(FRONT)], last) : snapTo([curveOf(RING_EAST), curveOf(RING_NORTH), curveOf(RING_SOUTH), curveOf(RING_WEST)], polar(dist(CENTRE, last) + 30, spokeAt(i, dist(CENTRE, last) + 30)));
  if (dist(end, last) > 6) pts.push(end);
  else pts[pts.length - 1] = end;
  return pts;
}
const SPOKE_LINES = SPOKES.map((_, i) => spokeLine(i));
/** Whether a point is on the motorway's deck (where a ground road beneath it must climb to join) */
const underDeck = (p: P) => dist(p, snapTo([curveOf(RING_EAST)], p)) < 2;
const SPOKE_STREETS = SPOKE_LINES.flatMap((line, i): Raw[] => {
  const pieces = cutByHubs(line);
  return pieces.flatMap((pts, n): Raw[] => {
    const lastPiece = n === pieces.length - 1;
    // A spoke that ends under the motorway's deck climbs to it over its last stretch
    if (lastPiece && underDeck(pts[pts.length - 1]) && pts.length > 3) {
      return [street(`spoke-${i + 1}-${n + 1}`, 'avenue', 0, pts.slice(0, -2)), ramp(`spoke-${i + 1}-up`, 'avenue', 0, 1, pts.slice(-3))];
    }
    return [street(`spoke-${i + 1}-${n + 1}`, 'avenue', 0, pts)];
  });
});

/* ---------- The rings, and the radial streets between them ---------- */

/** A ring's points round from a bearing to another (the whole ring, closed, when they're a full turn apart) */
function arc(radius: (a: number) => number, from: number, to: number, step = 11): P[] {
  const n = Math.max(2, Math.ceil((Math.abs(to - from) * radius((from + to) / 2)) / step));
  return Array.from({ length: n + 1 }, (_, j) => {
    const a = from + ((to - from) * j) / n;
    return polar(radius(a), a);
  });
}
const RING_STREETS = RINGS.flatMap((_, k): Raw[] => {
  const kind = k % 2 ? 'avenue' : 'street';
  // (a ring with hubs starts in the middle of one, so it falls into pieces between them)
  const hub = HUBS.find(([hk]) => hk === k);
  const start = hub ? spokeAt(hub[1], RINGS[k]) : 0.3;
  const whole = arc((a) => ringAt(k, a), start, start + Math.PI * 2);
  if (!hub) return [street(`ring-${k + 1}`, kind, 0, [...whole.slice(0, -1), whole[0]])];
  return cutByHubs(whole).map((pts, n) => street(`ring-${k + 1}-${n + 1}`, kind, 0, pts));
});
const OUTER_STREET = street('ring-5', 'street', 0, arc(() => OUTER_ARC, spokeAt(1, OUTER_ARC), spokeAt(5, OUTER_ARC)));

/** How many radial streets stand between each pair of spokes, in the band outside each ring (none inside the first) */
const RIBS = [1, 2, 3] as const;
/** A radial street: from one ring to the next at a share of the way between two spokes */
const rib = (k: number, i: number, f: number): P[] => {
  const [a0, a1] = [between(i, f, RINGS[k]), between(i, f, RINGS[k + 1])];
  const mid = (RINGS[k] + RINGS[k + 1]) / 2;
  return [polar(ringAt(k, a0), a0), polar(mid, between(i, f, mid)), polar(ringAt(k + 1, a1), a1)];
};
const RIB_STREETS: Raw[] = [];
RIBS.forEach((n, k) => {
  for (let i = 0; i < 6; i++) for (let j = 0; j < n; j++) RIB_STREETS.push(street(`rib-${k + 1}-${i + 1}-${j + 1}`, 'street', 0, rib(k, i, (j + 1) / (n + 1))));
});
// Outside the fourth ring, in the west: out to the fifth, but not in The Burn's sector, which stays open ground
for (const i of [1, 3, 4])
  for (let j = 0; j < 3; j++) {
    const f = (j + 1) / 4;
    const [a0, a1] = [between(i, f, RINGS[3]), between(i, f, OUTER_ARC)];
    RIB_STREETS.push(street(`rib-4-${i + 1}-${j + 1}`, 'street', 0, [polar(ringAt(3, a0), a0), polar(OUTER_ARC, a1)]));
  }

/* ---------- Lantern Row: the old town's lanes, in the two sectors that face the harbour ---------- */

const LANES: Raw[] = [];
/** The lane that runs round the band outside the second ring, and the one outside the third: each well clear of the rings either side */
const LANE_R = [144, 200] as const;
// Round between the rings: from the far spoke to the radial street short of the harbour's spoke (which has a hub
// there: a lane doesn't run into a roundabout)
LANES.push(street('row-lane-north', 'lane', 0, arc(() => LANE_R[0], spokeAt(5, LANE_R[0]), between(5, 2 / 3, LANE_R[0]), 9)));
LANES.push(street('row-lane-south', 'lane', 0, arc(() => LANE_R[0], between(0, 1 / 3, LANE_R[0]), spokeAt(1, LANE_R[0]), 9)));
// (the river's channel takes the band outside the third ring to the north: the lane there is in the south sector only,
// from the harbour's spoke to the radial street short of the south spoke, which has a hub there)
LANES.push(street('row-lane-outer', 'lane', 0, arc(() => LANE_R[1], spokeAt(0, LANE_R[1]), between(0, 3 / 4, LANE_R[1]), 9)));
// And short ones across, between the radial streets (in the band outside the second ring)
// (not the one next to the harbour's spoke on either side: its hub is there)
for (const i of [5, 0]) for (const f of i === 5 ? [1 / 6, 3 / 6] : [3 / 6, 5 / 6]) LANES.push(street(`row-cut-${i + 1}-${Math.round(f * 6)}`, 'lane', 0, rib(1, i, f)));

/* ---------- The sky roads ---------- */

const skyAt = (a: number) => SKY_R * (1 + 0.015 * Math.sin(2 * a + 0.7));
const SKY_RING = arc(skyAt, 0, Math.PI * 2);
const SKY: Raw[] = [street('sky-ring', 'motorway', 1, [...SKY_RING.slice(0, -1), SKY_RING[0]])];
SKY_SPOKES.forEach((deg, n) => {
  const at = (r: number) => rad(deg) + 0.06 * Math.sin(r / 110 + n * 2.1);
  const pts: P[] = [polar(skyAt(rad(deg)), rad(deg))];
  for (let r = SKY_R + 24; r < 620; r += 22) {
    const p = polar(r, at(r));
    if (!inPoly(INSIDE, p)) break;
    pts.push(p);
  }
  // (it ends on the motorway where it reaches it: the nearest point of it to its own last point, never doubling back)
  const end = snapTo([curveOf(RING_EAST), curveOf(RING_NORTH), curveOf(RING_SOUTH), curveOf(RING_WEST)], pts[pts.length - 1]);
  if (dist(end, pts[pts.length - 1]) > 9) pts.push(end);
  else pts[pts.length - 1] = end;
  // (it meets the motorway on its deck, or comes down to it where the motorway's on the ground)
  SKY.push(underDeck(end) || dist(end, snapTo([curveOf(RING_NORTH), curveOf(RING_SOUTH)], end)) < 2 ? street(`sky-spoke-${n + 1}`, 'motorway', 1, pts) : ramp(`sky-spoke-${n + 1}`, 'motorway', 1, 0, pts));
});

/* ---------- The river, its channel, and the railway ---------- */

const riverAt = (a: number) => RIVER.r + 8 * Math.sin(5 * a);
/** The river's middle: in from the hills to the north-west (between two spokes, never along one), then round the north as far as its channel */
const RIVER_LINE: P[] = [[-450, -205], [-400, -172], [-345, -186], [-290, -148], [-252, -128], ...arc(riverAt, rad(RIVER.from), rad(RIVER.channelFrom), 14)];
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
/** The river's lower stretch: a drained concrete channel, to drive along, round to the east and out to the harbour */
const CHANNEL_LINE: P[] = [...arc(riverAt, rad(RIVER.channelFrom), rad(RIVER.to), 14), [190, -84], [238, -80]];
const WATERWAYS = [street('channel', 'channel', -1, CHANNEL_LINE)];

/** The railway: raised, from the west end past the Spire and through Lantern Row to the harbour */
const RAIL_LINE: P[] = [[-372, 78], [-250, 58], [-130, 42], [-40, 38], [60, 42], [150, 30], [204, 22]];
const RAILWAY = [street('railway', 'rail', 1, RAIL_LINE)];

/* ---------- Arrivals, and the port's roads ---------- */

const SPAWN: P = [-345, 231];
const ARRIVALS = [
  street('arrivals-road', 'street', 0, [[-345, 214], [-318, 226], snapTo([curveOf(SPOKE_LINES[2])], [-290, 240])]),
  street('arrivals-gate', 'street', 0, [[-345, 214], [-368, 210], snapTo([curveOf(RING_WEST)], [-394, 208])]),
];
const PORT = [
  street('harbour-front', 'avenue', 0, FRONT),
  street('quay-north', 'avenue', 0, QUAY_NORTH),
  street('quay-south', 'avenue', 0, QUAY_SOUTH),
  street('yard-north', 'street', 0, [[208, -330], [185, -318], snapTo([curveOf(SPOKE_LINES[5])], [160, -300])]),
  street('yard-south', 'street', 0, [[214, 340], [170, 345], snapTo([curveOf(SPOKE_LINES[1])], [120, 350])]),
];

/* ---------- The port's fine web: straight yard roads, grown between the quays ---------- */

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

/** A sector between two bearings and two radii, as an outline (its arcs in short pieces) */
function sectorPoly(r0: number, r1x: number, a0: number, a1: number): P[] {
  return [...arc(() => r0, a0, a1, 16), ...arc(() => r1x, a1, a0, 16)];
}
const DISTRICTS: { id: string; kind: string; name: string; poly: P[] }[] = [
  // Lantern Row: the two sectors that face the harbour, outside the second ring
  { id: 'lantern-row', kind: 'oldtown', name: 'Lantern Row', poly: sectorPoly(RINGS[1] - 4, 262, rad(SPOKES[5] - 360) + 0.04, rad(SPOKES[1]) - 0.04) },
  // The Spires: everything inside the third ring
  { id: 'spires', kind: 'towers', name: 'The Spires', poly: arc(() => RINGS[2] + 6, 0, Math.PI * 2, 18).slice(0, -1) },
  { id: 'breakwater-north', kind: 'port', name: 'Breakwater', poly: [[205, -388], [300, -386], [318, -330], [300, -130], [240, -114], [204, -150], [198, -300]] },
  { id: 'breakwater-south', kind: 'port', name: 'Breakwater', poly: [[246, 114], [310, 134], [333, 220], [310, 345], [205, 384], [200, 300], [216, 180]] },
  { id: 'ironside', kind: 'industry', name: 'Ironside', poly: [[-386, -386], [-100, -386], [-110, -280], [-196, -192], [-225, -120], [-386, -140]] },
  { id: 'arrivals', kind: 'arrivals', name: 'Arrivals', poly: [[-386, 196], [-256, 220], [-244, 384], [-350, 370], [-390, 300]] },
  { id: 'burn', kind: 'wasteland', name: 'The Burn', poly: [[-386, 20], [-235, 40], [-200, 150], [-110, 300], [-120, 384], [-240, 384], [-252, 215], [-386, 190]] },
];

/** How a district's web is grown: its lattice's step, how far a crossing wanders, how many links are left out, and its two kinds of street */
interface Web {
  district: string;
  step: number;
  jitter: number;
  skip: number;
  kinds: [string, string];
  seed: number;
}
const WEBS: Web[] = [
  { district: 'breakwater-north', step: 22, jitter: 0.06, skip: 0.12, kinds: ['street', 'lane'], seed: 37 },
  { district: 'breakwater-south', step: 22, jitter: 0.06, skip: 0.12, kinds: ['street', 'lane'], seed: 41 },
];

/**
 * A district's web: a lattice of crossings, each moved a little, linked along its rows and columns with some links
 * left out, every crossing that would be a dead end taken away, then each unbroken run made one street. A run ends
 * only where another run passes or on a hand-drawn street (a crossing near one is pulled onto it), so nothing in it
 * is a dead end. Crossings keep clear of the sea.
 */
function webOf(w: Web, hand: readonly Raw[]): Raw[] {
  const poly = DISTRICTS.find((d) => d.id === w.district)!.poly;
  const rnd = seeded(w.seed);
  const lines = hand.filter((s) => s.level === 0 && !s.to && s.kind !== 'channel').map((s) => curveOf(s.pts));
  const x0 = Math.min(...poly.map((p) => p[0]));
  const z0 = Math.min(...poly.map((p) => p[1]));
  const nx = Math.ceil((Math.max(...poly.map((p) => p[0])) - x0) / w.step) + 1;
  const nz = Math.ceil((Math.max(...poly.map((p) => p[1])) - z0) / w.step) + 1;
  const key = (i: number, j: number) => i * 1000 + j;
  const nodes = new Map<number, P>();
  /** The crossings pulled onto a hand-drawn street: a run may end there, on that street */
  const anchored = new Set<number>();
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      const p: P = [r1(x0 + (i + 0.5 + (rnd() - 0.5) * 2 * w.jitter) * w.step), r1(z0 + (j + 0.5 + (rnd() - 0.5) * 2 * w.jitter) * w.step)];
      if (!inPoly(poly, p) || inPoly(SEA, p)) continue;
      const near = snapTo(lines, p);
      if (dist(near, p) < w.step * 0.42) {
        anchored.add(key(i, j));
        nodes.set(key(i, j), near);
      } else nodes.set(key(i, j), p);
    }
  // Links: 0 along a row (to i + 1), 1 along a column (to j + 1)
  const links = new Set<string>();
  for (const k of nodes.keys()) {
    const [i, j] = [Math.floor(k / 1000), k % 1000];
    // (never a link between two crossings both on hand-drawn streets: it would run along one, or cut a corner of two)
    const free = (o: number) => nodes.has(o) && !(anchored.has(k) && anchored.has(o)) && rnd() >= w.skip;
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
        if (links.has(`${k}:${dir}`)) {
          if (!run.length) run.push(nodes.get(k)!);
          run.push(nodes.get(dir === 0 ? key(b + 1, a) : key(a, b + 1))!);
        } else if (run.length) {
          out.push(street(`${w.district}-${dir ? 'c' : 'r'}${a}-${out.length}`, w.kinds[a % 3 === 0 ? 0 : 1], 0, run));
          run = [];
        }
      }
    }
  }
  return out;
}

/* ---------- Parks and plazas: whole blocks, placed on purpose ---------- */

/**
 * A block: the land between two roads round the centre (each a radius at a bearing: a ring, or a plain radius) and
 * two shares of the way between spoke i and the next, drawn `inset` in from the middle of the roads round it
 */
function block(inner: (a: number) => number, outer: (a: number) => number, i: number, f0: number, f1: number, inset = 8): P[] {
  const side = (radius: (a: number) => number, sign: number, f: number, g: number): P[] =>
    Array.from({ length: 9 }, (_, n) => {
      const f2 = f + ((g - f) * n) / 8;
      // (the bearing at this road's own radius, so the block's sides follow the spokes' swing)
      const a0 = between(i, f2, radius(between(i, f2, 150)));
      const r = radius(a0) + sign * inset;
      return polar(r, a0 + (f2 === f0 ? inset / r : f2 === f1 ? -inset / r : 0));
    });
  return [...side(inner, 1, f0, f1), ...side(outer, -1, f1, f0)];
}
const ring = (k: number) => (a: number) => ringAt(k, a);
const ZONES = [
  // A plaza on the Circus, facing the harbour; parks further out, each a whole block; a market plaza in Lantern Row
  { id: 'circus-plaza', use: 'plaza', poly: block(() => CIRCUS_R, ring(0), 5, 0.06, 0.94) },
  { id: 'west-park', use: 'park', poly: block(ring(0), ring(1), 2, 0.5, 0.94) },
  { id: 'north-park', use: 'park', poly: block(ring(1), ring(2), 4, 1 / 3, 2 / 3) },
  { id: 'south-park', use: 'park', poly: block(ring(1), ring(2), 1, 1 / 3, 2 / 3) },
  { id: 'row-market', use: 'plaza', poly: block(ring(2), () => LANE_R[1], 0, 0.25, 0.5, 6) },
];

export const portMeridian = (): CityMap => {
  const hand = [...MOTORWAY, ...ROUNDABOUTS, ...SPOKE_STREETS, ...RING_STREETS, OUTER_STREET, ...RIB_STREETS, ...LANES, ...SKY, ...WATERWAYS, ...RAILWAY, ...ARRIVALS, ...PORT];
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
      { id: 'burn-rise', at: [-430, 110], radius: 150, height: 8 },
      { id: 'slag-heap', at: [-290, -250], radius: 45, height: 7 },
    ],
    water: [
      // The sea, with the harbour's basin cut in between the two halves of the port
      { id: 'sea', kind: 'sea', poly: SEA },
      // The river: in from the hills and round the north of the city, as far as its channel
      { id: 'river', kind: 'river', poly: widened(RIVER_LINE, RIVER.w) },
    ],
    streets: [...hand, ...WEBS.flatMap((w) => webOf(w, hand))],
    zones: ZONES,
    districts: DISTRICTS,
    places: [
      { id: 'arrivals', kind: 'airport', name: 'Arrivals', at: [-345, 255], yaw: Math.PI },
      { id: 'meridian-spire', kind: 'landmark', name: 'Meridian Spire', at: CENTRE, yaw: 0 },
      { id: 'west-end-station', kind: 'station', name: 'West End', at: RAIL_LINE[0], yaw: 0 },
      { id: 'spire-station', kind: 'station', name: 'Spire Halt', at: RAIL_LINE[3], yaw: 0 },
      { id: 'row-station', kind: 'station', name: 'Lantern Row', at: RAIL_LINE[5], yaw: 0 },
      { id: 'harbour-station', kind: 'station', name: 'Harbour', at: RAIL_LINE[6], yaw: 0 },
      { id: 'bank-jump', kind: 'jump', name: 'Bank Jump', at: [-215, 215], yaw: -0.6 },
      { id: 'scrap-jump', kind: 'jump', name: 'Scrap Jump', at: [-300, 120], yaw: 1.2 },
      { id: 'gap-jump', kind: 'jump', name: 'The Gap', at: [-250, 300], yaw: -1.57 },
    ],
  });
  if (!map) throw new Error('port-meridian: no map');
  return map;
};
