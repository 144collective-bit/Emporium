/*
 * Aldwyn's Green's terraces dressed (docs/townhouse-plan.md, the owner's ask, 2026-12-02: "much higher detail in the
 * build, garden walls, fences, lived in look"): each house's own choices, seeded by its id so it's the same every
 * time, and its yard's gate and walls made solid. DOM-free, drawing-only (village3d.ts, the village's lazy chunk; the
 * solids joined there on the main thread), tested in tests/terracedress.test.ts.
 *
 * - Its front wall: plain coped brick, brick with iron railings, or brick with a clipped hedge behind it.
 * - Its front yard's floor: paved, gravel, a scrap of lawn or a planted border (a paved path to the door in each).
 * - Its windows: curtains half drawn (a colour of `CURTAINS`), nets in the bay, or blinds; a window box on some.
 * - What's about: pots by the door, a hanging basket, a mat, a bike against the wall, a satellite dish.
 * - Its yard: the party line on its left an old brick wall or timber panels; a gate in the back wall onto the alley
 *   (where there's an alley behind it), on the side away from the shed; bins by the gate, a washing line, a feeder.
 */
import { ALLEYS, FRONT_WALL_RUNS, GINNELS, HOUSES, TERRACE, WALL_H, houseFoot, type House } from './southterraces';
import { GARDEN, GARDENS } from './southgardens';
import type { Box } from './solids';
import type { ClimbSeg } from './climbable';
import { distTo, inside } from './streetfaces';

type Pt = [number, number];

export type FrontWall = 'plain' | 'railings' | 'hedge';
export type Floor = 'paved' | 'gravel' | 'lawn' | 'border';
export type Window = 'curtains' | 'nets' | 'blinds';
/** The curtains' colours (made-up, muted: the street's mix) */
export const CURTAINS = ['#7a2f3a', '#2f4a6b', '#c9b48a', '#4d6b4a', '#8a5a7a', '#d8cfc0'];

export interface Dress {
  house: string;
  front: FrontWall;
  floor: Floor;
  window: Window;
  curtain: number;
  windowBox: boolean;
  pots: number;
  basket: boolean;
  bike: boolean;
  dish: boolean;
  /** Its party line on its left (as southgardens.ts draws it): an old brick wall or timber panels */
  party: 'brick' | 'timber';
  /** The gate in its yard's back wall onto the alley (its two ends along the wall), or none */
  gate: [Pt, Pt] | null;
  /** In its yard: its bins (by the gate), a washing line (its two posts), a bird feeder */
  bins: Pt[];
  line: [Pt, Pt] | null;
  feeder: Pt | null;
}

/** A house's own numbers, the same every time: a hash of its id, then a little generator from it */
export function rollsOf(id: string) {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  let s = h >>> 0;
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x6d2b79f5) >>> 0;
    return (s % 100000) / 100000;
  };
}

export const YARD = {
  /** The yard gate's width, and how far it stands in from the yard's side */
  gate: 0.75,
  gateIn: 0.15,
  /** A bin's size (across, deep, tall), a washing line's least run, how far the yard's things keep off its walls */
  bin: { w: 0.32, d: 0.34, h: 0.55 },
  lineLeast: 0.7,
  clear: 0.25,
} as const;

/** A ring pulled in by `m` towards its middle along each corner */
const shrinkRing = (r: Pt[], m: number): Pt[] => {
  const c: Pt = [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length];
  return r.map((p) => {
    const l = Math.hypot(p[0] - c[0], p[1] - c[1]) || 1;
    return [p[0] + ((c[0] - p[0]) / l) * m, p[1] + ((c[1] - p[1]) / l) * m];
  });
};
const lerp = (a: Pt, c: Pt, f: number): Pt => [a[0] + (c[0] - a[0]) * f, a[1] + (c[1] - a[1]) * f];
const GARDEN_OF = new Map(GARDENS.map((g) => [g.house, g]));
const HAS_ALLEY = new Set(ALLEYS.map((a) => a.house));

