/*
 * The films (docs/film-plan.md, docs/guide/film.md; DOM-free, tested in
 * tests/film.test.ts): a film is a run of shots, each a camera path through
 * keys (where it stands and what it looks at, seconds into the shot), with
 * its title cards, its fades to and from black, a hand-held shake and the
 * city's clock run slower or faster (slow motion). These are the rules only;
 * director.ts plays them over the 3D city (`?film=<id>`), and
 * scripts/film.mjs records one frame at a time to an MP4.
 *
 * Everything here is worked out from the film's own time, never the clock on
 * the wall, so the same second of a film is the same picture every time
 * (the recording seeks frame by frame however slow the renderer is).
 *
 * A shot can follow something that moves (Phase 2, the tracking shots): its
 * keys are then in that thing's own frame (ahead, up, to its right), riding
 * with it, or the camera stands in the world and only aims at it. What runs
 * on the city's clock (an aircraft, the monorail, a Sky Wheel capsule) is
 * found here from the clock, so it's the same every time; a car of the
 * traffic or a boat is found by the director as the shot starts (the one
 * nearest a spot) and followed from there.
 */
import { FLIGHTS, poseAt } from './airfield';
import { FLOOR as MONO_FLOOR, MONO, monoAt } from './monorail';
import { WHEEL, capsuleAt } from './wheel';

export type V3 = [number, number, number];
export type Ease = 'linear' | 'in' | 'out' | 'inOut';
/** The sky for a shot: the city's own presets (sky.ts) */
export type SkyTime = 'day' | 'sunset' | 'night';

/** Where the camera is at a moment in its shot */
export interface CamKey {
  /** Seconds into the shot */
  at: number;
  pos: V3;
  target: V3;
  /** The lens (vertical degrees); the shot's, else the film's */
  fov?: number;
  /** A tilt (degrees, a dutch angle): turned clockwise round the look */
  roll?: number;
  /**
   * The camera comes to rest on it and sets off again from rest (else it carries its speed on through). Two keys the
   * same that both stop: it holds still between them
   */
  stop?: boolean;
}

/** Something that moves, for a shot to follow */
export type Subject =
  /** An aircraft of the airport's timetable (airfield.ts `FLIGHTS`, by id) */
  | { kind: 'flight'; id: string }
  /** The Neon Mile's monorail train (monorail.ts) */
  | { kind: 'mono' }
  /** A capsule of the Sky Wheel (wheel.ts, 0 to its count less one) */
  | { kind: 'wheel'; capsule: number }
  /** A car of the traffic: the one nearest the spot when the shot starts (up on the raised highway's deck, or down) */
  | { kind: 'car'; near: [number, number]; deck?: boolean }
  /** A boat of the river's traffic, the one nearest the spot when the shot starts */
  | { kind: 'boat'; near: [number, number] };

/** Where a followed thing is: its middle at its floor, and its heading (three's: facing +x at 0, as the cars' yaw) */
export interface SubjectPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export interface Follow {
  subject: Subject;
  /**
   * 'ride': the keys' places and targets are in the thing's frame ([ahead, up, to its right]); 'aim': the camera's
   * places are in the world, its targets in the thing's frame
   */
  how: 'ride' | 'aim';
}

/** Words or the logo over the picture, for a while in a shot */
export interface Card {
  kind: 'logo' | 'title' | 'line';
  /** Fixed made-up copy (never the token, a price or a real brand) */
  text?: string;
  sub?: string;
  /** Seconds into the shot it shows from and to (it fades in and out inside them) */
  from: number;
  to: number;
  /** Where it sits */
  place?: 'centre' | 'low';
}

export interface Shot {
  id: string;
  name: string;
  /** Seconds */
  dur: number;
  /** At least one; the first at 0 and the last at `dur` (one key: a still camera) */
  keys: CamKey[];
  /** The whole shot's pace along its path (default: linear, moving all through, as a trailer's cuts do) */
  ease?: Ease;
  /** Hand-held shake, in metres */
  shake?: number;
  /** The city's clock against the film's (1 real time, 0.3 slow motion) */
  speed?: number;
  cards?: Card[];
  /** Seconds up from black at its start, and down to black at its end */
  fadeIn?: number;
  fadeOut?: number;
  /** Something that moves, followed */
  follow?: Follow;
  /** The wall clock (seconds) at its cut, so what runs on it is where the shot wants it (the film's clock needed) */
  clock?: number;
  /** Its own sky (else the film's night or day), and rain (else the film's), cut to at its start */
  time?: SkyTime;
  rain?: boolean;
}

