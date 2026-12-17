/*
 * The bungalows' and the council semis' gardens laid to the land (docs/village-plan.md Phase 1, the owner's calls,
 * 2026-11-29: long gardens, no new houses; mixed fences; the alleys kept). DOM-free, drawing-only (council3d.ts, the
 * estate's lazy chunk), out of the boot; tested in tests/villageplots.test.ts.
 *
 * Every home in a block takes the land nearest it that it can reach without crossing a footpath (so the footpaths stay
 * alleys between the gardens, never inside one): the bungalows to the block's edge, a semi's pair split down its party
 * wall and no deeper than `SEMI_REAR` behind it. Land beyond a footpath that no home on its side reaches is left open.
 *
 * Where one home's land meets another's, an alley, the street's sidewalk, another building or the open land, a fence:
 *   - `fence`: close-boarded timber (down the sides and across the back; along the alleys)
 *   - `wall`: a low brick wall (a bungalow's front, and between two front gardens), gapped for the drive and the path
 *   - `party`: timber down the middle of a semi's pair
 * plus the pillars at each gap in a front wall, a side gate between each bungalow's garage and its side fence, and in
 * each garden a patio at the back wall, a shed, a rotary line and, in the long ones, a few fruit trees.
 *
 * Found by sampling: the lines where the owner can change (two homes' bisectors, the blocks' edges, the alleys' edges,
 * the other buildings' margins, a semi's depth) are walked a quarter metre at a time, and a fence stands wherever the
 * owner either side differs; each run's ends found to a centimetre.
 */
import type { Box } from './solids';
import { BUILT, baked } from './baked';
import { COMPOUND, FOOTPATHS, PATH_HALF, SOUTH_BLOCKS, type Pt } from './south';
import { cross, distTo, inside, seeded, shift } from './streetfaces';
import { BLOCKS, CORES, COURTS } from './southblocks';
import { SHOPS, shopFoot } from './highroad';
import { HOUSES, plotOf } from './southterraces';
import { BUNGALOW, BUNGALOWS, CENTRE, COMMUNITY_CENTRE, CORNER, CORNER_SHOPS, BUNGALOW_ROW, SEMI, SEMIS, lotRing, type Lot } from './council';

/* ---------- The sizes ---------- */

export const PLOT = {
  /** An alley's half width, fence to fence: the footpath and a verge either side */
  alley: PATH_HALF + 0.6,
  /** How far a garden keeps off another building (a shop, the estate's blocks, a terrace's plot) and the compound's wall */
  margin: 0.4,
  /** A semi's garden's depth behind its back wall */
  semiRear: 9,
  /** How far a semi's garden reaches past its pair's ends (half the gap between pairs, and a little) */
  semiSide: SEMI.gap / 2 + 0.6,
  /** A bungalow's garden: its depth behind its back wall, how far it reaches past its ends (half the row's gap); what's
   * beyond is the green behind the rows (docs/endswood-repair-plan.md Phase 3: regular gardens) */
  bungalowRear: 7.5,
  bungalowSide: BUNGALOW_ROW.gap / 2,
  /** A bungalow's front gaps (in its frame, across its frontage): the drive's half width, the path's */
  drive: 1.35,
  path: 0.55,
  /** The sampling step along a line, and how far either side of it the owners are read */
  step: 0.4,
  side: 0.05,
  /** How far in front of a house its front garden reaches (past it, round a close's turning circle: a fence) */
  frontReach: 6,
  /** The shortest fence kept (shorter: where a sampled line only grazes an edge) */
  shortest: 0.6,
  /** The heights over the garden's ground: a timber fence's top, a front wall's coping's, a pillar's cap's */
  fenceH: 1.0,
  wallH: 0.45,
  pillarH: 0.62,
} as const;

/* ---------- The homes ---------- */

export type Kind = 'bungalow' | 'semi';
export interface Home {
  id: string;
  kind: Kind;
  lot: Lot;
  /** The point its land is measured from: the middle of its back wall (a semi's half: of its half's), so a garden runs
   * back from the house even where its neighbour stands at an angle to it */
  c: Pt;
  /** Its house's footprint (a semi's half's) */
  foot: Pt[];
  /** The other half of its pair (a semi) */
  pair?: string;
}

const centroid = (r: Pt[]): Pt => [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length];
/** A point of a lot's own frame: u along its front (to the right, looking at it from the street), v out of its front */
export const inLot = (l: Pick<Lot, 'at' | 'face'>, u: number, v: number): Pt => [l.at[0] + l.face[1] * u + l.face[0] * v, l.at[1] - l.face[0] * u + l.face[1] * v];
/** A point in a lot's frame (the inverse of `inLot`) */
export const lotUV = (l: Pick<Lot, 'at' | 'face'>, p: Pt): [number, number] => {
  const [dx, dz] = [p[0] - l.at[0], p[1] - l.at[1]];
  return [dx * l.face[1] - dz * l.face[0], dx * l.face[0] + dz * l.face[1]];
};

