// Over a high wall (docs/climb-plan.md Phase 1; climbable.ts, wallclimb.ts, vault.ts's `wall` kind): which walls
// are marked to climb (and that nothing forbidden is), when Jump at one climbs it, and the climb itself: where he
// is stage by stage, his hands held on the top and his feet on its faces where they're planted, nothing of him
// inside it, from where he set off to the far side facing the way he was going.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FIGURE_SCALE, makeSkeleton, newPose, poseSkeleton, type BoneName } from '../src/scripts/city3d/skeleton';
import { climbKind, climbTags, tagClimb } from '../src/scripts/city3d/climbable';
import { HIGH_WALLS, OVER, isLow, isWall, overAhead, overAt, overLand, overPose, type Over } from '../src/scripts/city3d/vault';
import { STAGES, WALL, stageAt, wallAt, wallPlan, wallPose, wallWorld, type WallWay } from '../src/scripts/city3d/wallclimb';
import { SOLIDS, type Box } from '../src/scripts/city3d/solids';
import { WALL_SOLIDS, FLOOD_SOLIDS } from '../src/scripts/city3d/wall';
import { AIRBASE_SOLIDS } from '../src/scripts/city3d/airbase';
import { YARD_WALL_SOLIDS, YARD_SOLIDS, BLOCK } from '../src/scripts/city3d/sunyards';
import { COMPOUND_WALLS, WALL_H } from '../src/scripts/city3d/home';

const K = FIGURE_SCALE;
const R = 0.17;
const all = () => true;
const none = () => false;

test('the walls marked to climb: real walls among the solids, thin enough to go over, and nothing forbidden', () => {
  assert.ok(HIGH_WALLS.length >= 25, `${HIGH_WALLS.length}`);
  for (const b of HIGH_WALLS) {
    assert.equal(climbKind(b), 'wall');
    assert.ok(Math.min(b[2] - b[0], b[3] - b[1]) <= OVER.wallDeep, `${b.join(',')}: too thick to go over`);
    assert.ok(Math.max(b[2] - b[0], b[3] - b[1]) > 0.6, `${b.join(',')}: a post, not a wall`);
    assert.ok(!isLow(b), `${b.join(',')}: a low thing too`);
  }
  // (every one is a solid walking meets: the grids' copies are known by their plan numbers, lifted or not)
  assert.equal(SOLIDS.filter(isWall).length, HIGH_WALLS.length);
  assert.equal(COMPOUND_WALLS.length, 6);
  assert.ok(COMPOUND_WALLS.every((b) => b[4] - 0.15 <= OVER.wall && b[4] - 0.15 >= WALL_H - 1e-6), 'the compound wall is in reach of the climb from its yard');
  // (never the city's wall, the flood wall or the air base's)
  for (const b of [...WALL_SOLIDS, ...FLOOD_SOLIDS, ...AIRBASE_SOLIDS]) assert.equal(climbKind(b), null, `${b.join(',')}`);
  // (a lazy district marks its own as it loads: Sunridge's block walls, only the runs along x or z)
  const before = climbTags().size;
  tagClimb(YARD_WALL_SOLIDS, 'wall');
  assert.ok(climbTags().size >= before + 10, `${climbTags().size - before} block walls`);
  assert.ok(YARD_WALL_SOLIDS.every((b) => Math.min(b[2] - b[0], b[3] - b[1]) <= BLOCK.t + 1e-6 && Math.abs(b[4] - 0.15 - BLOCK.h) < 1e-6));
  assert.ok(YARD_SOLIDS.some((b) => !isWall(b)), 'the sheds, trees and slanted runs are not');
});

const wall = (h: number, d = 0.3, x0 = -3, x1 = 3): Box => [x0, 2, x1, 2 + d, h];

