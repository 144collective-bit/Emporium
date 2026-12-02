/*
 * The Dance Floor's rules (arcade-dance.ts): the same song from the same seed, a chart that's fair to play, the beat's
 * clock, the judge's windows to their edges, a press on its key's rising edge only, the combo and its multiplier, the
 * life bar, players that pass the mark and that don't, and the drawing (arcade-dance-view.ts): transparent, whole
 * pixels, rectangles only.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NO_INPUT, STEP, arcadeRng, cabinet, type ArcadeInput } from '../src/scripts/city3d/arcade';
import { draw } from '../src/scripts/city3d/arcade-dance-view';
import {
  CLEAR_BONUS,
  COMBO_STEP,
  DRAIN,
  END_DELAY,
  FULL_BONUS,
  H,
  MAX_DT,
  MIN_GAP,
  MULT_MAX,
  POINTS,
  REFILL,
  ROW_GAP,
  SECTIONS,
  SONG_TIME,
  STRAY,
  W,
  WINDOWS,
  chart,
  judge,
  multiplier,
  rules,
  tempoAt,
  timeOfBeat,
  type Lane,
  type Note,
  type State,
} from '../src/scripts/city3d/arcade-dance';

const MARK = cabinet('dance').mark;
const SEEDS = [1, 2, 3, 42, 777, 2026];

/** The input with lanes' keys held */
function keys(...lanes: Lane[]): ArcadeInput {
  const k = [0, 1, 2, 3].map((l) => lanes.includes(l as Lane));
  return { ...NO_INPUT, left: k[0], down: k[1], up: k[2], right: k[3] };
}
/** Steps with `during` held to just short of `t`, then one step landing on `t` with `input` */
function stepTo(s: State, t: number, input: ArcadeInput = NO_INPUT, during: ArcadeInput = NO_INPUT) {
  while (t - s.t > MAX_DT) rules.step(s, during, MAX_DT * 0.8);
  rules.step(s, input, t - s.t);
}
/** Presses the row of arrows due with `n` (but `skip`) on time, and lets go */
function hitRow(s: State, n: Note, skip?: Note) {
  const row = s.notes.filter((x) => x.t === n.t && !x.judge && x !== skip);
  stepTo(s, n.t, keys(...row.map((x) => x.lane)));
  rules.step(s, NO_INPUT, STEP);
}
/**
 * Plays a run: each arrow pressed `off(i)` seconds from its time (null: not pressed), the key down for the one step
 * whose end is nearest; checks the score never falls. Returns the state at the end (or after `secs`)
 */
function play(seed: number, off: (n: Note, i: number) => number | null, secs = 200) {
  const s = rules.create(seed);
  const at = s.notes.map((n, i) => {
    const o = off(n, i);
    return o === null ? null : n.t + o;
  });
  let last = 0;
  for (let i = 0; i < secs / STEP && !rules.over(s); i++) {
    const t1 = s.t + STEP;
    const down: Lane[] = [];
    s.notes.forEach((n, k) => {
      const a = at[k];
      if (a !== null && Math.abs(a - t1) <= STEP / 2 + 1e-12) down.push(n.lane);
    });
    rules.step(s, keys(...down), STEP);
    const now = rules.score(s);
    assert.ok(now >= last, 'the score never goes down');
    last = now;
  }
  return s;
}

test('the strip and the floor game: tall, the mark 20000', () => {
  assert.equal(rules.w, 120);
  assert.equal(rules.h, 200);
  assert.equal(W, rules.w);
  assert.equal(H, rules.h);
  assert.equal(MARK, 20000);
});

test('the same seed plays the same song and the same run; another seed, another chart', () => {
  assert.deepEqual(chart(5), chart(5));
  assert.notDeepEqual(chart(5), chart(6));
  const sloppy = (_n: Note, i: number) => (i % 7 === 3 ? null : ((i * 37) % 23) / 100 - 0.11);
  const a = play(9, sloppy);
  const b = play(9, sloppy);
  assert.equal(JSON.stringify(a), JSON.stringify(b));
  assert.ok(a.counts.perfect > 0 && a.counts.miss > 0);
});

