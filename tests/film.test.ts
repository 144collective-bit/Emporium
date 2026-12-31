// The films (film.ts, films.ts; docs/film-plan.md): a camera path passes through its keys and carries its speed through
// them; the city's clock runs at each shot's speed, set at a cut where a shot says and never back; a followed thing's
// frame, what runs on the clock followed from it, riding and aiming; cards and fades come and go inside their shots; and every film is
// sound: its shots in order, its cards short, and its camera inside the wall and over the ground all the way through.
import { catches, doorAt, lampsAt, SWING } from '../src/scripts/city3d/rowstage';
import { alongRow, inRow, LAST, ROW_Y, WALL } from '../src/scripts/city3d/tallowrow';
import { CANVAS, fightRun, stateAt, UNDER_SHED } from '../src/scripts/city3d/filmfight';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { actionAtFilm, actionSpan, actionTime, blackAt, cameraAt, cardsAt, cityClock, cityPace, easeK, filmLength, filmProblems, frameCount, fromFrame, fightTime, raceAtFilm, raceClock, scheduledPose, shotAt, skyAt, subjectPose, onScreen, PAIR_HIT, pairOf, propAt, CARD_FADE, type Film } from '../src/scripts/city3d/film';
import { groundUnder } from '../src/scripts/city3d/freecam';
import { degenAt, droneAt, RANGE_OVER, rangeMoments, rangeRun, watchedDrone } from '../src/scripts/city3d/filmrange';
import { kartAt, raceRun } from '../src/scripts/city3d/filmrace';
import { FLIGHTS, poseAt } from '../src/scripts/city3d/airfield';
import { MONO, monoAt } from '../src/scripts/city3d/monorail';
import { relayWith } from '../src/scripts/city3d/filmedit';
import { FILMS, filmById, PHONE_OPEN, RACE_BEATS } from '../src/scripts/city3d/films';
import { lampGlow, newLamp } from '../src/scripts/city3d/dusk';
import { WALL_INNER } from '../src/scripts/city3d/wall';
import { heightAt } from '../src/scripts/city3d/terrain';

const TEST: Film = {
  id: 'test',
  name: 'Test',
  night: false,
  bars: true,
  fov: 40,
  shots: [
    {
      id: 'a',
      name: 'A',
      dur: 4,
      keys: [
        { at: 0, pos: [0, 10, 0], target: [10, 0, 0] },
        { at: 1, pos: [10, 12, 0], target: [20, 0, 0], fov: 30 },
        { at: 4, pos: [40, 10, 5], target: [50, 0, 5] },
      ],
      cards: [{ kind: 'title', text: 'Hello', from: 1, to: 3 }],
      fadeIn: 1,
    },
    { id: 'b', name: 'B', dur: 2, speed: 0.25, fadeOut: 0.5, shake: 0.1, keys: [{ at: 0, pos: [0, 5, 0], target: [0, 0, 10] }] },
  ],
};

