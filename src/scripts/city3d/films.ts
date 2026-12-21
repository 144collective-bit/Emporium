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
 * All copy is draft until the owner says otherwise: made-up names only,
 * never the token, a price or a number on a card.
 */
import type { CamKey, Film, Shot } from './film';
import { ringFraming } from './filmfight';
import { MONO_PERIOD } from './monorail';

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

/**
 * The fight (Phase 5's demo, the owner's picks of 2026-12-21: in the trailer, Degen beating The Mayor, about 30 s): his
 * corner from 44 s into the trailer, the bell two seconds on. Kickboxer seed 640534 (filmfight.ts `fightRun()`): the
 * Mayor staggers him early and parries him twice; he comes back, staggers him and puts him down, the Mayor gets up and
 * Degen finishes it. In the trailer's seconds (with the slow motion): the bell at 46, Degen staggered 47.7, parried
 * 50.7 and 51.5, the Mayor staggered 53.0 and down 54.6, up 59.1, the K.O. 62.2.
 */
const FIGHT_AT = 44;
/** A shot on one of the ring's cameras (filmfight.ts `RING_FRAMES`), with its move over the shot */
function ring(id: string, name: string, cam: string, dur: number, more: Partial<Shot> = {}): Shot {
  const fr = ringFraming(cam);
  const keys: CamKey[] = [{ at: 0, pos: [...fr.pos], target: [...fr.target] }];
  if (fr.to) keys.push({ at: dur, pos: [...fr.to.pos], target: [...fr.to.target] });
  return { id, name, dur, follow: { subject: { kind: 'fight', who: fr.who }, how: fr.how }, keys, ...more };
}

