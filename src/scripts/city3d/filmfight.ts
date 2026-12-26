/*
 * A film's fight (docs/film-plan.md Phase 5): Degen and one of the gym's three (catalog.ts `FIGHT_BOTS`) in the Fight
 * Club's ring, a bout fought by the Fight Club's own rules (fight-sim.ts) with both corners on its bots, from a seed:
 * the same seed, the same fight, every time, so a film can be scrubbed, cut and exported like any other shot. Free of
 * the DOM and of scene code, tested in tests/filmfight.test.ts; filmring.ts draws it, film.ts times it.
 *
 * - **The bout** (`fightRun()`): one round with the bell first (the sim's `T.bell`), over at a knock-out or on the
 *   clock; both fighters' state at every tick (`Snap`) and the events with their tick, worked out once a seed.
 * - **Slow motion** (`slowZones()`, `fightSeconds()`): the film's time slows by itself round the big hits, the
 *   knockdowns and the knock-out (unless the film's fight says not), easing in and out; the city slows with it
 *   (film.ts `cityPace()`).
 * - **The crowd** (`RINGSIDE`, `fanClip()`): people round the ropes and on the bleachers, watching, on their feet
 *   for the bell, the big hits and the knockdowns, and for good once it's won.
 * - **The ring's cameras** (`RING_FRAMES`, `fightPose()`): framings on a fighter or on both, smoothed so the
 *   fighters' twitches don't shake the picture.
 */
import { createFightSim, forward, T, type FightEvent, type Fighter } from './fight-sim';
import { SIZE_K } from './figure';
import type { StyleId } from './fight-moves';
import { BOT_LEVELS, FIGHT_BOTS, type BotLevel } from './catalog';
import { BLEACHERS, CORNERS, RING, RING_H, RING_HALF, SHED } from './fightsite';
import type { V3 } from './film';
import { EASE, simSeconds, slowTable, unslowed, type Zone } from './filmslow';

/** The yard's slab (world.ts `SLAB`, as fightclub.ts builds on it) */
const YARD_SLAB = 0.15;
/** The ring's canvas: what the fighters stand on (fightclub.ts builds the ring `RING_H` up on the slab; fight.ts stands them on it) */
export const CANVAS = YARD_SLAB + RING_H;

/** A film's fight */
export interface FilmFight {
  /** The gym's opponent (catalog.ts `FIGHT_BOTS`) */
  foe: BotLevel;
  /** The same seed, the same fight */
  seed: number;
  /** When they're in their corners (film seconds): the bell goes `BELL` seconds later; nobody's in the ring before */
  at: number;
  /** On screen in their corners, guards up, from this moment on, ahead of the shot `at` is in (a cut scene's: scenefilms.ts) */
  from?: number;
  /** Degen's style (fight-moves.ts `STYLES`), the Brawler's if not said */
  style?: StyleId;
  /** No slow motion on the big hits (it slows by itself unless this says) */
  slow?: false;
  /** People round the ring and on the bleachers */
  crowd?: true;
  /** No hit effects (the sparks, the starburst, the flash and the stars: on unless this says) */
  fx?: false;
  /** SlimeWhale and Smilex at ringside by Degen's corner, cheering him on (Phase 4f: filmcrew.ts) */
  costars?: true;
}

export const FIGHT_STYLES: readonly StyleId[] = ['brawler', 'kickboxer', 'street'];
export const STYLE_NAMES: Record<StyleId, string> = { brawler: 'Brawler', kickboxer: 'Kickboxer', street: 'Street' };
export const FOES = BOT_LEVELS;
export const foeName = (b: BotLevel) => FIGHT_BOTS[b].name;
/** The sim's ids */
export const DEGEN = 'degen';
export const FOE = 'foe';
export type Corner = typeof DEGEN | typeof FOE;
/** The bell's pause before the fight (seconds) */
export const BELL = T.bell * T.tick;
/** Degen fighting on the sim's bots: a good fighter, not a sure thing (the Mayor beats him as often as not) */
export const DEGEN_FIGHTS = { skill: 0.7, block: 0.45, dodge: 0.15, parry: 0.25, kicks: 0.35, finisher: true, pace: 48, backOff: 25 };
/** One round (seconds on its clock); the record runs on this long after it's over (the fall and the get-up), at most this long in all */
export const ROUND = 90;
export const AFTER = 6;
export const MOST = BELL + ROUND + AFTER;
/** The seeds a fight picks from */
export const SEEDS = 1_000_000;

