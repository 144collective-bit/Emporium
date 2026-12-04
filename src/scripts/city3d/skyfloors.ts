/*
 * The towers' top floors, laid out (docs/emporium-plan.md Phase 14, as the plan designs them: the photo studio and the
 * dance club, the sky lounges, the sky deck). DOM-free (on `DOM_FREE`), tested in tests/skyfloors.test.ts; drawn by
 * skyfloors3d.ts in the inside's chunk, the prompts complexlifts.ts, the walls and seats complexinside.ts, the photo
 * studio-ui.ts (its picture photo.ts).
 *
 * - **The photo studio**, the main tower's T23 (`STUDIO_FLOOR`): a backdrop along the south glass with its paper run
 *   out over the floor, a mark on it, two soft lights on stands either side and the camera on its tripod facing it.
 *   On the mark, "Photo studio" opens the camera: a pose, then a comic-style picture to keep.
 * - **The dance club**, T24 (`CLUB_FLOOR`): a lit dance floor on the south side, the DJ's booth between two speaker
 *   stacks along the glass behind it, a juice bar along the north glass. "Dance" on the floor dances.
 * - **The sky lounges**: the main tower's T25-31 (T25 the club's own, `LOUNGE_FLOORS.main`) and the twins' T17-22
 *   (`LOUNGE_FLOORS.west`, `.east`): armchairs in pairs along the north and south glass and a row along the east,
 *   all facing out at the view, a side table between each pair; a juice bar along the west glass; a plant in each
 *   corner. Each floor its own colours (`loungeLook()`), quiet. A chair's sat on as the theatre's seats are.
 * - **The sky deck**, T32-34 (`DECK_FLOORS`): the photo booth, an arch at the north glass with the city behind you, on
 *   T32; on T34 a glass floor over the drop (`DECK_GLASS`): the floors under it on T32 and T33 open (`DECK_VOIDS`,
 *   railed), so it looks down three floors to the lounge on T31. Armchairs facing out round them.
 *
 * Positions are on a tower's plate (x, z out from its middle, turned with its floor: complexplan.ts `toWorld()`).
 */
import { TOWERS, towerTurn } from './complex';
import { CX_GLASS, CX_VOIDS, toWorld, towerY } from './complexplan';

type Rect = [number, number, number, number];
type V3 = { x: number; y: number; z: number };
export type TowerId = 'main' | 'west' | 'east';
const tower = (id: TowerId) => TOWERS.find((t) => t.id === id)!;

export const skyY = (t: TowerId, i: number) => towerY(tower(t), i);
export const skyTurn = (t: TowerId, i: number) => towerTurn(tower(t), i);
export const onSky = (t: TowerId, i: number, lx: number, lz: number): [number, number] => toWorld(tower(t).cx, tower(t).cz, skyTurn(t, i), lx, lz);
const v3 = (t: TowerId, i: number, lx: number, lz: number, h: number): V3 => {
  const [x, z] = onSky(t, i, lx, lz);
  return { x, y: skyY(t, i) + h, z };
};
/** Stood at `from` facing `to` (walk.ts's yaw, 0 facing −z) */
function facing(t: TowerId, i: number, from: [number, number], to: [number, number]) {
  const [x, z] = onSky(t, i, from[0], from[1]);
  const [tx, tz] = onSky(t, i, to[0], to[1]);
  return { x, z, y: skyY(t, i), yaw: Math.atan2(-(tx - x), -(tz - z)) };
}
/** The walkable plate's edge (the glass's inside: complexinside.ts `GLASS_IN`) */
export const edge = (t: TowerId) => tower(t).half - 0.18;

/* ---------- The photo studio ---------- */

export const STUDIO_FLOOR = 22;
export const STUDIO = {
  /** The backdrop: its wall's foot along the south glass, its paper out over the floor to `paper` */
  wall: [-2.5, 5.78, 2.5, 6.14] as Rect,
  paper: 4.05,
  /** The mark, the lights' stands, the tripod */
  mark: [0, 4.85] as [number, number],
  lights: [
    [-2.05, 3.95],
    [2.05, 3.95],
  ] as [number, number][],
  tripod: [0, 2.85] as [number, number],
} as const;
export const studioStand = () => facing('main', STUDIO_FLOOR, STUDIO.mark, STUDIO.tripod);
/** The photo's camera: at the tripod, a little over his head height, on him */
export const studioView = (): { eye: V3; at: V3 } => ({ eye: v3('main', STUDIO_FLOOR, STUDIO.tripod[0], STUDIO.tripod[1] + 0.12, 1.32), at: v3('main', STUDIO_FLOOR, STUDIO.mark[0], STUDIO.mark[1], 0.92) });

