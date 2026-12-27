/*
 * The fountain show's jets (docs/strip-plan.md Phase 3): where each stands in the Gondolier's lake and how high it plays
 * at each second of the show (stripmarks.ts `SHOW`, `showAt()`). DOM-free, apart from stripmarks.ts because only the
 * Strip's chunk (stripmarks3d.ts) draws them: the start-up code doesn't carry it.
 */
import { resortOf } from './resorts';
import { SHOW, clamp01, smooth } from './stripmarks';

/* ---------- The fountain show ---------- */

const LAKE = resortOf('gondolier')!.water[0];

export type JetKind = 'row' | 'shooter';

export interface Jet {
  x: number;
  z: number;
  kind: JetKind;
  /** Front row 0, back row 1, the shooters 2 */
  row: 0 | 1 | 2;
  /** Along the lake, 0 at its west end, 1 at its east */
  p: number;
}

/** How high each kind reaches at its most (tiles over the water) */
export const JET_MAX: Record<JetKind, number> = { row: 4, shooter: 11 };

export const JET_GAP = 0.9;

export const JETS: Jet[] = (() => {
  const [x0, z0, x1, z1] = LAKE;
  const out: Jet[] = [];
  const along = (x: number) => (x - x0) / (x1 - x0);
  for (const [row, z, off] of [
    [0, z0 + 1.1, 0],
    [1, z1 - 1.1, JET_GAP / 2],
  ] as [0 | 1, number, number][])
    for (let x = x0 + 1.2 + off; x <= x1 - 1.2; x += JET_GAP) out.push({ x, z, kind: 'row', row, p: along(x) });
  const mid = (z0 + z1) / 2;
  for (let k = 0; k < 5; k++) {
    const x = x0 + 2.5 + (k * (x1 - x0 - 5)) / 4;
    out.push({ x, z: mid, kind: 'shooter', row: 2, p: along(x) });
  }
  return out;
})();

/** The moment shown under reduced motion (the crescendo) */
export const SHOW_STILL = 38;

/** Each jet's height (tiles) at second `s` of the show (0 outside it), into `out` */
export function jetHeights(s: number, out = new Float32Array(JETS.length)): Float32Array {
  if (s < 0 || s >= SHOW.length) return out.fill(0);
  // (in at the start, out at the end)
  const env = smooth(0, 3, s) * (1 - smooth(SHOW.length - 4, SHOW.length, s));
  const m = Math.min(5, Math.floor(s / SHOW.move));
  const u = s - m * SHOW.move;
  JETS.forEach((j, i) => {
    let h = 0;
    const shooter = j.kind === 'shooter';
    const k = JETS.filter((q) => q.kind === 'shooter').indexOf(j);
    switch (m) {
      // A wave running along the rows, the back row half a beat behind
      case 0:
        h = shooter ? 0 : 0.2 + 0.8 * Math.max(0, Math.sin(j.p * 9 - s * 3 - j.row * 1.4));
        break;
      // The rows taking turns, a gentle ripple along each
      case 1:
        h = shooter ? 0.25 : (0.5 + 0.5 * Math.sin(s * 2.4 + j.row * Math.PI)) * (0.75 + 0.25 * Math.sin(j.p * 12));
        break;
      // A sweep: the front row filling from the west, the back row from the east
      case 2: {
        const fill = u / (SHOW.move * 0.7);
        const p = j.row === 1 ? 1 - j.p : j.p;
        h = shooter ? 0.15 : p < fill ? 0.9 : 0.12;
        break;
      }
      // The shooters firing in turn over a low wave
      case 3:
        h = shooter ? (Math.floor(u * 1.6) % 5 === k ? 1 : 0.15) : 0.3 + 0.2 * Math.sin(j.p * 7 - s * 2);
        break;
      // The crescendo: everything climbing
      case 4:
        h = shooter ? 0.5 + 0.5 * smooth(0, SHOW.move, u) : 0.75 + 0.2 * Math.sin(s * 4 + j.p * 10);
        break;
      // The finale: everything at its height, then the fall
      default:
        h = shooter ? 1 : 0.95;
    }
    out[i] = clamp01(h) * env * JET_MAX[j.kind];
  });
  return out;
}
