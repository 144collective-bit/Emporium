// Moments on foot (film.ts, filmedit.ts; docs/film-plan.md Phase 4d): walk mode's own moments on Degen's keys, played
// on the film's time. Each stands him where walk mode would (short of the door, the counter or the crate facing it, in
// front of the bench), stops him for as long as it takes or while he stands there, a jump and a vault carry him on; a
// crate is picked up, carried and put down; what can't be is warned; and all of it reads back sound.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { airAt, benchNear, carryingAt, crates, filmProblems, FILM_JUMP, JUMP_T, jumpArc, jumpsOf, MOMENT_IN, MOMENT_OUT, MOMENT_TURN, momentAt, momentProblems, momentSpan, propAt, type Film, type Prop, type PropKey, type V3 } from '../src/scripts/city3d/film';
import { cleanFilm, momentKey, MOMENT_HOLD, newFilm, propWarnings, setDur, setPropKey, type CamNow } from '../src/scripts/city3d/filmedit';
import { MOMENT, benchMark } from '../src/scripts/city3d/moments';
import { BENCHES } from '../src/scripts/city3d/pedestrians';
import { LOW_THINGS, overAhead, overLand } from '../src/scripts/city3d/vault';
import { groundUnder } from '../src/scripts/city3d/freecam';

const CAM: CamNow = { pos: [10, 20, 30], target: [40, 5, 30], fov: 42 };
const near = (a: number, b: number, e = 0.011) => Math.abs(a - b) < e;
const film = (keys: PropKey[], dur = 20): Film => ({ ...setDur(newFilm('f', CAM), 0, dur), props: [{ id: 'degen', name: 'Degen', kind: 'degen', keys }] });
const deg = (f: Film): Prop => f.props![0];
/** He walks 4 tiles along +x from (0, 0) in 2 seconds, then stands there till 10 */
const walk = (x = 0, z = 0): PropKey[] => [
  { at: 0, x, z },
  { at: 2, x: x + 4, z },
  { at: 10, x: x + 4, z },
];

test('a door: he stands short of it facing it, and stops for the push and a beat', () => {
  const f0 = film(walk());
  const door: V3 = [5, 0.5, 0.3];
  const f = momentKey(f0, 'degen', 1, 'door', door);
  const k = deg(f).keys[1];
  assert.equal(k.moment, 'door');
  assert.deepEqual(k.on, door);
  // (stood `stand.door` short of it, on the way from where he came)
  assert.ok(near(Math.hypot(door[0] - k.x, door[2] - k.z), MOMENT.stand.door, 0.02), `${k.x}, ${k.z}`);
  const m = momentAt(f, deg(f), 2.3)!;
  assert.equal(m.moment, 'door');
  assert.ok(near(m.since, 0.3));
  assert.ok(near(m.len, MOMENT_IN.door + MOMENT_OUT.door));
  // (at rest through it, and done after it)
  assert.ok(propAt(f, deg(f), 2.4).speed < 0.05);
  assert.equal(momentAt(f, deg(f), 2 + m.len + 0.05), null);
  // (no moment before its key)
  assert.equal(momentAt(f, deg(f), 1.9), null);
});

test('a door with his next key soon after: he stops on it at least as long as the door takes', () => {
  const f = momentKey(film([{ at: 0, x: 0, z: 0 }, { at: 2, x: 4, z: 0 }, { at: 3, x: 8, z: 0 }]), 'degen', 1, 'door', [5, 0.5, 0]);
  const p = deg(f);
  const k = p.keys[1];
  const a = propAt(f, p, 2 + MOMENT_IN.door + MOMENT_OUT.door - 0.1);
  assert.ok(Math.hypot(a.x - k.x, a.z - k.z) < 0.05, 'still on his key');
});

