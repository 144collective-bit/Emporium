/*
 * Rotor Run's rules (the west tower's retro museum, arcade.ts `RETRO_GAMES`): src/scripts/city3d/arcade-rotor.ts.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NO_INPUT, STEP, type ArcadeInput } from '../src/scripts/city3d/arcade';
import {
  COL,
  CRAFT_X,
  EDGE,
  GAP0,
  GAP_MIN,
  GEM_POINTS,
  H,
  HALF_H,
  HALF_W,
  MAX_DOWN,
  MAX_UP,
  PASS_MIN,
  PER_POINT,
  SPEED0,
  SPEED_MAX,
  W,
  caveAt,
  extend,
  gapAt,
  hitRock,
  rules,
  speedAt,
  type State,
} from '../src/scripts/city3d/arcade-rotor';

const MARK = 1500;
const hold: ArcadeInput = { ...NO_INPUT, action: true };
const press: ArcadeInput = { ...NO_INPUT, action: true, pressed: true };
const snap = (s: State) => JSON.stringify(s);
/** The state but for the step's chimes (a step empties them, even once the run's over) */
const still = (s: State) => JSON.stringify({ ...s, ev: [] });

/** Where the test pilot steers: the gap's middle a little ahead, or the way past a pillar coming up */
function aim(s: State): number {
  const [roof, floor] = caveAt(s, s.x + 18);
  let lo = roof;
  let hi = floor;
  for (const p of s.pillars) {
    if (p.x + p.w < s.x - 6 || p.x > s.x + 44) continue;
    if (p.down) lo = Math.max(lo, p.tip);
    else hi = Math.min(hi, p.tip);
  }
  return (lo + hi) / 2;
}
/** The test pilot: holds the button while it's (about to be) under its aim, seeing it a few steps late */
function pilot(lag = 3) {
  const seen: number[] = [];
  return (s: State): ArcadeInput => {
    seen.push(s.y + s.vy * 0.25);
    const y = seen.length > lag ? seen.shift()! : seen[0];
    return { ...NO_INPUT, action: y > aim(s) };
  };
}
function play(seed: number, steps: number, keys: (s: State) => ArcadeInput = pilot()) {
  const s = rules.create(seed);
  let n = 0;
  while (!rules.over(s) && n < steps) rules.step(s, keys(s), STEP), n++;
  return { s, n };
}

test('the field and the contract', () => {
  assert.equal(rules.w, W);
  assert.equal(rules.h, H);
  assert.ok(W >= 128 && W <= 160 && H >= 112 && H <= 144, 'a low, 8-bit field');
  const s = rules.create(1);
  assert.ok(!rules.over(s));
  assert.equal(rules.score(s), 0);
  assert.deepEqual(s.ev, []);
  assert.equal(s.hud, 'Gems 0');
  assert.ok(!hitRock(s), 'it starts in the clear');
  // The cave laid past the screen's right edge
  assert.ok((s.first + s.roof.length - 1) * COL >= s.x + W);
});

test('the same seed and the same keys fly the same; another seed digs another cave', () => {
  const a = play(3, 60 * 30).s;
  const b = play(3, 60 * 30).s;
  assert.equal(snap(a), snap(b));
  const keys = (i: number): ArcadeInput => (i % 40 === 0 ? press : i % 40 < 17 ? hold : NO_INPUT);
  const c = rules.create(11);
  const d = rules.create(11);
  for (let i = 0; i < 1200; i++) rules.step(c, keys(i), STEP), rules.step(d, keys(i), STEP);
  assert.equal(snap(c), snap(d));
  const e = rules.create(3);
  const f = rules.create(4);
  extend(e, 2000);
  extend(f, 2000);
  assert.notEqual(snap(e), snap(f));
});

test('held, it climbs; let go, it sinks; no faster than its limits', () => {
  const up = rules.create(5);
  const down = rules.create(5);
  for (let i = 0; i < 20; i++) rules.step(up, hold, STEP), rules.step(down, NO_INPUT, STEP);
  assert.ok(up.vy < 0 && up.y < H / 2, 'climbs');
  assert.ok(down.vy > 0 && down.y > H / 2, 'sinks');
  // The climb's and the fall's limits
  const t = rules.create(5);
  for (let i = 0; i < 30; i++) rules.step(t, hold, STEP);
  assert.ok(t.vy >= -MAX_UP - 1e-9);
  const u = rules.create(5);
  for (let i = 0; i < 25; i++) rules.step(u, NO_INPUT, STEP);
  assert.ok(u.vy <= MAX_DOWN + 1e-9);
  // Up does what the button does
  const v = rules.create(5);
  for (let i = 0; i < 20; i++) rules.step(v, { ...NO_INPUT, up: true }, STEP);
  assert.equal(v.y, up.y);
  // The climb's first step chimes, holding doesn't again
  const w = rules.create(5);
  rules.step(w, press, STEP);
  assert.deepEqual(w.ev, ['blip']);
  rules.step(w, hold, STEP);
  assert.deepEqual(w.ev, []);
});

test('it scrolls right by itself, faster the further it goes', () => {
  const { s } = play(2, 60 * 20);
  assert.ok(!rules.over(s));
  assert.ok(s.x > CRAFT_X + SPEED0 * 19);
  assert.ok(s.speed > SPEED0);
  assert.equal(speedAt(0), SPEED0);
  assert.ok(speedAt(500) > speedAt(100));
  assert.equal(speedAt(1e7), SPEED_MAX);
});

