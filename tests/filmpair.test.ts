// Two of a film's actors together (film.ts, filmedit.ts, filmpair.ts; docs/film-plan.md Phase 4g): a fist bump and a
// high five set on one's key, the other brought to it, standing the right way apart, both there till it's done, laid
// again as the first one moves; their right hands really meeting, on the skeleton, whichever way they face; the three
// of them walking in a line; and all of it reads back sound.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { actorSpan, filmProblems, MOMENT_IN, MOMENT_OUT, momentAt, momentProblems, onScreen, PAIR_GAP, PAIR_HIT, PAIRED, propAt, whoOf, WITH_GAP, type Film, type Prop, type PropKey } from '../src/scripts/city3d/film';
import { addShot, cleanFilm, lineUp, momentKey, newFilm, pairKey, pairShot, pairWith, propWarnings, relayWith, removeProp, removeShot, seenIn, setDur, setPropKey, walkWith, type CamNow } from '../src/scripts/city3d/filmedit';
import { meetAt, outOfStep, pairAmount, pairPose, SHORT, stepsBehind } from '../src/scripts/city3d/filmpair';
import { FIGURE_SCALE, makeSkeleton, newPose, poseSkeleton } from '../src/scripts/city3d/skeleton';

const CAM: CamNow = { pos: [10, 2, 9], target: [5, 0.5, 0], fov: 42 };
const near = (a: number, b: number, e = 0.011) => Math.abs(a - b) < e;
const actor = (id: string, keys: PropKey[], who?: Prop['who']): Prop => ({ id, name: id, kind: 'degen', keys, ...(who ? { who } : {}) });
const film = (props: Prop[], dur = 20): Film => ({ ...setDur(newFilm('f', CAM), 0, dur), props });
const get = (f: Film, id: string) => f.props!.find((p) => p.id === id)!;
const stand = (x: number, z: number): PropKey[] => [{ at: 0, x, z }, { at: 12, x, z }];
const walk: PropKey[] = [{ at: 0, x: 0, z: 0 }, { at: 4, x: 4, z: 0 }, { at: 10, x: 8, z: 0 }];
const gapAt = (f: Film, t: number, a = 'd', b = 'w') => {
  const p = propAt(f, get(f, a), t);
  const q = propAt(f, get(f, b), t);
  return Math.hypot(p.x - q.x, p.z - q.z);
};

test('a fist bump or a high five: the other one comes, the right way apart, and both stay till it is done', () => {
  for (const m of PAIRED) {
    const f0 = film([actor('d', walk), actor('w', stand(4, 3), 'slimewhale')]);
    const f = pairKey(f0, 'd', 1, m);
    const k = get(f, 'd').keys[1];
    assert.equal(k.moment, m);
    assert.equal(k.lookAt, 'w');
    const b = get(f, 'w').keys.find((q) => q.moment === m)!;
    assert.ok(b.along && b.lookAt === 'd' && b.at === k.at, JSON.stringify(b));
    // (on the side they came from)
    assert.ok(near(b.x, k.x) && near(b.z, k.z + PAIR_GAP[m]), `${b.x}, ${b.z}`);
    for (const s of [0, PAIR_HIT[m], MOMENT_IN[m]]) assert.ok(near(gapAt(f, 4 + s), PAIR_GAP[m], 0.02), `${m} at ${s}: ${gapAt(f, 4 + s)}`);
    assert.equal(momentAt(f, get(f, 'w'), 4.5)?.moment, m);
    // (and on again after, him to his next key, them back to theirs)
    assert.ok(gapAt(f, 9) > 1.5);
    assert.deepEqual(filmProblems(f), []);
    assert.deepEqual(propWarnings(f).filter((w) => w.why === 'moment'), []);
    assert.equal(relayWith(f), f);
  }
});

