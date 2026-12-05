/**
 * The Rampart's court along Fennel Way (docs/endswood-repair-plan.md Phase 2, the owner's call, 2026-12-03: the semis
 * that stood on the flats' paving taken out, the ground the flats' own). Two planted beds between the slab and the
 * road, a pavement's width back from the kerb, their edges wandering and their ends rounded; a few trees in them, a
 * path worn across the longer one from the stair cage to the road, benches on the paving facing them. No place, no
 * sign. DOM-free, the chunk's (southblocks3d.ts draws it; tests/rampartcourt.test.ts); its solids join the grids when
 * the chunk loads.
 */
import { FENNEL_WAY, type Pt } from './south';

type Box = [number, number, number, number, number];

export const RAMPART_COURT = {
  /** How far back from the kerb a bed starts (the pavement), how deep it is at its middle, how much that wanders */
  back: 2.8,
  depth: 4.4,
  wander: 0.9,
  /** A tree's trunk and crown; a bench's reach */
  trunkH: 2.2,
  crown: 1.5,
  bench: 0.7,
  /** The worn path's width */
  worn: 0.8,
} as const;

interface Bed {
  ring: Pt[];
  trees: Pt[];
  benches: { x: number; z: number; yaw: number }[];
  /** The path worn across it, kerb side to slab side */
  worn: Pt[] | null;
}

/** A bed along Fennel Way's north side between two x's: where its trees stand (0..1 along), its benches, its worn path */
function bed(x0: number, x1: number, trees: number[], benches: number[], worn: number | null, phase: number, depth: number = RAMPART_COURT.depth): Bed {
  const line = FENNEL_WAY.pts.filter((p) => p[0] >= x0 && p[0] <= x1);
  const n = line.length;
  // (north of the road: the side its line's left or right has the lesser z)
  const norm = (i: number): Pt => {
    const [a, c] = [line[Math.max(0, i - 1)], line[Math.min(n - 1, i + 1)]];
    const l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
    const m: Pt = [(c[1] - a[1]) / l, -(c[0] - a[0]) / l];
    return m[1] < 0 ? m : [-m[0], -m[1]];
  };
  const C = RAMPART_COURT;
  const near = FENNEL_WAY.half + C.back;
  // (rounded at its ends, wandering between)
  const deep = (i: number) => Math.sqrt(Math.sin(Math.PI * (0.03 + (0.94 * i) / (n - 1)))) * (depth + C.wander * (depth / C.depth) * Math.sin(i * 0.8 + phase));
  const at = (t: number, across: number): Pt => {
    const i = Math.round(t * (n - 1));
    const m = norm(i);
    const d = near + deep(i) * across;
    return [line[i][0] + m[0] * d, line[i][1] + m[1] * d];
  };
  const idx = line.map((_, i) => i);
  const ring = [...idx.map((i) => at(i / (n - 1), 0)), ...idx.reverse().map((i) => at(i / (n - 1), 1))];
  return {
    ring,
    trees: trees.map((t) => at(t, 0.5)),
    benches: benches.map((t) => {
      const i = Math.round(t * (n - 1));
      const m = norm(i);
      const d = near + deep(i) + 0.9;
      // (its front to the bed and the road beyond)
      return { x: line[i][0] + m[0] * d, z: line[i][1] + m[1] * d, yaw: Math.atan2(-m[0], -m[1]) };
    }),
    worn: worn === null ? null : [at(worn, -0.05), at(worn, 1.05)],
  };
}

/** The beds: the longer west of the way through from the slab's stairs, the shorter east of it, one by the centre */
export const COURT_BEDS: Bed[] = [
  bed(-167, -142, [0.2, 0.42, 0.85], [0.3, 0.78], 0.62, 0),
  bed(-136, -118, [0.3, 0.7], [0.5], null, 2),
  // (and a narrower one west of the community centre, where the paving is a strip: it stood bare)
  bed(-212, -188, [0.3, 0.7], [], null, 4, 2.4),
];

/** What's solid: the trees' trunks and the benches */
export const RAMPART_COURT_SOLIDS: Box[] = COURT_BEDS.flatMap((b): Box[] => [
  ...b.trees.map(([x, z]): Box => [x - 0.18, z - 0.18, x + 0.18, z + 0.18, RAMPART_COURT.trunkH]),
  ...b.benches.map((q): Box => [q.x - RAMPART_COURT.bench, q.z - RAMPART_COURT.bench, q.x + RAMPART_COURT.bench, q.z + RAMPART_COURT.bench, 0.8]),
]);
