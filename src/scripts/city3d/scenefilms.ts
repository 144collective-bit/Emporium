/*
 * The cut scenes' films (docs/film-plan.md Phase 9; scenes.ts has when they play): the same films as the trailer's
 * (film.ts), a few seconds each, Degen in what you're wearing. DOM-free, in the scenes' own chunk; tested in
 * tests/scenes.test.ts.
 *
 * - **home**: the city at dawn, his house, then Degen at the den's desk (home.ts `DEN_SEAT`), the camera going round to
 *   where the game's is, so you take over without a cut.
 * - **emporium**: up the main tower to the hologram; Degen at the doors, a fist bump with SlimeWhale, Smilex beside
 *   them; in through the doors, where you are.
 * - **fight**: the lights over the ring, the opponent you picked, then Degen, guard up; the bell's the game's own.
 * - **lot9**: in at the gate at dusk; a kid on a BMX out across his way; the fire's people turning to watch him by; every
 *   light out at once; and one coming on in a boarded-up caravan nobody lives in (lot9stage.ts). What it is waits for its
 *   story.
 *
 * - **caravan**: up to the boarded-up caravan at dusk; its boards swing out in one piece; the stairs under it, and light
 *   coming up them (rowstage.ts).
 * - **row**: down the last of the stairs into Tallow Row; its lamps catching one after another away down the street;
 *   by its shut shops; and from its far end, by the one lamp that's out. Lit by itself, whatever the city's sky.
 * - **lamp**: the last of them catching as he comes under it; everyone's windows coming on back down the Row; up through
 *   the vault, and up out of the ground in Lot 9, dark, till every light's back at once; Wick by the fire, her lantern lit.
 *
 * As the trailer's, every shot cuts straight into movement. A tall picture (a phone upright) has its lenses opened up
 * (`opened()`) and its own cameras where the wide one's lose what they're on. All copy is draft: made-up names only.
 */
import { WHO_NAMES, type CamKey, type Film, type Prop, type PropKey, type Shot, type V3 } from './film';
import { BELL, foeName, ringFraming } from './filmfight';
import { relayWith } from './filmedit';
import { CORNERS, RING } from './fightsite';
import { FIRE, GATE, ROAD_Z } from './lot9';
import { CARAVAN, WICK } from './lot9story';
import { LAMPS, LAST, ROW_Y, spot, STAIRS } from './tallowrow';
import { DEN_SEAT, DEN_WAKE } from './home';
import type { BotLevel } from './catalog';
import type { StyleId } from './fight-moves';
import type { CharacterId, Look } from '../net/profile-data';
import type { SceneId } from './scenes';

export interface SceneOpts {
  /** What he's wearing */
  look?: Look;
  /** A tall picture (a phone held upright) */
  tall?: boolean;
  /** The fight's: who he's up against, and his style */
  foe?: BotLevel;
  style?: StyleId;
  /** Home's: his house's outside is built (else its shot's left out: the city, then the den) */
  house?: boolean;
}
/** What a scene needs built before it plays: round these spots, within `r` */
export interface Spot {
  x: number;
  z: number;
  r: number;
}

/** The city's lens in them (the trailer's), and it opened up for a tall picture (as the trailer's phone cut) */
const FOV = 42;
const TALL_OPEN = 1.55;
const opened = (fov: number) => Math.round(((2 * Math.atan(Math.tan((fov * Math.PI) / 360) * TALL_OPEN) * 180) / Math.PI) * 10) / 10;

/* ---------- Waking up at home ---------- */