test('Jump at a wall marked to climb: climbed up to twice his height, square on, where its top has room for his hands', () => {
  const o = overAhead(0, 1.3, 0, 0, [wall(1.8)], R, none, all)!;
  assert.equal(o.kind, 'wall');
  assert.ok(Math.abs(o.near - 0.7) < 1e-9 && Math.abs(o.far - 1.0) < 1e-9 && o.top === 1.8);
  assert.ok(o.dur > 2.5 && o.dur < 5, `${o.dur} s`);
  assert.equal(overAhead(0, 1.3, 0, 0, [wall(1.8)], R, all, none), null, 'not marked: too high to go over');
  assert.equal(overAhead(0, 1.3, 0, 0, [wall(1.8)], R), null, 'nor by default, unless the city marks it');
  assert.equal(overAhead(0, 1.3, 0, 0, [wall(OVER.wall + 0.1)], R, none, all), null, 'too high even so');
  assert.equal(overAhead(0, 1.3, 0, 0, [wall(1.5, 0.8)], R, none, all), null, 'too thick');
  assert.equal(overAhead(0, 1.3, Math.PI, 0, [wall(1.5)], R, none, all), null, 'going the other way');
  assert.equal(overAhead(0, 0.2, 0, 0, [wall(1.5)], R, none, all), null, 'out of reach');
  // (a marked wall no higher than a low thing is gone over as one)
  assert.equal(overAhead(0, 1.3, 0, 0, [wall(0.5)], R, none, all)?.kind, 'vault');
  assert.equal(overAhead(0, 1.3, 0, 0, [wall(0.9)], R, none, all)?.kind, 'climb');
  // (come at on the slant: he turns square to it, and goes straight through)
  const s = overAhead(0, 1.5, 0.6, 0, [wall(1.5)], R, none, all)!;
  assert.equal(s.kind, 'wall');
  assert.ok(Math.abs(s.dir) < 1e-9 && s.from === 0.6 && Math.abs(s.x1) < 1e-9 && s.z1 > 2.3 + R, 'square on');
  assert.ok(Math.abs(s.near - 0.5) < 1e-9, `${s.near}: its face straight ahead of him, not along the slant`);
  assert.ok(Math.abs(wallAt(s, 0).face - 0.6) < 1e-6 && Math.abs(wallAt(s, wallPlan(s).ends[0]).face) < 1e-6, 'turned square by the take-off');
  // (at its end: no room for a hand; unless the wall carries on in another box)
  assert.equal(overAhead(0, 1.3, 0, 0, [wall(1.5, 0.3, -3, 0.1)], R, none, all), null, "its top stops beside him");
  assert.equal(overAhead(0, 1.3, 0, 0, [wall(1.5, 0.3, -3, 0.1), wall(1.5, 0.3, 0.1, 3)], R, none, all)?.kind, 'wall');
  assert.equal(overAhead(0, 1.3, 0, 0, [wall(1.5, 0.3, -3, 0.1), wall(1.2, 0.3, 0.1, 3)], R, none, all), null, 'a lower run beside it is not its top');
});

test('the landing: a wall from the far side too, and not too far down', () => {
  const o = overAhead(0, 1.3, 0, 0, [wall(1.6)], R, none, all)!;
  assert.ok(overLand(o, 0) && o.g1 === 0);
  const flat = o.dur;
  assert.ok(overLand(o, -0.4) && o.dur > flat, 'further to drop takes longer');
  assert.ok(!overLand(o, -OVER.wallDrop - 0.1), 'too far down');
  assert.ok(!overLand(o, 1.6 - OVER.wallFar + 0.1), 'the ground over there nearly at its top');
  const low = overAhead(0, 1.3, 0, 0, [wall(0.5)], R, all)!;
  assert.ok(overLand(low, 0.2) && !overLand(low, OVER.drop + 0.1), 'a vault lands near his own ground, as ever');
});

