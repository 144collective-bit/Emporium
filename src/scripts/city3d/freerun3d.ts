/*
 * The free-run course, drawn (docs/emporium-plan.md Phase 12; the course and its rules freerun.ts): into the inside's
 * batch (complexinside3d.ts), nothing moving.
 *
 * - **The panes**: glass round the middle and across the band's ends, a thin light along each top.
 * - **The ledges**: dark blocks, a lit line along each top's edges (never a lit top: minimal bloom).
 * - **The drop**: a near-black floor laid a few millimetres over the slab (nothing flush), a fine hazard grid on it, its
 *   edges lit; the stepping stones and ledges stand up out of it.
 * - **The bars** to vault: a padded bar on two posts. **The beams** to duck: a bar across the band at the beam's
 *   height, on posts at the glass and the partition, striped.
 * - **The checkpoints**: a gate of two posts and a lit bar over the band, the start's and the finish's in the course's
 *   colours (no words, no numbers).
 */
import * as THREE from 'three';
import { Batch, PAL, toon } from './kit';
import { BEAM_DEEP, CHECKS, PIECES, freeTurn, freeY } from './freerun';
import { TOWERS } from './complex';

const main = TOWERS.find((t) => t.id === 'main')!;
type Rect = readonly [number, number, number, number];
let built = false;

