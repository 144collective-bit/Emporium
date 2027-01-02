/*
 * The motorway's new interchanges as data (docs/exits-plan.md Phase 2; the standard they're built to: exitstd.ts).
 * DOM-free, tested in tests/exits2.test.ts. Nothing in the city reads it yet: Phase 4 draws it behind `?exits=new`,
 * Phase 6 routes the traffic through it and Phase 7 turns it on for everyone. All four interchanges (2a the north
 * and the shape of the data, 2b the other three).
 *
 * An interchange is laid along the ring (viaduct.ts `s`, `o`) from the streets it serves, where they cross the ring
 * today (`crossingS()`: nothing that exists moves). Each carriageway (clockwise on the inside, `o` negative;
 * anticlockwise on the outside) has, in the order a driver meets them:
 * - **the deceleration lane**: the deck's third lane, exit-only, `EXIT_STD.decel` long after its taper;
 * - **the gore** at its end (a painted chevron wedge and a crash cushion at the nose), where
 * - **the off-ramp** leaves, two lanes beside the deck, down to the ground at under the standard's grade;
 * - **the frontage road**: one way, two lanes at grade beside the deck, past every street of the interchange with a
 *   signal at each (`signals`), a sidewalk beyond;
 * - **the on-ramp** after the last street, up beside the deck, joining
 * - **the acceleration lane**: the deck's third lane again, an entry lane, `EXIT_STD.accel` long and its taper.
 * And under the deck, a **U-turn lane** at each end (from one frontage road to the other before the street, no signal).
 */
import { EXIT_STD, rampWidth, type Interchange, type Ramp } from './exitstd';
import { CLEARANCE, DECK_Y, RING_LEN, ringPoint, ringS, wrapS, sGap, type Pt } from './viaduct';
import type { Street } from './streetplan';
import { SHOULDER } from './highway';
import { LANE, MEDIAN } from './layout';

/**
 * The deck widened to three lanes each way (docs/exits-plan.md Phase 3; 3a: the data, nothing drawn or driven on it
 * yet): the median's half, three of the city's lanes and the hard shoulder, then the parapet's 0.3 as today's deck
 * (viaduct.ts `DECK_HALF`). Its lanes' middles out from the centre line, the inner first; the third is the exit-only
 * and entry lane at each interchange (`thirdLanes`) and the auxiliary lane between them.
 */
export const DECK3 = (() => {
  const road = MEDIAN / 2 + 3 * LANE + SHOULDER;
  return { lanes: 3, roadHalf: road, half: road + 0.3, laneMids: [0, 1, 2].map((i) => MEDIAN / 2 + LANE * (i + 0.5)) };
})();

/** The layout's numbers across and along the ring (game units; docs/exits-plan.md "The design") */
export const EX2 = {
  /** The deck's half width with three lanes each way (Phase 3 widens it to this) */
  deckHalf: 6.2,
  /** The gap between the deck's edge and a ramp or the frontage road */
  gap: 0.3,
  /** Flat at grade between a ramp's foot and the first (or last) street */
  flat: 8,
  /** A ramp's run from the deck to the ground (the deck's height at under the standard's grade) */
  run: 80,
  /** The frontage road: its half width across its kerbs (two lanes and a little), and its sidewalk beyond */
  frontHalf: 2.2,
  walk: 1.2,
  /** The deck's third lane: its middle across the ring (the median 0.3, then three lanes of 1.7) */
  thirdLane: 0.3 + 1.7 * 2.5,
  /** How far before its street a U-turn lane leaves the frontage road */
  uturnBefore: 6,
  /** How far before its street a signal stands on the frontage road */
  signalBefore: 3,
  /** A ramp's points along it, this far apart */
  step: 5,
} as const;
/** The middle of a ramp or the frontage road across the ring (both 4.4 wide, beside the deck) */
export const BESIDE_O = EX2.deckHalf + EX2.gap + rampWidth(2) / 2;

