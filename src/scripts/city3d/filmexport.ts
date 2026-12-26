/**
 * A film exported from director's mode to an MP4 (docs/film-plan.md Phase 3d), in the browser: the city drawn a frame
 * at a time at the export's size on the film's own clock (the director recording: each moment put, a cut waiting a
 * while for its view, drawn once), the overlay's bars, black and cards drawn over each (filmframe.ts), each frame
 * encoded to H.264 by the browser (WebCodecs' `VideoEncoder`, timed by its frame, never the wall clock, so a slow
 * machine makes the same film, only slower) and put in an MP4 (mp4mux.ts). Its own chunk, loaded when Export is
 * pressed.
 */
import type { Director } from './director';
import type { Film } from './film';
import { EXPORT_CODECS, EXPORT_FPS, EXPORT_SIZES, exportBitrate, exportFrames, frameOverlay, frameTime, KEY_EVERY, wrapLines, type CardDraw, type ExportSize } from './filmframe';
import { mp4, type Mp4Sample } from './mp4mux';

export interface ExportOpts {
  dir: Director;
  film: Film;
  size: ExportSize;
  /** The city's canvas */
  canvas: HTMLCanvasElement;
  /** The picture at its own size (null: the page's again) */
  frameSize(size: { w: number; h: number } | null): void;
  /** The overlay's element, for its fonts and colour; the logo picture */
  styleFrom: HTMLElement;
  logo: string;
  /** How far it's got (frames done of all), with the frame just made */
  progress(done: number, all: number, frame: HTMLCanvasElement): void;
  signal: AbortSignal;
}

/** Why an export can't be made here */
export class ExportUnsupported extends Error {}

/** The H.264 setup the browser can make at this size, best first (none: it can't) */
async function pickCodec(w: number, h: number): Promise<VideoEncoderConfig | null> {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') return null;
  for (const codec of EXPORT_CODECS) {
    const cfg: VideoEncoderConfig = { codec, width: w, height: h, bitrate: exportBitrate(h), framerate: EXPORT_FPS, avc: { format: 'avc' } };
    try {
      if ((await VideoEncoder.isConfigSupported(cfg)).supported) return cfg;
    } catch {
      // (the next)
    }
  }
  return null;
}

/** Whether this browser can export at all (Chrome, Edge, Safari, recent Firefox) */
export const canExport = async () => !!(await pickCodec(EXPORT_SIZES['720p'][0], EXPORT_SIZES['720p'][1]));

const loadImage = (src: string) =>
  new Promise<HTMLImageElement | null>((ok) => {
    if (!src) return ok(null);
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => ok(null);
    img.src = src;
  });

/** The film made into an MP4 (rejected with an AbortError when cancelled, `ExportUnsupported` where it can't be) */
export async function exportFilm(o: ExportOpts): Promise<Blob> {
  const [w, h] = EXPORT_SIZES[o.size];
  const cfg = await pickCodec(w, h);
  if (!cfg) throw new ExportUnsupported('no H.264 encoder');
  const css = getComputedStyle(o.styleFrom);
  const font = {
    display: css.getPropertyValue('--font-display').trim() || 'sans-serif',
    pixel: css.getPropertyValue('--font-pixel').trim() || 'monospace',
    cyan: css.getPropertyValue('--p-cyan').trim() || '#00e5ff',
  };
  // (the fonts the cards use, in before the first is drawn)
  await Promise.all([document.fonts.load(`800 48px ${font.display}`), document.fonts.load(`700 20px ${font.pixel}`)]).catch(() => undefined);
  const logo = await loadImage(o.logo);

  const comp = document.createElement('canvas');
  comp.width = w;
  comp.height = h;
  const g = comp.getContext('2d', { alpha: false })!;

  let avcC: Uint8Array | null = null;
  let failed: unknown = null;
  const samples: Mp4Sample[] = [];
  const encoder = new VideoEncoder({
    output(chunk, meta) {
      const desc = meta?.decoderConfig?.description;
      if (desc && !avcC) avcC = desc instanceof ArrayBuffer ? new Uint8Array(desc.slice(0)) : new Uint8Array((desc as ArrayBufferView).buffer.slice((desc as ArrayBufferView).byteOffset, (desc as ArrayBufferView).byteOffset + (desc as ArrayBufferView).byteLength));
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      samples.push({ data, key: chunk.type === 'key', time: chunk.timestamp });
    },
    error(e) {
      failed = e;
    },
  });
  encoder.configure(cfg);

  const n = exportFrames(o.film.shots.reduce((s, x) => s + x.dur, 0));
  const aborted = () => new DOMException('Export cancelled', 'AbortError');
  o.frameSize({ w, h });
  o.dir.recording = true;
  try {
    for (let i = 0; i < n; i++) {
      if (o.signal.aborted) throw aborted();
      if (failed) throw failed;
      const t = i / EXPORT_FPS;
      // (the moment put, drawn once, and taken straight from the canvas, the picture still in it)
      await new Promise<void>((ok, no) => {
        const stop = () => no(aborted());
        o.signal.addEventListener('abort', stop, { once: true });
        o.dir.frameDrawn(() => {
          o.signal.removeEventListener('abort', stop);
          g.drawImage(o.canvas, 0, 0, w, h);
          drawOverlay(g, o.film, t, w, h, font, logo);
          ok();
        });
        o.dir.seek(t);
      });
      const frame = new VideoFrame(comp, { timestamp: frameTime(i), duration: frameTime(1) });
      encoder.encode(frame, { keyFrame: i % (EXPORT_FPS * KEY_EVERY) === 0 });
      frame.close();
      o.progress(i + 1, n, comp);
      // (the encoder kept a few frames behind at most)
      while (encoder.encodeQueueSize > 4) await new Promise((r) => setTimeout(r, 5));
    }
    await encoder.flush();
    if (failed) throw failed;
    if (!avcC) throw new Error('the encoder gave no set-up');
    return new Blob([mp4({ width: w, height: h, fps: EXPORT_FPS, avcC }, samples) as BlobPart], { type: 'video/mp4' });
  } finally {
    o.dir.frameDrawn(null);
    o.dir.recording = false;
    o.frameSize(null);
    if (encoder.state !== 'closed') encoder.close();
  }
}