/** The den's floor (home.ts: `DEN_WAKE.y` up from the slab's level is the floor's own height) */
const DEN_FLOOR = DEN_WAKE.y;
const HEAD: V3 = [DEN_SEAT.x, DEN_FLOOR + 0.62, DEN_SEAT.z];
const homeFilm = (o: SceneOpts): Film => {
  const shots: Shot[] = [
    // The sun coming up behind downtown
    {
      id: 'city',
      name: 'The city at dawn',
      dur: 2.8,
      fadeIn: 0.7,
      time: 'dawn',
      keys: [
        { at: 0, pos: [-20, 27, 78], target: [46, 19, 34] },
        { at: 2.8, pos: [-9, 24, 73], target: [46, 19, 34] },
      ],
      cards: [{ kind: 'title', text: 'Sector 7', sub: 'Morning', from: 0.7, to: 2.6, place: 'low' }],
    },
    // His house, in over the gates
    {
      id: 'house',
      name: 'His house',
      dur: 2.2,
      time: 'dawn',
      keys: [
        { at: 0, pos: [-220.8, 3.1, 375.2], target: [-231.8, 1.4, 384.6] },
        { at: 2.2, pos: [-223.6, 2.2, 376.8], target: [-232.2, 1.3, 384.6] },
      ],
    },
    // Down in the den: him at the desk from beside the screens (straight behind, the chair's tall back hides him), going
    // round to where the game's camera is
    {
      id: 'desk',
      name: 'At his desk',
      dur: 3.4,
      time: 'dawn',
      keys: [
        { at: 0, pos: [-235.1, DEN_FLOOR + 0.72, 390.5], target: HEAD },
        { at: 3.4, pos: [-235.6, DEN_FLOOR + 0.95, 390.1], target: HEAD },
      ],
    },
  ];
  return {
    id: 'scene-home',
    name: 'Waking up',
    night: false,
    bars: false,
    fov: FOV,
    shots: o.house === false ? shots.filter((s) => s.id !== 'house') : shots,
    props: [
      {
        id: 'degen',
        name: 'Degen',
        kind: 'degen',
        only: ['desk'],
        // (sat there since before the cut)
        keys: [{ at: 0, x: DEN_WAKE.x, z: DEN_WAKE.z, lift: DEN_FLOOR, moment: 'sit', on: [DEN_SEAT.x, DEN_FLOOR, DEN_SEAT.z], chair: { ry: DEN_SEAT.ry, h: DEN_SEAT.h } }],
      },
    ],
  };
};

/* ---------- The Emporium, the first time in ---------- */

const UP = 2.6;
const BUMP = 1.7;
const IN = 2.3;
/** Up the front's three steps (towers.ts) from the plaza onto the hall's floor: where they start and end, how high */
const STEPS = { from: 40.2, to: 39.3, h: 0.21 };
/** A walk in from the plaza, starting `back` behind Degen's, seen from the cut on */
const goingIn = (x: number, back: number): PropKey[] => {
  const t0 = UP + BUMP - 1.3;
  const z0 = 42 + back;
  const end = UP + BUMP + IN;
  const at = (z: number) => Math.round((t0 + (z0 - z) / 1.05) * 100) / 100;
  return [
    { at: t0, x, z: z0 },
    { at: at(STEPS.from), x, z: STEPS.from },
    { at: at(STEPS.to), x, z: STEPS.to, lift: STEPS.h },
    // (still walking at the last frame)
    { at: end, x, z: z0 - (end - t0) * 1.05, lift: STEPS.h },
  ];
};
const FRIENDS: readonly CharacterId[] = ['slimewhale', 'smilex'];
const emporiumProps: Prop[] = [
  // Up to the doors to his friends: a fist bump with SlimeWhale, Smilex beside them
  {
    id: 'degen',
    name: 'Degen',
    kind: 'degen',
    only: ['bump'],
    keys: [
      { at: UP - 1.6, x: 29.8, z: 42.7 },
      { at: UP + 0.35, x: 29.8, z: 41.3, moment: 'bump', lookAt: 'whale', stop: true },
      { at: UP + 3, x: 29.8, z: 41.3 },
    ],
  },
  { id: 'whale', name: 'SlimeWhale', kind: 'degen', who: 'slimewhale', only: ['bump'], keys: [{ at: UP - 1.6, x: 29.8, z: 40.2 }] },
  { id: 'smilex', name: 'Smilex', kind: 'degen', who: 'smilex', only: ['bump'], face: -2.2, keys: [{ at: UP - 1.6, x: 30.6, z: 40.75 }] },
  // Up the steps and in through the middle door, the two of them at his shoulders
  { id: 'in', name: 'Degen going in', kind: 'degen', only: ['in'], keys: goingIn(30, 0) },
  { id: 'in-whale', name: 'SlimeWhale going in', kind: 'degen', who: 'slimewhale', only: ['in'], keys: goingIn(30.42, 0.55) },
  { id: 'in-smilex', name: 'Smilex going in', kind: 'degen', who: 'smilex', only: ['in'], keys: goingIn(29.56, 0.7) },
];
/** (you as one of them: the other's at the doors alone) */
const propsFor = (you: CharacterId | null | undefined): Prop[] => {
  if (!you || !FRIENDS.includes(you)) return emporiumProps;
  const who = FRIENDS.find((w) => w !== you)!;
  return emporiumProps.filter((p) => p.who !== 'smilex').map((p) => (p.who ? { ...p, who, name: p.name.replace('SlimeWhale', WHO_NAMES[who]) } : p));
};
const emporiumFilm = (o: SceneOpts): Film =>
  relayWith({
    id: 'scene-emporium',
    name: 'The Emporium',
    night: false,
    bars: false,
    fov: FOV,
    shots: [
      {
        id: 'up',
        name: 'Up to the hologram',
        dur: UP,
        fadeIn: 0.25,
        keys: [
          { at: 0, pos: [40, 2.6, 62], target: [30, 20, 30] },
          { at: UP * 0.45, pos: [44, 26, 63], target: [30, 44, 30] },
          { at: UP, pos: [47, 62, 62], target: [30, 67, 30] },
        ],
        cards: [{ kind: 'title', text: 'The Emporium', sub: 'Doors open', from: 0.5, to: UP - 0.1, place: 'low' }],
      },
      {
        id: 'bump',
        name: 'Friends at the doors',
        dur: BUMP,
        keys: [
          { at: 0, pos: [28.0, 0.85, 42.1], target: [29.95, 0.72, 41.05] },
          { at: BUMP, pos: [28.2, 0.75, 41.4], target: [29.95, 0.72, 41.0] },
        ],
      },
      {
        id: 'in',
        name: 'In through the doors',
        dur: IN,
        fadeOut: 0.3,
        keys: [
          { at: 0, pos: [29.45, 0.65, 43.9], target: [30, 0.85, 39] },
          { at: IN, pos: [29.65, 1.0, 41.6], target: [30, 0.95, 36] },
        ],
      },
    ],
    props: propsFor(o.look?.character),
  });

