/*
 * Sky Stack's rules (arcade-stack.ts): the same run from the same seed, the slab's slide and drop, the trim, the
 * perfect's snap and growth, the miss, the speed, the view's lift, bots that pass the mark and that don't, and the
 * drawing (arcade-stack-view.ts) in whole pixels.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NO_INPUT, STEP, cabinet, type ArcadeInput } from '../src/scripts/city3d/arcade';
import { draw } from '../src/scripts/city3d/arcade-stack-view';
import { END_DELAY, FLOOR_H, GROW, H, PERFECT, SPEED_MAX, START_DELAY, START_W, W, rules, screenY, speedAt, top, floorY, type State } from '../src/scripts/city3d/arcade-stack';

const PRESS: ArcadeInput = { ...NO_INPUT, action: true, pressed: true };
const MARK = cabinet('stack').mark;

/** Steps past the start's pause */
function ready(s: State) {
  while (s.t <= START_DELAY) rules.step(s, NO_INPUT, STEP);
}
/** A drop with the slab at `x` */
function dropAt(s: State, x: number) {
  s.slab.x = x;
  rules.step(s, PRESS, STEP);
}
const centre = (f: { x: number; w: number }) => f.x + f.w / 2;

/** Plays a run with `press` choosing each step's input, up to `secs` or the end; checks the score never falls */
function play(seed: number, press: (s: State, i: number) => boolean, secs = 300) {
  const s = rules.create(seed);
  let last = 0;
  for (let i = 0; i < secs / STEP && !rules.over(s); i++) {
    rules.step(s, press(s, i) ? PRESS : NO_INPUT, STEP);
    const now = rules.score(s);
    assert.ok(now >= last, 'the score never goes down');
    last = now;
  }
  return s;
}
/** Presses as the slab comes over the top floor, a few pixels out (by turns, from spot on to 6 off) */
const AIMS = [1, 4, 2, 6, 3, 5];
const good = (s: State) => Math.abs(centre(s.slab) - centre(top(s))) <= AIMS[s.floors.length % AIMS.length];

test('the field and the cabinet: portrait, the mark 15', () => {
  assert.equal(rules.w, 144);
  assert.equal(rules.h, 216);
  assert.equal(W, rules.w);
  assert.equal(H, rules.h);
  assert.equal(MARK, 15);
});

test('the same seed and presses play the same run; another seed, another sky', () => {
  const press = (_s: State, i: number) => i % 41 === 40 || i % 97 === 50;
  const a = play(7, press, 30);
  const b = play(7, press, 30);
  assert.equal(JSON.stringify(a), JSON.stringify(b));
  assert.ok(a.stacked > 0);
  const c = rules.create(8);
  assert.notDeepEqual(c.stars, rules.create(7).stars);
});

test('with no press the slab slides side to side for ever, inside the field, and the run never ends', () => {
  const s = rules.create(3);
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < 120 / STEP; i++) {
    rules.step(s, NO_INPUT, STEP);
    lo = Math.min(lo, s.slab.x);
    hi = Math.max(hi, s.slab.x + s.slab.w);
  }
  assert.ok(!rules.over(s));
  assert.equal(s.floors.length, 1);
  assert.equal(rules.score(s), 0);
  assert.ok(lo >= 0 && hi <= W, 'it stays in the field');
  assert.ok(lo < 6 && hi > W - 6, 'it goes from side to side');
});

test('odd steps: none or negative do nothing; a long one is held to 0.05', () => {
  const s = rules.create(4);
  const was = JSON.stringify(s);
  rules.step(s, PRESS, 0);
  rules.step(s, PRESS, -1);
  assert.equal(JSON.stringify(s), was);
  rules.step(s, NO_INPUT, 1);
  assert.ok(Math.abs(s.t - 0.05) < 1e-9);
});

test('the press that starts the game does not drop; after it, a press drops exactly one floor', () => {
  const s = rules.create(5);
  rules.step(s, PRESS, STEP);
  assert.equal(s.floors.length, 1);
  ready(s);
  const t = top(s);
  dropAt(s, t.x + 7);
  assert.equal(s.floors.length, 2);
  assert.equal(s.stacked, 1);
  // Held, not pressed again: no more
  for (let i = 0; i < 200; i++) rules.step(s, { ...NO_INPUT, action: true }, STEP);
  assert.equal(s.floors.length, 2);
});

