/*
 * The films themselves (docs/film-plan.md; DOM-free, tested in
 * tests/film.test.ts): the trailer, built a part a phase. Phase 1 is its
 * opening, Sector 7 by night, the camera alone (no actors yet). World
 * numbers, as in the review views (blendviews.ts): the Emporium's main
 * tower stands at (30, 29.85), its hologram up to about 75; the river runs
 * along z 71-131 with Harbour Bridge across it at x 69; the Neon Mile's
 * strip along z 31 from x 130 to 245.
 *
 * Phase 2, the tracking shots, follow what moves (film.ts `Follow`): their
 * keys are in the followed thing's frame ([ahead, up, to its right]). The
 * film keeps a wall clock of its own (`clock`) so what runs on the wall clock
 * is where each shot wants it: jet A starts its take-off roll at 0 of every
 * 240 s (airfield.ts, east down the runway along z 442, off the ground at
 * about 23), and the monorail leaves Downtown Link at 12 of every
 * MONO_PERIOD, reaching Neon Mile West by 29 (monorail.ts). The clock only
 * goes forward through the film (`onBeat()` finds each shot's moment after
 * the one before).
 *
 * Phase 5's fight is cut in before the finale (its slow motion slows the clock with it, so no shot after it sets one).
 *
 * Phase 8's cut (the owner's picks of 2026-12-21: about 90 s, 16:9 and 9:16): the city's shots trimmed (the boat's
 * left out), then the range (Phase 6), the race (Phase 7) and the fight, the finale. `PHONE` is the same film for
 * phones: upright, no bars, each lens opened up so what the wide picture frames stays in the tall one.
 *
 * Every shot cuts straight into the movement (the owner's rule of 2026-12-22): nobody's on screen waiting to begin. The
 * scenes start a moment into themselves, a cut lands as a move starts, and where the action rests the camera moves
 * (`tests/film.test.ts` holds each cut to it).
 *
 * Phase 4g (the owner's picks of 2026-12-24): before the finale the three together at sunset, a high five and a fist
 * bump outside the Fight Club, then walking in a line from the Emporium (`mates()`); about 91 s with them.
 *
 * Between the race and the fight, Lot 9's way down (the owner's picks of 2026-12-27: the caravan's boards, then Tallow
 * Row's lamps, never its ending: `wayDown()`), at dusk and by gaslight; about 97 s with it.
 *
 * All copy is draft until the owner says otherwise: made-up names only,
 * never the token, a price or a number on a card.
 */
import type { CamKey, Film, Prop, Shot, V3 } from './film';
import { ringFraming } from './filmfight';
import { rangeFraming } from './filmrange';
import { raceFraming } from './filmrace';
import { MONO_PERIOD } from './monorail';
import { CARAVAN } from './lot9story';
import { rowAt } from './rowstage';
import { ROW_Y, spot } from './tallowrow';
import { relayWith } from './filmedit';

/** The airport's timetable's period (airfield.ts PERIOD: every flight's cycle) */
const AIR = 240;
/** The trailer's day on the wall clock (seconds, as Date.now() / 1000): a night in 2026 */
const DAY = 1_790_000_000;
/** The first moment on the wall clock from `from` on that's `phase` seconds into a timetable's `period` */
const onBeat = (from: number, period: number, phase: number) => Math.ceil((from - phase) / period) * period + phase;
/** Jet A's take-off roll, 20 s in (its roll from 12, past x 180 at 20, off the ground about 23) */
const TAKEOFF = onBeat(DAY + 40, AIR, 20);
/** The monorail just out of Downtown Link (it leaves at 12) */
const MONO_OUT = onBeat(TAKEOFF + 20, MONO_PERIOD, 18);

/** The city's shots' length: the range from there */
const CITY = 30.8;
/**
 * The range (Phase 6): Degen with the rifle on a street of shops south-west of the Emporium, the patrols 92 s into
 * their loops, seed 1: drones down about 0.6, 1.7 and 3.6 s into his own clock, each in slow motion (Under and Shoulder left out: sky, and the back of his head).
 * It starts just before its first shot, so the cut's into the gun already coming up; the drone's shot as he fires on it
 */