export interface Film {
  id: string;
  name: string;
  night: boolean;
  /** Letterbox bars (wide-screen 2.39:1 inside the picture) */
  bars: boolean;
  /** The lens when a key gives none */
  fov: number;
  /** Rain all through (a shot can say otherwise) */
  rain?: boolean;
  /**
   * The wall clock (seconds, as `Date.now() / 1000`) when it starts. What runs on the wall clock so it's the same for
   * everyone (the aircraft, the monorail, the Sky Wheel, the swing bridge...) is then the same every time: the
   * director stands in for `Date.now()` while it plays. Without it the film takes the clock as it finds it (and no
   * shot may set one)
   */
  clock?: number;
  shots: Shot[];
}

/** How long cards take to fade in and out */
export const CARD_FADE = 0.4;
/** The frames a second a recording is made at, unless asked otherwise */
export const FILM_FPS = 30;
/** Wide-screen: the picture inside the letterbox bars, width to height */
export const WIDE = 2.39;

export const filmLength = (f: Film) => f.shots.reduce((s, x) => s + x.dur, 0);

/** The shot playing at `t` seconds into the film (the last at or past its end) */
export function shotAt(f: Film, t: number) {
  let start = 0;
  const tt = Math.max(0, t);
  for (let i = 0; i < f.shots.length; i++) {
    const shot = f.shots[i];
    if (tt < start + shot.dur || i === f.shots.length - 1) return { index: i, shot, start, local: Math.min(shot.dur, tt - start) };
    start += shot.dur;
  }
  throw new Error(`film ${f.id} has no shots`);
}

export function easeK(e: Ease | undefined, k: number) {
  const x = Math.min(1, Math.max(0, k));
  switch (e) {
    case 'in':
      return x * x;
    case 'out':
      return 1 - (1 - x) * (1 - x);
    case 'inOut':
      return x * x * (3 - 2 * x);
    default:
      return x;
  }
}

/**
 * A smooth path through values at times (a cubic Hermite with Catmull-Rom's slopes, for keys unevenly spaced in time):
 * it passes through every key, and its speed carries on through each one with no jolt
 */
function spline(times: number[], vals: number[], t: number, stops?: readonly (boolean | undefined)[]) {
  const n = times.length;
  if (n === 1 || t <= times[0]) return vals[0];
  if (t >= times[n - 1]) return vals[n - 1];
  let i = 0;
  while (i < n - 2 && t > times[i + 1]) i++;
  const slope = (j: number) => {
    // (at rest on a key that stops)
    if (stops?.[j]) return 0;
    const a = Math.max(0, j - 1);
    const b = Math.min(n - 1, j + 1);
    return (vals[b] - vals[a]) / (times[b] - times[a]);
  };
  const h = times[i + 1] - times[i];
  const s = (t - times[i]) / h;
  const s2 = s * s;
  const s3 = s2 * s;
  return (2 * s3 - 3 * s2 + 1) * vals[i] + (s3 - 2 * s2 + s) * h * slope(i) + (-2 * s3 + 3 * s2) * vals[i + 1] + (s3 - s2) * h * slope(i + 1);
}

/** A hand-held wobble: smooth, the same every time for the same shot and second, about ±1 at its biggest */
function wobble(seed: number, t: number) {
  return 0.5 * Math.sin(t * 7.3 + seed * 1.7) + 0.3 * Math.sin(t * 13.1 + seed * 4.1) + 0.2 * Math.sin(t * 3.1 + seed * 2.9);
}

export interface Cam {
  pos: V3;
  target: V3;
  fov: number;
  /** Tilt (degrees) */
  roll: number;
  index: number;
}

