// The cars' shape (docs/vehicle-plan.md Phase 10, cars.ts): every model is drawn square on its side outline, then
// bent into its shape: the nose and the tail bowed round past the wheels, the cabin leaning in to the roof. The
// bend leaves everything measured between the arches where it is (the wheels, the doors' hinges, the seats), never
// folds the body over itself, and the rounded outlines stay inside the corners the specs give.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build, cabinLine, deck, glassTops, profile, topAt, warpOf } from '../src/scripts/city3d/cars';
import { DRAWN as CARS, type CarSpec } from '../src/scripts/city3d/carspec';
import { INTERIORS } from '../src/scripts/city3d/carinside';
import { PLAYER_CARS } from '../src/scripts/city3d/mycar';

const MODELS = Object.values(CARS);
const bent = (s: CarSpec, x: number, y: number, z: number) => {
  const v = { x, y, z };
  warpOf(s)(v);
  return v;
};
/** Where the cabin meets the body at x (a van's windows start higher, at its sill: the lean starts here) */
const beltAt = (s: CarSpec, x: number) => {
  const [rb, , , fb] = s.cabin;
  return rb[1] + (fb[1] - rb[1]) * Math.min(1, Math.max(0, (x - rb[0]) / (fb[0] - rb[0])));
};
/** The straight top line the spec gives (the rounded one cuts its corners) */
const cornersAt = (s: CarSpec, x: number) => {
  const t = s.top;
  for (let i = 1; i < t.length; i++) if (x <= t[i - 1][0] && x >= t[i][0]) return t[i - 1][1] + ((t[i][1] - t[i - 1][1]) * (x - t[i - 1][0])) / (t[i][0] - t[i - 1][0] || 1);
  return x > 0 ? t[0][1] : t[t.length - 1][1];
};

test('between the arches and under the window line nothing moves: the wheels, the hinges and the seats stay as measured', () => {
  for (const s of MODELS) {
    const arch = s.r + 0.04;
    for (const x of [s.axles[0] - arch, s.axles[0], 0, s.axles[1], s.axles[1] + arch])
      for (const y of [0, s.r, s.clr, beltAt(s, x) - 0.01])
        for (const z of [-s.W / 2, 0, s.W / 2]) {
          const v = bent(s, x, y, z);
          assert.ok(Math.abs(v.x - x) < 1e-9 && Math.abs(v.y - y) < 1e-9 && Math.abs(v.z - z) < 1e-9, `${s.id}: (${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)}) stays`);
        }
    const n = INTERIORS[s.id];
    // (the cars you get into: a bus's driver and a box truck's door are ahead of the front wheels, in the bow of the nose)
    if (!(PLAYER_CARS as readonly string[]).includes(s.id)) continue;
    const hip = bent(s, n.hip[0], n.hip[1], n.hip[2]);
    assert.ok(Math.abs(hip.z - n.hip[2]) < 1e-9, `${s.id}: the driver's seat stays`);
    if (n.door) for (const side of [-1, 1]) assert.equal(bent(s, n.door.hinge, n.door.y0, (side * s.W) / 2).z, (side * s.W) / 2, `${s.id}: the door's hinge stays on the side`);
  }
});

test('the nose and the tail bow round without folding: along the corner the body still runs front to back, and never grows', () => {
  for (const s of MODELS) {
    const half = s.L / 2;
    for (const z of [0, s.W / 4, s.W / 2])
      for (const y of [s.clr, s.top[0][1], s.top[0][1] + 0.1]) {
        let last = -Infinity;
        for (let x = -half - 0.1; x <= half + 0.1; x += 0.01) {
          const v = bent(s, x, y, z);
          assert.ok(v.x > last, `${s.id}: no fold at x ${x.toFixed(2)}, z ${z.toFixed(2)}`);
          assert.ok(Math.abs(v.z) <= Math.abs(z) + 1e-9, `${s.id}: never wider than drawn`);
          assert.ok(Math.abs(v.x) <= Math.abs(x) + 1e-9, `${s.id}: never longer than drawn`);
          last = v.x;
        }
      }
    // The corners come back and in further than the middle of the nose does
    const mid = bent(s, half, s.clr, 0);
    const corner = bent(s, half, s.clr, s.W / 2);
    assert.ok(corner.x <= mid.x && corner.z <= s.W / 2, `${s.id}: the nose's corner`);
  }
});

test('the cabin leans in from the window line to the roof, and no further than the driver\'s shoulders', () => {
  for (const s of MODELS) {
    const [rb, rr, fr, fb] = s.cabin;
    const x = (rb[0] + fb[0]) / 2;
    const half = (s.W * s.cabinW) / 2;
    const roof = Math.max(rr[1], fr[1]);
    assert.equal(bent(s, x, beltAt(s, x), half).z, half, `${s.id}: the window line stays`);
    const top = bent(s, x, roof, half).z;
    assert.ok(top <= half && top > half * 0.75, `${s.id}: the roof is narrower, not pinched (${(top / half).toFixed(2)})`);
    // (his head is in the middle of his half of the cabin: the leaning wall stays clear of it)
    const n = INTERIORS[s.id];
    assert.ok(Math.abs(n.eye[2]) + 0.1 < bent(s, n.eye[0], n.eye[1], half).z, `${s.id}: his head is clear of the wall`);
  }
});

