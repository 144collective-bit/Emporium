/*
 * Riverside Raceway's venue (docs/kart-harbour-plan.md, Phase 4), behind `?karts=new`: the buildings and what stands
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
 */
import { SITE2 } from './kartcircuit2';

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
];

