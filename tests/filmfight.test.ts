// A film's fight (filmfight.ts, film.ts, filmedit.ts; docs/film-plan.md Phase 5): Degen and one of the gym's three in
// the Fight Club's ring, fought by the Fight Club's own rules from a seed, the same every time; the film's time slows
// by itself round the big hits and the city with it; the crowd at ringside on its feet for the big moments; the ring's
// cameras on a fighter or both; caught where Degen would be in the ring and out of it at once; and it reads back sound.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { basePace, cameraAt, shotAt, cityClock, cityPace, fightAtFilm, fightClash, fightSpan, fightTime, filmProblems, paceAt, subjectPose, type Film, type PropKey } from '../src/scripts/city3d/film';
import { addFight, cleanFilm, dropFight, newFilm, propWarnings, reseedFight, ringShot, setDur, setFight, subjectFor, subjectName, type CamNow } from '../src/scripts/city3d/filmedit';
import { BELL, CAM_SMOOTH, CANVAS, downStars, flashing, HIT_FX, sparksAt, DEGEN, FOE, fanCheers, fightMoments, fightPose, fightRun, fightSeconds, filmSeconds, rateAt, RING_FRAMES, RINGSIDE, SLOW, stateAt, UNDER_SHED, VICTORY_AFTER, victoryFrame, type FilmFight } from '../src/scripts/city3d/filmfight';
import { T } from '../src/scripts/city3d/fight-sim';
import { filmById } from '../src/scripts/city3d/films';
import { BLEACHERS, RING, RING_H, RING_HALF, SHED } from '../src/scripts/city3d/fightsite';

const CAM: CamNow = { pos: [10, 20, 30], target: [40, 5, 30], fov: 42 };
const near = (a: number, b: number, e = 1e-6) => Math.abs(a - b) < e;
const film = (dur = 30): Film => setDur(newFilm('f', CAM), 0, dur);
const FIGHT: FilmFight = { foe: 'medium', seed: 4, at: 2 };

test('the same seed is the same fight, and another seed another', () => {
  const a = fightRun(FIGHT);
  const b = fightRun({ ...FIGHT });
  assert.equal(a, b, 'worked out once a seed');
  // (worked out afresh, it's the same, tick for tick)
  const fresh = fightRun({ ...FIGHT, style: 'brawler', seed: 4 });
  assert.deepEqual(fresh.degen.at(-1), a.degen.at(-1));
  assert.ok(a.ticks > (BELL + 5) / T.tick, 'the bell, then a fight');
  assert.ok(a.over > 0 && a.winner, 'it ends, with a winner');
  assert.ok(a.events.some(({ e }) => e.kind === 'knockdown' && e.ko), 'on a knock-out');
  // (the bell's pause first: nobody moves till it goes)
  const bell = a.events.find(({ e }) => e.kind === 'bell')!;
  assert.ok(near(bell.tick * T.tick, BELL, 0.02));
  assert.deepEqual([a.degen[0].x, a.degen[0].z], [a.degen[bell.tick - 2].x, a.degen[bell.tick - 2].z]);
  // (another seed, another fight; the record stops a little after it's over)
  const other = fightRun({ ...FIGHT, seed: 5 });
  assert.notDeepEqual(other.degen.slice(0, 600).map((s) => s.x), a.degen.slice(0, 600).map((s) => s.x));
  assert.ok(a.ticks * T.tick < a.over * T.tick + 6.1);
  // (in the ring, always)
  for (const s of [...a.degen, ...a.foe]) assert.ok(Math.hypot(s.x - RING.x, s.z - RING.z) <= RING.r + 1e-6);
});

