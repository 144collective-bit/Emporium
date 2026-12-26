/*
 * The editor's files opened (docs/editor-plan.md): a video, a picture or a sound read with mediabunny on the browser's
 * own decoders (WebCodecs), from the device's file itself: nothing's uploaded and nothing's read whole into memory.
 * Gives its frames and its sound by time, and what the timeline draws on a clip: small pictures and the sound's peaks.
 */
import { ADTS, AudioBufferSink, BlobSource, CanvasSink, FLAC, Input, MATROSKA, MP3, MP4, OGG, QTFF, WAVE, WEBM, type InputAudioTrack, type InputVideoTrack } from 'mediabunny';
import { FPS, type Media } from './cut';
import { addHits, findBeats, newHits } from './beats';
import { addPeaks, PEAKS } from './mix';

export type Pic = HTMLCanvasElement | OffscreenCanvas | ImageBitmap;
export interface Opened {
  info: Omit<Media, 'id' | 'name'>;
  /** The first frame's own time (s): nothing's asked for before it */
  first: number;
  video: InputVideoTrack | null;
  audio: InputAudioTrack | null;
  image: ImageBitmap | null;
  /** Small pictures along it (a picture has one), and its sound's peaks (`PEAKS` a second), as they come in */
  thumbs: { at: number; pic: Pic }[];
  peaks: Uint8Array | null;
  /** Its beats (s into it), once it's all been read (empty: it has none that's steady) */
  beats: number[] | null;
  close(): void;
}
/** Why a file can't be used, to be read */
export class CantOpen extends Error {}

/** A thumbnail's height (px), and the most of them along a video */
const THUMB_H = 54;
const THUMBS = 40;
/** The biggest a frame's drawn at (px, its longer side): a 4K clip comes down to the export's own */
const MAX_SIDE = 1920;

export async function openFile(blob: Blob, name: string): Promise<Opened> {
  if (blob.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|avif)$/i.test(name)) {
    const image = await createImageBitmap(blob).catch(() => null);
    if (!image) throw new CantOpen(`${name}: this picture can't be read`);
    return { info: { kind: 'image', len: 0, w: image.width, h: image.height, sound: false }, first: 0, video: null, audio: null, image, thumbs: [{ at: 0, pic: image }], peaks: null, beats: null, close: () => image.close() };
  }
  const input = new Input({ source: new BlobSource(blob), formats: [MP4, QTFF, WEBM, MATROSKA, MP3, WAVE, OGG, FLAC, ADTS] });
  try {
    if (!(await input.canRead())) throw new CantOpen(`${name}: not a video, picture or sound this can read`);
    const [v, a] = [await input.getPrimaryVideoTrack(), await input.getPrimaryAudioTrack()];
    const video = v && (await v.canDecode()) ? v : null;
    const audio = a && (await a.canDecode()) ? a : null;
    if (v && !video) throw new CantOpen(`${name}: this browser can't play its video. An H.264 MP4 works everywhere`);
    const track = video ?? audio;
    if (!track) throw new CantOpen(`${name}: nothing in it this browser can play`);
    // (a video as long as its pictures, not its sound's tail)
    const len = Math.floor((await track.computeDuration()) * FPS + 1e-3);
    if (len < 1) throw new CantOpen(`${name}: it's empty`);
    const o: Opened = {
      info: { kind: video ? 'video' : 'audio', len, w: video?.displayWidth ?? 0, h: video?.displayHeight ?? 0, sound: !!audio },
      first: video ? await video.getFirstTimestamp() : 0,
      video,
      audio,
      image: null,
      thumbs: [],
      peaks: null, beats: null,
      close: () => input.dispose(),
    };
    return o;
  } catch (e) {
    input.dispose();
    throw e instanceof CantOpen ? e : new CantOpen(`${name}: this file can't be read`);
  }
}

/** A sink for a video's frames, no bigger than they're drawn (`pool`: canvases used again, round and round) */
export function framesOf(o: Opened, pool = 0): CanvasSink {
  const v = o.video!;
  const k = Math.min(1, MAX_SIDE / Math.max(v.displayWidth, v.displayHeight));
  return new CanvasSink(v, { ...(k < 1 ? { width: Math.round(v.displayWidth * k) } : {}), poolSize: pool });
}
export const soundOf = (o: Opened) => new AudioBufferSink(o.audio!);
/** A frame's time in its file (s): just inside it, so rounding never shows the one before */
export const timeOf = (o: Opened, frame: number) => Math.max(o.first, frame / FPS + 1e-3);

/** The pictures and the peaks a clip's drawn with, filled in behind (`grew` as they come) */
export async function readFaces(o: Opened, grew: () => void, signal: AbortSignal) {
  if (o.video) {
    const secs = o.info.len / FPS;
    const n = Math.min(THUMBS, Math.max(1, Math.ceil(secs)));
    const at = Array.from({ length: n }, (_, i) => Math.max(o.first, (i * secs) / n + 0.02));
    const sink = new CanvasSink(o.video, { height: THUMB_H });
    let i = 0;
    for await (const c of sink.canvasesAtTimestamps(at)) {
      if (signal.aborted) return;
      if (c) o.thumbs.push({ at: at[i], pic: c.canvas });
      if (++i % 8 === 0) grew();
    }
    grew();
  }
  if (o.audio) {
    const peaks = new Uint8Array(Math.ceil((o.info.len / FPS) * PEAKS));
    const hits = newHits(o.info.len / FPS);
    let told = performance.now();
    for await (const b of soundOf(o).buffers()) {
      if (signal.aborted) return;
      addPeaks(peaks, b.buffer.getChannelData(0), b.buffer.sampleRate, b.timestamp);
      addHits(hits, b.buffer.getChannelData(0), b.buffer.sampleRate, b.timestamp);
      o.peaks = peaks;
      if (performance.now() - told > 400) {
        told = performance.now();
        grew();
      }
    }
    o.beats = findBeats(hits);
    grew();
  }
}
