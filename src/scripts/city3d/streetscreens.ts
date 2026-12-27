/*
 * Uptown's LED screens and neon blades (streetlife.ts has its carts and people). DOM-free, and apart because only
 * Uptown's chunk draws them: the start-up code doesn't carry them.
 */
import { HIGHRISES, PODIUM } from './highrise';
import { FRONTAGES } from './streetlevel';
import { lenOf, onFront, type Screen, SCREEN_WALLS, type Blade } from './streetlife';

/* ---------- Screens ---------- */

/** The slides every screen shows in turn (fixed made-up copy; streetlife3d.ts paints them), how long each stays */
export const SLIDES = ['UPTOWN NIGHTS', 'SECTOR 7', 'GOOD MORNING UPTOWN', 'CIRCLE THEATRE', 'THE SKY DECK', 'MARBLE CAFÉ', 'RIVER BUS · ALL ABOARD', 'GAME ON'];

export const SLIDE_SECONDS = 7;

/** How far off the wall a screen's face stands (its frame behind it), the gap over the shopfronts, under the cornice */
export const SCREEN = { off: 0.18, frame: 0.12, over: PODIUM.h + 0.5, under: 0.9, side: 0.7 };

export const SCREENS: Screen[] = SCREEN_WALLS.flatMap(([id, side], i): Screen[] => {
  const f = FRONTAGES.find((q) => q.tower === id && q.side === side);
  const t = HIGHRISES.find((h) => h.id === id);
  if (!f || !t?.base) return [];
  const room = t.base.h - SCREEN.under - SCREEN.over;
  const w = Math.min(lenOf(f) - 2 * SCREEN.side, 2 * room);
  const h = w / 2;
  const [x, z] = onFront(f, lenOf(f) / 2, SCREEN.off);
  return [{ tower: id, x, z, n: f.n, w, h, y: t.base.h - SCREEN.under - h, slide: (i * 3) % SLIDES.length }];
});

/* ---------- Neon blades ---------- */

export const BLADE_WORDS = ['BAR', 'JAZZ', 'GRILL', 'SUSHI', 'LOUNGE', 'DINER', 'NOODLE', 'TAPAS', 'OYSTER', 'BISTRO'];

/** How far it reaches out, how high its bottom and top are, how far in from the corner, the margin it needs */
export const BLADE = { out: 0.95, y0: PODIUM.h + 0.3, y1: PODIUM.h + 3.2, corner: 0.45, need: 1.2, thick: 0.12 };

export const BLADES: Blade[] = FRONTAGES.filter((f) => f.char === 'dining' && f.depth >= BLADE.need && f.units.length >= 2).map((f, i) => {
  const [x, z] = onFront(f, BLADE.corner, 0);
  return { tower: f.tower, x, z, n: f.n, word: i % BLADE_WORDS.length };
});
