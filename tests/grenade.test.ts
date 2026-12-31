/** Grenades (docs/guide/multiplayer.md "Grenades"): the flight both ends share, the blast, what covers you, what comes off */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BLAST, NADE, blastDamage, blastDir, blastGore, exposed, flyGrenade, grenadeWorld, newGrenade, toss, type GrenadeWorld } from '../src/scripts/city3d/grenade';
import { carBoxes, inParked } from '../src/scripts/city3d/cover';
import { PLAYER_BIKES, PLAYER_KARTS } from '../src/scripts/city3d/vehicleids';
import { rayBoxes } from '../src/scripts/city3d/solids';
import { createSim } from '../src/scripts/city3d/combat-sim';
import { GORE, PVP, createPvp, type V } from '../src/scripts/city3d/pvp-sim';

const flat: GrenadeWorld = { ground: () => 0.15, solid: () => false };
const feet = { x: 0, y: 0.15, z: 0 };
const ahead = { x: 0, y: 0, z: 1 };
const fly = (p: V, v: V, w: GrenadeWorld, dt = 1 / 60) => {
  const g = newGrenade(p, v);
  for (let i = 0; i < 1000 && !flyGrenade(g, dt, w); i++);
  return g;
};

test('it flies a street or so, rolls, lies on the ground and goes off when the fuse is out', () => {
  const t = toss(feet, ahead);
  const g = fly(t.p, t.v, flat);
  assert.ok(g.p.z > 8 && g.p.z < 22, `level: ${g.p.z}`);
  assert.ok(Math.abs(g.p.x) < 1e-9 && Math.abs(g.p.y - 0.15 - NADE.size) < 0.4);
  assert.ok(Math.abs(g.t - NADE.fuse) < 0.03);
  // Dropped at the feet, it's still there
  const down = toss(feet, { x: 0, y: -1, z: 0.01 });
  assert.ok(Math.hypot(fly(down.p, down.v, flat).p.x, fly(down.p, down.v, flat).p.z) < 2);
  // Any length of look, or none, is a throw of the same speed
  for (const d of [{ x: 0, y: 0, z: 50 }, { x: 0, y: 5, z: 0 }, { x: 0, y: 0, z: 0 }]) {
    const { v } = toss(feet, d);
    assert.ok(Math.abs(Math.hypot(v.x, v.y, v.z) - NADE.speed) < 1e-6);
  }
});

test('the server and every browser fly it the same, whatever their frame rate', () => {
  const w: GrenadeWorld = { ground: (x) => (x > 3 ? 0.4 : 0.15), solid: (x, y, z) => z > 6 && z < 6.4 && y < 3 };
  const p = { x: 0, y: 1, z: 0 };
  const v = { x: 5, y: 4, z: 11 };
  const a = fly(p, v, w, 1 / 30);
  for (const dt of [1 / 60, 1 / 144, 1 / 17]) {
    const b = fly(p, v, w, dt);
    assert.ok(Math.hypot(a.p.x - b.p.x, a.p.y - b.p.y, a.p.z - b.p.z) < 1e-6, `${dt}`);
  }
});

test('a wall sends it back, never lets it through, however thin or fast', () => {
  const w: GrenadeWorld = { ground: () => 0.15, solid: (_x, y, z) => z > 4 && z < 4.1 && y < 5 };
  const t = toss(feet, ahead);
  const g = fly(t.p, t.v, w);
  assert.ok(g.p.z < 4 && g.bounces >= 1, `${g.p.z}`);
});

