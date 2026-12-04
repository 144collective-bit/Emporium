/*
 * Moon Hop's rules (the west tower's retro museum, arcade.ts `RETRO_GAMES`): src/scripts/city3d/arcade-lander.ts.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NO_INPUT, STEP, type ArcadeInput } from '../src/scripts/city3d/arcade';
import {
  BURN,
  FOOT_X,
  FOOT_Y,
  FUEL0,
  FUEL_POINTS,
  GROUND_BOTTOM,
  GROUND_TOP,
  H,
  LIVES,
  MULTS,
  PAD_POINTS,
  PAUSE,
  SAFE_TILT,
  SAFE_VX,
  SAFE_VY,
  W,
  groundAt,
  rules,
  type Pad,
  type State,
} from '../src/scripts/city3d/arcade-lander';

const MARK = 1500;
const thrust: ArcadeInput = { ...NO_INPUT, action: true, pressed: true };
const snap = (s: State) => JSON.stringify(s);
/** The state but for the step's chimes (a step empties them, even once the run's over) */
const still = (s: State) => JSON.stringify({ ...s, ev: [] });
const centre = (p: Pad) => (p.x0 + p.x1) / 2;

/**
 * The test pilot: steers over the nearest pad (leaning into the wind), keeps clear of the rock between, and holds its
 * fall under a safe speed by thrusting, slower the nearer the pad
 */
function bot(s: State): ArcadeInput {
  if (s.phase !== 'fly') return NO_INPUT;
  let pad = s.pads[0];
  for (const p of s.pads) if (Math.abs(centre(p) - s.x) < Math.abs(centre(pad) - s.x)) pad = p;
  const dx = centre(pad) - s.x;
  const half = (pad.x1 - pad.x0) / 2;
  const feet = s.y + FOOT_Y;
  const alt = pad.y - feet;
  const over = Math.abs(dx) < half - FOOT_X - 1;
  let top = H;
  for (let x = Math.min(s.x, centre(pad)) - 6; x <= Math.max(s.x, centre(pad)) + 6; x += 2) top = Math.min(top, groundAt(s, x));
  const lean = -s.wind / s.gravity;
  let aim = lean + Math.max(-0.45, Math.min(0.45, (Math.max(-25, Math.min(25, dx * 0.6)) - s.vx) * 0.05));
  if (alt < 14) aim = over ? Math.max(lean - 0.1, Math.min(lean + 0.1, aim)) : Math.max(lean - 0.3, Math.min(lean + 0.3, aim));
  if (alt < 14) aim = Math.max(-0.25, Math.min(0.25, aim));
  const fall = over
    ? Math.max(6, Math.min(30, alt * 0.4))
    : Math.abs(dx) < half + 10
      ? Math.max(0, Math.min(20, (alt - 14) * 0.4))
      : Math.max(-4, Math.min(30, (top - feet - 14) * 0.5));
  return { ...NO_INPUT, left: s.angle > aim + 0.03, right: s.angle < aim - 0.03, action: s.vy > fall };
}
function play(seed: number, steps: number, pilot: (s: State) => ArcadeInput = bot) {
  const s = rules.create(seed);
  let n = 0;
  while (!rules.over(s) && n < steps) rules.step(s, pilot(s), STEP), n++;
  return { s, n };
}
/** A hopper set just over a pad's middle (its feet `alt` above it), upright and still */
function over(s: State, p: Pad, alt = 1) {
  s.x = centre(p);
  s.y = p.y - FOOT_Y - alt;
  s.vx = s.vy = s.angle = 0;
  s.wind = 0;
}

test('the field and the contract', () => {
  assert.equal(rules.w, W);
  assert.equal(rules.h, H);
  assert.ok(W >= 128 && W <= 160 && H >= 112 && H <= 144, 'a low, 8-bit field');
  const s = rules.create(1);
  assert.ok(!rules.over(s));
  assert.equal(rules.score(s), 0);
  assert.equal(s.lives, LIVES);
  assert.equal(s.fuel, FUEL0);
  assert.equal(s.phase, 'fly');
  assert.deepEqual(s.ev, []);
  assert.match(s.hud, /^Lives 3 · Fuel 100$/);
  // Three pads, 1x, 2x and 5x, on the field, apart, flat, the 5x the narrowest
  assert.deepEqual(s.pads.map((p) => p.mult).sort((a, b) => a - b), [...MULTS]);
  for (const p of s.pads) {
    assert.ok(p.x0 > 0 && p.x1 < W && p.y >= GROUND_TOP && p.y <= GROUND_BOTTOM);
    for (let x = p.x0; x <= p.x1; x++) assert.equal(groundAt(s, x), p.y);
  }
  const width = (m: number) => s.pads.find((p) => p.mult === m)!.x1 - s.pads.find((p) => p.mult === m)!.x0;
  assert.ok(width(5) < width(2) && width(2) < width(1));
  const sorted = [...s.pads].sort((a, b) => a.x0 - b.x0);
  for (let i = 1; i < sorted.length; i++) assert.ok(sorted[i].x0 > sorted[i - 1].x1);
});

