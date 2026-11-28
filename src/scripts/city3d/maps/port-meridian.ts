/*
 * Port Meridian's map (docs/meridian-plan.md, Phase 1; DOM-free, tested in tests/meridian.test.ts): the cyberpunk
 * port built for driving and combat, written from the owner's description. 900 x 900 tiles, the sea to the east,
 * three road levels: the drained channel and the tunnel below, the streets, and the sky roads on their deck.
 *
 * A first draft of the layout for the owner's sign-off: the land, the water, the whole road network and the
 * districts' outlines. Buildings, ramps and real carriageways come with the later phases. Every name is made up.
 */
import { cleanMap, curveOf, inPoly, type CityMap } from '../citymap';

export const PORT_MERIDIAN = 'port-meridian';

type P = [number, number];
type Raw = { id: string; kind: string; level: -1 | 0 | 1; to?: -1 | 0 | 1; pts: P[] };
const street = (id: string, kind: string, level: -1 | 0 | 1, pts: P[]): Raw => ({ id, kind, level, pts });
/** A ramp: a street that starts on one level and ends on another */
const ramp = (id: string, from: -1 | 0 | 1, to: -1 | 0 | 1, pts: P[], kind = 'street'): Raw => ({ id, kind, level: from, to, pts });

/* ---------- The big roads, drawn first ---------- */
const BIG = [
  // The ring motorway: on the deck along the north, the shore and the south (over the harbour's mouth), on the
  // ground round the west. The two halves meet end to end
  street('ring-deck', 'motorway', 1, [[-120, -390], [60, -392], [200, -380], [270, -330], [288, -220], [285, -110], [283, 0], [285, 110], [290, 230], [270, 330], [200, 385], [60, 392], [-120, 390]]),
  street('ring-west', 'motorway', 0, [[-120, 390], [-250, 392], [-350, 372], [-392, 300], [-395, 150], [-390, 0], [-392, -150], [-385, -300], [-340, -372], [-250, -392], [-120, -390]]),
  // The spine: the sky road from the port's gate through the towers, coming down to the ground in the west
  street('spine', 'avenue', 1, [[283, 0], [200, -12], [110, -8], [40, -15], [-60, -10], [-180, -16], [-240, -12]]),
  ramp('spine-foot', 1, 0, [[-240, -12], [-264, -10], [-290, -7]], 'avenue'),
  street('spine-west', 'avenue', 0, [[-290, -7], [-340, -3], [-390, 0]]),
  // The drained channel: from the wasteland diagonally to the harbour, below street level
  street('channel', 'channel', -1, [[-340, 230], [-240, 190], [-140, 150], [-40, 120], [60, 95], [150, 80], [228, 75]]),
  // The tunnel: from the channel under the tower core, up to the ring's west side
  ramp('tunnel', -1, 0, [[-140, 150], [-135, 60], [-150, -40], [-220, -100], [-300, -130], [-392, -150]], 'avenue'),
  // The inner loop: a second sky road, tight round The Spires and Lantern Row, crossing the spine twice (the owner's
  // call: more like a real city, a Tokyo of raised expressways)
  street('loop-deck', 'motorway', 1, [[-210, -120], [-200, -205], [-60, -215], [100, -205], [200, -160], [205, -60], [200, 60], [100, 120], [-40, 140], [-150, 165], [-215, 90], [-215, -20], [-210, -120]]),
];

/* ---------- The ways between the levels: two off the ring for every district it passes on its deck, the loop's, the
   spine's, and down into the channel ---------- */
