// Co-stars (film.ts, filmedit.ts; docs/film-plan.md Phase 4e): SlimeWhale and Smilex on screen beside Degen, each an
// actor of their own in their own look, with their own path, acts and moments; caught only where one of them is on
// screen twice. A look can be at a co-star, following them as they go; a walk with keeps one at another's side or a
// step behind, laid again whenever the leader moves; and all of it reads back sound.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { actorsTwice, EYE_UP, filmProblems, lookOf, lookTarget, propAt, whoOf, WITH_GAP, WITH_LAG, type Film, type Prop, type PropKey } from '../src/scripts/city3d/film';
import { cleanFilm, lookAtKey, MAX_PROP_KEYS, momentKey, newFilm, propWarnings, relayWith, setDur, setPropKey, setWho, walkWith, type CamNow } from '../src/scripts/city3d/filmedit';
import { DEFAULT_LOOK } from '../src/scripts/net/profile-data';

const CAM: CamNow = { pos: [10, 20, 30], target: [40, 5, 30], fov: 42 };
const near = (a: number, b: number, e = 0.011) => Math.abs(a - b) < e;
const actor = (id: string, keys: PropKey[], who?: Prop['who']): Prop => ({ id, name: id, kind: 'degen', keys, ...(who ? { who } : {}) });
const film = (props: Prop[], dur = 20): Film => ({ ...setDur(newFilm('f', CAM), 0, dur), props });
const get = (f: Film, id: string) => f.props!.find((p) => p.id === id)!;
/** Walking 10 tiles along +x from (0, 0) over 10 seconds, at a steady pace */
const stroll = (z = 0): PropKey[] => [
  { at: 0, x: 0, z },
  { at: 5, x: 5, z },
  { at: 10, x: 10, z },
];

test('a co-star is who they are: their own look, a name that follows, Degen the film\'s', () => {
  const f0 = { ...film([actor('degen', stroll()), { ...actor('d2', stroll(3)), name: 'Degen 2' }]), look: { ...DEFAULT_LOOK, top: '#123456' } };
  const f = setWho(f0, 'd2', 'smilex');
  const p = get(f, 'd2');
  assert.equal(p.who, 'smilex');
  assert.equal(whoOf(p), 'smilex');
  assert.equal(p.name, 'Smilex 1');
  assert.equal(lookOf(f, p)?.character, 'smilex');
  // (Degen wears the film's look still, the co-star theirs whatever the film's is)
  assert.equal(lookOf(f, get(f, 'degen'))?.top, '#123456');
  assert.notEqual(lookOf(f, p)?.top, '#123456');
  // (and back to Degen)
  const g = setWho(f, 'd2', 'degen');
  assert.equal(get(g, 'd2').who, undefined);
  assert.equal(get(g, 'd2').name, 'Degen 2');
  // (numbered after the film's others: a second Smilex is Smilex 2; on a bike the name keeps its ride)
  const both = setWho(setWho({ ...f0, props: [...f0.props!, { ...actor('d3', stroll(6)), name: 'Degen 3' }] }, 'd2', 'smilex'), 'd3', 'smilex');
  assert.equal(get(both, 'd3').name, 'Smilex 2');
  const bike: Film = { ...f0, props: [{ id: 'b', name: 'Degen on bike 1', kind: 'bike', model: 'streetbike', paint: 'red', keys: stroll() }] };
  assert.equal(get(setWho(bike, 'b', 'slimewhale'), 'b').name, 'SlimeWhale on bike 1');
  // (a name of the film's own isn't touched; a car is no one; the same again changes nothing)
  const named = setWho({ ...f0, props: [get(f0, 'degen'), { ...get(f0, 'd2'), name: 'The fixer' }] }, 'd2', 'slimewhale');
  assert.equal(get(named, 'd2').name, 'The fixer');
  const withCar = { ...f0, props: [...f0.props!, { id: 'c', name: 'Car 1', kind: 'car' as const, model: 'muscle' as const, paint: 'red' as const, keys: [{ at: 0, x: 0, z: 5 }] }] };
  assert.equal(setWho(withCar, 'c', 'smilex'), withCar);
  assert.equal(setWho(f, 'd2', 'smilex'), f);
});

test('Degen and a co-star at once are fine; the same one twice is caught, by name', () => {
  const two = film([actor('degen', stroll()), actor('sm', stroll(3), 'smilex')]);
  assert.deepEqual(actorsTwice(two), []);
  assert.deepEqual(filmProblems(two), []);
  assert.deepEqual(
    propWarnings(two).filter((w) => w.why === 'twice'),
    [],
  );
  const three = film([actor('degen', stroll()), actor('sm', stroll(3), 'smilex'), actor('sm2', stroll(6), 'smilex'), actor('sw', stroll(9), 'slimewhale')]);
  const twice = actorsTwice(three);
  assert.equal(twice.length, 1);
  assert.deepEqual(twice[0].slice(0, 2), ['sm', 'sm2']);
  assert.ok(filmProblems(three).some((p) => p.includes('Smilex twice at once')), filmProblems(three).join('; '));
  // (two of Degen still Degen's)
  const degens = film([actor('degen', stroll()), actor('d2', stroll(3))]);
  assert.ok(filmProblems(degens).some((p) => p.includes('Degen twice at once')));
});

