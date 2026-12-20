/**
 * A film's frame for an export (docs/film-plan.md Phase 3d): what's drawn over the city's picture, laid out at the
 * export's size as the director's overlay lays it out on the page (director.ts's CSS: the wide-screen bars, the fade
 * to black, the cards). The page's sizes are taken as a 1280 by 720 picture has them (the recorder's, `npm run film`)
 * and scaled to the export, so 720p and 1080p frame alike.
 *
 * DOM-free: the view (filmexport.ts) draws it, measuring the words with its canvas.
 */
import { blackAt, cardsAt, WIDE, type Card, type Film } from './film';

/** The sizes an export comes in (16:9: the owner's pick, 2026-12-20) */
export const EXPORT_SIZES = { '720p': [1280, 720], '1080p': [1920, 1080] } as const;
export type ExportSize = keyof typeof EXPORT_SIZES;
/** The picture the page's sizes are read at */
const BASE_W = 1280;
const REM = 16;

/** CSS's clamp(), at the base picture (`vw`: a hundredth of its width) */
const clampVw = (lo: number, vw: number, hi: number) => Math.max(lo * REM, Math.min((vw * BASE_W) / 100, hi * REM));

/** A card's words: their size (px), their line height (of the size), their spacing (of the size) */
export interface CardText {
  text: string;
  px: number;
  line: number;
  spacing: number;
}
export interface CardDraw {
  card: Card;
  alpha: number;
  /** Its middle (px from the top), the widest its words go, the gap between its parts */
  y: number;
  maxW: number;
  gap: number;
  /** A logo card's logo's width (its height from the picture's own shape) */
  logoW?: number;
  title?: CardText;
  sub?: CardText;
}
export interface FrameOverlay {
  /** The bars' height (px, top and bottom) */
  bar: number;
  /** Black over it all (0 to 1) */
  black: number;
  cards: CardDraw[];
}

/** What's drawn over the picture `t` seconds into the film at `w` by `h` */
export function frameOverlay(f: Film, t: number, w: number, h: number): FrameOverlay {
  const k = w / BASE_W;
  const bar = f.bars && h > 0 && w / h > 1.2 ? Math.max(0, Math.round((h - w / WIDE) / 2)) : 0;
  const cards = cardsAt(f, t).map(({ card, alpha }): CardDraw => {
    const d: CardDraw = {
      card,
      alpha,
      y: h * (card.place === 'low' ? 0.74 : 0.5),
      maxW: Math.min(0.86 * BASE_W, 980) * k,
      gap: 0.4 * REM * k,
    };
    if (card.kind === 'logo') d.logoW = Math.min((62 * BASE_W) / 100, 620) * k;
    else if (card.text) d.title = { text: card.text.toUpperCase(), px: (card.kind === 'line' ? clampVw(1.5, 4.6, 3.4) : clampVw(2, 7, 5.6)) * k, line: 0.95, spacing: 0.04 };
    if (card.sub) d.sub = { text: card.sub.toUpperCase(), px: clampVw(0.8, 1.9, 1.35) * k, line: 1.2, spacing: 0.18 };
    return d;
  });
  return { bar, black: blackAt(f, t), cards };
}

/** Words broken into lines no wider than `max`, by `measure` (a word wider on its own has a line to itself) */
export function wrapLines(text: string, max: number, measure: (s: string) => number): string[] {
  const lines: string[] = [];
  let cur = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = cur ? `${cur} ${word}` : word;
    if (cur && measure(next) > max) {
      lines.push(cur);
      cur = word;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}

/** The export's frames a second, and how many frames a film is */
export const EXPORT_FPS = 30;
export const exportFrames = (length: number, fps = EXPORT_FPS) => Math.max(1, Math.ceil(length * fps - 1e-6));
/** A frame's moment (µs, as the encoder has it) */
export const frameTime = (i: number, fps = EXPORT_FPS) => Math.round((i * 1e6) / fps);
/** A key frame every this many seconds (where a viewer can jump in) */
export const KEY_EVERY = 2;
/** The bits a second an export is encoded at, by its height (H.264: plenty for a city with fine ink lines) */
export const exportBitrate = (h: number) => (h >= 1080 ? 12e6 : 6e6);
/** The H.264 profiles tried, best first (High, Main, Baseline: all level 4, to 1080p at 30) */
export const EXPORT_CODECS = ['avc1.640028', 'avc1.4d0028', 'avc1.42e028'] as const;
/** The file's name: the film's, made safe */
export const exportName = (name: string, size: ExportSize) => `${name.replace(/[^\w -]+/g, '').trim().replace(/\s+/g, '-').toLowerCase() || 'film'}-${size}.mp4`;