test('a parked car sends it back too, and it can lie on the roof; one left on top of it lets it go', () => {
  const w = grenadeWorld();
  w.ground = () => 0.15;
  const at = { x: 0, y: 0.15, z: 40 };
  const solid = w.solid(0, 0.4, 44);
  assert.ok(!solid, 'open road');
  for (const id of ['hatch', 'super', 'van'] as const)
    for (const yaw of [0, 0.6, Math.PI / 2]) {
      const car = { k: 'car', id, at: [0, 0.15, 44, yaw] as const };
      // (hard and flat, at the doors)
      const v = { x: 0, y: 0.6, z: 13 };
      w.cars = [];
      assert.ok(fly({ x: 0, y: 0.6, z: 40 }, v, w).p.z > 46, 'past where it stood');
      w.cars = [car];
      const g = fly({ x: 0, y: 0.6, z: 40 }, v, w);
      assert.ok(g.p.z < 44 && g.bounces > 0 && !inParked(car, g.p), `${id} ${yaw}: ${g.p.z}`);
      // (dropped on the roof: it stays up there or rolls off, never into it)
      const top = fly({ x: 0, y: 3, z: 44 }, { x: 0.2, y: 0, z: 0 }, w);
      assert.ok(!inParked(car, top.p), `${id} from above`);
      assert.ok(top.p.y > 0.15 + carBoxes(id)[0][4] || Math.hypot(top.p.x, top.p.z - 44) > 0.4, `${id}: on it or off it`);
    }
  w.cars = [{ k: 'car', id: 'van', at: [0, 0.15, 44, 0] }];
  const out = fly({ x: 0, y: 0.3, z: 44 }, { x: 0, y: 0, z: 9 }, w);
  assert.ok(out.p.z > 45, 'let out');
  // Thrown from right behind the car it's cover for, it clears the bonnet or comes back, both ends the same
  const a = fly(toss(at, ahead).p, toss(at, ahead).v, w);
  const b = fly(toss(at, ahead).p, toss(at, ahead).v, w, 1 / 25);
  assert.ok(Math.hypot(a.p.x - b.p.x, a.p.z - b.p.z) < 1e-6);
});

test('a parked bike or kart sends it back as well, over it it goes by, and it never ends up in one', () => {
  const w = grenadeWorld();
  w.ground = () => 0.15;
  for (const [k, ids] of [['bike', PLAYER_BIKES], ['kart', PLAYER_KARTS]] as const)
    for (const id of ids) {
      for (const yaw of [0, 0.6, Math.PI / 2]) {
        const it = { k, id, at: [0, 0.15, 44, yaw] as const };
        w.cars = [it];
        // (rolled at its back end, or at a kart's seat, low and hard)
        const x = yaw ? 0 : -0.25;
        const g = fly({ x, y: 0.3, z: 42 }, { x: 0, y: 0.4, z: 12 }, w);
        assert.ok(g.p.z < 44 && g.bounces > 0 && !inParked(it, g.p), `${id} ${yaw}: ${g.p.z}`);
        assert.ok(!inParked(it, fly({ x: 0, y: 3, z: 44 }, { x: 0.2, y: 0, z: 0 }, w).p), `${id} ${yaw}: from above`);
        assert.ok(fly({ x, y: 1.2, z: 42 }, { x: 0, y: 2, z: 13 }, w).p.z > 45, `${id} ${yaw}: over it`);
      }
      w.cars = [{ k, id, at: [0, 0.15, 44, 0] }];
      assert.ok(fly({ x: -0.25, y: 0.25, z: 44 }, { x: 0, y: 0, z: 9 }, w).p.z > 45, `${id}: let out`);
    }
});

test('on the city itself: it never ends up in a wall, under the ground or out of the world', () => {
  const w = grenadeWorld();
  let n = 0;
  for (const [x, z] of [[0, 40], [24, 30], [-219, 356], [600, -600], [120, 60], [-60, -40]])
    for (let a = 0; a < 6.28; a += 0.7) {
      const at = { x, y: w.ground(x, z, 0.15), z };
      if (w.solid(x, at.y + 0.7, z)) continue;
      const t = toss(at, { x: Math.sin(a), y: 0.1, z: Math.cos(a) });
      const g = fly(t.p, t.v, w);
      assert.ok(!w.solid(g.p.x, g.p.y, g.p.z), `in a wall from ${x}, ${z}`);
      assert.ok(g.p.y >= w.ground(g.p.x, g.p.z, g.p.y) - 0.01, `under the ground from ${x}, ${z}`);
      assert.ok(Math.hypot(g.p.x - x, g.p.z - z) < 30);
      n++;
    }
  assert.ok(n > 20, `${n} throws`);
});

