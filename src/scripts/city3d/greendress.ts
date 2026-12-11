/*
 * Aldwyn's Green's green (docs/green-plan.md): where everything on it stands, DOM-free, the same every time. The
 * green is the open tip of the bungalows' block `south-b11` where Thorn Street, Church Road and Gate Lane meet, between
 * bungalow 0's and bungalow 7's side fences (`GREEN_RING`, written out and checked against the plots by
 * tests/greendress.test.ts). On it: the lawn mown in stripes, gravel paths in from the south tip and Gate Lane's side
 * to a ring round a stone cross (no words), three benches facing it (Degen sits on them: `BENCHES` in pedestrians.ts),
 * a bin, a tree in the north corner, white posts along the roads, bunting from the tree and two poles to the cross's
 * head, two sitters and a walker by day. green3d.ts draws it, a district of its own (districts.ts id `green`).
 */
import { distTo, inside, lengthOf, pointAlong } from './streetfaces';
import { southLift } from './southground';
import type { Pt } from './south';
import type { Idle } from './idle';
import type { ParkPerson } from './parklife';
import type { Box } from './solids';

/** The slab the people's feet are on before the land's lift (groundheight.ts `SLAB`) */
const SLAB = 0.15;

/** The green's outline: bungalow 0's side fence, bungalow 7's, then the block's edge along Thorn Street, Church Road and
 * Gate Lane (villageplots.ts's fences and south.ts's block, as laid) */
export const GREEN_RING: Pt[] = [
  [-235.96, 440.13],
  [-238.19, 439.01],
  [-247.9, 434.21],
  [-253.96, 443.39],
  [-255.3, 445.5],
  [-254.07, 446.4],
  [-252.97, 447.2],
  [-251.54, 448.22],
  [-250.2, 447.78],
  [-247.49, 446.91],
  [-244.74, 446.05],
  [-241.99, 445.2],
  [-239.3, 444.38],
  [-237.77, 443.92],
  [-237.42, 443.2],
  [-236.88, 442.06],
  [-236.27, 440.78],
];
/** The gardens' stretch of the outline (bungalow 0's side fence, bungalow 7's and its front wall's end); the rest is
 * along the roads */
export const FENCE_SIDE: Pt[] = GREEN_RING.slice(0, 5);
export const ROAD_SIDE: Pt[] = [...GREEN_RING.slice(4), GREEN_RING[0]];
/** Its land, for the district (districts.ts) and the site */
export const GREEN_LAND: [number, number, number, number] = [-258, 431, -233, 451];

/** The lawn's and its pieces' ground (the block's grass, at the slab) and their feet */
export const GROUND = SLAB;
export const footY = (p: Pt) => GROUND + southLift(p[0], p[1]);
const face = (from: Pt, to: Pt) => Math.atan2(to[0] - from[0], to[1] - from[1]);
const polar = (c: Pt, a: number, r: number): Pt => [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r];
const DEG = Math.PI / 180;

/** How far a point is inside the green (negative: outside) */
export const inGreen = (p: Pt) => (inside(GREEN_RING, p) ? 1 : -1) * distTo(GREEN_RING, p, true);

/* ---------- The cross ---------- */

/** The middle of the green's widest circle */
export const CROSS: Pt = [-245.15, 440.2];
/** Its three square steps (half widths, each `STEP_H` high), the shaft (its foot's and top's half widths, its height
 * over the top step) and the head (the arms' half span and half thickness, the top's height over the arms) */
export const CROSS_DIMS = {
  steps: [0.8, 0.58, 0.36],
  stepH: 0.17,
  shaft: { foot: 0.15, top: 0.11, h: 2.25 },
  head: { span: 0.42, half: 0.1, top: 0.34 },
} as const;
/** The head's arms' height over the ground (the bunting's ends there) */
export const ARMS_Y = CROSS_DIMS.steps.length * CROSS_DIMS.stepH + CROSS_DIMS.shaft.h - CROSS_DIMS.head.top / 2;
/** The whole cross's height over the ground */
export const CROSS_H = CROSS_DIMS.steps.length * CROSS_DIMS.stepH + CROSS_DIMS.shaft.h + CROSS_DIMS.head.half;
/** The flower bed round the lowest step (its outer half width) */
export const BED = 1.05;