test('the overhang is cut exactly, on either side, and falls away', () => {
  const s = rules.create(6);
  ready(s);
  const b = { ...top(s) };
  dropAt(s, b.x + 10);
  assert.deepEqual([top(s).x, top(s).w], [b.x + 10, b.w - 10]);
  assert.equal(s.cuts.length, 1);
  assert.deepEqual([Math.round(s.cuts[0].x), s.cuts[0].w], [b.x + b.w, 10]);
  assert.equal(s.perfects, 0);
  // The next slab is the new top's width; overhanging on the left this time
  const b2 = { ...top(s) };
  assert.equal(s.slab.w, b2.w);
  dropAt(s, b2.x - 6);
  assert.deepEqual([top(s).x, top(s).w], [b2.x, b2.w - 6]);
  const left = s.cuts[s.cuts.length - 1];
  assert.deepEqual([Math.round(left.x), left.w], [b2.x - 6, 6]);
  // The cut-offs fall, and are gone once out of sight
  const y0 = left.y;
  for (let i = 0; i < 30; i++) rules.step(s, NO_INPUT, STEP);
  assert.ok(left.y < y0);
  for (let i = 0; i < 300; i++) rules.step(s, NO_INPUT, STEP);
  assert.equal(s.cuts.length, 0);
  assert.equal(rules.score(s), 2);
});

test('a perfect snaps onto the floor below, and a run of them grows the slab back, never past its start', () => {
  const s = rules.create(9);
  ready(s);
  // Narrowed first
  dropAt(s, top(s).x + 12);
  assert.equal(top(s).w, START_W - 12);
  // A perfect: off by PERFECT, snapped exactly, nothing cut
  let b = { ...top(s) };
  const cuts = s.cuts.length;
  dropAt(s, b.x + PERFECT);
  assert.deepEqual([top(s).x, top(s).w], [b.x, b.w]);
  assert.equal(s.cuts.length, cuts);
  assert.equal(s.perfects, 1);
  assert.equal(s.flash > 0, true);
  // The first of a run gives nothing back
  assert.equal(s.slab.w, b.w);
  // The second does: the next slab wider, and its own perfect lands centred, whole
  dropAt(s, top(s).x - PERFECT);
  assert.equal(s.combo, 2);
  assert.equal(s.slab.w, b.w + GROW);
  b = { ...top(s) };
  dropAt(s, b.x - GROW / 2 + 1);
  assert.equal(top(s).w, b.w + GROW);
  assert.equal(centre(top(s)), centre(b));
  // On and on: up to the start's width, no further
  for (let i = 0; i < 6; i++) dropAt(s, Math.round(centre(top(s)) - s.slab.w / 2));
  assert.equal(top(s).w, START_W);
  assert.equal(s.slab.w, START_W);
  assert.equal(s.perfects, 9);
  assert.equal(s.bestCombo, 9);
  // Score: a floor each, one more a perfect
  assert.equal(rules.score(s), s.stacked + s.perfects);
  // Just past perfect is a trim, and the run of perfects ends
  dropAt(s, top(s).x + PERFECT + 1);
  assert.equal(s.combo, 0);
  assert.equal(top(s).w, START_W - PERFECT - 1);
});

test('a miss loses the run: the slab falls, no more drops, over once it has', () => {
  const s = rules.create(10);
  ready(s);
  dropAt(s, top(s).x + 5);
  const score = rules.score(s);
  const b = top(s);
  dropAt(s, b.x + b.w);
  assert.ok(s.lost);
  assert.equal(s.floors.length, 2);
  assert.equal(rules.score(s), score);
  assert.equal(s.cuts.length, 2);
  assert.ok(!rules.over(s));
  for (let i = 0; i < 10; i++) rules.step(s, PRESS, STEP);
  assert.equal(s.floors.length, 2);
  for (let t = 0; t <= END_DELAY; t += STEP) rules.step(s, NO_INPUT, STEP);
  assert.ok(rules.over(s));
  assert.equal(rules.score(s), score);
  // A miss off the left side, too
  const l = rules.create(11);
  ready(l);
  dropAt(l, top(l).x - l.slab.w);
  assert.ok(l.lost);
});