const RANGE_AT = Math.round((CITY - 0.15) * 100) / 100;
const RANGE_SHOTS: [string, string, string, number][] = [
  ['range', 'The first one falls', 'Low front', 3.2],
  ['drone', 'The next in his sights', 'Drone', 0.85],
  ['side', 'The third', 'Side', 2.8],
  ['clear', 'Clear skies', 'Low back', 1.6],
];
const RANGE_LEN = RANGE_SHOTS.reduce((t, x) => t + x[3], 0);
/** Its Side camera a step ahead and in (SlimeWhale stands where the usual one goes), coming round to his front as he
 * watches it fall */
const SIDE: CamKey[] = [
  { at: 0, pos: [0.85, 0.6, 1.35], target: [0.32, 0.64, 0] },
  { at: 2.8, pos: [1.5, 0.5, 0.95], target: [0.2, 0.66, 0] },
];
/** Where the range's last shot ends (film seconds) */
const RANGE_END = Math.round((CITY + RANGE_LEN) * 100) / 100;
/** The sky over the range, the race and ringside (the owner's pick of 2026-12-22: by night they were too dark to read;
 * the city's shots and the lit ring stay by night) */
const ACTION_SKY = 'sunset' as const;
/** A shot on one of the range's cameras */
function range(id: string, name: string, cam: string, dur: number, more: Partial<Shot> = {}): Shot {
  const fr = rangeFraming(cam);
  return { id, name, dur, time: ACTION_SKY, follow: { subject: { kind: 'range', who: fr.who }, how: fr.how }, keys: [{ at: 0, pos: [...fr.pos], target: [...fr.target] }], ...more };
}
/**
 * The race (Phase 7): Riverside Raceway the usual way round in the Pocket Rocket, seed 1 (Degen from the back of the
 * grid through five places in the first two seconds, into the lead about 20 s in, over the crest at 29, the flag at
 * 72.5): the first passes, already away off the grid; clear of them, the pack behind him; taking the lead, the crest
 * in slow motion, the flag. Never the grid: he'd be sat waiting for the lights
 */
const RACE = { at: RANGE_END, course: 'riverside', kart: 'rocket', paint: 'red', seed: 1 } as const;
/** Its moments (filmrace.ts `raceRun()`, held by tests/film.test.ts): the GO, his first pass, into the lead, the crest,
 * the flag (race seconds) */
export const RACE_BEATS = { go: 3.02, first: 5.0, lead: 20.55, crest: 29.08, flag: 72.45 };
/** Where each shot puts the race on to at its cut (its seconds), and its camera */
const RACE_SHOTS: [string, string, string, number, number][] = [
  ['passes', 'Through the field', 'Low chase', 2.4, RACE_BEATS.first - 1.1],
  ['pack', 'The pack behind him', 'Front', 2.2, RACE_BEATS.first + 2.4],
  ['lead', 'Into the lead', 'Side by side', 2.4, RACE_BEATS.lead - 1.0],
  ['crest', 'Over the crest', 'Wheel', 2.8, RACE_BEATS.crest - 0.9],
  ['flag', 'The flag', 'Front', 3.0, RACE_BEATS.flag - 1.2],
];
const RACE_LEN = RACE_SHOTS.reduce((t, x) => t + x[3], 0);
/** A shot on one of the race's cameras, putting the race on to `clock` of its seconds at its cut */
function race(id: string, name: string, cam: string, dur: number, clock: number, more: Partial<Shot> = {}): Shot {
  const fr = raceFraming(cam);
  return { id, name, dur, time: ACTION_SKY, race: Math.round(clock * 100) / 100, follow: { subject: { kind: 'race', who: fr.who }, how: fr.how }, keys: [{ at: 0, pos: [...fr.pos], target: [...fr.target] }], ...more };
}

/**
 * Lot 9's way down: the caravan's boards already swinging as it cuts in, Degen on his way up to them; then him walking
 * down Tallow Row in the dark as its lamps come up away ahead of him. A tease: its people, its last lamp and what lighting
 * it does stay the story's (docs/lot9-story-plan.md)
 */
