// Riverside Raceway's trackside furniture (kartside2.ts; docs/kart-harbour-plan.md Phase 4d): the catch fencing along
// the riverside straight and the marshal posts round the lap, each clear of the track and its barriers, the pit lane,
// everything built and each other; the flags the posts show in a race.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BARRIER2_OUT, BOARDS2, BOOTH2, CATCH2, FLOOD2, FLOODS2, FLOOD_SHARE2, LAMPS2, MARSHAL2_OUT, MARSHALS2, SIDE2_SOLIDS, corners2, lightShow, marshalS2, pitDistance2, segDist2 } from '../src/scripts/city3d/kartside2';
import { EMPORIUM_ROOF } from '../src/scripts/city3d/projects';
import { VENUE2_SOLIDS } from '../src/scripts/city3d/kartvenue2';
import { CLEAR2, PIT2_HALF, SITE2, nearestTrack2 } from '../src/scripts/city3d/kartcircuit2';
import { RIVER_COURSES } from '../src/scripts/city3d/kartcourse2';
import { F, frame } from '../src/scripts/city3d/kartpark';
import { kart2Ground } from '../src/scripts/city3d/kartpark2';
import { FIXTURES2 } from '../src/scripts/city3d/kartvenue2';
import { marshalFlags, type Seen } from '../src/scripts/city3d/kartcrowd';

const C = RIVER_COURSES.riverside;

test('the catch fencing: along the riverside straight on the river side, past the barriers, in the site', () => {
  assert.ok(CATCH2.length >= 1);
  const posts = CATCH2.flat();
  assert.ok(posts.length >= 10, `only ${posts.length} posts`);
  for (const [x, z] of posts) {
    assert.ok(x > SITE2.x0 && x < SITE2.x1 && z > SITE2.z0 && z < SITE2.z0 + 32);
    const d = nearestTrack2(x - SITE2.x0, z - SITE2.z0).d;
    assert.ok(d > BARRIER2_OUT + 0.3 && d < CLEAR2 + 1.3, `a fence post ${d} from the track`);
    assert.equal(kart2Ground(x - SITE2.x0, z - SITE2.z0), 0);
  }
  for (const run of CATCH2) for (let k = 1; k < run.length; k++) assert.ok(Math.hypot(run[k][0] - run[k - 1][0], run[k][1] - run[k - 1][1]) < 4.5, 'a gap in a run');
});

test('the marshal posts: round the whole lap, behind the barriers, clear of everything, on level ground or a pad', () => {
  assert.ok(MARSHALS2.length >= 14, `only ${MARSHALS2.length} posts`);
  // (no stretch of the lap without one: the biggest gap between neighbours)
  const ss = MARSHALS2.map((m) => m.s).sort((a, b) => a - b);
  for (let k = 0; k < ss.length; k++) {
    const gap = k + 1 < ss.length ? ss[k + 1] - ss[k] : ss[0] + C.L - ss[k];
    assert.ok(gap < 110, `a gap of ${gap} with no marshal`);
  }
  for (const [i, m] of MARSHALS2.entries()) {
    const [u, v] = [m.x - SITE2.x0, m.z - SITE2.z0];
    const d = nearestTrack2(u, v).d;
    assert.ok(d >= BARRIER2_OUT + BOOTH2 / 2, `post ${i} ${d} from the track: in the barrier`);
    assert.ok(d < MARSHAL2_OUT + 2.5, `post ${i} ${d} from the track: too far to flag`);
    assert.ok(!(frame(C, m.s).flags & F.tunnel), `post ${i} by the tunnel`);
    assert.ok(pitDistance2(m.x, m.z) > PIT2_HALF + BOOTH2 / 2, `post ${i} on the pit lane`);
    for (const f of FIXTURES2) assert.ok(u < f.u0 - BOOTH2 / 2 || u > f.u1 + BOOTH2 / 2 || v < f.v0 - BOOTH2 / 2 || v > f.v1 + BOOTH2 / 2, `post ${i} on something built`);
    for (const run of CATCH2) for (let k = 1; k < run.length; k++) assert.ok(segDist2([m.x, m.z], run[k - 1], run[k]) > BOOTH2 / 2, `post ${i} in the catch fence`);
    // (on level ground, or on the hill on a pad at least as high as the ground under all of it)
    if (m.pad) for (const [a, c] of [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]]) assert.ok(m.y >= kart2Ground(u + (a * BOOTH2) / 2, v + (c * BOOTH2) / 2) - 1e-9, `post ${i}'s pad in the hill`);
    else assert.ok(Math.abs(m.y - kart2Ground(u, v)) < 1e-9);
    for (const o of MARSHALS2.slice(i + 1)) assert.ok(Math.hypot(o.x - m.x, o.z - m.z) > 10, 'two posts together');
    assert.ok(m.x - BOOTH2 > SITE2.x0 && m.x + BOOTH2 < SITE2.x1 && m.z - BOOTH2 > SITE2.z0 && m.z + BOOTH2 < SITE2.z1);
  }
  assert.ok(MARSHALS2.some((m) => m.trim) && MARSHALS2.some((m) => !m.trim), 'phones keep some');
});