test('the song: about ninety seconds, 120 bpm rising to 140; the beat its clock', () => {
  assert.ok(SONG_TIME > 80 && SONG_TIME < 100, `${SONG_TIME}`);
  assert.equal(SECTIONS[0].bpm, 120);
  assert.equal(SECTIONS[SECTIONS.length - 1].bpm, 140);
  for (let i = 1; i < SECTIONS.length; i++) assert.ok(SECTIONS[i].bpm >= SECTIONS[i - 1].bpm);
  assert.deepEqual(tempoAt(0), { beat: 0, bpm: 120, section: 0 });
  assert.equal(tempoAt(1).beat, 2);
  assert.equal(tempoAt(SONG_TIME - 0.01).bpm, 140);
  for (const b of [0, 3, 8, 17.5, 40, 100, 150, 200]) assert.ok(Math.abs(tempoAt(timeOfBeat(b)).beat - b) < 1e-9);
  // The state keeps them for the frame's lights
  const s = rules.create(1);
  stepTo(s, 30);
  assert.ok(Math.abs(s.beat - tempoAt(30).beat) < 1e-9);
  assert.equal(s.bpm, tempoAt(30).bpm);
  assert.ok(s.bpm > 120);
});

test('the chart is fair: in time order, on the beat grid, lanes kept apart, never more than two at once', () => {
  for (const seed of [...SEEDS, 11, 12, 13, 14, 15]) {
    const notes = chart(seed);
    assert.ok(notes.length > 150 && notes.length < 320, `seed ${seed}: ${notes.length} arrows`);
    // The count-in is clear: the first arrow climbs the whole strip
    assert.ok(notes[0].t >= (H - 24) / 110);
    const last = [-Infinity, -Infinity, -Infinity, -Infinity];
    let rowT = -Infinity;
    let inRow = 0;
    for (let i = 0; i < notes.length; i++) {
      const n = notes[i];
      assert.ok(n.lane >= 0 && n.lane <= 3);
      assert.equal(n.judge, null);
      if (i) assert.ok(n.t >= notes[i - 1].t, 'in time order');
      assert.ok(Math.abs(n.beat * 2 - Math.round(n.beat * 2)) < 1e-9, 'on a beat or half beat');
      assert.ok(Math.abs(timeOfBeat(n.beat) - n.t) < 1e-9);
      assert.ok(n.t - last[n.lane] >= MIN_GAP - 1e-9, `seed ${seed}: lane ${n.lane} at ${n.t}`);
      last[n.lane] = n.t;
      if (n.t === rowT) inRow++;
      else {
        assert.ok(n.t - rowT >= ROW_GAP - 1e-9, 'rows apart');
        rowT = n.t;
        inRow = 1;
      }
      assert.ok(inRow <= 2, 'at most two at once');
    }
    // A press's whole window never reaches two arrows in a lane
    assert.ok(MIN_GAP > 2 * WINDOWS.good);
    // Some pairs, and the later parts busier than the first
    assert.ok(notes.some((n, i) => i && notes[i - 1].t === n.t));
    const per = (k: number) => notes.filter((n) => tempoAt(n.t).section === k).length / SECTIONS[k].beats;
    assert.ok(per(SECTIONS.length - 1) > per(1));
  }
});

test('the judge: each window exact at its edges', () => {
  for (const sign of [1, -1]) {
    assert.equal(judge(0), 'perfect');
    assert.equal(judge(sign * WINDOWS.perfect), 'perfect');
    assert.equal(judge(sign * (WINDOWS.perfect + 1e-6)), 'great');
    assert.equal(judge(sign * WINDOWS.great), 'great');
    assert.equal(judge(sign * (WINDOWS.great + 1e-6)), 'good');
    assert.equal(judge(sign * WINDOWS.good), 'good');
    assert.equal(judge(sign * (WINDOWS.good + 1e-6)), null);
  }
});

