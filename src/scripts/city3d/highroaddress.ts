/*
 * The High Road's shops dressed (docs/highroad-plan.md, the owner's ask, 2026-12-04: "a street-level pass on the
 * village green and the shops beside it"): what each shop sells and so what's in its window, which keep an awning,
 * which stay open after dark (the rest shuttered), the things out on the sidewalk, and the pocket green on the gap
 * site. DOM-free, drawing-only but for the solids (highroad3d.ts draws it, in the village's lazy chunk; the solids are
 * joined there on the main thread), tested in tests/highroaddress.test.ts.
 *
 * Positions are in a shop's own frame (highroad3d.ts `frameOf()`): x along its front (0 its middle), v out of its
 * front on to the sidewalk; `at(s, x, v)` is the point in the world. The sidewalk is about a metre wide (a Degen
 * about 0.86 tall), its kerb about 0.96 out (`KERB`), the street lamps about 0.5 out (endswood.ts `ENDS_LAMPS`).
 */
import { SHOPS, type Shop } from './highroad';
import { ENDS_LAMPS } from './endswood';
import { FOOTPATHS, SOUTH_CROSSINGS } from './south';
import { ENDS_SPAWNS } from './endsplaces';
import type { Box } from './solids';
import { chainSeg, type ClimbSeg } from './climbable';

type Pt = [number, number];

/** What a shop sells (its window's goods, made up from its name: a sign's never read for it) */
export type Trade = 'barber' | 'grocer' | 'takeaway' | 'cards' | 'pharmacy' | 'cafe' | 'laundrette' | 'phones' | 'chippy' | 'cellar' | 'greengrocer' | 'hardware' | 'homes';
/** Every shop on the parade and in the rows, by its sign */
export const TRADE_OF: Record<string, Trade> = {
  'Parade Cuts': 'barber',
  'Ends Mini Mart': 'grocer',
  'Lucky Star Takeaway': 'takeaway',
  'Circus Cards': 'cards',
  'Parade Pharmacy': 'pharmacy',
  "Rosa's Café": 'cafe',
  'Golden Wing': 'takeaway',
  'Sharp Lines': 'barber',
  'Bubbles Launderette': 'laundrette',
  'Fix-It Phones': 'phones',
  'Brookside Fish Bar': 'chippy',
  'Corner Cellar': 'cellar',
  'Aldwyn Greens': 'greengrocer',
  'Hilltop Hardware': 'hardware',
  // (the homes' office, docs/estate-agent-plan.md step 2: the Page Turners bookshop's before; its door is homeoffice.ts)
  'Endswood Homes': 'homes',
  "Mo's Corner Store": 'grocer',
};
/** Open after dark, lit (the takeaways, the chippy, the corner shops, the homes' office); the rest roll their shutters down at dusk */
export const LATE: readonly Trade[] = ['takeaway', 'chippy', 'grocer', 'homes'];
/** An awning over the window (the café, the greengrocer, the hardware shop, the homes' office: the parade has its canopy) */
export const AWNING: readonly Trade[] = ['cafe', 'greengrocer', 'hardware', 'homes'];

/** The shopfront, in the shop's frame (its x from its middle; heights over its base) */
export const FRONT = {
  /** How far the windows and the door are set back from the wall's face */
  recess: 0.3,
  /** The piers at either end */
  pier: 0.18,
  /** The stall riser under the windows (its top the window's shelf) */
  riser: 0.22,
  /** The shop door's width, the flat's door's (the rows: the flats over), and how far in from the end the flat's is */
  door: 0.6,
  flatDoor: 0.5,
  /** The awning's reach out over the sidewalk (short of the lamps), and the height its front edge hangs down to */
  awningOut: 0.42,
  awningLow: 0.95,
  /** The shutter's box under the fascia: its height */
  shutterBox: 0.12,
} as const;
/** How far out of a shop's front the kerb is (measured: 0.92 to 0.98 all along) */
export const KERB = 0.96;

export interface ShopDress {
  id: string;
  trade: Trade;
  late: boolean;
  awning: boolean;
  /** The shop door's middle along the front (x); the flat's door's (none on the parade) */
  door: number;
  flat: number | null;
}

/** A point of a shop: x along its front from its middle, v out of it */
export const at = (s: Pick<Shop, 'at' | 'face'>, x: number, v: number): Pt => [s.at[0] + s.face[1] * x + s.face[0] * v, s.at[1] - s.face[0] * x + s.face[1] * v];
/** The same back in the shop's frame */
export const local = (s: Pick<Shop, 'at' | 'face'>, p: Pt): Pt => {
  const [dx, dz] = [p[0] - s.at[0], p[1] - s.at[1]];
  return [dx * s.face[1] - dz * s.face[0], dx * s.face[0] + dz * s.face[1]];
};
/** A seeded pick for a shop (0 to 1), the same every time */
const roll = (s: Shop, k: number) => ((Math.sin(s.at[0] * 12.9898 + s.at[1] * 78.233 + k * 37.719) * 43758.5453) % 1 + 1) % 1;