/* ---------- The first bout ---------- */

const LIGHTS = 1.7;
const FOE = 1.6;
const YOU = 1.9;
/** A ring camera from its framing to another place over the shot */
const ring = (id: string, name: string, cam: string, dur: number, from: Partial<CamKey>, to: Partial<CamKey>, more: Partial<Shot>): Shot => {
  const fr = ringFraming(cam);
  return { id, name, dur, follow: { subject: { kind: 'fight', who: fr.who }, how: fr.how }, keys: [{ at: 0, pos: [...fr.pos], target: [...fr.target], ...from }, { at: dur, pos: [...fr.pos], target: [...fr.target], ...to }], ...more };
};
const fightFilm = (o: SceneOpts): Film => {
  const foe = o.foe ?? 'easy';
  const len = LIGHTS + FOE + YOU;
  return {
    id: 'scene-fight',
    name: 'First bout',
    night: false,
    bars: false,
    fov: FOV,
    // (in their corners all through, the bell just after it ends: the game's own bout rings it)
    fight: { foe, seed: 1, at: Math.round((len - BELL + 0.05) * 100) / 100, from: 0, style: o.style },
    shots: [
      {
        id: 'lights',
        name: 'The ring lights',
        dur: LIGHTS,
        fadeIn: 0.25,
        keys: [
          ...(o.tall
            ? [
                { at: 0, pos: [RING.x - 2.6, 1.1, RING.z + 2.6] as V3, target: [RING.x + 0.6, 2.9, RING.z - 0.6] as V3 },
                { at: LIGHTS, pos: [RING.x - 2.4, 1.9, RING.z + 2.4] as V3, target: [RING.x, 0.7, RING.z] as V3 },
              ]
            : [
                { at: 0, pos: [RING.x - 2.75, 0.9, RING.z - 2.75] as V3, target: [RING.x + 0.8, 2.7, RING.z + 0.8] as V3 },
                { at: LIGHTS, pos: [RING.x - 2.55, 1.05, RING.z - 2.55] as V3, target: [RING.x, 0.78, RING.z] as V3 },
              ]),
        ],
      },
      ring('foe', 'Your opponent', 'Close', FOE, { target: [0, 0.74, 0] }, { pos: [0.95, 0.9, 0.2], target: [0, 0.74, 0] }, {
        follow: { subject: { kind: 'fight', who: 'foe' }, how: 'ride' },
        cards: [{ kind: 'title', text: foeName(foe), from: 0.15, to: FOE - 0.05, place: 'low' }],
      }),
      ring('degen', 'Degen squares up', 'Close', YOU, { pos: [1.25, 1.0, -0.75], target: [0, 0.74, 0] }, { pos: [0.95, 0.85, -0.2], target: [0, 0.74, 0] }, {
        fadeOut: 0.3,
        cards: [{ kind: 'title', text: 'Degen', from: 0.15, to: YOU - 0.3, place: 'low' }],
      }),
    ],
  };
};

/* ---------- Lot 9, the first time in at its gate ---------- */

