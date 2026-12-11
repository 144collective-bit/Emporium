// The street plan with the new interchanges in it (exitsplan.ts; docs/exits-plan.md Phase 6a1): the city's plan as
// it stands but for the old ramps, each new interchange's ramps, frontage roads and U-turn lanes joined to the deck and
// its streets, and every movement through each driven on the plan's own graph, as the traffic's routes are made.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../src/scripts/city3d/golfbake';
import { PLAN, cityPlan, distToStreet, raised, type Crossing, type Pt, type Street, type StreetPlan } from '../src/scripts/city3d/streetplan';
import { DECK3, interchanges } from '../src/scripts/city3d/exits2';
import { exitsPlan, meets } from '../src/scripts/city3d/exitsplan';

/** The city's plan before the interchanges went in (the city's own since docs/exits-plan.md Phase 7a2: `PLAN`) */
const BASE = cityPlan();
const XS = interchanges(BASE.streets);
const NEW = exitsPlan(BASE);
const OLD = new Set(BASE.streets.filter((s) => s.kind === 'ramp').map((s) => s.id));
const byId = (plan: StreetPlan, id: string) => plan.streets.find((s) => s.id === id)!;

test("it's the city's plan (Phase 7a2): the plan the city is built from", () => {
  assert.deepStrictEqual(PLAN, NEW);
});

test('nothing of the city changes: the base plan lays no ramps (the old ones retired, docs/exits-plan.md 7a2b), and every street and crossing of it is in the new plan as it was', () => {
  assert.equal(OLD.size, 0);
  const kept = BASE.streets.filter((s) => !OLD.has(s.id));
  assert.deepEqual(NEW.streets.slice(0, kept.length), kept);
  assert.equal(NEW.blocks, BASE.blocks);
  for (const id of OLD) assert.ok(!NEW.streets.some((s) => s.id === id), id);
  // (every crossing that didn't meet an old ramp, as it was and in its order)
  const same = BASE.crossings.filter((c) => !c.streets.some((id) => OLD.has(id)));
  assert.deepEqual(NEW.crossings.slice(0, same.length).filter((c) => same.includes(c)), same);
  for (const c of NEW.crossings) for (const id of c.streets) assert.ok(!OLD.has(id), `${c.id} still meets ${id}`);
});

test("each interchange's ramps, frontage roads and U-turn lanes are in it, and every crossing is on its streets", () => {
  for (const x of XS) {
    for (const r of x.ramps) assert.equal(byId(NEW, `ramp-${r.id}`).kind, 'ramp');
    for (const f of x.frontage) assert.equal(byId(NEW, f.id).oneway, 1);
    for (const u of x.uturns) assert.equal(byId(NEW, u.id).oneway, 1);
    // (lit where each of its streets crosses a frontage road: two of them a street)
    const lit = NEW.crossings.filter((c) => c.lights && x.frontage.some((f) => c.streets.includes(f.id)));
    assert.equal(lit.length, x.streets.length * 2, x.id);
  }
  const ids = new Set(NEW.streets.map((s) => s.id));
  for (const c of NEW.crossings) {
    if (BASE.crossings.includes(c)) continue;
    for (const id of c.streets) {
      assert.ok(ids.has(id), `${c.id}: no ${id}`);
      // (a ramp meets the deck on its third lane: the ring's true line, the deck's drawn round its corners in pieces)
      const d = distToStreet(byId(NEW, id), c.at);
      if (c.id.endsWith('-deck') && id === 'highway') assert.ok(Math.abs(d - DECK3.laneMids[2]) < 0.1, `${c.id} is off the third lane`);
      else assert.ok(d < 0.05, `${c.id} is off ${id}`);
    }
  }
  assert.equal(new Set(NEW.crossings.map((c) => c.id)).size, NEW.crossings.length);
});

