/*
 * The video editor's cut (docs/editor-plan.md): its channels, the clips on them and every change made to them. All
 * times are whole frames at `FPS`, so clips meet exactly. Each change gives a new cut and leaves the old one be (undo
 * is keeping them). DOM-free, tested in tests/cut.test.ts.
 *
 * - **Channels** are in the order they're listed: the video channels first, the top one in front, then sound's.
 * - **Clips never overlap** on a channel: one dropped on another pushes the rest along (`put`), only as far as needed.
 */
export const FPS = 30;
/** The longest a cut can be (frames): ten minutes */
export const MAX_LEN = 10 * 60 * FPS;
/** The most channels of a kind, and clips in all */
export const MAX_CHANNELS = 6;
export const MAX_CLIPS = 400;
/** How long a picture is when it's put in */
export const STILL = 4 * FPS;
/** The loudest a clip or a channel goes (1: as it was made) */
export const MAX_VOL = 2;

export const SHAPES = { '16:9': [16, 9], '9:16': [9, 16], '1:1': [1, 1] } as const;
export type Shape = keyof typeof SHAPES;
export type Kind = 'video' | 'audio';
export type MediaKind = 'video' | 'image' | 'audio';
export type Fit = 'whole' | 'fill';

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
}
export interface Channel {
  id: string;
  kind: Kind;
  vol: number;
  /** Its sound off; its picture hidden */
  mute: boolean;
  hide: boolean;
}
export interface Clip {
  id: string;
  ch: string;
  media: string;
  /** Where it starts on the timeline, where in its file, and how long (frames) */
  at: number;
  from: number;
  len: number;
  vol: number;
  /** Its own sound off (a video's, once it's split off) */
  mute: boolean;
  fit: Fit;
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

export const newChannel = (id: string, kind: Kind): Channel => ({ id, kind, vol: 1, mute: false, hide: false });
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
export const clipOf = (cut: Cut, id: string) => cut.clips.find((c) => c.id === id);
/** A channel's clips, in order */
export const clipsOn = (cut: Cut, ch: string) => cut.clips.filter((c) => c.ch === ch).sort(byAt);
/** How long the cut is (frames) */
export const lengthOf = (cut: Cut) => cut.clips.reduce((n, c) => Math.max(n, end(c)), 0);
/** Where a file can go: sound (and a video's sound on its own) on a sound channel, pictures on a video one */
export const fits = (m: Media, kind: Kind) => (kind === 'video' ? m.kind !== 'audio' : m.kind !== 'image' && m.sound);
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
  const next = { ...cut, clips: put(cut.clips, { id, ch: on.id, media, at: start, from: 0, len, vol: 1, mute: false, fit: 'whole' }) };
  return lengthOf(next) > MAX_LEN ? none : { cut: next, id };
}

/** A clip moved to `at`, on `ch` where it can go there */
export function moveClip(cut: Cut, id: string, at: number, ch?: string): Cut {
  const c = clipOf(cut, id);
  const m = c && mediaOf(cut, c.media);
  if (!c || !m) return cut;
  const to = ch ? channelOf(cut, ch) : undefined;
  const on = to && fits(m, to.kind) ? to.id : c.ch;
  return within(cut, { ...cut, clips: put(cut.clips, { ...c, ch: on, at: Math.max(0, Math.round(at)) }) });
}

/** A clip's start or end taken to a frame: never past its file's own ends, its neighbours, or under a frame long */
export function trimClip(cut: Cut, id: string, side: 'start' | 'end', to: number): Cut {
  const c = clipOf(cut, id);
  const m = c && mediaOf(cut, c.media);
  if (!c || !m) return cut;
  const row = clipsOn(cut, c.ch);
  const i = row.findIndex((o) => o.id === id);
  const still = m.kind === 'image';
  let next: Clip;
  if (side === 'start') {
    const lo = Math.max(i > 0 ? end(row[i - 1]) : 0, still ? 0 : c.at - c.from);
    const at = clamp(Math.round(to), lo, end(c) - 1);
    next = { ...c, at, from: still ? 0 : c.from + (at - c.at), len: end(c) - at };
  } else {
    const hi = Math.min(row[i + 1]?.at ?? MAX_LEN, still ? MAX_LEN : c.at + m.len - c.from);
    next = { ...c, len: clamp(Math.round(to), c.at + 1, hi) - c.at };
  }
  return { ...cut, clips: cut.clips.map((o) => (o.id === id ? next : o)) };
}

