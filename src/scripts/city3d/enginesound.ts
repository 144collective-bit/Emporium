/*
 * Which engines are heard and how (docs/sound-plan.md Phase 3; no DOM, tested in tests/enginesound.test.ts): the few
 * nearest vehicles, louder and brighter the closer they are, higher coming at him and lower going away, and which of an
 * engine's recordings plays at its revs. sound.ts plays them.
 */

/** As far as an engine carries at full revs (tiles), and idling, of that */
export const ENGINE_CARRIES = 55;
const IDLING = 0.45;
/** This many at once, besides his own; one that's playing keeps its place unless another's this much nearer (tiles) */
export const ENGINES_HEARD = 4;
const KEEPS = 4;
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
export function nearestEngines<T extends { id: string; dist: number }>(all: readonly T[], had: ReadonlySet<string>, n = ENGINES_HEARD): T[] {
  const rank = (e: T) => e.dist - (had.has(e.id) ? KEEPS : 0);
  return all
    .filter((e) => e.dist < ENGINE_CARRIES)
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
  const rate = (b: Band) => Math.max(0.5, Math.min(2, hz / b.hz));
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
