/*
 * The east tower's rhythm hall and VR rooms, laid out (docs/emporium-plan.md Phase 13, the owner's calls, 2026-12-03:
 * the rhythm hall two new rhythm games, the VR rooms three short made-up worlds to look round). DOM-free (on
 * `DOM_FREE`), tested in tests/eastfloors.test.ts; the games arcade-beat.ts, arcade-orbit.ts and arcade-vr.ts, drawn by
 * eastfloors3d.ts in the inside's chunk, the prompts complexlifts.ts (through gamefloors.ts `GAME_SPOTS`), the walls
 * complexinside.ts.
 *
 * - **The rhythm hall**, T9-12 (floors 8 to 11): four cabinets a floor, two along each long side of the plate with their
 *   backs to the glass, Beat Lanes and Orbit on each side, each with a lit step pad in front of it where you stand.
 * - **The VR rooms**, T13-15 (floors 12 to 14): a world a floor (`VR_WORLDS`: Coral Deep, Moon Garden, Cloud Harbour),
 *   four booths a floor, two along each long side: a round pad with a low rail round its back, the headset on a post.
 *   You step onto the pad to put the headset on.
 *
 * Positions are on the tower's plate (x, z out from its middle, turned with its floor: complexplan.ts `toWorld()`).
 */
import type { ArcadeId } from './tycoon';
import { TOWERS, towerTurn } from './complex';
import { toWorld, towerY } from './complexplan';

type Rect = [number, number, number, number];
type V3 = { x: number; y: number; z: number };
const east = TOWERS.find((t) => t.id === 'east')!;

export const eastY = (i: number) => towerY(east, i);
export const eastTurn = (i: number) => towerTurn(east, i);
export const onEast = (i: number, lx: number, lz: number): [number, number] => toWorld(east.cx, east.cz, eastTurn(i), lx, lz);
const v3 = (i: number, lx: number, lz: number, h: number): V3 => {
  const [x, z] = onEast(i, lx, lz);
  return { x, y: eastY(i) + h, z };
};
/** Facing from one plate point to another (walk.ts's yaw, 0 facing −z) */
function facing(i: number, from: [number, number], to: [number, number]) {
  const [x, z] = onEast(i, from[0], from[1]);
  const [tx, tz] = onEast(i, to[0], to[1]);
  return { x, z, y: eastY(i), yaw: Math.atan2(-(tx - x), -(tz - z)) };
}

/* ---------- The rhythm hall ---------- */

export type RhythmId = Extract<ArcadeId, 'beat' | 'orbit'>;
export const RHYTHM_FLOORS = [8, 9, 10, 11];
/** A cabinet: `w` across, `d` deep, `h` tall, its back `z` out from the plate's middle; the step pad in front */
export const RHYTHM_CAB = { w: 0.82, d: 0.6, h: 1.42, z: 4.02, pad: 0.72 } as const;
export const RHYTHM_X = [-1.3, 1.3];
export interface RhythmCab {
  floor: number;
  game: RhythmId;
  lx: number;
  /** Its back's side (its screen faces the plate's middle: −side along z) */
  side: 1 | -1;
}
export const RHYTHM_CABS: RhythmCab[] = RHYTHM_FLOORS.flatMap((floor) =>
  ([1, -1] as const).flatMap((side) => RHYTHM_X.map((lx, k) => ({ floor, lx, side, game: ((k + (side === 1 ? 0 : 1)) % 2 ? 'orbit' : 'beat') as RhythmId }))),
);
/** Its face's z, and its pad's middle (on the floor in front) */
export const rhythmFace = (c: RhythmCab) => c.side * (RHYTHM_CAB.z - RHYTHM_CAB.d);
export const rhythmPad = (c: RhythmCab): [number, number] => [c.lx, rhythmFace(c) - c.side * (RHYTHM_CAB.pad / 2 + 0.05)];
export const rhythmStand = (c: RhythmCab) => facing(c.floor, rhythmPad(c), [c.lx, c.side * RHYTHM_CAB.z]);
export function rhythmView(c: RhythmCab): { eye: V3; at: V3 } {
  const face = rhythmFace(c);
  return { eye: v3(c.floor, c.lx, face - c.side * 0.66, RHYTHM_CAB.h * 0.72 + 0.04), at: v3(c.floor, c.lx, face, RHYTHM_CAB.h * 0.72) };
}

/* ---------- The VR rooms ---------- */

export const VR_FLOORS = [12, 13, 14];
export const VR_WORLDS = ['coral', 'moon', 'cloud'] as const;
export type VrWorld = (typeof VR_WORLDS)[number];
export const vrWorld = (floor: number): VrWorld => VR_WORLDS[Math.max(0, VR_FLOORS.indexOf(floor))];
/** A booth: its pad's radius, its middle's distance out, the rail round its back; the headset's post beside it */
export const BOOTH = { r: 0.5, z: 3.2, rail: 0.62, h: 0.9 } as const;
export const BOOTH_X = [-1.45, 1.45];
export interface Booth {
  floor: number;
  lx: number;
  side: 1 | -1;
}
export const BOOTHS: Booth[] = VR_FLOORS.flatMap((floor) => ([1, -1] as const).flatMap((side) => BOOTH_X.map((lx) => ({ floor, lx, side }))));
export const boothAt = (b: Booth): [number, number] => [b.lx, b.side * BOOTH.z];
/** Stood in the middle of the pad, facing out at the glass (the rail's behind the pad, by the glass) */
export const boothStand = (b: Booth) => facing(b.floor, boothAt(b), [b.lx, b.side * 6]);
export function boothView(b: Booth): { eye: V3; at: V3 } {
  // (from in front of him, toward the plate's middle, looking back at him in the headset)
  return { eye: v3(b.floor, b.lx + 0.4, b.side * (BOOTH.z - 1.5), 1.35), at: v3(b.floor, b.lx, b.side * BOOTH.z, 0.95) };
}

/** What stops you: the rhythm cabinets, and each booth's rail (round its outer half: a box along the glass side) and post */
export function eastFeet(): { floor: number; b: Rect }[] {
  const out: { floor: number; b: Rect }[] = [];
  for (const c of RHYTHM_CABS) {
    const [a, b] = [c.side * RHYTHM_CAB.z, rhythmFace(c)];
    out.push({ floor: c.floor, b: [c.lx - RHYTHM_CAB.w / 2, Math.min(a, b), c.lx + RHYTHM_CAB.w / 2, Math.max(a, b)] });
  }
  for (const b of BOOTHS) {
    const [x, z] = boothAt(b);
    const z0 = z + b.side * (BOOTH.r + 0.02);
    const z1 = z + b.side * (BOOTH.r + 0.16);
    out.push({ floor: b.floor, b: [x - BOOTH.rail, Math.min(z0, z1), x + BOOTH.rail, Math.max(z0, z1)] });
    // (the headset's post at the pad's outer side, toward the plate's middle in x)
    const px = x - Math.sign(x) * (BOOTH.r + 0.16);
    out.push({ floor: b.floor, b: [px - 0.07, z - 0.07, px + 0.07, z + 0.07] });
  }
  return out;
}
