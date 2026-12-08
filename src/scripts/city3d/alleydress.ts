/*
 * Aldwyn's Green's back alleys done up (docs/backalleys-plan.md, the owner's ask, 2026-12-08: "bins, gates, washing
 * lines and cats"): the alleys behind the terraces (southterraces.ts `ALLEYS`, one strip a house) joined into back
 * streets and dressed. Drawing-only data, DOM-free, out of the boot (village3d.ts draws it in the houses' sites, the
 * village's lazy chunk; its solids joined there on the main thread with the yards'), seeded by each house's id so it's
 * the same every time; tested in tests/alleydress.test.ts.
 *
 * - The ground: at a bend the gap between two neighbours' strips filled (`JOINS`); where two rows back onto each other
 *   the grass between their strips paved (`FILLS`); what grass is left shut in where alleys meet at an angle paved
 *   (`PATCHES`); a channel down the middle (`CHANNELS`), a drain now and then
 *   (`DRAINS`), weeds at the back walls' feet (`WEEDS`).
 * - What's out there: bins put out against the back wall by the gate (`BINS_OUT`, solid, a clear way past), washing
 *   strung across where rows back onto each other (`LINES_ACROSS`), cats on the walls (`CATS`), a lamp where two
 *   yards meet every few houses (`ALLEY_LAMPS`), a bollard at each alley's open end (`ALLEY_BOLLARDS`, solid).
 */
import { ALLEYS, GINNELS, HOUSES, TERRACE, houseFoot, type House } from './southterraces';
import { GARDEN, GARDENS } from './southgardens';
import { DRESS_OF, YARD, backRuns, rollsOf } from './terracedress';
import { SOUTH_BLOCKS } from './south';
import { WALK_W } from './layout';
import type { Box } from './solids';
import { distTo, inside, nearLine, selfCrossings } from './streetfaces';

type Pt = [number, number];

export const ALLEY = {
  /** The channel down the middle's width, a drain's size, every how many strips a drain */
  channel: 0.16,
  drain: 0.22,
  drainEvery: 3,
  /** The weeds' strip at a wall's foot */
  weeds: 0.09,
  /** The widest gap a bend's join or a back street's fill closes */
  joinMost: 2.2,
  fillMost: 2.6,
  /** The least way past a bin, across the alley */
  clear: 0.9,
  /** A line across: its height over the ground, the washing's hem at least, the longest it spans */
  lineH: 1.8,
  hem: 1.5,
  lineMost: 6.6,
  /** A lamp: its post's top over the ground, how far its head reaches out over the alley; every how many houses */
  lampH: 2.25,
  lampOut: 0.45,
  lampEvery: 4,
  /** A bollard: radius, height; how far in from the alley's end */
  bollard: { r: 0.07, h: 0.55 },
  bollardIn: 0.3,
  /** The leftover grass paved: the grid it's found on, the biggest patch paved */
  cell: 0.2,
  patchMost: 14,
  /** A cat's length nose to rump (sitting, it's about half as tall) */
  cat: 0.26,
} as const;

/** The top of a yard's back wall (its coping) over the ground */
export const WALL_TOP = GARDEN.wallH + 0.04;

const lerp = (a: Pt, c: Pt, f: number): Pt => [a[0] + (c[0] - a[0]) * f, a[1] + (c[1] - a[1]) * f];
const dist = (a: Pt, c: Pt) => Math.hypot(a[0] - c[0], a[1] - c[1]);
const mid = (a: Pt, c: Pt): Pt => lerp(a, c, 0.5);
/** The nearest a point comes to a segment */
export function segDist(p: Pt, a: Pt, c: Pt) {
  const [dx, dz] = [c[0] - a[0], c[1] - a[1]];
  const l2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2));
  return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t);
}
/** Where a ray from p along u first meets the segment a–c (its distance along u), or null */
function rayHit(p: Pt, u: Pt, a: Pt, c: Pt): number | null {
  const [ex, ez] = [c[0] - a[0], c[1] - a[1]];
  const den = u[0] * ez - u[1] * ex;
  if (Math.abs(den) < 1e-9) return null;
  const [wx, wz] = [a[0] - p[0], a[1] - p[1]];
  const t = (wx * ez - wz * ex) / den;
  const s = (wx * u[1] - wz * u[0]) / den;
  return t > 0 && s >= 0 && s <= 1 ? t : null;
}

