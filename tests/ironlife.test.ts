// Ironside Works' life (ironlife.ts; docs/industry-plan.md Phase 6): everything a function of the clock and seamless as
// it comes round; the crane's one shell never drops, jumps or passes through what stands in the yard; the forklifts
// and the shifts keep to open ground; the smoke rises and thins; the masts stand clear.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FLOOD, FLOODS, FLOOD_SOLIDS, SHIFT_EVERY } from '../src/scripts/city3d/ironlamps';
import { CRANE_CYCLE, ENDS, FORKLIFT, FORKLIFTS, GRAB_DOWN, GRAB_UP, GULLS, SCRAPERS, SCRAPER_SECS, SHIFTS, SHIFT_PACE, SHIFT_PEOPLE, SMOKES, STILL, WORKERS, forkliftAt, fromCrane, grabAt, gullAt, lapSecs, puffAt, scraperAt } from '../src/scripts/city3d/ironlife';
import { CRANE, CRANE_TOP, SHELL, TIP } from '../src/scripts/city3d/ironscrap';
import { HALF, IRON_BLOCKS, IRON_LAMPS, IRON_PATHS, PATH_W, distTo, inside, toStreet, type Pt } from '../src/scripts/city3d/industry';
import { TANKS } from '../src/scripts/city3d/ironwater';
import { SOLIDS } from '../src/scripts/city3d/solids';
import { moment } from '../src/scripts/city3d/parklife';
import { knollY } from '../src/scripts/city3d/ironknoll';

/** The city's solids here, but the masts */
const HERE = SOLIDS.filter((s) => s[0] > -760 && s[2] < -590 && s[1] > 130 && s[3] < 345 && !FLOOD_SOLIDS.some((f) => Math.abs(f[0] - s[0]) < 1e-9 && Math.abs(f[1] - s[1]) < 1e-9));
/** How far a point is from the nearest solid taller than `y` */
const clearOf = (x: number, z: number, y = 0.3, list: readonly (readonly number[])[] = HERE) => Math.min(...list.filter((s) => s[4] > y).map((s) => Math.hypot(Math.max(s[0] - x, 0, x - s[2]), Math.max(s[1] - z, 0, z - s[3]))));
const onBlock = (p: Pt) => IRON_BLOCKS.some((b) => inside(b.poly, p));

test('smoke rises off each stack, leans one way, swells and is gone', () => {
  assert.ok(SMOKES.length >= 4 && SMOKES.reduce((n, s) => n + s.n, 0) <= 40, 'too many puffs for a phone');
  for (const s of SMOKES) {
    // (it comes out of the top of something that stands there: a chimney's plinth, a stack, a roof)
    assert.ok(clearOf(s.x, s.z, s.y - 2) === 0, `${s.id} smokes from nothing`);
    for (let i = 0; i < s.n; i++) {
      let last = puffAt(s, i, 0);
      for (let t = 0.1; t < s.secs * 2; t += 0.1) {
        const p = puffAt(s, i, t);
        assert.ok(p.r >= 0 && p.r < s.r * 2 && p.y >= s.y - 1e-9 && p.y <= s.y + s.rise + 1e-9);
        assert.ok(p.x >= s.x - s.r && p.x < s.x + s.lean + s.r);
        // (it only jumps back to the start while it's too small to see)
        if (Math.hypot(p.x - last.x, p.y - last.y, p.z - last.z) > 1) assert.ok(p.r < 0.12 * s.r && last.r < 0.12 * s.r, `${s.id}'s puff jumps in sight`);
        last = p;
      }
    }
  }
});