const close = (a: number, b: number, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} ≉ ${b}`);

test('a shot is found by the time, and the last holds past the end', () => {
  assert.equal(filmLength(TEST), 6);
  assert.deepEqual([shotAt(TEST, 0).index, shotAt(TEST, 3.99).index, shotAt(TEST, 4).index, shotAt(TEST, 99).index], [0, 0, 1, 1]);
  close(shotAt(TEST, 5).local, 1);
  close(shotAt(TEST, 99).local, 2);
  close(shotAt(TEST, -3).local, 0);
  assert.equal(frameCount(TEST, 30), 180);
});

test('the camera passes through every key, and the lens with it', () => {
  // (the last key just before the cut: at 4 the next shot has begun)
  for (const k of TEST.shots[0].keys) {
    const c = cameraAt(TEST, Math.min(k.at, 4 - 1e-7));
    for (let i = 0; i < 3; i++) {
      close(c.pos[i], k.pos[i], 1e-4);
      close(c.target[i], k.target[i], 1e-4);
    }
    close(c.fov, k.fov ?? TEST.fov, 1e-4);
  }
});

test('the camera carries its speed through a key (no jolt) and moves smoothly between', () => {
  const h = 1e-4;
  const v = (t: number) => (cameraAt(TEST, t + h).pos[0] - cameraAt(TEST, t - h).pos[0]) / (2 * h);
  close(v(1 - 0.001), v(1 + 0.001), 0.2);
  // (between keys, never back on itself: this path only goes east)
  let last = -Infinity;
  for (let t = 0; t <= 4; t += 0.05) {
    const x = cameraAt(TEST, t).pos[0];
    assert.ok(x >= last - 1e-9, `back at ${t}`);
    last = x;
  }
});

test('eases run 0 to 1 and stay inside', () => {
  for (const e of ['linear', 'in', 'out', 'inOut'] as const) {
    close(easeK(e, 0), 0);
    close(easeK(e, 1), 1);
    close(easeK(e, -1), 0);
    close(easeK(e, 2), 1);
  }
});

test("the city's clock runs at each shot's speed (slow motion)", () => {
  close(cityClock(TEST, 2), 2);
  close(cityClock(TEST, 4), 4);
  close(cityClock(TEST, 5), 4.25);
  close(cityClock(TEST, 6), 4.5);
});

test('a hand-held shot shakes a little, and the same every time', () => {
  const a = cameraAt(TEST, 5);
  const b = cameraAt(TEST, 5);
  assert.deepEqual(a, b);
  const off = Math.hypot(a.pos[0], a.pos[1] - 5, a.pos[2]);
  assert.ok(off > 0 && off <= 0.1 * Math.sqrt(3) + 1e-9, `shook ${off}`);
});

test('cards fade in and out inside their times; fades come up from and go down to black', () => {
  assert.equal(cardsAt(TEST, 0.5).length, 0);
  close(cardsAt(TEST, 1).length, 1);
  close(cardsAt(TEST, 1).length ? cardsAt(TEST, 1)[0].alpha : -1, 0);
  close(cardsAt(TEST, 1 + CARD_FADE / 2)[0].alpha, 0.5);
  close(cardsAt(TEST, 2)[0].alpha, 1);
  assert.equal(cardsAt(TEST, 3.5).length, 0);
  close(blackAt(TEST, 0), 1);
  close(blackAt(TEST, 0.5), 0.5);
  close(blackAt(TEST, 2), 0);
  close(blackAt(TEST, 5.75), 0.5);
  close(blackAt(TEST, 6), 1);
});

test('a film with something wrong is caught', () => {
  assert.deepEqual(filmProblems(TEST), []);
  const bad: Film = { ...TEST, shots: [{ ...TEST.shots[0], keys: [TEST.shots[0].keys[1], TEST.shots[0].keys[0]] }, { ...TEST.shots[1], id: 'a', speed: 0 }] };
  const p = filmProblems(bad).join('\n');
  for (const w of ['first key', 'out of order', 'the id twice', 'a speed of 0']) assert.ok(p.includes(w), `not caught: ${w}\n${p}`);
});

test('every film is sound: its shots, short cards, inside the wall and over the ground all the way', () => {
  assert.ok(FILMS.length);
  assert.ok(filmById('trailer'));
  for (const f of FILMS) {
    assert.deepEqual(filmProblems(f), [], f.id);
    for (const s of f.shots)
      for (const c of s.cards ?? []) {
        for (const words of [c.text, c.sub]) if (words) assert.ok(words.length <= 30 && words.split(' ').length <= 4, `${f.id}/${s.id}: "${words}" is long`);
      }
    for (let t = 0; t <= filmLength(f); t += 0.05) {
      const { pos } = cameraAt(f, t);
      assert.ok(pos[0] > WALL_INNER[0] && pos[0] < WALL_INNER[2] && pos[2] > WALL_INNER[1] && pos[2] < WALL_INNER[3], `${f.id} at ${t.toFixed(2)} s: outside the wall`);
      // (a ring camera, Phase 5, can go low: Ropes is a hand over the yard's slab, under the shed's roof; the range's and
      // the race's ride at Degen's size, kept over the street, and over the track under the kart)
      const sub = shotAt(f, t).shot.follow?.subject;
      if (sub?.kind === 'range') assert.ok(pos[1] >= groundUnder(pos[0], pos[2]) + RANGE_OVER - 1e-6, `${f.id} at ${t.toFixed(2)} s: in the street`);
      else if (sub?.kind === 'race') assert.ok(pos[1] > subjectPose(f, sub, t)!.y + 0.15, `${f.id} at ${t.toFixed(2)} s: in the track`);
      // (down Tallow Row: inside its street, over its cobbles and under its vault)
      else if (shotAt(f, t).shot.id === 'row') assert.ok(inRow(...pos) && Math.abs(alongRow(pos[0], pos[2]).u) < WALL - 0.4 && pos[1] > ROW_Y + 0.5, `${f.id} at ${t.toFixed(2)} s: in its walls`);
      else {
        // (a camera of its own in the shed, at ringside: as low as a ring camera, Phase 4f)
        const shed = pos[0] > UNDER_SHED.x0 && pos[0] < UNDER_SHED.x1 && pos[2] > UNDER_SHED.z0 && pos[2] < UNDER_SHED.z1 && pos[1] < UNDER_SHED.y;
        // (nor one a few steps from someone on foot: at their height, Phase 4g)
        const close = (f.props ?? []).some((p) => p.kind === 'degen' && onScreen(f, p, t) && Math.hypot(propAt(f, p, t).x - pos[0], propAt(f, p, t).z - pos[2]) < 3);
        assert.ok(pos[1] > heightAt(pos[0], pos[2]) + (sub?.kind === 'fight' || shed || close ? 0.25 : 1), `${f.id} at ${t.toFixed(2)} s: in the ground`);
      }
    }
  }
});

test("a followed thing's frame: ahead, up and to its right, whichever way it faces", () => {
  const east = { x: 10, y: 2, z: 5, yaw: 0 };
  assert.deepEqual(fromFrame(east, [3, 1, 0]), [13, 3, 5]);
  // (facing east, its right is south: +z)
  assert.deepEqual(fromFrame(east, [0, 0, 2]), [10, 2, 7]);
  const north = { x: 0, y: 0, z: 0, yaw: Math.PI / 2 };
  const ahead = fromFrame(north, [4, 0, 0]);
  close(ahead[0], 0);
  close(ahead[2], -4);
  const right = fromFrame(north, [0, 0, 1]);
  close(right[0], 1);
  close(right[2], 0);
});

test("a shot's clock sets the wall clock at its cut, and a film's clock is where it starts", () => {
  const f: Film = { ...TEST, clock: 100, shots: [TEST.shots[0], { ...TEST.shots[1], clock: 500 }] };
  close(cityClock(f, 0), 100);
  close(cityClock(f, 3), 103);
  close(cityClock(f, 4), 500);
  close(cityClock(f, 6), 500.5);
  // (the frame's own time runs on from 0 at the film's pace, through the cuts)
  close(cityPace(f, 0), 0);
  close(cityPace(f, 6), 4.5);
  assert.ok(filmProblems({ ...TEST, shots: [{ ...TEST.shots[0], clock: 5 }] }).join().includes('without one'));
});

test('what runs on the clock is followed from the clock: the monorail, an aircraft, a capsule', () => {
  for (const c of [0, 17, 40.5, 99]) {
    const m = scheduledPose({ kind: 'mono' }, c)!;
    close(m.x, monoAt(c).x);
    close(m.z, MONO.z);
    const jet = scheduledPose({ kind: 'flight', id: 'jet-a' }, c)!;
    const p = poseAt(FLIGHTS.find((x) => x.id === 'jet-a')!, c);
    close(jet.x, p.x);
    close(jet.y, p.y);
    assert.ok(scheduledPose({ kind: 'wheel', capsule: 3 }, c));
  }
  assert.equal(scheduledPose({ kind: 'car', near: [0, 0] }, 0), null);
  assert.ok(filmProblems({ ...TEST, shots: [{ ...TEST.shots[0], follow: { subject: { kind: 'flight', id: 'nope' }, how: 'aim' } }] }).join().includes('no such flight'));
});

test('a riding shot moves with what it follows; an aiming one stands still and turns to it', () => {
  const ride: Film = { ...TEST, clock: 0, shots: [{ id: 'r', name: 'R', dur: 4, follow: { subject: { kind: 'mono' }, how: 'ride' }, keys: [{ at: 0, pos: [-5, 1, 6], target: [3, 1, 0] }] }] };
  const aim: Film = { ...ride, shots: [{ ...ride.shots[0], follow: { subject: { kind: 'mono' }, how: 'aim' }, keys: [{ at: 0, pos: [120, 9, 75], target: [0, 1, 0] }] }] };
  // (the train under way between 12 and 29: monorail.ts)
  const [a, b] = [cameraAt({ ...ride, clock: 16 }, 0), cameraAt({ ...ride, clock: 16 }, 3)];
  close(b.pos[0] - a.pos[0], monoAt(19).x - monoAt(16).x, 1e-6);
  const [c, d] = [cameraAt({ ...aim, clock: 16 }, 0), cameraAt({ ...aim, clock: 16 }, 3)];
  assert.deepEqual(c.pos, d.pos);
  close(d.target[0] - c.target[0], monoAt(19).x - monoAt(16).x, 1e-6);
  // A car the director hasn't found stands in at its spot
  const car: Film = { ...TEST, shots: [{ id: 'c', name: 'C', dur: 2, follow: { subject: { kind: 'car', near: [50, 320], deck: true }, how: 'ride' }, keys: [{ at: 0, pos: [-6, 2, 0], target: [10, 1, 0] }] }] };
  const s = cameraAt(car, 1);
  close(s.pos[0], 44);
  close(s.pos[2], 320);
  const found = cameraAt(car, 1, () => ({ x: 0, y: 0, z: 0, yaw: 0 }));
  close(found.pos[0], -6);
});

test("every film's clock only goes forward", () => {
  for (const f of FILMS) {
    let last = -Infinity;
    for (let t = 0; t <= filmLength(f); t += 0.05) {
      const c = cityClock(f, t);
      assert.ok(c >= last - 1e-9, `${f.id} at ${t.toFixed(2)} s: the clock went back`);
      last = c;
    }
  }
});

test('a key that stops is passed at rest; two the same that stop hold the camera still between them; no jolts', () => {
  const mk = (stop: boolean, same = false): Film => ({
    ...TEST,
    shots: [{ id: 'a', name: 'A', dur: 4, keys: [{ at: 0, pos: [0, 10, 0], target: [10, 0, 0] }, { at: 2, pos: [20, 10, 0], target: [30, 0, 0], stop }, { at: 3, pos: [same ? 20 : 30, 10, 0], target: [same ? 30 : 40, 0, 0], stop: same }, { at: 4, pos: [60, 10, 0], target: [70, 0, 0] }] }],
  });
  const x = (f: Film, t: number) => cameraAt(f, t).pos[0];
  const speed = (f: Film, t: number) => Math.abs(x(f, t + 1e-4) - x(f, t - 1e-4)) / 2e-4;
  assert.ok(speed(mk(true), 2) < 0.05);
  assert.ok(speed(mk(false), 2) > 5);
  const held = mk(true, true);
  for (const t of [2, 2.3, 2.7, 3]) assert.ok(Math.abs(x(held, t) - 20) < 1e-9);
  for (const t of [2, 3]) assert.ok(speed(held, t) < 0.05);
  assert.deepEqual(filmProblems(held), []);
});

test('a tilt runs through its keys; the sky is the shot’s own, else the film’s', () => {
  const f: Film = {
    ...TEST,
    rain: true,
    shots: [
      { id: 'a', name: 'A', dur: 2, time: 'sunset', rain: false, keys: [{ at: 0, pos: [0, 10, 0], target: [10, 0, 0], roll: -10 }, { at: 2, pos: [5, 10, 0], target: [15, 0, 0], roll: 10 }] },
      { id: 'b', name: 'B', dur: 2, keys: [{ at: 0, pos: [0, 10, 0], target: [10, 0, 0] }] },
    ],
  };
  assert.equal(cameraAt(f, 0).roll, -10);
  assert.ok(Math.abs(cameraAt(f, 1).roll) < 1e-9);
  assert.equal(cameraAt(f, 3).roll, 0);
  assert.deepEqual(skyAt(f, 1), { time: 'sunset', rain: false });
  assert.deepEqual(skyAt(f, 3), { time: 'day', rain: true });
  assert.ok(filmProblems({ ...f, shots: [{ ...f.shots[0], keys: [{ ...f.shots[0].keys[0], roll: 120 }] }] }).length > 0);
});

test("the trailer cuts straight into the movement: nothing on screen waits to begin (the owner's rule), on both cuts", () => {
  for (const id of ['trailer', 'trailer-phone']) {
    const f = filmById(id)!;
    const race = raceRun(f.race!);
    const range = rangeRun(f.range!);
    const fight = fightRun(f.fight!);
    const shots = range.shots.map((s) => actionAtFilm(f, 'range', s.tick / 60));
    const swings = fight.events.filter(({ e }) => e.kind === 'swing').map(({ tick }) => actionAtFilm(f, 'fight', tick / 60));
    let at = 0;
    for (const s of f.shots) {
      const t = at + 0.02;
      const what = `${id}/${s.id}`;
      const sub = s.follow?.subject;
      // (how fast the camera's own move is as the shot begins, whatever it follows: metres a second)
      const own = { ...f, shots: [{ ...s, follow: undefined, shake: 0 }] };
      const [a, b] = [cameraAt(own, 0.02), cameraAt(own, 0.12)];
      const cam = Math.hypot(...a.pos.map((x, i) => b.pos[i] - x)) / 0.1;
      const speed = () => {
        const [p, q] = [subjectPose(f, sub!, t)!, subjectPose(f, sub!, t + 0.1)!];
        return Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) / 0.1;
      };
      if (sub?.kind === 'race') assert.ok(kartAt(race, race.me, raceClock(f, t) * 60).speed > 7, `${what}: the kart's barely moving`);
      else if (sub?.kind === 'flight') assert.ok(speed() > 20, `${what}: the jet at ${speed()}`);
      else if (sub?.kind === 'mono') assert.ok(speed() > 5, `${what}: the monorail at ${speed()}`);
      else if (sub?.kind === 'range') {
        // (firing within half a second of the cut, or his gun swinging onto the next)
        const turn = (u: number) => degenAt(range, u * 60);
        const [g, h] = [t, t + 0.1].map((x) => turn(actionTime(f, 'range', x)));
        const swing = Math.abs(Math.atan2(Math.sin(h.yaw - g.yaw), Math.cos(h.yaw - g.yaw))) + Math.abs(h.pitch - g.pitch);
        const hitJust = shots.some((x) => x > at - 0.1 && x < at + 0.5);
        assert.ok(hitJust || swing > 0.05, `${what}: he's waiting`);
      } else if (sub?.kind === 'fight') {
        // (a blow being thrown, or thrown within a third of a second, or the camera moving where they rest)
        const st = [stateAt(fight.degen, fightTime(f, t) * 60), stateAt(fight.foe, fightTime(f, t) * 60)];
        const busy = st.some((x) => x.move || x.moving > 0.05) || swings.some((x) => x >= at && x < at + 0.33);
        assert.ok(busy || cam > 0.15, `${what}: nobody's moving`);
      } else if (['way', 'row', 'five', 'bump', 'line'].includes(s.id)) {
        // (someone walking in, or all of them walking: Phase 4g)
        assert.ok(f.props!.some((p) => onScreen(f, p, t) && propAt(f, p, t).speed > 0.3), `${what}: they're standing there`);
      } else if (sub?.kind !== 'car') assert.ok(cam > (s.id === 'corner' ? 0.3 : 3), `${what}: the camera at ${cam}`);
      at += s.dur;
    }
  }
});

