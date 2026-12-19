// Degen and a car, Degen flying (film.ts, filmedit.ts; docs/film-plan.md Phase 4b): a key of his gets him into one
// of the film's cars by its nearer door (walk mode's getting-in moment, on the film's time), has him at its wheel, or
// gets him out by the driver's door; seated he's where the car is, to the film's end if he never gets out; the car
// waits for him while he gets in or out, and a car that moves off as he does is warned of; its door swings open and
// shut on the film's time; only your own cars (fitted out) can be got into; an aircraft is his to fly, pitched into
// its climbs; and all of it reads back sound.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { actorSpan, BOARD_IN, BOARD_OUT, doorAt, doorSpot, filmLength, filmProblems, isActor, onScreen, propAt, rideAt, PROP_KINDS, type Film, type Prop } from '../src/scripts/city3d/film';
import { addProp, addShot, cleanFilm, newFilm, PLANE_SPEEDS, propWarnings, rideKey, routeTo, setDur, setPropKey, setShot, type CamNow } from '../src/scripts/city3d/filmedit';
import { inWater } from '../src/scripts/city3d/river';

const CAM: CamNow = { pos: [10, 20, 30], target: [40, 5, 30], fov: 42 };
const near = (a: number, b: number, e = 0.011) => Math.abs(a - b) < e;

/** Two shots of 8 seconds */
function twoShots(): Film {
  let f = newFilm('f', CAM);
  f = setDur(f, 0, 8);
  f = addShot(f, 0, CAM);
  return setDur(f, 1, 8);
}
const car = (keys: Prop['keys'], model: Prop['model'] = 'muscle', id = 'car'): Prop => ({ id, name: 'Car', kind: 'car', model, paint: 'red', keys });
const degen = (keys: Prop['keys']): Prop => ({ id: 'degen', name: 'Degen', kind: 'degen', keys });
/** A car parked facing +x at the middle, and Degen walking to it from its left (-z) */
function parked(): Film {
  return { ...twoShots(), props: [car([{ at: 0, x: 0, z: 0 }]), degen([{ at: 1, x: -3, z: -6 }, { at: 3, x: -1, z: -3 }, { at: 8, x: -1, z: -3 }])] };
}
const getIn = (f: Film, t = 4) => rideKey(f, 'degen', 'in', t, 'car');
const him = (f: Film) => f.props!.find((p) => p.id === 'degen')!;
const it = (f: Film) => f.props!.find((p) => p.id === 'car')!;

test('getting in: by the door on his side, the car has him once the clip is through, and he goes where it goes', () => {
  assert.ok(!inWater(0, 0) && !inWater(-1, -3));
  const f = getIn(parked());
  const p = him(f);
  const k = p.keys.find((x) => x.ride === 'in')!;
  assert.equal(k.at, 4);
  assert.equal(k.car, 'car');
  assert.ok(k.stop);
  // (on the car's door spot on his side: the driver's, its left, -z)
  const spot = doorSpot(f, it(f), 4, -1, -3)!;
  assert.ok(near(k.x, spot.x) && near(k.z, spot.z));
  assert.ok(k.z < 0);
  // (the keys after it he'd never walk are gone: he's in the car)
  assert.ok(!p.keys.some((x) => x.at > 4));
  assert.equal(rideAt(f, p, 3.9), null);
  const r = rideAt(f, p, 4.1)!;
  assert.equal(r.phase, 'in');
  assert.equal(r.side, 0);
  assert.equal(rideAt(f, p, 4 + BOARD_IN + 0.01)!.phase, 'seated');
  // (seated he's where the car is; never getting out, he's in it to the end of the film)
  const a = propAt(f, p, 12);
  const b = propAt(f, it(f), 12);
  assert.ok(near(a.x, b.x) && near(a.z, b.z) && near(a.yaw, b.yaw));
  assert.deepEqual(actorSpan(f, p), [0, filmLength(f)]);
  assert.ok(onScreen(f, p, 15.9));
  assert.deepEqual(filmProblems(f), []);
  assert.deepEqual(propWarnings(f), []);
});

