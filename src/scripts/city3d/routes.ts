/*
 * Where the traffic drives, DOM-free like the street plan, and generated from
 * it (docs/growth-plan.md Phase 7): the plan's drivable streets and their
 * crossings make a graph (each street cut into stretches between crossings,
 * driven either way or the one way a one-way street allows), and every route
 * is a closed loop through it: a seeded drive of a few stretches, turning
 * where it likes, then the shortest way back to where it set off, until
 * every stretch is driven by at least one route; and the ring highway all
 * the way round, both ways, in both lanes. Turns are rounded off (tighter
 * for right turns), the lane on an avenue picked for the next turn; onto and
 * off the raised highway by its ramps (docs/highway-plan.md Phase 3), where
 * a ramp leaves or joins the deck's outer lane (a merge: no corner). Every
 * point carries its height (`ys`: the deck, a ramp's climb, 0 on the ground). Stretches out
 * towards the world's edge go nowhere and carry no traffic. Each route knows
 * where along it it crosses each junction and on which phase, and the
 * lights' timing (two phases, or three where a diagonal comes in). life.ts
 * drives the cars along them, round and round.
 */
import { swingRoadY } from './swingbridge';
import { onRural } from './rural';
import { LANE, MEDIAN } from './layout';
import { PLAN, distToStreet, offsetLine, raised, type Crossing, type Street, type StreetPlan } from './streetplan';
import { cornerCurve, fromHighway } from './highway';
import { DECK_HALF, DECK_Y, ringAt, ringS } from './viaduct';
import { BUILT, baked } from './baked';
import { GOLF_CLUBHOUSE } from './golflift';

export type Pt = [number, number];
/** Which way traffic crosses a junction: along x, along z, or down a diagonal (each gets its own green) */
export type Phase = 'x' | 'z' | 'd';
export const phaseOf = (dx: number, dz: number): Phase => (Math.abs(dx) > 2 * Math.abs(dz) ? 'x' : Math.abs(dz) > 2 * Math.abs(dx) ? 'z' : 'd');

/** A crossing on the plan, as traffic sees it */
export interface Junction {
  ix: number;
  at: Pt;
  streets: Street[];
  lit: boolean;
  /** A diagonal meets here: the lights run three phases */
  three: boolean;
  /** A ramp leaves or joins the raised highway's deck here (its outer lane): a merge, no corner */
  merge: boolean;
  /**
   * The ways (x, z) whose left turns have a turn lane and an arrow of their own here: a four-way crossroads on an
   * avenue (docs/highway-plan.md Phase 6), the avenue's ways
   */
  arrows: Phase[];
  /** A road carries on here as another street (a grid road's town piece into its country road, rural.ts): straight on only */
  join: boolean;
  /** A ramp meter (streetplan.ts `Crossing.meter`): lets a car on every few seconds, `METER` */
  meter: boolean;
  /** A frontage road's lights (`Crossing.signal`): its traffic on the `along` phase, the street's on the other, from `sync` */
  signal: { along: 'x' | 'z'; sync: number } | null;
}
/**
 * A route a car drives, round and round: a closed centre line in its lane
 * (its last point is its first; turns rounded off), and where along it each
 * crossing starts and ends.
 */
export interface Route {
  pts: Pt[];
  cum: number[];
  len: number;
  stops: { j: Junction; enter: number; exit: number; phase: Phase; left?: boolean }[];
  /** Up on the raised ring highway's deck all the way round (viaduct.ts `DECK_Y`): the first `RING_ROUTES` */
  deck?: boolean;
  /** The road's height at each point, where any of it is off the ground (the deck, its ramps); none: all at street level */
  ys?: number[];
}

/** Lights cycle each phase in turn: green, then yellow, then red while the others go */
const CYCLE2 = 22;
const CYCLE3 = 30;
/** Where a way has an arrow (`Junction.arrows`): its left turns first (green, yellow), then its traffic ahead and right */
export const ARROW = { left: 6, ahead: 8, side: 9, amber: 1, yellow: 2 };
/** A ramp meter's cycle (docs/exits-plan.md Phase 6a3): green long enough for one car, then red, every few seconds */
export const METER = { green: 1.2, cycle: 4.5 };
/** An arrow junction's slots in turn: [phase, left (its arrow) or not, green, yellow] */
function slotsOf(j: Junction): [Phase, boolean, number, number][] {
  const out: [Phase, boolean, number, number][] = [];
  for (const p of ['x', 'z'] as Phase[])
    if (j.arrows.includes(p)) out.push([p, true, ARROW.left, ARROW.amber], [p, false, ARROW.ahead, ARROW.yellow]);
    else out.push([p, false, ARROW.side, ARROW.yellow]);
  return out;
}
/** How long an arrow junction's lights take to go round */
export const arrowCycle = (j: Junction) => slotsOf(j).reduce((n, [, , g, y]) => n + g + y, 0);
/**
 * The light for traffic coming in on `phase` at t (`left`: turning left, which at an arrow junction waits for its
 * arrow; elsewhere it goes with the rest)
 */
export function lightState(j: Junction, phase: Phase, t: number, left = false): 'g' | 'y' | 'r' {
  // (a ramp meter: green and red only, each meter on its own beat)
  if (j.meter) return (t + j.ix * 1.7) % METER.cycle < METER.green ? 'g' : 'r';
  if (j.arrows.length) {
    const slots = slotsOf(j);
    let k = (t + j.ix * 5.5) % arrowCycle(j);
    const mine = left && j.arrows.includes(phase);
    for (const [p, l, g, y] of slots) {
      if (p === phase && l === mine) return k < g ? 'g' : k < g + y ? 'y' : 'r';
      k -= g + y;
      if (k < 0) return 'r';
    }
    return 'r';
  }
  if (j.three) {
    const k = (t + j.ix * 4.5) % CYCLE3;
    const start = phase === 'x' ? 0 : phase === 'z' ? 10 : 20;
    const d = k - start;
    return d >= 0 && d < 8 ? 'g' : d >= 8 && d < 10 ? 'y' : 'r';
  }
  // (a frontage road's crossing: in step with the street's other, `signal.sync`)
  const k = (t + (j.signal ? j.signal.sync : j.ix * 5.5)) % CYCLE2;
  if (phase !== 'z') return k < 9 ? 'g' : k < 11 ? 'y' : 'r';
  return k < 11 ? 'r' : k < 20 ? 'g' : 'y';
}

/**
 * The avenues' ways with a turn lane and an arrow at a crossing (docs/highway-plan.md Phase 6): the busiest junctions,
 * lit four-way crossroads where an avenue (two lanes each way) meets a street going on both sides, not where a
 * diagonal comes in or a ramp lands
 */
function arrowsAt(c: Crossing, plan: StreetPlan): Phase[] {
  // (nor a frontage road's lights: two phases, its own and the street's, docs/exits-plan.md 6a3)
  if (!c.lights || c.signal || c.streets.some((id) => id.startsWith('diag') || id === 'uptown-diag' || id === 'highway' || id.startsWith('ramp-'))) return [];
  const streets = c.streets.map((id) => plan.streets.find((s) => s.id === id)!);
  // (each way in: a street's asphalt 6 out along each axis)
  const arm = (dx: number, dz: number) => streets.find((s) => distToStreet(s, [c.at[0] + dx, c.at[1] + dz]) < 0.5);
  const ways = [arm(6, 0), arm(-6, 0), arm(0, 6), arm(0, -6)];
  if (ways.some((w) => !w)) return [];
  const out: Phase[] = [];
  if (ways[0]!.lanes === 2 && ways[1]!.lanes === 2) out.push('x');
  if (ways[2]!.lanes === 2 && ways[3]!.lanes === 2) out.push('z');
  return out;
}
/** A plan's crossings as traffic sees them */
const junctionsOf = (plan: StreetPlan): Junction[] => plan.crossings.map((c, ix) => ({
  ix,
  at: c.at,
  streets: c.streets.map((id) => plan.streets.find((s) => s.id === id)!),
  lit: c.lights,
  // (downtown's diagonals and Uptown's: uptown.ts)
  three: c.streets.some((id) => id.startsWith('diag') || id === 'uptown-diag'),
  merge: c.streets.includes('highway') && c.streets.some((id) => id.startsWith('ramp-')),
  arrows: arrowsAt(c, plan),
  // (and where a grid road bends on as one of the south's streets, south.ts: ns1s into Endswood Road, ns2s into Marsh Lane)
  join: c.id.endsWith('-join') && (c.streets.some((id) => plan.streets.find((s) => s.id === id)?.kind === 'rural') || c.streets.length === 2),
  meter: c.meter === true,
  signal: c.signal ?? null,
}));
/**
 * The lights' phase for traffic coming into a junction heading `a`: the way it runs in the world (`phaseOf()`), but at
 * a frontage road's lights (`signal`) by which road it's on: along the frontage road, its phase; else the other
 */
