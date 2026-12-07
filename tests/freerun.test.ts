// The free-run course (freerun.ts, docs/emporium-plan.md Phase 12): the band round the main tower's T20-22, its pieces on
// the plate and clear of the lifts and the stairs, every gap over the drop jumpable and every ledge reachable from the
// footing before it, the bars low enough to vault and the beams too low to jump, the checkpoints in order and the run's
// rules; the walls, floors and beams complexinside.ts gives walk.ts from them.
import '../src/scripts/city3d/golfbake';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BAND,
  CHECKS,
  FREE_FLOORS,
  LEDGE_UP,
  BAR_UP,
  CEIL,
  HEAD,
  LIMIT,
  PIECES,
  START_SPOT,
  checkPose,
  createRun,
  freeStart,
  freeY,
  inCourse,
  inPit,
  onFree,
  piecesOf,
  runOver,
  runPoints,
  runScore,
  stepRun,
  toFree,
} from '../src/scripts/city3d/freerun';
import { CX_FLIGHTS, cxCeil, cxDuck, cxFloor, cxFloorAt, cxLows, cxWall } from '../src/scripts/city3d/complexinside';
import { TOWERS } from '../src/scripts/city3d/complex';
import { OVER } from '../src/scripts/city3d/vault';
import { GAME_FLOORS } from '../src/scripts/city3d/gamefloors';
import { cameraAt, liftDoors } from '../src/scripts/city3d/complexlifts';

const main = TOWERS.find((t) => t.id === 'main')!;
const fid = (i: number) => `main:t${i + 1}`;
type R = readonly [number, number, number, number];
const inR = (b: R, x: number, z: number) => x >= b[0] && x <= b[2] && z >= b[1] && z <= b[3];
/** Walk physics (walk.ts): the jump's apex and air time, a run's and a sprint's speed */
const [JUMP, GRAVITY, RUN, SPRINT] = [3.03, 8.92, 2.17, 3.26];
const APEX = (JUMP * JUMP) / (2 * GRAVITY);

test('three floors of the main tower, on the game floors, the band inside the glass', () => {
  assert.deepEqual(FREE_FLOORS, [19, 20, 21]);
  for (const i of FREE_FLOORS) assert.ok(GAME_FLOORS.main.includes(i));
  // (the band out to the floor's edge, inside the glass)
  for (const i of FREE_FLOORS) assert.ok(BAND.OUT <= (cxFloor(fid(i)).areas[0] as { b: number[] }).b[1] + 1e-9 && BAND.OUT < main.half, 'inside the glass');
  for (const p of PIECES) {
    const [x0, z0, x1, z1] = p.b;
    assert.ok(x0 < x1 && z0 < z1, 'a rect');
    assert.ok(Math.max(-x0, x1, -z0, z1) <= BAND.OUT + 1e-9, 'on the plate');
    // (in the band or the partition round its middle: the middle's lifts and stairs left alone)
    assert.ok(Math.max(Math.abs(x0), Math.abs(x1), Math.abs(z0), Math.abs(z1)) >= BAND.IN - 1e-9, 'out of the middle');
  }
});

test('the middle: the lift doors and the stairs inside the partition, clear of every piece', () => {
  for (const i of FREE_FLOORS) {
    const f = cxFloor(fid(i));
    for (const d of liftDoors(f)) {
      const [lx, lz] = toFree(i, d.x, d.z);
      assert.ok(Math.max(Math.abs(lx), Math.abs(lz)) < BAND.IN - 1, 'a lift door in the middle');
    }
    for (const fl of CX_FLIGHTS.filter((q) => q.lower === f.id || q.upper === f.id)) {
      const [x0, x1, z0, z1] = fl.b;
      assert.ok(Math.max(-x0, x1, -z0, z1) < BAND.IN - 0.3, 'a flight in the middle');
    }
  }
});

