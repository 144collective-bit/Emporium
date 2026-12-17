/*
 * Riverside Raceway's venue (docs/kart-harbour-plan.md, Phase 4): the buildings and what stands
 * round the circuit, in the site's frame (u east, v south from its north-west corner, kartcircuit2.ts `SITE2`).
 * DOM-free, tested in tests/kartvenue2.test.ts; drawn by kartvenue2-3d.ts (with the track's district, `karts2`).
 *
 * 4a, the workshops and the tyre store, along the site's south side west of the paddock ("stacked tyres and
 * workshops etc.", the owner's ask), on a concrete apron facing the track:
 * - **the tuning shed**: open-fronted, three bays behind roller doors half up; benches with vices along its back under
 *   the tool walls, karts up on stands, an engine rack, a parts counter at its east end;
 * - **the tyre store**: open-fronted, steel racks of tyres along its walls, a tyre-fitting machine;
 * - **tyres stacked everywhere**: loose stacks by the sheds and along the pit lane's garage side, and the corners' tyre
 *   walls painted in the club's colours (kartgrounds2-3d.ts).
 * 4b, the hire-kart garage, on the strip's east end (u 50 to 64): rows of hire karts under a canopy, a helmet rack, the
 * sign-on cabin with its desk and a briefing room's benches facing a screen (a circuit and flags on it: no words).
 * 4c, the paddock, on hardstanding east of the hire garage (u 66 to 124), the service road's end at its south edge:
 * team transporters along the south with an awning each (karts on stands, a tool chest, tyres under it), vans with
 * their trailers, the kart wash in its north-west corner, and by the pit entry the scrutineering bay and the
 * weighbridge.
 * 4d, race control and safety, on the yard east of the paddock (u 126 to 172): the timing tower (three storeys, the
 * control room glazed on top, a timing board of lit bars on its track side: no words or numbers), the medical cabin
 * and its car, the recovery tractor, a fire point. The marshal posts round the lap are kartside2.ts.
 * 4e, the visitors' side, along the river (north): the fence round the site and the gate's arch; the plaza inside the
 * gate with the ticket kiosk, the toilet block, the café-bar's deck facing the river, the podium and the clubhouse
 * (its door, the trophy cabinet behind its glass); the covered grandstand behind the catch fencing on the riverside
 * straight; two LED screens; flags down the gate's path; and the people (`KART2_PEOPLE`, the stand's fans).
 */
import { CIRCUIT2, SITE2 } from './kartcircuit2';
import { WEST_BANK, kart2Ground } from './kartpark2';

/** A rectangle in the site's frame */
export interface URect {
  u0: number;
  v0: number;
  u1: number;
  v1: number;
}
/** A solid in the world: x0, z0, x1, z1, its top (solids.ts `Box`) */
export type Box2 = [number, number, number, number, number];

/** The club's colours (the tyre walls, the sheds' fascias, the karts on stands) */
export const CLUB = { a: '#2aabee', b: '#ff4fa3', ink: '#1b1830' } as const;

/** The concrete apron the sheds stand on, from the run-off's barriers to the site's south edge */
export const APRON2: URect = { u0: 3, v0: 131, u1: 64, v1: 154 };
/** The tuning shed: three bays, open to the track (north) behind roller doors half up */
export const WORKSHOP2 = { u0: 6, v0: 137, u1: 30, v1: 151, h: 4.4, bays: 3 } as const;
/** The tyre store: open to the track, racks along its walls */
export const TYRESTORE2 = { u0: 33, v0: 139, u1: 47, v1: 151, h: 3.8 } as const;
/** The hire-kart garage's land (4b), kept clear */
export const HIRE2_LAND: URect = { u0: 50, v0: 133, u1: 64, v1: 154 };
/** How thick the sheds' walls are */
export const WALL = 0.25;

/** Inside the tuning shed: the benches along its back, the karts on stands, the engine rack, the parts counter */
export const BENCHES2: URect[] = Array.from({ length: WORKSHOP2.bays }, (_, k) => {
  const w = (WORKSHOP2.u1 - WORKSHOP2.u0) / WORKSHOP2.bays;
  const u0 = WORKSHOP2.u0 + k * w;
  return { u0: u0 + 1.2, v0: WORKSHOP2.v1 - WALL - 0.9, u1: u0 + w - (k === WORKSHOP2.bays - 1 ? 3.4 : 1.2), v1: WORKSHOP2.v1 - WALL };
});
/** A kart up on a stand in each bay, and one on a trolley in the first: where (the kart's middle) and which way it faces (radians, 0 east) */
export const STANDS2: { u: number; v: number; ry: number; trolley: boolean }[] = [
  ...Array.from({ length: WORKSHOP2.bays }, (_, k) => {
    const w = (WORKSHOP2.u1 - WORKSHOP2.u0) / WORKSHOP2.bays;
    return { u: WORKSHOP2.u0 + (k + 0.5) * w, v: WORKSHOP2.v0 + 6.6, ry: Math.PI / 2, trolley: false };
  }),
  { u: WORKSHOP2.u0 + 3.2, v: WORKSHOP2.v0 + 3.4, ry: 0.3, trolley: true },
];
/** The engine rack: a steel shelf of engines against the shed's west wall */
export const ENGINE_RACK2: URect = { u0: WORKSHOP2.u0 + WALL, v0: WORKSHOP2.v0 + 4.5, u1: WORKSHOP2.u0 + WALL + 0.8, v1: WORKSHOP2.v0 + 10 };
/** The parts counter at the shed's east end, its shelves behind it against the east wall */
export const COUNTER2: URect = { u0: WORKSHOP2.u1 - 3.6, v0: WORKSHOP2.v0 + 3.5, u1: WORKSHOP2.u1 - 2.9, v1: WORKSHOP2.v0 + 9.5 };
export const PARTS_SHELF2: URect = { u0: WORKSHOP2.u1 - WALL - 0.7, v0: WORKSHOP2.v0 + 3, u1: WORKSHOP2.u1 - WALL, v1: WORKSHOP2.v1 - WALL - 1 };

