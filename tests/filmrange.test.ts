// A film's range scene (filmrange.ts, film.ts, filmedit.ts; docs/film-plan.md Phase 6): Degen on a mark taking the
// patrol drones down by target practice's own rules from a seed, the same every time; only drones are hit; the film
// slows by itself as each falls, and the city with it; it composes with the fight's slow motion; the range's cameras;
// caught where Degen would be at the range and elsewhere at once; and it reads back sound.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { actionAtFilm, actionClash, actionSpan, actionTime, basePace, cameraAt, cityPace, fightTime, filmProblems, paceAt, subjectPose, type Film, type PropKey } from '../src/scripts/city3d/film';
import { addRange, cleanFilm, dropRange, newFilm, propWarnings, rangeShot, setDur, setRange, subjectFor, subjectName, type CamNow } from '../src/scripts/city3d/filmedit';
import { degenAt, droneAt, DRONE_STRIDE, EYE, FALL, hitSparks, HANDS, RANGE_FRAMES, RANGE_MARK, RANGE_MOST, RANGE_OVER, rangeFilmSeconds, rangeMoments, rangePose, rangeRun, rangeSeconds, recentShots, recoilAt, SLOW_DOWN, watchedDrone, type FilmRange } from '../src/scripts/city3d/filmrange';
import { DRONES, TICK, WEAPONS } from '../src/scripts/city3d/combat-sim';
import { groundUnder } from '../src/scripts/city3d/freecam';

const CAM: CamNow = { pos: [10, 20, 30], target: [40, 5, 30], fov: 42 };
const near = (a: number, b: number, e = 1e-6) => Math.abs(a - b) < e;
const film = (dur = 30): Film => setDur(newFilm('f', CAM), 0, dur);
const RANGE: FilmRange = { at: 2, ...RANGE_MARK, gun: 'rifle', clock: 0, seed: 1 };

test('the same seed is the same scene; drones come down, and nothing else is hit', () => {
  const a = rangeRun(RANGE);
  assert.equal(a, rangeRun({ ...RANGE }), 'worked out once');
  assert.equal(a.ticks, Math.round(RANGE_MOST / TICK) + 1);
  assert.equal(a.drones.length, a.ticks * DRONES.length * DRONE_STRIDE);
  assert.ok(a.downs.length >= 2, 'drones come down');
  assert.ok(a.downs[0].tick * TICK < 2, 'the first soon after he starts');
  assert.ok(a.shots.length >= a.downs.length);
  // (every hit is on a drone, and a drone is down only after enough hits to bring it down)
  for (const h of a.hits) assert.ok(h.drone >= 0 && h.drone < DRONES.length);
  for (const d of a.downs) assert.ok(a.hits.some((h) => h.drone === d.drone && h.tick <= d.tick));
  // (he shoots only at what's in reach, from his eye)
  for (const s of a.shots) {
    assert.ok(near(s.from[1], a.ground + EYE, 0.05) || s.from[1] > a.ground, 'from him');
    if (s.drone >= 0) assert.ok(Math.hypot(s.to[0] - RANGE.x, s.to[2] - RANGE.z) < HANDS.far + 1);
  }
  assert.equal(a.ground, groundUnder(RANGE.x, RANGE.z));
  // (another gun or clock, another scene; the semi-auto fires once a pull)
  const dmr = rangeRun({ ...RANGE, gun: 'dmr' });
  assert.notDeepEqual(dmr.shots.map((s) => s.tick), a.shots.map((s) => s.tick));
  assert.equal(WEAPONS.dmr.auto, false);
  for (let i = 1; i < dmr.shots.length; i++) assert.ok(dmr.shots[i].tick - dmr.shots[i - 1].tick > 1);
  const later = rangeRun({ ...RANGE, clock: 20 });
  assert.notDeepEqual(later.downs.map((d) => d.tick), a.downs.map((d) => d.tick));
});

test('between ticks Degen turns smoothly; a drone down falls, spinning, and lands', () => {
  const a = rangeRun(RANGE);
  const m = degenAt(a, 10.5);
  const [p, q] = [degenAt(a, 10), degenAt(a, 11)];
  assert.ok(Math.min(p.yaw, q.yaw) - 1e-9 <= m.yaw && m.yaw <= Math.max(p.yaw, q.yaw) + 1e-9);
  assert.deepEqual(degenAt(a, -5), a.degen[0]);
  assert.deepEqual(degenAt(a, 1e6), a.degen.at(-1));
  // (on target when he fires: the shot goes where he's facing)
  const shot = a.shots.find((s) => s.drone >= 0)!;
  const d = degenAt(a, shot.tick);
  const dir = Math.atan2(shot.to[0] - shot.from[0], shot.to[2] - shot.from[2]);
  assert.ok(Math.abs(Math.atan2(Math.sin(dir - d.yaw), Math.cos(dir - d.yaw))) < 0.15);
  // (a drone up flies its loop; down, it falls from where it was hit and lies on the ground)
  const dn = a.downs[0];
  const before = droneAt(a, dn.drone, dn.tick - 1);
  assert.ok(before.up && !before.falling);
  const fall = droneAt(a, dn.drone, dn.tick + 6);
  assert.ok(!fall.up && fall.falling && fall.y < dn.at[1]);
  assert.ok(near(fall.y, dn.at[1] - (FALL.g / 2) * (6 * TICK) ** 2, 1e-4));
  const landed = droneAt(a, dn.drone, dn.tick + 4 / TICK);
  assert.ok(!landed.falling && landed.crash > 0 && near(landed.y, a.ground + 0.1));
  assert.ok(fall.heading !== dn.heading, 'spinning');
});

