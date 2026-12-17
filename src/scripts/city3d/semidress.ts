/*
 * The council semis round Degen's compound dressed (docs/semis-plan.md, the owner's ask, 2026-12-04: "give the semis
 * round the compound the treatment the terraces just had"): each half's own choices, seeded by its home's id
 * (`semi-3-a`, the left half as the street sees it; `-b` the right) so they're the same every time, and its front
 * boundary made solid. DOM-free, drawing-only (council3d.ts, the estate's lazy chunk; the solids joined there on the
 * main thread), tested in tests/semidress.test.ts.
 *
 * - Its front boundary: a clipped privet hedge (as they were), a low coped brick wall or a low timber picket fence,
 *   across its half of the pair's frontage, gapped at its path (the wall's and the fence's gate open in the gap).
 * - Its front garden: lawn (as they were), paved, gravel, or lawn with a planted border inside the boundary.
 * - Its windows: curtains half drawn (the terraces' colours), nets or blinds; a window box under the front bedroom's.
 * - Out front: pots by the door, a hanging basket (where there's no porch), a mat, the wheelie bins inside the
 *   boundary, a bike against the house now and then, a satellite dish high on the end wall on a few.
 * - At the back: a canopy over the back door on some, a bench on the patio, a bird feeder.
 *
 * Positions are in a pair's own frame (`inLot`: u along its front, to the right from the street; v out of it), the
 * drawn pair's x stretched to its frontage: `at(s, x, v)` is the point x along the drawn pair (6.8 wide), v out.
 */
import { SEMI, SEMIS, type Semi } from './council';
import { inLot, plots } from './villageplots';
import { CURTAINS, rollsOf } from './terracedress';
import type { Box } from './solids';
import type { ClimbSeg } from './climbable';

type Pt = [number, number];

export { CURTAINS };
export type Boundary = 'hedge' | 'wall' | 'picket';
export type Floor = 'lawn' | 'paved' | 'gravel' | 'border';
export type Window = 'curtains' | 'nets' | 'blinds';

/** The drawn pair's width (council3d.ts `SW`): every x below is along it, stretched to the pair's own frontage */
export const SW = 6.8;
export const FRONT = {
  /** The boundary's line, out from the house (the hedge's, as it stood) */
  line: SEMI.front - 0.35,
  /** Half the gap at the path (the gate's opening), the gate piers' size, how far in from the pair's ends it stops */
  gateHalf: 0.45,
  pier: 0.22,
  end: 0.06,
  /** The boundary's heights over the garden's ground, and its thickness */
  height: { hedge: 0.7, wall: 0.5, picket: 0.7 } as Record<Boundary, number>,
  thick: { hedge: 0.5, wall: 0.12, picket: 0.06 } as Record<Boundary, number>,
  /** The door's middle along the drawn pair (each half's at its outer end) */
  door: SW / 2 - 0.75,
  /** A wheelie bin's size (across, deep, tall) */
  bin: { w: 0.5, d: 0.55, h: 0.92 },
} as const;

export interface SemiDress {
  home: string;
  semi: string;
  /** Its half: -1 the left (`-a`), 1 the right (`-b`) */
  side: -1 | 1;
  boundary: Boundary;
  floor: Floor;
  window: Window;
  curtain: number;
  windowBox: boolean;
  pots: number;
  basket: boolean;
  bins: number;
  bike: boolean;
  dish: boolean;
  backCanopy: boolean;
  /** The bench on its patio (its middle, and the way it faces: towards the house), or none */
  bench: { at: Pt; rot: number } | null;
  feeder: Pt | null;
}

/** A point of a pair: x along the drawn pair (stretched to its frontage), v out of its front */
export const at = (s: Semi, x: number, v: number): Pt => inLot(s, x * (s.w / SW), v);

const near = (p: Pt, q: Pt) => Math.hypot(p[0] - q[0], p[1] - q[1]);