/** What drawing a fighter reads of it (fight-figure.ts `pickClip()`, `drawFighter()`) */
export type Snap = Pick<Fighter, 'x' | 'z' | 'yaw' | 'down' | 'downTotal' | 'getup' | 'stun' | 'hurt' | 'hurtFrame' | 'hurtBy' | 'move' | 'frame' | 'blocking' | 'blockFrames' | 'moving' | 'ko' | 'health'>;
const snap = (f: Fighter): Snap => ({ x: f.x, z: f.z, yaw: f.yaw, down: f.down, downTotal: f.downTotal, getup: f.getup, stun: f.stun, hurt: f.hurt, hurtFrame: f.hurtFrame, hurtBy: f.hurtBy, move: f.move, frame: f.frame, blocking: f.blocking, blockFrames: f.blockFrames, moving: f.moving, ko: f.ko, health: f.health });

export type { Zone } from './filmslow';
export { rateAt } from './filmslow';

/** How slow, and for how long either side, by what happened; the ease in and out (seconds) */
export const SLOW = {
  heavy: { before: 0.08, after: 0.28, rate: 0.35 },
  down: { before: 0.1, after: 0.55, rate: 0.28 },
  // (the hit and the fall, no longer: what's after it, the winner's arms going up and his corner's dance, isn't slowed)
  ko: { before: 0.12, after: 0.38, rate: 0.2 },
  ease: EASE,
};

export interface FightRun {
  /** Ticks recorded (from the bout's start, the bell's pause first), each fighter's state at each */
  ticks: number;
  degen: Snap[];
  foe: Snap[];
  /** What happened, by tick */
  events: { tick: number; e: FightEvent }[];
  /** The tick it was over (-1: never, in the time recorded), who won (null: a draw) */
  over: number;
  winner: Corner | null;
  /** The slowed stretches */
  zones: Zone[];
  /** The film's time (unslowed seconds) at each `TABLE` step of the sim's: the slow motion worked out once */
  table: Float32Array;
}

/** Knocked out, he stays down (the game's own bout has him up again for the next: a film's last shot is of the winner) */
const stays = (was: Snap, now: Snap): Snap => (was.ko && was.down > 0 && now.down < was.down && now.down <= 1 ? { ...was, down: 1, downTotal: was.downTotal + (was.down > 1 ? 2 - was.down : 1) } : now);

const runs = new Map<string, FightRun>();
const runKey = (g: Pick<FilmFight, 'foe' | 'seed' | 'style'>) => `${g.foe}/${g.seed}/${g.style ?? 'brawler'}`;

/** The bout a fight's seed makes (worked out once a seed: a handful kept) */
export function fightRun(g: Pick<FilmFight, 'foe' | 'seed' | 'style'>): FightRun {
  const key = runKey(g);
  const had = runs.get(key);
  if (had) return had;
  const B = FIGHT_BOTS[g.foe] ?? FIGHT_BOTS.easy;
  const sim = createFightSim({
    seed: g.seed,
    fighters: [
      { id: DEGEN, name: 'Degen', style: g.style ?? 'brawler', x: CORNERS[0].x, z: CORNERS[0].z, yaw: CORNERS[0].yaw, bot: DEGEN_FIGHTS },
      { id: FOE, name: B.name, style: B.style, x: CORNERS[1].x, z: CORNERS[1].z, yaw: CORNERS[1].yaw, bot: { skill: B.skill, ...B.traits } },
    ],
    bout: { rounds: 1, seconds: ROUND },
    arena: { x: RING.x, z: RING.z, r: RING.r },
  });
  const a = sim.fighter(DEGEN)!;
  const b = sim.fighter(FOE)!;
  const degen = [snap(a)];
  const foe = [snap(b)];
  const events: FightRun['events'] = [];
  let over = -1;
  const most = Math.round(MOST / T.tick);
  while (degen.length < most && (over < 0 || degen.length - 1 < over + AFTER / T.tick)) {
    for (const e of sim.step(T.tick)) events.push({ tick: sim.ticks, e });
    const [was, wasFoe] = [degen[degen.length - 1], foe[foe.length - 1]];
    degen.push(stays(was, snap(a)));
    foe.push(stays(wasFoe, snap(b)));
    if (over < 0 && sim.over) over = sim.ticks;
  }
  const winner = (sim.winner === DEGEN || sim.winner === FOE ? sim.winner : null) as Corner | null;
  const zones = slowZones(events);
  const run: FightRun = { ticks: degen.length, degen, foe, events, over, winner, zones, table: slowTable(zones, (degen.length - 1) * T.tick) };
  runs.set(key, run);
  if (runs.size > 6) runs.delete(runs.keys().next().value!);
  return run;
}