test('slow motion round each takedown; the film and the city slow with it', () => {
  const a = rangeRun(RANGE);
  assert.equal(a.zones.length, a.downs.length);
  assert.deepEqual(a.zones[0], { at: a.downs[0].tick * TICK, ...SLOW_DOWN });
  // (the clock maps both ways, and runs slow through a takedown)
  for (const b of [0.3, 1, 2.5, 6]) assert.ok(near(rangeFilmSeconds(RANGE, rangeSeconds(RANGE, b)), b, 1e-3));
  const z = a.zones[0].at;
  const b0 = rangeFilmSeconds(RANGE, z);
  assert.ok(rangeSeconds(RANGE, b0 + 0.2) - rangeSeconds(RANGE, b0) < 0.2 * 0.6, 'slow at the fall');
  assert.equal(rangeSeconds({ ...RANGE, slow: false }, 3), 3);
  // In a film: the scene's time from its start; the film slows there
  // (long enough for the whole record, slowed)
  const f: Film = { ...film(40), range: RANGE };
  assert.equal(actionTime(f, 'range', 1), -1);
  assert.ok(near(actionTime(f, 'range', 2 + b0), z, 1e-3));
  assert.ok(cityPace(f, 15) < basePace(f, 15), 'the city slowed');
  for (const m of rangeMoments(a)) assert.ok(near(actionTime(f, 'range', actionAtFilm(f, 'range', m.at)), m.at, 1e-3));
});

test('a fight and a range scene in one film: each slows the pace from its own start, and each maps back', () => {
  const f0 = film(60);
  const f: Film = { ...f0, fight: { foe: 'medium', seed: 4, at: 30 }, range: { ...RANGE, at: 3 } };
  // (the fight starts later: before it, the pace is the range's alone)
  const onlyRange: Film = { ...f0, range: f.range };
  assert.ok(near(cityPace(f, 20), cityPace(onlyRange, 20)));
  assert.ok(cityPace(f, 50) < cityPace(onlyRange, 50), 'the fight slows it more');
  // (each scene's own time reads back through both)
  for (const s of [0.5, 2, 5]) assert.ok(near(actionTime(f, 'range', actionAtFilm(f, 'range', s)), s, 1e-3));
  for (const s of [1, 5, 12]) assert.ok(near(fightTime(f, actionAtFilm(f, 'fight', s)), s, 1e-3));
  assert.ok(near(paceAt(f, basePace(f, 12)), 12));
});

test('on screen from the shot it starts in to the last shot on it; Degen can only be in one place', () => {
  const f0 = film(30);
  const shots = [{ ...f0.shots[0], dur: 5 }, { ...f0.shots[0], id: 's2', dur: 10 }, { ...f0.shots[0], id: 's3', dur: 15 }];
  const f: Film = { ...f0, shots, range: { ...RANGE, at: 7 } };
  assert.deepEqual(actionSpan(f, 'range'), [5, 15]);
  const on3 = rangeShot(f, 2, 'Wide');
  assert.deepEqual(actionSpan(on3, 'range'), [5, 30], 'to the last shot following it');
  assert.deepEqual(filmProblems(f), []);
  // (Degen walking somewhere else then)
  const walk: PropKey[] = [
    { at: 0, x: 0, z: 0 },
    { at: 9, x: 9, z: 0 },
  ];
  const twice: Film = { ...f, props: [{ id: 'd', name: 'Degen', kind: 'degen', keys: walk }] };
  assert.equal(actionClash(twice).length, 1);
  assert.ok(filmProblems(twice).some((p) => p.includes('at the range and elsewhere')));
  assert.ok(propWarnings(twice).some((w) => w.why === 'scene' && w.prop === 'd'));
  // (a fight at the same time: the two scenes clash)
  const both: Film = { ...f, fight: { foe: 'easy', seed: 3, at: 8 } };
  assert.ok(actionClash(both).some((c) => c.id === 'fight' && c.kind === 'range'));
  assert.ok(filmProblems(both).some((p) => p.includes('the fight and the range')));
  // (broken ones are problems)
  assert.ok(filmProblems({ ...f, range: { ...RANGE, gun: 'laser' as never } }).length);
  assert.ok(filmProblems({ ...f, range: { ...RANGE, at: 99 } }).length);
  assert.ok(filmProblems({ ...f, range: { ...RANGE, seed: 0.5 } }).length);
});