const GATE_T = 2.1;
const KID_T = 1.8;
const FIRE_T = 1.8;
const OUT_T = 2;
const LIT_T = 2.5;
/** When each shot starts */
const KID_AT = GATE_T;
const FIRE_AT = KID_AT + KID_T;
const OUT_AT = FIRE_AT + FIRE_T;
const LIT_AT = OUT_AT + OUT_T;
/** How fast he walks (tiles a second: walk mode's walk; any quicker and he breaks into a jog, movesim.ts `GAITS`) */
const STROLL = 0.6;
/** Him walking west up the lane, at `x` as the shot cuts in at `t0`, already walking and still walking `dur` later */
const upTheLane = (t0: number, x: number, dur: number, z = ROAD_Z): PropKey[] => {
  const from = Math.min(t0, 0.8);
  const at = (t: number) => ({ at: Math.round((t0 + t) * 100) / 100, x: x - t * STROLL, z });
  return [at(-from), at(dur + 0.5)];
};
/** The lights go this long into their shot; he pulls up a moment after */
const DARK_IN = 0.75;
const STOPS = -75.6;
const lot9Film = (o: SceneOpts): Film => ({
  id: 'scene-lot9',
  name: 'Lot 9',
  night: false,
  bars: false,
  fov: FOV,
  shots: [
    // From inside, him coming in under the board
    {
      id: 'gate',
      name: 'In at the gate',
      dur: GATE_T,
      fadeIn: 0.25,
      time: 'dusk',
      keys: [
        { at: 0, pos: [GATE.x - 5.2, 0.5, ROAD_Z + 0.9], target: [GATE.x, 1.2, ROAD_Z - 0.1] },
        { at: GATE_T, pos: [GATE.x - 6.2, 0.5, ROAD_Z + 0.8], target: [GATE.x, 1.25, ROAD_Z - 0.1] },
      ],
      cards: [{ kind: 'title', text: 'Lot 9', sub: 'Keeps its secrets', from: 0.35, to: GATE_T - 0.05, place: 'low' }],
    },
    // Over his shoulder, a kid on a bike out of the north lane and off up the road ahead of him
    {
      id: 'kid',
      name: 'A kid cuts across',
      dur: KID_T,
      time: 'dusk',
      // (upright, closer behind him, so he's in it too)
      keys: o.tall
        ? [
            { at: 0, pos: [-25, 0.95, ROAD_Z - 0.55], target: [-31.5, 0.6, ROAD_Z - 0.2] },
            { at: KID_T, pos: [-26, 0.9, ROAD_Z - 0.5], target: [-32.5, 0.6, ROAD_Z - 0.1] },
          ]
        : [
            { at: 0, pos: [-26.1, 0.9, ROAD_Z - 0.9], target: [-31.5, 0.6, ROAD_Z - 0.5] },
            { at: KID_T, pos: [-27.2, 0.85, ROAD_Z - 0.8], target: [-33, 0.6, ROAD_Z - 0.4] },
          ],
    },
    // Across the lane to the fire, him going by in front
    {
      id: 'fire',
      name: 'They watch him by',
      dur: FIRE_T,
      time: 'dusk',
      // (upright, on him first, then round to them as he comes up)
      keys: o.tall
        ? [
            { at: 0, pos: [FIRE.x - 3.5, 0.85, ROAD_Z - 1.6], target: [FIRE.x + 1.2, 0.72, ROAD_Z + 3.6] },
            { at: FIRE_T, pos: [FIRE.x - 3.7, 0.85, ROAD_Z - 1.4], target: [FIRE.x - 0.1, 0.75, ROAD_Z + 4.8] },
          ]
        : [
            { at: 0, pos: [FIRE.x - 3.5, 0.85, ROAD_Z - 1.6], target: [FIRE.x + 1.2, 0.72, ROAD_Z + 5.4], fov: FOV * 0.9 },
            { at: FIRE_T, pos: [FIRE.x - 3.7, 0.85, ROAD_Z - 1.4], target: [FIRE.x + 0.1, 0.75, FIRE.z], fov: FOV * 0.7 },
          ],
    },
    // Him coming on, the string lights over the fire and the windows behind him; then only the fire
    {
      id: 'out',
      name: 'The lights go',
      dur: OUT_T,
      time: 'dusk',
      keys: [
        { at: 0, pos: [-78.9, 0.75, ROAD_Z - 1.2], target: [-72, 1.05, ROAD_Z + 2.8] },
        { at: OUT_T, pos: [-78.5, 0.75, ROAD_Z - 1.1], target: [-72, 1.05, ROAD_Z + 2.7] },
      ],
    },
    // The far lane: the condemned caravan, dark, and then not
    {
      id: 'lit',
      name: 'One comes on',
      dur: LIT_T,
      fadeOut: 0.3,
      time: 'dusk',
      keys: [
        { at: 0, pos: [-40.6, 0.95, 532.6], target: [-45.3, 0.85, 537.1] },
        { at: LIT_T, pos: [-41.7, 0.9, 533.9], target: [-45.3, 0.85, 537.2] },
      ],
    },
  ],
  props: [
    { id: 'in', name: 'Degen at the gate', kind: 'degen', only: ['gate'], keys: upTheLane(0, GATE.x - 0.5, GATE_T) },
    { id: 'lane', name: 'Degen on the lane', kind: 'degen', only: ['kid'], keys: upTheLane(KID_AT, -27.8, KID_T) },
    { id: 'by', name: 'Degen going by', kind: 'degen', only: ['fire'], keys: upTheLane(FIRE_AT, FIRE.x - 0.7, FIRE_T, ROAD_Z + 0.6) },
    {
      id: 'stops',
      name: 'Degen in the dark',
      kind: 'degen',
      only: ['out'],
      keys: [
        { at: OUT_AT - 0.8, x: STOPS + (DARK_IN + 1.25) * STROLL, z: ROAD_Z },
        { at: OUT_AT + DARK_IN + 0.45, x: STOPS, z: ROAD_Z, stop: true },
        { at: OUT_AT + OUT_T + 0.5, x: STOPS, z: ROAD_Z },
      ],
    },
  ],
  lot9: { kid: KID_AT + 0.45, out: OUT_AT + DARK_IN, lit: LIT_AT + 0.45, watch: { prop: 'by', from: FIRE_AT + 0.15, to: OUT_AT } },
});