/**
 * Where a street crosses the ring's centre line (`s`), its point nearest it searched along each of its pieces; `near`
 * (an `s`) for a street that crosses it twice (ns3 on the north and the south): only the crossing within a quarter
 * of the ring of it
 */
export function crossingS(st: Pick<Street, 'id' | 'pts'>, near?: number): number {
  let best = { s: NaN, o: Infinity };
  // (how far on the nearest point yet can't be beaten: a step along the street brings the ring no more than a step
  // closer, so from far off it's asked again only once it could be. The same answer, a tenth of the asking)
  let skip = 0;
  let last: Pt = st.pts[0];
  for (let i = 1; i < st.pts.length; i++) {
    const [a, b] = [st.pts[i - 1], st.pts[i]];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.5));
    for (let k = 0; k <= n; k++) {
      const x = a[0] + ((b[0] - a[0]) * k) / n;
      const z = a[1] + ((b[1] - a[1]) * k) / n;
      if (Math.hypot(x - last[0], z - last[1]) < skip) continue;
      const r = ringS(x, z);
      last = [x, z];
      skip = Math.abs(r.o) - Math.abs(best.o) - 0.01;
      if (near !== undefined && Math.abs(sGap(near, r.s)) > RING_LEN / 4) continue;
      if (Math.abs(r.o) < Math.abs(best.o)) best = r;
    }
  }
  if (!(Math.abs(best.o) < 1)) throw new Error(`${st.id} doesn't cross the ring`);
  return best.s;
}

/** A carriageway: clockwise (on the inside, `o` negative) or anticlockwise (outside) */
export type Way = 'cw' | 'acw';
/** Which side of the centre line a carriageway keeps to (outward positive), and which way along `s` it runs */
export const sideOf = (w: Way) => (w === 'cw' ? -1 : 1);
export const dirOf = (w: Way) => (w === 'cw' ? 1 : -1);

/** A stretch of the deck's third lane: exit-only before an off-ramp, an entry lane after an on-ramp */
export interface ThirdLane {
  way: Way;
  use: 'exit' | 'entry';
  /** Its full length's ends along the ring (in its direction of travel: from, to), the taper included */
  from: number;
  to: number;
  /** Its taper's length (at its start for an exit lane, its end for an entry lane) */
  taper: number;
}
/** The painted wedge where a ramp leaves (or joins) the deck, and the crash cushion at its nose */
export interface Gore {
  ramp: string;
  /** The wedge's three corners (the nose first) */
  wedge: [Pt, Pt, Pt];
  cushion: Pt;
}
/** A one-way frontage road beside the deck at grade */
export interface Frontage {
  id: string;
  way: Way;
  /** Its middle line, in the way it runs */
  pts: Pt[];
  half: number;
  lanes: 2;
  walk: number;
  /** A signal where it meets each street, a little before it */
  signals: { street: string; at: Pt }[];
}
/** A U-turn lane under the deck, from one frontage road to the other */
export interface UTurn {
  id: string;
  from: string;
  to: string;
  /** Its middle line */
  pts: Pt[];
  /** The street it turns before */
  street: string;
}
/** One movement through the interchange: what it links (deck carriageways, ramps, frontage roads, streets) */
export interface Link {
  from: string;
  to: string;
}
/** An exit's label and the street it leaves for (the signs' wording is Phase 7's) */
export interface ExitLabel {
  label: string;
  street: string;
  way: Way;
}

export interface Interchange2 extends Interchange {
  side: 'north' | 'east' | 'south' | 'west';
  /** The streets it serves, each where it crosses the ring, in order along it */
  streets: { id: string; s: number }[];
  thirdLanes: ThirdLane[];
  gores: Gore[];
  frontage: Frontage[];
  uturns: UTurn[];
  exits: ExitLabel[];
  /** Every way through it, for the movements' test (Phase 6 joins it to the city's routes) */
  links: Link[];
}

/** Points along the ring from `s0` to `s1` (signed, either way) at `o`, every `step` or less, both ends included */
function alongRing(s0: number, s1: number, o: number): Pt[] {
  const d = sGap(s0, s1);
  const n = Math.max(1, Math.ceil(Math.abs(d) / EX2.step));
  return Array.from({ length: n + 1 }, (_, k) => ringPoint(wrapS(s0 + (d * k) / n), o));
}