test('it is laid again when the first one moves, with someone else when asked, and comes off whole', () => {
  const f = pairKey(film([actor('d', walk), actor('w', stand(4, 3), 'slimewhale'), actor('s', stand(4, -5), 'smilex')]), 'd', 1, 'bump');
  assert.equal(get(f, 'd').keys[1].lookAt, 'w', 'the nearest');
  assert.deepEqual(pairWith(f, 'd', 4).map((p) => p.id), ['w', 's']);
  const moved = relayWith(setPropKey(f, 'd', 1, { x: 6, z: 1 }));
  assert.ok(near(gapAt(moved, 4.7), PAIR_GAP.bump, 0.02));
  assert.deepEqual(filmProblems(moved), []);
  // (the laid key isn't theirs to move)
  const j = get(f, 'w').keys.findIndex((k) => k.along);
  assert.equal(setPropKey(f, 'w', j, { x: 0 }), f);
  // (with Smilex instead: SlimeWhale's path is his own again)
  const s = pairKey(f, 'd', 1, 'five', 's');
  assert.deepEqual(get(s, 'w').keys, stand(4, 3));
  assert.ok(near(gapAt(s, 4.7, 'd', 's'), PAIR_GAP.five, 0.02));
  const off = relayWith(momentKey(s, 'd', 1, null));
  assert.deepEqual(get(off, 's').keys, stand(4, -5));
  assert.equal(get(off, 'd').keys[1].lookAt, undefined);
});

test('from where they both start, with their only key, and walking side by side', () => {
  // (both from the film's first moment)
  const f = pairKey(film([actor('d', stand(0, 0)), actor('w', stand(2, 0), 'slimewhale')]), 'd', 0, 'five');
  assert.ok(near(gapAt(f, 0.7), PAIR_GAP.five, 0.02));
  assert.deepEqual(filmProblems(f), []);
  const one = pairKey(film([actor('d', [{ at: 0, x: 0, z: 0 }]), actor('w', [{ at: 0, x: 2, z: 1 }], 'slimewhale')]), 'd', 0, 'bump');
  assert.ok(near(gapAt(one, 0.7), PAIR_GAP.bump, 0.02));
  assert.equal(relayWith(one), one);
  assert.equal(relayWith(relayWith(momentKey(one, 'd', 0, null))).props!.every((p) => p.keys.length === 1 && !p.keys[0].along), true);
  // (walking with him: they stop with him, and go on beside him)
  const w = pairKey(walkWith(film([actor('d', walk), actor('w', [{ at: 0, x: 0, z: 1 }], 'slimewhale')]), 'w', 0, 'd', 'left'), 'd', 1, 'five');
  assert.ok(near(gapAt(w, 4.7), PAIR_GAP.five, 0.02));
  assert.ok(near(gapAt(w, 8), WITH_GAP, 0.06), `${gapAt(w, 8)}`);
  assert.ok(near(propAt(w, get(w, 'w'), 5.6).x, 4, 0.05), 'still there till it is done');
  assert.deepEqual(filmProblems(w), []);
  assert.equal(relayWith(w), w);
  // (a walk with starting on that moment is taken up after it)
  const late = pairKey(walkWith(film([actor('d', walk), actor('w', [{ at: 4, x: 4, z: 1 }], 'slimewhale')]), 'w', 0, 'd', 'left'), 'd', 1, 'bump');
  assert.ok(get(late, 'w').keys.some((k) => k.with && k.at > 5));
  assert.ok(near(gapAt(late, 4.7), PAIR_GAP.bump, 0.02));
  assert.ok(near(gapAt(late, 9), WITH_GAP, 0.06));
});

test('no one there: refused, and warned in a film written so', () => {
  const alone = film([actor('d', walk)]);
  assert.equal(pairKey(alone, 'd', 1, 'bump'), alone);
  assert.equal(momentKey(alone, 'd', 1, 'five'), alone);
  const f = pairKey(film([actor('d', walk), actor('w', stand(4, 3), 'slimewhale')]), 'd', 1, 'five');
  const gone = relayWith(removeProp(f, 'w'));
  assert.deepEqual(momentProblems(gone, get(gone, 'd')).map((w) => w.why), ['no one there to high five']);
  assert.ok(filmProblems(gone).some((p) => p.includes('no one there to high five')));
  // (one of them off again before it's done)
  const early = relayWith({ ...f, props: [get(f, 'd'), { ...get(f, 'w'), keys: [{ at: 0, x: 4, z: 3 }, { at: 4.6, x: 9, z: 3 }] }] });
  assert.deepEqual(momentProblems(early, get(early, 'd')).map((w) => w.why), ['one of them walks off too soon']);
  // (something else of theirs on that very moment isn't written over)
  const busy = relayWith({ ...f, props: [get(f, 'd'), { ...get(f, 'w'), keys: [{ at: 4, x: 4, z: 3, act: 'wave', stop: true }] }] });
  assert.equal(get(busy, 'w').keys[0].act, 'wave');
  assert.deepEqual(momentProblems(busy, get(busy, 'd')).map((w) => w.why), ['no one there to high five']);
});