/** Inside the tyre store: racks along its back and both sides, the fitting machine in the middle */
export const RACKS2: URect[] = [
  { u0: TYRESTORE2.u0 + WALL, v0: TYRESTORE2.v1 - WALL - 0.9, u1: TYRESTORE2.u1 - WALL, v1: TYRESTORE2.v1 - WALL },
  { u0: TYRESTORE2.u0 + WALL, v0: TYRESTORE2.v0 + 2.5, u1: TYRESTORE2.u0 + WALL + 0.9, v1: TYRESTORE2.v1 - WALL - 1.6 },
  { u0: TYRESTORE2.u1 - WALL - 0.9, v0: TYRESTORE2.v0 + 2.5, u1: TYRESTORE2.u1 - WALL, v1: TYRESTORE2.v1 - WALL - 1.6 },
];
/** The rack's shelves (heights over the floor) */
export const RACK_SHELVES = [0.35, 1.15, 1.95];
export const FITTER2 = { u: (TYRESTORE2.u0 + TYRESTORE2.u1) / 2, v: TYRESTORE2.v0 + 6.5 } as const;

/** Loose stacks of tyres: how many high, where (site frame) */
export interface TyreStack {
  u: number;
  v: number;
  n: number;
}
/** A tyre's radius and depth, lying flat in a stack */
export const TYRE2 = { r: 0.33, h: 0.24 } as const;
export const STACKS2: TyreStack[] = [
  // (by the tuning shed's front, between its bays' doors, and at its corners)
  ...[0, 1, 2, 3].map((k): TyreStack => ({ u: WORKSHOP2.u0 + (k * (WORKSHOP2.u1 - WORKSHOP2.u0)) / WORKSHOP2.bays + (k === 0 ? -0.8 : k === 3 ? 0.8 : 0), v: WORKSHOP2.v0 - 1.2, n: 3 + (k % 2) })),
  { u: WORKSHOP2.u0 - 1.4, v: WORKSHOP2.v0 + 2, n: 5 },
  { u: WORKSHOP2.u0 - 1.4, v: WORKSHOP2.v0 + 2.8, n: 4 },
  // (by the tyre store: piles either side of its front, a row along its west side)
  { u: TYRESTORE2.u0 - 0.9, v: TYRESTORE2.v0 - 1.0, n: 6 },
  { u: TYRESTORE2.u0 - 0.9, v: TYRESTORE2.v0 - 1.8, n: 5 },
  { u: TYRESTORE2.u0 - 1.7, v: TYRESTORE2.v0 - 1.4, n: 4 },
  { u: TYRESTORE2.u1 + 0.9, v: TYRESTORE2.v0 - 1.0, n: 6 },
  { u: TYRESTORE2.u1 + 0.9, v: TYRESTORE2.v0 - 1.8, n: 3 },
  ...[0, 1, 2, 3, 4].map((k): TyreStack => ({ u: TYRESTORE2.u0 - 1.0, v: TYRESTORE2.v0 + 3 + k * 1.6, n: 2 + ((k * 3) % 4) })),
  // (along the pit lane's garage side, a stack every few tiles, where the teams change tyres)
  ...Array.from({ length: 7 }, (_, k): TyreStack => ({ u: 112 + k * 4, v: 128.9, n: 2 + ((k * 5) % 3) })),
];

/* ---------- 4b: the hire-kart garage, on its land east of the tyre store ---------- */

