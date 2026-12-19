/*
 * The films themselves (docs/film-plan.md; DOM-free, tested in
 * tests/film.test.ts): the trailer, built a part a phase. Phase 1 is its
 * opening, Sector 7 by night, the camera alone (no actors yet). World
 * numbers, as in the review views (blendviews.ts): the Emporium's main
 * tower stands at (30, 29.85), its hologram up to about 75; the river runs
 * along z 71-131 with Harbour Bridge across it at x 69; the Neon Mile's
 * strip along z 31 from x 130 to 245.
 *
 * All copy is draft until the owner says otherwise: made-up names only,
 * never the token, a price or a number on a card.
 */
import type { Film } from './film';

const TRAILER: Film = {
  id: 'trailer',
  name: 'The Trenches: the trailer',
  night: true,
  bars: true,
  fov: 42,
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
