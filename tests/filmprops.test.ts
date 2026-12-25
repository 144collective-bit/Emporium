// The film's own things and the camera's moves (film.ts, filmedit.ts; docs/film-plan.md Phase 3c): a prop is at each
// key at its moment of the film and runs the smooth path between, facing its way, at rest where a key stops, slowed by
// a slow-motion shot and still on its keys; a shot can ride with one; its route is laid a point at a time at a speed,
// retimed, held; its keys keep step as shots change length; taken out, the shots that followed it keep their camera;
// read back sound; the warnings find it in the river; and a move made from where the camera stands is the move it says.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cameraAt, cityPace, filmLength, filmProblems, fromFrame, propAt, propDistance, type Film, type Prop } from '../src/scripts/city3d/film';
import { addProp, addShot, applyMove, cleanFilm, copyFilm, filmSource, holdPropKey, HOLD, moveKeys, MOVES, newFilm, propWarnings, putPropKey, removeProp, removePropKey, removeShot, retimeProp, routeTo, setDur, setProp, setPropKey, setShot, subjectFor, subjectName, type CamNow } from '../src/scripts/city3d/filmedit';
import { groundUnder } from '../src/scripts/city3d/freecam';
import { inWater } from '../src/scripts/city3d/river';

const CAM: CamNow = { pos: [10, 20, 30], target: [40, 5, 30], fov: 42 };
const near = (a: number, b: number, e = 0.011) => Math.abs(a - b) < e;

/** A film of two shots, 4 and 6 seconds, with a car driving east then turning */
function filmWithCar(): Film {
  let f = newFilm('f', CAM);
  f = setDur(f, 0, 4);
  f = addShot(f, 0, CAM);
  f = setDur(f, 1, 6);
  const car: Prop = {
    id: 'car',
    name: 'Car 1',
    kind: 'car',
    model: 'muscle',
    paint: 'red',
    keys: [
      { at: 1, x: 0, z: 0 },
      { at: 3, x: 20, z: 0 },
      { at: 6, x: 40, z: -20, lift: 1.5 },
    ],
  };
  return { ...f, props: [car] };
}

test("a prop is at each key at its moment, over the ground by its key's height, and between them on the way", () => {
  const f = filmWithCar();
  assert.deepEqual(filmProblems(f), []);
  const p = f.props![0];
  for (const k of p.keys) {
    const q = propAt(f, p, k.at);
    assert.ok(near(q.x, k.x) && near(q.z, k.z), `${k.at}`);
    assert.ok(near(q.y, groundUnder(k.x, k.z) + (k.lift ?? 0)));
  }
  const mid = propAt(f, p, 2);
  assert.ok(mid.x > 0 && mid.x < 20);
  // (before its path it stands at its first key facing its first stretch, east; after it, at its last)
  const before = propAt(f, p, 0);
  assert.ok(near(before.x, 0) && near(before.yaw, 0, 1e-6) && before.speed < 0.01);
  const after = propAt(f, p, 9);
  assert.ok(near(after.x, 40) && near(after.z, -20));
});

test('a prop faces its way, turns left where its path bends left, and comes to rest on a key that stops', () => {
  const f = filmWithCar();
  const p = f.props![0];
  // (east at the start: three's heading 0; bending toward -z, its left, so turning left)
  assert.ok(Math.abs(propAt(f, p, 1.5).yaw) < 0.3);
  assert.ok(propAt(f, p, 3).turn > 0);
  assert.ok(propAt(f, p, 5).yaw > 0.3);
  // (its heading is the way it goes)
  const a = propAt(f, p, 4);
  const b = propAt(f, p, 4.05);
  assert.ok(near(Math.atan2(-(b.z - a.z), b.x - a.x), a.yaw, 0.05));
  const stopped = setPropKey(f, 'car', 1, { stop: true });
  const s = stopped.props![0];
  assert.ok(propAt(stopped, s, 3).speed < propAt(stopped, s, 2).speed * 0.05);
  assert.ok(propAt(stopped, s, 2.6).accel < 0, 'slowing into it');
});

test("slow motion slows a prop with the city, and it's still at each key at the key's moment", () => {
  let f = filmWithCar();
  f = setShot(f, 0, { speed: 0.4 });
  const p = f.props![0];
  for (const k of p.keys) assert.ok(near(propAt(f, p, k.at).x, k.x));
  // (in the slow shot the city's clock runs slower, so its speed in the film's own seconds is less than in the city's)
  const q = propAt(f, p, 2);
  const dt = 0.01;
  const moved = Math.hypot(propAt(f, p, 2 + dt).x - q.x, propAt(f, p, 2 + dt).z - q.z) / dt;
  assert.ok(near(moved, q.speed * 0.4, 0.2));
  assert.ok(near(cityPace(f, 2), 0.8, 1e-9));
});