/** The canopy over the hire karts (open on every side, on posts), and its height */
export const HIRE_CANOPY2 = { u0: 50.5, v0: 133.5, u1: 63.5, v1: 142.5, h: 3.0 } as const;
/** The canopy's posts (site frame) */
export const CANOPY_POSTS2: [number, number][] = [HIRE_CANOPY2.u0 + 0.3, (HIRE_CANOPY2.u0 + HIRE_CANOPY2.u1) / 2, HIRE_CANOPY2.u1 - 0.3].flatMap((u) => [
  [u, HIRE_CANOPY2.v0 + 0.3] as [number, number],
  [u, HIRE_CANOPY2.v1 - 0.3] as [number, number],
]);
/** The hire karts: two rows of four under the canopy, parked nose to the track (north) */
export const HIRE_KARTS2: { u: number; v: number; ry: number }[] = [136.4, 140].flatMap((v) => [52.4, 55.4, 58.6, 61.6].map((u) => ({ u, v, ry: Math.PI / 2 })));
/** The sign-on cabin behind the canopy: its doorway in its north wall, the desk inside it, the briefing benches facing the screen on its east wall */
export const CABIN2 = { u0: 50.5, v0: 145, u1: 63.5, v1: 153.5, h: 3.2, door: [55.6, 57.4] as [number, number] } as const;
export const DESK2: URect = { u0: 51.2, v0: 147, u1: 54.6, v1: 147.7 };
export const BRIEF_BENCHES2: URect[] = [57, 59].map((u) => ({ u0: u, v0: 147.2, u1: u + 0.5, v1: 152.2 }));
export const SCREEN2 = { u: CABIN2.u1 - WALL - 0.04, v0: 147, v1: 152, y0: 1.0, y1: 2.6 } as const;
/** The helmet rack on the cabin's front wall, west of its doorway */
export const HELMET_RACK2: URect = { u0: 51.2, v0: CABIN2.v0 - 0.35, u1: 55, v1: CABIN2.v0 };

/* ---------- 4c: the paddock, on its hardstanding east of the hire garage ---------- */

/** The paddock's hardstanding, from past the pit lane's stacks to the site's south edge */
export const PADDOCK2: URect = { u0: 66, v0: 131, u1: 124, v1: 154 };
/** The way in off the service road (kartpark2.ts `SERVICE2` ends at u 100 on the site's south edge), kept clear */
export const PADDOCK_LANE2: URect = { u0: 97, v0: 138.5, u1: 103, v1: 155 };
/** The teams' colours (the transporters' stripes, their awnings, their karts) */
export const TEAMS2 = ['#e23b3b', '#ffd23f', '#1fbf6b', '#9b5cff', '#ff8a3d'] as const;
/** A transporter: a cab and its box trailer parked along the south edge, nose west, its awning out on its north side */
export const TRUCK2 = { len: 10, w: 2.6, h: 3.4, cab: 2.3, cabH: 2.6 } as const;
export const AWNING2 = { d: 4.6, h: 2.8, inset: 1 } as const;
export interface Transporter2 {
  /** Its body's rect, the team (an index into TEAMS2) */
  body: URect;
  team: number;
  /** Its awning's rect, north of the body */
  awning: URect;
  /** The karts up on stands under the awning (their middles), a tool chest, a stack of tyres */
  karts: [number, number][];
  chest: URect;
  tyres: [number, number];
}
export const TRANSPORTERS2: Transporter2[] = [68, 81, 106].map((u0, team): Transporter2 => {
  const body: URect = { u0, v0: 150, u1: u0 + TRUCK2.len, v1: 150 + TRUCK2.w };
  const awning: URect = { u0: u0 + AWNING2.inset, v0: body.v0 - AWNING2.d, u1: body.u1 - AWNING2.inset, v1: body.v0 };
  return {
    body,
    team,
    awning,
    karts: [
      [awning.u0 + 1.8, awning.v0 + 2.2],
      [awning.u0 + 4.6, awning.v0 + 2.2],
    ],
    chest: { u0: awning.u1 - 1.5, v0: awning.v1 - 0.9, u1: awning.u1 - 0.5, v1: awning.v1 - 0.3 },
    tyres: [awning.u1 - 1, awning.v0 + 1.2],
  };
});
/** An awning's posts: its two outer corners and the middle of its outer edge (the transporter carries the inner edge) */
export const awningPosts = (a: URect): [number, number][] => [
  [a.u0 + 0.1, a.v0 + 0.1],
  [(a.u0 + a.u1) / 2, a.v0 + 0.1],
  [a.u1 - 0.1, a.v0 + 0.1],
];
/** A van and the kart trailer behind it, parked nose north: their rects, the team */
export const VAN2 = { len: 4.6, w: 2, h: 2.1 } as const;
export const TRAILER2 = { len: 3, w: 1.8, deck: 0.55, rail: 0.95 } as const;
export const VANS2: { van: URect; trailer: URect; team: number }[] = (
  [
    [117.4, 138.5, 3],
    [120.8, 139.6, 4],
    [92.6, 139.4, 1],
  ] as const
).map(([u0, v0, team]) => ({
  van: { u0, v0, u1: u0 + VAN2.w, v1: v0 + VAN2.len },
  trailer: { u0: u0 + (VAN2.w - TRAILER2.w) / 2, v0: v0 + VAN2.len + 0.6, u1: u0 + (VAN2.w + TRAILER2.w) / 2, v1: v0 + VAN2.len + 0.6 + TRAILER2.len },
  team,
}));
/** The kart wash: a wet bay in the paddock's north-west corner, a wall behind it (west) and a splash screen either side, a frame of spray bars over it */
export const WASH2 = { u0: 68, v0: 133, u1: 74, v1: 138.4, h: 2.6, screen: 1.3 } as const;
/** The kart being washed (on a stand in the bay), and the pressure washer by the back wall */
export const WASH_KART2: [number, number] = [71.2, 135.7];
export const WASHER2: URect = { u0: 68.5, v0: 133.5, u1: 69.3, v1: 134.4 };
/** The scrutineering bay by the pit entry: a canopy on four posts over the inspection table (a kart on it) and the scrutineer's desk */
export const SCRUT2 = { u0: 107, v0: 132.4, u1: 113, v1: 137.4, h: 2.9 } as const;
export const SCRUT_TABLE2: URect = { u0: 109, v0: 134.2, u1: 110.8, v1: 135.5 };
export const SCRUT_DESK2: URect = { u0: 111.6, v0: 136.2, u1: 112.7, v1: 136.9 };
export const scrutPosts = (): [number, number][] => [
  [SCRUT2.u0 + 0.15, SCRUT2.v0 + 0.15],
  [SCRUT2.u1 - 0.15, SCRUT2.v0 + 0.15],
  [SCRUT2.u0 + 0.15, SCRUT2.v1 - 0.15],
  [SCRUT2.u1 - 0.15, SCRUT2.v1 - 0.15],
];
/** The weighbridge: a steel plate in the hardstanding beside the bay, its readout on a post (a dial and lights: no numbers) */
export const WEIGH2: URect = { u0: 114.4, v0: 133.8, u1: 116.6, v1: 135.4 };
export const WEIGH_POST2: [number, number] = [117.1, 134.6];

