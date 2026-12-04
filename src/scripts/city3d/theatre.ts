/*
 * The east tower's hologram theatre (docs/emporium-plan.md Phase 13, the owner's calls, 2026-12-03: a show to sit and
 * watch). DOM-free (on `DOM_FREE`), tested in tests/theatre.test.ts; drawn by theatre3d.ts (the stages and seats into
 * the inside's batch, the show over each stage moved as it plays), its seats sat on through complexplan.ts's `seat`
 * hook (walk.ts, as a bench in a park), its solids complexinside.ts.
 *
 * - **The floors**: the east tower's T5-7 (`THEATRE_FLOORS`), a round stage on each (`STAGES`), on the plate's south
 *   side on T5 and T7 and its north on T6, near the glass, and two curved rows of seats round its inner side
 *   (`SEATS`), every seat facing the stage's middle; an aisle down the middle to the lifts.
 * - **The show** (`showAt()`): four acts in a loop (`ACTS`: a dancer, the Emporium's tower built floor by floor, the
 *   Sky Wheel turning, a comet's tail spiralling up), each `ACT_LEN` seconds, fading in and out over `FADE`; each
 *   floor's a quarter of the loop on from the one below, so the three never show the same act at once. Under reduced
 *   motion each holds a still of its act.
 *
 * Positions are on the tower's plate (x, z out from its middle, turned with its floor: complexplan.ts `toWorld()`).
 */
import { TOWERS, towerTurn } from './complex';
import { toWorld, towerY } from './complexplan';

type Rect = [number, number, number, number];
const east = TOWERS.find((t) => t.id === 'east')!;

/** The theatre's floors (the east tower's, 0-based: T5-7) */
export const THEATRE_FLOORS = [4, 5, 6];
/** A stage: its middle's distance out from the plate's middle, its radius and height (the show over it to `top`) */
export const STAGE = { z: 3.05, r: 0.72, h: 0.14, top: 1.36 } as const;
export interface Stage {
  floor: number;
  /** Its side of the plate (1: +z, −1: −z) and its middle */
  side: 1 | -1;
  at: [number, number];
}
export const STAGES: Stage[] = THEATRE_FLOORS.map((floor, k) => {
  const side = k % 2 ? 1 : -1;
  return { floor, side, at: [0, side * STAGE.z] as [number, number] };
});

/** A seat: `w` across, `d` deep, its hips' height; the rows' radii from the stage's middle and their seats' angles
 * (from straight in toward the plate's middle, either way round; the aisle between) */
export const SEAT = { w: 0.46, d: 0.44, hip: 0.42, back: 0.78 } as const;
export const ROWS: { r: number; at: number[] }[] = [
  { r: 1.5, at: [56, 78, 100, 122] },
  { r: 2.4, at: [80, 94, 108] },
];
export interface Seat {
  floor: number;
  /** On the plate: its middle, and the way its sitter faces (radians, the plate's: 0 toward +z) */
  x: number;
  z: number;
  ry: number;
}
export const SEATS: Seat[] = STAGES.flatMap((s) =>
  ROWS.flatMap((row) =>
    row.at.flatMap((deg) =>
      [-1, 1].map((way) => {
        const a = (way * deg * Math.PI) / 180;
        // (straight in from the stage is toward the plate's middle, −side along z)
        const x = s.at[0] + Math.sin(a) * row.r;
        const z = s.at[1] - s.side * Math.cos(a) * row.r;
        return { floor: s.floor, x, z, ry: Math.atan2(s.at[0] - x, s.at[1] - z) };
      }),
    ),
  ),
);

export const theatreY = (i: number) => towerY(east, i);
export const theatreTurn = (i: number) => towerTurn(east, i);
export const onTheatre = (i: number, lx: number, lz: number): [number, number] => toWorld(east.cx, east.cz, theatreTurn(i), lx, lz);

/** A seat's solid on the plate: its back half (the front's where his legs go as he sits, and where he stands) */
export function seatFoot(s: Seat): Rect {
  const [fx, fz] = [Math.sin(s.ry), Math.cos(s.ry)];
  const [rx, rz] = [fz, -fx];
  const pts = [-SEAT.w / 2, SEAT.w / 2].flatMap((u) => [-SEAT.d / 2, -0.04].map((v) => [s.x + rx * u + fx * v, s.z + rz * u + fz * v]));
  return [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))];
}
/** What stops you in the theatre: each stage (a square inside its round) and the seats' backs */
export function theatreFeet(): { floor: number; b: Rect }[] {
  const k = STAGE.r * 0.82;
  return [...STAGES.map((s) => ({ floor: s.floor, b: [s.at[0] - k, s.at[1] - k, s.at[0] + k, s.at[1] + k] as Rect })), ...SEATS.map((s) => ({ floor: s.floor, b: seatFoot(s) }))];
}

/**
 * The seat to sit on near (x, z) at height y (walk.ts's `seat` hook, through complexplan.ts): the nearest whose
 * standing spot (`MOMENT.stand.bench` in front of it) he's within `reach` of, in the world, its hips' height `h`
 */
export function theatreSeat(x: number, z: number, y: number, stand: number, reach = 0.8): { x: number; z: number; ry: number; h: number } | null {
  let best: { x: number; z: number; ry: number; h: number } | null = null;
  let bd = reach;
  for (const s of SEATS) {
    if (Math.abs(theatreY(s.floor) - y) > 0.5) continue;
    const th = theatreTurn(s.floor);
    const [wx, wz] = onTheatre(s.floor, s.x, s.z);
    // (the plate's facing turned into the world's: toWorld() turns the plate by `th`)
    const ry = s.ry + th;
    const d = Math.hypot(wx + Math.sin(ry) * stand - x, wz + Math.cos(ry) * stand - z);
    if (d < bd) (bd = d), (best = { x: wx, z: wz, ry, h: SEAT.hip });
  }
  return best;
}

/* ---------- The show ---------- */

export const ACTS = ['dancer', 'tower', 'wheel', 'comet'] as const;
export type Act = (typeof ACTS)[number];
export const ACT_LEN = 16;
export const FADE = 1.6;
export const SHOW_LEN = ACTS.length * ACT_LEN;
/** What's on over stage `k` at `t` seconds: the act, how far into it (seconds), how materialised (0..1) */
export function showAt(t: number, k: number): { act: Act; at: number; fade: number } {
  let u = (t + k * ACT_LEN) % SHOW_LEN;
  if (u < 0) u += SHOW_LEN;
  const i = Math.floor(u / ACT_LEN);
  const at = u - i * ACT_LEN;
  return { act: ACTS[i], at, fade: Math.max(0, Math.min(1, at / FADE, (ACT_LEN - at) / FADE)) };
}
/** Under reduced motion: the show held at this moment (each stage a different act, at full) */
export const STILL = ACT_LEN / 2;