export function phaseAt(j: Junction, a: Pt): Phase {
  if (!j.signal) return phaseOf(a[0], a[1]);
  const front = j.signal.along === 'x' ? Math.abs(a[0]) : Math.abs(a[1]);
  return front > 0.7 ? j.signal.along : j.signal.along === 'x' ? 'z' : 'x';
}

/** The right-hand side of travel along (dx, dz) */
export const rightOf = (dx: number, dz: number): Pt => [-dz, dx];

/* ---------- The streets as a graph ---------- */

/** A street traffic drives, its crossings (stations) in order along it, and its ends where they aren't crossings */
interface Way {
  s: Street;
  len: number;
  /** Distances along the street, in order; `j` is the junction there (none at a dead end) */
  stations: { along: number; j?: Junction }[];
}
/** Where `p` lies along a street (its nearest point's distance from the start) */
function alongOf(s: Street, p: Pt) {
  let best = Infinity;
  let at = 0;
  let run = 0;
  for (let i = 1; i < s.pts.length; i++) {
    const [a, b] = [s.pts[i - 1], s.pts[i]];
    const v: Pt = [b[0] - a[0], b[1] - a[1]];
    const l = Math.hypot(v[0], v[1]);
    const t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * v[0] + (p[1] - a[1]) * v[1]) / (l * l))) : 0;
    const d = Math.hypot(p[0] - (a[0] + v[0] * t), p[1] - (a[1] + v[1] * t));
    if (d < best - 1e-9) {
      best = d;
      at = run + t * l;
    }
    run += l;
  }
  return at;
}
/** The street's line from `a` to `b` along it (going backwards if dir is -1; round past the seam on a loop) */
function between(w: Way, a: number, b: number, dir: 1 | -1): Pt[] {
  const s = w.s;
  // A loop goes round twice, so a stretch over its seam is one run
  const P = s.loop ? [...s.pts, ...s.pts.slice(1)] : s.pts;
  const cum = [0];
  for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const at = (d: number): Pt => {
    let i = 1;
    while (i < P.length - 1 && cum[i] < d) i++;
    const f = (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
    return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * f, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * f];
  };
  const fwd = (from: number, to: number): Pt[] => {
    if (s.loop && to <= from) to += w.len;
    const out: Pt[] = [at(from)];
    for (let i = 0; i < P.length; i++) if (cum[i] > from + 1e-6 && cum[i] < to - 1e-6) out.push(P[i]);
    out.push(at(to));
    return out;
  };
  return dir === 1 ? fwd(a, b) : fwd(b, a).reverse();
}

/** A plan's drivable streets as ways, with their junctions */
const waysOf = (plan: StreetPlan, junctions: Junction[]): Way[] => plan.streets
  .filter((s) => s.lanes > 0)
  .map((s) => {
    let len = 0;
    for (let i = 1; i < s.pts.length; i++) len += Math.hypot(s.pts[i][0] - s.pts[i - 1][0], s.pts[i][1] - s.pts[i - 1][1]);
    const stations: Way['stations'] = junctions.filter((j) => j.streets.includes(s)).map((j) => ({ along: alongOf(s, j.at), j }));
    // Its ends, where they aren't crossings, are dead ends (out at the world's edge)
    if (!s.loop) for (const d of [0, len]) if (!stations.some((t) => Math.abs(t.along - d) < 0.5)) stations.push({ along: d });
    stations.sort((a, b) => a.along - b.along);
    return { s, len, stations };
  });

/** A car about to leave station `i` of way `w` going `d` (1 along its points, -1 against) */
type State = { w: number; i: number; d: 1 | -1 };
const key = (s: State) => `${s.w}:${s.i}:${s.d}`;
/** The station a stretch leads to, if it can be driven: from a junction (not a dead end), the right way down a one-way street, and on to a junction */
function next(s: State): number | null {
  const w = WAYS[s.w];
  if (!w.stations[s.i].j || (w.s.oneway && w.s.oneway !== s.d)) return null;
  let n = s.i + s.d;
  if (w.s.loop) n = (n + w.stations.length) % w.stations.length;
  if (n < 0 || n >= w.stations.length || !w.stations[n].j) return null;
  return n;
}
/** The direction a way runs at a station, going d */
function tangent(w: Way, along: number, d: 1 | -1): Pt {
  const pts = w.s.pts;
  let run = 0;
  for (let i = 1; i < pts.length; i++) {
    const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    // The stretch it's on (going d: the one ahead of it)
    if (l > 1e-9 && (d === 1 ? along < run + l - 1e-6 : along <= run + l + 1e-6) && (d === 1 ? along >= run - 1e-6 : along > run + 1e-6)) return [((pts[i][0] - pts[i - 1][0]) / l) * d, ((pts[i][1] - pts[i - 1][1]) / l) * d];
    run += l;
  }
  // At the very end (or the loop's seam): its last or first stretch (a loop's seam carries on round it; a street that
  // ends there arrives along its last stretch, or its first going back: a curved one's ends point their own ways)
  const end = !w.s.loop && (d === 1 ? along >= run - 1e-6 : along <= 1e-6);
  const [p, q] = (d === 1) !== end ? [pts[0], pts[1]] : [pts[pts.length - 2], pts[pts.length - 1]];
  const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
  return [((q[0] - p[0]) / l) * d, ((q[1] - p[1]) / l) * d];
}
/** A merge: onto or off the deck's outer lane by a ramp, running alongside it (no corner) */
type Turn = 'straight' | 'right' | 'left' | 'merge';
/** How a car arriving along uIn turns onto uOut at junction j (null: it can't: a U-turn, or straight on onto another street) */
function turnOf(j: Junction, uIn: Pt, uOut: Pt): Turn | null {
  const cross = uOut[0] * rightOf(...uIn)[0] + uOut[1] * rightOf(...uIn)[1];
  const dot = uOut[0] * uIn[0] + uOut[1] * uIn[1];
  if (j.merge) return dot > 0.7 ? 'merge' : null;
  if (j.join) return dot > 0.7 ? 'straight' : null;
  if (dot < -0.7 || Math.abs(cross) < 0.4) return null;
  return cross > 0 ? 'right' : 'left';
}
/** Where a car arriving at station n of way w (going d) can go on to, and which way it turns (worked out once) */
const ONWARD = new Map<string, { to: State; turn: Turn }[]>();
function onward(w: number, n: number, d: 1 | -1): { to: State; turn: Turn }[] {
  const k = `${w}:${n}:${d}`;
  let o = ONWARD.get(k);
  if (!o) ONWARD.set(k, (o = onwardOf(w, n, d)));
  return o;
}
function onwardOf(w: number, n: number, d: 1 | -1): { to: State; turn: Turn }[] {
  const way = WAYS[w];
  const j = way.stations[n].j!;
  const uIn = tangent(way, way.stations[n].along, d);
  const out: { to: State; turn: Turn }[] = [];
  const straight: State = { w, i: n, d };
  if (next(straight) !== null) out.push({ to: straight, turn: 'straight' });
  for (const s of j.streets) {
    const w2 = WAYS.findIndex((x) => x.s === s);
    if (w2 < 0 || w2 === w) continue;
    const i2 = WAYS[w2].stations.findIndex((t) => t.j === j);
    for (const d2 of [1, -1] as const) {
      const to: State = { w: w2, i: i2, d: d2 };
      if (next(to) === null) continue;
      const uOut = tangent(WAYS[w2], WAYS[w2].stations[i2].along, d2);
      // No U-turns, and no running straight on from one street onto another (but onto or off the deck by a ramp)
      const turn = turnOf(j, uIn, uOut);
      if (turn) out.push({ to, turn });
    }
  }
  return out;
}