const RAMPS = [
  ramp('exit-north-gate', 1, 0, [[-40, -391], [-70, -370], [-84, -340]]),
  ramp('exit-yard-north', 1, 0, [[200, -380], [214, -360], [210, -330]]),
  ramp('exit-stacks', 1, 0, [[288, -220], [297, -240], [285, -255]]),
  ramp('exit-cranes', 1, 0, [[285, -112], [293, -145], [280, -175]]),
  ramp('exit-quay-south', 1, 0, [[285, 110], [268, 122], [245, 125]]),
  ramp('exit-reefers', 1, 0, [[290, 232], [299, 258], [295, 285]]),
  ramp('exit-slip', 1, 0, [[200, 385], [214, 366], [215, 340]]),
  ramp('exit-yard-south', 1, 0, [[60, 392], [52, 350], [40, 290]]),
  ramp('spine-down-spires', 1, 0, [[-60, -10], [-66, 12], [-68, 40]]),
  ramp('spine-down-row', 1, 0, [[140, -9], [150, -30], [135, -45]]),
  ramp('loop-down-north', 1, 0, [[-60, -215], [-74, -234], [-79, -262]]),
  ramp('loop-down-east', 1, 0, [[205, -60], [208, -82], [200, -100]]),
  ramp('loop-down-south', 1, 0, [[-40, 140], [-52, 170], [-60, 200]]),
  ramp('loop-down-west', 1, 0, [[-215, -20], [-248, -16], [-290, -7]]),
  ramp('channel-in-west', 0, -1, [[-250, 172], [-234, 180], [-215, 181]]),
  ramp('channel-in-east', 0, -1, [[160, 55], [158, 68], [150, 80]]),
];

/* ---------- The Spires: wide avenues on a loose grid ---------- */
const SPIRES = [
  street('spires-first', 'avenue', 0, [[-148, -152], [-146, -60], [-140, 40], [-138, 115]]),
  street('spires-second', 'avenue', 0, [[-75, -185], [-72, -60], [-68, 40], [-64, 112]]),
  street('spires-third', 'avenue', 0, [[0, -152], [2, -60], [6, 40], [10, 105]]),
  street('spires-north', 'avenue', 0, [[-190, -150], [-75, -155], [40, -150], [120, -140]]),
  street('spires-cross', 'avenue', 0, [[-190, -80], [-72, -84], [40, -80]]),
  street('under-spine', 'street', 0, [[-180, -22], [-60, -16], [40, -20]]),
  street('spires-south', 'avenue', 0, [[-190, 55], [-68, 50], [40, 58]]),
  street('north-gate', 'avenue', 0, [[-75, -185], [-80, -290], [-90, -390]]),
  street('south-gate', 'avenue', 0, [[-64, 112], [-60, 200], [-70, 300], [-80, 391]]),
  street('spires-west', 'street', 0, [[-190, -150], [-192, -80], [-185, -18], [-190, 55]]),
  street('spires-east', 'street', 0, [[40, -150], [42, -80], [40, -20], [40, 58]]),
];

/* ---------- Meridian Spire's drive: a loop round its foot under the canopy, joined to the streets north and south ---------- */
const SPIRE: P = [-36, -48];
const LOOP_R = 25;
const AROUND: P[] = Array.from({ length: 12 }, (_, i): P => [Math.round((SPIRE[0] + Math.cos((i / 12) * Math.PI * 2) * LOOP_R) * 10) / 10, Math.round((SPIRE[1] + Math.sin((i / 12) * Math.PI * 2) * LOOP_R) * 10) / 10]);
const SPIRE_DRIVE = [
  street('spire-loop', 'street', 0, [...AROUND, AROUND[0]]),
  street('spire-gate-south', 'street', 0, [[SPIRE[0], SPIRE[1] + LOOP_R], [SPIRE[0], -17]]),
  street('spire-gate-north', 'street', 0, [[SPIRE[0], SPIRE[1] - LOOP_R], [SPIRE[0] - 1, -83]]),
];

