/*
 * The allotments done up (docs/allotments-plan.md, the owner's ask, 2026-12-07): something growing in every bed
 * (greens, bean wigwams, root rows, a netted frame, or dug soil with a fork left in), the sheds' water butts and
 * chairs, a wood-chip path down the strip, the east end fenced with a gate (its leaf stood open), compost bays, a
 * trough and a noticeboard by the gate, and its people (two at the trough, one looking over their bed, one sat
 * outside their shed, one walking the path). DOM-free, drawing-only but for the solids and the people
 * (allotdress3d.ts draws it, in the village's lazy chunk; the solids are joined and the people added there, on the
 * main thread), tested in tests/allotdress.test.ts. Heights are over the flat ground the site is drawn on (lifted
 * with the land as it rolls), but for the people's, which are the world's (`southLift()` added).
 */
import { ALLOTMENTS, ALLOTMENT_GATE, PLOTS, type Plot } from './council';
import { distTo, inside, seeded, smooth } from './streetfaces';
import { southLift } from './southground';
import { BROOK, type Pt } from './south';
import type { ParkPerson } from './parklife';
import type { Idle } from './landmarks';
import type { Box } from './solids';

/** The ground the site's drawn on, a hair up (council3d.ts's), and how far the beds stand over it */
export const ON = 0.15 + 0.006;
export const BED_UP = 0.16;
export const BED_TOP = ON + BED_UP;
/** The slab the people's feet are on before the land's lift (groundheight.ts `SLAB`) */
const SLAB = 0.15;

/* ---------- A bed's own frame ---------- */

/** A bed's corner, its length along the brook (`t`, 3 long) and its width across (`n`, 4.6) */
export interface Frame {
  o: Pt;
  t: Pt;
  n: Pt;
  len: number;
  wid: number;
}
export function frameOf(p: Plot): Frame {
  const [a, b, , d] = p.ring;
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const wid = Math.hypot(d[0] - a[0], d[1] - a[1]);
  return {
    o: a,
    t: [(b[0] - a[0]) / len, (b[1] - a[1]) / len],
    n: [(d[0] - a[0]) / wid, (d[1] - a[1]) / wid],
    len,
    wid,
  };
}
/** The point `u` along a bed and `v` across it */
export const at = (f: Frame, u: number, v: number): Pt => [f.o[0] + f.t[0] * u + f.n[0] * v, f.o[1] + f.t[1] * u + f.n[1] * v];
/** How far across the bed its shed's front stands (council.ts puts a shed 0.8 in from the far end, 1.1 deep) */
const SHED_FRONT = 0.8 + 0.55;

/* ---------- Phase 1: the beds ---------- */

export type Crop = 'greens' | 'beans' | 'roots' | 'netted' | 'dug';
export const CROPS: readonly Crop[] = ['greens', 'beans', 'roots', 'netted', 'dug'];
export interface Bed {
  plot: Plot;
  frame: Frame;
  crop: Crop;
  /** How far across the bed the crop may go (short of the shed, where there is one) */
  grow: number;
}
export const BEDS: Bed[] = (() => {
  const r = seeded(2207);
  // (no two neighbours the same if it can be helped: a fresh draw when it matches the last)
  let last: Crop | null = null;
  return PLOTS.map((plot) => {
    const frame = frameOf(plot);
    let crop = CROPS[Math.floor(r() * CROPS.length)];
    if (crop === last) crop = CROPS[(CROPS.indexOf(crop) + 1 + Math.floor(r() * (CROPS.length - 1))) % CROPS.length];
    last = crop;
    return {
      plot,
      frame,
      crop,
      grow: plot.shed ? frame.wid - SHED_FRONT - 0.95 - 0.25 : frame.wid - 0.3,
    };
  });
})();
/** Rows across a bed: `n` of them, evenly, kept 0.3 in from its sides */
export const rowsOf = (b: Bed, n: number) => Array.from({ length: n }, (_, i) => 0.3 + ((b.frame.len - 0.6) * (i + 0.5)) / n);

