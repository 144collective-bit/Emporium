/*
 * The lanes, skill alley and the retro museum, laid out (docs/emporium-plan.md Phase 10, the owner's calls,
 * 2026-12-03). DOM-free (on `DOM_FREE`), tested in tests/gamefloors.test.ts; the rules are arcade-bowl.ts and the
 * ten arcade-<id>.ts, the drawing gamefloors3d.ts (in the inside's chunk), the prompts complexlifts.ts, the walls
 * complexinside.ts, the games run by arcade-ui.ts.
 *
 * - **The lanes**, the main tower's T9-10 (floors 8 and 9): on each floor two pairs of lanes along the plate's x,
 *   north and south of the core, yours the inner and the house's bowler's the outer; the approach at the west end,
 *   the pins at the east under a hood. The rules' lane (metres: arcade-bowl.ts) is drawn `LANE_K` to the metre across
 *   and on the approach and the pin deck, shortened down its long middle to fit the floor (`laneX()`).
 * - **Skill alley**, the west tower's T7 and T13-15 (floors 6, 12, 13, 14): a game's two machines a floor, north and
 *   south of the core, each long along x with you at its west end: Hoop Shot on T7, Ring Roll on T13, Flash Wall on
 *   T14, Bell Ringer on T15. Each is played full screen, as a cabinet is.
 * - **The retro museum**, the west tower's T9-12 (floors 8 to 11): its six cabinets, two a floor on T9-11 (north and
 *   south, facing in), and all six on T12 (three a side), each with a plaque beside it.
 *
 * Positions are on a tower's plate (x, z out from its middle, turned with its floor: complexplan.ts `toWorld()`).
 */
import type { ArcadeId } from './tycoon';
import { TOWERS, towerTurn } from './complex';
import { toWorld, towerY } from './complexplan';
import { GUTTER, HEAD, PIT } from './arcade-bowl';
import { TABLE_SPOTS, dartsView, poolView, standAt } from './poolhall';
import { HOLES, MINI_FLOORS, PATCHES, miniStand, miniView } from './minigolf';
import { HANGAR_FLOORS, LAUNCH, droneStand, droneView, launchPose } from './drone';
import { FREE_FLOORS } from './freerun';
import { RIGS, SIM_FLOORS, rigStand, rigView } from './simrig';
import { THEATRE_FLOORS } from './theatre';
import { BOOTHS, RHYTHM_CABS, RHYTHM_FLOORS, VR_FLOORS, boothStand, boothView, rhythmStand, rhythmView } from './eastfloors';

type Pt = [number, number];
type Rect = [number, number, number, number];
type V3 = { x: number; y: number; z: number };
export type View = { eye: V3; at: V3 };
/** Where he stands to play (`seat`: sat down there as it starts, its middle and his hips' height: the sims' rigs) */
export type Stand = { x: number; z: number; y: number; yaw: number; seat?: { x: number; z: number; h: number } };
type TowerId = 'main' | 'west' | 'east';
const tower = (id: TowerId) => TOWERS.find((t) => t.id === id)!;

/** A floor's walking height and turn; a point on its plate in the world */
export const plateY = (t: TowerId, i: number) => towerY(tower(t), i);
export const plateTurn = (t: TowerId, i: number) => towerTurn(tower(t), i);
export const onFloor = (t: TowerId, i: number, lx: number, lz: number): Pt => {
  const tw = tower(t);
  return toWorld(tw.cx, tw.cz, plateTurn(t, i), lx, lz);
};
/** Facing from one plate point to another (walk.ts's yaw, 0 facing −z) */
function facing(t: TowerId, i: number, from: Pt, to: Pt): Stand {
  const [x, z] = onFloor(t, i, from[0], from[1]);
  const [tx, tz] = onFloor(t, i, to[0], to[1]);
  return { x, z, y: plateY(t, i), yaw: Math.atan2(-(tx - x), -(tz - z)) };
}
const v3 = (t: TowerId, i: number, lx: number, lz: number, h: number): V3 => {
  const [x, z] = onFloor(t, i, lx, lz);
  return { x, y: plateY(t, i) + h, z };
};

/* ---------- The lanes ---------- */

