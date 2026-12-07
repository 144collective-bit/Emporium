// The village's corner shops done up (shopdress.ts; docs/shops-plan.md, the owner's ask): every shop dressed, its frame
// the lot's own; each front at a person's height under the raised fascia, the awning's edge over heads; the window and
// door on the front and apart; the bin, fruit and papers under the window, apart, off the door's way in, a way past
// along the pavement where there's no apron; the ice-cream board out of the way in; the bike down a side wall clear of
// every building, fence and wall; the solids apart from each other and the rest; the people on the land, out of every
// solid, open seven till nine, the browsers facing the fruit, the chatters each other; the walkers up to the door, in
// a while, out and off, the way they face, never through a solid; phones half, no walkers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CORNER, CORNER_SHOPS, COUNCIL_SOLIDS, SHOP_PATHS, lotRing } from '../src/scripts/city3d/council';
import { plotSolids } from '../src/scripts/city3d/villageplots';
import { FRONT_SOLIDS } from '../src/scripts/city3d/semidress';
import { inside } from '../src/scripts/city3d/streetfaces';
import {
  AWAY,
  AWNING,
  BIKE,
  BIN,
  BOARD,
  DOOR_W,
  FRONT,
  INSIDE,
  RACK,
  SHOP_DRESS,
  SHOP_DRESS_SOLIDS,
  SHOP_IDLE,
  SHOP_MOVERS,
  STAND,
  alongWalk,
  footY,
  heading,
  legsOf,
  local,
  world,
} from '../src/scripts/city3d/shopdress';
import { moment } from '../src/scripts/city3d/parklife';
import type { Pt } from '../src/scripts/city3d/south';

type R = readonly number[];
const near = (a: number, b: number, e = 1e-6) => Math.abs(a - b) < e;
const inBox = (b: R, [x, z]: Pt, m = 0) => x > b[0] - m && x < b[2] + m && z > b[1] - m && z < b[3] + m;
const apart = (a: [number, number], b: [number, number], gap: number) => a[1] + gap <= b[0] || b[1] + gap <= a[0];
/** The buildings, fences and walls round the shops, less each shop's own building */
const OTHERS = [...COUNCIL_SOLIDS, ...plotSolids(), ...FRONT_SOLIDS];
const ownOf = (i: number) => {
  const ring = lotRing(CORNER_SHOPS[i], 0.05, CORNER.depth + 0.05, 0.05);
  return (b: R) => inside(ring, [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]);
};
const SOLID = [...OTHERS, ...SHOP_DRESS_SOLIDS];

test('every shop dressed, its frame the lot\'s own', () => {
  assert.ok(CORNER_SHOPS.length > 0, 'no corner shops in this world');
  assert.equal(SHOP_DRESS.length, CORNER_SHOPS.length);
  for (const d of SHOP_DRESS) {
    const s = d.shop;
    const [x0, z0] = world(s, 0, 0);
    assert.ok(near(x0, s.at[0]) && near(z0, s.at[1]));
    const [x1, z1] = world(s, 0, 1);
    assert.ok(near(x1 - x0, s.face[0]) && near(z1 - z0, s.face[1]), 'z not out of the front');
    const [lx, lz] = local(s, world(s, 1.5, -2));
    assert.ok(near(lx, 1.5) && near(lz, -2));
    assert.ok(near(heading(s, 0), Math.atan2(s.face[0], s.face[1])));
  }
  // (the shops off the road are the ones with a path)
  assert.equal(SHOP_DRESS.filter((d) => d.apron).length, SHOP_PATHS.length);
});

test("the front at a person's height under the fascia, the awning's edge over heads", () => {
  assert.ok(FRONT.riser < FRONT.glass && FRONT.glass <= FRONT.door && FRONT.door < FRONT.fascia[0] && FRONT.fascia[1] < FRONT.height - 0.15);
  assert.ok(FRONT.glass > 1.8 && FRONT.door > 1.85, 'a window or door under head height');
  // (its valance 0.09 deep under its edge: shopdress3d.ts)
  assert.ok(AWNING.y < FRONT.fascia[0] && AWNING.y - AWNING.drop - 0.08 > 1.7, "the awning's edge at head height");
  for (const d of SHOP_DRESS) {
    const door: [number, number] = [d.door - DOOR_W / 2, d.door + DOOR_W / 2];
    assert.ok(door[0] > -d.half + 0.1 && door[1] < d.half - 0.1, 'the door off the front');
    assert.ok(d.window[0] >= -d.half + 0.2 && d.window[1] <= d.half - 0.2, 'the window off the front');
    assert.ok(apart(d.window, door, 0.05), 'the window over the door');
    assert.ok(d.window[1] - d.window[0] > 2.5, 'a small window');
    if (!d.apron) assert.ok(AWNING.out < d.room, 'the awning out over the road');
  }
});

