// The co-stars in the action (filmcrew.ts; docs/film-plan.md Phase 4f): a scene's Co-stars put SlimeWhale and Smilex at
// ringside, behind Degen at the range and at the wheel of the two karts he races most; laid from the scene, moved with
// it, taken out with it, cheering at its moments, and read back sound.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { actAt, actionAtFilm, actionSpan, actorSpan, CO_STARS, filmProblems, propAt, type Film } from '../src/scripts/city3d/film';
import { addFight, addProp, addRace, addRange, cleanFilm, dropFight, newFilm, relayWith, setDur, setFight, setRace, setRange, type CamNow } from '../src/scripts/city3d/filmedit';
import { emoteSeconds } from '../src/scripts/city3d/emotes';
import { CREW_GAP, CREW_LAG, crewId, crewPlan, layCrew } from '../src/scripts/city3d/filmcrew';
import { CREW_ROOM, fightRun, RING_MIDDLE, RINGSIDE, RINGSIDE_CREW } from '../src/scripts/city3d/filmfight';
import { RING, RING_HALF, SHED } from '../src/scripts/city3d/fightsite';
import { rangeRun } from '../src/scripts/city3d/filmrange';
import { raceCrew, raceRun } from '../src/scripts/city3d/filmrace';
import { filmById } from '../src/scripts/city3d/films';

const CAM: CamNow = { pos: [10, 20, 30], target: [40, 5, 30], fov: 42 };
const film = (dur = 60): Film => setDur(newFilm('f', CAM), 0, dur);
const crew = (f: Film) => (f.props ?? []).filter((p) => p.crew);
const fight = (dur = 60) => relayWith(setFight(addFight(film(dur), 2), { costars: true }));
const range = () => relayWith(setRange(addRange(film(20), 1), { costars: true }));

test('at ringside: both by Degen\'s corner, out of the ring and under the shed, facing it, on screen for the fight', () => {
  const f = fight();
  assert.deepEqual(filmProblems(f), []);
  assert.deepEqual(crew(f).map((p) => p.id), CO_STARS.map((w) => crewId('fight', w)));
  const span = actionSpan(f, 'fight')!;
  crew(f).forEach((p, i) => {
    assert.equal(p.who, CO_STARS[i]);
    assert.deepEqual(actorSpan(f, p), span);
    const { x, z } = p.keys[0];
    assert.ok(Math.abs(x - RING.x) > RING_HALF || Math.abs(z - RING.z) > RING_HALF, `${p.id} in the ring`);
    assert.ok(x > SHED.x0 && x < SHED.x1 && z > SHED.z0 && z < SHED.z1, `${p.id} through the shed`);
    // (three's heading: facing (cos, -sin))
    const d = Math.hypot(RING_MIDDLE.x - x, RING_MIDDLE.z - z);
    assert.ok((Math.cos(p.face!) * (RING_MIDDLE.x - x) - Math.sin(p.face!) * (RING_MIDDLE.z - z)) / d > 0.999, `${p.id} looks away`);
    // (he stands still)
    const at = propAt(f, p, span[0] + 5);
    assert.ok(Math.hypot(at.x - x, at.z - z) < 0.02);
  });
  // (few of the crowd give up their place, and the two aren't in each other's)
  const gone = RINGSIDE.filter((r) => RINGSIDE_CREW.some((c) => Math.hypot(c.x - r.x, c.z - r.z) < CREW_ROOM));
  assert.ok(gone.length <= 3, `${gone.length} moved`);
  assert.ok(Math.hypot(RINGSIDE_CREW[0].x - RINGSIDE_CREW[1].x, RINGSIDE_CREW[0].z - RINGSIDE_CREW[1].z) > 0.8);
});

test('they cheer when he lands one, spaced out, and dance when he has won; not as one', () => {
  const f = fight();
  const run = fightRun(f.fight!);
  assert.equal(run.winner, 'degen');
  const plan = crewPlan(f, 'fight')!;
  assert.ok(plan.cheers.length >= 2);
  for (let i = 1; i < plan.cheers.length; i++) assert.ok(plan.cheers[i].at - plan.cheers[i - 1].at >= CREW_GAP - 1e-6);
  assert.equal(plan.cheers.filter((c) => c.act === 'dance').length, 1);
  assert.equal(plan.cheers.at(-1)!.act, 'dance');
  // (whatever the seed, never dancing before he's won)
  for (let seed = 0; seed < 12; seed++) {
    const g = relayWith(setFight(f, { seed }));
    const r = fightRun(g.fight!);
    const dance = crewPlan(g, 'fight')!.cheers.find((c) => c.act === 'dance');
    if (r.winner !== 'degen') assert.equal(dance, undefined);
    else if (dance) assert.ok(Math.abs(dance.at - actionAtFilm(g, 'fight', r.over / 60)) < 0.02, `seed ${seed}`);
  }
  const [a, b] = crew(f).map((p) => p.keys.filter((k) => k.act));
  a.forEach((k, i) => {
    assert.equal(k.act, b[i].act);
    assert.ok(Math.abs(b[i].at - k.at - CREW_LAG) < 0.011);
  });
});