const H = new Map(HOUSES.map((h) => [h.id, h]));
const ORDER = new Map(HOUSES.map((h, i) => [h.id, i]));
const GARDEN_OF = new Map(GARDENS.map((g) => [g.house, g]));
const BLOCK_OF = new Map(SOUTH_BLOCKS.map((b) => [b.id, b]));
/** Things with outlines filed by a coarse grid of their boxes, for a quick "which might hold this point" */
function filed<T extends { poly: Pt[] }>(items: T[]) {
  const S = 4;
  const cells = new Map<string, { it: T; box: number[] }[]>();
  for (const it of items) {
    const { poly } = it;
    const box = [
      Math.min(...poly.map((p) => p[0])),
      Math.min(...poly.map((p) => p[1])),
      Math.max(...poly.map((p) => p[0])),
      Math.max(...poly.map((p) => p[1])),
    ];
    for (let i = Math.floor(box[0] / S); i <= Math.floor(box[2] / S); i++)
      for (let k = Math.floor(box[1] / S); k <= Math.floor(box[3] / S); k++) {
        const id = `${i},${k}`;
        const l = cells.get(id);
        if (l) l.push({ it, box });
        else cells.set(id, [{ it, box }]);
      }
  }
  /** The things whose outline holds p */
  return (p: Pt) =>
    (cells.get(`${Math.floor(p[0] / S)},${Math.floor(p[1] / S)}`) ?? [])
      .filter(({ box }) => p[0] >= box[0] && p[0] <= box[2] && p[1] >= box[1] && p[1] <= box[3])
      .map(({ it }) => it)
      .filter((it) => inside(it.poly, p));
}
/** Each house's foot and yard, filed */
const TAKEN = filed(
  HOUSES.flatMap((h) => {
    const out: Pt[][] = [houseFoot(h)];
    const g = GARDEN_OF.get(h.id);
    if (g) out.push(g.yard);
    return out.map((poly) => ({ poly }));
  }),
);
/** Whether a point's in a house or a yard (a little in from their edges: the alleys meet the yards' walls) */
export function taken(p: Pt, edge = 0.06) {
  return TAKEN(p).some(({ poly }) => distTo(poly, p, true) > edge);
}
/** Whether a piece of ground is clear to pave: in its block, off its pavement, in no house or yard */
function clearGround(poly: Pt[], block: string) {
  const b = BLOCK_OF.get(block);
  if (!b || selfCrossings(poly)) return false;
  const c: Pt = [poly.reduce((s, p) => s + p[0], 0) / poly.length, poly.reduce((s, p) => s + p[1], 0) / poly.length];
  // (its corners drawn a little in towards its middle, and the points between them)
  const pts: Pt[] = [c, ...poly.map((p) => lerp(p, c, 0.12)), ...poly.map((p, i) => lerp(mid(p, poly[(i + 1) % poly.length]), c, 0.12))];
  return pts.every((p) => inside(b.poly, p) && distTo(b.poly, p, true) > WALK_W + 0.3 && !taken(p));
}

/* ---------- The ground ---------- */

export interface Strip {
  house: string;
  /** Its corners: the yard's side (along the back wall) a0–a1, the far side b1–b0 (alley.poly's order) */
  poly: Pt[];
  /** Across the alley from the back wall (out of the yard) */
  out: Pt;
}
export const STRIPS: Strip[] = ALLEYS.map((a) => {
  const [nx, nz] = H.get(a.house)!.face;
  return { house: a.house, poly: a.poly, out: [-nx, -nz] };
});
const STRIP_OF = new Map(STRIPS.map((s) => [s.house, s]));
/** The strips holding a point */
const STRIPS_AT = filed(STRIPS);

