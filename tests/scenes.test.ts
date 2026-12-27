// The cut scenes in play (scenes.ts, scenefilms.ts; docs/film-plan.md Phase 9)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../src/scripts/city3d/golfbake';
import { BACKUP_KEYS } from '../src/scripts/city3d/backup';
import { FIGHT_BOTS, BOT_LEVELS } from '../src/scripts/city3d/catalog';
import { CX_DOORWAYS, EMPORIUM_DOOR } from '../src/scripts/city3d/complex';
import { actorSpan, blackAt, cameraAt, cardsAt, fightSpan, fightTime, filmLength, filmProblems, isActor, lookOf, onScreen, pairOf, propAt, shotAt, type Film } from '../src/scripts/city3d/film';
import { DEN_SEAT, DEN_WAKE, HOME, inHouse } from '../src/scripts/city3d/home';
import { LIVE_FEATURES } from '../src/scripts/city3d/live';
import { MAIN_PODIUM } from '../src/scripts/city3d/complex';
import { BELL } from '../src/scripts/city3d/filmfight';
import { HOUSE_SPOT, SCENE_SPOTS, sceneFilm, STILL_SECS, stillAt } from '../src/scripts/city3d/scenefilms';
import { cleanSeen, isScene, nearDoors, nearGate, READY_IN, SCENES, SCENES_KEY, throughDoors, throughGate, type SceneId } from '../src/scripts/city3d/scenes';
import { sceneScore } from '../src/scripts/city3d/scenescore';
import { scoreOf, trackOf } from '../src/scripts/music/tracks';
import { GATE, LOT9_SPAWN, RIDE, RIDER, rideSpot } from '../src/scripts/city3d/lot9';
import { LOTS } from '../src/scripts/city3d/lot9homes';
import { DARK_LOT, kidAhead, litAt, powerAt } from '../src/scripts/city3d/lot9stage';
import { ALL_HOME, backAt, catches, doorAt, homeAt, lampsAt, lanternGlow, NONE_HOME, stairLight, SWING, wickLook } from '../src/scripts/city3d/rowstage';
import { alongRow, ALL_LIT, FOLK, inRow, LAMPS, LAST, LIT, ROW_LEN, ROW_HALF, ROW_Y, WALL } from '../src/scripts/city3d/tallowrow';
import { CARAVAN, WICK } from '../src/scripts/city3d/lot9story';
import { cleanLook, DEFAULT_LOOK } from '../src/scripts/net/profile-data';

const IDS = SCENES.map((s) => s.id);
const LENGTH: Record<SceneId, [number, number]> = { home: [7, 9], emporium: [5.5, 7], fight: [4.5, 6], lot9: [8, 11], caravan: [7, 9], row: [9, 11.5], lamp: [11, 13] };
const start = (f: Film, id: string) => f.shots.slice(0, f.shots.findIndex((s) => s.id === id)).reduce((t, s) => t + s.dur, 0);

test('the scenes the owner picked, kept in the backup, switched from outside', () => {
  assert.deepEqual(IDS, ['home', 'emporium', 'fight', 'lot9', 'caravan', 'row', 'lamp']);
  // (Lot 9's way down isn't in Settings' list till it's been seen)
  assert.deepEqual(SCENES.filter((s) => s.hush).map((s) => s.id), ['caravan', 'row', 'lamp']);
  assert.ok((BACKUP_KEYS as readonly string[]).includes(SCENES_KEY));
  assert.ok(LIVE_FEATURES.some((f) => f.id === 'scenes'));
  assert.ok(isScene('home') && !isScene('race') && !isScene(3));
  for (const s of SCENES) assert.ok(s.name.split(' ').length <= 3, s.name);
  assert.ok(READY_IN.play <= 5000, 'never waited for long on the way in');
});

test('what is seen, read back clean', () => {
  assert.deepEqual(cleanSeen(null), []);
  assert.deepEqual(cleanSeen('home'), []);
  assert.deepEqual(cleanSeen({ seen: 'home' }), []);
  assert.deepEqual(cleanSeen({ v: 1, seen: ['fight', 'home', 'home', 'nope', 7] }), ['home', 'fight']);
});