const way = (h: number, d: number, g1 = 0, sgn: 1 | -1 = 1, dir = 0): WallWay => ({ dir, x0: 3, z0: -2, near: 0.5, far: 0.5 + d, top: h, g0: 0, g1, len: 0.5 + d + OVER.land + R, sgn });
const CASES: [number, number, number, (1 | -1)?, number?][] = [
  [1.0, 0.16, 0],
  [1.2, 0.4, 0],
  [1.6, 0.5, 0.15],
  [1.8, 0.3, 0],
  [1.8, 0.3, -0.4],
  [1.5, 0.3, 0, -1, 2.1],
];

test('the climb, stage by stage: from where he set off, up to hang, pushed up, astride, down the far side, to the landing', () => {
  for (const [h, d, g1, sgn, dir] of CASES) {
    const o = way(h, d, g1, sgn, dir);
    const pl = wallPlan(o);
    assert.equal(pl.ends.length, STAGES.length);
    assert.ok(pl.ends.every((e, k) => e > (k ? pl.ends[k - 1] : 0)), 'each stage takes time');
    assert.ok(pl.dur > 2.4 && pl.dur < 4.8, `${h} high: ${pl.dur.toFixed(2)} s`);
    // (hanging: under its top by his reach, never under the ground; astride: his hips over its top)
    assert.ok(pl.hang[1] >= o.g0 && pl.hang1[1] >= o.g1 && pl.hang[1] <= h - WALL.hang + 1e-9);
    assert.ok(pl.seat0[0] >= o.near && pl.seat1[0] <= o.far && pl.seat0[0] <= pl.seat1[0] + 1e-9);
    const a = wallAt(o, 0);
    assert.ok(Math.abs(a.x - o.x0) < 1e-9 && Math.abs(a.z - o.z0) < 1e-9 && a.y === 0 && a.stage === 'run');
    const b = wallAt(o, pl.dur);
    assert.ok(Math.abs(b.x - (o.x0 + Math.sin(o.dir) * o.len)) < 1e-9 && Math.abs(b.z - (o.z0 + Math.cos(o.dir) * o.len)) < 1e-9 && Math.abs(b.y - g1) < 1e-9);
    // (round once on the way: facing the way he was going again)
    assert.ok(Math.abs(Math.abs(b.face - o.dir) - Math.PI * 2) < 1e-6, `${b.face - o.dir}`);
    // No jumps: he never moves or turns faster than a body can
    let last = a;
    let k = 0;
    let top = -Infinity;
    for (let t = 1 / 120; t <= pl.dur; t += 1 / 120) {
      const at = wallAt(o, t);
      const moved = Math.hypot(at.x - last.x, at.y - last.y, at.z - last.z) * 120;
      assert.ok(moved < 5.5, `${h} high at ${t.toFixed(2)} (${at.stage}): ${moved.toFixed(1)} tiles/s`);
      assert.ok(Math.abs(at.face - last.face) * 120 < 11, `${h} high at ${t.toFixed(2)} (${at.stage}): turning ${(Math.abs(at.face - last.face) * 120).toFixed(1)} rad/s`);
      const st = stageAt(pl, t).k;
      assert.ok(st >= k, 'the stages in order');
      k = st;
      top = Math.max(top, at.y);
      last = at;
    }
    assert.ok(top < h - 0.2, 'his feet never over its top: over it astride, not stood on it');
  }
});

const sk = makeSkeleton();
const v = new THREE.Vector3();
const w = new THREE.Vector3();
const JOINTS: BoneName[] = ['hips', 'head', 'foreL', 'foreR', 'handL', 'handR', 'shinL', 'shinR', 'footL', 'footR', 'toeL', 'toeR'];