/** The slowed stretches: round each big hit, knockdown and knock-out */
export function slowZones(events: readonly { tick: number; e: FightEvent }[]): Zone[] {
  const out: Zone[] = [];
  for (const { tick, e } of events) {
    const at = tick * T.tick;
    if (e.kind === 'hit' && e.heavy) out.push({ at, ...SLOW.heavy });
    else if (e.kind === 'knockdown') out.push({ at, ...(e.ko ? SLOW.ko : SLOW.down) });
  }
  return out;
}

/** The sim's seconds since the bout began, for `b` of the film's unslowed seconds since it began (slowed: the table's) */
export function fightSeconds(g: FilmFight, b: number): number {
  return b <= 0 || g.slow === false ? b : simSeconds(fightRun(g).table, b);
}
/** The other way: the film's unslowed seconds since the bout began for `s` of the sim's */
export function filmSeconds(g: FilmFight, s: number): number {
  return s <= 0 || g.slow === false ? s : unslowed(fightRun(g).table, s);
}

/* ---------- A fighter's state between ticks ---------- */

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** A count that runs on a frame a tick (up or down) carried on between ticks, else held */
const tween = (a: number, b: number, k: number) => (Math.abs(b - a) === 1 ? a + (b - a) * k : a);

/**
 * A fighter's state at `u` ticks into the bout (a fraction between ticks: its place, facing and the frames of what
 * it's doing carried on, so slow motion stays smooth); held at the last tick recorded, at the first before it
 */
export function stateAt(snaps: readonly Snap[], u: number): Snap {
  const n = snaps.length - 1;
  if (u <= 0) return snaps[0];
  if (u >= n) return snaps[n];
  const i = Math.floor(u);
  const k = u - i;
  const a = snaps[i];
  const b = snaps[i + 1];
  if (k < 1e-6) return a;
  return {
    ...a,
    x: a.x + (b.x - a.x) * k,
    z: a.z + (b.z - a.z) * k,
    yaw: a.yaw + wrap(b.yaw - a.yaw) * k,
    frame: a.move && a.move === b.move ? tween(a.frame, b.frame, k) : a.frame,
    hurtFrame: a.hurt && a.hurt === b.hurt ? tween(a.hurtFrame, b.hurtFrame, k) : a.hurtFrame,
    blockFrames: a.blocking && b.blocking ? tween(a.blockFrames, b.blockFrames, k) : a.blockFrames,
    down: a.down > 0 && b.down > 0 ? tween(a.down, b.down, k) : a.down,
    getup: a.getup > 0 && b.getup > 0 ? tween(a.getup, b.getup, k) : a.getup,
    moving: a.moving + (b.moving - a.moving) * k,
  };
}

/* ---------- Where they are, for the cameras ---------- */

/** Who a ring camera's on: Degen, his opponent, or both (the point between them, facing from Degen to the other) */
export type RingWho = Corner | 'both';
export const RING_WHO: readonly RingWho[] = [DEGEN, FOE, 'both'];
/** How long either side a camera's pose is smoothed over (sim seconds): the fighters' twitches don't shake it */
export const CAM_SMOOTH = 0.3;

