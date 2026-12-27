// Tallow Row, under Lot 9 (tallowrow.ts, docs/lot9-story-plan.md Phase 2): its bend, its way in and out, what's solid
import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../src/scripts/city3d/golfbake';
import { createGroundHeight, UNDER } from '../src/scripts/city3d/groundheight';
import { BUILT_PASSAGES } from '../src/scripts/city3d/southline';
import { inLot9, LOT9_PASSAGE, PARK } from '../src/scripts/city3d/lot9';
import { CARAVAN, DOOR_AT, wayDown } from '../src/scripts/city3d/lot9story';
import { ambienceAt } from '../src/scripts/city3d/ambience';
import { passageZone } from '../src/scripts/city3d/underground';
import { alongRow, ALL_LIT, arrival, COBBLES, CROWN, DECK, doorAndWindow, FOLK, FOLK_R, folkYaw, FRONTS, headingAt, HOOK, inRow, LAMP_AT, LAMP_H, LAMP_U, LAMPS, LAST, LIT, nodAt, NOD_T, NOTICE, OUT, ROW_HALF, ROW_LEN, ROW_PASSAGES, ROW_SIGNS, ROW_SOLIDS, ROW_Y, SIZE, SPRING, spot, THINGS, UP_AT, WALL, yawAt } from '../src/scripts/city3d/tallowrow';

