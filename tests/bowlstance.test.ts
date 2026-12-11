// Bowling in first person (docs/table-fp-plan.md Phase 4): from his eyes on the approach, the ball in his right hand,
// the walk up, the swing back with the power, the slide and the release at the foul line, the ball rolling on down
// the lane in view; played through the rules on every lane
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BOWL_FP, armTime, bowlStance, freeAt, swingAt, throughAt, walked, type BowlNow, type BowlStance, type LanePointFn, type V3 } from '../src/scripts/city3d/bowlstance';
import { BALL_R, HEAD, SPOTS, rules, type State } from '../src/scripts/city3d/arcade-bowl';
import { NO_INPUT, STEP } from '../src/scripts/city3d/arcade';
import { LANE_K, LANE_PAIRS, lanePoint } from '../src/scripts/city3d/gamefloors';
import { ARM } from '../src/scripts/city3d/fparm';
import { FIGURE_SCALE } from '../src/scripts/city3d/figure';

const LANES: { name: string; point: LanePointFn }[] = LANE_PAIRS.map((p) => ({ name: `floor ${p.floor} side ${p.side}`, point: (x: number, z: number, h: number) => lanePoint(p, 'you', x, z, h) }));
const v = (p: V3) => new THREE.Vector3(p.x, p.y, p.z);
const reach = (ARM.upper + ARM.fore) * FIGURE_SCALE;
const ballR = BALL_R * LANE_K;
/** A view 50° up and down; across, the desktop's 16:9 and a phone's upright 0.46 */
const HALF = THREE.MathUtils.degToRad(25);
const WIDE = Math.atan(Math.tan(HALF) * 16 / 9);
const PHONE = Math.atan(Math.tan(HALF) * 0.46);

/** Where a point is from the eye looking at `at`: how far ahead, across (right +) and up, as angles */
function seen(st: BowlStance, p: V3) {
  const f = v(st.at).sub(v(st.eye)).normalize();
  const r = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize();
  const u = new THREE.Vector3().crossVectors(r, f);
  const d = v(p).sub(v(st.eye));
  const z = d.dot(f);
  return { ahead: z, across: Math.atan2(d.dot(r), z), up: Math.atan2(d.dot(u), z), size: Math.asin(Math.min(1, ballR / d.length())) };
}
const deg = (r: number) => (r * 180) / Math.PI;

/** A ball bowled through the rules: lined up, the button held `hold` seconds, let go, rolled till it's done; every
 * frame's state (a copy of what the stance reads) */
function bowl(hold: number, seed = 3): { frames: BowlNow[]; s: State } {
  const s = rules.create(seed);
  const frames: BowlNow[] = [];
  const snap = () => frames.push({ phase: s.phase, power: s.power, pt: s.pt, you: { t: s.you.t, ball3: { ...s.you.ball3 } } });
  for (let k = 0; k < 30; k++) (rules.step(s, NO_INPUT, STEP), snap());
  rules.step(s, { ...NO_INPUT, pressed: true, action: true }, STEP);
  snap();
  for (let t = 0; t < hold; t += STEP) (rules.step(s, { ...NO_INPUT, action: true }, STEP), snap());
  // (let go: the ball's rolled on this step)
  rules.step(s, NO_INPUT, STEP);
  snap();
  for (let k = 0; k < 60 * 14 && s.phase === 'roll'; k++) (rules.step(s, NO_INPUT, STEP), snap());
  for (let k = 0; k < 10; k++) (rules.step(s, NO_INPUT, STEP), snap());
  return { frames, s };
}
const HOLDS = [0.2, 0.5, 0.8, 1.3, 2.1];
const PLAYS = HOLDS.map((h) => ({ hold: h, ...bowl(h) }));

test('lining up: his eye over his feet back on the approach, on the arrows, the pins in view down the lane', () => {
  for (const { name, point } of LANES) {
    const st = bowlStance(point, PLAYS[0].frames[0]);
    const feet = point(BOWL_FP.x, BOWL_FP.start, 0);
    assert.ok(Math.abs(st.eye.y - (feet.y + BOWL_FP.eye * FIGURE_SCALE + 0.05)) < 1e-9, `${name}: his eye's height`);
    assert.ok(Math.hypot(st.eye.x - feet.x, st.eye.z - feet.z) < 1e-9, `${name}: over his feet`);
    // (behind the foul line, the lane ahead)
    const foul = point(0, 0, 0);
    assert.ok(v(foul).sub(v(st.eye)).dot(v(st.ahead)) > 0.5, `${name}: back on the approach`);
    const look = seen(st, st.at);
    assert.ok(Math.abs(look.across) < 1e-9 && look.ahead > 2, `${name}: looking down the lane`);
    for (const [x, z] of [SPOTS[0], SPOTS[6], SPOTS[9]]) {
      const pin = seen(st, point(x, z, 0.1));
      assert.ok(pin.ahead > 0 && Math.abs(pin.across) < PHONE && Math.abs(pin.up) < HALF, `${name}: the pins in view`);
    }
  }
});