/* ---------- 4d: race control and safety, on the yard east of the paddock ---------- */

/** Race control's yard, from past the pit lane to the site's south edge */
export const RC_YARD2: URect = { u0: 126, v0: 131, u1: 172, v1: 154 };
/** The timing tower: three storeys, the top one the control room (glazed all round, a walkway and rail outside it) */
export const TOWER2 = { u0: 128, v0: 132.5, u1: 136, v1: 140.5, h: 9.6, storey: 3.2 } as const;
/** The timing board on the tower's track side (north): rows of bars, one a kart, lit in the teams' colours */
export const TOWER_BOARD2 = { u0: 129, u1: 135, y0: 3.7, y1: 6.1, rows: 6 } as const;
/** The medical cabin: its door in its north wall, a cross on its front; the medical car parked beside it, nose north */
export const MEDICAL2 = { u0: 152, v0: 137, u1: 160, v1: 143, h: 3.1, door: [155.2, 156.8] as [number, number] } as const;
export const MEDIC_CAR2: URect = { u0: 162, v0: 137.5, u1: 164, v1: 142 };
/** The recovery tractor, parked nose to the track, and the flatbed it tows */
export const TRACTOR2: URect = { u0: 141, v0: 133.5, u1: 142.8, v1: 136.7 };
export const FLATBED2: URect = { u0: 141, v0: 137.3, u1: 142.8, v1: 140.5 };
/** The fire point by the tower: a rack of extinguishers and a sand bin */
export const FIRE2: URect = { u0: 137.2, v0: 133, u1: 139.6, v1: 133.6 };

/* ---------- 4e: the visitors' side, along the river ---------- */

const SITE_W = SITE2.x1 - SITE2.x0;
const SITE_H = SITE2.z1 - SITE2.z0;
/** The gate in the north fence (kartpark2.ts `GATE2`: u 87, 3 either side), and the paddock's in the south (its lane) */
export const GATE_GAP2: [number, number] = [84, 90];
export const SERVICE_GAP2: [number, number] = [PADDOCK_LANE2.u0, PADDOCK_LANE2.u1];
/** The fence round the site: its runs (site frame, each a straight piece), a post every `every`, its height */
export const FENCE2 = { h: 1.2, every: 2.5, t: 0.12 } as const;
export const FENCE_RUNS2: [number, number, number, number][] = [
  [0, 0, GATE_GAP2[0], 0],
  [GATE_GAP2[1], 0, SITE_W, 0],
  [SITE_W, 0, SITE_W, SITE_H],
  [0, SITE_H, SERVICE_GAP2[0], SITE_H],
  [SERVICE_GAP2[1], SITE_H, SITE_W, SITE_H],
  [0, 0, 0, SITE_H],
];
/** The arch over the gate: its posts either side of the gap, its beam's height, the sign on it */
export const ARCH2 = { h: 4.8, post: 0.5, sign: 'RIVERSIDE RACEWAY' } as const;
/** The flags down the gate's path and across the plaza's front (poles, site frame; v < 0 is the path outside the fence) */
export const FLAGS2: [number, number][] = [-5.2, -2.6].flatMap((v) => [GATE_GAP2[0] - 0.6, GATE_GAP2[1] + 0.6].map((u): [number, number] => [u, v])).concat([62, 70, 78, 96].map((u): [number, number] => [u, 0.9]));

