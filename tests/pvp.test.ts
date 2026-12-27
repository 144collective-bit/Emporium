/** PvP's rules (docs/multiplayer-plan.md "PvP"): hits by part, rewinding, health, death, what comes off, coming back */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createSim } from '../src/scripts/city3d/combat-sim';
import { FIGURE_SCALE as K } from '../src/scripts/city3d/figure';
import { PLACES } from '../src/scripts/city3d/places';
import { GORE, PVP, ZONE, at, clearShot, createPvp, gore, hitBody, pickSpawn, type Stood, type Track } from '../src/scripts/city3d/pvp-sim';

const stood = (x = 0, z = 0, face = 0): Stood => ({ x, y: 0, z, face });
const Z = { x: 0, y: 0, z: 1 };

test('a shot knows what it hit: head, trunk, each limb, or nothing', () => {
  // Walking up to them face on: they face the shooter (-z), so their left (-x of the figure) is at +x
  const b = stood(0, 5, Math.PI);
  const shoot = (x: number, y: number) => hitBody({ x: x * K, y: y * K, z: 0 }, Z, 20, b);
  assert.equal(shoot(0, 1.17)?.zone, ZONE.head);
  assert.equal(shoot(0, 0.8)?.zone, ZONE.body);
  assert.equal(shoot(0.21, 0.8)?.zone, ZONE.armL);
  assert.equal(shoot(-0.21, 0.8)?.zone, ZONE.armR);
  assert.equal(shoot(0.08, 0.2)?.zone, ZONE.legL);
  assert.equal(shoot(-0.08, 0.2)?.zone, ZONE.legR);
  assert.equal(shoot(0.5, 0.8), null);
  assert.equal(shoot(0, 1.5), null);
  assert.ok(shoot(0, 1.17)!.mult > shoot(0, 0.8)!.mult);
  // Out of range, or behind the gun
  assert.equal(hitBody({ x: 0, y: 0.5, z: 0 }, Z, 3, b), null);
  assert.equal(hitBody({ x: 0, y: 0.5, z: 9 }, Z, 20, b), null);
});

test('a car takes part of the shot, whichever way it points', () => {
  const across = hitBody({ x: 1, y: 0.4, z: 0 }, Z, 20, stood(0, 5, Math.PI / 2), 'car');
  assert.ok(across && across.mult < 1 && Math.abs(across.dist - (5 - 0.52)) < 1e-6);
  assert.equal(hitBody({ x: 1, y: 0.4, z: 0 }, Z, 20, stood(0, 5, 0), 'car'), null);
});

test('no shooting through walls with a camera that looks over them', () => {
  const wall = (from: { z: number }, dir: { z: number }, max: number) => {
    const t = dir.z > 0 ? (3 - from.z) / dir.z : Infinity;
    return t >= 0 ? Math.min(max, t) : max;
  };
  assert.ok(!clearShot(stood(), { x: 0, y: 0.5, z: 5 }, wall));
  assert.ok(clearShot(stood(), { x: 0, y: 0.5, z: 2.5 }, wall));
  assert.ok(clearShot(stood(), { x: 0, y: 0.5, z: 5 }, (_f, _d, max) => max));
});

test('a shot is taken where the shooter saw them', () => {
  const row = (t: number, x: number): Track => ({ t, x, y: 0, z: 0, face: 0, flags: 0 });
  const track = [row(1, 0), row(2, 10), row(3, 20)];
  const no = () => false;
  assert.equal(at(track, 1.5, no)!.x, 5);
  assert.equal(at(track, 0, no)!.x, 0);
  assert.equal(at(track, 9, no)!.x, 20);
  assert.equal(at([], 1, no), null);
  // (a jump isn't slid through)
  assert.equal(at(track, 1.9, () => true)!.x, 0);
  // (nor does a turn go the long way round)
  const spin = at([{ ...row(0, 0), face: 3.1 }, { ...row(1, 0), face: -3.1 }], 0.5, no)!;
  assert.ok(Math.abs(Math.abs(spin.face) - Math.PI) < 0.01);
});

