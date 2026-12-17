/*
 * St Aldwyn's churchyard (aldwyns.ts the church and its way in): its outline as walled, fitted to the terraces round it
 * (the owner's call, 2026-12-05), its yews and gravestones, its low stone wall open at the lychgate, and their solids.
 * DOM-free, drawing data and solids for the village's chunk only (nothing in the start imports it); tested in
 * tests/aldwyns.test.ts; drawn by village3d.ts and south3d.ts (its grass).
 */
import { CHURCHYARD, type Pt } from './south';
import { distTo, inside, seeded } from './streetfaces';
import type { Box } from './southblocks';
import type { ClimbSeg } from './climbable';
import { CHURCH_PATH, LYCHGATE, PARTS, PATH_W, PORCH_DOOR } from './aldwyns';

/**
 * The churchyard as walled (the owner's call, 2026-12-05): fitted to the terraces round it. Where a row backs onto it
 * the wall runs 0.3 beyond the row's back alley (southterraces.ts `ALLEYS`), so yards, alley and wall stand side by side
 * with nothing between and nothing over: on the north the rows on Church Road (house-147 to -152, the lychgate in the
 * gap between them), on the south-east those on Chapel Row (house-139 to -145), and at its north-east and south-east
 * corners the side fences of the rows' end houses (house-146, house-145). Its west side and the corners on the streets
 * are as they were. The outline as first laid (south.ts `CHURCHYARD`) is what the terraces were laid round and what the
 * hill's ground is shaped by, so it stays for them. Worked out from the alleys once and written down:
 * tests/aldwyns.test.ts holds it to them.
 */
export const YARD_EDGE: Pt[] = [
  [-191.6, 448.4],
  [-196.8, 451.8],
  [-197.7, 452.4],
  [-201.5, 452.4],
  [-204.2, 452.4],
  [-209.3, 452.7],
  [-212.1, 453.0],
  [-215.1, 453.5],
  [-218.2, 454.1],
  [-221.0, 454.7],
  [-222, 461],
  [-220, 472],
  [-213.1, 479.1],
  [-210.3, 478.8],
  [-207.7, 478.3],
  [-205.6, 477.7],
  [-203.1, 476.6],
  [-200.6, 475.0],
  [-198.7, 473.4],
  [-197.4, 471.3],
  [-195.7, 472.1],
  [-190.8, 475.2],
  [-190, 462],
];

/* ---------- The churchyard ---------- */

/** The yews: dark, by the path and the churchyard's corners (the graves keep clear of them) */
const FIRST_YEWS: [number, number, number][] = (
  [
    [PORCH_DOOR[0] - 2.4, 454.4, 0.85],
    [PORCH_DOOR[0] + 2.4, 454.4, 0.85],
    [-219, 468.5, 1],
    [-193, 468.5, 0.95],
    [-219.5, 455.5, 0.9],
  ] as [number, number, number][]
).filter(([x, z]) => inside(YARD_EDGE, [x, z]) && distTo(YARD_EDGE, [x, z], true) > 1);

/** The gravestones: rows of them, each [x, z, turn, kind] (0 an upright headstone, 1 a cross, 2 a low chest tomb), on
 * the hill round the church, off the path and clear of the church and the yard's edge */
const FIRST_GRAVES: [number, number, number, number][] = (() => {
  const r = seeded(1880);
  const out: [number, number, number, number][] = [];
  // (laid over the churchyard as first laid, so the rows' random draws are as they were, then kept to the walled one)
  const clear = (p: Pt) =>
    inside(CHURCHYARD, p) &&
    distTo(CHURCHYARD, p, true) > 1.2 &&
    PARTS.every((q) => p[0] < q[0] - 1.4 || p[0] > q[2] + 1.4 || p[1] < q[1] - 1.4 || p[1] > q[3] + 1.4) &&
    distTo(CHURCH_PATH, p) > PATH_W / 2 + 0.6 &&
    Math.hypot(p[0] - LYCHGATE.at[0], p[1] - LYCHGATE.at[1]) > 2.5 &&
    FIRST_YEWS.every(([x, z]) => Math.hypot(p[0] - x, p[1] - z) > 1.7);
  for (let z = 451.5; z < 475; z += 1.9)
    for (let x = -221; x < -189; x += 1.25) {
      const p: Pt = [x + (r() - 0.5) * 0.4, z + (r() - 0.5) * 0.3];
      if (!clear(p) || r() < 0.3) continue;
      const k = r();
      out.push([p[0], p[1], (r() - 0.5) * 0.15, k < 0.7 ? 0 : k < 0.88 ? 1 : 2]);
    }
  return out.filter(([x, z]) => inside(YARD_EDGE, [x, z]) && distTo(YARD_EDGE, [x, z], true) > 1.2);
})();

