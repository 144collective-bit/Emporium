// Pool's rules, 8-ball and 9-ball against the house (docs/emporium-plan.md Phase 8)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  AIM_EASE,
  BALL_R,
  CHARGE,
  CUE_SPOT,
  CUSHION_E,
  END_PAUSE,
  FOOT_SPOT,
  LEFT_POINTS,
  MAX_SHOTS,
  POCKETS,
  POT_POINTS,
  ROLL_CAP,
  THINK,
  WIN_POINTS,
  legal,
  plan,
  rules8,
  rules9,
  speedOf,
  take,
  type State,
} from '../src/scripts/city3d/arcade-pool';
import { NO_INPUT, STEP, arcadeRng } from '../src/scripts/city3d/arcade';

const LX = 1 - BALL_R;
const LZ = 0.5 - BALL_R;

/** A table with only these balls on it (n: [x, z]), past the break, your shot */
function setup(kind: 8 | 9, at: Record<number, [number, number]>, seed = 1): State {
  const s = (kind === 8 ? rules8 : rules9).create(seed);
  for (const b of s.balls) {
    const p = at[b.n];
    b.on = !!p;
    if (p) [b.x, b.z] = p;
  }
  s.shots = 1;
  return s;
}
/** Where to put the cue ball `back` behind ball `b` on the line from pocket `p`, for a dead straight shot */
function behind(b: [number, number], p: { x: number; z: number }, back: number): [number, number] {
  const d = Math.hypot(b[0] - p.x, b[1] - p.z);
  return [b[0] + ((b[0] - p.x) / d) * back, b[1] + ((b[1] - p.z) / d) * back];
}
const aimAt = (s: State, x: number, z: number) => Math.atan2(z - s.balls[0].z, x - s.balls[0].x);
/** Steps till the shot in play has settled */
function settle(s: State, dt = STEP, each?: (s: State) => void): number {
  let k = 0;
  while (s.phase === 'rolling' && k < ROLL_CAP / dt + 10) {
    rules8.step(s, NO_INPUT, dt);
    each?.(s);
    k++;
  }
  return k * dt;
}
/** No two balls on the table overlap, and every one's within the cushions */
function sound(s: State): void {
  const on = s.balls.filter((b) => b.on);
  for (const b of on) {
    assert.ok(Math.abs(b.x) <= LX + 1e-9 && Math.abs(b.z) <= LZ + 1e-9, `ball ${b.n} off the table at ${b.x}, ${b.z}`);
    assert.ok(Number.isFinite(b.x) && Number.isFinite(b.z) && Number.isFinite(b.ax) && Number.isFinite(b.az));
  }
  for (let i = 0; i < on.length; i++) {
    for (let j = i + 1; j < on.length; j++) {
      const d = Math.hypot(on[i].x - on[j].x, on[i].z - on[j].z);
      assert.ok(d >= 2 * BALL_R - 1e-4, `balls ${on[i].n} and ${on[j].n} overlap by ${2 * BALL_R - d}`);
    }
  }
}
const corner = POCKETS.find((p) => p.x === 1 && p.z === 0.5)!;
const strip = (s: State) => JSON.stringify({ ...s, rng: 0 });

