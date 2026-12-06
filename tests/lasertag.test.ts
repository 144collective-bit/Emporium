// Laser tag's arena and rules (docs/emporium-plan.md Phase 9)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CX_FLIGHTS, cxFloor, cxFloorAt, cxWall, toLocal } from '../src/scripts/city3d/complexinside';
import { cxPlaces, liftDoors } from '../src/scripts/city3d/complexlifts';
import { TOWERS } from '../src/scripts/city3d/complex';
import { STEP } from '../src/scripts/city3d/arcade';
import {
  COVER,
  EDGES,
  FIRE_GAP,
  KEEP,
  KINDS,
  LOW,
  NODES,
  RESPAWN,
  ROUND,
  TAG_FLOORS,
  TAG_VOIDS,
  create,
  offTag,
  onTag,
  over,
  rayArena,
  score,
  sees,
  step,
  tagStart,
  tagY,
  type TagInput,
  type TagState,
} from '../src/scripts/city3d/lasertag';

const main = TOWERS.find((t) => t.id === 'main')!;
const id = (i: number) => `main:t${i + 1}`;
const unit = (x: number, y: number, z: number) => {
  const n = Math.hypot(x, y, z);
  return { x: x / n, y: y / n, z: z / n };
};
const eyeAt = () => ({ ...tagStart(), y: tagStart().y + 1.25 });

test('the cover: on the plate, out of the middle, clear of the core, the lift doors, the stairs, the shafts and each other; it stops you', () => {
  for (const q of COVER) {
    const f = cxFloor(id(q.floor));
    const [x0, z0, x1, z1] = q.b;
    assert.ok(x0 < x1 && z0 < z1);
    assert.ok(Math.max(Math.abs(x0), Math.abs(x1), Math.abs(z0), Math.abs(z1)) <= main.half - 0.6, `${f.id}: room to walk by the glass`);
    // (out of the middle: the core, its lifts and the stairs are there)
    assert.ok(x1 <= -KEEP.x || x0 >= KEEP.x || z1 <= -KEEP.z || z0 >= KEEP.z, `${f.id}: out of the middle`);
    const pts = [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [(x0 + x1) / 2, (z0 + z1) / 2]].map(([lx, lz]) => onTag(q.floor, lx, lz));
    for (const [x, z] of pts) assert.ok(Math.hypot(x - f.core.cx, z - f.core.cz) > f.core.r + 0.6, `${f.id} clear of the core`);
    for (const d of liftDoors(f)) for (const [x, z] of pts) assert.ok(Math.hypot(x - d.x, z - d.z) > 1.0, `${f.id} clear of a lift door`);
    for (const fl of CX_FLIGHTS.filter((g) => g.lower === f.id || g.upper === f.id))
      for (const [x, z] of pts) {
        const [lx, lz] = toLocal(fl.cx, fl.cz, fl.th, x, z);
        assert.ok(!(lx > fl.b[0] - 0.4 && lx < fl.b[1] + 0.4 && lz > fl.b[2] - 0.4 && lz < fl.b[3] + 0.4), `${f.id} clear of the stairs`);
      }
    for (const v of TAG_VOIDS.filter((w) => w.floor === q.floor)) assert.ok(x1 < v.b[0] - 0.3 || x0 > v.b[1] + 0.3 || z1 < v.b[2] - 0.3 || z0 > v.b[3] + 0.3, `${f.id} clear of a shaft`);
    const [mx, mz] = pts[4];
    assert.ok(cxWall(mx, mz, f.y + 0.1, 0.25), `${f.id}: it stops you`);
  }
  for (const a of COVER) for (const b of COVER) if (a !== b && a.floor === b.floor) assert.ok(a.b[2] < b.b[0] - 0.5 || b.b[2] < a.b[0] - 0.5 || a.b[3] < b.b[1] - 0.5 || b.b[3] < a.b[1] - 0.5, 'room between them');
});

