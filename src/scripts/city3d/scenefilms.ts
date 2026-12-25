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
 *
 * As the trailer's, every shot cuts straight into movement. A tall picture (a phone upright) has its lenses opened up
 * (`opened()`) and its own cameras where the wide one's lose what they're on. All copy is draft: made-up names only.
 */
import { WHO_NAMES, type CamKey, type Film, type Prop, type PropKey, type Shot, type V3 } from './film';
import { BELL, foeName, ringFraming } from './filmfight';
import { relayWith } from './filmedit';
import { CORNERS, RING } from './fightsite';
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

/** A tall picture's: every lens opened up */
const tallCut = (f: Film): Film => ({ ...f, fov: opened(f.fov), shots: f.shots.map((s) => ({ ...s, keys: s.keys.map((k) => (k.fov === undefined ? k : { ...k, fov: opened(k.fov) })) })) });

/** A scene's film, for who's playing and on what */
export function sceneFilm(id: SceneId, o: SceneOpts = {}): Film {
  const f = id === 'home' ? homeFilm(o) : id === 'emporium' ? emporiumFilm(o) : fightFilm(o);
  const g = o.tall ? tallCut(f) : f;
  return o.look ? { ...g, look: o.look } : g;
}

/** What each needs built round it before it plays (home's outside is asked for apart: `HOUSE_SPOT`) */
export const SCENE_SPOTS: Record<SceneId, readonly Spot[]> = {
  home: [{ x: DEN_SEAT.x, z: DEN_SEAT.z, r: 20 }],
  emporium: [{ x: 30, z: 36, r: 24 }],
  fight: [{ x: CORNERS[0].x, z: CORNERS[0].z, r: 16 }],
};
export const HOUSE_SPOT: Spot = { x: -228, z: 380, r: 34 };

/**
 * Under reduced motion a still in its place (the plan's): the film held at its telling moment, its card up, for
 * `STILL_SECS`; nothing moves
 */
export const STILL_SECS = 3;
export function stillAt(id: SceneId, f: Film): number {
  const start = (shot: string) => f.shots.slice(0, f.shots.findIndex((s) => s.id === shot)).reduce((t, s) => t + s.dur, 0);
  return id === 'home' ? start('city') + 1.6 : id === 'emporium' ? start('up') + UP * 0.8 : start('foe') + 0.8;
}