/**
 * One interchange laid out from its streets: its id and side, the streets it serves (from the street plan) and
 * the labels of its two exits (the first street's, the last's, as the ring runs clockwise)
 */
export function layInterchange(id: string, side: Interchange2['side'], streets: Pick<Street, 'id' | 'pts'>[], labels: [string, string]): Interchange2 {
  const mid = SIDE_MID[side];
  const crossed = streets.map((st) => ({ id: st.id, s: crossingS(st, mid) }));
  // (in order clockwise round the side)
  crossed.sort((a, b) => sGap(mid, a.s) - sGap(mid, b.s));
  const [c0, c1] = [crossed[0].s, crossed.at(-1)!.s];
  const at = wrapS(c0 + sGap(c0, c1) / 2);
  const ramps: Ramp[] = [];
  const thirdLanes: ThirdLane[] = [];
  const gores: Gore[] = [];
  const frontage: Frontage[] = [];
  const uturns: UTurn[] = [];
  const links: Link[] = [];
  const S = EXIT_STD;
  const W = rampWidth(2);
  for (const way of ['cw', 'acw'] as Way[]) {
    const [q, dir] = [sideOf(way), dirOf(way)];
    const o = q * BESIDE_O;
    // In the way this carriageway runs: the first street it meets and the last
    const [first, last] = dir > 0 ? [c0, c1] : [c1, c0];
    const down = first - dir * EX2.flat;
    const gore = down - dir * EX2.run;
    const up = last + dir * EX2.flat;
    const top = up + dir * EX2.run;
    const offId = `${id}-${way}-off`;
    const onId = `${id}-${way}-on`;
    const frontId = `${id}-${way}-front`;
    // The ramps: straight down (and up) beside the deck, the height eased evenly over the run
    const offPts = alongRing(gore, down, o);
    const onPts = alongRing(up, top, o);
    const height = (pts: Pt[], fromY: number, toY: number) => {
      const len = pts.reduce((t, p, i) => (i ? t + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);
      let run = 0;
      return pts.map((p, i) => {
        if (i) run += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
        return fromY + ((toY - fromY) * run) / len;
      });
    };
    ramps.push({ id: offId, kind: 'off', pts: offPts, y: height(offPts, DECK_Y, 0), lanes: 2, width: W, speedLane: S.decel, taper: S.decelTaper });
    ramps.push({ id: onId, kind: 'on', pts: onPts, y: height(onPts, 0, DECK_Y), lanes: 2, width: W, speedLane: S.accel, taper: S.accelTaper });
    thirdLanes.push({ way, use: 'exit', from: wrapS(gore - dir * (S.decel + S.decelTaper)), to: wrapS(gore), taper: S.decelTaper });
    thirdLanes.push({ way, use: 'entry', from: wrapS(top), to: wrapS(top + dir * (S.accel + S.accelTaper)), taper: S.accelTaper });
    // The gores: the wedge between the deck's edge and the ramp's near edge, its nose where they part
    const nearO = q * (EX2.deckHalf + EX2.gap);
    for (const [ramp, nose, back] of [
      [offId, gore, gore - dir * 18],
      [onId, top, top + dir * 18],
    ] as const) {
      gores.push({ ramp, wedge: [ringPoint(wrapS(nose), (nearO + q * EX2.deckHalf) / 2), ringPoint(wrapS(back), q * EX2.deckHalf), ringPoint(wrapS(back), nearO)], cushion: ringPoint(wrapS(nose), nearO + q * 0.4) });
    }
    // The frontage road, its signals a little before each street (in its way)
    const order = dir > 0 ? crossed : [...crossed].reverse();
    frontage.push({
      id: frontId,
      way,
      pts: alongRing(down, up, o),
      half: EX2.frontHalf,
      lanes: 2,
      walk: EX2.walk,
      signals: order.map((c) => ({ street: c.id, at: ringPoint(wrapS(c.s - dir * EX2.signalBefore), o) })),
    });
    // The ways through: off the deck to the frontage road, onto every street; from every street back up
    links.push({ from: `deck-${way}`, to: offId }, { from: offId, to: frontId }, { from: frontId, to: onId }, { from: onId, to: `deck-${way}` });
    for (const c of crossed) links.push({ from: frontId, to: c.id }, { from: c.id, to: frontId });
  }
  // The U-turn lanes under the deck: before the last street each frontage road meets, over to the other one
  for (const way of ['cw', 'acw'] as Way[]) {
    const dir = dirOf(way);
    const last = dir > 0 ? crossed.at(-1)! : crossed[0];
    const s = wrapS(last.s - dir * EX2.uturnBefore);
    const other: Way = way === 'cw' ? 'acw' : 'cw';
    const [from, to] = [`${id}-${way}-front`, `${id}-${other}-front`];
    uturns.push({ id: `${id}-${way}-uturn`, from, to, street: last.id, pts: [ringPoint(s, sideOf(way) * BESIDE_O), ringPoint(s, 0), ringPoint(s, sideOf(other) * BESIDE_O)] });
    links.push({ from, to });
  }
  return {
    id,
    side,
    at,
    ramps,
    clearance: CLEARANCE,
    streets: crossed,
    thirdLanes,
    gores,
    frontage,
    uturns,
    exits: [
      { label: labels[0], street: crossed[0].id, way: 'cw' },
      { label: labels[1], street: crossed.at(-1)!.id, way: 'acw' },
    ],
    links,
  };
}

/** Each side's middle along the ring (north at 0, then a quarter of the way round each) */
export const SIDE_MID: Record<Interchange2['side'], number> = { north: 0, east: RING_LEN / 4, south: RING_LEN / 2, west: (RING_LEN * 3) / 4 };
/** The streets each interchange serves (docs/exits-plan.md "The exits, before and after"), clockwise */
export const INTERCHANGE_STREETS: Record<Interchange2['side'], string[]> = {
  north: ['ns0', 'ns3'],
  east: ['ew0', 'ew1e', 'ew2e', 'ew3', 'ew4'],
  south: ['ns3', 'ns2s', 'ns1s', 'ns0s'],
  west: ['ew4', 'ew3', 'ew2', 'ew1', 'ew0'],
};

/** Laid once for a list of streets: the plan's are asked for by the signs, the sidewalks and each exit's district */
const LAID = new WeakMap<object, Interchange2[]>();
/** The new interchanges, laid from the street plan's streets: one a side, two lettered exits each */
export function interchanges(streets: Pick<Street, 'id' | 'pts'>[]): Interchange2[] {
  let laid = LAID.get(streets);
  if (!laid) LAID.set(streets, (laid = layAll(streets)));
  return laid;
}
function layAll(streets: Pick<Street, 'id' | 'pts'>[]): Interchange2[] {
  const find = (id: string) => {
    const st = streets.find((q) => q.id === id);
    if (!st) throw new Error(`no street ${id}`);
    return st;
  };
  return [
    layInterchange('x1', 'north', INTERCHANGE_STREETS.north.map(find), ['1A', '1B']),
    layInterchange('x2', 'east', INTERCHANGE_STREETS.east.map(find), ['2A', '2B']),
    layInterchange('x3', 'south', INTERCHANGE_STREETS.south.map(find), ['3A', '3B']),
    layInterchange('x4', 'west', INTERCHANGE_STREETS.west.map(find), ['4A', '4B']),
  ];
}

/** Every place a movement can get to from `from` through an interchange's links */
export function reach(links: Link[], from: string): Set<string> {
  const seen = new Set([from]);
  const todo = [from];
  while (todo.length) {
    const at = todo.pop()!;
    for (const l of links) if (l.from === at && !seen.has(l.to)) (seen.add(l.to), todo.push(l.to));
  }
  return seen;
}

/** The ring's length, for the spacing between interchanges */
export { RING_LEN };