/** The plaza inside the gate: paved, its front along the fence and its yard down to the clubhouse */
export const PLAZA2: URect[] = [
  { u0: 50, v0: 0.6, u1: 100, v1: 12.5 },
  { u0: 56, v0: 12.5, u1: 84, v1: 41 },
];
/** The ticket kiosk beside the gate, its window facing the gate (west) */
export const KIOSK2 = { u0: 92.4, v0: 2.6, u1: 95.4, v1: 5.6, h: 2.7 } as const;
/** The toilet block at the plaza's west end, its two doorways in its south wall */
export const TOILETS2 = { u0: 51, v0: 2, u1: 59, v1: 7, h: 3 } as const;
/** The café-bar: the bar's hut at the deck's west end, the timber deck along the fence (looking over the river), tables under umbrellas */
export const CAFE_DECK2: URect = { u0: 61.5, v0: 1.6, u1: 81, v1: 10 };
export const CAFE_BAR2 = { u0: 62, v0: 2.2, u1: 66, v1: 9.4, h: 3 } as const;
export const CAFE_TABLES2: [number, number][] = [69.2, 73.4, 77.6].flatMap((u) => [3.9, 7.7].map((v): [number, number] => [u, v]));
/**
 * The podium on the plaza, facing south to the clubhouse, the backdrop behind it: each step's box and height (first in
 * the middle, second on its west from the plaza's side, third on its east), where the race's top three stand
 */
export const PODIUM2 = {
  steps: [
    { place: 1, u0: 68.7, u1: 71.3, h: 0.85 },
    { place: 2, u0: 66.1, u1: 68.7, h: 0.55 },
    { place: 3, u0: 71.3, u1: 73.9, h: 0.35 },
  ],
  v0: 15,
  v1: 18,
  back: { v0: 14.3, v1: 14.8, h: 3.6 },
} as const;
/** The podium in the world, as the ceremony's rules take it (kartcrowd.ts `Stage`) */
export const STAGE2 = {
  steps: PODIUM2.steps.map((st) => ({ place: st.place, x: SITE2.x0 + (st.u0 + st.u1) / 2, z: SITE2.z0 + (PODIUM2.v0 + PODIUM2.v1) / 2, h: st.h })),
  back: { x0: SITE2.x0 + PODIUM2.steps[1].u0 - 0.6, x1: SITE2.x0 + PODIUM2.steps[2].u1 + 0.6, z: SITE2.z0 + PODIUM2.back.v1, h: PODIUM2.back.h },
};
/**
 * The clubhouse: two storeys, its door in its north front (onto the plaza), the trophy cabinet behind the glass beside
 * the door (it shows the cups you've won), the lounge's windows over it, a terrace rail round its roof
 */
export const CLUB2 = { u0: 58, v0: 29, u1: 78, v1: 40, h: 7.2, floor: 3.4, door: [67, 69] as [number, number], cabinet: [70.4, 75.6] as [number, number] } as const;
/** Where you stand at the clubhouse's door (the menu's prompt, the place's ring), and where the show kart waits beside it */
export const CLUB_DOOR2 = { x: SITE2.x0 + (CLUB2.door[0] + CLUB2.door[1]) / 2, z: SITE2.z0 + CLUB2.v0 - 1.1 } as const;
export const SHOW_KART2 = { x: SITE2.x0 + 62.5, z: SITE2.z0 + CLUB2.v0 - 2.4, yaw: Math.PI / 2 } as const;

/** The covered grandstand north of the riverside straight, behind the catch fencing: tiers rising to the north (its back to the river) */
export const GRAND2 = { u0: 110, v0: 1.5, u1: 150, v1: 10.4, tiers: 8, rise: 0.5, roof: 7.6 } as const;
/** The grandstand's seat height and depth at a tier (k: 0 the front row, at its south edge) */
export const tierAt2 = (k: number) => {
  const depth = (GRAND2.v1 - GRAND2.v0) / GRAND2.tiers;
  return { y: 0.45 + k * GRAND2.rise, v: GRAND2.v1 - (k + 0.5) * depth, depth };
};
/** A seeded generator (the people and the fans: the same every time) */
const seeded = (seed: number) => {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
};
/** The stand's fans, as bobbing figures in their seats (a third as many on phones): world x, y (the seat), z, a colour's index */
export function standFans2(low: boolean): { x: number; y: number; z: number; c: number }[] {
  const r = seeded(7117);
  const out: { x: number; y: number; z: number; c: number }[] = [];
  for (let k = 0; k < GRAND2.tiers; k++) {
    const t = tierAt2(k);
    let j = 0;
    for (let u = GRAND2.u0 + 0.9; u < GRAND2.u1 - 0.9; u += 0.95, j++) {
      const [jit, skip, c] = [r(), r(), r()];
      if (skip < 0.3 || (low && j % 3)) continue;
      out.push({ x: SITE2.x0 + u + (jit - 0.5) * 0.25, y: t.y + 0.42, z: SITE2.z0 + t.v, c: Math.floor(c * 6) });
    }
  }
  return out;
}