test("in at the Emporium's front doors: from outside to inside through a doorway, no other way", () => {
  const face = MAIN_PODIUM[3];
  for (const d of CX_DOORWAYS.filter((x) => x.face === 's')) {
    assert.ok(throughDoors({ x: d.at, z: face + 0.1 }, { x: d.at, z: face - 0.05 }));
    assert.ok(!throughDoors({ x: d.at, z: face - 0.05 }, { x: d.at, z: face + 0.1 }), 'going out');
    assert.ok(!throughDoors({ x: d.at, z: face + 30 }, { x: d.at, z: face - 5 }), 'put there, not walked');
  }
  assert.ok(!throughDoors({ x: 36, z: face + 0.1 }, { x: 36, z: face - 0.05 }), 'the glass beside them');
  assert.ok(!throughDoors({ x: NaN, z: NaN }, { x: 30, z: face - 0.05 }));
  assert.ok(nearDoors(EMPORIUM_DOOR.x, EMPORIUM_DOOR.z + 10) && !nearDoors(-230, 380));
});

test("in at Lot 9's gate: from the avenue, on foot, no other way", () => {
  assert.ok(throughGate({ x: GATE.x + 0.1, z: GATE.z }, { x: GATE.x - 0.05, z: GATE.z + 1 }));
  assert.ok(!throughGate({ x: GATE.x - 0.1, z: GATE.z }, { x: GATE.x + 0.05, z: GATE.z }), 'going out');
  assert.ok(!throughGate({ x: GATE.x + 0.1, z: GATE.z + 9 }, { x: GATE.x - 0.05, z: GATE.z + 9 }), 'the fence beside it');
  assert.ok(!throughGate({ x: 30, z: GATE.z }, { x: -60, z: GATE.z }), 'put there, not walked');
  assert.ok(!throughGate({ x: NaN, z: NaN }, { x: GATE.x - 0.05, z: GATE.z }));
  assert.ok(nearGate(LOT9_SPAWN.x, LOT9_SPAWN.z) && !nearGate(EMPORIUM_DOOR.x, EMPORIUM_DOOR.z));
});

test('Lot 9: a kid out ahead of him, every light out at once, then one where nobody lives', () => {
  for (const tall of [false, true]) {
    const f = sceneFilm('lot9', { tall });
    const s = f.lot9!;
    assert.ok(f.shots.every((x) => x.time === 'dusk'));
    // (each thing in its own shot, time to see it before and after)
    const within = (id: string, t: number) => t > start(f, id) + 0.35 && t < start(f, id) + f.shots.find((x) => x.id === id)!.dur - 0.7;
    assert.ok(within('kid', s.kid) && within('out', s.out) && within('lit', s.lit));
    assert.equal(powerAt(s, 0), 1);
    assert.equal(powerAt(s, s.out - 0.05), 1);
    for (let t = s.out + 0.07; t < filmLength(f); t += 0.1) assert.equal(powerAt(s, t), 0, 'and stays out');
    // (no more than three flashes in any second)
    for (const v of [(t: number) => powerAt(s, t), (t: number) => litAt(s, t).window, (t: number) => litAt(s, t).door]) {
      let flips = 0;
      let dir = 0;
      for (let t = s.out - 1; t < filmLength(f); t += 1 / 60) {
        const d = Math.sign(Math.round((v(t) - v(t - 1 / 60)) * 1e6));
        if (d && dir && d !== dir) flips++;
        dir = d || dir;
      }
      assert.ok(flips <= 6, `${flips}`);
    }
    assert.deepEqual(litAt(s, s.lit - 0.01), { window: 0, door: 0 });
    assert.ok(litAt(s, filmLength(f)).window > 0.99 && litAt(s, filmLength(f)).door > 0.99);
    // Whatever the city's clock says, a kid is at the corner as he should be, and never in Degen's way
    for (const now of [0, 77.7, 5000]) {
      for (let dt = -0.6; dt < 1.4; dt += 0.1) {
        const k = rideSpot(kidAhead(now + dt, dt) + RIDER.pace * (now + dt));
        const him = propAt(f, f.props!.find((p) => p.id === 'lane')!, s.kid + dt);
        assert.ok(Math.hypot(k.x - him.x, k.z - him.z) > 1.2, `${k.x},${k.z} by him`);
        if (Math.abs(dt) < 0.01) assert.ok(k.x < him.x && Math.abs(k.z - him.z) < 2.4, 'out in front of him');
      }
    }
  }
  // The caravan: condemned, boarded up, nobody in; its own light at the end
  const h = LOTS.find((l) => l.id === DARK_LOT)!.home!;
  assert.ok(h.kind === 'caravan' && h.cond === 'condemned' && h.boarded && !h.bulb && !h.tv && !h.sitter);
  assert.equal(RIDE.ahead, 0);
});