test('a look, a sit and a lean are held: the editor holds him on, his path after put back by as long', () => {
  for (const m of ['look', 'sit', 'lean'] as const) {
    const f = momentKey(film([{ at: 0, x: 0, z: 0 }, { at: 2, x: 4, z: 0 }, { at: 10, x: 8, z: 0 }, { at: 12, x: 9, z: 0 }], 30), 'degen', 1, m, [6, 0.9, 0]);
    const p = deg(f);
    const by = MOMENT_IN[m] + MOMENT_OUT[m] + MOMENT_HOLD;
    // (a copy of his key that long on, no moment on it; the rest put back)
    assert.ok(near(p.keys[2].at, 2 + by), `${m}: ${p.keys[2].at}`);
    assert.equal(p.keys[2].moment, undefined);
    assert.ok(near(p.keys[2].x, p.keys[1].x) && near(p.keys[2].z, p.keys[1].z));
    assert.ok(near(p.keys[3].at, 10 + by) && near(p.keys[4].at, 12 + by));
    // (it lasts while he stands there: to his last key at that spot, at least)
    const [a, b] = momentSpan(f, p, 1);
    assert.ok(near(a, 2) && b >= 2 + by - 1e-6, `${m}: ${a}-${b}`);
  }
});

test('a look at the end of his path lasts to the end; To camera needs nothing clicked', () => {
  const f = momentKey(film([{ at: 0, x: 0, z: 0 }, { at: 2, x: 4, z: 0 }]), 'degen', 1, 'camera');
  const p = deg(f);
  assert.equal(p.keys[1].moment, 'camera');
  assert.equal(p.keys[1].on, undefined);
  assert.equal(momentAt(f, p, 15)?.len, Infinity);
  // (a look at a thing, with nothing clicked: unchanged)
  assert.equal(momentKey(f, 'degen', 1, 'look'), f);
});

test('a sit: on the bench by the point, his back to it; else on the point, facing back the way he came', () => {
  const b = BENCHES[0];
  const y = groundUnder(b.x, b.z);
  const f = momentKey(film(walk(b.x - 6, b.z + 2)), 'degen', 1, 'sit', [b.x + 0.3, y, b.z]);
  const k = deg(f).keys[1];
  const m = benchMark(b, y);
  assert.ok(near(k.x, m.x) && near(k.z, m.z), `${k.x}, ${k.z} for ${m.x}, ${m.z}`);
  assert.deepEqual(benchNear(b.x + 0.3, b.z), b);
  // (nowhere near a bench: the point itself, his stand spot back toward where he came from)
  let x = 0;
  while (benchNear(x, 0) || benchNear(x + 6, 0)) x += 7;
  const g = momentKey(film(walk(x, 0)), 'degen', 1, 'sit', [x + 6, groundUnder(x + 6, 0), 0]);
  const s = deg(g).keys[1];
  assert.ok(s.x < x + 6 && near(s.z, 0, 0.05), `${s.x}, ${s.z}`);
  assert.ok(near(x + 6 - s.x, MOMENT.stand.bench, 0.02));
  assert.deepEqual(momentProblems(g, deg(g)), []);
  // (a point up off the ground with no bench: warned)
  const h = momentKey(film(walk(x, 0)), 'degen', 1, 'sit', [x + 6, groundUnder(x + 6, 0) + 2, 0]);
  assert.deepEqual(momentProblems(h, deg(h)).map((w) => w.why), ['no bench to sit on']);
});

test('a sit plays down, holds and stands up before he walks on', () => {
  const b = BENCHES[0];
  const f = momentKey(film([...walk(b.x - 6, b.z + 2), { at: 14, x: b.x - 9, z: b.z + 2 }]), 'degen', 1, 'sit', [b.x, groundUnder(b.x, b.z), b.z]);
  const p = deg(f);
  const [a, e] = momentSpan(f, p, 1);
  // (he's on his key from the sit's start to its end)
  for (const t of [a + 0.1, (a + e) / 2, e - 0.05]) {
    const q = propAt(f, p, t);
    assert.ok(Math.hypot(q.x - p.keys[1].x, q.z - p.keys[1].z) < 0.05, `at ${t}`);
  }
  assert.ok(e - a >= MOMENT_TURN + MOMENT.bench.down + MOMENT.bench.up - 1e-6);
});