/** An LED screen on legs: its middle, the way it faces (the world's yaw its picture looks along), its size and its foot's height */
export interface Screen2 {
  u: number;
  v: number;
  /** 'n' faces north (to the grandstand), 'w' west (over the plaza) */
  face: 'n' | 'w';
  w: number;
  h: number;
  base: number;
}
export const SCREENS2: Screen2[] = [
  { u: 130, v: 30.5, face: 'n', w: 9, h: 4.5, base: 2.6 },
  { u: 82.2, v: 22, face: 'w', w: 6, h: 3, base: 2.4 },
];
/** A screen's two legs (site frame) */
export const screenLegs2 = (sc: Screen2): [number, number][] => (sc.face === 'n' ? [-1, 1].map((k): [number, number] => [sc.u + k * (sc.w / 2 - 0.5), sc.v]) : [-1, 1].map((k): [number, number] => [sc.u, sc.v + k * (sc.w / 2 - 0.5)]));

/** Someone at the venue: where they stand (world), which way they face, what they're doing; `trim` ones left out on phones */
export interface Fan2 {
  x: number;
  z: number;
  y: number;
  ry: number;
  act: 'look' | 'chat' | 'sit' | 'eat';
  trim: boolean;
}
/** Facing the nearest point of the circuit */
function towardTrack2(u: number, v: number) {
  let [best, bd] = [0, Infinity];
  for (let i = 0; i < CIRCUIT2.u.length; i += 2) {
    const d = (CIRCUIT2.u[i] - u) ** 2 + (CIRCUIT2.v[i] - v) ** 2;
    if (d < bd) [bd, best] = [d, i];
  }
  return Math.atan2(CIRCUIT2.u[best] - u, CIRCUIT2.v[best] - v);
}
/** The people: along the west bank, a few seated in the stand, at the café's tables, the kiosk's window, about the plaza, by the podium, in the paddock */
export const KART2_PEOPLE: Fan2[] = (() => {
  const r = seeded(3031);
  const out: Fan2[] = [];
  let n = 0;
  const add = (u: number, v: number, y: number, act: Fan2['act'], ry?: number) => out.push({ x: SITE2.x0 + u, z: SITE2.z0 + v, y, ry: ry ?? towardTrack2(u, v), act, trim: n++ % 2 === 1 });
  // On the west bank, in loose knots along its top
  for (let v = WEST_BANK.v0 + 4; v < WEST_BANK.v1 - 4; v += 3.2) {
    if (r() < 0.4) continue;
    const u = WEST_BANK.u0 + 1.6 + r() * (WEST_BANK.u1 - WEST_BANK.u0 - 3);
    add(u, v + (r() - 0.5), kart2Ground(u, v), r() < 0.25 ? 'chat' : 'look');
  }
  // Sitting in the grandstand's front rows (the rest of it is the fans, drawn as a crowd)
  for (let k = 0; k < 2; k++) {
    const t = tierAt2(k);
    for (let u = GRAND2.u0 + 2; u < GRAND2.u1 - 2; u += 2.4) if (r() < 0.45) add(u + (r() - 0.5) * 0.4, t.v + t.depth * 0.3, t.y, 'sit', 0);
  }
  // At the café's tables, two to a table
  for (const [u, v] of CAFE_TABLES2) for (const side of [-1, 1]) if (r() < 0.7) add(u + side * 0.62, v, 0.06, 'eat', side > 0 ? -Math.PI / 2 : Math.PI / 2);
  // At the kiosk's window (a short queue towards the gate), about the plaza and in front of the podium
  for (let k = 0; k < 3; k++) add(KIOSK2.u0 - 0.7 - k * 0.75, (KIOSK2.v0 + KIOSK2.v1) / 2, 0.03, 'look', Math.PI / 2);
  for (const [u, v] of [
    [86, 8],
    [86.8, 8.5],
    [64, 21],
    [77, 25],
    [77.7, 25.5],
    [69, 22.5],
    [71.5, 23],
  ] as const)
    add(u, v, 0.03, v > 22 && u < 73 ? 'look' : 'chat', v > 22 && u < 73 ? Math.PI : r() * Math.PI * 2);
  // In the paddock, by the awnings
  for (const t of TRANSPORTERS2) if (r() < 0.8) add(t.awning.u0 + 3.2 + r(), t.awning.v0 - 0.8, 0.03, r() < 0.5 ? 'chat' : 'look', 0);
  return out;
})();