test('a look at a co-star: held as a look is, his eyes on them as they go', () => {
  const f0 = film([actor('degen', [{ at: 0, x: 0, z: -3 }, { at: 2, x: 2, z: -3 }, { at: 12, x: 6, z: -3 }]), actor('sm', stroll(), 'smilex')]);
  const f = lookAtKey(f0, 'degen', 1, 'sm');
  const p = get(f, 'degen');
  const k = p.keys[1];
  assert.equal(k.moment, 'look');
  assert.equal(k.lookAt, 'sm');
  assert.equal(k.on, undefined);
  // (a hold after it, as for a look at a thing)
  assert.ok(p.keys.length === 4 && p.keys[2].stop, JSON.stringify(p.keys));
  // (where they are when he looks, at their eyes: it moves with them)
  for (const t of [2.2, 3, 3.8]) {
    const tg = lookTarget(f, k, t)!;
    const q = propAt(f, get(f, 'sm'), t);
    assert.ok(near(tg.x, q.x) && near(tg.z, q.z) && near(tg.y, q.y + EYE_UP), `${t}`);
  }
  assert.ok(lookTarget(f, k, 3.8)!.x > lookTarget(f, k, 2.2)!.x + 1);
  // (no warning of a look at nothing; nothing wrong)
  assert.deepEqual(propWarnings(f).filter((w) => w.why === 'moment'), []);
  assert.deepEqual(filmProblems(f), []);
  // (not at himself, at no one, at a car; a look at a thing after takes its place)
  assert.equal(lookAtKey(f0, 'degen', 1, 'degen'), f0);
  assert.equal(lookAtKey(f0, 'degen', 1, 'nobody'), f0);
  const back = momentKey(f, 'degen', 1, 'look', [9, 1, 9]);
  assert.equal(get(back, 'degen').keys[1].lookAt, undefined);
  assert.deepEqual(get(back, 'degen').keys[1].on, [9, 1, 9]);
  // (taken off with the moment)
  assert.equal(get(momentKey(f, 'degen', 1, null), 'degen').keys[1].lookAt, undefined);
  // (one at a co-star gone is caught)
  const gone = { ...f, props: [p] };
  assert.ok(filmProblems(gone).some((x) => x.includes('a look at no co-star')));
});

test('a walk with, at their left: the walker keeps at the leader\'s side all the way', () => {
  const f0 = film([actor('degen', [{ at: 0, x: 0, z: 0 }]), actor('sm', stroll(), 'smilex')]);
  const f = walkWith(f0, 'degen', 0, 'sm', 'left');
  const p = get(f, 'degen');
  assert.deepEqual(p.keys[0].with, { id: 'sm', side: 'left' });
  assert.ok(p.keys.slice(1).every((k) => k.along), 'the rest laid by it');
  // (facing +x, his left is -z: half a tile that side all the way, between the keys too)
  for (const t of [0, 1.3, 2.5, 4.1, 5, 6.7, 8.8, 10]) {
    const a = propAt(f, p, t);
    const b = propAt(f, get(f, 'sm'), t);
    assert.ok(near(a.x, b.x, 0.08) && near(a.z, b.z - WITH_GAP, 0.08), `${t}: ${a.x}, ${a.z} by ${b.x}, ${b.z}`);
  }
  // (at their right the other side)
  const r = walkWith(f0, 'degen', 0, 'sm', 'right');
  assert.ok(near(propAt(r, get(r, 'degen'), 4).z, WITH_GAP, 0.08));
  assert.deepEqual(filmProblems(f), []);
});

test('a walk with a step behind: where they were a moment before', () => {
  const f0 = film([actor('degen', [{ at: 0, x: 0, z: 0 }]), actor('sm', stroll(), 'smilex')]);
  const f = walkWith(f0, 'degen', 0, 'sm', 'behind');
  const p = get(f, 'degen');
  for (const t of [1, 3, 6, 9.5]) {
    const a = propAt(f, p, t);
    const b = propAt(f, get(f, 'sm'), t - WITH_LAG);
    assert.ok(near(a.x, b.x, 0.08) && near(a.z, b.z, 0.08), `${t}: ${a.x} by ${b.x}`);
  }
  // (on till the leader's done and a step more)
  assert.ok(near(p.keys[p.keys.length - 1].at, 10 + WITH_LAG));
});