test('the caravan: the boards out in one piece, clear of him, the light up the stairs before they move', () => {
  for (const tall of [false, true]) {
    const f = sceneFilm('caravan', { tall });
    const s = f.row!;
    assert.ok(s.open! > start(f, 'boards') + 0.3 && s.open! + 1.5 < start(f, 'down'), 'all in the one shot');
    assert.equal(doorAt(s, s.open! - 0.01), 0);
    assert.ok(stairLight(s, s.open! - 0.1) > 0 && stairLight(s, 0) === 0);
    let last = 0;
    for (let t = s.open!; t < s.open! + 1.15; t += 0.05) {
      assert.ok(doorAt(s, t) >= last);
      last = doorAt(s, t);
    }
    for (let t = s.open! + 1.15; t < filmLength(f); t += 0.05) assert.ok(Math.abs(doorAt(s, t) - SWING) < 0.06);
    assert.ok(stairLight(s, start(f, 'down')) > 0.8);
    // (what swings is the width of the door: he's never in its way; and never through the wall)
    const w = 0.62;
    for (let t = 0; t < filmLength(f); t += 0.05)
      for (const p of f.props!.filter((q) => onScreen(f, q, t))) {
        const q = propAt(f, p, t);
        assert.ok(q.x > CARAVAN.body[2] + 0.25, `${p.id} at ${t}`);
        const [hx, hz] = [CARAVAN.body[2] + 0.04, CARAVAN.door[1] - w / 2];
        const a = doorAt(s, t);
        for (let k = 0; k <= 1; k += 0.1) assert.ok(Math.hypot(q.x - hx - Math.sin(a) * w * k, q.z - hz - Math.cos(a) * w * k) > 0.2, `${p.id} in the boards' way at ${t.toFixed(2)}`);
        // (on the deck once he's over it, on the ground before; never through its rail)
        assert.ok(q.x < CARAVAN.porch[2] - 0.1, `${p.id} by the rail at ${t.toFixed(2)}`);
        if (q.z > CARAVAN.porch[1] + 0.05) assert.ok(Math.abs(q.y - CARAVAN.porchY) < 0.02, `${p.id} ${q.y}`);
      }
  }
});

test('Tallow Row: he and the camera down there all through, the lamps catching away down it, all but one', () => {
  for (const tall of [false, true]) {
    const f = sceneFilm('row', { tall });
    const s = f.row!;
    for (let t = 0; t < filmLength(f); t += 0.05) {
      const c = cameraAt(f, t).pos;
      assert.ok(inRow(...c) && Math.abs(alongRow(c[0], c[2]).u) < WALL - 0.4, `the camera at ${t}`);
      for (const p of f.props!.filter((q) => onScreen(f, q, t))) {
        const q = propAt(f, p, t);
        const r = alongRow(q.x, q.z);
        assert.ok(Math.abs(r.u) < ROW_HALF && q.y >= ROW_Y - 0.01, `${p.id} at ${t}`);
        if (r.s > 0.3) assert.ok(Math.abs(q.y - ROW_Y) < 0.06, `${p.id} on the cobbles`);
        // (the very first and last frames are black)
        if (t > 0.12 && t < filmLength(f) - 0.2) assert.ok(q.speed > 0.4, `${p.id} stands still at ${t.toFixed(2)}`);
      }
    }
    const at = catches(s);
    assert.equal(at.length, LAST - 1);
    assert.ok(at.every((t) => t > start(f, 'lamps') + 0.3 && t + 0.4 < start(f, 'shops')), 'all seen');
    assert.deepEqual(lampsAt(s, 0), LAMPS.map((_, i) => (i ? 0 : 1)));
    assert.deepEqual(lampsAt(s, filmLength(f)), LIT);
  }
});

