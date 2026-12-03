/*
 * The Emporium's grand hall furnished as the arcade (docs/emporium-plan.md Phase 5, the owner's call, 2026-12-02: a full
 * arcade). DOM-free (on `DOM_FREE`), loaded near the complex with its rules (complexinside.ts stops you at what stands
 * here, complexlifts.ts puts the cabinets' prompts out), drawn by complexinside3d.ts, tested in tests/arcade.test.ts.
 *
 * - **The four playable cabinets** (`PLAY_CABINETS`): in a row east of the core, their screens facing west across the
 *   hall, each lit in its game's colours; stand in front (`stand`) and F plays it (arcade-ui.ts).
 * - **The rows** (`DRESS_CABINETS`): cabinets along the north side and the east side, their screens dark till their games
 *   come.
 * - **The snack bar** (`SNACK_BAR`) in the south-west corner with its stools, **benches** (`BENCHES`), **the hi-score
 *   wall** (`HISCORE_WALL`: made-up names only, no numbers on it) high on the core over the open hall, **neon strips** in the floor
 *   (`FLOOR_STRIPS`) from the doors to the cabinets; **the mezzanine's lounges** (`LOUNGES`) along its rail.
 * - **The mezzanine's floor games** (Phase 6): the claw machine (`CLAW`), the air hockey table (`HOCKEY`), the dance floor
 *   (`DANCE`, walked on); their prompts' spots `FLOOR_STANDS`.
 * - `hallBlocks()`: what stands, per floor, for complexinside.ts's walls.
 */
import { MAIN_PODIUM } from './complex';
import type { ArcadeId } from './tycoon';

type Rect = [number, number, number, number];
export const [MX, MZ] = [(MAIN_PODIUM[0] + MAIN_PODIUM[2]) / 2, (MAIN_PODIUM[1] + MAIN_PODIUM[3]) / 2];

/** A cabinet: where it stands (its middle), the way its screen faces (`ry`, turning +z to it), its size */
export interface CabinetSpot {
  x: number;
  z: number;
  ry: number;
}
/** A cabinet's footprint (w across its face, d deep) and height */
export const CAB = { w: 0.74, d: 0.62, h: 1.24 } as const;
/** How far in front of its screen you stand to play */
const STAND_OUT = 0.62;

/** The four playable cabinets: a row east of the core, facing west (screens to the hall) */
export const PLAY_CABINETS: (CabinetSpot & { id: ArcadeId; stand: { x: number; z: number; yaw: number } })[] = (['breaker', 'runner', 'stack', 'dash'] as ArcadeId[]).map((id, i) => {
  const [x, z, ry] = [MX + 4.7, MZ - 2.55 + i * 1.0, -Math.PI / 2];
  return { id, x, z, ry, stand: { x: x - CAB.d / 2 - STAND_OUT, z, yaw: -Math.PI / 2 } };
});
/** The rows of cabinets whose games come later: along the north side (facing south) and the east side (facing west) */
export const DRESS_CABINETS: CabinetSpot[] = [
  ...Array.from({ length: 12 }, (_, i) => ({ x: MX - 6.25 + i * 1.0 + (i >= 6 ? 0.5 : 0) - (i < 6 ? 0.5 : 0), z: MZ - 7.75, ry: 0 })).filter((c) => Math.abs(c.x - MX) > 1.1),
  ...Array.from({ length: 8 }, (_, i) => ({ x: MX + 8.05, z: MZ - 6.0 + i * 1.0, ry: -Math.PI / 2 })),
];
/** The snack bar: its counter (an L in the south-west corner) and its stools along its front */
export const SNACK_BAR = {
  counter: [[MX - 7.9, MZ + 5.9, MX - 4.6, MZ + 6.5], [MX - 5.2, MZ + 6.5, MX - 4.6, MZ + 8.0]] as Rect[],
  stools: [MX - 7.3, MX - 6.5, MX - 5.7].map((x) => ({ x, z: MZ + 5.45 })),
  /** The menu board's panels behind it on its back counter (colours only) */
  back: [MX - 7.9, MZ + 7.6, MX - 5.4, MZ + 8.05] as Rect,
};
/** Benches: in the hall's south-east, and either side of the core's south lift door's path */
export const BENCHES: { x: number; z: number; ry: number }[] = [
  { x: MX + 4.2, z: MZ + 5.4, ry: 0 },
  { x: MX + 6.0, z: MZ + 5.4, ry: 0 },
  { x: MX - 3.6, z: MZ + 3.6, ry: Math.PI / 2 },
];
export const BENCH = { w: 1.3, d: 0.42, h: 0.3 } as const;
/**
 * The hi-score wall: a great screen high on the core's north face, over the open hall (under the mezzanine's ring the
 * hall's only about 1.45 high), facing north to the rows; its heights over the hall's floor
 */