/* ---------- Phase 2: the sheds ---------- */

export interface ShedKit {
  /** The shed's middle (council.ts's) and the way along its bed (radians, council.ts's `rot`) */
  at: Pt;
  rot: number;
  frame: Frame;
  /** The water butt beside it (on the bed), and a folding chair before its door, on some */
  butt: Pt;
  chair: Pt | null;
  /** The way the chair faces (0 is +z) */
  chairRy: number;
}
export const SHEDS: ShedKit[] = BEDS.filter((b) => b.plot.shed).map((b, k) => {
  const f = b.frame;
  const v = f.wid - 0.8;
  const front = f.wid - SHED_FRONT - 0.5;
  return {
    at: b.plot.shed!,
    rot: b.plot.rot,
    frame: f,
    butt: at(f, 1.5 + 0.65 + 0.32, v - 0.2),
    chair: k % 3 === 1 ? null : at(f, 1.5 + (k % 2 ? 0.55 : -0.55), front),
    // (facing out of the bed, away from the shed: -n)
    chairRy: Math.atan2(-f.n[0], -f.n[1]),
  };
});
export const BUTT_R = 0.28;
export const BUTT_H = 0.85;
export const CHAIR_SEAT = 0.42;

/* ---------- Phase 3: the ground and the gate ---------- */

/** The wood-chip path down the strip, between its two rows of beds (9.2 out from the brook), to the gate */
export const CHIP_PATH: Pt[] = (() => {
  const raw = BROOK.filter((p) => p[0] >= -352 && p[0] <= -306);
  const line: Pt[] = [raw[0]];
  for (const p of raw) if (Math.hypot(p[0] - line[line.length - 1][0], p[1] - line[line.length - 1][1]) >= 6.8) line.push(p);
  const pts: Pt[] = [];
  for (let i = 0; i < line.length; i++) {
    const [a, c] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
    const l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
    const n: Pt = [(c[1] - a[1]) / l, -(c[0] - a[0]) / l];
    pts.push([line[i][0] + n[0] * 9.2, line[i][1] + n[1] * 9.2]);
  }
  const inner = pts.filter((p) => inside(ALLOTMENTS, p) && distTo(ALLOTMENTS, p, true) > 1.2);
  return smooth([...inner, ALLOTMENT_GATE], 1.0);
})();
export const CHIP_HALF = 0.4;

/** The east end's fence: two runs either side of the gate, and the gate's posts */
const EAST = (() => {
  const n = ALLOTMENTS.length / 2;
  return [ALLOTMENTS[n - 1], ALLOTMENTS[n]] as [Pt, Pt];
})();
const EAST_LEN = Math.hypot(EAST[1][0] - EAST[0][0], EAST[1][1] - EAST[0][1]);
const EAST_DIR: Pt = [(EAST[1][0] - EAST[0][0]) / EAST_LEN, (EAST[1][1] - EAST[0][1]) / EAST_LEN];
/** In from the gate: towards the strip's middle */
export const INWARD: Pt = (() => {
  const c = ALLOTMENTS.reduce((s, p) => [s[0] + p[0] / ALLOTMENTS.length, s[1] + p[1] / ALLOTMENTS.length], [0, 0] as Pt);
  const p: Pt = [-EAST_DIR[1], EAST_DIR[0]];
  return (c[0] - ALLOTMENT_GATE[0]) * p[0] + (c[1] - ALLOTMENT_GATE[1]) * p[1] > 0 ? p : [-p[0], -p[1]];
})();
export const GATE_W = 1.4;
export const GATE_POSTS: [Pt, Pt] = [
  [ALLOTMENT_GATE[0] - (EAST_DIR[0] * GATE_W) / 2, ALLOTMENT_GATE[1] - (EAST_DIR[1] * GATE_W) / 2],
  [ALLOTMENT_GATE[0] + (EAST_DIR[0] * GATE_W) / 2, ALLOTMENT_GATE[1] + (EAST_DIR[1] * GATE_W) / 2],
];
export const EAST_RUNS: [Pt, Pt][] = [
  [EAST[0], GATE_POSTS[0]],
  [GATE_POSTS[1], EAST[1]],
];
/** The gate's leaf: hung on the second post, swung in most of the way */
export const GATE_LEAF: [Pt, Pt] = (() => {
  const a = Math.PI * 0.42;
  const [h, e, i] = [GATE_POSTS[1], [-EAST_DIR[0], -EAST_DIR[1]] as Pt, INWARD];
  const d: Pt = [e[0] * Math.cos(a) + i[0] * Math.sin(a), e[1] * Math.cos(a) + i[1] * Math.sin(a)];
  return [h, [h[0] + d[0] * (GATE_W - 0.08), h[1] + d[1] * (GATE_W - 0.08)]];
})();