test('a walk with is laid again as the leader moves, ends at his own next key, and comes off', () => {
  const f0 = film([actor('degen', [{ at: 0, x: 0, z: 0 }, { at: 8, x: 3, z: 6 }]), actor('sm', stroll(), 'smilex')]);
  const f = walkWith(f0, 'degen', 0, 'sm', 'left');
  let p = get(f, 'degen');
  // (his own key at 8 kept, where it was; the walk's keys all before it)
  const own = p.keys.filter((k) => !k.along);
  assert.equal(own.length, 2);
  assert.deepEqual([own[1].x, own[1].z, own[1].at], [3, 6, 8]);
  assert.ok(p.keys.filter((k) => k.along).every((k) => k.at < 8));
  // (the leader's path changed: laid again along it)
  const moved = relayWith(setPropKey(f, 'sm', 1, { z: 4 }));
  p = get(moved, 'degen');
  const a = propAt(moved, p, 5);
  const b = propAt(moved, get(moved, 'sm'), 5);
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < WITH_GAP + 0.1, `${a.x}, ${a.z} by ${b.x}, ${b.z}`);
  // (nothing to move: the very same film)
  assert.equal(relayWith(moved), moved);
  // (off: the keys it laid go with it)
  const off = walkWith(moved, 'degen', 0, null);
  assert.deepEqual(
    get(off, 'degen').keys.map((k) => k.at),
    [0, 8],
  );
  assert.equal(get(off, 'degen').keys[0].with, undefined);
  // (a leader keyed so long it'd lay past the most keys: kept to them)
  const long = film([actor('degen', [{ at: 0, x: 0, z: 0 }]), actor('sm', Array.from({ length: 50 }, (_, i) => ({ at: i * 2, x: i, z: (i % 2) * 2 })), 'smilex')], 100);
  assert.ok(get(walkWith(long, 'degen', 0, 'sm'), 'degen').keys.length <= MAX_PROP_KEYS);
});

test('a walk with only with someone else, never round in a ring, and not with a ride or a moment on it', () => {
  const f0 = film([actor('degen', [{ at: 0, x: 0, z: 0 }]), actor('sm', [{ at: 0, x: 0, z: 3 }], 'smilex'), actor('sw', stroll(6), 'slimewhale')]);
  assert.equal(walkWith(f0, 'degen', 0, 'degen'), f0);
  assert.equal(walkWith(f0, 'degen', 0, 'nobody'), f0);
  // (one walking with another, and that one with a third: each beside the one they're with)
  const chain = walkWith(walkWith(f0, 'sm', 0, 'sw', 'left'), 'degen', 0, 'sm', 'left');
  for (const t of [2, 7]) {
    const a = propAt(chain, get(chain, 'degen'), t);
    const b = propAt(chain, get(chain, 'sm'), t);
    const c = propAt(chain, get(chain, 'sw'), t);
    assert.ok(near(b.z, c.z - WITH_GAP, 0.08) && near(a.z, b.z - WITH_GAP, 0.08), `${t}: ${a.z} ${b.z} ${c.z}`);
  }
  // (back round to the one walking with him: refused)
  assert.equal(walkWith(chain, 'sw', 0, 'degen'), chain);
  const ring = walkWith(f0, 'sm', 0, 'degen');
  assert.equal(walkWith(ring, 'degen', 0, 'sm'), ring);
  // (a moment on its key takes its place)
  const f = walkWith(f0, 'degen', 0, 'sm');
  const m = momentKey(f, 'degen', 0, 'camera');
  assert.equal(get(m, 'degen').keys[0].with, undefined);
  assert.equal(get(m, 'degen').keys[0].moment, 'camera');
});

test('co-stars, their looks and their walks read back sound; junk dropped', () => {
  const f = walkWith(lookAtKey(film([actor('degen', stroll()), actor('sm', stroll(3), 'smilex')]), 'sm', 1, 'degen'), 'degen', 0, 'sm', 'right');
  const back = cleanFilm(JSON.parse(JSON.stringify(f)))!;
  assert.deepEqual(back.props, f.props);
  // (one kept without the keys it lays, as written by hand: laid as it's read)
  const bare = JSON.parse(JSON.stringify({ ...f, props: f.props!.map((p) => ({ ...p, keys: p.keys.filter((k) => !k.along) })) }));
  assert.deepEqual(cleanFilm(bare)!.props, f.props);
  const junk = cleanFilm({
    ...JSON.parse(JSON.stringify(f)),
    props: [
      { id: 'a', name: 'A', kind: 'degen', who: 'nobody', keys: [{ at: 0, x: 0, z: 0, with: { id: 'sm', side: 'above' } }, { at: 2, x: 1, z: 0, lookAt: 'sm' }] },
      { id: 'c', name: 'C', kind: 'car', who: 'smilex', keys: [{ at: 0, x: 0, z: 0, along: true }] },
    ],
  })!;
  const [a, c] = junk.props!;
  assert.equal(a.who, undefined);
  assert.equal(a.keys[0].with, undefined);
  assert.equal(a.keys[1].lookAt, undefined);
  assert.equal(c.who, undefined);
  assert.equal(c.keys[0].along, undefined);
});