test("each on-ramp's foot has its meter and nothing else does; each frontage road's lights know its way, in step across the deck", () => {
  const ons = new Set(XS.flatMap((x) => x.ramps.filter((r) => r.kind === 'on').map((r) => `ramp-${r.id}-join`)));
  assert.equal(ons.size, 8);
  for (const c of NEW.crossings) assert.equal(c.meter === true, ons.has(c.id), c.id);
  for (const x of XS) {
    const sync = new Map<string, number>();
    for (const f of x.frontage)
      for (const s of x.streets) {
        const c = NEW.crossings.find((q) => q.id === `${f.id}-${s.id}`)!;
        assert.ok(c.signal, c.id);
        // (the frontage road runs along its axis there: a step along it stays on it)
        const step: Pt = c.signal.along === 'x' ? [c.at[0] + 1, c.at[1]] : [c.at[0], c.at[1] + 1];
        assert.ok(distToStreet(byId(NEW, f.id), step) < 0.05, `${c.id}: not along ${c.signal.along}`);
        // (the street's crossing on the other frontage road: the same offset)
        if (sync.has(s.id)) assert.equal(c.signal.sync, sync.get(s.id), c.id);
        else sync.set(s.id, c.signal.sync);
      }
    assert.equal(new Set(sync.values()).size, x.streets.length, x.id);
  }
  // (the city's own crossings: no meters, no frontage lights)
  for (const c of BASE.crossings) assert.ok(!c.meter && !c.signal, c.id);
});

test('the frontage roads and U-turn lanes cross no street at grade but their own', () => {
  const ground = BASE.streets.filter((s) => !raised(s));
  for (const x of XS) {
    const own = new Set(x.streets.map((s) => s.id));
    for (const line of [...x.frontage, ...x.uturns]) {
      for (const s of ground) {
        if (own.has(s.id) && x.frontage.some((f) => f.id === line.id)) continue;
        assert.deepEqual(meets(line.pts, s.pts), [], `${line.id} crosses ${s.id}`);
      }
    }
  }
});

/* ---------- The plan's own graph, as routes.ts drives it ---------- */

