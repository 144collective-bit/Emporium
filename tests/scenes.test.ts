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
import { cleanSeen, isScene, nearDoors, READY_IN, SCENES, SCENES_KEY, throughDoors, type SceneId } from '../src/scripts/city3d/scenes';
import { sceneScore } from '../src/scripts/city3d/scenescore';
import { scoreOf, trackOf } from '../src/scripts/music/tracks';
import { cleanLook, DEFAULT_LOOK } from '../src/scripts/net/profile-data';

const IDS = SCENES.map((s) => s.id);
const LENGTH: Record<SceneId, [number, number]> = { home: [7, 9], emporium: [5.5, 7], fight: [4.5, 6] };
const start = (f: Film, id: string) => f.shots.slice(0, f.shots.findIndex((s) => s.id === id)).reduce((t, s) => t + s.dur, 0);

test('the scenes: the three the owner picked, kept in the backup, switched from outside', () => {
  assert.deepEqual(IDS, ['home', 'emporium', 'fight']);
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
  for (const id of ['emporium', 'fight'] as const) assert.ok(blackAt(sceneFilm(id), filmLength(sceneFilm(id))) > 0.99);
});

test('the copy: made-up names, no numbers or prices but the city’s own name', () => {
  for (const id of IDS)
    for (const s of sceneFilm(id).shots)
      for (const c of s.cards ?? []) for (const w of [c.text, c.sub]) if (w && w !== 'Sector 7') assert.ok(/^[A-Z][A-Za-z ]+$/.test(w), w);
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
  const on: Record<SceneId, string> = { home: 'desk', emporium: 'bump', fight: 'degen' };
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
  const [bump, ...more] = sceneScore('emporium', f).cues;
  assert.equal(more.length, 0);
  assert.ok(bump.at > start(f, 'bump') + 0.3 && bump.at < start(f, 'in'), 'seen as it lands');
  // (the bell's the game's own, as the bout starts)
  assert.equal(sceneScore('fight', sceneFilm('fight')).without, 'ring');
});