test('the partition: open where the course goes in and out of the middle (to and from the stairs)', () => {
  // (T20's way in from the start's spot, out to the stairs up; T21's in from them and out; T22's in)
  const gap = (i: number, x: number, z: number) => !piecesOf(i, 'pane').some((p) => inR(p.b, x, z));
  assert.ok(gap(19, 2.9, BAND.IN + 0.05) && gap(19, -2.85, -BAND.IN - 0.05));
  assert.ok(gap(20, -2.85, BAND.IN + 0.05) && gap(20, 2.85, -BAND.IN - 0.05));
  assert.ok(gap(21, 2.85, BAND.IN + 0.05));
  // (the flights up from T20 and T21 under those ways out, rising from their north ends)
  for (const [i, x] of [[19, -2.85], [20, 2.85]] as const) {
    const fl = CX_FLIGHTS.find((q) => q.lower === fid(i))!;
    assert.ok(fl.b[0] < x && fl.b[1] > x, `T${i + 1}'s flight under its way out`);
    assert.equal(fl.upper, fid(i + 1));
  }
  // (a closed partition everywhere else: a pane at the middle of every side not a way)
  for (const i of FREE_FLOORS) assert.ok(piecesOf(i, 'pane').length >= 5);
});

/** The course's line on a floor: the band's middle from one checkpoint to the next, as (x, z) samples */
function line(i: number): [number, number][] {
  const cs = CHECKS.filter((c) => c.floor === i);
  const out: [number, number][] = [];
  for (let k = 0; k + 1 < cs.length; k++) {
    const [a, b] = [cs[k].at, cs[k + 1].at];
    // (round the corner: along a's way to the corner, along the next side to b's place on it, then in to b)
    const corner: [number, number] = cs[k].way[0] !== 0 ? [Math.sign(cs[k].way[0]) * BAND.mid, a[1]] : [a[0], Math.sign(cs[k].way[1]) * BAND.mid];
    const side: [number, number] = cs[k].way[0] !== 0 ? [corner[0], b[1]] : [b[0], corner[1]];
    for (const [p, q] of [[a, corner], [corner, side], [side, b]] as const) {
      const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.02);
      for (let t = 0; t <= n; t++) out.push([p[0] + ((q[0] - p[0]) * t) / n, p[1] + ((q[1] - p[1]) * t) / n]);
    }
  }
  return out;
}
/** The footing at a point: a ledge's top, the floor (0), or the drop (null) */
function footing(i: number, x: number, z: number): number | null {
  const ls = piecesOf(i, 'ledge').filter((p) => inR(p.b, x, z));
  if (ls.length) return Math.max(...ls.map((p) => p.h));
  return piecesOf(i, 'pit').some((p) => inR(p.b, x, z)) ? null : 0;
}

/** The highest his feet go over floor `i` on the band (his head under the ceiling): what a jump off a ledge reaches */
const capOf = (i: number) => freeY(i + 1) - CEIL - HEAD - freeY(i);
/** Seconds in the air from a jump off `h0` to landing on `h1` (feet over the floor), the head stopped at `cap` */
function airTime(h0: number, h1: number, cap: number) {
  let [y, vy, t] = [h0, JUMP, 0];
  const dt = 1 / 240;
  for (;;) {
    vy -= GRAVITY * dt;
    y += vy * dt;
    if (y > cap) [y, vy] = [cap, 0];
    t += dt;
    if (vy < 0 && y <= h1) return t;
    if (t > 2) return t;
  }
}

test('along the line: every gap over the drop jumpable at a sprint under the ceiling, every step up reachable', () => {
  for (const i of FREE_FLOORS) {
    const cap = capOf(i);
    const pts = line(i);
    let last = 0;
    let gap = 0;
    let gaps = 0;
    let rises = 0;
    for (const [x, z] of pts) {
      const h = footing(i, x, z);
      if (h === null) {
        gap += 0.02;
        continue;
      }
      if (gap > 0) {
        gaps++;
        // (a sprint's leap from the footing before to this one, with room to spare: the takeoff a stride short of
        // the edge, the landing his width onto it)
        const leap = SPRINT * airTime(last, h, cap);
        assert.ok(gap + 2 * 0.17 <= leap * 0.85, `T${i + 1}: a gap of ${gap.toFixed(2)} from ${last} to ${h} at ${x.toFixed(2)}, ${z.toFixed(2)} (a leap of ${leap.toFixed(2)})`);
      }
      // (a rise he clears: his feet within LEDGE_UP of the top at the jump's height, under the ceiling, with a margin)
      if (h > last + 1e-9) {
        rises++;
        assert.ok(h - LEDGE_UP <= Math.min(last + APEX, cap) - 0.08, `T${i + 1}: a rise of ${(h - last).toFixed(2)} at ${x.toFixed(2)}, ${z.toFixed(2)}`);
      }
      last = h;
      gap = 0;
    }
    assert.ok(gaps >= 1 && rises >= 2, `T${i + 1}: gaps and climbs`);
  }
  void RUN;
});

