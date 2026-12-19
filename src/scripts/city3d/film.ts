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
 */

export type V3 = [number, number, number];
export type Ease = 'linear' | 'in' | 'out' | 'inOut';

/** Where the camera is at a moment in its shot */
export interface CamKey {
  /** Seconds into the shot */
  at: number;
  pos: V3;
  target: V3;
  /** The lens (vertical degrees); the shot's, else the film's */
  fov?: number;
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
}

export interface Film {
  id: string;
  name: string;
  night: boolean;
  /** Letterbox bars (wide-screen 2.39:1 inside the picture) */
  bars: boolean;
  /** The lens when a key gives none */
  fov: number;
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
function spline(times: number[], vals: number[], t: number) {
  const n = times.length;
  if (n === 1 || t <= times[0]) return vals[0];
  if (t >= times[n - 1]) return vals[n - 1];
  let i = 0;
  while (i < n - 2 && t > times[i + 1]) i++;
  const slope = (j: number) => {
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
  index: number;
}

/** Where the camera is and what it looks at, `t` seconds into the film */
export function cameraAt(f: Film, t: number): Cam {
  const { index, shot, local } = shotAt(f, t);
  const u = shot.dur > 0 ? easeK(shot.ease, local / shot.dur) * shot.dur : 0;
  const times = shot.keys.map((k) => k.at);
  const along = (pick: (k: CamKey) => number) => spline(times, shot.keys.map(pick), u);
  const pos: V3 = [along((k) => k.pos[0]), along((k) => k.pos[1]), along((k) => k.pos[2])];
  const target: V3 = [along((k) => k.target[0]), along((k) => k.target[1]), along((k) => k.target[2])];
  const fov = along((k) => k.fov ?? f.fov);
  if (shot.shake) {
    for (let a = 0; a < 3; a++) {
      const w = shot.shake * wobble(index * 3 + a, local);
      pos[a] += w;
      target[a] += w * 0.6;
    }
  }
  return { pos, target, fov, index };
}

/** The city's clock (seconds) `t` seconds into the film: each shot's time at its own speed, added up */
export function cityClock(f: Film, t: number) {
  const { index, local } = shotAt(f, t);
  let c = 0;
  for (let i = 0; i < index; i++) c += f.shots[i].dur * (f.shots[i].speed ?? 1);
  return c + local * (f.shots[index].speed ?? 1);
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
        if (Math.hypot(k.pos[0] - k.target[0], k.pos[1] - k.target[1], k.pos[2] - k.target[2]) < 0.5) p.push(`${at}: looking at itself`);
      }
    }
    if (s.speed !== undefined && !(s.speed > 0 && s.speed <= 2)) p.push(`${at}: a speed of ${s.speed}`);
    if ((s.fadeIn ?? 0) + (s.fadeOut ?? 0) > s.dur) p.push(`${at}: fades longer than it`);
    for (const c of s.cards ?? []) {
      if (!(c.from >= 0 && c.to <= s.dur && c.to > c.from)) p.push(`${at}: a card outside it`);
      if (c.kind !== 'logo' && !c.text) p.push(`${at}: a card with no words`);
    }
  }
  return p;
}