test("under the window: the bin, the fruit and the papers, apart, off the door's way in, a way past", () => {
  for (const d of SHOP_DRESS) {
    const pieces: [Pt, number, number][] = [
      [d.bin, BIN.r, BIN.r],
      [d.stand, STAND.w / 2, STAND.d / 2],
      [d.rack, RACK.w / 2, RACK.d / 2],
    ];
    const spans = pieces.map(([[x], hw]): [number, number] => [x - hw, x + hw]);
    for (const sp of spans) assert.ok(sp[0] >= d.window[0] - 0.15 && sp[1] <= d.window[1] + 0.15, `a piece out from under the window at ${sp}`);
    for (let i = 0; i < spans.length; i++) for (let j = i + 1; j < spans.length; j++) assert.ok(apart(spans[i], spans[j], 0.1), `pieces ${i} and ${j} touching`);
    const lane: [number, number] = [d.door - DOOR_W / 2 - 0.15, d.door + DOOR_W / 2 + 0.15];
    for (const sp of spans) assert.ok(apart(sp, lane, 0), "a piece in the door's way in");
    for (const [[, z], , hd] of pieces) {
      assert.ok(z - hd > 0, 'a piece in the wall');
      if (!d.apron) assert.ok(d.room - (z + hd) >= 0.6, `no way past along the pavement at ${d.shop.id}`);
    }
  }
});

test('the ice-cream board out of the way in; the bike down a side wall, clear of everything', () => {
  for (const [i, d] of SHOP_DRESS.entries()) {
    const [bx, bz] = d.board;
    assert.ok(apart([bx - BOARD.w / 2, bx + BOARD.w / 2], [d.door - DOOR_W / 2 - 0.15, d.door + DOOR_W / 2 + 0.15], 0) || bz - BOARD.d / 2 > 1.2, 'the board in the way in');
    if (d.apron) assert.ok(bz + BOARD.d / 2 < 2.4, 'the board off the apron');
    else assert.ok(d.room - (bz + BOARD.d / 2) >= 0.6 && Math.abs(bx) > d.half, 'the board in the way past');
    // The bike: along the side wall, behind the front
    const [[x, f], [x2, r]] = d.bike;
    assert.equal(x, x2);
    assert.ok(Math.abs(x) > d.half + 0.1 && Math.abs(x) < d.half + 0.4, 'the bike off its wall');
    assert.ok(near(f - r, BIKE.len) && f - 0.31 < 0.05, 'the bike out in front');
    const own = ownOf(i);
    for (let z = f + 0.25; z >= r - 0.31; z -= 0.1)
      for (const o of [-0.12, 0, 0.12]) {
        const p = world(d.shop, x + o, z);
        for (const b of OTHERS) assert.ok(own(b) || !inBox(b, p), `the bike at ${d.shop.id} in a building, fence or wall at ${z.toFixed(2)}`);
      }
  }
});

test("the solids apart from each other and from the rest", () => {
  const ctr = (b: R): Pt => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
  for (const [i, s] of SHOP_DRESS_SOLIDS.entries()) {
    assert.ok(s[4] > 0.5 && s[4] < 1.5);
    for (const [j, t] of SHOP_DRESS_SOLIDS.entries()) if (i !== j) assert.ok(!inBox(t, ctr(s)), `solids ${i} and ${j} one in the other`);
    // (each shop's five, clear of all but its own building: square to the world, a turned shop's boxes bulge past its walls)
    const own = ownOf(Math.floor(i / 5));
    for (const b of OTHERS) assert.ok(own(b) || !inBox(b, ctr(s)), `solid ${i} inside a building, fence or wall`);
  }
});