test('the crane carries its one shell there and back, seamlessly, clear of everything', () => {
  assert.ok(GRAB_DOWN < GRAB_UP);
  const at = (t: number) => {
    const g = grabAt(t);
    const [x, z] = fromCrane(g.shell.turn);
    return { ...g, x, z };
  };
  let last = at(0);
  for (let t = 0.05; t <= CRANE_CYCLE + 1; t += 0.05) {
    const g = at(t);
    assert.ok(Math.hypot(g.x - last.x, g.z - last.z) < 0.2 && Math.abs(g.shell.y - last.shell.y) < 0.1, `the shell jumps at ${t.toFixed(2)}`);
    assert.ok(Math.abs(g.turn - last.turn) < 0.04 && Math.abs(g.grab - last.grab) < 0.1, `the crane jumps at ${t.toFixed(2)}`);
    // (let go or taken up only at the ground)
    if (g.shell.held !== last.shell.held) assert.ok(g.shell.y < 0.02 && last.shell.y < 0.02);
    // Over or clear of all that stands in the yard, its own length round
    const under = HERE.filter((s) => !(CRANE.at[0] > s[0] && CRANE.at[0] < s[2] && CRANE.at[1] > s[1] && CRANE.at[1] < s[3]) && Math.hypot(Math.max(s[0] - g.x, 0, g.x - s[2]), Math.max(s[1] - g.z, 0, g.z - s[3])) < SHELL.l / 2);
    for (const s of under) assert.ok(g.shell.y > s[4] - 0.05, `the shell through ${s} at ${t.toFixed(2)}`);
    last = g;
  }
  const [a, b] = [grabAt(0), grabAt(CRANE_CYCLE)];
  assert.ok(Math.abs(a.turn - b.turn) < 1e-9 && Math.abs(a.grab - b.grab) < 1e-9);
  assert.equal(grabAt(0).turn, CRANE.turn, 'its cycle starts as it stood');
  assert.ok(grabAt(STILL).shell.held && grabAt(STILL).turn > ENDS[0] && grabAt(STILL).turn < ENDS[1], 'under reduced motion the shell hangs mid-swing');
  assert.ok(GRAB_UP < CRANE_TOP);
});

test('the scrapers go once round their tanks, seamlessly', () => {
  assert.equal(SCRAPERS, TANKS.length);
  for (let i = 0; i < SCRAPERS; i++) {
    const [a, b] = [scraperAt(i, 0), scraperAt(i, SCRAPER_SECS - 1e-6)];
    assert.ok(Math.abs(Math.abs(b - a) - Math.PI * 2) < 1e-4);
  }
});

test('the forklifts keep to open ground, turn as they go and stop with their forks up', () => {
  for (const f of FORKLIFTS) {
    const secs = lapSecs(f);
    let last = forkliftAt(f, 0);
    let stood = 0;
    let top = 0;
    for (let t = 0.1; t <= secs + 0.5; t += 0.1) {
      const p = forkliftAt(f, t);
      const step = Math.hypot(p.x - last.x, p.z - last.z);
      assert.ok(step < FORKLIFT.speed * 0.1 + 0.02, `${f.id} jumps at ${t.toFixed(1)}`);
      // (it goes the way it faces)
      if (step > 0.05) assert.ok(((p.x - last.x) * Math.cos(p.yaw) - (p.z - last.z) * Math.sin(p.yaw)) / step > 0.97, `${f.id} slides at ${t.toFixed(1)}`);
      if (step < 1e-9) stood += 0.1;
      top = Math.max(top, p.forks);
      // Its corners clear of every solid, on its yard, off the streets' sidewalks and the footpaths
      for (const [u, v] of [[0.5, 0.5], [0.5, -0.5], [-0.5, 0.5], [-0.5, -0.5]]) {
        const q: Pt = [p.x + Math.cos(p.yaw) * u * FORKLIFT.l + Math.sin(p.yaw) * v * FORKLIFT.w, p.z - Math.sin(p.yaw) * u * FORKLIFT.l + Math.cos(p.yaw) * v * FORKLIFT.w];
        assert.ok(clearOf(q[0], q[1]) > 0.1, `${f.id} within ${clearOf(q[0], q[1]).toFixed(2)} of a solid at ${q}`);
        assert.ok(Math.min(...FLOODS.map((m) => Math.hypot(m[0] - q[0], m[1] - q[1]))) > 0.4, `${f.id} into a mast`);
        assert.ok(onBlock(q), `${f.id} leaves its yard at ${q}`);
        for (const g of IRON_PATHS) assert.ok(distTo(g.pts, q) > PATH_W / 2, `${f.id} on the ${g.id} path at ${q}`);
      }
      last = p;
    }
    assert.ok(stood > f.wait * f.stops.length - 1 && Math.abs(top - FORKLIFT.lift) < 0.01);
  }
});