test('no beam just after a bar along the line: off a vault he\'s too slow to slide under it', () => {
  for (const i of FREE_FLOORS) {
    let since = Infinity;
    for (const [x, z] of line(i)) {
      if (piecesOf(i, 'bar').some((p) => inR(p.b, x, z))) since = 0;
      else since += 0.02;
      if (piecesOf(i, 'beam').some((p) => inR(p.b, x, z))) assert.ok(since > 1.8, `T${i + 1}: a beam ${since.toFixed(2)} after a bar at ${x.toFixed(2)}, ${z.toFixed(2)}`);
    }
  }
});

test('the ceiling: room to stand on every ledge, a jump from the floor never stopped, the floor above out of reach', () => {
  for (const i of FREE_FLOORS) {
    const cap = capOf(i);
    for (const p of piecesOf(i, 'ledge')) assert.ok(p.h <= cap - 0.02, `T${i + 1}: room on a ledge ${p.h}`);
    assert.ok(APEX < cap, 'a jump from the floor');
    // (from the highest his feet go, the floor above more than a step over him: walk.ts's ground never finds it)
    assert.ok(freeY(i + 1) - (freeY(i) + cap + 0.3) > 0.5 + 0.05, 'the floor above out of reach');
    const [x, z] = onFree(i, 0, BAND.mid);
    assert.ok(Math.abs(cxCeil(x, z, freeY(i) + 0.4)! - (freeY(i) + cap)) < 1e-9, 'the hook on the band');
    const [mx, mz] = onFree(i, 1.0, 0.5);
    assert.equal(cxCeil(mx, mz, freeY(i) + 0.4), null, 'none in the middle');
  }
  const [x, z] = onFree(19, 0, BAND.mid);
  assert.equal(cxCeil(x, z, freeY(16)), null, 'none off the course');
});

test('the bars low enough to vault and too high to step; the beams under a standing head and over a jump', () => {
  for (const p of PIECES.filter((q) => q.kind === 'bar')) {
    assert.ok(p.h <= OVER.vault && p.h - BAR_UP > 0.1, `a bar ${p.h}`);
    // (thin across the way: a vault's depth)
    assert.ok(Math.min(p.b[2] - p.b[0], p.b[3] - p.b[1]) <= OVER.deep);
  }
  for (const p of PIECES.filter((q) => q.kind === 'beam')) assert.ok(p.h > APEX + 0.05 && p.h < 0.8, `a beam ${p.h}`);
  // (every bar and beam spans the band: no way round)
  for (const p of PIECES.filter((q) => q.kind === 'bar' || q.kind === 'beam')) {
    const [x0, z0, x1, z1] = p.b;
    assert.ok((Math.abs(x1 - x0 - (BAND.OUT - BAND.PART)) < 1e-9) || Math.abs(z1 - z0 - (BAND.OUT - BAND.PART)) < 1e-9, 'across the band');
  }
});

