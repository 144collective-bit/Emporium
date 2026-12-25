// A film's race (filmrace.ts, film.ts, filmedit.ts; docs/film-plan.md Phase 7): Degen and seven of the grid's regulars
// round Riverside Raceway by the karts' own rules from a seed, the same every time; its moments (the GO, the places he
// gains, the crest over the tunnel's hill, the flag); the film slows by itself over the crest and at the flag, the city
// with it, but a shot putting the race on to a moment doesn't move the city; its cameras; caught where Degen would be
// in the race and elsewhere at once; and it reads back sound.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { actionClash, actionSpan, basePace, cameraAt, cityClock, cityPace, filmProblems, raceAtFilm, raceClock, subjectPose, type Film } from '../src/scripts/city3d/film';
import { addRace, addRange, cleanFilm, dropRace, newFilm, raceAt, raceShot, setDur, setRace, subjectFor, subjectName, type CamNow } from '../src/scripts/city3d/filmedit';
import { crestOf, kartAt, RACE_COUNT, RACE_FRAMES, RACE_MOST, raceMoments, racePose, raceRivals, raceRun, raceSeconds, raceUnslowed, RACER_STRIDE, SLOW_RACE, trackside, type FilmRace } from '../src/scripts/city3d/filmrace';
import { RIVER_COURSES } from '../src/scripts/city3d/kartcourse2';
import { TICK } from '../src/scripts/city3d/kart-sim';
import { LINEUP } from '../src/scripts/city3d/kartlineup';

const CAM: CamNow = { pos: [10, 20, 30], target: [40, 5, 30], fov: 42 };
const near = (a: number, b: number, e = 1e-6) => Math.abs(a - b) < e;
const film = (dur = 30): Film => setDur(newFilm('f', CAM), 0, dur);
const RACE: FilmRace = { at: 2, course: 'riverside', kart: 'rocket', paint: 'red', seed: 1 };

test('the same seed is the same race: eight karts, Degen among them, round the lap and over the line', () => {
  const a = raceRun(RACE);
  assert.equal(a, raceRun({ ...RACE }), 'worked out once');
  assert.equal(a.karts, 8);
  assert.equal(a.me, 7, 'Degen on the back of the grid');
  assert.equal(a.states.length >= a.ticks * a.karts * RACER_STRIDE, true);
  assert.deepEqual(
    raceRivals().map((r) => r.name),
    LINEUP.slice(0, 7).map((r) => r.name),
  );
  // (the countdown, then the GO; nobody moves before it)
  assert.ok(near(a.go, RACE_COUNT, 0.05), `the GO at ${a.go}`);
  const g0 = kartAt(a, a.me, 0);
  const g1 = kartAt(a, a.me, (a.go - 0.1) / TICK);
  assert.ok(Math.hypot(g1.x - g0.x, g1.z - g0.z) < 0.01, 'still on the grid');
  // (he gains places, goes over the crest and takes the flag, well within the most kept)
  assert.ok(a.passes.length >= 3, 'places gained');
  for (const p of a.passes) assert.ok(p.at > a.go && p.place >= 1 && p.place < 8);
  assert.ok(a.crest > a.go && a.crest < a.finish, 'over the crest mid-lap');
  assert.ok(a.finish > 40 && a.finish < RACE_MOST - 5, `over the line at ${a.finish}`);
  assert.ok(a.ticks * TICK >= a.finish + 3.5, 'kept a while after the flag');
  // (the crest is the line's highest point, over the tunnel)
  const c = RIVER_COURSES.riverside;
  const top = Math.max(...c.y);
  assert.ok(near(c.y[Math.round(crestOf('riverside') / c.step)], top), 'the top');
  assert.equal(a.crestS, crestOf('riverside'));
  // (at the crest he's at the line's highest point)
  const k = kartAt(a, a.me, a.crest / TICK);
  assert.ok(k.y > top - 0.6, `up on the crest (${k.y.toFixed(2)} of ${top.toFixed(2)})`);
  // (another seed, another race; the other way round too)
  const b = raceRun({ ...RACE, seed: 2 });
  assert.notDeepEqual([...b.states.slice(0, 2000)], [...a.states.slice(0, 2000)].map((x, i) => (i === 0 ? x + 1 : x)));
  assert.notEqual(b.finish, a.finish);
  const r = raceRun({ ...RACE, course: 'riverside-reverse' });
  assert.ok(r.finish > 40 && r.crest > r.go);
  // (the moments, in order, the flag last)
  const m = raceMoments(a);
  assert.equal(m[0].what, 'On the grid');
  assert.equal(m[1].what, 'Go');
  assert.ok(m.some((x) => x.what === 'Over the crest'));
  assert.ok(m[m.length - 1].what.startsWith('The flag'));
  for (let i = 1; i < m.length; i++) assert.ok(m[i].at >= m[i - 1].at);
});