/* ---------- Routes ---------- */

/** A small seeded random generator: the same routes for everyone */
function rng(seed: number) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A lane's offset right of its street's centre: a street's one lane, an avenue's (or the highway's) inner or outer one */
const ST = LANE / 2;
const IN = MEDIAN / 2 + LANE / 2;
const OUT = MEDIAN / 2 + LANE * 1.5;
/** The raised highway's third lane each way (docs/exits-plan.md Phase 3c: through traffic until the new interchanges
 * make it exit-only and an entry lane, Phase 6) */
const THIRD = MEDIAN / 2 + LANE * 2.5;
/** How much further out an avenue's lanes run for a planted median wider than the usual (the Strip's boulevard, strip.ts) */
const wide = (s: Street) => (s.median ? (s.median - MEDIAN) / 2 : 0);

/** One leg of a route: a stretch of one street driven one way in one lane, and how it turns onto the next */
type Leg = { pts: Pt[]; off: number; turn: Turn };

/** A route from legs, each a centre line and how far right of it the lane runs; each corner rounded off */
function joinLegs(list: Leg[]): Pt[] {
  const lanes = list.map((l) => offsetLine(l.pts, l.off));
  const dir = (a: Pt, b: Pt): Pt => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  };
  let out: Pt[] = [...lanes[0]];
  for (let i = 1; i < lanes.length; i++) {
    const A = out;
    const B = lanes[i];
    // A merge onto or off the deck: the ramp's end is on the outer lane, both running the same way: straight on
    if (list[i - 1].turn === 'merge') {
      const end = A[A.length - 1];
      let k = 0;
      while (k < B.length - 1 && Math.hypot(B[k][0] - end[0], B[k][1] - end[1]) < 0.3) k++;
      out = [...A, ...B.slice(k)];
      continue;
    }
    // Straight on onto the next street (a join, rural.ts): ease across from one's lane to the other's over a few tiles
    if (list[i - 1].turn === 'straight') {
      const [e, s0] = [A[A.length - 1], B[0]];
      const [uA, uB] = [dir(A[A.length - 2], e), dir(s0, B[1])];
      A.pop();
      out = [...A, [e[0] - uA[0] * 3, e[1] - uA[1] * 3], [s0[0] + uB[0] * 3, s0[1] + uB[1] * 3], ...B.slice(1)];
      continue;
    }
    // (the way in: along the last stretch of any length, so a leg ending in a point twice still has one)
    let ka = A.length - 2;
    while (ka > 0 && Math.hypot(A[A.length - 1][0] - A[ka][0], A[A.length - 1][1] - A[ka][1]) < 0.3) ka--;
    const a0 = A[ka];
    const uA = dir(a0, A[A.length - 1]);
    let kb = 1;
    while (kb < B.length - 1 && Math.hypot(B[kb][0] - B[0][0], B[kb][1] - B[0][1]) < 0.3) kb++;
    const uB = dir(B[0], B[kb]);
    // Where the two lanes' lines meet
    const den = uA[0] * uB[1] - uA[1] * uB[0];
    const t = ((B[0][0] - a0[0]) * uB[1] - (B[0][1] - a0[1]) * uB[0]) / den;
    const P: Pt = [a0[0] + uA[0] * t, a0[1] + uA[1] * t];
    // (two legs running on in line: a short stretch of a street that runs straight on into the next, a turn off it just
    // ahead, so its leg is labelled for that turn: Clubhouse Drive off ew0-e a few tiles past where ew0 runs on into it,
    // docs/golf-plan.md. Their lanes' lines never meet: ease across from one lane to the other, as straight on)
    if (!Number.isFinite(P[0]) || !Number.isFinite(P[1]) || Math.abs(den) < 0.05) {
      const [e, s0] = [A[A.length - 1], B[0]];
      A.pop();
      out = [...A, [e[0] - uA[0] * 3, e[1] - uA[1] * 3], [s0[0] + uB[0] * 3, s0[1] + uB[1] * 3], ...B.slice(1)];
      continue;
    }
    // Right turns (from the kerb-side lane) turn tight round the corner; left turns sweep wider
    const cut = den > 0 ? 1.4 : 2.6;
    // Round the corner: drop what's past where the curve starts coming in and short of where it ends going out (not
    // only what's near the corner: a lane well off its street's line, or a street bending round a circle, would
    // otherwise run back to its junction after the curve), and curve from a little before it to a little after
    const along = (q: Pt, u: Pt) => (q[0] - P[0]) * u[0] + (q[1] - P[1]) * u[1];
    while (A.length > 1 && along(A[A.length - 1], uA) > -cut) A.pop();
    let k0 = 0;
    while (k0 < B.length - 1 && along(B[k0], uB) < cut) k0++;
    A.push(...cornerCurve(P, uA, uB, cut));
    out = [...A, ...B.slice(k0)];
  }
  return out;
}

/**
 * The legs of a closed drive (its moves in order, each with the turn it ends
 * in; the last turns onto the first): moves on one street run together into
 * one leg, each in the lane for its next turn
 */
function legsOf(cycle: { from: State; turn: Turn }[], r: () => number): Leg[] {
  // Start just after a turn, so no leg runs over the seam
  const k0 = cycle.findIndex((_, k) => cycle[(k - 1 + cycle.length) % cycle.length].turn !== 'straight');
  const moves = [...cycle.slice(k0), ...cycle.slice(0, k0)];
  const legs: (Leg & { first: State; last: State; lastIx: number; inMerge: boolean; states: State[] })[] = [];
  moves.forEach((m, k) => {
    const prev = legs.at(-1);
    // (straight on along the same way; at a join, rural.ts, straight on onto the next street is a leg of its own)
    if (prev && moves[k - 1].turn === 'straight' && m.from.w === prev.first.w) {
      [prev.last, prev.lastIx] = [m.from, k];
      prev.states.push(m.from);
    }
    else legs.push({ pts: [], off: 0, turn: 'straight', first: m.from, last: m.from, lastIx: k, inMerge: false, states: [m.from] });
  });
  for (const l of legs) l.turn = moves[l.lastIx].turn;
  legs.forEach((l, k) => (legs[(k + 1) % legs.length].inMerge = l.turn === 'merge'));
  for (const l of legs) {
    const way = WAYS[l.first.w];
    // (stretch by stretch where it runs round a loop as far as where it set off, or past it: Sunridge's loop, driven both ways)
    const round = way.s.loop && l.states.slice(1).some((s) => s.i === l.first.i);
    l.pts = round
      ? l.states.flatMap((s, k) => between(way, way.stations[s.i].along, way.stations[next(s)!].along, s.d).slice(k ? 1 : 0))
      : between(way, way.stations[l.first.i].along, way.stations[next(l.last)!].along, l.first.d);
    // An avenue's lane: the outer one into a right turn or onto or off a ramp, the inner one into a left turn
    l.off = way.s.kind === 'highway' && (l.turn === 'merge' || l.inMerge) ? MERGE_LANE : way.s.lanes === 2 ? wide(way.s) + (l.turn === 'right' || l.turn === 'merge' || l.inMerge ? OUT : l.turn === 'left' ? IN : r() < 0.5 ? IN : OUT) : ST + (way.s.median ?? 0) / 2;
    if (way.s.oneway) l.off = 0;
  }
  return legs;
}