/**
 * Where a fighter (or the point between them) is `s` sim seconds into the bout, as a followed thing's pose (film.ts
 * `SubjectPose`: three's heading, facing +x at 0), smoothed; `y` the ring's canvas (`CANVAS`), so the ring's cameras are up from what they stand on
 */
export function fightPose(run: FightRun, who: RingWho, s: number, smoothed = CAM_SMOOTH) {
  let x = 0;
  let z = 0;
  let c = 0;
  let sn = 0;
  const steps = smoothed > 0 ? 8 : 0;
  for (let j = -steps; j <= steps; j++) {
    const u = (s + (steps ? (j / steps) * smoothed : 0)) / T.tick;
    const a = stateAt(run.degen, u);
    const b = stateAt(run.foe, u);
    let px: number;
    let pz: number;
    let fx: number;
    let fz: number;
    if (who === 'both') {
      px = (a.x + b.x) / 2;
      pz = (a.z + b.z) / 2;
      const d = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      fx = (b.x - a.x) / d;
      fz = (b.z - a.z) / d;
    } else {
      const f = who === DEGEN ? a : b;
      px = f.x;
      pz = f.z;
      // (the fight's facing is along (sin yaw, cos yaw))
      fx = Math.sin(f.yaw);
      fz = Math.cos(f.yaw);
    }
    x += px;
    z += pz;
    c += fx;
    sn += fz;
  }
  const k = steps * 2 + 1;
  // (three's heading: forward is (cos yaw, -sin yaw))
  return { x: x / k, y: CANVAS, z: z / k, yaw: Math.atan2(-sn, c) };
}

/** A ring camera: on whom, riding with them or aimed from a place in the world, where it is and what it looks at
 * (riding: in their frame, [ahead, up, to the right]; aimed: the place in the world, the target in theirs) */
export interface RingFraming {
  who: RingWho;
  how: 'ride' | 'aim';
  pos: V3;
  target: V3;
  /** Where it ends at the shot's end (a dolly round the ring) */
  to?: { pos: V3; target: V3 };
}
/** The ring's cameras (Phase 5), Shoulder first */
export const RING_FRAMES: readonly [string, RingFraming][] = [
  ['Shoulder', { who: DEGEN, how: 'ride', pos: [-0.95, 1.2, 0.42], target: [1.6, 0.9, -0.15] }],
  ['Reverse', { who: FOE, how: 'ride', pos: [-0.95, 1.2, 0.42], target: [1.6, 0.9, -0.15] }],
  ['Close', { who: DEGEN, how: 'ride', pos: [0.8, 0.95, 0.62], target: [0, 0.86, 0] }],
  ['Ropes', { who: 'both', how: 'ride', pos: [0, 0.3, 3.2], target: [0, 0.85, 0] }],
  ['Wide', { who: 'both', how: 'ride', pos: [0, 2.7, 4.1], target: [0, 0.5, 0] }],
  ['Above', { who: 'both', how: 'ride', pos: [0, 3.25, 0.05], target: [0, 0, 0] }],
  ['Dolly', { who: 'both', how: 'ride', pos: [-2.8, 1.3, 2.4], target: [0, 0.85, 0], to: { pos: [2.8, 1.3, 2.4], target: [0, 0.85, 0] } }],
  ['Corner', { who: 'both', how: 'aim', pos: [SHED.x0 + 0.45, 3.0, SHED.z0 + 0.45], target: [0, 0.7, 0] }],
];
/** The shed's inside, less a margin (fightclub.ts: its east and south walls closed, its roof `SHED.h` over the yard's slab) */
export const UNDER_SHED = { x0: SHED.x0 + 0.3, z0: SHED.z0 + 0.3, x1: SHED.x1 - 0.2 - 0.3, z1: SHED.z1 - 0.2 - 0.3, y: YARD_SLAB + SHED.h - 0.45 };
/** A ring camera riding with the fight kept under the shed's roof and inside its walls, whatever the fighters do */
export const underShed = (p: V3): V3 => [Math.min(UNDER_SHED.x1, Math.max(UNDER_SHED.x0, p[0])), Math.min(UNDER_SHED.y, p[1]), Math.min(UNDER_SHED.z1, Math.max(UNDER_SHED.z0, p[2]))];
export const ringFraming = (name: string) => (RING_FRAMES.find(([n]) => n === name) ?? RING_FRAMES[0])[1];