test('crates: picked up, carried, put down; a put with none in his hands or a pick with one warned', () => {
  const keys: PropKey[] = [
    { at: 0, x: 0, z: 0 },
    { at: 2, x: 4, z: 0, moment: 'pick', on: [4.5, 0, 0] },
    { at: 6, x: 10, z: 0, moment: 'put', on: [10.5, 0, 0] },
    { at: 9, x: 14, z: 0 },
  ];
  const f = film(keys);
  const p = deg(f);
  assert.deepEqual(crates(p), [[1, 2]]);
  assert.ok(!carryingAt(f, p, 1.5));
  assert.ok(!carryingAt(f, p, 2.2), 'still picking it up');
  assert.ok(carryingAt(f, p, 2 + MOMENT_IN.pick + 0.1));
  assert.ok(carryingAt(f, p, 5.9));
  assert.ok(!carryingAt(f, p, 6.1), 'putting it down');
  assert.ok(!carryingAt(f, p, 8));
  assert.deepEqual(momentProblems(f, p), []);
  // (a pick and no put: he keeps it)
  const g = film(keys.slice(0, 2).concat({ at: 9, x: 14, z: 0 }));
  assert.deepEqual(crates(deg(g)), [[1, null]]);
  assert.ok(carryingAt(g, deg(g), 8));
  // (a put first, or two picks running)
  const h = film([{ at: 0, x: 0, z: 0, moment: 'put', on: [1, 0, 0] }, { at: 2, x: 4, z: 0, moment: 'pick', on: [4.5, 0, 0] }, { at: 5, x: 8, z: 0, moment: 'pick', on: [8.5, 0, 0] }]);
  assert.deepEqual(
    momentProblems(h, deg(h)).map((w) => w.why),
    ['a crate put down with none in his hands', 'a crate picked up with one in his hands'],
  );
  assert.equal(propWarnings(h).filter((w) => w.why === 'moment').length, 2);
});

test('a jump: up and down on the game\'s take-off and gravity, and it carries him on', () => {
  const f = momentKey(film([{ at: 0, x: 0, z: 0 }, { at: 2, x: 6, z: 0 }, { at: 4, x: 12, z: 0 }]), 'degen', 1, 'jump');
  const p = deg(f);
  assert.equal(p.keys[1].moment, 'jump');
  assert.ok(!p.keys[1].stop);
  assert.ok(propAt(f, p, 2).speed > 1, 'running on through it');
  assert.ok(near(JUMP_T, (2 * FILM_JUMP.v) / FILM_JUMP.g, 1e-9));
  assert.equal(jumpArc(-0.01), null);
  assert.equal(jumpArc(JUMP_T + 0.01), null);
  const top = jumpArc(JUMP_T / 2)!;
  assert.ok(near(top.y, (FILM_JUMP.v * FILM_JUMP.v) / (2 * FILM_JUMP.g), 1e-6) && near(top.vy, 0, 1e-6));
  assert.ok(near(jumpArc(JUMP_T - 1e-6)!.y, 0, 1e-4));
  assert.deepEqual(jumpsOf(f, p), [2]);
  assert.ok(airAt(jumpsOf(f, p), 2.2)!.y > 0);
  assert.equal(airAt(jumpsOf(f, p), 1.9), null);
  assert.ok(near(momentAt(f, p, 2.1)!.len, JUMP_T));
});

/** A low thing he can vault, come at across its thin side from 3 tiles off, and where he'd set off */
function vaultable() {
  for (const b of LOW_THINGS) {
    const [x0, z0, x1, z1] = b;
    if (x1 - x0 < z1 - z0) continue;
    const cx = (x0 + x1) / 2;
    const sz = z0 - 0.45;
    const o = overAhead(cx, sz, 0, groundUnder(cx, sz), [b], 0.17);
    if (o && o.kind === 'vault' && overLand(o, groundUnder(o.x1, o.z1))) return { b, x: cx, z: sz, o };
  }
  throw new Error('nothing to vault');
}