test('the ball in his hand lining up: at his chest, in view, a phone upright too', () => {
  for (const { name, point } of LANES) {
    const st = bowlStance(point, PLAYS[0].frames[0]);
    assert.ok(st.hand && st.ball, `${name}: in his hand`);
    const b = seen(st, st.ball!);
    assert.ok(b.ahead > 0 && Math.abs(b.across) < WIDE && Math.abs(b.up) < HALF, `${name}: the ball in view (${deg(b.across).toFixed(1)}°, ${deg(b.up).toFixed(1)}°)`);
    assert.ok(b.across > 0 && b.up < 0, `${name}: to the right and down`);
    // (upright, at least its edge in view)
    assert.ok(Math.abs(b.across) - b.size < PHONE && Math.abs(b.up) - b.size < HALF, `${name}: some of it on a phone upright`);
    // (on his palm: over the wrist)
    assert.ok(st.ball!.y > st.hand!.wrist.y, `${name}: on his palm`);
  }
});

test('his arm: from his shoulder, within its reach, the whole ball', () => {
  for (const { point } of LANES)
    for (const { hold, frames } of PLAYS)
      for (const now of frames) {
        const st = bowlStance(point, now);
        if (!st.hand) continue;
        const d = v(st.hand.wrist).distanceTo(v(st.shoulder));
        assert.ok(d < reach * 0.99, `held ${hold}: the arm's reach (${(d / reach).toFixed(2)} at ${now.phase} ${now.you.t.toFixed(2)})`);
        assert.ok(d > reach * 0.25, `held ${hold}: not folded into his shoulder`);
      }
});

test('the walk up: from the start to the slide, never over the foul line, his steps bobbing; the slide crouched', () => {
  assert.equal(walked(0, null), 0);
  assert.equal(walked(BOWL_FP.walk, null), 1);
  for (const pt of [0, 0.2, 0.5, 0.9]) assert.ok(Math.abs(walked(pt, BOWL_FP.slideTime) - 1) < 1e-9, 'slid to the line whenever it was let go');
  const { point } = LANES[0];
  for (const { hold, frames } of PLAYS) {
    let last = -Infinity;
    let low = Infinity;
    for (const now of frames.filter((f) => f.phase !== 'aim' || f.pt === 0)) {
      const st = bowlStance(point, now);
      const along = v(st.eye).sub(v(point(0, 0, 0))).dot(v(st.ahead));
      assert.ok(along < 0, `held ${hold}: behind the foul line`);
      // (on up till he stands from the slide, leaning back out of it)
      if (now.phase === 'power' || (now.phase === 'roll' && now.you.t < BOWL_FP.stand.at)) assert.ok(along >= last - 1e-6, `held ${hold}: on up the approach, never back`), (last = along);
      low = Math.min(low, st.eye.y);
    }
    const stood = point(0, 0, 0).y + BOWL_FP.eye * FIGURE_SCALE + 0.05;
    assert.ok(stood - low > BOWL_FP.crouch * FIGURE_SCALE * 0.8, `held ${hold}: crouched at the slide`);
  }
});

test('the swing: back with the power, forward as it falls; let go just past the bottom, low by the foul line', () => {
  assert.ok(swingAt(0) > 0 && swingAt(1) < -1.2, 'pushed away at none, back past his hip at full');
  for (const p of [0, 0.3, 0.6, 1]) {
    const from = swingAt(p);
    const t = freeAt(from);
    assert.ok(Math.abs(throughAt(from, t) - Math.max(from, BOWL_FP.free)) < 1e-3, 'let go at `free`');
    assert.ok(t < BOWL_FP.through, 'let go before the follow-through');
    assert.ok(Math.abs(throughAt(from, BOWL_FP.through) - BOWL_FP.follow) < 1e-9, 'on up to the follow-through');
  }
  const { point } = LANES[0];
  const floor = point(0, 0, 0).y;
  for (const { hold, frames } of PLAYS) {
    // (at the top of the hold's last moment, the ball behind his shoulder at full power, before it at little)
    const last = frames.filter((f) => f.phase === 'power').at(-1)!;
    const st = bowlStance(point, last);
    const back = v(st.ball!).sub(v(st.shoulder)).dot(v(st.ahead));
    if (last.power > 0.8 && last.pt > BOWL_FP.swing.pushTime) assert.ok(back < 0, `held ${hold}: swung back at full power`);
    if (last.power < 0.15 && last.pt > BOWL_FP.swing.pushTime) assert.ok(back > 0, `held ${hold}: forward at little power`);
    // (let go: the ball low, by the foul line, off his right side on the ball's line)
    const from = swingAt(last.power);
    const free = frames.find((f) => f.phase === 'roll' && armTime(f.pt, f.power, f.you.t) >= freeAt(from))!;
    const at = bowlStance(point, free).ball!;
    const foul = point(0, 0, 0);
    const along = v(at).sub(v(foul)).dot(v(st.ahead));
    assert.ok(Math.abs(along) < 0.6, `held ${hold}: let go by the foul line (${along.toFixed(2)})`);
    assert.ok(at.y - floor < ballR + 0.2, `held ${hold}: let go low (${(at.y - floor).toFixed(2)})`);
  }
});

