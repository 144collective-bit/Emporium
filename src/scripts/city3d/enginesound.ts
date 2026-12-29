/*
 * Which engines are heard and how (docs/sound-plan.md Phase 3; no DOM, tested in tests/enginesound.test.ts): the few
 * nearest vehicles, louder and brighter the closer they are, higher coming at him and lower going away, and which of an
 * engine's recordings plays at its revs. sound.ts plays them.
 */
import type { PlaneId, Voice } from './vehicleids';

/** As far as an engine carries at full revs (tiles), and idling, of that */
export const ENGINE_CARRIES = 55;
const IDLING = 0.45;
/** This many at once, besides his own; one that's playing keeps its place unless another's this much nearer (tiles) */
export const ENGINES_HEARD = 4;
const KEEPS = 4;
/** Another player's is played before a car in the traffic, unless that's this much nearer */
const FIRST = 15;
/** Sound's speed in tiles a second (a tile's about 1.8 m to the vehicles: bike-sim.ts `G`) */
const SPEED = 190;

export interface EngineHeard {
  /** 0..1 */
  gain: number;
  /** The highest it still has in it, Hz */
  top: number;
}

/** An engine at `revs` (0..1) from `dist` tiles off */
export function engineHeard(dist: number, revs: number): EngineHeard {
  const r = Math.max(0, Math.min(1, revs));
  const k = Math.min(1, Math.max(0, dist) / (ENGINE_CARRIES * (IDLING + (1 - IDLING) * r)));
  return { gain: (1 - k) ** 2 * (0.5 + 0.5 * r), top: 14000 * (700 / 14000) ** (k ** 0.7) };
}

/** Its pitch as it comes (`closing` tiles a second, negative going away): never more than a few semitones, however a slow connection jumps it about */
export const passing = (closing: number) => Math.max(0.8, Math.min(1.25, SPEED / (SPEED - Math.max(-60, Math.min(60, closing)))));

/** The `n` to play, nearest first: `dist` from him, `had` the ones already playing */
export function nearestEngines<T extends { id: string; dist: number; first?: boolean }>(all: readonly T[], had: ReadonlySet<string>, n = ENGINES_HEARD, carries = ENGINE_CARRIES): T[] {
  const rank = (e: T) => e.dist - (had.has(e.id) ? KEEPS : 0) - (e.first ? FIRST : 0);
  return all
    .filter((e) => e.dist < carries)
    .sort((a, b) => rank(a) - rank(b))
    .slice(0, n);
}

/** One of an engine's recordings: how fast it was turning (its firing note, Hz) */
export interface Band {
  clip: string;
  hz: number;
}
/**
 * The recordings to play for a note of `hz`, each with its level and speed: the two either side of it, one giving way
 * to the other, so none's ever sped up or slowed far; `bands` lowest first
 */
export function bandsAt(bands: readonly Band[], hz: number): { clip: string; gain: number; rate: number }[] {
  const rate = (b: Band) => Math.max(0.5, Math.min(3, hz / b.hz));
  let i = bands.findIndex((b) => b.hz > hz);
  if (i < 0) i = bands.length;
  if (i === 0 || i === bands.length) {
    const b = bands[i === 0 ? 0 : i - 1];
    return [{ clip: b.clip, gain: 1, rate: rate(b) }];
  }
  const [a, b] = [bands[i - 1], bands[i]];
  // (by the ear's own scale, and even in power across the join)
  const k = (Math.log(hz / a.hz) / Math.log(b.hz / a.hz)) * (Math.PI / 2);
  return [
    { clip: a.clip, gain: Math.cos(k), rate: rate(a) },
    { clip: b.clip, gain: Math.sin(k), rate: rate(b) },
  ];
}

/** What's about with a sound of its own besides the traffic (life.ts `bodies.cars`): other players' vehicles (remote.ts), the cyclists. `at` is when it was last seen (s): one that isn't any more is let go */
export interface Source {
  x: number;
  y: number;
  z: number;
  /** Tiles a second */
  speed: number;
  voice: Voice | 'cycle' | PlaneId;
  /** An aircraft off the ground */
  air: boolean;
  at: number;
}
export const SOURCES = new Map<string, Source>();
/** One of them, where it is now (`speed` worked out from where it was, if it isn't known) */
export function heardHere(id: string, voice: Source['voice'], x: number, y: number, z: number, speed = -1, air = false) {
  const at = performance.now() / 1000;
  let s = SOURCES.get(id);
  if (!s) SOURCES.set(id, (s = { x, y, z, speed: Math.max(0, speed), voice, air, at }));
  if (speed < 0 && at > s.at) {
    const v = Math.hypot(x - s.x, z - s.z) / (at - s.at);
    s.speed += ((v < 40 ? v : 0) - s.speed) * 0.2;
  } else if (speed >= 0) s.speed = speed;
  Object.assign(s, { x, y, z, voice, air, at });
}

/** The recordings a car's made of: a car idling, and one going by hard (scripts/make-engines.mjs) */
export const CAR_BANDS: readonly Band[] = [
  { clip: 'idle', hz: 41 },
  { clip: 'revs', hz: 82 },
];
/** Each sort of car on them: its note idling and flat out (Hz), its highest tone (Hz), how much it lumps */
export const CARS_SOUND: Partial<Record<Voice, { from: number; to: number; top: number; lump: number }>> = {
  car: { from: 30, to: 160, top: 5200, lump: 0 },
  small: { from: 36, to: 185, top: 6500, lump: 0 },
  race: { from: 38, to: 225, top: 9500, lump: 0 },
  v8: { from: 20, to: 112, top: 4200, lump: 0.35 },
};
/** About as fast as each sort goes (tiles/s): for the gear somebody else's is in, from its speed */
const TOPS: Record<Voice, number> = { car: 13, small: 11, race: 16, v8: 13, twostroke: 9, bike: 15, kart: 14, boat: 10, whine: 13 };
/** The revs (0..1) of somebody else's at a speed: up through four gears as his own (drive-sim.ts `gearOf()`), or in the one a kart, a boat and a motor have */
export function revsAt(speed: number, voice: Voice): number {
  const f = Math.min(1, speed / TOPS[voice]);
  if (speed < 0.2 || voice === 'kart' || voice === 'boat' || voice === 'whine') return speed < 0.2 ? 0 : f;
  const at = [0, 0.22, 0.45, 0.7, 1.08];
  const g = at.findIndex((v) => v > f);
  return 0.25 + (0.75 * (f - at[g - 1])) / (at[g] - at[g - 1]);
}
/** As far as a bicycle carries */
export const CYCLE_CARRIES = 14;
