/*
 * His arm at the oche in first person (docs/table-fp-plan.md Phase 3, the owner's call, 2026-12-08: darts from his
 * eyes): his right hand before his eye with the dart pinched in it, drawn back and thrown, the arm from its shoulder
 * solved to the hand (fparm.ts `solveArm()`), in the sleeve of what he wears (fistsview.ts `armPieces()`, flat shaded
 * as the fists are). Where everything goes is dartstance.ts's (DOM-free, tested); this only draws it.
 *
 * Drawn in the world at his size, as the cue's hands are (cuehands.ts): four draws, the upper arm, the forearm with its
 * hand, and the dart's barrel and flight. Loaded the first time a dart's thrown in first person (walk.ts), never in the
 * boot.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Outfit } from './character';
import type { DartStance, V3 } from './dartstance';
import { ARM, aimPiece, solveArm } from './fparm';
import { armPieces, flatPainted } from './fistsview';
import { PAL, toon } from './kit';

/** How the elbow swings (the view's frame: towards the board, to the right, up): down and out to the right */
const POLE = [-0.2, 0.6, -1] as const;
/** How closed his hand is round the dart */
const PINCH = 0.55;

export function createDartHands(scene: THREE.Scene, low = false) {
  const root = new THREE.Group();
  root.name = 'dart-hands';
  root.visible = false;
  const mat = flatPainted();
  const upper = new THREE.Mesh(new THREE.BufferGeometry(), mat);
  const fore = new THREE.Mesh(new THREE.BufferGeometry(), mat);
  // (a dart as the board's are, tablegame3d.ts: its tip at the origin pointing +z, the barrel and the flight behind)
  const dart = new THREE.Group();
  dart.add(
    new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.002, 0.11, 6).rotateX(-Math.PI / 2).translate(0, 0, -0.055), toon('#b9c0c8')),
    // (its flights a cross, as they're seen from behind: not a square filling the view)
    new THREE.Mesh(mergeGeometries([new THREE.BoxGeometry(0.018, 0.0012, 0.026), new THREE.BoxGeometry(0.0012, 0.018, 0.026)])!.translate(0, 0, -0.095), toon(PAL.cyan)),
  );
  root.add(upper, fore, dart);
  scene.add(root);

  const v = (p: V3, out = new THREE.Vector3()) => out.set(p.x, p.y, p.z);
  const shoulder = new THREE.Vector3();
  const target = new THREE.Vector3();
  const elbow = new THREE.Vector3();
  const hand = new THREE.Vector3();
  const pole = new THREE.Vector3();
  const face = new THREE.Vector3();
  const back = new THREE.Vector3();
  const fwd = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const Z = new THREE.Vector3(0, 0, 1);
  const UP = new THREE.Vector3(0, 1, 0);

  return {
    root,
    /** In the sleeve of what he wears */
    setOutfit(o: Outfit) {
      const r = armPieces(o, 1, PINCH, low);
      upper.geometry.dispose();
      fore.geometry.dispose();
      upper.geometry = r.upper;
      fore.geometry = r.fore;
    },
    /** Each frame: his stance at the oche (dartstance.ts), or null to put the arm away */
    update(st: DartStance | null) {
      const h = st?.hand;
      root.visible = !!h;
      if (!st || !h) return;
      const s = st.scale;
      // (the view's frame)
      fwd.set(st.at.x - st.eye.x, st.at.y - st.eye.y, st.at.z - st.eye.z).normalize();
      right.crossVectors(fwd, UP).normalize();
      up.crossVectors(right, fwd);
      // The arm from his shoulder to the hand, the elbow down and out, the back of the hand out and up
      v(st.shoulder, shoulder);
      pole.copy(fwd).multiplyScalar(POLE[0]).addScaledVector(right, POLE[1]).addScaledVector(up, POLE[2]);
      solveArm(shoulder, v(h.wrist, target), pole, elbow, hand, ARM.upper * s, ARM.fore * s);
      upper.position.copy(shoulder);
      upper.quaternion.copy(aimPiece(shoulder, elbow, face.copy(pole).add(UP), q));
      fore.position.copy(elbow);
      fore.quaternion.copy(aimPiece(elbow, hand, back.copy(right).add(up).normalize(), q));
      upper.scale.setScalar(s);
      fore.scale.setScalar(s);
      // The dart in his fingers till it's let go
      dart.visible = !!st.dart;
      if (st.dart) {
        v(st.dart.tip, dart.position);
        dart.quaternion.setFromUnitVectors(Z, v(st.dart.dir, face));
      }
    },
  };
}
export type DartHands = ReturnType<typeof createDartHands>;
