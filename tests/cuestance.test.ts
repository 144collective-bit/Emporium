// Pool down the cue (docs/table-fp-plan.md): in first person (Phase 1) his eye down the cue, the open bridge on the
// cloth with the cue in its V, his right hand on the butt; in third (Phase 2) where he stands for it, the way there
// round the table and the camera on him; every shot at the Emporium's tables and the pub's
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BRIDGE, CUE_FP, CUE_TP, cueRoute, cueSpot, cueStance, cueView, inTable, type CueStance, type Spot, type V3 } from '../src/scripts/city3d/cuestance';
import { MOMENT, createMoment } from '../src/scripts/city3d/moments';
import { cueAt, cueCam, cueStanceAt, tableRect, type PoolState, type TableAt } from '../src/scripts/city3d/tablegame3d';
import { POOL_TABLE, POOL_TABLES, TABLE_HALF, TABLE_K, floorTurn, tablePoint } from '../src/scripts/city3d/poolhall';
import { PUB_CLOTH, PUB_PIECES, PUB_RAIL, PUB_TABLE_K, PUB_TURN, pubTablePoint } from '../src/scripts/city3d/pubgames';
import { ARM, bridgeGeometry } from '../src/scripts/city3d/fparm';
import { FIGURE_SCALE } from '../src/scripts/city3d/figure';

const hall = POOL_TABLES[0];
const TABLES: { name: string; t: TableAt; s: number }[] = [
  { name: 'the hall', t: { game: 'pool8', k: TABLE_K, turn: floorTurn(hall.floor), cloth: POOL_TABLE.h - 0.015, rail: TABLE_HALF, point: (x, z, h) => tablePoint(hall, x, z, h) }, s: 1 },
  { name: 'the pub', t: { game: 'pool8', k: PUB_TABLE_K, turn: PUB_TURN, cloth: PUB_CLOTH, rail: PUB_RAIL, point: pubTablePoint }, s: PUB_PIECES },
];
const state = (x: number, z: number, aim: number, phase = 'aim', power = 0, turn = 'you'): PoolState => ({
  balls: [{ n: 0, x, z, on: true, ax: 0, az: 0 }],
  aim,
  power,
  phase,
  turn,
});
const SPOTS: [number, number][] = [
  [-0.5, 0],
  [0, 0],
  [0.85, 0.4],
  [-0.9, -0.42],
  [0.3, -0.45],
];
const AIMS = Array.from({ length: 16 }, (_, i) => (i / 16) * Math.PI * 2);
const v = (p: V3) => new THREE.Vector3(p.x, p.y, p.z);
const reach = (ARM.upper + ARM.fore) * FIGURE_SCALE;

/** Every stance at both tables: every spot, every aim, the cue at rest and drawn right back */
function* stances(): Generator<{ name: string; t: TableAt; s: number; st: CueStance; cloth: number; ball: V3; power: number }> {
  for (const { name, t, s } of TABLES)
    for (const [x, z] of SPOTS)
      for (const aim of AIMS)
        for (const power of [0, 1]) {
          const ps = state(x, z, aim, power ? 'charge' : 'aim', power);
          const st = cueStanceAt(t, ps, s)!;
          assert.ok(st, `${name}: a stance`);
          yield { name, t, s, st, cloth: t.point(x, z, t.cloth).y, ball: cueAt(t, ps, ps.balls[0], s).ball, power };
        }
}

/** Where a point is from the eye looking at `at`: across (right +) and up, as angles */
function seen(st: CueStance, p: V3) {
  const f = v(st.at).sub(v(st.eye)).normalize();
  const r = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize();
  const u = new THREE.Vector3().crossVectors(r, f);
  const d = v(p).sub(v(st.eye));
  const z = d.dot(f);
  return { ahead: z, across: Math.atan2(d.dot(r), z), up: Math.atan2(d.dot(u), z) };
}

