// Director's mode's rules (filmedit.ts; docs/film-plan.md Phase 3): a key put down from where the camera is comes back
// to the same place, in a followed thing's frame too; shots added, copied, moved and taken out; a shot's length changed
// with its keys and cards stretched; keys put down and taken out keep a shot sound; what's kept in the browser read back
// sound whatever was stored; and a film copied out as code reads back as the same film.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cameraAt, filmProblems, fromFrame, type Film, type SubjectPose } from '../src/scripts/city3d/film';
import { FILMS } from '../src/scripts/city3d/films';
import { holdKey, moveKey, pathWarnings, setKey, addCard, addShot, cleanFilm, cleanFilms, copyFilm, dupShot, filmSource, freeId, keepFilm, keyFrom, moveShot, newFilm, packFilms, putKey, removeCard, removeKey, refollow, removeShot, setCard, setDur, setShot, subjectFor, subjectName, toFrame, MAX_TEXT, type CamNow } from '../src/scripts/city3d/filmedit';
import { BACKUP_KEYS } from '../src/scripts/city3d/backup';
import { FILMS_KEY } from '../src/scripts/city3d/filmedit';
import { inWater, WATER_Y } from '../src/scripts/city3d/river';

const CAM: CamNow = { pos: [10, 20, 30], target: [40, 5, 30], fov: 42 };
const near = (a: number[], b: number[], e = 0.011) => a.every((v, i) => Math.abs(v - b[i]) < e);

test('a point into a followed thing’s frame and back is where it was, whichever way it faces', () => {
  for (const yaw of [0, 0.7, Math.PI / 2, 2.5, -1.2]) {
    const p: SubjectPose = { x: 5, y: 2, z: -7, yaw };
    const w: [number, number, number] = [12, 9, 3];
    assert.ok(near(fromFrame(p, toFrame(p, w)), w, 1e-9));
  }
});

test("a new film is one still shot where the camera stands, and it's sound", () => {
  const f = newFilm('mine', CAM);
  assert.equal(f.shots.length, 1);
  assert.deepEqual(filmProblems(f), []);
  const c = cameraAt(f, 1);
  assert.ok(near(c.pos, CAM.pos) && near(c.target, CAM.target));
});

test('a key put down from the camera puts the camera back there, riding or aiming at what a shot follows', () => {
  for (const how of ['ride', 'aim'] as const) {
    let f = newFilm('f', CAM);
    f = setShot(f, 0, { follow: { subject: { kind: 'car', near: [100, 50] }, how } });
    const pose: SubjectPose = { x: 100, y: 0, z: 50, yaw: 0.9 };
    const k = keyFrom(f, f.shots[0], 0, CAM, pose);
    f = putKey(f, 0, k);
    const c = cameraAt(f, 0, () => pose);
    assert.ok(near(c.pos, CAM.pos), `${how} pos`);
    assert.ok(near(c.target, CAM.target), `${how} target`);
  }
});

test("a key's lens is left out when it's the film's", () => {
  const f = newFilm('f', CAM);
  assert.equal(keyFrom(f, f.shots[0], 0, CAM, null).fov, undefined);
  assert.equal(keyFrom(f, f.shots[0], 0, { ...CAM, fov: 30 }, null).fov, 30);
});

test('keys put down part-way: the camera moves there and holds; the first stays at 0 and the last at the end', () => {
  let f = newFilm('f', CAM);
  const later: CamNow = { pos: [20, 20, 30], target: [50, 5, 30], fov: 42 };
  f = putKey(f, 0, keyFrom(f, f.shots[0], 2, later, null));
  assert.deepEqual(f.shots[0].keys.map((k) => k.at), [0, 2, 4]);
  assert.deepEqual(filmProblems(f), []);
  assert.ok(near(cameraAt(f, 2).pos, later.pos) && near(cameraAt(f, 3.999999).pos, later.pos));
  // (the same moment again replaces it)
  f = putKey(f, 0, keyFrom(f, f.shots[0], 2.02, CAM, null));
  assert.equal(f.shots[0].keys.length, 3);
  // (taking out the last: the one before takes its place at the end; the first: the next at 0)
  const a = removeKey(f, 0, 2);
  assert.deepEqual(a.shots[0].keys.map((k) => k.at), [0, 4]);
  const b = removeKey(f, 0, 0);
  assert.deepEqual(b.shots[0].keys.map((k) => k.at), [0, 4]);
  assert.deepEqual(filmProblems(a), []);
  assert.deepEqual(filmProblems(b), []);
  // (the only key stays)
  const one = newFilm('g', CAM);
  assert.equal(removeKey(one, 0, 0), one);
});

