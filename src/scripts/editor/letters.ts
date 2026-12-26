/*
 * The editor's titles drawn (docs/editor-plan.md Phase 2): each one a picture the size of the frame, see-through round
 * its words, so the player and the export lay it over a cut as they would any other. In the site's own faces, the film
 * look as the trailer's cards are (filmexport.ts). Drawn once and kept until its words or the frame change.
 */
import type { Pic } from './media';
import { layTitle, TITLE_COLOURS, type Face, type Title } from './title';

/** How many are kept (a frame's worth of pixels each) */
const KEPT = 6;
const WEIGHT: Record<Face, number> = { display: 800, pixel: 700, body: 600 };
const kept = new Map<string, Pic>();
const loaded = new Map<string, Promise<unknown>>();
let logo: HTMLImageElement | null = null;

const families = () => {
  const css = getComputedStyle(document.documentElement);
  const of = (name: string, or: string) => css.getPropertyValue(name).trim() || or;
  return { display: of('--font-display', 'sans-serif'), pixel: of('--font-pixel', '"Pixelify Sans", monospace'), body: of('--font-body', 'sans-serif') };
};
let faces: Record<Face, string> | null = null;

/** The letters these titles use, and the logo, all in: true when any are new, so what's drawn is worth drawing again */
export async function lettersIn(titles: readonly Title[], logoSrc: string): Promise<boolean> {
  faces ??= families();
  const waits: Promise<unknown>[] = [];
  const need = (key: string, get: () => Promise<unknown>) => {
    if (loaded.has(key)) return;
    const p = get().catch(() => undefined);
    loaded.set(key, p);
    waits.push(p);
  };
  for (const t of titles) {
    // (a face comes in parts, by the letters asked for)
    const text = `${t.text} ${t.sub}`;
    const all = [...new Set(text + text.toUpperCase())].sort().join('');
    for (const f of Object.keys(WEIGHT) as Face[]) need(f + all, () => document.fonts.load(`${WEIGHT[f]} 40px ${faces![f]}`, all));
    if (t.look === 'logo' && logoSrc)
      need('logo', async () => {
        const img = new Image();
        img.src = logoSrc;
        await img.decode();
        logo = img;
      });
  }
  if (!waits.length) {
    await Promise.all(loaded.values());
    return false;
  }
  await Promise.all(waits);
  kept.clear();
  return true;
}

/** A title's picture for a frame this size */
export function titlePic(t: Title, w: number, h: number): Pic {
  const key = JSON.stringify([t, w, h]);
  const was = kept.get(key);
  if (was) {
    kept.delete(key);
    kept.set(key, was);
    return was;
  }
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d')!;
  const fonts = (faces ??= families());
  const set = (face: Face, px: number, spacing: number) => {
    g.font = `${WEIGHT[face]} ${px}px ${fonts[face]}`;
    (g as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${spacing.toFixed(2)}px`;
  };
  const l = layTitle(t, w, h, logo ? logo.naturalWidth / logo.naturalHeight : 2, (s, face, px, spacing) => {
    set(face, px, spacing);
    return g.measureText(s).width;
  });
  if (l.logo && logo) {
    g.shadowColor = 'rgb(0 0 0 / 0.7)';
    g.shadowBlur = l.logo.w * 0.03;
    g.drawImage(logo, (w - l.logo.w) / 2, l.logo.y, l.logo.w, l.logo.h);
  }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const colour = TITLE_COLOURS[t.colour];
  for (const line of l.lines) {
    set(line.face, line.px, line.spacing);
    // (the space after the last letter isn't seen)
    const x = w / 2 + line.spacing / 2;
    // (white letters over the trailer's cyan: its glow and its small line)
    const glow = t.colour === 'white' ? TITLE_COLOURS.cyan : colour;
    g.fillStyle = line.sub && t.look !== 'plain' ? glow : colour;
    if (t.look === 'arcade' && !line.sub) {
      // (the menus' hard shadow, no blur)
      g.shadowBlur = 0;
      g.shadowColor = '#000';
      g.shadowOffsetX = g.shadowOffsetY = Math.max(1, line.px * 0.07);
      g.fillText(line.text, x, line.y);
      g.shadowOffsetX = g.shadowOffsetY = 0;
      continue;
    }
    if (t.look === 'film' && !line.sub) {
      g.shadowColor = glow;
      g.shadowBlur = line.px * 0.12;
      g.fillText(line.text, x, line.y);
    }
    g.shadowColor = 'rgb(0 0 0 / 0.85)';
    g.shadowBlur = line.px * (line.sub ? 0.6 : 0.35);
    g.fillText(line.text, x, line.y);
  }
  kept.set(key, canvas);
  if (kept.size > KEPT) kept.delete(kept.keys().next().value!);
  return canvas;
}
