// The banking on the raised highway behind `?exits=new` (banking.ts, drive-sim.ts `bankRoll()` and `BANK_HOLD`;
// docs/exits-plan.md 6c2): the ring's corners 6%, eased in and out; the new ramps' curves up to 4%, the outside of
// each curve up; looked up by height; a tilt across the car whichever way it faces; a hold only turning into the bank.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../src/scripts/city3d/golfbake';
import { BANK, RING_CORNERS, bankAt, rampBanks, ringBank, useBankedRamps, useBanking } from '../src/scripts/city3d/banking';
import { BANK_HOLD, bankRoll, newCar, slipOf, stepCar, tune, type CarState, type DriveWorld } from '../src/scripts/city3d/drive-sim';
import { DRIVE } from '../src/scripts/city3d/mycar';
import { groundRamps } from '../src/scripts/city3d/viaground';
import { PLAN } from '../src/scripts/city3d/streetplan';
import { SIDE_MID } from '../src/scripts/city3d/exits2';
import { HIGHWAY_HALF, HIGHWAY_R, fromHighway } from '../src/scripts/city3d/highway';
import { DECK_Y, RING_LEN, ringAt, ringPoint } from '../src/scripts/city3d/viaduct';
import type { Box } from '../src/scripts/city3d/solids';

const RAMPS = groundRamps(PLAN);
useBankedRamps(RAMPS);

test("the ring's four corners are its arcs, and the deck tilts all the way round them, flat on the straights", () => {
  assert.equal(RING_CORNERS.length, 4);
  for (const [s0, s1] of RING_CORNERS) {
    assert.ok(Math.abs(s1 - s0 - (Math.PI / 2) * HIGHWAY_R) < 2, `an arc ${(s1 - s0).toFixed(1)} long`);
    for (let s = s0; s <= s1; s += 5) assert.equal(ringBank(s), 1);
    assert.equal(ringBank(s0 - BANK.runoff - 1), 0);
    assert.equal(ringBank(s1 + BANK.runoff + 1), 0);
  }
  // (the interchanges, mid side, are on the flat)
  for (const s of Object.values(SIDE_MID)) assert.equal(ringBank(s), 0);
  // Eased in and out: never a jump
  for (let s = 0; s < RING_LEN; s += 0.5) assert.ok(Math.abs(ringBank(s + 0.5) - ringBank(s)) < 0.05, `a jump at ${s}`);
});

test("on the deck the slope rises to the ring's outside, 6% round a corner, and nothing off the deck's height", () => {
  const [s0, s1] = RING_CORNERS[0];
  const s = (s0 + s1) / 2;
  for (const o of [-4, 0, 4]) {
    const [x, z] = ringPoint(s, o);
    const g = bankAt(x, z, DECK_Y)!;
    const a = ringAt(s);
    assert.ok(Math.abs(Math.hypot(...g) - BANK.ring) < 1e-9);
    assert.ok(g[0] * a.nx + g[1] * a.nz > 0.059, 'rising outward');
    assert.equal(bankAt(x, z, 0), null, 'under the deck: the street');
  }
  const [x, z] = ringPoint(SIDE_MID.north, 2);
  assert.deepEqual(bankAt(x, z, DECK_Y), [0, 0]);
});

test("the new ramps tilt 4% at their bend by the deck, the outside up, eased along, and nothing on their straights", () => {
  let curved = 0;
  let bends = 0;
  let outward = 0;
  for (const r of RAMPS) {
    const g = rampBanks(r);
    assert.equal(g.length, r.pts.length);
    for (let i = 1; i < r.pts.length - 1; i++) {
      const m = Math.hypot(...g[i]);
      assert.ok(m <= BANK.ramp + 1e-9, `${m} at most ${BANK.ramp}`);
      if (m < 0.01) continue;
      curved++;
      const [a, p, c] = [r.pts[i - 1], r.pts[i], r.pts[i + 1]];
      // (a curve bulges out past the line between its neighbours: that's its outside)
      const out = [p[0] - (a[0] + c[0]) / 2, p[1] - (a[1] + c[1]) / 2];
      if (Math.hypot(out[0], out[1]) > 1e-3) {
        bends++;
        if (g[i][0] * out[0] + g[i][1] * out[1] > 0) outward++;
      }
      // (and its neighbours' tilt is never far from its own: eased along)
      assert.ok(Math.hypot(g[i][0] - g[i + 1][0], g[i][1] - g[i + 1][1]) < BANK.ramp, 'no sudden change');
    }
  }
  // (each is a straight slip beside the deck but for its bend at the deck's third lane: banked there, the full 4%)
  for (const r of RAMPS) assert.ok(Math.max(...rampBanks(r).map((g) => Math.hypot(...g))) > BANK.ramp * 0.99, 'its bend banked');
  assert.ok(curved >= 16 * 3, `${curved} banked points`);
  assert.ok(bends >= 16 && outward === bends, `${outward} of ${bends} bends rise to the outside`);
});