test('the last lamp: it catches as he comes under it, everyone home back down the Row, then Lot 9’s lights and Wick’s', () => {
  for (const tall of [false, true]) {
    const f = sceneFilm('lamp', { tall });
    const s = f.row!;
    const up = start(f, 'park');
    // (from just off the cuts, which fall on whole twentieths)
    for (let t = 0.012; t < filmLength(f); t += 0.05) {
      const c = cameraAt(f, t).pos;
      if (t < up - 1e-6) assert.ok(inRow(...c) && Math.abs(alongRow(c[0], c[2]).u) < WALL - 0.4 && c[1] < ROW_Y + 3.7, `the camera's down there at ${t}`);
      else assert.ok(c[1] > 0.05, `and up here at ${t}`);
      const him = f.props!.filter((q) => onScreen(f, q, t));
      assert.equal(him.length, t < start(f, 'rise') - 1e-6 ? 1 : 0, `${t}`);
      for (const p of him) {
        const q = propAt(f, p, t);
        const r = alongRow(q.x, q.z);
        assert.ok(Math.abs(q.y - ROW_Y) < 0.06 && Math.abs(r.u) < 1.2, `${p.id} at ${t}`);
        if (t > 0.12) assert.ok(q.speed > 0.4, `${p.id} stands still at ${t.toFixed(2)}`);
        for (const w of FOLK) assert.ok(Math.abs(w.s - r.s) > 0.4 || Math.abs(w.u - r.u) > 0.35, `${p.id} into ${w.id}`);
        assert.ok(Math.hypot(q.x - c[0], q.z - c[2]) > 0.6, `${p.id} into the camera at ${t.toFixed(2)}`);
      }
    }
    // (each in its own shot, with time to see it before and after)
    assert.ok(s.last! > 0.35 && s.last! + 0.8 < start(f, 'homes'));
    assert.deepEqual(lampsAt(s, 0), LIT);
    assert.deepEqual(lampsAt(s, start(f, 'homes')), ALL_LIT);
    assert.ok(homeAt(s, start(f, 'homes')) === NONE_HOME && s.home!.from === start(f, 'homes'));
    assert.equal(homeAt(s, start(f, 'rise')), ALL_HOME);
    let last = NONE_HOME;
    for (let t = 0; t < filmLength(f); t += 0.05) {
      assert.ok(homeAt(s, t) <= last, 'nobody goes out again');
      last = homeAt(s, t);
    }
    assert.ok(NONE_HOME > ROW_LEN && ALL_HOME < 0);
    assert.ok(s.up!.back > up + 0.6 && s.up!.back + 1 < start(f, 'wick') && s.up!.wick > start(f, 'wick') + 0.2);
    let flips = 0;
    let dir = 0;
    for (let t = up; t < filmLength(f); t += 1 / 60) {
      const d = Math.sign(Math.round((backAt(s, t) - backAt(s, t - 1 / 60)) * 1e6));
      if (d && dir && d !== dir) flips++;
      dir = d || dir;
    }
    assert.ok(flips <= 3, 'back, not flashing');
    assert.ok(backAt(s, up) === 0 && backAt(s, start(f, 'wick')) === 1 && lanternGlow(s, start(f, 'wick')) === 0 && lanternGlow(s, filmLength(f)) === 1);
    assert.ok(wickLook(s, start(f, 'wick'))[0] > 0.8 && wickLook(s, filmLength(f) - 0.4)[0] < 0.3, 'from her lantern to the fire');
    const c = cameraAt(f, stillAt('lamp', f)).pos;
    assert.ok(Math.hypot(c[0] - WICK.x, c[2] - WICK.z) < 2.2);
  }
  // (the others leave all of it as it was)
  const row = sceneFilm('row').row!;
  assert.ok(homeAt(row, 9) === NONE_HOME && backAt(row, 9) === 1 && lanternGlow(row, 9) === 0);
});