/* ---------- The dance club ---------- */

export const CLUB_FLOOR = 23;
export const CLUB = {
  /** The dance floor (drawn, walked on), its tiles across and deep */
  floor: [-2.6, 2.3, 2.6, 5.3] as Rect,
  tiles: [10, 6] as [number, number],
  dj: [-1.3, 5.5, 1.3, 6.14] as Rect,
  speakers: [
    [-2.6, 5.5, -1.75, 6.14],
    [1.75, 5.5, 2.6, 6.14],
  ] as Rect[],
  bar: [-2.4, -6.14, 2.4, -5.55] as Rect,
  /** Where "Dance" puts you, facing the DJ */
  dance: [0, 3.75] as [number, number],
} as const;
export const danceStand = () => facing('main', CLUB_FLOOR, CLUB.dance, [0, 6]);

/* ---------- The sky lounges ---------- */

export const LOUNGE_FLOORS: Record<TowerId, number[]> = { main: [24, 25, 26, 27, 28, 29, 30], west: [16, 17, 18, 19, 20, 21], east: [16, 17, 18, 19, 20, 21] };
/** An armchair: across, deep, its hips' height, its back's top; how far in from the glass its middle sits */
export const CHAIR = { w: 0.62, d: 0.6, hip: 0.42, back: 0.82, in: 0.55 } as const;
export interface Chair {
  tower: TowerId;
  floor: number;
  x: number;
  z: number;
  /** The way its sitter faces (the plate's: 0 toward +z) */
  ry: number;
}
/** The pairs' middles along the north and south glass, and the row's along the east, by the plate's size */
const PAIRS: Record<'big' | 'small', number[]> = { big: [-4, 0, 4], small: [-2, 2] };
const ROW: Record<'big' | 'small', number[]> = { big: [-1.2, -0.4, 0.4, 1.2], small: [-0.75, 0, 0.75] };
const size = (t: TowerId) => (t === 'main' ? 'big' : 'small');
/** A lounge's (or the deck's) armchairs: `sides` which of north (−z), south (+z) and east (+x) have them */
function chairsOn(t: TowerId, floor: number, sides: ('n' | 's' | 'e')[]): Chair[] {
  const E = edge(t) - CHAIR.in;
  const out: Chair[] = [];
  for (const s of sides) {
    if (s === 'e') for (const z of ROW[size(t)]) out.push({ tower: t, floor, x: E, z, ry: Math.PI / 2 });
    else {
      const sz = s === 's' ? 1 : -1;
      for (const m of PAIRS[size(t)]) for (const d of [-0.5, 0.5]) out.push({ tower: t, floor, x: m + d, z: sz * E, ry: sz === 1 ? 0 : Math.PI });
    }
  }
  return out;
}
/** The side tables between each pair (on the north and south glass) */
export const TABLE = 0.3;
const tablesOn = (t: TowerId, floor: number, sides: ('n' | 's')[]) => sides.flatMap((s) => PAIRS[size(t)].map((m) => ({ tower: t, floor, x: m, z: (s === 's' ? 1 : -1) * (edge(t) - CHAIR.in) })));
/** The juice bar along the west glass: its counter, and where you stand at it */
export const juiceBar = (t: TowerId): Rect => {
  const E = edge(t);
  const half = t === 'main' ? 1.6 : 1.1;
  return [-E, -half, -E + 0.55, half];
};
export const JUICE_FLOORS: Record<TowerId, number[]> = { main: [CLUB_FLOOR, ...LOUNGE_FLOORS.main], west: LOUNGE_FLOORS.west, east: LOUNGE_FLOORS.east };
export const juiceStand = (t: TowerId, floor: number) => {
  // (the club's bar is along its north glass; a lounge's along the west)
  if (t === 'main' && floor === CLUB_FLOOR) return facing(t, floor, [0, CLUB.bar[3] + 0.45], [0, CLUB.bar[1]]);
  const b = juiceBar(t);
  return facing(t, floor, [b[2] + 0.45, 0], [b[0], 0]);
};
/** The plants in the corners */
export const PLANT = 0.42;
const plantsOn = (t: TowerId, floor: number) => [-1, 1].flatMap((sx) => [-1, 1].map((sz) => ({ tower: t, floor, x: sx * (edge(t) - 0.42), z: sz * (edge(t) - 0.42) })));