test('how far a prop has gone along its path', () => {
  const f = filmWithCar();
  const p = f.props![0];
  assert.equal(propDistance(f, p, 0.5), 0);
  assert.ok(near(propDistance(f, p, 3), 20, 0.5));
  assert.ok(propDistance(f, p, 6) > propDistance(f, p, 3) + 28);
});

test('a shot can ride with a prop: the camera moves with it in its frame', () => {
  let f = filmWithCar();
  f = setShot(f, 0, { follow: { subject: { kind: 'prop', id: 'car' }, how: 'ride' }, keys: [{ at: 0, pos: [-6, 2, 0], target: [4, 1, 0] }] });
  assert.deepEqual(filmProblems(f), []);
  for (const t of [1.5, 2.5, 3.5]) {
    const pose = propAt(f, f.props![0], t);
    const c = cameraAt(f, t);
    const want = fromFrame(pose, [-6, 2, 0]);
    assert.ok(c.pos.every((v, i) => near(v, want[i], 1e-6)));
  }
  assert.equal(subjectName(f.shots[0].follow!.subject), 'prop:car');
  assert.deepEqual(subjectFor('prop:car', [0, 0]), { kind: 'prop', id: 'car' });
  // (following a prop the film hasn't is caught)
  assert.ok(filmProblems({ ...f, props: [] }).some((x) => x.includes('no such prop')));
});

test('what a bad prop has is caught', () => {
  const f = filmWithCar();
  const p = f.props![0];
  const bad = (q: Partial<Prop>) => filmProblems({ ...f, props: [{ ...p, ...q }] });
  assert.ok(bad({ keys: [p.keys[1], p.keys[0]] }).some((x) => x.includes('out of order')));
  assert.ok(bad({ model: 'police' as never }).some((x) => x.includes('no such car')));
  assert.ok(bad({ keys: [{ at: 99, x: 0, z: 0 }] }).some((x) => x.includes('outside the film')));
  assert.ok(filmProblems({ ...f, props: [p, p] }).some((x) => x.includes('the id twice')));
});

test('props added, named, keyed and taken out keep the film sound', () => {
  let f = newFilm('f', CAM);
  f = addProp(f, 'car', { x: 5, z: 5 }, 1, 0.5);
  f = addProp(f, 'drone', { x: 6, z: 6, lift: 4 }, 0);
  assert.deepEqual(f.props!.map((p) => p.id), ['car', 'drone']);
  assert.equal(f.props![0].face, 0.5);
  assert.equal(f.props![1].model, undefined);
  f = setProp(f, 'car', { name: '  Hero   car ', model: 'super', paint: 'cyan' });
  assert.equal(f.props![0].name, 'Hero car');
  f = putPropKey(f, 'car', { at: 3, x: 15, z: 5 });
  f = putPropKey(f, 'car', { at: 0.5, x: 0, z: 5 });
  assert.deepEqual(f.props![0].keys.map((k) => k.at), [0.5, 1, 3]);
  // (one at the same moment is replaced; one past the end is put at the end)
  f = putPropKey(f, 'car', { at: 3.02, x: 16, z: 5 });
  assert.equal(f.props![0].keys.length, 3);
  f = putPropKey(f, 'car', { at: 50, x: 20, z: 5 });
  assert.equal(f.props![0].keys[3].at, filmLength(f));
  // (a key's time kept between its neighbours)
  f = setPropKey(f, 'car', 1, { at: 9 });
  assert.ok(f.props![0].keys[1].at < f.props![0].keys[2].at);
  f = removePropKey(f, 'car', 0);
  assert.equal(f.props![0].keys.length, 3);
  assert.deepEqual(filmProblems(f), []);
  let g = f;
  for (let i = 0; i < 3; i++) g = removePropKey(g, 'car', 0);
  assert.equal(g.props![0].keys.length, 1, 'one stays');
});

test('a route laid point by point: the first at the playhead, the rest on at the speed, up to the film’s end', () => {
  let f = filmWithCar();
  f = setDur(f, 1, 30);
  // (from the playhead at 2 s: the keys after it are taken off)
  f = routeTo(f, 'car', { x: 10, z: 0 }, 5, 2);
  assert.deepEqual(f.props![0].keys.map((k) => k.at), [1, 2]);
  f = routeTo(f, 'car', { x: 30, z: 0 }, 5);
  assert.ok(near(f.props![0].keys[2].at, 6));
  f = routeTo(f, 'car', { x: 30, z: 40 }, 4);
  assert.ok(near(f.props![0].keys[3].at, 16));
  // (past the film's end: at the end)
  f = routeTo(f, 'car', { x: 30, z: 400 }, 4);
  assert.equal(f.props![0].keys[4].at, filmLength(f));
  assert.deepEqual(filmProblems(f), []);
});

