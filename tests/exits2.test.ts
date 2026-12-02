// The motorway's new interchanges as data (exits2.ts; docs/exits-plan.md Phase 2): laid from where the streets cross
// the ring, built to the standard (exitstd.ts), every movement through them working, and what still stands in their
// way listed by name until Phase 5 clears it (or Phase 7 retires it).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../src/scripts/city3d/golfbake';
import { PLAN } from '../src/scripts/city3d/streetplan';
import { BESIDE_O, EX2, INTERCHANGE_STREETS, crossingS, interchanges, reach } from '../src/scripts/city3d/exits2';
import { EXIT_STD, checkInterchanges, checkRamp, rampWidth, type Rect } from '../src/scripts/city3d/exitstd';
import { CLEARANCE, DECK_Y, RING_LEN, ringS, sGap } from '../src/scripts/city3d/viaduct';
import { SOLIDS } from '../src/scripts/city3d/solids';
import { PILLARS, METRO_SOLIDS } from '../src/scripts/city3d/metro';
import { RAMP_PIER_SOLIDS } from '../src/scripts/city3d/viaground';
import { GARDEN_SOLIDS } from '../src/scripts/city3d/gardens';
import { FRINGE_SOLIDS } from '../src/scripts/city3d/fringes';

const XS = interchanges(PLAN.streets);
const north = XS.find((x) => x.side === 'north')!;
const streets = PLAN.streets.filter((s) => s.kind !== 'highway' && s.kind !== 'ramp').map((s) => ({ id: s.id, pts: s.pts, half: s.half }));
const rect = (b: readonly number[]): Rect => [b[0], b[1], b[2], b[3]];

test('the north interchange is laid from where its streets cross the ring today', () => {
  assert.deepEqual(north.streets.map((s) => s.id), INTERCHANGE_STREETS.north);
  for (const s of north.streets) {
    const st = PLAN.streets.find((q) => q.id === s.id)!;
    assert.equal(s.s, crossingS(st));
  }
  // ns0 west of the north side's middle, ns3 east of it: the interchange centred between them
  assert.ok(Math.abs(sGap(north.at, north.streets[0].s) + sGap(north.at, north.streets[1].s)) < 1e-6);
  assert.equal(north.clearance, CLEARANCE);
  assert.deepEqual(north.exits.map((e) => e.label), ['1A', '1B']);
});

test('its ramps meet the standard: two lanes, the grade, the curves, the speed lanes and tapers, clear of every street', () => {
  assert.equal(north.ramps.length, 4);
  for (const r of north.ramps) {
    assert.equal(r.lanes, 2);
    assert.ok(Math.abs(r.width - rampWidth(2)) < 1e-9);
    assert.deepEqual(checkRamp(r, { streets }), [], r.id);
    // From the deck to the ground (or back)
    const [y0, y1] = r.kind === 'off' ? [DECK_Y, 0] : [0, DECK_Y];
    assert.ok(Math.abs(r.y[0] - y0) < 1e-9 && Math.abs(r.y.at(-1)! - y1) < 1e-9, r.id);
    // Beside the deck, on its own carriageway's side
    for (const p of r.pts) assert.ok(Math.abs(Math.abs(ringS(p[0], p[1]).o) - BESIDE_O) < 1e-6, `${r.id} off its line`);
  }
  assert.deepEqual(checkInterchanges(XS, RING_LEN, { streets }), []);
});