/**
 * The shortest way (fewest stretches) from a car arriving at station `n` of
 * way `w` to setting off from `goal`: the turn it takes there, and the moves
 * after it (each with the turn it ends in; the last turns onto the goal)
 */
function wayBack(w: number, n: number, d: 1 | -1, goal: State): { turn: Turn; moves: { from: State; turn: Turn }[] } | null {
  type Node = { prev: string | null; into: { from: State; turn: Turn } | null; w: number; n: number; d: 1 | -1 };
  const seen = new Map<string, Node>();
  const k0 = `${w}:${n}:${d}`;
  seen.set(k0, { prev: null, into: null, w, n, d });
  const queue = [k0];
  while (queue.length) {
    const k = queue.shift()!;
    const at = seen.get(k)!;
    for (const o of onward(at.w, at.n, at.d)) {
      if (key(o.to) === key(goal)) {
        // The moves that got here, each with the turn onto it; a move's own turn is the next one's
        const chain: { from: State; turn: Turn }[] = [];
        for (let c: string | null = k; c; c = seen.get(c)!.prev) {
          const e = seen.get(c)!;
          if (e.into) chain.unshift(e.into);
        }
        const turns = [...chain.map((m) => m.turn), o.turn];
        return { turn: turns[0], moves: chain.map((m, i) => ({ from: m.from, turn: turns[i + 1] })) };
      }
      const nn = next(o.to)!;
      const ak = `${o.to.w}:${nn}:${o.to.d}`;
      if (seen.has(ak)) continue;
      seen.set(ak, { prev: k, into: { from: o.to, turn: o.turn }, w: o.to.w, n: nn, d: o.to.d });
      queue.push(ak);
    }
  }
  return null;
}

/** Each junction's streets cut down to their segments within 24 of it (quicker to measure against) */
const nearOf = (junctions: Junction[]): { half: number; segs: [Pt, Pt][] }[][] => junctions.map((j) =>
  j.streets.map((s) => {
    const segs: [Pt, Pt][] = [];
    for (let i = 1; i < s.pts.length; i++) {
      const seg: Street = { ...s, pts: [s.pts[i - 1], s.pts[i]] };
      if (distToStreet(seg, j.at) < 24) segs.push([s.pts[i - 1], s.pts[i]]);
    }
    return { half: s.half, segs };
  })
);
/** How far q is from the nearest of some segments */
function toSegs(segs: [Pt, Pt][], q: Pt) {
  // (squared distances, rooted once: it runs hundreds of thousands of times as the routes are worked out)
  let best = Infinity;
  for (const [a, b] of segs) {
    const vx = b[0] - a[0];
    const vz = b[1] - a[1];
    const l2 = vx * vx + vz * vz;
    const t = l2 ? Math.max(0, Math.min(1, ((q[0] - a[0]) * vx + (q[1] - a[1]) * vz) / l2)) : 0;
    const dx = q[0] - (a[0] + vx * t);
    const dz = q[1] - (a[1] + vz * t);
    const d2 = dx * dx + dz * dz;
    if (d2 < best) best = d2;
  }
  return Math.sqrt(best);
}

/** The junctions in cells of 12, for what's near a point (`junctionsNear()`: its cell and the eight round it) */
const J_CELL = 12;
let jGrid: Map<number, Junction[]> | null = null;
/** A cell's key (a number: no string built per look-up) */
const jKey = (cx: number, cz: number) => cx * 4096 + cz;
function junctionsNear([x, z]: Pt): Junction[] {
  if (!jGrid) {
    jGrid = new Map();
    for (const j of JUNCTIONS) {
      const key = jKey(Math.floor(j.at[0] / J_CELL), Math.floor(j.at[1] / J_CELL));
      const l = jGrid.get(key);
      if (l) l.push(j);
      else jGrid.set(key, [j]);
    }
  }
  const [cx, cz] = [Math.floor(x / J_CELL), Math.floor(z / J_CELL)];
  const out: Junction[] = [];
  for (let i = -1; i <= 1; i++)
    for (let k = -1; k <= 1; k++) {
      const l = jGrid.get(jKey(cx + i, cz + k));
      if (l) for (const j of l) out.push(j);
    }
  return out;
}

/** How far along a line each of its points is */
function cumOf(pts: Pt[]) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return cum;
}
/* ---------- Heights: the raised highway's deck and its ramps ---------- */

/**
 * Each of a plan's ramps (its points and heights), how near its centre line a point is on it, and the box round it (to
 * look at only those near a point): a one-lane ramp across its asphalt and a little; a two-lane one of the new
 * interchanges (docs/exits-plan.md Phase 6a2) close to the middle its traffic drives, as it runs beside the deck's
 * third lane, which keeps the deck's height
 */
const rampLookOf = (plan: StreetPlan) => plan.streets.filter((s) => s.kind === 'ramp' && s.ys).map((s) => {
  const r = { pts: s.pts, ys: s.ys! };
  const reach = s.lanes === 2 ? 1 : s.half + 0.5;
  const xs = r.pts.map((p) => p[0]);
  const zs = r.pts.map((p) => p[1]);
  const m = reach + 0.5;
  return { r, reach, box: [Math.min(...xs) - m, Math.min(...zs) - m, Math.max(...xs) + m, Math.max(...zs) + m] };
});
/**
 * The graph traffic drives for a street plan: its junctions, its ways, each junction's streets near it and its ramps;
 * and the deck's lane its ramps leave and join (the outer lane for today's ramps; the third, the exit-only and entry
 * lane, for the new interchanges': docs/exits-plan.md Phase 6a2). The city's plan's is the one in use (`JUNCTIONS`
 * and the rest); `routesFor()` works routes out on another's and puts the city's back
 */
interface Net {
  junctions: Junction[];
  ways: Way[];
  near: { half: number; segs: [Pt, Pt][] }[][];
  rampLook: ReturnType<typeof rampLookOf>;
  mergeLane: number;
}
function netOf(plan: StreetPlan, mergeLane: number): Net {
  const junctions = junctionsOf(plan);
  return { junctions, ways: waysOf(plan, junctions), near: nearOf(junctions), rampLook: rampLookOf(plan), mergeLane };
}
const CITY_NET = netOf(PLAN, THIRD);
let NET = CITY_NET;
export let JUNCTIONS: Junction[] = NET.junctions;
let WAYS: Way[] = NET.ways;
let NEAR = NET.near;
let RAMP_LOOK = NET.rampLook;
/** The deck's lane a ramp leaves or joins */
let MERGE_LANE = NET.mergeLane;
function useNet(n: Net) {
  NET = n;
  [JUNCTIONS, WAYS, NEAR, RAMP_LOOK, MERGE_LANE] = [n.junctions, n.ways, n.near, n.rampLook, n.mergeLane];
  ONWARD.clear();
  jGrid = null;
}
/**
 * The routes traffic drives on another street plan (the new interchanges', exitsplan.ts: docs/exits-plan.md Phase
 * 6a2), its ramps leaving and joining the deck's third lane (or its outer lane, as today's do); and its junctions,
 * which the routes' stops point at. Worked out as `ROUTES` are, from the same seed
 */
export function routesFor(plan: StreetPlan, merge: 'third' | 'outer' = 'third'): { routes: Route[]; junctions: Junction[] } {
  const was = NET;
  const net = netOf(plan, merge === 'third' ? THIRD : OUT);
  useNet(net);
  try {
    return { routes: allRoutes(), junctions: net.junctions };
  } finally {
    useNet(was);
  }
}
/**
 * The road's height at each point of a line driven along it (docs/highway-plan.md Phase 3): on a ramp (near its
 * centre line and running along it) its height there; on the deck (within its parapets and running along the ring,
 * not across it under it on an arterial) the deck's; else 0 (the ground's own rises are the drawing's: life.ts)
 */