test('the cave: always a way through, narrowing slowly, pillars leaving room, gems in the gap', () => {
  assert.equal(gapAt(0), GAP0);
  assert.ok(gapAt(3000) < GAP0);
  assert.equal(gapAt(1e6), GAP_MIN);
  for (let seed = 1; seed <= 12; seed++) {
    const s = rules.create(seed);
    extend(s, 20000);
    let prev = (s.roof[0] + s.floor[0]) / 2;
    for (let i = 0; i < s.roof.length; i++) {
      const x = (s.first + i) * COL;
      assert.ok(s.roof[i] >= EDGE - 0.5 && s.floor[i] <= H - EDGE + 0.5, `seed ${seed}: the rock at ${x}`);
      assert.ok(s.floor[i] - s.roof[i] >= GAP_MIN - 1, `seed ${seed}: the gap at ${x}`);
      // No steeper than the craft can climb at the speed it's met (a point's rise against its run)
      const mid = (s.roof[i] + s.floor[i]) / 2;
      assert.ok(Math.abs(mid - prev) <= (COL * MAX_UP * 0.5) / speedAt(x - CRAFT_X) + 1, `seed ${seed}: steep at ${x}`);
      prev = mid;
    }
    assert.ok(s.pillars.length > 10, `seed ${seed}: pillars`);
    for (const p of s.pillars) {
      const [roof, floor] = caveAt(s, p.x + p.w / 2);
      const pass = p.down ? floor - p.tip : p.tip - roof;
      assert.ok(pass >= PASS_MIN - 2 && pass >= 2 * HALF_H + 10, `seed ${seed}: the way past the pillar at ${p.x} is ${pass}`);
    }
    assert.ok(s.gems.length > 5, `seed ${seed}: gems`);
    for (const g of s.gems) {
      const [roof, floor] = caveAt(s, g.x);
      assert.ok(g.y > roof + 2 && g.y < floor - 2, `seed ${seed}: the gem at ${g.x} in the rock`);
      assert.ok(s.pillars.every((p) => Math.abs(p.x + p.w / 2 - g.x) > 12), `seed ${seed}: the gem at ${g.x} by a pillar`);
    }
  }
});

test('touch the rock and the run is over', () => {
  // The floor, sinking with no keys, soon, and well under the mark
  for (const seed of [1, 2, 3, 4, 5]) {
    const { s, n } = play(seed, 60 * 30, () => NO_INPUT);
    assert.ok(rules.over(s), `seed ${seed} still flying`);
    assert.ok(n < 60 * 3);
    assert.ok(rules.score(s) < MARK / 10);
    assert.ok(s.y + HALF_H > caveAt(s, s.x)[1] - 1, 'on the floor');
    assert.ok(s.ev.includes('lose'));
    // Over is over: a step changes nothing
    const was = still(s);
    rules.step(s, press, STEP);
    assert.equal(snap(s), was);
  }
  // The roof, holding the button the whole way
  const { s } = play(6, 60 * 30, () => hold);
  assert.ok(rules.over(s));
  assert.ok(s.y - HALF_H < caveAt(s, s.x)[0] + 1, 'on the roof');
  // A pillar: set just before one, in its way
  const t = rules.create(7);
  extend(t, 3000);
  const p = t.pillars[0];
  t.x = p.x - HALF_W - 1;
  t.y = p.down ? p.tip - 4 : p.tip + 4;
  t.vy = 0;
  let n = 0;
  while (!rules.over(t) && n++ < 30) rules.step(t, { ...NO_INPUT, action: p.down ? n % 2 === 0 : n % 3 !== 0 }, STEP);
  assert.ok(rules.over(t), 'into the pillar');
});

test('a gem is worth 100, and the distance a point every few pixels', () => {
  const s = rules.create(8);
  extend(s, 2000);
  const g = s.gems[0];
  // Flown straight at it, the craft held level on its line
  s.x = g.x - 30;
  s.y = g.y;
  const [roof, floor] = caveAt(s, s.x);
  assert.ok(s.y - HALF_H > roof && s.y + HALF_H < floor);
  const evs: string[] = [];
  for (let i = 0; i < 60 && s.gemCount === 0 && !rules.over(s); i++) {
    s.y = g.y;
    s.vy = 0;
    rules.step(s, NO_INPUT, STEP);
    evs.push(...s.ev);
  }
  assert.equal(s.gemCount, 1);
  assert.ok(evs.includes('score'));
  assert.equal(s.hud, 'Gems 1');
  assert.equal(rules.score(s), s.dist + GEM_POINTS);
  assert.equal(s.dist, Math.floor((s.x - CRAFT_X) / PER_POINT));
  assert.equal(s.pops.length, 1);
});

test('the test pilot passes the mark on average', () => {
  const scores: number[] = [];
  const report: string[] = [];
  for (let seed = 1; seed <= 8; seed++) {
    const { s, n } = play(seed, 60 * 150);
    scores.push(rules.score(s));
    report.push(`${seed}:${rules.score(s)}${rules.over(s) ? ' (hit)' : ''}@${(n / 60).toFixed(0)}s gems ${s.gemCount}`);
  }
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
  assert.ok(avg > 2500 && avg < 5500, `average ${avg}: ${report.join(' ')}`);
  assert.ok(scores.filter((x) => x >= MARK).length >= 7, report.join(' '));
});

test('the score only goes up; steps of any size keep it sane', () => {
  const s = rules.create(4);
  const keys = pilot();
  let last = 0;
  for (let i = 0; i < 60 * 30 && !rules.over(s); i++) {
    rules.step(s, keys(s), i % 3 === 0 ? 0.05 : i % 3 === 1 ? 0.021 : 0);
    assert.ok(rules.score(s) >= last);
    last = rules.score(s);
    // What's gone off the left is dropped
    assert.ok(s.roof.length < (W + 200) / COL);
  }
  assert.ok(last > 0);
  const u = rules.create(4);
  const was = snap(u);
  rules.step(u, press, 0);
  rules.step(u, press, -1);
  assert.equal(snap(u), was);
});
