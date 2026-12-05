/*
 * The golf game's camera (golfcam.ts; the upgrade's Phase 2, docs/golf-game-plan.md "The upgrade"): the TV shot's cut
 * and slow motion, the green's read, the fly-over and its call-outs.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../src/scripts/city3d/golfbake';
import { CALLS, READ, TOUR, TV, callOn, cupCam, flowDot, gridOf, hazardsOf, readCam, readStart, seedDot, strikeCam, tourCam, tourS, tourTime, tvPlan, tvRate, type PathPt } from '../src/scripts/city3d/golfcam';
import { HOLES, lengthOf, onGreen, type Pt } from '../src/scripts/city3d/golf';
import { golfLift } from '../src/scripts/city3d/golflift';
import { FURNITURE } from '../src/scripts/city3d/golflife';
import { STEP, TRACE, groundAt, slopeAt, strike, teeBall, type Wind } from '../src/scripts/city3d/golfgame-sim';

const pinOf = (i: number): Pt => FURNITURE[i].pin;
const per = TRACE * STEP;
const still: Wind = { dir: 0, speed: 0 };
/** A straight path along x: up in an arc over `carry`, then a roll to `end` */
function path(carry: number, end: number, top = 12): { path: PathPt[]; landAt: number; apexAt: number } {
  const out: PathPt[] = [];
  const air = 60;
  for (let i = 0; i <= air; i++) out.push({ x: (carry * i) / air, y: top * 4 * (i / air) * (1 - i / air), z: 0 });
  for (let x = carry + 0.25; x <= end; x += 0.25) out.push({ x, y: 0, z: 0 });
  return { path: out, landAt: air, apexAt: air / 2 };
}

test('the TV shot: a long one cuts to where it lands a moment before; a short one, a putt or a penalty never cuts', () => {
  const p = path(120, 130);
  const far = tvPlan({ ...p, per, pin: [400, 0], holed: false, putting: false, carry: 120, penalty: false });
  assert.ok(far.cutAt > p.apexAt && far.cutAt < p.landAt, 'after its top, before it lands');
  assert.equal(p.landAt - far.cutAt, Math.round(TV.cutBefore / per));
  assert.equal(far.slowFrom, -1, 'nowhere near the pin: no slow motion');
  assert.equal(tvPlan({ ...p, per, pin: [400, 0], holed: false, putting: false, carry: 120, penalty: true }).cutAt, -1);
  const short = path(15, 18, 3);
  assert.equal(tvPlan({ ...short, per, pin: [400, 0], holed: false, putting: false, carry: 15, penalty: false }).cutAt, -1);
});

test('the TV shot: a ball that finishes by the pin is slowed on its roll up to it, never in the air; a putt cuts to the cup', () => {
  const p = path(100, 128);
  const plan = tvPlan({ ...p, per, pin: [129, 0], holed: false, putting: false, carry: 100, penalty: false });
  assert.ok(plan.slowFrom > p.landAt, 'on the ground');
  assert.ok(Math.hypot(p.path[plan.slowFrom].x - 129, 0) < TV.slowFrom + 0.3);
  assert.equal(plan.cupCam, false);
  // (its pace: its own till then, easing down to the slow pace)
  assert.equal(tvRate(plan, plan.slowFrom - 1), 1);
  assert.ok(tvRate(plan, plan.slowFrom + 2) < 1 && tvRate(plan, plan.slowFrom + 2) > TV.slow);
  assert.equal(tvRate(plan, plan.slowFrom + TV.ease + 1), TV.slow);
  // A putt that drops: slowed by the cup, its camera there; a tap from inside the slow ring: not
  const putt: PathPt[] = Array.from({ length: 60 }, (_, i) => ({ x: i * 0.1, y: 0, z: 0 }));
  const holed = tvPlan({ path: putt, per, landAt: -1, apexAt: 0, pin: [5.9, 0], holed: true, putting: true, carry: 0, penalty: false });
  assert.ok(holed.slowFrom > 0 && holed.cupCam);
  const tap = tvPlan({ path: putt.slice(0, 12), per, landAt: -1, apexAt: 0, pin: [1.2, 0], holed: true, putting: true, carry: 0, penalty: false });
  assert.equal(tap.slowFrom, -1);
  // A miss well wide: none
  assert.equal(tvPlan({ path: putt, per, landAt: -1, apexAt: 0, pin: [5.9, 3], holed: false, putting: true, carry: 0, penalty: false }).slowFrom, -1);
});