export function freeCourse(b: Batch, low: boolean, steel: THREE.Material, light: (c: string) => THREE.Material, glass: THREE.Material) {
  if (built) return;
  built = true;
  /** A piece on floor `i`'s plate (x, z on it, y over the floor) into the world */
  const put = (geo: THREE.BufferGeometry, i: number, x: number, y: number, z: number) => geo.translate(x, freeY(i) + y, z).rotateY(freeTurn(i)).translate(main.cx, 0, main.cz);
  const boxOn = (i: number, r: Rect, y0: number, y1: number) => put(new THREE.BoxGeometry(r[2] - r[0], y1 - y0, r[3] - r[1]), i, (r[0] + r[2]) / 2, (y0 + y1) / 2, (r[1] + r[3]) / 2);
  /** Lit lines round a rect's edges at height y (thin: a line, never a slab) */
  const edges = (i: number, r: Rect, y: number, mat: THREE.Material, t = 0.014) => {
    const [x0, z0, x1, z1] = r;
    b.add(boxOn(i, [x0, z0 - t / 2, x1, z0 + t / 2], y, y + t), mat);
    b.add(boxOn(i, [x0, z1 - t / 2, x1, z1 + t / 2], y, y + t), mat);
    b.add(boxOn(i, [x0 - t / 2, z0, x0 + t / 2, z1], y, y + t), mat);
    b.add(boxOn(i, [x1 - t / 2, z0, x1 + t / 2, z1], y, y + t), mat);
  };
  const block = toon('#1d1f33');
  const blockSide = toon('#2b2e4a');
  const drop = toon('#08070d');
  const hazard = toon('#3c1030');
  const pad = toon('#ffd36a');
  const stripe = toon('#15131c');
  const gold = light('#ffd36a');
  const pink = light(PAL.magenta);
  const cyan = light(PAL.cyan);

  for (const p of PIECES) {
    const i = p.floor;
    const [x0, z0, x1, z1] = p.b;
    const across = x1 - x0 < z1 - z0;
    if (p.kind === 'pane') {
      b.add(boxOn(i, p.b, 0.004, p.h), glass);
      // (its frame's foot and a light along its top)
      b.add(boxOn(i, [x0 - 0.01, z0 - 0.01, x1 + 0.01, z1 + 0.01], 0, 0.06), steel);
      if (!low) b.add(boxOn(i, across ? [(x0 + x1) / 2 - 0.007, z0, (x0 + x1) / 2 + 0.007, z1] : [x0, (z0 + z1) / 2 - 0.007, x1, (z0 + z1) / 2 + 0.007], p.h, p.h + 0.014), cyan);
    } else if (p.kind === 'pit') {
      b.add(boxOn(i, p.b, 0.004, 0.012), drop);
      // (a fine hazard grid across it, and its edges lit)
      if (!low) {
        const along = !across;
        const [a0, a1] = along ? [x0, x1] : [z0, z1];
        for (let a = a0 + 0.3; a < a1 - 0.1; a += 0.3) b.add(boxOn(i, along ? [a - 0.008, z0, a + 0.008, z1] : [x0, a - 0.008, x1, a + 0.008], 0.012, 0.016), hazard);
      }
      edges(i, p.b, 0.012, pink);
    } else if (p.kind === 'ledge') {
      b.add(boxOn(i, p.b, 0.004, p.h - 0.03), blockSide);
      b.add(boxOn(i, [x0 + 0.005, z0 + 0.005, x1 - 0.005, z1 - 0.005], p.h - 0.03, p.h), block);
      edges(i, [x0 + 0.01, z0 + 0.01, x1 - 0.01, z1 - 0.01], p.h - 0.005, gold);
    } else if (p.kind === 'bar') {
      // (a padded bar on two posts, across the band)
      const [m, w] = across ? [(x0 + x1) / 2, z1 - z0] : [(z0 + z1) / 2, x1 - x0];
      const bar = across ? [x0, z0 + 0.06, x1, z1 - 0.06] : [x0 + 0.06, z0, x1 - 0.06, z1];
      b.add(boxOn(i, bar as unknown as Rect, p.h - 0.07, p.h), pad);
      for (const s of [0.06, w - 0.06]) {
        const r: Rect = across ? [m - 0.03, z0 + s - 0.03, m + 0.03, z0 + s + 0.03] : [x0 + s - 0.03, m - 0.03, x0 + s + 0.03, m + 0.03];
        b.add(boxOn(i, r, 0.004, p.h - 0.07), steel);
      }
    } else if (p.kind === 'beam') {
      // (a striped beam across the band at its height, on posts at either side, a light along its underside)
      const [m, w] = across ? [(x0 + x1) / 2, z1 - z0] : [(z0 + z1) / 2, x1 - x0];
      const n = low ? 3 : 7;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * w;
        const c = ((k + 1) / n) * w;
        const r: Rect = across ? [x0, z0 + a, x1, z0 + c] : [x0 + a, z0, x0 + c, z1];
        b.add(boxOn(i, r, p.h, p.h + BEAM_DEEP), k % 2 ? stripe : pad);
      }
      for (const s of [0.04, w - 0.04]) {
        const r: Rect = across ? [m - 0.035, z0 + s - 0.035, m + 0.035, z0 + s + 0.035] : [x0 + s - 0.035, m - 0.035, x0 + s + 0.035, m + 0.035];
        b.add(boxOn(i, r, 0.004, p.h + BEAM_DEEP), steel);
      }
      if (!low) b.add(boxOn(i, across ? [m - 0.006, z0, m + 0.006, z1] : [x0, m - 0.006, x1, m + 0.006], p.h - 0.012, p.h - 0.002), pink);
    }
  }
  // The checkpoints' gates: two posts at the band's edges and a lit bar over it (the start gold, the finish pink)
  CHECKS.forEach((c, k) => {
    const [x0, z0, x1, z1] = c.b;
    const mat = k === 0 ? gold : k === CHECKS.length - 1 ? pink : cyan;
    const across = x1 - x0 < z1 - z0;
    const top = 1.05;
    const [m, a, d] = across ? [(x0 + x1) / 2, z0, z1] : [(z0 + z1) / 2, x0, x1];
    for (const s of [a + 0.04, d - 0.04]) b.add(boxOn(c.floor, across ? [m - 0.03, s - 0.03, m + 0.03, s + 0.03] : [s - 0.03, m - 0.03, s + 0.03, m + 0.03], 0.004, top), steel);
    b.add(boxOn(c.floor, across ? [m - 0.02, a, m + 0.02, d] : [a, m - 0.02, d, m + 0.02], top, top + 0.03), mat);
    // (the start's and the finish's floor mark: a lit line across)
    if (k === 0 || k === CHECKS.length - 1) b.add(boxOn(c.floor, across ? [m - 0.02, a, m + 0.02, d] : [a, m - 0.02, d, m + 0.02], 0.004, 0.012), mat);
  });
}
