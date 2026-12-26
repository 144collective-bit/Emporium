/*
 * Larkhill's life (docs/campus-plan.md Phase 6; DOM-free, tested in tests/larklife.test.ts; read by larklife3d.ts in
 * Larkhill's chunk, which hands the people to the city's crowd: life.ts `addPeople()`). Students and staff in the
 * crowd's own style there (crowdlook.ts `STYLES.campus` and `STYLES.hospital`): never a target, and nobody stops you.
 *
 * - `LARK_IDLE`: standing and sitting about: pairs talking in the quads and the court, readers on the benches of the
 *   river walk, the botanic garden and the hospital's garden, window shoppers on Lark Row, a queue at the union,
 *   people waiting at the hospital's doors and on the pavilion's veranda.
 * - `LARK_MOVERS`: walkers round each quad's lawn, along the lanes between the rows, on the river walk and the
 *   garden's long walk and across the hospital's forecourt; joggers round the track; riders along the river walk on
 *   their bikes (`LARK_RIDERS`, `riderAt()`: larklife3d.ts draws the bikes under them).
 * - `AMBULANCES`: two parked in the outer emergency bays (white box vans with a teal band and a light bar: made up,
 *   no cross, no siren), solid when the chunk loads (`AMBULANCE_SOLIDS`). None drives: the public road carries the
 *   city's traffic, which a scripted vehicle can't see.
 * - `LANTERNS`: low lanterns in the quads, the court and the garden for the night (drawn in the chunk, near only).
 *
 * The rowers on the water are the river's (riverlife.ts `LARK_CREW`). Every other person is left out on phones
 * (`trim`, or the chunk's own `i % 2`). Everything is a function of the clock, the same for everyone.
 */
import type { Idle } from './landmarks';
import { WALK_PACE, JOG_PACE, type Moment, type ParkPerson } from './parklife';
import { loopAt, loopLen } from './civic';
import { loopOf, pointAlong, stadium } from './riverlife';
import { LANE_PIECES, type Rect } from './larkhill';
import { EMERGENCY, FORECOURT, GARDEN, GENERAL_DOORS } from './larkgeneral';
import { COURT, HALL, LIBRARY, QUADS, QUAD_DOORS, SUNDIAL, lawn } from './larkquads';
import { CAMPUS_DOORS, HALLS, ROW, porchRect } from './larkcampus';
import { shopRect } from './larkrow';
import { BOATHOUSE, BOTANIC, PAVILION, S, TRACK, VERANDA_POSTS, WALK, WALK_BENCHES } from './larkgreen';
import type { Box } from './solids';

type Pt = [number, number];
/** The open ground's top (the garden, the bank) and the promenade's (world.ts) */
const G0 = 0.04;
const WALK_Y = 0.05;
/** A bench's seat over what it stands on, and how far forward of its middle a sitter is */
const SEAT = 0.3;
const FWD = 0.08;

const pair = (x: number, z: number, y: number, along: 'x' | 'z' = 'x', gap = 0.6): Idle[] =>
  along === 'x'
    ? [
        { x: x - gap, z, ry: Math.PI / 2, y, act: 'chat' },
        { x: x + gap, z, ry: -Math.PI / 2, y, act: 'chat' },
      ]
    : [
        { x, z: z - gap, ry: 0, y, act: 'chat' },
        { x, z: z + gap, ry: Math.PI, y, act: 'chat' },
      ];
/** Someone sat on a bench at x, z facing ry (0: south), the bench standing on y */
const sitter = (x: number, z: number, ry: number, y: number): Idle => ({ x: x + Math.sin(ry) * FWD, z: z + Math.cos(ry) * FWD, ry, y: y + SEAT, act: 'sit' });

const [OLD, NEW] = QUADS;
const union = CAMPUS_DOORS.union;
const mid = (r: readonly number[]): Pt => [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2];