/* ---------- The paths ---------- */

/** The gravel ring round the bed (its middle's radius and half width) */
export const RING = { r: 1.55, half: 0.4 };
export const PATH_HALF = 0.45;
/** The way in from the south tip, from Gate Lane's side: from the green's edge to the ring */
const TIP_IN: Pt = [-251.3, 447.75];
const EAST_IN: Pt = [-237.5, 443.0];
const toRing = (from: Pt): Pt => {
  const d = Math.hypot(from[0] - CROSS[0], from[1] - CROSS[1]);
  return [CROSS[0] + ((from[0] - CROSS[0]) / d) * RING.r, CROSS[1] + ((from[1] - CROSS[1]) / d) * RING.r];
};
export const PATHS: Pt[][] = [
  [TIP_IN, toRing(TIP_IN)],
  [EAST_IN, toRing(EAST_IN)],
];
/** Is a point on a path or the ring (with a margin) */
export const onPath = (p: Pt, m = 0) =>
  PATHS.some((l) => distTo(l, p) < PATH_HALF + m) || Math.abs(Math.hypot(p[0] - CROSS[0], p[1] - CROSS[1]) - RING.r) < RING.half + m;

/* ---------- The seats and the tree ---------- */

/** The benches round the cross, facing it (`ry`: the way the sitter faces, 0 is +z): their backs to Church Road, to
 * bungalow 0's fence and to bungalow 7's */
const BENCH_R = 2.75;
export const BENCHES_ON_GREEN: { x: number; z: number; ry: number }[] = [75, -32, 192].map((a) => {
  const p = polar(CROSS, a * DEG, BENCH_R);
  return { x: p[0], z: p[1], ry: face(p, CROSS) };
});
/** A bench's size: its half length and half depth, its seat's height over the ground */
export const BENCH = { half: 0.45, depth: 0.16, seat: 0.3 };
/** The bin beside the first bench (to its right, looking at the cross) */
export const BIN: Pt = (() => {
  const b = BENCHES_ON_GREEN[0];
  return [b.x + Math.cos(b.ry) * 0.85, b.z - Math.sin(b.ry) * 0.85];
})();
/** The tree in the north corner (a lime) */
export const TREE_AT: Pt = [-247.3, 436.9];
export const TREE_SIZE = { trunk: 2.1, crown: 1.9 };

/* ---------- The posts and the bunting ---------- */

/** The white posts along the roads' edges: a stride apart, inside the edge, none across a path's way in or at a corner */
export const POST_IN = 0.4;
export const POST_GAP = 1.6;
export const POST_H = 0.62;
export const POSTS: Pt[] = (() => {
  const out: Pt[] = [];
  const len = lengthOf(ROAD_SIDE);
  for (let s = 0.9; s <= len - 0.9; s += POST_GAP) {
    const { p, u } = pointAlong(ROAD_SIDE, s);
    // (the ring runs clockwise on the map from the fences: the green's inside is to the left of the way along)
    const q: Pt = [p[0] + u[1] * POST_IN * sideSign(), p[1] - u[0] * POST_IN * sideSign()];
    if (inGreen(q) < POST_IN * 0.6) continue;
    if (PATHS.some((l) => Math.hypot(q[0] - l[0][0], q[1] - l[0][1]) < 1.1)) continue;
    out.push(q);
  }
  return out;
})();
/** Which side of the way along the road side the green is on (+1 or -1) */
function sideSign() {
  const { p, u } = pointAlong(ROAD_SIDE, lengthOf(ROAD_SIDE) / 2);
  return inside(GREEN_RING, [p[0] + u[1] * 0.5, p[1] - u[0] * 0.5]) ? 1 : -1;
}
/** The bunting's two white poles: by the south tip (on Thorn Street's side of its path) and Gate Lane's corner, inside the posts */
export const POLES: Pt[] = [
  [-251.55, 446.35],
  [-237.65, 441.7],
];
export const POLE_H = 3.1;
/** The bunting's strings: from each pole's top and the tree's to the cross's arms ([from, its height]) */
export const BUNTING: { from: Pt; y: number }[] = [
  ...POLES.map((p) => ({ from: p, y: POLE_H - 0.05 })),
  { from: [TREE_AT[0] + 0.35, TREE_AT[1] + 0.55], y: TREE_SIZE.trunk + 0.6 },
];

