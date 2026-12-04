/*
 * The east tower's rhythm hall and VR rooms, drawn (docs/emporium-plan.md Phase 13; laid out in eastfloors.ts): into
 * the inside's batch (complexinside3d.ts), nothing moving.
 *
 * - **A rhythm cabinet**: a dark body, its screen tilted back in a steel bezel (dark glass with its game's lines on it,
 *   never a lit face), a marquee on top with a thin strip of its game's colour, the control deck; the step pad in front
 *   on the floor, dark with a thin lit edge.
 * - **A VR booth**: a low round pad with a thin lit ring, a steel rail along its glass side on three posts, the headset
 *   hung on a post beside it.
 */
import * as THREE from 'three';
import { Batch, PAL, toon } from './kit';
import { BOOTH, BOOTHS, RHYTHM_CAB, RHYTHM_CABS, boothAt, eastTurn, eastY, rhythmPad } from './eastfloors';
import { TOWERS } from './complex';

const east = TOWERS.find((t) => t.id === 'east')!;
let built = false;

export function eastFloors(b: Batch, low: boolean, steel: THREE.Material, light: (c: string) => THREE.Material) {
  if (built) return;
  built = true;
  const body = toon('#16141f');
  const deck = toon('#24202e');
  const glassDark = toon('#0c1530');
  const pad = toon('#1c1a28');
  const headset = toon('#121016');
  const strip = { beat: light(PAL.cyan), orbit: light(PAL.magenta) } as const;
  const cyan = light(PAL.cyan);
  const gold = light('#ffd36a');

  /** A plate point (lx, lz) at height h on floor i, and a piece put there turned `ry` on the plate */
  const place = (geo: THREE.BufferGeometry, i: number, lx: number, h: number, lz: number, ry = 0) =>
    geo.rotateY(ry).translate(lx, eastY(i) + h, lz).rotateY(eastTurn(i)).translate(east.cx, 0, east.cz);

  for (const c of RHYTHM_CABS) {
    // (its own frame: +z out of its face toward the plate's middle, `a` along from its back)
    const ry = c.side === 1 ? Math.PI : 0;
    const put = (geo: THREE.BufferGeometry, u: number, h: number, a: number, m: THREE.Material) =>
      b.add(place(geo.translate(u, 0, a), c.floor, c.lx, h, c.side * RHYTHM_CAB.z, ry), m);
    const { w, d, h } = RHYTHM_CAB;
    // The body, the deck jutting out at waist height, the marquee
    put(new THREE.BoxGeometry(w, h, d), 0, h / 2, d / 2, body);
    put(new THREE.BoxGeometry(w - 0.04, 0.08, 0.22), 0, 0.9, d + 0.08, deck);
    put(new THREE.BoxGeometry(w, 0.16, d + 0.04), 0, h + 0.08, d / 2 - 0.02, body);
    // The screen, tilted back, in its bezel
    const sh = 0.44;
    const tilt = -0.2;
    put(new THREE.BoxGeometry(w - 0.1, sh + 0.04, 0.03).rotateX(tilt), 0, 1.16, d + 0.005, steel);
    put(new THREE.BoxGeometry(w - 0.14, sh, 0.01).rotateX(tilt), 0, 1.16, d + 0.026, glassDark);
    if (!low) {
      // (its marquee's strip, and its game's lines on the dark screen: three lanes, or a ring's quarter ticks)
      put(new THREE.BoxGeometry(w - 0.08, 0.016, 0.006), 0, h + 0.08, d + 0.006, strip[c.game]);
      if (c.game === 'beat') for (const k of [-1, 0, 1]) put(new THREE.BoxGeometry(0.008, sh * 0.8, 0.004).rotateX(tilt), k * 0.12, 1.16, d + 0.036, cyan);
      else
        for (const [du, dh] of [
          [0, 0.13],
          [0.13, 0],
          [0, -0.13],
          [-0.13, 0],
        ])
          put(new THREE.BoxGeometry(0.03, 0.03, 0.004).translate(du, dh, 0).rotateX(tilt), 0, 1.16, d + 0.036, strip.orbit);
    }
    // The step pad in front, its edge a thin light
    const [px, pz] = rhythmPad(c);
    const p = RHYTHM_CAB.pad;
    b.add(place(new THREE.BoxGeometry(p, 0.03, p), c.floor, px, 0.015, pz), pad);
    if (!low)
      for (const s of [-1, 1]) {
        b.add(place(new THREE.BoxGeometry(p, 0.012, 0.014), c.floor, px, 0.038, pz + s * (p / 2 - 0.02)), strip[c.game]);
        b.add(place(new THREE.BoxGeometry(0.014, 0.012, p - 0.06), c.floor, px + s * (p / 2 - 0.02), 0.038, pz), strip[c.game]);
      }
  }

  for (const bo of BOOTHS) {
    const [x, z] = boothAt(bo);
    // The pad, its ring of light
    b.add(place(new THREE.CylinderGeometry(BOOTH.r, BOOTH.r + 0.02, 0.05, low ? 16 : 28), bo.floor, x, 0.025, z), pad);
    if (!low) b.add(place(new THREE.TorusGeometry(BOOTH.r - 0.04, 0.008, 4, 32).rotateX(Math.PI / 2), bo.floor, x, 0.056, z), cyan);
    // The rail along its glass side, on three posts
    const rz = z + bo.side * (BOOTH.r + 0.09);
    b.add(place(new THREE.BoxGeometry(BOOTH.rail * 2, 0.05, 0.05), bo.floor, x, BOOTH.h, rz), steel);
    for (const u of [-1, 0, 1]) b.add(place(new THREE.BoxGeometry(0.04, BOOTH.h, 0.04), bo.floor, x + u * (BOOTH.rail - 0.03), BOOTH.h / 2, rz), steel);
    // The headset's post, and the headset hung on it
    const px = x - Math.sign(x) * (BOOTH.r + 0.16);
    b.add(place(new THREE.CylinderGeometry(0.03, 0.05, 1.2, 8), bo.floor, px, 0.6, z), steel);
    b.add(place(new THREE.BoxGeometry(0.2, 0.09, 0.12), bo.floor, px, 1.28, z), headset);
    if (!low) b.add(place(new THREE.BoxGeometry(0.16, 0.012, 0.006), bo.floor, px, 1.29, z + 0.064), gold);
    b.add(place(new THREE.TorusGeometry(0.09, 0.012, 4, 12, Math.PI), bo.floor, px, 1.3, z), headset);
  }
}