/** A lounge floor's colours: three looks in turn up a tower (its rug and the chairs' cloth) */
export const LOUNGE_LOOKS = [
  { rug: '#2a3a5c', cloth: '#5a6a9a', name: 'Blue' },
  { rug: '#3a2a4c', cloth: '#8a5a8a', name: 'Plum' },
  { rug: '#24403a', cloth: '#4a8a7a', name: 'Sea' },
] as const;
export const loungeLook = (t: TowerId, floor: number) => LOUNGE_LOOKS[(floor + (t === 'main' ? 0 : t === 'west' ? 1 : 2)) % LOUNGE_LOOKS.length];

/** The juices, made up (one a floor, the bar's own; nothing costs) */
export const JUICES = ['Sunrise Squeeze', 'Green Glow', 'Berry Static', 'Mango Drift', 'Citrus Spark', 'Melon Haze', 'Ginger Pulse'] as const;
export const juiceFor = (t: TowerId, floor: number) => JUICES[(floor * 3 + (t === 'main' ? 0 : t === 'west' ? 1 : 2)) % JUICES.length];

/* ---------- The sky deck ---------- */

export const DECK_FLOORS = [31, 32, 33];
/** The glass floor on T34, and the openings under it on T33 and T32 (a little wider a floor down: the plates turn;
 * complexplan.ts `CX_GLASS`, `CX_VOIDS`, there as x0, x1, z0, z1) */
const xzRect = (b: [number, number, number, number]): Rect => [b[0], b[2], b[1], b[3]];
export const DECK_GLASS = { floor: CX_GLASS[0].floor, b: xzRect(CX_GLASS[0].b) };
export const DECK_VOIDS: { floor: number; b: Rect }[] = CX_VOIDS.filter((v) => v.tower === 'main' && DECK_FLOORS.includes(v.floor)).map((v) => ({ floor: v.floor, b: xzRect(v.b) }));
/** The photo booth on T32: an arch at the north glass, you under it facing in, the city behind you */
export const BOOTH_FLOOR = 31;
export const PHOTO_BOOTH = { at: [0, -5.45] as [number, number], w: 1.9, post: 0.12 } as const;
export const boothStand = () => facing('main', BOOTH_FLOOR, PHOTO_BOOTH.at, [0, 0]);
export const boothView = (): { eye: V3; at: V3 } => ({ eye: v3('main', BOOTH_FLOOR, 0, PHOTO_BOOTH.at[1] + 2.1, 1.3), at: v3('main', BOOTH_FLOOR, 0, PHOTO_BOOTH.at[1], 0.95) });

/* ---------- Every floor's things ---------- */

/** Every armchair (lounges and deck) */
export const CHAIRS: Chair[] = [
  ...(['main', 'west', 'east'] as const).flatMap((t) => LOUNGE_FLOORS[t].flatMap((f) => chairsOn(t, f, ['n', 's', 'e']))),
  // (the deck: round the opening on T32 and T33 and the glass on T34, the north side's on T33 and T34 only, T32's the
  // booth's)
  ...DECK_FLOORS.flatMap((f) => chairsOn('main', f, f === BOOTH_FLOOR ? ['e'] : ['n', 'e'])),
];
export const TABLES = [...(['main', 'west', 'east'] as const).flatMap((t) => LOUNGE_FLOORS[t].flatMap((f) => tablesOn(t, f, ['n', 's']))), ...DECK_FLOORS.filter((f) => f !== BOOTH_FLOOR).flatMap((f) => tablesOn('main', f, ['n']))];
export const PLANTS = [...(['main', 'west', 'east'] as const).flatMap((t) => [...LOUNGE_FLOORS[t], ...(t === 'main' ? DECK_FLOORS : [])].flatMap((f) => plantsOn(t, f)))];