test('in a run, a press is judged by its time against the arrow, to the windows edges, early and late', () => {
  const cases: [number, string | null][] = [
    [0, 'perfect'],
    [WINDOWS.perfect, 'perfect'],
    [WINDOWS.perfect + 1e-6, 'great'],
    [WINDOWS.great, 'great'],
    [WINDOWS.great + 1e-6, 'good'],
    [WINDOWS.good, 'good'],
    [WINDOWS.good + 1e-6, null],
  ];
  for (const [d, want] of cases)
    for (const sign of [-1, 1]) {
      const s = rules.create(4);
      const n = s.notes[0];
      assert.notEqual(s.notes[1].t, n.t, 'the first arrow alone');
      stepTo(s, n.t + sign * d, keys(n.lane));
      if (want) {
        assert.equal(n.judge, want, `${sign * d}`);
        assert.equal(s.counts[want as 'perfect'], 1);
        assert.deepEqual(s.lastStep, { lane: n.lane, judge: want, at: s.t });
        assert.ok(Math.abs(n.at - (n.t + sign * d)) < 1e-9);
      } else {
        // Too far off: a stray (a sliver of life), and the arrow, once past, a miss
        assert.equal(n.judge === null || n.judge === 'miss', true, `${sign * d}`);
        assert.ok(Math.abs(s.life - (1 - STRAY - (n.judge === 'miss' ? DRAIN : 0))) < 1e-9);
        stepTo(s, n.t + 0.3);
        assert.equal(n.judge, 'miss');
      }
    }
});

test('a press is the key going down: holding it presses once, and a key held from the start is no press', () => {
  const s = rules.create(6);
  const n = s.notes[0];
  // Held from the very start, right through the arrow: nothing pressed, so it's missed
  for (let t = 0; t < n.t + 0.3; t += STEP) rules.step(s, keys(0, 1, 2, 3), STEP);
  assert.equal(n.judge, 'miss');
  assert.ok(Math.abs(s.life - (1 - DRAIN * s.counts.miss)) < 1e-9);
  // A fresh run: pressed on the arrow, then held over the next arrows in that lane: only the first is hit
  const r = rules.create(6);
  const m = r.notes[0];
  stepTo(r, m.t, keys(m.lane));
  assert.equal(m.judge, 'perfect');
  const later = r.notes.filter((x) => x.lane === m.lane && x !== m).slice(0, 2);
  stepTo(r, later[1].t + 0.2, keys(m.lane), keys(m.lane));
  assert.equal(r.ended, null);
  for (const x of later) assert.equal(x.judge, 'miss');
  assert.equal(r.counts.perfect, 1);
  // Let go and press again: a press
  rules.step(r, NO_INPUT, STEP);
  const next = r.notes.find((x) => x.lane === m.lane && !x.judge)!;
  stepTo(r, next.t, keys(m.lane));
  assert.equal(next.judge, 'perfect');
});

test('a press with no arrow near costs a sliver of life and nothing else; mashing loses the run', () => {
  const s = rules.create(7);
  stepTo(s, 0.5);
  rules.step(s, keys(0), STEP);
  assert.ok(Math.abs(s.life - (1 - STRAY)) < 1e-12);
  assert.equal(rules.score(s), 0);
  assert.equal(s.lastStep, null);
  // Every key down and up as fast as the steps go
  const m = rules.create(7);
  for (let i = 0; i < 30 / STEP && !m.ended; i++) rules.step(m, i % 2 ? NO_INPUT : keys(0, 1, 2, 3), STEP);
  assert.equal(m.ended, 'life');
  assert.ok(m.t < 30);
});

test('odd steps: none or negative do nothing; a long one is held to the longest', () => {
  const s = rules.create(8);
  const was = JSON.stringify(s);
  rules.step(s, keys(0), 0);
  rules.step(s, keys(0), -1);
  rules.step(s, keys(0), NaN);
  assert.equal(JSON.stringify(s), was);
  rules.step(s, NO_INPUT, 1);
  assert.ok(Math.abs(s.t - MAX_DT) < 1e-12);
  // Steps of any size up to the longest, pressed on the arrows' times exactly, play the same perfect run
  const a = play(8, () => 0);
  const b = rules.create(8);
  const rng = arcadeRng(99);
  while (!rules.over(b)) {
    const n = b.notes[b.next];
    const dt = MAX_DT * (0.2 + rng() * 0.8);
    if (n && !n.judge && n.t <= b.t + dt) hitRow(b, n);
    else rules.step(b, NO_INPUT, dt);
  }
  assert.equal(b.counts.perfect, b.notes.length);
  assert.equal(rules.score(b), rules.score(a));
});