/** At a bend: the gap from one house's strip to its neighbour's along the row, filled (its four corners) */
export const JOINS: { from: string; to: string; poly: Pt[] }[] = (() => {
  const out: { from: string; to: string; poly: Pt[] }[] = [];
  for (const s of STRIPS) {
    const h = H.get(s.house)!;
    const n = HOUSES[ORDER.get(s.house)! + 1];
    const t = n && STRIP_OF.get(n.id);
    if (!t || n.street !== h.street || n.block !== h.block) continue;
    // (whichever of s's ends faces t's other end: the wall's side to the wall's side, the far side to the far side)
    const ways: Pt[][] = [
      [s.poly[1], t.poly[0], t.poly[3], s.poly[2]],
      [s.poly[0], t.poly[1], t.poly[2], s.poly[3]],
    ];
    const gap = (q: Pt[]) => Math.max(dist(q[0], q[1]), dist(q[2], q[3]));
    const q = gap(ways[0]) <= gap(ways[1]) ? ways[0] : ways[1];
    const g = gap(q);
    if (g < 0.05 || g > ALLEY.joinMost) continue;
    if (clearGround(q, h.block)) out.push({ from: s.house, to: n.id, poly: q });
  }
  return out;
})();

/** Where two rows back onto each other, a back street: the house across, the ground between the two strips (`d` across
 * at its middle), paved where there's any (once a pair) */
export interface Fill {
  house: string;
  across: string;
  poly: Pt[];
  d: number;
  paved: boolean;
}
export const FILLS: Fill[] = (() => {
  const out: Fill[] = [];
  const seen = new Set<string>();
  for (const s of STRIPS) {
    const h = H.get(s.house)!;
    const [b0, b1] = [s.poly[3], s.poly[2]];
    // (out from the far side's two ends and its middle, until another row's strip)
    const hit = (p: Pt): { d: number; house: string } | null => {
      for (let d = 0.02; d <= ALLEY.fillMost + 0.02; d += 0.04) {
        const q: Pt = [p[0] + s.out[0] * d, p[1] + s.out[1] * d];
        const o = STRIPS_AT(q).find((t) => t !== s && Math.abs(H.get(t.house)!.face[0] * s.out[0] + H.get(t.house)!.face[1] * s.out[1]) > 0.7);
        if (o) return { d, house: o.house };
        if (taken(q)) return null;
      }
      return null;
    };
    // (the middle's ray finds the row across; the ends' shape the paving, the middle's reach where they miss)
    const m = hit(mid(b0, b1));
    if (!m) continue;
    const hits = [hit(lerp(b0, b1, 0.08)) ?? m, m, hit(lerp(b0, b1, 0.92)) ?? m];
    const across = m.house;
    // (facing each other: the other row's strip faces back this way)
    if (H.get(across)!.face[0] * s.out[0] + H.get(across)!.face[1] * s.out[1] < 0.7) continue;
    const key = [s.house, across].sort().join(' ');
    if (seen.has(key)) continue;
    const [d0, d1] = [hits[0]!.d, hits[2]!.d];
    const poly: Pt[] = [b0, b1, [b1[0] + s.out[0] * d1, b1[1] + s.out[1] * d1], [b0[0] + s.out[0] * d0, b0[1] + s.out[1] * d0]];
    // (the two strips touching already: a back street with nothing between to pave)
    const paved = Math.max(d0, d1) >= 0.06;
    if (paved && !clearGround(poly, h.block)) continue;
    seen.add(key);
    out.push({ house: s.house, across, poly, d: hits[1]!.d, paved });
  }
  return out;
})();

/** How far across to the row behind (from a strip's far side's middle, out to the strip facing it), every strip on a
 * back street (whether or not its pair's paved) */
const BACK = (() => {
  const back = new Map<string, number>();
  const across = new Map<string, string>();
  for (const s of STRIPS) {
    const m = mid(s.poly[3], s.poly[2]);
    for (let d = 0.02; d <= ALLEY.fillMost + 0.02; d += 0.04) {
      const q: Pt = [m[0] + s.out[0] * d, m[1] + s.out[1] * d];
      const o = STRIPS_AT(q).find((t) => t !== s && H.get(t.house)!.face[0] * s.out[0] + H.get(t.house)!.face[1] * s.out[1] > 0.7);
      if (o) {
        back.set(s.house, d);
        across.set(s.house, o.house);
        break;
      }
      if (taken(q)) break;
    }
  }
  // (the row across on the back street too, where its own look across missed: a back street has two sides)
  for (const [h, o] of [...across])
    if (!back.has(o)) {
      back.set(o, back.get(h)!);
      across.set(o, h);
    }
  return new Map([...back].map(([h, d]) => [h, { d, across: across.get(h)! }]));
})();
/** Which of a back street's two rows draws its channel: the one on the street that sorts first (the same row all
 * along), or for a row backing onto its own street, the one facing a fixed way */
