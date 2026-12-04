/*
 * Darts in the Emporium's darts lounge (docs/emporium-plan.md Phase 8, the owner's calls, 2026-12-03: played in 3D at
 * the oche on the west tower's T5-6, the camera behind Degen facing a real board, a sight that drifts, thrown when it's
 * on; **501 against the house, finished on a double, and round the clock**, 1 to 20 and then the bull, against the
 * clock). DOM-free, its randomness the seed's only (`arcadeRng`, kept on the state), tested in
 * tests/arcade-darts.test.ts; drawn in 3D at the board and run by the arcade's frame (`ArcadeRules`, so `w` and `h`
 * are 1: there's no field of pixels).
 *
 * - **The board** is in its own units: x right, y up, its middle at 0 and the double ring's outer edge at radius 1
 *   (`RINGS`, a real board's over its 170 mm). `scoreAt()` reads a point, `aimFor()` gives the point to aim at for a
 *   target. The segments run clockwise from 20 at the top (`SEGMENTS`).
 * - **The sight** (`State.sight`) is where the dart goes: where you steer it (`State.aim`, on the four directions at
 *   `STEER`) plus a seeded wobble (a few slow sines, `WOBBLE`), kept within `REACH` of the middle. The button
 *   throws: the dart flies for `FLIGHT` and lands at the sight with a little scatter (`SCATTER`), and scores when it
 *   lands. Not thrown in `AIM_LIMIT` it's thrown where the sight is, so a game always ends.
 * - **501** (`rules501`): you and the house's player each from `START`, visits of three darts, you first. A visit's
 *   points come off; under 0, 1 left, or 0 on anything but a double (the inner bull's a double) is a bust: the score
 *   goes back to where the visit started and the turn passes. 0 on a double wins. The house aims as `checkout()` says
 *   (treble 20 till it's in reach of a finish, then a double), its sight drifting to the target and settling as it
 *   throws, a dart every `HOUSE.gap`, with more scatter than yours (`HOUSE.scatter`): a fair player, beaten with care.
 *   After `VISITS` each the fewer left wins (level is a draw).
 * - **Round the clock** (`rulesClock`): you alone against `TIME`, the targets 1 to 20 in turn and then the bull
 *   (`CLOCK`); any part of the target's segment counts. The clock stops while the darts are pulled between visits.
 * - Between visits a pause (`PAUSE`) so the darts are seen; the game's over `END` after it's decided.
 */
import { arcadeRng, type ArcadeInput, type ArcadeRules } from './arcade';

/** The board's rings over the double's outer edge (a real board's, in mm over 170) */
export const RINGS = {
  innerBull: 6.35 / 170,
  outerBull: 15.9 / 170,
  trebleIn: 99 / 170,
  trebleOut: 107 / 170,
  doubleIn: 162 / 170,
  doubleOut: 1,
} as const;
/** The segments' numbers clockwise from the top */
export const SEGMENTS: readonly number[] = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];

/** How fast you steer the sight (board units a second), and how far from the middle it may go */
export const STEER = 0.9;
export const REACH = 1.15;
/** The sight's wobble: how far it strays at most on each axis (board units, the seed's within this), its sines' periods (seconds) */
export const WOBBLE = { min: 0.08, max: 0.12, periods: [0.8, 2.5] as [number, number] };
/** Seconds a dart's in the air */
export const FLIGHT = 0.25;
/** Your throw's scatter about the sight (board units, a normal's σ) */
export const SCATTER = 0.03;
/** Seconds to throw before the dart goes where the sight is */
export const AIM_LIMIT = 15;
/** The house's player: its scatter, and the seconds between its darts */
export const HOUSE = { scatter: 0.065, gap: 0.9 };
/** Seconds between visits (the darts seen, then pulled), and from the game's end to the run's */
export const PAUSE = 1.1;
export const END = 1.2;
/** 501's start, and the visits each before the fewer left wins */
export const START = 501;
export const VISITS = 30;
/** Round the clock: its seconds, and its targets in order (25 the bull) */
export const TIME = 90;
export const CLOCK: readonly number[] = [...Array.from({ length: 20 }, (_, i) => i + 1), 25];