test('the racks: 16 balls for 8-ball, 10 for 9-ball, none touching, seeded', () => {
  const a = rules8.create(4);
  assert.equal(a.balls.length, 16);
  assert.ok(a.balls.every((b, n) => b.n === n && b.on));
  assert.deepEqual([a.balls[0].x, a.balls[0].z], [CUE_SPOT.x, CUE_SPOT.z]);
  // (the black in the rack's middle: the third row's centre, on the long axis)
  const eight = a.balls[8];
  assert.ok(Math.abs(eight.z) < 1e-9 && eight.x > FOOT_SPOT.x + 0.08 && eight.x < FOOT_SPOT.x + 0.12);
  // (a solid and a stripe in the back corners)
  const back = a.balls.filter((b) => b.x > FOOT_SPOT.x + 0.18).sort((p, q) => p.z - q.z);
  const kinds = [back[0].n < 8, back[back.length - 1].n < 8];
  assert.ok(kinds[0] !== kinds[1], 'a solid and a stripe at the back');
  const b = rules9.create(4);
  assert.equal(b.balls.length, 10);
  assert.ok(Math.abs(b.balls[1].x - FOOT_SPOT.x) < 1e-9 && Math.abs(b.balls[1].z) < 1e-9, 'the 1 at the front');
  // (the 9 in the diamond's middle: its third row's centre)
  const xs = b.balls.slice(1).map((q) => q.x);
  assert.ok(Math.abs(b.balls[9].z) < 1e-9 && Math.abs(b.balls[9].x - (Math.min(...xs) + Math.max(...xs)) / 2) < 1e-9);
  for (const s of [a, b]) {
    sound(s);
    for (const q of s.balls) assert.ok(!POCKETS.some((p) => Math.hypot(q.x - p.x, q.z - p.z) < p.r));
  }
  assert.equal(strip(rules8.create(4)), strip(a));
  assert.equal(strip(rules9.create(4)), strip(b));
  assert.notEqual(strip(rules8.create(5)), strip(a));
  assert.notEqual(strip(rules9.create(5)), strip(b));
  assert.equal(a.phase, 'aim');
  assert.equal(a.turn, 'you');
  assert.equal(rules8.w, 1);
  assert.equal(rules9.h, 1);
});

test('a straight shot at a ball in front of a pocket pots it', () => {
  const ball: [number, number] = [0.8, 0.35];
  const s = setup(8, { 0: behind(ball, corner, 0.4), 1: ball, 8: [-0.6, -0.2], 9: [-0.6, 0.2] });
  assert.ok(take(s, aimAt(s, ...ball), 0.3, 0));
  assert.equal(s.phase, 'rolling');
  settle(s);
  assert.equal(s.balls[1].on, false, 'potted');
  assert.equal(s.balls[0].on, true);
  assert.equal(s.turn, 'you', 'your own potted keeps the table');
  assert.equal(s.groups.you, 'solids');
});

test('a hard break: nothing overlaps or leaves the table, everything stops in time', () => {
  for (const [rules, dt] of [
    [rules8, STEP],
    [rules9, STEP],
    [rules8, 0.05],
    [rules9, 0.05],
  ] as const) {
    for (const seed of [1, 2, 3]) {
      const s = rules.create(seed);
      assert.ok(take(s, (seed - 2) * 0.004, 1, 0));
      const time = settle(s, dt, sound);
      assert.ok(time < ROLL_CAP - 1, `stopped in ${time.toFixed(1)} s`);
      assert.notEqual(s.phase, 'rolling');
      // (the rack's broken up: most balls have moved off it)
      const moved = s.balls.filter((b) => !b.on || b.x < FOOT_SPOT.x - 0.05 || Math.abs(b.z) > 0.15).length;
      assert.ok(moved >= 4, `${moved} balls broke out`);
    }
  }
});

test('the cloth slows a ball to a stop; the cushions send it back with some lost', () => {
  // (a lone cue ball at full pace, along the table: it stops, well inside the cap)
  const s = setup(8, { 0: [-0.5, 0.1], 5: [0.9, -0.45] });
  let into = 0;
  let out = 0;
  let prev = 0;
  take(s, 0, 1, 0);
  const time = settle(s, STEP, (q) => {
    const vx = q.balls[0].vx;
    if (prev > 0 && vx < 0 && !out) (into = prev), (out = -vx);
    prev = vx;
  });
  assert.ok(time < 10, `stopped after ${time.toFixed(1)} s`);
  assert.ok(out > 0, 'it came back off the end cushion');
  assert.ok(Math.abs(out / into - CUSHION_E) < 0.05, `gave back ${(out / into).toFixed(2)}`);
  // (across the table onto a long cushion, away from the pockets)
  const t = setup(8, { 0: [0.4, 0], 5: [-0.9, -0.45] });
  take(t, Math.PI / 2, 0.3, 0);
  let back = false;
  settle(t, STEP, (q) => (back ||= q.balls[0].vz < 0));
  assert.ok(back && t.balls[0].on);
  // (faster goes further)
  const far = (p: number) => {
    const q = setup(8, { 0: [-0.9, 0], 5: [0.9, -0.45] });
    take(q, 0, p, 0);
    let x = 0;
    settle(q, STEP, (r) => (x = Math.max(x, r.balls[0].x)));
    return x;
  };
  assert.ok(far(0.1) < far(0.2));
});

