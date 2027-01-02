/*
 * What shots stop on, for the game server (docs/guide/multiplayer.md): the city's solid boxes and its ground's height,
 * worked out once by scripts/shotworld.mjs and bundled as plain data. The server can't load solids.ts: that brings the
 * whole city's layout with it, seconds of work as the Worker starts, where Cloudflare allows one. No DOM, no scene code,
 * and nothing here may import the city's layout (types aside).
 */
import { BoxGrid, stopOnBoxes } from '../city3d/boxgrid';
import type { Box } from '../city3d/solids';

/** The ground's height on a square lattice: `n` by `n` from `from` (x and z alike), `step` tiles apart, row by row along x. `h`: centimetres; a negative number is a run of that many zeros */
export interface GroundGrid {
  from: number;
  step: number;
  n: number;
  h: number[];
}
export interface ShotWorldData {
  boxes: number[][];
  ground: GroundGrid;
  /** The gun stores' counters (the Armoury's, Trench Arms' hatch) */
  counters: { x: number; z: number }[];
}

/** Shots stop this far over the ground */
const PAD = 0.1;

type P3 = { x: number; y: number; z: number };

/** The lattice's heights, packed: `at(i, j)` the height in tiles at its i-th x and j-th z */
export function packGround(from: number, step: number, n: number, at: (x: number, z: number) => number): GroundGrid {
  const h: number[] = [];
  let zeros = 0;
  const flush = () => {
    if (zeros) h.push(-zeros);
    zeros = 0;
  };
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const cm = Math.max(0, Math.round(at(from + i * step, from + j * step) * 100));
      if (!cm) zeros++;
      else {
        flush();
        h.push(cm);
      }
    }
  flush();
  return { from, step, n, h };
}

export function createShotWorld(data: ShotWorldData) {
  const { from, step, n, h } = data.ground;
  const cm = new Uint16Array(n * n);
  let k = 0;
  let top = 0;
  for (const v of h) {
    if (v < 0) k -= v;
    else {
      cm[k++] = v;
      top = Math.max(top, v / 100);
    }
  }
  if (k !== n * n) throw new Error(`shotworld: ${k} heights for a lattice of ${n * n}`);
  const grid = new BoxGrid(data.boxes as unknown as Box[]);

  /** The ground's height at x, z (0 off the lattice) */
  function groundAt(x: number, z: number) {
    const u = (x - from) / step;
    const v = (z - from) / step;
    const i = Math.floor(u);
    const j = Math.floor(v);
    if (i < 0 || j < 0 || i >= n - 1 || j >= n - 1) return 0;
    const a = j * n + i;
    const fu = u - i;
    const fv = v - j;
    return ((cm[a] * (1 - fu) + cm[a + 1] * fu) * (1 - fv) + (cm[a + n] * (1 - fu) + cm[a + n + 1] * fu) * fv) / 100;
  }

  /** solids.ts `rayBoxes()`, on this data: how far along a ray (`dir` of length 1) the first building or the ground is, at most `max` */
  function ray(o: P3, dir: P3, max: number) {
    let t = max;
    if (dir.y < 0) t = Math.min(t, (o.y - 0.1) / -dir.y);
    // (marched as rolls.ts `rollsAlong()` is, the last step above the ground the answer: the browser's own shots stop there)
    if (Math.min(o.y, o.y + dir.y * t) <= top + PAD) {
      const steps = Math.min(400, Math.max(2, Math.ceil(t / 0.5)));
      let prev = 0;
      for (let s = 0; s <= steps; s++) {
        const d = (t * s) / steps;
        const y = o.y + dir.y * d;
        if (y < top + PAD && y < groundAt(o.x + dir.x * d, o.z + dir.z * d) + PAD) {
          t = s === 0 ? d : prev;
          break;
        }
        prev = d;
      }
    }
    return stopOnBoxes(grid.alongRay(o, dir, t), o, dir, t);
  }
  return { ray, groundAt, counters: data.counters };
}
