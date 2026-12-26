/*
 * The video editor's cut (docs/editor-plan.md): its channels, the clips on them and every change made to them. All
 * times are whole frames at `FPS`, so clips meet exactly. Each change gives a new cut and leaves the old one be (undo
 * is keeping them). DOM-free, tested in tests/cut.test.ts.
 *
 * - **Channels** are in the order they're listed: the video channels first, the top one in front, then sound's.
 * - **Clips never overlap** on a channel: one dropped on another pushes the rest along (`put`), only as far as needed.
 * - **Joins** (Phases 2 and 3): a crossfade, a dip or an action join sits across the cut between two clips that touch, half of it each side,
 *   and moves nothing: the clips run on into each other's frames where their files have more, else hold their last.
 */
import { cleanLook, moveIn, washIn, type Look, type Move } from './effects';
import { cleanTitle, newTitle, type Title } from './title';

export const FPS = 30;
/** The longest a cut can be (frames): ten minutes */
export const MAX_LEN = 10 * 60 * FPS;
/** The most channels of a kind, and clips in all */
export const MAX_CHANNELS = 6;
export const MAX_CLIPS = 400;
/** How long a picture is when it's put in */
export const STILL = 4 * FPS;
/** How long a title is when it's put in, and its fades */
export const TITLE_LEN = 3 * FPS;
const TITLE_FADE = 10;
/** The longest a fade or a join is, a join's shortest (no flash is quicker), and how long one is to begin with */
export const FADE_MAX = 5 * FPS;
export const JOIN = { min: 8, max: 3 * FPS } as const;
/** The nearest two flashes or dips can be (frames): no more than three flashes in a second */
export const DIP_GAP = FPS / 3;
/** Music that drops under other sound: to what level, how long going down and coming back, and the gap it stays down over */
export const DUCK = { to: 0.25, ramp: 12, gap: FPS } as const;
/** The loudest a clip or a channel goes (1: as it was made) */
export const MAX_VOL = 2;

export const SHAPES = { '16:9': [16, 9], '9:16': [9, 16], '1:1': [1, 1] } as const;
export type Shape = keyof typeof SHAPES;
export type Kind = 'video' | 'audio';
export type MediaKind = 'video' | 'image' | 'audio';
export type Fit = 'whole' | 'fill';
/** Each join's name, how long one is to begin with (frames), whether both clips are on right through it (else it's cut in the middle), and whether it flashes */
export const JOINS = {
  cross: { name: 'Crossfade', first: 20, both: true, flash: false },
  black: { name: 'Dip to black', first: 20, both: false, flash: true },
  white: { name: 'Dip to white', first: 20, both: false, flash: true },
  slide: { name: 'Slide', first: 16, both: true, flash: false },
  whip: { name: 'Whip pan', first: 14, both: true, flash: false },
  zoom: { name: 'Zoom punch', first: 14, both: false, flash: false },
  flash: { name: 'Flash', first: 12, both: false, flash: true },
  glitch: { name: 'Glitch', first: 14, both: false, flash: false },
} as const;
export type JoinKind = keyof typeof JOINS;

