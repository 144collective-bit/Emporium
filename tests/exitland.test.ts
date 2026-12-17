// The land the motorway's exits take (exitland.ts, docs/exits-plan.md Phase 7a2b): the four interchanges' ramps in the
// street plan, a kerb and `RAMP_CLEAR` out; The Trenches' ground kept off it by the seams; Westlake's south-west corner,
// square again since the old exit 8's cloverleaf went, clear of the west interchange's ramp and frontage road.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rampLand } from '../src/scripts/city3d/exitland';
import { PLAN, inPoly } from '../src/scripts/city3d/streetplan';
import { RAMP_CLEAR } from '../src/scripts/city3d/viaduct';
import { EXIT_NOTCH, WESTLAKE_BLOCKS, X0, ZS } from '../src/scripts/city3d/westlake';

const RAMPS = PLAN.streets.filter((s) => s.kind === 'ramp');

test("every interchange ramp's line and kerbs are the exits' land; well clear of them isn't", () => {
  assert.equal(RAMPS.length, 16);
  for (const r of RAMPS)
    for (let k = 1; k < r.pts.length; k++) {
      const [a, b] = [r.pts[k - 1], r.pts[k]];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < 1e-6) continue;
      const [nx, nz] = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len];
      const [mx, mz] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      for (const o of [0, r.half, -r.half]) assert.ok(rampLand(mx + nx * o, mz + nz * o), `${r.id} at ${mx.toFixed(1)}, ${mz.toFixed(1)} (${o})`);
    }
  // (a point further from every ramp than its kerb, the clearance and a tile's diagonal)
  const far = (x: number, z: number) =>
    RAMPS.every((r) => r.pts.every((p, k) => k === 0 || segDist([x, z], r.pts[k - 1], p) > r.half + RAMP_CLEAR + 1.5));
  for (let x = -600; x <= 600; x += 37) for (let z = -600; z <= 600; z += 41) if (far(x, z)) assert.ok(!rampLand(x, z), `${x}, ${z}`);
});

test("Westlake's south-west corner: square again, and clear of the west interchange's land", () => {
  assert.deepEqual(EXIT_NOTCH, [[X0, ZS]]);
  const big = WESTLAKE_BLOCKS.find((b) => b.id === 'westlake-big')!;
  assert.ok(big.poly.some(([x, z]) => x === X0 && z === ZS), 'the corner');
  for (let x = X0; x < X0 + 40; x += 0.5) for (let z = ZS - 80; z < ZS; z += 0.5) if (inPoly(big.poly, [x, z])) assert.ok(!rampLand(x, z), `${x}, ${z}`);
});

function segDist(p: [number, number], a: [number, number], b: [number, number]) {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz);
}