test('the car waits for him while he gets in, and one that moves off as he does is warned of', () => {
  const moving: Film = { ...twoShots(), props: [car([{ at: 0, x: -20, z: 0 }, { at: 10, x: 20, z: 0 }]), degen([{ at: 1, x: -3, z: -6 }, { at: 8, x: -3, z: -6 }])] };
  const f = getIn(moving, 5);
  const c = it(f);
  const at = propAt(f, c, 5);
  const after = propAt(f, c, 5 + BOARD_IN + 0.1);
  assert.ok(Math.hypot(after.x - at.x, after.z - at.z) < 0.02, 'held still for him');
  assert.ok(c.keys.filter((k) => k.stop).length >= 2);
  // (and it drives on to its last key after)
  assert.ok(near(propAt(f, c, 10).x, 20));
  assert.deepEqual(propWarnings(f).filter((w) => w.why === 'ride'), []);
  // (a getting-in key put on a car still moving, by hand: warned)
  const k = him(f).keys.find((x) => x.ride === 'in')!;
  const bad: Film = { ...f, props: [car([{ at: 0, x: -20, z: 0 }, { at: 10, x: 20, z: 0 }]), { ...him(f), keys: [{ ...him(f).keys[0] }, { ...k }] }] };
  assert.ok(propWarnings(bad).some((w) => w.why === 'ride' && w.prop === 'degen' && w.from === 5));
  // (or him nowhere near its door)
  const far: Film = { ...f, props: [it(f), { ...him(f), keys: [{ ...him(f).keys[0] }, { ...k, x: k.x - 4 }] }] };
  assert.ok(propWarnings(far).some((w) => w.why === 'ride'));
});

test('getting out: by the driver\'s door, he stands there till he is out, then walks on', () => {
  let f = getIn(parked());
  f = rideKey(f, 'degen', 'out', 10);
  const p = him(f);
  const k = p.keys.find((x) => x.ride === 'out')!;
  assert.equal(k.at, 10);
  assert.equal(k.car, undefined);
  assert.ok(k.z < 0, 'the driver\'s side');
  assert.equal(rideAt(f, p, 9.9)!.phase, 'seated');
  const r = rideAt(f, p, 10.2)!;
  assert.equal(r.phase, 'out');
  assert.equal(r.car.id, 'car');
  assert.equal(rideAt(f, p, 10 + BOARD_OUT + 0.02), null);
  // (out on his key while he gets out, then on along his path)
  const g = rideKey(f, 'degen', 'out', 10);
  const walked = { ...g, props: [it(g), { ...him(g), keys: [...him(g).keys, { at: 14, x: k.x - 6, z: k.z - 2 }] }] };
  const w = him(walked);
  const mid = propAt(walked, w, 10 + BOARD_OUT - 0.02);
  assert.ok(near(mid.x, k.x, 0.02) && near(mid.z, k.z, 0.02));
  assert.ok(propAt(walked, w, 12).x < k.x - 0.5);
  assert.deepEqual(actorSpan(walked, w), [0, 16]);
  // (out of nothing: unchanged)
  const none = parked();
  assert.equal(rideKey(none, 'degen', 'out', 5), none);
  assert.deepEqual(filmProblems(f), []);
});

test('the door swings open as his hand comes to it, shuts behind him; out it opens at once and shuts once he is clear', () => {
  let f = getIn(parked());
  f = rideKey(f, 'degen', 'out', 10);
  const p = him(f);
  assert.equal(doorAt(f, p, 3.9), null);
  assert.equal(doorAt(f, p, 4)!.k, 0);
  assert.ok(doorAt(f, p, 4 + BOARD_IN * 0.7)!.k > 0);
  assert.ok(near(doorAt(f, p, 4 + BOARD_IN + 0.2)!.k, 1, 0.05));
  assert.equal(doorAt(f, p, 6)!.k, 0);
  assert.equal(doorAt(f, p, 6)!.side, 0);
  assert.ok(doorAt(f, p, 10.3)!.k > 0.8);
  assert.equal(doorAt(f, p, 11.5)!.k, 0);
  // (slow motion: the same swing, twice as long in the film)
  const slow = setShot(f, 0, { speed: 0.5 });
  assert.equal(rideAt(slow, him(slow), 4 + BOARD_IN * 1.5)!.phase, 'in');
  assert.equal(rideAt(slow, him(slow), 4 + BOARD_IN * 2 + 0.02)!.phase, 'seated');
});

test('at the wheel from a key: seated from its moment, no climb in', () => {
  const f0: Film = { ...twoShots(), props: [car([{ at: 0, x: 0, z: 0 }, { at: 8, x: 40, z: 0 }]), degen([{ at: 0, x: 5, z: 5 }])] };
  const f = rideKey(f0, 'degen', 'wheel', 0, 'car');
  const p = him(f);
  assert.equal(p.keys.length, 1);
  assert.equal(p.keys[0].ride, 'wheel');
  assert.equal(rideAt(f, p, 0)!.phase, 'seated');
  assert.ok(near(propAt(f, p, 4).x, propAt(f, it(f), 4).x));
  assert.equal(doorAt(f, p, 0.1), null);
  assert.deepEqual(filmProblems(f), []);
});

