/*
 * The Trenches' piles of trash bags (grit.ts has the rest of its grit). DOM-free, and apart because nothing of them is
 * solid: only grit3d.ts draws them, in the district's chunk, so the start-up code doesn't carry it.
 */
import type { Pt } from './downtown';
import { rows } from './projects';
import { hash, DUMPSTER, DUMPSTERS } from './grit';

/** A pile of trash bags: its middle, how many, how far it spreads */
export interface Trash {
  x: number;
  z: number;
  n: number;
  r: number;
}

export const TRASH: Trash[] = (() => {
  const out: Trash[] = [];
  // Beside each dumpster, at its end
  for (const d of DUMPSTERS) {
    const [x0, z0, x1, z1] = d.rect;
    const along: Pt = d.n[0] ? [0, 1] : [1, 0];
    const half = DUMPSTER.l / 2 + 0.45;
    const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
    out.push({ x: cx + along[0] * half, z: cz + along[1] * half, n: 4 + Math.floor(hash(cx, cz) * 3), r: 0.4 });
  }
  // A little way into some of the rows' alleys, against a wall
  const laid = rows();
  for (const a of laid.alleys) {
    const [x0, z0, x1, z1] = a.box;
    if (hash(x0, z0) < 0.35) continue;
    const alongX = x1 - x0 > z1 - z0;
    const [bx, bz] = [a.bollards.reduce((s, p) => s + p[0], 0) / a.bollards.length, a.bollards.reduce((s, p) => s + p[1], 0) / a.bollards.length];
    const w = alongX ? z1 - z0 : x1 - x0;
    if (w < 1) continue;
    // From the end with the bollards (the street), 1.6 in
    const fromLow = alongX ? Math.abs(bx - x0) < Math.abs(bx - x1) : Math.abs(bz - z0) < Math.abs(bz - z1);
    const a0 = alongX ? (fromLow ? x0 + 1.6 : x1 - 1.6) : fromLow ? z0 + 1.6 : z1 - 1.6;
    const side = (alongX ? z0 : x0) + 0.32;
    out.push(alongX ? { x: a0, z: side, n: 3, r: 0.28 } : { x: side, z: a0, n: 3, r: 0.28 });
  }
  return out;
})();