export const HOMES: Home[] = [
  ...BUNGALOWS.map((b): Home => {
    const foot = lotRing(b, 0, BUNGALOW.depth);
    return { id: b.id, kind: 'bungalow', lot: b, c: inLot(b, 0, -BUNGALOW.depth), foot };
  }),
  ...SEMIS.flatMap((s): Home[] => {
    const q = s.w / 4;
    const half = (k: -1 | 1): Home => {
      const at = inLot(s, k * q, 0);
      return { id: `${s.id}-${k < 0 ? 'a' : 'b'}`, kind: 'semi', lot: s, c: inLot(s, k * q, -SEMI.depth), foot: lotRing({ at, face: s.face, w: s.w / 2 }, 0, SEMI.depth), pair: `${s.id}-${k < 0 ? 'b' : 'a'}` };
    };
    return [half(-1), half(1)];
  }),
];

/* ---------- Who owns a point ---------- */

const rect = (r: [number, number, number, number], m: number): Pt[] => [[r[0] - m, r[1] - m], [r[2] + m, r[1] - m], [r[2] + m, r[3] + m], [r[0] - m, r[3] + m]];
const grow = (r: Pt[], m: number): Pt[] => {
  const c = centroid(r);
  return r.map((p) => {
    const l = Math.hypot(p[0] - c[0], p[1] - c[1]) || 1;
    return [p[0] + ((p[0] - c[0]) / l) * m * 1.42, p[1] + ((p[1] - c[1]) / l) * m * 1.42];
  });
};
const boxOf = (pts: Pt[]): [number, number, number, number] => [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))];
const inBox = (b: [number, number, number, number], p: Pt, m = 0) => p[0] > b[0] - m && p[0] < b[2] + m && p[1] > b[1] - m && p[1] < b[3] + m;

/** What no garden takes: the other buildings (with a margin) and Degen's compound */
export const OBSTACLES: Pt[][] = [
  ...SHOPS.map((s) => grow(shopFoot(s), PLOT.margin)),
  ...HOUSES.map((h) => grow(plotOf(h), PLOT.margin)),
  ...BLOCKS.map((b) => grow(b.foot, PLOT.margin)),
  ...CORES.map((c) => grow(c.foot, PLOT.margin)),
  ...COURTS.map((c) => grow(c.poly, PLOT.margin)),
  ...CORNER_SHOPS.map((c) => grow(lotRing(c, CORNER.front, CORNER.depth + CORNER.rear), PLOT.margin)),
  ...(COMMUNITY_CENTRE ? [grow(lotRing(COMMUNITY_CENTRE, CENTRE.front, CENTRE.depth + CENTRE.rear), PLOT.margin)] : []),
];
/** The compound's ground (its own wall closes it: no fence of a garden's along it) */
export const COMPOUND_RING: Pt[] = rect(COMPOUND, PLOT.margin);

interface Ctx {
  block: Pt[];
  box: [number, number, number, number];
  homes: Home[];
  paths: Pt[][];
  pathBoxes: [number, number, number, number][];
  obstacles: Pt[][];
  obstacleBoxes: [number, number, number, number][];
  pathSegs: [Pt, Pt, [number, number, number, number]][];
  /** The block's edges by half-metre row (each edge in every row it spans): a point's crossings from its row's alone */
  rows: Pt[][][];
}
const ROW = 0.5;
function rowsOf(block: Pt[], box: [number, number, number, number]): Pt[][][] {
  const rows: Pt[][][] = Array.from({ length: Math.ceil((box[3] - box[1]) / ROW) + 1 }, () => []);
  for (let i = 0, j = block.length - 1; i < block.length; j = i++) {
    const [a, c] = [block[j], block[i]];
    const [k0, k1] = [Math.floor((Math.min(a[1], c[1]) - box[1]) / ROW), Math.floor((Math.max(a[1], c[1]) - box[1]) / ROW)];
    for (let k = Math.max(0, k0); k <= Math.min(rows.length - 1, k1); k++) rows[k].push([a, c]);
  }
  return rows;
}
/** Exactly `inside(ctx.block, p)`, from the edges in p's row */
function inBlock(ctx: Ctx, p: Pt) {
  const edges = ctx.rows[Math.floor((p[1] - ctx.box[1]) / ROW)] ?? [];
  let n = 0;
  for (const [a, c] of edges) if (a[1] > p[1] !== c[1] > p[1] && ((c[0] - a[0]) * (p[1] - a[1])) / (c[1] - a[1]) + a[0] > p[0]) n++;
  return n % 2 === 1;
}
const BLOCK_OF = new Map(SOUTH_BLOCKS.map((b) => [b.id, b]));
const ctxFor = (blockId: string): Ctx => {
  const block = BLOCK_OF.get(blockId)!.poly;
  const box = boxOf(block);
  const near = (pts: Pt[]) => {
    const b = boxOf(pts);
    return b[0] < box[2] + 3 && b[2] > box[0] - 3 && b[1] < box[3] + 3 && b[3] > box[1] - 3;
  };
  const paths = FOOTPATHS.map((f) => f.pts).filter(near);
  const obstacles = [...OBSTACLES, COMPOUND_RING].filter(near);
  return {
    block,
    box,
    homes: HOMES.filter((h) => h.lot.block === blockId),
    paths,
    pathBoxes: paths.map(boxOf),
    obstacles,
    obstacleBoxes: obstacles.map(boxOf),
    rows: rowsOf(block, box),
    pathSegs: paths.flatMap((p) => p.slice(1).map((q, i): [Pt, Pt, [number, number, number, number]] => [p[i], q, boxOf([p[i], q])])),
  };
};
const CTX = new Map<string, Ctx>();
const ctxOf = (id: string) => CTX.get(id) ?? (CTX.set(id, ctxFor(id)), CTX.get(id)!);
/** Whether a footpath runs between a and c */
const severed = (ctx: Ctx, a: Pt, c: Pt) => {
  const b = boxOf([a, c]);
  return ctx.pathSegs.some(([p, q, sb]) => sb[0] <= b[2] && sb[2] >= b[0] && sb[1] <= b[3] && sb[3] >= b[1] && cross(a, c, p, q) !== null);
};
/** The home whose land p is (its index in `ctx.homes`), or -1: open land, an alley, the street, another building */
function owner(ctx: Ctx, p: Pt): number {
  if (!inBox(ctx.box, p) || !inBlock(ctx, p)) return -1;
  if (ctx.paths.some((f, k) => inBox(ctx.pathBoxes[k], p, PLOT.alley) && distTo(f, p) < PLOT.alley)) return -1;
  if (ctx.obstacles.some((o, k) => inBox(ctx.obstacleBoxes[k], p) && inside(o, p))) return -1;
  // (the nearest home on this side of every footpath)
  const order = ctx.homes.map((h, i) => [Math.hypot(p[0] - h.c[0], p[1] - h.c[1]), i]).sort((a, c) => a[0] - c[0]);
  const hit = order.find(([, i]) => !severed(ctx, ctx.homes[i].c, p));
  if (!hit) return -1;
  // (a bungalow's own drive and front path are its, wherever its neighbour's land would reach: no fence across them)
  const strip = ctx.homes.findIndex((h) => h.kind === 'bungalow' && inStrip(h, p) && !severed(ctx, h.c, p));
  if (strip >= 0) return strip;
  const best = hit[1];
  const h = ctx.homes[best];
  // (a semi's garden: no deeper than `semiRear` behind its back wall, no wider than its pair's plot)
  if (h.kind === 'semi') {
    const [u, v] = lotUV(h.lot, p);
    if (v < -(SEMI.depth + PLOT.semiRear) || Math.abs(u) > h.lot.w / 2 + PLOT.semiSide) return -1;
  }
  if (h.kind === 'bungalow') {
    const [u, v] = lotUV(h.lot, p);
    if (v < -(BUNGALOW.depth + PLOT.bungalowRear) || Math.abs(u) > h.lot.w / 2 + PLOT.bungalowSide) return -1;
  }
  return best;
}

