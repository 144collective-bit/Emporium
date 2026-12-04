/*
 * The laser tag arena drawn (docs/emporium-plan.md Phase 9; its layout is lasertag.ts): on the main tower's T5-7, its
 * cover (low walls with a thin neon line along the top, tall dark panels with a neon stripe down each long face), the open shafts
 * between the levels railed in glass and edged in neon on the floor, and the start's pad on T5. Fixed, all in the
 * inside's `Batch` (complexinside3d.ts); the drones, the beams and the blaster are the round's (lasertag-ui.ts).
 */
import * as THREE from 'three';
import { Batch, PAL, toon } from './kit';
import { COVER, LOW, TAG_START, TAG_VOIDS, onTag, tagStart, tagTurn, tagY } from './lasertag';

/** Each level's neon (T5, T6, T7) */
const LEVEL = [PAL.cyan, PAL.magenta, '#ffd36a'];

export function laserArena(b: Batch, low: boolean, glass: THREE.Material, cap: THREE.Material, light: (c: string) => THREE.Material) {
  const dark = toon('#1b1830');
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  /** A straight piece from a to c (world), `w` wide and `h` high, its foot at their height */
  const beam = (a: THREE.Vector3, c: THREE.Vector3, w: number, h: number, mat: THREE.Material) => {
    const d = c.clone().sub(a);
    const len = d.length();
    if (len < 1e-3) return;
    const geo = new THREE.BoxGeometry(w, h, len);
    geo.applyMatrix4(new THREE.Matrix4().lookAt(V(0, 0, 0), d, V(0, 1, 0))).translate((a.x + c.x) / 2, (a.y + c.y) / 2 + h / 2, (a.z + c.z) / 2);
    b.add(geo, mat);
  };
  /** A box on floor `i`'s plate: its middle at lx, lz, `w` by `d`, from `y0` over the floor, `h` high */
  const plate = (i: number, lx: number, lz: number, w: number, d: number, y0: number, h: number, mat: THREE.Material) => {
    const [x, z] = onTag(i, lx, lz);
    b.add(new THREE.BoxGeometry(w, h, d).rotateY(tagTurn(i)).translate(x, tagY(i) + y0 + h / 2, z), mat);
  };

  /* ----- The cover ----- */
  for (const q of COVER) {
    const neon = light(LEVEL[q.floor - 4]);
    const [x0, z0, x1, z1] = q.b;
    const [w, d] = [x1 - x0, z1 - z0];
    const [mx, mz] = [(x0 + x1) / 2, (z0 + z1) / 2];
    plate(q.floor, mx, mz, w, d, 0, q.h, dark);
    if (q.h <= LOW) {
      // (a low wall: a thin neon line down its top's middle, just over it; never the whole top lit)
      const along = w >= d;
      plate(q.floor, mx, mz, along ? w - 0.08 : 0.04, along ? 0.04 : d - 0.08, q.h + 0.006, 0.014, neon);
    } else if (!low) {
      // (a tall panel: a stripe down the middle of each long face, just off it)
      const along = w >= d;
      for (const s of [-1, 1]) {
        if (along) plate(q.floor, mx, mz + s * (d / 2 + 0.006), Math.min(0.06, w * 0.2), 0.012, 0.12, q.h - 0.24, neon);
        else plate(q.floor, mx + s * (w / 2 + 0.006), mz, 0.012, Math.min(0.06, d * 0.2), 0.12, q.h - 0.24, neon);
      }
    }
  }

  /* ----- The shafts: glass round their edge, a neon line at their foot ----- */
  for (const v of TAG_VOIDS) {
    const y = tagY(v.floor);
    const [x0, x1, z0, z1] = v.b;
    const pts = ([[x0, z0], [x1, z0], [x1, z1], [x0, z1]] as const).map(([lx, lz]) => {
      const [x, z] = onTag(v.floor, lx, lz);
      return V(x, y, z);
    });
    for (let k = 0; k < 4; k++) {
      const [a, c] = [pts[k], pts[(k + 1) % 4]];
      beam(a, c, 0.02, 0.55, glass);
      beam(a.clone().setY(y + 0.55), c.clone().setY(y + 0.55), 0.05, 0.035, cap);
      beam(a.clone().setY(y + 0.006), c.clone().setY(y + 0.006), 0.03, 0.012, light(LEVEL[v.floor - 4]));
    }
  }

  /* ----- The start's pad on T5, by the lift ----- */
  const at = tagStart();
  b.add(new THREE.CylinderGeometry(0.42, 0.46, 0.04, low ? 12 : 24).translate(at.x, at.y + 0.02, at.z), dark);
  b.add(new THREE.TorusGeometry(0.44, 0.016, 4, low ? 16 : 32).rotateX(Math.PI / 2).translate(at.x, at.y + 0.046, at.z), light(LEVEL[TAG_START.floor - 4]));
}