test('the blast: death up close, a wound further off, nothing past its reach', () => {
  assert.ok(blastDamage(0) >= PVP.hp && blastDamage(4) >= PVP.hp);
  assert.ok(blastDamage(4.5) < PVP.hp && blastDamage(7) > 20);
  assert.equal(blastDamage(BLAST.far), 0);
  // A level throw lands well clear of whoever threw it
  const t = toss(feet, ahead);
  assert.ok(fly(t.p, t.v, flat).p.z > BLAST.far + 3);
  for (let d = 0; d < 10; d += 0.25) assert.ok(blastDamage(d) >= blastDamage(d + 0.25));
});

test('walls save you, wherever the grenade lies by them, and low cover saves part of you', () => {
  const box = (x0: number, z0: number, x1: number, z1: number, h: number) => (f: V, d: V, m: number) => rayBoxes({ x: f.x - 5000, y: f.y, z: f.z - 5000 }, d, m, [[x0 - 5000, z0 - 5000, x1 - 5000, z1 - 5000, h]] as never);
  const you = { x: 0, y: 0.15, z: 0 };
  const at = (z: number) => ({ x: 0, y: 0.21, z });
  assert.equal(exposed(at(2), you, () => 99), 1);
  const wall = box(-3, 1, 3, 1.2, 3);
  // (a ray passes over what it starts right beside: seen from the other end)
  for (const z of [1.25, 1.5, 3]) assert.equal(exposed(at(z), you, wall), 0, `lying ${z - 1.2} from the wall`);
  assert.equal(exposed(at(0.5), you, wall), 1, 'on your side of it');
  const low = exposed(at(3), you, box(-3, 1, 3, 1.2, 0.55));
  assert.ok(low > 0 && low < 1, `low cover: ${low}`);
});

test('it throws you up and away from it', () => {
  const d = blastDir({ x: 0, y: 0, z: 0 }, { x: 3, y: 0, z: 0 });
  assert.ok(d.x > 0.5 && d.y > 0.3 && Math.abs(Math.hypot(d.x, d.y, d.z) - 1) < 1e-9);
  assert.ok(Math.abs(blastDir(feet, feet).y - 1) < 1e-9);
});

test('what comes off: torn open up close, a leg or two further off', () => {
  for (let r = 0; r < 1; r += 0.05) {
    assert.ok(blastGore(170, r) & GORE.burst);
    const far = blastGore(PVP.hp, r);
    assert.ok(!(far & GORE.burst) && far & (GORE.legL | GORE.legR) && !(far & (GORE.head | GORE.armL | GORE.armR)));
  }
  assert.ok([0.01, 0.1, 0.3, 0.6].some((r) => blastGore(170, r) & GORE.head));
});

test('two each life, and your own can kill you: a death, but nobody’s kill', () => {
  const p = createPvp();
  p.add('1');
  p.add('2');
  assert.ok(!p.open('1'));
  assert.ok(p.throws('1') && p.throws('1') && !p.throws('1'), 'two');
  assert.ok(p.open('1'), 'throwing ends the protection');
  assert.deepEqual(p.hurt('1', '1', 500, true), { hp: 0, killed: true, streak: 0 });
  assert.deepEqual([p.all.get('1')!.kills, p.all.get('1')!.deaths], [0, 1]);
  p.back('1');
  assert.equal(p.all.get('1')!.nades, PVP.nades);
  assert.ok(!p.throws('nobody'));
  p.hurt('1', '2', 1);
});

test('the dead throw nothing', () => {
  const p = createPvp();
  p.add('1');
  p.add('2');
  p.step(PVP.safe + 0.01);
  p.hurt('1', '2', 500);
  assert.ok(!p.throws('2'));
});

test('a blast among the practice targets knocks down those it reaches', () => {
  const sim = createSim({ ground: 0.15, rayWorld: (_f, _d, m) => m });
  const me = sim.addPlayer('1');
  const [a, b] = sim.targets;
  sim.blast(me, (t) => (t === a ? 500 : 0));
  assert.ok(a.down > 0 && b.down <= 0 && me.score > 0);
  const got = sim.drain().map((e) => e.type);
  assert.deepEqual(got, ['hit', 'takedown']);
});