test("a shot's length changed: its keys and cards stretched to fit, and it stays sound", () => {
  let f = newFilm('f', CAM);
  f = putKey(f, 0, keyFrom(f, f.shots[0], 1, { ...CAM, pos: [12, 20, 30] }, null));
  f = addCard(f, 0, 1);
  f = setShot(f, 0, { fadeIn: 1, fadeOut: 1 });
  const g = setDur(f, 0, 8);
  assert.equal(g.shots[0].dur, 8);
  assert.deepEqual(g.shots[0].keys.map((k) => k.at), [0, 2, 8]);
  assert.deepEqual([g.shots[0].cards![0].from, g.shots[0].cards![0].to], [2, 6]);
  assert.deepEqual(filmProblems(g), []);
  assert.deepEqual(filmProblems(setDur(f, 0, 1)), []);
});

test('shots added, copied, moved and taken out, each id once, and a film keeps one at least', () => {
  let f = newFilm('f', CAM);
  f = addShot(f, 0, CAM);
  f = dupShot(f, 1);
  assert.equal(f.shots.length, 3);
  assert.equal(new Set(f.shots.map((s) => s.id)).size, 3);
  const ids = f.shots.map((s) => s.id);
  const m = moveShot(f, 0, 1);
  assert.deepEqual(m.shots.map((s) => s.id), [ids[1], ids[0], ids[2]]);
  assert.equal(moveShot(f, 0, -1), f);
  let r = removeShot(f, 1);
  r = removeShot(r, 0);
  assert.equal(r.shots.length, 1);
  assert.equal(removeShot(r, 0), r);
  // (the old film as it was: every edit a new one)
  assert.equal(f.shots.length, 3);
  assert.deepEqual(filmProblems(f), []);
});

test("cards: added inside their shot, words kept to one short line, taken out", () => {
  let f = newFilm('f', CAM);
  f = addCard(f, 0, 3.9);
  const c = f.shots[0].cards![0];
  assert.ok(c.from >= 0 && c.to <= f.shots[0].dur && c.to > c.from);
  f = setCard(f, 0, 0, { text: `  two\nlines ${'x'.repeat(80)}` });
  assert.ok(!f.shots[0].cards![0].text!.includes('\n'));
  assert.ok(f.shots[0].cards![0].text!.length <= MAX_TEXT);
  assert.deepEqual(filmProblems(f), []);
  f = removeCard(f, 0, 0);
  assert.equal(f.shots[0].cards, undefined);
});

test('what a shot follows, by the name the editor gives it, and back', () => {
  for (const n of ['car', 'deck', 'boat', 'mono', 'wheel3', 'flight:jet-a']) assert.equal(subjectName(subjectFor(n, [1, 2])), n);
  assert.equal(subjectFor('', [0, 0]), undefined);
});

test('ids: free ones made from a name', () => {
  assert.equal(freeId('Shot', []), 'shot');
  assert.equal(freeId('shot', ['shot', 'shot-2']), 'shot-3');
  assert.equal(freeId('!!', []), 'shot');
});

