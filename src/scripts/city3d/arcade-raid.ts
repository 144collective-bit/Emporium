/*
 * Star Lanes, a cabinet in the west tower's retro museum (arcade.ts `RETRO_GAMES` 'raid', docs/emporium-plan.md
 * Phase 10, its mark 3000): hold five lanes of a starfield against the raiders coming down them, on a field of 128 by
 * 144 pixels. DOM-free (the arcade's `ArcadeRules`), its randomness the seed's only (`arcadeRng`, kept on the state),
 * drawn by arcade-raid-view.ts, run by arcade-ui.ts, tested in tests/arcade-raid.test.ts.
 *
 * - **Your ship** sits at the bottom (`SHIP_Y`) in one of the `LANES` lanes: a press of left or right hops it one lane,
 *   held it hops again after `HOP_DELAY` and then every `HOP_REPEAT`. It slides across to its lane (`SHIP_SLIDE`).
 * - **The button** fires a bolt up the ship's lane (`BOLT_SPEED`), no more than `MAX_BOLTS` in the air, `FIRE_GAP`
 *   between them. A bolt stops at the first raider it meets.
 * - **Raiders** are neon shapes coming down the lanes in waves (`waveSize()`, one every `spawnGap()`, from the second
 *   wave now and then two at once, `pairShare()`, falling at `fallSpeed()`, faster each wave): plain ones (one hit), armoured ones (two hits, a flash at the first) and
 *   lane-hoppers that switch to the next lane partway down (`hopAt`). Their points are `POINTS`.
 * - **A raider reaching the bottom row** (`REACH`) bursts there and costs one of the `LIVES`; the run's over when
 *   they're gone. A wave cleared pays `WAVE_BONUS` and the next one comes after `WAVE_PAUSE`.
 * - **The score** only ever goes up. `ev` holds the chip sounds of the step (arcade.ts `ChipEv`).
 */
import { arcadeRng, type ArcadeInput, type ArcadeRules, type ChipEv } from './arcade';

/** The field, in pixels */
export const W = 128;
export const H = 144;
/** The lanes: how many, each one's width, the first one's left edge */
export const LANES = 5;
export const LANE_W = 20;
export const LANE_X0 = (W - LANES * LANE_W) / 2;
/** A lane's middle */
export const laneX = (i: number) => LANE_X0 + LANE_W * i + LANE_W / 2;
/** The ship's middle; a raider's middle at or below `REACH` has reached the bottom row */
export const SHIP_Y = 134;
export const REACH = 122;
/** A raider's half-size (it's drawn 9 by 8) */
export const RAIDER_HW = 4.5;
export const RAIDER_HH = 4;
/** The ship's hop: the delay before a held key repeats, the repeat, how fast it slides (pixels a second) */
export const HOP_DELAY = 0.22;
export const HOP_REPEAT = 0.11;
export const SHIP_SLIDE = 320;
/** Bolts: speed (pixels a second), how many in the air, the least gap between two (seconds) */
export const BOLT_SPEED = 230;
export const MAX_BOLTS = 2;
export const FIRE_GAP = 0.14;
export const LIVES = 3;
/** Points: a raider of each kind, a wave cleared */
export const POINTS = { plain: 100, armour: 200, hopper: 150 } as const;
export const WAVE_BONUS = 500;
/** Seconds between waves (and before the first) */
export const WAVE_PAUSE = 1.5;
/** How long a burst shows */
export const BURST_TIME = 0.45;

export type Kind = keyof typeof POINTS;

/** A wave's raiders, the seconds between two comings, how fast they fall (pixels a second), the share of comings
 * that are two at once, the share armoured and hopping */
export const waveSize = (n: number) => 6 + 2 * n;
export const spawnGap = (n: number) => Math.max(0.3, 1.1 - 0.15 * n);
export const fallSpeed = (n: number) => 10 + 24 * n;
export const pairShare = (n: number) => Math.min(0.5, 0.25 * (n - 1));
export const armourShare = (n: number) => Math.min(0.35, 0.06 * n);
export const hopperShare = (n: number) => (n < 2 ? 0 : Math.min(0.3, 0.07 * n));
/** Each kind's pace against the wave's */
const PACE: Record<Kind, number> = { plain: 1, armour: 0.85, hopper: 1.1 };