/** What runs on the city's clock, where it is at `clock` (null: a car or a boat, which only the director can find) */
export function scheduledPose(s: Subject, clock: number): SubjectPose | null {
  switch (s.kind) {
    case 'flight': {
      const flight = FLIGHTS.find((x) => x.id === s.id);
      if (!flight) return null;
      const p = poseAt(flight, clock);
      return { x: p.x, y: p.y, z: p.z, yaw: p.yaw };
    }
    case 'mono': {
      const m = monoAt(clock);
      return { x: m.x, y: MONO_FLOOR, z: MONO.z, yaw: m.dir > 0 ? 0 : Math.PI };
    }
    case 'wheel': {
      const [x, y] = capsuleAt(s.capsule, clock);
      return { x, y, z: WHEEL.z, yaw: 0 };
    }
    default:
      return null;
  }
}

/** Where a car or a boat stands in for itself when the director hasn't one (and in the tests): its spot, facing east */
export function standIn(s: Subject): SubjectPose | null {
  if (s.kind === 'car') return { x: s.near[0], y: s.deck ? DECK_STAND_IN : 0, z: s.near[1], yaw: 0 };
  if (s.kind === 'boat') return { x: s.near[0], y: 0, z: s.near[1], yaw: 0 };
  return null;
}
/** The raised highway's deck (viaduct.ts DECK_Y), for a car's stand-in */
const DECK_STAND_IN = 3.8;

/** A point in a followed thing's frame ([ahead, up, to its right]) in the world */
export function fromFrame(p: SubjectPose, o: V3): V3 {
  const fx = Math.cos(p.yaw);
  const fz = -Math.sin(p.yaw);
  return [p.x + fx * o[0] - fz * o[2], p.y + o[1], p.z + fz * o[0] + fx * o[2]];
}

/** Finds a car or a boat (the director's: the traffic's), for a shot by its index */
export type LivePose = (s: Subject, shot: number) => SubjectPose | null;

/** Where the camera is and what it looks at, `t` seconds into the film (`live`: where a followed car or boat is) */
export function cameraAt(f: Film, t: number, live?: LivePose): Cam {
  const { index, shot, local } = shotAt(f, t);
  const u = shot.dur > 0 ? easeK(shot.ease, local / shot.dur) * shot.dur : 0;
  const times = shot.keys.map((k) => k.at);
  const stops = shot.keys.some((k) => k.stop) ? shot.keys.map((k) => k.stop) : undefined;
  const along = (pick: (k: CamKey) => number) => spline(times, shot.keys.map(pick), u, stops);
  let pos: V3 = [along((k) => k.pos[0]), along((k) => k.pos[1]), along((k) => k.pos[2])];
  let target: V3 = [along((k) => k.target[0]), along((k) => k.target[1]), along((k) => k.target[2])];
  const fov = along((k) => k.fov ?? f.fov);
  const roll = along((k) => k.roll ?? 0);
  if (shot.follow) {
    const s = shot.follow.subject;
    const p = scheduledPose(s, cityClock(f, t)) ?? live?.(s, index) ?? standIn(s);
    if (p) {
      if (shot.follow.how === 'ride') pos = fromFrame(p, pos);
      target = fromFrame(p, target);
    }
  }
  if (shot.shake) {
    for (let a = 0; a < 3; a++) {
      const w = shot.shake * wobble(index * 3 + a, local);
      pos[a] += w;
      target[a] += w * 0.6;
    }
  }
  return { pos, target, fov, roll, index };
}

/** The sky `t` seconds into the film: the shot's own, else the film's */
export function skyAt(f: Film, t: number): { time: SkyTime; rain: boolean } {
  const { shot } = shotAt(f, t);
  return { time: shot.time ?? (f.night ? 'night' : 'day'), rain: shot.rain ?? f.rain ?? false };
}

/** The frame's time (seconds) `t` seconds into the film, from 0: each shot's time at its own speed, added up */
export function cityPace(f: Film, t: number) {
  const { index, local } = shotAt(f, t);
  let c = 0;
  for (let i = 0; i < index; i++) c += f.shots[i].dur * (f.shots[i].speed ?? 1);
  return c + local * (f.shots[index].speed ?? 1);
}

/**
 * The wall clock (seconds) `t` seconds into the film: the film's clock to start with (else 0), each shot's time at its
 * own speed added on, and set again at a shot's cut where it says
 */