test('spin: follow carries the cue ball on through a straight hit, draw brings it back', () => {
  const end = (spin: number) => {
    const s = setup(8, { 0: [-0.5, 0], 1: [0, 0], 9: [-0.9, 0.4] });
    take(s, 0, 0.35, spin);
    settle(s);
    return s.balls[0].x;
  };
  assert.ok(end(1) > 0.05, 'followed on');
  assert.ok(end(-1) < -0.15, 'drawn back');
  assert.ok(Math.abs(end(0)) < 0.12, 'stunned');
});

test('your shot by the keys: aim fine then faster, spin a notch a press, the button charges and shoots', () => {
  const s = rules8.create(2);
  const a0 = s.aim;
  rules8.step(s, { ...NO_INPUT, right: true }, STEP);
  const fine = s.aim - a0;
  assert.ok(fine > 0 && fine < 0.005);
  for (let k = 0; k < Math.ceil(AIM_EASE / STEP) + 5; k++) rules8.step(s, { ...NO_INPUT, right: true }, STEP);
  const a1 = s.aim;
  rules8.step(s, { ...NO_INPUT, right: true }, STEP);
  assert.ok(s.aim - a1 > fine * 4, 'faster once held');
  rules8.step(s, { ...NO_INPUT, left: true }, STEP);
  assert.ok(s.aim < a1 + 0.001, 'left turns it back');
  // Spin: a notch a press, not a notch a step
  for (let k = 0; k < 10; k++) rules8.step(s, { ...NO_INPUT, up: true }, STEP);
  assert.equal(s.spin, 0.25);
  rules8.step(s, NO_INPUT, STEP);
  rules8.step(s, { ...NO_INPUT, up: true }, STEP);
  assert.equal(s.spin, 0.5);
  for (let k = 0; k < 8; k++) rules8.step(s, NO_INPUT, STEP), rules8.step(s, { ...NO_INPUT, down: true }, STEP);
  assert.equal(s.spin, -1);
  // Holding the button only starts a charge from a press; then the power rises, falls, and shoots on letting go
  rules8.step(s, { ...NO_INPUT, action: true }, STEP);
  assert.equal(s.phase, 'aim');
  rules8.step(s, { ...NO_INPUT, action: true, pressed: true }, STEP);
  assert.equal(s.phase, 'charge');
  const held = { ...NO_INPUT, action: true };
  let peak = 0;
  for (let k = 0; k < Math.round(CHARGE / STEP); k++) rules8.step(s, held, STEP), (peak = Math.max(peak, s.power));
  assert.ok(peak > 0.97);
  for (let k = 0; k < Math.round((CHARGE * 0.5) / STEP); k++) rules8.step(s, held, STEP);
  assert.ok(s.power > 0.4 && s.power < 0.6, `falling: ${s.power}`);
  const aim = s.aim;
  const power = s.power;
  rules8.step(s, NO_INPUT, STEP);
  assert.equal(s.phase, 'rolling');
  assert.equal(s.shots, 1);
  const v = Math.hypot(s.balls[0].vx, s.balls[0].vz);
  assert.ok(Math.abs(v - speedOf(power)) < 0.1, 'struck at the power it was let go at');
  assert.ok(Math.abs(Math.atan2(s.balls[0].vz, s.balls[0].vx) - aim) < 1e-6);
  assert.equal(take(s, 0, 1), false, 'no shot while the balls roll');
});

