// Degen on screen (film.ts, filmedit.ts; docs/film-plan.md Phase 4): Degen is a prop of his own kinds (on foot, on
// his bike, in his kart, at the hire boat's wheel), on screen through the shots his keys are in, never twice at once;
// he sets off from rest and comes to rest; an act plays from its key (on foot only, stopping there); a route is laid
// at his own paces; the boat keeps to the water; the film's look is kept, cleaned; and all of it reads back sound.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { actAt, actorSpan, actorsTwice, ACTS, cityPace, filmProblems, isActor, onScreen, propAt, propPace, type Film, type Prop } from '../src/scripts/city3d/film';
import { ACTOR_SPEEDS, addProp, addShot, cleanFilm, newFilm, propWarnings, routeTo, setDur, setLook, setProp, setPropKey, setShot, type CamNow } from '../src/scripts/city3d/filmedit';
import { EMOTE_CLIPS } from '../src/scripts/city3d/emotes';
import { GAITS } from '../src/scripts/city3d/movesim';
import { inWater, WATER_Y } from '../src/scripts/city3d/river';
import { DEFAULT_LOOK } from '../src/scripts/net/profile-data';
import { CHARACTER_LOOKS } from '../src/scripts/net/swatches';

const CAM: CamNow = { pos: [10, 20, 30], target: [40, 5, 30], fov: 42 };
const near = (a: number, b: number, e = 0.011) => Math.abs(a - b) < e;

/** Three shots of 4, 5 and 6 seconds */
function threeShots(): Film {
  let f = newFilm('f', CAM);
  f = setDur(f, 0, 4);
  f = addShot(f, 0, CAM);
  f = setDur(f, 1, 5);
  f = addShot(f, 1, CAM);
  return setDur(f, 2, 6);
}
const degen = (keys: Prop['keys'], id = 'degen'): Prop => ({ id, name: 'Degen', kind: 'degen', keys });

test('Degen is on screen from the start of the shot his first key is in to the end of the shot his last is in', () => {
  const f0 = threeShots();
  const f = { ...f0, props: [degen([{ at: 5, x: 0, z: 0 }, { at: 7, x: 2, z: 0 }])] };
  const p = f.props![0];
  assert.deepEqual(actorSpan(f, p), [4, 9]);
  assert.ok(!onScreen(f, p, 3.9));
  assert.ok(onScreen(f, p, 4) && onScreen(f, p, 8.99));
  assert.ok(!onScreen(f, p, 9));
  // (a key on a cut: the later shot's first moment, or the earlier's last)
  const g = { ...f0, props: [degen([{ at: 4, x: 0, z: 0 }, { at: 9, x: 2, z: 0 }])] };
  assert.deepEqual(actorSpan(g, g.props![0]), [4, 9]);
  // (to the film's very end, its last moment counts)
  const h = { ...f0, props: [degen([{ at: 10, x: 0, z: 0 }, { at: 15, x: 2, z: 0 }])] };
  assert.ok(onScreen(h, h.props![0], 15));
  // (a car or a drone is there all through)
  const car: Prop = { id: 'c', name: 'Car', kind: 'car', model: 'muscle', paint: 'red', keys: [{ at: 5, x: 0, z: 0 }] };
  assert.deepEqual(actorSpan({ ...f0, props: [car] }, car), [0, 15]);
  assert.ok(isActor(p) && !isActor(car));
});

test('two of Degen on screen at once are caught; one after the other is a cut', () => {
  const f0 = threeShots();
  const walk = degen([{ at: 1, x: 0, z: 0 }, { at: 3, x: 2, z: 0 }], 'walk');
  const ride: Prop = { id: 'ride', name: 'Ride', kind: 'bike', model: 'streetbike', paint: 'red', keys: [{ at: 5, x: 10, z: 0 }, { at: 8, x: 30, z: 0 }] };
  const ok = { ...f0, props: [walk, ride] };
  assert.deepEqual(actorsTwice(ok), []);
  assert.deepEqual(filmProblems(ok), []);
  const both = { ...f0, props: [walk, { ...ride, keys: [{ at: 2, x: 10, z: 0 }, { at: 8, x: 30, z: 0 }] }] };
  assert.deepEqual(actorsTwice(both), [['walk', 'ride', 0, 4]]);
  assert.ok(filmProblems(both).some((x) => x.includes('Degen twice')));
  assert.ok(propWarnings(both).some((w) => w.why === 'twice' && w.prop === 'ride' && w.from === 0 && w.to === 4));
});