const R = 0.17;
const groundAt = createGroundHeight({ leavesOpen: () => true });
const near = (a: number, b: number, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} not ${b}`);
/** Dug once for the file, as its chunk does it once */
const before = { zone: UNDER.inZone(...spot(30)), y: UNDER.y(...spot(30), ROW_Y) };
UNDER.dig(ROW_PASSAGES, ROW_SOLIDS);
UNDER.dig([DECK]);

test('nothing of it is there till its own chunk digs it', () => {
  assert.ok(!before.zone && before.y === null);
  assert.ok(UNDER.inZone(...spot(30)));
});

test('along it and across it, there and back', () => {
  for (let s = 0; s <= ROW_LEN; s += 3.7)
    for (const u of [-2, 0, 1.3]) {
      const q = alongRow(...spot(s, u));
      near(q.s, s, 1e-6);
      near(q.u, u, 1e-6);
      assert.ok(inRow(spot(s, u)[0], ROW_Y + 1, spot(s, u)[1]));
      assert.ok(!inRow(spot(s, u)[0], 0.5, spot(s, u)[1]), 'not up in Lot 9');
    }
});

test('it bends gently, away out of sight of the stairs', () => {
  for (let s = 0; s < ROW_LEN; s += 1) assert.ok(Math.abs(headingAt(s + 1) - headingAt(s)) < 0.02);
  // (the straight line from the stairs to the arch goes through the fronts)
  const [ax, az] = spot(1);
  const [bx, bz] = spot(ROW_LEN - 1);
  let worst = 0;
  for (let k = 0; k <= 1; k += 0.05) worst = Math.max(worst, Math.abs(alongRow(ax + (bx - ax) * k, az + (bz - az) * k).u));
  assert.ok(worst > WALL, `${worst}`);
});

test("under Lot 9's land, deep under its ground, clear of its tunnel and the tube", () => {
  assert.ok(ROW_Y + CROWN < -1.5);
  for (let s = -5; s <= ROW_LEN + 1; s += 1) for (const u of [-WALL, WALL]) assert.ok(inLot9(...spot(s, u)), `${s}`);
  const z = ROW_PASSAGES.map(passageZone);
  for (const p of [LOT9_PASSAGE, ...BUILT_PASSAGES]) {
    const q = passageZone(p);
    for (const r of z) assert.ok(r[0] > q[2] + 10 || r[2] < q[0] - 10 || r[1] > q[3] + 10 || r[3] < q[1] - 10, p.id);
  }
  assert.ok(ROW_LEN < PARK[2] - PARK[0]);
});

test('walked from the stairs to the arch, down the middle and by the fronts', () => {
  for (const u of [0, 1, -1])
    for (let s = 0.4; s < ROW_LEN - 0.3; s += 0.1) {
      const [x, z] = spot(s, u);
      assert.ok(!UNDER.wall(x, z, ROW_Y, R), `stopped at ${s.toFixed(1)}, ${u}`);
      near(groundAt(x, z, ROW_Y), ROW_Y);
    }
  // (its walls and its ends stop him)
  for (const [s, u] of [[20, ROW_HALF + 0.1], [20, -ROW_HALF - 0.1], [-0.1, 0], [ROW_LEN + 0.1, 0]]) assert.ok(UNDER.wall(...spot(s, u), ROW_Y, R), `${s},${u}`);
  // (up in Lot 9 the ground over it is the ground, nothing in the way)
  for (let s = 0; s <= ROW_LEN; s += 2) {
    const [x, z] = spot(s);
    assert.ok(groundAt(x, z, 0) > -0.2);
    assert.ok(!UNDER.wall(x, z, 0.03, R));
  }
});

test('the camera has room behind him, under the vault', () => {
  const [x, z] = spot(20);
  const h = headingAt(20);
  assert.ok(UNDER.room(x, ROW_Y + 0.8, z, -Math.cos(h), 0.1, -Math.sin(h), 2.4) > 2.3);
  assert.ok(UNDER.room(x, ROW_Y + 0.8, z, -Math.sin(h), 0, Math.cos(h), 5) < WALL);
});

test('down at the stairs looking along it; out on the caravan’s step, his back to the door', () => {
  const a = arrival();
  near(groundAt(a.x, a.z, a.y), ROW_Y);
  assert.ok(!UNDER.wall(a.x, a.z, ROW_Y, R));
  assert.ok(Math.hypot(a.x - UP_AT[0], a.z - UP_AT[1]) < 1, 'the way up in reach');
  const [fx, fz] = [-Math.sin(a.yaw), -Math.cos(a.yaw)];
  const ahead = alongRow(a.x + fx, a.z + fz);
  assert.ok(ahead.s > 1.5 && Math.abs(ahead.u) < 0.1);
  near(Math.sin(yawAt(9, true)), -Math.sin(yawAt(9)));
  near(groundAt(OUT.x, OUT.z, OUT.y), CARAVAN.porchY, 0.05);
  assert.ok(OUT.x > CARAVAN.door[0] && Math.hypot(OUT.x - DOOR_AT[0], OUT.z - DOOR_AT[1]) < 1, 'and the way down');
  // (up onto the caravan's deck from the ground, and off it)
  const [x0, z0, x1, z1] = CARAVAN.porch;
  near(groundAt(x1 - 0.1, (z0 + z1) / 2, 0.035), CARAVAN.porchY);
  near(groundAt(x1 + 0.1, (z0 + z1) / 2, CARAVAN.porchY), 0.035);
  for (let x = x0 + 0.2; x < x1 + 1; x += 0.1) assert.ok(!UNDER.wall(x, OUT.z, 0.035, R) && !UNDER.wall(x, OUT.z, CARAVAN.porchY, R));
});

test('the lamps: one side then the other, all lit but the last', () => {
  assert.ok(LAMPS.every((l, i) => !i || (l.side !== LAMPS[i - 1].side && l.s - LAMPS[i - 1].s < 9)));
  assert.deepEqual(LIT.map((k, i) => k > 0 || i === LAST), LAMPS.map(() => true));
  assert.equal(LIT[LAST], 0);
  assert.ok(LAMP_U > COBBLES && LAMP_U < ROW_HALF);
});

test('the last lamp: lit from in front of its post, away from the way up, the lantern on its hook clear of his head', () => {
  assert.deepEqual(ALL_LIT, LAMPS.map(() => 1));
  const a = alongRow(...LAMP_AT);
  assert.ok(Math.abs(a.s - LAMPS[LAST].s) < 0.1 && Math.sign(a.u) === LAMPS[LAST].side);
  assert.ok(!UNDER.wall(...LAMP_AT, ROW_Y, R), 'he can stand there');
  assert.ok(Math.hypot(LAMP_AT[0] - UP_AT[0], LAMP_AT[1] - UP_AT[1]) > 20);
  assert.ok(HOOK.y < LAMP_H - 0.4 && HOOK.y > 0.7 && LAMP_U - HOOK.out > COBBLES);
});

test('its people: a few about, more once they’re home, none in his way, each turned to what they do', () => {
  assert.equal(new Set(FOLK.map((p) => p.id)).size, FOLK.length);
  const about = FOLK.filter((p) => !p.home);
  assert.ok(about.length >= 2 && about.length <= 4 && FOLK.length > about.length);
  for (const p of FOLK) {
    assert.ok(p.s > 4 && p.s < ROW_LEN - 2 && Math.abs(p.u) > COBBLES + 0.1, `${p.id} on the flagstones`);
    for (const l of LAMPS) assert.ok(l.side !== Math.sign(p.u) || Math.abs(l.s - p.s) > 0.35, `${p.id} in a lamp`);
    const bench = THINGS.find((t) => t.kind === 'bench' && Math.abs(t.s - p.s) < 0.5 && t.u === p.u);
    assert.equal(!!bench, p.does === 'sit');
    if (!bench) for (const t of THINGS) assert.ok(Math.sign(t.u) !== Math.sign(p.u) || Math.abs(t.s - p.s) > SIZE[t.kind][0] + FOLK_R, `${p.id} in the ${t.kind}`);
    // (past them with room; and the ones who come later never stood where he could be)
    const [x, z] = spot(p.s, 0);
    assert.ok(!UNDER.wall(x, z, ROW_Y, R));
    if (p.home && p.does === 'door') assert.ok(Math.abs(p.u) + 0.01 > ROW_HALF, 'in the doorway');
  }
  // (the way each faces)
  const [talker, listener] = ['talker', 'listener'].map((id) => FOLK.find((p) => p.id === id)!);
  assert.ok(Math.cos(folkYaw(talker) - folkYaw(listener)) < -0.99, 'to each other');
  assert.ok(listener.s > talker.s && listener.s - talker.s < 1);
  const w = FOLK.find((p) => p.does === 'water')!;
  const box = FRONTS.find((f) => f.side === Math.sign(w.u) && f.s0 < w.s && f.s1 > w.s)!;
  assert.ok(box.box && Math.abs(doorAndWindow(box).window - w.s) < 0.01);
  const [wx, wz] = spot(w.s, w.u);
  assert.ok(Math.abs(alongRow(wx + Math.sin(folkYaw(w)) * 0.3, wz + Math.cos(folkYaw(w)) * 0.3).u) > Math.abs(w.u) + 0.28, 'at the window');
  const d = FOLK.find((p) => p.does === 'door')!;
  const boots = FRONTS.find((f) => f.boots)!;
  assert.ok(d.s > boots.s0 && d.s < boots.s1 && Math.sign(d.u) === boots.side);
  // (a nod: once, down and up)
  assert.ok(nodAt(0) === 0 && nodAt(NOD_T) === 0 && nodAt(NOD_T / 2) > 0.25 && NOTICE.gone > NOTICE.near * 1.5);
});

test('the fronts fill both sides, none over another, made-up names on their boards', () => {
  for (const side of [1, -1]) {
    const fs = FRONTS.filter((f) => f.side === side);
    fs.forEach((f, i) => assert.ok(f.s1 > f.s0 + 2.4 && f.h <= SPRING && (i ? f.s0 > fs[i - 1].s1 : f.s0 > 0.5)));
    assert.ok(fs.at(-1)!.s1 <= ROW_LEN - 0.3 && fs.at(-1)!.s1 > ROW_LEN - 1.5);
  }
  assert.deepEqual(new Set(FRONTS.map((f) => f.sign).filter(Boolean)), new Set(ROW_SIGNS));
  for (const s of ROW_SIGNS) assert.ok(!/\d/.test(s));
  const boots = FRONTS.filter((f) => f.boots);
  assert.equal(boots.length, 1);
  assert.ok(boots[0].side === LAMPS[LAST].side && boots[0].s0 - 1 < LAMPS[LAST].s && boots[0].s1 + 1 > LAMPS[LAST].s, 'by the lamp that’s out');
});

test('what stands about leaves the middle clear, off the lamps and each other', () => {
  for (const t of THINGS) assert.ok(Math.abs(t.u) - SIZE[t.kind][1] > 1.2, t.kind);
  const all = [...THINGS.map((t) => ({ s: t.s, r: SIZE[t.kind][0], side: Math.sign(t.u) })), ...LAMPS.map((l) => ({ s: l.s, r: 0.15, side: l.side as number }))];
  for (const a of all) for (const b of all) if (a !== b && a.side === b.side) assert.ok(Math.abs(a.s - b.s) > a.r + b.r + 0.3, `${a.s} ${b.s}`);
});

test('it sounds of below ground', () => {
  const [x, z] = spot(20);
  assert.ok(ambienceAt(x, z, 0, 0, ROW_Y).indoor > 0.8);
});

test('the caravan lets you in once you’ve noticed it all, and always after', () => {
  assert.ok(!wayDown({ v: 1, found: ['dog', 'sign', 'photo', 'cable', 'prints'] }));
  assert.ok(wayDown({ v: 1, found: ['dog', 'sign', 'photo', 'cable', 'prints', 'radio'] }));
  assert.ok(wayDown({ v: 1, found: [], been: true }));
});
