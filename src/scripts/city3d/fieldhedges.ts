/*
 * The fields west of the bungalows closed (the improvement loop's J8b, the owner's pick 2026-11-29: join the old field
 * lines into closed fields, gapped for the streets and footpaths, a field gate here and there, nothing removed).
 * DOM-free, drawing-only (south3d.ts `registerHedges()`, the south's lazy chunk), tested in tests/fieldhedges.test.ts.
 *
 * The old field lines (south.ts `HEDGES`) stopped short of each other in open grass. Now:
 * - a hedge along the fields' side of Field Lane and of Church Road, and down Bramble Lane's, a verge back from each;
 * - a hedge down the fields' west edge, from Field Lane to Church Road, and across each end of the strip north of
 *   Field Lane, with a hedge along that lane's north side too;
 * - each old line carried on to the hedge or verge it stopped short of;
 * - a field gate in every field's road side (and between the fields with none), a gap in the hedge with its gate.
 * `HEDGE_RUNS` is every hedge as drawn, the gates' gaps cut out of it; every old line's every point is in it or a gap.
 */
import { BULB, FOOTPATHS, HEDGES, HALF, PATH_HALF, SOUTH_BLOCKS, SOUTH_STREETS, type Pt } from './south';
import { cross, distTo, lengthOf, pointAlong, rowCrossings, shift, sliceLine, smooth } from './streetfaces';
import { WALK_W } from './layout';

/** A hedge's verge from its street's centre line: the asphalt, the sidewalk, a metre of grass */
export const VERGE = HALF + WALK_W + 1.0;
/** A field gate's gap */
export const GATE_W = 3.2;

const street = (id: string) => SOUTH_STREETS.find((s) => s.id === id)!.pts;
/** A street's line moved `VERGE` onto the side nearer `toward` (carried 8 past each of its ends, where a lane stops in
 * the fields, so the edge hedge meets it) */
function vergeOf(id: string, toward: Pt): Pt[] {
  const raw = street(id);
  const past = (p: Pt, q: Pt): Pt => {
    const l = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1;
    return [p[0] + ((p[0] - q[0]) / l) * 8, p[1] + ((p[1] - q[1]) / l) * 8];
  };
  const pts = [past(raw[0], raw[1]), ...raw, past(raw[raw.length - 1], raw[raw.length - 2])];
  const [a, b] = [shift(pts, VERGE), shift(pts, -VERGE)];
  const near = (l: Pt[]) => Math.min(...l.map((p) => Math.hypot(p[0] - toward[0], p[1] - toward[1])));
  return near(a) < near(b) ? a : b;
}
/** Where line a first crosses line b: its distance along a, or null */
function meet(a: Pt[], b: Pt[]): number | null {
  let d = 0;
  let best: number | null = null;
  for (let i = 1; i < a.length; i++) {
    const l = Math.hypot(a[i][0] - a[i - 1][0], a[i][1] - a[i - 1][1]);
    for (let j = 1; j < b.length; j++) {
      const c = cross(a[i - 1], a[i], b[j - 1], b[j]);
      if (c && (best === null || d + c[0] * l < best)) best = d + c[0] * l;
    }
    d += l;
  }
  return best;
}
/** The part of a line between where it meets two others (or its own ends) */
function between(line: Pt[], from: Pt[] | null, to: Pt[] | null): Pt[] {
  const t0 = from ? (meet(line, from) ?? 0) : 0;
  const t1 = to ? (meet(line, to) ?? lengthOf(line)) : lengthOf(line);
  return sliceLine(line, Math.min(t0, t1), Math.max(t0, t1));
}
/** The point of a line nearest p */
function nearestOn(pts: Pt[], p: Pt): Pt {
  let [best, bd]: [Pt, number] = [pts[0], Infinity];
  for (let i = 1; i < pts.length; i++) {
    const [a, c] = [pts[i - 1], pts[i]];
    const [dx, dz] = [c[0] - a[0], c[1] - a[1]];
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    const q: Pt = [a[0] + dx * t, a[1] + dz * t];
    const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (d < bd) [best, bd] = [q, d];
  }
  return best;
}

/* ---------- The lines ---------- */