/** Something stood by the gate: its middle, the way its front faces (radians along the ground), its half-size */
export interface Spot {
  at: Pt;
  /** Its long side along this (unit) */
  along: Pt;
  half: [number, number];
}
/** Whether a footprint is clear: inside the fence by `m`, off every bed and shed, off the chip path and the gate's way in */
function clearAt(at: Pt, along: Pt, half: [number, number], m: number, taken: Spot[]) {
  const across: Pt = [-along[1], along[0]];
  const corners: Pt[] = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([i, j]) => [at[0] + along[0] * half[0] * i + across[0] * half[1] * j, at[1] + along[1] * half[0] * i + across[1] * half[1] * j]);
  const pts = [at, ...corners];
  if (!pts.every((p) => inside(ALLOTMENTS, p) && distTo(ALLOTMENTS, p, true) > m)) return false;
  if (PLOTS.some((pl) => pts.some((p) => inside(pl.ring, p) || distTo(pl.ring, p, true) < 0.35))) return false;
  if (pts.some((p) => distTo(CHIP_PATH, p) < CHIP_HALF + 0.35)) return false;
  // (the way in: a clear lane in from the gate)
  const inLane = (p: Pt) => {
    const [dx, dz] = [p[0] - ALLOTMENT_GATE[0], p[1] - ALLOTMENT_GATE[1]];
    const u = dx * INWARD[0] + dz * INWARD[1];
    const w = dx * EAST_DIR[0] + dz * EAST_DIR[1];
    return u > -0.5 && u < 4 && Math.abs(w) < GATE_W;
  };
  if (pts.some(inLane)) return false;
  return taken.every((s) => Math.hypot(s.at[0] - at[0], s.at[1] - at[1]) > Math.hypot(...s.half) + Math.hypot(...half) + 0.4);
}
/** The first clear spot nearest the gate (on a 0.25 grid, in from it) */
function placeNear(half: [number, number], m: number, taken: Spot[], from: Pt = ALLOTMENT_GATE): Spot {
  const along = EAST_DIR;
  let best: Spot | null = null;
  let bd = Infinity;
  for (let i = -40; i <= 40; i++)
    for (let j = 0; j <= 60; j++) {
      const p: Pt = [from[0] + EAST_DIR[0] * i * 0.25 + INWARD[0] * j * 0.25, from[1] + EAST_DIR[1] * i * 0.25 + INWARD[1] * j * 0.25];
      const d = Math.hypot(p[0] - from[0], p[1] - from[1]);
      if (d >= bd) continue;
      if (clearAt(p, along, half, m, taken)) {
        best = { at: p, along, half };
        bd = d;
      }
    }
  if (!best) throw new Error('allotdress: no room by the gate');
  taken.push(best);
  return best;
}
const TAKEN: Spot[] = [];
/** Three bays of boards for the compost, by the fence */
export const COMPOST = placeNear([1.65, 0.55], 0.35, TAKEN);
/** The trough and its standpipe */
export const TROUGH = placeNear([0.7, 0.28], 0.6, TAKEN);
/** The noticeboard on its two posts, just in from the gate */
export const NOTICEBOARD = placeNear([0.65, 0.08], 0.35, TAKEN);
/** A wheelbarrow left by the compost (not solid: it's low) */
export const BARROW = placeNear([0.5, 0.3], 0.35, TAKEN, COMPOST.at);
export const COMPOST_H = 0.9;
export const TROUGH_H = 0.55;
export const BOARD_H = 1.75;