/** Standing and sitting about (ry: 0 faces +z, south; π/2 faces +x) */
export const LARK_IDLE: Idle[] = [
  // The Old Quad: a pair by the sundial, another on the lawn, one reading a phone
  ...pair(SUNDIAL[0] + 2.4, SUNDIAL[1] + 1.2, S),
  ...pair(lawn(OLD)[0] + 6, lawn(OLD)[1] + 3.2, S, 'z'),
  { x: lawn(OLD)[2] - 5, z: lawn(OLD)[3] - 2.6, ry: -Math.PI / 2, y: S, act: 'phone' },
  // The court between the quad and the library, and at the library's steps
  ...pair(mid(COURT)[0], mid(COURT)[1] + 3, S, 'z'),
  { x: QUAD_DOORS.library.x - 2.2, z: QUAD_DOORS.library.z - 0.2, ry: 0, y: S, act: 'phone' },
  { x: QUAD_DOORS.library.x + 2.6, z: QUAD_DOORS.library.z - 0.2, ry: Math.PI, y: S, act: 'look' },
  // The great hall's porch
  ...pair(HALL.porch[0] - 1.6, mid(HALL.porch)[1] + 2.6, S, 'z'),
  // The New Quad's lawn
  ...pair(mid(lawn(NEW))[0] - 4, mid(lawn(NEW))[1] + 1, S),
  { x: mid(lawn(NEW))[0] + 5, z: lawn(NEW)[1] + 3, ry: 0, y: S, act: 'look' },
  // Lark Row: at two shop windows, and a pair on the pavement
  ...[2, 7].map((k): Idle => ({ x: mid(shopRect(k))[0], z: ROW.rect[3] + 0.9, ry: Math.PI, y: S, act: 'look' })),
  ...pair(mid(shopRect(4))[0] + 2.5, ROW.rect[3] + 1.3, S),
  // The union: a queue on its terrace, a pair beyond it
  ...[0, 1, 2].map((k): Idle => ({ x: union.x - 2, z: union.z - 1.2 - k * 0.7, ry: Math.PI, y: S, act: 'queue' })),
  ...pair(union.x + 6, union.z - 1.3, S),
  // The halls: someone on a phone by every other porch
  ...HALLS.filter((_, i) => i % 2 === 0).map((h): Idle => ({ x: mid(porchRect(h))[0] + 1.6, z: porchRect(h)[3] + 1.2, ry: 0, y: S, act: 'phone' })),
  // The hospital: waiting at the main doors, a pair on the forecourt, one by the emergency doors; in its garden
  { x: GENERAL_DOORS.main.x - 1.6, z: GENERAL_DOORS.main.z + 0.5, ry: 0, y: S, act: 'look' },
  { x: GENERAL_DOORS.main.x + 1.8, z: GENERAL_DOORS.main.z + 0.7, ry: 0, y: S, act: 'phone' },
  ...pair(FORECOURT[2] - 7, FORECOURT[3] - 1.6, S),
  { x: GENERAL_DOORS.emergency.x, z: GENERAL_DOORS.emergency.z + 3.6, ry: Math.PI, y: S, act: 'look' },
  ...GARDEN.benches.slice(0, 2).map(([x, z, ry]) => sitter(x, z, ry, S)),
  // The pavilion's veranda: a pair watching the pitch
  ...[-1.6, 1.6].map((dz): Idle => ({ x: VERANDA_POSTS[0][0] + 0.7, z: mid(PAVILION.rect)[1] + dz, ry: -Math.PI / 2, y: S + 0.12, act: 'look' })),
  // The botanic garden: on its benches, a pair by the pond
  ...BOTANIC.benches.map(([x, z, ry]) => sitter(x, z, ry, G0)),
  ...pair(BOTANIC.pond.x + BOTANIC.pond.r + 0.7, BOTANIC.pond.z - 3.4, G0),
  // The river walk: readers on every other bench; a pair on the boathouse's apron
  ...WALK_BENCHES.filter((_, i) => i % 2 === 0).map(([x, z]) => sitter(x, z, 0, WALK_Y)),
  ...pair(BOATHOUSE.rect[0] - 0.7, BOATHOUSE.rect[1] + 2.9, WALK_Y, 'z'),
];

/* ---------- The movers ---------- */

/** Back and forth between a and b at a pace (and which way they face: ry 0 faces +z, π/2 +x) */
export function beat(a: Pt, b: Pt, d: number): { x: number; z: number; ry: number } {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const u = ((d % (2 * len)) + 2 * len) % (2 * len);
  const out = u < len;
  const f = (out ? u : 2 * len - u) / len;
  const ry = Math.atan2(b[0] - a[0], b[1] - a[1]);
  return { x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, ry: out ? ry : ry + Math.PI };
}
const mover = (id: string, trim: boolean, y: number, clip: 'walk' | 'jog', pace: number, at: (t: number) => { x: number; z: number; ry: number }): ParkPerson => ({
  id,
  trim,
  at(t: number, out: Moment) {
    const p = at(t);
    return Object.assign(out, { x: p.x, z: p.z, ry: p.ry, y, clip, speed: pace });
  },
});
const inset = (r: Rect, m: number): Rect => [r[0] + m, r[1] + m, r[2] - m, r[3] - m];