/* ---------- The fences ---------- */

export type FenceKind = 'fence' | 'wall' | 'party';
export interface Fence {
  /** The home it belongs to (the first of the two, where it's shared) */
  home: string;
  kind: FenceKind;
  pts: Pt[];
}

/** A line's points every `step` along it, with the way across it at each */
function walk(line: Pt[], closed: boolean): { p: Pt; n: Pt }[] {
  const pts = closed ? [...line, line[0]] : line;
  const out: { p: Pt; n: Pt }[] = [];
  for (let i = 1; i < pts.length; i++) {
    const [a, c] = [pts[i - 1], pts[i]];
    const l = Math.hypot(c[0] - a[0], c[1] - a[1]);
    if (l < 1e-6) continue;
    const n: Pt = [-(c[1] - a[1]) / l, (c[0] - a[0]) / l];
    const k = Math.max(1, Math.round(l / PLOT.step));
    for (let j = i === 1 ? 0 : 1; j <= k; j++) out.push({ p: [a[0] + ((c[0] - a[0]) * j) / k, a[1] + ((c[1] - a[1]) * j) / k], n });
  }
  return out;
}

/** What a fence at p is, between owners l and r (-1 open), or null where none stands */
function kindAt(ctx: Ctx, p: Pt, l: number, r: number): FenceKind | null {
  if (l === r || (l < 0 && r < 0)) return null;
  // (never through a house: a pair's halves meet at its party wall)
  if (ctx.homes.some((h) => inside(h.foot, p))) return null;
  const hs = [l, r].filter((i) => i >= 0).map((i) => ctx.homes[i]);
  // (a semi's front keeps its hedge: nothing of ours in front of its front wall)
  if (hs.some((h) => h.kind === 'semi' && lotUV(h.lot, p)[1] > -0.05)) return null;
  if (hs.length === 2 && hs[0].pair === hs[1].id) return 'party';
  // (in front of a bungalow's front wall: its front garden's edge)
  const front = hs.filter((h) => {
    const [u, v] = lotUV(h.lot, p);
    return v > -0.05 && v < PLOT.frontReach && Math.abs(u) < h.lot.w / 2 + 0.9;
  });
  // (a back garden's edge, on either side: timber)
  if (front.length < hs.length) return 'fence';
  // (a bungalow's gaps: its drive, its path; only along its own front, not the walls between front gardens)
  if (hs.length === 1) {
    const h = front[0];
    const [u] = lotUV(h.lot, p);
    const { gu, du } = gapsOf(h);
    if (Math.abs(u - gu) < PLOT.drive || Math.abs(u - du) < PLOT.path) return null;
  }
  return 'wall';
}
/** Whether p is on a bungalow's drive or front path, from its house to the street */
function inStrip(h: Home, p: Pt) {
  const [u, v] = lotUV(h.lot, p);
  if (v < -0.05 || v > PLOT.frontReach) return false;
  const { gu, du } = gapsOf(h);
  return Math.abs(u - gu) < PLOT.drive || Math.abs(u - du) < PLOT.path;
}
/** A bungalow's drive's and path's middles across its frontage (council3d.ts draws them there) */
export function gapsOf(h: Home): { gu: number; du: number } {
  const s = h.lot.w / 8;
  const left = BUNGALOWS.find((b) => b.id === h.id)?.garageLeft ?? false;
  const gu = (left ? -1 : 1) * (4 - 1.3) * s;
  return { gu, du: -Math.sign(gu) * 1.3 * s };
}