test('the ball: in his hand, then from his fingers onto its line down the lane, never a jump, never through the floor', () => {
  for (const { name, point } of LANES)
    for (const { hold, frames } of PLAYS) {
      const floor = point(0, 0, 0).y + BOWL_FP.bed + ballR;
      let prev: V3 | null = null;
      let handed = 0;
      for (const now of frames) {
        if (now.phase === 'aim' && now.pt) continue;
        const st = bowlStance(point, now);
        const b = now.you.ball3;
        const drawn = st.ball ?? (b.live || b.z > 0 ? point(b.x, b.z, (b.gutter ? 0.025 : BOWL_FP.bed) + ballR) : null);
        if (!drawn) continue;
        assert.ok(drawn.y >= floor - 0.03 - 1e-9, `${name} held ${hold}: over the lane`);
        // (a step's move: no faster than the ball's fastest and his swing; no cut from the hand to the lane)
        if (prev && now.phase === 'roll') assert.ok(v(drawn).distanceTo(v(prev)) < 0.25, `${name} held ${hold}: no jump at ${now.you.t.toFixed(2)}s`);
        prev = drawn;
        if (st.ball) handed++;
        if (now.phase === 'roll' && armTime(now.pt, now.power, now.you.t) > freeAt(swingAt(now.power)) + BOWL_FP.catch) assert.equal(st.ball, null, `${name}: the rules' ball once it's on its line`);
      }
      assert.ok(handed > 10, `${name}: in his hand a while`);
    }
});

test('down the lane in view: the ball as it rolls, the view lifting to the pins; the arm up ahead, then gone', () => {
  const { point } = LANES[0];
  for (const { hold, frames } of PLAYS) {
    const rolls = frames.filter((f) => f.phase === 'roll');
    let followed = false;
    for (const now of rolls) {
      const st = bowlStance(point, now);
      const b = now.you.ball3;
      if (b.live && b.z > 1.5 && b.z < HEAD) {
        const a = seen(st, point(b.x, b.z, BOWL_FP.bed + ballR));
        assert.ok(Math.abs(a.across) < WIDE && Math.abs(a.up) < HALF, `held ${hold}: the ball in view at ${b.z.toFixed(1)}`);
      }
      const ta = armTime(now.pt, now.power, now.you.t);
      if (st.hand && Math.abs(ta - BOWL_FP.through) < 0.03) {
        const h = seen(st, st.hand.wrist);
        assert.ok(h.ahead > 0 && Math.abs(h.up) < HALF, `held ${hold}: his hand up ahead in view on the follow-through (${deg(h.up).toFixed(1)}°)`);
        followed = true;
      }
      if (ta > BOWL_FP.down) assert.equal(st.hand, null, `held ${hold}: the arm gone`);
    }
    assert.ok(followed, `held ${hold}: the follow-through seen`);
    const end = bowlStance(point, rolls.at(-1)!);
    const lift = v(end.at).sub(v(point(0, 0, 0))).dot(v(end.ahead));
    assert.ok(lift > BOWL_FP.look.arrows * 1.2, `held ${hold}: the eye up on the pins`);
  }
  // (and over: nothing in his hand)
  assert.equal(bowlStance(point, { ...PLAYS[0].frames[0], phase: 'over' }).hand, null);
});

test("the power's bar in first person: in the left gutter, in view as he walks up, a phone upright too", () => {
  for (const { name, point } of LANES)
    for (const now of PLAYS[3].frames.filter((f) => f.phase === 'power')) {
      const st = bowlStance(point, now);
      for (const h of [0.05, 0.3]) {
        const a = seen(st, point(-0.7, BOWL_FP.look.arrows, h));
        assert.ok(a.ahead > 0 && Math.abs(a.across) < PHONE && Math.abs(a.up) < HALF, `${name}: the bar in view (${deg(a.across).toFixed(1)}°)`);
      }
    }
});