const WAY_AT = Math.round((RACE.at + RACE_LEN) * 100) / 100;
const WAY_T = 2;
const ROW_T = 3.4;
const ROW_AT = Math.round((WAY_AT + WAY_T) * 100) / 100;
const [DOOR_X, DOOR_Z] = CARAVAN.door;
/** How fast he walks there (units a second: his cut scenes' stroll) */
const STROLL = 0.6;
const wayDown = (): Prop[] => {
  const step = (t: number, x: number) => ({ at: Math.round((WAY_AT + t) * 1000) / 1000, x, z: DOOR_Z - 0.2, lift: CARAVAN.porchY });
  const [from, to] = [DOOR_X + 1.5, DOOR_X + 0.5];
  return [
    { id: 'way', name: 'Degen at the boards', kind: 'degen', only: ['way'], keys: [step(-0.6, from + 0.6 * STROLL), { ...step((from - to) / STROLL, to), stop: true }, step(WAY_T + 0.3, to)] },
    {
      id: 'row',
      name: 'Degen down Tallow Row',
      kind: 'degen',
      only: ['row'],
      keys: Array.from({ length: 6 }, (_, i) => {
        const t = -0.5 + ((ROW_T + 0.8) * i) / 5;
        const [x, z] = spot(2.7 + t * STROLL, 0.1);
        return { at: Math.round((ROW_AT + t) * 1000) / 1000, x, z, lift: ROW_Y };
      }),
    },
  ];
};

/**
 * The fight (Phase 5's demo, the owner's picks of 2026-12-21: in the trailer, Degen beating The Mayor, about 30 s): his
 * corner as the shot outside the club runs, the bell just before the cut to the ring (they're already coming at each
 * other), each cut after it as a move starts. Kickboxer seed 640534 (filmfight.ts `fightRun()`): the
 * Mayor staggers him early and parries him twice; he comes back, staggers him and puts him down, the Mayor gets up and
 * Degen finishes it, arms up.
 */
const FIGHT_AT = Math.round((WAY_AT + WAY_T + ROW_T + 1.6) * 100) / 100;
/** A ring camera's keys moving from its framing to another place over `dur`: for where the two of them are still */
function drift(cam: string, dur: number, to: V3, target?: V3): Partial<Shot> {
  const fr = ringFraming(cam);
  return { keys: [{ at: 0, pos: [...fr.pos], target: [...fr.target] }, { at: dur, pos: to, target: target ?? [...fr.target] }] };
}
/** A shot on one of the ring's cameras (filmfight.ts `RING_FRAMES`), with its move over the shot */
function ring(id: string, name: string, cam: string, dur: number, more: Partial<Shot> = {}): Shot {
  const fr = ringFraming(cam);
  const keys: CamKey[] = [{ at: 0, pos: [...fr.pos], target: [...fr.target] }];
  if (fr.to) keys.push({ at: dur, pos: [...fr.to.pos], target: [...fr.to.target] });
  return { id, name, dur, follow: { subject: { kind: 'fight', who: fr.who }, how: fr.how }, keys, ...more };
}

/** Where they meet, on the pavement before the Fight Club (its shed behind the camera, the river and downtown behind them) */
const MATES_Z = 141.7;
const r2 = (v: number) => Math.round(v * 100) / 100;
/**
 * Out front of the Fight Club, Degen's high five with SlimeWhale then round to Smilex for a fist bump, one take over two
 * shots; then, before the last of the city, the three abreast away from the Emporium. Their paths start before the cut
 * and run on past it (`only`), so each shot opens on them already moving; where the other one stands and the two walking
 * beside him are laid by `relayWith()` (the owner's picks of 2026-12-24: Phase 4g)
 */
const mates = (five: number, line: number): Prop[] => [
  {
    id: 'mates',
    name: 'Degen',
    kind: 'degen',
    only: ['five', 'bump'],
    keys: [
      { at: r2(five - 1.2), x: 100.6, z: MATES_Z },
      { at: r2(five + 0.25), x: 101.5, z: MATES_Z, moment: 'five', lookAt: 'mates-sw', stop: true },
      { at: r2(five + 2), x: 101.5, z: MATES_Z, moment: 'bump', lookAt: 'mates-sm', stop: true },
      { at: r2(five + 3.9), x: 101.5, z: MATES_Z },
    ],
  },
  { id: 'mates-sw', name: 'SlimeWhale', kind: 'degen', who: 'slimewhale', only: ['five', 'bump'], keys: [{ at: r2(five - 1.2), x: 102.8, z: MATES_Z }] },
  {
    id: 'mates-sm',
    name: 'Smilex',
    kind: 'degen',
    who: 'smilex',
    only: ['five', 'bump'],
    keys: [
      { at: r2(five - 0.8), x: 99.1, z: MATES_Z + 0.2 },
    ],
  },
  {
    id: 'line',
    name: 'Degen in line',
    kind: 'degen',
    only: ['line'],
    keys: [
      { at: r2(line - 1.2), x: 30, z: 47.6 },
      { at: r2(line + 5.5), x: 30, z: 53.6 },
    ],
  },
  { id: 'line-sw', name: 'SlimeWhale in line', kind: 'degen', who: 'slimewhale', only: ['line'], keys: [{ at: r2(line - 1.2), x: 30.5, z: 47.6, with: { id: 'line', side: 'left' } }] },
  { id: 'line-sm', name: 'Smilex in line', kind: 'degen', who: 'smilex', only: ['line'], keys: [{ at: r2(line - 1.2), x: 29.5, z: 47.6, with: { id: 'line', side: 'right' } }] },
];