export const HISCORE_WALL = { x: MX, z: MZ - 1.62, w: 2.6, y0: 2.1, y1: 3.4, ry: Math.PI } as const;
/** Neon strips in the floor: from the grand front's middle door to the core, and round the playable row */
export const FLOOR_STRIPS: [[number, number], [number, number]][] = [
  [[MX - 0.45, MAIN_PODIUM[3] - 0.6], [MX - 0.45, MZ + 2.2]],
  [[MX + 0.45, MAIN_PODIUM[3] - 0.6], [MX + 0.45, MZ + 2.2]],
  [[MX + 3.6, MZ - 3.3], [MX + 3.6, MZ + 1.3]],
];
/** The mezzanine's lounges along its rail, looking down into the hall: a low sofa and a table each */
export const LOUNGES: { x: number; z: number; ry: number }[] = [
  { x: MX - 3.2, z: MZ + 6.6, ry: Math.PI },
  { x: MX + 3.0, z: MZ + 6.6, ry: Math.PI },
  { x: MX + 6.6, z: MZ - 1.5, ry: -Math.PI / 2 },
  { x: MX - 6.6, z: MZ - 2.5, ry: Math.PI / 2 },
];
export const LOUNGE = { w: 1.6, d: 0.6, h: 0.32 } as const;

/* ---------- The mezzanine's floor games (Phase 6) ---------- */

/** The claw machine: in the mezzanine's north-west, facing south; its body `w` square, its glass case over its base */
export const CLAW = { x: MX - 6.2, z: MZ - 6.4, ry: 0, w: 0.86, h: 1.36, base: 0.5, stand: { x: MX - 6.2, z: MZ - 5.45, yaw: 0 } } as const;
/** The air hockey table: in the mezzanine's south-west, long across x; you play from its south side */
export const HOCKEY = { x: MX - 6.3, z: MZ + 6.0, w: 1.3, d: 0.72, h: 0.42, stand: { x: MX - 6.3, z: MZ + 6.85, yaw: 0 } } as const;
/** The dance floor: in the mezzanine's north-east, a square of lit tiles; you dance on its middle */
export const DANCE = { x: MX + 6.2, z: MZ - 6.2, size: 2.4, stand: { x: MX + 6.2, z: MZ - 4.75, yaw: 0 } } as const;
/** The floor games' prompts: where you stand for each */
export const FLOOR_STANDS: { id: 'claw' | 'hockey' | 'dance'; x: number; z: number; yaw: number }[] = [
  { id: 'claw', ...CLAW.stand },
  { id: 'hockey', ...HOCKEY.stand },
  { id: 'dance', ...DANCE.stand },
];

/** A footprint `w` across and `d` deep, turned `ry` (square turns only), round x, z */
const foot = (x: number, z: number, w: number, d: number, ry: number): Rect => {
  const side = Math.abs(Math.sin(ry)) > 0.5;
  const [hx, hz] = side ? [d / 2, w / 2] : [w / 2, d / 2];
  return [x - hx, z - hz, x + hx, z + hz];
};
/** What stands on each floor (complexinside.ts stops you at it): the grand hall's and the mezzanine's */
export function hallBlocks(): { floor: 'main:p1' | 'main:p2'; rect: Rect }[] {
  const p1: Rect[] = [
    ...[...PLAY_CABINETS, ...DRESS_CABINETS].map((c) => foot(c.x, c.z, CAB.w, CAB.d, c.ry)),
    ...SNACK_BAR.counter,
    SNACK_BAR.back,
    ...BENCHES.map((b) => foot(b.x, b.z, BENCH.w, BENCH.d, b.ry)),
  ];
  const p2: Rect[] = [
    ...LOUNGES.map((l) => foot(l.x, l.z, LOUNGE.w, LOUNGE.d + 0.5, l.ry)),
    foot(CLAW.x, CLAW.z, CLAW.w, CLAW.w, CLAW.ry),
    foot(HOCKEY.x, HOCKEY.z, HOCKEY.w, HOCKEY.d, 0),
  ];
  return [...p1.map((rect) => ({ floor: 'main:p1' as const, rect })), ...p2.map((rect) => ({ floor: 'main:p2' as const, rect }))];
}