/** Where his right hand's bone is, and the ways its palm and its fingers face, `s` seconds in */
function hand(m: (typeof PAIRED)[number], s: number, me: { x: number; z: number }, them: { x: number; z: number }) {
  const face = Math.atan2(them.x - me.x, them.z - me.z);
  const p = newPose();
  pairPose(p, m, s, me.x, 0, me.z, face, FIGURE_SCALE, meetAt(m, { ...me, y: 0 }, { ...them, y: 0 }));
  const grip = p.grip ?? [0.2, 0.2];
  const sk = makeSkeleton();
  poseSkeleton(sk, p, grip as [number, number]);
  sk.root.updateMatrixWorld(true);
  const fig = new THREE.Matrix4().compose(new THREE.Vector3(me.x, 0, me.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), face), new THREE.Vector3(1, 1, 1).multiplyScalar(FIGURE_SCALE));
  const M = fig.multiply(sk.bones.handL.matrixWorld);
  return { at: new THREE.Vector3().setFromMatrixPosition(M), palm: new THREE.Vector3(1, 0, 0).transformDirection(M), fingers: new THREE.Vector3(0, -1, 0).transformDirection(M), pose: p, grip };
}

test('their right hands meet between them, whichever way they stand: fists knuckle to knuckle, palms flat together', () => {
  for (const m of PAIRED)
    for (const turn of [0, 1.1, 2.7, -2]) {
      const me = { x: 30, z: -12 };
      const them = { x: 30 + Math.sin(turn) * PAIR_GAP[m], z: -12 + Math.cos(turn) * PAIR_GAP[m] };
      const a = hand(m, PAIR_HIT[m], me, them);
      const b = hand(m, PAIR_HIT[m], them, me);
      const mid = meetAt(m, { ...me, y: 0 }, { ...them, y: 0 });
      const to = new THREE.Vector3(them.x - me.x, 0, them.z - me.z).normalize();
      // (each palm's middle its own half of the hands' thickness short of the point, to a centimetre and a half: a tile's 1.8 m)
      for (const h of [a, b]) assert.ok(Math.abs(h.at.distanceTo(new THREE.Vector3(mid.x, mid.y, mid.z)) - SHORT[m]) < 0.0083, `${m} ${turn}: ${h.at.toArray().map((v) => v.toFixed(3))} for ${mid.x.toFixed(3)}, ${mid.y}, ${mid.z.toFixed(3)}`);
      const apart = b.at.clone().sub(a.at);
      assert.ok(apart.dot(to) > 0, 'neither through the other');
      // (so at most two off each other's line)
      assert.ok(apart.addScaledVector(to, -apart.dot(to)).length() < 0.011, `${m}: off each other's line by ${apart.length()}`);
      if (m === 'five') {
        assert.ok(a.palm.dot(to) > 0.95 && b.palm.dot(to) < -0.95, 'palm to palm');
        assert.ok(a.fingers.y > 0.95 && b.fingers.y > 0.95, 'fingers up');
        assert.ok(a.grip[0] < 0.1, 'an open hand');
      } else {
        assert.ok(a.fingers.dot(to) > 0.95 && b.fingers.dot(to) < -0.95, 'knuckles to knuckles');
        assert.ok(a.palm.y < -0.95, 'the fist level');
        assert.ok(a.grip[0] > 0.95, 'a fist');
      }
      // (a wrist bends so far)
      const w = a.pose.arms[0].wrist!;
      assert.ok(Math.abs(w.flex ?? 0) < 1.25 && Math.abs(w.bend) < 0.9, `${m}: wrist ${w.flex?.toFixed(2)}, ${w.bend.toFixed(2)}`);
    }
});

