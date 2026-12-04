/*
 * The street plan with the new interchanges in it, for the traffic behind `?exits=new` (docs/exits-plan.md Phase 6a1).
 * DOM-free, tested in tests/exitsplan.test.ts. Nothing in the city reads it yet: 6a2 bakes the traffic's routes
 * from it into a file of their own, fetched only behind the switch (the owner's call, 2026-12-04), and 6a3 adds the
 * signals' phases and the ramp meters. Phase 7 makes it the plan.
 *
 * The city's plan (streetplan.ts `PLAN`) as it stands, but for the motorway's exits: the old ramps (every `ramp-`
 * street and its crossings, exit 6A's slips among them) are left out, and each new interchange (exits2.ts) goes in:
 * - its **ramps**, each a one-way `ramp-` street as the old were (`ramp-x1-cw-off`), meeting the deck where it leaves
 *   or joins it (a merge, no lights) and the frontage road at its foot (straight on: a `-join`);
 * - its **frontage roads**, one-way streets at grade beside the deck, lit where each of its streets crosses them;
 * - its **U-turn lanes** under the deck, one-way from one frontage road to the other, giving way at each end.
 * Nothing else in the plan changes: the same streets, blocks and crossings, in the same order, the new ones after.
 */
import { DECK3, interchanges, type Interchange2 } from './exits2';
import { DECK_Y, ringPoint, ringS, sGap, wrapS } from './viaduct';
import { PLAN, type Crossing, type Pt, type Street, type StreetPlan } from './streetplan';

/** The gore's length along the ring, from where a ramp leaves the deck's third lane to its nose (exits2.ts's wedge) */
export const GORE = 18;