test('only your own cars can be got into, only by Degen on foot, and a ride is never an act too', () => {
  const f = getIn(parked());
  const k = him(f).keys.find((x) => x.ride === 'in')!;
  // (the traffic's lorry has no fitted inside)
  const lorry = { ...f, props: [car([{ at: 0, x: 0, z: 0 }], 'truck'), him(f)] };
  assert.ok(filmProblems(lorry).some((x) => x.includes("a car he can't get in")));
  assert.equal(rideKey({ ...parked(), props: [car([{ at: 0, x: 0, z: 0 }], 'truck'), him(parked())] }, 'degen', 'in', 4, 'car').props![1].keys.some((x) => x.ride), false);
  const nocar = { ...f, props: [him(f)] };
  assert.ok(filmProblems(nocar).some((x) => x.includes('no such car to get in')));
  const bike: Prop = { id: 'b', name: 'Bike', kind: 'bike', model: 'streetbike', paint: 'red', keys: [{ at: 1, x: 5, z: 5, ride: 'in', car: 'car' }] };
  assert.ok(filmProblems({ ...f, props: [...f.props!, bike] }).some((x) => x.includes("a ride it can't take")));
  const outOnly = { ...f, props: [it(f), degen([{ at: 1, x: 0, z: -3, ride: 'out' }])] };
  assert.ok(filmProblems(outOnly).some((x) => x.includes('out of no car')));
  const both = { ...f, props: [it(f), { ...him(f), keys: him(f).keys.map((x) => (x === k ? { ...x, act: 'wave' as const } : x)) }] };
  assert.ok(filmProblems(both).some((x) => x.includes('an act and a ride')));
  // (an act set on the key takes the ride's place)
  const i = him(f).keys.indexOf(k);
  const acted = setPropKey(f, 'degen', i, { act: 'wave' });
  assert.equal(him(acted).keys[i].ride, undefined);
  assert.equal(him(acted).keys[i].act, 'wave');
});

test('Degen flying: an aircraft of his, pitched into its climb, its route laid at an aircraft\'s speeds', () => {
  assert.ok(PROP_KINDS.includes('plane'));
  let f = addProp(twoShots(), 'plane', { x: 0, z: 0 }, 2);
  const p = f.props![0];
  assert.ok(isActor(p));
  assert.equal(p.model, 'prop');
  assert.equal(p.paint, 'red');
  assert.equal(p.name, 'Degen flying 1');
  f = routeTo(f, p.id, { x: 0, z: 0 }, PLANE_SPEEDS[2][1], 2);
  f = routeTo(f, p.id, { x: 150, z: 0, lift: 40 }, PLANE_SPEEDS[2][1]);
  const q = f.props![0];
  assert.ok(near(q.keys[1].at, 2 + Math.hypot(150, 40) / PLANE_SPEEDS[2][1], 0.02));
  const climbing = propAt(f, q, (q.keys[0].at + q.keys[1].at) / 2);
  assert.ok(climbing.pitch > 0.05 && climbing.pitch <= 0.4);
  assert.deepEqual(filmProblems(f), []);
  // (it reads back sound, its model kept; a bad one made its first)
  const back = cleanFilm(JSON.parse(JSON.stringify({ ...f, props: [{ ...q, model: 'bizjet' }, { ...q, id: 'x', model: 'zeppelin' }] })))!;
  assert.equal(back.props![0].model, 'bizjet');
  assert.equal(back.props![1].model, 'prop');
});

test('rides read back sound: kept on Degen, dropped from anything else', () => {
  let f = getIn(parked());
  f = rideKey(f, 'degen', 'out', 10);
  const back = cleanFilm(JSON.parse(JSON.stringify(f)))!;
  assert.deepEqual(him(back).keys, him(f).keys);
  const odd = { ...f, props: [{ ...it(f), keys: [{ at: 0, x: 0, z: 0, ride: 'in', car: 'car' }] }, { ...him(f), keys: [{ at: 1, x: 0, z: 0, ride: 'fly' }, { at: 2, x: 0, z: 0, ride: 'out', car: 'car' }] }] };
  const b2 = cleanFilm(JSON.parse(JSON.stringify(odd)))!;
  assert.equal(it(b2).keys[0].ride, undefined);
  assert.equal(him(b2).keys[0].ride, undefined);
  assert.equal(him(b2).keys[1].ride, 'out');
  assert.equal(him(b2).keys[1].car, undefined);
});