export interface Raider {
  kind: Kind;
  /** The lane it's in (a hopper's changes at `hopAt`) and where it's drawn (sliding across as it hops) */
  lane: number;
  x: number;
  y: number;
  /** Hits left */
  hp: number;
  speed: number;
  /** A hopper's: where it hops and to which lane (−1 once it has, or never) */
  hopAt: number;
  hopTo: number;
  /** Seconds of the flash of a hit it took */
  flash: number;
}
export interface Bolt {
  x: number;
  y: number;
}
export interface Burst {
  x: number;
  y: number;
  /** Seconds since */
  t: number;
  kind: Kind;
  /** It burst on the bottom row (a life lost) */
  low: boolean;
}

export interface State {
  rng: () => number;
  /** Seconds played */
  t: number;
  ev: ChipEv[];
  /** The ship's lane, and where it's drawn */
  lane: number;
  x: number;
  /** The way a direction's held (−1, 0, 1), and the seconds to its next hop (under nothing while it waits) */
  holdDir: number;
  hold: number;
  /** Seconds before another bolt */
  gap: number;
  bolts: Bolt[];
  raiders: Raider[];
  bursts: Burst[];
  /** The wave (from 1), its raiders still to come, the seconds to the next, the pause before it starts */
  wave: number;
  left: number;
  spawn: number;
  pause: number;
  /** The last lane spawned in, and how many times running */
  lastLane: number;
  repeats: number;
  lives: number;
  score: number;
  over: boolean;
  /** Seconds of the bottom row's flash after a life's lost */
  hurt: number;
}

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

export function create(seed: number): State {
  return {
    rng: arcadeRng(seed),
    t: 0,
    ev: [],
    lane: 2,
    x: laneX(2),
    holdDir: 0,
    hold: 0,
    gap: 0,
    bolts: [],
    raiders: [],
    bursts: [],
    wave: 1,
    left: waveSize(1),
    spawn: 0,
    pause: WAVE_PAUSE,
    lastLane: -1,
    repeats: 0,
    lives: LIVES,
    score: 0,
    over: false,
    hurt: 0,
  };
}

/** A raider into a lane, its kind by the wave's shares */
function spawnOne(s: State): void {
  const n = s.wave;
  // A lane: not three times running, and not on top of one just come in
  let lane = 0;
  for (let tries = 0; tries < 8; tries++) {
    lane = Math.floor(s.rng() * LANES);
    const crowded = s.raiders.some((r) => r.lane === lane && r.y < 6);
    if (!crowded && !(lane === s.lastLane && s.repeats >= 2)) break;
  }
  s.repeats = lane === s.lastLane ? s.repeats + 1 : 1;
  s.lastLane = lane;
  const k = s.rng();
  const kind: Kind = k < armourShare(n) ? 'armour' : k < armourShare(n) + hopperShare(n) ? 'hopper' : 'plain';
  let hopAt = 0;
  let hopTo = -1;
  if (kind === 'hopper') {
    hopAt = 28 + s.rng() * 40;
    const dir = lane === 0 ? 1 : lane === LANES - 1 ? -1 : s.rng() < 0.5 ? -1 : 1;
    hopTo = lane + dir;
  }
  const speed = fallSpeed(n) * PACE[kind] * (0.9 + s.rng() * 0.2);
  s.raiders.push({ kind, lane, x: laneX(lane), y: -RAIDER_HH - 2, hp: kind === 'armour' ? 2 : 1, speed, hopAt, hopTo, flash: 0 });
}

/** The ship one lane over, kept in the lanes */
function hop(s: State, dir: number): void {
  s.lane = clamp(s.lane + dir, 0, LANES - 1);
}

