// Darts in first person (docs/table-fp-plan.md Phase 3): from his eyes at the oche, the dart in his right hand
// pointing where it'll go, drawn back and thrown from his fingers, at the Emporium's boards and the pub's
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { DART_FP, dartStance, throwOffset, type DartStance, type V3 } from '../src/scripts/city3d/dartstance';
import { dartStanceAt, type BoardAt, type DartsState } from '../src/scripts/city3d/tablegame3d';
import { DART_LANES, OCHE, boardPoint, floorTurn, standAt } from '../src/scripts/city3d/poolhall';
import { PUB_INTO, PUB_OCHE, pubBoardPoint, pubStand } from '../src/scripts/city3d/pubgames';
import { ARM } from '../src/scripts/city3d/fparm';
import { FIGURE_SCALE } from '../src/scripts/city3d/figure';

const lane = DART_LANES[0];
const BOARDS: { name: string; b: BoardAt; feet: V3 }[] = [
  ...DART_LANES.map((l, i) => {
    const s = standAt(l);
    return { name: `the lounge's board ${i}`, b: { into: floorTurn(l.floor), oche: OCHE, point: (x: number, y: number, out: number) => boardPoint(l, x, y, out) }, feet: { x: s.x, y: s.y, z: s.z } };
  }),
  (() => {
    const s = pubStand('darts');
    return { name: 'the pub', b: { into: PUB_INTO, oche: PUB_OCHE, point: pubBoardPoint }, feet: { x: s.x, y: s.y, z: s.z } };
  })(),
];
const SIGHTS: [number, number][] = [
  [0, 0],
  [0, 0.6],
  [0.7, -0.5],
  [-1.1, 0.3],
  [0, -1.1],
];
const THROW = Array.from({ length: 21 }, (_, i) => i / 20);
const v = (p: V3) => new THREE.Vector3(p.x, p.y, p.z);
const reach = (ARM.upper + ARM.fore) * FIGURE_SCALE;
assert.ok(lane);

/** Every stance: every board, every sight, at rest and through the throw */
function* stances(): Generator<{ name: string; b: BoardAt; st: DartStance; sight: V3; f: number | null }> {
  for (const { name, b, feet } of BOARDS)
    for (const [x, y] of SIGHTS) {
      const sight = b.point(x, y, 0);
      for (const f of [null, ...THROW]) yield { name, b, st: dartStance(feet, b.point(0, 0, 0), b.into, sight, f), sight, f };
    }
}

/** Where a point is from the eye looking at `at`: across (right +) and up, as angles */
function seen(st: DartStance, p: V3) {
  const f = v(st.at).sub(v(st.eye)).normalize();
  const r = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize();
  const u = new THREE.Vector3().crossVectors(r, f);
  const d = v(p).sub(v(st.eye));
  const z = d.dot(f);
  return { ahead: z, across: Math.atan2(d.dot(r), z), up: Math.atan2(d.dot(u), z) };
}
const deg = (r: number) => (r * 180) / Math.PI;

test('his eye: over his feet at the oche at his first person’s height, leant in a little, on the board', () => {
  for (const { name, b, feet } of BOARDS) {
    const st = dartStance(feet, b.point(0, 0, 0), b.into, null, null);
    assert.ok(Math.abs(st.eye.y - (feet.y + DART_FP.eye * FIGURE_SCALE + 0.05)) < 1e-9, `${name}: his eye's height`);
    const lean = Math.hypot(st.eye.x - feet.x, st.eye.z - feet.z);
    assert.ok(Math.abs(lean - DART_FP.lean * FIGURE_SCALE) < 1e-9, `${name}: leant in`);
    // (towards the board, and the board's a throw away, not at his nose)
    const toBoard = Math.hypot(st.at.x - st.eye.x, st.at.z - st.eye.z);
    const fromFeet = Math.hypot(st.at.x - feet.x, st.at.z - feet.z);
    assert.ok(toBoard < fromFeet, `${name}: leant towards the board`);
    assert.ok(toBoard > 0.8 && toBoard < 2.5, `${name}: the board a throw away (${toBoard.toFixed(2)})`);
  }
});

