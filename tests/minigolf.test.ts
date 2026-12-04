// Hologram mini golf's course over the main tower's T11-13 (minigolf.ts, docs/emporium-plan.md Phase 11): eighteen
// holes, six a floor round the core, each on its patch, its pieces inside it; every hole playable to par by a bot.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HOLES, MINI_FLOORS, PAR, PATCHES, holeFloor, holePatch, holePoint, miniStand, miniTurn, miniView, toPlate } from '../src/scripts/city3d/minigolf';
import { cxFloor, toLocal } from '../src/scripts/city3d/complexinside';
import { TOWERS } from '../src/scripts/city3d/complex';
import { BALL_R, CUP_R, SPEED, aimAtCup, rollStep, type MiniBall } from '../src/scripts/city3d/arcade-mini';
import { arcadeRng } from '../src/scripts/city3d/arcade';
import { GAME_FLOORS, GAME_SPOTS } from '../src/scripts/city3d/gamefloors';

const main = TOWERS.find((t) => t.id === 'main')!;
const fid = (i: number) => `main:t${i + 1}`;

test('eighteen holes, six a floor on T11-13 (one zone), each its own name and a par of two to four', () => {
  assert.deepEqual(MINI_FLOORS, [10, 11, 12]);
  assert.equal(HOLES.length, 18);
  assert.equal(new Set(HOLES.map((h) => h.name)).size, 18);
  assert.ok(HOLES.every((h) => h.par >= 2 && h.par <= 4));
  assert.equal(PAR, HOLES.reduce((a, h) => a + h.par, 0));
  assert.deepEqual([0, 5, 6, 11, 12, 17].map(holeFloor), [10, 10, 11, 11, 12, 12]);
  assert.equal(new Set(MINI_FLOORS.map((i) => cxFloor(fid(i)).zone)).size, 1);
  // (the scenery the owner asked for: ramps, a loop, a spinner, a river)
  for (const k of ['ramps', 'loop', 'spinners', 'water'] as const) assert.ok(HOLES.some((h) => h[k]), k);
  for (const i of MINI_FLOORS) assert.ok(GAME_FLOORS.main.includes(i));
});

test('the patches: round the core, on the plate, apart, each a hole\'s frame', () => {
  for (const p of PATCHES) {
    const [x0, z0, x1, z1] = p.rect;
    assert.ok(Math.max(-x0, x1, -z0, z1) <= main.half - 0.35);
    // (the frame's corners are the rect's)
    const c = [toPlate(p, 0, -0.5), toPlate(p, 1, 0.5)];
    for (const [x, z] of c) assert.ok(x >= x0 - 1e-9 && x <= x1 + 1e-9 && z >= z0 - 1e-9 && z <= z1 + 1e-9);
  }
  for (let a = 0; a < PATCHES.length; a++)
    for (let b = a + 1; b < PATCHES.length; b++) {
      const [p, q] = [PATCHES[a].rect, PATCHES[b].rect];
      assert.ok(p[2] <= q[0] || q[2] <= p[0] || p[3] <= q[1] || q[3] <= p[1], `${a} and ${b} apart`);
    }
});

test('each hole\'s pieces inside its patch; the tee and cup on dry felt, clear of its walls and posts', () => {
  HOLES.forEach((h, k) => {
    const p = holePatch(k);
    const inside = (r: number[]) => r[0] >= 0 && r[2] <= 1 && r[1] >= -0.5 && r[3] <= 0.5 && r[0] < r[2] && r[1] < r[3];
    for (const r of [...(h.walls ?? []), ...(h.water ?? []), ...(h.bridges ?? []), ...(h.ramps ?? []).map((q) => q.b), ...(h.loop ? [h.loop.b] : [])]) assert.ok(inside(r), `${h.name}'s piece`);
    for (const [u, v] of [h.tee, h.cup]) {
      assert.ok(u > 0 && u < 1 && Math.abs(v) < 0.5, `${h.name}'s tee and cup`);
      const at = (r: number[]) => u >= r[0] && u <= r[2] && v >= r[1] && v <= r[3];
      assert.ok(!(h.walls ?? []).some(at), `${h.name}: not in a wall`);
      assert.ok(!(h.water ?? []).some(at) || (h.bridges ?? []).some(at), `${h.name}: not in the river`);
      for (const [pu, pv, r] of h.posts ?? []) assert.ok(Math.hypot((u - pu) * p.L, (v - pv) * p.W) > r + BALL_R + CUP_R, `${h.name}: clear of a post`);
    }
    assert.ok(Math.hypot((h.cup[0] - h.tee[0]) * p.L, (h.cup[1] - h.tee[1]) * p.W) > 2, `${h.name}: a putt long`);
  });
});