test('the same seed and the same keys play the same; another seed lays other ground', () => {
  const a = play(3, 60 * 40).s;
  const b = play(3, 60 * 40).s;
  assert.equal(snap(a), snap(b));
  const keys = (i: number): ArcadeInput => ({ ...NO_INPUT, action: i % 50 < 22, left: i % 90 < 10, right: i % 90 > 80 });
  const c = rules.create(11);
  const d = rules.create(11);
  for (let i = 0; i < 1500; i++) rules.step(c, keys(i), STEP), rules.step(d, keys(i), STEP);
  assert.equal(snap(c), snap(d));
  assert.notEqual(snap(rules.create(3)), snap(rules.create(4)));
});

test('thrust slows the fall and burns fuel; the turns tilt it and push it sideways', () => {
  const fall = rules.create(5);
  const burn = rules.create(5);
  for (let i = 0; i < 40; i++) rules.step(fall, NO_INPUT, STEP), rules.step(burn, { ...NO_INPUT, action: true }, STEP);
  assert.ok(fall.vy > 0, 'it falls');
  assert.ok(burn.vy < fall.vy - 20, `thrust ${burn.vy} against ${fall.vy}`);
  assert.ok(burn.y < fall.y);
  assert.equal(fall.fuel, FUEL0);
  assert.ok(Math.abs(burn.fuel - (FUEL0 - BURN * 40 * STEP)) < 1e-6);
  // The first step of thrust chimes; holding it doesn't again
  const s = rules.create(5);
  rules.step(s, thrust, STEP);
  assert.deepEqual(s.ev, ['blip']);
  rules.step(s, { ...NO_INPUT, action: true }, STEP);
  assert.deepEqual(s.ev, []);
  // Right tilts it right and thrust then pushes it right; left the other way
  const r = rules.create(6);
  const l = rules.create(6);
  for (let i = 0; i < 12; i++) rules.step(r, { ...NO_INPUT, right: true }, STEP), rules.step(l, { ...NO_INPUT, left: true }, STEP);
  assert.ok(r.angle > 0.4 && l.angle < -0.4);
  const vr = r.vx;
  const vl = l.vx;
  for (let i = 0; i < 30; i++) rules.step(r, { ...NO_INPUT, action: true }, STEP), rules.step(l, { ...NO_INPUT, action: true }, STEP);
  assert.ok(r.vx > vr + 5 && l.vx < vl - 5);
  // Out of fuel: the button does nothing
  const e = rules.create(5);
  e.fuel = 0;
  const g = rules.create(5);
  g.fuel = 0;
  for (let i = 0; i < 20; i++) rules.step(e, { ...NO_INPUT, action: true }, STEP), rules.step(g, NO_INPUT, STEP);
  assert.equal(e.vy, g.vy);
  assert.ok(!e.thrust);
});

test('a soft, square touchdown on a pad scores 50 times its multiplier and the fuel left, then the next level', () => {
  for (const m of MULTS) {
    const s = rules.create(9);
    const p = s.pads.find((q) => q.mult === m)!;
    over(s, p);
    s.fuel = 40.6;
    rules.step(s, NO_INPUT, STEP);
    let n = 0;
    while (s.phase === 'fly' && n++ < 60) rules.step(s, NO_INPUT, STEP);
    assert.equal(s.phase, 'landed', `the ${m}x pad`);
    const points = PAD_POINTS * m + 40 * FUEL_POINTS;
    assert.equal(rules.score(s), points);
    assert.equal(s.lastMult, m);
    assert.equal(s.lives, LIVES);
    assert.equal(s.landings, 1);
    // After the pause, the next level: new ground, a little less fuel, the button's chime for the refill
    const ground = s.ground.join();
    const evs: string[] = [];
    for (let i = 0; i < Math.ceil(PAUSE / STEP) + 2; i++) rules.step(s, NO_INPUT, STEP), evs.push(...s.ev);
    assert.equal(s.level, 2);
    assert.equal(s.phase, 'fly');
    assert.notEqual(s.ground.join(), ground);
    assert.ok(s.fuel < FUEL0 && s.fuel === s.fuelStart);
    assert.ok(evs.includes('power'));
    assert.equal(rules.score(s), points, 'kept');
  }
  // The landing's chime
  const s = rules.create(9);
  over(s, s.pads[0], 0.1);
  const evs: string[] = [];
  for (let i = 0; i < 30 && s.phase === 'fly'; i++) rules.step(s, NO_INPUT, STEP), evs.push(...s.ev);
  assert.ok(evs.includes('score'));
});