/** The yews: the first ones, and one more on the ground the walled churchyard took in to the south-east (its spot the
 * first one on the line along the new ground that's clear of the old graves) */
export const YEWS: [number, number, number][] = (() => {
  const more: [number, number, number][] = [];
  for (let x = -208; x < -200 && !more.length; x += 0.25)
    for (const z of [476.4, 475.9, 476.9]) {
      const p: Pt = [x, z];
      if (
        inside(YARD_EDGE, p) &&
        distTo(YARD_EDGE, p, true) > 1.2 &&
        FIRST_GRAVES.every(([gx, gz]) => Math.hypot(gx - x, gz - z) > 1.9)
      ) {
        more.push([x, z, 0.95]);
        break;
      }
    }
  return [...FIRST_YEWS, ...more];
})();

/** The gravestones: the first rows, and more laid on the new ground (where the first pass couldn't reach: outside the
 * churchyard as first laid or by its old edge), in a pass of their own so the first ones stay where they stand */
export const GRAVES: [number, number, number, number][] = (() => {
  const r = seeded(1881);
  const out = [...FIRST_GRAVES];
  const first = (p: Pt) => inside(CHURCHYARD, p) && distTo(CHURCHYARD, p, true) > 1.2;
  const clear = (p: Pt) =>
    !first(p) &&
    inside(YARD_EDGE, p) &&
    distTo(YARD_EDGE, p, true) > 1.2 &&
    PARTS.every((q) => p[0] < q[0] - 1.4 || p[0] > q[2] + 1.4 || p[1] < q[1] - 1.4 || p[1] > q[3] + 1.4) &&
    distTo(CHURCH_PATH, p) > PATH_W / 2 + 0.6 &&
    Math.hypot(p[0] - LYCHGATE.at[0], p[1] - LYCHGATE.at[1]) > 2.5 &&
    YEWS.every(([x, z]) => Math.hypot(p[0] - x, p[1] - z) > 1.7) &&
    out.every(([x, z]) => Math.abs(p[0] - x) > 1 || Math.abs(p[1] - z) > 1.5);
  for (let z = 451.5; z < 481; z += 1.9)
    for (let x = -221; x < -189; x += 1.25) {
      const p: Pt = [x + (r() - 0.5) * 0.4, z + (r() - 0.5) * 0.3];
      if (!clear(p) || r() < 0.3) continue;
      const k = r();
      out.push([p[0], p[1], (r() - 0.5) * 0.15, k < 0.7 ? 0 : k < 0.88 ? 1 : 2]);
    }
  return out;
})();

/** Each grave's dressing (the owner's call, 2026-12-06), in step with `GRAVES`: flowers at its foot (about one in four),
 * and how far it leans (radians, about its foot; an old headstone or cross now and then, never a chest tomb). Its own
 * draws, so the graves stand where they stood. */
export const GRAVE_DRESS: { flowers: boolean; lean: number }[] = (() => {
  const r = seeded(1882);
  return GRAVES.map(([, , , k]) => {
    const flowers = r() < 0.27;
    const tilt = r();
    const side = r() < 0.5 ? -1 : 1;
    return { flowers, lean: k !== 2 && tilt < 0.16 ? side * (0.07 + tilt * 0.6) : 0 };
  });
})();

/** The bench by the yew in the south-east corner: its back to the wall, facing the church; `yaw` as the rec's benches
 * (along it is [cos yaw, -sin yaw]), `face` the way a sitter looks */
export const YARD_BENCH: { at: Pt; yaw: number; face: Pt } = (() => {
  const [a, c]: Pt[] = [[-207.7, 478.3], [-203.1, 476.6]];
  const l = Math.hypot(c[0] - a[0], c[1] - a[1]);
  const t: Pt = [(c[0] - a[0]) / l, (c[1] - a[1]) / l];
  return { at: [-205.6, 476.3], yaw: Math.atan2(-t[1], t[0]), face: [t[1], -t[0]] };
})();
export const BENCH_L = 1.5;

/** The gravel path to the bench (the owner's call, 2026-12-06): from the church path by the porch, east along the
 * church's north side, round the chancel's end, then back down between the rows to the front of the bench; found once
 * as the shortest way clear of every grave, the church and the yews, then written out */
export const YARD_PATH: Pt[] = [
  [-207.35, 455.55],
  [-203.75, 456.5],
  [-196.5, 456.5],
  [-193.5, 459.25],
  [-193.5, 464.75],
  [-199.25, 466],
  [-203.75, 470.5],
  [-204.4, 471.9],
  [-205.25, 475],
  [-206, 475.55],
];
export const YARD_PATH_W = 0.9;