test("what's kept in the browser reads back sound, whatever was stored", () => {
  for (const junk of [null, 3, 'x', {}, { films: 'x' }, { films: [null, 1, {}, { shots: [] }, { shots: [{ dur: -1, keys: [] }] }] }]) assert.deepEqual(cleanFilms(junk), []);
  const films = cleanFilms(JSON.parse(JSON.stringify(packFilms(FILMS))));
  assert.equal(films.length, FILMS.length);
  for (const f of films) assert.deepEqual(filmProblems(f), []);
  assert.deepEqual(films[0], FILMS[0]);
  // (the way down's: anything wrong in it left out, and nobody under the street but down there)
  const down = { ...FILMS[0], row: { open: 'x', way: [9, 2], lamps: { at: 5, each: NaN } }, props: [{ id: 'd', name: 'D', kind: 'degen', keys: [{ at: 1, x: 0, z: 0, lift: -5 }, { at: 3, x: 1, z: 0 }] }] };
  const up = cleanFilm(down)!;
  assert.ok(up.row === undefined && !up.props![0].keys[0].lift);
  // (a broken key or card left out, a number out of range brought in)
  const bad = cleanFilm({ id: 'b', shots: [{ dur: 999, keys: [{ at: 0, pos: [0, 5, 0], target: [9, 5, 0], fov: 400 }, { at: 1, pos: 'x' }], speed: 50, cards: [{ kind: 'title', from: 0, to: 1, text: 'Hi' }, { from: 'x' }] }] })!;
  assert.equal(bad.shots[0].dur, 60);
  assert.equal(bad.shots[0].keys.length, 1);
  assert.equal(bad.shots[0].keys[0].fov, 90);
  assert.equal(bad.shots[0].speed, 2);
  assert.equal(bad.shots[0].cards!.length, 1);
  // (a shot setting the clock: the film is given one)
  assert.ok(cleanFilm({ shots: [{ dur: 2, clock: 50, keys: [{ at: 0, pos: [0, 5, 0], target: [9, 5, 0] }] }] })!.clock !== undefined);
});

test('a film kept replaces its own, the newest first', () => {
  const a = newFilm('a', CAM);
  const b = newFilm('b', CAM);
  const kept = keepFilm(keepFilm(keepFilm([], a), b), { ...a, name: 'Again' });
  assert.deepEqual(kept.map((f) => f.id), ['a', 'b']);
  assert.equal(kept[0].name, 'Again');
});

test('a film copied out as code reads back as the same film', () => {
  for (const f of [...FILMS, addCard(newFilm("it's", CAM), 0, 0)]) {
    const src = filmSource(copyFilm(f));
    const body = src.slice(src.indexOf('= ') + 2).replace(/;\s*$/, '');
    // (the code is a plain object literal: read it as one)
    const back = new Function(`return (${body});`)() as Film;
    assert.deepEqual(back, JSON.parse(JSON.stringify(f)));
  }
});

test('the films kept go in the save’s backup', () => {
  assert.ok((BACKUP_KEYS as readonly string[]).includes(FILMS_KEY));
});

test('a shot given something else to follow keeps its camera where it was at that moment', () => {
  let f = newFilm('f', CAM);
  const was: SubjectPose = { x: 30, y: 0, z: 10, yaw: 0.4 };
  const now: SubjectPose = { x: -20, y: 3.8, z: 60, yaw: 2.2 };
  const steps: [Parameters<typeof refollow>[2], SubjectPose | null, SubjectPose | null][] = [
    [{ subject: { kind: 'car', near: [30, 10] }, how: 'ride' }, null, was],
    [{ subject: { kind: 'boat', near: [-20, 60] }, how: 'aim' }, was, now],
    [{ subject: { kind: 'boat', near: [-20, 60] }, how: 'ride' }, now, now],
    [undefined, now, null],
  ];
  for (const [follow, a, b] of steps) {
    f = refollow(f, 0, follow, a, b);
    const c = cameraAt(f, 0, () => b);
    assert.ok(near(c.pos, CAM.pos) && near(c.target, CAM.target), JSON.stringify(follow));
  }
  assert.equal(f.shots[0].follow, undefined);
});

test('a key dragged in time stays between its neighbours; the first and last stay put', () => {
  let f = newFilm('f', CAM);
  f = putKey(f, 0, keyFrom(f, f.shots[0], 2, { ...CAM, pos: [15, 20, 30] }, null));
  assert.equal(moveKey(f, 0, 1, 3).shots[0].keys[1].at, 3);
  assert.ok(moveKey(f, 0, 1, 99).shots[0].keys[1].at < 4);
  assert.ok(moveKey(f, 0, 1, -5).shots[0].keys[1].at > 0);
  assert.equal(moveKey(f, 0, 0, 1), f);
  assert.equal(moveKey(f, 0, 2, 1), f);
  assert.deepEqual(filmProblems(moveKey(f, 0, 1, 99)), []);
});