/** Every line along which the owner can change, in a block */
function candidates(ctx: Ctx): { line: Pt[]; closed: boolean }[] {
  const out: { line: Pt[]; closed: boolean }[] = [{ line: ctx.block, closed: true }];
  const span = Math.hypot(ctx.box[2] - ctx.box[0], ctx.box[3] - ctx.box[1]);
  for (let i = 0; i < ctx.homes.length; i++)
    for (let j = i + 1; j < ctx.homes.length; j++) {
      const [a, c] = [ctx.homes[i].c, ctx.homes[j].c];
      // (two semis far apart never meet: their gardens are only so big)
      if ((ctx.homes[i].kind === 'semi' || ctx.homes[j].kind === 'semi') && Math.hypot(c[0] - a[0], c[1] - a[1]) > 2 * (SEMI.depth + PLOT.semiRear + 8)) continue;
      const m: Pt = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
      const l = Math.hypot(c[0] - a[0], c[1] - a[1]);
      const d: Pt = [-(c[1] - a[1]) / l, (c[0] - a[0]) / l];
      // (clipped to the block's box)
      let [t0, t1] = [-span, span];
      for (const [o, dd, lo, hi] of [[m[0], d[0], ctx.box[0] - 1, ctx.box[2] + 1], [m[1], d[1], ctx.box[1] - 1, ctx.box[3] + 1]]) {
        if (Math.abs(dd) < 1e-9) continue;
        const [ta, tb] = [(lo - o) / dd, (hi - o) / dd];
        [t0, t1] = [Math.max(t0, Math.min(ta, tb)), Math.min(t1, Math.max(ta, tb))];
      }
      if (t1 > t0) out.push({ line: [[m[0] + d[0] * t0, m[1] + d[1] * t0], [m[0] + d[0] * t1, m[1] + d[1] * t1]], closed: false });
    }
  // (an alley's edges: either side of its line, and round each bend of a path bent round a house)
  for (const f of ctx.paths) {
    for (const s of [-PLOT.alley, PLOT.alley]) out.push({ line: shift(f, s), closed: false });
    for (const c of f.slice(1, -1)) out.push({ line: Array.from({ length: 32 }, (_, k): Pt => [c[0] + Math.cos((k * Math.PI) / 16) * PLOT.alley, c[1] + Math.sin((k * Math.PI) / 16) * PLOT.alley]), closed: true });
  }
  // (where a footpath cuts a home off from land beyond its end, the edge of what it reaches: a line from the home
  // through each of the path's points and where it crosses the block's edge)
  const ring = [...ctx.block, ctx.block[0]];
  for (const f of ctx.paths) {
    const pts = [...f];
    for (let i = 1; i < f.length; i++)
      for (let j = 1; j < ring.length; j++) {
        const x = cross(f[i - 1], f[i], ring[j - 1], ring[j]);
        if (x) pts.push([f[i - 1][0] + (f[i][0] - f[i - 1][0]) * x[0], f[i - 1][1] + (f[i][1] - f[i - 1][1]) * x[0]]);
      }
    for (const h of ctx.homes)
      for (const q of pts) {
        const l = Math.hypot(q[0] - h.c[0], q[1] - h.c[1]) || 1;
        // (only near: a garden reaches no farther)
        if (l > SHADOW) continue;
        out.push({ line: [q, [q[0] + ((q[0] - h.c[0]) / l) * SHADOW, q[1] + ((q[1] - h.c[1]) / l) * SHADOW]], closed: false });
      }
  }
  // (not the compound's: its own wall closes the gardens there)
  for (const o of ctx.obstacles) if (o !== COMPOUND_RING) out.push({ line: o, closed: true });
  // (a bungalow's drive's and front path's edges)
  for (const h of ctx.homes)
    if (h.kind === 'bungalow') {
      const { gu, du } = gapsOf(h);
      for (const u of [gu - PLOT.drive, gu + PLOT.drive, du - PLOT.path, du + PLOT.path]) out.push({ line: [inLot(h.lot, u, -0.05), inLot(h.lot, u, PLOT.frontReach)], closed: false });
    }
  for (const h of ctx.homes)
    if (h.kind === 'semi' && h.id.endsWith('-a')) {
      const [v, u] = [-(SEMI.depth + PLOT.semiRear), h.lot.w / 2 + PLOT.semiSide];
      out.push({ line: [inLot(h.lot, -u - 1, v), inLot(h.lot, u + 1, v)], closed: false });
      for (const k of [-u, u]) out.push({ line: [inLot(h.lot, k, 3), inLot(h.lot, k, v - 1)], closed: false });
    }
  // (a bungalow's garden's back and sides: a regular plot, docs/endswood-repair-plan.md Phase 3)
  for (const h of ctx.homes)
    if (h.kind === 'bungalow') {
      const [v, u] = [-(BUNGALOW.depth + PLOT.bungalowRear), h.lot.w / 2 + PLOT.bungalowSide];
      out.push({ line: [inLot(h.lot, -u - 1, v), inLot(h.lot, u + 1, v)], closed: false });
      for (const k of [-u, u]) out.push({ line: [inLot(h.lot, k, PLOT.frontReach), inLot(h.lot, k, v - 1)], closed: false });
    }
  return out;
}