export function cityClock(f: Film, t: number) {
  const { index, local } = shotAt(f, t);
  let c = f.clock ?? 0;
  for (let i = 0; i <= index; i++) {
    const s = f.shots[i];
    if (s.clock !== undefined) c = s.clock;
    c += (i < index ? s.dur : local) * (s.speed ?? 1);
  }
  return c;
}

/** The cards showing `t` seconds into the film, each with how far it has faded in (0-1) */
export function cardsAt(f: Film, t: number) {
  const { shot, local } = shotAt(f, t);
  const out: { card: Card; alpha: number }[] = [];
  for (const card of shot.cards ?? []) {
    if (local < card.from || local > card.to) continue;
    const fade = Math.min(CARD_FADE, (card.to - card.from) / 2);
    out.push({ card, alpha: Math.min(1, (local - card.from) / fade, (card.to - local) / fade) });
  }
  return out;
}

/** How black the picture is `t` seconds into the film (its shots' fades) */
export function blackAt(f: Film, t: number) {
  const { shot, local } = shotAt(f, t);
  let b = 0;
  if (shot.fadeIn) b = Math.max(b, 1 - local / shot.fadeIn);
  if (shot.fadeOut) b = Math.max(b, 1 - (shot.dur - local) / shot.fadeOut);
  return Math.min(1, Math.max(0, b));
}

/** The frames a recording of the film at `fps` has */
export const frameCount = (f: Film, fps = FILM_FPS) => Math.ceil(filmLength(f) * fps - 1e-6);

/** What's wrong with a film (empty: nothing), for the tests and the director before it plays */
export function filmProblems(f: Film): string[] {
  const p: string[] = [];
  if (!f.shots.length) p.push(`${f.id}: no shots`);
  if (f.fov < 15 || f.fov > 90) p.push(`${f.id}: its lens ${f.fov}`);
  const ids = new Set<string>();
  for (const s of f.shots) {
    const at = `${f.id}/${s.id}`;
    if (ids.has(s.id)) p.push(`${at}: the id twice`);
    ids.add(s.id);
    if (!(s.dur > 0)) p.push(`${at}: no length`);
    if (!s.keys.length) p.push(`${at}: no keys`);
    else {
      if (s.keys[0].at !== 0) p.push(`${at}: the first key isn't at 0`);
      if (s.keys.length > 1 && s.keys[s.keys.length - 1].at !== s.dur) p.push(`${at}: the last key isn't at its end`);
      for (let i = 1; i < s.keys.length; i++) if (!(s.keys[i].at > s.keys[i - 1].at)) p.push(`${at}: keys out of order at ${i}`);
      for (const k of s.keys) {
        if ([...k.pos, ...k.target].some((v) => !Number.isFinite(v))) p.push(`${at}: a key not a number`);
        if (k.fov !== undefined && (k.fov < 15 || k.fov > 90)) p.push(`${at}: a lens of ${k.fov}`);
        if (k.roll !== undefined && !(Math.abs(k.roll) <= 90)) p.push(`${at}: a tilt of ${k.roll}`);
        if (Math.hypot(k.pos[0] - k.target[0], k.pos[1] - k.target[1], k.pos[2] - k.target[2]) < 0.5) p.push(`${at}: looking at itself`);
      }
    }
    if (s.speed !== undefined && !(s.speed > 0 && s.speed <= 2)) p.push(`${at}: a speed of ${s.speed}`);
    if (s.clock !== undefined && f.clock === undefined) p.push(`${at}: sets the clock in a film without one`);
    if (s.follow?.subject.kind === 'flight' && !FLIGHTS.some((x) => s.follow?.subject.kind === 'flight' && x.id === s.follow.subject.id)) p.push(`${at}: no such flight`);
    if (s.follow?.subject.kind === 'wheel' && !(s.follow.subject.capsule >= 0 && s.follow.subject.capsule < WHEEL.capsules)) p.push(`${at}: no such capsule`);
    if ((s.fadeIn ?? 0) + (s.fadeOut ?? 0) > s.dur) p.push(`${at}: fades longer than it`);
    for (const c of s.cards ?? []) {
      if (!(c.from >= 0 && c.to <= s.dur && c.to > c.from)) p.push(`${at}: a card outside it`);
      if (c.kind !== 'logo' && !c.text) p.push(`${at}: a card with no words`);
    }
  }
  return p;
}
