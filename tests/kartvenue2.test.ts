// Riverside Raceway's venue (kartvenue2.ts; docs/kart-harbour-plan.md Phase 4): 4a, the workshops and the tyre store
// on their apron, clear of the track, its barriers, the pit lane and the hire garage's land; what's inside each inside
// it; the stacks of tyres on open ground; the solids round them all.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { APRON2, BENCHES2, COUNTER2, ENGINE_RACK2, FITTER2, HIRE2_LAND, PARTS_SHELF2, RACKS2, STACKS2, STANDS2, TYRE2, TYRESTORE2, VENUE2_SOLIDS, WALL, WORKSHOP2, type URect } from '../src/scripts/city3d/kartvenue2';
import { CIRCUIT2, CLEAR2, PIT2_HALF, PIT2_LANE, SITE2 } from '../src/scripts/city3d/kartcircuit2';
import { kart2Ground } from '../src/scripts/city3d/kartpark2';

const trackDistance = (u: number, v: number) => {
  let best = Infinity;
  for (let i = 0; i < CIRCUIT2.u.length; i++) best = Math.min(best, Math.hypot(CIRCUIT2.u[i] - u, CIRCUIT2.v[i] - v));
  return best;
};
const pitDistance = (u: number, v: number) => {
  let best = Infinity;
  for (let k = 0; k < PIT2_LANE.u.length; k++) best = Math.min(best, Math.hypot(PIT2_LANE.u[k] - u, PIT2_LANE.v[k] - v));
  return best;
};
const corners = (r: URect): [number, number][] => [
  [r.u0, r.v0],
  [r.u1, r.v0],
  [r.u0, r.v1],
  [r.u1, r.v1],
  [(r.u0 + r.u1) / 2, r.v0],
];
const inside = (r: URect, o: URect) => r.u0 >= o.u0 - 1e-9 && r.u1 <= o.u1 + 1e-9 && r.v0 >= o.v0 - 1e-9 && r.v1 <= o.v1 + 1e-9;
const overlap = (a: URect, b: URect) => a.u0 < b.u1 && b.u0 < a.u1 && a.v0 < b.v1 && b.v0 < a.v1;

test('the sheds stand on the apron, in the site, on level ground, clear of the track and its barriers, apart', () => {
  const W = SITE2.x1 - SITE2.x0;
  const H = SITE2.z1 - SITE2.z0;
  assert.ok(APRON2.u0 >= 0 && APRON2.u1 <= W && APRON2.v0 >= 0 && APRON2.v1 <= H);
  for (const s of [WORKSHOP2, TYRESTORE2]) {
    assert.ok(inside(s, APRON2), 'on the apron');
    for (const [u, v] of corners(s)) {
      assert.ok(trackDistance(u, v) > CLEAR2 + 3, `a shed by the track at ${u}, ${v}`);
      assert.equal(kart2Ground(u, v), 0, 'on level ground');
    }
  }
  assert.ok(!overlap(WORKSHOP2, TYRESTORE2));
  assert.ok(!overlap(WORKSHOP2, HIRE2_LAND) && !overlap(TYRESTORE2, HIRE2_LAND), "the hire garage's land kept");
  // (the apron from past the barriers: its north edge clear of the run-off)
  for (let u = APRON2.u0; u <= APRON2.u1; u += 1) assert.ok(trackDistance(u, APRON2.v0) > CLEAR2 + 0.5, `the apron in the run-off at u ${u}`);
});

test("what's in the sheds is inside them, off their walls, and leaves the bays' fronts open", () => {
  const inner = (s: URect): URect => ({ u0: s.u0 + WALL - 1e-6, v0: s.v0, u1: s.u1 - WALL + 1e-6, v1: s.v1 - WALL + 1e-6 });
  for (const r of [...BENCHES2, ENGINE_RACK2, COUNTER2, PARTS_SHELF2]) assert.ok(inside(r, inner(WORKSHOP2)), 'in the tuning shed');
  for (const s of STANDS2) assert.ok(inside({ u0: s.u - 0.75, v0: s.v - 0.75, u1: s.u + 0.75, v1: s.v + 0.75 }, inner(WORKSHOP2)), 'a kart in the shed');
  for (const r of RACKS2) assert.ok(inside(r, inner(TYRESTORE2)), 'a rack in the store');
  assert.ok(inside({ u0: FITTER2.u - 0.5, v0: FITTER2.v - 0.5, u1: FITTER2.u + 0.5, v1: FITTER2.v + 0.5 }, inner(TYRESTORE2)));
  // (a clear way in: nothing within 2.5 of the fronts)
  for (const r of [...BENCHES2, ENGINE_RACK2, COUNTER2, PARTS_SHELF2]) assert.ok(r.v0 > WORKSHOP2.v0 + 2.5);
  for (const s of STANDS2) assert.ok(s.v - 0.75 > WORKSHOP2.v0 + 2.5);
  for (const r of RACKS2) assert.ok(r.v0 >= TYRESTORE2.v0 + 2.5);
});

