/*
 * The photo studio's and the photo booth's picture, as rules (docs/emporium-plan.md Phase 14: strike an emote under the
 * lights for a comic-style picture to save). DOM-free (on `DOM_FREE`), tested in tests/photo.test.ts; studio-ui.ts
 * takes the shot and draws the frame from these.
 *
 * - **The poses** (`POSES`): walk mode's emotes (emotes.ts), and how long into each the shot is taken (`at`): the
 *   wave's hand up, the cheer's arms high, the salute held, the dance mid-step.
 * - **The look** (`comicPixels()`): each colour stepped to a few levels (`LEVELS`), a little more saturated, and
 *   halftone dots laid over the darker parts on a fixed grid (`DOT`), as a printed comic's.
 * - **The frame** (`photoLayout()`): a portrait page (`PHOTO`), the shot in an ink-edged panel, a burst word in a
 *   star at its corner (`BURSTS`, the button's pick or in turn) and a caption box under it (`CAPTIONS`: made up, no
 *   name but the city's and the Emporium's, never a number).
 */

export const POSES = [
  { id: 'wave', name: 'Wave', at: 0.7 },
  { id: 'cheer', name: 'Cheer', at: 0.8 },
  { id: 'salute', name: 'Salute', at: 0.9 },
  { id: 'dance', name: 'Dance', at: 1.4 },
] as const;
export type PoseId = (typeof POSES)[number]['id'];
export const BURSTS = ['POW!', 'ZAP!', 'WOW!', 'BOOM!'] as const;
export type PhotoKind = 'studio' | 'booth';
export const CAPTIONS: Record<PhotoKind, string> = { studio: 'Live at the Emporium', booth: 'Sector 7, from the sky deck' };
/** The page: its size (portrait), the panel's border and gap, the caption box's height */
export const PHOTO = { w: 1080, h: 1350, border: 10, gap: 36, caption: 150 } as const;
export const LEVELS = 5;
export const DOT = 6;

/** Where the shot, the caption box and the burst go on the page */
export function photoLayout(w = PHOTO.w, h = PHOTO.h) {
  const g = PHOTO.gap;
  const img = { x: g, y: g, w: w - 2 * g, h: h - 3 * g - PHOTO.caption };
  const caption = { x: g, y: img.y + img.h + g, w: w - 2 * g, h: PHOTO.caption };
  const burst = { x: img.x + img.w - 170, y: img.y + 150, r: 130 };
  return { img, caption, burst };
}

/** The part of a `sw` × `sh` shot to fill a `w` × `h` panel: the middle, cut to its shape */
export function cropFor(sw: number, sh: number, w: number, h: number): { sx: number; sy: number; sw: number; sh: number } {
  const want = w / h;
  if (sw / sh > want) {
    const cw = sh * want;
    return { sx: (sw - cw) / 2, sy: 0, sw: cw, sh };
  }
  const ch = sw / want;
  return { sx: 0, sy: (sh - ch) / 2, sw, sh: ch };
}

const step = (v: number) => Math.round((v / 255) * (LEVELS - 1)) * (255 / (LEVELS - 1));
/** The comic look, in place on RGBA pixels `w` wide: stepped colours, a touch more saturated, halftone in the darks */
export function comicPixels(d: Uint8ClampedArray, w: number, h: number): void {
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const k = (y * w + x) * 4;
      let [r, g, b] = [d[k], d[k + 1], d[k + 2]];
      const l = 0.299 * r + 0.587 * g + 0.114 * b;
      // (saturation up by a quarter, round the pixel's own light)
      [r, g, b] = [r, g, b].map((c) => Math.max(0, Math.min(255, l + (c - l) * 1.25)));
      [r, g, b] = [step(r), step(g), step(b)];
      // (a dot on the grid, its size by how dark it is: none in the lights)
      const dark = Math.max(0, 1 - l / 140);
      if (dark > 0) {
        const cx = Math.floor(x / DOT) * DOT + DOT / 2;
        const cy = Math.floor(y / DOT) * DOT + DOT / 2;
        if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) < (DOT / 2) * dark) [r, g, b] = [r * 0.35, g * 0.35, b * 0.35];
      }
      d[k] = r;
      d[k + 1] = g;
      d[k + 2] = b;
    }
}

/** A star's points round (x, y): `n` points between `r` and `inner` × r, turned `a` */
export function starPoints(x: number, y: number, r: number, n = 12, inner = 0.68, a = 0.2): [number, number][] {
  return Array.from({ length: n * 2 }, (_, k) => {
    const rr = k % 2 ? r * inner : r;
    const t = a + (k / (n * 2)) * Math.PI * 2;
    return [x + Math.cos(t) * rr, y + Math.sin(t) * rr] as [number, number];
  });
}