function drawsBack(h: string, across: string) {
  const [a, b] = [H.get(h)!, H.get(across)!];
  if (a.street !== b.street) return a.street < b.street;
  return -a.face[0] * 0.6 - a.face[1] * 0.8 >= 0;
}

/** The grass left over where alleys meet at an angle or rows splay apart: each small patch shut in by the alleys and the
 * yards (none reaching a pavement or open land), paved; the house whose strip it's nearest draws it */
export const PATCHES: { house: string; poly: Pt[] }[] = (() => {
  const C = ALLEY.cell;
  const most = ALLEY.patchMost / (C * C);
  const pieces = filed([...STRIPS, ...JOINS, ...FILLS.filter((f) => f.paved)]);
  const key = (i: number, k: number) => `${i},${k}`;
  // (a cell's ground, looked at when first needed: 0 grass, 1 alley, 2 a house or yard, 3 out: the pavement, open land)
  // (a cell near its block's edge is out: reached by spreading from inside the block, it's in the block till then)
  const state = new Map<string, number>();
  const edges = new Map<string, (p: Pt) => number>();
  const edgeOf = (b: (typeof SOUTH_BLOCKS)[number]) => {
    let f = edges.get(b.id);
    if (!f) edges.set(b.id, (f = nearLine(b.poly, WALK_W + 0.5, true)));
    return f;
  };
  const look = (i: number, k: number, b: (typeof SOUTH_BLOCKS)[number]) => {
    const id = key(i, k);
    let st = state.get(id);
    if (st === undefined) {
      const p: Pt = [(i + 0.5) * C, (k + 0.5) * C];
      st = pieces(p).length ? 1 : taken(p, 0) ? 2 : edgeOf(b)(p) < WALK_W + 0.3 ? 3 : 0;
      state.set(id, st);
    }
    return st;
  };
  const out: { house: string; poly: Pt[] }[] = [];
  const done = new Set<string>();
  const ground: { house: string; poly: Pt[] }[] = [...STRIPS, ...JOINS.map((j) => ({ house: j.from, poly: j.poly })), ...FILLS.filter((f) => f.paved)];
  for (const s of ground) {
    const b = BLOCK_OF.get(H.get(s.house)!.block)!;
    // (from just off each of the piece's sides, outward)
    const c: Pt = [s.poly.reduce((t, p) => t + p[0], 0) / s.poly.length, s.poly.reduce((t, p) => t + p[1], 0) / s.poly.length];
    const seeds: Pt[] = s.poly.flatMap((p, i) => {
      const q = s.poly[(i + 1) % s.poly.length];
      return [0.25, 0.5, 0.75].map((f): Pt => {
        const m = lerp(p, q, f);
        const l = dist(m, c) || 1;
        return [m[0] + ((m[0] - c[0]) / l) * C * 1.5, m[1] + ((m[1] - c[1]) / l) * C * 1.5];
      });
    });
    for (const seed of seeds) {
      const [si, sk] = [Math.floor(seed[0] / C), Math.floor(seed[1] / C)];
      if (done.has(key(si, sk)) || look(si, sk, b) !== 0) continue;
      // (the patch: its cells, and whether it's shut in by alleys and yards with the alleys round much of it)
      const cells: [number, number][] = [];
      const todo: [number, number][] = [[si, sk]];
      done.add(key(si, sk));
      let open = false;
      let alley = 0;
      let edge = 0;
      while (todo.length && !open) {
        const [i, k] = todo.pop()!;
        cells.push([i, k]);
        if (cells.length > most) open = true;
        for (const [di, dk] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const ns = look(i + di, k + dk, b);
          if (ns === 3) open = true;
          else if (ns === 0) {
            const n = key(i + di, k + dk);
            if (!done.has(n)) {
              done.add(n);
              todo.push([i + di, k + dk]);
            }
          } else {
            edge++;
            if (ns === 1) alley++;
          }
        }
      }
      if (open || alley < edge * 0.3) continue;
      // (its outline: the hull of its cells' corners where that keeps off the houses and yards, else of their middles)
      const corners = cells.flatMap(([i, k]): Pt[] => [
        [i * C, k * C],
        [(i + 1) * C, k * C],
        [(i + 1) * C, (k + 1) * C],
        [i * C, (k + 1) * C],
      ]);
      const middles = cells.map(([i, k]): Pt => [(i + 0.5) * C, (k + 0.5) * C]);
      const poly = [hull(corners), hull(middles)].find((h) => h.length >= 3 && area(h) <= ALLEY.patchMost * 1.2 && clearPatch(h));
      if (!poly) continue;
      const m = middles[Math.floor(middles.length / 2)];
      const near = STRIPS.reduce((x, t) => (dist(mid(t.poly[0], t.poly[2]), m) < dist(mid(x.poly[0], x.poly[2]), m) ? t : x));
      out.push({ house: near.house, poly });
    }
  }
  return out;
})();
/** The alleys' ground: the strips, joins, paved back streets and patches holding a point */
const ALLEY_AT = filed<{ poly: Pt[] }>([...STRIPS, ...JOINS, ...FILLS.filter((f) => f.paved), ...PATCHES]);