/** The step between the offsets of one interchange's streets' lights (routes.ts `lightState()`, a cycle of 22) */
const SYNC = 3.5;
/** The way a line runs (a unit vector) on its piece nearest p */
function alongAt(pts: Pt[], p: Pt): Pt {
  let [best, out]: [number, Pt] = [Infinity, [1, 0]];
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 1e-9) continue;
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / (l * l)));
    const d = Math.hypot(a[0] + (b[0] - a[0]) * t - p[0], a[1] + (b[1] - a[1]) * t - p[1]);
    if (d < best) [best, out] = [d, [(b[0] - a[0]) / l, (b[1] - a[1]) / l]];
  }
  return out;
}
/** Where two segments cross (a-b, c-d), if they do */
function meet(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null {
  const [rx, rz, sx, sz] = [b[0] - a[0], b[1] - a[1], d[0] - c[0], d[1] - c[1]];
  const den = rx * sz - rz * sx;
  if (Math.abs(den) < 1e-12) return null;
  const t = ((c[0] - a[0]) * sz - (c[1] - a[1]) * sx) / den;
  const u = ((c[0] - a[0]) * rz - (c[1] - a[1]) * rx) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [a[0] + rx * t, a[1] + rz * t] : null;
}
/** Every point where two lines cross (each a list of points) */
export function meets(p: Pt[], q: Pt[]): Pt[] {
  const out: Pt[] = [];
  for (let i = 1; i < p.length; i++)
    for (let k = 1; k < q.length; k++) {
      const m = meet(p[i - 1], p[i], q[k - 1], q[k]);
      // (a point where two pieces of one line meet counts once)
      if (m && !out.some((o) => Math.hypot(o[0] - m[0], o[1] - m[1]) < 1e-6)) out.push(m);
    }
  return out;
}

/** The street ids and crossings an interchange adds to the plan */
export function interchangeStreets(x: Interchange2, streets: Street[]): { streets: Street[]; crossings: Crossing[] } {
  const add: Street[] = [];
  const cross: Crossing[] = [];
  const find = (id: string) => streets.find((s) => s.id === id)!;
  for (const r of x.ramps) {
    const id = `ramp-${r.id}`;
    const front = x.frontage.find((f) => f.id === r.id.replace(/-(off|on)$/, '-front'))!;
    // (the way it runs along the ring, and its top beside the deck)
    const [a, b] = [ringS(r.pts[0][0], r.pts[0][1]), ringS(r.pts[1][0], r.pts[1][1])];
    const dir = Math.sign(sGap(a.s, b.s));
    const top = r.kind === 'off' ? a : ringS(r.pts.at(-1)![0], r.pts.at(-1)![1]);
    // It leaves (or joins) the deck's third lane across the gore: from its back, on the exit-only lane, to its nose
    // beside the deck (or from the nose on to the entry lane), where the deck crossing is (a merge)
    const lane = ringPoint(wrapS(top.s + (r.kind === 'off' ? -dir : dir) * GORE), Math.sign(top.o) * DECK3.laneMids[2]);
    const [pts, ys] = r.kind === 'off' ? [[lane, ...r.pts], [DECK_Y, ...r.y]] : [[...r.pts, lane], [...r.y, DECK_Y]];
    add.push({ id, kind: 'ramp', pts, half: r.width / 2, lanes: 2, oneway: 1, ys });
    cross.push({ id: `${id}-deck`, at: lane, streets: ['highway', id], lights: false });
    // (the frontage road at its foot, straight on)
    // (an on-ramp's foot: its meter, Phase 6a3)
    cross.push({ id: `${id}-join`, at: r.pts[r.kind === 'off' ? r.pts.length - 1 : 0], streets: r.kind === 'off' ? [id, front.id] : [front.id, id], lights: false, ...(r.kind === 'on' ? { meter: true } : {}) });
  }
  for (const f of x.frontage) {
    add.push({ id: f.id, kind: 'street', pts: f.pts, half: f.half, lanes: 2, oneway: 1 });
    // (lit where each of its streets crosses it: the frontage road's traffic on one phase, the street's on the other,
    // the street's two crossings, one each side of the deck, in step so its traffic goes through both on one green)
    x.streets.forEach((c, k) => {
      const at = meets(f.pts, find(c.id).pts);
      if (at.length !== 1) throw new Error(`${c.id} crosses ${f.id} ${at.length} times`);
      const [dx, dz] = alongAt(f.pts, at[0]);
      const signal = { along: Math.abs(dx) >= Math.abs(dz) ? ('x' as const) : ('z' as const), sync: SYNC * (Number(x.id.slice(1)) * 7 + k) };
      cross.push({ id: `${f.id}-${c.id}`, at: at[0], streets: [f.id, c.id], lights: true, signal });
    });
  }
  for (const u of x.uturns) {
    add.push({ id: u.id, kind: 'street', pts: u.pts, half: 1.1, lanes: 1, oneway: 1 });
    cross.push({ id: `${u.id}-from`, at: u.pts[0], streets: [u.from, u.id], lights: false });
    cross.push({ id: `${u.id}-to`, at: u.pts.at(-1)!, streets: [u.id, u.to], lights: false });
  }
  return { streets: add, crossings: cross };
}

/** The city's plan with the new interchanges in place of the old ramps */
export function exitsPlan(plan: StreetPlan = PLAN, xs: Interchange2[] = interchanges(plan.streets)): StreetPlan {
  // (the old ramps: every ramp the plan has today)
  const olds = new Set(plan.streets.filter((s) => s.kind === 'ramp').map((s) => s.id));
  const old = (id: string) => olds.has(id);
  const streets = plan.streets.filter((s) => !old(s.id));
  // (a crossing an old ramp met: left out, unless two of the city's own streets still meet there)
  const crossings = plan.crossings.flatMap((c) => {
    if (!c.streets.some(old)) return [c];
    const keep = c.streets.filter((id) => !old(id));
    return keep.length >= 2 ? [{ ...c, streets: keep }] : [];
  });
  for (const x of xs) {
    const add = interchangeStreets(x, plan.streets);
    streets.push(...add.streets);
    crossings.push(...add.crossings);
  }
  return { ...plan, streets, crossings };
}
