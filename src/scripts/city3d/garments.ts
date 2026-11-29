/*
 * His wardrobe at home (docs/house-detail-plan.md Phase 1), DOM-free: what hangs in the dressing room and how each
 * piece is cut. The rails hold the wardrobe's own tops (profile-data.ts `KINDS`), each once, side on; his look's top
 * hangs face out at the front in his colours, his bottoms folded over its hanger's bar; the shoe wall holds every
 * style of shoe in pairs, his first; the cap rail every hat, his first. `LOOK_FEED` is how the drawing (home3d.ts, in
 * the south's chunk) hears his look: index.ts sets it from the profile, as tycoon-boot.ts sets the trophy wall's.
 */
import { BOTTOMS, HATS, KINDS, SHOE_STYLES, type Bottoms, type Hat, type Look, type LookKind, type ShoeStyle } from '../net/profile-data';

/** How a top is cut, for its modelled shape on a hanger */
export interface Cut {
  /** Its length, from the hanger's shoulders down (in the house's own units: a rail's drop is about 0.62) */
  len: number;
  /** Its body's thickness (a puffer's fat, a tee's thin) */
  thick: number;
  sleeves: 'long' | 'short' | 'none';
  /** A hood at its back */
  hood: boolean;
  /** Its neck: a crew neck, a collar, a suit's lapels, a stand-up collar, or none */
  neck: 'crew' | 'collar' | 'lapel' | 'stand' | 'none';
  /** Open down its front (the trim colour showing in a line) */
  open: boolean;
  /** Bright reflective bands round it (the hi-vis) */
  bands: boolean;
}
const cut = (len: number, thick: number, sleeves: Cut['sleeves'], neck: Cut['neck'], o: Partial<Cut> = {}): Cut => ({ len, thick, sleeves, neck, hood: false, open: false, bands: false, ...o });
export const CUTS: Record<LookKind, Cut> = {
  suit: cut(0.42, 0.05, 'long', 'lapel', { open: true }),
  blazer: cut(0.42, 0.05, 'long', 'lapel', { open: true }),
  double: cut(0.44, 0.06, 'long', 'lapel'),
  overcoat: cut(0.6, 0.07, 'long', 'lapel', { open: true }),
  waistcoat: cut(0.3, 0.04, 'none', 'crew', { open: true }),
  shirt: cut(0.4, 0.03, 'long', 'collar', { open: true }),
  tee: cut(0.34, 0.025, 'short', 'crew'),
  hoodie: cut(0.38, 0.06, 'long', 'crew', { hood: true }),
  track: cut(0.36, 0.045, 'long', 'stand', { open: true }),
  varsity: cut(0.36, 0.06, 'long', 'stand', { open: true }),
  puffer: cut(0.38, 0.11, 'long', 'stand', { open: true }),
  vest: cut(0.34, 0.09, 'none', 'stand', { open: true }),
  bomber: cut(0.34, 0.07, 'long', 'stand', { open: true }),
  coach: cut(0.38, 0.04, 'long', 'collar', { open: true }),
  shell: cut(0.4, 0.05, 'long', 'stand', { hood: true, open: true }),
  trucker: cut(0.34, 0.06, 'long', 'collar', { open: true }),
  hivis: cut(0.36, 0.03, 'none', 'crew', { open: true, bands: true }),
  hivisjacket: cut(0.4, 0.06, 'long', 'stand', { open: true, bands: true }),
  chore: cut(0.4, 0.05, 'long', 'collar', { open: true }),
  coveralls: cut(0.62, 0.05, 'long', 'collar', { open: true }),
};

/** The colours the rest hang in (made up, in his palette: blacks and greys, cream, cognac, his green and magenta) */
const RAIL_COLOURS = ['#1d1c22', '#33313b', '#55525e', '#e9e1d2', '#a0602f', '#2f5546', '#8a8592', '#1f3a5a', '#7a5236', '#5a2f3a', '#c9c4b8', '#2a2a30'];
/** And their trim (collars, cuffs, the line down an open front) */
const TRIM = ['#e9e1d2', '#1d1c22', '#8a8592', '#a0602f'];

