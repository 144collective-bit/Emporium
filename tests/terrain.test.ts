// Crestmont's hills (terrain.ts, docs/crestmont-plan.md Phase 1): the first ground that isn't flat. Nothing
// that stands in the city moves: the ground is 0 everywhere outside the hills' land, under every street, block,
// solid and place. The hills rise gently to 45-60 m (the owner's call), smooth enough to walk and drive, fall
// away before the skyline ring, and every aircraft flies well over them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HILLS, HILL_STEP, LEVELS, TERRAIN_RECT, heightAt, hillLines, hillsAlong, naturalAt, onCrest, onHills, slopeAt, type Level } from '../src/scripts/city3d/terrain';
import { drawnAt } from '../src/scripts/city3d/drawn';
import { onSouthGround } from '../src/scripts/city3d/southground';
/** The ground's height but the south's rolling ground (docs/south-plan.md Phase 1c: its own, tests/southground.test.ts) */
const crestAt = (x: number, z: number) => (onSouthGround(x, z) ? 0 : heightAt(x, z));
import { HILL_ROADS } from '../src/scripts/city3d/crestmont';
import { PLAN } from '../src/scripts/city3d/streetplan';
import { SOLIDS, rayBoxes } from '../src/scripts/city3d/solids';
import { PLACES } from '../src/scripts/city3d/places';
import { WALL, WALL_INNER, WALL_OUTER } from '../src/scripts/city3d/wall';
import { KART_PARK } from '../src/scripts/city3d/kartpark';
import { HIGHWAY, HIGHWAY_HALF } from '../src/scripts/city3d/highway';
import { AIRSIDE, FLIGHTS, PERIOD, poseAt } from '../src/scripts/city3d/airfield';
import { MANSION_SOLIDS } from '../src/scripts/city3d/mansions';
import { golfSolids } from '../src/scripts/city3d/golflift';
import { SITE_SOLIDS } from '../src/scripts/city3d/crestsites';
import { PILLARS, PILLAR_HALF } from '../src/scripts/city3d/metro';

const TILE_M = 1.8;
const grid = (step: number, f: (x: number, z: number) => void) => {
  for (let x = TERRAIN_RECT[0] - 4; x <= TERRAIN_RECT[2] + 4; x += step) for (let z = TERRAIN_RECT[1] - 4; z <= TERRAIN_RECT[3] + 4; z += step) f(x, z);
};

test('flat everywhere but the hills: 0 outside their land, and under every street, block, solid (but the mansions and landmarks) and place', () => {
  for (const [x, z] of [
    [0, 0],
    [-300, -300],
    [TERRAIN_RECT[0] - 0.01, -200],
    [400, TERRAIN_RECT[3] + 0.01],
    [400, 200],
  ])
    assert.equal(crestAt(x, z), 0, `the ground rises at ${x}, ${z}`);
  // Every street of the plan, along its centre line and out to its edges, and every block's outline
  // (but the hill roads, which climb the hills on their beds: crestmont.ts, tests/crestmont.test.ts, and Clubhouse
  // Drive and its turning loop, on the golf course's ground: golflift.ts `golfStreets()`, tests/golflift.test.ts)
  for (const s of PLAN.streets.filter((s) => !HILL_ROADS.some((r) => r.id === s.id) && !s.id.startsWith('golf-')))
    for (let i = 0; i + 1 < s.pts.length; i++) {
      const [a, b] = [s.pts[i], s.pts[i + 1]];
      const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])));
      for (let k = 0; k <= n; k++) {
        const x = a[0] + ((b[0] - a[0]) * k) / n;
        const z = a[1] + ((b[1] - a[1]) * k) / n;
        for (const [dx, dz] of [
          [0, 0],
          [s.half + 1, 0],
          [-s.half - 1, 0],
          [0, s.half + 1],
          [0, -s.half - 1],
        ])
          assert.equal(crestAt(x + dx, z + dz), 0, `${s.id} rises at ${(x + dx).toFixed(0)}, ${(z + dz).toFixed(0)}`);
      }
    }
  for (const blk of PLAN.blocks) for (const [x, z] of blk.poly) assert.equal(crestAt(x, z), 0, `block ${blk.id}`);
  // The ring highway with its verges, the kart park, everything solid, every place you arrive at
  for (const [x, z] of HIGHWAY) assert.equal(crestAt(x + HIGHWAY_HALF + 4, z) + crestAt(x - HIGHWAY_HALF - 4, z), 0);
  for (const [x, z] of [
    [KART_PARK.x0, KART_PARK.z0],
    [KART_PARK.x1, KART_PARK.z0],
    [KART_PARK.x1, KART_PARK.z1],
  ])
    assert.equal(crestAt(x, z), 0);
  // (but the hills' mansions and landmarks, which stand on their ground up there: tests/mansions.test.ts, tests/crestsites.test.ts)
  // (and Knob Hill Golf Club's on the course's ground, tests/golflift.test.ts)
  const golf = golfSolids();
  const isGolf = (b: readonly number[]) => golf.some((g) => g.every((v, i) => v === b[i]));
  // (and, the owner's call (2026-12-04, Exits 5): Crestmont's metro line, moved out clear of the new interchanges, has
  // pillars at the hills' very foot, on ground a hair over flat: held to 8 cm, their feet sunk in it)
  const crestPillar = (b: readonly number[]) =>
    PILLARS.some((p) => p.track === 'crest' && Math.abs(p.at[0] - PILLAR_HALF - b[0]) < 1e-6 && Math.abs(p.at[1] - PILLAR_HALF - b[1]) < 1e-6);
  for (const b of SOLIDS.filter(crestPillar)) for (const [x, z] of [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]]]) assert.ok(crestAt(x, z) < 0.08, `a metro pillar at ${x}, ${z} up the hills`);
  for (const b of SOLIDS.filter((b) => !MANSION_SOLIDS.includes(b) && !SITE_SOLIDS.includes(b) && !isGolf(b) && !crestPillar(b))) for (const [x, z] of [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]]]) assert.equal(crestAt(x, z), 0, `a solid at ${x}, ${z} is on the hills`);
  // (but the landmarks up in the hills: the overlook and the reservoir, tests/crestsites.test.ts)
  // (and THE ASTERLY and the cable car's top station, arrived at on the overlook: the premium upgrade's Phase 4)
  // (and Knob Hill Golf Club, arrived at on the course's ground: docs/golf-plan.md Phase 4, tests/golflift.test.ts)
  for (const p of PLACES.filter((p) => p.id !== 'overlook' && p.id !== 'reservoir' && p.id !== 'asterly' && p.id !== 'cable-top' && p.id !== 'belvedere' && p.id !== 'glasshouse' && p.id !== 'golfclub')) assert.equal(crestAt(p.at.x, p.at.z), 0, `${p.id} is on the hills`);
});

