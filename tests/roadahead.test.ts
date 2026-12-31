// The traffic braking for what's in its road (roadahead.ts `aheadOnRoute()`, `paceFor()`): round a corner as on a
// straight. (Looking only straight ahead, it came round onto a player's car and stopped inside it.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aheadOnRoute, lookAhead, paceFor } from '../src/scripts/city3d/roadahead';
import type { Pt } from '../src/scripts/city3d/routes';

/** A square loop, 40 a side, its corners rounded */
const pts: Pt[] = [];
for (const [cx, cz, a0] of [[37, 3, -90], [37, 37, 0], [3, 37, 90], [3, 3, 180]]) for (let k = 0; k <= 6; k++) {
  const a = ((a0 + k * 15) * Math.PI) / 180;
  pts.push([cx + 3 * Math.cos(a), cz + 3 * Math.sin(a)]);
}
pts.push([...pts[0]] as Pt);
const cum = [0];
for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
const route = { pts, cum, len: cum.at(-1)! };
const segAt = (p: number) => Math.max(0, cum.findIndex((c, i) => c <= p && (cum[i + 1] ?? Infinity) > p));
const placeAt = (p: number) => {
  const i = segAt(p);
  const f = (p - cum[i]) / (cum[i + 1] - cum[i]);
  return { x: pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, z: pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f };
};
const LEN = 2.6;

/** Drives a car from `from` at `v` at something standing at `at` on the route, as life.ts does; where its nose stops short of it */
function drive(from: number, v: number, at: number, r: number) {
  const w = { ...placeAt(at), r };
  let p = from;
  const vmax = v;
  for (let t = 0; t < 40; t += 1 / 30) {
    const target = Math.min(vmax, paceFor(aheadOnRoute(route, p % route.len, segAt(p % route.len), LEN, w, lookAhead(v))));
    v += Math.max(-5 / 30, Math.min(1.8 / 30, target - v));
    p += v / 30;
  }
  return at + (at < from ? route.len : 0) - r - (p + LEN / 2);
}

test('stops short of a car just past a corner, on a straight and over the seam, however fast', () => {
  const corner = cum[7];
  for (const v of [3, 5.2, 8, 11])
    for (const past of [4.8, 6, 8, 20]) {
      const gap = drive(corner + 20, v, corner + 34 + past, 0.97);
      assert.ok(gap > 0.3 && gap < 1.6, `at ${v}, ${past} on: ${gap.toFixed(2)} short of it`);
    }
  const seam = drive(route.len - 12, 6, 5, 0.97);
  assert.ok(seam > 0.3 && seam < 1.6, `over the seam: ${seam}`);
});

test('and of somebody on foot', () => {
  const gap = drive(cum[7] + 10, 6, cum[7] + 30, 0);
  assert.ok(gap > 0.3 && gap < 1.6, `${gap}`);
});

test("goes by what isn't in its road, and what's behind it", () => {
  const p = cum[7] + 5;
  const here = placeAt(p + 6);
  const c = { x: 20, z: 20 };
  const n = Math.hypot(c.x - here.x, c.z - here.z);
  // (the next lane over, 1.6 off)
  const beside = { x: here.x + ((c.x - here.x) / n) * 1.6, z: here.z + ((c.z - here.z) / n) * 1.6, r: 0.97 };
  assert.equal(aheadOnRoute(route, p, segAt(p), LEN, beside, 8), Infinity);
  assert.equal(aheadOnRoute(route, p, segAt(p), LEN, { ...placeAt(p - 4), r: 0.97 }, 8), Infinity);
  assert.equal(paceFor(Infinity), Infinity);
});
