/*
 * The mission board (the Signal tower) and the badges: things to do around
 * the city for Dorras and XP. Free of the DOM and of scene code; the save's
 * counters (tycoon.ts) are the record missions and badges are checked against.
 *
 * - A mission is a target on one counter (sell 150 things, knock down 15
 *   drones, drive 300 tiles) or partners to spar with. Taking one remembers the
 *   counters as they stood, so only what you do after counts. Up to three
 *   at once; claim the reward when it's done.
 * - Badges are lifetime milestones: earned the moment a counter crosses
 *   the line, each with XP. No prizes, no real rewards: Dorras and XP only.
 */
import { levelFor } from './catalog';
import { PARTNER_IDS } from './fight-moves';
import { FIND_SETS, setProgress, type FindSetId } from './finds';
import { addXp, book, count, level, newCounters, type ActiveMission, type CounterId, type Counters, type TycoonSave } from './tycoon';

/** A target on a counter (from when it's taken), or sparring partners sparred with (each once, ever) */
export type Goal = { counter: CounterId; n: number } | { partners: number };
export interface Mission {
  id: string;
  name: string;
  blurb: string;
  /** Level needed to take it */
  level: number;
  goal: Goal;
  reward: number;
  xp: number;
}
export const MISSIONS_MAX = 3;