/** A film with them in, at its shots of them */
function withMates(f: Film): Film {
  const at = (id: string) => f.shots.slice(0, f.shots.findIndex((s) => s.id === id)).reduce((t, s) => t + s.dur, 0);
  return relayWith({ ...f, props: [...wayDown(), ...mates(at('five'), at('line'))] });
}

/** SlimeWhale and Smilex in all three (Phase 4f): behind him at the range, at the wheel in the race, at ringside */
const TRAILER: Film = withMates({
  id: 'trailer',
  name: 'The Trenches: the trailer',
  night: true,
  bars: true,
  fov: 42,
  clock: DAY,
  fight: { foe: 'hard', seed: 640534, at: FIGHT_AT, style: 'kickboxer', crowd: true, costars: true },
  range: { at: RANGE_AT, x: 12, z: 40.5, gun: 'rifle', clock: 92, seed: 1, costars: true },
  race: { ...RACE, costars: true },
  row: { open: Math.round((WAY_AT - 0.45) * 100) / 100, way: [WAY_AT, ROW_AT], lamps: { at: Math.round((ROW_AT + 0.2) * 100) / 100, each: 0.38 } },
  shots: [
    // Out of the dark, high over the river, drifting in on downtown and the Emporium: the title
    {
      id: 'open',
      name: 'Over the river',
      dur: 5.5,
      fadeIn: 1.4,
      keys: [
        { at: 0, pos: [236, 46, 101], target: [30, 40, 38] },
        { at: 5.5, pos: [163, 35, 101], target: [30, 38, 34] },
      ],
      cards: [{ kind: 'logo', from: 1.2, to: 5.2 }],
    },
    // Down on the water, skimming west under Harbour Bridge
    {
      id: 'river',
      name: 'Under Harbour Bridge',
      dur: 3.6,
      shake: 0.04,
      keys: [
        { at: 0, pos: [128, 3.4, 104], target: [68, 4.2, 101] },
        { at: 3.6, pos: [48, 3.7, 101], target: [-12, 5.2, 97] },
      ],
      cards: [{ kind: 'title', text: 'Sector 7', sub: 'Never sleeps', from: 0.9, to: 3.4, place: 'low' }],
    },
    // At the Emporium's foot, then up its main tower to the hologram
    {
      id: 'tower',
      name: 'Up the Emporium',
      dur: 4.2,
      shake: 0.03,
      keys: [
        { at: 0, pos: [40, 2.6, 66], target: [30, 26, 30], fov: 50 },
        { at: 2.1, pos: [44, 30, 64], target: [30, 44, 30] },
        { at: 4.2, pos: [46, 74, 60], target: [30, 68, 30], fov: 40 },
      ],
      cards: [{ kind: 'line', text: 'Run the city', from: 2.1, to: 4.1, place: 'low' }],
    },
    // Down the Neon Mile's strip, its resorts lit either side
    {
      id: 'neon',
      name: 'The Neon Mile',
      dur: 3.5,
      shake: 0.03,
      keys: [
        { at: 0, pos: [126, 11, 31], target: [170, 7, 31] },
        { at: 3.5, pos: [212, 8.7, 31], target: [256, 6.4, 31] },
      ],
      cards: [{ kind: 'line', text: 'Play it all', from: 0.8, to: 3.3, place: 'low' }],
    },
    // On the move (Phase 2): low behind a car of the traffic on the raised highway's south side, the skyline to the north
    {
      id: 'highway',
      name: 'Down the raised highway',
      dur: 3.8,
      shake: 0.05,
      follow: { subject: { kind: 'car', near: [60, 320], deck: true }, how: 'ride' },
      keys: [
        { at: 0, pos: [-10, 3.4, 0.6], target: [18, 0.6, 0] },
        { at: 3.8, pos: [-5.5, 1.3, 1.4], target: [14, 1.0, 0], fov: 50 },
      ],
      cards: [{ kind: 'line', text: 'Hit the road', from: 1.0, to: 3.6, place: 'low' }],
    },
    // Jet A's take-off roll from beside the runway, panning with it as it goes past and lifts
    {
      id: 'takeoff',
      name: 'Jet A takes off',
      dur: 4,
      clock: TAKEOFF + 0.8,
      shake: 0.04,
      follow: { subject: { kind: 'flight', id: 'jet-a' }, how: 'aim' },
      keys: [
        { at: 0, pos: [236, 2.8, 466], target: [4, 2, 0], fov: 44 },
        { at: 4, pos: [258, 3.4, 463], target: [8, 3, 0], fov: 52 },
      ],
      cards: [{ kind: 'line', text: 'Take off', from: 1.2, to: 3.8, place: 'low' }],
    },
    // Riding with it as it climbs away from the airport
    {
      id: 'climb',
      name: 'With jet A, climbing',
      dur: 3,
      clock: TAKEOFF + 6,
      shake: 0.06,
      follow: { subject: { kind: 'flight', id: 'jet-a' }, how: 'ride' },
      keys: [
        { at: 0, pos: [-34, 7, 20], target: [16, 1, 0] },
        { at: 3, pos: [-23.5, 4, 15.5], target: [14.5, 1, 0] },
      ],
    },
    // Alongside the monorail out of Downtown Link towards the Neon Mile, on its river side
    {
      id: 'mono',
      name: 'The monorail',
      dur: 3.2,
      clock: MONO_OUT,
      shake: 0.03,
      follow: { subject: { kind: 'mono' }, how: 'ride' },
      keys: [
        { at: 0, pos: [-7, 1.6, 7.5], target: [2, 1, 0] },
        { at: 3.2, pos: [0, 1.3, 6.8], target: [2.7, 1, 0] },
      ],
    },
    // The range (Phase 6): Degen on his mark, taking the patrol drones down
    ...RANGE_SHOTS.map(([id, name, cam, dur], i) => range(id, name, cam, dur, i === 0 ? { cards: [{ kind: 'line', text: 'Clear the skies', from: 0.2, to: 2.0, place: 'low' }] } : i === 2 ? { shake: 0.02, keys: SIDE } : {})),
    // The race (Phase 7): from the back of the grid to the flag
    ...RACE_SHOTS.map(([id, name, cam, dur, clock], i) => race(id, name, cam, dur, clock, i === 0 ? { cards: [{ kind: 'line', text: 'Own the track', from: 0.2, to: 2.3, place: 'low' }] } : { shake: 0.02 })),
    // Lot 9's condemned caravan: in past his shoulder as its boards swing out, to the light at the bottom of the stairs
    {
      id: 'way',
      name: 'The way down',
      dur: WAY_T,
      time: 'dusk',
      keys: [
        { at: 0, pos: [DOOR_X + 2.6, 1.55, DOOR_Z + 0.55], target: [DOOR_X - 0.5, 0.55, DOOR_Z - 0.7] },
        { at: WAY_T, pos: [DOOR_X + 1.25, 1.45, DOOR_Z + 0.3], target: [DOOR_X - 1.5, -0.15, DOOR_Z - 0.6] },
      ],
      cards: [{ kind: 'line', text: 'Find the way down', from: 0.15, to: 1.95, place: 'low' }],
    },
    // Behind him down there, the street dark; then lamp after lamp, away round the bend
    {
      id: 'row',
      name: 'The lamps come up',
      dur: ROW_T,
      keys: [
        { at: 0, pos: rowAt(-0.1, -0.55, 1.0), target: rowAt(9, 0.25, 1.05) },
        { at: ROW_T, pos: rowAt(1.7, -0.6, 1.2), target: rowAt(12, 0.1, 1.0) },
      ],
    },
    // The fight (Phase 5): outside the Fight Club on the south bank, in from the street under its sign to the lit ring
    {
      id: 'club',
      name: 'The Fight Club',
      dur: 3.8,
      ease: 'out',
      shake: 0.03,
      keys: [
        { at: 0, pos: [99.5, 3.4, 133.5], target: [102, 1.3, 149.3] },
        { at: 3.8, pos: [101.2, 1.8, 140.2], target: [102, 1.1, 149.3], fov: 46 },
      ],
      cards: [{ kind: 'line', text: 'Step in the ring', from: 0.6, to: 3.5, place: 'low' }],
    },
    // Out of their corners, the bell just gone, the crowd round the ropes
    ring('bell', 'Out of their corners', 'Wide', 1.1),
    // Over the Mayor's shoulder: he lands first and staggers Degen
    ring('first', 'The Mayor lands first', 'Reverse', 2.3, { shake: 0.02 }),
    // Over Degen's shoulder, the Mayor parrying him twice
    ring('parried', 'Parried', 'Shoulder', 2.6, { shake: 0.02 }),
    // Degen's face as he lands one back
    ring('back', 'Degen hits back', 'Close', 1.85),
    // Back and up over the ring, the Mayor going down in slow motion
    ring('down', 'The Mayor down', 'Wide', 2.25, drift('Wide', 2.25, [0.9, 2.1, 3.3])),
    // From above, coming down on the Mayor on the canvas and Degen round him
    ring('waits', 'The Mayor on the canvas', 'Above', 2.65, drift('Above', 2.65, [0.1, 2.75, 0.5])),
    // Round the ring as the Mayor gets up and they go again
    ring('again', 'Up again', 'Dolly', 2.85, { keys: [{ at: 0, pos: [-2.1, 1.6, 1.9], target: [0, 0.75, 0] }, { at: 2.85, pos: [2.3, 1.3, 2.1], target: [0, 0.85, 0] }] }),
    // Over Degen's shoulder, the knock-out in slow motion
    ring('ko', 'The knock-out', 'Shoulder', 2.3, { shake: 0.02, ...drift('Shoulder', 2.3, [-1.15, 1.05, 0.75]) }),
    // His corner: Smilex and SlimeWhale dancing at ringside, the ring beside them (Phase 4f)
    {
      id: 'corner',
      name: 'His corner',
      dur: 1.6,
      time: ACTION_SKY,
      keys: [
        { at: 0, pos: [101.7, 0.95, 152.86], target: [99.5, 0.74, 153.4], fov: 40 },
        { at: 1.6, pos: [100.95, 0.84, 152.94], target: [99.5, 0.74, 153.4], fov: 40 },
      ],
    },
    // Degen, it won: arms up, the camera round him
    ring('won', 'Degen, arms up', 'Close', 1.8, { keys: [{ at: 0, pos: [1.25, 0.85, 0.85], target: [0, 0.98, 0] }, { at: 1.8, pos: [1.55, 0.65, -0.25], target: [0, 0.98, 0] }] }),
    // From high in the shed's corner, the Mayor on the canvas and the crowd on its feet
    ring('win', 'Degen wins', 'Corner', 2.1, drift('Corner', 2.1, [99.3, 2.3, 146.7])),
    // Out front of the club, the river and downtown behind them: a high five with SlimeWhale, round to a fist bump with
    // Smilex (Phase 4g), then the three of them walking in a line from the Emporium's doors
    {
      id: 'five',
      name: 'High five',
      dur: 1.6,
      time: ACTION_SKY,
      keys: [
        { at: 0, pos: [102.15, 0.62, 143.5], target: [101.7, 0.68, MATES_Z] },
        { at: 1.6, pos: [101.95, 0.58, 143.15], target: [101.71, 0.7, MATES_Z] },
      ],
    },
    {
      id: 'bump',
      name: 'Fist bump',
      dur: 1.5,
      time: ACTION_SKY,
      keys: [
        { at: 0, pos: [101.75, 0.64, 143.35], target: [101.25, 0.66, MATES_Z] },
        { at: 1.5, pos: [101.55, 0.6, 143.0], target: [101.3, 0.64, MATES_Z] },
      ],
    },
    {
      id: 'line',
      name: 'The three of them',
      dur: 3.2,
      time: ACTION_SKY,
      follow: { subject: { kind: 'prop', id: 'line' }, how: 'ride' },
      keys: [
        { at: 0, pos: [1.9, 0.32, 0.45], target: [0, 0.62, 0] },
        // (short of the square's glass drum)
        { at: 3.2, pos: [2.3, 0.42, -0.1], target: [0, 0.68, 0] },
      ],
    },
    // Pulled back and up from the hologram over the lit city, the title again, to black
    {
      id: 'finale',
      name: 'The city from the hologram',
      dur: 5.5,
      ease: 'out',
      fadeOut: 1.3,
      keys: [
        { at: 0, pos: [58, 72, 70], target: [30, 66, 30] },
        { at: 5.5, pos: [112, 96, 152], target: [30, 56, 30] },
      ],
      cards: [{ kind: 'logo', text: 'The Trenches', sub: 'degenemporium.com', from: 1.0, to: 5.0 }],
    },
  ],
});