const TRAILER: Film = {
  id: 'trailer',
  name: 'The Trenches: the trailer',
  night: true,
  bars: true,
  fov: 42,
  clock: DAY,
  fight: { foe: 'hard', seed: 640534, at: FIGHT_AT, style: 'kickboxer', crowd: true },
  shots: [
    // Out of the dark, high over the river, drifting in on downtown and the Emporium: the title
    {
      id: 'open',
      name: 'Over the river',
      dur: 6,
      fadeIn: 1.4,
      keys: [
        { at: 0, pos: [236, 46, 101], target: [30, 40, 38] },
        { at: 6, pos: [156, 34, 101], target: [30, 38, 34] },
      ],
      cards: [{ kind: 'logo', from: 1.2, to: 5.6 }],
    },
    // Down on the water, skimming west under Harbour Bridge
    {
      id: 'river',
      name: 'Under Harbour Bridge',
      dur: 4.5,
      shake: 0.04,
      keys: [
        { at: 0, pos: [128, 3.4, 104], target: [68, 4.2, 101] },
        { at: 4.5, pos: [28, 3.8, 100], target: [-32, 5.5, 96] },
      ],
      cards: [{ kind: 'title', text: 'Sector 7', sub: 'Never sleeps', from: 1.2, to: 4.3, place: 'low' }],
    },
    // At the Emporium's foot, then up its main tower to the hologram
    {
      id: 'tower',
      name: 'Up the Emporium',
      dur: 5,
      ease: 'inOut',
      shake: 0.03,
      keys: [
        { at: 0, pos: [40, 2.6, 66], target: [30, 26, 30], fov: 50 },
        { at: 2.5, pos: [44, 30, 64], target: [30, 44, 30] },
        { at: 5, pos: [46, 74, 60], target: [30, 68, 30], fov: 40 },
      ],
      cards: [{ kind: 'line', text: 'Run the city', from: 2.6, to: 4.9, place: 'low' }],
    },
    // Down the Neon Mile's strip, its resorts lit either side
    {
      id: 'neon',
      name: 'The Neon Mile',
      dur: 4.5,
      shake: 0.03,
      keys: [
        { at: 0, pos: [126, 11, 31], target: [170, 7, 31] },
        { at: 4.5, pos: [236, 8, 31], target: [280, 6, 31] },
      ],
      cards: [{ kind: 'line', text: 'Play it all', from: 1.0, to: 4.2, place: 'low' }],
    },
    // On the move (Phase 2): low behind a car of the traffic on the raised highway's south side, the skyline to the north
    {
      id: 'highway',
      name: 'Down the raised highway',
      dur: 5,
      shake: 0.05,
      follow: { subject: { kind: 'car', near: [60, 320], deck: true }, how: 'ride' },
      keys: [
        { at: 0, pos: [-10, 3.4, 0.6], target: [18, 0.6, 0] },
        { at: 5, pos: [-5.5, 1.3, 1.4], target: [14, 1.0, 0], fov: 50 },
      ],
      cards: [{ kind: 'line', text: 'Hit the road', from: 1.4, to: 4.6, place: 'low' }],
    },
    // Jet A's take-off roll from beside the runway, panning with it as it goes past and lifts
    {
      id: 'takeoff',
      name: 'Jet A takes off',
      dur: 4.5,
      clock: TAKEOFF,
      shake: 0.04,
      follow: { subject: { kind: 'flight', id: 'jet-a' }, how: 'aim' },
      keys: [
        { at: 0, pos: [236, 2.8, 466], target: [4, 2, 0], fov: 44 },
        { at: 4.5, pos: [258, 3.4, 463], target: [8, 3, 0], fov: 52 },
      ],
      cards: [{ kind: 'line', text: 'Take off', from: 1.6, to: 4.3, place: 'low' }],
    },
    // Riding with it as it climbs away from the airport
    {
      id: 'climb',
      name: 'With jet A, climbing',
      dur: 4,
      clock: TAKEOFF + 6,
      shake: 0.06,
      follow: { subject: { kind: 'flight', id: 'jet-a' }, how: 'ride' },
      keys: [
        { at: 0, pos: [-34, 7, 20], target: [16, 1, 0] },
        { at: 4, pos: [-20, 3, 14], target: [14, 1, 0] },
      ],
    },
    // Alongside the monorail out of Downtown Link towards the Neon Mile, on its river side
    {
      id: 'mono',
      name: 'The monorail',
      dur: 4.5,
      clock: MONO_OUT,
      shake: 0.03,
      follow: { subject: { kind: 'mono' }, how: 'ride' },
      keys: [
        { at: 0, pos: [-7, 1.6, 7.5], target: [2, 1, 0] },
        { at: 4.5, pos: [3, 1.2, 6.5], target: [3, 1, 0] },
      ],
    },
    // Low on the water behind a boat of the river's traffic
    {
      id: 'boat',
      name: 'Down the river',
      dur: 4,
      shake: 0.05,
      follow: { subject: { kind: 'boat', near: [-60, 100] }, how: 'ride' },
      keys: [
        { at: 0, pos: [-10, 2.6, 1.8], target: [12, 0.6, 0] },
        { at: 4, pos: [-6, 1.2, 2.6], target: [10, 0.8, 0] },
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
    // The bell, the two of them and the crowd round the ropes
    ring('bell', 'The bell', 'Wide', 1.5),
    // Over the Mayor's shoulder: he lands first and staggers Degen
    ring('first', 'The Mayor lands first', 'Reverse', 2.3, { shake: 0.02 }),
    // Over Degen's shoulder, the Mayor parrying him twice
    ring('parried', 'Parried', 'Shoulder', 2.6, { shake: 0.02 }),
    // Degen's face as he lands one back
    ring('back', 'Degen hits back', 'Close', 1.7),
    // Back and up over the ring, the Mayor going down in slow motion
    ring('down', 'The Mayor down', 'Wide', 2.7),
    // From above, the Mayor on the canvas and Degen waiting
    ring('waits', 'Degen waits', 'Above', 2.4),
    // Round the ring as the Mayor gets up and they go again
    ring('again', 'Up again', 'Dolly', 2.6),
    // Over Degen's shoulder, the knock-out in slow motion
    ring('ko', 'The knock-out', 'Shoulder', 2.6, { shake: 0.02 }),
    // Degen's face, it won
    ring('won', 'Degen stands', 'Close', 1.6),
    // From high in the shed's corner, the Mayor on the canvas and the crowd on its feet
    ring('win', 'Degen wins', 'Corner', 3.7),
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
};

export const FILMS: Film[] = [TRAILER];

export const filmById = (id: string) => FILMS.find((f) => f.id === id);
