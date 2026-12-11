/*
 * His arm on the approach in first person (docs/table-fp-plan.md Phase 4, the owner's call, 2026-12-08: bowling from
 * his eyes): his right arm from its shoulder to the hand under the ball, swung back and through (fparm.ts
 * `solveArm()`), in the sleeve of what he wears (fistsview.ts `armPieces()`, flat shaded as the fists are). Where
 * everything goes is bowlstance.ts's (DOM-free, tested); the ball is the lane's own (gamefloors3d.ts), drawn where the
 * stance says. This only draws the arm.
 *
 * Drawn in the world at his size, as the dart's arm is (darthands.ts): two draws, the upper arm and the forearm with its
 * hand. Loaded the first time a ball's bowled in first person (walk.ts), never in the boot.
 */
import * as THREE from 'three';
import type { Outfit } from './character';
import type { BowlStance, V3 } from './bowlstance';
import { ARM, aimPiece, solveArm } from './fparm';
import { armPieces, flatPainted } from './fistsview';

/** How the elbow bends (down the lane, to the right, up): out to the right and down, behind */
const POLE = [-0.4, 0.7, -1] as const;
/** How open his hand is under the ball */
const CUP = 0.3;

export function createBowlHands(scene: THREE.Scene, low = false) {
  const root = new THREE.Group();
  root.name = 'bowl-hands';
  root.visible = false;
  const mat = flatPainted();
  const upper = new THREE.Mesh(new THREE.BufferGeometry(), mat);
  const fore = new THREE.Mesh(new THREE.BufferGeometry(), mat);
  root.add(upper, fore);
  scene.add(root);

  const v = (p: V3, out = new THREE.Vector3()) => out.set(p.x, p.y, p.z);
  const shoulder = new THREE.Vector3();
  const target = new THREE.Vector3();
  const elbow = new THREE.Vector3();
  const hand = new THREE.Vector3();
  const pole = new THREE.Vector3();
  const face = new THREE.Vector3();
  const back = new THREE.Vector3();
  const ahead = new THREE.Vector3();
  const right = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const UP = new THREE.Vector3(0, 1, 0);

  return {
    root,
    /** In the sleeve of what he wears */
    setOutfit(o: Outfit) {
      const r = armPieces(o, 1, CUP, low);
      upper.geometry.dispose();
      fore.geometry.dispose();
      upper.geometry = r.upper;
      fore.geometry = r.fore;
    },
    /** Each frame: his stance on the approach (bowlstance.ts), or null to put the arm away */
    update(st: BowlStance | null) {
      const h = st?.hand;
      root.visible = !!h;
      if (!st || !h) return;
      const s = st.scale;
      v(st.ahead, ahead);
      v(st.right, right);
      v(st.shoulder, shoulder);
      pole.copy(ahead).multiplyScalar(POLE[0]).addScaledVector(right, POLE[1]).addScaledVector(UP, POLE[2]);
      solveArm(shoulder, v(h.wrist, target), pole, elbow, hand, ARM.upper * s, ARM.fore * s);
      upper.position.copy(shoulder);
      upper.quaternion.copy(aimPiece(shoulder, elbow, face.copy(pole).add(UP), q));
      fore.position.copy(elbow);
      fore.quaternion.copy(aimPiece(elbow, hand, v(h.back, back), q));
      upper.scale.setScalar(s);
      fore.scale.setScalar(s);
    },
  };
}
export type BowlHands = ReturnType<typeof createBowlHands>;