export function heightsOf(pts: Pt[]): number[] {
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const u: Pt = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    // (over the swing bridge's ramps and deck, heading along it: swingbridge.ts)
    const sw = swingRoadY(p[0], p[1]);
    if (sw !== null && Math.abs(u[1]) > 0.7) return sw;
    const off = fromHighway(p[0], p[1]);
    if (off > 60) return 0;
    let best = Infinity;
    let y = -1;
    for (const { r, reach, box } of RAMP_LOOK) {
      if (p[0] < box[0] || p[0] > box[2] || p[1] < box[1] || p[1] > box[3]) continue;
      for (let k = 1; k < r.pts.length; k++) {
        const [q0, q1] = [r.pts[k - 1], r.pts[k]];
        const [vx, vz] = [q1[0] - q0[0], q1[1] - q0[1]];
        const l2 = vx * vx + vz * vz;
        if (l2 < 1e-9) continue;
        const t = Math.max(0, Math.min(1, ((p[0] - q0[0]) * vx + (p[1] - q0[1]) * vz) / l2));
        const d = Math.hypot(p[0] - q0[0] - vx * t, p[1] - q0[1] - vz * t);
        if (d >= reach || d >= best || Math.abs((u[0] * vx + u[1] * vz) / Math.sqrt(l2)) < 0.7) continue;
        best = d;
        y = r.ys[k - 1] + (r.ys[k] - r.ys[k - 1]) * t;
      }
    }
    if (y >= 0) return y;
    if (off < DECK_HALF) {
      const r = ringAt(ringS(p[0], p[1]).s);
      if (Math.abs(u[0] * r.tx + u[1] * r.tz) > 0.7) return DECK_Y;
    }
    return 0;
  });
}
/** A route with its heights (left off where it's all at street level) */
const withHeights = (r: Route, ys: number[]): Route => (ys.some((y) => y > 0.001) ? { ...r, ys } : r);
/** The road's height `p` along a route (from segment `seg` on): 0 where it's at street level */
export function heightOn(r: Route, p: number, seg = 0): number {
  if (!r.ys) return 0;
  const { seg: i } = pointOn(r, p, seg);
  const l = r.cum[i + 1] - r.cum[i] || 1;
  const f = Math.max(0, Math.min(1, (p - r.cum[i]) / l));
  return r.ys[i] + (r.ys[i + 1] - r.ys[i]) * f;
}
/** How long a route takes at `speed` from `from` to its end, quicker by `HIGHWAY_PACE` where it's up on the raised roads (a taxi's) */
export function rideTime(r: Route, from: number, speed: number) {
  let t = 0;
  let seg = 0;
  for (let p = from; p < r.len; p += 2) {
    const step = Math.min(2, r.len - p);
    const up = r.ys ? heightOn(r, p + step / 2, seg) > 0.05 : false;
    seg = pointOn(r, p, seg).seg;
    t += step / (up ? speed / HIGHWAY_PACE : speed);
  }
  return t;
}
/** How steeply it climbs `p` along a route, the way it's driven */
export const climbOn = (r: Route, p: number, seg = 0) => (r.ys ? (heightOn(r, p + 0.5, seg) - heightOn(r, p - 0.5, seg)) / 1 : 0);

function makeRoute(pts: Pt[]): Route {
  const cum = cumOf(pts);
  const route: Route = { pts, cum, len: cum.at(-1)!, stops: [] };
  // Where it crosses each junction: inside the asphalt of two of the streets meeting there. Coarsely first
  // (every half tile, which junctions it passes near), then finely round each pass
  const STEP = 0.5;
  const coarse: Pt[] = [];
  for (let p = 0, seg = 0; p <= route.len; p += STEP) {
    const o = pointOn(route, p, seg);
    seg = o.seg;
    coarse.push(o.at);
  }
  const inside = (j: Junction, q: Pt) => {
    let n = 0;
    for (const s of NEAR[j.ix]) if (toSegs(s.segs, q) < s.half + 0.2 && ++n >= 2) return true;
    return false;
  };
  // Which junctions each coarse point is within 12 of (through the junctions' grid, not every junction)
  const near = new Map<Junction, number[]>();
  coarse.forEach((q, k) => {
    for (const j of junctionsNear(q))
      if (Math.hypot(q[0] - j.at[0], q[1] - j.at[1]) <= 12) {
        let l = near.get(j);
        if (!l) near.set(j, (l = []));
        l.push(k);
      }
  });
  for (const j of JUNCTIONS) {
    const ks = near.get(j) ?? [];
    for (let i = 0; i < ks.length; i++) {
      const k = ks[i];
      // A pass near the junction: from here to where it's 12 away again, scanned finely
      let end = k;
      while (i + 1 < ks.length && ks[i + 1] === end + 1) end = ks[++i];
      let enter = -1;
      let exit = -1;
      for (let p = k * STEP, seg = 0; p <= Math.min(route.len, (end + 1) * STEP); p += 0.1) {
        const o = pointOn(route, p, seg);
        seg = o.seg;
        if (inside(j, o.at)) {
          if (enter < 0) enter = p;
          exit = p;
        }
      }
      if (enter >= 0) {
        const a = pointOn(route, enter, 0).dir;
        const b = pointOn(route, exit, 0).dir;
        // (a left turn: it comes out heading to its left, across the way coming the other way)
        const left = a[0] * b[1] - a[1] * b[0] < -0.5;
        route.stops.push({ j, enter: mm(enter), exit: mm(exit), phase: phaseAt(j, a), ...(left ? { left } : {}) });
      }
    }
  }
  route.stops.sort((a, b) => a.enter - b.enter);
  return route;
}

/** The point `p` along a route (from segment `seg` on), its direction and segment */
export function pointOn(r: Route, p: number, seg: number): { at: Pt; dir: Pt; seg: number } {
  let i = Math.max(0, Math.min(seg, r.pts.length - 2));
  while (i < r.pts.length - 2 && r.cum[i + 1] < p) i++;
  while (i > 0 && r.cum[i] > p) i--;
  const a = r.pts[i];
  const b = r.pts[i + 1];
  const l = r.cum[i + 1] - r.cum[i] || 1;
  const f = Math.max(0, Math.min(1, (p - r.cum[i]) / l));
  return { at: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], dir: [(b[0] - a[0]) / l, (b[1] - a[1]) / l], seg: i };
}

/** A closed route from its legs (cyclic): it starts and ends halfway down the longest */
function loopOf(legs: Leg[]): Pt[] {
  // The longest leg first, so the seam is well clear of any corner
  const lens = legs.map((l) => offsetLine(l.pts, l.off).reduce((a, p, i, ps) => a + (i ? Math.hypot(p[0] - ps[i - 1][0], p[1] - ps[i - 1][1]) : 0), 0));
  const k = lens.indexOf(Math.max(...lens));
  const list = [...legs.slice(k), ...legs.slice(0, k)];
  const pts = joinLegs([...list, list[0]]);
  // From halfway down the first leg (untouched at the start) to halfway down its copy at the end
  const half = lens[k] / 2;
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = cum.at(-1)!;
  const at = (d: number): Pt => {
    let i = 1;
    while (i < pts.length - 1 && cum[i] < d) i++;
    const f = (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
    return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f];
  };
  // (not on a corner of the line: a run more than once round a loop, the circle's, can put its halfway on one)
  let a = half;
  const v = cum.findIndex((c) => Math.abs(c - half) < 0.05);
  if (v > 0 && v < cum.length - 1) a = (cum[v] + cum[v + 1]) / 2;
  const b = total - lens[k] + a;
  const out: Pt[] = [at(a)];
  for (let i = 0; i < pts.length; i++) if (cum[i] > a + 1e-6 && cum[i] < b - 1e-6) out.push(pts[i]);
  out.push([...out[0]]);
  return out;
}