test('between ticks a fighter carries on smoothly; before and after the record, held', () => {
  const r = fightRun(FIGHT);
  const i = r.degen.findIndex((s, j) => s.move && r.degen[j + 1]?.move === s.move && r.degen[j + 1].frame === s.frame + 1);
  assert.ok(i > 0);
  const h = stateAt(r.degen, i + 0.5);
  assert.ok(near(h.frame, r.degen[i].frame + 0.5));
  assert.ok(near(h.x, (r.degen[i].x + r.degen[i + 1].x) / 2));
  assert.equal(stateAt(r.degen, -40), r.degen[0]);
  assert.equal(stateAt(r.degen, 1e6), r.degen.at(-1));
});

test('slow motion: round the big hits and the knock-out, eased, and the clock maps both ways', () => {
  const r = fightRun(FIGHT);
  const ko = r.events.find(({ e }) => e.kind === 'knockdown' && e.ko)!.tick * T.tick;
  assert.ok(r.zones.length >= 1);
  assert.ok(near(rateAt(r.zones, ko), SLOW.ko.rate));
  assert.equal(rateAt(r.zones, 0.5), 1, 'not slowed before anything happens');
  // (eased in: between full speed and the slowest just before it)
  const edge = ko - SLOW.ko.before - SLOW.ease / 2;
  const k = rateAt(r.zones, edge);
  assert.ok(k < 1 && k > SLOW.ko.rate);
  // (the film's seconds to the sim's and back)
  for (const s of [0.5, 3, ko, ko + 1, r.ticks * T.tick + 3]) assert.ok(near(fightSeconds(FIGHT, filmSeconds(FIGHT, s)), s, 1e-3), `${s}`);
  // (slowed, the film takes longer than the fight)
  assert.ok(filmSeconds(FIGHT, ko + 1) > ko + 1 + 1);
  // (and without it, one for one)
  const steady = { ...FIGHT, slow: false as const };
  assert.equal(fightSeconds(steady, 7), 7);
});

test('the film\'s time slows with the fight: the city, its clock, the shots\' own speed too', () => {
  const f: Film = { ...film(60), clock: 1000, fight: FIGHT };
  const r = fightRun(FIGHT);
  const ko = r.events.find(({ e }) => e.kind === 'knockdown' && e.ko)!.tick * T.tick;
  // (before the fight: as it was)
  assert.equal(cityPace(f, 1.5), 1.5);
  assert.ok(near(fightTime(f, 1.5), -0.5));
  // (the moment of the knock-out in the film, and the fight's clock reads it there)
  const t = fightAtFilm(f, ko);
  assert.ok(t > FIGHT.at + ko, 'slowed: later in the film');
  // (but not so much a trailer drags: a few seconds more in all)
  assert.ok(t < FIGHT.at + ko + 8, `${t}`);
  assert.ok(near(fightTime(f, t), ko, 1e-3));
  // (the city's slowed as much, and its wall clock)
  assert.ok(near(cityPace(f, t), FIGHT.at + ko, 1e-3));
  assert.ok(near(cityClock(f, t), 1000 + FIGHT.at + ko, 1e-3));
  // (always onward)
  let last = -1;
  for (let x = 0; x <= 60; x += 0.05) {
    const c = cityPace(f, x);
    assert.ok(c >= last);
    last = c;
  }
  // (a shot at half speed: half the pace, and the inverse finds it)
  const half: Film = { ...f, shots: [{ ...f.shots[0], speed: 0.5 }] };
  assert.equal(basePace(half, 4), 2);
  assert.ok(near(paceAt(half, 2), 4));
});