export function step(s: State, input: ArcadeInput, dt: number): void {
  s.ev = [];
  if (!(dt > 0) || s.over) return;
  dt = Math.min(dt, 0.05);
  s.t += dt;
  s.hurt = Math.max(0, s.hurt - dt);
  s.gap = Math.max(0, s.gap - dt);

  // The ship: a press hops a lane; held, again after a delay and then on repeat
  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (dir === 0) (s.holdDir = 0), (s.hold = 0);
  else if (dir !== s.holdDir) (s.holdDir = dir), (s.hold = -HOP_DELAY), hop(s, dir);
  else if ((s.hold += dt) >= 0) (s.hold -= HOP_REPEAT), hop(s, dir);
  const tx = laneX(s.lane);
  s.x = s.x < tx ? Math.min(tx, s.x + SHIP_SLIDE * dt) : Math.max(tx, s.x - SHIP_SLIDE * dt);

  // The button: a bolt up the lane
  if (input.pressed && s.gap <= 0 && s.bolts.length < MAX_BOLTS) {
    s.bolts.push({ x: tx, y: SHIP_Y - 5 });
    s.gap = FIRE_GAP;
    s.ev.push('blip');
  }

  // The wave: its raiders in, one at a time, after its pause
  if (s.pause > 0) s.pause = Math.max(0, s.pause - dt);
  else if (s.left > 0 && (s.spawn -= dt) <= 0) {
    spawnOne(s);
    s.left--;
    // (later waves, now and then two at once)
    if (s.left > 0 && s.rng() < pairShare(s.wave)) {
      spawnOne(s);
      s.left--;
    }
    s.spawn = spawnGap(s.wave);
  }

  // The raiders down their lanes (a hopper's over to its next lane partway)
  for (const r of s.raiders) {
    r.y += r.speed * dt;
    r.flash = Math.max(0, r.flash - dt);
    if (r.hopTo >= 0 && r.y >= r.hopAt) (r.lane = r.hopTo), (r.hopTo = -1);
    const rx = laneX(r.lane);
    const slide = LANE_W * 3.5 * dt;
    r.x = r.x < rx ? Math.min(rx, r.x + slide) : Math.max(rx, r.x - slide);
  }

  // The bolts up, each stopping at the first raider it meets on the way (the lowest, where two are in reach)
  const kept: Bolt[] = [];
  for (const b of s.bolts) {
    const from = b.y;
    b.y -= BOLT_SPEED * dt;
    let hit: Raider | null = null;
    for (const r of s.raiders) {
      if (Math.abs(r.x - b.x) > RAIDER_HW + 1) continue;
      if (r.y + RAIDER_HH < b.y || r.y - RAIDER_HH > from) continue;
      if (!hit || r.y > hit.y) hit = r;
    }
    if (hit) {
      hit.hp--;
      s.ev.push('hit');
      if (hit.hp > 0) hit.flash = 0.18;
      else {
        s.score += POINTS[hit.kind];
        s.bursts.push({ x: hit.x, y: hit.y, t: 0, kind: hit.kind, low: false });
        s.raiders.splice(s.raiders.indexOf(hit), 1);
      }
    } else if (b.y > -6) kept.push(b);
  }
  s.bolts = kept;

  // A raider on the bottom row: it bursts, a life's lost
  for (let i = s.raiders.length - 1; i >= 0; i--) {
    const r = s.raiders[i];
    if (r.y < REACH) continue;
    s.raiders.splice(i, 1);
    s.bursts.push({ x: r.x, y: REACH, t: 0, kind: r.kind, low: true });
    s.lives--;
    s.hurt = 0.5;
    s.ev.push('lose');
    if (s.lives <= 0) {
      s.lives = 0;
      s.over = true;
    }
  }

  for (const b of s.bursts) b.t += dt;
  s.bursts = s.bursts.filter((b) => b.t < BURST_TIME);

  // The wave cleared: its bonus, the next after a pause
  if (!s.over && s.left === 0 && s.raiders.length === 0 && s.pause === 0) {
    s.score += WAVE_BONUS;
    s.ev.push('score');
    s.wave++;
    s.left = waveSize(s.wave);
    s.pause = WAVE_PAUSE;
    s.spawn = 0;
  }
}

export const rules: ArcadeRules<State> = {
  w: W,
  h: H,
  create,
  step,
  score: (s) => s.score,
  over: (s) => s.over,
};