test('the combo: hits in a row raise the multiplier every ten, to a cap; a miss resets it', () => {
  assert.equal(multiplier(0), 1);
  assert.equal(multiplier(COMBO_STEP - 1), 1);
  assert.equal(multiplier(COMBO_STEP), 2);
  assert.equal(multiplier(COMBO_STEP * 2), 3);
  assert.equal(multiplier(1000), MULT_MAX);
  // Hits on time, the 26th arrow let past, then on again
  const r = rules.create(10);
  const skip = r.notes[25];
  for (const n of r.notes.slice(0, 40)) if (!n.judge && n !== skip) hitRow(r, n, skip);
  assert.equal(skip.judge, 'miss');
  assert.ok(r.bestCombo >= 24, `${r.bestCombo}`);
  const after = r.notes.filter((x) => x.judge && x.judge !== 'miss' && x.at > skip.at).length;
  assert.ok(after > 0);
  assert.equal(r.combo, after, 'counted again from the miss');
  assert.ok(r.combo < r.bestCombo);
  assert.equal(r.counts.miss, 1);
  // Points: a judge's worth times the multiplier the combo's reached
  const p = rules.create(11);
  for (let i = 0; i < COMBO_STEP + 1; i++) hitRow(p, p.notes[p.next]);
  assert.ok(p.combo > COMBO_STEP);
  let want = 0;
  for (let c = 1; c <= p.counts.perfect; c++) want += POINTS.perfect * multiplier(c);
  assert.equal(rules.score(p), want);
});

test('a perfect player passes the mark, full combo, and finishes the song', () => {
  for (const seed of SEEDS) {
    const s = play(seed, () => 0);
    assert.ok(rules.over(s));
    assert.equal(s.ended, 'song');
    assert.equal(s.counts.perfect, s.notes.length);
    assert.equal(s.counts.miss, 0);
    assert.equal(s.bestCombo, s.notes.length);
    assert.ok(s.t >= SONG_TIME && s.t < SONG_TIME + 5);
    assert.ok(rules.score(s) > MARK * 2, `seed ${seed}: ${rules.score(s)}`);
    // The bonuses: the song cleared, and with no miss
    let hits = 0;
    for (let c = 1; c <= s.notes.length; c++) hits += POINTS.perfect * multiplier(c);
    assert.equal(rules.score(s), hits + CLEAR_BONUS + FULL_BONUS);
  }
});

test('a good player, off by up to 80 ms, passes the mark; a sloppy one off by up to 140 ms mostly does not', () => {
  let sloppyPassed = 0;
  for (const seed of SEEDS) {
    const rng = arcadeRng(seed + 1000);
    const offs = chart(seed).map(() => (rng() * 2 - 1) * 0.08);
    const s = play(seed, (_n, i) => offs[i]);
    assert.equal(s.ended, 'song');
    assert.ok(rules.score(s) > MARK, `seed ${seed}: ${rules.score(s)}`);
    const r2 = arcadeRng(seed + 2000);
    const slop = chart(seed).map(() => (r2() * 2 - 1) * 0.14);
    const t = play(seed, (_n, i) => (i % 9 === 4 ? null : slop[i]));
    if (rules.score(t) > MARK) sloppyPassed++;
  }
  assert.ok(sloppyPassed <= 2, `${sloppyPassed}`);
});