test("the TV shot on a real drive: low behind him to start, the cut before it's down", () => {
  const h = 0;
  const t = teeBall(HOLES[h]);
  const pin = pinOf(h);
  const aim = Math.atan2(pin[0] - t.x, pin[1] - t.z);
  const r = strike(t, { club: 'driver', aim, power: 1, accuracy: 0 }, still, pin);
  let top = 0;
  r.path.forEach((p, i) => (p.y > r.path[top].y ? (top = i) : 0));
  const landAt = r.path.findIndex((p, i) => i > top && p.y - groundAt(p.x, p.z) < 0.08);
  const plan = tvPlan({ path: r.path, per, landAt, apexAt: top, pin, holed: r.holed, putting: false, carry: r.carry, penalty: !!r.penalty });
  assert.ok(plan.cutAt > top && plan.cutAt < landAt);
  const dir: Pt = [Math.sin(aim), Math.cos(aim)];
  const s = strikeCam(t, dir, groundAt);
  assert.ok(s.pos.y > groundAt(s.pos.x, s.pos.z) && s.pos.y - t.y < 2, 'low, over the ground');
  assert.ok((s.look.x - t.x) * dir[0] + (s.look.z - t.z) * dir[1] > 0, 'looking down the aim');
  // The cup's camera: just over the green past the cup, looking back at the ball
  const c = cupCam(pin, { x: pin[0] - 4, y: 0, z: pin[1] }, golfLift);
  assert.ok(c.pos.x > pin[0] && c.pos.y - golfLift(c.pos.x, c.pos.z) < 0.6);
  assert.ok(c.look.x < pin[0]);
});

test("the green's read: low over the putt's middle, on its low side; a grid over the green only; dots run downhill", () => {
  for (const i of [0, 4, 9, 13]) {
    const h = HOLES[i];
    const pin = pinOf(i);
    const ball: Pt = [pin[0] + 5, pin[1] + 3];
    const mid: Pt = [(ball[0] + pin[0]) / 2, (ball[1] + pin[1]) / 2];
    const slope = slopeAt(...mid);
    const a = readStart(ball, pin, slope);
    const c = readCam(ball, pin, a, 1, golfLift);
    const g = golfLift(c.pos.x, c.pos.z);
    assert.ok(c.pos.y > g + 1 && c.pos.y < g + 6, 'low over the green');
    // (side-on to the line, on the side the ground falls to)
    const [dx, dz] = [pin[0] - ball[0], pin[1] - ball[1]];
    const [ox, oz] = [c.pos.x - mid[0], c.pos.z - mid[1]];
    assert.ok(Math.abs(ox * dx + oz * dz) < 0.01 * Math.hypot(dx, dz) * Math.hypot(ox, oz) + 1e-6);
    assert.ok(ox * -slope[0] + oz * -slope[1] >= -1e-9);
    // (drawn in and out, within its zoom)
    const near = readCam(ball, pin, a, 0.1, golfLift);
    const far = readCam(ball, pin, a, 9, golfLift);
    assert.ok(Math.hypot(near.pos.x - mid[0], near.pos.z - mid[1]) < Math.hypot(c.pos.x - mid[0], c.pos.z - mid[1]));
    assert.ok(Math.hypot(far.pos.x - mid[0], far.pos.z - mid[1]) <= (READ.out + Math.hypot(dx, dz) * READ.outPer) * READ.zoom[1] + 1e-6);
    // The grid: its segments' ends on the green, a hair over its ground, a step long
    const grid = gridOf(h, slopeAt, golfLift);
    assert.ok(grid.pos.length > 60, `hole ${h.n}'s grid`);
    assert.equal(grid.steep.length * 3, grid.pos.length);
    for (let k = 0; k < grid.pos.length; k += 6) {
      const [x0, y0, z0, x1, , z1] = grid.pos.slice(k, k + 6);
      assert.ok(onGreen(h, x0, z0) < 1.05 && onGreen(h, x1, z1) < 1.05);
      assert.ok(Math.abs(y0 - golfLift(x0, z0) - READ.lift) < 1e-9);
      assert.ok(Math.abs(Math.hypot(x1 - x0, z1 - z0) - READ.step) < 1e-9);
    }
    assert.ok(grid.steep.every((s) => s >= 0 && s <= 1));
    // The dots: seeded on the green, moving down the slope
    let s = 7 + i;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let n = 0; n < 20; n++) {
      const d = seedDot(h, r);
      assert.ok(onGreen(h, d.x, d.z) < 1);
      assert.ok(d.life >= READ.life[0] && d.life <= READ.life[1]);
      const before = golfLift(d.x, d.z);
      const [gx, gz] = slopeAt(d.x, d.z);
      flowDot(d, h, slopeAt, 0.2);
      if (Math.hypot(gx, gz) > 0.004) assert.ok(golfLift(d.x, d.z) <= before + 1e-4, 'downhill');
    }
  }
  // A dot dies when its life's out
  const h = HOLES[0];
  let s = 3;
  const d = seedDot(h, () => ((s = (s * 16807) % 2147483647) / 2147483647));
  assert.equal(flowDot(d, h, slopeAt, d.life + 0.1), false);
});

