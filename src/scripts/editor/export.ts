/*
 * The cut made into an MP4 (docs/editor-plan.md), on the device: every frame drawn at the size asked for and encoded
 * to H.264, the sound mixed whole and encoded to AAC, timed by the frame and never the wall clock, so a slow machine
 * makes the same film. Its own chunk; the AAC encoder another, fetched only where the browser has none.
 */
import { AudioBufferSource, BufferTarget, canEncodeAudio, canEncodeVideo, CanvasSource, Mp4OutputFormat, Output, type WrappedCanvas } from 'mediabunny';
import { FPS, lengthOf, picturesAt, sizeOf, soundsIn, type Cut, type Size } from './cut';
import { drawFrame, output, playPiece } from './draw';
import { framesOf, soundOf, timeOf, type Opened, type Pic } from './media';
import { pieceOf } from './mix';

const RATE = 48000;
const AAC = { codec: 'aac', bitrate: 192e3 } as const;
/** A key frame every this many seconds */
const KEY_EVERY = 2;

/** The browser can't make one */
export class ExportUnsupported extends Error {}
const aborted = () => new DOMException('Export cancelled', 'AbortError');

export interface ExportOpts {
  cut: Cut;
  opened(media: string): Opened | undefined;
  size: Size;
  progress(done: number, all: number, frame: HTMLCanvasElement): void;
  signal: AbortSignal;
}

/** Everything that's heard, mixed (null: nothing is) */
async function mix(o: ExportOpts, frames: number): Promise<AudioBuffer | null> {
  const heard = soundsIn(o.cut).filter((s) => o.opened(s.clip.media)?.audio);
  if (!heard.length) return null;
  const ctx = new OfflineAudioContext(2, Math.ceil((frames / FPS) * RATE), RATE);
  const out = output(ctx);
  for (const { clip, gain } of heard) {
    const g = ctx.createGain();
    g.gain.value = gain;
    g.connect(out);
    for await (const b of soundOf(o.opened(clip.media)!).buffers(clip.from / FPS, (clip.from + clip.len) / FPS)) {
      if (o.signal.aborted) throw aborted();
      const p = pieceOf(clip, b.timestamp, b.duration);
      if (p) playPiece(ctx, g, b.buffer, p, p.when);
    }
  }
  return ctx.startRendering();
}

export async function exportCut(o: ExportOpts): Promise<Blob> {
  const { cut, signal } = o;
  const [w, h] = sizeOf(cut.shape, o.size);
  const bitrate = o.size === '1080p' ? 12e6 : 6e6;
  const frames = lengthOf(cut);
  if (!frames) throw new Error('nothing to export');
  if (typeof VideoEncoder === 'undefined' || !(await canEncodeVideo('avc', { width: w, height: h, bitrate }))) throw new ExportUnsupported('no H.264 encoder');
  const sound = await mix(o, frames);
  if (sound && !(await canEncodeAudio(AAC.codec, { numberOfChannels: 2, sampleRate: RATE, bitrate: AAC.bitrate }))) (await import('@mediabunny/aac-encoder')).registerAacEncoder();
  if (signal.aborted) throw aborted();

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d', { alpha: false })!;
  const target = new BufferTarget();
  const out = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target });
  const pictures = new CanvasSource(canvas, { codec: 'avc', bitrate, keyFrameInterval: KEY_EVERY });
  out.addVideoTrack(pictures, { frameRate: FPS });
  const sounds = sound && new AudioBufferSource(AAC);
  if (sounds) out.addAudioTrack(sounds);
  /** Each clip's frames, in order, and the last it gave (a file with a gap holds its picture) */
  const readers = new Map<string, { it: AsyncGenerator<WrappedCanvas | null, void, unknown>; pic: Pic | null }>();
  try {
    await out.start();
    for (let f = 0; f < frames; f++) {
      if (signal.aborted) throw aborted();
      const layers = [];
      const on = picturesAt(cut, f);
      for (const { clip } of on) {
        const src = o.opened(clip.media);
        if (!src) continue;
        if (src.image) {
          layers.push({ pic: src.image as Pic, fit: clip.fit });
          continue;
        }
        let r = readers.get(clip.id);
        if (!r) {
          const at = Array.from({ length: clip.len }, (_, i) => timeOf(src, clip.from + i));
          readers.set(clip.id, (r = { it: framesOf(src).canvasesAtTimestamps(at), pic: null }));
        }
        const c = await r.it.next();
        if (!c.done && c.value) r.pic = c.value.canvas;
        if (r.pic) layers.push({ pic: r.pic, fit: clip.fit });
      }
      for (const [id, r] of readers)
        if (!on.some((p) => p.clip.id === id)) {
          readers.delete(id);
          void r.it.return();
        }
      drawFrame(g, layers);
      await pictures.add(f / FPS, 1 / FPS);
      // (the sound put in beside its pictures, a second at a time)
      if (sound && sounds && f % FPS === 0) {
        const at = (f / FPS) * RATE;
        const n = Math.min(RATE, sound.length - at);
        if (n > 0) {
          const part = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: RATE });
          for (let c = 0; c < 2; c++) part.copyToChannel(sound.getChannelData(c).subarray(at, at + n), c);
          await sounds.add(part);
        }
      }
      o.progress(f + 1, frames, canvas);
    }
    if (signal.aborted) throw aborted();
    await out.finalize();
    return new Blob([target.buffer!], { type: 'video/mp4' });
  } catch (e) {
    await out.cancel().catch(() => undefined);
    throw e;
  } finally {
    for (const r of readers.values()) void r.it.return();
  }
}