/** The loops round the quads' lawns (in from the ranges) */
export const QUAD_LOOPS: Rect[] = QUADS.map((q) => inset(lawn(q), 1.4));
/** The lanes' middle pieces (between the second and third roads), walked back and forth just inside their bollards */
export const LANE_BEATS: [Pt, Pt][] = LANE_PIECES.filter((p) => p.row === 1).map(({ pts: [a, b] }): [Pt, Pt] => {
  const f = 2.2 / Math.hypot(b[0] - a[0], b[1] - a[1]);
  return [
    [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f],
    [b[0] + (a[0] - b[0]) * f, b[1] + (a[1] - b[1]) * f],
  ];
});
/** The river walk's strollers' line, the garden's long walk, the hospital's forecourt */
export const WALK_BEAT: [Pt, Pt] = [
  [WALK.x0 + 4, WALK.z0 + 0.9],
  [WALK.x1 - 4, WALK.z0 + 0.9],
];
export const GARDEN_BEAT: [Pt, Pt] = [
  [BOTANIC.rect[0] + 3.4, -16.75],
  [BOTANIC.rect[2] - 3, -16.75],
];
export const FORECOURT_BEAT: [Pt, Pt] = [
  [EMERGENCY.canopy[2] + 2.5, EMERGENCY.canopy[3] - 0.5],
  [FORECOURT[2] - 4.5, EMERGENCY.canopy[3] - 0.5],
];
/** The joggers' line round the track: its middle lane */
export const JOG_LOOP = (() => {
  const r = (TRACK.r0 + TRACK.r1) / 2;
  return loopOf(stadium(TRACK.x - TRACK.half, TRACK.x + TRACK.half, TRACK.z - r, TRACK.z + r));
})();
const jogAt = (d: number) => {
  const p = pointAlong(JOG_LOOP, d);
  return { x: p.at[0], z: p.at[1], ry: Math.atan2(p.dir[0], p.dir[1]) };
};

/* ---------- The riders on the river walk ---------- */

/** A rider's pace (slower than a road's: it's a promenade), the saddle's height over the walk (the crowd's scale) */
export const RIDE_PACE = 2.2;
export const RIDE_SEAT = 0.44;
export const RIDE_Y = WALK_Y;
/** Their line: east along the walk's middle, back west along its water side (inside the lanterns), turning at each end */
export const RIDE_LOOP = loopOf(stadium(WALK.x0 + 8, WALK.x1 - 8, WALK.z0 + 1.4, WALK.z0 + 1.85));
export const LARK_RIDERS: { id: string; u0: number }[] = [0, 1].map((k) => ({ id: `lark-cyclist-${k}`, u0: (k * RIDE_LOOP.len) / 2 + 11 }));
/** Where a rider is at t: x, z and the way they face (life.ts's ry) */
export function riderAt(r: { u0: number }, t: number, out: { x: number; z: number; ry: number }) {
  const p = pointAlong(RIDE_LOOP, r.u0 + RIDE_PACE * t);
  out.x = p.at[0];
  out.z = p.at[1];
  out.ry = Math.atan2(p.dir[0], p.dir[1]);
  return out;
}