test("a film's cut to night has the lamps on at once and settled: none strikes a frame later", () => {
  for (const seed of [0.1, 0.5, 0.93])
    for (const t of [0.2, 0.9, 12]) {
      const l = newLamp();
      assert.equal(lampGlow(l, 1, seed, t, false), 1);
      for (let k = 1; k < 90; k++) assert.equal(lampGlow(l, 1, seed, t + k / 30), 1, `${seed} at ${t}, frame ${k}`);
      // (off by day, and struck again at the next dusk)
      assert.equal(lampGlow(l, 0, seed, t + 4), 0);
      assert.ok(lampGlow(l, 1, seed, t + 4.03) < 1);
    }
});

test('the phone cut keeps what each of its own cameras is on inside the tall picture, all through the shot', () => {
  const f = filmById('trailer-phone')!;
  const range = rangeRun(f.range!);
  const fight = fightRun(f.fight!);
  const race = raceRun(f.race!);
  // (how far across and up the picture a point is: 1 its edge)
  const seen = (t: number, p: [number, number, number]) => {
    const c = cameraAt(f, t);
    const unit = (v: number[]) => v.map((x) => x / Math.hypot(...v));
    const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const fw = unit(c.target.map((x, i) => x - c.pos[i]));
    const right = unit(cross(fw, [0, 1, 0]));
    const up = cross(right, fw);
    const v = p.map((x, i) => x - c.pos[i]);
    const h = Math.tan((c.fov * Math.PI) / 360) * dot(v, fw);
    return [Math.abs(dot(v, right)) / (h * (9 / 16)), Math.abs(dot(v, up)) / h, dot(v, fw)];
  };
  const at = (id: string) => f.shots.slice(0, f.shots.findIndex((s) => s.id === id)).reduce((a, s) => a + s.dur, 0);
  const check = (id: string, points: (t: number) => [number, number, number][]) => {
    const dur = f.shots.find((s) => s.id === id)!.dur;
    for (let k = 0.02; k < dur - 0.02; k += 0.1)
      for (const p of points(at(id) + k)) {
        const [x, y, z] = seen(at(id) + k, p);
        assert.ok(z > 0 && x < 0.95 && y < 0.95, `${id} at ${k.toFixed(1)}: ${x.toFixed(2)} across, ${y.toFixed(2)} up`);
      }
  };
  check('drone', (t) => {
    const u = actionTime(f, 'range', t) * 60;
    const d = droneAt(range, watchedDrone(range, u), u);
    return [[d.x, d.y, d.z]];
  });
  check('waits', (t) =>
    [fight.degen, fight.foe].map((s) => {
      const p = stateAt(s, fightTime(f, t) * 60);
      return [p.x, CANVAS + 0.3, p.z];
    }),
  );
  check('lead', (t) => {
    const p = kartAt(race, race.me, raceClock(f, t) * 60);
    return [[p.x, p.y + 0.4, p.z]];
  });
});