test('8-ball: the black too early loses; once the group is cleared it wins', () => {
  const ball: [number, number] = [0.8, 0.35];
  const early = setup(8, { 0: behind(ball, corner, 0.4), 8: ball, 1: [-0.6, -0.2], 9: [-0.6, 0.2] });
  early.groups.you = 'solids';
  take(early, aimAt(early, ...ball), 0.3, 0);
  settle(early);
  assert.equal(early.winner, 'house');
  assert.equal(early.phase, 'done');
  assert.equal(early.hud, 'House wins');
  assert.equal(rules8.score(early), 0);
  // (cleared: only the black of yours left; the house has two stripes up)
  const late = setup(8, { 0: behind(ball, corner, 0.4), 8: ball, 9: [-0.6, -0.2], 10: [-0.6, 0.2] });
  late.groups.you = 'solids';
  assert.deepEqual(legal(late, 'you'), [8]);
  take(late, aimAt(late, ...ball), 0.3, 0);
  settle(late);
  assert.equal(late.winner, 'you');
  assert.equal(late.hud, 'You win');
  assert.equal(rules8.score(late), WIN_POINTS + 2 * LEFT_POINTS);
  // (the black potted with the cue ball after it: a foul, and a loss)
  const scratch = setup(8, { 0: behind(ball, corner, 0.3), 8: ball, 9: [-0.6, -0.2] });
  scratch.groups.you = 'solids';
  take(scratch, aimAt(scratch, ...ball), 0.8, 1);
  settle(scratch);
  assert.deepEqual([scratch.last?.why, scratch.balls[8].on, scratch.winner], ['The 8 on a foul', false, 'house']);
});

test('8-ball: groups come from the first fair pot after the break, not on it', () => {
  const ball: [number, number] = [0.8, 0.35];
  const brk = setup(8, { 0: behind(ball, corner, 0.4), 12: ball, 3: [-0.6, -0.2], 8: [-0.6, 0.2] });
  brk.shots = 0;
  take(brk, aimAt(brk, ...ball), 0.3, 0);
  settle(brk);
  assert.equal(brk.balls[12].on, false);
  assert.equal(brk.groups.you, null, 'the table still open after the break');
  assert.equal(brk.turn, 'you');
  assert.match(brk.hud, /open table/);
  const s = setup(8, { 0: behind(ball, corner, 0.4), 12: ball, 3: [-0.6, -0.2], 8: [-0.6, 0.2], 14: [0.2, -0.35] });
  take(s, aimAt(s, ...ball), 0.3, 0);
  settle(s);
  assert.equal(s.groups.you, 'stripes');
  assert.equal(s.turn, 'you');
  assert.equal(s.phase, 'aim');
  assert.equal(s.hud, 'Your shot · stripes');
  assert.deepEqual(legal(s, 'house'), [3]);
  assert.equal(s.pots.you, 1);
});

test('8-ball: a scratch passes the turn and the cue ball comes back to its spot', () => {
  // (the cue ball straight into a corner, nothing hit)
  const s = setup(8, { 0: [0.7, 0.2], 1: [-0.6, -0.2], 8: [-0.6, 0.2], 9: [0.2, -0.3] });
  take(s, aimAt(s, corner.x, corner.z), 0.4, 0);
  settle(s);
  assert.equal(s.last?.foul, true);
  assert.equal(s.last?.why, 'Scratch');
  assert.equal(s.turn, 'house');
  assert.equal(s.phase, 'house');
  assert.equal(s.hud, "Foul · house's turn");
  assert.ok(s.balls[0].on && Math.hypot(s.balls[0].x - CUE_SPOT.x, s.balls[0].z - CUE_SPOT.z) < 1e-9);
  // (a ball on the spot: the cue ball nudged clear of it)
  const t = setup(8, { 0: [0.7, 0.2], 1: [CUE_SPOT.x, CUE_SPOT.z], 8: [-0.6, 0.3], 9: [0.2, -0.3] });
  take(t, aimAt(t, corner.x, corner.z), 0.4, 0);
  settle(t);
  assert.ok(t.balls[0].on);
  sound(t);
  // (the wrong group first is a foul too)
  const u = setup(8, { 0: [0, 0], 1: [0.3, 0], 9: [-0.6, -0.3], 8: [-0.6, 0.3] });
  u.groups.you = 'stripes';
  take(u, 0, 0.2, 0);
  settle(u);
  assert.equal(u.last?.why, 'Wrong ball first');
  assert.equal(u.turn, 'house');
});