test("the posts' flags in a race, both ways round: green at the start, yellow up the track from a spin, the chequered flag by the line", () => {
  for (const id of ['riverside', 'riverside-reverse'] as const) {
    const c = RIVER_COURSES[id];
    const posts = marshalS2(c);
    assert.equal(posts.length, MARSHALS2.length);
    for (const [i, s] of posts.entries()) {
      const f = frame(c, s);
      assert.ok(Math.hypot(f.x - MARSHALS2[i].x, f.z - MARSHALS2[i].z) < MARSHAL2_OUT + 2.6, `post ${i} placed ${id}`);
    }
    const karts: Seen[] = [{ x: 0, z: 0, s: 10, progress: 10, lap: 0, speed: 8 }];
    assert.ok(marshalFlags(c, -1, karts, [], 3, 0, posts).every((f) => f === 'none'), 'nothing before the start');
    assert.ok(marshalFlags(c, 1, karts, [], 3, 0, posts).every((f) => f === 'green'), 'green at the start');
    assert.ok(marshalFlags(c, 30, karts, [], 3, 0, posts).every((f) => f === 'none'));
    // A spin just before a post: yellow there, not at one half a lap on
    const spinAt = (posts[3] - 10 + c.L) % c.L;
    const flags = marshalFlags(c, 30, karts, [{ s: spinAt, at: 29 }], 3, 0, posts);
    assert.equal(flags[3], 'yellow');
    assert.ok(flags.some((f) => f === 'none'));
    // The last lap: the chequered flag at the post nearest the line, one post only
    const last = marshalFlags(c, 60, karts, [], 3, 2, posts);
    assert.equal(last.filter((f) => f === 'chequered').length, 1);
    const at = last.indexOf('chequered');
    const gap = (a: number) => Math.min(Math.abs(a - c.start), c.L - Math.abs(a - c.start));
    assert.ok(posts.every((s) => gap(s) >= gap(posts[at]) - 1e-9), 'the nearest post to the line');
  }
});

// Phase 5: night racing and the course's guidance
test('the floodlight masts: round the whole lap, clear of the track, the posts and everything built, under the old roof', () => {
  assert.ok(FLOODS2.length >= 12, `only ${FLOODS2.length} masts`);
  assert.equal(SIDE2_SOLIDS.length, FLOODS2.length);
  const shares = [...FLOOD_SHARE2].sort((a, b) => a - b);
  for (let k = 0; k < shares.length; k++) {
    const gap = k + 1 < shares.length ? shares[k + 1] - shares[k] : shares[0] + 1 - shares[k];
    assert.ok(gap * C.L < 130, `a stretch of ${gap * C.L} unlit`);
  }
  for (const [i, f] of FLOODS2.entries()) {
    const [u, v] = [f.x - SITE2.x0, f.z - SITE2.z0];
    assert.ok(nearestTrack2(u, v).d >= BARRIER2_OUT + FLOOD2.half, `mast ${i} in the barrier`);
    assert.ok(f.y + FLOOD2.h + FLOOD2.head < EMPORIUM_ROOF, `mast ${i} over the old roof`);
    assert.ok(pitDistance2(f.x, f.z) > PIT2_HALF + FLOOD2.half, `mast ${i} on the pit lane`);
    for (const r of FIXTURES2) assert.ok(u < r.u0 - FLOOD2.half || u > r.u1 + FLOOD2.half || v < r.v0 - FLOOD2.half || v > r.v1 + FLOOD2.half, `mast ${i} on something built`);
    for (const m of MARSHALS2) assert.ok(Math.hypot(m.x - f.x, m.z - f.z) > BOOTH2 / 2 + FLOOD2.half, `mast ${i} in a marshal post`);
    for (const o of FLOODS2.slice(i + 1)) assert.ok(Math.hypot(o.x - f.x, o.z - f.z) > 15, 'two masts together');
    // (its head faces the track)
    const at = frame(C, f.s);
    const [hx, hz] = [Math.sin(f.ry), Math.cos(f.ry)];
    const [cx, cz] = [at.x - f.x, at.z - f.z];
    assert.ok(hx * cx + hz * cz > 0, `mast ${i} faces away`);
  }
  assert.ok(FLOODS2.some((f) => f.trim) && FLOODS2.filter((f) => !f.trim).length >= 6, 'phones keep half');
});