test('the fly-over: from high behind the tee along the hole to over the green; its call-outs in order, the green last', () => {
  for (const h of HOLES) {
    const i = HOLES.indexOf(h);
    const pin = pinOf(i);
    const T = tourTime(h);
    assert.ok(T >= TOUR.min && T <= TOUR.max);
    const a = tourCam(h, 0, pin, golfLift);
    const b = tourCam(h, 1, pin, golfLift);
    const tee = h.line[0];
    // (behind the tee at the start, looking on down the hole)
    assert.ok(Math.hypot(a.pos.x - tee[0], a.pos.z - tee[1]) > TOUR.back - 1);
    assert.ok(Math.hypot(a.look.x - pin[0], a.look.z - pin[1]) < Math.hypot(a.pos.x - pin[0], a.pos.z - pin[1]));
    // (over the green at the end, looking at the pin)
    assert.ok(Math.hypot(b.pos.x - pin[0], b.pos.z - pin[1]) < 16, `hole ${h.n} ends by the green`);
    assert.ok(Math.hypot(b.look.x - pin[0], b.look.z - pin[1]) < 1e-6);
    assert.ok(b.pos.y - golfLift(b.pos.x, b.pos.z) > 8, 'high enough to see the green');
    assert.ok(tourS(h, 0) < 0 && tourS(h, 1) < lengthOf(h));
    // The call-outs
    const calls = hazardsOf(h);
    assert.ok(calls.length <= CALLS.max);
    for (let k = 1; k < calls.length; k++) assert.ok(calls[k].s >= calls[k - 1].s);
    assert.ok(calls.filter((c) => c.kind === 'green').length <= 1);
    if (calls.some((c) => c.kind === 'green')) assert.equal(calls.at(-1)!.kind, 'green');
    for (const c of calls) {
      assert.ok(c.text.length > 0 && c.text.length <= 24, c.text);
      // (each called at some point of the run, not all the way)
      const shown = Array.from({ length: 41 }, (_, k) => callOn(c, tourS(h, k / 40)));
      assert.ok(shown.some(Boolean), `hole ${h.n}: ${c.text} shown`);
    }
  }
  // Every green with bunkers says so; the water's named
  const all = HOLES.flatMap(hazardsOf);
  assert.ok(all.some((c) => c.kind === 'water'));
  assert.ok(all.some((c) => c.kind === 'bunker' && /\d+ m$/.test(c.text)));
});