/** The world's numbers of a point in the site's frame */
export const W2 = (u: number, v: number): [number, number] => [SITE2.x0 + u, SITE2.z0 + v];
const box = (r: URect, top: number): Box2 => [SITE2.x0 + r.u0, SITE2.z0 + r.v0, SITE2.x0 + r.u1, SITE2.z0 + r.v1, top];

/** The sheds' walls (back and sides; their fronts open but for the posts between the bays) */
function shedWalls(s: { u0: number; v0: number; u1: number; v1: number; h: number }, bays: number): Box2[] {
  const out: Box2[] = [
    box({ u0: s.u0, v0: s.v1 - WALL, u1: s.u1, v1: s.v1 }, s.h),
    box({ u0: s.u0, v0: s.v0, u1: s.u0 + WALL, v1: s.v1 }, s.h),
    box({ u0: s.u1 - WALL, v0: s.v0, u1: s.u1, v1: s.v1 }, s.h),
  ];
  // (the posts between the bays, and at the front corners already in the side walls)
  for (let k = 1; k < bays; k++) {
    const u = s.u0 + ((s.u1 - s.u0) * k) / bays;
    out.push(box({ u0: u - 0.18, v0: s.v0, u1: u + 0.18, v1: s.v0 + 0.36 }, s.h));
  }
  return out;
}

/** The fence's solid boxes, one a run: climbed (docs/climb-plan.md Phase 2; marked as the venue's solids join the city's, index.ts) */
export const FENCE2_BOXES: Box2[] = FENCE_RUNS2.map(([a, c, e, g]) => box({ u0: Math.min(a, e) - (a === e ? (a ? FENCE2.t : 0) : 0), v0: Math.min(c, g) - (c === g ? (c ? FENCE2.t : 0) : 0), u1: Math.max(a, e) + (a === e ? (a ? 0 : FENCE2.t) : 0), v1: Math.max(c, g) + (c === g ? (c ? 0 : FENCE2.t) : 0) }, FENCE2.h));