/** The fences of a block's homes, and where the bungalows' front walls stop (for their pillars) */
function fencesOf(ctx: Ctx): Fence[] {
  const out: Fence[] = [];
  const at = (p: Pt, n: Pt): [number, number] => [owner(ctx, [p[0] + n[0] * PLOT.side, p[1] + n[1] * PLOT.side]), owner(ctx, [p[0] - n[0] * PLOT.side, p[1] - n[1] * PLOT.side])];
  const keyAt = (p: Pt, n: Pt) => {
    const [l, r] = at(p, n);
    const k = kindAt(ctx, p, l, r);
    return k ? `${Math.min(l, r)}|${Math.max(l, r)}|${k}` : null;
  };
  // (a run's end, to a centimetre: between a sample in the run and the next one out of it)
  const refine = (a: Pt, c: Pt, n: Pt, key: string): Pt => {
    let [lo, hi] = [a, c];
    for (let i = 0; i < 6; i++) {
      const m: Pt = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2];
      if (keyAt(m, n) === key) lo = m;
      else hi = m;
    }
    return lo;
  };
  for (const { line, closed } of candidates(ctx)) {
    // (only the part of the line over the block)
    const ss = walk(line, closed).filter((s) => inBox(ctx.box, s.p, 1));
    let run: { key: string; pts: Pt[]; n: Pt } | null = null;
    const end = (next: { p: Pt; n: Pt } | null) => {
      if (!run) return;
      if (next) run.pts.push(refine(run.pts[run.pts.length - 1], next.p, run.n, run.key));
      const [l, r, kind] = run.key.split('|');
      const home = ctx.homes[Number(l) >= 0 ? Number(l) : Number(r)].id;
      if (run.pts.length >= 2) out.push({ home, kind: kind as FenceKind, pts: simplify(run.pts) });
      run = null;
    };
    let prev: { p: Pt; n: Pt } | null = null;
    for (const s of ss) {
      // (a gap in the samples: the line left the block's box and came back)
      if (prev && Math.hypot(s.p[0] - prev.p[0], s.p[1] - prev.p[1]) > PLOT.step * 2) end(null);
      const key = keyAt(s.p, s.n);
      if (run && key !== run.key) end(s);
      if (key && !run) run = { key, pts: [prev && Math.hypot(s.p[0] - prev.p[0], s.p[1] - prev.p[1]) <= PLOT.step * 2 ? refine(s.p, prev.p, s.n, key) : s.p], n: s.n };
      else if (key && run) run.pts.push(s.p);
      prev = s;
    }
    end(null);
  }
  // (a run that grazes a house's corner between two samples: that bit cut out, to a few centimetres)
  const feet = ctx.homes.map((h) => h.foot);
  const inHouse = (p: Pt) => feet.some((f) => inside(f, p) || distTo(f, p, true) < 0.02);
  const cut = out.flatMap((f): Fence[] => {
    const pieces: Pt[][] = [];
    let cur: Pt[] = [];
    for (let i = 1; i < f.pts.length; i++) {
      const [a, c] = [f.pts[i - 1], f.pts[i]];
      const n = Math.max(1, Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / 0.05));
      for (let k = i === 1 ? 0 : 1; k <= n; k++) {
        const p: Pt = [a[0] + ((c[0] - a[0]) * k) / n, a[1] + ((c[1] - a[1]) * k) / n];
        if (inHouse(p)) {
          if (cur.length > 1) pieces.push(cur);
          cur = [];
        } else cur.push(p);
      }
    }
    if (cur.length > 1) pieces.push(cur);
    return pieces.length === 1 && pieces[0].length === f.pts.length ? [f] : pieces.map((pts) => ({ ...f, pts: simplify(pts) }));
  });
  return cut.filter((f) => lengthOf(f.pts) >= PLOT.shortest);
}
const lengthOf = (pts: Pt[]) => pts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);
/** A run's points with the ones on a straight line between their neighbours dropped (Douglas-Peucker, 3 cm) */
function simplify(pts: Pt[], tol = 0.03): Pt[] {
  if (pts.length < 3) return pts;
  const [a, c] = [pts[0], pts[pts.length - 1]];
  const l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
  let [far, at] = [0, 0];
  for (let i = 1; i < pts.length - 1; i++) {
    const d = Math.abs((c[0] - a[0]) * (a[1] - pts[i][1]) - (a[0] - pts[i][0]) * (c[1] - a[1])) / l;
    if (d > far) [far, at] = [d, i];
  }
  if (far <= tol) return [a, c];
  return [...simplify(pts.slice(0, at + 1), tol).slice(0, -1), ...simplify(pts.slice(at), tol)];
}

/* ---------- The gardens' things ---------- */