test('9-ball: a higher ball first is a foul; the 9 on a fair shot wins, on a foul it comes back', () => {
  const ball: [number, number] = [0.8, 0.35];
  const s = setup(9, { 0: behind(ball, corner, 0.4), 5: ball, 2: [-0.6, -0.2], 9: [-0.6, 0.2] });
  take(s, aimAt(s, ...ball), 0.3, 0);
  settle(s);
  assert.equal(s.last?.why, 'Wrong ball first');
  assert.equal(s.balls[5].on, false, 'it stays down');
  assert.equal(s.turn, 'house');
  assert.equal(s.pots.you, 0);
  // (a combination: the 1 first, into the 9, into the pocket)
  const nine: [number, number] = [0.75, 0.32];
  const one = behind(nine, corner, 2 * BALL_R + 0.02);
  const c = setup(9, { 0: behind(nine, corner, 0.45), 1: one, 9: nine, 4: [-0.6, -0.3] });
  assert.deepEqual(legal(c, 'you'), [1]);
  take(c, aimAt(c, ...one), 0.45, 0);
  settle(c);
  assert.equal(c.balls[9].on, false);
  assert.equal(c.winner, 'you');
  assert.equal(c.hud, 'You win');
  assert.equal(rules9.score(c), WIN_POINTS + LEFT_POINTS * c.balls.filter((b) => b.on && b.n > 0).length);
  // (the 9 first, the 3 lowest: a foul, the 9 back on its spot)
  const f = setup(9, { 0: behind(ball, corner, 0.4), 9: ball, 3: [-0.6, -0.2] });
  take(f, aimAt(f, ...ball), 0.3, 0);
  settle(f);
  assert.equal(f.winner, null);
  assert.ok(f.balls[9].on && Math.hypot(f.balls[9].x - FOOT_SPOT.x, f.balls[9].z - FOOT_SPOT.z) < 0.08);
  assert.equal(f.turn, 'house');
  sound(f);
});

test("the house's player pots a straight, easy ball most of the time, after its think", () => {
  let potted = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const ball: [number, number] = [0.7, 0.3];
    const s = setup(8, { 0: behind(ball, corner, 0.35), 1: ball, 8: [-0.8, 0.4], 9: [-0.8, -0.4] }, seed);
    s.groups.you = 'stripes';
    s.turn = 'house';
    s.phase = 'house';
    s.think = THINK;
    s.aim = 2;
    const p = plan(s, 'house');
    assert.equal(p.ball, 1);
    let k = 0;
    while (s.phase === 'house') rules8.step(s, NO_INPUT, STEP), k++;
    assert.ok(Math.abs(k * STEP - THINK) < 0.05, 'it thinks a moment first');
    assert.equal(s.phase, 'rolling');
    settle(s);
    if (!s.balls[1].on) potted++;
  }
  assert.ok(potted >= 16, `potted ${potted} of 20`);
});

