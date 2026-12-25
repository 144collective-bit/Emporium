/*
 * The editor's picture and sound, put together (docs/editor-plan.md): one frame drawn from what's on it, back to
 * front, and one decoded piece of sound played where it belongs. The player and the export both use these, so what's
 * watched is what's made.
 */
import { framed, type Fit } from './cut';
import { limitCurve, SHAPE_IN, type Piece } from './mix';
import type { Pic } from './media';

export function drawFrame(g: CanvasRenderingContext2D, layers: readonly { pic: Pic; fit: Fit }[]) {
  const { width: w, height: h } = g.canvas;
  g.fillStyle = '#000';
  g.fillRect(0, 0, w, h);
  g.imageSmoothingQuality = 'high';
  for (const l of layers) {
    const r = framed(l.pic.width, l.pic.height, w, h, l.fit);
    g.drawImage(l.pic, r.x, r.y, r.w, r.h);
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