function dressOf(h: House): Dress {
  const r = rollsOf(h.id);
  const pick = <T>(list: readonly T[], weights: readonly number[]): T => {
    const x = r() * weights.reduce((s, w) => s + w, 0);
    let a = 0;
    for (let i = 0; i < list.length; i++) if (x < (a += weights[i])) return list[i];
    return list[list.length - 1];
  };
  const front = pick(['plain', 'railings', 'hedge'] as const, [5, 3, 2]);
  const floor = pick(['paved', 'gravel', 'lawn', 'border'] as const, [4, 2, 2, 2]);
  const window = pick(['curtains', 'nets', 'blinds'] as const, [5, 3, 2]);
  const curtain = Math.floor(r() * CURTAINS.length);
  const windowBox = r() < 0.25;
  const pots = r() < 0.55 ? (r() < 0.5 ? 1 : 2) : 0;
  const basket = r() < 0.3;
  const bike = r() < 0.12;
  const dish = r() < 0.18;
  const party = r() < 0.45 ? 'brick' : 'timber';
  const wantsLine = r() < 0.45;
  const wantsFeeder = r() < 0.2;
  const g = GARDEN_OF.get(h.id);
  let gate: [Pt, Pt] | null = null;
  const bins: Pt[] = [];
  let line: [Pt, Pt] | null = null;
  let feeder: Pt | null = null;
  if (g) {
    const [bl, br] = g.back;
    const wlen = Math.hypot(br[0] - bl[0], br[1] - bl[1]);
    // (the shed's side: nearer the back wall's left end or its right)
    const shedLeft = g.shed ? Math.hypot(g.shed[0][0] - bl[0], g.shed[0][1] - bl[1]) < Math.hypot(g.shed[0][0] - br[0], g.shed[0][1] - br[1]) : false;
    // The gate onto the alley, away from the shed
    if (HAS_ALLEY.has(h.id) && wlen > YARD.gate + 2 * YARD.gateIn) {
      const f0 = shedLeft ? 1 - (YARD.gateIn + YARD.gate) / wlen : YARD.gateIn / wlen;
      gate = [lerp(bl, br, f0), lerp(bl, br, f0 + YARD.gate / wlen)];
    }
    // The yard's inward way (from its back wall towards the house) and its depth
    const [nx, nz] = h.face;
    const into = (p: Pt, d: number): Pt => [p[0] + nx * d, p[1] + nz * d];
    const rear = g.rear;
    // Bins inside the back wall, beside the gate (on the gate's side away from the yard's corner), if there's room
    if (gate && rear > YARD.bin.d + 0.5) {
      const side = shedLeft ? -1 : 1;
      const along = (p: Pt, d: number): Pt => lerp(p, [p[0] + (br[0] - bl[0]) / wlen, p[1] + (br[1] - bl[1]) / wlen], d);
      const from = shedLeft ? gate[0] : gate[1];
      for (let k = 0; k < (r() < 0.5 ? 1 : 2); k++) {
        const c = into(along(from, side * (0.12 + YARD.bin.w / 2 + k * (YARD.bin.w + 0.04))), YARD.bin.d / 2 + 0.08);
        // (not into the shed: a narrow yard has room for one)
        if (g.shed && (inside(g.shed, c) || distTo(g.shed, c, true) < YARD.bin.w / 2 + YARD.bin.d / 2 + 0.05)) break;
        bins.push(c);
      }
    }
    // A washing line down the yard's middle from near the house to near the back wall, where the yard's deep enough
    // and the shed's not in its way
    const [l, rr] = [g.yard[0], g.yard[1]];
    const mid: Pt = lerp(l, rr, 0.5);
    const near = into(mid, -(GARDEN.patio + 0.25));
    const far = into(mid, -(rear - 0.3));
    if (wantsLine && Math.hypot(far[0] - near[0], far[1] - near[1]) >= YARD.lineLeast) line = [near, far];
    // A bird feeder in the yard's corner by the house, the shed's other side
    if (wantsFeeder && rear > 1.4) feeder = into(lerp(l, rr, shedLeft ? 0.85 : 0.15), -(GARDEN.patio + 0.3));
  }
  return { house: h.id, front, floor, window, curtain, windowBox, pots, basket, bike, dish, party, gate, bins, line, feeder };
}

/** Every house's dress */
export const DRESS: Dress[] = HOUSES.map(dressOf);
export const DRESS_OF = new Map(DRESS.map((d) => [d.house, d]));

/** The back wall's runs either side of its gate (the whole wall where there's none) */
export function backRuns(house: string): [Pt, Pt][] {
  const g = GARDEN_OF.get(house);
  if (!g) return [];
  const d = DRESS_OF.get(house);
  if (!d?.gate) return [g.back];
  const [bl, br] = g.back;
  const near = (a: Pt, c: Pt) => Math.hypot(a[0] - c[0], a[1] - c[1]);
  // (the gate's end nearer the left of the wall first)
  const [g0, g1] = near(d.gate[0], bl) < near(d.gate[1], bl) ? d.gate : [d.gate[1], d.gate[0]];
  return [[bl, g0] as [Pt, Pt], [g1, br] as [Pt, Pt]].filter(([a, c]) => near(a, c) > 0.05);
}

/* ---------- The yards solid (the owner's pick: solid, the gates open) ---------- */

/** The alleys and ginnels (a little in from their edges): never across one, where two rows meet at a bend and one's
 * yard reaches over the other's alley */
