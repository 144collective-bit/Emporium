// Beat Lanes' rules (arcade-beat.ts): a fair chart, a good player past the mark and the gold, holds held and let go, a still player out
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NO_INPUT, STEP, TIERS, cabinet, type ArcadeInput } from '../src/scripts/city3d/arcade';
import { draw } from '../src/scripts/city3d/arcade-beat-view';
import { HOLD_TICK, beatChart, rules, type State } from '../src/scripts/city3d/arcade-beat';
import { MIN_GAP, SONG_TIME } from '../src/scripts/city3d/arcade-dance';

const SEEDS = [1, 2, 3, 42, 777, 2026];
const keys = (l: boolean[]): ArcadeInput => ({ ...NO_INPUT, left: l[0], action: l[1], right: l[2] });

/** Plays a run: each note pressed `off` from its time (null skipped), a hold held to its end unless `letGo` */
function play(seed: number, off: (i: number) => number | null, letGo = false): State {
  const s = rules.create(seed);
  const at = s.notes.map((n, i) => {
    const o = off(i);
    return o === null ? null : n.t + o;
  });
  let last = 0;
  for (let i = 0; i < 400 / STEP && !rules.over(s); i++) {
    const t1 = s.t + STEP;
    const down = [false, false, false];
    s.notes.forEach((n, k) => {
      const a = at[k];
      if (a !== null && Math.abs(a - t1) <= STEP / 2 + 1e-12) down[n.lane] = true;
      if (n.hold === 'on' && !letGo && t1 < n.t + n.len + STEP) down[n.lane] = true;
    });
    rules.step(s, keys(down), STEP);
    assert.ok(rules.score(s) >= last, 'the score never goes down');
    last = rules.score(s);
  }
  assert.ok(rules.over(s));
  return s;
}

test('the chart: the same from the same seed, in time order, a lane never crowded, never three at once, holds in it', () => {
  for (const seed of SEEDS) {
    const a = beatChart(seed);
    assert.deepEqual(a, beatChart(seed));
    assert.ok(a.length > 80);
    assert.ok(a.some((n) => n.len > 0), 'some holds');
    for (let k = 1; k < a.length; k++) assert.ok(a[k].t >= a[k - 1].t);
    for (const lane of [0, 1, 2]) {
      const l = a.filter((n) => n.lane === lane);
      for (let k = 1; k < l.length; k++) assert.ok(l[k].t >= l[k - 1].t + l[k - 1].len + MIN_GAP - 1e-9, 'a lane free after its note');
    }
    for (const n of a) assert.ok(a.filter((o) => o.t === n.t).length <= 2);
    assert.ok(a[a.length - 1].t < SONG_TIME + 1);
  }
});

test('a good player passes the mark and the gold; a hold let go gives no ticks; a still player runs out', () => {
  const mark = cabinet('beat').mark;
  for (const seed of SEEDS) {
    const s = play(seed, () => 0);
    assert.equal(s.misses, 0);
    assert.ok(s.notes.filter((n) => n.len > 0).every((n) => n.hold === 'done'));
    assert.ok(rules.score(s) >= TIERS.beat[2], `${seed}: ${rules.score(s)} past the gold`);
    const loose = play(seed, () => 0, true);
    assert.ok(loose.notes.filter((n) => n.len > 0).every((n) => n.hold === 'lost'));
    assert.ok(rules.score(loose) < rules.score(s) - HOLD_TICK);
    // (a sloppy player, a third missed and the rest a little late: past bronze, not gold)
    const sloppy = play(seed, (i) => (i % 3 === 0 ? null : 0.06));
    assert.ok(rules.score(sloppy) < TIERS.beat[2]);
    const still = play(seed, () => null);
    assert.ok(still.life === 0 && rules.score(still) === 0 && rules.score(still) < mark);
  }
});

test('the drawing paints the screen without throwing', () => {
  let calls = 0;
  const c = new Proxy({}, { get: (_, k) => (typeof k === 'string' && k.startsWith('create') ? () => ({ addColorStop() {} }) : () => void calls++), set: () => true }) as unknown as CanvasRenderingContext2D;
  const s = rules.create(5);
  for (let k = 0; k < 600; k++) rules.step(s, NO_INPUT, STEP), draw(c, s, k * STEP);
  assert.ok(calls > 0);
});