/** The noticeboard's cards (no words: coloured cards pinned at angles), across its face (-1..1) and up it (0..1) */
export const CARDS: {
  u: number;
  v: number;
  w: number;
  h: number;
  tilt: number;
  colour: string;
}[] = (() => {
  const r = seeded(77);
  const colours = ['#f4e9c8', '#ffd84a', '#ff8fb1', '#8fd3ff', '#b7f08a', '#ffffff'];
  return Array.from({ length: 7 }, (_, i) => ({
    u: -0.75 + (i % 4) * 0.5 + (r() - 0.5) * 0.12,
    v: i < 4 ? 0.7 : 0.3,
    w: 0.18 + r() * 0.1,
    h: 0.14 + r() * 0.1,
    tilt: (r() - 0.5) * 0.3,
    colour: colours[i % colours.length],
  }));
})();

/* ---------- Solids ---------- */

const boxOf = (s: Spot, h: number): Box => {
  const across: Pt = [-s.along[1], s.along[0]];
  const xs = [-1, 1].flatMap((i) => [-1, 1].map((j) => s.at[0] + s.along[0] * s.half[0] * i + across[0] * s.half[1] * j));
  const zs = [-1, 1].flatMap((i) => [-1, 1].map((j) => s.at[1] + s.along[1] * s.half[0] * i + across[1] * s.half[1] * j));
  return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs), h];
};
/** The bays, trough, board and butts (on the ground, lifted with it: solids.ts) */
export const ALLOT_DRESS_SOLIDS: Box[] = [
  // (the bays one box each: one box round all three, square to the world, stood out through the fence)
  ...[-1, 0, 1].map((i) =>
    boxOf(
      {
        at: [COMPOST.at[0] + (COMPOST.along[0] * i * (COMPOST.half[0] * 2)) / 3, COMPOST.at[1] + (COMPOST.along[1] * i * (COMPOST.half[0] * 2)) / 3],
        along: COMPOST.along,
        half: [COMPOST.half[0] / 3, COMPOST.half[1]],
      },
      COMPOST_H,
    ),
  ),
  boxOf(TROUGH, TROUGH_H + 0.4),
  boxOf(NOTICEBOARD, BOARD_H),
  ...SHEDS.map((s): Box => [s.butt[0] - BUTT_R, s.butt[1] - BUTT_R, s.butt[0] + BUTT_R, s.butt[1] + BUTT_R, BED_UP + BUTT_H]),
];

/* ---------- Phase 4: its people ---------- */

/** Where a foot stands, in the world (the land's lift and the slab) */
const footY = (p: Pt) => SLAB + southLift(p[0], p[1]);
const byDay = (h: number) => h >= 8 && h < 20;
const face = (from: Pt, to: Pt) => Math.atan2(to[0] - from[0], to[1] - from[1]);

/** A bed by the path that someone's looking over: the outer row's nearest the strip's middle, with something growing */
const LOOKED = (() => {
  const mid = CHIP_PATH[Math.floor(CHIP_PATH.length / 2)];
  const outer = BEDS.filter((b) => !b.plot.shed && b.crop !== 'dug' && distTo(CHIP_PATH, at(b.frame, b.frame.len / 2, 0)) < 1.2);
  outer.sort(
    (a, b) => Math.hypot(at(a.frame, 1.5, 0)[0] - mid[0], at(a.frame, 1.5, 0)[1] - mid[1]) - Math.hypot(at(b.frame, 1.5, 0)[0] - mid[0], at(b.frame, 1.5, 0)[1] - mid[1]),
  );
  return outer[0];
})();
const TROUGH_FRONT: Pt = [TROUGH.at[0] + INWARD[0] * 0.95, TROUGH.at[1] + INWARD[1] * 0.95];
const SITTER = SHEDS.find((s) => s.chair)!;