/* ---------- Lantern Row: the old town, bending round its canals ---------- */
const LANTERN = [
  street('row-north', 'street', 0, [[40, -80], [90, -95], [150, -90], [200, -100], [250, -140], [280, -175]]),
  street('row-south', 'street', 0, [[40, 58], [95, 62], [150, 55], [205, 58], [245, 125]]),
  street('row-west', 'street', 0, [[60, -148], [70, -90], [85, -20], [80, 40], [95, 62]]),
  street('row-east', 'street', 0, [[160, -170], [165, -90], [170, -15], [160, 55]]),
  street('row-link', 'street', 0, [[120, -140], [160, -170], [235, -180]]),
  street('lamp-lane', 'lane', 0, [[90, -95], [120, -40], [112, -12], [85, -20]]),
  street('net-lane', 'lane', 0, [[150, -90], [135, -45], [170, -15]]),
  street('quay-lane', 'lane', 0, [[85, -20], [125, -18], [170, -15], [222, -22]]),
  street('market-lane', 'lane', 0, [[80, 40], [120, 48], [160, 55]]),
  street('eel-walk', 'path', 0, [[120, -40], [135, -45]]),
  street('canal-walk', 'path', 0, [[70, -72], [150, -78], [222, -70]]),
  // The harbour's front, on foot: the canals' mouths to the south quay
  street('harbour-walk', 'path', 0, [[222, -70], [220, -22], [222, 44], [205, 58]]),
];

/* ---------- Breakwater: the port's lorry roads, north and south of the harbour ---------- */
const BREAKWATER = [
  street('quay-north', 'avenue', 0, [[210, -330], [225, -250], [235, -180], [230, -125]]),
  street('crane-road', 'street', 0, [[235, -180], [280, -175]]),
  street('stack-road', 'street', 0, [[225, -250], [285, -255]]),
  street('yard-north', 'street', 0, [[210, -330], [150, -300], [60, -290], [-80, -290]]),
  street('quay-south', 'avenue', 0, [[245, 125], [250, 200], [240, 280]]),
  street('slip-road', 'street', 0, [[240, 280], [215, 340], [160, 325], [150, 270]]),
  street('apron-south', 'street', 0, [[300, 205], [303, 245], [295, 285]]),
  street('gantry-road', 'street', 0, [[250, 200], [300, 205]]),
  street('reefer-road', 'street', 0, [[240, 280], [295, 285]]),
  street('yard-south', 'street', 0, [[240, 280], [150, 270], [40, 290], [-70, 300]]),
  street('mole-walk', 'path', 0, [[230, -125], [222, -70]]),
];

/* ---------- Ironside: industry in the north-west ---------- */
const IRONSIDE = [
  street('furnace-road', 'street', 0, [[-385, -300], [-330, -300], [-250, -290], [-170, -280], [-80, -290]]),
  street('pipe-road', 'street', 0, [[-250, -392], [-250, -290], [-245, -200], [-220, -100]]),
  street('slag-road', 'street', 0, [[-330, -300], [-335, -200], [-300, -130]]),
  street('coke-road', 'street', 0, [[-335, -200], [-245, -200], [-190, -150]]),
  street('ash-walk', 'path', 0, [[-300, -130], [-290, -7]]),
];

/* ---------- The Burn: the wasteland's tracks, and the way in from Arrivals ---------- */
const BURN = [
  street('arrivals-road', 'street', 0, [[-300, 255], [-250, 300], [-180, 330], [-120, 390]]),
  street('arrivals-loop', 'street', 0, [[-300, 255], [-350, 300], [-350, 372]]),
  street('scrap-track', 'lane', 0, [[-392, 150], [-320, 160], [-250, 172]]),
  street('wreck-track', 'lane', 0, [[-190, 55], [-230, 60], [-260, 120], [-320, 160]]),
  street('dust-track', 'lane', 0, [[-230, 60], [-290, -7]]),
  street('fence-track', 'lane', 0, [[-320, 160], [-300, 255]]),
  street('bank-track', 'lane', 0, [[-250, 172], [-180, 150], [-138, 115]]),
];

/* ---------- The fine web: each district's small streets, grown between the big ones ---------- */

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