test('the people on the land, out of every solid, open seven till nine, facing what they came for', () => {
  assert.ok(SHOP_IDLE.length >= SHOP_DRESS.length);
  for (const p of SHOP_IDLE) {
    for (const b of SOLID) assert.ok(!inBox(b, [p.x, p.z], 0.12), `someone in a solid at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
    assert.ok(near(p.y!, footY([p.x, p.z])), 'someone off the land');
    assert.ok(p.when?.(7) && p.when(20) && !p.when(6) && !p.when(22), 'someone there out of hours');
  }
  for (const d of SHOP_DRESS) {
    const mine = SHOP_IDLE.filter((p) => {
      const [x, z] = local(d.shop, [p.x, p.z]);
      return Math.abs(x) < d.half + 1 && z > 0 && z < 3;
    });
    const browser = mine.find((p) => p.act === 'look');
    assert.ok(browser && near(browser.ry, heading(d.shop, Math.PI)), `nobody at ${d.shop.id}'s fruit`);
    assert.ok(Math.abs(local(d.shop, [browser.x, browser.z])[0] - d.stand[0]) < 0.05);
    const chat = mine.filter((p) => p.act === 'chat');
    assert.equal(chat.length, d.apron ? 2 : 0);
    if (chat.length) {
      const [a, b] = chat;
      const to = Math.atan2(b.x - a.x, b.z - a.z);
      assert.ok(Math.abs(Math.atan2(Math.sin(a.ry - to), Math.cos(a.ry - to))) < 0.05, 'the chatters not facing');
    }
  }
});

test('the walkers come up to the door, go in a while, come out and off, never through a solid', () => {
  assert.equal(SHOP_MOVERS.length, SHOP_DRESS.length);
  for (const [i, w] of SHOP_MOVERS.entries()) {
    const d = SHOP_DRESS[i];
    assert.ok(w.trim, 'phones keep a walker');
    const end = d.walk.at(-1)!;
    assert.ok(Math.abs(end[0] - d.door) < 0.05 && end[1] > 0.2 && end[1] < 0.5, 'the walk not to the door');
    const start = d.walk[0];
    assert.ok(Math.hypot(start[0] - end[0], start[1] - end[1]) > 3, 'a short walk');
    for (const [k, l] of legsOf(d.walk).legs.entries()) assert.ok(l > 0.05, `a walk's leg ${k} of nothing`);
    const m = moment();
    let away = 0;
    let walked = 0;
    for (let t = 0; t < 240; t += 0.25) {
      w.at(t, m);
      if (m.x === AWAY) {
        away++;
        continue;
      }
      const p: Pt = [m.x, m.z];
      for (const b of SOLID) assert.ok(!inBox(b, p, 0.08), `${d.shop.id}'s walker in a solid at ${t}`);
      assert.ok(near(m.y, footY(p)), 'the walker off the land');
      if (m.clip === 'walk') {
        walked++;
        const before = { ...m };
        w.at(t + 0.05, m);
        if (m.clip === 'walk' && m.x !== AWAY) {
          const step = Math.atan2(m.x - before.x, m.z - before.z);
          const off = (ry: number) => Math.abs(Math.atan2(Math.sin(step - ry), Math.cos(step - ry)));
          assert.ok(Math.min(off(before.ry), off(m.ry)) < 0.05 || off(before.ry) + off(m.ry) < Math.abs(Math.atan2(Math.sin(m.ry - before.ry), Math.cos(m.ry - before.ry))) + 0.05, `${d.shop.id}'s walker walking sideways at ${t}`);
        }
      }
    }
    assert.ok(away >= (INSIDE / 0.25) * 0.8, `${d.shop.id}'s walker never goes in`);
    assert.ok(walked > 40, `${d.shop.id}'s walker hardly walks`);
    // (along the way, a point every 0.2 clear of the shop itself)
    const { len } = legsOf(d.walk);
    for (let s = 0; s <= len; s += 0.2) {
      const { p } = alongWalk(d.walk, s);
      assert.ok(!(p[1] < 0 && Math.abs(p[0]) < d.half + 0.2), `${d.shop.id}'s walk through the shop`);
    }
  }
});
