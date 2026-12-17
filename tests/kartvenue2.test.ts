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

test('4d, race control and safety: on its yard clear of the track and the pit lane, the buildings apart, under the Emporium', async () => {
  const { RC_YARD2, TOWER2, TOWER_BOARD2, MEDICAL2, MEDIC_CAR2, TRACTOR2, FLATBED2, FIRE2, PADDOCK2, FIXTURES2 } = await import('../src/scripts/city3d/kartvenue2');
  const { EMPORIUM_ROOF } = await import('../src/scripts/city3d/projects');
  const [W, H] = [SITE2.x1 - SITE2.x0, SITE2.z1 - SITE2.z0];
  assert.ok(RC_YARD2.u0 >= PADDOCK2.u1 && RC_YARD2.u1 <= W && RC_YARD2.v1 <= H);
  for (let u = RC_YARD2.u0; u <= RC_YARD2.u1; u += 1) {
    assert.ok(trackDistance(u, RC_YARD2.v0) > CLEAR2 + 0.5, `the yard in the run-off at u ${u}`);
    assert.ok(pitDistance(u, RC_YARD2.v0) > PIT2_HALF + 1, `the yard on the pit lane at u ${u}`);
    assert.equal(kart2Ground(u, RC_YARD2.v0), 0);
  }
  const things: [string, URect][] = [
    ['tower', TOWER2],
    ['medical', MEDICAL2],
    ['medical car', MEDIC_CAR2],
    ['tractor', TRACTOR2],
    ['flatbed', FLATBED2],
    ['fire point', FIRE2],
  ];
  for (const [i, [name, r]] of things.entries()) {
    assert.ok(inside(r, RC_YARD2), `${name} on the yard`);
    for (const [other, o] of things.slice(i + 1)) assert.ok(!overlap({ u0: r.u0 - 0.5, v0: r.v0 - 0.5, u1: r.u1 + 0.5, v1: r.v1 + 0.5 }, o), `${name} and ${other} too close`);
  }
  // The tower: by the start line (race control looks down the pit straight), its storeys adding up, under the Emporium's roof
  assert.ok(TOWER2.h < EMPORIUM_ROOF && TOWER2.h >= 3 * TOWER2.storey - 1e-9);
  assert.ok(Math.abs((TOWER2.u0 + TOWER2.u1) / 2 - 128) < 8, 'the tower by the line');
  assert.ok(TOWER_BOARD2.u0 > TOWER2.u0 && TOWER_BOARD2.u1 < TOWER2.u1 && TOWER_BOARD2.y1 < TOWER2.h - TOWER2.storey);
  assert.ok(MEDICAL2.door[0] > MEDICAL2.u0 && MEDICAL2.door[1] < MEDICAL2.u1 && MEDICAL2.door[1] - MEDICAL2.door[0] >= 1.5);
  assert.ok(FLATBED2.v0 > TRACTOR2.v1, 'the flatbed behind the tractor');
  assert.ok(FIXTURES2.includes(RC_YARD2) && FIXTURES2.includes(PADDOCK2));
});