test('walk.ts\'s hooks: a ledge walled to the feet and stood on from above, a bar walled unless going over, a beam ducked', () => {
  const i = 19;
  const y = freeY(i);
  const ledge = piecesOf(i, 'ledge').find((p) => p.h === 0.45)!;
  const [lx, lz] = [(ledge.b[0] + ledge.b[2]) / 2, (ledge.b[1] + ledge.b[3]) / 2];
  const [x, z] = onFree(i, lx, lz);
  assert.ok(cxWall(x, z, y, 0.17), 'a ledge to his feet on the floor');
  assert.ok(!cxWall(x, z, y + 0.25, 0.17), 'not once he\'s jumped near its top');
  assert.ok(Math.abs(cxFloorAt(x, z, y + 0.25)! - (y + ledge.h)) < 1e-9, 'stood on from a jump');
  
  // (a stepping stone walked onto, his feet a hair under the floor's top as they stand)
  const stone = PIECES.find((p) => p.kind === 'ledge' && p.h <= 0.3)!;
  const [sx, sz] = onFree(stone.floor, (stone.b[0] + stone.b[2]) / 2, (stone.b[1] + stone.b[3]) / 2);
  assert.ok(!cxWall(sx, sz, freeY(stone.floor) - 0.01, 0.17), 'a stone stepped onto');
  const bar = piecesOf(i, 'bar')[0];
  const [bx, bz] = onFree(i, (bar.b[0] + bar.b[2]) / 2, (bar.b[1] + bar.b[3]) / 2);
  assert.ok(cxWall(bx, bz, y, 0.17), 'a bar walls');
  assert.ok(!cxWall(bx, bz, y, 0.17, true), 'but not going over it');
  const lows = cxLows(y)!;
  assert.ok(lows && lows.boxes.length === piecesOf(i, 'bar').length && Math.abs(lows.boxes[0][4] - (y + bar.h)) < 1e-9);
  assert.equal(cxLows(freeY(16)), null, 'no bars off the course');
  const beam = piecesOf(i, 'beam')[0];
  const [ex, ez] = onFree(i, (beam.b[0] + beam.b[2]) / 2, (beam.b[1] + beam.b[3]) / 2);
  assert.ok(cxDuck(ex, ez, y, 0.17) && cxDuck(ex, ez, y + APEX - 0.01, 0.17), 'a beam over him standing or jumping');
  assert.ok(!cxDuck(ex, ez, y + 1.0, 0.17) && !cxDuck(x, z, y, 0.17), 'nothing elsewhere');
  // (the floor everywhere along the line but the ledges: no hole in it)
  for (const f of FREE_FLOORS) for (const [px, pz] of line(f).filter((_, k) => k % 10 === 0)) {
    const [wx, wz] = onFree(f, px, pz);
    assert.ok(cxFloorAt(wx, wz, freeY(f) + 0.01)! >= freeY(f) - 1e-9, `T${f + 1}: floor at ${px.toFixed(2)}, ${pz.toFixed(2)}`);
  }
});

test('the checkpoints: in order round the band, each put-back on dry floor clear of the pieces, facing on', () => {
  assert.ok(CHECKS.length >= 6);
  let floor = CHECKS[0].floor;
  CHECKS.forEach((c, k) => {
    assert.ok(c.floor >= floor, 'up the floors in order');
    floor = c.floor;
    assert.ok(inR(c.b, ...c.at), `${k}: put back inside its gate`);
    assert.equal(footing(c.floor, ...c.at), 0, `${k}: on the floor`);
    for (const p of piecesOf(c.floor, 'pane').concat(piecesOf(c.floor, 'bar'), piecesOf(c.floor, 'beam')))
      assert.ok(Math.max(p.b[0] - c.at[0], c.at[0] - p.b[2], p.b[1] - c.at[1], c.at[1] - p.b[3]) > 0.25, `${k}: clear of a piece`);
    const pose = checkPose(k);
    assert.ok(Math.abs(pose.y - freeY(c.floor)) < 1e-9);
    // (facing its way: a step on is a step along it)
    const [ax, az] = toFree(c.floor, pose.x - Math.sin(pose.yaw), pose.z - Math.cos(pose.yaw));
    assert.ok((ax - c.at[0]) * c.way[0] + (az - c.at[1]) * c.way[1] > 0.99, `${k}: facing on`);
  });
  assert.deepEqual([...new Set(CHECKS.map((c) => c.floor))], FREE_FLOORS);
  // (the start's spot in the middle by the way in, on T20)
  const s = freeStart();
  assert.ok(Math.abs(s.y - freeY(19)) < 1e-9);
  assert.ok(Math.max(Math.abs(START_SPOT[0]), Math.abs(START_SPOT[1])) < BAND.IN);
});