test('the karts move smoothly between ticks, and the one he races is near him', () => {
  const a = raceRun(RACE);
  for (let u = a.go / TICK; u < a.finish / TICK; u += 7.3) {
    const p = kartAt(a, a.me, u);
    const q = kartAt(a, a.me, u + 0.5);
    assert.ok(Math.hypot(q.x - p.x, q.z - p.z) < 0.5, 'no jump between ticks');
    assert.ok(Number.isFinite(p.yaw) && Number.isFinite(p.y));
  }
  // (who he's racing: within reach along the track)
  let seen = 0;
  for (let u = 0; u < a.ticks; u += 30) {
    const i = a.rival[u];
    if (i < 0) continue;
    seen++;
    assert.notEqual(i, a.me);
    const me = kartAt(a, a.me, u);
    const o = kartAt(a, i, u);
    assert.ok(Math.hypot(o.x - me.x, o.z - me.z) < 30, 'near him');
  }
  assert.ok(seen > 20, 'racing someone much of the lap');
  // (the poses the cameras follow)
  const s = 20;
  const d = racePose(a, 'degen', s);
  const me = kartAt(a, a.me, s / TICK);
  assert.ok(near(d.x, me.x) && near(d.z, me.z));
  assert.ok(Math.abs(Math.atan2(Math.sin(d.yaw - me.yaw), Math.cos(d.yaw - me.yaw))) < 0.5, 'heading his way, smoothed');
  const both = racePose(a, 'both', s);
  const rv = racePose(a, 'rival', s);
  assert.ok(near(both.x, (d.x + rv.x) / 2) && near(both.z, (d.z + rv.z) / 2));
});

test('slow over the crest and at the flag; the city slows with it but a cut putting the race on does not move it', () => {
  const a = raceRun(RACE);
  // (the race's own slow motion: slower round the crest, the same clock there and back)
  const u = raceUnslowed(RACE, a.crest);
  assert.ok(near(raceSeconds(RACE, u), a.crest, 1e-3));
  const rate = (raceSeconds(RACE, u + 0.05) - raceSeconds(RACE, u - 0.05)) / 0.1;
  assert.ok(near(rate, SLOW_RACE.crest.rate, 0.05), `slow at the crest (${rate.toFixed(2)})`);
  assert.ok(near(raceSeconds({ ...RACE, slow: false }, 30), 30), 'none when it says so');
  // (in a film: on the grid at 2 s; a shot from 10 s puts it on to just before the crest)
  let f: Film = { ...film(40), race: RACE };
  f = setDur(f, 0, 10);
  f = { ...f, shots: [...f.shots, { ...f.shots[0], id: 'b', dur: 30 }] };
  assert.ok(near(raceClock(f, 1), -1), 'before the grid');
  assert.ok(near(raceClock(f, 6), 4, 1e-3), 'running');
  // (the shot follows the race, so it's on screen through it)
  const put = raceShot(raceAt(f, 1, a.crest - 1), 1, 'Chase', a.crest - 1);
  assert.equal(put.shots[1].race, Math.round((a.crest - 1) * 100) / 100);
  assert.ok(near(raceClock(put, 10.001), put.shots[1].race!, 0.01), 'put on at the cut');
  // (a second of race before the crest takes a little more than a second of film; then the crest's slow motion)
  assert.ok(raceClock(put, 11.2) < a.crest + 0.1);
  const t1 = raceAtFilm(put, a.crest)!;
  assert.ok(t1 > 11 && t1 < 12, `the crest at ${t1}`);
  // (the city's pace: slowed with the race's slow motion, never jumped forward by the cut)
  for (let t = 9.9; t < 10.2; t += 0.01) assert.ok(cityPace(put, t + 0.01) - cityPace(put, t) < 0.0101 + 1e-9, 'no jump at the cut');
  const slow = (cityPace(put, t1 + 0.05) - cityPace(put, t1 - 0.05)) / 0.1;
  assert.ok(slow < 0.5, `the city slows with it (${slow.toFixed(2)})`);
  assert.ok(cityClock(put, 20) < basePace(put, 20), 'the wall clock slowed too');
  // (a moment the film never shows: none; one before the cut: shown before it)
  assert.ok(near(raceAtFilm(put, 4)!, 6, 1e-3), 'before the cut');
  assert.equal(raceAtFilm(put, a.crest - 5), null, 'skipped by the cut');
  // (a scene's slow motion stops once it's off screen: a range in the first shot only, takedowns after it slow nothing)
  const rf: Film = { ...addRange(f, 1) };
  delete rf.race;
  assert.deepEqual(actionSpan(rf, 'range'), [0, 10]);
  for (let t = 10.05; t < 39; t += 0.5) assert.ok(near(cityPace(rf, t + 0.1) - cityPace(rf, t), 0.1, 1e-6), `full speed at ${t.toFixed(2)}`);
  assert.ok(cityPace(rf, 9.9) < basePace(rf, 9.9), 'slowed while on screen');
  // (runs on again when the shot stops putting it on)
  const off = raceAt(put, 1, undefined);
  assert.equal(off.shots[1].race, undefined);
  assert.ok(near(raceClock(off, 12), 10, 1e-3));
});