const WAYS = [
  ...ALLEYS.map((a) => shrinkRing(a.poly, 0.12)),
  ...GINNELS.map((g) => {
    const [nx, nz] = g.face;
    const [tx, tz] = [-nz * (g.w / 2 - 0.1), nx * (g.w / 2 - 0.1)];
    const L = TERRACE.yard + TERRACE.depth + TERRACE.rear + TERRACE.alley;
    const [a, c]: Pt[] = [[g.at[0] + nx * TERRACE.yard, g.at[1] + nz * TERRACE.yard], [g.at[0] + nx * (TERRACE.yard - L), g.at[1] + nz * (TERRACE.yard - L)]];
    return [[a[0] - tx, a[1] - tz], [a[0] + tx, a[1] + tz], [c[0] + tx, c[1] + tz], [c[0] - tx, c[1] - tz]] as Pt[];
  }),
];
/** Round each, so a point far off is told at once (it's asked every 0.2 along every fence) */
const WAY_BOXES = WAYS.map((w) => [Math.min(...w.map((q) => q[0])), Math.min(...w.map((q) => q[1])), Math.max(...w.map((q) => q[0])), Math.max(...w.map((q) => q[1]))]);
/** Whether a point is on an alley or a ginnel (no yard's wall stands there) */
export const onWay = (p: Pt) => WAYS.some((w, i) => p[0] >= WAY_BOXES[i][0] && p[1] >= WAY_BOXES[i][1] && p[0] <= WAY_BOXES[i][2] && p[1] <= WAY_BOXES[i][3] && inside(w, p));


const SOLID_STEP = 0.2;
const SOLID_HALF = 0.07;
/** The yards' party fences and walls and their back walls (the gates left open), a chain of small boxes along each,
 * on the ground (lifted with it: solids.ts); joined on the main thread as the village's chunk loads */
/** ...run by run, each with its solid boxes: climbed (docs/climb-plan.md Phase 2; marked as the village's chunk joins them) */
export const YARD_RUNS: { kind: 'fence'; a: Pt; b: Pt; t: number; boxes: Box[] }[] = (() => {
  const out: { kind: 'fence'; a: Pt; b: Pt; t: number; boxes: Box[] }[] = [];
  const open = onWay;
  const chainOpen = (a: Pt, c: Pt, top: number) => {
    const n = Math.max(1, Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / SOLID_STEP));
    const boxes: Box[] = [];
    for (let k = 0; k <= n; k++) {
      const [x, z] = lerp(a, c, k / n);
      if (!open([x, z])) boxes.push([x - SOLID_HALF, z - SOLID_HALF, x + SOLID_HALF, z + SOLID_HALF, top]);
    }
    out.push({ kind: 'fence', a, b: c, t: SOLID_HALF, boxes });
  };
  for (const g of GARDENS) {
    for (const [a, c] of g.fences) chainOpen(a, c, 0.15 + GARDEN.wallH + 0.04);
    for (const [a, c] of backRuns(g.house)) chainOpen(a, c, 0.15 + GARDEN.wallH + 0.04);
  }
  return out;
})();
export const YARD_SOLIDS: Box[] = YARD_RUNS.flatMap((r) => r.boxes);

/** How high a front wall stands over the sidewalk as drawn (village3d.ts: its coping, its railings, the hedge behind it: his hand a centimetre into its leaves), and how far the hedge's back is behind the wall's line */
export const FRONT_TOP = { plain: WALL_H + 0.04, railings: WALL_H + 0.38, hedge: WALL_H + 0.25, hedgeIn: 0.32 } as const;
/** The front walls as runs to go over (docs/climb-plan.md Phase 3): their solid boxes stand lower than the walls are
 * drawn (southterraces.ts: `WALL_H` from the ground, the wall from the sidewalk), so each run says how much higher its
 * real top is; a hedged one's run is the wall and the hedge behind it together (marked as the village's chunk loads) */
export const FRONT_RUNS: ClimbSeg[] = (() => {
  const of = new Map(HOUSES.map((h) => [h.id, h]));
  return FRONT_WALL_RUNS.map((r): ClimbSeg => {
    const front = DRESS_OF.get(r.house)?.front ?? 'plain';
    const rise = 0.15 + FRONT_TOP[front] - WALL_H;
    if (front !== 'hedge') return { kind: 'wall', a: r.a, b: r.b, t: SOLID_HALF * 2, rise, boxes: r.boxes };
    // (from the wall's street face to the hedge's back, its middle that much into the yard)
    const [nx, nz] = of.get(r.house)!.face;
    const t = SOLID_HALF + FRONT_TOP.hedgeIn;
    const off = t / 2 - SOLID_HALF;
    return { kind: 'wall', a: [r.a[0] - nx * off, r.a[1] - nz * off], b: [r.b[0] - nx * off, r.b[1] - nz * off], t, rise, boxes: r.boxes };
  });
})();

/** Whether a point is in a house (for the tests and the yards' things) */
export const inHouse = (p: Pt) => HOUSES.some((h) => inside(houseFoot(h), p));