test('a route retimed runs at one speed, holds kept; a hold waits and puts the rest back', () => {
  let f = filmWithCar();
  f = setDur(f, 1, 30);
  f = retimeProp(f, 'car', 10);
  const k = f.props![0].keys;
  assert.ok(near(k[1].at - k[0].at, 2, 0.02));
  assert.ok(near(k[2].at - k[1].at, Math.hypot(20, 20, 1.5) / 10, 0.02));
  const before = f.props![0].keys.map((x) => x.at);
  f = holdPropKey(f, 'car', 1);
  const after = f.props![0].keys;
  assert.equal(after.length, 4);
  assert.ok(after[1].stop && after[2].stop);
  assert.equal(after[2].x, after[1].x);
  assert.ok(near(after[2].at - after[1].at, HOLD));
  assert.ok(near(after[3].at, before[2] + HOLD));
  // (the car stands still through the hold)
  const p = f.props![0];
  const mid = propAt(f, p, after[1].at + HOLD / 2);
  assert.ok(near(mid.x, after[1].x, 0.01) && mid.speed < 0.01);
  // (retimed again, the hold keeps its time)
  f = retimeProp(f, 'car', 5);
  const r = f.props![0].keys;
  assert.ok(near(r[2].at - r[1].at, HOLD));
});

test("a prop's keys keep step with the shots: stretched with a shot, moved on after it, run together where one goes", () => {
  const f = filmWithCar();
  // (shot 0 is 0 to 4 s: made 8 s, its key at 1 goes to 2, at 3 to 6, and the one at 6, in shot 1, on by 4)
  const longer = setDur(f, 0, 8);
  assert.deepEqual(longer.props![0].keys.map((k) => k.at), [2, 6, 10]);
  // (a shot put in first: every key on by its length)
  const added = addShot(f, -1, CAM);
  assert.deepEqual(added.props![0].keys.map((k) => k.at), [5, 7, 10]);
  // (shot 0 taken out: its keys run together at 0, the first kept; the rest back by 4)
  const gone = removeShot(f, 0);
  assert.deepEqual(gone.props![0].keys.map((k) => k.at), [0, 2]);
  for (const g of [longer, added, gone]) assert.deepEqual(filmProblems(g), []);
});

test('a prop taken out: the shots that rode with it keep their camera where it was at their start', () => {
  let f = filmWithCar();
  f = setShot(f, 1, { follow: { subject: { kind: 'prop', id: 'car' }, how: 'ride' }, keys: [{ at: 0, pos: [-6, 2, 0], target: [4, 1, 0] }] });
  const was = cameraAt(f, 4);
  const g = removeProp(f, 'car');
  assert.equal(g.props, undefined);
  assert.equal(g.shots[1].follow, undefined);
  const c = cameraAt(g, 4);
  assert.ok(c.pos.every((v, i) => near(v, was.pos[i], 0.02)));
  assert.deepEqual(filmProblems(g), []);
});

test('props read back sound, and copied out as code read back the same', () => {
  const f = setShot(filmWithCar(), 0, { follow: { subject: { kind: 'prop', id: 'car' }, how: 'aim' } });
  const back = cleanFilm(JSON.parse(JSON.stringify(f)))!;
  assert.deepEqual(back.props, f.props);
  assert.deepEqual(back.shots[0].follow, f.shots[0].follow);
  // (a bad model and paint mended, keys out of order or broken left out, a follow of a prop that isn't there dropped)
  const raw = JSON.parse(JSON.stringify(f));
  raw.props[0].model = 'police';
  raw.props[0].paint = 'gold';
  raw.props[0].keys.splice(1, 0, { at: 0.5, x: 1, z: 1 }, { at: 'x', x: 1, z: 1 });
  raw.props.push({ id: 'car', kind: 'drone', keys: [{ at: 0, x: 0, z: 0, lift: 9999 }] });
  const mended = cleanFilm(raw)!;
  assert.equal(mended.props![0].model, 'muscle');
  assert.equal(mended.props![0].paint, 'red');
  assert.deepEqual(mended.props![0].keys.map((k) => k.at), [1, 3, 6]);
  assert.equal(mended.props![1].id, 'car-2');
  assert.equal(mended.props![1].keys[0].lift, 200);
  assert.deepEqual(filmProblems(mended), []);
  const orphan = cleanFilm({ ...raw, props: [] })!;
  assert.equal(orphan.shots[0].follow, undefined);
  const src = filmSource(copyFilm(f));
  const body = src.slice(src.indexOf('= ') + 2).replace(/;\s*$/, '');
  assert.deepEqual(new Function(`return (${body});`)(), JSON.parse(JSON.stringify(f)));
});

