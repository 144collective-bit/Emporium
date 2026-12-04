/*
 * The Emporium's arcade (docs/emporium-plan.md Phase 5, the owner's calls, 2026-12-02: all four cabinets, the camera
 * onto the screen then the game full screen, XP only for now). DOM-free (on `DOM_FREE`), the arcade's chunk's, tested
 * in tests/arcade.test.ts. What every cabinet's game is to the frame (`ArcadeRules`: a field of pixels, a seeded start,
 * a fixed step from the keys, its score, when it's over), the cabinets (`CABINETS`), and a run finished on the arcade
 * card (tycoon.ts `TycoonSave.arcade`, reached through the game's `GameDeps`): counted, its best kept, its XP
 * (`ARCADE_XP`, the day's capped, `ARCADE_XP_DAY`). No Dorras yet; no prizes, ever; nothing on a sign but made-up words.
 *
 * Each game's rules are its own DOM-free file (arcade-breaker.ts, arcade-runner.ts, arcade-stack.ts, arcade-dash.ts),
 * its drawing another (arcade-<id>-view.ts); arcade-ui.ts runs them.
 */
import { addXp, dayKey, type ArcadeId, type TycoonSave } from './tycoon';
import { BADGE_TIERS, PIN_TIERS, PLUSHIE_LOOKS } from './hometrophies';

export type { ArcadeId };

/** What the player's pressing this step: held directions and the button, and the button's press this step (its edge) */
export interface ArcadeInput {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  /** The button held (Space, Enter, the pad's A, the touch button) */
  action: boolean;
  /** The button pressed since the last step */
  pressed: boolean;
}
export const NO_INPUT: ArcadeInput = { left: false, right: false, up: false, down: false, action: false, pressed: false };

/** A cabinet's game's rules: DOM-free, its randomness from `seed` only, stepped `STEP` at a time */
export interface ArcadeRules<S> {
  /** Its field, in pixels (drawn scaled up, crisp) */
  w: number;
  h: number;
  create(seed: number): S;
  step(s: S, input: ArcadeInput, dt: number): void;
  score(s: S): number;
  over(s: S): boolean;
}
/**
 * The chip sounds a game's state may ask for (Phase 10's retro cabinets and skill alley): a state with `ev: ChipEv[]`
 * empties it at the start of each step and pushes what happened in it; arcade-ui.ts plays each as a short square-wave
 * blip (sound.ts `chip*`), when the visitor has sound on
 */
export type ChipEv = 'blip' | 'hit' | 'score' | 'lose' | 'power';
/** The fixed step every game runs at */
export const STEP = 1 / 60;