test('the cue: from its tip up through the bridge to his grip; the bridge on the line, back from the ball', () => {
  for (const { name, st, cloth, ball } of stances()) {
    const at = `${name} ${JSON.stringify(st.tip)}`;
    // (the V as high over the cloth as the hand holds it, back from the ball by the bridge's length, on the shot's line)
    assert.ok(Math.abs(st.bridge.y - cloth - (BRIDGE.v[2] - BRIDGE.floor) * FIGURE_SCALE) < 1e-9, at);
    const back = Math.hypot(st.bridge.x - ball.x, st.bridge.z - ball.z);
    assert.ok(Math.abs(back - CUE_FP.bridge * FIGURE_SCALE) < 1e-9, `${at}: ${back}`);
    // (the cue's line through the tip and the V; the butt up, a few degrees)
    const c = v(st.cue);
    assert.ok(v(st.tip).sub(v(st.bridge)).normalize().distanceTo(c) < 1e-9, at);
    const tilt = Math.asin(-c.y);
    assert.ok(tilt > 0.02 && tilt < 0.3, `${at}: the cue tipped ${tilt.toFixed(3)}`);
    // (his grip back along it, behind the bridge, over the cloth)
    assert.ok(Math.abs(v(st.grip).distanceTo(v(st.tip)) - CUE_FP.grip * FIGURE_SCALE) < 1e-9, at);
    assert.ok(st.grip.y > st.bridge.y, at);
  }
});

test('the eye: down over the cue, back from the ball; the bridge, the cue and the ball in view, a phone upright too', () => {
  // (the first-person view's 70 degrees up and down; across, as wide as an upright phone's)
  const half = THREE.MathUtils.degToRad(35);
  const across = Math.atan(Math.tan(half) * (9 / 19.5));
  for (const { name, st, cloth, ball } of stances()) {
    const at = `${name} ${JSON.stringify(ball)}`;
    assert.ok(Math.abs(st.eye.y - cloth - CUE_FP.eye.up * FIGURE_SCALE) < 1e-9, at);
    // (over the cue where it passes under him)
    const under = v(st.tip).addScaledVector(v(st.cue), -v(st.tip).sub(v(st.eye)).setY(0).length() / Math.hypot(st.cue.x, st.cue.z));
    assert.ok(st.eye.y - under.y > 0.08 * FIGURE_SCALE, `${at}: eye ${(st.eye.y - under.y).toFixed(3)} over the cue`);
    for (const [what, p] of [
      ['the ball', ball],
      ['the bridge', st.bridge],
      ['the tip', st.tip],
    ] as const) {
      const k = seen(st, p);
      assert.ok(k.ahead > 0, `${at}: ${what} ahead`);
      assert.ok(Math.abs(k.across) < across * 0.9 && Math.abs(k.up) < half * 0.9, `${at}: ${what} in view (${k.across.toFixed(2)}, ${k.up.toFixed(2)})`);
    }
    // (the bridge in the lower half, under the ball)
    assert.ok(seen(st, st.bridge).up < seen(st, ball).up, at);
  }
});

test('his arms: the left reaches the bridge, the right the grip, both bent, never stretched past his reach', () => {
  for (const { name, st } of stances()) {
    const l = v(st.shoulderL).distanceTo(v(st.hand.wrist));
    const r = v(st.shoulderR).distanceTo(v(st.grip).add(new THREE.Vector3(0, 0.05 * FIGURE_SCALE, 0)));
    assert.ok(l < reach * 0.97 && l > reach * 0.5, `${name}: the left ${(l / reach).toFixed(2)} of his reach`);
    assert.ok(r < reach * 0.97 && r > reach * 0.35, `${name}: the right ${(r / reach).toFixed(2)} of his reach`);
    // (the left shoulder to the left of the line, the right to its right)
    const dir = v(st.at).sub(v(st.eye)).setY(0).normalize();
    const right = new THREE.Vector3(-dir.z, 0, dir.x);
    assert.ok(v(st.shoulderL).sub(v(st.eye)).dot(right) < 0 && v(st.shoulderR).sub(v(st.eye)).dot(right) > 0, name);
  }
});

test('the bridge hand: flat on the cloth under the V, still as the cue is drawn back; his grip goes back with it', () => {
  // (the hand's lowest point on the cloth, a couple of millimetres either way)
  const g = bridgeGeometry(true);
  g.computeBoundingBox();
  assert.ok(Math.abs(g.boundingBox!.min.z - BRIDGE.floor) < 0.003, `its lowest ${g.boundingBox!.min.z.toFixed(4)}`);
  // (the V on the hand's top: the cue's middle a little over the hand there, and not far above it)
  const pos = g.attributes.position;
  let top = -Infinity;
  for (let i = 0; i < pos.count; i++)
    if (Math.abs(pos.getX(i) - BRIDGE.v[0]) < 0.006 && Math.abs(pos.getY(i) - BRIDGE.v[1]) < 0.006) top = Math.max(top, pos.getZ(i));
  assert.ok(BRIDGE.v[2] - top > 0.002 && BRIDGE.v[2] - top < 0.016, `the V ${(BRIDGE.v[2] - top).toFixed(4)} over the hand`);
  for (const { t, s } of TABLES) {
    const rest = cueStanceAt(t, state(0.1, 0.1, 0.7), s)!;
    const drawn = cueStanceAt(t, state(0.1, 0.1, 0.7, 'charge', 1), s)!;
    assert.ok(v(rest.hand.wrist).distanceTo(v(drawn.hand.wrist)) < 1e-9);
    assert.ok(v(rest.bridge).distanceTo(v(drawn.bridge)) < 1e-9);
    assert.ok(v(drawn.grip).distanceTo(v(rest.grip)) > 0.05, 'the grip drawn back');
    // (the hand's wrist where its V puts it: on the cloth's side of the V, back along its fingers)
    assert.ok(rest.hand.wrist.y < rest.bridge.y);
  }
});

