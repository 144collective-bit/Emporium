/*
 * The editor's picture and sound, put together (docs/editor-plan.md): one frame drawn from what's on it, back to
 * front, and one decoded piece of sound played where it belongs. The player and the export both use these, so what's
 * watched is what's made.
 */
import { framed, type Fit } from './cut';
import { levelsFrom, limitCurve, SHAPE_IN, type Piece } from './mix';
import type { Pic } from './media';

/** A channel's picture, its parts' pixels in hand: cut.ts's `Layer` */
export interface Drawn {
  parts: { pic: Pic; fit: Fit; k: number }[];
  wash: { white: boolean; k: number } | null;
}
/** Where a crossfade's two are put together before they go over what's behind */
let pair: CanvasRenderingContext2D | null = null;

export function drawFrame(g: CanvasRenderingContext2D, layers: readonly Drawn[]) {
  const { width: w, height: h } = g.canvas;
  g.fillStyle = '#000';
  g.fillRect(0, 0, w, h);
  g.imageSmoothingQuality = 'high';
  const put = (to: CanvasRenderingContext2D, p: Drawn['parts'][number]) => {
    const r = framed(p.pic.width, p.pic.height, w, h, p.fit);
    to.globalAlpha = p.k;
    to.drawImage(p.pic, r.x, r.y, r.w, r.h);
    to.globalAlpha = 1;
  };
  for (const l of layers) {
    if (l.parts.length < 2) l.parts.forEach((p) => put(g, p));
    else {
      // (added together, so the picture never dims half way)
      pair ??= document.createElement('canvas').getContext('2d')!;
      if (pair.canvas.width !== w || pair.canvas.height !== h) {
        pair.canvas.width = w;
        pair.canvas.height = h;
      } else pair.clearRect(0, 0, w, h);
      pair.imageSmoothingQuality = 'high';
      pair.globalCompositeOperation = 'lighter';
      for (const p of l.parts) put(pair, p);
      pair.globalCompositeOperation = 'source-over';
      g.drawImage(pair.canvas, 0, 0);
    }
    if (l.wash) {
      g.globalAlpha = l.wash.k;
      g.fillStyle = l.wash.white ? '#fff' : '#000';
      g.fillRect(0, 0, w, h);
      g.globalAlpha = 1;
    }
  }
}

/** Where every sound goes: summed, then kept from clipping */
export function output(ctx: BaseAudioContext): GainNode {
  const into = ctx.createGain();
  into.gain.value = 1 / SHAPE_IN;
  const shape = ctx.createWaveShaper();
  shape.curve = limitCurve();
  into.connect(shape).connect(ctx.destination);
  return into;
}

/** A clip's level laid out ahead: its fades, its joins, the music dropping. `start`: the timeline's second that's `t0` on the context's clock */
export function playLevel(to: AudioParam, points: readonly (readonly [number, number])[], start: number, t0: number) {
  levelsFrom(points, start).forEach((p, i) => {
    if (i) return void to.linearRampToValueAtTime(p.level, t0 + p.at);
    to.value = p.level;
    to.setValueAtTime(p.level, t0 + p.at);
  });
}

/** A piece played at `at` on the context's clock; one that's late starts part way, so it stays in time */
export function playPiece(ctx: BaseAudioContext, to: AudioNode, buffer: AudioBuffer, p: Piece, at: number): AudioBufferSourceNode | null {
  const late = Math.max(0, ctx.currentTime - at);
  if (late >= p.dur) return null;
  const n = ctx.createBufferSource();
  n.buffer = buffer;
  n.connect(to);
  n.start(at + late, p.offset + late, p.dur - late);
  return n;
}