test('the arm comes up and goes back smoothly: no jump from one frame to the next, at rest before and after', () => {
  for (const m of PAIRED) {
    assert.equal(pairAmount(m, 0), 0);
    assert.ok(pairAmount(m, PAIR_HIT[m]) > 0.999);
    assert.equal(pairAmount(m, MOMENT_IN[m]), 0);
    // (only then: neither hand near the other's on its way up, or down again)
    for (let s = 0; s <= MOMENT_IN[m]; s += 0.02) {
      if (s > PAIR_HIT[m] - 0.14 && s < PAIR_HIT[m] + 0.24) continue;
      const [a, b] = [hand(m, s, { x: 0, z: 0 }, { x: 0, z: PAIR_GAP[m] }).at, hand(m, s, { x: 0, z: PAIR_GAP[m] }, { x: 0, z: 0 }).at];
      assert.ok(a.distanceTo(b) > 0.1, `${m} at ${s.toFixed(2)}: ${a.distanceTo(b).toFixed(3)} apart`);
    }
    let last: THREE.Vector3 | null = null;
    for (let s = 0; s <= MOMENT_IN[m] + MOMENT_OUT[m]; s += 1 / 60) {
      const h = hand(m, s, { x: 0, z: 0 }, { x: 0, z: PAIR_GAP[m] }).at;
      // (a hand at a slap goes six metres a second or so: 3.6 tiles)
      if (last) assert.ok(h.distanceTo(last) * 60 < 3.8, `${m} at ${s.toFixed(2)}: ${(h.distanceTo(last) * 60).toFixed(2)} tiles a second`);
      last = h;
    }
  }
});

test('walking in a line: the other two at his sides, abreast, all the way; ones already in the film join', () => {
  const f = lineUp(film([actor('d', walk)]), 'd', 0);
  assert.deepEqual(f.props!.map(whoOf), ['degen', 'slimewhale', 'smilex']);
  for (const t of [0.5, 2, 3.7, 6, 9]) {
    const [d, w, s] = f.props!.map((p) => propAt(f, p, t));
    assert.ok(near(w.x, d.x, 0.08) && near(s.x, d.x, 0.08), `${t}: abreast`);
    assert.ok(near(w.z, -WITH_GAP, 0.05) && near(s.z, WITH_GAP, 0.05), `${t}: one each side`);
  }
  assert.deepEqual(filmProblems(f), []);
  assert.equal(relayWith(f), f);
  // (Smilex here already, off on his own from the start: he falls in from the key on; round another of them too)
  const g = lineUp(film([actor('d', walk), actor('x', [{ at: 0, x: 3, z: 5 }, { at: 9, x: -3, z: 5 }], 'smilex')]), 'd', 1);
  assert.equal(g.props!.length, 3);
  assert.ok(near(propAt(g, get(g, 'x'), 0).z, 5));
  assert.ok(near(propAt(g, get(g, 'x'), 8).z, WITH_GAP, 0.05));
  assert.deepEqual(lineUp(film([actor('x', walk, 'smilex')]), 'x', 0).props!.map(whoOf), ['smilex', 'degen', 'slimewhale']);
  // (and a high five on the way: they stop together and walk on)
  const h = pairKey(f, 'd', 1, 'five');
  assert.ok(near(gapAt(h, 4.7, 'd', get(h, 'd').keys[1].lookAt!), PAIR_GAP.five, 0.02));
  assert.deepEqual(filmProblems(h), []);
});