test('the stacks of tyres: on open ground, off the sheds, the track, the pit lane, and each other', () => {
  assert.ok(STACKS2.length >= 15);
  for (const [i, s] of STACKS2.entries()) {
    assert.ok(s.n >= 2 && s.n <= 6);
    const foot: URect = { u0: s.u - TYRE2.r, v0: s.v - TYRE2.r, u1: s.u + TYRE2.r, v1: s.v + TYRE2.r };
    assert.ok(!overlap(foot, WORKSHOP2) && !overlap(foot, TYRESTORE2), `stack ${i} in a shed`);
    assert.ok(trackDistance(s.u, s.v) > CLEAR2 + 1, `stack ${i} by the track`);
    assert.ok(pitDistance(s.u, s.v) > PIT2_HALF + TYRE2.r + 0.2, `stack ${i} on the pit lane`);
    assert.equal(kart2Ground(s.u, s.v), 0);
    for (const t of STACKS2.slice(i + 1)) assert.ok(Math.hypot(t.u - s.u, t.v - s.v) >= TYRE2.r * 2, `stacks ${i} overlap`);
  }
});

test('the solids: every shed wall, fitting and stack, in the site, none on the track', () => {
  assert.ok(VENUE2_SOLIDS.length > 40);
  for (const [x0, z0, x1, z1, top] of VENUE2_SOLIDS) {
    assert.ok(x1 > x0 && z1 > z0 && top > 0);
    assert.ok(x0 >= SITE2.x0 && x1 <= SITE2.x1 && z0 >= SITE2.z0 && z1 <= SITE2.z1);
    assert.ok(trackDistance((x0 + x1) / 2 - SITE2.x0, (z0 + z1) / 2 - SITE2.z0) > CLEAR2);
  }
});

test("4b, the hire-kart garage: on its land, the karts under the canopy clear of its posts, the cabin's things inside it, its doorway clear", async () => {
  const { BRIEF_BENCHES2, CABIN2, CANOPY_POSTS2, DESK2, HELMET_RACK2, HIRE_CANOPY2, HIRE_KARTS2, SCREEN2 } = await import('../src/scripts/city3d/kartvenue2');
  const canopy: URect = HIRE_CANOPY2;
  const cab: URect = CABIN2;
  for (const r of [canopy, cab, HELMET_RACK2]) {
    assert.ok(inside(r, HIRE2_LAND), 'on its land');
    for (const [u, v] of corners(r)) assert.ok(trackDistance(u, v) > CLEAR2 + 3);
    assert.ok(!overlap(r, TYRESTORE2) && !overlap(r, WORKSHOP2));
  }
  assert.ok(!overlap(canopy, cab), 'the canopy and the cabin apart');
  assert.equal(HIRE_KARTS2.length, 8);
  for (const [i, k] of HIRE_KARTS2.entries()) {
    const foot: URect = { u0: k.u - 0.45, v0: k.v - 0.75, u1: k.u + 0.45, v1: k.v + 0.75 };
    assert.ok(inside(foot, canopy), `kart ${i} under the canopy`);
    for (const [u, v] of CANOPY_POSTS2) assert.ok(!overlap(foot, { u0: u - 0.12, v0: v - 0.12, u1: u + 0.12, v1: v + 0.12 }), `kart ${i} on a post`);
    for (const o of HIRE_KARTS2.slice(i + 1)) assert.ok(!overlap(foot, { u0: o.u - 0.45, v0: o.v - 0.75, u1: o.u + 0.45, v1: o.v + 0.75 }), 'karts apart');
  }
  const inner: URect = { u0: cab.u0 + WALL, v0: cab.v0 + WALL, u1: cab.u1 - WALL, v1: cab.v1 - WALL };
  for (const r of [DESK2, ...BRIEF_BENCHES2]) {
    assert.ok(inside(r, inner), 'inside the cabin');
    assert.ok(r.u1 <= CABIN2.door[0] - 0.5 || r.u0 >= CABIN2.door[1] + 0.5 || r.v0 > cab.v0 + 1.5, 'the doorway kept clear');
  }
  assert.ok(SCREEN2.v0 > inner.v0 && SCREEN2.v1 < inner.v1 && SCREEN2.u <= inner.u1);
  assert.ok(CABIN2.door[1] - CABIN2.door[0] >= 1.5, 'a doorway to walk through');
  assert.ok(HELMET_RACK2.u1 <= CABIN2.door[0], 'the helmet rack beside the doorway, not in it');
  // (a kart, a post and the cabin's walls among the solids)
  assert.ok(VENUE2_SOLIDS.length >= 50 + CANOPY_POSTS2.length + HIRE_KARTS2.length);
});