const SEA: P[] = [[450, -450], [330, -450], [312, -330], [330, -200], [300, -128], [242, -112], [226, -40], [230, 40], [250, 110], [310, 130], [335, 220], [312, 340], [330, 450], [450, 450]];
const DISTRICTS: { id: string; kind: string; name: string; poly: P[] }[] = [
  { id: 'breakwater-north', kind: 'port', name: 'Breakwater', poly: [[205, -388], [300, -386], [318, -330], [300, -130], [240, -114], [204, -150], [198, -300]] },
  { id: 'breakwater-south', kind: 'port', name: 'Breakwater', poly: [[246, 114], [310, 134], [333, 220], [310, 345], [205, 384], [200, 300], [216, 180]] },
  { id: 'lantern-row', kind: 'oldtown', name: 'Lantern Row', poly: [[46, -166], [198, -152], [238, -108], [224, -40], [228, 70], [150, 76], [54, 92]] },
  { id: 'spires', kind: 'towers', name: 'The Spires', poly: [[-196, -188], [40, -190], [46, -166], [54, 92], [-40, 114], [-142, 140], [-196, 60]] },
  { id: 'ironside', kind: 'industry', name: 'Ironside', poly: [[-386, -386], [-100, -386], [-110, -280], [-196, -192], [-205, -110], [-386, -140]] },
  { id: 'burn', kind: 'wasteland', name: 'The Burn', poly: [[-386, 20], [-205, 40], [-150, 150], [-110, 300], [-120, 384], [-240, 384], [-252, 215], [-386, 190]] },
  { id: 'arrivals', kind: 'arrivals', name: 'Arrivals', poly: [[-386, 196], [-256, 220], [-244, 384], [-350, 370], [-390, 300]] },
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
  // The Spires: big blocks cut by back streets
  { district: 'spires', step: 23, jitter: 0.1, skip: 0.08, kinds: ['street', 'lane'], seed: 11 },
  // Lantern Row: a tangle of lanes and footways, no two blocks alike
  { district: 'lantern-row', step: 15, jitter: 0.26, skip: 0.16, kinds: ['lane', 'path'], seed: 23 },
  // Breakwater: straight yard roads between the stacks
  { district: 'breakwater-north', step: 20, jitter: 0.07, skip: 0.12, kinds: ['street', 'lane'], seed: 37 },
  { district: 'breakwater-south', step: 20, jitter: 0.07, skip: 0.12, kinds: ['street', 'lane'], seed: 41 },
  // Ironside: works roads round big plots
  { district: 'ironside', step: 30, jitter: 0.14, skip: 0.15, kinds: ['street', 'lane'], seed: 53 },
];

/**
 * A district's web: a lattice of crossings, each moved a little, linked along its rows and columns with some links
 * left out, every crossing that would be a dead end taken away, then each unbroken run made one street. A run ends
 * only where another run passes or on a hand-drawn street (a crossing near one is pulled onto it), so nothing in it
 * is a dead end. Crossings keep clear of the sea and of the spire.
 */