test('the run: checkpoints counted only in order, a fall puts him back, the finish times it, out of time', () => {
  const s = createRun();
  assert.equal(s.next, 1);
  assert.match(s.hud, /^Check 1 of 8/);
  const at = (k: number) => {
    const c = CHECKS[k];
    const [x, z] = onFree(c.floor, (c.b[0] + c.b[2]) / 2, (c.b[1] + c.b[3]) / 2);
    return [x, freeY(c.floor), z] as const;
  };
  // (the third gate before the second: nothing)
  stepRun(s, ...at(2), 0.1);
  assert.equal(s.next, 1);
  stepRun(s, ...at(1), 0.1);
  assert.equal(s.next, 2);
  assert.deepEqual(s.ev, ['blip']);
  // (down in the drop: a fall, back to the last gate)
  const pit = piecesOf(19, 'pit')[0];
  const [px, pz] = onFree(19, (pit.b[0] + 0.15), (pit.b[1] + pit.b[3]) / 2);
  assert.ok(inPit(px, freeY(19), pz) && !inPit(px, freeY(19) + 0.3, pz), 'the drop under his feet only on the floor');
  assert.equal(stepRun(s, px, freeY(19), pz, 0.1), 'fall');
  assert.equal(s.falls, 1);
  assert.equal(s.back, 1);
  for (let k = 2; k < CHECKS.length; k++) stepRun(s, ...at(k), 1);
  assert.equal(s.phase, 'done');
  assert.ok(Math.abs(s.time - (0.3 + 7)) < 1e-9);
  assert.deepEqual(s.ev, ['score']);
  assert.match(s.hud, /^Finished/);
  assert.equal(runPoints(s), runScore(s.time, CHECKS.length - 1));
  stepRun(s, 0, 0, 0, 0.1);
  assert.ok(runOver(s));
  // (out of time: points for the gates got)
  const o = createRun();
  stepRun(o, ...at(1), 0.1);
  for (let t = 0; t < LIMIT; t += 1) stepRun(o, 0, freeY(19), 0, 1);
  assert.ok(o.phase !== 'run');
  assert.equal(runPoints(o), runScore(null, 1));
  // (points: faster is more, a finish always beats any part-run)
  assert.ok(runScore(60, 8) > runScore(90, 8) && runScore(LIMIT, 8) > runScore(null, 7));
});

test('in the course: the band and the middle of its three floors, not the floor under or over', () => {
  const [x, z] = onFree(20, 0, BAND.mid);
  assert.ok(inCourse(x, freeY(20), z));
  assert.ok(!inCourse(x, freeY(18), z) && !inCourse(x, freeY(22) + 0.5, z));
});

test('the camera: the panes its boxes, floor to ceiling, so it stays on the band behind him; the beams too, crouched under one', () => {
  for (const i of FREE_FLOORS) {
    const [x, z] = onFree(i, 0, BAND.mid);
    const boxes = cameraAt(x, z, freeY(i));
    for (const p of piecesOf(i, 'pane')) {
      const [px, pz] = onFree(i, (p.b[0] + p.b[2]) / 2, (p.b[1] + p.b[3]) / 2);
      const hit = boxes.find((b) => px >= b[0] && px <= b[2] && pz >= b[1] && pz <= b[3] && b[5] <= freeY(i) && b[4] >= freeY(i + 1) - 0.2);
      assert.ok(hit, `T${i + 1}: a pane in the camera's boxes`);
    }
  }
  // (the floor under the course: only its glass and ceiling, none of the course's panes or beams)
  const [x, z] = onFree(18, 0, BAND.mid);
  const [x2, z2] = onFree(19, 0, BAND.mid);
  const pieces = (k: 'pane' | 'beam') => piecesOf(19, k).reduce((n, p) => n + Math.max(1, Math.ceil(Math.max(p.b[2] - p.b[0], p.b[3] - p.b[1]) / 0.6)), 0);
  assert.ok(piecesOf(19, 'beam').length > 0);
  assert.equal(cameraAt(x2, z2, freeY(19)).length - cameraAt(x, z, freeY(18)).length, pieces('pane') + pieces('beam'));
});