const MID: Pt = [-360, 405];
/** The fields' west edge: a wandering line on the old lines' west ends (x -424), past both lanes' ends */
const WEST_LONG = smooth([[-424.5, 300], [-423.5, 318], [-425, 345], [-423, 372], [-424, 392], [-425.2, 412], [-424, 432], [-423, 452], [-424.5, 480]], 3);
const FIELD_S = vergeOf('south-field', MID);
const FIELD_N = vergeOf('south-field', [-360, 318]);
const CHURCH_N = vergeOf('south-church', MID);
/**
 * The fields' east edge: a verge back from Juniper Gardens (the close down off Field Lane) and its turning circle, then
 * from Bramble Lane, whichever stands further west at each point
 */
const BLOCKS_E = SOUTH_BLOCKS.filter((b) => b.poly.some((p) => p[0] < -270 && p[1] > 335 && p[1] < 480)).map((b) => b.poly);
const BRAMBLE_W: Pt[] = (() => {
  const lines = [street('south-bramble'), street('south-c9')];
  const c9 = street('south-c9');
  const bulb = c9[c9.length - 1];
  const R = BULB + WALK_W + 1.0;
  const out: Pt[] = [];
  for (let z = 330; z <= 486; z += 1.5) {
    const xs: number[] = [];
    for (const l of lines)
      for (let i = 1; i < l.length; i++) {
        const [a, c] = [l[i - 1], l[i]];
        if ((a[1] - z) * (c[1] - z) > 0 || a[1] === c[1]) continue;
        const x = a[0] + ((c[0] - a[0]) * (z - a[1])) / (c[1] - a[1]);
        // (moved square off the street, not across: so the verge holds where it slants)
        const sl = Math.abs((c[0] - a[0]) / (c[1] - a[1]));
        xs.push(x - VERGE * Math.sqrt(1 + sl * sl));
      }
    if (Math.abs(z - bulb[1]) < R) xs.push(bulb[0] - Math.sqrt(R * R - (z - bulb[1]) ** 2));
    // (and a verge back from the blocks there: the one between the turning circle and Bramble Lane)
    for (const b of BLOCKS_E) {
      const c = rowCrossings(b, z);
      if (c.length) xs.push(c[0] - 1.6);
    }
    if (xs.length) out.push([Math.min(...xs), z]);
  }
  return out;
})();
const [H0, H1, H2, H3, H4] = HEDGES;

/** The new hedges: each closes a field the old lines left open */
export const FIELD_LINKS: Pt[][] = (() => {
  const fieldS = between(FIELD_S, WEST_LONG, BRAMBLE_W);
  const churchN = between(CHURCH_N, WEST_LONG, BRAMBLE_W);
  const brambleW = between(BRAMBLE_W, FIELD_S, CHURCH_N);
  const west = between(WEST_LONG, FIELD_S, CHURCH_N);
  // (north of Field Lane: its verge from the west edge to the old line's east end, and the strip's two ends)
  const h0 = [H0[0], H0[H0.length - 1]];
  const fieldN = between(FIELD_N, WEST_LONG, [[h0[1][0], h0[1][1] - 30], [h0[1][0], h0[1][1] + 40]]);
  const stripWest = between(WEST_LONG, [[-440, h0[0][1]], [-400, h0[0][1]]], FIELD_N);
  const stripEast: Pt[] = [h0[1], nearestOn(fieldN, h0[1])];
  // (each old line on to the line it stopped short of)
  const on = (from: Pt, to: Pt[]): Pt[] => [from, nearestOn(to, from)];
  return [
    fieldS,
    churchN,
    brambleW,
    west,
    fieldN,
    stripWest,
    stripEast,
    on(H1[0], fieldS),
    on(H1[H1.length - 1], churchN),
    on(H2[0], fieldS),
    on(H2[H2.length - 1], churchN),
    on(H3[H3.length - 1], brambleW),
    on(H4[H4.length - 1], brambleW),
  ].filter((l) => lengthOf(l) > 0.3);
})();

/* ---------- The gates ---------- */