/** A pseudo-random sequence from a seed (mulberry32): each game's only randomness */
export function arcadeRng(seed: number): () => number {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The cabinets, in the hall's order: each one's name (its marquee, its card), a line of how it plays, its colours,
 * the score over which a run pays XP (`mark`), and how its controls read (keys and touch)
 */
export const CABINETS: { id: ArcadeId; name: string; line: string; colours: [string, string]; mark: number; controls: string }[] = [
  { id: 'breaker', name: 'Pulse Breaker', line: 'Bricks, a ball and power-ups', colours: ['#00eaff', '#ff3ea5'], mark: 3000, controls: 'Move the paddle · Button: launch' },
  { id: 'runner', name: 'Neon Runner', line: "Run and jump across Sector 7's roofs", colours: ['#ff3ea5', '#ffd36a'], mark: 1500, controls: 'Button or up: jump (hold: higher)' },
  { id: 'stack', name: 'Sky Stack', line: 'Stack the tower floor by floor', colours: ['#7cf4a0', '#00eaff'], mark: 15, controls: 'Button: drop the floor' },
  { id: 'dash', name: 'Trench Dash', line: 'Dodge the traffic, grab the coins', colours: ['#ffd36a', '#9a7cff'], mark: 2000, controls: 'Left and right: change lanes' },
];
/** The mezzanine's floor games (Phase 6): air hockey and the dance floor full screen as the cabinets are (`ArcadeRules`),
 * the claw machine in 3D at the machine; each its name, line, colours, mark and controls */
export const FLOOR_GAMES: { id: ArcadeId; name: string; line: string; colours: [string, string]; mark: number; controls: string }[] = [
  { id: 'hockey', name: 'Air Hockey', line: 'First to seven against the machine', colours: ['#00eaff', '#ffd36a'], mark: 7, controls: 'Arrows or keys: move your mallet' },
  { id: 'dance', name: 'Dance Floor', line: 'Hit the steps on the beat', colours: ['#ff3ea5', '#9a7cff'], mark: 20000, controls: 'Arrows: the steps as they reach the line' },
  { id: 'claw', name: 'Claw Machine', line: 'Grab a plushie for home', colours: ['#7cf4a0', '#ff3ea5'], mark: 1, controls: 'Move the claw · Button: drop' },
];
/** The west tower's pool hall and darts lounge (Phase 8, the owner's calls, 2026-12-03: in 3D at the table and the oche) */
export const TABLE_GAMES: { id: ArcadeId; name: string; line: string; colours: [string, string]; mark: number; controls: string }[] = [
  { id: 'pool8', name: '8-Ball', line: 'Solids or stripes, then the black, against the house', colours: ['#ffd36a', '#00eaff'], mark: 10000, controls: 'Left and right: aim · Up and down: spin · Hold the button: power' },
  { id: 'pool9', name: '9-Ball', line: 'Lowest ball first; pot the 9 to win', colours: ['#ff9a3c', '#9a7cff'], mark: 10000, controls: 'Left and right: aim · Up and down: spin · Hold the button: power' },
  { id: 'darts', name: '501', line: 'Count down from 501 against the house; finish on a double', colours: ['#ff3ea5', '#7cf4a0'], mark: 10000, controls: 'Arrows: steer the sight · Button: throw' },
  { id: 'clock', name: 'Round the Clock', line: '1 to 20, then the bull, against the clock', colours: ['#7cf4a0', '#ffd36a'], mark: 6000, controls: 'Arrows: steer the sight · Button: throw' },
];
/** The main tower's laser tag arena (Phase 9, the owner's calls, 2026-12-03: on foot in walk mode, drones that dodge and hide) */
export const WALK_GAMES: { id: ArcadeId; name: string; line: string; colours: [string, string]; mark: number; controls: string }[] = [
  { id: 'tag', name: 'Laser Tag', line: 'Tag the drones on three levels before the clock runs out', colours: ['#00eaff', '#ff2bd6'], mark: 2500, controls: 'Move as you walk · Aim with the camera · Fire: tag' },
];
type GameCard = { id: ArcadeId; name: string; line: string; colours: [string, string]; mark: number; controls: string; plaque?: string };
/** The main tower's lanes (Phase 10, the owner's calls, 2026-12-03: behind the ball as pool is, ten frames against the house) */
export const LANE_GAMES: GameCard[] = [
  { id: 'bowl', name: 'Ten-Pin', line: "Ten frames against the house's bowler", colours: ['#ff3ea5', '#ffd36a'], mark: 120, controls: 'Left and right: line up · Hold the button: power · Left and right as you hold: spin' },
];
/** The west tower's skill alley (Phase 10: all four), each full screen at its machine as air hockey is */
export const ALLEY_GAMES: GameCard[] = [
  { id: 'hoops', name: 'Hoop Shot', line: 'Sink all you can before the buzzer', colours: ['#ff9a3c', '#00eaff'], mark: 35, controls: 'Left and right: aim · Hold the button: power' },
  { id: 'roll', name: 'Ring Roll', line: 'Roll nine balls up into the rings', colours: ['#7cf4a0', '#ff3ea5'], mark: 250, controls: 'Left and right: aim · Hold the button: power' },
  { id: 'react', name: 'Flash Wall', line: 'Hit each light before it fades', colours: ['#ffd36a', '#ff2bd6'], mark: 35, controls: 'Arrows: move · Button: hit' },
  { id: 'bell', name: 'Bell Ringer', line: 'Five swings: time each one to ring the bell', colours: ['#ff3ea5', '#00eaff'], mark: 300, controls: 'Button: swing as the meter peaks' },
];
/** The west tower's retro museum (Phase 10: six new games in an 8-bit look, on cabinets from the arcade's made-up past) */
export const RETRO_GAMES: GameCard[] = [
  { id: 'lander', name: 'Moon Hop', line: 'Set the hopper down soft on the pads', colours: ['#c8f7ff', '#ffd36a'], mark: 1200, controls: 'Left and right: turn · Button: thrust', plaque: "The arcade's first cabinet, built in a garage behind the Night Market by a radio repairman who wanted to land on the moon without leaving his stool." },
  { id: 'vault', name: 'Vault Run', line: 'Grab the coins; dodge the patrol bots', colours: ['#ffd36a', '#7cf4a0'], mark: 2000, controls: 'Arrows: move', plaque: "Made the summer the Vault opened downtown: its makers swore the patrol bots were drawn from the real ones, and the guards never said otherwise." },
  { id: 'raid', name: 'Star Lanes', line: 'Hold the lanes against the raiders', colours: ['#00eaff', '#ff3ea5'], mark: 3000, controls: 'Left and right: move · Button: fire', plaque: "Two brothers from the Docks wired it from spare crane parts. The cabinet's glow was so bright the arcade put it by the door to bring people in." },
  { id: 'volley', name: 'Volley', line: 'First to seven against the machine', colours: ['#ffffff', '#00eaff'], mark: 6000, controls: 'Up and down: move', plaque: "The quietest cabinet on the floor and the busiest. Whole leagues ran on it in the back room, settled with a handshake and a round of juice." },
  { id: 'worm', name: 'Neon Worm', line: 'Eat, grow, and never bite yourself', colours: ['#7cf4a0', '#ff2bd6'], mark: 300, controls: 'Arrows: turn', plaque: "Born on a shop's till screen on Trench Avenue, played on the counter between customers until the owner gave it a cabinet of its own." },
  { id: 'rotor', name: 'Rotor Run', line: 'Hold to climb; thread the cave', colours: ['#ff9a3c', '#9a7cff'], mark: 1500, controls: 'Hold the button: climb', plaque: "Its maker flew traffic helicopters over the ring road and built it on his days off: one button, because he said you only ever need one." },
];
/** The main tower's hologram mini golf (Phase 11: eighteen holes over T11-13, golf's swing) */
export const MINI_GAMES: GameCard[] = [
  { id: 'mini', name: 'Holo Links', line: 'Eighteen holes of hologram mini golf', colours: ['#7cf4a0', '#00eaff'], mark: 4500, controls: 'Left and right: aim · Button three times: swing, power, accuracy · Or pull back' },
];
/** The main tower's drone hangar (Phase 12: out of the doors on T17 and through the rings round the three towers) */
export const DRONE_GAMES: GameCard[] = [
  { id: 'drone', name: 'Ring Run', line: 'Fly out of the hangar and through every ring', colours: ['#00eaff', '#ff2bd6'], mark: 5000, controls: 'Left and right: turn · Up and down: ahead and back · Shift or Space: climb · C or Q: sink' },
];
/** The main tower's free-run course (Phase 12: ledges and gaps over T20-22 on foot) */
export const RUN_GAMES: GameCard[] = [
  { id: 'run', name: 'Sky Dash', line: 'Run, jump, vault and duck up three floors', colours: ['#ffd36a', '#ff3ea5'], mark: 4500, controls: 'Walk mode\'s own: Jump onto ledges, Jump at a bar to vault, Crouch under a beam' },
];
/** The east tower's racing simulators (Phase 13: a rig to sit in, the kart park's circuits on the kart's physics) */
export const SIM_GAMES: GameCard[] = [
  { id: 'sim', name: 'Sim Rig', line: "Race the kart park's circuits against the clock", colours: ['#ff3ea5', '#00eaff'], mark: 6500, controls: 'Up: gas · Down: brake · Left and right: steer · Hold the button: drift' },
];
/** The east tower's rhythm hall (Phase 13: two new rhythm games on the dance floor's song) */
export const RHYTHM_GAMES: GameCard[] = [
  { id: 'beat', name: 'Beat Lanes', line: 'Three lanes; hit and hold on the beat', colours: ['#00eaff', '#ffd36a'], mark: 20000, controls: 'Left, the button (or Up) and Right: the three lanes · Hold for the long notes' },
  { id: 'orbit', name: 'Orbit', line: 'Tap and flip as the needle sweeps round', colours: ['#9a7cff', '#7cf4a0'], mark: 20000, controls: 'The button (or Up): tap · Left or Right: flip the needle' },
];
/** The east tower's VR rooms (Phase 13: three made-up worlds, a floor each) */
export const VR_GAMES: GameCard[] = [
  { id: 'vr', name: 'Far Worlds', line: 'Look round a made-up world; find its creatures', colours: ['#7cf4a0', '#ff9a3c'], mark: 6000, controls: 'Arrows: look round · Button: tag the creature in your sights' },
];
const GAMES_ALL = [...CABINETS, ...FLOOR_GAMES, ...TABLE_GAMES, ...WALK_GAMES, ...LANE_GAMES, ...ALLEY_GAMES, ...RETRO_GAMES, ...MINI_GAMES, ...DRONE_GAMES, ...RUN_GAMES, ...SIM_GAMES, ...RHYTHM_GAMES, ...VR_GAMES];
/**
 * The claw machine's plushies (Phase 6): made-up characters, each its name (the win's toast) and its colours (its body
 * and its trim); won ones sit on top of the trophy wall in his lounge (hometrophies.ts), counted on the arcade card
 * (tycoon.ts `ArcadeSave.plushies`, `PLUSHIE_KINDS` long). Nothing real, no Dorras value
 */
export const PLUSHIES: { name: string; body: string; trim: string }[] = ['Blip', 'Mochi', 'Grub', 'Zonk', 'Velvet', 'Pip', 'Nimbus', 'Doodle'].map((name, i) => ({ name, ...PLUSHIE_LOOKS[i] }));
export const cabinet = (id: ArcadeId) => GAMES_ALL.find((c) => c.id === id)!;

/** XP for a run: a play, over the mark, a new best; the day's arcade XP no more than `ARCADE_XP_DAY` */
export const ARCADE_XP = { play: 5, mark: 40, best: 60 } as const;
export const ARCADE_XP_DAY = 500;

/* ---------- The daily challenge and the hall of fame's tiers (Phase 7; the owner's calls, 2026-12-02: XP only) ---------- */

/** Every game, in the hall of fame's order */
export const ALL_GAMES = GAMES_ALL;
/** The daily challenge's XP, once a day for beating its target */
export const DAILY_XP = 150;
/** A day's challenge: its game (picked from the day, every game in turn as the days go) and the score to beat */
export function dailyFor(day: string): { id: ArcadeId; target: number } {
  let h = 2166136261;
  for (const ch of day) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const g = ALL_GAMES[(h >>> 0) % ALL_GAMES.length];
  // (a cabinet's, the dance's and the clock's a little over its mark; air hockey, pool and 501 a win; the claw's a plushie)
  const target = ['hockey', 'pool8', 'pool9', 'darts'].includes(g.id) ? 10000 : g.id === 'claw' ? 1 : Math.round((g.mark * 1.25) / (g.mark < 100 ? 1 : 50)) * (g.mark < 100 ? 1 : 50);
  return { id: g.id, target };
}
/** Each game's tiers for the hall of fame's trophy cases: bronze, silver, gold (a best at or over each) */
export const TIERS: Record<ArcadeId, [number, number, number]> = {
  breaker: [3000, 6000, 12000],
  runner: [1500, 3000, 6000],
  stack: [15, 30, 60],
  dash: [2000, 4000, 8000],
  hockey: [10000, 13000, 16000],
  dance: [20000, 35000, 48000],
  claw: [1, 1, 1],
  // (pool: a win, a cleaner one, a rout; 501: a win, in fewer darts, fewer still; the clock: far round, finished, fast)
  pool8: [10000, 11500, 13000],
  pool9: [10000, 11500, 13000],
  darts: [10000, 13000, 14500],
  clock: [6000, 10400, 12500],
  // (laser tag: a round's points, its combos the way to gold)
  tag: BADGE_TIERS,
  // (Phase 10: tuned to each game's simple player, its tests)
  bowl: PIN_TIERS,
  mini: [4200, 5400, 6300],
  drone: [5500, 7000, 8500],
  run: [5000, 6500, 8000],
  // (the sims: par is ten thousand, the park's own driver's time)
  sim: [7000, 8500, 9800],
  // (the rhythm hall: the dance floor's scale; the VR rooms: finds, all six and quick)
  beat: [20000, 32000, 44000],
  orbit: [20000, 33000, 44000],
  vr: [4000, 7500, 9500],
  hoops: [35, 50, 65],
  roll: [250, 400, 550],
  react: [35, 50, 65],
  bell: [300, 400, 470],
  lander: [1200, 2200, 3200],
  vault: [2000, 4000, 8000],
  raid: [3000, 6000, 9000],
  volley: [6000, 8000, 9500],
  worm: [300, 600, 1200],
  rotor: [1500, 3000, 6000],
};
/** A best's tier: 0 none, 1 bronze, 2 silver, 3 gold (the claw's by how many kinds of plushie are home: 1, 4, all) */
export function tierOf(id: ArcadeId, best: number, plushieKinds = 0): 0 | 1 | 2 | 3 {
  if (id === 'claw') return plushieKinds >= PLUSHIE_LOOKS.length ? 3 : plushieKinds >= 4 ? 2 : plushieKinds >= 1 ? 1 : 0;
  const t = TIERS[id];
  return best >= t[2] ? 3 : best >= t[1] ? 2 : best >= t[0] ? 1 : 0;
}

export interface RunResult {
  score: number;
  /** The best before it (0 none yet), and whether this is a new one */
  was: number;
  best: boolean;
  /** Over the cabinet's mark */
  over: boolean;
  xp: number;
  /** The day's arcade XP ran out: paid less than it earned */
  capped: boolean;
  /** It beat the day's challenge for the first time today (its XP, `DAILY_XP`, in `xp`) */
  daily: boolean;
  levels: number;
}
/** A run finished: counted, its best kept, its XP paid up to the day's cap */
export function finishArcadeRun(s: TycoonSave, id: ArcadeId, score: number, now = Date.now()): RunResult {
  const n = Math.max(0, Math.min(1e9, Math.floor(score)));
  const a = s.arcade;
  const day = dayKey(now);
  if (a.day !== day) (a.day = day), (a.xp = 0);
  a.plays[id] = (a.plays[id] ?? 0) + 1;
  const was = a.best[id] ?? 0;
  const best = n > was;
  if (best) a.best[id] = n;
  const over = n >= cabinet(id).mark;
  const earned = ARCADE_XP.play + (over ? ARCADE_XP.mark : 0) + (best && n > 0 ? ARCADE_XP.best : 0);
  const capXp = Math.max(0, Math.min(earned, ARCADE_XP_DAY - a.xp));
  a.xp += capXp;
  // The day's challenge: its best today kept; beaten the first time today, its XP (over the day's cap)
  const dc = dailyFor(day);
  if (a.daily.day !== day || a.daily.id !== dc.id) a.daily = { day, id: dc.id, best: 0, done: false };
  let daily = false;
  if (dc.id === id) {
    a.daily.best = Math.max(a.daily.best, n);
    if (!a.daily.done && n >= dc.target) daily = a.daily.done = true;
  }
  const xp = capXp + (daily ? DAILY_XP : 0);
  return { score: n, was, best, over, xp, capped: capXp < earned, daily, levels: xp ? addXp(s, xp) : 0 };
}

/**
 * The hi-score wall's made-up rivals (you against them: nobody types a name that shows), each a fixed score a
 * cabinet's table holds under yours
 */
export const RIVALS = ['NOVA', 'BYTE', 'ZIP', 'KILO', 'RAVE', 'JUNO', 'FLUX', 'MOSS', 'ECHO', 'PIXL'];
/** A cabinet's table: the rivals' scores (from its mark up and down, fixed) with yours among them, best first */
export function hiScores(id: ArcadeId, yours: number): { name: string; score: number; you: boolean }[] {
  const m = cabinet(id).mark;
  const rows = RIVALS.map((name, i) => ({ name, score: Math.round((m * (2.2 - i * 0.2)) / (m < 100 ? 1 : 10)) * (m < 100 ? 1 : 10), you: false }));
  if (yours > 0) rows.push({ name: 'YOU', score: yours, you: true });
  return rows.sort((p, q) => q.score - p.score).slice(0, 10);
}