test('Degen sets off from rest and comes to rest at the ends of his path, and faces his way', () => {
  const f = { ...threeShots(), props: [degen([{ at: 1, x: 0, z: 0 }, { at: 3, x: 3, z: 0 }, { at: 6, x: 3, z: -4 }])] };
  const p = f.props![0];
  assert.ok(propAt(f, p, 1).speed < 0.05, 'off from rest');
  assert.ok(propAt(f, p, 6).speed < 0.05, 'to rest');
  assert.ok(propAt(f, p, 2).speed > 1);
  assert.ok(Math.abs(propAt(f, p, 2).yaw) < 0.2, 'east');
  // (on the ground, never pitched)
  assert.equal(propAt(f, p, 2).pitch, 0);
  // (his path on the city's clock is the same as on the film's)
  const at = propPace(f, p);
  for (const t of [1.5, 2.5, 4.2]) {
    const a = at(cityPace(f, t));
    const b = propAt(f, p, t);
    assert.ok(near(a.x, b.x, 1e-9) && near(a.z, b.z, 1e-9) && near(a.y, b.y, 1e-9) && near(a.yaw, b.yaw, 1e-9));
  }
});

test('added, Degen stands on his mark through the shot the playhead is in; riding, he has his model and paint', () => {
  let f = threeShots();
  f = addProp(f, 'degen', { x: 5, z: 6 }, 5.5);
  const d = f.props![0];
  assert.deepEqual(d.keys.map((k) => k.at), [5.5, 9]);
  assert.deepEqual(actorSpan(f, d), [4, 9]);
  assert.equal(d.model, undefined);
  assert.equal(d.paint, undefined);
  assert.equal(d.name, 'Degen 1');
  f = addProp(f, 'bike', { x: 0, z: 0 }, 10);
  f = addProp(f, 'kart', { x: 0, z: 0 }, 10);
  f = addProp(f, 'boat', { x: 0, z: 0 }, 10);
  const [, bike, kart, boat] = f.props!;
  assert.equal(bike.model, 'streetbike');
  assert.equal(bike.paint, 'red');
  assert.equal(kart.model, 'rocket');
  assert.equal(boat.model, undefined);
  assert.equal(boat.paint, undefined);
  // (a model of another kind isn't taken: a bike stays a bike)
  f = setProp(f, bike.id, { model: 'muscle' });
  assert.equal(f.props![1].model, 'streetbike');
  f = setProp(f, bike.id, { model: 'sportbike', paint: 'navy' });
  assert.equal(f.props![1].model, 'sportbike');
});

test('an act plays from its key on foot only, and he stops for it', () => {
  let f: Film = { ...threeShots(), props: [degen([{ at: 1, x: 0, z: 0 }, { at: 3, x: 3, z: 0 }, { at: 6, x: 6, z: 0 }])] };
  f = setPropKey(f, 'degen', 1, { act: 'wave' });
  const k = f.props![0].keys[1];
  assert.equal(k.act, 'wave');
  assert.equal(k.stop, true);
  assert.equal(actAt(f, f.props![0], 2.9), null);
  const a = actAt(f, f.props![0], 4);
  assert.ok(a && a.act === 'wave' && near(a.since, 1));
  assert.ok(propAt(f, f.props![0], 3).speed < 0.05, 'stopped for it');
  // (in slow motion the act's time slows with the city: a second of the half-speed shot is half a second of it)
  const slow = setShot(f, 0, { speed: 0.5 });
  assert.ok(near(actAt(slow, slow.props![0], 4)!.since, 0.5));
  // (taken off)
  const off = setPropKey(f, 'degen', 1, { act: undefined });
  assert.equal(off.props![0].keys[1].act, undefined);
  // (riding there's no act)
  const bike = { ...f, props: [{ ...f.props![0], kind: 'bike' as const, model: 'streetbike' as const, paint: 'red' as const }] };
  assert.equal(setPropKey(bike, 'degen', 0, { act: 'dance' }).props![0].keys[0].act, undefined);
  assert.ok(filmProblems(bike).some((x) => x.includes("an act it can't do")));
  assert.equal(actAt(bike, bike.props![0], 4), null);
  // (every act is an emote walk mode plays)
  for (const id of ACTS) assert.ok(id in EMOTE_CLIPS, id);
});

