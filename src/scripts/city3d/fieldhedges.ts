/**
 * The fields' hedges joined up (the improvement loop's J8b, the owner's pick, 2026-11-29: "join into fields"): the old
 * field lines west of the bungalows (south.ts `HEDGES`) stopped short in open grass, closing nothing. Here a hedge runs
 * along the field side of each lane that bounds them (Field Lane north, Church Road south; on the east, where the bungalows' land begins), clear
 * of every street, footpath, block and the brook, a field gate left in each long run; and each loose end of the old
 * lines is carried on to the nearest of them. `HEDGES` itself is untouched (the lanes were laid along it).
 *
 * DOM-free, drawing-only (Endswood's chunk, south3d.ts; tested in tests/fieldhedges.test.ts).
 */
import { BROOK, BROOK_HALF, FOOTPATHS, HEDGES, PATH_HALF, REC, SOUTH_BLOCKS, SOUTH_STREETS, zoneAt } from './south';
import { distTo, inside, type Pt } from './streetfaces';

/** The lanes the fields are bounded by; how far past a lane's edge the hedge stands; the gates' half width and spacing */
// (Southfold Lane too, where it leaves the village for the brook's bridge and the south: a country lane, the owner's
// call, 2026-12-03, docs/endswood-repair-plan.md Phase 5)
const BOUNDS = ['south-field', 'south-church', 'south-southfold'];
const OFF = 1.2;
const GATE_HALF = 1.8;
const GATE_EVERY = 40;
/** Where the fields are (west of the bungalows) */
const AREA = { x0: -426, x1: -270, z0: 320, z1: 490 };
/** ...and the fields Southfold Lane runs through south of the village */
const SOUTH_AREA = { x0: -300, x1: -60, z0: 498, z1: 640 };
const inArea = (a: typeof AREA, p: Pt) => p[0] >= a.x0 && p[0] <= a.x1 && p[1] >= a.z0 && p[1] <= a.z1;
/** How far an old line's loose end may be carried on to a new one */
const REACH = 9;

/** Whether a hedge may stand here: in the fields, off every street, footpath, block and the brook */
export function clearForHedge(p: Pt): boolean {
  if (!inArea(AREA, p) && !inArea(SOUTH_AREA, p)) return false;
  if (inside(REC, p) || distTo(REC, p, true) < 1.5) return false;
  if (zoneAt(p[0], p[1]) !== 'fields') return false;
  if (SOUTH_BLOCKS.some((b) => inside(b.poly, p))) return false;
  if (SOUTH_STREETS.some((s) => distTo(s.pts, p) < s.half + OFF - 0.25)) return false;
  if (FOOTPATHS.some((f) => distTo(f.pts, p) < PATH_HALF + 1.2)) return false;
  return distTo(BROOK, p) > BROOK_HALF + 2;
}

/** A line's points pushed `d` to one side (+1 left of its run, -1 right) */
function offset(pts: Pt[], d: number): Pt[] {
  return pts.map((p, i) => {
    const [a, c] = [pts[Math.max(0, i - 1)], pts[Math.min(pts.length - 1, i + 1)]];
    const l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
    return [p[0] - ((c[1] - a[1]) / l) * d, p[1] + ((c[0] - a[0]) / l) * d];
  });
}
/** Runs of consecutive points that pass `ok`, each at least `min` points */
function runs(pts: Pt[], ok: (p: Pt) => boolean, min = 4): Pt[][] {
  const out: Pt[][] = [];
  let cur: Pt[] = [];
  for (const p of pts) {
    if (ok(p)) cur.push(p);
    else {
      if (cur.length >= min) out.push(cur);
      cur = [];
    }
  }
  if (cur.length >= min) out.push(cur);
  return out;
}
/** A run with a field gate left in it every so far along */
function gated(run: Pt[]): Pt[][] {
  const d: number[] = [0];
  for (let i = 1; i < run.length; i++) d.push(d[i - 1] + Math.hypot(run[i][0] - run[i - 1][0], run[i][1] - run[i - 1][1]));
  const L = d[d.length - 1];
  const n = Math.floor(L / GATE_EVERY);
  if (n < 1) return [run];
  const at = Array.from({ length: n }, (_, k) => (L * (k + 1)) / (n + 1));
  return runs(
    run.map((p, i) => [p, i] as const).map(([p, i]) => (at.some((g) => Math.abs(d[i] - g) < GATE_HALF) ? null : p)) as Pt[],
    (p) => p !== null,
    2
  );
}

/** The hedges along the lanes' field sides, gated */
export const FIELD_EDGES: Pt[][] = BOUNDS.flatMap((id) => {
  const s = SOUTH_STREETS.find((q) => q.id === id);
  if (!s) return [];
  return [1, -1].flatMap((side) => runs(offset(s.pts, side * (s.half + OFF)), clearForHedge)).flatMap(gated);
});

/** The fields' east side, where the bungalows' land begins (south.ts `zoneAt()`: x -294), a little in from it and
 * wandering a little (no ruler-straight edges), clear as the rest */
const EAST: Pt[] = Array.from({ length: 80 }, (_, i): Pt => {
  const z = 346 + i * 1.5;
  return [-296 + 0.6 * Math.sin(z * 0.15), z];
});
FIELD_EDGES.push(...runs(EAST, clearForHedge).flatMap(gated));

/** Each old line's loose end carried on to the nearest new hedge, if near and the way is clear */
export const FIELD_JOINS: Pt[][] = HEDGES.flatMap((h) =>
  [h[0], h[h.length - 1]].flatMap((end): Pt[][] => {
    let best: Pt | null = null;
    let bd = REACH;
    for (const e of FIELD_EDGES)
      for (const q of e) {
        const dd = Math.hypot(q[0] - end[0], q[1] - end[1]);
        if (dd < bd) [best, bd] = [q, dd];
      }
    if (!best || bd < 0.6) return [];
    const mid: Pt = [(end[0] + best[0]) / 2, (end[1] + best[1]) / 2];
    return clearForHedge(mid) ? [[end, best]] : [];
  })
);

/** Every new length of hedge (drawn as the old lines are) */
export const FIELD_HEDGES: Pt[][] = [...FIELD_EDGES, ...FIELD_JOINS];