/* ---------- The crowd ---------- */

/** Someone at ringside: where (their feet; a seat's top for those sat), facing (0 = +z), sat on the bleachers */
export interface Fan {
  x: number;
  z: number;
  /** Standing: the yard (0 under the fight's own; filmring.ts lifts it); sat: the seat's top over it */
  y: number;
  yaw: number;
  seated: boolean;
}
/** A number from 0 to 1 for `i` and `j`, the same every time */
const hash = (i: number, j = 0) => {
  const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
/** How far out from the ring's edge the standing fans are, and the yard's slab (fightclub.ts `SLAB`) */
const OUT = 0.5;
const YARD = YARD_SLAB;
/** The fans: in a ragged line round the ropes (clear of the posts), and on the bleachers' three tiers */
export const RINGSIDE: readonly Fan[] = (() => {
  const out: Fan[] = [];
  const face = (x: number, z: number) => Math.atan2(RING.x - x, RING.z - z);
  let n = 0;
  // (round the ring's four sides, inside the shed; not by the posts, nor on the side the bleachers face)
  const sides: [number, number, number][] = [
    [-1, 0, Math.min(RING_HALF + OUT, RING.x - SHED.x0 - 0.35)],
    [0, -1, Math.min(RING_HALF + OUT, RING.z - SHED.z0 - 0.3)],
    [0, 1, Math.min(RING_HALF + OUT, SHED.z1 - RING.z - 0.3)],
  ];
  for (const [sx, sz, off] of sides)
    for (let s = -RING_HALF + 0.8; s <= RING_HALF - 0.8; s += 0.85) {
      n++;
      if (hash(n, 1) < 0.22) continue;
      const along = s + (hash(n, 2) - 0.5) * 0.3;
      const back = off + hash(n, 3) * 0.25;
      const x = RING.x + sx * back + (sx ? 0 : along);
      const z = RING.z + sz * back + (sz ? 0 : along);
      out.push({ x, z, y: YARD, yaw: face(x, z) + (hash(n, 4) - 0.5) * 0.5, seated: false });
    }
  // (the east side's standing row, between the ropes and the bleachers)
  for (let s = -RING_HALF + 0.8; s <= RING_HALF - 0.8; s += 1.1) {
    n++;
    if (hash(n, 1) < 0.3) continue;
    const x = RING.x + RING_HALF + 0.55 + hash(n, 3) * 0.2;
    const z = RING.z + s + (hash(n, 2) - 0.5) * 0.3;
    out.push({ x, z, y: YARD, yaw: face(x, z), seated: false });
  }
  // (the bleachers: fightclub.ts's three tiers, each a seat at its back)
  const tiers = 3;
  const T0 = (BLEACHERS.x1 - BLEACHERS.x0) / tiers;
  for (let k = 0; k < tiers; k++)
    for (let z = BLEACHERS.z0 + 0.45; z < BLEACHERS.z1 - 0.3; z += 0.72) {
      n++;
      if (hash(n, 1) < 0.25) continue;
      out.push({ x: BLEACHERS.x0 + k * T0 + T0 - 0.21, z: z + (hash(n, 2) - 0.5) * 0.12, y: YARD + 0.42 + k * 0.36 + 0.1, yaw: -Math.PI / 2, seated: true });
    }
  return out;
})();

/** How long the crowd's on its feet for each thing (seconds): the bell, a big hit (and the share who are), any hit (the share), a knockdown */
export const CHEER = { bell: 1.4, heavy: 1.5, heavyShare: 0.7, hit: 0.7, hitShare: 0.18, down: 2.6 };
/** What fan `i` is doing `s` sim seconds into the bout: watching, or cheering */
export function fanCheers(run: FightRun, i: number, s: number): boolean {
  if (run.over >= 0 && s >= run.over * T.tick) return true;
  for (const { tick, e } of run.events) {
    const at = tick * T.tick;
    if (at > s) break;
    const since = s - at;
    if (e.kind === 'bell' && since < CHEER.bell) return true;
    if (e.kind === 'knockdown' && since < CHEER.down) return true;
    if (e.kind === 'hit' && e.heavy && since < CHEER.heavy && hash(i, tick) < CHEER.heavyShare) return true;
    if (e.kind === 'hit' && since < CHEER.hit && hash(i, tick) < CHEER.hitShare) return true;
  }
  return false;
}

/* ---------- Degen's corner (Phase 4f) ---------- */

/** Where SlimeWhale and Smilex stand at ringside: side by side along the ropes from the post at Degen's corner (one
 * each side of the post, it stood between them in every picture) */
export const RINGSIDE_CREW: readonly { x: number; z: number }[] = [
  { x: RING.x - 2.95, z: RING.z + RING_HALF + 0.65 },
  { x: RING.x - 2.05, z: RING.z + RING_HALF + 0.65 },
];
/** What they watch: the ring's middle */
export const RING_MIDDLE = { x: RING.x, z: RING.z };
/** The ringside crowd keeps this far (m) from where a co-star stands */
export const CREW_ROOM = 0.7;
/** When Degen's corner goes up (sim seconds): a cheer at every hit he lands and at the foe going down (filmcrew.ts spaces
 * them out), a dance when he's won */
export function fightCheers(run: FightRun): { s: number; act: 'cheer' | 'dance' }[] {
  const out: { s: number; act: 'cheer' | 'dance' }[] = [];
  for (const { tick, e } of run.events) {
    const s = tick * T.tick;
    if (e.kind === 'hit' && e.who === DEGEN) out.push({ s, act: 'cheer' });
    else if (e.kind === 'knockdown' && e.who === FOE) out.push({ s, act: 'cheer' });
  }
  if (run.winner === DEGEN && run.over >= 0) out.push({ s: run.over * T.tick, act: 'dance' });
  return out;
}

/** How long after the knock-out the winner's kick is through and his arms go up (sim seconds) */
export const VICTORY_AFTER = 0.4;
/** The frame of the victory clip (fight-anim.ts) the winner's on `s` sim seconds in, or -1: his arms go up, then stay
 * up, bouncing, back and forth over the clip's middle (its ends bring them down to the guard) */
export function victoryFrame(run: FightRun, s: number): number {
  if (run.over < 0 || !run.winner) return -1;
  const k = (s - run.over * T.tick - VICTORY_AFTER) * 60;
  if (k < 0) return -1;
  if (k < 16) return k;
  const b = (k - 16) % 80;
  return 16 + (b < 40 ? b : 80 - b);
}

/* ---------- What happens, for the editor ---------- */

/** The bout's moments (sim seconds): the bell, the knockdowns (who went down), the knock-out, the end and who won */
/* ---------- The hit effects (films only, the owner's pick of 2026-12-21: the Fight Club's own look) ---------- */

/**
 * How long each lasts (sim seconds, so slow motion draws them out) and how big it grows, as fight.ts draws them: a
 * glowing burst of sparks and the cartoon starburst at the point of contact, yellow for a hit (bigger for a heavy one),
 * cyan on a guard; the one hit flashing white for a moment (a tick, where the game holds it two frames)
 */
export const HIT_FX = {
  burst: { life: 1 / 3.4, heavyLife: 1 / 2.6, size: 0.3, grow: 0.55, heavySize: 0.5, heavyGrow: 0.9 },
  star: { life: 1 / 4.5, heavyLife: 1 / 3.2, size: 0.4, grow: 0.7, heavySize: 0.55, heavyGrow: 1.1 },
  /** (a tick: slowed, it's still only a few frames) */
  flash: 1 / 60,
  /** Nearer the camera than this (m), a spark's hidden: a blow by the lens would fill the frame */
  near: 0.9,
};
/** A spark burst or starburst on screen: where, how far through its life (0-1), its size, its kind and its turn */
export interface Spark {
  x: number;
  y: number;
  z: number;
  /** 0 when it lands, 1 when it's gone */
  age: number;
  size: number;
  /** The burst's glow or the starburst's lines */
  what: 'burst' | 'star';
  kind: 'hit' | 'heavy' | 'block';
  /** The starburst's turn (radians; worked out from the tick, the same every take) */
  spin: number;
}

/** The sparks and starbursts showing `s` sim seconds into the bout (none with `fx` off), the newest last */
export function sparksAt(run: FightRun, s: number, g?: Pick<FilmFight, 'fx'>): Spark[] {
  const out: Spark[] = [];
  if (g?.fx === false || s < 0) return out;
  const most = Math.max(HIT_FX.burst.life, HIT_FX.burst.heavyLife, HIT_FX.star.life, HIT_FX.star.heavyLife);
  for (const { tick, e } of run.events) {
    const at = tick * T.tick;
    if (at > s) break;
    if (s - at > most || (e.kind !== 'hit' && e.kind !== 'block')) continue;
    const kind = e.kind === 'block' ? 'block' : e.heavy ? 'heavy' : 'hit';
    const big = kind === 'heavy';
    for (const what of ['burst', 'star'] as const) {
      const k = HIT_FX[what];
      const age = (s - at) / (big ? k.heavyLife : k.life);
      if (age >= 1) continue;
      out.push({ x: e.x, y: CANVAS + e.y, z: e.z, age, size: (big ? k.heavySize : k.size) + age * (big ? k.heavyGrow : k.grow), what, kind, spin: (tick * 2.39996) % Math.PI });
    }
  }
  return out;
}
/** Who's flashing white `s` sim seconds into the bout: the one hit, for a moment (none with `fx` off) */
export function flashing(run: FightRun, s: number, g?: Pick<FilmFight, 'fx'>): Set<string> {
  const out = new Set<string>();
  if (g?.fx === false || s < 0) return out;
  for (const { tick, e } of run.events) {
    const at = tick * T.tick;
    if (at > s) break;
    if (e.kind === 'hit' && s - at < HIT_FX.flash) out.add(e.target);
  }
  return out;
}
/** The stars circling a fighter's head while they're down (fight.ts `placeStars()`: the head lies behind the feet) */
export function downStars(f: Pick<Fighter, 'x' | 'z' | 'yaw' | 'down'>, s: number, g?: Pick<FilmFight, 'fx'>, n = 5): V3[] {
  if (g?.fx === false || f.down <= 0) return [];
  const [fx, fz] = forward(f.yaw);
  const hx = f.x - fx * 0.85 * SIZE_K;
  const hz = f.z - fz * 0.85 * SIZE_K;
  return Array.from({ length: n }, (_, i) => {
    const a = s * 3 + (i / n) * Math.PI * 2;
    return [hx + Math.cos(a) * 0.3 * SIZE_K, CANVAS + (0.42 + Math.sin(a * 2) * 0.05) * SIZE_K, hz + Math.sin(a) * 0.3 * SIZE_K] as V3;
  });
}

export function fightMoments(run: FightRun, foe: BotLevel): { at: number; what: string }[] {
  const out: { at: number; what: string }[] = [];
  const name = (id: string) => (id === DEGEN ? 'Degen' : foeName(foe));
  for (const { tick, e } of run.events) {
    const at = tick * T.tick;
    if (e.kind === 'bell') out.push({ at, what: 'Bell' });
    else if (e.kind === 'knockdown') out.push({ at, what: `${e.ko ? 'K.O.' : 'Knockdown'}: ${name(e.who)} down` });
    else if (e.kind === 'bout') out.push({ at, what: e.winner ? `${name(e.winner)} wins` : 'A draw' });
  }
  return out;
}

/** The next seed after `seed` (wrapping) whose bout Degen wins (or any, if `wins` isn't asked), within a few hundred tries */
export function nextSeed(g: FilmFight, wins: boolean): number {
  for (let k = 1; k < 400; k++) {
    const seed = (g.seed + k * 7919) % SEEDS;
    if (!wins) return seed;
    // (worked out without keeping it: hundreds of tries shouldn't push the film's own out)
    const r = fightRun({ ...g, seed });
    runs.delete(runKey({ ...g, seed }));
    if (r.winner === DEGEN) return seed;
  }
  return (g.seed + 1) % SEEDS;
}