test("a ramp's tilt is found on it at its height, and only there", () => {
  // (a bend's point off the deck: on the deck it's the deck's tilt)
  const off = (q: (typeof RAMPS)[number], k: number) => Math.hypot(...rampBanks(q)[k]) > 0.02 && fromHighway(...q.pts[k]) > HIGHWAY_HALF + 0.5;
  const r = RAMPS.find((q) => q.pts.some((_, k) => off(q, k)))!;
  const g = rampBanks(r);
  const i = r.pts.findIndex((_, k) => off(r, k));
  const [x, z] = r.pts[i];
  const got = bankAt(x, z, r.ys[i])!;
  assert.ok(got && Math.hypot(got[0] - g[i][0], got[1] - g[i][1]) < 1e-6);
  if (r.ys[i] > BANK.near + 0.5) assert.equal(bankAt(x, z, r.ys[i] - BANK.near - 0.5), null);
});

test('the tilt across a car: its right side up when the road rises to its right, whichever way it faces', () => {
  const g: [number, number] = [0, BANK.ring];
  // (facing +x, its right is +z)
  assert.ok(Math.abs(bankRoll(g, 0) - BANK.ring) < 1e-12);
  assert.ok(Math.abs(bankRoll(g, Math.PI) + BANK.ring) < 1e-12);
  assert.ok(Math.abs(bankRoll(g, Math.PI / 2)) < 1e-12);
});

test('a banked curve holds a car turning into it, and only then', () => {
  const T = tune(DRIVE.hatch, { L: 2.2, W: 0.98, wheelbase: 1.38 });
  const HUGE: Box = [-1e5, -1e5, 1e5, 1e5, 0];
  const slipAfter = (bank: number, steer: number) => {
    const c: CarState = newCar(0, 0, 0);
    c.speed = 12;
    c.vx = 12;
    const w: DriveWorld = { boxes: [], soft: [], bank };
    let worst = 0;
    for (let k = 0; k < 90; k++) {
      stepCar(c, { throttle: 0.6, steer, handbrake: false }, T, 1 / 60, w, HUGE);
      worst = Math.max(worst, Math.abs(slipOf(c)));
    }
    return worst;
  };
  // (steering left, the wheel negative, raises the yaw: its right side up holds it)
  const flat = slipAfter(0, -1);
  const into = slipAfter(BANK.ring, -1);
  const against = slipAfter(-BANK.ring, -1);
  assert.ok(into < flat, `${into} < ${flat}`);
  assert.equal(against, flat);
  assert.ok(BANK_HOLD * BANK.ring < 0.5, 'a help, not a rail');
});

test("the boot's banking is the city's own ramps (index.ts puts `useBanking()`'s lookup on the drive's hook)", () => {
  useBankedRamps([]);
  assert.equal(useBanking(), bankAt);
  // (a bend of one of the city's ramps banked again)
  const r = RAMPS[0];
  const g = rampBanks(r);
  const k = g.findIndex((v) => Math.hypot(...v) > 0.02 && fromHighway(...r.pts[g.indexOf(v)]) > HIGHWAY_HALF + 0.5);
  assert.ok(k > 0);
  assert.ok(Math.hypot(...bankAt(r.pts[k][0], r.pts[k][1], r.ys[k])!) > 0.02);
});