/** Whether a patch's outline keeps off the houses, the yards and the pavement (points across it, a little in from its
 * edge) */
function clearPatch(poly: Pt[]) {
  const xs = poly.map((p) => p[0]);
  const zs = poly.map((p) => p[1]);
  const c: Pt = [xs.reduce((t, v) => t + v, 0) / xs.length, zs.reduce((t, v) => t + v, 0) / zs.length];
  if ([c, ...poly.map((p) => lerp(p, c, 0.15))].some((p) => taken(p, 0))) return false;
  for (let x = Math.min(...xs); x <= Math.max(...xs); x += 0.1)
    for (let z = Math.min(...zs); z <= Math.max(...zs); z += 0.1) {
      const p: Pt = [x, z];
      if (inside(poly, p) && taken(p, 0.06)) return false;
    }
  return true;
}
/** A polygon's area */
export function area(poly: Pt[]) {
  return Math.abs(poly.reduce((t, a, i) => t + a[0] * poly[(i + 1) % poly.length][1] - poly[(i + 1) % poly.length][0] * a[1], 0)) / 2;
}
/** The convex hull of some points */
function hull(pts: Pt[]): Pt[] {
  const ps = [...new Map(pts.map((p) => [`${p[0].toFixed(3)},${p[1].toFixed(3)}`, p])).values()].sort((a, c) => a[0] - c[0] || a[1] - c[1]);
  if (ps.length < 3) return ps;
  const cross = (o: Pt, a: Pt, c: Pt) => (a[0] - o[0]) * (c[1] - o[1]) - (a[1] - o[1]) * (c[0] - o[0]);
  const lo: Pt[] = [];
  for (const p of ps) {
    while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop();
    lo.push(p);
  }
  const hi: Pt[] = [];
  for (const p of [...ps].reverse()) {
    while (hi.length >= 2 && cross(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop();
    hi.push(p);
  }
  return [...lo.slice(0, -1), ...hi.slice(0, -1)];
}

/** The channel down the middle: a strip's (down the back street's middle where it's one, drawn by one row's strips
 * only, the same row all along), and on from each to the next house's where they don't meet */
export const CHANNELS: { house: string; line: [Pt, Pt]; join: boolean }[] = (() => {
  const out: { house: string; line: [Pt, Pt]; join: boolean }[] = [];
  const ends = new Map<string, [Pt, Pt]>();
  for (const s of STRIPS) {
    const back = BACK.get(s.house);
    const d = back?.d;
    // (a back street's: one of its rows draws it)
    if (back && !drawsBack(s.house, back.across)) continue;
    // (how far out from the back wall: the strip's middle, or the back street's)
    const w = TERRACE.alley;
    const o = d !== undefined ? w + d / 2 : w / 2;
    const [a0, a1] = [s.poly[0], s.poly[1]];
    const e: [Pt, Pt] = [
      [a0[0] + s.out[0] * o, a0[1] + s.out[1] * o],
      [a1[0] + s.out[0] * o, a1[1] + s.out[1] * o],
    ];
    ends.set(s.house, e);
    out.push({ house: s.house, line: e, join: false });
  }
  // (each house's channel on to its neighbour's along the row, where they don't meet: at a bend, or where the alley
  // widens into a back street)
  for (const s of STRIPS) {
    const h = H.get(s.house)!;
    const n = HOUSES[ORDER.get(s.house)! + 1];
    const [a, c] = [ends.get(s.house), n && ends.get(n.id)];
    if (!a || !c || n.street !== h.street || n.block !== h.block) continue;
    // (the nearer ends)
    const pairs: [Pt, Pt][] = [[a[1], c[0]], [a[0], c[1]], [a[1], c[1]], [a[0], c[0]]];
    const [p, q] = pairs.reduce((m, x) => (dist(x[0], x[1]) < dist(m[0], m[1]) ? x : m));
    // (only where it runs on the alley's ground all the way: between two back streets' middles it can cut a corner)
    if (dist(p, q) > 0.04 && dist(p, q) < ALLEY.joinMost + 0.4 && [0.25, 0.5, 0.75].every((f) => onAlley(lerp(p, q, f)))) out.push({ house: s.house, line: [p, q], join: true });
  }
  return out;
})();

/** A drain in the channel every few strips (its middle, and the way the channel runs) */
export const DRAINS: { house: string; at: Pt; along: Pt }[] = CHANNELS.filter((c) => !c.join)
  .filter((_, i) => i % ALLEY.drainEvery === 1)
  .map(({ house, line: [a, c] }) => {
    const l = dist(a, c) || 1;
    return {
      house,
      at: mid(a, c),
      along: [(c[0] - a[0]) / l, (c[1] - a[1]) / l] as Pt,
    };
  });

/** Weeds at the foot of each back wall, on the alley's side (near only) */
export const WEEDS: [Pt, Pt][] = STRIPS.map((s) => [s.poly[0], s.poly[1]]);

/* ---------- What's out there ---------- */

export type Coat = 'black' | 'ginger' | 'grey' | 'tuxedo';
export type Pose = 'sit' | 'loaf' | 'stretch';
export interface AlleyDress {
  house: string;
  /** Its bins put out in the alley (each's middle), against the back wall by the gate */
  binsOut: Pt[];
  /** A cat on its back wall: where (on the coping), the way it faces, how it's lying, its coat */
  cat: { at: Pt; face: Pt; pose: Pose; coat: Coat } | null;
}

/** A gate's gap along the back wall (from its two ends), as terracedress.ts lays it */
const gateOf = (house: string) => DRESS_OF.get(house)?.gate ?? null;

function dressOf(h: House): AlleyDress {
  const r = rollsOf(`${h.id} alley`);
  const s = STRIP_OF.get(h.id);
  const g = GARDEN_OF.get(h.id);
  const gate = gateOf(h.id);
  const wantsBins = r() < 0.27;
  const nBins = r() < 0.5 ? 1 : 2;
  const wantsCat = r() < 0.15;
  const catF = 0.25 + r() * 0.5;
  const pose = (['sit', 'loaf', 'stretch'] as const)[Math.floor(r() * 3)];
  const coat = (['black', 'ginger', 'grey', 'tuxedo'] as const)[Math.floor(r() * 4)];
  const catBack = r() < 0.5;
  const binsOut: Pt[] = [];
  let cat: AlleyDress['cat'] = null;
  if (s && g) {
    const [bl, br] = g.back;
    const wl = dist(bl, br);
    const u: Pt = [(br[0] - bl[0]) / wl, (br[1] - bl[1]) / wl];
    // Its bins out: beside the gate on the wall's longer side, just off the wall
    if (wantsBins && gate) {
      const tOf = (p: Pt) => (p[0] - bl[0]) * u[0] + (p[1] - bl[1]) * u[1];
      const [t0, t1] = [Math.min(tOf(gate[0]), tOf(gate[1])), Math.max(tOf(gate[0]), tOf(gate[1]))];
      const right = wl - t1 >= t0;
      const off = 0.06 + YARD.bin.d / 2 + 0.04;
      for (let k = 0; k < nBins; k++) {
        const t = right ? t1 + 0.1 + YARD.bin.w / 2 + k * (YARD.bin.w + 0.04) : t0 - 0.1 - YARD.bin.w / 2 - k * (YARD.bin.w + 0.04);
        if (t < YARD.bin.w / 2 + 0.05 || t > wl - YARD.bin.w / 2 - 0.05) break;
        const c: Pt = [bl[0] + u[0] * t + s.out[0] * off, bl[1] + u[1] * t + s.out[1] * off];
        // (on its own strip, all of it, and no one else's: where two rows meet at a corner their strips overlap)
        const corners: Pt[] = [-1, 1].flatMap((a) => [-1, 1].map((b): Pt => [c[0] + u[0] * a * (YARD.bin.w / 2) + s.out[0] * b * (YARD.bin.d / 2), c[1] + u[1] * a * (YARD.bin.w / 2) + s.out[1] * b * (YARD.bin.d / 2)]));
        const others = (p: Pt) => STRIPS.some((t) => t !== s && inside(t.poly, p)) || JOINS.some((j) => inside(j.poly, p));
        if (!corners.every((p) => inside(s.poly, p)) || [c, ...corners].some(others)) break;
        binsOut.push(c);
      }
    }
    // A cat on the longest run of its back wall, clear of the gate's posts
    if (wantsCat) {
      const runs = backRuns(h.id).filter(([a, c]) => dist(a, c) > ALLEY.cat + 0.3);
      const run = runs.sort((x, y) => dist(y[0], y[1]) - dist(x[0], x[1]))[0];
      if (run) {
        const at = lerp(run[0], run[1], catF);
        const l = dist(run[0], run[1]);
        const along: Pt = [(run[1][0] - run[0][0]) / l, (run[1][1] - run[0][1]) / l];
        // (sitting, it looks out over the alley; curled up or stretched, it lies along the wall)
        const face: Pt = pose === 'sit' ? s.out : catBack ? [-along[0], -along[1]] : along;
        cat = { at, face, pose, coat };
      }
    }
  }
  return { house: h.id, binsOut, cat };
}

export const ALLEY_DRESS: AlleyDress[] = STRIPS.map((s) => dressOf(H.get(s.house)!));
export const ALLEY_DRESS_OF = new Map(ALLEY_DRESS.map((d) => [d.house, d]));
export const CATS = ALLEY_DRESS.flatMap((d) => (d.cat ? [{ house: d.house, ...d.cat }] : []));
export const BINS_OUT = ALLEY_DRESS.flatMap((d) => d.binsOut.map((at) => ({ house: d.house, at })));

/** Washing strung across a back street: from an iron post on one row's back wall to one on the other's, about one
 * back street in two, at the end of the wall away from the gate */
export const LINES_ACROSS: { house: string; across: string; ends: [Pt, Pt] }[] = FILLS.flatMap((f) => {
  const r = rollsOf(`${f.house} line`);
  if (r() >= 0.6) return [];
  const s = STRIP_OF.get(f.house)!;
  const g = GARDEN_OF.get(f.house)!;
  const gate = gateOf(f.house);
  const [bl, br] = g.back;
  // (along its wall from the end away from its gate, the first spot whose line meets a back wall across)
  const gm = gate ? mid(gate[0], gate[1]) : bl;
  const fs = dist(gm, bl) > dist(gm, br) ? [0.15, 0.3, 0.45] : [0.85, 0.7, 0.55];
  for (const fr of fs) {
    const p = lerp(bl, br, fr);
    if (gate && segDist(p, gate[0], gate[1]) < 0.3) continue;
    let best: { d: number; house: string } | null = null;
    for (const o of GARDENS) {
      if (o.house === f.house) continue;
      const oh = H.get(o.house)!;
      if (oh.face[0] * s.out[0] + oh.face[1] * s.out[1] < 0.7) continue;
      const d = rayHit(p, s.out, o.back[0], o.back[1]);
      if (d !== null && (!best || d < best.d)) best = { d, house: o.house };
    }
    if (!best || best.d > ALLEY.lineMost || best.d < 2) continue;
    const q: Pt = [p[0] + s.out[0] * best.d, p[1] + s.out[1] * best.d];
    // (not across the other's gate, nor through a house or a yard)
    const og = gateOf(best.house);
    if (og && segDist(q, og[0], og[1]) < 0.3) continue;
    if (Array.from({ length: 9 }, (_, k) => lerp(p, q, (k + 1) / 10)).some((x) => taken(x, 0))) continue;
    return [{ house: f.house, across: best.house, ends: [p, q] as [Pt, Pt] }];
  }
  return [];
});

/** Whether a point's on the alleys' ground: a strip, a join, a paved back street or a patch */
export function onAlley(p: Pt) {
  return ALLEY_AT(p).length > 0;
}

/** A lamp where two yards' back walls meet, every few houses along an alley: the post on the wall's end (the end away
 * from the gate, or the other where that one's head wouldn't be over the alley), its head out over the alley */
export const ALLEY_LAMPS: { house: string; at: Pt; out: Pt }[] = STRIPS.filter((_, i) => i % ALLEY.lampEvery === 2).flatMap((s) => {
  const g = GARDEN_OF.get(s.house);
  if (!g) return [];
  const gate = gateOf(s.house);
  const [bl, br] = g.back;
  const nearL = gate ? Math.min(dist(gate[0], bl), dist(gate[1], bl)) < Math.min(dist(gate[0], br), dist(gate[1], br)) : false;
  for (const at of nearL ? [br, bl] : [bl, br]) {
    const head: Pt = [at[0] + s.out[0] * ALLEY.lampOut, at[1] + s.out[1] * ALLEY.lampOut];
    if (gate && segDist(at, gate[0], gate[1]) < 0.1) continue;
    if (onAlley(head)) return [{ house: s.house, at, out: s.out }];
  }
  return [];
});

/** A bollard at each alley's open end: where a strip's end isn't carried on by a neighbour, a join or a back street's
 * other half, and the way on leads out (to a pavement or a ginnel) rather than into someone's yard */
export const ALLEY_BOLLARDS: { house: string; at: Pt }[] = (() => {
  const out: { house: string; at: Pt }[] = [];
  const ginnelEnds = GINNELS.map((g) => g.at);
  for (const s of STRIPS) {
    const h = H.get(s.house)!;
    const b = BLOCK_OF.get(h.block)!;
    for (const [i, j, k, l] of [
      [0, 3, 1, 2],
      [1, 2, 0, 3],
    ]) {
      const e = mid(s.poly[i], s.poly[j]);
      const o = mid(s.poly[k], s.poly[l]);
      const len = dist(e, o) || 1;
      // (out of this end, along the alley)
      const t: Pt = [(e[0] - o[0]) / len, (e[1] - o[1]) / len];
      const at = (d: number): Pt => [e[0] + t[0] * d, e[1] + t[1] * d];
      const carried = [0.15, 0.35].some((d) => {
        const q = at(d);
        return ALLEY_AT(q).some((x) => x !== s);
      });
      if (carried) continue;
      // (the way on: clear of houses and yards for a metre, then out to the pavement or a ginnel within four)
      if ([0.3, 0.6, 1.0].some((d) => taken(at(d), 0))) continue;
      let leads = false;
      for (let d = 0.2; d <= 4 && !leads; d += 0.2) {
        const q = at(d);
        if (taken(q, 0)) break;
        if (!inside(b.poly, q) || distTo(b.poly, q, true) < WALK_W + 0.1) leads = true;
        else if (ginnelEnds.some((g) => dist(g, q) < TERRACE.yard + TERRACE.depth + TERRACE.rear + TERRACE.alley + 0.5 && dist(g, q) > 0) && GINNELS.some((gn) => onGinnel(gn, q))) leads = true;
      }
      if (!leads) continue;
      const p = at(-ALLEY.bollardIn);
      if (!out.some((x) => dist(x.at, p) < 0.8)) out.push({ house: s.house, at: p });
    }
  }
  return out;
})();
function onGinnel(g: (typeof GINNELS)[number], q: Pt) {
  const [nx, nz] = g.face;
  const L = TERRACE.yard + TERRACE.depth + TERRACE.rear + TERRACE.alley;
  const rel: Pt = [q[0] - g.at[0], q[1] - g.at[1]];
  const along = -(rel[0] * nx + rel[1] * nz) + TERRACE.yard;
  const across = Math.abs(rel[0] * -nz + rel[1] * nx);
  return along >= 0 && along <= L && across <= g.w / 2;
}

/* ---------- The solids ---------- */

/** The bins out and the bollards (on the ground, lifted with it: solids.ts); joined on the main thread as the
 * village's chunk loads */
export const ALLEY_SOLIDS: Box[] = [
  ...BINS_OUT.map(({ at }): Box => [at[0] - 0.18, at[1] - 0.18, at[0] + 0.18, at[1] + 0.18, 0.15 + YARD.bin.h + 0.04]),
  ...ALLEY_BOLLARDS.map(({ at: p }): Box => [p[0] - ALLEY.bollard.r, p[1] - ALLEY.bollard.r, p[0] + ALLEY.bollard.r, p[1] + ALLEY.bollard.r, 0.15 + ALLEY.bollard.h]),
];