test('too fast, tilted, off the pads or into the rock: a crash, a life gone, the level again with its fuel', () => {
  const crashOf = (set: (s: State, p: Pad) => void) => {
    const s = rules.create(12);
    const p = s.pads.find((q) => q.mult === 1)!;
    over(s, p, 0.5);
    set(s, p);
    const evs: string[] = [];
    for (let i = 0; i < 120 && s.phase === 'fly'; i++) rules.step(s, NO_INPUT, STEP), evs.push(...s.ev);
    return { s, evs };
  };
  const fast = crashOf((s) => (s.vy = SAFE_VY + 4));
  assert.equal(fast.s.phase, 'crashed');
  assert.equal(fast.s.cause, 'fast');
  const slide = crashOf((s) => (s.vx = SAFE_VX + 3));
  assert.equal(slide.s.cause, 'fast');
  const tilt = crashOf((s) => (s.angle = SAFE_TILT + 0.08));
  assert.equal(tilt.s.cause, 'tilt');
  // Off the pads: dropped soft onto the rough ground beside one
  const rough = crashOf((s, p) => {
    s.x = p.x0 - 10;
    s.y = groundAt(s, s.x) - FOOT_Y - 3;
  });
  assert.ok(rough.s.cause === 'rough' || rough.s.cause === 'rock');
  // Soft and square on the pad lands
  assert.equal(crashOf(() => {}).s.phase, 'landed');
  for (const c of [fast, slide, tilt, rough]) {
    assert.equal(c.s.lives, LIVES - 1);
    assert.equal(rules.score(c.s), 0);
    assert.ok(c.evs.includes('lose'));
  }
  // After the pause: the same level and ground again, the hopper back at its start, the fuel topped back up
  const s = fast.s;
  const ground = s.ground.join();
  s.fuel = 3;
  for (let i = 0; i < Math.ceil(PAUSE / STEP) + 2; i++) rules.step(s, NO_INPUT, STEP);
  assert.equal(s.phase, 'fly');
  assert.equal(s.level, 1);
  assert.equal(s.ground.join(), ground);
  assert.equal(s.fuel, FUEL0);
  assert.ok(Math.abs(s.x - s.spawnX) < 2 && s.y < 20, 'back at the start');
});

test('a still player crashes three times quickly, scoring nothing, and the run ends', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const { s, n } = play(seed, 60 * 60, () => NO_INPUT);
    assert.ok(rules.over(s), `seed ${seed} still running`);
    assert.equal(s.crashes, LIVES);
    assert.equal(s.lives, 0);
    assert.ok(rules.score(s) < MARK);
    assert.ok(n < 60 * 25, `seed ${seed} took ${(n / 60).toFixed(1)}s`);
    // Over is over: a step changes nothing
    const was = still(s);
    rules.step(s, thrust, STEP);
    assert.equal(snap(s), was);
  }
});

test('the test pilot passes the mark on average, and the run ends by itself', () => {
  const scores: number[] = [];
  const report: string[] = [];
  let ended = 0;
  for (let seed = 1; seed <= 8; seed++) {
    const { s, n } = play(seed, 60 * 210);
    scores.push(rules.score(s));
    if (rules.over(s)) ended++;
    report.push(`${seed}:${rules.score(s)} L${s.level}${rules.over(s) ? '' : ' (capped)'}@${(n / 60).toFixed(0)}s`);
    assert.ok(s.landings >= 5, report.join(' '));
  }
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
  assert.ok(avg > MARK * 1.3 && avg < 4500, `average ${avg}: ${report.join(' ')}`);
  assert.ok(scores.filter((x) => x >= MARK).length >= 6, report.join(' '));
  // (the levels' fuel runs short in the end)
  assert.ok(ended >= 6, report.join(' '));
});

test('the score only goes up; steps of any size keep it sane; the hud reads the lives and the fuel', () => {
  const s = rules.create(4);
  let last = 0;
  for (let i = 0; i < 60 * 40 && !rules.over(s); i++) {
    rules.step(s, bot(s), i % 3 === 0 ? 0.05 : i % 3 === 1 ? 0.021 : 0);
    assert.ok(rules.score(s) >= last);
    last = rules.score(s);
    assert.ok(s.x >= 0 && s.x <= W && s.y >= 0 && s.y <= H, 'on the field');
    assert.ok(s.fuel >= 0);
  }
  assert.ok(last > 0);
  assert.equal(s.hud, `Lives ${s.lives} · Fuel ${Math.ceil(s.fuel)}`);
  const u = rules.create(4);
  const was = snap(u);
  rules.step(u, thrust, 0);
  rules.step(u, thrust, -1);
  assert.equal(snap(u), was);
});

test('later levels: less fuel, more gravity, and a wind from the third', () => {
  const s = rules.create(2);
  const seen: { fuel: number; g: number; wind: number }[] = [];
  for (let lv = 1; lv <= 6; lv++) {
    seen.push({ fuel: s.fuelStart, g: s.gravity, wind: s.wind });
    const p = s.pads[0];
    over(s, p, 0.1);
    for (let i = 0; i < 60 * 3 && s.level === lv; i++) rules.step(s, NO_INPUT, STEP);
  }
  for (let i = 1; i < seen.length; i++) {
    assert.ok(seen[i].fuel < seen[i - 1].fuel);
    assert.ok(seen[i].g > seen[i - 1].g);
  }
  assert.equal(seen[0].wind, 0);
  assert.equal(seen[1].wind, 0);
  assert.ok(seen.slice(2).every((x) => x.wind !== 0));
});