/** The ring highway all the way round, one way, in one lane */
function highwayLoop(d: 1 | -1, off: number): Pt[] {
  const w = WAYS.find((x) => x.s.kind === 'highway')!;
  const pts = d === 1 ? w.s.pts : [...w.s.pts].reverse();
  const lane = offsetLine(pts, off);
  lane[lane.length - 1] = [...lane[0]];
  return lane;
}

/** A number to the millimetre (the routes' points and stops) */
const mm = (v: number) => Math.round(v * 1000) / 1000 + 0;

/** How long a seeded drive goes before heading back */
const DRIVE_MOVES = 9;

/**
 * A route as plain data (its junctions by number), for the build to bake (baked.ts): its points (already to the
 * millimetre) as whole millimetres, each the step from the one before, in one string (half the size gzipped of the
 * numbers as they are), and decoded to exactly the same numbers
 */
export type PackedRoute = { d: string; stops: ([number, number, number, Phase] | [number, number, number, Phase, 1])[]; y?: string };
/** The ring highway's own routes, first: all the way round on its deck, both ways, in each of its three lanes (docs/highway-plan.md
 * Phase 2; the third since docs/exits-plan.md Phase 3c) */
export const RING_ROUTES = 6;
/** A route as made, up on the ring highway's deck if it's one of the first `RING_ROUTES` */
const onDeck = (r: Route, i: number): Route => (i < RING_ROUTES ? { ...r, deck: true } : r);
const packPts = (pts: Pt[]) => {
  let [px, pz] = [0, 0];
  const out: number[] = [];
  for (const [x, z] of pts) {
    const [ix, iz] = [Math.round(x * 1000), Math.round(z * 1000)];
    out.push(ix - px, iz - pz);
    [px, pz] = [ix, iz];
  }
  return out.join(',');
};
const unpackPts = (d: string): Pt[] => {
  const v = d.split(',').map(Number);
  const out: Pt[] = [];
  let [ix, iz] = [0, 0];
  for (let k = 0; k < v.length; k += 2) {
    ix += v[k];
    iz += v[k + 1];
    out.push([ix / 1000 + 0, iz / 1000 + 0]);
  }
  return out;
};
/** Heights as whole millimetres, each the step from the one before */
const packYs = (ys: number[]) => {
  let p = 0;
  return ys.map((y) => {
    const v = Math.round(y * 1000);
    const d = v - p;
    p = v;
    return d;
  }).join(',');
};
const unpackYs = (d: string) => {
  let v = 0;
  return d.split(',').map((x) => (v += Number(x)) / 1000 + 0);
};
export const packRoutes = (routes: Route[]): PackedRoute[] =>
  routes.map((r) => ({ d: packPts(r.pts), stops: r.stops.map((s): [number, number, number, Phase] | [number, number, number, Phase, 1] => (s.left ? [s.j.ix, s.enter, s.exit, s.phase, 1] : [s.j.ix, s.enter, s.exit, s.phase])), ...(r.ys ? { y: packYs(r.ys) } : {}) }));
export const unpackRoutes = (packed: PackedRoute[]): Route[] =>
  packed.map(({ d, stops, y }, i) => {
    const pts = unpackPts(d);
    const cum = cumOf(pts);
    return onDeck({ pts, cum, len: cum.at(-1)!, stops: stops.map(([ix, enter, exit, phase, left]) => ({ j: JUNCTIONS[ix], enter, exit, phase, ...(left ? { left: true } : {}) })), ...(y ? { ys: unpackYs(y) } : {}) }, i);
  });

/** How far a route's line may stray from the lanes it was drawn along when its points are thinned (`simplify()`) */
const SIMPLIFY = 0.012;
/** A line with the points it doesn't need left out (Douglas-Peucker, within `tol`): a gentle bend keeps a point every few tiles, not every one and a half */
function simplify(pts: Pt[], tol: number, ys: number[]): { pts: Pt[]; ys: number[] } {
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const [ax, az] = pts[a];
    const [vx, vz] = [pts[b][0] - ax, pts[b][1] - az];
    const l2 = vx * vx + vz * vz || 1;
    let worst = -1;
    let at = -1;
    for (let i = a + 1; i < b; i++) {
      const t = Math.max(0, Math.min(1, ((pts[i][0] - ax) * vx + (pts[i][1] - az) * vz) / l2));
      // (its height too: a ramp's climb keeps the points its curve needs)
      const d = Math.hypot(pts[i][0] - ax - vx * t, pts[i][1] - az - vz * t, ys[i] - (ys[a] + (ys[b] - ys[a]) * t));
      if (d > worst) [worst, at] = [d, i];
    }
    if (worst > tol) {
      keep[at] = 1;
      stack.push([a, at], [at, b]);
    }
  }
  return { pts: pts.filter((_, i) => keep[i]), ys: ys.filter((_, i) => keep[i]) };
}

/** Every route the traffic drives (worked out when the site is built: baked.ts) */
/**
 * The south's bus route (docs/south-plan.md Phase 6c, the owner's pick): from outside its bus garage on the High Road
 * east to the Circus, round it, back west and down to the village by St Aldwyn's, and back up to the garage; each
 * stretch on to the next the shortest way (`wayBack()`), laid out as every route is. The last of `ROUTES`
 * (`SOUTH_BUS_ROUTE`).
 */
export const SOUTH_BUS_WAY: Pt[] = [
  [-122.7, 406.1],
  [-82, 407],
  [-216, 420],
];
/**
 * Ironside Works' trucks' route (docs/industry-plan.md Phase 6c): from the ring by the depot's lane out along the
 * riverside road to the Docks' West Road, past its gate, and back; laid out as the south's bus's is, and the last but
 * it of `ROUTES` (`IRON_TRUCK_ROUTE`).
 */