const counter = (counter: CounterId, n: number): Goal => ({ counter, n });
export const MISSIONS: Mission[] = [
  // Tier 1: getting started
  { id: 'first-sales', name: 'Open for business', blurb: 'Sell 20 things.', level: 1, goal: counter('sold', 20), reward: 300, xp: 60 },
  { id: 'drone-patrol', name: 'Drone patrol', blurb: 'Knock down 3 patrol drones.', level: 1, goal: counter('drones', 3), reward: 400, xp: 80 },
  { id: 'paper-run', name: 'Paper run', blurb: 'Deliver 1 contract from the Signal tower.', level: 1, goal: counter('contracts', 1), reward: 400, xp: 80 },
  { id: 'joyride', name: 'Joyride', blurb: 'Drive 300 tiles in your own car.', level: 1, goal: counter('driven', 300), reward: 300, xp: 60 },
  { id: 'sparring-partner', name: 'Sparring partner', blurb: 'Spar with a partner on the street.', level: 1, goal: counter('streetSpars', 1), reward: 400, xp: 80 },
  { id: 'one-two-three', name: 'One, two, three', blurb: 'Land a chain of three on a dummy.', level: 1, goal: counter('streetChains', 1), reward: 300, xp: 60 },
  { id: 'bare-hands', name: 'Bare hands', blurb: 'Knock down 3 dummies with your fists.', level: 1, goal: counter('fistDowns', 3), reward: 400, xp: 80 },
  { id: 'first-lap', name: 'First lap', blurb: 'Finish a race at the kart park.', level: 1, goal: counter('kartRaces', 1), reward: 500, xp: 100 },
  { id: 'tee-off', name: 'Tee off', blurb: 'Finish a hole at Knob Hill.', level: 1, goal: counter('golfHoles', 1), reward: 300, xp: 60 },
  // Tier 2
  { id: 'shopkeeper', name: 'Shopkeeper', blurb: 'Sell 150 things.', level: 3, goal: counter('sold', 150), reward: 900, xp: 150 },
  { id: 'courier-king', name: 'Courier king', blurb: 'Deliver 5 contracts.', level: 3, goal: counter('contracts', 5), reward: 1200, xp: 180 },
  { id: 'drone-hunter', name: 'Drone hunter', blurb: 'Knock down 15 drones.', level: 3, goal: counter('drones', 15), reward: 1000, xp: 150 },
  { id: 'heavy-hands', name: 'Heavy hands', blurb: 'Knock down 20 dummies by hand.', level: 3, goal: counter('fistDowns', 20), reward: 1100, xp: 160 },
  { id: 'round-the-city', name: 'Round the city', blurb: 'Spar with every sparring partner.', level: 3, goal: { partners: PARTNER_IDS.length }, reward: 1500, xp: 200 },
  { id: 'dummy-run', name: 'Dummy run', blurb: 'Knock down 25 dummies.', level: 3, goal: counter('dummies', 25), reward: 800, xp: 120 },
  { id: 'landlord', name: 'Landlord', blurb: 'Buy 2 units, lots or shops.', level: 3, goal: counter('land', 2), reward: 800, xp: 100 },
  { id: 'podium', name: 'Podium', blurb: 'Finish a kart race in the top three.', level: 3, goal: counter('podiums', 1), reward: 1200, xp: 160 },
  { id: 'clean-sheet', name: 'Clean sheet', blurb: 'Drive 5 clean laps at the kart park.', level: 3, goal: counter('cleanLaps', 5), reward: 900, xp: 140 },
  { id: 'birdie', name: 'Birdie', blurb: 'Make a birdie at Knob Hill.', level: 3, goal: counter('birdies', 1), reward: 900, xp: 140 },
  { id: 'nine-holes', name: 'Nine holes', blurb: 'Finish a round of nine at Knob Hill.', level: 3, goal: counter('golfRounds', 1), reward: 1200, xp: 160 },
  // Tier 3
  { id: 'in-training', name: 'Tycoon in training', blurb: 'Take 25,000 Dorras.', level: 5, goal: counter('earned', 25000), reward: 2000, xp: 250 },
  { id: 'tuner', name: 'Tuner', blurb: 'Buy 3 upgrades.', level: 5, goal: counter('upgrades', 3), reward: 1200, xp: 150 },
  { id: 'retail-chain', name: 'Retail chain', blurb: 'Sell 600 things.', level: 5, goal: counter('sold', 600), reward: 2500, xp: 300 },
  { id: 'kart-winner', name: 'Chequered flag', blurb: 'Win a kart race.', level: 5, goal: counter('kartWins', 1), reward: 2500, xp: 300 },
  { id: 'first-bout', name: 'First bout', blurb: 'Fight a bout at the Fight Club.', level: 5, goal: counter('bouts', 1), reward: 1500, xp: 200 },
  { id: 'combo-artist', name: 'Combo artist', blurb: 'Land 3 chains of three in the ring.', level: 5, goal: counter('chains', 3), reward: 1500, xp: 200 },
  // Tier 4
  { id: 'fleet', name: 'Fleet', blurb: 'Buy 3 things at the shops.', level: 8, goal: counter('bought', 3), reward: 3000, xp: 300 },
  { id: 'haulage', name: 'Haulage', blurb: 'Deliver 20 contracts.', level: 8, goal: counter('contracts', 20), reward: 6000, xp: 600 },
  { id: 'road-trip', name: 'Road trip', blurb: 'Drive 3,000 tiles.', level: 8, goal: counter('driven', 3000), reward: 3000, xp: 300 },
  { id: 'kart-hat-trick', name: 'Hat-trick', blurb: 'Win 3 kart races.', level: 8, goal: counter('kartWins', 3), reward: 5000, xp: 500 },
  { id: 'contender', name: 'Contender', blurb: 'Win 3 bouts at the Fight Club.', level: 8, goal: counter('fightWins', 3), reward: 4000, xp: 400 },
  // Tier 5
  { id: 'magnate', name: 'Magnate', blurb: 'Take 250,000 Dorras.', level: 12, goal: counter('earned', 250000), reward: 15000, xp: 1500 },
  { id: 'kart-champion', name: 'Kart champion', blurb: 'Win 10 kart races.', level: 12, goal: counter('kartWins', 10), reward: 12000, xp: 1200 },
  { id: 'knockout-artist', name: 'Knockout artist', blurb: 'Knock out 5 opponents.', level: 12, goal: counter('kos', 5), reward: 8000, xp: 800 },
  // Tier 6
  { id: 'empire', name: 'Empire', blurb: 'Take 1,000,000 Dorras.', level: 18, goal: counter('earned', 1000000), reward: 50000, xp: 5000 },
  { id: 'master-tuner', name: 'Master tuner', blurb: 'Buy 24 upgrades.', level: 18, goal: counter('upgrades', 24), reward: 20000, xp: 2000 },
  { id: 'champion', name: 'Champion', blurb: 'Win 15 bouts at the Fight Club.', level: 18, goal: counter('fightWins', 15), reward: 20000, xp: 2000 },
];
export const mission = (id: string) => MISSIONS.find((m) => m.id === id) ?? null;