function dressOf(s: Semi, side: -1 | 1): SemiDress {
  const home = `${s.id}-${side < 0 ? 'a' : 'b'}`;
  const r = rollsOf(`semi:${home}`);
  const pick = <T>(list: readonly T[], weights: readonly number[]): T => {
    const x = r() * weights.reduce((t, w) => t + w, 0);
    let a = 0;
    for (let i = 0; i < list.length; i++) if (x < (a += weights[i])) return list[i];
    return list[list.length - 1];
  };
  const boundary = pick(['hedge', 'wall', 'picket'] as const, [4, 3, 3]);
  const floor = pick(['lawn', 'paved', 'gravel', 'border'] as const, [4, 2, 3, 3]);
  const window = pick(['curtains', 'nets', 'blinds'] as const, [4, 4, 2]);
  const curtain = Math.floor(r() * CURTAINS.length);
  const windowBox = r() < 0.3;
  const pots = r() < 0.6 ? (r() < 0.5 ? 1 : 2) : 0;
  const basket = !s.porch[side < 0 ? 0 : 1] && r() < 0.45;
  const bins = r() < 0.75 ? (r() < 0.55 ? 2 : 1) : 0;
  const bike = r() < 0.18;
  const dish = r() < 0.25;
  const backCanopy = r() < 0.4;
  const wantsBench = r() < 0.5;
  const wantsFeeder = r() < 0.35;
  // At the back, on the patio (villageplots.ts lays it), clear of its line, shed and trees
  const P = plots();
  const patio = P.patios.find((p) => p.home === home);
  const things = [...P.lines, ...P.sheds, ...P.trees].filter((t) => t.home === home).map((t) => t.at);
  const clear = (p: Pt, d: number) => things.every((q) => near(p, q) > d);
  const k = side;
  let bench: SemiDress['bench'] = null;
  if (wantsBench && patio) {
    // (at the patio's far edge, under the back window's side, facing the house)
    const c = at(s, k * 1.35, -SEMI.depth - 0.95);
    if (clear(c, 1.6)) bench = { at: c, rot: Math.atan2(s.face[0], s.face[1]) };
  }
  let feeder: Pt | null = null;
  if (wantsFeeder && patio) {
    const c = at(s, k * 0.55, -SEMI.depth - 1.75);
    if (clear(c, 1.4)) feeder = c;
  }
  return { home, semi: s.id, side, boundary, floor, window, curtain, windowBox, pots, basket, bins, bike, dish, backCanopy, bench, feeder };
}

/** Every half's dress */
export const SEMI_DRESS: SemiDress[] = SEMIS.flatMap((s) => [dressOf(s, -1), dressOf(s, 1)]);
export const SEMI_DRESS_OF = new Map(SEMI_DRESS.map((d) => [d.home, d]));

/** A half's front boundary's runs either side of its gate (in the drawn pair's x, at the boundary's line): from the
 * pair's end to the gate, and from the gate to the middle (the two halves' meet there, 2 cm apart) */
export function frontRunsX(side: -1 | 1): [number, number][] {
  const k = side;
  const [outer, mid] = [k * (SW / 2 - FRONT.end), k * 0.01];
  const [g0, g1] = [k * (FRONT.door + FRONT.gateHalf), k * (FRONT.door - FRONT.gateHalf)];
  return [[outer, g0], [g1, mid]];
}
/** The same in the world */
export function frontRuns(s: Semi, side: -1 | 1): [Pt, Pt][] {
  return frontRunsX(side).map(([a, c]) => [at(s, a, FRONT.line), at(s, c, FRONT.line)]);
}

const GROUND = 0.15;
const SOLID_STEP = 0.2;
const SOLID_HALF = 0.07;
/** The front boundaries solid (the owner's pick: solid, the gates open), a chain of small boxes along each run, on the
 * ground (lifted with it: solids.ts); joined on the main thread as the estate's chunk loads (council3d.ts) */
/** ...and each run with its boxes, to go over (docs/climb-plan.md Phase 3; a hedge's three chains one run, as thick as it's drawn) */
export const FRONT_RUNS: ClimbSeg[] = [];
export const FRONT_SOLIDS: Box[] = (() => {
  const out: Box[] = [];
  for (const d of SEMI_DRESS) {
    const s = SEMIS.find((q) => q.id === d.semi)!;
    const top = GROUND + FRONT.height[d.boundary] + 0.04;
    const runs = frontRuns(s, d.side).map(([a, b]): ClimbSeg => ({ kind: 'wall', a, b, t: Math.max(FRONT.thick[d.boundary], SOLID_HALF * 2), boxes: [] }));
    // (a hedge three chains across its width: never into its leaves, and its gate's gap as wide as the wall's)
    const offs = d.boundary === 'hedge' ? [-0.15, 0, 0.15] : [0];
    for (const o of offs)
      frontRunsX(d.side)
        .map(([xa, xc]) => [at(s, xa, FRONT.line + o), at(s, xc, FRONT.line + o)])
        .forEach(([a, c], r) => {
          const n = Math.max(1, Math.ceil(near(a, c) / SOLID_STEP));
          for (let i = 0; i <= n; i++) {
            const [x, z] = [a[0] + ((c[0] - a[0]) * i) / n, a[1] + ((c[1] - a[1]) * i) / n];
            const box: Box = [x - SOLID_HALF, z - SOLID_HALF, x + SOLID_HALF, z + SOLID_HALF, top];
            out.push(box);
            runs[r].boxes.push(box);
          }
        });
    FRONT_RUNS.push(...runs);
  }
  return out;
})();