test('the shafts: open in their floor (you can\'t walk in), over the level below, clear of the stairs; the start\'s prompt on T5', () => {
  assert.equal(TAG_VOIDS.length, 4);
  for (const v of TAG_VOIDS) {
    assert.ok(v.floor === 5 || v.floor === 6, 'between the levels');
    const f = cxFloor(id(v.floor));
    const [x, z] = onTag(v.floor, (v.b[0] + v.b[1]) / 2, (v.b[2] + v.b[3]) / 2);
    // (walking into it, just inside its edge)
    const [ex, ez] = onTag(v.floor, (v.b[0] + v.b[1]) / 2, v.b[2] + 0.1);
    assert.ok(cxWall(ex, ez, f.y + 0.1, 0.25), 'a wall to walk into');
    // (seen from its middle, the floor under it is the one below)
    assert.ok(Math.abs((cxFloorAt(x, z, f.y + 0.1) ?? -1) - cxFloor(id(v.floor - 1)).y) < 1e-6, 'the level below under it');
    // (its edge walked along: room by the glass)
    assert.ok(Math.max(...v.b.map(Math.abs)) <= main.half - 0.8);
    for (const fl of CX_FLIGHTS.filter((g) => g.lower === f.id || g.upper === f.id))
      for (const [lx, lz] of [[v.b[0], v.b[2]], [v.b[1], v.b[2]], [v.b[1], v.b[3]], [v.b[0], v.b[3]]]) {
        const [wx, wz] = onTag(v.floor, lx, lz);
        const [fx, fz] = toLocal(fl.cx, fl.cz, fl.th, wx, wz);
        assert.ok(!(fx > fl.b[0] - 0.5 && fx < fl.b[1] + 0.5 && fz > fl.b[2] - 0.5 && fz < fl.b[3] + 0.5), 'clear of the stairs');
      }
  }
  for (const i of TAG_FLOORS) {
    assert.equal(cxFloor(id(i)).spot, null, 'no coming-soon spot');
    assert.ok(!cxPlaces(cxFloor(id(i)).y + 0.1).some((p) => p.id.startsWith('cx-soon:main:')), 'no coming-soon prompt');
  }
  const at = tagStart();
  const p = cxPlaces(cxFloor(id(4)).y + 0.1).find((q) => q.id === 'lasertag');
  assert.ok(p && Math.hypot(p.x - at.x, p.z - at.z) < 1e-6, 'its prompt');
  assert.ok(!cxWall(at.x, at.z, at.y + 0.1, 0.3), 'its spot clear');
  assert.ok(!cxPlaces(cxFloor(id(5)).y + 0.1).some((q) => q.id === 'lasertag'), 'on T5 only');
});

test('a shot: stopped by a floor but through a shaft, by tall cover, by the core; over low cover', () => {
  // (straight down over a shaft in T6: on to T5's floor; beside it, T6's slab)
  const v = TAG_VOIDS.find((w) => w.floor === 5)!;
  const [x, z] = onTag(5, (v.b[0] + v.b[1]) / 2, (v.b[2] + v.b[3]) / 2);
  const down = { x: 0, y: -1, z: 0 };
  assert.ok(Math.abs(rayArena({ x, y: tagY(5) + 1, z }, down, 9) - (1 + tagY(5) - tagY(4))) < 1e-6, 'down the shaft');
  const [x2, z2] = onTag(5, (v.b[0] + v.b[1]) / 2, (v.b[2] + v.b[3]) / 2 - 1.6);
  assert.ok(Math.abs(rayArena({ x: x2, y: tagY(5) + 1, z: z2 }, down, 9) - 1) < 1e-6, 'onto the floor beside it');
  // (at a tall panel from in front: stopped at its face; at a low wall high up: over it)
  for (const q of COVER.filter((c) => c.floor === 4)) {
    const [cx, cz] = [(q.b[0] + q.b[2]) / 2, (q.b[1] + q.b[3]) / 2];
    const [ox, oz] = Math.abs(cx) > Math.abs(cz) ? [cx - Math.sign(cx) * 1.2, cz] : [cx, cz - Math.sign(cz) * 1.2];
    const [wx, wz] = onTag(4, ox, oz);
    const [tx, tz] = onTag(4, cx, cz);
    const o = { x: wx, y: tagY(4) + 0.3, z: wz };
    const d = unit(tx - wx, 0, tz - wz);
    assert.ok(rayArena(o, d, 9) < 1.2, 'stopped low');
    const hi = { ...o, y: tagY(4) + 1.2 };
    if (q.h <= LOW) assert.ok(rayArena(hi, d, 9) > 1.5, 'over a low wall');
    else assert.ok(rayArena(hi, d, 9) < 1.2, 'not over a tall one');
  }
  // (across the core)
  const [ax, az] = onTag(4, 0, -3.5);
  assert.ok(rayArena({ x: ax, y: tagY(4) + 1, z: az }, unit(main.cx - ax, 0, main.cz - az), 20) < 3.5, 'the core');
});

