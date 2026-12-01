/*
 * The kart parks' stand-in karts, at a real kart's size (docs/vehicles-more-plan.md Phase 5): a few boxes and
 * cylinders for the fixed karts batched into the grounds (the paddock's tents, Riverside Raceway's workshop stands
 * and trolley, its hire karts), the Pocket Rocket's measurements (kartframe.ts) so they match the ones that drive.
 *
 * Kart space as karts.ts's: +x the nose, y up, the origin under its middle at `y0` (the chassis' underside; the
 * ground for a kart on its wheels, the stand's top for one lifted on a stand, its wheels hanging). `put` adds each
 * part, already placed, with the part's name for its material.
 */
import * as THREE from 'three';
import { KART_SHAPES, SEAT_X } from './kartframe';

export type MockPart = 'paint' | 'frame' | 'tyre' | 'metal';
const S = KART_SHAPES.rocket;

/** A real kart stand: a steel block about 50 cm high under the chassis' middle, and a trolley's deck (its height) */
export const KART_STAND = { l: 0.5, w: 0.34, h: 0.28 } as const;
export const KART_TROLLEY = { l: 0.62, w: 0.42, h: 0.18 } as const;

/** A racing kart: the chassis, pods, nose, rear bumper, seat, engine beside it, the wheel, four wheels (the front smaller) */
export function mockKart(put: (g: THREE.BufferGeometry, part: MockPart) => void, y0: number) {
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, part: MockPart) => put(new THREE.BoxGeometry(w, h, d).translate(x, y0 + y, z), part);
  const [ra, fa] = S.axles;
  box(fa - ra - 0.04, 0.03, 0.4, (ra + fa) / 2, 0.02, 0, 'frame');
  for (const z of [-1, 1]) box(S.pod.x1 - S.pod.x0, S.pod.h * 0.7, S.pod.z - 0.25, (S.pod.x0 + S.pod.x1) / 2, 0.012 + S.pod.h * 0.35, z * (0.25 + (S.pod.z - 0.25) / 2), 'paint');
  box(S.nose + 0.07, 0.07, 0.48, fa + (S.nose - 0.07) / 2, 0.045, 0, 'paint');
  box(0.06, 0.06, (S.track + S.tw / 2) * 2, ra - S.r - 0.045, 0.05, 0, 'frame');
  box(0.2, 0.05, 0.22, SEAT_X, S.seat - 0.02, 0, 'frame');
  put(new THREE.BoxGeometry(0.04, 0.26, 0.22).rotateZ(-0.34).translate(SEAT_X - 0.115, y0 + S.seat + 0.11, 0), 'frame');
  box(S.engine[0], S.engine[1], S.engine[2], SEAT_X - 0.03, 0.03 + S.engine[1] / 2, 0.2, 'metal');
  put(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 10).rotateZ(Math.PI / 2 - 0.55).translate(SEAT_X + 0.27, y0 + S.seat + 0.17, 0), 'frame');
  for (const [x, r, tw, track] of [
    [ra, S.r, S.tw, S.track],
    [fa, S.fr, S.ftw, S.ftrack],
  ])
    for (const z of [-track, track]) put(new THREE.CylinderGeometry(r, r, tw, 10).rotateX(Math.PI / 2).translate(x, y0 + r, z), 'tyre');
}

/** A hire kart (bigger and plainer than a racer, as a real one): a black bumper right round it, the livery's body, a high seat, the wheel, four wheels */
export const HIRE_KART = { l: 1.1, w: 0.86 } as const;
export function mockHireKart(put: (g: THREE.BufferGeometry, part: MockPart) => void) {
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, part: MockPart) => put(new THREE.BoxGeometry(w, h, d).translate(x, y, z), part);
  box(HIRE_KART.l, 0.08, HIRE_KART.w, 0, 0.07, 0, 'frame');
  box(0.95, 0.07, 0.62, 0, 0.13, 0, 'paint');
  box(0.24, 0.07, 0.26, -0.14, 0.17, 0, 'frame');
  put(new THREE.BoxGeometry(0.05, 0.28, 0.26).rotateZ(-0.3).translate(-0.27, 0.3, 0), 'frame');
  box(0.24, 0.09, 0.5, 0.36, 0.16, 0, 'paint');
  put(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 10).rotateZ(Math.PI / 2 - 0.55).translate(0.12, 0.33, 0), 'frame');
  for (const x of [-0.33, 0.33]) for (const z of [-0.34, 0.34]) put(new THREE.CylinderGeometry(0.085, 0.085, 0.1, 10).rotateX(Math.PI / 2).translate(x, 0.085, z), 'tyre');
}