export type MissionState = 'done' | 'active' | 'open' | 'locked';
export function missionState(s: TycoonSave, id: string): MissionState {
  const m = mission(id);
  if (!m) return 'locked';
  if (s.missions.done.includes(id)) return 'done';
  if (s.missions.active.some((a) => a.id === id)) return 'active';
  return level(s) >= m.level ? 'open' : 'locked';
}
/** The missions you've taken on (unknown ids dropped) */
export const activeMissions = (s: TycoonSave) => s.missions.active.filter((a) => mission(a.id));
/** How far along an active mission is: what's done, what it needs (0..1 when it's a yes-or-no goal) */
export function missionProgress(s: TycoonSave, a: ActiveMission): { done: number; need: number; complete: boolean } {
  const m = mission(a.id);
  if (!m) return { done: 0, need: 1, complete: false };
  const g = m.goal;
  if ('counter' in g) {
    const done = Math.max(0, (s.counters[g.counter] ?? 0) - (a.from[g.counter] ?? 0));
    return { done: Math.min(done, g.n), need: g.n, complete: done >= g.n };
  }
  const n = Object.values(s.fight.partners).filter((p) => p && p.spars > 0).length;
  return { done: Math.min(n, g.partners), need: g.partners, complete: n >= g.partners };
}
export type MissionResult = { ok: true; reward: number; xp: number; levels: number } | { ok: false; why: 'level' | 'max' | 'owned' | 'place' | 'progress' };
export function acceptMission(s: TycoonSave, id: string, now: number): MissionResult {
  const m = mission(id);
  if (!m) return { ok: false, why: 'place' };
  const st = missionState(s, id);
  if (st === 'done' || st === 'active') return { ok: false, why: 'owned' };
  if (st === 'locked') return { ok: false, why: 'level' };
  if (activeMissions(s).length >= MISSIONS_MAX) return { ok: false, why: 'max' };
  s.missions.active.push({ id, from: { ...newCounters(), ...s.counters }, at: now });
  return { ok: true, reward: 0, xp: 0, levels: 0 };
}
export function abandonMission(s: TycoonSave, id: string) {
  const had = s.missions.active.some((a) => a.id === id);
  s.missions.active = s.missions.active.filter((a) => a.id !== id);
  return had;
}
/** Claim a finished mission: the reward and its XP */
export function claimMission(s: TycoonSave, id: string): MissionResult {
  const a = s.missions.active.find((x) => x.id === id);
  const m = mission(id);
  if (!a || !m) return { ok: false, why: 'place' };
  if (!missionProgress(s, a).complete) return { ok: false, why: 'progress' };
  s.missions.active = s.missions.active.filter((x) => x !== a);
  s.missions.done.push(id);
  s.dorras += m.reward;
  book(s, 'missions', m.reward);
  count(s, 'earned', m.reward);
  count(s, 'missions', 1);
  const levels = addXp(s, m.xp);
  return { ok: true, reward: m.reward, xp: m.xp, levels };
}
/** Active missions that are ready to claim */
export const claimable = (s: TycoonSave) => activeMissions(s).filter((a) => missionProgress(s, a).complete);

/* ---------- Badges ---------- */

