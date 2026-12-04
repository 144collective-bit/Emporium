/*
 * The east tower's sim rigs, drawn (docs/emporium-plan.md Phase 13; the rigs simrig.ts): into the inside's batch
 * (complexinside3d.ts), nothing moving. Each rig: a dark base plate with a thin light along its sides, a bucket seat
 * on a frame at its back, the pedal box, the wheel on its column, and three screens round the front on a steel
 * bezel, the middle one square on and the sides turned in. The screens are dark glass with the road drawn on them
 * as a few thin lines (never a lit face: minimal bloom).
 */
import * as THREE from 'three';
import { Batch, PAL, toon } from './kit';
import { RIG, RIGS, simTurn, simY } from './simrig';
import { TOWERS } from './complex';

const east = TOWERS.find((t) => t.id === 'east')!;
let built = false;

export function simRigs(b: Batch, low: boolean, steel: THREE.Material, light: (c: string) => THREE.Material) {
  if (built) return;
  built = true;
  const base = toon('#16141f');
  const seat = toon('#24202e');
  const seatTrim = toon('#6a1446');
  const screen = toon('#0c1530');
  const wheel = toon('#121016');
  const cyan = light(PAL.cyan);
  const pink = light(PAL.magenta);

  for (const r of RIGS) {
    /** A piece in the rig's own frame (u across, h up, a along from its back toward the screens) into the world */
    const put = (geo: THREE.BufferGeometry, u: number, h: number, a: number) =>
      geo
        .translate(u, h, a)
        .rotateY(r.side === 1 ? 0 : Math.PI)
        .translate(r.lx, simY(r.floor), r.side * (RIG.z - RIG.l / 2))
        .rotateY(simTurn(r.floor))
        .translate(east.cx, 0, east.cz);
    const box = (w: number, hh: number, d: number, u: number, h: number, a: number, m: THREE.Material) => b.add(put(new THREE.BoxGeometry(w, hh, d), u, h, a), m);

    // The base plate, lights along its sides
    box(RIG.w, 0.06, RIG.l, 0, 0.03, RIG.l / 2, base);
    if (!low) for (const s of [-1, 1]) box(0.014, 0.014, RIG.l - 0.1, s * (RIG.w / 2 - 0.02), 0.067, RIG.l / 2, pink);
    // The seat: its frame, the bucket, its back leaning back, a trim along the back's top
    box(0.36, 0.22, 0.4, 0, 0.17, RIG.seat, steel);
    box(0.5, 0.1, 0.48, 0, 0.33, RIG.seat, seat);
    for (const s of [-1, 1]) box(0.07, 0.12, 0.46, s * 0.22, 0.42, RIG.seat, seat);
    b.add(put(new THREE.BoxGeometry(0.5, 0.62, 0.1).rotateX(-0.22), 0, 0.68, RIG.seat - 0.26), seat);
    b.add(put(new THREE.BoxGeometry(0.5, 0.03, 0.105).rotateX(-0.22), 0, 0.99, RIG.seat - 0.33), seatTrim);
    // The pedal box and the wheel on its column
    box(0.42, 0.14, 0.2, 0, 0.13, RIG.l - 0.42, steel);
    b.add(put(new THREE.CylinderGeometry(0.03, 0.03, 0.62, 6).rotateX(0.5), 0, 0.36, 1.08), steel);
    b.add(put(new THREE.TorusGeometry(0.14, 0.022, 6, low ? 12 : 20).rotateX(-0.5), 0, 0.64, 0.9), wheel);
    // The screens: the middle square on, the sides turned in, on a bezel; the road on each as thin lines
    const sw = 0.62;
    const sh = 0.38;
    const front = RIG.l - 0.06;
    for (const s of [-1, 0, 1]) {
      const turn = s * 0.62;
      const cu = s * (sw / 2 + sw / 2 * Math.cos(turn));
      const ca = front - Math.abs(s) * (sw / 2) * Math.sin(Math.abs(turn));
      const pane = (w: number, hh: number, d: number, du: number, dh: number, da: number, m: THREE.Material) =>
        b.add(put(new THREE.BoxGeometry(w, hh, d).translate(du, dh, da).rotateY(-turn), cu, RIG.screen, ca), m);
      pane(sw + 0.04, sh + 0.04, 0.04, 0, 0, 0.02, steel);
      pane(sw, sh, 0.01, 0, 0, -0.006, screen);
      if (!low) {
        // (the road: its edges running in to the horizon, the horizon line)
        pane(sw * 0.9, 0.008, 0.004, 0, 0.04, -0.014, cyan);
        for (const e of [-1, 1]) b.add(put(new THREE.BoxGeometry(0.008, 0.2, 0.004).rotateZ(e * 0.7).translate(e * 0.09, -0.06, -0.014).rotateY(-turn), cu, RIG.screen, ca), pink);
      }
    }
    // (the screens' stand)
    box(0.08, RIG.screen - 0.2, 0.08, 0, (RIG.screen - 0.2) / 2 + 0.06, front + 0.02, steel);
  }
}