export const IRON_TRUCK_WAY: Pt[] = [
  [-665, 312],
  [-396, 160],
];
export let ROUTES: Route[] = baked('routes', BUILT ? undefined : allRoutes, packRoutes, unpackRoutes);
function allRoutes(): Route[] {
  const r = rng(7007);
  const routes: Pt[][] = [highwayLoop(1, IN), highwayLoop(1, OUT), highwayLoop(-1, IN), highwayLoop(-1, OUT), highwayLoop(1, THIRD), highwayLoop(-1, THIRD)];
  // Every stretch that can be driven (some turn leads onto it: a one-way loop can leave a stretch nobody can
  // get to without a U-turn), and which are driven so far
  const all: State[] = [];
  WAYS.forEach((w, wi) => w.stations.forEach((_, i) => ([1, -1] as const).forEach((d) => next({ w: wi, i, d }) !== null && all.push({ w: wi, i, d }))));
  const reached = new Set(all.flatMap((s) => onward(s.w, next(s)!, s.d).map((o) => key(o.to))));
  const stretches = all.filter((s) => reached.has(key(s)));
  const driven = new Set<string>();
  for (const s of stretches) if (WAYS[s.w].s.kind === 'highway') driven.add(key(s));
  // (a stretch no drive can be made from, tried this often, is left: one that leads only to a dead end, the road on
  // past an off-ramp's foot out to the world's edge)
  const fails = new Map<string, number>();
  const fail = (st: State) => {
    const n = (fails.get(key(st)) ?? 0) + 1;
    fails.set(key(st), n);
    if (n >= 40) driven.add(key(st));
  };
  // (the south's closes are dead ends: each gives up after its tries, so there are tries enough for the rest)
  for (let tries = 0; tries < 9000; tries++) {
    // Set off down a stretch nobody drives yet
    const todo = stretches.find((s) => !driven.has(key(s)));
    if (!todo) break;
    const start = todo;
    const moves: { from: State; turn: Turn }[] = [];
    let at = start;
    let ok = true;
    for (let k = 0; k < DRIVE_MOVES; k++) {
      const n = next(at)!;
      const opts = onward(at.w, n, at.d);
      // Keep on the highway a while, rather than off at the next junction
      // (and off a loop that isn't the highway, rather than round it again: Sunridge's)
      const weight = (o: { turn: Turn }) => (o.turn === 'straight' ? (WAYS[at.w].s.kind === 'highway' ? 5 : WAYS[at.w].s.loop && !WAYS[at.w].s.oneway ? 0.5 : 3) : 1.5);
      const total = opts.reduce((a, o) => a + weight(o), 0);
      let pick = r() * total;
      const o = opts.find((x) => (pick -= weight(x)) < 0) ?? opts[0];
      if (!o) {
        ok = false;
        break;
      }
      moves.push({ from: at, turn: o.turn });
      at = o.to;
    }
    if (!ok) {
      fail(start);
      continue;
    }
    // And the shortest way back to where it set off: `at` is still to be driven, then it turns onto the way back
    const back = wayBack(at.w, next(at)!, at.d, start);
    if (!back) {
      fail(start);
      continue;
    }
    const cycle = [...moves, { from: at, turn: back.turn }, ...back.moves];
    for (const m of cycle) driven.add(key(m.from));
    routes.push(loopOf(legsOf(cycle, r)));
  }
  // And the south's bus route last, a loop of its own (docs/south-plan.md Phase 6c): the routes before it as they were
  // (Ironside Works' trucks' just before it: docs/industry-plan.md Phase 6c)
  const trucks = busLoop(IRON_TRUCK_WAY);
  if (trucks) routes.push(trucks);
  const bus = busLoop(SOUTH_BUS_WAY);
  if (bus) routes.push(bus);
  // (to the millimetre: the baked copy in the page is a third the size, and still exactly what's worked out here)
  return routes.map((raw, i) => {
    const kept = simplify(raw, SIMPLIFY, heightsOf(raw));
    const pts = kept.pts.map(([x, z]): Pt => [mm(x), mm(z)]);
    return onDeck(withHeights(makeRoute(pts), kept.ys.map(mm)), i);
  });
}


/** A loop by each stop in turn and back to the first, each on to the next the shortest way: null if there's none */
function busLoop(stops: Pt[]): Pt[] | null {
  // (each stop's stretch, the ways it can be driven: east first, the way a car leaves the garage)
  const ways = stops.map((q): State[] => {
    const pr = project(q);
    return ([1, -1] as const).map((d): State => ({ w: pr.w, i: d === 1 ? pr.i : stepFrom(pr.w, pr.i, 1), d })).filter((st) => st.i >= 0 && next(st) !== null);
  });
  // (the first choice of ways that can be driven all the way round: Ironside Works' ring is only come onto one way)
  let picks: State[][] = [[]];
  for (const w of ways) picks = picks.flatMap((p) => w.map((st) => [...p, st]));
  for (const states of picks) {
    const cycle: { from: State; turn: Turn }[] = [];
    const whole = states.every((a, k) => {
      const back = wayBack(a.w, next(a)!, a.d, states[(k + 1) % states.length]);
      if (back) cycle.push({ from: a, turn: back.turn }, ...back.moves);
      return back !== null;
    });
    if (whole) return loopOf(legsOf(cycle, rng(8008)));
  }
  return null;
}
/** The south's bus route's place in `ROUTES` (the last), or -1 if it couldn't be laid */
export let SOUTH_BUS_ROUTE = ROUTES.length - 1;
/** Ironside Works' trucks' route's place in `ROUTES` (the last but the bus's) */
export let IRON_TRUCK_ROUTE = ROUTES.length - 2;

/**
 * Spots along the routes, every few tiles: where a car can be put on the
 * road (life.ts keeps the traffic round the camera: a car that's drifted far
 * off is put back at one of these near you, out of sight)
 */
/** On the country roads, one spot in this many (rural.ts: a little traffic out there) */
export const RURAL_SPOTS = 6;
type Spot = { r: number; p: number; x: number; z: number; y: number };
const spotsOf = (routes: Route[]): Spot[] => routes.flatMap((route, ri) => {
  const out: { r: number; p: number; x: number; z: number; y: number }[] = [];
  for (let p = 0; p < route.len; p += 7) {
    // Not inside a junction
    if (route.stops.some((s) => p > s.enter - 3 && p < s.exit + 2)) continue;
    const q = pointOn(route, p, 0).at;
    // (a little traffic on the country roads: one spot in six, rural.ts)
    if (onRural(q[0], q[1], 1) && Math.round(p / 7) % RURAL_SPOTS) continue;
    // (`y`: the road's height there, up on the raised highway or a ramp)
    out.push({ r: ri, p, x: q[0], z: q[1], y: heightOn(route, p) });
  }
  return out;
});
export let SPOTS: Spot[] = spotsOf(ROUTES);

/**
 * The traffic on another street plan from here on (the new interchanges', behind `?exits=new`: exitsroutes.ts,
 * docs/exits-plan.md Phase 6a2): its graph in place of the city's (`JUNCTIONS`, the taxis' drives), its routes
 * (baked, `packRoutes()`) in place of `ROUTES`, and their spots. Called before the traffic is built (index.ts), so
 * everything that reads them reads these
 */
export function useTraffic(plan: StreetPlan, packed: PackedRoute[]) {
  useNet(netOf(plan, THIRD));
  ROUTES = unpackRoutes(packed);
  SOUTH_BUS_ROUTE = ROUTES.length - 1;
  IRON_TRUCK_ROUTE = ROUTES.length - 2;
  SPOTS = spotsOf(ROUTES);
}

/* ---------- A drive from one place to another (a taxi's) ---------- */

/** Is a point on the golf club's grounds (or by them) */
function inClub([x, z]: Pt) {
  const [x0, z0, x1, z1] = GOLF_CLUBHOUSE.grounds;
  return x > x0 - 20 && x < x1 + 20 && z > z0 - 20 && z < z1 + 20;
}
/** Where a point is nearest the drivable streets: the way, how far along it, and the stretch it's on */
function project(p: Pt) {
  let best = { w: -1, along: 0, d: Infinity };
  WAYS.forEach((way, w) => {
    // (not a street that joins no other: nothing drives there, Crestmont's cul-de-sacs; nor the raised highway and its
    // ramps: nowhere to stop, nothing to get to there)
    if (!way.stations.some((t) => t.j) || raised(way.s)) return;
    // (nor Clubhouse Drive, but for the golf club's own grounds: it's the club's, golflift.ts `golfStreets()`)
    if (way.s.id.startsWith('golf-') && !inClub(p)) return;
    const along = alongOf(way.s, p);
    const q = between(way, along, along, 1)[0];
    const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (d < best.d) best = { w, along, d };
  });
  const way = WAYS[best.w];
  // The stretch it's on: between station i and the next (round the seam on a loop)
  let i = way.stations.length - 1;
  for (let k = 0; k < way.stations.length; k++) if (way.stations[k].along <= best.along + 1e-9) i = k;
  if (!way.s.loop && i === way.stations.length - 1) i = Math.max(0, i - 1);
  return { w: best.w, along: best.along, i, dist: best.d };
}
/** The next station along a way from station i going d (round a loop), or -1 past an end */
function stepFrom(w: number, i: number, d: 1 | -1) {
  const way = WAYS[w];
  const n = i + d;
  if (way.s.loop) return (n + way.stations.length) % way.stations.length;
  return n < 0 || n >= way.stations.length ? -1 : n;
}
/** What a tile along a way costs a drive: the raised highway and its ramps are quicker (no lights, a higher speed) */
export const HIGHWAY_PACE = 0.55;
const paceOf = (w: number) => (raised(WAYS[w].s) ? HIGHWAY_PACE : 1);
/** How far along a way from `a` to `b` going d (round a loop if need be) */
const span = (w: number, a: number, b: number, d: 1 | -1) => {
  const way = WAYS[w];
  let x = (b - a) * d;
  if (way.s.loop && x < 0) x += way.len;
  return x;
};
/** Can a car arriving at a junction along way w (going d) set off along way w2 (going d2) from there: no U-turn, the right way down a one-way street */
function canTurn(w: number, n: number, d: 1 | -1, w2: number, n2: number, d2: 1 | -1): Turn | null {
  const way2 = WAYS[w2];
  if (way2.s.oneway && way2.s.oneway !== d2) return null;
  if (w === w2) return d === d2 ? 'straight' : null;
  const uIn = tangent(WAYS[w], WAYS[w].stations[n].along, d);
  const uOut = tangent(way2, way2.stations[n2].along, d2);
  return turnOf(WAYS[w].stations[n].j!, uIn, uOut);
}