/** The rules' metre across a lane, on its approach and its deck; the foul line's x on the plate, the pit's end */
export const LANE_K = 0.68;
export const FOUL_X = -4.4;
export const PIT_X = 6.1;
/** Where the long middle ends (the pin deck's start, in the rules' metres) and its x on the plate */
export const DECK_FROM = HEAD - 0.5;
export const DECK_X = PIT_X - (PIT - DECK_FROM) * LANE_K;
/** The long middle's shortening: the plate's x a rules' metre there */
export const LONG_K = (DECK_X - FOUL_X) / DECK_FROM;
/** The lanes' middles across the plate (each side's; the south's the same, negative), the lane's width (gutters in) */
export const LANE_Z = { you: 3.85, house: 5.1 } as const;
export const LANE_W = 2 * GUTTER * LANE_K;
export const LANE_FLOORS = [8, 9];
/** The rules' z down the lane to the plate's x */
export const laneX = (z: number) => (z <= 0 ? FOUL_X + z * LANE_K : z <= DECK_FROM ? FOUL_X + z * LONG_K : DECK_X + (z - DECK_FROM) * LANE_K);
/** A pair: its floor, its side (1 north... the plate's +z, −1 the other), your lane's middle and the house's */
export interface LanePair {
  floor: number;
  side: 1 | -1;
}
export const LANE_PAIRS: LanePair[] = LANE_FLOORS.flatMap((floor) => ([1, -1] as const).map((side) => ({ floor, side })));
/** A point of a pair's lane (yours or the house's): the rules' x across (+ to the right as you bowl), z down it, `h` up */
export function lanePoint(p: LanePair, which: 'you' | 'house', x: number, z: number, h: number): V3 {
  // (bowling along the plate's +x, your right is the plate's +z)
  return v3('main', p.floor, laneX(z), p.side * LANE_Z[which] + x * LANE_K, h);
}
/** Where you stand to bowl: on the approach behind your ball, facing down the lane */
export const laneStand = (p: LanePair): Stand => facing('main', p.floor, [laneX(-1.3), p.side * LANE_Z.you + 0.18 * LANE_K], [PIT_X, p.side * LANE_Z.you]);
/** The camera: behind the ball (the rules' z `bz`, x `bx`; null at its rest), down the lane; on the pins once it's there */
export function laneView(p: LanePair, ball: { x: number; z: number } | null): View {
  // (at rest from over his left shoulder, a little higher, so he's not in the way of the lane)
  const z = ball ? Math.min(ball.z, HEAD - 3.4) : -0.4;
  const x = ball ? ball.x * 0.6 : -0.5;
  return { eye: lanePoint(p, 'you', x, z - 2.2, ball ? 0.95 : 1.15), at: lanePoint(p, 'you', 0, Math.max(z + 7, HEAD - 2), 0.12) };
}
/** The lanes' feet (each pair's beds, gutters and the house's return between, the hood): from the foul line to the pit */
export function laneFeet(): { floor: number; b: Rect }[] {
  return LANE_PAIRS.map((p) => {
    const [a, b] = [p.side * (LANE_Z.you - LANE_W / 2 - 0.06), p.side * (LANE_Z.house + LANE_W / 2 + 0.06)];
    return { floor: p.floor, b: [FOUL_X, Math.min(a, b), PIT_X + 0.12, Math.max(a, b)] as Rect };
  });
}

/* ---------- Skill alley ---------- */

export type AlleyId = Extract<ArcadeId, 'hoops' | 'roll' | 'react' | 'bell'>;
/** The machines' floors (the west tower's, 0-based) and each floor's game */
export const ALLEY_FLOORS: Record<number, AlleyId> = { 6: 'hoops', 12: 'roll', 13: 'react', 14: 'bell' };
/** A machine: long along the plate's x (`MACHINE.l`), you at its west end; its middle */
export const MACHINE = { l: 2.1, w: 0.9, z: 3.3 } as const;
export interface Machine {
  floor: number;
  game: AlleyId;
  lx: number;
  lz: number;
}
export const MACHINES: Machine[] = Object.entries(ALLEY_FLOORS).flatMap(([f, game]) => [1, -1].map((s) => ({ floor: Number(f), game, lx: 0.15, lz: s * MACHINE.z })));
export const machineStand = (m: Machine): Stand => facing('west', m.floor, [m.lx - MACHINE.l / 2 - 0.42, m.lz], [m.lx + MACHINE.l / 2, m.lz]);
export function machineView(m: Machine): View {
  // (from behind him, over the machine down its length)
  return { eye: v3('west', m.floor, m.lx - MACHINE.l / 2 - 1.05, m.lz, 1.2), at: v3('west', m.floor, m.lx + 0.25, m.lz, 0.55) };
}

