// Films polished (makeway.ts, film.ts, filmedit.ts; docs/film-plan.md Phase 4c): the crowd stands off at the edge of
// a spot the film keeps clear, and only while it's on; a helicopter dips its nose as it speeds up and sits back as it
// slows, whatever it climbs, while a plane still pitches into its climb; and every kind has framings to follow it
// from, Chase first, none of them looking at itself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeWay, onPatrolAway, setPatrolAway, SOFT, wayFace, type Clearing } from '../src/scripts/city3d/makeway';
import { cameraAt, fromFrame, HOVERS, leanBy, PROP_KINDS, propAt, SAME_SPOT, type Film, type Prop, type SubjectPose } from '../src/scripts/city3d/film';
import { cleanFilm, cockpitFraming, COCKPITS, FRAMES, framing, keyFrom, newFilm, setDur, toFrame } from '../src/scripts/city3d/filmedit';
import { PLAYER_AIRCRAFT } from '../src/scripts/city3d/vehicleids';

const near = (a: number, b: number, e = 1e-6) => Math.abs(a - b) < e;

test('makeWay: nobody is ever left inside a spot, and from its middle they go to its edge', () => {
  const spot: Clearing = { x: 10, z: 5, r: 2, on: true };
  const out = { x: 0, z: 0 };
  makeWay(10, 5, out, [spot]);
  assert.ok(near(out.x, 12) && near(out.z, 5));
  for (let d = 0.01; d < 2 * SOFT; d += 0.05) {
    makeWay(10 + d, 5, out, [spot]);
    assert.ok(out.x - 10 >= 2 - 1e-9, `${d} out comes to ${out.x - 10}`);
    assert.ok(near(out.z, 5));
  }
});

test('makeWay: bent smoothly, straight out from the middle, more the nearer, and none at the soft edge', () => {
  const spot: Clearing = { x: 0, z: 0, r: 1, on: true };
  const out = { x: 0, z: 0 };
  let was = -Infinity;
  for (let d = 0.05; d <= SOFT + 0.5; d += 0.05) {
    makeWay(d * 0.6, d * 0.8, out, [spot]);
    const to = Math.hypot(out.x, out.z);
    // (along the same line out from the middle)
    assert.ok(near(out.x * 0.8, out.z * 0.6, 1e-9));
    // (in order: nobody passes anybody)
    assert.ok(to > was, `${d}: ${to} after ${was}`);
    was = to;
    if (d >= SOFT) assert.ok(near(to, d), `${d} past the soft edge moved to ${to}`);
  }
  // (no kink at the soft edge: just inside it they're hardly moved)
  makeWay(SOFT - 0.01, 0, out, [spot]);
  assert.ok(out.x - (SOFT - 0.01) < 1e-3);
});

test('makeWay: with a spot off, or with none, nobody moves', () => {
  const out = { x: 0, z: 0 };
  makeWay(11, 5, out, [{ x: 10, z: 5, r: 2, on: false }]);
  assert.deepEqual(out, { x: 11, z: 5 });
  makeWay(11, 5, out, []);
  assert.deepEqual(out, { x: 11, z: 5 });
});

test('wayFace: someone walking past a spot turns away from it coming up to it and back after, and is unturned far off', () => {
  const spot: Clearing = { x: 0, z: 0, r: 1, on: true };
  // (walking +z past the spot's right, at x 0.5: facing 0)
  const before = wayFace(0.5, -1, 0, [spot]);
  const after = wayFace(0.5, 1, 0, [spot]);
  assert.ok(before > 0.05, `turned ${before} coming up to it`);
  assert.ok(after < -0.05, `turned ${after} going on past it`);
  assert.equal(wayFace(5, -1, 0, [spot]), 0);
  assert.equal(wayFace(0.5, -1, 0, [{ ...spot, on: false }]), 0);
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
      for (const c of [f, ...(f.to ? [f.to] : [])]) {
        const d = Math.hypot(c.pos[0] - c.target[0], c.pos[1] - c.target[1], c.pos[2] - c.target[2]);
        assert.ok(d >= 0.5, `${k} ${n} looks ${d} away`);
        assert.ok(c.pos[1] > 0, `${k} ${n} is under the ground`);
      }
    }
    // (every kind has the high wide shot, the pass-by and the low one behind it)
    for (const n of ['High', 'Pass', 'Rear']) assert.ok(fs.some(([m]) => m === n), `${k} has no ${n}`);
  }
});

test('framing: by name, or the chase when the kind has none by that name', () => {
  assert.equal(framing('car', 'Window'), FRAMES.car.find(([n]) => n === 'Window')![1]);
  assert.equal(framing('drone', 'Window'), FRAMES.drone[0][1]);
  assert.equal(framing('plane'), FRAMES.plane[0][1]);
});