/**
 * The quickest drive from near `a` to near `b` along the streets, the right
 * way down one-way streets, onto the raised highway by its ramps where it's
 * quicker (`HIGHWAY_PACE`): a route (open, not a loop) from the road nearest `a` to the kerb
 * nearest `b`, in its lane, with where it crosses each junction. Null when
 * there's no way (it never happens on today's plan).
 */
export function pathBetween(a: Pt, b: Pt): Route | null {
  const from = project(a);
  const to = project(b);
  type Node = { w: number; n: number; d: 1 | -1; cost: number; prev: string | null; turn: Turn };
  const nodes = new Map<string, Node>();
  const open: string[] = [];
  const push = (w: number, n: number, d: 1 | -1, cost: number, prev: string | null, turn: Turn) => {
    const k = `${w}:${n}:${d}`;
    const had = nodes.get(k);
    if (had && had.cost <= cost) return;
    nodes.set(k, { w, n, d, cost, prev, turn });
    open.push(k);
  };
  // Off down its stretch either way (the right way on a one-way street), to the junction at its end
  const W = WAYS[from.w];
  for (const d of [1, -1] as const) {
    if (W.s.oneway && W.s.oneway !== d) continue;
    const n = d === 1 ? stepFrom(from.w, from.i, 1) : from.i;
    if (n < 0 || !W.stations[n].j) continue;
    push(from.w, n, d, span(from.w, from.along, W.stations[n].along, d), null, 'straight');
  }
  // On the same stretch already, ahead: no junction at all (a place straight across the street is round the block)
  let best: { cost: number; at: string | null; d: 1 | -1 } = { cost: Infinity, at: null, d: 1 };
  if (from.w === to.w && from.i === to.i)
    for (const d of [1, -1] as const) {
      if (W.s.oneway && W.s.oneway !== d) continue;
      if ((to.along - from.along) * d > 1 && !W.s.loop) best = { cost: Math.abs(to.along - from.along), at: null, d };
    }
  const T = WAYS[to.w];
  while (open.length) {
    // Cheapest first (a short list: a few hundred junctions at most)
    let bi = 0;
    for (let k = 1; k < open.length; k++) if (nodes.get(open[k])!.cost < nodes.get(open[bi])!.cost) bi = k;
    const key0 = open.splice(bi, 1)[0];
    const at = nodes.get(key0)!;
    if (at.cost >= best.cost) break;
    const j = WAYS[at.w].stations[at.n].j!;
    // Finish: off down the destination's stretch from this junction, to the kerb
    for (const [n2, d2] of [
      [to.i, 1],
      [stepFrom(to.w, to.i, 1), -1],
    ] as [number, 1 | -1][]) {
      if (n2 < 0 || T.stations[n2].j !== j) continue;
      if (!canTurn(at.w, at.n, at.d, to.w, n2, d2)) continue;
      const c = at.cost + span(to.w, T.stations[n2].along, to.along, d2);
      if (c < best.cost) best = { cost: c, at: key0, d: d2 };
    }
    for (const o of onward(at.w, at.n, at.d)) {
      const nn = next(o.to)!;
      push(o.to.w, nn, o.to.d, at.cost + span(o.to.w, WAYS[o.to.w].stations[o.to.i].along, WAYS[o.to.w].stations[nn].along, o.to.d) * paceOf(o.to.w), key0, o.turn);
    }
  }
  if (best.cost === Infinity) return null;
  // The junctions it passes, in order, and the legs between them
  const chain: Node[] = [];
  for (let k = best.at; k; k = nodes.get(k)!.prev) chain.unshift(nodes.get(k)!);
  type Run = { w: number; d: 1 | -1; a: number; b: number };
  const runs: Run[] = [];
  if (!chain.length) runs.push({ w: from.w, d: best.d, a: from.along, b: to.along });
  else {
    runs.push({ w: chain[0].w, d: chain[0].d, a: from.along, b: WAYS[chain[0].w].stations[chain[0].n].along });
    for (let k = 1; k < chain.length; k++) {
      const c = chain[k];
      const prevRun = runs[runs.length - 1];
      const end = WAYS[c.w].stations[c.n].along;
      // Straight on along the same street: the same leg goes further
      if (c.turn === 'straight' && prevRun.w === c.w && prevRun.d === c.d) prevRun.b = end;
      // (turning onto another street: from the junction, where it is along that one)
      else runs.push({ w: c.w, d: c.d, a: WAYS[c.w].stations[stepFrom(c.w, c.n, -c.d as 1 | -1)].along, b: end });
    }
    const lastRun = runs[runs.length - 1];
    const n2 = best.d === 1 ? to.i : stepFrom(to.w, to.i, 1);
    if (lastRun.w === to.w && lastRun.d === best.d) lastRun.b = to.along;
    else runs.push({ w: to.w, d: best.d, a: T.stations[n2].along, b: to.along });
  }
  // Each leg in its lane: the outer one into a right turn or out of a slip lane, and to the kerb at the end
  const legs: Leg[] = runs.map((r, k) => {
    const way = WAYS[r.w];
    const nextRun = runs[k + 1];
    let turn: Turn = 'straight';
    if (nextRun) {
      const uIn = tangent(way, r.b, r.d);
      const uOut = tangent(WAYS[nextRun.w], nextRun.a, nextRun.d);
      const at = way.stations.find((s) => Math.abs(s.along - r.b) < 0.5)?.j;
      const cross = uOut[0] * rightOf(...uIn)[0] + uOut[1] * rightOf(...uIn)[1];
      // (straight on onto the next street, a join (rural.ts): eased across, not cornered; a taxi first drove one when the
      // stadium went, 2026-11-22, and Northgate's nearest kerb became the north road's)
      const ahead = uOut[0] * uIn[0] + uOut[1] * uIn[1];
      turn = at?.merge ? 'merge' : ahead > 0.98 ? 'straight' : cross > 0 ? 'right' : 'left';
    }
    return { pts: between(way, r.a, r.b, r.d), off: 0, turn };
  });
  legs.forEach((l, k) => {
    const way = WAYS[runs[k].w];
    const inMerge = k > 0 && legs[k - 1].turn === 'merge';
    l.off = way.s.oneway ? 0 : way.s.kind === 'highway' && (l.turn === 'merge' || inMerge) ? MERGE_LANE : way.s.lanes === 2 ? wide(way.s) + (l.turn === 'right' || l.turn === 'merge' || inMerge || k === legs.length - 1 ? OUT : l.turn === 'left' ? IN : OUT) : ST + (way.s.median ?? 0) / 2;
  });
  // (a leg too short to draw is dropped: the corners round over it)
  const kept = legs.filter((l) => Math.hypot(l.pts[0][0] - l.pts[l.pts.length - 1][0], l.pts[0][1] - l.pts[l.pts.length - 1][1]) > 0.05);
  const pts = joinLegs(kept);
  return withHeights(makeRoute(pts), heightsOf(pts));
}