test('only your shot is down the cue: not the house’s, nor the balls rolling, nor the cue ball potted', () => {
  const { t } = TABLES[0];
  assert.equal(cueStanceAt(t, state(0, 0, 0, 'aim', 0, 'house')), null);
  assert.equal(cueStanceAt(t, state(0, 0, 0, 'roll')), null);
  assert.equal(cueStanceAt(t, null), null);
  const potted = state(0, 0, 0);
  potted.balls[0].on = false;
  assert.equal(cueStanceAt(t, potted), null);
  // (the stance from the cue ball's place and the drawn tip alone, at any scale)
  const st = cueStance({ x: 0, y: 1, z: 0 }, 0.98, { x: 0, z: -2 }, { x: 0, y: 1.01, z: 0.02 }, 1);
  assert.ok(st.eye.z > 0 && st.at.z < 0, 'behind the ball, looking along the shot');
});

/* ---------- Third person (Phase 2) ---------- */

/** Does the walk from `a` to `b` go into the table itself (sampled every centimetre)? */
function intoTable(r: ReturnType<typeof tableRect>, a: Spot, b: Spot, m = 0) {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.01) + 1;
  for (let i = 0; i <= n; i++) if (inTable(r, { x: a.x + ((b.x - a.x) * i) / n, z: a.z + ((b.z - a.z) * i) / n }, m)) return true;
  return false;
}

test('where he stands: clear of the table, behind his grip along the cue, to its left, facing down the shot', () => {
  for (const { name, t, st } of stances()) {
    const r = tableRect(t);
    const p = cueSpot(st, r);
    assert.ok(!inTable(r, p, CUE_TP.clear * FIGURE_SCALE * 0.99), `${name}: his feet clear of the rail`);
    const d = new THREE.Vector2(st.cue.x, st.cue.z).normalize();
    const back = (p.x - st.grip.x) * d.x + (p.z - st.grip.z) * d.y;
    assert.ok(back < -CUE_TP.behind * FIGURE_SCALE * 0.99, `${name}: behind his grip (${back.toFixed(3)})`);
    const left = (p.x - st.grip.x) * d.y - (p.z - st.grip.z) * d.x;
    assert.ok(Math.abs(left - CUE_TP.left * FIGURE_SCALE) < 1e-6, `${name}: to the cue's left (${left.toFixed(3)})`);
    assert.ok(Math.abs(Math.sin(p.face) - d.x) < 1e-9 && Math.abs(Math.cos(p.face) - d.y) < 1e-9, `${name}: facing down the shot`);
    assert.equal(p.reach, p.pushed <= CUE_TP.reach * FIGURE_SCALE, `${name}: in reach only near the rail`);
    if (!inTable(r, { x: st.grip.x - d.x * CUE_TP.behind * FIGURE_SCALE + d.y * CUE_TP.left * FIGURE_SCALE, z: st.grip.z - d.y * CUE_TP.behind * FIGURE_SCALE - d.x * CUE_TP.left * FIGURE_SCALE }, CUE_TP.clear * FIGURE_SCALE)) assert.equal(p.pushed, 0, `${name}: not pushed when clear`);
  }
  // (most of the shots off the rack's spot and the table's middle are his to play bent over the cue)
  let inReach = 0;
  let all = 0;
  for (const { t, st } of stances()) (all++, (inReach += cueSpot(st, tableRect(t)).reach ? 1 : 0));
  assert.ok(inReach / all > 0.6, `most shots in reach (${inReach}/${all})`);
});