function webOf(w: Web, hand: readonly Raw[]): Raw[] {
  const poly = DISTRICTS.find((d) => d.id === w.district)!.poly;
  const rnd = seeded(w.seed);
  const lines = hand.filter((s) => s.level === 0 && !s.to).map((s) => curveOf(s.pts));
  /** The nearest point of the hand-drawn streets to p, and how far off it is */
  const nearest = (p: P) => {
    let best = { at: p, d: Infinity };
    for (const line of lines)
      for (let i = 1; i < line.length; i++) {
        const [ax, az] = line[i - 1];
        const [bx, bz] = line[i];
        const len2 = (bx - ax) ** 2 + (bz - az) ** 2 || 1;
        const t = Math.min(1, Math.max(0, ((p[0] - ax) * (bx - ax) + (p[1] - az) * (bz - az)) / len2));
        const at: P = [ax + (bx - ax) * t, az + (bz - az) * t];
        const d = Math.hypot(p[0] - at[0], p[1] - at[1]);
        if (d < best.d) best = { at, d };
      }
    return best;
  };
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
      const p: P = [Math.round((x0 + (i + 0.5 + (rnd() - 0.5) * 2 * w.jitter) * w.step) * 10) / 10, Math.round((z0 + (j + 0.5 + (rnd() - 0.5) * 2 * w.jitter) * w.step) * 10) / 10];
      // (nothing inside the spire's own drive: the web ends on its loop)
      if (!inPoly(poly, p) || inPoly(SEA, p) || Math.hypot(p[0] - SPIRE[0], p[1] - SPIRE[1]) <= LOOP_R + 5) continue;
      const n = nearest(p);
      if (n.d < w.step * 0.42) {
        anchored.add(key(i, j));
        nodes.set(key(i, j), [Math.round(n.at[0] * 10) / 10, Math.round(n.at[1] * 10) / 10]);
      } else nodes.set(key(i, j), p);
    }
  // Links: 0 along a row (to i + 1), 1 along a column (to j + 1)
  const links = new Set<string>();
  for (const k of nodes.keys()) {
    const [i, j] = [Math.floor(k / 1000), k % 1000];
    const far = (a: P, b: P) => Math.hypot((a[0] + b[0]) / 2 - SPIRE[0], (a[1] + b[1]) / 2 - SPIRE[1]) > LOOP_R + 3;
    // (never a link between two crossings both on hand-drawn streets: it would run along one, or cut a corner of two)
    const free = (o: number) => nodes.has(o) && !(anchored.has(k) && anchored.has(o)) && rnd() >= w.skip && far(nodes.get(k)!, nodes.get(o)!);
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

export const portMeridian = (): CityMap => {
  const hand = [...BIG, ...RAMPS, ...SPIRES, ...SPIRE_DRIVE, ...LANTERN, ...BREAKWATER, ...IRONSIDE, ...BURN];
  const map = cleanMap({
    id: PORT_MERIDIAN,
    name: 'Port Meridian',
    size: [900, 900],
    theme: 'neon',
    sky: 'night',
    spawn: { at: [-300, 268], yaw: Math.PI },
    // The land rises gently to the west
    hills: [
      { id: 'west-rise', at: [-400, -90], radius: 260, height: 13 },
      { id: 'burn-rise', at: [-430, 120], radius: 170, height: 8 },
      { id: 'slag-heap', at: [-290, -250], radius: 45, height: 7 },
    ],
    water: [
      // The sea, with the harbour's basin cut in between the two halves of the port
      { id: 'sea', kind: 'sea', poly: SEA },
      // The old town's canals, in from the harbour
      { id: 'north-canal', kind: 'river', poly: [[236, -66], [150, -72], [72, -64], [72, -55], [150, -62], [236, -56]] },
      { id: 'south-canal', kind: 'river', poly: [[232, 20], [140, 28], [62, 22], [62, 31], [140, 38], [232, 30]] },
      { id: 'cross-canal', kind: 'river', poly: [[104, -62], [114, -62], [116, 24], [106, 24]] },
    ],
    streets: [...hand, ...WEBS.flatMap((w) => webOf(w, hand))],
    districts: DISTRICTS,
    places: [
      { id: 'arrivals', kind: 'airport', name: 'Arrivals', at: [-300, 292], yaw: Math.PI },
      { id: 'meridian-spire', kind: 'landmark', name: 'Meridian Spire', at: SPIRE, yaw: 0 },
      { id: 'bank-jump', kind: 'jump', name: 'Bank Jump', at: [-200, 200], yaw: -0.6 },
      { id: 'scrap-jump', kind: 'jump', name: 'Scrap Jump', at: [-285, 130], yaw: 1.2 },
      { id: 'gap-jump', kind: 'jump', name: 'The Gap', at: [150, -10], yaw: -1.57 },
    ],
  });
  if (!map) throw new Error('port-meridian: no map');
  return map;
};
