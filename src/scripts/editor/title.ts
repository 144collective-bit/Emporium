/*
 * The editor's titles (docs/editor-plan.md Phase 2): what a title says and how it looks, and where its words go in a
 * frame of any size. Sizes are of the frame's shorter side, so a title's as big on a phone's shape as on a wide one.
 * DOM-free (the words are measured by whoever draws them: draw.ts), tested in tests/cut.test.ts.
 */

/** `film`: the trailer's cards; `arcade`: the menus' pixels; `plain`; `logo`: the game's own title logo over the small line */
export const TITLE_LOOKS = { film: 'Film', arcade: 'Arcade', plain: 'Plain', logo: 'Logo' } as const;
export type TitleLook = keyof typeof TITLE_LOOKS;
export const TITLE_PLACES = { top: 'Top', middle: 'Middle', low: 'Low' } as const;
export type TitlePlace = keyof typeof TITLE_PLACES;
/** The game's own colours: its menus' text, coin, red and green, and the trailer's cyan */
export const TITLE_COLOURS = { white: '#ffffff', coin: '#ffc531', cyan: '#00e5ff', red: '#ff5a36', green: '#7bd88f' } as const;
export type TitleColour = keyof typeof TITLE_COLOURS;
export const TITLE_SIZE = { min: 0.5, max: 2 };
const TEXT_MAX = 120;

export interface Title {
  text: string;
  /** The small line under it */
  sub: string;
  look: TitleLook;
  place: TitlePlace;
  colour: TitleColour;
  size: number;
}
export const newTitle = (): Title => ({ text: 'Your title', sub: '', look: 'film', place: 'middle', colour: 'white', size: 1 });

const one = <T extends object>(of: T, v: unknown, or: keyof T): keyof T => (typeof v === 'string' && Object.hasOwn(of, v) ? (v as keyof T) : or);
export function cleanTitle(raw: unknown): Title | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<Title>;
  const text = (v: unknown) => (typeof v === 'string' ? v.slice(0, TEXT_MAX) : '');
  return {
    text: text(r.text),
    sub: text(r.sub),
    look: one(TITLE_LOOKS, r.look, 'film'),
    place: one(TITLE_PLACES, r.place, 'middle'),
    colour: one(TITLE_COLOURS, r.colour, 'white'),
    size: typeof r.size === 'number' && Number.isFinite(r.size) ? Math.max(TITLE_SIZE.min, Math.min(TITLE_SIZE.max, r.size)) : 1,
  };
}

/** Which face a line's in: the trailer's, the menus' pixels, the site's own */
export type Face = 'display' | 'pixel' | 'body';
export interface TitleLine {
  text: string;
  face: Face;
  px: number;
  /** Its middle (px from the top), and the space between its letters (px) */
  y: number;
  spacing: number;
  sub: boolean;
}
export interface TitleLayout {
  lines: TitleLine[];
  logo: { w: number; h: number; y: number } | null;
}
/** The words broken to fit, each line's own breaks kept; one too long on its own is left whole */
function wrap(text: string, max: number, measure: (s: string) => number): string[] {
  return text.split('\n').flatMap((part) => {
    const out: string[] = [];
    let line = '';
    for (const word of part.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (line && measure(next) > max) {
        out.push(line);
        line = word;
      } else line = next;
    }
    return line ? [...out, line] : out;
  });
}
const FACES: Record<TitleLook, { face: Face; px: number; line: number; spacing: number; caps: boolean }> = {
  film: { face: 'display', px: 0.125, line: 0.98, spacing: 0.04, caps: true },
  arcade: { face: 'pixel', px: 0.095, line: 1.1, spacing: 0.03, caps: true },
  plain: { face: 'body', px: 0.07, line: 1.2, spacing: 0, caps: false },
  logo: { face: 'display', px: 0.125, line: 1, spacing: 0.04, caps: true },
};

/** How much of the frame's height a title may take */
const TALL = 0.9;

/** A title laid out in a frame. `logo`: its picture's width over its height. `measure`: a line's width in a face at a size, its letters spaced */
export function layTitle(t: Title, w: number, h: number, logo: number, measure: (s: string, face: Face, px: number, spacing: number) => number): TitleLayout {
  // (more words than there's room for at its size: brought down till they fit)
  let k = 1;
  for (let i = 0; i < 12; i++) {
    const { layout, all } = layAt(t, w, h, logo, measure, k);
    if (all <= h * TALL) return layout;
    k *= Math.max(0.6, Math.min(0.96, Math.sqrt((h * TALL) / all)));
  }
  return layAt(t, w, h, logo, measure, k).layout;
}
function layAt(t: Title, w: number, h: number, logo: number, measure: (s: string, face: Face, px: number, spacing: number) => number, k: number): { layout: TitleLayout; all: number } {
  const side = Math.min(w, h) * k;
  const max = w * 0.88;
  const f = FACES[t.look];
  const caps = (s: string) => (f.caps ? s.toUpperCase() : s);
  /** Lines of one size, brought down until the widest fits */
  const set = (text: string, face: Face, px: number, spacing: number) => {
    let size = px;
    let lines = wrap(text, max, (s) => measure(s, face, size, size * spacing));
    const widest = Math.max(0, ...lines.map((l) => measure(l, face, size, size * spacing)));
    if (widest > max) {
      size *= max / widest;
      lines = wrap(text, max * 1.001, (s) => measure(s, face, size, size * spacing));
    }
    return { size, lines };
  };
  const parts: { h: number; put(top: number): void }[] = [];
  const out: TitleLayout = { lines: [], logo: null };
  const words = (text: string, face: Face, px: number, line: number, spacing: number, sub: boolean) => {
    const s = set(text, face, px, spacing);
    if (!s.lines.length) return;
    parts.push({
      h: s.lines.length * s.size * line,
      put: (top) => s.lines.forEach((l, i) => out.lines.push({ text: l, face, px: s.size, y: top + s.size * line * (i + 0.5), spacing: s.size * spacing, sub })),
    });
  };
  if (t.look === 'logo') {
    const lw = Math.min(max, side * 0.86 * t.size);
    parts.push({ h: lw / logo, put: (top) => (out.logo = { w: lw, h: lw / logo, y: top }) });
  } else words(caps(t.text), f.face, side * f.px * t.size, f.line, f.spacing, false);
  if (t.sub.trim()) words(caps(t.sub), t.look === 'plain' ? 'body' : 'pixel', side * 0.034 * Math.sqrt(t.size), 1.3, t.look === 'plain' ? 0 : 0.16, true);
  const gap = side * 0.018;
  const all = parts.reduce((s, p) => s + p.h, 0) + gap * Math.max(0, parts.length - 1);
  const mid = t.place === 'top' ? h * 0.2 : t.place === 'low' ? h * 0.78 : h * 0.5;
  // (never off the frame, however much it says)
  let top = Math.max(h * 0.05, Math.min(h * 0.95 - all, mid - all / 2));
  for (const p of parts) {
    p.put(top);
    top += p.h + gap;
  }
  return { layout: out, all };
}