test('the rounded outlines stay inside the corners the specs give, and topAt() reads them', () => {
  for (const s of MODELS) {
    const half = s.L / 2;
    const line = profile(s);
    const peak = Math.max(...s.top.map(([, y]) => y));
    for (const [x, y] of line) {
      assert.ok(Math.abs(x) <= half + 1e-9 && y >= s.clr - 1e-9 && y <= peak + 1e-9, `${s.id}: the outline inside the body's box`);
      // (beside a step in the line, the big rig's deck behind its cab, the higher side counts)
      if (y > s.clr + 0.06) assert.ok(y <= Math.max(cornersAt(s, x - 0.05), cornersAt(s, x), cornersAt(s, x + 0.05)) + 1e-6, `${s.id}: under the straight top line at ${x.toFixed(2)}`);
    }
    for (let x = s.axles[0]; x <= s.axles[1]; x += 0.05) {
      const y = topAt(s, x);
      assert.ok(y <= Math.max(cornersAt(s, x - 0.05), cornersAt(s, x), cornersAt(s, x + 0.05)) + 1e-6 && y > Math.min(cornersAt(s, x - 0.05), cornersAt(s, x), cornersAt(s, x + 0.05)) - 0.03, `${s.id}: topAt(${x.toFixed(2)}) on the body`);
    }
    const d = deck(s);
    assert.ok(d.length >= s.top.length && d[0][0] > d[d.length - 1][0], `${s.id}: the deck runs nose to tail`);
    // The cabin's rounded outline: convex still, inside its four corners, its base untouched
    const c = cabinLine(s);
    const [rb, rr, fr, fb] = s.cabin;
    assert.deepEqual(c[0], rb, `${s.id}: the cabin's rear base`);
    assert.deepEqual(c[c.length - 1], fb, `${s.id}: the cabin's front base`);
    const roof = Math.max(rr[1], fr[1]);
    let turn = 0;
    for (let i = 0; i < c.length; i++) {
      const [a, b, e] = [c[i], c[(i + 1) % c.length], c[(i + 2) % c.length]];
      const cross = (b[0] - a[0]) * (e[1] - b[1]) - (b[1] - a[1]) * (e[0] - b[0]);
      if (Math.abs(cross) < 1e-9) continue;
      assert.ok(turn === 0 || Math.sign(cross) === turn, `${s.id}: the cabin's outline is convex`);
      turn = Math.sign(cross);
      assert.ok(b[1] <= roof + 1e-9, `${s.id}: under the roof`);
    }
    // The glass stops short of the rounded corners, on the lines it lies along
    const tops = glassTops(s);
    assert.ok(tops.screen[1] <= fr[1] + 1e-9 && tops.screen[1] > fb[1] + 0.1, `${s.id}: the windscreen's top`);
    assert.ok(tops.rear[1] <= rr[1] + 1e-9, `${s.id}: the rear window's top`);
  }
});

test('every model builds: its shape bent out of the same pieces, shaded with whole normals, its lamps turned to face out of the corners', () => {
  for (const s of MODELS) {
    const raw = build(s.id, true, '', false, true);
    const g = build(s.id, true);
    for (const k of ['paint', 'detail'] as const) {
      assert.equal(g[k].attributes.position.count, raw[k].attributes.position.count, `${s.id}: ${k} is the same pieces`);
      const pos = g[k].attributes.position.array;
      const nrm = g[k].attributes.normal.array;
      for (let i = 0; i < pos.length; i += 3) {
        assert.ok(Number.isFinite(pos[i]) && Number.isFinite(pos[i + 1]) && Number.isFinite(pos[i + 2]), `${s.id}: ${k} has a broken point`);
        if (k === 'paint') assert.ok(Math.abs(Math.hypot(nrm[i], nrm[i + 1], nrm[i + 2]) - 1) < 1e-3, `${s.id}: a normal isn't whole`);
      }
    }
    // The bent one is no bigger than the drawn one
    g.paint.computeBoundingBox();
    raw.paint.computeBoundingBox();
    const [a, b] = [g.paint.boundingBox!, raw.paint.boundingBox!];
    assert.ok(a.max.x <= b.max.x + 1e-6 && a.min.x >= b.min.x - 1e-6 && a.max.z <= b.max.z + 1e-6, `${s.id}: inside its drawn size`);
    for (const [l, r] of [g.head, g.tail].map((list) => [list[1], list[0]])) {
      assert.ok(Math.abs(l[0] - r[0]) < 1e-9 && Math.abs(l[2] + r[2]) < 1e-9, `${s.id}: the lamps are a pair`);
      assert.ok(Math.abs((l[3] ?? 0) + (r[3] ?? 0)) < 1e-9 && Math.abs(l[3] ?? 0) < 0.6, `${s.id}: turned alike, and not side on`);
    }
    // Lamps on the faces of the nose and the tail, not over their top edges
    const lh = (s.lamp ?? 'wide') === 'slim' ? 0.055 : (s.lamp ?? 'wide') === 'round' ? 0.15 : 0.1;
    if (s.id !== 'bus' && s.id !== 'partybus') assert.ok(s.lightY + lh / 2 <= s.top[0][1] + 0.02, `${s.id}: the headlamps are on the nose's face`);
  }
});