export const LARK_MOVERS: ParkPerson[] = [
  // Round each quad's lawn, one each way
  ...QUAD_LOOPS.flatMap((r, i) => [0, 1].map((k) => mover(`lark-quad-${i}-${k}`, k === 1, S, 'walk', WALK_PACE, (t) => loopAt(r, t * WALK_PACE + (loopLen(r) * k) / 2 + i * 9, k ? -1 : 1)))),
  // Along the lanes between the rows, a pair of singles each
  ...LANE_BEATS.flatMap(([a, b], i) =>
    [0, 1].map((k) =>
      mover(`lark-lane-${i}-${k}`, k === 1, G0, 'walk', WALK_PACE, (t) => {
        const p = beat(a, b, t * WALK_PACE + k * 13 + i * 5);
        // (keeping to their right)
        return { ...p, x: p.x - Math.cos(p.ry) * 0.5, z: p.z + Math.sin(p.ry) * 0.5 };
      })
    )
  ),
  // The river walk's strollers, along its back
  ...[0, 1, 2].map((k) => mover(`lark-walk-${k}`, k === 1, WALK_Y, 'walk', WALK_PACE, (t) => beat(WALK_BEAT[0], WALK_BEAT[1], t * WALK_PACE + k * 127))),
  // The garden's long walk, the hospital's forecourt
  ...[0, 1].map((k) => mover(`lark-garden-${k}`, k === 1, G0, 'walk', WALK_PACE, (t) => beat(GARDEN_BEAT[0], GARDEN_BEAT[1], t * WALK_PACE + k * 41))),
  ...[0, 1].map((k) => mover(`lark-ward-${k}`, k === 1, S, 'walk', WALK_PACE, (t) => beat(FORECOURT_BEAT[0], FORECOURT_BEAT[1], t * WALK_PACE + k * 9))),
  // The joggers round the track, evenly spread at one pace
  ...[0, 1, 2].map((k) => mover(`lark-jog-${k}`, k === 2, S, 'jog', JOG_PACE, (t) => jogAt(t * JOG_PACE + (k * JOG_LOOP.len) / 3))),
  // The riders, sitting on their saddles
  ...LARK_RIDERS.map((r): ParkPerson => {
    const at = { x: 0, z: 0, ry: 0 };
    return {
      id: r.id,
      trim: false,
      at(t: number, m: Moment) {
        riderAt(r, t, at);
        return Object.assign(m, { x: at.x, z: at.z, ry: at.ry, y: RIDE_Y + RIDE_SEAT, clip: 'sit' as const, speed: 0 });
      },
    };
  }),
];

/* ---------- The ambulances ---------- */

/** The outer two emergency bays, the middle one left clear for the doors: x, z, the turn (nose to the road) */
export const AMBULANCES: [number, number, number][] = [0, 2].map((k): [number, number, number] => {
  const [x0, z0, x1, z1] = EMERGENCY.canopy;
  return [x0 + ((x1 - x0) * (k + 0.5)) / EMERGENCY.bays, (z0 + z1) / 2 + 0.1, -Math.PI / 2];
});
/** A box van's half width and half length in the world (carspec.ts `van` at the cars' scale), its roof */
export const VAN = { w: 0.5, l: 1.25, top: 1.1 };
export const AMBULANCE_SOLIDS: Box[] = AMBULANCES.map(([x, z]): Box => [x - VAN.w - 0.05, z - VAN.l - 0.05, x + VAN.w + 0.05, z + VAN.l + 0.05, S + VAN.top]);

/* ---------- The lanterns ---------- */

/** Low lanterns for the night: at the corners of each quad's lawn, down the court, by the garden's gates and pond */
export const LANTERNS: [number, number, number][] = [
  ...QUADS.flatMap((q) => {
    const [x0, z0, x1, z1] = inset(lawn(q), 0.5);
    return (
      [
        [x0, z0],
        [x1, z0],
        [x0, z1],
        [x1, z1],
      ] as Pt[]
    ).map(([x, z]): [number, number, number] => [x, z, S]);
  }),
  ...[0.25, 0.75].flatMap((f) => [COURT[0] + 0.7, COURT[2] - 0.7].map((x): [number, number, number] => [x, COURT[1] + (COURT[3] - COURT[1]) * f, S])),
  [LIBRARY.portico.x0 - 1.2, LIBRARY.portico.z - 0.6, S],
  [LIBRARY.portico.x1 + 1.2, LIBRARY.portico.z - 0.6, S],
  [BOTANIC.gate[0] - 1.2, BOTANIC.rect[3] - 1.2, G0],
  [BOTANIC.gate[1] + 1.2, BOTANIC.rect[3] - 1.2, G0],
  [BOTANIC.pond.x - BOTANIC.pond.r - 0.9, BOTANIC.pond.z - 2.6, G0],
  [BOTANIC.rect[0] + 1.2, BOTANIC.west[1] + 1.1, G0],
];

/** For the tests: every point a mover can be at (sampled) */
export function sampleMovers(step = 0.5, until = 600): { id: string; x: number; z: number; y: number; clip: string }[] {
  const out: { id: string; x: number; z: number; y: number; clip: string }[] = [];
  const m: Moment = { x: 0, z: 0, ry: 0, y: 0, clip: 'look', speed: 0 };
  for (let t = 0; t < until; t += step)
    for (const p of LARK_MOVERS) {
      p.at(t, m);
      out.push({ id: p.id, x: m.x, z: m.z, y: m.y, clip: m.clip });
    }
  return out;
}