/* ---------- The retro museum ---------- */

export type RetroId = Extract<ArcadeId, 'lander' | 'vault' | 'raid' | 'volley' | 'worm' | 'rotor'>;
export const MUSEUM_FLOORS = [8, 9, 10, 11];
/** The cabinet (as the grand hall's, arcadehall.ts `CAB`, a little older and squarer) */
export const RETRO_CAB = { w: 0.7, d: 0.6, h: 1.26 } as const;
/** How far out its back stands (against nothing: a free-standing row), its plaque beside it */
const CAB_Z = 3.45;
export interface Cabinet {
  floor: number;
  game: RetroId;
  lx: number;
  /** Its back's side (its screen faces the core: −side along z) */
  side: 1 | -1;
}
const PAIRS: [number, RetroId, RetroId][] = [
  [8, 'lander', 'rotor'],
  [9, 'vault', 'worm'],
  [10, 'raid', 'volley'],
];
export const RETRO_CABS: Cabinet[] = [
  ...PAIRS.flatMap(([floor, n, s]) => [
    { floor, game: n, lx: 0, side: 1 as const },
    { floor, game: s, lx: 0, side: -1 as const },
  ]),
  // (T12: all six in a row a side)
  ...(['lander', 'vault', 'raid'] as RetroId[]).map((game, k) => ({ floor: 11, game, lx: (k - 1) * 1.5, side: 1 as const })),
  ...(['volley', 'worm', 'rotor'] as RetroId[]).map((game, k) => ({ floor: 11, game, lx: (k - 1) * 1.5, side: -1 as const })),
];
/** A cabinet's middle on the plate, and its plaque's (on a post at its right as you face it) */
export const cabAt = (c: Cabinet): Pt => [c.lx, c.side * CAB_Z];
export const plaqueAt = (c: Cabinet): Pt => [c.lx + c.side * -0.62, c.side * (CAB_Z - 0.1)];
export const cabStand = (c: Cabinet): Stand => facing('west', c.floor, [c.lx, c.side * (CAB_Z - RETRO_CAB.d / 2 - 0.6)], cabAt(c));
export function cabView(c: Cabinet): View {
  // (onto its screen: in front of its face, a little above its middle, as arcade-ui.ts frames a cabinet)
  const face = c.side * (CAB_Z - RETRO_CAB.d / 2);
  return { eye: v3('west', c.floor, c.lx, face - c.side * 0.62, RETRO_CAB.h * 0.72 + 0.04), at: v3('west', c.floor, c.lx, face, RETRO_CAB.h * 0.72) };
}

/** The west tower's feet: the machines and the cabinets with their plaques */
export function westFeet(): { floor: number; b: Rect }[] {
  const out: { floor: number; b: Rect }[] = MACHINES.map((m) => ({ floor: m.floor, b: [m.lx - MACHINE.l / 2, m.lz - MACHINE.w / 2, m.lx + MACHINE.l / 2, m.lz + MACHINE.w / 2] as Rect }));
  for (const c of RETRO_CABS) {
    const [x, z] = cabAt(c);
    const [px, pz] = plaqueAt(c);
    out.push({ floor: c.floor, b: [x - RETRO_CAB.w / 2, z - RETRO_CAB.d / 2, x + RETRO_CAB.w / 2, z + RETRO_CAB.d / 2] });
    out.push({ floor: c.floor, b: [px - 0.08, pz - 0.08, px + 0.08, pz + 0.08] });
  }
  return out;
}

/* ---------- Mini golf (Phase 11: its holes minigolf.ts) ---------- */