test("4e, the visitors' side: the plaza, its buildings, the podium, the clubhouse and the grandstand on level ground clear of the track, apart; the fence with its gates", async () => {
  const V = await import('../src/scripts/city3d/kartvenue2');
  const { GATE2, WEST_BANK } = await import('../src/scripts/city3d/kartpark2');
  const { CATCH2, BARRIER2_OUT } = await import('../src/scripts/city3d/kartside2');
  const { EMPORIUM_ROOF } = await import('../src/scripts/city3d/projects');
  const [W, H] = [SITE2.x1 - SITE2.x0, SITE2.z1 - SITE2.z0];
  // The plaza: in the site, level, clear of the barriers all round its edge
  for (const r of V.PLAZA2) {
    assert.ok(r.u0 >= 0 && r.u1 <= W && r.v0 >= 0 && r.v1 <= H);
    for (let u = r.u0; u <= r.u1; u += 1)
      for (const v of [r.v0, r.v1]) {
        assert.ok(trackDistance(u, v) > BARRIER2_OUT + 0.5, `the plaza in the barriers at ${u}, ${v}`);
        assert.equal(kart2Ground(u, v), 0);
      }
    for (let v = r.v0; v <= r.v1; v += 1) for (const u of [r.u0, r.u1]) assert.ok(trackDistance(u, v) > BARRIER2_OUT + 0.5, `the plaza in the barriers at ${u}, ${v}`);
  }
  const onPlaza = (r: URect) => V.PLAZA2.some((p) => inside(r, p));
  const podium: URect = { u0: V.PODIUM2.steps[1].u0 - 0.6, v0: V.PODIUM2.back.v0, u1: V.PODIUM2.steps[2].u1 + 0.6, v1: V.PODIUM2.v1 };
  const things: [string, URect][] = [
    ['kiosk', V.KIOSK2],
    ['toilets', V.TOILETS2],
    ['café deck', V.CAFE_DECK2],
    ['podium', podium],
    ['clubhouse', V.CLUB2],
    ...V.SCREENS2.slice(1).map((sc, i): [string, URect] => [`screen ${i + 1}`, { u0: sc.u - 0.4, v0: sc.v - sc.w / 2, u1: sc.u + 0.4, v1: sc.v + sc.w / 2 }]),
  ];
  for (const [i, [name, r]] of things.entries()) {
    assert.ok(onPlaza(r), `${name} on the plaza`);
    for (const [other, o] of things.slice(i + 1)) assert.ok(!overlap(r, o), `${name} and ${other} overlap`);
  }
  assert.ok(inside(V.CAFE_BAR2, V.CAFE_DECK2));
  for (const [u, v] of V.CAFE_TABLES2) {
    assert.ok(inside({ u0: u - 1.1, v0: v - 1.1, u1: u + 1.1, v1: v + 1.1 }, V.CAFE_DECK2), 'a table on the deck');
    assert.ok(u - 1.1 > V.CAFE_BAR2.u1, 'a table clear of the bar');
  }
  // The gate: the fence's gap where kartpark2.ts puts the gate, the way from it across the plaza to the clubhouse's door kept clear
  assert.ok(Math.abs((V.GATE_GAP2[0] + V.GATE_GAP2[1]) / 2 - (GATE2.x - SITE2.x0)) < 1e-9 && V.GATE_GAP2[1] - V.GATE_GAP2[0] >= 2 * GATE2.half);
  for (const [, r] of things) assert.ok(r.u1 <= V.GATE_GAP2[0] - 1 || r.u0 >= V.GATE_GAP2[1] + 1 || r.v0 > 8, 'the gate kept clear');
  assert.ok(V.SERVICE_GAP2[0] === V.PADDOCK_LANE2.u0 && V.SERVICE_GAP2[1] === V.PADDOCK_LANE2.u1);
  // The fence: round the whole site but for the two gaps
  let len = 0;
  for (const [a, c, e, g] of V.FENCE_RUNS2) {
    assert.ok(a === e || c === g, 'a straight run');
    assert.ok([a, e].every((u) => u >= 0 && u <= W) && [c, g].every((v) => v >= 0 && v <= H));
    assert.ok((a === e && (a === 0 || a === W)) || (c === g && (c === 0 || c === H)), "on the site's edge");
    len += Math.hypot(e - a, g - c);
  }
  assert.ok(Math.abs(len - (2 * (W + H) - (V.GATE_GAP2[1] - V.GATE_GAP2[0]) - (V.SERVICE_GAP2[1] - V.SERVICE_GAP2[0]))) < 1e-6, 'the whole edge but the gaps');
  // The podium: three steps side by side, first highest in the middle, the backdrop behind them (north), facing the clubhouse
  const st = Object.fromEntries(V.PODIUM2.steps.map((s) => [s.place, s]));
  assert.ok(st[1].h > st[2].h && st[2].h > st[3].h && st[2].u1 === st[1].u0 && st[1].u1 === st[3].u0);
  assert.ok(V.PODIUM2.back.v1 <= V.PODIUM2.v0 && V.CLUB2.v0 > V.PODIUM2.v1 + 8, 'room in front of the podium for the ceremony');
  for (const s of V.STAGE2.steps) assert.ok(Math.abs(s.z - (SITE2.z0 + (V.PODIUM2.v0 + V.PODIUM2.v1) / 2)) < 1e-9 && s.x > SITE2.x0 && s.x < SITE2.x1);
  assert.ok(V.STAGE2.back.x1 > V.STAGE2.back.x0 && Math.abs(V.STAGE2.back.z - (SITE2.z0 + V.PODIUM2.back.v1)) < 1e-9);
  // The clubhouse: its door and the cabinet on its front, apart; where you stand at the door on open paving; under the Emporium
  const C = V.CLUB2;
  assert.ok(C.door[0] > C.u0 && C.cabinet[1] < C.u1 && C.door[1] < C.cabinet[0] && C.h < EMPORIUM_ROOF && C.floor < C.h);
  const door: [number, number] = [V.CLUB_DOOR2.x - SITE2.x0, V.CLUB_DOOR2.z - SITE2.z0];
  assert.ok(door[0] > C.door[0] && door[0] < C.door[1] && door[1] < C.v0 && door[1] > C.v0 - 2);
  const show: [number, number] = [V.SHOW_KART2.x - SITE2.x0, V.SHOW_KART2.z - SITE2.z0];
  assert.ok(onPlaza({ u0: show[0] - 1, v0: show[1] - 1, u1: show[0] + 1, v1: show[1] + 1 }) && Math.hypot(show[0] - door[0], show[1] - door[1]) > 2.5, 'the show kart on the plaza, off the door');
  for (const [name, r] of things) if (name !== 'clubhouse') assert.ok(!overlap(r, { u0: show[0] - 1, v0: show[1] - 1, u1: show[0] + 1, v1: show[1] + 1 }), `the show kart in the ${name}`);
  // The grandstand: behind the catch fencing on the riverside straight, level ground, its roof under the Emporium's
  const G = V.GRAND2;
  assert.ok(G.u0 >= 0 && G.u1 <= W && G.v0 > 0 && G.roof < EMPORIUM_ROOF);
  for (const [u, v] of corners(G)) assert.equal(kart2Ground(u, v), 0);
  const fence = CATCH2.flat().filter(([x]) => x - SITE2.x0 >= G.u0 - 1 && x - SITE2.x0 <= G.u1 + 1);
  assert.ok(fence.length >= 8, 'the catch fencing in front of the stand');
  for (const [, z] of fence) assert.ok(z - SITE2.z0 > G.v1 + 0.9, 'a walk between the stand and the fence');
  for (let k = 1; k < G.tiers; k++) assert.ok(V.tierAt2(k).y > V.tierAt2(k - 1).y && V.tierAt2(k).v < V.tierAt2(k - 1).v, 'the tiers rise to the north');
  assert.ok(V.tierAt2(G.tiers - 1).y + 1.9 < G.roof, 'headroom under the roof');
  // Its fans: in their seats, a third on phones
  const fans = V.standFans2(false);
  assert.ok(fans.length > 120 && V.standFans2(true).length < fans.length / 2 && V.standFans2(true).length > 20);
  assert.deepEqual(V.standFans2(false), fans, 'the same every time');
  for (const f of fans) assert.ok(f.x > SITE2.x0 + G.u0 && f.x < SITE2.x0 + G.u1 && f.z > SITE2.z0 + G.v0 && f.z < SITE2.z0 + G.v1 && f.y > 0.8);
  // The screens: the first in the infield facing the stand, on level ground clear of the track; legs inside its width
  for (const sc of V.SCREENS2) {
    for (const [u, v] of V.screenLegs2(sc)) {
      assert.ok(trackDistance(u, v) > BARRIER2_OUT + 0.6, 'a screen leg by the track');
      assert.equal(kart2Ground(u, v), 0);
    }
    assert.ok(sc.base + sc.h < EMPORIUM_ROOF);
  }
  assert.ok(V.SCREENS2[0].face === 'n' && V.SCREENS2[0].u > G.u0 && V.SCREENS2[0].u < G.u1);
  // The flags: on the gate's path outside and along the plaza's front, none in the gap
  for (const [u, v] of V.FLAGS2) assert.ok(u < V.GATE_GAP2[0] || u > V.GATE_GAP2[1], 'a flag in the gateway');
  // The people: on the venue's land, on the ground they stand on, half kept on phones, none on the track or in a building
  const people = V.KART2_PEOPLE;
  assert.ok(people.length >= 40 && people.filter((p) => !p.trim).length >= people.length / 2 - 1);
  for (const act of ['look', 'chat', 'sit', 'eat'] as const) assert.ok(people.some((p) => p.act === act), `nobody to ${act}`);
  for (const p of people) {
    const [u, v] = [p.x - SITE2.x0, p.z - SITE2.z0];
    assert.ok(u > 0 && u < W && v > 0 && v < H);
    assert.ok(trackDistance(u, v) > BARRIER2_OUT + 0.4, `someone by the track at ${u}, ${v}`);
    for (const r of [V.KIOSK2, V.TOILETS2, V.CAFE_BAR2, V.CLUB2, podium]) assert.ok(!(u > r.u0 && u < r.u1 && v > r.v0 && v < r.v1), `someone in a building at ${u}, ${v}`);
    if (p.act !== 'sit') assert.ok(Math.abs(p.y - kart2Ground(u, v)) < 0.1, 'on the ground');
  }
  assert.ok(people.some((p) => p.x - SITE2.x0 < WEST_BANK.u1 && p.y > 0.3), 'someone up on the west bank');
  // The solids hold the fence, the buildings and the stand; everything built is kept off by the trackside furniture
  assert.ok(V.VENUE2_SOLIDS.length >= 120);
  for (const r of [...V.PLAZA2, V.GRAND2]) assert.ok(V.FIXTURES2.includes(r as URect));
});