test('hurt, healed, killed, back', () => {
  const p = createPvp();
  p.add('1');
  p.add('2');
  assert.equal(p.hurt('1', '2', 30), null, 'just arrived: protected');
  p.step(PVP.safe + 0.01);
  assert.equal(p.hurt('1', '2', 30)!.hp, 70);
  assert.equal(p.hurt('2', '2', 30), null, 'never yourself');
  p.step(PVP.regenAfter - 0.1);
  assert.equal(p.all.get('2')!.hp, 70);
  p.step(0.2);
  p.step(1);
  assert.ok(p.all.get('2')!.hp > 80);
  assert.deepEqual(p.hurt('1', '2', 500), { hp: 0, killed: true, streak: 1 });
  assert.equal(p.hurt('1', '2', 500), null, 'dead once');
  assert.ok(!p.open('2'));
  assert.deepEqual(p.step(PVP.respawn - 0.1), []);
  assert.deepEqual(p.step(0.2), ['2']);
  assert.equal(p.hurt('1', '2', 500), null, 'not until they are placed');
  p.back('2');
  assert.equal(p.all.get('2')!.hp, PVP.hp);
  assert.ok(!p.open('2'), 'protected again');
  p.fired('2');
  assert.ok(p.open('2'), 'their first shot ends it');
  assert.deepEqual([p.all.get('1')!.kills, p.all.get('2')!.deaths], [1, 1]);
});

test('a ride shelters nobody who was just fighting', () => {
  const p = createPvp();
  p.add('1');
  p.step(PVP.safe + 0.01);
  assert.ok(!p.open('1', true));
  p.fired('1');
  assert.ok(p.open('1', true));
  p.step(PVP.shelterAfter + 0.1);
  assert.ok(!p.open('1', true));
  assert.ok(p.open('1'));
});

test('what comes off: heads to heavy guns, limbs where they are hit, a body to a shotgun up close', () => {
  assert.equal(gore('revolver', ZONE.head, 60, 0), GORE.head);
  assert.equal(gore('smg', ZONE.head, 20, 0), 0);
  assert.equal(gore('smg', ZONE.armL, 10, 0), GORE.armL);
  assert.equal(gore('smg', ZONE.legR, 10, 0), GORE.legR);
  assert.equal(gore(null, ZONE.head, 99, 0), 0, 'nothing by hand');
  for (const r of [0, 0.3, 0.6, 0.99]) {
    const off = gore('shotgun', ZONE.body, 90, r);
    assert.ok(off & GORE.burst);
    assert.equal([GORE.armL, GORE.armR, GORE.legL, GORE.legR].filter((b) => off & b).length, 2);
  }
});

test('coming back: near, but away from whoever is about', () => {
  const spots = PLACES.filter((p) => p.at.y === undefined && p.kind !== 'tube').map((p) => p.at);
  assert.ok(spots.length > 20);
  for (const fell of [spots[0], spots[7], spots[15]])
    for (const r of [0, 0.5, 0.99]) {
      const s = pickSpawn(spots, fell, [fell], r);
      const d = Math.hypot(s.x - fell.x, s.z - fell.z);
      assert.ok(d >= 20, `came back ${d} off`);
    }
  const pair = [{ x: 40, z: 0 }, { x: -40, z: 0 }];
  assert.equal(pickSpawn(pair, { x: 0, z: 0 }, [{ x: 42, z: 0 }], 0), pair[1]);
});

test('the sim: a shot stops on the first player, and says what it did to them once', () => {
  const body = stood(0, 6, Math.PI);
  const sim = createSim({ ground: 0, rayWorld: (_f, _d, max) => max, foe: (_id, from, dir, max) => (hitBody(from, dir, max, body) ? { ...hitBody(from, dir, max, body)!, id: '2' } : null) });
  const p = sim.addPlayer('1');
  sim.equip('1', 'shotgun');
  sim.advance(1);
  sim.drain();
  p.input.origin.set(0, 0.8 * K, 4.6);
  p.input.dir.set(0, 0, 1);
  p.input.fire = true;
  sim.advance(0.05);
  const e = sim.drain();
  const wounds = e.filter((x) => x.type === 'wound');
  assert.equal(wounds.length, 1);
  assert.ok(e.some((x) => x.type === 'shot' && x.foe === '2' && x.target === null));
  assert.ok(wounds[0].type === 'wound' && wounds[0].damage > 0 && wounds[0].dir instanceof THREE.Vector3);
});