test('the slide speeds up as the tower grows, to a cap', () => {
  assert.ok(speedAt(10) > speedAt(0));
  assert.ok(speedAt(20) > speedAt(10));
  assert.equal(speedAt(1000), SPEED_MAX);
  const s = rules.create(12);
  ready(s);
  const v0 = s.speed;
  for (let i = 0; i < 10; i++) dropAt(s, top(s).x);
  assert.ok(s.speed > v0);
  // And the slab really moves faster
  const x0 = s.slab.x;
  rules.step(s, NO_INPUT, STEP);
  assert.ok(Math.abs(s.slab.x - x0) > v0 * STEP);
});

test('the view lifts after the top: the slab stays on screen as the tower grows', () => {
  const s = rules.create(13);
  ready(s);
  for (let i = 0; i < 40; i++) {
    dropAt(s, top(s).x);
    for (let k = 0; k < 60; k++) rules.step(s, NO_INPUT, STEP);
    const y = screenY(s.cam, floorY(s.floors.length + 1));
    assert.ok(y >= 0 && y + FLOOR_H <= H, `the slab on screen at ${s.floors.length} floors`);
  }
  assert.ok(s.cam > 0);
  // The tone cycles floor by floor
  assert.deepEqual(
    s.floors.slice(1, 7).map((f) => f.tone),
    [0, 1, 2, 3, 4, 0]
  );
});

test('the sky: stars and a blimp that comes by now and then, in the field', () => {
  const s = rules.create(14);
  assert.ok(s.stars.every((st) => st.x >= 0 && st.x < W && st.y >= 0 && st.y < H));
  let seen = 0;
  for (let i = 0; i < 60 / STEP; i++) {
    rules.step(s, NO_INPUT, STEP);
    if (!s.blimp.away) seen++;
  }
  assert.ok(seen > 0, 'the blimp came by');
});

test('a player who drops over the top floor passes the mark, seed after seed', () => {
  for (const seed of [1, 2, 3, 42, 777, 2026]) {
    const s = play(seed, good, 120);
    assert.ok(rules.score(s) > MARK, `seed ${seed}: ${rules.score(s)}`);
    assert.ok(s.stacked >= 20);
  }
});

test('a careless player pressing on a beat loses the run', () => {
  for (const seed of [1, 2, 3, 42]) {
    for (const every of [31, 47, 60]) {
      const s = play(seed, (_s, i) => i % every === every - 1, 600);
      assert.ok(rules.over(s), `seed ${seed}, every ${every} steps`);
      assert.ok(s.lost);
    }
  }
});

test('the drawing: whole pixels, rectangles only, no words', () => {
  const rects: number[][] = [];
  const calls: string[] = [];
  const c = new Proxy(
    { fillStyle: '', imageSmoothingEnabled: true, fillRect: (...a: number[]) => rects.push(a) },
    {
      get: (o, k) => (k in o ? o[k as keyof typeof o] : (calls.push(String(k)), () => {})),
      set: (o, k, v) => {
        (o as Record<string, unknown>)[k as string] = v;
        return true;
      },
    }
  ) as unknown as CanvasRenderingContext2D;
  // A run with a bit of everything: floors, a perfect's flash, cut-offs falling, the blimp over
  const s = rules.create(21);
  ready(s);
  for (let i = 0; i < 25; i++) dropAt(s, top(s).x + (i % 3 === 0 ? 5 : 0));
  s.blimp = { x: 60.4, y: 30, dir: -1, away: false, wait: 0 };
  for (let i = 0; i < 4; i++) rules.step(s, NO_INPUT, STEP);
  for (const t of [0, 0.7, 3.1]) draw(c, s, t);
  assert.ok(rects.length > 300);
  assert.ok(rects.every((r) => r.every(Number.isInteger)), 'every rectangle on whole pixels');
  assert.ok(rects.every((r) => r[2] > 0 && r[3] > 0));
  assert.deepEqual(calls, []);
});