test('on screen from the shot it starts in; Degen can\'t be in the ring and out of it', () => {
  const f0 = film(20);
  const f = { ...f0, shots: [{ ...f0.shots[0], dur: 5 }, { ...f0.shots[0], id: 's2', dur: 15 }], fight: { ...FIGHT, at: 7 } };
  assert.deepEqual(fightSpan(f), [5, 20]);
  const walk: PropKey[] = [
    { at: 0, x: 0, z: 0 },
    { at: 4, x: 4, z: 0 },
  ];
  const out: Film = { ...f, props: [{ id: 'd', name: 'Degen', kind: 'degen', keys: walk }] };
  assert.deepEqual(fightClash(out), []);
  assert.deepEqual(filmProblems(out), []);
  const inside: Film = { ...out, props: [{ id: 'd', name: 'Degen', kind: 'degen', keys: [...walk, { at: 9, x: 9, z: 0 }] }] };
  assert.equal(fightClash(inside).length, 1);
  assert.ok(filmProblems(inside).some((p) => p.includes('in the ring and out of it')));
  assert.ok(propWarnings(inside).some((w) => w.why === 'ring' && w.prop === 'd'));
  // (a co-star can be anywhere)
  const co: Film = { ...inside, props: [{ ...inside.props![0], who: 'smilex' }] };
  assert.deepEqual(fightClash(co), []);
  // (no film's ring, no fight: problems for a broken one)
  assert.ok(filmProblems({ ...f, fight: { ...FIGHT, foe: 'nobody' as never } }).length);
  assert.ok(filmProblems({ ...f, fight: { ...FIGHT, at: 99 } }).length);
  assert.ok(filmProblems({ ...f, fight: { ...FIGHT, seed: 1.5 } }).length);
});

test('the ring\'s cameras: on a fighter or both, smoothed, and a shot put on one', () => {
  const r = fightRun(FIGHT);
  const s = 6;
  const a = stateAt(r.degen, s / T.tick);
  const b = stateAt(r.foe, s / T.tick);
  const raw = fightPose(r, 'both', s, 0);
  assert.ok(near(raw.x, (a.x + b.x) / 2) && near(raw.z, (a.z + b.z) / 2));
  // (up on the ring's canvas, where the fighters stand: the yard's slab and the ring on it)
  assert.ok(near(raw.y, 0.15 + RING_H, 1e-9) && CANVAS === raw.y);
  // (facing from Degen to him: three's heading, forward (cos, -sin))
  const d = Math.hypot(b.x - a.x, b.z - a.z);
  assert.ok(near(Math.cos(raw.yaw), (b.x - a.x) / d, 1e-9) && near(-Math.sin(raw.yaw), (b.z - a.z) / d, 1e-9));
  const me = fightPose(r, DEGEN, s, 0);
  assert.ok(near(Math.cos(me.yaw), Math.sin(a.yaw), 1e-9) && near(-Math.sin(me.yaw), Math.cos(a.yaw), 1e-9));
  // (smoothed: a still moment is where it was, and a smoothed pose stays by the raw one)
  const sm = fightPose(r, FOE, s, CAM_SMOOTH);
  assert.ok(Math.hypot(sm.x - b.x, sm.z - b.z) < 1);
  // (a film's shot on one: it follows the fight from the framing, and its camera's near the ring)
  const f: Film = { ...film(20), fight: FIGHT };
  for (const [name, fr] of RING_FRAMES) {
    const g = ringShot(f, 0, name);
    assert.deepEqual(g.shots[0].follow, { subject: { kind: 'fight', who: fr.who }, how: fr.how });
    assert.deepEqual(filmProblems(g), [], name);
    // (under the shed's roof and inside its walls, whatever the fighters do)
    for (let t = 0; t <= 20; t += 0.5) {
      const c = cameraAt(g, t, () => null);
      assert.ok(c.pos[0] >= UNDER_SHED.x0 - 1e-9 && c.pos[0] <= UNDER_SHED.x1 + 1e-9 && c.pos[2] >= UNDER_SHED.z0 - 1e-9 && c.pos[2] <= UNDER_SHED.z1 + 1e-9 && c.pos[1] <= UNDER_SHED.y + 1e-9, `${name} ${t}`);
    }
    assert.ok(subjectPose(g, { kind: 'fight', who: fr.who }, 9));
  }
  // (Dolly moves round: its second key at the shot's end)
  assert.equal(ringShot(f, 0, 'Dolly').shots[0].keys.length, 2);
  // (no fight, no ring camera)
  assert.equal(ringShot(film(20), 0, 'Wide').shots[0].follow, undefined);
  // (the editor's names for it)
  assert.deepEqual(subjectFor('fight:foe', [0, 0]), { kind: 'fight', who: FOE });
  assert.equal(subjectName({ kind: 'fight', who: 'both' }), 'fight:both');
});