test('the way there: round the table by its corners, never through it, the straight way when it’s clear', () => {
  for (const { name, t } of TABLES) {
    const r = tableRect(t);
    // (from all round the table, a step out from it, to every spot all round)
    const ring = Array.from({ length: 24 }, (_, i) => {
      const a = (i / 24) * Math.PI * 2;
      const k = 1 / Math.max(Math.abs(Math.cos(a)) / (r.hx + 0.25), Math.abs(Math.sin(a)) / (r.hz + 0.25));
      const u = Math.cos(a) * k;
      const w = Math.sin(a) * k;
      return { x: r.x + u * r.ax - w * r.az, z: r.z + u * r.az + w * r.ax };
    });
    let walked = 0;
    for (const from of ring)
      for (const to of ring) {
        const via = cueRoute(r, from, to);
        assert.ok(via.length <= 2, `${name}: by two corners at most`);
        const legs = [from, ...via, to];
        for (let i = 1; i < legs.length; i++) assert.ok(!intoTable(r, legs[i - 1], legs[i]), `${name}: never through the table`);
        // (straight there when the way keeps clear of the rail, a little room to spare)
        if (!intoTable(r, from, to, CUE_TP.clear * FIGURE_SCALE * 0.62)) assert.equal(via.length, 0, `${name}: straight there when nothing's in the way`);
        walked += via.length;
      }
    assert.ok(walked > 0, `${name}: some walks go round`);
  }
});

test('the camera in third person: back over him and up, the bridge and the shot ahead of it', () => {
  for (const { name, st } of stances()) {
    const c = cueView(st);
    const d = new THREE.Vector2(st.cue.x, st.cue.z).normalize();
    const ahead = (p: V3) => (p.x - c.eye.x) * d.x + (p.z - c.eye.z) * d.y;
    assert.ok(ahead(st.grip) > 0 && ahead(st.bridge) > ahead(st.grip), `${name}: his hands ahead of the camera`);
    assert.ok(c.eye.y - st.bridge.y > 0.4 * FIGURE_SCALE, `${name}: up over him`);
    assert.ok(ahead(c.at) > ahead(st.bridge), `${name}: looking down the shot`);
  }
  // (and the table's camera gives it in third person, his eye in first, null when it isn't your shot)
  for (const { t, s } of TABLES) {
    const ps = state(0, 0, 0.3);
    assert.deepEqual(cueCam(t, ps, false, s)!.eye, cueView(cueStanceAt(t, ps, s)!).eye);
    assert.deepEqual(cueCam(t, ps, true, s)!.eye, cueStanceAt(t, ps, s)!.eye);
    assert.equal(cueCam(t, state(0, 0, 0.3, 'aim', 0, 'house'), false, s), null);
  }
});

test('the moment: walked round by the corners, down over the cue, held, up again', () => {
  const m = createMoment();
  const via = [
    { x: 1, z: 0 },
    { x: 1, z: 1 },
  ];
  m.start({ kind: 'cue', x: 0, z: 1, y: 0, face: 0.5, hands: [], via: via.map((p) => ({ ...p })) }, undefined, 0, 0);
  assert.equal(m.phase, 'approach');
  // (follow its goals at a walk: by each corner in turn)
  const p = { x: 0, z: 0, face: 0 };
  const passed: number[] = [];
  for (let i = 0; i < 2000 && m.phase === 'approach'; i++) {
    const g = m.update({ dt: 1 / 60, x: p.x, z: p.z, face: p.face, speed: 0 });
    if (!g) break;
    p.x += (g.dx * g.speed) / 60;
    p.z += (g.dz * g.speed) / 60;
    if (g.face !== null) p.face = g.face;
    for (let k = 0; k < via.length; k++) if (!passed.includes(k) && Math.hypot(p.x - via[k].x, p.z - via[k].z) < 0.2) passed.push(k);
  }
  assert.deepEqual(passed, [0, 1], 'by the corners in order');
  assert.equal(m.phase, 'play');
  for (let i = 0; i < 60; i++) m.update({ dt: 1 / 60, x: p.x, z: p.z, face: p.face, speed: 0 });
  assert.equal(m.phase, 'hold');
  assert.equal(m.amount(), 1);
  m.release();
  assert.equal(m.phase, 'back');
  for (let i = 0; i < 60; i++) m.update({ dt: 1 / 60, x: p.x, z: p.z, face: p.face, speed: 0 });
  assert.equal(m.phase, 'done');
  // (from further round than a moment's usual walk, still walked)
  m.start({ kind: 'cue', x: MOMENT.approach.max + 1, z: 0, y: 0, face: 0, hands: [] }, undefined, 0, 0);
  assert.equal(m.phase, 'approach');
});