export interface Thing {
  home: string;
  at: Pt;
  /** The way it faces (a shed's door, towards its house) */
  rot: number;
}
export interface Plots {
  fences: Fence[];
  /** The pillars at the ends of each bungalow's front wall's gaps */
  pillars: { home: string; at: Pt }[];
  /** A side gate between a bungalow's garage and its side fence: from the garage's front corner to the fence */
  gates: { home: string; a: Pt; c: Pt }[];
  /** The timber fences' posts: at every corner and end and every `POST_GAP` between, one where fences meet (its turn:
   * the way of the first fence to reach it) */
  posts: { home: string; at: Pt; rot: number }[];
  /** A patio against each home's back wall (its four corners) */
  patios: { home: string; ring: Pt[] }[];
  sheds: Thing[];
  lines: Thing[];
  trees: Thing[];
}
export const SHED = { w: 1.6, d: 1.2, h: 1.25 };
/** A house's side return: how far behind its front it runs, the farthest it reaches for its side fence, a side gate's
 * least and most width */
const RETURN_V = -0.1;
/** How far from a home the edge of what a footpath cuts it off from is looked for */
const SHADOW = 40;
const RETURN_MOST = 6;
const GATE_LEAST = 0.7;
const GATE_MOST = 1.0;
/** The most between two of a fence's posts */
export const POST_GAP = 1.8;
export const TREE_CLEAR = 1.3;