/** A chair's solid: its back half (the front's where he sits and stands), as the theatre's */
export function chairFoot(c: Chair): Rect {
  const [fx, fz] = [Math.sin(c.ry), Math.cos(c.ry)];
  const [rx, rz] = [fz, -fx];
  const pts = [-CHAIR.w / 2, CHAIR.w / 2].flatMap((u) => [-CHAIR.d / 2, -0.04].map((v) => [c.x + rx * u + fx * v, c.z + rz * u + fz * v]));
  return [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))];
}
const sq = (x: number, z: number, h: number): Rect => [x - h, z - h, x + h, z + h];

/** What stops you on a tower's top floors */
export function skyFeet(t: TowerId): { floor: number; b: Rect }[] {
  const out: { floor: number; b: Rect }[] = [];
  if (t === 'main') {
    out.push({ floor: STUDIO_FLOOR, b: STUDIO.wall });
    for (const [x, z] of STUDIO.lights) out.push({ floor: STUDIO_FLOOR, b: sq(x, z, 0.2) });
    out.push({ floor: STUDIO_FLOOR, b: sq(...STUDIO.tripod, 0.2) });
    for (const b of [CLUB.dj, ...CLUB.speakers, CLUB.bar]) out.push({ floor: CLUB_FLOOR, b });
    for (const [s, d] of [
      [-1, 0],
      [1, 0],
    ])
      out.push({ floor: BOOTH_FLOOR, b: sq(PHOTO_BOOTH.at[0] + s * (PHOTO_BOOTH.w / 2), PHOTO_BOOTH.at[1] + d, PHOTO_BOOTH.post) });
  }
  for (const f of LOUNGE_FLOORS[t]) out.push({ floor: f, b: juiceBar(t) });
  for (const c of CHAIRS) if (c.tower === t) out.push({ floor: c.floor, b: chairFoot(c) });
  for (const k of TABLES) if (k.tower === t) out.push({ floor: k.floor, b: sq(k.x, k.z, TABLE / 2) });
  for (const p of PLANTS) if (p.tower === t) out.push({ floor: p.floor, b: sq(p.x, p.z, PLANT / 2) });
  return out;
}

/**
 * The armchair to sit on near (x, z) at height y (the `seat` hook, through complexplan.ts, as the theatre's seats): the
 * nearest whose standing spot (`stand` in front of it) he's within `reach` of, in the world, its hips' height `h`
 */
export function skySeat(x: number, z: number, y: number, stand: number, reach = 0.8): { x: number; z: number; ry: number; h: number } | null {
  let best: { x: number; z: number; ry: number; h: number } | null = null;
  let bd = reach;
  for (const c of CHAIRS) {
    if (Math.abs(skyY(c.tower, c.floor) - y) > 0.5) continue;
    const [wx, wz] = onSky(c.tower, c.floor, c.x, c.z);
    if (Math.abs(wx - x) > 2 || Math.abs(wz - z) > 2) continue;
    const ry = c.ry + skyTurn(c.tower, c.floor);
    const d = Math.hypot(wx + Math.sin(ry) * stand - x, wz + Math.cos(ry) * stand - z);
    if (d < bd) (bd = d), (best = { x: wx, z: wz, ry, h: CHAIR.hip });
  }
  return best;
}

/** The prompts on the top floors: the studio's mark, the dance floor, the juice bars, the photo booth */
export interface SkySpot {
  id: string;
  tower: TowerId;
  floor: number;
  label: string;
  stand: { x: number; z: number; y: number; yaw: number };
}
export const SKY_SPOTS: SkySpot[] = [
  { id: 'photo:studio', tower: 'main', floor: STUDIO_FLOOR, label: 'Photo studio', stand: studioStand() },
  { id: 'dance', tower: 'main', floor: CLUB_FLOOR, label: 'Dance', stand: danceStand() },
  { id: 'photo:booth', tower: 'main', floor: BOOTH_FLOOR, label: 'Photo booth', stand: boothStand() },
  ...(['main', 'west', 'east'] as const).flatMap((t) => JUICE_FLOORS[t].map((f) => ({ id: `juice:${t}:${f}`, tower: t, floor: f, label: 'Juice bar', stand: juiceStand(t, f) }))),
];
/** The floors this phase fills, by tower (no coming-soon spot there) */
export const SKY_FLOORS: Record<TowerId, number[]> = { main: [STUDIO_FLOOR, CLUB_FLOOR, ...LOUNGE_FLOORS.main, ...DECK_FLOORS], west: LOUNGE_FLOORS.west, east: LOUNGE_FLOORS.east };