export const ALLOT_IDLE: Idle[] = [
  // At the trough: one filling a can, one chatting beside them
  {
    x: TROUGH_FRONT[0],
    z: TROUGH_FRONT[1],
    ry: face(TROUGH_FRONT, TROUGH.at),
    act: 'look',
    when: byDay,
  },
  ((): Idle => {
    const p: Pt = [TROUGH_FRONT[0] + EAST_DIR[0] * 0.8 + INWARD[0] * 0.3, TROUGH_FRONT[1] + EAST_DIR[1] * 0.8 + INWARD[1] * 0.3];
    return {
      x: p[0],
      z: p[1],
      ry: face(p, TROUGH_FRONT),
      act: 'chat',
      when: byDay,
    };
  })(),
  // On the path, looking over their bed
  ((): Idle => {
    const f = LOOKED.frame;
    const p = at(f, f.len / 2, -0.4);
    return {
      x: p[0],
      z: p[1],
      ry: face(p, at(f, f.len / 2, 1)),
      act: 'look',
      when: byDay,
    };
  })(),
  // Sat outside their shed (on the bed's soil: the seat's height over it)
  {
    x: SITTER.chair![0],
    z: SITTER.chair![1],
    ry: SITTER.chairRy,
    act: 'sit',
    when: byDay,
    y: BED_UP + CHAIR_SEAT,
  },
].map((p) => ({ ...p, y: footY([p.x, p.z]) + (p.y ?? 0) }) as Idle);

/** The path's length and the point `s` along it (for the walker going up and back) */
const CUM = CHIP_PATH.reduce<number[]>((c, p, i) => (c.push(i ? c[i - 1] + Math.hypot(p[0] - CHIP_PATH[i - 1][0], p[1] - CHIP_PATH[i - 1][1]) : 0), c), []);
export const PATH_LEN = CUM[CUM.length - 1];
export function alongPath(s: number): { p: Pt; dir: Pt } {
  const d = Math.max(0, Math.min(PATH_LEN, s));
  let i = 1;
  while (i < CUM.length - 1 && CUM[i] < d) i++;
  const seg = CUM[i] - CUM[i - 1] || 1e-6;
  const k = (d - CUM[i - 1]) / seg;
  const [a, b] = [CHIP_PATH[i - 1], CHIP_PATH[i]];
  return {
    p: [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k],
    dir: [(b[0] - a[0]) / seg, (b[1] - a[1]) / seg],
  };
}
const PACE = 0.45;
/** Up the path and back (from the gate's end a little in, to the far end), a pause at each end */
export const ALLOT_MOVERS: ParkPerson[] = [
  {
    id: 'allot-walker',
    trim: false,
    at(t, out) {
      const [s0, s1] = [1, PATH_LEN - 2];
      const leg = (s1 - s0) / PACE;
      const pause = 6;
      const k = t % (2 * (leg + pause));
      const back = k >= leg + pause;
      const q = back ? k - leg - pause : k;
      const s = back ? s1 - Math.min(q, leg) * PACE : s0 + Math.min(q, leg) * PACE;
      const { p, dir } = alongPath(s);
      const still = q >= leg;
      out.x = p[0];
      out.z = p[1];
      out.ry = back ? Math.atan2(-dir[0], -dir[1]) : Math.atan2(dir[0], dir[1]);
      out.y = footY(p);
      out.clip = still ? 'look' : 'walk';
      out.speed = still ? 0 : PACE;
      return out;
    },
  },
];