test('in view: the board, the sight, his hand and the dart, a phone upright too', () => {
  // (a 50° view up and down; upright, a phone's 0.46 of it across)
  const half = THREE.MathUtils.degToRad(25);
  const across = Math.atan(Math.tan(half) * 0.46);
  for (const { name, st, sight, f } of stances()) {
    for (const [what, p, wide] of [
      ['the sight', sight, across],
      ['the board', st.at, across],
    ] as const) {
      const a = seen(st, p);
      assert.ok(a.ahead > 0 && Math.abs(a.across) < wide && Math.abs(a.up) < half, `${name}: ${what} in view`);
    }
    if (f === null && st.dart) {
      const a = seen(st, st.dart.tip);
      assert.ok(a.ahead > 0 && Math.abs(a.across) < across && Math.abs(a.up) < half, `${name}: the dart's tip in view (${deg(a.across).toFixed(1)}°, ${deg(a.up).toFixed(1)}°)`);
      const w = seen(st, st.hand!.wrist);
      assert.ok(w.ahead > 0.15 * FIGURE_SCALE && w.across > 0 && w.up < 0, `${name}: his hand ahead, to the right and below the eye`);
    }
  }
});

test('his arm: from his right shoulder to the hand all through the throw, bent, never past his reach', () => {
  for (const { name, st } of stances()) {
    const d = v(st.hand!.wrist).distanceTo(v(st.shoulder));
    assert.ok(d < reach * 0.97 && d > reach * 0.35, `${name}: the arm's reach ${(d / reach).toFixed(2)}`);
    assert.ok(seen(st, st.shoulder).across > 0, `${name}: his right shoulder`);
  }
});

test('the dart: pointing where it’ll go, drawn back and let go, flying from his fingers', () => {
  const t = DART_FP.throw;
  for (const { name, b, feet } of BOARDS)
    for (const [x, y] of SIGHTS) {
      const sight = b.point(x, y, 0);
      const at = (f: number | null) => dartStance(feet, b.point(0, 0, 0), b.into, sight, f);
      const rest = at(null);
      // (at rest it points at the sight)
      const aim = v(sight).sub(v(rest.dart!.tip)).normalize();
      assert.ok(aim.angleTo(v(rest.dart!.dir)) < 0.01, `${name}: the dart points at the sight`);
      // (drawn back towards the eye, then on past where it rests)
      const ahead = (s: DartStance) => seen(rest, s.hand!.wrist).ahead;
      assert.ok(ahead(at(t.cock)) < ahead(rest) - 0.05 * FIGURE_SCALE, `${name}: drawn back`);
      assert.ok(ahead(at(1)) > ahead(rest) + 0.1 * FIGURE_SCALE, `${name}: followed through`);
      assert.ok(at(1).hand!.wrist.y < rest.hand!.wrist.y, `${name}: the hand dropping at the end`);
      // (in his fingers till it's let go, gone after; let go between his hand and the board)
      assert.ok(at(t.release - 0.01).dart && !at(t.release + 0.01).dart, `${name}: let go at the release`);
      assert.ok(seen(rest, rest.from).ahead > seen(rest, rest.dart!.tip).ahead, `${name}: let go ahead of where it rests`);
      assert.ok(v(rest.from).distanceTo(v(at(t.release - 1e-6).dart!.tip)) < 0.01, `${name}: from his fingers`);
    }
  // (the throw's move is continuous)
  for (let f = 0; f < 1; f += 0.01) {
    const a = throwOffset(f);
    const b = throwOffset(f + 0.01);
    assert.ok(Math.abs(a.ahead - b.ahead) < 0.03 && Math.abs(a.up - b.up) < 0.03, `the throw jumps at ${f.toFixed(2)}`);
  }
});

test('only your throws are in his hand: not the house’s, nor between visits', () => {
  const st = (phase: string, turn = 'you', from: string | null = null): DartsState => ({ sight: { x: 0, y: 0 }, darts: [], flying: from ? { from, x: 0, y: 0, f: 0.5 } : null, phase, turn });
  for (const { name, b, feet } of BOARDS) {
    assert.ok(dartStanceAt(b, feet, st('aim'))?.hand, `${name}: aiming`);
    assert.ok(dartStanceAt(b, feet, st('flying', 'you', 'you'))?.hand, `${name}: throwing`);
    assert.equal(dartStanceAt(b, feet, st('house', 'house'))?.hand, null, `${name}: the house's turn`);
    assert.equal(dartStanceAt(b, feet, st('flying', 'house', 'house'))?.hand, null, `${name}: the house's dart`);
    assert.equal(dartStanceAt(b, feet, st('pause'))?.hand, null, `${name}: between visits`);
    assert.equal(dartStanceAt(b, feet, null), null, `${name}: no game`);
    // (the camera stays his eye all through)
    assert.deepEqual(dartStanceAt(b, feet, st('house', 'house'))!.eye, dartStanceAt(b, feet, st('aim'))!.eye);
  }
});