test('the stand: off the course, on its floor; the camera behind the ball over the rails, inside the glass, off the core', () => {
  for (const i of MINI_FLOORS) {
    const s = miniStand(i);
    const f = cxFloor(fid(i));
    assert.equal(s.y, f.y);
    const spot = GAME_SPOTS.find((g) => g.game === 'mini' && g.floor === i)!;
    assert.deepEqual(spot.stand, s);
  }
  HOLES.forEach((h, k) => {
    const p = holePatch(k);
    const f = cxFloor(fid(holeFloor(k)));
    for (const [u, v] of [h.tee, h.cup, [0.02, 0.45], [0.98, -0.45]]) {
      for (const aim of [0, 1.2, -1.2, Math.PI]) {
        const view = miniView(k, { x: u * p.L, z: v * p.W }, aim, aim === Math.PI);
        const [lx, lz] = toLocal(main.cx, main.cz, miniTurn(holeFloor(k)), view.eye.x, view.eye.z);
        assert.ok(Math.max(Math.abs(lx), Math.abs(lz)) <= main.half - 0.3, `${h.name}: inside the glass`);
        assert.ok(Math.hypot(view.eye.x - f.core.cx, view.eye.z - f.core.cz) > f.core.r + 0.3, `${h.name}: off the core`);
        assert.ok(view.eye.y > f.y + 0.3 && view.eye.y < f.y + 1.3);
      }
    }
    // (a hole's point is on its floor)
    assert.ok(Math.abs(holePoint(k, 0, 0, 0).y - f.y) < 1e-9);
  });
});

/** A bot round the hole: every aim and power from where it lies, the one that leaves it nearest the cup on foot */
function botHole(k: number): number {
  const h = HOLES[k];
  const p = holePatch(k);
  const G = 0.05;
  const [nx, nz] = [Math.ceil(p.L / G), Math.ceil(p.W / G)];
  const wr = (b: number[]) => [b[0] * p.L, b[1] * p.W, b[2] * p.L, b[3] * p.W];
  const inR = (r: number[], x: number, z: number) => x > r[0] && x < r[2] && z > r[1] && z < r[3];
  const blocked = (x: number, z: number) =>
    (h.walls ?? []).some((w) => inR(wr(w).map((q, n) => q + (n < 2 ? -0.04 : 0.04)), x, z)) || ((h.water ?? []).some((w) => inR(wr(w), x, z)) && !(h.bridges ?? []).some((w) => inR(wr(w), x, z)));
  const d = new Float64Array(nx * nz).fill(1e9);
  const at = (i: number, j: number) => [(i + 0.5) * G, -p.W / 2 + (j + 0.5) * G];
  const [ci, cj] = [Math.floor((h.cup[0] * p.L) / G), Math.floor((h.cup[1] * p.W + p.W / 2) / G)];
  const queue = [[ci, cj]];
  d[ci * nz + cj] = 0;
  while (queue.length) {
    const [i, j] = queue.shift()!;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const [I, J] = [i + a, j + b];
      if (I < 0 || J < 0 || I >= nx || J >= nz || blocked(...(at(I, J) as [number, number])) || d[I * nz + J] <= d[i * nz + j] + G) continue;
      d[I * nz + J] = d[i * nz + j] + G;
      queue.push([I, J]);
    }
  }
  const far = (x: number, z: number) => d[Math.max(0, Math.min(nx - 1, Math.floor(x / G))) * nz + Math.max(0, Math.min(nz - 1, Math.floor((z + p.W / 2) / G)))];
  let [x, z, t] = [h.tee[0] * p.L, h.tee[1] * p.W, 0];
  for (let strokes = 1; strokes <= 6; strokes++) {
    let best: { d: number; x: number; z: number; t: number } | null = null;
    const a0 = aimAtCup(k, { x, z });
    for (let da = -1.2; da <= 1.2; da += 0.06)
      for (let pw = 0.1; pw <= 1.1; pw += 0.1) {
        const b: MiniBall = { x, z, vx: Math.cos(a0 + da) * pw * SPEED, vz: Math.sin(a0 + da) * pw * SPEED };
        const rng = arcadeRng(1);
        let [tt, end] = [t, 'roll' as string];
        for (let n = 0; n < 60 * 20 && end === 'roll'; n++, tt += 1 / 60) end = rollStep(k, b, tt, 1 / 60, null, rng, { looped: 0 });
        if (end === 'water') continue;
        const dd = end === 'holed' ? -1 : far(b.x, b.z);
        if (!best || dd < best.d) best = { d: dd, x: b.x, z: b.z, t: tt };
      }
    assert.ok(best, `${h.name}: somewhere to play`);
    if (best.d < 0) return strokes;
    [x, z, t] = [best.x, best.z, best.t + 3];
  }
  return 99;
}
test('every hole can be holed at par or under by a bot that plays it round on foot', () => {
  HOLES.forEach((h, k) => assert.ok(botHole(k) <= h.par, `${h.name}: holed in par`));
});