/* ---------- The way down: the caravan, the first time it lets him in ---------- */

const UP_T = 1.9;
const BOARDS_T = 3;
const DOWN_T = 3.3;
const [DOOR_X, DOOR_Z] = CARAVAN.door;
/** The deck's boards over the ground, and its open end (it's railed along its outer side) */
const DECK_H = CARAVAN.porchY;
const DECK_Z = CARAVAN.porch[1];
/** A walk that opens a film, or ends one, has no time outside it to get going or slow down in: a key this close to its first or last has him at his pace all but there (s) */
const OFF = 0.04;
/** On to the deck by its open end, along `x` from `z` as the film starts, up on to it as he comes to it */
const ontoDeck = (x: number, z: number, dur: number): PropKey[] => {
  const step = (DECK_Z - z) / STROLL;
  return [0, OFF, step - 0.3, step - 0.22, step, step + 0.07, step + 0.3, dur + 0.3].map((t) => ({ at: Math.round(t * 1000) / 1000, x, z: z + t * STROLL, lift: t < step - 0.01 ? 0 : DECK_H }));
};
/** Over it to the door (west), at `x` as the shot cuts in at `t0`, as far as `to` */
const toTheDoor = (t0: number, x: number, z: number, dur: number, to: number): PropKey[] => {
  const at = (t: number, px = x - t * STROLL): PropKey => ({ at: Math.round((t0 + t) * 1000) / 1000, x: px, z, lift: DECK_H });
  // (on past the cut, but no further than the film)
  return [at(-0.6), { ...at((x - to) / STROLL, to), stop: true }, at(Math.min(dur + 0.3, UP_T + BOARDS_T + DOWN_T - t0), to)];
};
const caravanFilm = (o: SceneOpts): Film => ({
  id: 'scene-caravan',
  name: 'The way down',
  night: false,
  bars: false,
  fov: FOV,
  shots: [
    // Behind him across the yard, up to the boarded door
    {
      id: 'up',
      name: 'Up to the caravan',
      dur: UP_T,
      fadeIn: 0.3,
      time: 'dusk',
      keys: [
        { at: 0, pos: [DOOR_X + 5.0, 1.05, DOOR_Z + 1.9], target: [DOOR_X, 0.85, DOOR_Z - (o.tall ? 0.95 : 0.2)] },
        { at: UP_T, pos: [DOOR_X + 4.1, 1.0, DOOR_Z + 1.7], target: [DOOR_X, 0.85, DOOR_Z - (o.tall ? 0.6 : 0.1)] },
      ],
    },
    // From the side: the boards out in one piece, and light behind them
    {
      id: 'boards',
      name: 'The boards swing out',
      dur: BOARDS_T,
      time: 'dusk',
      keys: [
        // (upright, back and round to have him in it as well as the boards)
        ...(o.tall
          ? ([
              { at: 0, pos: [DOOR_X + 2.5, 1.0, DOOR_Z + 2.7], target: [DOOR_X + 0.75, 0.72, DOOR_Z] },
              { at: BOARDS_T, pos: [DOOR_X + 2.1, 1.05, DOOR_Z + 2.45], target: [DOOR_X + 0.6, 0.7, DOOR_Z] },
            ] as CamKey[])
          : ([
              { at: 0, pos: [DOOR_X + 2.2, 1.0, DOOR_Z + 1.9], target: [DOOR_X + 0.35, 0.8, DOOR_Z] },
              { at: BOARDS_T, pos: [DOOR_X + 1.8, 1.05, DOOR_Z + 1.55], target: [DOOR_X + 0.1, 0.74, DOOR_Z] },
            ] as CamKey[])),
      ],
      cards: [{ kind: 'title', text: 'The way down', sub: 'Mind the step', from: 1.35, to: BOARDS_T - 0.05, place: 'low' }],
    },
    // Past his shoulder and down
    {
      id: 'down',
      name: 'No floor, only stairs',
      dur: DOWN_T,
      fadeOut: 0.4,
      time: 'dusk',
      keys: [
        { at: 0, pos: [DOOR_X + 1.55, 1.35, DOOR_Z + 0.34], target: [DOOR_X - 1.4, 0.05, DOOR_Z] },
        { at: DOWN_T, pos: [DOOR_X + 0.42, 1.12, DOOR_Z + 0.08], target: [DOOR_X - 2, -0.75, DOOR_Z] },
      ],
    },
  ],
  props: [
    { id: 'up', name: 'Degen up on to the deck', kind: 'degen', only: ['up'], keys: ontoDeck(DOOR_X + 1.2, DECK_Z - 0.7, UP_T) },
    { id: 'waits', name: 'Degen at the boards', kind: 'degen', only: ['boards'], keys: toTheDoor(UP_T, DOOR_X + 1.28, DOOR_Z - 0.05, BOARDS_T, DOOR_X + 0.98) },
    { id: 'looks', name: 'Degen over the stairs', kind: 'degen', only: ['down'], keys: toTheDoor(UP_T + BOARDS_T, DOOR_X + 0.95, DOOR_Z - 0.22, DOWN_T, DOOR_X + 0.42) },
  ],
  row: { open: UP_T + 0.55 },
});

