/** The finishing move (docs/multiplayer-plan.md "PvP rules"): only from close behind, with room for it; how it's drawn */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createDegen, lookOutfit } from '../src/scripts/city3d/character';
import { FINISH, behind, graspAt, roomFor } from '../src/scripts/city3d/finish';
import { poseFinish } from '../src/scripts/city3d/finishview';
import { FIGURE_SCALE } from '../src/scripts/city3d/figure';
import type { Stood } from '../src/scripts/city3d/pvp-sim';
import { cleanLook } from '../src/scripts/net/profile-data';

const them: Stood = { x: 10, y: 0.15, z: 20, face: 0.7 };
/** Somebody `d` tiles off them, `round` from straight behind, looking `aside` from straight at them */
const from = (d: number, round = 0, aside = 0): Stood => {
  const a = them.face + Math.PI + round;
  return { x: them.x + Math.sin(a) * d, y: them.y, z: them.z + Math.cos(a) * d, face: a + Math.PI + aside };
};

test('from close behind, facing them, and from nowhere else', () => {
  assert.ok(behind(from(0.6), them));
  assert.ok(behind(from(0.6, 0.9), them) && behind(from(0.6, -0.9), them));
  for (const [round, why] of [[Math.PI, 'in front'], [Math.PI / 2, 'beside'], [-Math.PI / 2, 'the other side']] as const) assert.ok(!behind(from(0.6, round), them), why);
  assert.ok(!behind(from(FINISH.reach + 0.05), them), 'too far');
  assert.ok(!behind(from(0.6, 0, Math.PI), them), 'his back to them');
  assert.ok(!behind({ ...from(0.6), y: them.y + 1 }, them), 'on another floor');
  // (whichever way round the compass they face)
  for (let f = -7; f < 7; f += 0.5) {
    const t = { ...them, face: f };
    assert.ok(behind({ ...graspAt(t), x: t.x - Math.sin(f) * 0.5, z: t.z - Math.cos(f) * 0.5 }, t));
  }
});

test('a wall between them, or none of the room he needs, and it cannot be done', () => {
  const me = from(0.7);
  const wall = (at: number) => (_f: unknown, d: { x: number; z: number }, max: number) => (Math.sin(them.face) * d.x + Math.cos(them.face) * d.z < 0 ? Math.min(max, at) : max);
  assert.ok(roomFor(me, them, wall(99)));
  assert.ok(!roomFor(me, them, wall(0.5)), 'between');
  assert.ok(!roomFor({ ...graspAt(them) }, them, wall(FINISH.gap + 0.05)), 'their back to a wall');
});

test('his hands are on their head, all through it', () => {
  const look = cleanLook({});
  const [a, b] = [graspAt(them), them].map((s) => {
    const f = createDegen(lookOutfit(look));
    f.g.scale.setScalar(FIGURE_SCALE);
    f.g.position.set(s.x, s.y, s.z);
    f.g.rotation.y = s.face;
    return f;
  });
  for (let t = 0.25; t < FINISH.snap; t += 0.05) {
    poseFinish(a, b, t, false);
    a.g.updateMatrixWorld(true);
    b.g.updateMatrixWorld(true);
    const head = b.rig.bones.head.localToWorld(new THREE.Vector3(0, 0.1, 0.02));
    for (const h of a.hands) {
      const d = h.getWorldPosition(new THREE.Vector3()).distanceTo(head);
      assert.ok(d < 0.17, `${t.toFixed(2)}: a hand ${d.toFixed(3)} off`);
    }
  }
});
