/*
 * The editor's effects as numbers (docs/editor-plan.md Phase 3): a clip's look, and how a picture moves through an
 * action join. What's drawn from them is fx.ts's. All worked from the frame, never the clock or chance, so the film
 * made is the film watched. DOM-free, tested in tests/cut.test.ts.
 */

/** Each part of a look: its name, and whether it goes both ways (-1 to 1) or only up (0 to 1) */
export const LOOKS = {
  bright: { name: 'Brightness', both: true },
  contrast: { name: 'Contrast', both: true },
  colour: { name: 'Colour', both: true },
  sunset: { name: 'Sunset', both: false },
  vignette: { name: 'Vignette', both: false },
  grain: { name: 'Grain', both: false },
  glow: { name: 'Glow', both: false },
  split: { name: 'Colour split', both: false },
  scan: { name: 'Scan lines', both: false },
  shake: { name: 'Shake', both: false },
} as const;
export type LookKey = keyof typeof LOOKS;
export const LOOK_KEYS = Object.keys(LOOKS) as LookKey[];
export type Look = Record<LookKey, number>;
export const NO_LOOK: Look = { bright: 0, contrast: 0, colour: 0, sunset: 0, vignette: 0, grain: 0, glow: 0, split: 0, scan: 0, shake: 0 };

/** Ready-made ones, to start from */
export const PRESETS = {
  none: { name: 'None', look: {} },
  punchy: { name: 'Punchy', look: { contrast: 0.3, colour: 0.35, vignette: 0.2 } },
  sunset: { name: 'Sunset', look: { sunset: 0.7, contrast: 0.12, colour: 0.1, vignette: 0.25 } },
  noir: { name: 'Black & white', look: { colour: -1, contrast: 0.35, vignette: 0.45, grain: 0.3 } },
  neon: { name: 'Neon', look: { glow: 0.6, colour: 0.4, contrast: 0.15, split: 0.12 } },
  glitch: { name: 'Glitch', look: { split: 0.6, scan: 0.5, shake: 0.3, grain: 0.2 } },
} as const satisfies Record<string, { name: string; look: Partial<Look> }>;
export type Preset = keyof typeof PRESETS;
export const lookOf = (p: Preset): Look | null => cleanLook(PRESETS[p].look);
/** Which ready-made look this is ('' for one changed by hand) */
export function presetOf(l: Look | null): Preset | '' {
  const is = JSON.stringify(cleanLook(l));
  return (Object.keys(PRESETS) as Preset[]).find((p) => JSON.stringify(lookOf(p)) === is) ?? '';
}

/** A look read back, each part within its range (null: nothing to it) */
export function cleanLook(raw: unknown): Look | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<Record<LookKey, unknown>>;
  const out = { ...NO_LOOK };
  for (const k of LOOK_KEYS) {
    const v = r[k];
    if (typeof v === 'number' && Number.isFinite(v)) out[k] = Math.round(Math.max(LOOKS[k].both ? -1 : 0, Math.min(1, v)) * 100) / 100 || 0;
  }
  return LOOK_KEYS.some((k) => out[k]) ? out : null;
}

/** Where a picture is in the frame and how it's smeared: lengths are of the frame (1: all the way across) */
export interface Move {
  x: number;
  y: number;
  scale: number;
  /** Smeared along x; smeared out from the middle */
  blur: number;
  zoom: number;
  /** Torn into shifted strips (0 to 1) */
  glitch: number;
  /** Turned a little (radians) */
  turn: number;
}
export const STILL_MOVE: Move = { x: 0, y: 0, scale: 1, blur: 0, zoom: 0, glitch: 0, turn: 0 };

const ease = (p: number, n: number) => (p < 0.5 ? (2 * p) ** n / 2 : 1 - (2 - 2 * p) ** n / 2);
/** How sharply a whip turns: slow away, a rush through the middle, slow in */
const WHIP = 4;
/** The longest a smear gets, of the frame */
const SMEAR = 0.45;

/** How the picture going (`next` false) or coming moves, `p` of the way through a join (0 to 1) that's `len` frames long */
export function moveIn(kind: string, next: boolean, p: number, len: number): Move | null {
  switch (kind) {
    case 'slide':
      return { ...STILL_MOVE, x: (next ? 1 : 0) - ease(p, 3) };
    case 'whip': {
      const speed = (ease(Math.min(1, p + 0.5 / len), WHIP) - ease(Math.max(0, p - 0.5 / len), WHIP)) * 0.9;
      return { ...STILL_MOVE, x: (next ? 1 : 0) - ease(p, WHIP), blur: Math.min(SMEAR, speed) };
    }
    case 'zoom': {
      // (in and in again: up past the frame, then from small up to it)
      const q = next ? 2 - 2 * p : 2 * p;
      return { ...STILL_MOVE, scale: next ? 1 - 0.45 * q ** 3 : 1 + 0.9 * q ** 3, zoom: 0.4 * q ** 2 };
    }
    case 'glitch':
      return { ...STILL_MOVE, glitch: 1 - Math.abs(2 * p - 1) };
    default:
      return null;
  }
}
/** The light over a flash or a dip, `p` of the way through */
export function washIn(kind: string, p: number): { white: boolean; k: number } | null {
  if (kind === 'black' || kind === 'white') return { white: kind === 'white', k: 1 - Math.abs(2 * p - 1) };
  // (up in a snap, down in its own time)
  if (kind === 'flash') return { white: true, k: 0.92 * (p < 0.5 ? (2 * p) ** 4 : (2 - 2 * p) ** 2) };
  return null;
}

/** A shake at a frame: a hand's on the camera, not a jolt at random; drawn in a little so no edge shows */
export function shakeAt(f: number, amount: number): Move {
  const a = amount * 0.022;
  return {
    ...STILL_MOVE,
    x: a * (0.6 * Math.sin(f * 1.13) + 0.4 * Math.sin(f * 1.97 + 1.3)),
    y: a * (0.6 * Math.sin(f * 1.41 + 0.7) + 0.4 * Math.sin(f * 2.23 + 2.1)),
    scale: 1 + 3 * a,
    turn: a * 0.35 * Math.sin(f * 0.83 + 0.4),
  };
}
/** A picture moved by both */
export const together = (a: Move, b: Move): Move => ({ x: a.x + b.x, y: a.y + b.y, scale: a.scale * b.scale, blur: a.blur + b.blur, zoom: a.zoom + b.zoom, glitch: Math.max(a.glitch, b.glitch), turn: a.turn + b.turn });
/** How often a glitch's strips change (frames): few enough that it never flickers */
export const TEAR = 5;