/** The camera on hole `k`'s tee (the tee in the hole's 0-1 frame), down the line to its cup */
function miniTeeView(k: number, tee: { x: number; z: number }): View {
  const p = PATCHES[k % 6];
  const b = { x: tee.x * p.L, z: tee.z * p.W };
  const c = HOLES[k].cup;
  return miniView(k, b, Math.atan2(c[1] * p.W - b.z, c[0] * p.L - b.x));
}

/* ---------- Every spot ---------- */

/**
 * Every place a game's played at off the grand hall, one list: the pool tables and dartboards first (poolhall.ts
 * `TABLE_SPOTS`, their indices kept), then the lanes, the machines, the cabinets. A prompt's id is
 * `arcade:<game>@<index>`; arcade-ui.ts frames its `view` and stands him at `stand`.
 */
export interface GameSpot {
  tower: TowerId;
  floor: number;
  game: ArcadeId;
  kind: 'pool' | 'darts' | 'lane' | 'machine' | 'cabinet' | 'mini' | 'drone' | 'sim' | 'rhythm' | 'vr';
  stand: Stand;
  view: View;
  /** Its lane pair, machine or cabinet (the drawing's) */
  pair?: LanePair;
}
export const GAME_SPOTS: GameSpot[] = [
  ...TABLE_SPOTS.map((t) => ({ tower: 'west' as const, floor: t.floor, game: t.game, kind: t.kind, stand: standAt(t), view: t.kind === 'pool' ? poolView(t, null) : dartsView(t) })),
  ...LANE_PAIRS.map((p) => ({ tower: 'main' as const, floor: p.floor, game: 'bowl' as ArcadeId, kind: 'lane' as const, stand: laneStand(p), view: laneView(p, null), pair: p })),
  ...MACHINES.map((m) => ({ tower: 'west' as const, floor: m.floor, game: m.game, kind: 'machine' as const, stand: machineStand(m), view: machineView(m) })),
  ...RETRO_CABS.map((c) => ({ tower: 'west' as const, floor: c.floor, game: c.game, kind: 'cabinet' as const, stand: cabStand(c), view: cabView(c) })),
  // (mini golf's three floors, Phase 11: each floor's first tee, a round from there round all eighteen: minigolf.ts)
  ...MINI_FLOORS.map((f, n) => {
    const k = n * 6;
    const tee = { x: HOLES[k].tee[0], z: HOLES[k].tee[1] };
    return { tower: 'main' as const, floor: f, game: 'mini' as ArcadeId, kind: 'mini' as const, stand: miniStand(f), view: miniTeeView(k, tee) };
  }),
  // (the drone hangar's pad, Phase 12: drone.ts)
  { tower: 'main' as const, floor: LAUNCH, game: 'drone' as ArcadeId, kind: 'drone' as const, stand: droneStand(), view: (() => { const p = launchPose(); return droneView(p.pos, p.yaw); })() },
  // (the east tower's sim rigs, Phase 13: simrig.ts)
  ...RIGS.map((r) => ({ tower: 'east' as const, floor: r.floor, game: 'sim' as ArcadeId, kind: 'sim' as const, stand: rigStand(r), view: rigView(r) })),
  // (its rhythm hall's cabinets and its VR rooms' booths, Phase 13: eastfloors.ts)
  ...RHYTHM_CABS.map((c) => ({ tower: 'east' as const, floor: c.floor, game: c.game as ArcadeId, kind: 'rhythm' as const, stand: rhythmStand(c), view: rhythmView(c) })),
  ...BOOTHS.map((b) => ({ tower: 'east' as const, floor: b.floor, game: 'vr' as ArcadeId, kind: 'vr' as const, stand: boothStand(b), view: boothView(b) })),
];
/** The floors with games on them, by tower (no coming-soon spot there) */
export const GAME_FLOORS: Record<TowerId, number[]> = {
  main: [...LANE_FLOORS, ...MINI_FLOORS, ...HANGAR_FLOORS, ...FREE_FLOORS],
  west: [...new Set(GAME_SPOTS.filter((s) => s.tower === 'west').map((s) => s.floor))],
  east: [...SIM_FLOORS, ...THEATRE_FLOORS, ...RHYTHM_FLOORS, ...VR_FLOORS],
};