test('the race on screen, its cameras, and Degen nowhere else at once', () => {
  const f: Film = addRace(film(30), 2);
  assert.deepEqual(f.race, { at: 2, course: 'riverside', kart: 'rocket', paint: 'red', seed: 1 });
  assert.deepEqual(actionSpan(f, 'race'), [0, 30]);
  assert.deepEqual(filmProblems(f), []);
  // (each camera rides with its kart or stands at the next bend)
  for (const [name, fr] of RACE_FRAMES) {
    const g = raceShot(f, 0, name, 10);
    const sh = g.shots[0];
    assert.equal(sh.follow?.subject.kind, 'race');
    assert.equal(sh.follow?.how, fr.how);
    const c = cameraAt(g, 12);
    const p = subjectPose(g, sh.follow!.subject, 12)!;
    assert.ok(Number.isFinite(c.pos[0]) && Number.isFinite(c.target[0]));
    const d = Math.hypot(c.pos[0] - p.x, c.pos[2] - p.z);
    if (fr.how === 'ride') assert.ok(d < 8, `${name}: rides near (${d.toFixed(1)})`);
    else assert.ok(Math.hypot(c.target[0] - p.x, c.target[2] - p.z) < 1, `${name}: aimed at him`);
    assert.deepEqual(filmProblems(g), [], name);
  }
  // (trackside: beside the track, just off its line)
  const ts = trackside(RACE, 10);
  const c = RIVER_COURSES.riverside;
  let best = Infinity;
  for (let i = 0; i < c.x.length; i++) best = Math.min(best, Math.hypot(c.x[i] - ts[0], c.z[i] - ts[2]));
  assert.ok(best > 3 && best < 6, `off the line (${best.toFixed(1)})`);
  // (a range at the same time: two scenes clash)
  const both = addRange(f, 1);
  assert.ok(actionClash(both).some((x) => (x.id === 'range' && x.kind === 'race') || (x.id === 'race' && x.kind === 'range')));
  assert.ok(filmProblems(both).some((p) => p.includes('the race') && p.includes('at once')));
  // (broken ones are problems)
  assert.ok(filmProblems({ ...f, race: { ...RACE, seed: -1 } }).some((p) => p.includes('seed')));
  assert.ok(filmProblems({ ...f, race: { ...RACE, at: 99 } }).some((p) => p.includes('outside')));
  assert.ok(filmProblems({ ...film(10), shots: [{ ...film(10).shots[0], race: 4 }] }).some((p) => p.includes("race there isn't")));
});

test('the race added, changed, taken out and read back sound', () => {
  let f = addRace(film(30), 2);
  f = setRace(f, { course: 'riverside-reverse', kart: 'tank', paint: 'cyan', seed: 4, slow: false, at: 99 });
  assert.deepEqual(f.race, { at: 29.95, course: 'riverside-reverse', kart: 'tank', paint: 'cyan', seed: 4, slow: false });
  assert.equal(setRace(f, { slow: true }).race?.slow, undefined);
  assert.equal(setRace(f, { kart: 'nope' as never }).race?.kart, 'tank');
  f = raceShot(raceAt(f, 0, 12), 0, 'Chase', 12);
  // (the subject's editor names)
  assert.equal(subjectName({ kind: 'race', who: 'rival' }), 'race:rival');
  assert.deepEqual(subjectFor('race:both', [0, 0]), { kind: 'race', who: 'both' });
  assert.equal(subjectFor('race:nobody', [0, 0]), undefined);
  // (read back as it was; broken bits dropped)
  const back = cleanFilm(JSON.parse(JSON.stringify(f)))!;
  assert.deepEqual(back.race, f.race);
  assert.equal(back.shots[0].race, 12);
  assert.deepEqual(back.shots[0].follow, f.shots[0].follow);
  const bad = cleanFilm(JSON.parse(JSON.stringify({ ...f, race: { ...f.race, course: 'moon' } })))!;
  assert.equal(bad.race, undefined);
  assert.equal(bad.shots[0].follow, undefined, 'a shot on no race follows nothing');
  assert.equal(bad.shots[0].race, undefined);
  const odd = cleanFilm(JSON.parse(JSON.stringify({ ...f, race: { ...f.race, kart: 'boat', paint: 'tartan' } })))!;
  assert.equal(odd.race?.kart, 'rocket');
  assert.equal(odd.race?.paint, 'red');
  // (taken out: no shot follows it or puts it on)
  const gone = dropRace(f);
  assert.equal(gone.race, undefined);
  assert.equal(gone.shots[0].follow, undefined);
  assert.equal(gone.shots[0].race, undefined);
  assert.deepEqual(filmProblems(gone), []);
});