test('the gulls wheel over the tip, never into it, facing the way they fly', () => {
  for (let i = 0; i < GULLS; i++)
    for (let t = 0; t < 60; t += 0.2) {
      const [p, q] = [gullAt(i, t), gullAt(i, t + 0.02)];
      assert.ok(p.y > TIP.h + 1.5 && p.y < 12 && Math.hypot(p.x - TIP.x, p.z - TIP.z) < 14);
      const l = Math.hypot(q.x - p.x, q.z - p.z);
      assert.ok(l > 0.001 && ((q.x - p.x) * Math.cos(p.yaw) - (q.z - p.z) * Math.sin(p.yaw)) / l > 0.98, `gull ${i} flies sideways at ${t}`);
    }
});

test('the workers and the shifts stand and walk on open ground', () => {
  const ok = (x: number, z: number, who: string) => {
    assert.ok(clearOf(x, z) > 0.25, `${who} within ${clearOf(x, z).toFixed(2)} of a solid at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    assert.ok(onBlock([x, z]) && toStreet([x, z]) > HALF, `${who} off the yards at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    assert.ok(Math.min(...FLOODS.map((m) => Math.hypot(m[0] - x, m[1] - z))) > 0.5 && knollY(x, z) === 0);
  };
  WORKERS.forEach((w, i) => ok(w.x, w.z, `worker ${i}`));
  // (nobody stands where a forklift drives)
  for (const f of FORKLIFTS) for (let t = 0; t < lapSecs(f); t += 0.3) for (const w of WORKERS) assert.ok(Math.hypot(forkliftAt(f, t).x - w.x, forkliftAt(f, t).z - w.z) > 1.2, 'a worker in a forklift\'s way');
  assert.equal(SHIFT_PEOPLE.length, SHIFTS.reduce((n, s) => n + s.n * 2, 0));
  const [m, n] = [moment(), moment()];
  for (const p of SHIFT_PEOPLE) {
    let walked = 0;
    for (let t = 0; t < SHIFT_EVERY * 2; t += 0.25) {
      p.at(t, m);
      ok(m.x, m.z, p.id);
      p.at(t + 0.25, n);
      const d = Math.hypot(n.x - m.x, n.z - m.z);
      assert.ok(d < SHIFT_PACE * 0.25 + 0.01, `${p.id} jumps at ${t}`);
      walked += d;
    }
    // (out and back once in two changes)
    assert.ok(walked > 18, `${p.id} walks ${walked.toFixed(1)}`);
  }
  // At a change some walk in as others walk out
  const ways = SHIFT_PEOPLE.map((p) => (p.at(12, m), m.ry));
  assert.ok(new Set(ways.map((w) => w.toFixed(2))).size > SHIFTS.length);
});

test('the floodlight masts stand on the yards, clear of everything', () => {
  for (const [x, z] of FLOODS) {
    assert.ok(onBlock([x, z]) && clearOf(x, z) > 0.6, `a mast within ${clearOf(x, z).toFixed(2)} at ${x}, ${z}`);
    for (const f of IRON_PATHS) assert.ok(distTo(f.pts, [x, z]) > PATH_W / 2 + 0.5);
    for (const l of IRON_LAMPS) assert.ok(Math.hypot(l[0] - x, l[1] - z) > 4);
    // (out of the crane's and its shell's way)
    assert.ok(Math.abs(Math.hypot(x - CRANE.at[0], z - CRANE.at[1])) > CRANE.boom.tip[0] + SHELL.l);
  }
  assert.ok(FLOOD.h < 12.5);
  // (solid in the city)
  assert.equal(SOLIDS.length - SOLIDS.filter((s) => !FLOOD_SOLIDS.some((f) => f[0] === s[0] && f[1] === s[1])).length, FLOODS.length);
});