/** A file put in: what it is and how long (frames; a picture has none) */
export interface Media {
  id: string;
  name: string;
  kind: MediaKind;
  len: number;
  w: number;
  h: number;
  /** Has it sound (a video may have none)? */
  sound: boolean;
  /** The city's own music only: how long its beat is (s), known from how it's written, so never listened for */
  beat?: number;
}
export interface Channel {
  id: string;
  kind: Kind;
  vol: number;
  /** Its sound off; its picture hidden */
  mute: boolean;
  hide: boolean;
  /** It drops under any other channel's sound */
  duck: boolean;
}
export interface Clip {
  id: string;
  ch: string;
  /** Its file ('' for a title) */
  media: string;
  /** Where it starts on the timeline, where in its file, and how long (frames) */
  at: number;
  from: number;
  len: number;
  vol: number;
  /** Its own sound off (a video's, once it's split off) */
  mute: boolean;
  fit: Fit;
  /** Faded in at its start and out at its end (frames): its picture over what's behind, its sound from nothing */
  fadeIn: number;
  fadeOut: number;
  /** How it meets the clip right before it (nothing, when none touches it) */
  join: { kind: JoinKind; len: number } | null;
  title: Title | null;
  /** How its picture's coloured and treated (null: as it is) */
  look: Look | null;
  /** Its music's beats are marked, and snapped to */
  beats: boolean;
}
export interface Cut {
  v: 1;
  name: string;
  shape: Shape;
  media: Media[];
  channels: Channel[];
  clips: Clip[];
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const whole = (v: unknown, lo: number, hi: number, or: number) => (typeof v === 'number' && Number.isFinite(v) ? clamp(Math.round(v), lo, hi) : or);
const byAt = (a: Clip, b: Clip) => a.at - b.at;
export const end = (c: Clip) => c.at + c.len;

/** An id not used yet: the first free number after `prefix` */
function freeId(prefix: string, used: readonly { id: string }[]): string {
  const ids = new Set(used.map((u) => u.id));
  let n = 1;
  while (ids.has(prefix + n)) n++;
  return prefix + n;
}

export const newChannel = (id: string, kind: Kind): Channel => ({ id, kind, vol: 1, mute: false, hide: false, duck: false });
/** A new cut: two video channels and two of sound */
export const newCut = (name = 'My cut'): Cut => ({
  v: 1,
  name,
  shape: '16:9',
  media: [],
  channels: [newChannel('v2', 'video'), newChannel('v1', 'video'), newChannel('a1', 'audio'), newChannel('a2', 'audio')],
  clips: [],
});

export const mediaOf = (cut: Cut, id: string) => cut.media.find((m) => m.id === id);
export const channelOf = (cut: Cut, id: string) => cut.channels.find((c) => c.id === id);
/** How many frames there are to a clip's file (a picture or a title has no end) */
const framesIn = (cut: Cut, c: Clip) => {
  const m = mediaOf(cut, c.media);
  return c.title || m?.kind === 'image' ? Infinity : (m?.len ?? 0);
};
/** What a clip's called */
export const nameOf = (cut: Cut, c: Clip) => (c.title ? (c.title.look === 'logo' ? 'Logo' : c.title.text.trim().split('\n')[0] || 'Title') : (mediaOf(cut, c.media)?.name ?? ''));
export const clipOf = (cut: Cut, id: string) => cut.clips.find((c) => c.id === id);
/** A channel's clips, in order */
export const clipsOn = (cut: Cut, ch: string) => cut.clips.filter((c) => c.ch === ch).sort(byAt);
/** How long the cut is (frames) */
export const lengthOf = (cut: Cut) => cut.clips.reduce((n, c) => Math.max(n, end(c)), 0);
/** Where its pictures and titles end (frames): how long music for it has to be */
export const picturesEnd = (cut: Cut) => cut.clips.reduce((n, c) => (channelOf(cut, c.ch)?.kind === 'video' ? Math.max(n, end(c)) : n), 0);
/** Where a file can go: sound (and a video's sound on its own) on a sound channel, pictures on a video one */
export const fits = (m: Media, kind: Kind) => (kind === 'video' ? m.kind !== 'audio' : m.kind !== 'image' && m.sound);
/** Where a clip can go */
const goes = (cut: Cut, c: Clip, kind: Kind) => {
  const m = mediaOf(cut, c.media);
  return c.title ? kind === 'video' : !!m && fits(m, kind);
};
/** A channel's name on the screen: V1 the back one, A1 the first of sound's */
export function channelName(cut: Cut, id: string): string {
  const ch = channelOf(cut, id);
  if (!ch) return '';
  const same = cut.channels.filter((c) => c.kind === ch.kind);
  const i = same.indexOf(ch);
  return ch.kind === 'video' ? `V${same.length - i}` : `A${i + 1}`;
}

/** The clips with one put on its channel at its place: on a clear spot as it is, else in beside the clip it lands on (whichever side is nearer), the ones after pushed along only as far as they must be */
function put(clips: readonly Clip[], c: Clip): Clip[] {
  const others = clips.filter((o) => o.id !== c.id && o.ch !== c.ch);
  const row = clips.filter((o) => o.id !== c.id && o.ch === c.ch).sort(byAt);
  let at = Math.max(0, c.at);
  const under = row.find((o) => at < end(o) && at >= o.at);
  if (under) at = at - under.at < under.len / 2 ? under.at : end(under);
  const before = row.filter((o) => o.at < at);
  let edge = at + c.len;
  const after = row
    .filter((o) => o.at >= at)
    .map((o) => {
      const moved = { ...o, at: Math.max(o.at, edge) };
      edge = end(moved);
      return moved;
    });
  return [...others, ...before, { ...c, at }, ...after];
}

/** A change kept only if the cut stays within its longest */
const within = (was: Cut, next: Cut) => (lengthOf(next) > MAX_LEN ? was : next);

/** (`id`: the editor's own next number, never one used before: an undo can bring a file taken out back) */
export function addMedia(cut: Cut, m: Omit<Media, 'id'>, id = freeId('m', cut.media)): { cut: Cut; id: string } {
  return { cut: { ...cut, media: [...cut.media, { ...m, id }] }, id };
}
/** A file taken out, with every clip of it */
export const dropMedia = (cut: Cut, id: string): Cut => ({ ...cut, media: cut.media.filter((m) => m.id !== id), clips: cut.clips.filter((c) => c.media !== id) });

/** A file put on the timeline as a clip, whole (up to what there's room for): `ch` or the first channel it can go on; `id` empty when it can't */
export function addClip(cut: Cut, media: string, at: number, ch?: string): { cut: Cut; id: string } {
  const none = { cut, id: '' };
  const m = mediaOf(cut, media);
  if (!m || cut.clips.length >= MAX_CLIPS) return none;
  const want = ch ? channelOf(cut, ch) : undefined;
  // (video goes to the back channel, V1: the last of the video ones; sound to the first of sound's)
  const kinds = cut.channels.filter((c) => c.kind === (m.kind === 'audio' ? 'audio' : 'video'));
  const on = want && fits(m, want.kind) ? want : m.kind === 'audio' ? kinds[0] : kinds[kinds.length - 1];
  if (!on) return none;
  const start = clamp(Math.round(at), 0, MAX_LEN - 1);
  const len = Math.min(m.kind === 'image' ? STILL : m.len, MAX_LEN - start);
  if (len < 1) return none;
  const id = freeId('c', cut.clips);
  const next = { ...cut, clips: put(cut.clips, { id, ch: on.id, media, at: start, from: 0, len, vol: 1, mute: false, fit: 'whole', fadeIn: 0, fadeOut: 0, join: null, title: null, look: null, beats: false }) };
  return lengthOf(next) > MAX_LEN ? none : { cut: next, id };
}

/** One of the city's own tracks put under it from the start, its beats marked: on the first sound channel that's clear there, else one of its own, else after what's there */
export function addMusic(cut: Cut, media: string): { cut: Cut; id: string } {
  const len = mediaOf(cut, media)?.len ?? 0;
  const clear = (c: Cut) => c.channels.find((ch) => ch.kind === 'audio' && !c.clips.some((x) => x.ch === ch.id && x.at < len));
  let next = cut;
  if (!clear(next)) next = addChannel(cut, 'audio');
  const on = clear(next) ?? next.channels.find((ch) => ch.kind === 'audio')!;
  const row = clipsOn(next, on.id);
  const r = addClip(next, media, clear(next) || !row.length ? 0 : end(row[row.length - 1]), on.id);
  return r.id ? { cut: setClip(r.cut, r.id, { beats: true }), id: r.id } : { cut, id: '' };
}

/** A title put in at a frame: on the front channel that's clear there, else one of its own in front */
export function addTitle(cut: Cut, at: number, title: Title = newTitle()): { cut: Cut; id: string } {
  const start = clamp(Math.round(at), 0, MAX_LEN - TITLE_LEN);
  if (cut.clips.length >= MAX_CLIPS) return { cut, id: '' };
  const clear = (ch: Channel) => ch.kind === 'video' && !cut.clips.some((c) => c.ch === ch.id && c.at < start + TITLE_LEN && end(c) > start);
  // (in front of every picture there: a clear channel behind one would hide it)
  const front = cut.channels.findIndex((ch) => ch.kind === 'video' && !clear(ch));
  let on = cut.channels.filter((ch, i) => clear(ch) && (front < 0 || i < front)).pop();
  let next = cut;
  if (!on) {
    next = addChannel(cut, 'video');
    on = next === cut ? cut.channels[0] : next.channels[0];
  }
  const id = freeId('c', cut.clips);
  const clip: Clip = { id, ch: on.id, media: '', at: start, from: 0, len: TITLE_LEN, vol: 1, mute: true, fit: 'whole', fadeIn: TITLE_FADE, fadeOut: TITLE_FADE, join: null, title, look: null, beats: false };
  next = { ...next, clips: put(next.clips, clip) };
  return lengthOf(next) > MAX_LEN ? { cut, id: '' } : { cut: next, id };
}

/** A clip moved to `at`, on `ch` where it can go there */
export function moveClip(cut: Cut, id: string, at: number, ch?: string): Cut {
  const c = clipOf(cut, id);
  if (!c) return cut;
  const to = ch ? channelOf(cut, ch) : undefined;
  const on = to && goes(cut, c, to.kind) ? to.id : c.ch;
  return within(cut, { ...cut, clips: put(cut.clips, { ...c, ch: on, at: Math.max(0, Math.round(at)) }) });
}

/** A clip's start or end taken to a frame: never past its file's own ends, its neighbours, or under a frame long */
export function trimClip(cut: Cut, id: string, side: 'start' | 'end', to: number): Cut {
  const c = clipOf(cut, id);
  if (!c) return cut;
  const row = clipsOn(cut, c.ch);
  const i = row.findIndex((o) => o.id === id);
  const frames = framesIn(cut, c);
  const still = frames === Infinity;
  let next: Clip;
  if (side === 'start') {
    const lo = Math.max(i > 0 ? end(row[i - 1]) : 0, still ? 0 : c.at - c.from);
    const at = clamp(Math.round(to), lo, end(c) - 1);
    next = { ...c, at, from: still ? 0 : c.from + (at - c.at), len: end(c) - at };
  } else {
    const hi = Math.min(row[i + 1]?.at ?? MAX_LEN, still ? MAX_LEN : c.at + frames - c.from);
    next = { ...c, len: clamp(Math.round(to), c.at + 1, hi) - c.at };
  }
  return { ...cut, clips: cut.clips.map((o) => (o.id === id ? next : o)) };
}

/** A clip cut in two at a frame inside it (`id`: the second half's) */
export function splitClip(cut: Cut, id: string, at: number): { cut: Cut; id: string } {
  const c = clipOf(cut, id);
  const f = Math.round(at);
  if (!c || f <= c.at || f >= end(c) || cut.clips.length >= MAX_CLIPS) return { cut, id: '' };
  const still = framesIn(cut, c) === Infinity;
  const two: Clip = { ...c, id: freeId('c', cut.clips), at: f, from: still ? 0 : c.from + (f - c.at), len: end(c) - f, fadeIn: 0, join: null };
  return { cut: { ...cut, clips: [...cut.clips.map((o) => (o.id === id ? { ...o, len: f - c.at, fadeOut: 0 } : o)), two] }, id: two.id };
}

/** A clip taken out; `close`: the ones after it on its channel come back by its length */
export function removeClip(cut: Cut, id: string, close = false): Cut {
  const c = clipOf(cut, id);
  if (!c) return cut;
  return { ...cut, clips: cut.clips.filter((o) => o.id !== id).map((o) => (close && o.ch === c.ch && o.at > c.at ? { ...o, at: o.at - c.len } : o)) };
}

/** A clip copied, right after it */
export function copyClip(cut: Cut, id: string): { cut: Cut; id: string } {
  const c = clipOf(cut, id);
  if (!c || cut.clips.length >= MAX_CLIPS) return { cut, id: '' };
  const two = { ...c, id: freeId('c', cut.clips), at: end(c), join: null };
  const next = { ...cut, clips: put(cut.clips, two) };
  return lengthOf(next) > MAX_LEN ? { cut, id: '' } : { cut: next, id: two.id };
}

/** The gaps on a channel closed up, from the start */
export function closeGaps(cut: Cut, ch: string): Cut {
  let at = 0;
  const to = new Map<string, number>();
  for (const c of clipsOn(cut, ch)) {
    to.set(c.id, at);
    at += c.len;
  }
  return { ...cut, clips: cut.clips.map((c) => (to.has(c.id) ? { ...c, at: to.get(c.id)! } : c)) };
}

export const setClip = (cut: Cut, id: string, p: Partial<Pick<Clip, 'vol' | 'mute' | 'fit' | 'fadeIn' | 'fadeOut' | 'join' | 'title' | 'look' | 'beats'>>): Cut => ({
  ...cut,
  clips: cut.clips.map((c) => (c.id === id ? tidy({ ...c, ...p }) : c)),
});
/** A clip's levels, fades and join within what they can be */
const tidy = (c: Clip): Clip => ({
  ...c,
  vol: clamp(c.vol, 0, MAX_VOL),
  fadeIn: clamp(Math.round(c.fadeIn), 0, FADE_MAX),
  fadeOut: clamp(Math.round(c.fadeOut), 0, FADE_MAX),
  join: c.join && { kind: c.join.kind, len: clamp(Math.round(c.join.len), JOIN.min, JOIN.max) },
  look: cleanLook(c.look),
});
/** A clip's join made another kind: as long as it was if that was chosen by hand, else as that kind begins */
export const joinAs = (c: Clip, kind: JoinKind | null): Clip['join'] => kind && { kind, len: c.join && c.join.len !== JOINS[c.join.kind].first ? c.join.len : JOINS[kind].first };
/** Every clip on a channel given the same look */
export const lookAll = (cut: Cut, ch: string, look: Look | null): Cut => ({ ...cut, clips: cut.clips.map((c) => (c.ch === ch ? { ...c, look: cleanLook(look) } : c)) });
/** Every pair of clips that touch on a channel joined the same way (null: cut straight) */
export function joinAll(cut: Cut, ch: string, kind: JoinKind | null): Cut {
  const row = clipsOn(cut, ch);
  const met = new Set(row.filter((c, i) => i > 0 && end(row[i - 1]) === c.at).map((c) => c.id));
  return { ...cut, clips: cut.clips.map((c) => (met.has(c.id) ? { ...c, join: joinAs(c, kind) } : c)) };
}
/** The clip right before one, touching it */
export const before = (cut: Cut, c: Clip) => cut.clips.find((o) => o.ch === c.ch && end(o) === c.at);
/** A clip's join as it plays (null: none, or nothing touches it): half its length, never past the middle of either clip, so two joins never meet. A flash or a dip too soon after another, on any channel, is a straight cut */
export function joinOf(cut: Cut, c: Clip): { kind: JoinKind; half: number; prev: Clip } | null {
  const prev = c.join && before(cut, c);
  if (!c.join || !prev) return null;
  if (JOINS[c.join.kind].flash && cut.clips.some((o) => o.join && JOINS[o.join.kind].flash && o.at < c.at && c.at - o.at < DIP_GAP && before(cut, o))) return null;
  const half = Math.min(Math.round(c.join.len / 2), Math.floor(prev.len / 2), Math.floor(c.len / 2));
  return half > 0 ? { kind: c.join.kind, half, prev } : null;
}
/** The clip right after one and touching it, when it's joined to it */
export function joinedTo(cut: Cut, c: Clip) {
  const next = cut.clips.find((o) => o.join && o.ch === c.ch && o.at === end(c));
  const j = next && joinOf(cut, next);
  return next && j ? { next, ...j } : null;
}
/** The frames a clip's on for, with the joins it's on right through */
export function spanOf(cut: Cut, c: Clip): [number, number] {
  const a = joinOf(cut, c);
  const b = joinedTo(cut, c);
  return [c.at - (a && JOINS[a.kind].both ? a.half : 0), end(c) + (b && JOINS[b.kind].both ? b.half : 0)];
}

/** A video's sound taken off onto a sound channel under it (one clear there, else a new one), its own turned off (`id`: the sound's clip) */
export function splitSound(cut: Cut, id: string): { cut: Cut; id: string } {
  const none = { cut, id: '' };
  const c = clipOf(cut, id);
  const m = c && mediaOf(cut, c.media);
  if (!c || !m || m.kind !== 'video' || !m.sound || c.mute || channelOf(cut, c.ch)?.kind !== 'video' || cut.clips.length >= MAX_CLIPS) return none;
  const clear = (ch: Channel) => ch.kind === 'audio' && !cut.clips.some((o) => o.ch === ch.id && o.at < end(c) && end(o) > c.at);
  let on = cut.channels.find(clear);
  let next = cut;
  if (!on) {
    next = addChannel(cut, 'audio');
    if (next === cut) return none;
    on = next.channels[next.channels.length - 1];
  }
  const two: Clip = { ...c, id: freeId('c', cut.clips), ch: on.id, fit: 'whole', join: null, look: null };
  return { cut: { ...next, clips: [...next.clips.map((o) => (o.id === id ? { ...o, mute: true } : o)), two] }, id: two.id };
}

/** Another channel: a video one in front of the rest, a sound one under them */
export function addChannel(cut: Cut, kind: Kind): Cut {
  if (cut.channels.filter((c) => c.kind === kind).length >= MAX_CHANNELS) return cut;
  const ch = newChannel(freeId(kind === 'video' ? 'v' : 'a', cut.channels), kind);
  return { ...cut, channels: kind === 'video' ? [ch, ...cut.channels] : [...cut.channels, ch] };
}
/** A channel taken out with its clips; the last of its kind stays */
export function dropChannel(cut: Cut, id: string): Cut {
  const ch = channelOf(cut, id);
  if (!ch || cut.channels.filter((c) => c.kind === ch.kind).length < 2) return cut;
  return { ...cut, channels: cut.channels.filter((c) => c.id !== id), clips: cut.clips.filter((c) => c.ch !== id) };
}
export const setChannel = (cut: Cut, id: string, p: Partial<Pick<Channel, 'vol' | 'mute' | 'hide' | 'duck'>>): Cut => ({
  ...cut,
  channels: cut.channels.map((c) => (c.id === id ? { ...c, ...p, vol: clamp(p.vol ?? c.vol, 0, MAX_VOL) } : c)),
});

/** A frame drawn to the nearest edge within `near` frames: the start, `also` (the playhead) and every clip's ends but `not`'s. `len`: a clip of that length, by whichever of its ends is nearer */
export function snap(cut: Cut, at: number, near: number, o: { not?: string; len?: number; also?: readonly number[] } = {}): number {
  const marks = [0, ...(o.also ?? []), ...cut.clips.flatMap((c) => (c.id === o.not ? [] : [c.at, end(c)]))];
  let best = Math.round(at);
  let off = near + 1e-6;
  for (const m of marks)
    for (const lead of o.len ? [0, o.len] : [0]) {
      const d = Math.abs(at + lead - m);
      if (d < off && m - lead >= 0) {
        off = d;
        best = m - lead;
      }
    }
  return Math.max(0, best);
}

/** One of our own tracks' beats (s into it); null: a file's, that have to be listened for */
export const beatsIn = (m: Media | undefined): number[] | null => {
  const { beat, len } = m ?? {};
  return beat && len ? Array.from({ length: Math.ceil(len / FPS / beat - 1e-6) }, (_, i) => i * beat) : null;
};
/** Where the marked music's beats fall on the timeline (frames). `of`: a file's own beats (s) */
export const beatsOn = (cut: Cut, of: (media: string) => readonly number[]): number[] =>
  cut.clips.flatMap((c) => (c.beats && !channelOf(cut, c.ch)?.mute ? of(c.media).map((s) => c.at - c.from + Math.round(s * FPS)).filter((f) => f >= c.at && f < end(c)) : []));

/** The frames a clip's ends are at, before and after a frame: where the playhead jumps to */
export function edgeFrom(cut: Cut, at: number, dir: 1 | -1): number {
  const marks = [0, ...cut.clips.flatMap((c) => [c.at, end(c)])].filter((m) => (dir > 0 ? m > at : m < at));
  return marks.length ? (dir > 0 ? Math.min(...marks) : Math.max(...marks)) : at;
}

/** A channel's picture at a frame: its clip (two, across a crossfade), the frame of each one's file, how much of each and how it's moving; then a dip's colour over it all */
export interface Layer {
  parts: { clip: Clip; frame: number; k: number; move: Move | null }[];
  wash: { white: boolean; k: number } | null;
}
/** The frame of its file a clip's at, held at the file's ends */
export const frameOf = (cut: Cut, c: Clip, f: number) => clamp(c.from + (f - c.at), 0, Math.max(0, Math.min(MAX_LEN, framesIn(cut, c) - 1)));
/** What's on the screen at a frame, back to front */
export function picturesAt(cut: Cut, f: number): Layer[] {
  const out: Layer[] = [];
  const part = (clip: Clip, k: number, move: Move | null = null) => ({ clip, frame: frameOf(cut, clip, f), k, move });
  for (let i = cut.channels.length - 1; i >= 0; i--) {
    const ch = cut.channels[i];
    if (ch.kind !== 'video' || ch.hide) continue;
    const c = cut.clips.find((o) => o.ch === ch.id && f >= o.at && f < end(o));
    if (!c) continue;
    const a = joinOf(cut, c);
    const b = joinedTo(cut, c);
    const into = a && f < c.at + a.half ? { ...a, next: c } : b && f >= b.next.at - b.half ? b : null;
    if (into) {
      // (0 at its first frame's start, 1 at its last one's end)
      const p = (f + 0.5 - (into.next.at - into.half)) / (into.half * 2);
      const len = into.half * 2;
      const [was, now] = [moveIn(into.kind, false, p, len), moveIn(into.kind, true, p, len)];
      if (into.kind === 'cross') out.push({ parts: [part(into.prev, 1 - p), part(into.next, p)], wash: null });
      else if (JOINS[into.kind].both) out.push({ parts: [part(into.prev, 1, was), part(into.next, 1, now)], wash: null });
      else out.push({ parts: [p < 0.5 ? part(into.prev, 1, was) : part(into.next, 1, now)], wash: washIn(into.kind, p) });
      continue;
    }
    // (a fade at an end that's joined is the join's instead)
    const up = a || !c.fadeIn ? 1 : (f + 0.5 - c.at) / c.fadeIn;
    const down = b || !c.fadeOut ? 1 : (end(c) - f - 0.5) / c.fadeOut;
    out.push({ parts: [part(c, clamp(Math.min(up, down), 0, 1))], wash: null });
  }
  return out;
}

/** A clip that's heard (run on into its crossfades, as far as its file goes), how loud, and its level as it goes: points on the timeline, straight between them */
export interface Heard {
  clip: Clip;
  gain: number;
  points: [frame: number, level: number][];
}
const heard = new WeakMap<Cut, Heard[]>();
/** Every clip that's heard, and how loud (its own by its channel's) */
export function soundsIn(cut: Cut): Heard[] {
  const was = heard.get(cut);
  if (was) return was;
  const on = cut.clips.flatMap((clip) => {
    const ch = channelOf(cut, clip.ch);
    const gain = !ch || ch.mute || clip.mute || !mediaOf(cut, clip.media)?.sound ? 0 : clip.vol * ch.vol;
    return ch && gain > 0 ? [{ clip, gain, duck: ch.duck }] : [];
  });
  // (when anything's heard that music drops under, near enough together one stretch)
  const busy: [number, number][] = [];
  for (const s of on.filter((o) => !o.duck).sort((a, b) => a.clip.at - b.clip.at)) {
    const last = busy[busy.length - 1];
    if (last && s.clip.at - last[1] <= DUCK.gap) last[1] = Math.max(last[1], end(s.clip));
    else busy.push([s.clip.at, end(s.clip)]);
  }
  const out = on.map(({ clip: c, gain, duck }): Heard => {
    const a = joinOf(cut, c);
    const b = joinedTo(cut, c);
    const early = a && JOINS[a.kind].both ? Math.min(a.half, c.from) : 0;
    const late = b && JOINS[b.kind].both ? clamp(framesIn(cut, c) - c.from - c.len, 0, b.half) : 0;
    /** Where the level changes, and what each change does to it */
    const ramps: { from: number; to: number; at: (f: number) => number }[] = [];
    const ramp = (from: number, to: number, shape: (p: number) => number) => to > from && ramps.push({ from, to, at: (f) => shape(clamp((f - from) / (to - from), 0, 1)) });
    // (a crossfade's two are as loud together as either alone)
    const rise = (p: number) => Math.sin((p * Math.PI) / 2);
    const fall = (p: number) => Math.cos((p * Math.PI) / 2);
    // (an action join that's cut in the middle is cut in its sound too)
    const dips = (k: JoinKind) => k === 'black' || k === 'white';
    if (a && JOINS[a.kind].both) ramp(c.at - a.half, c.at + a.half, rise);
    else if (a && dips(a.kind)) ramp(c.at, c.at + a.half, (p) => p);
    else if (!a) ramp(c.at, c.at + c.fadeIn, (p) => p);
    if (b && JOINS[b.kind].both) ramp(end(c) - b.half, end(c) + b.half, fall);
    else if (b && dips(b.kind)) ramp(end(c) - b.half, end(c), (p) => 1 - p);
    else if (!b) ramp(end(c) - c.fadeOut, end(c), (p) => 1 - p);
    const from = c.at - early;
    const to = end(c) + late;
    const under = duck ? busy.filter(([x, y]) => x - DUCK.ramp < to && y + DUCK.ramp > from) : [];
    const level = (f: number) => {
      let d = 1;
      for (const [x, y] of under) d = Math.min(d, 1 - (1 - DUCK.to) * clamp(Math.min(f - (x - DUCK.ramp), y + DUCK.ramp - f) / DUCK.ramp, 0, 1));
      return ramps.reduce((v, r) => v * r.at(f), d);
    };
    const at = new Set([from, to]);
    const mark = (x: number, y: number) => {
      for (let f = x; f < y; f += 2) at.add(f);
      at.add(y);
    };
    for (const r of ramps) mark(r.from, r.to);
    for (const [x, y] of under) {
      mark(x - DUCK.ramp, x);
      mark(y, y + DUCK.ramp);
    }
    const points = [...at].filter((f) => f >= from && f <= to).sort((x, y) => x - y).map((f): [number, number] => [f, Math.max(0, level(f))]);
    return { clip: early || late ? { ...c, at: from, from: c.from - early, len: to - from } : c, gain, points };
  });
  heard.set(cut, out);
  return out;
}

/** Where a picture goes in a frame: whole inside it, or filling it (what's over the edges cut off) */
export function framed(sw: number, sh: number, w: number, h: number, fit: Fit): { x: number; y: number; w: number; h: number } {
  if (!(sw > 0 && sh > 0)) return { x: 0, y: 0, w, h };
  const k = fit === 'fill' ? Math.max(w / sw, h / sh) : Math.min(w / sw, h / sh);
  return { x: (w - sw * k) / 2, y: (h - sh * k) / 2, w: sw * k, h: sh * k };
}

/** The sizes it's made at, by the frame's shorter side */
export const SIZES = { '720p': 720, '1080p': 1080 } as const;
export type Size = keyof typeof SIZES;
export function sizeOf(shape: Shape, size: Size): [number, number] {
  const [a, b] = SHAPES[shape];
  const k = SIZES[size] / Math.min(a, b);
  return [Math.round(a * k), Math.round(b * k)];
}

/** A frame as the clock shows it: minutes, seconds, frames */
export const clock = (f: number) => `${Math.floor(f / FPS / 60)}:${String(Math.floor(f / FPS) % 60).padStart(2, '0')}.${String(Math.floor(f) % FPS).padStart(2, '0')}`;

/** A cut read back from a file or the browser: only what's sound in it kept (null: not a cut at all) */
export function cleanCut(raw: unknown): Cut | null {
  const r = raw as Partial<Cut> | null;
  if (!r || typeof r !== 'object' || r.v !== 1 || !Array.isArray(r.media) || !Array.isArray(r.channels) || !Array.isArray(r.clips)) return null;
  const id = (v: unknown): v is string => typeof v === 'string' && /^[a-z]\d{1,6}$/.test(v);
  const once = <T extends { id: string }>(l: T[]) => l.filter((x, i) => l.findIndex((y) => y.id === x.id) === i);
  const vol = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? clamp(v, 0, MAX_VOL) : 1);
  const media = once(
    r.media.flatMap((m): Media[] => {
      if (!m || !id(m.id) || !['video', 'image', 'audio'].includes(m.kind)) return [];
      const len = whole(m.len, 0, 1e8, 0);
      if (m.kind !== 'image' && len < 1) return [];
      return [{ id: m.id, name: String(m.name ?? '').slice(0, 200) || 'File', kind: m.kind, len, w: whole(m.w, 0, 1e5, 0), h: whole(m.h, 0, 1e5, 0), sound: m.kind !== 'image' && m.sound === true, ...(m.kind === 'audio' && typeof m.beat === 'number' && m.beat >= 0.2 && m.beat <= 2 ? { beat: m.beat } : {}) }];
    }),
  );
  const seen = once(r.channels.flatMap((c): Channel[] => (c && id(c.id) && (c.kind === 'video' || c.kind === 'audio') ? [{ id: c.id, kind: c.kind, vol: vol(c.vol), mute: c.mute === true, hide: c.hide === true, duck: c.duck === true }] : [])));
  const of = (k: Kind) => {
    const l = seen.filter((c) => c.kind === k).slice(0, MAX_CHANNELS);
    return l.length ? l : [newChannel(freeId(k === 'video' ? 'v' : 'a', seen), k)];
  };
  const cut: Cut = { v: 1, name: String(r.name ?? '').slice(0, 80).trim() || 'My cut', shape: r.shape && r.shape in SHAPES ? r.shape : '16:9', media, channels: [...of('video'), ...of('audio')], clips: [] };
  for (const c of once(r.clips.filter((x) => x && id(x.id))).slice(0, MAX_CLIPS)) {
    const title = c.media === '' ? cleanTitle(c.title) : null;
    const m = mediaOf(cut, c.media);
    const ch = channelOf(cut, c.ch);
    if (!ch || !(title ? ch.kind === 'video' : m && fits(m, ch.kind))) continue;
    const frames = !m || m.kind === 'image' ? Infinity : m.len;
    const from = frames === Infinity ? 0 : whole(c.from, 0, frames - 1, 0);
    const at = whole(c.at, 0, MAX_LEN - 1, 0);
    const len = whole(c.len, 1, Math.min(MAX_LEN - at, frames - from), 1);
    const join = c.join && Object.hasOwn(JOINS, c.join.kind) ? { kind: c.join.kind, len: whole(c.join.len, JOIN.min, JOIN.max, JOINS[c.join.kind].first) } : null;
    const next = { ...cut, clips: put(cut.clips, { id: c.id, ch: ch.id, media: m?.id ?? '', at, from, len, vol: vol(c.vol), mute: c.mute === true, fit: c.fit === 'fill' ? 'fill' : 'whole', fadeIn: whole(c.fadeIn, 0, FADE_MAX, 0), fadeOut: whole(c.fadeOut, 0, FADE_MAX, 0), join, title, look: ch.kind === 'video' ? cleanLook(c.look) : null, beats: c.beats === true }) };
    if (lengthOf(next) <= MAX_LEN) cut.clips = next.clips;
  }
  return cut;
}