test('Pass goes by: from ahead of it to as far behind, on the same side, looking at it all the way', () => {
  for (const k of PROP_KINDS) {
    const f = framing(k, 'Pass');
    assert.ok(f.to, `${k}'s Pass doesn't move`);
    assert.ok(f.pos[0] > 0 && near(f.to!.pos[0], -f.pos[0]), `${k} from ${f.pos[0]} to ${f.to!.pos[0]}`);
    assert.equal(f.to!.pos[2], f.pos[2]);
    assert.deepEqual(f.to!.target, f.target);
    // (the rest stand still)
    for (const [n, g] of FRAMES[k]) if (n !== 'Pass') assert.equal(g.to, undefined, `${k} ${n} moves`);
  }
});

test("an aircraft's Cockpit: over its canopy behind its nose, looking ahead and a little down", () => {
  for (const m of PLAYER_AIRCRAFT) {
    const f = framing('plane', 'Cockpit', m);
    const [x, y, down] = COCKPITS[m];
    assert.deepEqual(f, cockpitFraming(m));
    assert.deepEqual(f.pos, [x, y, 0]);
    assert.ok(f.target[0] > x + 5 && f.target[2] === 0);
    const tilt = Math.atan2(f.pos[1] - f.target[1], f.target[0] - f.pos[0]);
    assert.ok(near(tilt, down, 0.01) && tilt > 0.1 && tilt < 0.35, `${m} looks ${tilt} down`);
    // (over its feet, and never off its middle)
    assert.ok(y > 1.5 && x > 0, `${m} at ${f.pos}`);
  }
  // (with no model, the first aircraft's)
  assert.deepEqual(framing('plane', 'Cockpit'), cockpitFraming('prop'));
});

test('a key at the same spot as the next: one waits there, with no walking past and back (no Hold needed)', () => {
  const walk: Prop = { id: 'degen', name: 'D', kind: 'degen', keys: [{ at: 0, x: 0, z: 6 }, { at: 3, x: 0, z: 0 }, { at: 8, x: 0, z: 0 }] };
  for (let t = 3; t <= 8; t += 0.25) {
    const q = at(walk, t)!;
    assert.ok(Math.hypot(q.x, q.z) < 1e-6, `at ${t} he's ${q.x}, ${q.z} off his spot`);
  }
  // (and he got there along his way, not past it)
  for (let t = 0; t <= 3; t += 0.1) assert.ok(at(walk, t)!.z >= -1e-9);
  // (a car the same, its two keys nearly but not quite the same spot)
  const car: Prop = { id: 'c', name: 'C', kind: 'car', model: 'muscle', paint: 'red', keys: [{ at: 0, x: 0, z: 0 }, { at: 4, x: 30, z: 0 }, { at: 6, x: 30 + SAME_SPOT / 2, z: 0 }, { at: 9, x: 60, z: 0 }] };
  for (let t = 4; t <= 6; t += 0.25) assert.ok(at(car, t)!.x <= 30 + SAME_SPOT, `at ${t} the car's at ${at(car, t)!.x}`);
});

test('standing a while, one faces the way it last went (or goes next), not the way it was first put down', () => {
  // (along -z, yaw π/2, then 5 seconds still: still facing that way; then along +x from 7)
  const walk: Prop = { id: 'degen', name: 'D', kind: 'degen', face: 0.3, keys: [{ at: 0, x: 0, z: 6 }, { at: 2, x: 0, z: 0 }, { at: 7, x: 0, z: 0 }, { at: 9, x: 4, z: 0 }] };
  for (const t of [3, 5, 6.5]) assert.ok(near(at(walk, t)!.yaw, Math.PI / 2, 1e-3), `at ${t} faces ${at(walk, t)!.yaw}`);
  // (still from the start: the way it goes next)
  const wait: Prop = { ...walk, keys: [{ at: 0, x: 0, z: 0 }, { at: 5, x: 0, z: 0 }, { at: 8, x: 4, z: 0 }] };
  assert.ok(near(at(wait, 1)!.yaw, 0, 1e-3));
  // (never moving: the way it was put down facing)
  const still: Prop = { ...walk, keys: [{ at: 0, x: 0, z: 0 }, { at: 5, x: 0, z: 0 }] };
  assert.ok(near(at(still, 2)!.yaw, 0.3, 1e-9));
});