export interface Hung {
  kind: LookKind;
  colour: string;
  trim: string;
  /** His own (the look he's wearing): face out at the front */
  mine: boolean;
}
/**
 * The dressing room's rails: his look's top first (face out, his colours), then every other kind of top once, side on,
 * in turn through the rail's colours (`low`: every other one, for the phone tier)
 */
export function railOf(look: Look | null, low = false): Hung[] {
  const mine: Hung[] = look ? [{ kind: look.kind, colour: look.top, trim: look.kind === 'suit' || look.kind === 'shirt' ? look.shirt : look.ink, mine: true }] : [];
  const rest = KINDS.filter((k) => k !== look?.kind).map((kind, i): Hung => ({ kind, colour: RAIL_COLOURS[i % RAIL_COLOURS.length], trim: TRIM[i % TRIM.length], mine: false }));
  return [...mine, ...(low ? rest.filter((_, i) => i % 2 === 0) : rest)];
}

/** His bottoms, folded over his hanger's bar (or none: coveralls cover the legs) */
export function foldedOf(look: Look | null): { bottoms: Bottoms; colour: string } | null {
  if (!look || look.kind === 'coveralls') return null;
  return { bottoms: look.bottoms ?? BOTTOMS[0], colour: look.bottom };
}

export interface Pair {
  style: ShoeStyle;
  colour: string;
  /** The sole's */
  sole: string;
  mine: boolean;
}
const SHOE_COLOURS = ['#f1eee8', '#1d1c22', '#d42b2b', '#a0602f', '#55525e', '#e9e1d2', '#2f5546', '#4a2f1d'];
/** The shoe wall: every style once, his first in his colour; `n` pairs in all, the styles round again */
export function shoesOf(look: Look | null, n: number): Pair[] {
  const order = look ? [look.shoeStyle, ...SHOE_STYLES.filter((s) => s !== look.shoeStyle)] : [...SHOE_STYLES];
  return Array.from({ length: n }, (_, i): Pair => {
    const style = order[i % order.length];
    const isMine = !!look && i === 0;
    const colour = isMine ? look!.shoes : SHOE_COLOURS[(i * 3) % SHOE_COLOURS.length];
    const dark = style === 'dress' || style === 'loafer' || style === 'derby' || style === 'boot';
    return { style, colour, sole: dark ? '#2a1d14' : '#f1eee8', mine: isMine };
  });
}

/** The cap rail: every hat once, his first in his colour */
export function hatsOf(look: Look | null): { hat: Hat; colour: string; mine: boolean }[] {
  const first = look?.hat ?? null;
  const order = first ? [first, ...HATS.filter((h) => h !== first)] : [...HATS];
  const cols = ['#d42b2b', '#1d1c22', '#2f5546', '#e9e1d2', '#33313b', '#a0602f', '#f5c400'];
  return order.map((hat, i) => ({ hat, colour: i === 0 && first ? look!.hatColor : hat === 'hardhat' ? '#f5c400' : cols[i % cols.length], mine: i === 0 && !!first }));
}

/** What of a look the wardrobe shows: the same key, the same wardrobe (so it's drawn again only when that changes) */
export const wardrobeKey = (l: Look | null) => (l ? [l.kind, l.top, l.shirt, l.ink, l.bottoms, l.bottom, l.shoeStyle, l.shoes, l.hat, l.hatColor].join('|') : '');

/** The feed between the profile and the drawing: `set()` from the profile's side, `on()` from the drawing's */
export function createLookFeed() {
  let look: Look | null = null;
  let key = '';
  const fns = new Set<(look: Look | null) => void>();
  return {
    /** His look as it is now; listeners hear only if what the wardrobe shows changed */
    set(l: Look) {
      const k = wardrobeKey(l);
      if (k === key) return;
      look = l;
      key = k;
      for (const fn of fns) fn(look);
    },
    get: () => look,
    /** Hear of changes, and at once of what's there; returns the way to stop */
    on(fn: (look: Look | null) => void) {
      fns.add(fn);
      fn(look);
      return () => fns.delete(fn);
    },
  };
}
export const LOOK_FEED = createLookFeed();