test('at the range: behind his mark, off his line of fire, up at the drones coming down', () => {
  const f = range();
  assert.deepEqual(filmProblems(f), []);
  const run = rangeRun(f.range!);
  const yaw = run.degen[0].yaw;
  assert.equal(crew(f).length, 2);
  for (const p of crew(f)) {
    const dx = p.keys[0].x - f.range!.x;
    const dz = p.keys[0].z - f.range!.z;
    assert.ok(dx * Math.sin(yaw) + dz * Math.cos(yaw) < -1, `${p.id} isn't behind him`);
  }
  const first = crewPlan(f, 'range')!.cheers[0];
  assert.ok(run.downs.some((d) => Math.abs(actionAtFilm(f, 'range', d.tick / 60) - first.at) < 0.02), 'a cheer with no drone down');
});

test('laid with their scene: moved with it, taken out with it or its switch, nothing else touched', () => {
  const f = range();
  const g = relayWith(setRange(f, { x: f.range!.x + 5 }));
  crew(g).forEach((p, i) => assert.ok(Math.abs(p.keys[0].x - crew(f)[i].keys[0].x) > 1, 'left behind'));
  assert.equal(layCrew(g), g, 'the same laid again');
  assert.deepEqual(crew(relayWith(setRange(f, { costars: false }))), []);
  assert.deepEqual(crew(relayWith(dropFight(fight()))), []);
  // (the film's own props stay as they are)
  const own = { id: 'car', name: 'Car', kind: 'car' as const, model: 'sedan' as const, paint: 'red' as const, keys: [{ at: 0, x: 0, z: 0 }] };
  const h = relayWith({ ...f, props: [own, ...f.props!] });
  assert.deepEqual(relayWith(setRange(h, { costars: false })).props, [own]);
});

test('a shot following one who is taken out follows nothing, its camera where it was; the film\'s own eight beside them', () => {
  const f = range();
  const id = crew(f)[0].id;
  const on: Film = { ...f, shots: [{ ...f.shots[0], follow: { subject: { kind: 'prop', id }, how: 'ride' }, keys: [{ at: 0, pos: [-2, 1, 0], target: [0, 1, 0] }] }] };
  assert.deepEqual(filmProblems(on), []);
  const off = relayWith(setRange(on, { costars: false }));
  assert.equal(off.shots[0].follow, undefined);
  assert.deepEqual(filmProblems(off), []);
  assert.ok(Math.hypot(off.shots[0].keys[0].pos[0] - f.range!.x, off.shots[0].keys[0].pos[2] - f.range!.z) < 6, 'the camera left behind');
  let g = f;
  for (let i = 0; i < 10; i++) g = relayWith(addProp(g, 'car', { x: i * 4, z: 0 }, 1));
  assert.equal(g.props!.length, 10);
  assert.deepEqual(cleanFilm(JSON.parse(JSON.stringify(g)))!.props!.map((p) => p.id).sort(), g.props!.map((p) => p.id).sort());
});

test('in the race they drive the two he races most, never his own kart; one elsewhere at once is caught', () => {
  const f = relayWith(setRace(addRace(film(110), 1), { costars: true }));
  const run = raceRun(f.race!);
  const [a, b] = raceCrew(run);
  assert.ok(a !== b && a !== run.me && b !== run.me);
  // (counted over the race itself, not the array's empty end)
  const n = new Array<number>(run.karts).fill(0);
  for (let i = 0; i < run.ticks; i++) if (run.rival[i] >= 0) n[run.rival[i]]++;
  n.forEach((v, i) => assert.ok(i === run.me || i === a || i === b || v <= Math.min(n[a], n[b]), `kart ${i} raced more`));
  assert.deepEqual(crew(f), []);
  assert.deepEqual(filmProblems(f), []);
  const twice: Film = { ...f, props: [{ id: 's', name: 'Smilex', kind: 'degen', who: 'smilex', keys: [{ at: 2, x: 0, z: 0 }] }] };
  assert.ok(filmProblems(twice).some((p) => p.includes('Smilex in the race and elsewhere at once')));
});

test('read back sound: the switches and the crew kept, a stray crew member dropped', () => {
  for (const f of [fight(), range(), relayWith(setRace(addRace(film(110), 1), { costars: true }))]) {
    const back = cleanFilm(JSON.parse(JSON.stringify(f)))!;
    assert.deepEqual(back.props, f.props);
    assert.equal((back.fight ?? back.range ?? back.race)!.costars, true);
  }
  const f = range();
  const stray = cleanFilm(JSON.parse(JSON.stringify({ ...f, range: undefined })))!;
  assert.deepEqual(crew(stray), []);
});

test('the trailer has them in all three scenes, and a shot of their own as he wins', () => {
  for (const id of ['trailer', 'trailer-phone']) {
    const f = filmById(id)!;
    assert.deepEqual(filmProblems(f), []);
    assert.ok(f.fight!.costars && f.range!.costars && f.race!.costars);
    assert.equal(crew(f).length, 4);
    assert.equal(layCrew(f), f);
    // (dancing through the shot on them)
    const i = f.shots.findIndex((s) => s.id === 'corner');
    assert.ok(i > 0);
    const at = f.shots.slice(0, i).reduce((t, s) => t + s.dur, 0);
    for (const p of crew(f).filter((q) => q.crew === 'fight'))
      for (const t of [at, at + f.shots[i].dur]) {
        const a = actAt(f, p, t)!;
        assert.equal(a.act, 'dance', `${p.id} at ${t}`);
        assert.ok(a.since < emoteSeconds('dance'), `${p.id}'s dance over by ${t}`);
      }
  }
});