/** The bars, the black and the cards over the picture, as director.ts's overlay draws them on the page */
function drawOverlay(g: CanvasRenderingContext2D, film: Film, t: number, w: number, h: number, font: { display: string; pixel: string; cyan: string }, logo: HTMLImageElement | null) {
  const o = frameOverlay(film, t, w, h);
  for (const c of o.cards) drawCard(g, c, font, logo);
  if (o.black > 0) {
    g.globalAlpha = o.black;
    g.fillStyle = '#000';
    g.fillRect(0, 0, w, h);
    g.globalAlpha = 1;
  }
  // (the bars over the cards, as on the page)
  if (o.bar) {
    g.fillStyle = '#000';
    g.fillRect(0, 0, w, o.bar);
    g.fillRect(0, h - o.bar, w, o.bar);
  }
}

function drawCard(g: CanvasRenderingContext2D, c: CardDraw, font: { display: string; pixel: string; cyan: string }, logo: HTMLImageElement | null) {
  const set = (px: number, weight: number, family: string, spacing: number) => {
    g.font = `${weight} ${px}px ${family}`;
    (g as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${(px * spacing).toFixed(2)}px`;
  };
  // (the parts stacked, the whole on its middle)
  const parts: { h: number; draw(top: number): void }[] = [];
  if (c.logoW && logo && logo.naturalWidth) {
    const lw = c.logoW;
    const lh = (lw * logo.naturalHeight) / logo.naturalWidth;
    parts.push({
      h: lh,
      draw: (top) => {
        g.shadowColor = 'rgb(0 0 0 / 0.7)';
        g.shadowBlur = 18 * (lw / 620);
        g.drawImage(logo, (g.canvas.width - lw) / 2, top, lw, lh);
        g.shadowBlur = 0;
      },
    });
  }
  const text = (tx: CardText0, weight: number, family: string, paint: (line: string, x: number, y: number) => void) => {
    set(tx.px, weight, family, tx.spacing);
    const lines = wrapLines(tx.text, c.maxW, (s) => g.measureText(s).width);
    const lh = tx.px * tx.line;
    parts.push({
      h: lh * lines.length,
      draw: (top) => {
        set(tx.px, weight, family, tx.spacing);
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        lines.forEach((l, i) => paint(l, g.canvas.width / 2, top + lh * (i + 0.5)));
      },
    });
  };
  if (c.title)
    text(c.title, 800, font.display, (l, x, y) => {
      g.fillStyle = '#fff';
      g.shadowColor = font.cyan;
      g.shadowBlur = c.title!.px * 0.12;
      g.fillText(l, x, y);
      g.shadowColor = 'rgb(0 0 0 / 0.85)';
      g.shadowBlur = c.title!.px * 0.35;
      g.fillText(l, x, y);
      g.shadowBlur = 0;
    });
  if (c.sub)
    text(c.sub, 700, font.pixel, (l, x, y) => {
      g.fillStyle = font.cyan;
      g.shadowColor = 'rgb(0 0 0 / 0.9)';
      g.shadowBlur = c.sub!.px * 0.6;
      g.fillText(l, x, y);
      g.shadowBlur = 0;
    });
  if (!parts.length) return;
  const total = parts.reduce((s, p) => s + p.h, 0) + c.gap * (parts.length - 1);
  g.save();
  g.globalAlpha = c.alpha;
  let top = c.y - total / 2;
  for (const p of parts) {
    p.draw(top);
    top += p.h + c.gap;
  }
  g.restore();
}
type CardText0 = NonNullable<CardDraw['title']>;