/* ---------- The lawn's stripes ---------- */

/** The mown stripes: bands across the green, every other one lighter, the way the mower went (its width) */
export const STRIPE_W = 1.4;
export const STRIPE_DIR: Pt = (() => {
  const [a, c] = [GREEN_RING[2], GREEN_RING[7]];
  const l = Math.hypot(c[0] - a[0], c[1] - a[1]);
  return [(c[0] - a[0]) / l, (c[1] - a[1]) / l];
})();
/** The lawn inside the edge (its inset) */
export const LAWN_IN = 0.15;

/* ---------- Life ---------- */

const byDay = (h: number) => h >= 8 && h < 20;
/** Two sat on the benches by day (phones keep the first) */
export const GREEN_IDLE: Idle[] = [BENCHES_ON_GREEN[0], BENCHES_ON_GREEN[2]].map((b) => {
  const p: Pt = [b.x + Math.sin(b.ry) * 0.08, b.z + Math.cos(b.ry) * 0.08];
  return { x: p[0], z: p[1], y: footY(p) + BENCH.seat, ry: b.ry, act: 'sit' as const, when: byDay };
});
/** The walker's way: in from the south tip, half round the ring, out to Gate Lane's side */
export const WALK_WAY: Pt[] = (() => {
  const [t, e] = [PATHS[0][1], PATHS[1][1]];
  const a0 = Math.atan2(t[1] - CROSS[1], t[0] - CROSS[0]);
  let a1 = Math.atan2(e[1] - CROSS[1], e[0] - CROSS[0]);
  // (the short way round, past the bench with its back to Church Road)
  while (a1 > a0) a1 -= Math.PI * 2;
  if (a0 - a1 > Math.PI) a1 += Math.PI * 2;
  const arc: Pt[] = [];
  const n = 10;
  for (let k = 0; k <= n; k++) arc.push(polar(CROSS, a0 + ((a1 - a0) * k) / n, RING.r));
  return [PATHS[0][0], ...arc, PATHS[1][0]];
})();
const WALK_LEN = lengthOf(WALK_WAY);
const PACE = 0.45;
export const GREEN_MOVERS: ParkPerson[] = [
  {
    id: 'green-walker',
    trim: true,
    at(t, out) {
      const leg = WALK_LEN / PACE;
      const pause = 10;
      const k = t % (2 * (leg + pause));
      const back = k >= leg + pause;
      const q = back ? k - leg - pause : k;
      const d = back ? WALK_LEN - Math.min(q, leg) * PACE : Math.min(q, leg) * PACE;
      const { p, u } = pointAlong(WALK_WAY, d);
      const still = q >= leg;
      out.x = p[0];
      out.z = p[1];
      out.ry = back ? Math.atan2(-u[0], -u[1]) : Math.atan2(u[0], u[1]);
      out.y = footY(p);
      out.clip = still ? 'look' : 'walk';
      out.speed = still ? 0 : PACE;
      return out;
    },
  },
];

/* ---------- Solids (on the ground: lifted with it, solids.ts) ---------- */

export const GREEN_SOLIDS: Box[] = [
  [CROSS[0] - CROSS_DIMS.steps[0], CROSS[1] - CROSS_DIMS.steps[0], CROSS[0] + CROSS_DIMS.steps[0], CROSS[1] + CROSS_DIMS.steps[0], CROSS_H],
  [TREE_AT[0] - 0.2, TREE_AT[1] - 0.2, TREE_AT[0] + 0.2, TREE_AT[1] + 0.2, TREE_SIZE.trunk],
  ...POLES.map((p): Box => [p[0] - 0.06, p[1] - 0.06, p[0] + 0.06, p[1] + 0.06, POLE_H]),
];