/** A clip cut in two at a frame inside it (`id`: the second half's) */
export function splitClip(cut: Cut, id: string, at: number): { cut: Cut; id: string } {
  const c = clipOf(cut, id);
  const f = Math.round(at);
  if (!c || f <= c.at || f >= end(c) || cut.clips.length >= MAX_CLIPS) return { cut, id: '' };
  const still = mediaOf(cut, c.media)?.kind === 'image';
  const two: Clip = { ...c, id: freeId('c', cut.clips), at: f, from: still ? 0 : c.from + (f - c.at), len: end(c) - f };
  return { cut: { ...cut, clips: [...cut.clips.map((o) => (o.id === id ? { ...o, len: f - c.at } : o)), two] }, id: two.id };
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
  const two = { ...c, id: freeId('c', cut.clips), at: end(c) };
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

export const setClip = (cut: Cut, id: string, p: Partial<Pick<Clip, 'vol' | 'mute' | 'fit'>>): Cut => ({
  ...cut,
  clips: cut.clips.map((c) => (c.id === id ? { ...c, ...p, vol: clamp(p.vol ?? c.vol, 0, MAX_VOL) } : c)),
});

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
  const two: Clip = { ...c, id: freeId('c', cut.clips), ch: on.id, fit: 'whole' };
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
export const setChannel = (cut: Cut, id: string, p: Partial<Pick<Channel, 'vol' | 'mute' | 'hide'>>): Cut => ({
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

/** The frames a clip's ends are at, before and after a frame: where the playhead jumps to */
export function edgeFrom(cut: Cut, at: number, dir: 1 | -1): number {
  const marks = [0, ...cut.clips.flatMap((c) => [c.at, end(c)])].filter((m) => (dir > 0 ? m > at : m < at));
  return marks.length ? (dir > 0 ? Math.min(...marks) : Math.max(...marks)) : at;
}

/** What's on the screen at a frame, back to front, and the frame of its file */
export function picturesAt(cut: Cut, f: number): { clip: Clip; frame: number }[] {
  const out: { clip: Clip; frame: number }[] = [];
  for (let i = cut.channels.length - 1; i >= 0; i--) {
    const ch = cut.channels[i];
    if (ch.kind !== 'video' || ch.hide) continue;
    const clip = cut.clips.find((c) => c.ch === ch.id && f >= c.at && f < end(c));
    if (clip) out.push({ clip, frame: clip.from + (f - clip.at) });
  }
  return out;
}

/** Every clip that's heard, and how loud (its own by its channel's) */
export function soundsIn(cut: Cut): { clip: Clip; gain: number }[] {
  return cut.clips.flatMap((clip) => {
    const ch = channelOf(cut, clip.ch);
    const m = mediaOf(cut, clip.media);
    const gain = !ch || ch.mute || clip.mute || !m?.sound ? 0 : clip.vol * ch.vol;
    return gain > 0 ? [{ clip, gain }] : [];
  });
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
      return [{ id: m.id, name: String(m.name ?? '').slice(0, 200) || 'File', kind: m.kind, len, w: whole(m.w, 0, 1e5, 0), h: whole(m.h, 0, 1e5, 0), sound: m.kind !== 'image' && m.sound === true }];
    }),
  );
  const seen = once(r.channels.flatMap((c): Channel[] => (c && id(c.id) && (c.kind === 'video' || c.kind === 'audio') ? [{ id: c.id, kind: c.kind, vol: vol(c.vol), mute: c.mute === true, hide: c.hide === true }] : [])));
  const of = (k: Kind) => {
    const l = seen.filter((c) => c.kind === k).slice(0, MAX_CHANNELS);
    return l.length ? l : [newChannel(freeId(k === 'video' ? 'v' : 'a', seen), k)];
  };
  const cut: Cut = { v: 1, name: String(r.name ?? '').slice(0, 80).trim() || 'My cut', shape: r.shape && r.shape in SHAPES ? r.shape : '16:9', media, channels: [...of('video'), ...of('audio')], clips: [] };
  for (const c of once(r.clips.filter((x) => x && id(x.id))).slice(0, MAX_CLIPS)) {
    const m = mediaOf(cut, c.media);
    const ch = channelOf(cut, c.ch);
    if (!m || !ch || !fits(m, ch.kind)) continue;
    const from = m.kind === 'image' ? 0 : whole(c.from, 0, m.len - 1, 0);
    const at = whole(c.at, 0, MAX_LEN - 1, 0);
    const len = whole(c.len, 1, Math.min(MAX_LEN - at, m.kind === 'image' ? MAX_LEN : m.len - from), 1);
    const next = { ...cut, clips: put(cut.clips, { id: c.id, ch: ch.id, media: m.id, at, from, len, vol: vol(c.vol), mute: c.mute === true, fit: c.fit === 'fill' ? 'fill' : 'whole' }) };
    if (lengthOf(next) <= MAX_LEN) cut.clips = next.clips;
  }
  return cut;
}