function lay(): Plots {
  const out: Plots = { fences: [], pillars: [], gates: [], posts: [], patios: [], sheds: [], lines: [], trees: [] };
  const rnd = seeded(20261129);
  const blocks = [...new Set(HOMES.map((h) => h.lot.block))];
  for (const id of blocks) {
    const ctx = ctxOf(id);
    const fences = fencesOf(ctx);
    // Each house's sides closed at its front: from its front corner out to its side fence, a side gate where there's
    // room (a fence panel past it, if it's wider than a gate), a panel where there isn't; a semi's outer side only
    ctx.homes.forEach((h, i) => {
      const l = h.lot;
      const sides: [number, number][] = h.kind === 'bungalow' ? [[-l.w / 2, -1], [l.w / 2, 1]] : [h.id.endsWith('-a') ? [-l.w / 2, -1] : [l.w / 2, 1]];
      // (a bungalow's garage stands 0.6 back from its house's front: its side's return from the garage's corner)
      const garage = h.kind === 'bungalow' ? Math.sign(gapsOf(h).gu) : 0;
      for (const [cu, dir] of sides) {
        const rv = dir === garage ? RETURN_V - 0.6 : RETURN_V;
        let k = 0.05;
        while (k < RETURN_MOST && owner(ctx, inLot(l, cu + dir * (k + PLOT.side), rv)) === i) k += 0.05;
        if (k >= RETURN_MOST || k < 0.15) continue;
        const at = (d: number) => inLot(l, cu + dir * Math.max(d, 0.02), rv);
        if (k < GATE_LEAST + 0.02) fences.push({ home: h.id, kind: 'fence', pts: [at(0), at(k)] });
        else {
          const g = Math.min(k, GATE_MOST);
          out.gates.push({ home: h.id, a: at(0), c: at(g) });
          if (k - g > 0.15) fences.push({ home: h.id, kind: 'fence', pts: [at(g), at(k)] });
        }
      }
    });
    // Every fence's loose end (one that stops short of another fence, a house or another building, within a metre:
    // where three gardens meet, or an alley's edge turns) carried on to meet it, unless that would cross an alley or a
    // house; a front wall's end at its gap is meant
    const segsOf = () => fences.flatMap((f, j) => f.pts.slice(1).map((q, i): [Pt, Pt, number] => [f.pts[i], q, j]));
    const nearestPt = (a: Pt, c: Pt, p: Pt): Pt => {
      const [dx, dz] = [c[0] - a[0], c[1] - a[1]];
      const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
      return [a[0] + dx * t, a[1] + dz * t];
    };
    const ringSegs = [...ctx.homes.map((h) => h.foot), ...ctx.obstacles].flatMap((r) => r.map((q, i): [Pt, Pt] => [q, r[(i + 1) % r.length]]));
    fences.forEach((f, j) => {
      if (f.kind === 'wall') return;
      for (const end of ['start', 'end'] as const) {
        const e = end === 'start' ? f.pts[0] : f.pts[f.pts.length - 1];
        const segs = segsOf().filter(([, , k]) => k !== j);
        const gateEnds = out.gates.flatMap((g) => [g.a, g.c]);
        const met = (d: number) =>
          segs.some(([a, c]) => distTo([a, c], e) < d) || ringSegs.some(([a, c]) => distTo([a, c], e) < d) || gateEnds.some((g) => Math.hypot(g[0] - e[0], g[1] - e[1]) < d) || !inBlock(ctx, e);
        if (met(0.15)) continue;
        let best: Pt | null = null;
        let bd = 1.0;
        for (const [a, c] of [...segs.map(([a, c]): [Pt, Pt] => [a, c]), ...ringSegs]) {
          const q = nearestPt(a, c, e);
          const d = Math.hypot(q[0] - e[0], q[1] - e[1]);
          if (d < bd) [best, bd] = [q, d];
        }
        if (!best) continue;
        // (stopping a centimetre short of what it meets: never into a house's wall)
        const back = Math.min(1, 0.01 / (bd || 1));
        const to: Pt = [best[0] + (e[0] - best[0]) * back, best[1] + (e[1] - best[1]) * back];
        // (all along it: off the alleys, out of every house)
        const on = [0.25, 0.5, 0.75, 1].map((t): Pt => [e[0] + (to[0] - e[0]) * t, e[1] + (to[1] - e[1]) * t]);
        if (on.some((q) => ctx.paths.some((pp) => distTo(pp, q) < PATH_HALF + 0.4) || ctx.homes.some((h) => inside(h.foot, q) || distTo(h.foot, q, true) < 0.005))) continue;
        f.pts = end === 'start' ? [to, ...f.pts] : [...f.pts, to];
      }
    });
    out.fences.push(...fences);
    // (a point is free for a thing r across if it and the points round it are the home's, and no fence is near)
    const segs = fences.flatMap((f) => f.pts.slice(1).map((q, i): [Pt, Pt] => [f.pts[i], q]));
    const free = (i: number, p: Pt, r: number) =>
      [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [r * 0.7, r * 0.7], [-r * 0.7, r * 0.7], [r * 0.7, -r * 0.7], [-r * 0.7, -r * 0.7]].every(([dx, dz]) => owner(ctx, [p[0] + dx, p[1] + dz]) === i) &&
      segs.every(([a, c]) => distTo([a, c], p) > r) &&
      ctx.homes.every((h) => !inside(grow(h.foot, r), p));
    ctx.homes.forEach((h, i) => {
      const l = h.lot;
      const depth = h.kind === 'bungalow' ? BUNGALOW.depth : SEMI.depth;
      const w = h.kind === 'bungalow' ? BUNGALOW.house * (l.w / 8) : l.w / 2;
      // Its house's width and middle along its frontage (a bungalow's house beside its garage; a semi's half)
      const s = l.w / 8;
      const left = h.kind === 'bungalow' && (BUNGALOWS.find((b) => b.id === h.id)?.garageLeft ?? false);
      const mid = h.kind === 'bungalow' ? (left ? 1 : -1) * (4 - BUNGALOW.house / 2) * s : lotUV(l, h.c)[0];
      // The patio
      const pu = [mid - w / 2 + 0.1, mid + w / 2 - 0.1];
      const patio = [inLot(l, pu[0], -depth - 0.02), inLot(l, pu[1], -depth - 0.02), inLot(l, pu[1], -depth - 1.3), inLot(l, pu[0], -depth - 1.3)];
      if (patio.every((p) => owner(ctx, p) === i)) out.patios.push({ home: h.id, ring: patio });
      // The bungalow's front wall: its pillars at the gaps' ends
      if (h.kind === 'bungalow') {
        const { gu, du } = gapsOf(h);
        // (a pillar at each end of its front wall that stops at a gap: its own walls' ends beside the drive or the path)
        for (const f of fences)
          if (f.home === h.id && f.kind === 'wall')
            for (const p of [f.pts[0], f.pts[f.pts.length - 1]]) {
              const [u, pv] = lotUV(l, p);
              const atGap = [gu - PLOT.drive, gu + PLOT.drive, du - PLOT.path, du + PLOT.path].some((g) => Math.abs(u - g) < 0.2);
              if (atGap && pv > 0.5) out.pillars.push({ home: h.id, at: p });
            }
      }
      // The shed: as far back as there's room, the way the garden runs
      let best: Pt | null = null;
      for (let back = 18; back >= 2.6 && !best; back -= 0.5)
        for (const u of [mid + w / 2 - 1, mid - w / 2 + 1, mid])
          if (!best) {
            const p = inLot(l, u, -depth - back);
            if (free(i, p, 1.15)) best = p;
          }
      if (best && (h.kind === 'bungalow' || rnd() < 0.5)) out.sheds.push({ home: h.id, at: best, rot: Math.atan2(l.face[0], l.face[1]) });
      // The rotary line: off the patio, in the open
      for (const back of [3.2, 4, 5])
        if (rnd() < 0.7) {
          const p = inLot(l, mid + (rnd() - 0.5) * w * 0.4, -depth - back);
          if (free(i, p, 1.1) && (!best || Math.hypot(p[0] - best[0], p[1] - best[1]) > 2.2)) {
            out.lines.push({ home: h.id, at: p, rot: rnd() * Math.PI });
            break;
          }
        }
      // The fruit trees: in the long gardens, a few, apart
      const mine: Pt[] = [];
      for (let t = 0; t < 40 && mine.length < 3; t++) {
        // (a bungalow's garden is a regular plot now: its trees inside it; a semi's long one as before)
        const [ru, rv] = [rnd(), rnd()];
        const p = h.kind === 'bungalow' ? inLot(l, mid + (ru - 0.5) * w * 0.9, -depth - 3 - rv * (PLOT.bungalowRear - 4)) : inLot(l, mid + (ru - 0.5) * w * 3, -depth - 6 - rv * 22);
        if (!free(i, p, TREE_CLEAR)) continue;
        if ([...mine, ...(best ? [best] : []), ...out.lines.filter((q) => q.home === h.id).map((q) => q.at)].some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < (h.kind === 'bungalow' ? 2.2 : 3.2))) continue;
        mine.push(p);
        out.trees.push({ home: h.id, at: p, rot: rnd() * Math.PI * 2 });
      }
    });
  }
  return out;
}