/** The parade's and the rows' shops dressed (the rest of the High Road is as it was) */
export const SHOP_DRESS: ShopDress[] = SHOPS.filter((s) => s.kind === 'row' || s.kind === 'parade').map((s) => {
  const trade = TRADE_OF[s.name];
  const w = s.w / 2;
  // (a row's flat over has its own door at one end; the shop's in the middle of what's left: Rosa's, a place, keeps its
  // door in its middle, where its prompt stands)
  const side = roll(s, 1) < 0.5 ? -1 : 1;
  const flat = s.kind === 'row' && s.id !== 'rosas' ? side * (w - FRONT.pier - FRONT.flatDoor / 2 - 0.05) : null;
  const door = flat == null ? 0 : -side * 0.35;
  return { id: s.id, trade, late: LATE.includes(trade), awning: AWNING.includes(trade), door, flat };
});
export const SHOP_DRESS_OF = new Map(SHOP_DRESS.map((d) => [d.id, d]));
const SHOP_OF = new Map(SHOPS.map((s) => [s.id, s]));

/* ---------- Out on the sidewalk ---------- */

export type StreetKind = 'bin' | 'postbox' | 'bikes' | 'aboard' | 'crates' | 'buckets' | 'bistro' | 'bench';
export interface StreetThing {
  kind: StreetKind;
  /** The shop it stands by */
  shop: string;
  /** Where it stands in that shop's frame (x along, v out) and its size there (along, out, up) */
  x: number;
  v: number;
  size: [number, number, number];
}
/** Each kind's size: along the front, out of it, its height */
export const SIZE: Record<StreetKind, [number, number, number]> = {
  bin: [0.26, 0.26, 0.45],
  postbox: [0.24, 0.24, 0.55],
  bikes: [0.5, 0.08, 0.38],
  aboard: [0.3, 0.2, 0.42],
  crates: [1.2, 0.3, 0.32],
  buckets: [0.55, 0.24, 0.5],
  bistro: [0.75, 0.3, 0.38],
  bench: [0.9, 0.28, 0.4],
};
/** Kept clear: a street lamp's post by this (the way past it), a door's prompt, a crossing, a footpath's end */
export const CLEAR = { lamp: 0.75, door: 0.45, crossing: 1.6, path: 1.2 };

/** What stands there (laid by hand along the parade and the rows, then each kept clear: `clearOf()`) */
const WANT: { shop: string; kind: StreetKind; x: number; v?: number }[] = [
  // (against the fronts: a board out by the door, the greengrocer's crates and the hardware's buckets under the window)
  ...SHOP_DRESS.flatMap((d) => {
    const s = SHOP_OF.get(d.id)!;
    const w = s.w / 2;
    const out: { shop: string; kind: StreetKind; x: number; v?: number }[] = [];
    const away = d.flat == null ? 1 : -Math.sign(d.flat);
    if (['cafe', 'barber', 'grocer', 'pharmacy'].includes(d.trade)) out.push({ shop: d.id, kind: 'aboard', x: d.door + away * (FRONT.door / 2 + 0.35) });
    if (d.trade === 'greengrocer') out.push({ shop: d.id, kind: 'crates', x: d.door + away * (FRONT.door / 2 + 0.8) });
    if (d.trade === 'hardware') out.push({ shop: d.id, kind: 'buckets', x: d.door + away * (FRONT.door / 2 + 0.55) });
    // (the homes' office's before the pier past its window, clear of the cards in it: its name on it is homewindow.ts's)
    if (d.trade === 'homes') out.push({ shop: d.id, kind: 'aboard', x: away * (w - 0.02) });
    return out;
  }),
  // (out at the kerb: the bins, the post box, a cycle stand or two)
  { shop: 'shop-1', kind: 'postbox', x: 1.2, v: KERB - 0.2 },
  { shop: 'shop-2', kind: 'bin', x: -1.4, v: KERB - 0.2 },
  { shop: 'shop-3', kind: 'bikes', x: -1.0, v: KERB - 0.18 },
  { shop: 'rosas', kind: 'bin', x: -1.6, v: KERB - 0.2 },
  { shop: 'shop-11', kind: 'bin', x: 1.2, v: KERB - 0.2 },
  { shop: 'shop-15', kind: 'bin', x: 0.8, v: KERB - 0.2 },
  { shop: 'shop-16', kind: 'bikes', x: -0.8, v: KERB - 0.18 },
  { shop: 'shop-16', kind: 'bikes', x: -1.7, v: KERB - 0.18 },
  // (the Brook & Lantern's tables against its front, either side of its door)
  { shop: 'brook', kind: 'bistro', x: -2.6 },
  { shop: 'brook', kind: 'bistro', x: 2.6 },
  // (and a bench under its window at the Bell Street end: docs/pub-plan.md Phase 1)
  { shop: 'brook', kind: 'bench', x: 3.95 },
];