test("gentle hills to 45-60 m (the owner's call), never under the ground, smooth enough to walk and drive", () => {
  let top = 0;
  let steep = 0;
  let banks = 0;
  grid(1, (x, z) => {
    const h = heightAt(x, z);
    assert.ok(h >= 0 && Number.isFinite(h), `the ground at ${x}, ${z}`);
    top = Math.max(top, h);
    // The hills' own slopes, and where the roads are cut in, their banks (steeper: Phase 3's retaining walls)
    const e = 0.25;
    steep = Math.max(steep, Math.hypot(naturalAt(x + e, z) - naturalAt(x - e, z), naturalAt(x, z + e) - naturalAt(x, z - e)) / (2 * e));
    banks = Math.max(banks, slopeAt(x, z));
    // No steps: within half a tile the ground never moves more than the steepest bank allows
    assert.ok(Math.abs(heightAt(x + 0.5, z) - h) < 0.8 && Math.abs(heightAt(x, z + 0.5) - h) < 0.8, `a step at ${x}, ${z}`);
  });
  assert.ok(top * TILE_M >= 45 && top * TILE_M <= 62, `the ridge is ${(top * TILE_M).toFixed(0)} m`);
  assert.ok(steep < 0.75, `a slope of ${steep.toFixed(2)}`);
  assert.ok(banks < 1.5, `a bank of ${banks.toFixed(2)}`);
  // It rises from its foot: low by the Flats, high at the ridge
  assert.ok(heightAt(HILLS.foot.x + 5, HILLS.foot.z - 5) < 1);
  assert.ok(heightAt(380, -320) > 20);
});

test('they fall away before the wall, at both sizes of the world', () => {
  // The wall stands on level ground: nothing of the hills reaches its footprint, or the grass inside it
  for (let z = WALL_OUTER[1]; z <= WALL_OUTER[3]; z += 2) for (const x of [WALL_INNER[0] - WALL.thick / 2, WALL_INNER[2] + WALL.thick / 2, WALL_INNER[2] - 1]) assert.ok(heightAt(x, z) < 0.01, `the wall's ground at ${x}, ${z}`);
  for (let x = WALL_OUTER[0]; x <= WALL_OUTER[2]; x += 2) for (const z of [WALL_INNER[1] - WALL.thick / 2, WALL_INNER[1] + 1, WALL_INNER[3] + WALL.thick / 2]) assert.ok(heightAt(x, z) < 0.01, `the wall's ground at ${x}, ${z}`);
  // Written in fixed numbers: nothing past the hills' own end, however far out the edge is
  assert.equal(heightAt(HILLS.end.x + 1, -200), 0);
  assert.equal(heightAt(400, HILLS.end.z - 1), 0);
});

