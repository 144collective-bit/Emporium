// The films (film.ts, films.ts; docs/film-plan.md): a camera path passes through its keys and carries its speed through
// them; the city's clock runs at each shot's speed; cards and fades come and go inside their shots; and every film is
// sound: its shots in order, its cards short, and its camera inside the wall and over the ground all the way through.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blackAt, cameraAt, cardsAt, cityClock, easeK, filmLength, filmProblems, frameCount, shotAt, CARD_FADE, type Film } from '../src/scripts/city3d/film';
import { FILMS, filmById } from '../src/scripts/city3d/films';
import { WALL_INNER } from '../src/scripts/city3d/wall';
import { heightAt } from '../src/scripts/city3d/terrain';

const TEST: Film = {
  id: 'test',
  name: 'Test',
  night: false,
  bars: true,
  fov: 40,
  shots: [
    {
      id: 'a',
      name: 'A',
      dur: 4,
      keys: [
        { at: 0, pos: [0, 10, 0], target: [10, 0, 0] },
        { at: 1, pos: [10, 12, 0], target: [20, 0, 0], fov: 30 },
        { at: 4, pos: [40, 10, 5], target: [50, 0, 5] },
      ],
      cards: [{ kind: 'title', text: 'Hello', from: 1, to: 3 }],
      fadeIn: 1,
    },
    { id: 'b', name: 'B', dur: 2, speed: 0.25, fadeOut: 0.5, shake: 0.1, keys: [{ at: 0, pos: [0, 5, 0], target: [0, 0, 10] }] },
  ],
};

const close = (a: number, b: number, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} ≉ ${b}`);

test('a shot is found by the time, and the last holds past the end', () => {
  assert.equal(filmLength(TEST), 6);
  assert.deepEqual([shotAt(TEST, 0).index, shotAt(TEST, 3.99).index, shotAt(TEST, 4).index, shotAt(TEST, 99).index], [0, 0, 1, 1]);
  close(shotAt(TEST, 5).local, 1);
  close(shotAt(TEST, 99).local, 2);
  close(shotAt(TEST, -3).local, 0);
  assert.equal(frameCount(TEST, 30), 180);
});

test('the camera passes through every key, and the lens with it', () => {
  // (the last key just before the cut: at 4 the next shot has begun)
  for (const k of TEST.shots[0].keys) {
    const c = cameraAt(TEST, Math.min(k.at, 4 - 1e-7));
    for (let i = 0; i < 3; i++) {
      close(c.pos[i], k.pos[i], 1e-4);
      close(c.target[i], k.target[i], 1e-4);
    }
    close(c.fov, k.fov ?? TEST.fov, 1e-4);
  }
});

test('the camera carries its speed through a key (no jolt) and moves smoothly between', () => {
  const h = 1e-4;
  const v = (t: number) => (cameraAt(TEST, t + h).pos[0] - cameraAt(TEST, t - h).pos[0]) / (2 * h);
  close(v(1 - 0.001), v(1 + 0.001), 0.2);
  // (between keys, never back on itself: this path only goes east)
  let last = -Infinity;
  for (let t = 0; t <= 4; t += 0.05) {
    const x = cameraAt(TEST, t).pos[0];
    assert.ok(x >= last - 1e-9, `back at ${t}`);
    last = x;
  }
});

test('eases run 0 to 1 and stay inside', () => {
  for (const e of ['linear', 'in', 'out', 'inOut'] as const) {
    close(easeK(e, 0), 0);
    close(easeK(e, 1), 1);
    close(easeK(e, -1), 0);
    close(easeK(e, 2), 1);
  }
});

test("the city's clock runs at each shot's speed (slow motion)", () => {
  close(cityClock(TEST, 2), 2);
  close(cityClock(TEST, 4), 4);
  close(cityClock(TEST, 5), 4.25);
  close(cityClock(TEST, 6), 4.5);
});

test('a hand-held shot shakes a little, and the same every time', () => {
  const a = cameraAt(TEST, 5);
  const b = cameraAt(TEST, 5);
  assert.deepEqual(a, b);
  const off = Math.hypot(a.pos[0], a.pos[1] - 5, a.pos[2]);
  assert.ok(off > 0 && off <= 0.1 * Math.sqrt(3) + 1e-9, `shook ${off}`);
});

test('cards fade in and out inside their times; fades come up from and go down to black', () => {
  assert.equal(cardsAt(TEST, 0.5).length, 0);
  close(cardsAt(TEST, 1).length, 1);
  close(cardsAt(TEST, 1).length ? cardsAt(TEST, 1)[0].alpha : -1, 0);
  close(cardsAt(TEST, 1 + CARD_FADE / 2)[0].alpha, 0.5);
  close(cardsAt(TEST, 2)[0].alpha, 1);
  assert.equal(cardsAt(TEST, 3.5).length, 0);
  close(blackAt(TEST, 0), 1);
  close(blackAt(TEST, 0.5), 0.5);
  close(blackAt(TEST, 2), 0);
  close(blackAt(TEST, 5.75), 0.5);
  close(blackAt(TEST, 6), 1);
});

test('a film with something wrong is caught', () => {
  assert.deepEqual(filmProblems(TEST), []);
  const bad: Film = { ...TEST, shots: [{ ...TEST.shots[0], keys: [TEST.shots[0].keys[1], TEST.shots[0].keys[0]] }, { ...TEST.shots[1], id: 'a', speed: 0 }] };
  const p = filmProblems(bad).join('\n');
  for (const w of ['first key', 'out of order', 'the id twice', 'a speed of 0']) assert.ok(p.includes(w), `not caught: ${w}\n${p}`);
});

test('every film is sound: its shots, short cards, inside the wall and over the ground all the way', () => {
  assert.ok(FILMS.length);
  assert.ok(filmById('trailer'));
  for (const f of FILMS) {
    assert.deepEqual(filmProblems(f), [], f.id);
    for (const s of f.shots)
      for (const c of s.cards ?? []) {
        for (const words of [c.text, c.sub]) if (words) assert.ok(words.length <= 30 && words.split(' ').length <= 4, `${f.id}/${s.id}: "${words}" is long`);
      }
    for (let t = 0; t <= filmLength(f); t += 0.05) {
      const { pos } = cameraAt(f, t);
      assert.ok(pos[0] > WALL_INNER[0] && pos[0] < WALL_INNER[2] && pos[2] > WALL_INNER[1] && pos[2] < WALL_INNER[3], `${f.id} at ${t.toFixed(2)} s: outside the wall`);
      assert.ok(pos[1] > heightAt(pos[0], pos[2]) + 1, `${f.id} at ${t.toFixed(2)} s: in the ground`);
    }
  }
});