export type Who = 'you' | 'house';
export type Phase = 'aim' | 'flying' | 'house' | 'pause' | 'done';
/** What a point on the board scores */
export interface Hit {
  /** The segment's number, 25 the bull, 0 off the board */
  n: number;
  /** Single, double, treble; 0 off the board (the inner bull a double, the outer a single) */
  mult: 0 | 1 | 2 | 3;
  points: number;
  bull: 'inner' | 'outer' | null;
}
export interface Dart {
  x: number;
  y: number;
  by: Who;
  /** When it landed (`State.t`) */
  at: number;
}
interface Wave {
  a: number;
  w: number;
  p: number;
}
export interface State {
  game: '501' | 'clock';
  rng: () => number;
  /** The clock since the start (it runs on after the end) */
  t: number;
  phase: Phase;
  /** Whose visit (round the clock: always yours) */
  turn: Who;
  /** Where the dart would go now: the thrower's aim plus the wobble */
  sight: { x: number; y: number };
  /** Where you've steered (the sight's middle on your turn) */
  aim: { x: number; y: number };
  /** The darts in the board this visit */
  darts: Dart[];
  /** A dart in the air (f 0 to 1 over `FLIGHT`; it scores when it lands) */
  flying: { from: Who; x: number; y: number; f: number } | null;
  /** The line the UI shows */
  hud: string;
  /** 501: who won (null while playing, or level at the cap) */
  winner: Who | null;
  /** 501: the scores left */
  left: { you: number; house: number };
  /** Darts thrown, and visits finished */
  thrown: { you: number; house: number };
  visits: { you: number; house: number };
  /** This visit: its score when it started, darts landed, its points, whether it's bust */
  visit: { start: number; darts: number; points: number; bust: boolean };
  /** The last dart's score (null none yet) */
  hit: Hit | null;
  /** Seconds aimed at this dart (thrown at `AIM_LIMIT`) */
  aimT: number;
  /** Seconds left of the pause between visits */
  pauseT: number;
  /** The house's sight's middle, the target it's going for, and the seconds since its last dart */
  houseAim: { x: number; y: number };
  houseTarget: { n: number; mult: 1 | 2 | 3 };
  houseT: number;
  /** Round the clock: the target (25 the bull), targets hit, seconds left, whether the bull was hit */
  target: number;
  hits: number;
  time: number;
  finished: boolean;
  /** When it was decided */
  endT: number;
  /** The wobble's sines, across and up */
  wob: [Wave[], Wave[]];
}

const TAU = Math.PI * 2;
const SEG = TAU / 20;

/** What a point on the board scores */
export function scoreAt(x: number, y: number): Hit {
  const r = Math.hypot(x, y);
  if (!(r <= RINGS.doubleOut)) return { n: 0, mult: 0, points: 0, bull: null };
  if (r <= RINGS.innerBull) return { n: 25, mult: 2, points: 50, bull: 'inner' };
  if (r <= RINGS.outerBull) return { n: 25, mult: 1, points: 25, bull: 'outer' };
  // (clockwise from the top: the angle from +y towards +x)
  const a = (Math.atan2(x, y) + SEG / 2 + TAU) % TAU;
  const n = SEGMENTS[Math.floor(a / SEG) % 20];
  const mult = r >= RINGS.doubleIn ? 2 : r >= RINGS.trebleIn && r <= RINGS.trebleOut ? 3 : 1;
  return { n, mult, points: n * mult, bull: null };
}

/** The point to aim at for a target: a segment's middle across its treble, double or (outer) single; the bull's centre */
export function aimFor(n: number, mult: number): { x: number; y: number } {
  const i = SEGMENTS.indexOf(n);
  if (n === 25 || i < 0) return { x: 0, y: 0 };
  const r = mult === 3 ? (RINGS.trebleIn + RINGS.trebleOut) / 2 : mult === 2 ? (RINGS.doubleIn + RINGS.doubleOut) / 2 : (RINGS.trebleOut + RINGS.doubleIn) / 2;
  const a = i * SEG;
  return { x: r * Math.sin(a), y: r * Math.cos(a) };
}

/**
 * The house's target for a dart with `left` to go: an even 40 or under its double, 50 the bull; an odd 40 or under a
 * single to leave a double; 41 to 60 the single that leaves double 20; to 100 a treble that leaves an even 40 or
 * under (or else 41 to 60); more, treble 20
 */
export function checkout(left: number): { n: number; mult: 1 | 2 | 3 } {
  if (left === 50) return { n: 25, mult: 2 };
  if (left <= 40) {
    if (left % 2 === 0) return { n: left / 2, mult: 2 };
    return { n: left > 32 ? left - 32 : left > 16 ? left - 16 : 1, mult: 1 };
  }
  if (left <= 60) return { n: left - 40, mult: 1 };
  if (left <= 100) {
    for (let t = 20; t >= 1; t--) {
      const rem = left - 3 * t;
      if (rem >= 2 && rem <= 40 && rem % 2 === 0) return { n: t, mult: 3 };
    }
    // (none: a treble that leaves a single and a double)
    for (let t = 20; t >= 1; t--) if (left - 3 * t > 40 && left - 3 * t <= 60) return { n: t, mult: 3 };
    return { n: 20, mult: 1 };
  }
  return { n: 20, mult: 3 };
}