/** The timber fences' posts, worked out from the fences (not baked: there are many, and they're quick): one where
 * fences meet, the first fence's way, found in a grid of 0.4 cells */
function postsOf(fences: Fence[]): Plots['posts'] {
  const out: Plots['posts'] = [];
  const grid = new Map<string, Pt[]>();
  const key = (x: number, z: number) => `${Math.floor(x / 0.4)},${Math.floor(z / 0.4)}`;
  for (const f of fences) {
    if (f.kind === 'wall') continue;
    for (let i = 1; i < f.pts.length; i++) {
      const [a, c] = [f.pts[i - 1], f.pts[i]];
      const n = Math.max(1, Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / POST_GAP));
      const rot = -Math.atan2(c[1] - a[1], c[0] - a[0]);
      for (let k = i === 1 ? 0 : 1; k <= n; k++) {
        const p: Pt = [a[0] + ((c[0] - a[0]) * k) / n, a[1] + ((c[1] - a[1]) * k) / n];
        const [gx, gz] = [Math.floor(p[0] / 0.4), Math.floor(p[1] / 0.4)];
        let near = false;
        for (let dx = -1; dx <= 1 && !near; dx++) for (let dz = -1; dz <= 1 && !near; dz++) near = (grid.get(`${gx + dx},${gz + dz}`) ?? []).some((q) => Math.abs(q[0] - p[0]) < 0.2 && Math.abs(q[1] - p[1]) < 0.2);
        if (near) continue;
        const k2 = key(p[0], p[1]);
        grid.set(k2, [...(grid.get(k2) ?? []), p]);
        out.push({ home: f.home, at: p, rot });
      }
    }
  }
  return out;
}
/** Everything but the posts, to the millimetre (worked out when the site is built: baked.ts, key `village-plots`; a
 * third of a second or more as the village loaded, the council rows' way) */
function layRounded(): Plots {
  const r = (v: unknown): unknown => (typeof v === 'number' ? Math.round(v * 1000) / 1000 || 0 : Array.isArray(v) ? v.map(r) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, r(x)])) : v);
  return r({ ...lay(), posts: [] }) as Plots;
}
const BAKED = baked('village-plots', BUILT ? undefined : layRounded);
let laid: Plots | null = null;
/** Everything laid (the baked plots, their posts worked out the first time it's asked for) */
export const plots = (): Plots => (laid ??= { ...BAKED, posts: postsOf(BAKED.fences) });
/** Who owns a point (for the tests): the home's id, or null */
export function ownerAt(p: Pt): string | null {
  for (const id of new Set(HOMES.map((h) => h.lot.block))) {
    const ctx = ctxOf(id);
    const i = owner(ctx, p);
    if (i >= 0) return ctx.homes[i].id;
  }
  return null;
}

/** The gardens' ground's level (their lawns' slab: gardenkit3d.ts `GROUND`) */
const GROUND = 0.15;
/** How far apart the solid boxes along a fence stand, and their half width: closer than Degen is wide (walk.ts `RADIUS`) */
const SOLID_STEP = 0.25;
const SOLID_HALF = 0.08;
/**
 * The fences, walls and pillars solid (the owner's call, 2026-11-29: "solid, alleys open"): a chain of small boxes along
 * each, on the ground (lifted with it, solids.ts); the side gates left open, as the gaps in the front walls are. Joined on
 * the main thread as the estate's chunk loads (council3d.ts `registerCouncil()`)
 */
export function plotSolids(): Box[] {
  const P = plots();
  const out: Box[] = [];
  PLOT_RUNS.length = 0;
  const chain = (pts: Pt[], top: number, kind: 'wall' | 'fence') => {
    for (let i = 1; i < pts.length; i++) {
      const [a, c] = [pts[i - 1], pts[i]];
      const n = Math.max(1, Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / SOLID_STEP));
      const boxes: Box[] = [];
      for (let k = i === 1 ? 0 : 1; k <= n; k++) {
        const [x, z] = [a[0] + ((c[0] - a[0]) * k) / n, a[1] + ((c[1] - a[1]) * k) / n];
        boxes.push([x - SOLID_HALF, z - SOLID_HALF, x + SOLID_HALF, z + SOLID_HALF, top]);
      }
      out.push(...boxes);
      PLOT_RUNS.push({ kind, a, b: c, t: SOLID_HALF, boxes });
    }
  };
  for (const f of P.fences) chain(f.pts, GROUND + (f.kind === 'wall' ? PLOT.wallH + 0.05 : PLOT.fenceH + 0.03), f.kind === 'wall' ? 'wall' : 'fence');
  for (const { at: [x, z] } of P.pillars) out.push([x - 0.15, z - 0.15, x + 0.15, z + 0.15, GROUND + PLOT.pillarH + 0.06]);
  return out;
}
const PLOT_RUNS: { kind: 'wall' | 'fence'; a: Pt; b: Pt; t: number; boxes: Box[] }[] = [];
/** The fences and walls run by run, each with its solid boxes: gone over (docs/climb-plan.md Phase 2: a fence climbed, a front wall vaulted; marked as the estate's chunk joins them) */
export function plotRuns() {
  if (!PLOT_RUNS.length) plotSolids();
  return PLOT_RUNS;
}
