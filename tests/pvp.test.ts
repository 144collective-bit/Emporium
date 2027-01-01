/** PvP's rules (docs/multiplayer-plan.md "PvP"): hits by part, rewinding, health, death, what comes off, coming back */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createSim } from '../src/scripts/city3d/combat-sim';
import { FIGURE_SCALE as K } from '../src/scripts/city3d/figure';
import { PLACES } from '../src/scripts/city3d/places';
import { WEAPONS, WEAPON_IDS, type WeaponId } from '../src/scripts/city3d/weapons';
import { GORE, PVP, ZONE, at, clearShot, createPvp, gore, hitBody, landed, pickSpawn, safeLeft, type Stood, type Track } from '../src/scripts/city3d/pvp-sim';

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
  const row = (t: number, x: number): Track => ({ t, x, y: 0, z: 0, face: 0, flags: 0, low: 0 });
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
  assert.equal(gore('shotgun', ZONE.body, 60, 0), 0, 'a far one leaves them whole');
  assert.equal(gore(null, ZONE.head, 99, 0), 0, 'nothing by hand');
  for (const r of [0, 0.3, 0.6, 0.99]) {
    const off = gore('shotgun', ZONE.body, 120, r);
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

/** Hits to the body it takes to kill from `dist` tiles off */
const hits = (w: WeaponId, dist: number, zone = ZONE.body as 0 | 1, mult = 1) => Math.ceil(PVP.hp / (WEAPONS[w].damage * landed(w, zone, mult, dist)) - 1e-9);

test('the guns: fast up close, each with its own distance', () => {
  assert.deepEqual([hits('rifle', 5), hits('smg', 5), hits('lmg', 5), hits('burst', 5), hits('revolver', 5), hits('dmr', 5)], [4, 8, 5, 5, 2, 2]);
  assert.deepEqual([hits('rifle', 60), hits('smg', 30), hits('lmg', 55), hits('burst', 60), hits('revolver', 55), hits('dmr', 110)], [7, 15, 9, 6, 4, 2]);
  for (const w of WEAPON_IDS) for (let d = 0; d < 120; d += 5) assert.ok(landed(w, ZONE.body, 1, d + 5) <= landed(w, ZONE.body, 1, d), `${w} hits harder further off`);
});

test('any headshot kills, from anywhere, but a stray shotgun pellet does not', () => {
  for (const w of WEAPON_IDS) for (const d of [1, 40, 110]) if (w !== 'shotgun') assert.equal(hits(w, d, ZONE.head, 2), 1, `${w} at ${d}`);
  assert.ok(hits('shotgun', 12, ZONE.head, 2) > 1);
});

/** Whether each of `n` shotgun blasts kills from `dist` tiles, the camera behind the shooter as in the game */
function blasts(dist: number, aim: boolean, y = 0.78, n = 150) {
  const CAM = 1.5;
  const body = stood(0, CAM + dist, Math.PI);
  let kills = 0;
  let total = 0;
  for (let seed = 1; seed <= n; seed++) {
    const foe = (_id: string, from: THREE.Vector3, dir: THREE.Vector3, max: number) => {
      const h = hitBody(from, dir, max, body);
      return h && { ...h, id: '2', mult: landed('shotgun', h.zone, h.mult, h.dist - CAM) };
    };
    const sim = createSim({ ground: 0, rayWorld: (_f, _d, max) => max, foe, seed });
    const p = sim.addPlayer('1');
    sim.equip('1', 'shotgun');
    sim.advance(1);
    sim.drain();
    p.input.origin.set(0, y * K, 0);
    p.input.dir.set(0, 0, 1);
    p.input.aim = aim;
    p.input.fire = true;
    sim.advance(0.05);
    const dmg = sim.drain().reduce((s, e) => s + (e.type === 'wound' ? e.damage : 0), 0);
    total += dmg;
    if (dmg >= PVP.hp) kills++;
  }
  return { kills: kills / n, mean: total / n };
}
test('the shotgun: one blast up close, two or three further off', () => {
  for (const d of [0.7, 1, 1.5]) assert.ok(blasts(d, false).kills > 0.97, `not one blast at ${d}`);
  assert.ok(blasts(2, true).kills > 0.8);
  assert.ok(blasts(1, true, 1.15).kills > 0.8, 'at the head too');
  const five = blasts(5, true);
  assert.ok(five.kills < 0.3 && five.mean > PVP.hp / 3 && five.mean < PVP.hp);
  assert.equal(blasts(12, true).kills, 0);
});

test('the safe seconds on screen: the count the server has, never more, and no blink at the end', () => {
  const pvp = createPvp();
  pvp.add('a');
  pvp.step(PVP.safe + 1);
  let shown = 0;
  const frame = (dt: number) => {
    pvp.step(dt);
    shown = safeLeft(Math.max(0, shown - dt), pvp.all.get('a')!.safe);
  };
  frame(0.1);
  assert.equal(shown, 0);
  // (out of a home's door, or the office's)
  pvp.cameOut('a');
  frame(0);
  assert.equal(Math.ceil(shown), PVP.safe);
  frame(1.2);
  assert.ok(Math.abs(shown - (PVP.safe - 1.2)) < 1e-9);
  // In and straight out again: from the top
  pvp.cameOut('a');
  frame(0);
  assert.equal(shown, PVP.safe);
  // A shot ends it at once
  pvp.fired('a');
  frame(0);
  assert.equal(shown, 0);
  // A message that took longer to come than the last says a little more than there is: not believed
  assert.equal(safeLeft(1, 1.2), 1);
  assert.equal(safeLeft(0, 0.1), 0);
  assert.equal(safeLeft(1.2, 1), 1);
});
