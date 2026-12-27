/*
 * Wick, sat in the fire's chair in Lot 9, and her lantern (docs/lot9-story-plan.md): by her chair, or on its hook down
 * in Tallow Row (tallowrow3d.ts), out or lit. Drawn for the story (lot9story3d.ts) and for its last scene (rowstage3d.ts).
 */
import * as THREE from 'three';
import { Batch, fx, glowMat, toon } from './kit';
import { createDegen, HIP_HEIGHT } from './character';
import { FIGURE_SCALE } from './skeleton';
import { sitPose } from './poses';
import { WICK } from './lot9story';

/** Her size against the crowd's: old and small */
const SMALL = 0.92;
/** The lantern's own colours, out and lit */
const OUT = new THREE.Color('#8d99a6');
const LIT = new THREE.Color('#ffdc9a');

/** Her lantern, stood on its foot at the middle of its group; `ring` its handle's top over that */
export const LANTERN_RING = 0.35;
export function makeLantern() {
  const g = new THREE.Group();
  const b = new Batch();
  const iron = toon('#2b2a33');
  b.add(new THREE.CylinderGeometry(0.075, 0.09, 0.05, 8).translate(0, 0.025, 0), iron);
  for (let k = 0; k < 4; k++) b.add(new THREE.CylinderGeometry(0.007, 0.007, 0.16, 4).translate(Math.cos((k * Math.PI) / 2) * 0.068, 0.125, Math.sin((k * Math.PI) / 2) * 0.068), iron);
  b.add(new THREE.ConeGeometry(0.09, 0.07, 8).translate(0, 0.235, 0), iron);
  b.add(new THREE.TorusGeometry(0.05, 0.008, 5, 12).translate(0, 0.3, 0), iron);
  b.build(g, { cast: true, receive: true });
  const glass = new THREE.MeshBasicMaterial({ color: OUT });
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.15, 8).translate(0, 0.125, 0), glass));
  // (its light round it, small enough that the ground never cuts it off in a line, and on the ground under it)
  const halo = glowMat('#ffb65c', 0) as THREE.MeshBasicMaterial;
  const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo.map, color: '#ffb65c', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  h.position.y = 0.15;
  h.scale.setScalar(0.42);
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9).rotateX(-Math.PI / 2).translate(0, 0.02, 0), halo);
  g.add(fx(h), fx(pool));
  const light = (k: number) => {
    glass.color.copy(OUT).multiplyScalar(0.6).lerp(LIT, k);
    h.material.opacity = 0.34 * k;
    halo.opacity = 0.42 * k;
    h.visible = pool.visible = k > 0;
  };
  light(0);
  return { g, light };
}

/** Her, sat in her chair, and the lantern by it */
export function makeWick(low: boolean) {
  const g = new THREE.Group();
  const d = createDegen(
    { kind: 'overcoat', top: '#4a4038', bottom: '#2b2730', shoes: '#241c18', shirt: '#8a4038', tie: '#8a4038', face: true, skin: '#c99a78', hair: '#d6d3dc', cut: 'long', headShape: 'round', build: 0.96, height: 0.95 },
    low ? 1 : undefined
  );
  const s = FIGURE_SCALE * SMALL;
  d.g.scale.setScalar(s);
  // (her hips on the lawn chair's seat, its top 0.31 over the ground)
  d.g.position.y = 0.33 - (HIP_HEIGHT - 0.03) * s;
  g.add(d.g);
  // Her flat cap, on the head bone
  const cap = new Batch();
  const tweed = toon('#5d5a4e');
  cap.add(new THREE.SphereGeometry(0.15, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.05, 0.6, 1.12).rotateX(-0.04).translate(0, 0.208, -0.005), tweed);
  cap.add(new THREE.CylinderGeometry(0.115, 0.12, 0.018, 16).scale(1, 1, 0.75).rotateX(0.06).translate(0, 0.212, 0.105), toon('#4a473d'));
  const capG = new THREE.Group();
  cap.build(capG, { cast: true });
  d.rig.bones.head.add(capG);
  // A blanket over her knees, hanging down in front
  const rug = new Batch();
  const wool = toon('#6d3a3f');
  const band = toon('#c9a86a');
  rug.add(new THREE.CapsuleGeometry(0.11, 0.16, 4, 12).rotateZ(Math.PI / 2).scale(1, 0.42, 1.55).translate(0, 0.395, 0.18), wool);
  rug.add(new THREE.BoxGeometry(0.34, 0.24, 0.04).rotateX(-0.1).translate(0, 0.275, 0.335), wool);
  for (const y of [0.2, 0.25]) rug.add(new THREE.BoxGeometry(0.35, 0.02, 0.05).rotateX(-0.1).translate(0, y, 0.335 + (0.275 - y) * 0.1), band);
  rug.build(g, { cast: true, receive: true });
  const lantern = makeLantern();
  lantern.g.position.set(0.4, 0, 0.12);
  g.add(lantern.g);
  g.position.set(WICK.x, 0.02, WICK.z);
  g.rotation.y = WICK.ry;
  return {
    g,
    lantern,
    /** Sat there at `t` (0 held still), her head `yaw` round and `pitch` down; what sitting has it do is `sway` of it */
    sit(t: number, look: (idle: number) => number, pitch = 0.02) {
      const p = d.pose;
      sitPose(p, t * 0.6);
      // (bent a little to the fire, her hands together; the crowd's glance about is slower on her)
      p.lean = 0.04;
      for (const a of p.arms) [a.fwd, a.bend] = [0.42, 0.95];
      p.headYaw = look(p.headYaw * 0.5);
      p.headPitch = pitch;
      d.update();
    },
    dispose() {
      g.removeFromParent();
      g.traverse((o) => (o as THREE.Mesh).isMesh && !(o as THREE.InstancedMesh).isInstancedMesh && (o as THREE.Mesh).geometry.dispose());
    },
  };
}
export type Wick = ReturnType<typeof makeWick>;