type Station = { along: number; c: Crossing };
const lenOf = (pts: Pt[]) => pts.reduce((t, p, i) => (i ? t + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);
/** How far along a street a point is (its nearest point on it) */
function alongOf(s: Street, p: Pt): number {
  let [best, at, run] = [Infinity, 0, 0];
  for (let i = 1; i < s.pts.length; i++) {
    const [a, b] = [s.pts[i - 1], s.pts[i]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / (l * l))) : 0;
    const d = Math.hypot(a[0] + (b[0] - a[0]) * t - p[0], a[1] + (b[1] - a[1]) * t - p[1]);
    if (d < best) [best, at] = [d, run + l * t];
    run += l;
  }
  return at;
}
/** The way a street runs at `along`, going d */
function tangent(s: Street, along: number, d: 1 | -1): Pt {
  let run = 0;
  for (let i = 1; i < s.pts.length; i++) {
    const [a, b] = [s.pts[i - 1], s.pts[i]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const last = i === s.pts.length - 1;
    if (l > 1e-9 && (d === 1 ? along < run + l - 1e-6 || last : along <= run + l + 1e-6)) return [((b[0] - a[0]) / l) * d, ((b[1] - a[1]) / l) * d];
    run += l;
  }
  return [0, 0];
}

/** Every street of `plan` among `only`, its stations (its crossings, in order along it) */
function graph(plan: StreetPlan, only: Set<string>) {
  const ways = new Map<string, { s: Street; len: number; st: Station[] }>();
  for (const id of only) {
    const s = byId(plan, id);
    const st = plan.crossings.filter((c) => c.streets.includes(id)).map((c) => ({ along: alongOf(s, c.at), c }));
    st.sort((a, b) => a.along - b.along);
    ways.set(id, { s, len: lenOf(s.pts), st });
  }
  return ways;
}
/** Everywhere a car can drive on to from leaving station i of street id going d, within `only` */
function drives(plan: StreetPlan, only: Set<string>, from: { id: string; i: number; d: 1 | -1 }[]): Set<string> {
  const ways = graph(plan, only);
  const key = (k: { id: string; i: number; d: number }) => `${k.id}:${k.i}:${k.d}`;
  const seen = new Set<string>();
  const streets = new Set<string>();
  const todo = [...from];
  while (todo.length) {
    const at = todo.pop()!;
    if (seen.has(key(at))) continue;
    seen.add(key(at));
    streets.add(at.id);
    const w = ways.get(at.id)!;
    if (w.s.oneway && w.s.oneway !== at.d) continue;
    let n = at.i + at.d;
    if (w.s.loop) n = (n + w.st.length) % w.st.length;
    if (n < 0 || n >= w.st.length) continue;
    const j = w.st[n].c;
    const uIn = tangent(w.s, w.st[n].along, at.d);
    const merge = j.streets.includes('highway') && j.streets.some((q) => q.startsWith('ramp-'));
    const join = j.id.endsWith('-join');
    todo.push({ id: at.id, i: n, d: at.d });
    for (const id of j.streets) {
      if (id === at.id || !only.has(id)) continue;
      const w2 = ways.get(id)!;
      const i2 = w2.st.findIndex((t) => t.c === j);
      for (const d2 of [1, -1] as const) {
        if (w2.s.oneway && w2.s.oneway !== d2) continue;
        const uOut = tangent(w2.s, w2.st[i2].along, d2);
        const dot = uIn[0] * uOut[0] + uIn[1] * uOut[1];
        const cross = uOut[0] * -uIn[1] + uOut[1] * uIn[0];
        const ok = merge || join ? dot > 0.7 : dot > -0.7 && Math.abs(cross) >= 0.4;
        if (ok) todo.push({ id, i: i2, d: d2 });
      }
    }
  }
  return streets;
}

test('every movement through each interchange works: off the deck onto every street, and from every street back on both ways', () => {
  for (const x of XS) {
    const own = [...x.ramps.map((r) => `ramp-${r.id}`), ...x.frontage.map((f) => f.id), ...x.uturns.map((u) => u.id)];
    const only = new Set(['highway', ...own, ...x.streets.map((s) => s.id)]);
    const ways = graph(NEW, only);
    const hw = ways.get('highway')!;
    for (const way of ['cw', 'acw'] as const) {
      // Off the deck: from the carriageway where its off-ramp leaves, going whichever way the deck runs
      const deck = hw.st.findIndex((t) => t.c.id === `ramp-${x.id}-${way}-off-deck`);
      assert.ok(deck >= 0, `${x.id} ${way}: no deck crossing`);
      // (the station before it, so the car arrives at it along the deck)
      // (without the on-ramps, so nothing comes round the deck again)
      const offOnly = new Set([...only].filter((id) => !id.endsWith('-on')));
      const reached = [1, -1].map((d) => drives(NEW, offOnly, [{ id: 'highway', i: (deck - d + hw.st.length) % hw.st.length, d: d as 1 | -1 }]));
      const off = reached.filter((r) => r.has(`ramp-${x.id}-${way}-off`));
      assert.equal(off.length, 1, `${x.id}: only one way along the deck takes its ${way} off-ramp`);
      for (const s of x.streets) assert.ok(off[0].has(s.id), `${x.id} ${way}: off the deck onto ${s.id}`);
    }
    // Back on: from each street, both ways along it from where it crosses the first frontage road it meets
    for (const s of x.streets) {
      const w = ways.get(s.id)!;
      const starts = w.st.flatMap((t, i) => (t.c.lights && x.frontage.some((f) => t.c.streets.includes(f.id)) ? ([1, -1] as const).map((d) => ({ id: s.id, i: i - d, d })) : [])).filter((k) => k.i >= 0 && k.i < w.st.length);
      for (const st of starts) {
        const r = drives(NEW, only, [st]);
        // (each frontage road onto its on-ramp)
        assert.ok(r.has(`ramp-${x.id}-cw-on`) || r.has(`ramp-${x.id}-acw-on`), `${x.id}: from ${s.id} onto a ramp`);
      }
      const all = drives(NEW, only, starts);
      for (const way of ['cw', 'acw']) assert.ok(all.has(`ramp-${x.id}-${way}-on`), `${x.id}: from ${s.id} back on ${way}`);
    }
  }
});