test('a vault: over the low thing straight ahead of him, its landing a key of its own; nothing there, no vault', () => {
  const { b, x, z, o } = vaultable();
  const f0 = film([{ at: 0, x, z: z - 3 }, { at: 1.5, x, z }, { at: 6, x, z: z + 6 }]);
  const f = momentKey(f0, 'degen', 1, 'vault', undefined, [b]);
  const p = deg(f);
  const k = p.keys[1];
  assert.equal(k.moment, 'vault');
  assert.deepEqual(k.over, { kind: 'vault', near: Math.round(o.near * 100) / 100, far: Math.round(o.far * 100) / 100, top: Math.round(o.top * 100) / 100 });
  // (the landing: the far side, as long on as walk mode's vault takes)
  const land = p.keys[2];
  assert.ok(near(land.x, o.x1, 0.02) && near(land.z, o.z1, 0.02), `${land.x}, ${land.z}`);
  assert.ok(near(land.at, 1.5 + o.dur, 0.02));
  assert.equal(p.keys.length, 4);
  assert.ok(near(momentAt(f, p, 1.6)!.len, land.at - 1.5, 1e-6));
  assert.deepEqual(momentProblems(f, p), []);
  // (with nothing low ahead: unchanged)
  assert.equal(momentKey(f0, 'degen', 1, 'vault', undefined, []), f0);
  // (a vault with nothing to go over: warned)
  const g = film([{ at: 0, x: 0, z: 0 }, { at: 2, x: 4, z: 0, moment: 'vault' }, { at: 4, x: 8, z: 0 }]);
  assert.deepEqual(momentProblems(g, deg(g)).map((w) => w.why), ['nothing low ahead to vault']);
});

test('one of an act, a ride or a moment on a key; taken off again; only Degen on foot', () => {
  const f = momentKey(film(walk()), 'degen', 1, 'door', [5, 0.5, 0]);
  // (an act takes its place)
  const g = setPropKey(f, 'degen', 1, { act: ACT });
  assert.equal(deg(g).keys[1].moment, undefined);
  assert.equal(deg(g).keys[1].on, undefined);
  assert.equal(deg(g).keys[1].act, ACT);
  // (and a moment an act's)
  const h = momentKey(g, 'degen', 1, 'jump');
  assert.equal(deg(h).keys[1].act, undefined);
  assert.equal(deg(h).keys[1].moment, 'jump');
  // (taken off)
  const i = momentKey(f, 'degen', 1, null);
  assert.equal(deg(i).keys[1].moment, undefined);
  assert.equal(deg(i).keys[1].on, undefined);
  // (not on a ride's key, nor anything but him on foot)
  const r = film([{ at: 0, x: 0, z: 0, ride: 'wheel', car: 'c' }]);
  assert.equal(momentKey(r, 'degen', 0, 'jump'), r);
  const bike: Film = { ...f, props: [{ ...deg(f), kind: 'bike', model: 'streetbike', paint: 'red' }] };
  assert.equal(momentKey(bike, 'degen', 1, 'jump'), bike);
  // (filmProblems: a moment and an act at once, a moment where it can't be)
  const bad = film([{ at: 0, x: 0, z: 0, moment: 'jump', act: ACT }]);
  assert.ok(filmProblems(bad).some((s) => s.includes('a moment and an act at once')));
  assert.ok(filmProblems({ ...bike, props: [{ ...deg(bike), keys: [{ at: 0, x: 0, z: 0, moment: 'jump' }] }] }).some((s) => s.includes("a moment it can't do")));
});
const ACT = 'wave' as const;

test('moments read back sound: kept as they were, junk dropped', () => {
  const { b, x, z } = vaultable();
  let f = momentKey(film([{ at: 0, x, z: z - 3 }, { at: 1.5, x, z }, { at: 6, x, z: z + 6 }, { at: 9, x: x + 3, z: z + 6 }]), 'degen', 1, 'vault', undefined, [b]);
  f = momentKey(f, 'degen', 3, 'look', [x + 5, 1, z + 8]);
  const back = cleanFilm(JSON.parse(JSON.stringify(f)))!;
  assert.deepEqual(deg(back).keys, deg(f).keys);
  const junk = cleanFilm({ ...f, props: [{ ...deg(f), keys: [{ at: 0, x: 0, z: 0, moment: 'fly', on: [1, 2] }, { at: 1, x: 1, z: 0, moment: 'door', on: ['a', 1, 2] }, { at: 2, x: 2, z: 0, moment: 'vault', over: { kind: 'wall', near: 1, far: 2, top: 1 } }, { at: 3, x: 3, z: 0, moment: 'jump', on: [1, 1, 1] }] }] })!;
  const ks = deg(junk).keys;
  assert.equal(ks[0].moment, undefined);
  assert.equal(ks[1].moment, 'door');
  assert.equal(ks[1].on, undefined);
  assert.equal(ks[2].over, undefined);
  assert.equal(ks[3].on, undefined);
});
