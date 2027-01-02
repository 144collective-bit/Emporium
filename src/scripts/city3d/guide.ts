/*
 * Getting started: a short chain of first steps for a new player, one at a
 * time, each pointing at where to go next (a beam of light over it, and a
 * way there from the City view). Free of the DOM and of scene code; the
 * save's counters (tycoon.ts) are what the steps are checked against.
 *
 * - The first is out of the front door (docs/spawn-plan.md): every visit starts in Degen's room at home.
 * - The steps run in order. A step is done the moment the save shows it
 *   (lifetime counters, so a player who's already done it moves straight
 *   on); it pays a small reward of Dorras and XP and the next one starts.
 * - The last step backs your save up at the Vault (the save lives in this
 *   browser only), so everyone learns early where that is.
 * - Hiding the guide only hides it (the beam and the cards); the steps still
 *   count, and it can be shown again from the Signal tower's board.
 *
 * Rewards are Dorras and XP for the city's game, nothing more.
 */
import { DOORS, GARAGE_SITE, RACK, STALL_SPOT } from './solids';
import { design } from './layout';
import { KART2_PLACE } from './kartswitch';
import { HOME_SPAWN, HOME_WAKE } from './home';
import { GUIDE_STEPS, addXp, book, count, type TycoonSave } from './tycoon';

type At = { x: number; z: number };
/** Where walking starts for a step taken from the City view: a spot to stand on, facing what it's about */
export interface GuideWalk {
  x: number;
  z: number;
  yaw: number;
}
export interface GuideStep {
  id: string;
  name: string;
  /** What to do, in a line */
  hint: string;
  /** Where the beam stands */
  at: At;
  /** The place (places.ts) a taxi takes you to for it */
  place: string;
  /** From the City view: open a building's panel, or start walking there */
  go: { open: string } | { walk: GuideWalk };
  /** Done when the save shows it */
  met(s: TycoonSave): boolean;
  reward: number;
  xp: number;
}

const door = (id: string) => DOORS.find((d) => d.id === id)!;
/** Stand at `from`, facing `to` (walk.ts's yaw: 0 faces -z) */
const facing = (from: At, to: At): GuideWalk => ({ x: from.x, z: from.z, yaw: Math.atan2(-(to.x - from.x), -(to.z - from.z)) });
const COUNTER = (([x, z]) => ({ x, z }))(design(24.7, 27.1));

export const GUIDE: GuideStep[] = [
  {
    id: 'out',
    name: 'Head out',
    hint: 'Up the steps from the den, out of your front door',
    // (the beam over the yard, outside the front door; from the City view, into the room to walk out)
    at: HOME_SPAWN,
    place: 'home',
    go: { walk: HOME_WAKE },
    met: (s) => s.counters.leftHome >= 1,
    reward: 100,
    xp: 20,
  },
  {
    id: 'stock',
    name: 'Stock your stall',
    hint: "Buy goods at the Emporium's market hall",
    at: door('emporium'),
    place: 'emporium',
    go: { open: 'emporium' },
    met: (s) => (s.ledger.totals.bought ?? 0) > 0 || s.counters.sold > 0,
    reward: 200,
    xp: 40,
  },
  {
    id: 'sell',
    name: 'Make some sales',
    hint: 'Sell 5 things at your stall',
    at: STALL_SPOT,
    place: 'market',
    go: { walk: facing(STALL_SPOT, { x: STALL_SPOT.x, z: STALL_SPOT.z - 1 }) },
    met: (s) => s.counters.sold >= 5,
    reward: 200,
    xp: 40,
  },
  {
    id: 'drive',
    name: 'Take your car out',
    hint: 'Drive 100 tiles. Your car is at the garage',
    at: GARAGE_SITE.turntable,
    place: 'garage',
    go: { walk: facing(GARAGE_SITE.door, GARAGE_SITE.turntable) },
    met: (s) => s.counters.driven >= 100,
    reward: 250,
    xp: 50,
  },
  {
    id: 'contract',
    name: 'Deliver a contract',
    hint: 'Take a contract at the Signal tower',
    at: door('signal'),
    place: 'signal',
    go: { open: 'signal' },
    met: (s) => s.counters.contracts >= 1,
    reward: 300,
    xp: 60,
  },
  {
    id: 'practice',
    name: 'Target practice',
    hint: 'Knock down 3 dummies or drones',
    at: RACK,
    place: 'plan',
    go: { walk: facing(RACK, COUNTER) },
    met: (s) => s.counters.dummies + s.counters.drones >= 3,
    reward: 250,
    xp: 50,
  },
  {
    id: 'race',
    name: 'Race at Riverside Raceway',
    hint: 'Finish a race from the clubhouse',
    at: KART2_PLACE.door,
    place: 'karts',
    go: { walk: facing({ x: KART2_PLACE.door.x, z: KART2_PLACE.door.z - 1.5 }, KART2_PLACE.door) },
    met: (s) => s.counters.kartRaces >= 1,
    reward: 400,
    xp: 80,
  },
  {
    id: 'backup',
    name: 'Back up your save',
    hint: 'Download a backup at the Vault',
    at: door('vault'),
    place: 'vault',
    go: { open: 'vault' },
    met: (s) => s.backup > 0,
    reward: 300,
    xp: 60,
  },
];

/** The step you're on, or null once the guide's done */
export const guideStep = (s: TycoonSave): GuideStep | null => GUIDE[s.guide.step] ?? null;
export const guideDone = (s: TycoonSave) => s.guide.step >= GUIDE_STEPS;
/** Where the guide's beam stands (null when it's done or hidden) */
export function guideAt(s: TycoonSave): At | null {
  const g = guideStep(s);
  return g && !s.guide.hidden ? { x: g.at.x, z: g.at.z } : null;
}
/** Closer than this (tiles) and you're at the step; further than that, and it's a taxi ride rather than a walk */
export const GUIDE_NEAR = 2.5;
export const GUIDE_TAXI = 60;
/** The way to the step from where you are, for the compass: where, its name, and the place a taxi goes to when it's far (null: done, hidden or there) */
export function guideWay(s: TycoonSave, you: At): { x: number; z: number; name: string; taxi: string | null } | null {
  const at = guideAt(s);
  if (!at) return null;
  const far = Math.hypot(at.x - you.x, at.z - you.z);
  if (far < GUIDE_NEAR) return null;
  const g = guideStep(s)!;
  return { ...at, name: g.name, taxi: far > GUIDE_TAXI ? g.place : null };
}
/** Finish every step the save already shows, in order: their rewards and XP. Returns the steps just done */
export function advanceGuide(s: TycoonSave): GuideStep[] {
  const done: GuideStep[] = [];
  for (let g = guideStep(s); g && g.met(s); g = guideStep(s)) {
    s.guide.step++;
    s.dorras += g.reward;
    book(s, 'missions', g.reward);
    count(s, 'earned', g.reward);
    addXp(s, g.xp);
    done.push(g);
  }
  return done;
}
/** Hide the guide (its beam and cards), or show it again */
export function hideGuide(s: TycoonSave, hidden: boolean) {
  s.guide.hidden = hidden;
}