/** A normal sample (Box-Muller) */
const gauss = (rng: () => number) => Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(TAU * rng());

function create(game: '501' | 'clock', seed: number): State {
  const rng = arcadeRng(seed);
  // (the wobble: three sines an axis, together straying at most the seed's size within `WOBBLE`)
  const size = WOBBLE.min + (WOBBLE.max - WOBBLE.min) * rng();
  const [p0, p1] = WOBBLE.periods;
  const axis = () => [0.5, 0.3, 0.2].map((share) => ({ a: size * share, w: TAU / (p0 + (p1 - p0) * rng()), p: rng() * TAU }));
  const s: State = {
    game,
    rng,
    t: 0,
    phase: 'aim',
    turn: 'you',
    sight: { x: 0, y: 0 },
    aim: { x: 0, y: 0 },
    darts: [],
    flying: null,
    hud: '',
    winner: null,
    left: { you: START, house: START },
    thrown: { you: 0, house: 0 },
    visits: { you: 0, house: 0 },
    visit: { start: START, darts: 0, points: 0, bust: false },
    hit: null,
    aimT: 0,
    pauseT: 0,
    houseAim: { x: 0, y: 0 },
    houseTarget: checkout(START),
    houseT: 0,
    target: CLOCK[0],
    hits: 0,
    time: TIME,
    finished: false,
    endT: 0,
    wob: [axis(), axis()],
  };
  sightOf(s);
  s.hud = hudOf(s);
  return s;
}

/** The wobble now, across and up */
export function wobble(s: State, t = s.t): { x: number; y: number } {
  const sum = (ws: Wave[]) => ws.reduce((v, q) => v + q.a * Math.sin(q.w * t + q.p), 0);
  return { x: sum(s.wob[0]), y: sum(s.wob[1]) };
}
const within = (p: { x: number; y: number }, r: number) => {
  const d = Math.hypot(p.x, p.y);
  if (d > r) (p.x *= r / d), (p.y *= r / d);
};
/** The sight: the thrower's aim and the wobble (the house's settling to nothing as it throws) */
function sightOf(s: State) {
  const w = wobble(s);
  const house = s.turn === 'house';
  const k = house ? (s.phase === 'house' ? Math.max(0, Math.sin(Math.PI * Math.min(1, s.houseT / HOUSE.gap))) : 0) : 1;
  const c = house ? s.houseAim : s.aim;
  s.sight = { x: c.x + w.x * k, y: c.y + w.y * k };
  within(s.sight, REACH);
}

function clockText(sec: number) {
  const n = Math.ceil(sec);
  return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
}
function hudOf(s: State): string {
  if (s.game === 'clock') {
    if (s.phase === 'done') return s.finished ? 'Round done' : 'Time up';
    return `Next: ${s.target === 25 ? 'Bull' : s.target} · ${clockText(s.time)}`;
  }
  if (s.phase === 'done') return s.winner === 'you' ? 'You win' : s.winner === 'house' ? 'House wins' : 'Level';
  if (s.phase === 'pause') return s.visit.bust ? 'Bust' : `${s.turn === 'you' ? 'You' : 'House'} scored ${s.visit.points}`;
  if (s.turn === 'house') return 'House to throw';
  return `You ${s.left.you} · House ${s.left.house} · dart ${Math.min(3, s.visit.darts + 1)}`;
}

function decide(s: State) {
  s.phase = 'done';
  s.endT = s.t;
  s.flying = null;
}
function throwDart(s: State, who: Who) {
  const sd = who === 'you' ? SCATTER : HOUSE.scatter;
  s.flying = { from: who, x: s.sight.x + gauss(s.rng) * sd, y: s.sight.y + gauss(s.rng) * sd, f: 0 };
  s.thrown[who]++;
  s.phase = 'flying';
  s.aimT = 0;
}
/** The house's next dart: its target by what it has left */
function houseNext(s: State) {
  s.houseTarget = checkout(s.left.house);
  s.houseT = 0;
  s.phase = 'house';
}
function endVisit(s: State) {
  const who = s.turn;
  s.visits[who]++;
  // (501's cap: after the house's last visit, the fewer left wins)
  if (s.game === '501' && who === 'house' && s.visits.house >= VISITS) {
    s.winner = s.left.you < s.left.house ? 'you' : s.left.house < s.left.you ? 'house' : null;
    return decide(s);
  }
  s.phase = 'pause';
  s.pauseT = PAUSE;
}
function nextVisit(s: State) {
  s.darts = [];
  const who: Who = s.game === '501' && s.turn === 'you' ? 'house' : 'you';
  s.turn = who;
  s.visit = { start: s.left[who], darts: 0, points: 0, bust: false };
  s.aimT = 0;
  if (who === 'house') houseNext(s);
  else s.phase = 'aim';
}