export interface FieldGate {
  /** The hedge it's in (an index into `ALL_HEDGES`), how far along it its middle is */
  line: number;
  t: number;
  /** Its middle and the way the hedge runs there */
  at: Pt;
  u: Pt;
}
/** Every hedge, old and new, whole */
export const ALL_HEDGES: Pt[][] = [...HEDGES, ...FIELD_LINKS];
/** How far along a line the point of it nearest p is */
function tAt(pts: Pt[], p: Pt): number {
  let [best, bd, d] = [0, Infinity, 0];
  for (let i = 1; i < pts.length; i++) {
    const [a, c] = [pts[i - 1], pts[i]];
    const [dx, dz] = [c[0] - a[0], c[1] - a[1]];
    const l = Math.hypot(dx, dz) || 1;
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (l * l)));
    const e = Math.hypot(a[0] + dx * t - p[0], a[1] + dz * t - p[1]);
    if (e < bd) [best, bd] = [d + t * l, e];
    d += l;
  }
  return best;
}
/** A gate halfway along `line` between its points nearest two others (a field's side between its corners) */
function gateBetween(line: number, a: Pt, b: Pt): FieldGate {
  const L = ALL_HEDGES[line];
  const t = (tAt(L, a) + tAt(L, b)) / 2;
  const { p, u } = pointAlong(L, t);
  return { line, t, at: p, u };
}
const N = HEDGES.length;
/** In each field's road side; between the middle row's fields, which have none */
export const FIELD_GATES: FieldGate[] = (() => {
  const [first, last] = [(h: Pt[]) => h[0], (h: Pt[]) => h[h.length - 1]];
  // (a road side's west and east ends, whichever way its street was drawn)
  const westEnd = (h: Pt[]) => (first(h)[0] < last(h)[0] ? first(h) : last(h));
  const eastEnd = (h: Pt[]) => (first(h)[0] < last(h)[0] ? last(h) : first(h));
  const [fieldS, churchN, fieldN] = [N, N + 1, N + 4].map((i) => ALL_HEDGES[i]);
  return [
    // (along Field Lane's south side and Church Road's north side: three fields each, between their corners)
    gateBetween(N, westEnd(fieldS), first(H1)),
    gateBetween(N, first(H1), first(H2)),
    gateBetween(N, first(H2), eastEnd(fieldS)),
    gateBetween(N + 1, westEnd(churchN), last(H1)),
    gateBetween(N + 1, last(H1), last(H2)),
    gateBetween(N + 1, last(H2), eastEnd(churchN)),
    // (the middle row: the east field on Bramble Lane, the others through the lines between them)
    gateBetween(N + 2, last(H3), last(H4)),
    gateBetween(1, nearestOn(H1, first(H3)), nearestOn(H1, first(H4))),
    gateBetween(2, nearestOn(H2, last(H3)), nearestOn(H2, last(H4))),
    // (the strip north of Field Lane)
    gateBetween(N + 4, westEnd(fieldN), eastEnd(fieldN)),
  ].filter((g) => g.t > GATE_W && g.t < lengthOf(ALL_HEDGES[g.line]) - GATE_W);
})();

/** How far either side of a footpath's middle a hedge stops (the path's half width and a little) */
export const PATH_GAP = PATH_HALF + 0.6;
/** Where a footpath crosses a hedge: the stretch of it to leave open (its start and end along the line) */
function pathGaps(line: Pt[]): [number, number][] {
  const out: [number, number][] = [];
  const L = lengthOf(line);
  let open: number | null = null;
  for (let t = 0; t <= L + 0.25; t += 0.25) {
    const p = pointAlong(line, Math.min(t, L)).p;
    const on = FOOTPATHS.some((f) => distTo(f.pts, p) < PATH_GAP);
    if (on && open === null) open = t;
    if (!on && open !== null) {
      out.push([open - 0.25, t]);
      open = null;
    }
  }
  if (open !== null) out.push([open - 0.25, L]);
  return out;
}

/** The hedges as drawn: every line, the gates' gaps and the footpaths' cut out */
export const HEDGE_RUNS: Pt[][] = ALL_HEDGES.flatMap((line, i) => {
  const cuts = [...FIELD_GATES.filter((g) => g.line === i).map((g): [number, number] => [g.t - GATE_W / 2, g.t + GATE_W / 2]), ...pathGaps(line)].sort((a, b) => a[0] - b[0]);
  const out: Pt[][] = [];
  let t = 0;
  for (const [c0, c1] of cuts) {
    if (c0 - t > 0.3) out.push(sliceLine(line, t, c0));
    t = Math.max(t, c1);
  }
  const L = lengthOf(line);
  if (L - t > 0.3) out.push(sliceLine(line, t, L));
  return out;
});