test('the crowd: round the ropes and on the bleachers, on its feet for the bell, the knockdowns and the win', () => {
  assert.ok(RINGSIDE.length >= 25 && RINGSIDE.length <= 60);
  for (const fan of RINGSIDE) {
    const out = Math.max(Math.abs(fan.x - RING.x), Math.abs(fan.z - RING.z));
    assert.ok(out > RING_HALF + 0.2, 'outside the ropes');
    if (fan.seated) assert.ok(fan.x > BLEACHERS.x0 && fan.x < BLEACHERS.x1 && fan.z > BLEACHERS.z0 && fan.z < BLEACHERS.z1);
    else assert.ok(fan.x > SHED.x0 - 0.01 && fan.x < BLEACHERS.x0 && fan.z > SHED.z0 && fan.z < SHED.z1, 'under the shed');
  }
  assert.ok(RINGSIDE.some((f) => f.seated) && RINGSIDE.some((f) => !f.seated));
  const r = fightRun(FIGHT);
  const bell = r.events.find(({ e }) => e.kind === 'bell')!.tick * T.tick;
  const every = (s: number) => RINGSIDE.every((_, i) => fanCheers(r, i, s));
  const none = (s: number) => RINGSIDE.every((_, i) => !fanCheers(r, i, s));
  assert.ok(none(0.5), 'watching before the bell');
  assert.ok(every(bell + 0.2), 'up for the bell');
  assert.ok(every(r.over * T.tick + 2), 'and for good once it\'s won');
});

test('what happens, for the editor: the bell, the knockdowns, the end; a reroll a fight Degen wins', () => {
  const r = fightRun(FIGHT);
  const m = fightMoments(r, FIGHT.foe);
  assert.equal(m[0].what, 'Bell');
  assert.ok(m.some((x) => x.what.startsWith('K.O.')));
  assert.ok(/wins$|A draw/.test(m.at(-1)!.what));
  const f = addFight(film(30), 3);
  assert.equal(f.fight?.at, 3);
  assert.equal(fightRun(f.fight!).winner, DEGEN, 'a new fight is one Degen wins');
  const g = reseedFight(f, true);
  assert.notEqual(g.fight!.seed, f.fight!.seed);
  assert.equal(fightRun(g.fight!).winner, DEGEN);
  assert.notEqual(reseedFight(f, false).fight!.seed, f.fight!.seed);
  // (changed: its opponent, style, start; slow motion off and on; the crowd on and off)
  const h = setFight(f, { foe: 'hard', style: 'kickboxer', at: 99, slow: false, crowd: true });
  assert.deepEqual({ ...h.fight }, { foe: 'hard', seed: f.fight!.seed, at: 29.95, style: 'kickboxer', slow: false, crowd: true });
  assert.deepEqual({ ...setFight(h, { style: 'brawler', slow: true, crowd: false }).fight }, { foe: 'hard', seed: f.fight!.seed, at: 29.95 });
  // (taken out: the shots on it follow nothing)
  const shot = ringShot(f, 0, 'Wide');
  const gone = dropFight(shot);
  assert.equal(gone.fight, undefined);
  assert.equal(gone.shots[0].follow, undefined);
});

test('a fight reads back sound: kept as it was, anything broken left out', () => {
  const f = ringShot({ ...film(20), fight: { foe: 'hard', seed: 77, at: 1.5, style: 'street', slow: false, crowd: true, fx: false } }, 0, 'Corner');
  const back = cleanFilm(JSON.parse(JSON.stringify(f)))!;
  assert.deepEqual(back.fight, f.fight);
  assert.deepEqual(back.shots[0].follow, f.shots[0].follow);
  // (no such opponent: no fight, and the shot on it follows nothing)
  const bad = cleanFilm(JSON.parse(JSON.stringify({ ...f, fight: { ...f.fight, foe: 'champ' } })))!;
  assert.equal(bad.fight, undefined);
  assert.equal(bad.shots[0].follow, undefined);
  // (a start past the end comes in; a style it hasn't is the Brawler's)
  const late = cleanFilm({ ...f, fight: { foe: 'easy', seed: 3, at: 500, style: 'ninja' } })!;
  assert.equal(late.fight?.at, 19.95);
  assert.equal(late.fight?.style, undefined);
  assert.deepEqual(filmProblems(late), []);
});