const lamps: Pt[] = ENDS_LAMPS.map((l) => [l[0], l[1]]);
const crossings: Pt[] = SOUTH_CROSSINGS.map((c) => c.at);
const pathEnds: Pt[] = FOOTPATHS.flatMap((f) => [f.pts[0], f.pts[f.pts.length - 1]]);
const prompts: Pt[] = [...Object.values(ENDS_SPAWNS).map((p): Pt => [p.x, p.z]), ...SHOPS.map((s) => at(s, 0, 0.6))];
const near = (p: Pt, q: Pt) => Math.hypot(p[0] - q[0], p[1] - q[1]);
/** Whether a thing's footprint keeps clear of the lamps, the doors' prompts, the crossings and the footpaths' ends */
export function clearOf(s: Shop, x: number, v: number, size: [number, number, number]): boolean {
  const corners = [-1, 1].flatMap((a) => [-1, 1].map((c) => at(s, x + (a * size[0]) / 2, v + (c * size[1]) / 2)));
  const mid = at(s, x, v);
  const r = Math.hypot(size[0], size[1]) / 2;
  return (
    lamps.every((l) => near(l, mid) > CLEAR.lamp + r) &&
    prompts.every((p) => near(p, mid) > CLEAR.door + r) &&
    crossings.every((c) => corners.every((q) => near(c, q) > CLEAR.crossing)) &&
    pathEnds.every((e) => corners.every((q) => near(e, q) > CLEAR.path))
  );
}
/** The things laid, each kept clear (one that isn't is left out) */
export const STREET: StreetThing[] = WANT.flatMap((t) => {
  const s = SHOP_OF.get(t.shop);
  if (!s) return [];
  const size = SIZE[t.kind];
  // (against the front unless placed: a hand's breadth off it)
  const v = t.v ?? size[1] / 2 + 0.04;
  return clearOf(s, t.x, v, size) ? [{ kind: t.kind, shop: t.shop, x: t.x, v, size }] : [];
});

/* ---------- The pocket green (the gap site) ---------- */

/** The gap site (there's one) */
export const GAP: Shop | undefined = SHOPS.find((s) => s.kind === 'gap');
/**
 * Where the footpath from the close behind crosses the gap site (south.ts `FOOTPATHS`: south-c5-path, which the
 * hoarding had shut), in its frame: its x at the front (v 0) and at the back (v -d). The green's gate and its paved way
 * follow it, the back wall open where it leaves (a site no path crosses: the way down its middle, the wall whole).
 */
function crossing(s: Shop): { front: number; back: number; through: boolean } {
  for (const f of FOOTPATHS) {
    const L = f.pts.map((p) => local(s, p));
    for (let i = 1; i < L.length; i++) {
      const [a, c] = [L[i - 1], L[i]];
      if (Math.min(a[1], c[1]) > -s.d || Math.max(a[1], c[1]) < 0) continue;
      const xAt = (v: number) => a[0] + ((c[0] - a[0]) * (v - a[1])) / (c[1] - a[1]);
      const [front, back] = [xAt(0), xAt(-s.d)];
      if (Math.abs(front) < s.w / 2 - 1.5 && Math.abs(back) < s.w / 2 - 1.5) return { front, back, through: true };
    }
  }
  return { front: 0, back: 0, through: false };
}
export const GREEN_PATH = GAP ? crossing(GAP) : { front: 0, back: 0, through: false };
/** The way's middle across the green at v (0 the front, -d the back) */
export const pathX = (v: number) => (GAP ? GREEN_PATH.front + ((GREEN_PATH.back - GREEN_PATH.front) * -v) / GAP.d : 0);

/** The green, in the gap site's frame (8 along its front, 6 deep: its v negative, into the site) */
export const GREEN = {
  /** Half the gate's opening (on the footpath), the railings' height, half the paved way */
  gate: 0.75,
  railing: 0.42,
  path: 0.55,
  /** The paved strip across from the way to the benches (v from, to) */
  pad: [-3.15, -2.5] as [number, number],
  /** The benches (their middles, facing the street) east of the way, the trees, the planters, the bin, the back
   * wall's height */
  benches: [[1.2, -2.95], [2.7, -2.95]] as Pt[],
  trees: [[2.1, -4.75], [-2.75, -4.1]] as Pt[],
  planters: [[-2.75, -0.75], [3.1, -0.75]] as Pt[],
  bin: [3.5, -2.95] as Pt,
  backWall: 0.5,
} as const;