/** How much wider a lens is on the phone cut: the tall picture's height through the wide one's (about 42° up and down
 * to about 69°, so its width is about the wide picture's middle three-fifths) */
export const PHONE_OPEN = 1.8;
const opened = (fov: number) => Math.round(((2 * Math.atan(Math.tan((fov * Math.PI) / 360) * PHONE_OPEN) * 180) / Math.PI) * 10) / 10;
/** Taking the lead on the phone cut (the owner's ask of 2026-12-22): the side-on camera lost all three out of the tall
 * picture's sides, so it's ahead of Degen looking back, SlimeWhale and Smilex dropping back past him */
const PHONE_LEAD = race('lead', 'Into the lead', 'Front', 2.4, RACE_BEATS.lead - 0.8, {
  shake: 0.02,
  keys: [
    { at: 0, pos: [3.4, 0.8, -1.0], target: [-0.6, 0.45, 0.6], fov: 52 },
    { at: 2.4, pos: [2.4, 0.6, -0.5], target: [-1.6, 0.45, 0.35], fov: 52 },
  ],
});
/** The phone cut's own cameras (their lenses as they are, not opened up), where the wide picture's lost what it's on
 * out of the tall one (the owner's asks of 2026-12-22 and 23) */
const PHONE_KEYS: Record<string, CamKey[]> = {
  // (turned to him a little more; the lens as opened up as the rest)
  way: [
    { at: 0, pos: [DOOR_X + 2.55, 1.55, DOOR_Z + 0.45], target: [DOOR_X - 0.5, 0.5, DOOR_Z - 0.45] },
    { at: WAY_T, pos: [DOOR_X + 1.3, 1.45, DOOR_Z + 0.25], target: [DOOR_X - 1.5, -0.2, DOOR_Z - 0.55] },
  ],
  // (the drone whole against the sky from under its nose, coming in on it as it's hit)
  drone: [
    { at: 0, pos: [2.7, -1.3, 1.1], target: [0, 0.05, 0], fov: 46 },
    { at: 0.85, pos: [1.9, -0.9, 0.6], target: [0, 0.05, 0], fov: 46 },
  ],
  // (from above, from behind Degen: the two of them one over the other, coming down)
  // (the two of them filling it, hands and faces)
  five: [
    { at: 0, pos: [102.0, 0.6, 143.05], target: [101.7, 0.66, MATES_Z], fov: 56 },
    { at: 1.6, pos: [101.85, 0.56, 142.85], target: [101.71, 0.68, MATES_Z], fov: 56 },
  ],
  bump: [
    { at: 0, pos: [101.6, 0.62, 143.1], target: [101.26, 0.64, MATES_Z], fov: 56 },
    { at: 1.5, pos: [101.45, 0.58, 142.9], target: [101.32, 0.63, MATES_Z], fov: 56 },
  ],
  waits: [
    { at: 0, pos: [-0.6, 2.9, 0], target: [0.35, 0, 0] },
    { at: 2.65, pos: [-1.0, 2.2, 0.25], target: [0.35, 0, 0] },
  ],
};
/** A shot as the phone cut has it */
function phoneShot(s: Shot): Shot {
  if (s.id === PHONE_LEAD.id) return PHONE_LEAD;
  if (PHONE_KEYS[s.id]) return { ...s, keys: PHONE_KEYS[s.id] };
  return { ...s, keys: s.keys.map((k) => (k.fov === undefined ? { ...k } : { ...k, fov: opened(k.fov) })) };
}
/** The trailer for phones (9:16, the owner's pick of 2026-12-21): the same shots, no bars, every lens opened up */
function phoneCut(f: Film): Film {
  return {
    ...f,
    id: `${f.id}-phone`,
    name: `${f.name} (phones)`,
    bars: false,
    fov: opened(f.fov),
    shots: f.shots.map(phoneShot),
  };
}
const PHONE = phoneCut(TRAILER);

export const FILMS: Film[] = [TRAILER, PHONE];

export const filmById = (id: string) => FILMS.find((f) => f.id === id);