test('the deck: an exit-only third lane before each off-ramp, an entry lane after each on-ramp', () => {
  for (const way of ['cw', 'acw'] as const) {
    const exit = north.thirdLanes.find((t) => t.way === way && t.use === 'exit')!;
    const entry = north.thirdLanes.find((t) => t.way === way && t.use === 'entry')!;
    assert.ok(Math.abs(Math.abs(sGap(exit.from, exit.to)) - (EXIT_STD.decel + EXIT_STD.decelTaper)) < 1e-6);
    assert.ok(Math.abs(Math.abs(sGap(entry.from, entry.to)) - (EXIT_STD.accel + EXIT_STD.accelTaper)) < 1e-6);
    // Each runs the carriageway's way: clockwise +s on the inside, anticlockwise -s outside
    const dir = way === 'cw' ? 1 : -1;
    assert.ok(sGap(exit.from, exit.to) * dir > 0 && sGap(entry.from, entry.to) * dir > 0);
  }
  // A gore and a crash cushion where each ramp parts from the deck
  assert.deepEqual(north.gores.map((g) => g.ramp).sort(), north.ramps.map((r) => r.id).sort());
});

test('the frontage roads: one way past every street, a signal before each, two lanes at grade with a sidewalk', () => {
  assert.equal(north.frontage.length, 2);
  for (const f of north.frontage) {
    assert.equal(f.lanes, 2);
    assert.equal(f.walk, EX2.walk);
    assert.deepEqual(f.signals.map((s) => s.street).sort(), [...INTERCHANGE_STREETS.north].sort());
    // It runs its carriageway's way and crosses every street of the interchange
    const s0 = ringS(...f.pts[0]).s;
    const s1 = ringS(...f.pts.at(-1)!).s;
    const dir = f.way === 'cw' ? 1 : -1;
    for (const st of north.streets) assert.ok(sGap(s0, st.s) * dir > 0 && sGap(st.s, s1) * dir > 0, `${f.id} misses ${st.id}`);
  }
  // A U-turn lane under the deck at each end, from one frontage road to the other
  assert.deepEqual(north.uturns.map((u) => `${u.from}>${u.to}`).sort(), ['x1-acw-front>x1-cw-front', 'x1-cw-front>x1-acw-front']);
});

test('every movement works: off either carriageway to each street, and from each street onto either', () => {
  for (const st of north.streets)
    for (const deck of ['deck-cw', 'deck-acw']) {
      assert.ok(reach(north.links, deck).has(st.id), `${deck} to ${st.id}`);
      assert.ok(reach(north.links, st.id).has(deck), `${st.id} to ${deck}`);
    }
  // And back the way you came, by the U-turn lanes, without the deck
  assert.ok(reach(north.links, 'x1-cw-front').has('x1-acw-on'));
});

test("what still stands in the new ramps' way, by name: the old ramps' piers (Phase 7), the metro, the gardens' hedge and a fringe piece (Phase 5)", () => {
  // Every solid but the known ones: none in the way
  const known = new Set([...RAMP_PIER_SOLIDS, ...METRO_SOLIDS, ...GARDEN_SOLIDS, ...FRINGE_SOLIDS].map((b) => rect(b).join(',')));
  const others = SOLIDS.filter((b) => !known.has(rect(b).join(','))).map(rect);
  assert.deepEqual(checkInterchanges(XS, RING_LEN, { solids: others }), []);
  // The known ones, each in the way of exactly these ramps
  const hits = (solids: readonly (readonly number[])[]) => north.ramps.filter((r) => checkRamp(r, { solids: solids.map(rect) }).length).map((r) => r.id);
  assert.deepEqual(hits(RAMP_PIER_SOLIDS), ['x1-cw-off', 'x1-acw-off', 'x1-acw-on'], "the old ramps' piers");
  assert.deepEqual(hits(METRO_SOLIDS), ['x1-acw-off'], "the Crestmont line's");
  assert.deepEqual(hits(GARDEN_SOLIDS), ['x1-cw-off'], "Westlake Gardens' hedge");
  assert.deepEqual(hits(FRINGE_SOLIDS), ['x1-cw-on'], 'a fringe piece by the inside on-ramp');
  // And the Crestmont line's pillars beside the outside off-ramp
  const pillars = PILLARS.map((p) => p.at);
  assert.deepEqual(north.ramps.filter((r) => checkRamp(r, { pillars }).length).map((r) => r.id), ['x1-acw-off']);
});
