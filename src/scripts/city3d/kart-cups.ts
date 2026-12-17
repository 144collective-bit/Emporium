/**
 * The kart park's cups (kart-sim.ts runs them): which way round, how many laps and in what conditions each
 * race of a series is, how fast the rivals go and what the places pay. On their own so the boot (the save, the
 * walk's hut prompt, the City-view panel's records) reads them without the race's rules, which load with the
 * race (docs/tailoring-plan.md Phase 0).
 */
import type { ClassId } from './catalog';
import type { Cond, RaceCourseId } from './kartcircuit';
import { FREE_PLAY } from './freeplay';

export type CupId = 'rookie' | 'pro' | 'neon';
/** One race of a cup: which way round, how many laps, in what conditions */
export interface CupRace {
  course: RaceCourseId;
  laps: number;
  cond: Cond;
}
export interface Cup {
  id: CupId;
  name: string;
  blurb: string;
  /** Level needed to enter */
  level: number;
  /** The engine class it runs at, and the four races of its series */
  cls: ClassId;
  races: CupRace[];
  /** How fast the rivals go (a share of a fully tuned kart's pace) and how hard they race */
  ai: number;
  skill: number;
  /** What each place pays (Dorras), first to last */
  prizes: number[];
}
const R = (course: RaceCourseId, laps: number, cond: Cond = 'day'): CupRace => ({ course, laps, cond });
export const CUPS: Record<CupId, Cup> = {
  rookie: {
    id: 'rookie',
    name: 'Rookie Cup',
    blurb: 'Easy rivals at Street pace',
    level: 1,
    cls: 'street',
    races: [R('riverside', 1), R('riverside-reverse', 1), R('riverside', 1, 'night'), R('riverside-reverse', 2)],
    ai: 0.8,
    skill: 0.5,
    prizes: [1500, 900, 600, 400, 300, 200, 150, 100],
  },
  pro: {
    id: 'pro',
    name: 'Pro Cup',
    blurb: 'Sport pace, a wet and a night race',
    level: 4,
    cls: 'sport',
    races: [R('riverside-reverse', 2), R('riverside', 2, 'rain'), R('riverside-reverse', 2, 'night'), R('riverside', 2)],
    ai: 0.92,
    skill: 0.8,
    prizes: [4000, 2400, 1500, 1000, 700, 500, 350, 250],
  },
  neon: {
    id: 'neon',
    name: 'Neon Cup',
    blurb: 'Neon pace, flat out, a longer finale',
    level: 9,
    cls: 'neon',
    races: [R('riverside', 2, 'night'), R('riverside-reverse', 2, 'rain'), R('riverside', 2, 'rain'), R('riverside-reverse', 3, 'night')],
    ai: 1.0,
    skill: 1,
    prizes: [10000, 6000, 3800, 2500, 1800, 1200, 900, 600],
  },
};
// (free play, freeplay.ts: every cup open)
if (FREE_PLAY) for (const c of Object.values(CUPS)) c.level = 1;
export const CUP_IDS = Object.keys(CUPS) as CupId[];
export const cup = (id: string) => CUPS[id as CupId] ?? null;

