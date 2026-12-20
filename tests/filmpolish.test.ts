// Films polished (makeway.ts, film.ts, filmedit.ts; docs/film-plan.md Phase 4c): the crowd stands off at the edge of
// a spot the film keeps clear, and only while it's on; a helicopter dips its nose as it speeds up and sits back as it
// slows, whatever it climbs, while a plane still pitches into its climb; and every kind has framings to follow it
// from, Chase first, none of them looking at itself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeWay, type Clearing } from '../src/scripts/city3d/makeway';
import { HOVERS, PROP_KINDS, propAt, type Film, type Prop } from '../src/scripts/city3d/film';
import { FRAMES, framing, newFilm, setDur } from '../src/scripts/city3d/filmedit';

const near = (a: number, b: number, e = 1e-6) => Math.abs(a - b) < e;

test('makeWay: someone inside a spot stands off at its edge, straight out from its middle', () => {
  const spot: Clearing = { x: 10, z: 5, r: 2, on: true };
  const out = { x: 0, z: 0 };
  makeWay(11, 5, out, [spot]);
  assert.ok(near(out.x, 12) && near(out.z, 5));
  makeWay(10, 4, out, [spot]);
  assert.ok(near(out.x, 10) && near(out.z, 3));
  // (at its very middle: off to +x)
  makeWay(10, 5, out, [spot]);
  assert.ok(near(out.x, 12) && near(out.z, 5));
});

test('makeWay: outside a spot, or with it off, or with none, nobody moves', () => {
  const out = { x: 0, z: 0 };
  makeWay(13, 5, out, [{ x: 10, z: 5, r: 2, on: true }]);
  assert.deepEqual(out, { x: 13, z: 5 });
  makeWay(11, 5, out, [{ x: 10, z: 5, r: 2, on: false }]);
  assert.deepEqual(out, { x: 11, z: 5 });
  makeWay(11, 5, out, []);
  assert.deepEqual(out, { x: 11, z: 5 });
});

/** An aircraft of a model flying +x from rest, speeding up to 30 over 4 s, climbing 20 */
const flier = (model: Prop['model']): Prop => ({
  id: 'p',
  name: 'Flying',
  kind: 'plane',
  model,
  keys: [
    { at: 0, x: 0, z: 0, lift: 10, stop: true },
    { at: 2, x: 15, z: 0, lift: 20 },
    { at: 4, x: 60, z: 0, lift: 30 },
    { at: 6, x: 120, z: 0, lift: 30 },
    { at: 8, x: 150, z: 0, lift: 30 },
  ],
});
/** A film of one shot of 10 seconds */
const FILM: Film = setDur(newFilm('f', { pos: [0, 20, 0], target: [10, 0, 0], fov: 42 }), 0, 10);
const at = (p: Prop, t: number) => propAt(FILM, p, t);

test('a helicopter dips its nose as it speeds up and goes, not into its climb as a plane does', () => {
  assert.deepEqual([...HOVERS].sort(), ['chopper', 'heli']);
  for (const m of HOVERS) {
    const going = at(flier(m), 3)!;
    assert.ok(going.pitch < 0, `${m} pitched ${going.pitch} going and climbing`);
    assert.ok(going.pitch >= -0.25 - 1e-9);
  }
  const plane = at(flier('prop'), 1)!;
  assert.ok(plane.pitch > 0, `a plane climbing pitched ${plane.pitch}`);
});

test('a helicopter slowing sits back, nose up, no more than a little', () => {
  for (const m of HOVERS) {
    const slowing = at(flier(m), 7.5)!;
    const going = at(flier(m), 3)!;
    assert.ok(slowing.pitch > going.pitch, `${m}: ${slowing.pitch} slowing, ${going.pitch} going`);
    assert.ok(slowing.pitch <= 0.15 + 1e-9);
  }
});

test('every kind has framings to follow it from, Chase first, each named once and none looking at itself', () => {
  for (const k of PROP_KINDS) {
    const fs = FRAMES[k];
    assert.ok(fs.length >= 3, `${k} has ${fs.length} framings`);
    assert.equal(fs[0][0], 'Chase');
    assert.equal(new Set(fs.map(([n]) => n)).size, fs.length, `${k} names a framing twice`);
    for (const [n, f] of fs) {
      const d = Math.hypot(f.pos[0] - f.target[0], f.pos[1] - f.target[1], f.pos[2] - f.target[2]);
      assert.ok(d >= 0.5, `${k} ${n} looks ${d} away`);
      assert.ok(f.pos[1] > 0, `${k} ${n} is under the ground`);
    }
  }
});

test('framing: by name, or the chase when the kind has none by that name', () => {
  assert.equal(framing('car', 'Window'), FRAMES.car.find(([n]) => n === 'Window')![1]);
  assert.equal(framing('drone', 'Window'), FRAMES.drone[0][1]);
  assert.equal(framing('plane'), FRAMES.plane[0][1]);
});