test('a level holds its ground flat and eases back into the slope round it', () => {
  const pad: Level = { rect: [360, -260, 372, -248], y: 18, ease: 8 };
  for (let x = 360; x <= 372; x += 1) for (let z = -260; z <= -248; z += 1) assert.ok(Math.abs(heightAt(x, z, [pad]) - 18) < 1e-9);
  // Far from it, the hills as they were; round it, between the two
  assert.equal(heightAt(330, -200, [pad]), heightAt(330, -200));
  const out = heightAt(376, -254, [pad]);
  const [lo, hi] = [Math.min(18, heightAt(376, -254)), Math.max(18, heightAt(376, -254))];
  assert.ok(out >= lo - 1e-9 && out <= hi + 1e-9);
});

test('a ray stops on the hills where it first meets them, and passes where it never does', () => {
  // Straight down onto the ridge
  const h = heightAt(380, -320);
  const t = hillsAlong({ x: 380, y: 60, z: -320 }, { x: 0, y: -1, z: 0 }, 100, 0, 0.1);
  assert.ok(Math.abs(60 - t - h) < 0.2, `down onto ${h.toFixed(2)}, stopped at ${(60 - t).toFixed(2)}`);
  // Level across the hills low down: stops at the first slope higher than it, the same as marching it finely
  const from = { x: 290, y: 5, z: -200 };
  const dir = { x: 1, y: 0, z: 0 };
  const got = hillsAlong(from, dir, 200, 0, 0.25);
  let want = 200;
  for (let s = 0; s <= 200; s += 0.01)
    if (heightAt(from.x + s, from.z) > from.y) {
      want = s;
      break;
    }
  assert.ok(got <= want + 1e-9 && want - got < 0.3, `${got} for ${want}`);
  // Nowhere near the hills, or well over them: untouched
  assert.equal(hillsAlong({ x: 0, y: 2, z: 0 }, { x: 1, y: 0, z: 0 }, 100), 100);
  assert.equal(hillsAlong({ x: 300, y: 80, z: -300 }, { x: 1, y: 0, z: 0 }, 150), 150);
  // Shots stop on them (solids.ts)
  assert.ok(rayBoxes(from, dir, 200) <= want + 1e-9);
  assert.equal(onHills(0, 0), false);
  assert.equal(onHills(380, -320), true);
});

test('every aircraft that crosses the hills (none does today) flies well over them', () => {
  // (Crestmont's hills: the south's rolling ground is a storey or two, under the approach, tests/southground.test.ts)
  for (let t = 0; t < PERIOD; t += 0.25)
    for (const f of FLIGHTS) {
      const p = poseAt(f, t);
      if (!onCrest(p.x, p.z)) continue;
      const [x0, z0, x1, z1] = AIRSIDE;
      if (p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1) continue;
      assert.ok(p.y > heightAt(p.x, p.z) + 10, `${f.id} is ${(p.y - heightAt(p.x, p.z)).toFixed(1)} over the hills at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`);
    }
});

test("the ground as drawn: the hills' grid on every level's edges and through its bank, close to the hills' own shape", () => {
  // (a grid line on each of a level's edges, closer through its bank)
  for (const l of LEVELS) {
    const p0 = Math.floor(l.rect[0] / 30) * 30;
    const q0 = Math.floor(l.rect[1] / 30) * 30;
    const xs = hillLines(p0, p0 + 30, q0, q0 + 30, 0);
    assert.ok(xs.some((x) => Math.abs(x - l.rect[0]) < 0.06), 'no line on a level edge');
    for (let k = 1; k < xs.length; k++) assert.ok(xs[k] > xs[k - 1] && xs[k] - xs[k - 1] <= HILL_STEP + 1e-9);
  }
  // (on the grid's lines it is the hills; between them within a little of them, and right by a pad within less)
  for (let x = 300.13; x < 470; x += 1.37)
    for (let z = -420.29; z < -40; z += 1.41) {
      const d = Math.abs(drawnAt(x, z) - heightAt(x, z));
      assert.ok(d < 0.35, `the grass ${d.toFixed(2)} off the hills at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    }
  for (const l of LEVELS) {
    const [x0, z0, x1, z1] = l.rect;
    for (let x = x0 + 0.05; x < x1; x += 0.7) for (const z of [z0 + 0.05, z1 - 0.05]) assert.ok(Math.abs(drawnAt(x, z) - l.y) < 0.02, 'a pad drawn off level at its edge');
  }
});