/** A simple player: the ghost-ball aim at its straightest ball (blocked or not), near full power */
function bot(s: State): void {
  const cue = s.balls[0];
  let best = { aim: 0, cos: -2 };
  for (const n of legal(s, 'you')) {
    const b = s.balls[n];
    for (const p of POCKETS) {
      const d = Math.hypot(p.x - b.x, p.z - b.z);
      const gx = b.x - ((p.x - b.x) / d) * 2 * BALL_R;
      const gz = b.z - ((p.z - b.z) / d) * 2 * BALL_R;
      const cos = ((gx - cue.x) * (p.x - b.x) + (gz - cue.z) * (p.z - b.z)) / (Math.hypot(gx - cue.x, gz - cue.z) * d);
      if (cos > best.cos) best = { aim: Math.atan2(gz - cue.z, gx - cue.x), cos };
    }
  }
  if (best.cos < 0.3) {
    const b = s.balls[legal(s, 'you')[0]];
    best.aim = Math.atan2(b.z - cue.z, b.x - cue.x);
  }
  take(s, best.aim, 0.8, 0);
}
/** A game played out: you by `you`, the house by itself */
function game(rules: typeof rules8, seed: number, you: (s: State) => void, check = false): State {
  const s = rules.create(seed);
  for (let k = 0; k < MAX_SHOTS * (ROLL_CAP + 2) * 60 && !rules.over(s); k++) {
    if (s.phase === 'aim' && s.turn === 'you') you(s);
    rules.step(s, NO_INPUT, STEP);
    if (check && s.phase === 'rolling') sound(s);
  }
  return s;
}

test('games between a simple player and the house: each ends within the shot cap, both sides win some', () => {
  for (const rules of [rules8, rules9]) {
    let won = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const s = game(rules, seed, bot, seed <= 3);
      assert.ok(rules.over(s), 'over');
      assert.ok(s.winner && s.shots <= MAX_SHOTS);
      assert.ok(s.shots >= 2);
      if (s.winner === 'you') {
        won++;
        assert.ok(rules.score(s) >= WIN_POINTS);
      } else assert.equal(rules.score(s), POT_POINTS * s.pots.you);
    }
    assert.ok(won >= 3 && won <= 18, `the simple player won ${won} of 20 at ${rules === rules8 ? 8 : 9}-ball`);
  }
});

test('the game always ends: a player who only taps the cue ball still sees it finished', () => {
  for (const rules of [rules8, rules9]) {
    for (const seed of [1, 2]) {
      const rng = arcadeRng(seed);
      const s = game(rules, seed, (q) => void take(q, rng() * Math.PI * 2, 0.02, 0));
      assert.ok(rules.over(s) && s.winner !== null);
      assert.ok(s.shots <= MAX_SHOTS);
    }
  }
});

test('score and over: a loss pays for your fair pots, the run over a moment after it is decided', () => {
  const ball: [number, number] = [0.8, 0.35];
  const s = setup(8, { 0: behind(ball, corner, 0.4), 8: ball, 1: [-0.6, -0.2], 9: [-0.6, 0.2] });
  s.groups.you = 'solids';
  s.pots.you = 3;
  take(s, aimAt(s, ...ball), 0.3, 0);
  settle(s);
  assert.equal(s.winner, 'house');
  assert.equal(rules8.score(s), 3 * POT_POINTS);
  assert.equal(rules8.over(s), false);
  for (let k = 0; k < Math.round((END_PAUSE * 0.5) / STEP); k++) rules8.step(s, NO_INPUT, STEP);
  assert.equal(rules8.over(s), false);
  for (let k = 0; k < Math.round((END_PAUSE * 0.6) / STEP); k++) rules8.step(s, NO_INPUT, STEP);
  assert.equal(rules8.over(s), true);
  // (a game not decided yet isn't over)
  assert.equal(rules9.over(rules9.create(1)), false);
});

test('odd steps: none, negative, NaN are ignored; a long one is clamped; a finished game stays finished', () => {
  const s = rules8.create(3);
  const before = strip(s);
  rules8.step(s, NO_INPUT, 0);
  rules8.step(s, NO_INPUT, -1);
  rules8.step(s, NO_INPUT, NaN);
  assert.equal(strip(s), before);
  take(s, 0, 1, 0);
  rules8.step(s, NO_INPUT, 10);
  assert.ok(Math.abs(s.t - 0.05) < 1e-12);
  rules8.step(s, NO_INPUT, Infinity);
  sound(s);
  assert.equal(take(s, NaN, 1), false);
  const done = game(rules9, 4, bot);
  const winner = done.winner;
  rules9.step(done, { ...NO_INPUT, pressed: true, action: true, left: true }, 0.05);
  assert.equal(done.winner, winner);
  assert.equal(done.phase, 'done');
});