test('the pose: his hands held on its top and his feet on its faces where planted, nothing of him inside it', () => {
  for (const [h, d, g1, sgn, dir] of CASES) {
    const o = way(h, d, g1, sgn, dir);
    const pl = wallPlan(o);
    const dx = Math.sin(o.dir);
    const dz = Math.cos(o.dir);
    let held = 0;
    let stepped = 0;
    let astride = false;
    const was: ({ x: number; y: number; z: number } | null)[] = [null, null, null, null];
    for (let t = 0; t <= pl.dur; t += 1 / 60) {
      const at = wallAt(o, t);
      const p = newPose();
      const hold = wallPose(p, o, t, 1, at.x, at.y, at.z, at.face, K)!;
      poseSkeleton(sk, p);
      sk.root.position.set(at.x, at.y, at.z);
      sk.root.rotation.set(0, at.face, 0);
      sk.root.scale.setScalar(K);
      sk.root.updateMatrixWorld(true);
      const where = `${h} high, ${d} thick at ${t.toFixed(2)} (${at.stage})`;
      // (nothing of him in it: along his way between its faces, under its top)
      for (const n of JOINTS) {
        sk.bones[n].getWorldPosition(v);
        const s = (v.x - o.x0) * dx + (v.z - o.z0) * dz;
        const deep = Math.min(s - o.near, o.far - s, h - v.y);
        assert.ok(deep < 0.05, `${where}: his ${n} ${deep.toFixed(3)} into it`);
      }
      for (const i of [0, 1] as const) {
        const S = i === 0 ? 'L' : 'R';
        for (const [j, part, bone, tol] of [
          [i, hold.hands[i], `hand${S}`, 0.04],
          [2 + i, hold.feet[i], `foot${S}`, 0.045],
        ] as const) {
          if (!part.planted || part.w < 1) {
            was[j] = null;
            continue;
          }
          wallWorld(o, part.at, w);
          sk.bones[bone].getWorldPosition(v);
          assert.ok(v.distanceTo(w) < tol, `${where}: his ${bone} ${v.distanceTo(w).toFixed(3)} off its spot`);
          // (planted is planted: a spot doesn't slide while it's held, but for the step to the next)
          const b = was[j];
          if (b && j < 2) assert.ok(Math.hypot(b.x - w.x, b.y - w.y, b.z - w.z) < 1e-6 || at.stage === 'mount' || at.stage === 'dismount', `${where}: a planted hand slid`);
          was[j] = { x: w.x, y: w.y, z: w.z };
          if (j < 2) held++;
          else if (at.stage !== 'run' && at.stage !== 'land') stepped++;
          // (a hand on its top is on its top: a foot on a face is on that face)
          if (j < 2) assert.ok(Math.abs(part.at.y - h) < 0.03 && part.at.s > o.near && part.at.s < o.far, `${where}: a hand's spot off its top`);
        }
      }
      if (at.stage === 'shift') {
        sk.bones.hips.getWorldPosition(v);
        const s = (v.x - o.x0) * dx + (v.z - o.z0) * dz;
        astride ||= v.y > h && s > o.near && s < o.far;
      }
    }
    assert.ok(held > 150, `${h} high: his hands on it ${held} samples`);
    assert.ok(stepped > 20, `${h} high: his feet on its faces ${stepped} samples`);
    assert.ok(astride, `${h} high: his hips over its top astride it`);
  }
});

test('vault.ts hands a wall on: the same place, pose and facing through `overAt()` and `overPose()`', () => {
  const o = overAhead(0, 1.3, 0, 0, [wall(1.8)], R, none, all) as Over;
  assert.ok(overLand(o, 0));
  for (const u of [0, 0.2, 0.5, 0.8, 1]) {
    const a = overAt(o, u, 0, 0);
    const b = wallAt(o, u * o.dur);
    assert.deepEqual([a.x, a.y, a.z, a.face], [b.x, b.y, b.z, b.face]);
    const p = newPose();
    const q = newPose();
    overPose(p, o, u, 1, a.x, a.y, a.z, a.face, K);
    wallPose(q, o, u * o.dur, 1, a.x, a.y, a.z, a.face, K);
    assert.deepEqual(p, q);
  }
  // (a low thing's facing is its way, as ever)
  const low = overAhead(0, 1.3, 0.3, 0, [wall(0.5)], R, all)!;
  assert.equal(overAt(low, 0.5, 0, 0).face, 0.3);
});