test('the drones\' web: every point flown on to, all three levels joined, clear of tall cover', () => {
  assert.ok(NODES.length > 60);
  for (const i of TAG_FLOORS) assert.ok(NODES.filter((n) => n.level === i).length > 15, `level ${i}`);
  NODES.forEach((n, k) => {
    assert.ok(EDGES[k].length > 0, 'flown on to');
    for (const j of EDGES[k]) assert.ok(EDGES[j].includes(k), 'both ways');
    const [lx, lz] = offTag(n.level, n.x, n.z);
    for (const q of COVER) if (q.floor === n.level && q.h > LOW) assert.ok(!(lx > q.b[0] && lx < q.b[2] && lz > q.b[1] && lz < q.b[3]), 'not in a panel');
  });
  const seen = new Set([0]);
  const todo = [0];
  while (todo.length) for (const j of EDGES[todo.pop()!]) if (!seen.has(j)) seen.add(j), todo.push(j);
  assert.equal(seen.size, NODES.length, 'one web');
});

const aimAt = (s: TagState, eye: { x: number; y: number; z: number }) => {
  const live = s.drones.filter((d) => d.mode !== 'down' && sees(eye, d));
  live.sort((a, b) => Math.hypot(a.x - eye.x, a.z - eye.z) - Math.hypot(b.x - eye.x, b.z - eye.z));
  return live[0] ?? null;
};
/** A round played from the start's spot: aiming straight at the nearest drone it sees (led a little), firing */
/** Where the bot stands in turn, as a player walks round: the belt's sides on each level, a while at each */
const ROUNDS_EYES = [4, 5, 6].flatMap((i) =>
  [
    [0, -4.0],
    [4.4, -2.6],
    [4.4, 2.6],
    [0, 4.0],
    [-4.4, 2.6],
    [-4.4, -2.6],
  ].map(([lx, lz]) => {
    const [x, z] = onTag(i, lx, lz);
    return { x, y: tagY(i) + 1.25, z };
  }),
);
function play(seed: number, sharp = true, spin = false): TagState {
  const s = create(seed);
  let eye = eyeAt();
  let look = unit(0, 0, -1);
  let k = 0;
  while (!over(s) && k++ < 60 * 80) {
    if (k % 180 === 0) eye = ROUNDS_EYES[(k / 180) % ROUNDS_EYES.length];
    const d = aimAt(s, eye);
    if (d && sharp) look = unit(d.x - eye.x, d.y - eye.y, d.z - eye.z);
    else if (spin) {
      const a = k * 0.03;
      look = unit(Math.sin(a), -0.05, Math.cos(a));
    }
    step(s, STEP, { origin: eye, dir: look, fire: !!d || spin });
  }
  return s;
}

/** Drone `k` parked at web point `n` (hiding there a long while: it stays put) */
function park(s: TagState, k: number, n: number) {
  const p = NODES[n];
  Object.assign(s.drones[k], { from: n, to: n, f: 1, mode: 'hide' as const, wait: 99, path: [], off: { x: 0, z: 0 }, push: { x: 0, z: 0, t: 0 }, x: p.x, y: p.y, z: p.z });
}
/** Web points in sight of `eye`, nearest first */
const inSight = (eye: { x: number; y: number; z: number }) =>
  NODES.map((n, k) => ({ n, k, d: Math.hypot(n.x - eye.x, n.z - eye.z) }))
    .filter((q) => q.d > 1 && sees(eye, q.n))
    .sort((a, b) => a.d - b.d)
    .map((q) => q.k);
const at = (eye: { x: number; y: number; z: number }, n: number) => unit(NODES[n].x - eye.x, NODES[n].y - eye.y, NODES[n].z - eye.z);

test('a tag: aimed at and fired on, it scores its kind\'s points, gone a while, then back out of sight; the rate; a run\'s combo', () => {
  const eye = eyeAt();
  const seen = inSight(eye);
  assert.ok(seen.length >= 2, 'drones to see from the start');
  const s = create(7);
  park(s, 0, seen[0]);
  const d = s.drones[0];
  const input: TagInput = { origin: eye, dir: at(eye, seen[0]), fire: true };
  step(s, STEP, input);
  const tag = s.ev.find((e) => e.k === 'tag');
  assert.ok(tag && tag.k === 'tag' && tag.id === d.id, 'tagged');
  assert.equal(s.score, KINDS[d.kind].points);
  assert.equal(s.drones[0].mode, 'down');
  // (the blaster's rate: no second shot within the gap)
  step(s, FIRE_GAP / 2, input);
  assert.ok(!s.ev.some((e) => e.k === 'shot'));
  // (back after its while, somewhere you can't see)
  let back = false;
  for (let t = 0; t < RESPAWN + 0.2; t += STEP) {
    step(s, STEP, { ...input, fire: false });
    for (const e of s.ev) if (e.k === 'back') {
      back = true;
      const nd = s.drones.find((q) => q.id === e.id)!;
      assert.ok(!sees(eye, NODES[nd.from]), 'out of sight');
    }
  }
  assert.ok(back);
  assert.notEqual(s.drones[0].id, d.id);
  // (a second tag close after the first scores more)
  const s2 = create(9);
  park(s2, 0, seen[0]);
  park(s2, 1, seen[1]);
  step(s2, STEP, { origin: eye, dir: at(eye, seen[0]), fire: true });
  for (let t = 0; t < FIRE_GAP + 0.05; t += STEP) step(s2, STEP, { origin: eye, dir: at(eye, seen[1]), fire: false });
  step(s2, STEP, { origin: eye, dir: at(eye, seen[1]), fire: true });
  assert.equal(s2.tags, 2);
  assert.ok(s2.score > KINDS[s2.drones[0].kind].points * 0 + 100 + 100, 'the combo');
  assert.ok(s2.combo === 2);
});