/* ---------- Tallow Row ---------- */

const STEPS_T = 2.2;
const LAMPS_T = 4.2;
const SHOPS_T = 2;
const FAR_T = 2.8;
/** A place on the Row for a camera: along it, across it, over its cobbles */
const rowAt = (s: number, u: number, y: number): V3 => {
  const [x, z] = spot(s, u);
  return [x, ROW_Y + y, z];
};
/** Him walking down the Row at `u` across it, at `s` as the shot cuts in at `t0` (its bend followed; the stairs' steps under him till its foot) */
const downTheRow = (t0: number, s: number, u: number, dur: number): PropKey[] => {
  const from = Math.min(t0, 0.6);
  const n = 5;
  const end = Math.min(dur + 0.3, STEPS_T + LAMPS_T + SHOPS_T + FAR_T - t0);
  const ts = Array.from({ length: n + 1 }, (_, i) => -from + ((end + from) * i) / n);
  if (!from) ts.splice(1, 0, OFF);
  // (and still at it on the film's last frame)
  if (end < dur + 0.3) ts.splice(-1, 0, end - OFF);
  return ts.map((t): PropKey => {
    const at = s + t * STROLL;
    const [x, z] = spot(at, u);
    return { at: Math.round((t0 + t) * 1000) / 1000, x, z, lift: ROW_Y + Math.max(0, -at * (STAIRS.rise / STAIRS.run)) };
  });
};
const SHOPS_AT = STEPS_T + LAMPS_T;
const rowFilm = (o: SceneOpts): Film => ({
  id: 'scene-row',
  name: 'Tallow Row',
  night: false,
  bars: false,
  fov: FOV,
  shots: [
    // From the street, him coming down the last of the stairs
    {
      id: 'steps',
      name: 'Down the last steps',
      dur: STEPS_T,
      fadeIn: 0.35,
      keys: [
        { at: 0, pos: rowAt(2.7, -0.85, 0.5), target: rowAt(-0.9, 0.05, 1.05) },
        { at: STEPS_T, pos: rowAt(3.3, -0.95, 0.55), target: rowAt(-0.5, 0.05, 0.85) },
      ],
    },
    // Behind him, the street dark; then lamp after lamp, away round the bend
    {
      id: 'lamps',
      name: 'The lamps come up',
      dur: LAMPS_T,
      keys: [
        { at: 0, pos: rowAt(-0.1, -0.55, 1.0), target: rowAt(9, 0.25, 1.05) },
        { at: LAMPS_T, pos: rowAt(1.7, -0.6, 1.45), target: rowAt(12, 0.1, 1.05) },
      ],
    },
    // Along with him by the fronts
    {
      id: 'shops',
      name: 'By the shut shops',
      dur: SHOPS_T,
      keys: [
        { at: 0, pos: rowAt(9.6, 1.5, 0.75), target: rowAt(o.tall ? 7.7 : 8.4, -1.6, 0.85) },
        { at: SHOPS_T, pos: rowAt(10.7, 1.5, 0.75), target: rowAt(o.tall ? 9.0 : 9.7, -1.6, 0.85) },
      ],
    },
    // From the far end, back up all of it, by the one that's out
    {
      id: 'far',
      name: 'All but one',
      dur: FAR_T,
      fadeOut: 0.4,
      keys: [
        { at: 0, pos: rowAt(LAMPS[LAST].s + 2.1, 0.3, 0.7), target: rowAt(LAMPS[LAST].s - 6, -0.1, 0.45) },
        { at: FAR_T, pos: rowAt(LAMPS[LAST].s + 2.7, 0.35, 1.25), target: rowAt(LAMPS[LAST].s - 6, -0.1, 0.35) },
      ],
      cards: [{ kind: 'title', text: 'Tallow Row', sub: 'Still lit', from: 0.3, to: FAR_T - 0.35, place: 'low' }],
    },
  ],
  props: [
    { id: 'steps', name: 'Degen on the stairs', kind: 'degen', only: ['steps'], keys: downTheRow(0, -1.75, 0, STEPS_T) },
    { id: 'lamps', name: 'Degen at the lamps', kind: 'degen', only: ['lamps'], keys: downTheRow(STEPS_T, 1.5, 0.1, LAMPS_T) },
    { id: 'shops', name: 'Degen by the shops', kind: 'degen', only: ['shops'], keys: downTheRow(SHOPS_AT, 8.3, -0.35, SHOPS_T) },
    { id: 'far', name: 'Degen coming on', kind: 'degen', only: ['far'], keys: downTheRow(SHOPS_AT + SHOPS_T, LAMPS[LAST].s - 4.6, 0, FAR_T) },
  ],
  row: { lamps: { at: STEPS_T + 0.45, each: 0.5 } },
});