test('a route is laid at his own paces on foot', () => {
  assert.deepEqual(ACTOR_SPEEDS.map(([, v]) => v), [GAITS.walk, GAITS.run, GAITS.sprint]);
  let f = threeShots();
  f = addProp(f, 'degen', { x: 0, z: 0 }, 0);
  f = routeTo(f, 'degen', { x: 0, z: 0 }, GAITS.walk, 0);
  f = routeTo(f, 'degen', { x: 2, z: 0 }, GAITS.walk);
  const keys = f.props![0].keys;
  assert.equal(keys.length, 2);
  assert.ok(near(keys[1].at, 2 / GAITS.walk, 0.011));
});

test('the boat keeps to the water (on it, and warned on land); Degen on foot is warned into the river', () => {
  let x = -60;
  while (!inWater(x, 100) && x < 600) x += 10;
  assert.ok(inWater(x, 100));
  let z = 100;
  while (inWater(x, z + 2)) z += 2;
  let f = newFilm('f', CAM);
  f = setDur(f, 0, 10);
  const boat: Prop = { id: 'boat', name: 'Boat', kind: 'boat', keys: [{ at: 0, x, z: 100 }, { at: 10, x, z: z + 30 }] };
  const g = { ...f, props: [boat] };
  assert.equal(propAt(g, boat, 0).y, WATER_Y);
  const w = propWarnings(g);
  assert.ok(w.some((x) => x.why === 'land'));
  assert.ok(!w.some((x) => x.why === 'water'));
  const walker = { ...f, props: [{ ...boat, kind: 'degen' as const }] };
  assert.ok(propWarnings(walker).some((x) => x.why === 'water'));
});

test("the film's look is kept, made safe, and read back; a bad one comes back as Degen's own", () => {
  let f = threeShots();
  f = { ...f, props: [degen([{ at: 1, x: 0, z: 0, act: 'dance', stop: true }, { at: 3, x: 3, z: 0 }])] };
  f = setLook(f, { ...DEFAULT_LOOK, ...CHARACTER_LOOKS.smilex });
  assert.equal(f.look?.character, 'smilex');
  const back = cleanFilm(JSON.parse(JSON.stringify(f)));
  assert.deepEqual(back?.look, f.look);
  assert.equal(back?.props?.[0].kind, 'degen');
  assert.equal(back?.props?.[0].keys[0].act, 'dance');
  assert.equal(setLook(f, null).look, undefined);
  // (anything odd made safe: an unknown kind is a car, a bike's bad model its default, an act on a bike dropped, a look's bad colour Degen's)
  const odd = cleanFilm({
    ...JSON.parse(JSON.stringify(f)),
    look: { kind: 'suit', top: 'red; background:url(x)' },
    props: [
      { id: 'a', kind: 'tank', keys: [{ at: 0, x: 0, z: 0 }] },
      { id: 'b', kind: 'bike', model: 'muscle', paint: 'nope', keys: [{ at: 0, x: 0, z: 0, act: 'wave' }] },
      { id: 'c', kind: 'degen', keys: [{ at: 0, x: 0, z: 0, act: 'moonwalk' }] },
    ],
  })!;
  assert.equal(odd.look?.top, DEFAULT_LOOK.top);
  assert.equal(odd.props?.[0].kind, 'car');
  assert.equal(odd.props?.[1].model, 'streetbike');
  assert.equal(odd.props?.[1].paint, 'red');
  assert.equal(odd.props?.[1].keys[0].act, undefined);
  assert.equal(odd.props?.[2].keys[0].act, undefined);
  assert.deepEqual(filmProblems(odd).filter((x) => !x.includes('twice')), []);
});
