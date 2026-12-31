/*
 * The trailer's music (the owner's pick of 2026-12-27: the city's own), worked out from its cuts: its track building
 * under the city, the range and the race, its last chord landing on the cut to the caravan and ringing off into the
 * quiet; Tallow Row's tune from the first of its lamps; and the track back for the fight, getting going on the cut into
 * the ring, its last chord on the end's title. DOM-free, tested in tests/filmscore.test.ts; made and laid under the
 * picture by the recorder (scripts/film.mjs), never fetched by the site.
 */
import { filmLength, type Film } from './film';
import { play, type Played } from '../music/synth';
import { RING, scoreOf, shapeOf, trackOf, type Score } from '../music/tracks';

export interface FilmPart {
  track: string;
  /** Its whole length, and where in it it starts (s) */
  secs: number;
  skip: number;
  /** When it's heard in the film, and how long it takes to come up and go down (s) */
  from: number;
  to: number;
  fadeIn: number;
  fadeOut: number;
  gain: number;
}

const MAIN = 'seven';
const ROW = 'lamplight';
/** When a film's shot cuts in (null: it has none of that name) */
const start = (f: Film, shot: string) => {
  const i = f.shots.findIndex((s) => s.id === shot);
  return i < 0 ? null : f.shots.slice(0, i).reduce((t, s) => t + s.dur, 0);
};
const written = (track: string, secs: number): Score => scoreOf(trackOf(track)!, secs);
/** How far into it a track first gets going */
export function goingAt(s: Score): number {
  const bar = s.beat * 4;
  return shapeOf(Math.round(s.end / bar)).findIndex((l) => l > 1) * bar;
}

/** A film's music: the trailer's and its phone cut's (any other has none of its own yet) */
export function filmScore(f: Film): FilmPart[] {
  const [way, row, club, bell] = ['way', 'row', 'club', 'bell'].map((id) => start(f, id));
  if (way === null || row === null || club === null || bell === null) return [];
  const len = filmLength(f);
  // (made long enough that what's cut off its front puts its getting going on the bell)
  let secs = len - club;
  for (let i = 0; i < 8; i++) secs = len - club + Math.max(0, goingAt(written(MAIN, secs)) - (bell - club));
  const skip = secs - (len - club);
  return [
    { track: MAIN, secs: way + RING, skip: 0, from: 0, to: way + RING, fadeIn: 0, fadeOut: 0.4, gain: 1 },
    { track: ROW, secs: 10, skip: 0, from: row, to: club + 0.5, fadeIn: 0.05, fadeOut: 0.7, gain: 0.6 },
    { track: MAIN, secs, skip, from: club, to: len, fadeIn: skip > 0 ? 0.08 : 0, fadeOut: 0, gain: 1 },
  ];
}

/** All of it played and laid together over the film from `from` to `to` (the recorder's; null: it has no music) */
export function filmMusic(f: Film, from = 0, to = filmLength(f), rate = 44100): Played | null {
  const parts = filmScore(f);
  if (!parts.length) return null;
  const n = Math.round((to - from) * rate);
  const [l, r] = [new Float32Array(n), new Float32Array(n)];
  for (const p of parts) {
    const s = written(p.track, p.secs);
    const g = play(s.notes, s.secs, s.beat, rate);
    let got = g.next();
    while (!got.done) got = g.next();
    const made = got.value;
    for (let i = Math.max(0, Math.round((p.from - from) * rate)); i < Math.min(n, (p.to - from) * rate); i++) {
      const t = i / rate + from;
      const j = Math.round((t - p.from + p.skip) * rate);
      if (j >= made.l.length) break;
      const k = p.gain * Math.min(1, p.fadeIn ? (t - p.from) / p.fadeIn : 1, p.fadeOut ? (p.to - t) / p.fadeOut : 1);
      l[i] += made.l[j] * k;
      r[i] += made.r[j] * k;
    }
  }
  return { rate, l, r };
}