function land(s: State) {
  const f = s.flying!;
  s.flying = null;
  s.darts.push({ x: f.x, y: f.y, by: f.from, at: s.t });
  const h = scoreAt(f.x, f.y);
  s.hit = h;
  s.visit.darts++;
  if (s.game === 'clock') {
    if (h.mult > 0 && h.n === s.target) {
      s.hits++;
      if (s.target === 25) {
        s.finished = true;
        return decide(s);
      }
      s.target = CLOCK[CLOCK.indexOf(s.target) + 1];
    }
    if (s.time <= 0) return decide(s);
    if (s.visit.darts >= 3) return endVisit(s);
    s.phase = 'aim';
    return;
  }
  const who = f.from;
  const after = s.left[who] - h.points;
  if (after < 0 || after === 1 || (after === 0 && h.mult !== 2)) {
    s.left[who] = s.visit.start;
    s.visit.bust = true;
    return endVisit(s);
  }
  s.left[who] = after;
  s.visit.points += h.points;
  if (after === 0) {
    s.visits[who]++;
    s.winner = who;
    return decide(s);
  }
  if (s.visit.darts >= 3) return endVisit(s);
  if (who === 'house') houseNext(s);
  else s.phase = 'aim';
}

function step(s: State, input: ArcadeInput, dt: number) {
  if (!(dt > 0)) return;
  dt = Math.min(dt, 0.05);
  // (the clock runs on once it's decided, so the run ends a moment after)
  s.t += dt;
  if (s.phase === 'done') return;
  // Your steering, on your turn
  if (s.turn === 'you') {
    const kx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const ky = (input.up ? 1 : 0) - (input.down ? 1 : 0);
    const kd = Math.hypot(kx, ky) || 1;
    s.aim.x += (kx / kd) * STEER * dt;
    s.aim.y += (ky / kd) * STEER * dt;
    within(s.aim, REACH);
  }
  // Round the clock's clock, stopped while the darts are pulled
  if (s.game === 'clock' && s.phase !== 'pause') s.time = Math.max(0, s.time - dt);
  switch (s.phase) {
    case 'aim':
      sightOf(s);
      if (s.game === 'clock' && s.time <= 0) {
        decide(s);
        break;
      }
      s.aimT += dt;
      if (input.pressed || s.aimT >= AIM_LIMIT) throwDart(s, 'you');
      break;
    case 'house': {
      // (its sight eases to its target, wobbling, and settles as it throws)
      s.houseT += dt;
      const to = aimFor(s.houseTarget.n, s.houseTarget.mult);
      const k = Math.min(1, dt * 6);
      s.houseAim.x += (to.x - s.houseAim.x) * k;
      s.houseAim.y += (to.y - s.houseAim.y) * k;
      sightOf(s);
      if (s.houseT >= HOUSE.gap) throwDart(s, 'house');
      break;
    }
    case 'flying':
      s.flying!.f = Math.min(1, s.flying!.f + dt / FLIGHT);
      if (s.flying!.f >= 1) land(s);
      sightOf(s);
      break;
    case 'pause':
      s.pauseT -= dt;
      if (s.pauseT <= 0) nextVisit(s);
      sightOf(s);
      break;
  }
  s.hud = hudOf(s);
}

/** 501 against the house: a win 10000 and 100 for each of 60 darts you didn't need; a loss 10 a point you scored */
export const rules501: ArcadeRules<State> = {
  w: 1,
  h: 1,
  create: (seed) => create('501', seed),
  step,
  score: (s) => (s.winner === 'you' ? 10000 + 100 * Math.max(0, 60 - s.thrown.you) : (START - s.left.you) * 10),
  over: (s) => s.phase === 'done' && s.t - s.endT >= END,
};

/** Round the clock: 400 a target hit; finished, 2000 more and 50 a whole second left */
export const rulesClock: ArcadeRules<State> = {
  w: 1,
  h: 1,
  create: (seed) => create('clock', seed),
  step,
  score: (s) => 400 * s.hits + (s.finished ? 2000 + 50 * Math.floor(s.time) : 0),
  over: (s) => s.phase === 'done' && s.t - s.endT >= END,
};