test('they dodge when your sight passes near, and hide when seen too long', () => {
  let dodges = 0;
  let hides = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const s = create(seed);
    const eye = eyeAt();
    for (let k = 0; k < 60 * 20; k++) {
      const d = aimAt(s, eye);
      // (the sight passing just beside the nearest, never on it: it should slip aside, not be tagged)
      const look = d ? unit(d.x + 0.3 - eye.x, d.y - eye.y, d.z - eye.z) : unit(0, 0, -1);
      step(s, STEP, { origin: eye, dir: look, fire: false });
      dodges += s.ev.filter((e) => e.k === 'dodge').length;
      hides += s.drones.filter((q) => q.mode === 'hide').length > 0 ? 1 : 0;
    }
  }
  assert.ok(dodges > 10, `dodges ${dodges}`);
  assert.ok(hides > 100, `hiding ${hides}`);
  // (one hidden at its point: out of sight)
  const s = create(3);
  const eye = eyeAt();
  let checked = 0;
  for (let k = 0; k < 60 * 30 && checked < 20; k++) {
    step(s, STEP, { origin: eye, dir: unit(0, 0, -1), fire: false });
    for (const d of s.drones) if (d.mode === 'hide' && d.f >= 1 && !d.path.length) {
      checked++;
      const n = NODES[d.to];
      assert.ok(!sees(eye, n), 'its point out of sight');
    }
  }
  assert.ok(checked > 0);
});

test('rounds: the clock ends them; a sharp shooter beats the mark, wild firing doesn\'t; the same seed the same round', () => {
  const sharp = Array.from({ length: 10 }, (_, k) => play(k + 1));
  for (const s of sharp) {
    assert.ok(over(s));
    assert.ok(Math.abs(s.t - ROUND) < 0.05, 'a minute');
  }
  const mean = sharp.reduce((a, s) => a + score(s), 0) / sharp.length;
  const wild = Array.from({ length: 10 }, (_, k) => play(k + 1, false, true));
  const wildMean = wild.reduce((a, s) => a + score(s), 0) / wild.length;
  console.log(`[lasertag] sharp ${mean.toFixed(0)} (tags ${(sharp.reduce((a, s) => a + s.tags, 0) / 10).toFixed(1)}), wild ${wildMean.toFixed(0)}`);
  assert.ok(mean > wildMean * 2, 'aim matters');
  assert.equal(score(play(5)), score(play(5)), 'seeded');
  // (odd steps)
  const s = create(1);
  for (const dt of [0, -1, NaN, Infinity, 5]) step(s, dt, { origin: eyeAt(), dir: unit(0, 0, -1), fire: true });
  assert.ok(Number.isFinite(s.score) && s.drones.every((d) => Number.isFinite(d.x + d.y + d.z)));
});

import { readFileSync } from 'node:fs';
test("Esc on laser tag's and the free-run's cards shuts the card only: never the pause hub behind it too", () => {
  for (const f of ['lasertag-ui.ts', 'freerun-ui.ts']) {
    const src = readFileSync(`src/scripts/city3d/${f}`, 'utf8');
    // (caught before the page's keys, wherever the focus is, and stopped there: index.ts's Esc opens the hub)
    const at = src.indexOf("e.key !== 'Escape' || el.hidden");
    assert.ok(at > 0, `${f}: Esc read while the card shows`);
    const tail = src.slice(at, at + 200);
    assert.ok(tail.includes('e.stopImmediatePropagation()') && /\}, true\);/.test(tail), `${f}: Esc stopped, in the capture phase`);
    assert.ok(!/el\.addEventListener\('keydown', \(e\) => \{\s*if \(e\.key === 'Escape'\) close\(\);/.test(src), `${f}: the old handler that let Esc through`);
  }
});