test("the trailer's fight: Degen beats the Mayor, each moment in its shot, and no shot after it sets the clock", () => {
  const f = filmById('trailer')!;
  assert.ok(f.fight && f.fight.foe === 'hard');
  const run = fightRun(f.fight);
  assert.equal(run.winner, DEGEN);
  const at = (what: string) => {
    const m = fightMoments(run, f.fight!.foe).find((x) => x.what.startsWith(what));
    assert.ok(m, what);
    return shotAt(f, fightAtFilm(f, m.at)).shot.id;
  };
  // (the bell just before the cut to the ring: they're already out of their corners)
  const bell = fightAtFilm(f, fightMoments(run, f.fight.foe).find((x) => x.what === 'Bell')!.at);
  const cut = f.shots.slice(0, f.shots.findIndex((s) => s.id === 'bell')).reduce((a, s) => a + s.dur, 0);
  assert.ok(bell < cut && cut - bell < 0.5, `the bell at ${bell}, the cut at ${cut}`);
  // (the winner's arms up by the shot on him, moving, and at full speed)
  const won = f.shots.slice(0, f.shots.findIndex((s) => s.id === 'won')).reduce((a, s) => a + s.dur, 0);
  assert.ok(victoryFrame(run, fightTime(f, won)) > 0);
  assert.ok(Math.abs(fightTime(f, won + 0.5) - fightTime(f, won) - 0.5) < 1e-3, 'not slowed');
  assert.equal(at('Knockdown'), 'down');
  assert.equal(at('K.O.'), 'ko');
  // (it's over a good while before the finale: the crowd up, the card)
  const ko = fightMoments(run, f.fight.foe).find((x) => x.what.startsWith('K.O.'))!;
  const win = f.shots.findIndex((s) => s.id === 'won');
  assert.ok(fightAtFilm(f, ko.at) < f.shots.slice(0, win).reduce((a, s) => a + s.dur, 0));
  // (its slow motion lags the clock from the fight on: a shot after it that set the clock would land off its beat)
  const first = shotAt(f, f.fight.at).index;
  for (const s of f.shots.slice(first)) assert.equal(s.clock, undefined, s.id);
  // (about half a minute, from its first shot to its last)
  const len = f.shots.slice(first, f.shots.findIndex((s) => s.id === 'win') + 1).reduce((a, s) => a + s.dur, 0);
  assert.ok(len > 24 && len < 32, `${len}`);
});

test('the one knocked out stays down to the end, lying as he fell', () => {
  const run = fightRun({ foe: 'hard', seed: 640534, style: 'kickboxer' });
  const out = run.foe.slice(run.over);
  let since = -1;
  for (const s of out) {
    assert.ok(s.ko && s.down > 0 && s.getup === 0);
    const now = s.downTotal - s.down;
    if (since >= 0) assert.ok(Math.abs(now - since - 1) < 1e-6, 'on through the fall and lying there, without a jump');
    since = now;
  }
  const [a, b] = [out[out.length - 1], out[Math.min(out.length - 1, 120)]];
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 0.01);
});