test('each film is sound, short, and up from black into the game (wide and upright)', () => {
  for (const id of IDS)
    for (const tall of [false, true]) {
      const f = sceneFilm(id, { tall });
      assert.deepEqual(filmProblems(f), [], id);
      const [a, b] = LENGTH[id];
      const len = filmLength(f);
      assert.ok(len >= a && len <= b, `${id} ${len}`);
      assert.equal(blackAt(f, 0), 1);
      assert.ok(f.fov <= 75);
      // (the camera's always on the move: no shot opens on a held picture)
      let t = 0;
      for (const s of f.shots) {
        const p = cameraAt(f, t + 0.05).pos;
        const q = cameraAt(f, t + s.dur - 0.05).pos;
        assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > 0.15, `${id}/${s.id} holds still`);
        t += s.dur;
      }
    }
  // (waking goes over to the game's camera; the others go down to black)
  assert.equal(blackAt(sceneFilm('home'), filmLength(sceneFilm('home'))), 0);
  for (const id of ['emporium', 'fight', 'lot9', 'caravan', 'row', 'lamp'] as const) assert.ok(blackAt(sceneFilm(id), filmLength(sceneFilm(id))) > 0.99);
});

test('the copy: made-up names, no numbers or prices but the city’s own name and Lot 9’s', () => {
  for (const id of IDS)
    for (const s of sceneFilm(id).shots)
      for (const c of s.cards ?? []) for (const w of [c.text, c.sub]) if (w && w !== 'Sector 7' && w !== 'Lot 9') assert.ok(/^[A-Z][A-Za-z' ]+$/.test(w), w);
});

test('waking up: he’s sat at his desk from the cut, on the den’s floor, the camera indoors with him', () => {
  const f = sceneFilm('home');
  const p = f.props!.find(isActor)!;
  const [a, b] = actorSpan(f, p);
  assert.ok(Math.abs(a - start(f, 'desk')) < 1e-9 && Math.abs(b - filmLength(f)) < 1e-9);
  const q = propAt(f, p, a + 0.1);
  assert.ok(Math.abs(q.x - DEN_WAKE.x) < 1e-6 && Math.abs(q.z - DEN_WAKE.z) < 1e-6 && Math.abs(q.y - DEN_WAKE.y) < 1e-6);
  assert.deepEqual([p.keys[0].on![0], p.keys[0].on![2]], [DEN_SEAT.x, DEN_SEAT.z]);
  for (const t of [a + 0.01, (a + b) / 2, b - 0.01]) {
    const c = cameraAt(f, t).pos;
    assert.ok(inHouse(c[0], c[2], c[1]) && c[1] < 0, `${c}`);
  }
  // (the house's outside not in yet: the city, then the den)
  const short = sceneFilm('home', { house: false });
  assert.deepEqual(short.shots.map((s) => s.id), ['city', 'desk']);
  assert.deepEqual(filmProblems(short), []);
  // (the camera outside stays over his own ground)
  const out = cameraAt(f, start(f, 'house') + 1).pos;
  assert.ok(out[0] > HOME.plot[0] && out[0] < HOME.plot[2] && out[2] > HOME.plot[1] && out[2] < HOME.plot[3]);
  assert.ok(Math.hypot(HOUSE_SPOT.x - out[0], HOUSE_SPOT.z - out[2]) < HOUSE_SPOT.r);
});

test('the Emporium: a real fist bump at the doors, then the three of them up the steps and in', () => {
  const f = sceneFilm('emporium');
  const degen = f.props!.find((p) => p.id === 'degen')!;
  const k = degen.keys.find((x) => x.moment === 'bump')!;
  assert.equal(pairOf(f, degen, k)?.who, 'slimewhale');
  const seen = (t: number) => f.props!.filter((p) => onScreen(f, p, t)).map((p) => p.id);
  assert.deepEqual(seen(1), []);
  assert.deepEqual(seen(start(f, 'bump') + 0.1), ['degen', 'whale', 'smilex']);
  assert.deepEqual(seen(start(f, 'in') + 0.1), ['in', 'in-whale', 'in-smilex']);
  const end = filmLength(f) - 0.01;
  const going = f.props!.find((p) => p.id === 'in')!;
  assert.ok(propAt(f, going, end).z < MAIN_PODIUM[3], 'he’s in by the end');
  assert.ok(propAt(f, going, end).y > propAt(f, going, start(f, 'in')).y + 0.15, 'up the steps');
  assert.ok(propAt(f, going, start(f, 'in')).speed > 0.5, 'already walking at the cut');
  for (const who of ['slimewhale', 'smilex'] as const) {
    // (you as one of the two: the other's there alone)
    const g = sceneFilm('emporium', { look: cleanLook({ ...DEFAULT_LOOK, character: who }) });
    assert.deepEqual(filmProblems(g), []);
    assert.ok(g.props!.every((p) => p.who !== who));
    assert.equal(g.props!.length, 4);
  }
});

test('the first bout: whoever you picked, both in their corners all through, the bell the game’s own', () => {
  for (const foe of BOT_LEVELS) {
    const f = sceneFilm('fight', { foe, style: 'street' });
    assert.equal(f.fight!.foe, foe);
    assert.equal(f.fight!.style, 'street');
    assert.deepEqual(fightSpan(f), [0, filmLength(f)]);
    assert.ok(fightTime(f, filmLength(f)) < BELL, 'no bell in it');
    const t = start(f, 'foe') + 0.8;
    assert.equal(cardsAt(f, t)[0].card.text, FIGHT_BOTS[foe].name);
    const s = shotAt(f, t).shot.follow!.subject;
    assert.ok(s.kind === 'fight' && s.who === 'foe');
  }
});

test('in what you’re wearing', () => {
  const look = cleanLook({ ...DEFAULT_LOOK, kind: 'hoodie' });
  for (const id of IDS) assert.equal(sceneFilm(id, { look }).look, look);
  const f = sceneFilm('emporium', { look });
  assert.equal(lookOf(f, f.props![0]), look);
});

test('under reduced motion, a still: a telling moment, lit, held a few seconds', () => {
  assert.ok(STILL_SECS >= 2 && STILL_SECS <= 4);
  for (const id of IDS) {
    const f = sceneFilm(id);
    const t = stillAt(id, f);
    assert.ok(t > 0 && t < filmLength(f));
    assert.equal(blackAt(f, t), 0);
    assert.ok(cardsAt(f, t).some((c) => c.alpha > 0.99), id);
  }
});

test('each waits for no more than what is round it', () => {
  for (const id of IDS) for (const s of SCENE_SPOTS[id]) assert.ok(s.r <= 24, id);
});

test('each heard: a bar on its telling cut, the last chord as it ends, the fists meeting as they do', () => {
  const on: Record<SceneId, string> = { home: 'desk', emporium: 'bump', fight: 'degen', lot9: 'lit', caravan: 'boards', row: 'lamps', lamp: 'wick' };
  for (const id of IDS)
    for (const o of [{}, { house: false }, { tall: true }]) {
      const f = sceneFilm(id, o);
      const s = sceneScore(id, f);
      const t = trackOf(s.track)!;
      const score = scoreOf(t, s.secs);
      const bar = 240 / t.bpm;
      assert.ok(Math.abs(score.end - s.end) < 1e-6 && Math.abs(score.beat * 4 - bar) < 1e-6, `${id}: played at its own tempo`);
      const cut = (start(f, on[id]) + s.skip) / bar;
      assert.ok(Math.abs(cut - Math.round(cut)) < 1e-6, `${id}: a bar on the cut`);
      assert.ok(s.skip > -0.4 && s.skip < bar, `${id}: heard from the start`);
      const chord = s.end - s.skip;
      assert.ok(Math.abs(chord - filmLength(f)) < bar / 2 + 0.01, `${id}: its last chord at ${chord} of ${filmLength(f)}`);
      const still = sceneScore(id, f, STILL_SECS);
      assert.ok(still.skip === 0 && still.end < 5 && !still.cues.length);
    }
  const f = sceneFilm('emporium');
  assert.equal(sceneScore('row', sceneFilm('row')).cues.length, LAST - 1);
  const [bump, ...more] = sceneScore('emporium', f).cues;
  assert.equal(more.length, 0);
  assert.ok(bump.at > start(f, 'bump') + 0.3 && bump.at < start(f, 'in'), 'seen as it lands');
  // (the bell's the game's own, as the bout starts)
  assert.equal(sceneScore('fight', sceneFilm('fight')).without, 'ring');
});