test("the trailer's cut (Phase 8): about 90 s, the city, the range, the race, the way down, the fight, the three of them after it, the finale, and its phone cut", () => {
  const f = filmById('trailer')!;
  const len = filmLength(f);
  const near2 = (a: number, b: number) => Math.abs(a - b) < 0.011;
  assert.ok(len > 80 && len < 98, `${len} s`);
  // (the scenes one after another, none on screen at once, in that order)
  const range = actionSpan(f, 'range')!;
  const race = actionSpan(f, 'race')!;
  const fight = actionSpan(f, 'fight')!;
  assert.ok(range[0] > 25 && range[1] <= race[0] + 1e-9 && race[1] <= fight[0] + 1e-9 && fight[1] < len);
  // (the three of them after it: Phase 4g; each shot opening and ending on them already moving, their hands met in it)
  // (Lot 9's way down between the race and the fight, the owner's picks of 2026-12-27: the boards swinging as it cuts in,
  // his way in clear of them; the dark, then its lamps in turn, all in the shot; and its ending never given away)
  const start = (id: string) => f.shots.slice(0, f.shots.findIndex((s) => s.id === id)).reduce((t, s) => t + s.dur, 0);
  assert.deepEqual(f.shots.map((s) => s.id).slice(f.shots.findIndex((s) => s.id === 'flag')).slice(0, 4), ['flag', 'way', 'row', 'club']);
  const row = f.row!;
  assert.ok(doorAt(row, start('way') + 0.1) - doorAt(row, start('way')) > 0.1 && doorAt(row, start('way')) < SWING * 0.5 && doorAt(row, start('row')) > SWING * 0.9);
  assert.ok(near2(row.way![0], start('way')) && near2(row.way![1], start('row')));
  const caught = catches(row);
  assert.ok(caught.length === LAST - 1 && caught[0] > start('row') && caught[0] < start('row') + 0.5 && caught[caught.length - 1] < start('club') - 0.5, `${caught}`);
  assert.ok(row.last === undefined && row.home === undefined && row.up === undefined && lampsAt(row, start('club'))[LAST] === 0);
  assert.deepEqual(f.shots.slice(-5).map((s) => s.id), ['win', 'five', 'bump', 'line', 'finale']);
  const cut = (id: string) => f.shots.slice(0, f.shots.findIndex((s) => s.id === id)).reduce((t, s) => t + s.dur, 0);
  const who = (id: string) => f.props!.find((p) => p.id === id)!;
  for (const [id, m] of [['five', 'five'], ['bump', 'bump']] as const) {
    const k = who('mates').keys.find((q) => q.moment === m)!;
    const hit = k.at + PAIR_HIT[m];
    assert.ok(pairOf(f, who('mates'), k) && hit > cut(id) + 0.3 && hit < cut(id) + 1.35, `${id} in its shot`);
  }
  assert.ok(propAt(f, who('mates'), cut('five') + 0.01).speed > 0.3 && propAt(f, who('mates-sw'), cut('five') + 0.01).speed > 0.3 && propAt(f, who('mates-sm'), cut('bump') + 0.01).speed > 0.2);
  for (const t of [cut('line') + 0.01, cut('line') + 1.6, cut('finale') - 0.01]) for (const id of ['line', 'line-sw', 'line-sm']) assert.ok(onScreen(f, who(id), t) && propAt(f, who(id), t).speed > 0.7, `${id} at ${t}`);
  assert.ok(!onScreen(f, who('mates'), cut('five') - 0.01) && !onScreen(f, who('line'), cut('finale') + 0.01));
  assert.equal(relayWith(f), f);
  // (the range's takedowns on screen: at least three)
  const downs = rangeMoments(rangeRun(f.range!)).filter((m) => m.what !== 'On his mark').map((m) => actionAtFilm(f, 'range', m.at));
  assert.ok(downs.filter((t) => t > range[0] && t < range[1]).length >= 3, `takedowns at ${downs.map((t) => t.toFixed(1))}`);
  // (the race's beats are the race's, each in the shot that shows it)
  const run = raceRun(f.race!);
  const near = (a: number, b: number) => Math.abs(a - b) < 0.01;
  assert.ok(near(RACE_BEATS.go, run.go) && near(RACE_BEATS.first, run.passes[0].at) && near(RACE_BEATS.lead, run.passes[run.passes.length - 1].at));
  assert.ok(near(RACE_BEATS.crest, run.crest) && near(RACE_BEATS.flag, run.finish));
  assert.equal(run.place[Math.round(run.finish * 60)], 1, 'he wins it');
  // (never the grid: he'd be sat waiting for the lights)
  assert.equal(raceAtFilm(f, RACE_BEATS.go), null);
  for (const [beat, shot] of [
    ['first', 'passes'],
    ['lead', 'lead'],
    ['crest', 'crest'],
    ['flag', 'flag'],
  ] as const) {
    const t = raceAtFilm(f, RACE_BEATS[beat]);
    assert.ok(t !== null && shotAt(f, t).shot.id === shot, `${beat} in its shot (${t})`);
  }
  // (the range, the race and ringside at sunset, the city and the ring by night, on both cuts)
  for (const g of [f, filmById('trailer-phone')!])
    for (const s of g.shots) {
      const k = s.follow?.subject.kind;
      const t = g.shots.slice(0, g.shots.indexOf(s)).reduce((a, x) => a + x.dur, 0) + 0.01;
      assert.equal(skyAt(g, t).time, s.id === 'way' ? 'dusk' : k === 'range' || k === 'race' || ['corner', 'five', 'bump', 'line'].includes(s.id) ? 'sunset' : 'night', `${g.id}/${s.id}`);
    }
  // (the phone cut: the same shots, no bars, its lenses opened up and still a lens)
  const p = filmById('trailer-phone')!;
  assert.equal(p.bars, false);
  assert.equal(p.shots.length, f.shots.length);
  assert.ok(near(filmLength(p), len));
  assert.ok(near(Math.tan((p.fov * Math.PI) / 360), Math.tan((f.fov * Math.PI) / 360) * PHONE_OPEN) || Math.abs(Math.tan((p.fov * Math.PI) / 360) / Math.tan((f.fov * Math.PI) / 360) - PHONE_OPEN) < 0.01);
  for (const s of p.shots) for (const k of s.keys) if (k.fov !== undefined) assert.ok(k.fov > 42 && k.fov <= 90);
});