test("the winner's arms go up after the knock-out and stay up; nobody's in a draw or before it", () => {
  const run = fightRun({ foe: 'hard', seed: 640534, style: 'kickboxer' });
  const over = run.over * T.tick;
  assert.equal(victoryFrame(run, over), -1);
  assert.equal(victoryFrame(run, over + VICTORY_AFTER - 0.01), -1);
  let last = 0;
  for (let k = 0; k < 6; k += 1 / 60) {
    const fr = victoryFrame(run, over + VICTORY_AFTER + k + 1e-6);
    assert.ok(fr >= 0 && fr <= 56 && Math.abs(fr - last) < 1.1, `${fr} after ${last}`);
    if (k > 0.3) assert.ok(fr >= 16, 'back down');
    last = fr;
  }
  assert.equal(victoryFrame({ ...run, winner: null }, over + 3), -1);
  assert.equal(victoryFrame({ ...run, over: -1 }, over + 3), -1);
});

test('the hit effects: sparks and a starburst where each blow lands, the one hit flashing, stars round a head that is down', () => {
  const run = fightRun({ foe: 'hard', seed: 640534, style: 'kickboxer' });
  const hits = run.events.filter(({ e }) => e.kind === 'hit');
  const blocks = run.events.filter(({ e }) => e.kind === 'block');
  assert.ok(hits.length && blocks.length);
  for (const { tick, e } of [...hits, ...blocks]) {
    if (e.kind !== 'hit' && e.kind !== 'block') continue;
    const at = tick * T.tick;
    // (just as it lands: both, at the point of contact up on the canvas, young, the guard's cyan and a hit's yellow)
    const now = sparksAt(run, at + 0.01).filter((k) => near(k.x, e.x, 1e-9) && near(k.z, e.z, 1e-9));
    assert.deepEqual(now.map((k) => k.what).sort(), ['burst', 'star']);
    for (const k of now) {
      assert.ok(near(k.y, CANVAS + e.y, 1e-9) && k.age > 0 && k.age < 0.1);
      assert.equal(k.kind, e.kind === 'block' ? 'block' : e.heavy ? 'heavy' : 'hit');
    }
    // (grown and faded, and gone once their life's through; the same every time it's asked)
    const later = sparksAt(run, at + HIT_FX.star.life * 0.9).filter((k) => k.what === 'star' && near(k.x, e.x, 1e-9) && near(k.z, e.z, 1e-9));
    if (later.length && !(e.kind === 'hit' && e.heavy)) assert.ok(later[0].size > now.find((k) => k.what === 'star')!.size);
    assert.ok(sparksAt(run, at + 0.6).every((k) => !(near(k.x, e.x, 1e-9) && near(k.z, e.z, 1e-9) && near(k.spin, (tick * 2.39996) % Math.PI, 1e-9))));
    assert.deepEqual(sparksAt(run, at + 0.05), sparksAt(run, at + 0.05));
    // (the one hit flashes for a moment, not the one who threw it)
    if (e.kind === 'hit') {
      assert.ok(flashing(run, at + 0.01).has(e.target));
      assert.ok(!flashing(run, at + 0.2).has(e.target) || hits.some((h) => h.e.kind === 'hit' && h.e.target === e.target && Math.abs(h.tick * T.tick - at - 0.2) < HIT_FX.flash));
    }
  }
  // (before the bell, nothing; switched off, nothing)
  assert.equal(sparksAt(run, -1).length, 0);
  const t0 = hits[0].tick * T.tick + 0.01;
  assert.equal(sparksAt(run, t0, { fx: false }).length, 0);
  assert.equal(flashing(run, t0, { fx: false }).size, 0);
  // Stars circle the head of a fighter down, behind the feet, and only while down
  const down = run.events.find(({ e }) => e.kind === 'knockdown')!;
  const u = down.tick + 30;
  const f = stateAt(run.foe, u);
  assert.ok(f.down > 0);
  const st = downStars(f, u * T.tick);
  assert.equal(st.length, 5);
  for (const p of st) assert.ok(p[1] > CANVAS && Math.hypot(p[0] - f.x, p[2] - f.z) < 1.2);
  assert.equal(downStars(stateAt(run.foe, 0), 0).length, 0);
  assert.equal(downStars(f, u * T.tick, { fx: false }).length, 0);
});