test("a key's numbers changed: lens and tilt kept in range, taken off when unset; the tilt from the camera", () => {
  const f = newFilm('f', CAM);
  const g = setKey(f, 0, 0, { fov: 200, roll: -300, stop: true });
  assert.deepEqual([g.shots[0].keys[0].fov, g.shots[0].keys[0].roll, g.shots[0].keys[0].stop], [90, -90, true]);
  const h = setKey(g, 0, 0, { fov: undefined, roll: undefined, stop: undefined });
  assert.deepEqual(Object.keys(h.shots[0].keys[0]).sort(), ['at', 'pos', 'target']);
  assert.equal(keyFrom(f, f.shots[0], 0, { ...CAM, roll: 12.345 }, null).roll, 12.35);
  assert.equal(keyFrom(f, f.shots[0], 0, { ...CAM, roll: 0.01 }, null).roll, undefined);
});

test('the path’s warnings: under the ground, past the wall, inside a building, each a stretch in its shot', () => {
  const f = newFilm('f', CAM);
  const at = (pos: [number, number, number]) => () => ({ pos, target: [0, 0, 0] as [number, number, number], fov: 40, roll: 0, index: 0 });
  assert.deepEqual(pathWarnings(f, at([10, 30, 30])), []);
  const under = pathWarnings(f, at([10, -5, 30]));
  assert.equal(under.length, 1);
  assert.equal(under[0].why, 'ground');
  assert.equal(under[0].from, 0);
  assert.ok(under[0].to > 3.9);
  assert.equal(pathWarnings(f, at([1e5, 30, 30]))[0].why, 'wall');
  // (a building only where the city says, and only for the stretch it's in)
  const inside = pathWarnings(f, (t) => at([10, 30, 30])(), (p) => p[1] > 0);
  assert.equal(inside[0].why, 'solid');
  const part = pathWarnings(f, (t) => at([t < 2 ? 10 : 1e5, 30, 30])());
  assert.ok(part[0].from >= 1.9 && part[0].from <= 2.1);
});

test('what a key and a shot hold now reads back: tilt, stopping, the sky and rain', () => {
  const f = cleanFilm({ rain: true, shots: [{ dur: 2, time: 'sunset', rain: false, keys: [{ at: 0, pos: [0, 5, 0], target: [9, 5, 0], roll: 15, stop: true }, { at: 2, pos: [1, 5, 0], target: [9, 5, 0], stop: 'yes' }] }] })!;
  assert.equal(f.rain, true);
  assert.deepEqual([f.shots[0].time, f.shots[0].rain], ['sunset', false]);
  assert.deepEqual([f.shots[0].keys[0].roll, f.shots[0].keys[0].stop, f.shots[0].keys[1].stop], [15, true, undefined]);
});

test('a key held: a copy a while later, both stopping, the camera still between them; at the end too', () => {
  let f = newFilm('f', CAM);
  f = putKey(f, 0, keyFrom(f, f.shots[0], 2, { ...CAM, pos: [15, 20, 30] }, null));
  const g = holdKey(f, 0, 1);
  assert.deepEqual(g.shots[0].keys.map((k) => [k.at, !!k.stop]), [[0, false], [2, true], [3, true], [4, false]]);
  assert.ok(near(cameraAt(g, 2.5).pos, [15, 20, 30], 1e-9));
  assert.deepEqual(filmProblems(g), []);
  // (on the last key: room made before it; on a still shot's only key: a copy at its end)
  const end = holdKey(f, 0, 2);
  assert.deepEqual(filmProblems(end), []);
  assert.ok(near(cameraAt(end, 3.5).pos, cameraAt(end, 3.999).pos, 1e-9));
  const one = holdKey(newFilm('g', CAM), 0, 0);
  assert.deepEqual(one.shots[0].keys.map((k) => k.at), [0, 4]);
  assert.deepEqual(filmProblems(one), []);
});

test("low over the river is over its water, not under the ground; under the water is", () => {
  const f = newFilm('f', CAM);
  const at = (pos: [number, number, number]) => () => ({ pos, target: [0, 0, 0] as [number, number, number], fov: 40, roll: 0, index: 0 });
  // (the trailer's boat shot: down the river at its middle, a metre over the water)
  const [x, z] = [-60, 100];
  assert.ok(inWater(x, z));
  assert.deepEqual(pathWarnings(f, at([x, WATER_Y + 0.8, z])), []);
  assert.equal(pathWarnings(f, at([x, WATER_Y - 0.5, z]))[0]?.why, 'ground');
});
