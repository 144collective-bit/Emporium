// The exits signed (docs/exits-plan.md Phase 7b1): the four interchanges' eight exits lettered 1A to 4B with the
// districts each serves (exitsigns.ts), the gantries before every off-ramp and a sign by every on-ramp's foot
// (viasigns.ts), and where the world map letters each.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EXIT_NAMES, EXIT_SIGNS, EXIT_XS, exitBadge } from '../src/scripts/city3d/exitsigns';
import { GANTRIES, GANTRY, GANTRY_BACK, METRO_S, RAMP_SIGNS, gantryPanel } from '../src/scripts/city3d/viasigns';
import { INTERCHANGE_STREETS } from '../src/scripts/city3d/exits2';
import { DECK_LAMPS } from '../src/scripts/city3d/viapiers';
import { RAMP_LAMPS } from '../src/scripts/city3d/viadress';
import { deckOpen } from '../src/scripts/city3d/viaground';
import { fromHighway } from '../src/scripts/city3d/highway';
import { PLAN, distToStreet } from '../src/scripts/city3d/streetplan';
import { DECK_HALF, ringS, sGap } from '../src/scripts/city3d/viaduct';

test('eight exits, 1A to 4B round the ring: each A the clockwise carriageway\'s, each B the anticlockwise one\'s, signed as the plan says', () => {
  assert.deepEqual(
    EXIT_SIGNS.map((e) => e.label),
    ['1A', '1B', '2A', '2B', '3A', '3B', '4A', '4B']
  );
  assert.deepEqual(Object.keys(EXIT_NAMES).sort(), EXIT_SIGNS.map((e) => e.label).sort());
  for (const e of EXIT_SIGNS) {
    assert.equal(e.name, EXIT_NAMES[e.label]);
    // (made-up names only, and no numbers on a sign but the exits' own)
    assert.ok(!/\d/.test(e.name), `${e.label}: ${e.name}`);
    assert.equal(e.way, e.label.endsWith('A') ? 'cw' : 'acw');
    assert.equal(e.q, e.way === 'cw' ? -1 : 1);
    assert.equal(e.dir, e.way === 'cw' ? 1 : -1);
    const x = EXIT_XS.find((i) => i.ramps.some((r) => r.id === e.ramp))!;
    assert.ok(x, `${e.label}'s ramp ${e.ramp}`);
    assert.equal(x.ramps.find((r) => r.id === e.ramp)!.kind, 'off');
    assert.ok(e.ramp.includes(`-${e.way}-`), `${e.label} leaves its own carriageway`);
    assert.ok(INTERCHANGE_STREETS[x.side].includes(e.street), `${e.label} for ${e.street}`);
  }
});

test('two gantries before every off-ramp: one well ahead of its deceleration lane, one at its gore; clear of the metro and the lamps', () => {
  assert.equal(GANTRIES.length, EXIT_SIGNS.length * 2);
  assert.equal(new Set(GANTRIES.map((g) => g.id)).size, GANTRIES.length);
  for (const e of EXIT_SIGNS) {
    const mine = GANTRIES.filter((g) => g.exit === e.label);
    assert.deepEqual(mine.map((g) => g.kind).sort(), ['advance', 'exit']);
    for (const g of mine) {
      assert.equal(g.q, e.q);
      assert.equal(g.dir, e.dir);
      // (before its gore, the way its traffic runs: the advance one about its distance ahead, the exit one at it)
      const back = sGap(g.s, e.gore) * e.dir;
      if (g.kind === 'advance') assert.ok(back >= GANTRY_BACK.advance - 1 && back < GANTRY_BACK.advance + 40, `${g.id}: ${back.toFixed(1)} back`);
      else assert.ok(back > 0 && back < 15, `${g.id}: ${back.toFixed(1)} back`);
      assert.ok(METRO_S.every((ms) => Math.abs(sGap(g.s, ms)) >= GANTRY.metro), `${g.id} under the metro`);
      assert.ok(DECK_LAMPS.every(([x, z]) => Math.abs(sGap(ringS(x, z).s, g.s)) >= GANTRY.lamp), `${g.id} on a lamp`);
      // (a post on the parapet only where it's closed; a cantilever off the median where it's open beside the ramp)
      assert.equal(g.cantilever, deckOpen(g.q, g.s), g.id);
      if (g.kind === 'advance') assert.ok(!g.cantilever, `${g.id}: the advance gantry stands where the parapet's closed`);
      // (its panel over its own carriageway's exit-only lane, on the deck)
      const p = gantryPanel(g);
      const o = ringS(p.x, p.z).o;
      assert.ok(Math.sign(o) === g.q && Math.abs(o) + GANTRY.panel.w / 2 < DECK_HALF + 0.01, `${g.id}'s panel at ${o.toFixed(2)}`);
    }
  }
});

test("a sign by every on-ramp's foot: beside it, off every street and the deck, clear of the ramps' lamps", () => {
  const ons = EXIT_XS.flatMap((x) => x.ramps.filter((r) => r.kind === 'on'));
  assert.equal(RAMP_SIGNS.length, ons.length);
  for (const rs of RAMP_SIGNS) {
    assert.ok(ons.some((r) => r.id === rs.ramp), rs.ramp);
    assert.ok(fromHighway(rs.at[0], rs.at[1]) > DECK_HALF + 1, `${rs.ramp}'s sign on the deck`);
    for (const s of PLAN.streets) if (s.kind !== 'highway') assert.ok(distToStreet(s, rs.at) > s.half + 0.4, `${rs.ramp}'s sign on ${s.id}`);
    for (const [x, z] of RAMP_LAMPS) assert.ok(Math.hypot(x - rs.at[0], z - rs.at[1]) > 1.5, `${rs.ramp}'s sign on a lamp`);
  }
});

test('the world map letters each exit beside its off-ramp, off the deck, none on another', () => {
  const at = EXIT_SIGNS.map(exitBadge);
  for (const [i, p] of at.entries()) {
    assert.ok(fromHighway(p[0], p[1]) > DECK_HALF + 4, `${EXIT_SIGNS[i].label} on the deck`);
    for (let j = 0; j < i; j++) assert.ok(Math.hypot(p[0] - at[j][0], p[1] - at[j][1]) > 30, `${EXIT_SIGNS[i].label} on ${EXIT_SIGNS[j].label}`);
  }
});