test("4c, the paddock: on its hardstanding clear of the track and the pit lane, everything in it apart, the lane in kept clear", async () => {
  const { PADDOCK2, PADDOCK_LANE2, TRANSPORTERS2, TRUCK2, VANS2, WASH2, WASHER2, WASH_KART2, SCRUT2, SCRUT_TABLE2, SCRUT_DESK2, WEIGH2, WEIGH_POST2, TEAMS2, APRON2, awningPosts, scrutPosts } = await import('../src/scripts/city3d/kartvenue2');
  const { SERVICE2 } = await import('../src/scripts/city3d/kartpark2');
  const H = SITE2.z1 - SITE2.z0;
  assert.ok(PADDOCK2.v1 <= H && PADDOCK2.u0 >= APRON2.u1, 'in the site, east of the apron');
  for (let u = PADDOCK2.u0; u <= PADDOCK2.u1; u += 1) {
    assert.ok(trackDistance(u, PADDOCK2.v0) > CLEAR2 + 0.5, `the hardstanding in the run-off at u ${u}`);
    assert.ok(pitDistance(u, PADDOCK2.v0) > PIT2_HALF + 1, `the hardstanding on the pit lane at u ${u}`);
    assert.equal(kart2Ground(u, PADDOCK2.v0), 0);
  }
  // (the service road's end meets the lane in)
  const end = SERVICE2[SERVICE2.length - 1];
  assert.ok(end[0] - SITE2.x0 > PADDOCK_LANE2.u0 && end[0] - SITE2.x0 < PADDOCK_LANE2.u1 && Math.abs(end[1] - SITE2.z1) < 0.01, "the lane at the service road's end");
  // Everything that stands in the paddock: in it, apart, off the lane
  const things: [string, URect][] = [
    ...TRANSPORTERS2.flatMap((t, i): [string, URect][] => [
      [`truck ${i}`, t.body],
      [`awning ${i}`, t.awning],
    ]),
    ...VANS2.flatMap((v, i): [string, URect][] => [
      [`van ${i}`, v.van],
      [`trailer ${i}`, v.trailer],
    ]),
    ['wash', WASH2],
    ['scrutineering', SCRUT2],
    ['weighbridge', WEIGH2],
    ['weigh post', { u0: WEIGH_POST2[0] - 0.12, v0: WEIGH_POST2[1] - 0.12, u1: WEIGH_POST2[0] + 0.12, v1: WEIGH_POST2[1] + 0.12 }],
  ];
  for (const [i, [name, r]] of things.entries()) {
    assert.ok(inside(r, PADDOCK2), `${name} on the hardstanding`);
    assert.ok(!overlap(r, PADDOCK_LANE2), `${name} in the lane`);
    for (const [other, o] of things.slice(i + 1)) {
      // (an awning touches its own transporter's side)
      if (name.startsWith('truck') && other === name.replace('truck', 'awning')) continue;
      assert.ok(!overlap(r, o), `${name} and ${other} overlap`);
    }
  }
  assert.equal(TRANSPORTERS2.length, 3);
  for (const t of TRANSPORTERS2) {
    assert.ok(Math.abs(t.body.u1 - t.body.u0 - TRUCK2.len) < 1e-9 && Math.abs(t.awning.v1 - t.body.v0) < 1e-9, 'the awning off its side');
    assert.ok(t.team < TEAMS2.length);
    for (const [u, v] of t.karts) assert.ok(inside({ u0: u - 0.6, v0: v - 0.75, u1: u + 0.6, v1: v + 0.75 }, t.awning), 'a kart under its awning');
    assert.ok(inside(t.chest, t.awning) && t.karts.every(([u, v]) => !overlap(t.chest, { u0: u - 0.6, v0: v - 0.75, u1: u + 0.6, v1: v + 0.75 })));
    assert.ok(t.karts.every(([u, v]) => Math.hypot(u - t.tyres[0], v - t.tyres[1]) > 1.2));
    for (const [u, v] of awningPosts(t.awning)) assert.ok(inside({ u0: u - 0.1, v0: v - 0.1, u1: u + 0.1, v1: v + 0.1 }, t.awning));
  }
  for (const v of VANS2) assert.ok(v.trailer.v0 > v.van.v1 && v.trailer.u0 >= v.van.u0 && v.trailer.u1 <= v.van.u1, 'a trailer behind its van');
  // The wash's kart and washer in the bay; the bay's table and desk under its canopy, off its posts
  assert.ok(inside({ u0: WASH_KART2[0] - 0.6, v0: WASH_KART2[1] - 0.6, u1: WASH_KART2[0] + 0.6, v1: WASH_KART2[1] + 0.6 }, WASH2) && inside(WASHER2, WASH2));
  for (const r of [SCRUT_TABLE2, SCRUT_DESK2]) {
    assert.ok(inside(r, SCRUT2));
    for (const [u, v] of scrutPosts()) assert.ok(!overlap(r, { u0: u - 0.3, v0: v - 0.3, u1: u + 0.3, v1: v + 0.3 }));
  }
  assert.ok(!overlap(SCRUT_TABLE2, SCRUT_DESK2));
  // (by the pit entry: the bay nearer the pit lane's west end than its east)
  assert.ok(Math.abs((SCRUT2.u0 + SCRUT2.u1) / 2 - 108) < Math.abs((SCRUT2.u0 + SCRUT2.u1) / 2 - 146));
  assert.ok(VENUE2_SOLIDS.length >= 100);
});