/** What stops you on foot (walk.ts, through kartswitch.ts at the boot): the sheds' walls and posts, the benches, the racks, the counter, the machine, the stacks */
export const VENUE2_SOLIDS: Box2[] = [
  ...shedWalls(WORKSHOP2, WORKSHOP2.bays),
  ...shedWalls(TYRESTORE2, 1),
  ...BENCHES2.map((b) => box(b, 1)),
  box(ENGINE_RACK2, 1.9),
  box(COUNTER2, 1.1),
  box(PARTS_SHELF2, 2.2),
  ...RACKS2.map((r) => box(r, 2.4)),
  box({ u0: FITTER2.u - 0.5, v0: FITTER2.v - 0.5, u1: FITTER2.u + 0.5, v1: FITTER2.v + 0.5 }, 1.3),
  ...STANDS2.map((s) => box({ u0: s.u - 0.55, v0: s.v - 0.55, u1: s.u + 0.55, v1: s.v + 0.55 }, 0.7)),
  ...STACKS2.map((s) => box({ u0: s.u - TYRE2.r, v0: s.v - TYRE2.r, u1: s.u + TYRE2.r, v1: s.v + TYRE2.r }, s.n * TYRE2.h)),
  // 4b: the canopy's posts, the hire karts, the cabin's walls (its doorway open), the desk, the benches, the helmet rack
  ...CANOPY_POSTS2.map(([u, v]) => box({ u0: u - 0.12, v0: v - 0.12, u1: u + 0.12, v1: v + 0.12 }, HIRE_CANOPY2.h)),
  ...HIRE_KARTS2.map((k) => box({ u0: k.u - 0.45, v0: k.v - 0.57, u1: k.u + 0.45, v1: k.v + 0.57 }, 0.5)),
  box({ u0: CABIN2.u0, v0: CABIN2.v1 - WALL, u1: CABIN2.u1, v1: CABIN2.v1 }, CABIN2.h),
  box({ u0: CABIN2.u0, v0: CABIN2.v0, u1: CABIN2.u0 + WALL, v1: CABIN2.v1 }, CABIN2.h),
  box({ u0: CABIN2.u1 - WALL, v0: CABIN2.v0, u1: CABIN2.u1, v1: CABIN2.v1 }, CABIN2.h),
  box({ u0: CABIN2.u0, v0: CABIN2.v0, u1: CABIN2.door[0], v1: CABIN2.v0 + WALL }, CABIN2.h),
  box({ u0: CABIN2.door[1], v0: CABIN2.v0, u1: CABIN2.u1, v1: CABIN2.v0 + WALL }, CABIN2.h),
  box(DESK2, 1.05),
  ...BRIEF_BENCHES2.map((b) => box(b, 0.5)),
  box(HELMET_RACK2, 1.8),
  // 4c: the transporters, their awnings' posts, karts and chests; the vans and trailers; the wash's walls, its kart
  // and washer; the scrutineering bay's posts, table and desk; the weighbridge's post
  ...TRANSPORTERS2.flatMap((t) => [
    box(t.body, TRUCK2.h),
    ...awningPosts(t.awning).map(([u, v]) => box({ u0: u - 0.1, v0: v - 0.1, u1: u + 0.1, v1: v + 0.1 }, AWNING2.h)),
    ...t.karts.map(([u, v]) => box({ u0: u - 0.6, v0: v - 0.5, u1: u + 0.6, v1: v + 0.5 }, 0.7)),
    box(t.chest, 0.9),
    box({ u0: t.tyres[0] - TYRE2.r, v0: t.tyres[1] - TYRE2.r, u1: t.tyres[0] + TYRE2.r, v1: t.tyres[1] + TYRE2.r }, 1),
  ]),
  ...VANS2.flatMap((v) => [box(v.van, VAN2.h), box(v.trailer, TRAILER2.rail)]),
  box({ u0: WASH2.u0, v0: WASH2.v0, u1: WASH2.u0 + WALL, v1: WASH2.v1 }, WASH2.h),
  box({ u0: WASH2.u0, v0: WASH2.v0, u1: WASH2.u1 - 1.5, v1: WASH2.v0 + 0.12 }, WASH2.screen),
  box({ u0: WASH2.u0, v0: WASH2.v1 - 0.12, u1: WASH2.u1 - 1.5, v1: WASH2.v1 }, WASH2.screen),
  box({ u0: WASH_KART2[0] - 0.6, v0: WASH_KART2[1] - 0.5, u1: WASH_KART2[0] + 0.6, v1: WASH_KART2[1] + 0.5 }, 0.7),
  box(WASHER2, 0.9),
  ...scrutPosts().map(([u, v]) => box({ u0: u - 0.1, v0: v - 0.1, u1: u + 0.1, v1: v + 0.1 }, SCRUT2.h)),
  box(SCRUT_TABLE2, 1),
  box(SCRUT_DESK2, 1),
  box({ u0: WEIGH_POST2[0] - 0.12, v0: WEIGH_POST2[1] - 0.12, u1: WEIGH_POST2[0] + 0.12, v1: WEIGH_POST2[1] + 0.12 }, 1.5),
  // 4d: the tower, the medical cabin (its doorway shut: it's not gone into) and its car, the tractor and its flatbed, the fire point
  box(TOWER2, TOWER2.h),
  box(MEDICAL2, MEDICAL2.h),
  box(MEDIC_CAR2, 1.5),
  box(TRACTOR2, 1.9),
  box(FLATBED2, 0.7),
  box(FIRE2, 1.2),
  // 4e: the fence, the arch's posts, the kiosk, the toilets, the bar, the café's tables, the podium and its backdrop,
  // the clubhouse, the grandstand (one block: it's not climbed), the screens' legs, the flags' poles
  ...FENCE2_BOXES,
  ...GATE_GAP2.map((u, k) => box({ u0: k ? u : u - ARCH2.post, v0: 0, u1: k ? u + ARCH2.post : u, v1: ARCH2.post }, ARCH2.h)),
  box(KIOSK2, KIOSK2.h),
  box(TOILETS2, TOILETS2.h),
  box(CAFE_BAR2, CAFE_BAR2.h),
  ...CAFE_TABLES2.map(([u, v]) => box({ u0: u - 0.4, v0: v - 0.4, u1: u + 0.4, v1: v + 0.4 }, 0.8)),
  ...PODIUM2.steps.map((st) => box({ u0: st.u0, v0: PODIUM2.v0, u1: st.u1, v1: PODIUM2.v1 }, st.h)),
  box({ u0: PODIUM2.steps[1].u0 - 0.6, v0: PODIUM2.back.v0, u1: PODIUM2.steps[2].u1 + 0.6, v1: PODIUM2.back.v1 }, PODIUM2.back.h),
  box(CLUB2, CLUB2.h),
  box(GRAND2, 0.45 + GRAND2.tiers * GRAND2.rise),
  ...SCREENS2.flatMap((sc) => screenLegs2(sc).map(([u, v]) => box({ u0: u - 0.22, v0: v - 0.22, u1: u + 0.22, v1: v + 0.22 }, sc.base + sc.h))),
  ...FLAGS2.filter(([, v]) => v > 0).map(([u, v]) => box({ u0: u - 0.08, v0: v - 0.08, u1: u + 0.08, v1: v + 0.08 }, 5)),
];

/**
 * Everything built on the site, as rects in its frame: what the trackside furniture (kartside2.ts: the marshal posts,
 * the floodlights, the boards) keeps off
 */
export const FIXTURES2: URect[] = [
  APRON2,
  PADDOCK2,
  RC_YARD2,
  ...PLAZA2,
  GRAND2,
  ...SCREENS2.map((sc): URect => (sc.face === 'n' ? { u0: sc.u - sc.w / 2, v0: sc.v - 0.4, u1: sc.u + sc.w / 2, v1: sc.v + 0.4 } : { u0: sc.u - 0.4, v0: sc.v - sc.w / 2, u1: sc.u + 0.4, v1: sc.v + sc.w / 2 })),
];
