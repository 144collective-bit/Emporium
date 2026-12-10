/*
 * His arms down a pool shot in first person (docs/table-fp-plan.md Phase 1, the owner's calls, 2026-12-08: "the player
 * is holding the cue", an open bridge): his left hand an open bridge flat on the cloth with the cue resting in its V
 * (fparm.ts `bridgeGeometry()`), his right on the butt, each arm from its shoulder solved to its hand (`solveArm()`),
 * in the sleeves of what he wears (fistsview.ts `armPieces()`, flat shaded as the fists are). Where everything goes is
 * cuestance.ts's (DOM-free, tested); this only draws it.
 *
 * Drawn in the world at his size (they touch the table, so they're not the fists' front-sliver drawing): five draws,
 * the upper arms, the forearms and the bridge. Loaded the first time a shot's played down the cue (walk.ts), never in
 * the boot.
 */
import * as THREE from 'three';
import type { Outfit } from './character';
import type { CueStance, V3 } from './cuestance';
import { ARM, aimPiece, bridgeGeometry, paintFist, solveArm } from './fparm';
import { armPieces, flatPainted, handColour } from './fistsview';

/** How the elbows swing (the pole, in the shot's frame: along it, to its left, up): the left out and down towards the
 * table, the right up and back over the grip */
const POLE = { left: [0, 1, -0.5] as const, right: [-0.6, -0.35, 1] as const };
/** The grip: his wrist this far over where the cue runs through his fist (his metres) */
const GRIP_UP = 0.05;

export function createCueHands(scene: THREE.Scene, low = false) {
  const root = new THREE.Group();
  root.name = 'cue-hands';
  root.visible = false;
  const mat = flatPainted();
  const mesh = () => {
    const m = new THREE.Mesh(new THREE.BufferGeometry(), mat);
    root.add(m);
    return m;
  };
  const upperL = mesh();
  const foreL = mesh();
  const bridge = mesh();
  const upperR = mesh();
  const foreR = mesh();
  scene.add(root);

  const v = (p: V3, out = new THREE.Vector3()) => out.set(p.x, p.y, p.z);
  const shoulder = new THREE.Vector3();
  const target = new THREE.Vector3();
  const elbow = new THREE.Vector3();
  const hand = new THREE.Vector3();
  const pole = new THREE.Vector3();
  const face = new THREE.Vector3();
  const back = new THREE.Vector3();
  const along = new THREE.Vector3();
  const left = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const basis = new THREE.Matrix4();
  const x = new THREE.Vector3();
  const y = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);

  /** One arm from `from` to its hand at `to`, the elbow swung towards `bend`; `hand0` the back of the hand's way */
  function lay(upper: THREE.Mesh, fore: THREE.Mesh, from: V3, to: THREE.Vector3, bend: readonly number[], hand0: THREE.Vector3, s: number) {
    v(from, shoulder);
    pole.copy(along).multiplyScalar(bend[0]).addScaledVector(left, bend[1]).addScaledVector(UP, bend[2]);
    solveArm(shoulder, to, pole, elbow, hand, ARM.upper * s, ARM.fore * s);
    upper.position.copy(shoulder);
    upper.quaternion.copy(aimPiece(shoulder, elbow, face.copy(pole).add(UP), q));
    fore.position.copy(elbow);
    fore.quaternion.copy(aimPiece(elbow, hand, hand0, q));
    for (const m of [upper, fore]) m.scale.setScalar(s);
  }

  return {
    root,
    /** In the sleeves of what he wears */
    setOutfit(o: Outfit) {
      const l = armPieces(o, -1, 0, low, false);
      const r = armPieces(o, 1, 0.35, low);
      for (const [m, g] of [
        [upperL, l.upper],
        [foreL, l.fore],
        [upperR, r.upper],
        [foreR, r.fore],
        [bridge, paintFist(bridgeGeometry(low), handColour(o))],
      ] as const) {
        m.geometry.dispose();
        m.geometry = g;
      }
    },
    /** Each frame: his stance down the shot (cuestance.ts), or null to put the arms away */
    update(st: CueStance | null) {
      root.visible = !!st;
      if (!st) return;
      const s = st.scale;
      // (the shot's frame: along it, and its left)
      along.set(st.at.x - st.eye.x, 0, st.at.z - st.eye.z).normalize();
      left.set(along.z, 0, -along.x);
      // The bridge: flat on the cloth, its fingers its way, the back of the hand up
      x.set(st.hand.right.x, st.hand.right.y, st.hand.right.z);
      y.set(st.hand.fwd.x, st.hand.fwd.y, st.hand.fwd.z);
      bridge.quaternion.setFromRotationMatrix(basis.makeBasis(x, y, UP));
      v(st.hand.wrist, bridge.position);
      bridge.scale.setScalar(s);
      // The left arm down to it (the back of the hand up), the right to the butt (the back of its hand out)
      lay(upperL, foreL, st.shoulderL, v(st.hand.wrist, target), POLE.left, back.copy(UP), s);
      v(st.grip, target).addScaledVector(UP, GRIP_UP * s);
      lay(upperR, foreR, st.shoulderR, target, POLE.right, back.copy(left).negate(), s);
    },
  };
}
export type CueHands = ReturnType<typeof createCueHands>;