/* ---------- The last lamp ---------- */

const LAMP_T = 2.3;
const HOMES_T = 3.4;
const RISE_T = 1.3;
const PARK_T = 2.7;
const WICK_T = 2.9;
const PARK_AT = LAMP_T + HOMES_T + RISE_T;
const END_S = LAMPS[LAST].s;
/** Him walking the Row at `u` across it from `s` as the shot cuts in at `t0`, on (1) or back (-1) */
const alongIt = (t0: number, s: number, u: number, dur: number, way: 1 | -1): PropKey[] => {
  const from = Math.min(t0, 0.5);
  const ts = [...(from ? [] : [0, OFF]), ...Array.from({ length: 5 }, (_, i) => -from + ((dur + 0.3 + from) * (i + (from ? 0 : 1))) / (from ? 4 : 5))];
  return ts.map((t): PropKey => {
    const [x, z] = spot(s + way * t * STROLL, u);
    return { at: Math.round((t0 + t) * 1000) / 1000, x, z, lift: ROW_Y };
  });
};
/** A place by Wick for a camera: to her side (her lantern's), in front of her, over the ground */
const byWick = (side: number, ahead: number, y: number): V3 => [WICK.x + Math.cos(WICK.ry) * side + Math.sin(WICK.ry) * ahead, y, WICK.z - Math.sin(WICK.ry) * side + Math.cos(WICK.ry) * ahead];
const lampFilm = (o: SceneOpts): Film => ({
  id: 'scene-lamp',
  name: 'The last lamp',
  night: false,
  bars: false,
  fov: FOV,
  shots: [
    // From past the lamp, him coming in under it out of the dark, and it catches
    {
      id: 'lamp',
      name: 'It catches',
      dur: LAMP_T,
      fadeIn: 0.25,
      keys: [
        { at: 0, pos: rowAt(END_S + 2.0, 0.7, 0.75), target: rowAt(END_S - 0.8, o.tall ? -0.95 : -0.8, 1.0) },
        { at: LAMP_T, pos: rowAt(END_S + 1.75, 0.55, 0.85), target: rowAt(END_S - 0.3, o.tall ? -1.05 : -0.95, 1.15) },
      ],
    },
    // Up over the end of it, looking back: the windows come on all the way down
    {
      id: 'homes',
      name: 'Everyone comes home',
      dur: HOMES_T,
      keys: [
        { at: 0, pos: rowAt(END_S + 1.5, 0.35, 0.9), target: rowAt(END_S - 8, -0.05, 0.95) },
        { at: HOMES_T, pos: rowAt(END_S + 2.4, 0.2, 2.15), target: rowAt(END_S - 8, 0, 0.75) },
      ],
    },
    // Up, past the lamps, to the bricks
    {
      id: 'rise',
      name: 'Up through the vault',
      dur: RISE_T,
      keys: [
        { at: 0, pos: rowAt(31.2, 0.1, 1.2), target: rowAt(34.5, -0.1, 2.5) },
        { at: RISE_T, pos: rowAt(32.4, 0, 3.55), target: rowAt(33.6, 0, 6.5) },
      ],
    },
    // Out of the ground in Lot 9, all dark; and every light in it back at once
    {
      id: 'park',
      name: 'The lights come back',
      dur: PARK_T,
      time: 'dusk',
      keys: [
        { at: 0, pos: [FIRE.x - 4.6, 0.12, FIRE.z + 3.2], target: [FIRE.x + 0.6, 1.5, FIRE.z - 1.2] },
        { at: PARK_T, pos: [FIRE.x - 5.6, 2.5, FIRE.z + 4.0], target: [FIRE.x + 0.4, 0.85, FIRE.z - 1.2] },
      ],
    },
    // Wick, and her lantern
    {
      id: 'wick',
      name: 'Her lantern lit',
      dur: WICK_T,
      fadeOut: 0.4,
      time: 'dusk',
      keys: [
        // (inside the radio on its crate; the lens wide enough to keep her lantern over the card)
        { at: 0, pos: byWick(0.95, 1.55, 0.55), target: byWick(0.2, 0, 0.17), fov: 52 },
        { at: WICK_T, pos: byWick(0.85, 1.4, 0.6), target: byWick(0.18, 0, 0.15), fov: 50 },
      ],
      cards: [{ kind: 'title', text: "Everyone's home", sub: 'Leave a light on', from: 0.8, to: WICK_T - 0.35, place: 'low' }],
    },
  ],
  props: [
    { id: 'lamp', name: 'Degen at the last lamp', kind: 'degen', only: ['lamp'], keys: alongIt(0, END_S - 2.2, -0.75, LAMP_T, 1) },
    { id: 'homes', name: 'Degen back up the Row', kind: 'degen', only: ['homes'], keys: alongIt(LAMP_T, END_S - 1.1, 0.35, HOMES_T, -1) },
  ],
  row: { last: 0.6, home: { at: LAMP_T + 0.3, over: 3, from: LAMP_T }, up: { back: PARK_AT + 1.05, wick: PARK_AT + PARK_T + 0.35 } },
});