/** The flower bed on the yew's other side, along the wall: a rounded bed, [x, z] its middle, `w` along, `d` across */
export const FLOWER_BED: { at: Pt; w: number; d: number; ring: Pt[]; plants: [number, number, number][] } = (() => {
  const at: Pt = [-212, 477.65];
  const [w, d] = [1.5, 0.7];
  const ring: Pt[] = Array.from({ length: 14 }, (_, k): Pt => {
    const a = (k / 14) * Math.PI * 2;
    return [at[0] + (Math.cos(a) * w) / 2, at[1] + (Math.sin(a) * d) / 2];
  });
  // the plants in it: [x, z, which colour (0 pink, 1 white, 2 yellow, 3 purple)]
  // (thinned, the owner's call, 2026-12-06: seven clumps in two staggered rows along it, each clear of the next, so they
  // read one by one; the colours mixed along each row)
  const r = seeded(1883);
  const spots: Pt[] = [[-0.5, -0.15], [-0.17, -0.15], [0.17, -0.15], [0.5, -0.15], [-0.33, 0.15], [0, 0.15], [0.33, 0.15]];
  const order = [0, 2, 1, 3, 1, 3, 0];
  const plants = spots.map(([u, v], k): [number, number, number] => [at[0] + u + (r() - 0.5) * 0.04, at[1] + v + (r() - 0.5) * 0.04, order[k]]);
  return { at, w, d, ring, plants };
})();

/* ---------- Solids ---------- */

/** On the ground (lifted with it): the lychgate's posts, the graves and the wall; joined as the village's chunk comes in
 * (village3d.ts `register()`, solids.ts `addSolids()`), so none of it is in the start */
export const CHURCHYARD_SOLIDS: Box[] = [
  ...[-1, 1].map((s): Box => {
    const [x, z] = [LYCHGATE.at[0] + (s * LYCHGATE.w) / 2 - s * 0.15, LYCHGATE.at[1]];
    return [x - 0.15, z - 0.15, x + 0.15, z + 0.15, LYCHGATE.h];
  }),
  ...GRAVES.map(([x, z, , k]): Box => (k === 2 ? [x - 0.5, z - 0.3, x + 0.5, z + 0.3, 0.5] : [x - 0.3, z - 0.1, x + 0.3, z + 0.1, k === 1 ? 0.9 : 0.75])),
  // the bench (its middle, short of its ends, so the way round it stays open)
  [YARD_BENCH.at[0] - 0.55, YARD_BENCH.at[1] - 0.3, YARD_BENCH.at[0] + 0.55, YARD_BENCH.at[1] + 0.3, 0.9],
];

/** The churchyard's low stone wall: round its edge, open at the lychgate (each run in short pieces for its solids) */
export const YARD_WALL_H = 0.7;
const WALL_BY_EDGE: [Pt, Pt][][] = (() => {
  const gap = LYCHGATE.w / 2 - 0.15;
  return YARD_EDGE.map((a, i) => {
    const out: [Pt, Pt][] = [];
    const c = YARD_EDGE[(i + 1) % YARD_EDGE.length];
    const l = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const n = Math.max(1, Math.ceil(l / 0.8));
    for (let k = 0; k < n; k++) {
      const [p, q] = [k / n, (k + 1) / n].map((f): Pt => [a[0] + (c[0] - a[0]) * f, a[1] + (c[1] - a[1]) * f]);
      const m: Pt = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      if (Math.abs(m[0] - LYCHGATE.at[0]) < gap + 0.4 && Math.abs(m[1] - LYCHGATE.at[1]) < 2) continue;
      out.push([p, q]);
    }
    return out;
  });
})();
export const YARD_WALL: [Pt, Pt][] = WALL_BY_EDGE.flat();
const wallBox = ([p, q]: [Pt, Pt]): Box => [Math.min(p[0], q[0]) - 0.12, Math.min(p[1], q[1]) - 0.12, Math.max(p[0], q[0]) + 0.12, Math.max(p[1], q[1]) + 0.12, YARD_WALL_H];
const WALL_BOXES: Box[][] = WALL_BY_EDGE.map((e) => e.map(wallBox));
CHURCHYARD_SOLIDS.push(...WALL_BOXES.flat());
/** The wall as runs to go over (docs/climb-plan.md Phase 3): each side of the yard's edge whole, its pieces' boxes with it (marked as the village's chunk joins them: village3d.ts) */
export const YARD_WALL_RUNS: ClimbSeg[] = YARD_EDGE.map((a, i): ClimbSeg => ({ kind: 'wall', a, b: YARD_EDGE[(i + 1) % YARD_EDGE.length], t: 0.24, boxes: WALL_BOXES[i] })).filter((s) => s.boxes.length > 0);