export const GROUND = 0.15;
const STEP = 0.2;
const HALF = 0.07;
/** A chain of small boxes from a to c (in a shop's frame), its top over the ground */
export function chain(s: Pick<Shop, 'at' | 'face'>, a: Pt, c: Pt, top: number): Box[] {
  const [p, q] = [at(s, a[0], a[1]), at(s, c[0], c[1])];
  const n = Math.max(1, Math.ceil(near(p, q) / STEP));
  return Array.from({ length: n + 1 }, (_, i): Box => {
    const [x, z] = [p[0] + ((q[0] - p[0]) * i) / n, p[1] + ((q[1] - p[1]) * i) / n];
    return [x - HALF, z - HALF, x + HALF, z + HALF, top];
  });
}
/** A thing in a shop's frame as small boxes on a grid over it (a long one's single box would stand far past it where
 * the front isn't square to the world), its top over the ground */
export function boxOf(s: Pick<Shop, 'at' | 'face'>, x: number, v: number, along: number, out: number, h: number): Box[] {
  const [na, no] = [Math.max(1, Math.ceil(along / STEP)), Math.max(1, Math.ceil(out / STEP))];
  const [ha, ho] = [along / na / 2, out / no / 2];
  const out_: Box[] = [];
  for (let i = 0; i < na; i++)
    for (let j = 0; j < no; j++) {
      const [cx, cv] = [x - along / 2 + ha * (2 * i + 1), v - out / 2 + ho * (2 * j + 1)];
      const pts = [-1, 1].flatMap((a) => [-1, 1].map((c) => at(s, cx + a * ha, cv + c * ho)));
      out_.push([Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1])), GROUND + h]);
    }
  return out_;
}
/** The green's railings either side of its gate (on the footpath), along its front (a little in from the site's ends) */
export const greenRails = (s: Shop): [Pt, Pt][] => {
  const w = s.w / 2 - 0.08;
  const g = pathX(0);
  return [
    [[-w, -0.06], [g - GREEN.gate, -0.06]],
    [[g + GREEN.gate, -0.06], [w, -0.06]],
  ];
};
/** The back wall's runs either side of the way out (where the bend leans the shop beside it in: in from the ends) */
export const greenBack = (s: Shop): [Pt, Pt][] => {
  const [w, v] = [s.w / 2 - 0.3, -s.d + 0.12];
  const g = pathX(-s.d);
  return GREEN_PATH.through
    ? [
        [[-w, v], [g - GREEN.gate, v]],
        [[g + GREEN.gate, v], [w, v]],
      ]
    : [[[-w, v], [w, v]]];
};

/** The solids: the things on the sidewalk (on the ground, lifted with it); the green's railings (its gate open),
 * benches, tree, planters, bin and back wall; joined on the main thread as the village's chunk loads (highroad3d.ts) */
/** The green's railings and back wall as runs to go over (docs/climb-plan.md Phase 3; marked as the chunk joins them) */
export const GREEN_WALL_RUNS: ClimbSeg[] = GAP
  ? [
      ...greenRails(GAP).map(([a, c]) => chainSeg('wall', chain(GAP!, a, c, GROUND + GREEN.railing), HALF * 2)),
      ...greenBack(GAP).map(([a, c]) => chainSeg('wall', chain(GAP!, a, c, GROUND + GREEN.backWall), HALF * 2)),
    ]
  : [];
export const STREET_SOLIDS: Box[] = [
  ...STREET.filter((t) => t.kind !== 'bikes').flatMap((t) => boxOf(SHOP_OF.get(t.shop)!, t.x, t.v, t.size[0], t.size[1], t.size[2])),
  // (a cycle stand's two hoops, not the gap between them)
  ...STREET.filter((t) => t.kind === 'bikes').flatMap((t) => [-1, 1].flatMap((k) => boxOf(SHOP_OF.get(t.shop)!, t.x + (k * t.size[0]) / 2, t.v, 0.08, 0.08, t.size[2]))),
  ...(GAP
    ? [
        ...greenRails(GAP).flatMap(([a, c]) => chain(GAP, a, c, GROUND + GREEN.railing)),
        ...GREEN.benches.flatMap(([x, v]) => boxOf(GAP, x, v, 1.0, 0.36, 0.42)),
        ...GREEN.trees.flatMap(([x, v]) => boxOf(GAP, x, v, 0.3, 0.3, 2.4)),
        ...GREEN.planters.flatMap(([x, v]) => boxOf(GAP, x, v, 1.1, 0.6, 0.35)),
        ...boxOf(GAP, GREEN.bin[0], GREEN.bin[1], 0.26, 0.26, 0.45),
        ...greenBack(GAP).flatMap(([a, c]) => chain(GAP, a, c, GROUND + GREEN.backWall)),
      ]
    : []),
];
