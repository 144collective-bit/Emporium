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
import { GARDEN_SOLIDS } from '../src/scripts/city3d/gardens';
import { FRINGE_SOLIDS } from '../src/scripts/city3d/fringes';
import { AIRPORT_SOLIDS } from '../src/scripts/city3d/airfield';

const XS = interchanges(PLAN.streets);
const north = XS.find((x) => x.side === 'north')!;
const RAMPS = XS.flatMap((x) => x.ramps);
/** The city's streets but the highway, the ramps and the interchanges' own frontage roads and U-turn lanes (`x1-` to
 * `x4-`: in the plan since docs/exits-plan.md Phase 7a2, and the interchanges' own, which `checkInterchanges()` holds) */
const streets = PLAN.streets.filter((s) => s.kind !== 'highway' && s.kind !== 'ramp' && !/^x\d-/.test(s.id)).map((s) => ({ id: s.id, pts: s.pts, half: s.half }));
const rect = (b: readonly number[]): Rect => [b[0], b[1], b[2], b[3]];

test('the north interchange is laid from where its streets cross the ring today', () => {
  assert.deepEqual(
    north.streets.map((s) => s.id),
    INTERCHANGE_STREETS.north
  );
  for (const s of north.streets) {
    const st = PLAN.streets.find((q) => q.id === s.id)!;
    assert.equal(s.s, crossingS(st));
  }
  // ns0 west of the north side's middle, ns3 east of it: the interchange centred between them
  assert.ok(Math.abs(sGap(north.at, north.streets[0].s) + sGap(north.at, north.streets[1].s)) < 1e-6);
  assert.equal(north.clearance, CLEARANCE);
  assert.deepEqual(
    north.exits.map((e) => e.label),
    ['1A', '1B']
  );
});

test('one interchange a side, each laid from its own streets where they cross the ring on that side', () => {
  assert.deepEqual(
    XS.map((x) => x.side),
    ['north', 'east', 'south', 'west']
  );
  assert.deepEqual(
    XS.flatMap((x) => x.exits.map((e) => e.label)),
    ['1A', '1B', '2A', '2B', '3A', '3B', '4A', '4B']
  );
  for (const x of XS) {
    assert.deepEqual([...x.streets.map((s) => s.id)].sort(), [...INTERCHANGE_STREETS[x.side]].sort(), x.id);
    // (ns3 crosses the ring twice: the north's is its north crossing, the south's its south one)
    for (const s of x.streets) assert.ok(Math.abs(sGap(x.at, s.s)) < 80, `${x.id}: ${s.id} at ${s.s.toFixed(0)}`);
  }
});