test("each way round's boards: chevrons on the outside of the bends, 3-2-1 markers into hard ones, clear of the track and each other", () => {
  for (const id of ['riverside', 'riverside-reverse'] as const) {
    const cc = RIVER_COURSES[id];
    const bs = BOARDS2[id];
    const corners = corners2(cc);
    assert.ok(corners.length >= 10);
    assert.ok(bs.filter((b) => b.kind === 'chevron').length >= corners.length * 0.8, `${id}: bends without a chevron board`);
    const markers = bs.filter((b) => b.kind === 'marker');
    assert.ok(markers.length >= 6, `${id}: only ${markers.length} braking markers`);
    for (const m of markers) assert.ok([1, 2, 3].includes(m.n));
    for (const [i, b] of bs.entries()) {
      const [u, v] = [b.x - SITE2.x0, b.z - SITE2.z0];
      assert.ok(nearestTrack2(u, v).d >= BARRIER2_OUT + 0.3, `${id} board ${i} in the barrier`);
      assert.ok(nearestTrack2(u, v).d < BARRIER2_OUT + 3, `${id} board ${i} too far off to read`);
      for (const o of bs.slice(i + 1)) assert.ok(Math.hypot(o.x - b.x, o.z - b.z) > 0.8, `${id}: two boards together`);
      for (const f of FLOODS2) assert.ok(Math.hypot(f.x - b.x, f.z - b.z) > FLOOD2.half, `${id} board ${i} in a mast`);
      // (a chevron board stands on the outside of its bend: the track turns away from it)
      if (b.kind === 'chevron') {
        let outside = false;
        for (let k = 0; k < cc.x.length; k++) if (Math.hypot(cc.x[k] - b.x, cc.z[k] - b.z) < BARRIER2_OUT + 3 && Math.abs(cc.k[k]) > 0.045 && Math.sign(cc.k[k]) === -b.side) outside = true;
        assert.ok(outside, `${id} chevron ${i} not on the outside of a bend`);
      }
    }
  }
});

test('the light show: the masts come on in order round the lap, flash together, end on; simply on under reduced motion', () => {
  for (const share of [0, 0.3, 0.9, 1]) {
    assert.equal(lightShow(1, share, false), 1);
    assert.equal(lightShow(0.4, share, true), 1);
    assert.equal(lightShow(-0.1, share, false), 0);
    assert.equal(lightShow(0.69, share, false), share <= 0.69 / 0.7 ? 1 : 0);
  }
  assert.equal(lightShow(0.2, 0.1, false), 1);
  assert.equal(lightShow(0.2, 0.6, false), 0);
  // (the flash: every mast the same)
  for (const t of [0.72, 0.8, 0.87, 0.95]) assert.equal(lightShow(t, 0.1, false), lightShow(t, 0.9, false));
  assert.ok(lightShow(0.72, 0.5, false) < 0.5 && lightShow(0.8, 0.5, false) === 1);
});

test("the venue's lamps: on level paving, off everything solid, the track and the pit lane", () => {
  assert.ok(LAMPS2.length >= 10, `only ${LAMPS2.length} lamps`);
  for (const [x, z] of LAMPS2) {
    const [u, v] = [x - SITE2.x0, z - SITE2.z0];
    assert.equal(kart2Ground(u, v), 0);
    assert.ok(nearestTrack2(u, v).d > BARRIER2_OUT + 0.5);
    assert.ok(pitDistance2(x, z) > PIT2_HALF + 0.5);
    for (const [x0, z0, x1, z1] of [...VENUE2_SOLIDS, ...SIDE2_SOLIDS]) assert.ok(x < x0 - 0.3 || x > x1 + 0.3 || z < z0 - 0.3 || z > z1 + 0.3, 'a lamp in something solid');
  }
});