test("the range's cameras: on Degen, the drone or both, and a shot put on one", () => {
  const a = rangeRun(RANGE);
  const me = rangePose(a, RANGE, 'degen', 1);
  assert.deepEqual([me.x, me.y, me.z], [RANGE.x, a.ground, RANGE.z]);
  // (the drone he's after; between them, half way)
  const u = 1 / TICK;
  const i = watchedDrone(a, u);
  const dr = droneAt(a, i, u);
  const dp = rangePose(a, RANGE, 'drone', 1);
  assert.deepEqual([dp.x, dp.y, dp.z], [dr.x, dr.y, dr.z]);
  const both = rangePose(a, RANGE, 'both', 1);
  assert.ok(near(both.x, (RANGE.x + dr.x) / 2) && near(both.z, (RANGE.z + dr.z) / 2));
  // (smoothed: his aim's twitches don't shake it)
  let most = 0;
  for (let t = 0.5; t < 6; t += 1 / 30) {
    const d = rangePose(a, RANGE, 'degen', t + 1 / 30).yaw - rangePose(a, RANGE, 'degen', t).yaw;
    most = Math.max(most, Math.abs(Math.atan2(Math.sin(d), Math.cos(d))));
  }
  assert.ok(most < 0.2, `turns at most ${most} a frame`);
  // A shot on one: following the range, keys from the framing; through the film's subject
  const f0: Film = { ...film(10), range: RANGE };
  for (const [name, fr] of RANGE_FRAMES) {
    const f = rangeShot(f0, 0, name);
    assert.deepEqual(f.shots[0].follow, { subject: { kind: 'range', who: fr.who }, how: fr.how });
    assert.deepEqual(f.shots[0].keys[0].pos, fr.pos);
  }
  // (a camera riding a drone that's down is kept over the ground)
  const under = rangeShot(f0, 0, 'Under');
  for (let t = 0; t < 10; t += 0.25) {
    const c = cameraAt(under, t);
    assert.ok(c.pos[1] >= groundUnder(c.pos[0], c.pos[2]) + RANGE_OVER - 1e-6, `over the ground at ${t}`);
  }
  assert.ok(subjectPose(f0, { kind: 'range', who: 'degen' }, 4));
  assert.equal(subjectPose(film(10), { kind: 'range', who: 'degen' }, 4), null);
  assert.deepEqual(subjectFor('range:drone', [0, 0]), { kind: 'range', who: 'drone' });
  assert.equal(subjectName({ kind: 'range', who: 'both' }), 'range:both');
  assert.equal(subjectFor('range:nobody', [0, 0]), undefined);
  assert.ok(filmProblems({ ...rangeShot(f0, 0, 'Wide'), range: undefined }).some((p) => p.includes('no such one at the range')));
});

test('the effects: the shots, the kick, the sparks where they land; none when turned off', () => {
  const a = rangeRun(RANGE);
  const s0 = a.shots[0].tick * TICK;
  assert.equal(recentShots(a, s0 - 0.01, 1).length, 0);
  assert.equal(recentShots(a, s0 + 0.01, 0.05).length, 1);
  assert.ok(recoilAt(a, s0 + 0.01) > 0.5 && recoilAt(a, s0 + 0.6) < 0.05);
  const h = a.hits[0];
  assert.equal(hitSparks(a, h.tick * TICK + 0.02).length >= 1, true);
  assert.equal(hitSparks(a, h.tick * TICK + 0.02, { fx: false }).length, 0);
});

test('a range scene is added, changed, taken out, and reads back sound', () => {
  const f = addRange(film(20), 4);
  assert.deepEqual(f.range, { at: 4, ...RANGE_MARK, gun: 'rifle', clock: 0, seed: 1 });
  const g = setRange(f, { gun: 'revolver', clock: 12.345, x: 20, slow: false, fx: false, at: 99 });
  assert.equal(g.range!.gun, 'revolver');
  assert.equal(g.range!.clock, 12.35);
  assert.equal(g.range!.x, 20);
  assert.equal(g.range!.slow, false);
  assert.equal(g.range!.fx, false);
  assert.ok(g.range!.at < 20);
  assert.equal(setRange(g, { slow: true }).range!.slow, undefined);
  assert.equal(setRange(f, { gun: 'laser' as never }).range!.gun, 'rifle');
  const on = rangeShot(g, 0, 'Drone');
  assert.equal(on.shots[0].follow?.subject.kind, 'range');
  const gone = dropRange(on);
  assert.equal(gone.range, undefined);
  assert.equal(gone.shots[0].follow, undefined);
  // (kept and read back as it was; broken, left out, and a shot on it follows nothing)
  const back = cleanFilm(JSON.parse(JSON.stringify(on)));
  assert.deepEqual(back?.range, on.range);
  assert.deepEqual(back?.shots[0].follow, on.shots[0].follow);
  const broken = cleanFilm(JSON.parse(JSON.stringify({ ...on, range: { ...on.range, gun: 'laser' } })));
  assert.equal(broken?.range, undefined);
  assert.equal(broken?.shots[0].follow, undefined);
});