test('leaning: a point in a leaning frame goes out to the world and back the same, and lies along its banked wing', () => {
  const poses: SubjectPose[] = [
    { x: 3, y: 30, z: -4, yaw: 0.7, pitch: 0.2, roll: -0.5 },
    { x: -10, y: 5, z: 8, yaw: -2.1, pitch: -0.3, roll: 0.6 },
    { x: 0, y: 0, z: 0, yaw: 0 },
  ];
  for (const p of poses)
    for (const o of [[1.5, 2, 0.3], [-15, 4.5, 0], [0, 0, 3]] as [number, number, number][]) {
      const back = toFrame(p, fromFrame(p, o, true), true);
      for (let a = 0; a < 3; a++) assert.ok(near(back[a], o[a], 1e-9), `${JSON.stringify(p)} ${o} came back ${back}`);
    }
  // (banked left, roll negative: its right wing, +z, goes up)
  const w = leanBy({ x: 0, y: 0, z: 0, yaw: 0, roll: -0.5 }, [0, 0, 3]);
  assert.ok(w[1] > 1 && w[2] < 3);
  // (nose up: what's ahead goes up)
  assert.ok(leanBy({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0.3 }, [10, 0, 0])[1] > 2.9);
});

/** An aircraft of a model turning left in the air, at lift 30 */
const turning = (model: Prop['model']): Prop => ({
  id: 'p',
  name: 'Flying',
  kind: 'plane',
  model,
  keys: [
    { at: 0, x: 0, z: 0, lift: 30 },
    { at: 3, x: 60, z: 0, lift: 30 },
    { at: 6, x: 100, z: -40, lift: 30 },
    { at: 9, x: 100, z: -100, lift: 30 },
  ],
});

test('an aircraft banks into its turn in the air (a helicopter less), and not on the ground', () => {
  const plane = at(turning('prop'), 4.5)!;
  assert.ok(plane.roll < -0.05 && plane.roll >= -0.7, `banked ${plane.roll}`);
  const heli = at(turning('heli'), 4.5)!;
  assert.ok(heli.roll < 0 && heli.roll >= -0.35 && heli.roll > plane.roll, `the helicopter banked ${heli.roll}`);
  const ground: Prop = { ...turning('prop'), keys: turning('prop').keys.map((k) => ({ ...k, lift: 0 })) };
  assert.equal(at(ground, 4.5)!.roll, 0);
  // (anything else never banks)
  const car: Prop = { id: 'c', name: 'C', kind: 'car', model: 'muscle', paint: 'red', keys: turning('prop').keys.map((k) => ({ ...k, lift: 0 })) };
  assert.equal(at(car, 4.5)!.roll, 0);
});

test('a Cockpit leans with its aircraft: the camera banks with it in the turn, and its keys put down there play back there', () => {
  const p = turning('fighter');
  const fr = framing('plane', 'Cockpit', 'fighter');
  assert.equal(fr.lean, true);
  const f: Film = { ...FILM, props: [p], shots: [{ ...FILM.shots[0], keys: [{ at: 0, pos: fr.pos, target: fr.target }], follow: { subject: { kind: 'prop', id: 'p' }, how: 'ride', lean: true } }] };
  const q = at(p, 4.5)!;
  const cam = cameraAt(f, 4.5);
  assert.ok(near(cam.roll, (q.roll * 180) / Math.PI, 1e-6), `tilted ${cam.roll} for a bank of ${q.roll}`);
  const want = fromFrame(q, fr.pos, true);
  for (let a = 0; a < 3; a++) assert.ok(near(cam.pos[a], want[a], 1e-6));
  // (riding without leaning: level)
  const flat: Film = { ...f, shots: [{ ...f.shots[0], follow: { subject: { kind: 'prop', id: 'p' }, how: 'ride' } }] };
  assert.equal(cameraAt(flat, 4.5).roll, 0);
  // (a key put down from where the camera is in a leaning shot: in its leaning frame)
  const k = keyFrom(f, f.shots[0], 0, { pos: cam.pos, target: cam.target, fov: 42 }, q);
  for (let a = 0; a < 3; a++) assert.ok(near(k.pos[a], fr.pos[a], 0.011), `${k.pos} for ${fr.pos}`);
  // (kept read back; dropped where it aims)
  assert.equal(cleanFilm(f)?.shots[0].follow?.lean, true);
  assert.equal(cleanFilm({ ...f, shots: [{ ...f.shots[0], follow: { subject: { kind: 'prop', id: 'p' }, how: 'aim', lean: true } }] })?.shots[0].follow?.lean, undefined);
});

test("the city's own patrol drones are away while a film's range scene is on, whenever they're made", () => {
  const seen: boolean[] = [];
  // (made while it's on: away at once)
  setPatrolAway(true);
  onPatrolAway((away) => seen.push(away));
  setPatrolAway(true);
  setPatrolAway(false);
  assert.deepEqual(seen, [true, false]);
});