test('pressing nothing: every arrow a miss, the life bar empties, and the run ends before the song does', () => {
  for (const seed of SEEDS) {
    const s = play(seed, () => null);
    assert.ok(rules.over(s));
    assert.equal(s.ended, 'life');
    assert.equal(s.life, 0);
    assert.equal(rules.score(s), 0);
    assert.ok(s.counts.miss >= Math.ceil(1 / DRAIN) && s.counts.miss <= Math.ceil(1 / DRAIN) + 1, `${s.counts.miss}`);
    assert.equal(s.combo, 0);
    assert.deepEqual(s.lastStep && { lane: s.lastStep.lane, judge: s.lastStep.judge }, { lane: s.notes[s.counts.miss - 1].lane, judge: 'miss' });
    assert.ok(s.t < SONG_TIME / 2, `${s.t}`);
  }
});

test('the end: over a moment after, no more presses, the score fixed', () => {
  const s = rules.create(12);
  while (!s.ended) rules.step(s, NO_INPUT, STEP);
  assert.equal(s.ended, 'life');
  assert.ok(!rules.over(s));
  const score = rules.score(s);
  const life = s.life;
  for (let t = 0; t <= END_DELAY + STEP; t += STEP) rules.step(s, keys(0, 1, 2, 3), STEP);
  for (let i = 0; i < 60; i++) rules.step(s, i % 2 ? keys(1) : NO_INPUT, STEP);
  assert.ok(rules.over(s));
  assert.equal(rules.score(s), score);
  assert.equal(s.life, life);
});

test('life: a hit gives a little back, never past full', () => {
  const s = rules.create(13);
  const notes = s.notes.slice(0, 6);
  // Miss the first, then hit the rest
  stepTo(s, notes[2].t - 0.2);
  const missed = s.counts.miss;
  assert.ok(missed >= 1);
  const low = s.life;
  assert.ok(Math.abs(low - (1 - missed * DRAIN)) < 1e-9);
  for (const n of notes) if (!n.judge) hitRow(s, n);
  assert.ok(s.life > low);
  assert.ok(Math.abs(s.life - (low + s.counts.perfect * REFILL.perfect)) < 1e-9);
  const full = play(13, () => 0);
  assert.equal(full.life, 1);
});

test('the drawing: transparent first, whole pixels, rectangles only, no words', () => {
  const rects: number[][] = [];
  const clears: number[][] = [];
  const calls: string[] = [];
  const c = new Proxy(
    { fillStyle: '', imageSmoothingEnabled: true, fillRect: (...a: number[]) => rects.push(a), clearRect: (...a: number[]) => (clears.push(a), rects.push([-1])) },
    {
      get: (o, k) => (k in o ? o[k as keyof typeof o] : (calls.push(String(k)), () => {})),
      set: (o, k, v) => {
        (o as Record<string, unknown>)[k as string] = v;
        return true;
      },
    }
  ) as unknown as CanvasRenderingContext2D;
  // A run with a bit of everything: arrows climbing, hits bursting, a miss sliding past, the life bar part down
  const s = rules.create(21);
  let k = 0;
  for (const n of s.notes.slice(0, 30)) {
    if (n.judge) continue;
    stepTo(s, n.t - 0.1);
    if (k++ % 5 === 2) continue;
    stepTo(s, n.t + ((k % 3) - 1) * 0.06, keys(n.lane));
  }
  rules.step(s, NO_INPUT, STEP);
  for (const t of [0, 0.7, 3.1]) {
    rects.length = 0;
    clears.length = 0;
    draw(c, s, t);
    assert.deepEqual(rects[0], [-1], 'cleared first');
    assert.deepEqual(clears, [[0, 0, W, H]]);
    const fills = rects.slice(1);
    assert.ok(fills.length > 200, `${fills.length}`);
    assert.ok(fills.every((r) => r.every(Number.isInteger)), 'every rectangle on whole pixels');
    assert.ok(fills.every((r) => r[2] > 0 && r[3] > 0));
  }
  // At the start and at the end too
  draw(c, rules.create(22), 0);
  const e = rules.create(23);
  while (!rules.over(e)) rules.step(e, NO_INPUT, STEP);
  draw(c, e, 5);
  assert.ok(rects.every((r) => r.every(Number.isInteger)));
  assert.deepEqual(calls, []);
});