test("a car's route into the river or a building is found", () => {
  // (across the river from its north side to its south)
  let x = -60;
  while (!inWater(x, 100) && x < 600) x += 10;
  assert.ok(inWater(x, 100));
  let f = newFilm('f', CAM);
  f = setDur(f, 0, 10);
  f = addProp(f, 'car', { x, z: 40 }, 0);
  f = putPropKey(f, 'car', { at: 10, x, z: 160 });
  const w = propWarnings(f);
  assert.ok(w.some((x) => x.why === 'water'));
  // (a drone flies over the water)
  const drone = { ...f, props: f.props!.map((p) => ({ ...p, kind: 'drone' as const, model: undefined, paint: undefined })) };
  assert.ok(!propWarnings(drone).some((x) => x.why === 'water'));
  assert.ok(propWarnings(f, () => true).some((x) => x.why === 'solid'));
});

test('a move from where the camera stands: an orbit keeps its distance and sets off to the side it says', () => {
  const d0 = Math.hypot(CAM.pos[0] - CAM.target[0], CAM.pos[2] - CAM.target[2]);
  for (const m of ['orbitL', 'orbitR'] as const) {
    const ks = moveKeys(m, CAM.pos, CAM.target, 4);
    assert.ok(near(ks[0].pos[0], CAM.pos[0]) && near(ks[0].pos[2], CAM.pos[2]));
    assert.equal(ks[ks.length - 1].at, 4);
    for (const k of ks) assert.ok(near(Math.hypot(k.pos[0] - CAM.target[0], k.pos[2] - CAM.target[2]), d0, 0.02));
    // (looking east from x 10 to x 40: its left is -z)
    assert.ok(m === 'orbitL' ? ks[1].pos[2] < CAM.pos[2] : ks[1].pos[2] > CAM.pos[2]);
  }
  const up = moveKeys('craneUp', CAM.pos, CAM.target, 4);
  assert.ok(up[1].pos[1] > up[0].pos[1] && up[0].stop && up[1].stop);
  const down = moveKeys('craneDown', CAM.pos, CAM.target, 4);
  assert.ok(near(down[1].pos[1], CAM.pos[1]) && down[0].pos[1] > CAM.pos[1]);
  const push = moveKeys('pushIn', CAM.pos, CAM.target, 4);
  const dist = (p: number[]) => Math.hypot(p[0] - CAM.target[0], p[1] - CAM.target[1], p[2] - CAM.target[2]);
  assert.ok(dist(push[1].pos) < dist(push[0].pos) * 0.6);
  assert.ok(dist(moveKeys('pullOut', CAM.pos, CAM.target, 4)[1].pos) > dist(CAM.pos) * 1.4);
  const pass = moveKeys('passL', CAM.pos, CAM.target, 4);
  assert.ok(near(pass[1].pos[2], CAM.pos[2]) && pass[0].pos[2] > CAM.pos[2] && pass[2].pos[2] < CAM.pos[2]);
  const over = moveKeys('flyOver', CAM.pos, CAM.target, 4);
  // (it passes over what it looked at half-way, east of where it started)
  assert.ok(near(over[1].pos[0], CAM.target[0], 0.05) && over[1].pos[1] >= CAM.target[1] + 6 - 0.01);
  for (const m of MOVES) {
    const f = applyMove(newFilm('f', CAM), 0, m, CAM, null);
    assert.deepEqual(filmProblems(f), [], m);
    assert.equal(f.shots[0].keys[f.shots[0].keys.length - 1].at, f.shots[0].dur);
  }
});

test('a move on a shot that rides with something circles the thing itself, wherever it goes', () => {
  let f = filmWithCar();
  f = setShot(f, 0, { follow: { subject: { kind: 'prop', id: 'car' }, how: 'ride' } });
  const p = f.props![0];
  // (the camera framed 8 m behind the car and 3 up at 1.5 s, looking at it)
  const pose = propAt(f, p, 1.5);
  const cam: CamNow = { pos: fromFrame(pose, [-8, 3, 0]), target: fromFrame(pose, [0, 1, 0]), fov: 42 };
  f = applyMove(f, 0, 'orbitL', cam, pose);
  for (const t of [0.5, 2, 3.5]) {
    const c = cameraAt(f, t);
    const q = propAt(f, p, t);
    assert.ok(near(Math.hypot(c.pos[0] - q.x, c.pos[2] - q.z), 8, 0.1), `${t}`);
  }
});
