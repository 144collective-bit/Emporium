// Orbit's rules (arcade-orbit.ts): the needle meets every mark on its beat, a fair chart, a good player past the gold, a still one out
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NO_INPUT, STEP, TIERS, type ArcadeInput } from '../src/scripts/city3d/arcade';
import { draw } from '../src/scripts/city3d/arcade-orbit-view';
import { angleAt, needle, orbitChart, rules, type State } from '../src/scripts/city3d/arcade-orbit';
import { tempoAt } from '../src/scripts/city3d/arcade-dance';

const SEEDS = [1, 2, 3, 42, 777, 2026];

function play(seed: number, off: (i: number) => number | null): State {
  const s = rules.create(seed);
  const at = s.marks.map((m, i) => {
    const o = off(i);
    return o === null ? null : m.t + o;
  });
  let last = 0;
  for (let i = 0; i < 400 / STEP && !rules.over(s); i++) {
    const t1 = s.t + STEP;
    const inp: ArcadeInput = { ...NO_INPUT };
    s.marks.forEach((m, k) => {
      const a = at[k];
      if (a !== null && Math.abs(a - t1) <= STEP / 2 + 1e-12) {
        if (m.kind === 'tap') inp.action = true;
        else inp.right = true;
      }
    });
    rules.step(s, inp, STEP);
    assert.ok(rules.score(s) >= last);
    last = rules.score(s);
  }
  assert.ok(rules.over(s));
  return s;
}

test('the chart: the same from the same seed, flips at least two beats apart, each mark where the needle is on its beat', () => {
  for (const seed of SEEDS) {
    const c = orbitChart(seed);
    assert.deepEqual(c, orbitChart(seed));
    assert.ok(c.marks.length > 60 && c.flips.length > 4);
    for (let k = 1; k < c.flips.length; k++) assert.ok(c.flips[k] - c.flips[k - 1] >= 2);
    for (const m of c.marks) {
      assert.ok(Math.abs(angleAt(m.beat, c.flips) - m.a) < 1e-9);
      if (m.kind === 'flip') assert.equal(m.beat % 1, 0, 'a flip on the beat');
    }
  }
  // (the needle: a lap a bar, back the other way after a flip)
  assert.ok(Math.abs(angleAt(4, []) - Math.PI * 2) < 1e-9);
  assert.ok(Math.abs(angleAt(3, [2]) - Math.PI / 2) < 1e-9);
});

test('a good player passes the gold, the needle following; a sloppy one doesn\'t; a still one runs out', () => {
  for (const seed of SEEDS) {
    const s = play(seed, () => 0);
    assert.equal(s.misses, 0);
    assert.ok(rules.score(s) >= TIERS.orbit[2], `${seed}: ${rules.score(s)}`);
    assert.ok(Math.abs(needle(s) - angleAt(tempoAt(s.t).beat, s.flips)) < 1e-9);
    const sloppy = play(seed, (i) => (i % 3 === 0 ? null : 0.06));
    assert.ok(rules.score(sloppy) < TIERS.orbit[2]);
    const still = play(seed, () => null);
    assert.ok(still.life === 0 && rules.score(still) === 0);
  }
});

test('the drawing paints the screen without throwing', () => {
  let calls = 0;
  const c = new Proxy({}, { get: (_, k) => (typeof k === 'string' && k.startsWith('create') ? () => ({ addColorStop() {} }) : () => void calls++), set: () => true }) as unknown as CanvasRenderingContext2D;
  const s = rules.create(5);
  for (let k = 0; k < 600; k++) rules.step(s, NO_INPUT, STEP), draw(c, s, k * STEP);
  assert.ok(calls > 0);
});