test('side by side but not in lockstep: each on their own footfall, back in time with their path as they set off and stop', () => {
  const f = lineUp(film([actor('d', walk)]), 'd', 0);
  const [d, w, s] = f.props!;
  assert.equal(stepsBehind(f, d), 0);
  assert.ok(stepsBehind(f, w) > 0.1 && stepsBehind(f, s) < -0.1);
  const at = (u: number) => propAt(f, w, Math.max(0, Math.min(20, u)));
  assert.equal(outOfStep(at, 2, 0), 0);
  assert.ok(outOfStep(at, 2, 0.17) > 0.12, `${outOfStep(at, 2, 0.17)}`);
  for (const u of [0, 10, 14]) assert.ok(outOfStep(at, u, 0.17) < 1e-6);
  // (eased: his steps' own clock never runs more than a fifth off the city's)
  for (let u = 0; u < 12; u += 0.05) assert.ok(Math.abs(outOfStep(at, u + 0.05, 0.17) - outOfStep(at, u, 0.17)) < 0.05 * 0.2, `${u.toFixed(2)}`);
  // (behind, he's a step back already)
  assert.equal(stepsBehind(f, get(walkWith(film([actor('d', walk), actor('w', stand(0, 1), 'slimewhale')]), 'w', 0, 'd', 'behind'), 'w')), 0);
});

test('the camera across from the two of them, on the side it is on, closing in', () => {
  const f = pairKey(film([actor('d', walk), actor('w', stand(4, 3), 'slimewhale')]), 'd', 1, 'bump');
  const g = pairShot(f, 'd', 1, CAM);
  const [a, b] = g.shots[0].keys;
  assert.ok(near(a.target[0], 4) && near(a.target[2], PAIR_GAP.bump / 2, 0.02));
  // (they stand along z: it looks along x, from the side the camera was)
  assert.ok(a.pos[0] > 5.5 && near(a.pos[2], a.target[2], 0.02) && b.pos[0] < a.pos[0]);
  assert.ok(pairShot(f, 'd', 1, { ...CAM, pos: [-9, 2, 0] }).shots[0].keys[0].pos[0] < 2.5);
  assert.equal(pairShot(f, 'd', 0, CAM), f);
});

test('it all reads back as it was, laid again if written bare', () => {
  const f = pairKey(pairKey(lineUp(film([actor('d', walk)]), 'd', 0), 'd', 1, 'five'), 'd', 2, 'bump');
  const back = cleanFilm(JSON.parse(JSON.stringify(f)))!;
  assert.deepEqual(back.props, f.props);
  const bare = JSON.parse(JSON.stringify({ ...f, props: f.props!.map((p) => ({ ...p, keys: p.keys.filter((k) => !k.along) })) }));
  assert.deepEqual(cleanFilm(bare)!.props, f.props);
});

test('seen in a shot only: his path runs on either side of the cut, so he is moving as it opens and as it ends', () => {
  let f: Film = addShot(film([], 4), 0, CAM);
  f = { ...addShot(f, 1, CAM), props: [actor('d', [{ at: 0, x: 0, z: 0 }, { at: 9, x: 9, z: 0 }])] };
  const [a, b, c] = f.shots;
  const g = seenIn(f, 'd', 1);
  const d = get(g, 'd');
  assert.deepEqual(d.only, [b.id]);
  assert.deepEqual(actorSpan(g, d), [a.dur, a.dur + b.dur]);
  assert.ok(!onScreen(g, d, a.dur - 0.01) && onScreen(g, d, a.dur) && !onScreen(g, d, a.dur + b.dur));
  assert.deepEqual(actorSpan(seenIn(f, 'd', 1, 1), get(seenIn(f, 'd', 1, 1), 'd')), [a.dur, a.dur + b.dur + c.dur]);
  assert.deepEqual(filmProblems(g), []);
  assert.deepEqual(cleanFilm(JSON.parse(JSON.stringify(g)))!.props, g.props);
  // (off again; its shot taken out: seen as his keys have him; one of no shot dropped as it's read, and caught)
  assert.equal(get(seenIn(g, 'd', null), 'd').only, undefined);
  assert.equal(get(removeShot(g, 1), 'd').only, undefined);
  const bad = { ...g, props: [{ ...d, only: ['nowhere'] }] };
  assert.ok(filmProblems(bad).some((p) => p.includes('seen only in no such shot')));
  assert.equal(cleanFilm(JSON.parse(JSON.stringify(bad)))!.props![0].only, undefined);
  // (the two put in beside him are seen when he is)
  assert.ok(lineUp(g, 'd', 0).props!.every((p) => p.only?.[0] === b.id));
});