export interface Badge {
  id: string;
  name: string;
  blurb: string;
  xp: number;
  /** A counter threshold, a level, or a set of finds full (finds.ts, the inventory plan's Phase 7) */
  on: { counter: CounterId; n: number } | { level: number } | { set: FindSetId };
}
const b = (id: string, name: string, blurb: string, counterId: CounterId, n: number, xp: number): Badge => ({ id, name, blurb, xp, on: { counter: counterId, n } });
export const BADGES: Badge[] = [
  b('seller-100', 'Trader', 'Sold 100 things.', 'sold', 100, 100),
  b('seller-1k', 'Merchant', 'Sold 1,000 things.', 'sold', 1000, 400),
  b('seller-10k', 'Market maker', 'Sold 10,000 things.', 'sold', 10000, 2000),
  b('earned-10k', 'First ten thousand', 'Took 10,000 Dorras.', 'earned', 10000, 150),
  b('earned-100k', 'Six figures', 'Took 100,000 Dorras.', 'earned', 100000, 800),
  b('earned-1m', 'Millionaire', 'Took 1,000,000 Dorras.', 'earned', 1000000, 4000),
  b('contracts-10', 'Reliable', 'Delivered 10 contracts.', 'contracts', 10, 200),
  b('contracts-100', 'Logistics', 'Delivered 100 contracts.', 'contracts', 100, 1500),
  b('drones-10', 'Buzz off', 'Knocked down 10 drones.', 'drones', 10, 100),
  b('drones-100', 'Air defence', 'Knocked down 100 drones.', 'drones', 100, 800),
  b('dummies-50', 'Range day', 'Knocked down 50 dummies.', 'dummies', 50, 150),
  b('fists-25', 'Bare knuckles', 'Knocked down 25 dummies by hand.', 'fistDowns', 25, 300),
  b('partners-all', 'Street Fighter', 'Beat every sparring partner.', 'partnersBeaten', PARTNER_IDS.length, 600),
  b('karts-1', 'Karter', 'Finished a kart race.', 'kartRaces', 1, 100),
  b('karts-25', 'Track regular', 'Finished 25 kart races.', 'kartRaces', 25, 800),
  b('podiums-10', 'Podium regular', 'Ten podiums at the kart park.', 'podiums', 10, 500),
  b('kart-wins-25', 'Kart king', 'Won 25 kart races.', 'kartWins', 25, 2500),
  b('overtakes-50', 'Overtaker', 'Passed 50 karts at the kart park.', 'overtakes', 50, 400),
  b('golf-18', 'Golfer', 'Finished 18 holes of golf.', 'golfHoles', 18, 200),
  b('birdies-10', 'Birdie hunter', 'Made 10 birdies.', 'birdies', 10, 500),
  b('ace-1', 'Hole in one', 'Holed a tee shot.', 'aces', 1, 1000),
  b('under-par', 'Under par', 'Went round in under par.', 'underPar', 1, 800),
  b('driven-1k', 'Round the block', 'Drove 1,000 tiles.', 'driven', 1000, 100),
  b('driven-10k', 'High mileage', 'Drove 10,000 tiles.', 'driven', 10000, 800),
  b('land-3', 'Landowner', 'Bought 3 units, lots or shops.', 'land', 3, 200),
  b('land-10', 'Developer', 'Bought 10 units, lots or shops.', 'land', 10, 1200),
  b('upgrades-10', 'Modder', 'Bought 10 upgrades.', 'upgrades', 10, 300),
  b('missions-10', 'Go-getter', 'Finished 10 missions.', 'missions', 10, 400),
  b('bouts-10', 'Prize fighter', 'Fought 10 bouts.', 'bouts', 10, 300),
  b('kos-25', 'Knockout king', 'Knocked out 25 opponents.', 'kos', 25, 1500),
  { id: 'level-5', name: 'Level 5', blurb: 'Reached level 5.', xp: 0, on: { level: 5 } },
  { id: 'level-10', name: 'Level 10', blurb: 'Reached level 10.', xp: 0, on: { level: 10 } },
  { id: 'level-20', name: 'Level 20', blurb: 'Reached level 20.', xp: 0, on: { level: 20 } },
  { id: 'level-30', name: 'Level 30', blurb: 'Reached level 30.', xp: 0, on: { level: 30 } },
  // A badge for each set of finds full (finds.ts)
  ...FIND_SETS.map((f): Badge => ({ id: `finds-${f.id}`, name: f.badge, blurb: `Found every ${f.one.toLowerCase()} in ${f.area}.`, xp: f.xp, on: { set: f.id } })),
];
export const badge = (id: string) => BADGES.find((x) => x.id === id) ?? null;
export const hasBadge = (s: TycoonSave, id: string) => s.badges.includes(id);
export const badgeMet = (s: TycoonSave, x: Badge) =>
  'level' in x.on ? levelFor(s.xp) >= x.on.level : 'set' in x.on ? setProgress(s, x.on.set).full : (s.counters[x.on.counter] ?? 0) >= x.on.n;
/** Award every badge whose line was just crossed; returns the new ones */
export function checkBadges(s: TycoonSave) {
  const fresh: Badge[] = [];
  for (const x of BADGES) {
    if (hasBadge(s, x.id) || !badgeMet(s, x)) continue;
    s.badges.push(x.id);
    addXp(s, x.xp);
    fresh.push(x);
  }
  return fresh;
}
/** The counters a mission or badge watches, for the board's copy */
export const COUNTER_NAMES: Record<CounterId, string> = {
  sold: 'things sold',
  earned: 'Dorras taken',
  contracts: 'contracts delivered',
  dummies: 'dummies down',
  drones: 'drones down',
  fistDowns: 'dummies down by hand',
  driven: 'tiles driven',
  bought: 'things bought',
  land: 'land bought',
  built: 'buildings built',
  upgrades: 'upgrades',
  missions: 'missions done',
  kartRaces: 'kart races finished',
  podiums: 'kart podiums',
  kartWins: 'kart races won',
  cleanLaps: 'clean laps',
  overtakes: 'karts passed',
  bouts: 'bouts fought',
  fightWins: 'bouts won',
  kos: 'knock-outs',
  chains: 'chains of three',
  streetSpars: 'street spars',
  partnersBeaten: 'sparring partners beaten',
  streetChains: 'chains of three on a dummy',
  leftHome: 'times out of the house',
  golfHoles: 'holes of golf finished',
  birdies: 'birdies',
  eagles: 'eagles',
  aces: 'holes in one',
  golfRounds: 'rounds of golf finished',
  underPar: 'rounds under par',
};
export type { Counters };