/** A tall picture's: every lens opened up */
const tallCut = (f: Film): Film => ({ ...f, fov: opened(f.fov), shots: f.shots.map((s) => ({ ...s, keys: s.keys.map((k) => (k.fov === undefined ? k : { ...k, fov: opened(k.fov) })) })) });

/** A scene's film, for who's playing and on what */
export function sceneFilm(id: SceneId, o: SceneOpts = {}): Film {
  const f = id === 'home' ? homeFilm(o) : id === 'emporium' ? emporiumFilm(o) : id === 'lot9' ? lot9Film(o) : id === 'caravan' ? caravanFilm(o) : id === 'row' ? rowFilm(o) : id === 'lamp' ? lampFilm(o) : fightFilm(o);
  const g = o.tall ? tallCut(f) : f;
  return o.look ? { ...g, look: o.look } : g;
}

/** What each needs built round it before it plays (home's outside is asked for apart: `HOUSE_SPOT`) */
export const SCENE_SPOTS: Record<SceneId, readonly Spot[]> = {
  home: [{ x: DEN_SEAT.x, z: DEN_SEAT.z, r: 20 }],
  emporium: [{ x: 30, z: 36, r: 24 }],
  fight: [{ x: CORNERS[0].x, z: CORNERS[0].z, r: 16 }],
  lot9: [
    { x: GATE.x - 9, z: ROAD_Z, r: 16 },
    { x: FIRE.x - 6, z: ROAD_Z, r: 20 },
    { x: -45, z: 535, r: 9 },
  ],
  caravan: [{ x: -43, z: 536, r: 14 }],
  // (nothing of the city's in it: the Row's its own)
  row: [],
  lamp: [
    { x: FIRE.x - 1, z: ROAD_Z + 3, r: 20 },
  ],
};
export const HOUSE_SPOT: Spot = { x: -228, z: 380, r: 34 };

/**
 * Under reduced motion a still in its place (the plan's): the film held at its telling moment, its card up, for
 * `STILL_SECS`; nothing moves
 */
export const STILL_SECS = 3;
export function stillAt(id: SceneId, f: Film): number {
  const start = (shot: string) => f.shots.slice(0, f.shots.findIndex((s) => s.id === shot)).reduce((t, s) => t + s.dur, 0);
  return id === 'home' ? start('city') + 1.6 : id === 'emporium' ? start('up') + UP * 0.8 : id === 'lot9' ? start('gate') + 1.2 : id === 'caravan' ? start('boards') + 2.4 : id === 'row' ? start('far') + 1.4 : id === 'lamp' ? start('wick') + 1.9 : start('foe') + 0.8;
}
