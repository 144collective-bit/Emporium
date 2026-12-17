// The motorway's high-tech kit (viakit.ts, docs/exits-plan.md Phase 7b2): smart gantries with a lane signal over each
// lane ahead of every exit, LED road studs along the lane lines and the gores, CCTV masts on the median, and curve
// chevrons round the ring's four corners on each carriageway's outside of the bend.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CCTV_MASTS, CHEVRON, CHEVRONS, GORE_STUDS, LANE_SIGNALS, MAST, SMART, SMART_GANTRIES, STUD, STUD_LINES, chevronAt, studsAlong } from '../src/scripts/city3d/viakit';
import { EXIT_SIGNS } from '../src/scripts/city3d/exitsigns';
import { GANTRIES, GANTRY, METRO_S } from '../src/scripts/city3d/viasigns';
import { DECK_LAMPS } from '../src/scripts/city3d/viapiers';
import { deckOpen } from '../src/scripts/city3d/viaground';
import { DECK3 } from '../src/scripts/city3d/exits2';
import { fromHighway } from '../src/scripts/city3d/highway';
import { DECK_HALF, RING_CORNERS, RING_LEN, ringAt, ringPoint, ringS, sGap } from '../src/scripts/city3d/viaduct';

const lampGap = (s: number) => Math.min(...DECK_LAMPS.map(([x, z]) => Math.abs(sGap(ringS(x, z).s, s))));
const metroGap = (s: number) => Math.min(...METRO_S.map((ms) => Math.abs(sGap(s, ms))));

test('a smart gantry ahead of every exit\'s advance sign, a lane signal over each of its three lanes, clear of the rest', () => {
  assert.equal(SMART_GANTRIES.length, EXIT_SIGNS.length);
  for (const e of EXIT_SIGNS) {
    const g = SMART_GANTRIES.find((x) => x.exit === e.label)!;
    assert.ok(g, e.label);
    assert.equal(g.q, e.q);
    assert.equal(g.dir, e.dir);
    const adv = GANTRIES.find((x) => x.exit === e.label && x.kind === 'advance')!;
    const ahead = sGap(g.s, adv.s) * e.dir;
    assert.ok(ahead >= SMART.clear && ahead < SMART.ahead + 80, `${g.id}: ${ahead.toFixed(1)} ahead of its advance sign`);
    for (const o of GANTRIES) assert.ok(Math.abs(sGap(o.s, g.s)) >= SMART.clear, `${g.id} by ${o.id}`);
    assert.ok(metroGap(g.s) >= GANTRY.metro, `${g.id} under the metro`);
    assert.ok(lampGap(g.s) >= GANTRY.lamp, `${g.id} on a lamp`);
    assert.ok(!deckOpen(g.q, g.s), `${g.id}'s parapet post where the parapet's open`);
    const heads = LANE_SIGNALS(g);
    assert.equal(heads.length, DECK3.lanes);
    for (const h of heads) {
      assert.ok(Math.sign(h.o) === g.q && Math.abs(h.o) < DECK3.roadHalf, `${g.id}: a head at ${h.o}`);
      assert.ok(['arrow', 'cross', 'diagonal'].includes(h.aspect));
    }
  }
});

test('LED studs along the lane lines and the deck\'s edges on both carriageways, and down every gore\'s edges', () => {
  // (one line by the median, one between each pair of lanes, one by the edge: never down a lane's middle)
  assert.equal(STUD_LINES.length, DECK3.lanes + 1);
  for (const o of STUD_LINES) {
    assert.ok(o > 0 && o < DECK3.roadHalf, `${o}`);
    for (const m of DECK3.laneMids) assert.ok(Math.abs(o - m) > 0.6, `a stud line ${o} down the lane at ${m}`);
  }
  const all = studsAlong(0, RING_LEN);
  assert.equal(all.length, Math.ceil(RING_LEN / STUD.gap) * 2 * STUD_LINES.length);
  // (at the gores: on the deck, by its ramp's side)
  assert.ok(GORE_STUDS.length >= 16 * 4, `${GORE_STUDS.length} gore studs`);
  for (const [x, z] of GORE_STUDS) assert.ok(fromHighway(x, z) < DECK_HALF + 5, `a gore stud at ${x.toFixed(1)}, ${z.toFixed(1)}`);
});

test('a CCTV mast on the median at each interchange and each corner, clear of the lamps, every gantry and the metro', () => {
  assert.equal(CCTV_MASTS.length, 8);
  assert.equal(new Set(CCTV_MASTS.map((m) => m.id)).size, 8);
  for (const m of CCTV_MASTS) {
    assert.ok(lampGap(m.s) >= MAST.lamp, `${m.id} on a lamp`);
    for (const g of [...GANTRIES, ...SMART_GANTRIES]) assert.ok(Math.abs(sGap(g.s, m.s)) >= MAST.gantry, `${m.id} by ${g.id}`);
    assert.ok(metroGap(m.s) >= MAST.metro, `${m.id} under the metro`);
  }
});

test("curve chevrons round each corner on both carriageways' outside of the bend, facing their traffic and pointing into the turn", () => {
  for (const [a, b] of RING_CORNERS) {
    for (const q of [-1, 1] as const) {
      const mine = CHEVRONS.filter((c) => c.q === q && c.s >= a && c.s <= b);
      assert.ok(mine.length >= 8, `${mine.length} on the corner at ${a.toFixed(0)} (${q})`);
    }
  }
  for (const c of CHEVRONS) {
    assert.ok(RING_CORNERS.some(([a, b]) => c.s >= a && c.s <= b), `a chevron off the corners at ${c.s}`);
    const r = ringAt(c.s);
    const dir = c.q < 0 ? 1 : -1;
    // (facing the traffic coming at it)
    assert.ok(c.face[0] * r.tx * dir + c.face[1] * r.tz * dir < -0.99, `${c.s}: facing away`);
    // (the bend's outside for its carriageway: further out than its lanes, the centre of the turn inward)
    const lanesOut = c.q < 0 ? -DECK3.laneMids[0] : DECK3.laneMids.at(-1)!;
    assert.ok(c.o > lanesOut, `${c.s} (${c.q}): at ${c.o}, inside its lanes`);
    const [x, z] = chevronAt(c);
    const inward = ringPoint(c.s, c.o - 1);
    assert.ok(Math.abs(c.into[0] - (inward[0] - x)) < 1e-6 && Math.abs(c.into[1] - (inward[1] - z)) < 1e-6, `${c.s}: pointing out of the turn`);
    if (c.q < 0) assert.ok(lampGap(c.s) >= CHEVRON.lamp, `${c.s}: on a lamp`);
    else assert.ok(!deckOpen(c.q, c.s), `${c.s}: on open parapet`);
  }
});