test('the ramps meet the standard: two lanes, the grade, the curves, the speed lanes and tapers, clear of every street', () => {
  assert.equal(RAMPS.length, 16);
  for (const r of RAMPS) {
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
  for (const x of XS)
    for (const way of ['cw', 'acw'] as const) {
      const exit = x.thirdLanes.find((t) => t.way === way && t.use === 'exit')!;
      const entry = x.thirdLanes.find((t) => t.way === way && t.use === 'entry')!;
      assert.ok(Math.abs(Math.abs(sGap(exit.from, exit.to)) - (EXIT_STD.decel + EXIT_STD.decelTaper)) < 1e-6);
      assert.ok(Math.abs(Math.abs(sGap(entry.from, entry.to)) - (EXIT_STD.accel + EXIT_STD.accelTaper)) < 1e-6);
      // Each runs the carriageway's way: clockwise +s on the inside, anticlockwise -s outside
      const dir = way === 'cw' ? 1 : -1;
      assert.ok(sGap(exit.from, exit.to) * dir > 0 && sGap(entry.from, entry.to) * dir > 0);
    }
  // A gore and a crash cushion where each ramp parts from the deck
  assert.deepEqual(XS.flatMap((x) => x.gores.map((g) => g.ramp)).sort(), RAMPS.map((r) => r.id).sort());
});

test('the frontage roads: one way past every street, a signal before each, two lanes at grade with a sidewalk', () => {
  for (const x of XS) {
    assert.equal(x.frontage.length, 2);
    for (const f of x.frontage) {
      assert.equal(f.lanes, 2);
      assert.equal(f.walk, EX2.walk);
      assert.deepEqual(f.signals.map((s) => s.street).sort(), [...INTERCHANGE_STREETS[x.side]].sort());
      // It runs its carriageway's way and crosses every street of the interchange
      const s0 = ringS(...f.pts[0]).s;
      const s1 = ringS(...f.pts.at(-1)!).s;
      const dir = f.way === 'cw' ? 1 : -1;
      for (const st of x.streets) assert.ok(sGap(s0, st.s) * dir > 0 && sGap(st.s, s1) * dir > 0, `${f.id} misses ${st.id}`);
    }
    // A U-turn lane under the deck at each end, from one frontage road to the other
    assert.deepEqual(x.uturns.map((u) => `${u.from}>${u.to}`).sort(), [`${x.id}-acw-front>${x.id}-cw-front`, `${x.id}-cw-front>${x.id}-acw-front`]);
  }
});

test('every movement works: off either carriageway to each street, and from each street onto either', () => {
  for (const x of XS)
    for (const st of x.streets)
      for (const deck of ['deck-cw', 'deck-acw']) {
        assert.ok(reach(x.links, deck).has(st.id), `${x.id}: ${deck} to ${st.id}`);
        assert.ok(reach(x.links, st.id).has(deck), `${x.id}: ${st.id} to ${deck}`);
      }
  // And back the way you came, by the U-turn lanes, without the deck
  assert.ok(reach(north.links, 'x1-cw-front').has('x1-acw-on'));
});

test("what still stands in the new ramps' way, by name: nothing; the metro's pillars clear since Phase 7a3; the gardens' hedge, the airport's walls and the fringes clear (Phase 5); the old ramps' piers gone (Phase 7a2)", () => {
  // Every solid but the known ones: none in the way (the old ramps' piers among them, solid no more)
  const known = new Set([...METRO_SOLIDS, ...GARDEN_SOLIDS, ...FRINGE_SOLIDS, ...AIRPORT_SOLIDS].map((b) => rect(b).join(',')));
  const others = SOLIDS.filter((b) => !known.has(rect(b).join(','))).map(rect);
  assert.deepEqual(checkInterchanges(XS, RING_LEN, { solids: others }), []);
  // The known ones, each in the way of exactly these ramps
  const hits = (around: { solids?: Rect[]; pillars?: [number, number][] }) => RAMPS.filter((r) => checkRamp(r, around).length).map((r) => r.id);
  const solids = (list: readonly (readonly number[])[]) => hits({ solids: list.map(rect) });
  // (the Crestmont line moved out past the north and east interchanges' ramps and frontage roads: metro.ts `CREST`)
  // (and its main line's pillars stood by the city's plan since 7a3, the owner's call (a), 2026-12-11: spans to 24 over
  // the interchanges, metro.ts `LONG_SPANS`)
  assert.deepEqual(solids(METRO_SOLIDS), [], "the metro's");
  assert.deepEqual(hits({ pillars: PILLARS.map((p) => p.at) }), [], "the metro's pillars");
  assert.deepEqual(solids(GARDEN_SOLIDS), [], "Westlake Gardens' wall (stepped in: gardens.ts `WALL_RING_O`)");
  assert.deepEqual(solids(AIRPORT_SOLIDS), [], "the airport's gateway wall (east, trimmed) and General Aviation's fence (south, stepped in: airfield.ts `GA_FENCE`)");
  assert.deepEqual(solids(FRINGE_SOLIDS), [], "the wash's headwalls (its ends clear of the interchanges' land: fringes.ts `clearOfRamps()`)");
});

test("Exits 3: the deck at three lanes each way, and nothing above its underside where it widened but the old ramps' piers", async () => {
  const { DECK3 } = await import('../src/scripts/city3d/exits2');
  const { BUILT_HALF, HIGHWAY_HALF, HIGHWAY_LANES } = await import('../src/scripts/city3d/highway');
  const { CLEARANCE, DECK_HALF } = await import('../src/scripts/city3d/viaduct');
  assert.equal(HIGHWAY_LANES, DECK3.lanes);
  assert.ok(Math.abs(DECK3.roadHalf - HIGHWAY_HALF) < 1e-9, 'the deck as drawn and driven is the three-lane one');
  assert.ok(Math.abs(DECK3.half - DECK_HALF) < 1e-9 && Math.abs(DECK3.half - EX2.deckHalf) < 1e-9, "the half width the interchanges' ramps are laid beside");
  assert.ok(Math.abs(DECK3.laneMids[2] - EX2.thirdLane) < 1e-9, 'the third lane where the interchanges put it');
  // Between the deck's old edge (two lanes) and its new one (and its parapet's 0.3), nothing taller than the clear height
  // under it but the old ramps' piers (out with the deck, retired at the switch): the metro's pillars moved off
  const band = (pts: [number, number][]) => {
    const o = Math.min(...pts.map(([x, z]) => Math.abs(ringS(x, z).o)));
    // (a pillar kept its 0.3 clear of the parapet stands right on the band's edge: not in it)
    return o >= BUILT_HALF + 0.3 - 0.05 && o < DECK_HALF + 0.3 - 1e-3;
  };
  const corners = (b: readonly number[]): [number, number][] => [
    [b[0], b[1]],
    [b[2], b[1]],
    [b[2], b[3]],
    [b[0], b[3]],
    [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2],
  ];
  // (the metro's pillars by their middles, below: a square one's corner reaches a hair further round the ring's bends)
  const skip = new Set([...PILLARS.map((p) => `${p.at[0] - 0.25},${p.at[1] - 0.25},${p.at[0] + 0.25},${p.at[1] + 0.25}`)]);
  assert.deepEqual(SOLIDS.filter((b) => b[4] > CLEARANCE && !skip.has(rect(b).join(',')) && band(corners(b))).map((b) => rect(b).join(',')), []);
  assert.deepEqual(PILLARS.filter((p) => band([p.at])).map((p) => p.track), [], "the metro's pillars by the crossings clear of the wider deck");
});

test("the switch's written-out lands hold each interchange (its ramps, frontage roads, U-turns and gores, 6 round them)", async () => {
  const { EXIT_LANDS } = await import('../src/scripts/city3d/exitswitch');
  for (const x of XS) {
    const pts = [...x.ramps.flatMap((r) => r.pts), ...x.frontage.flatMap((f) => f.pts), ...x.uturns.flatMap((u) => u.pts), ...x.gores.flatMap((g) => g.wedge)];
    const m = 6;
    const want = [Math.floor(Math.min(...pts.map((p) => p[0])) - m), Math.floor(Math.min(...pts.map((p) => p[1])) - m), Math.ceil(Math.max(...pts.map((p) => p[0])) + m), Math.ceil(Math.max(...pts.map((p) => p[1])) + m)];
    assert.deepEqual(EXIT_LANDS[x.side], want, x.side);
  }
});
