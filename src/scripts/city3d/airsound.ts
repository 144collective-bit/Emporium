/*
 * Aircraft as they're heard (docs/sound-plan.md Phase 3; no DOM, tested in tests/enginesound.test.ts): which recording
 * each one the players fly is, how its engine goes and how far it carries (the owner's call, 2026-12-29: by type, a jet
 * heard before it's seen). engines.ts plays them.
 */
import { PLAYER_AIRCRAFT, type PlaneId } from './vehicleids';

export interface AirSound {
  /** Its recording (scripts/make-engines.mjs), and what it's made as till that's in */
  clip: string;
  made: 'prop' | 'jet' | 'heli';
  /** How much of the made one goes under the recording */
  under: number;
  /** The recording's speed with the engine barely turning, and flat out */
  slow: number;
  fast: number;
  /** Its highest tone (Hz), its level, and as far as it carries (tiles) */
  top: number;
  loud: number;
  carries: number;
  /** About as fast as it goes (tiles/s) */
  speed: number;
}
export const AIR: Record<PlaneId, AirSound> = {
  prop: { clip: 'prop', made: 'prop', under: 0.6, slow: 0.65, fast: 1.12, top: 9000, loud: 0.55, carries: 110, speed: 22 },
  heli: { clip: 'heli', made: 'heli', under: 0, slow: 0.3, fast: 1.15, top: 12000, loud: 0.8, carries: 150, speed: 14 },
  chopper: { clip: 'chopper', made: 'heli', under: 0, slow: 0.25, fast: 1, top: 9000, loud: 0.95, carries: 150, speed: 24 },
  bizjet: { clip: 'jet', made: 'jet', under: 0.3, slow: 0.7, fast: 1.2, top: 9000, loud: 0.6, carries: 200, speed: 34 },
  fighter: { clip: 'jet', made: 'jet', under: 0.45, slow: 0.6, fast: 0.95, top: 14000, loud: 0.95, carries: 200, speed: 52 },
};
export const isAircraft = (v: string): v is PlaneId => (PLAYER_AIRCRAFT as readonly string[]).includes(v);

/** An aircraft's revs (0..1) from what's seen of it: its speed, and whether it's off the ground (his own are fly.ts's) */
export function airRevs(id: PlaneId, speed: number, air: boolean): number {
  const v = Math.min(1, speed / AIR[id].speed);
  if (AIR[id].made === 'heli') return air ? 0.85 + 0.12 * v : 0.4;
  return air || speed > 3 ? 0.68 + 0.3 * v : 0.3;
}

/** One at `revs` from `dist` tiles off: a rumble from a long way, all of it close to */
export function airHeard(dist: number, carries: number, revs: number): { gain: number; top: number } {
  const k = Math.min(1, Math.max(0, dist) / (carries * (0.35 + 0.65 * Math.min(1, revs / 0.7))));
  return { gain: (1 - k) ** 2, top: 16000 * (500 / 16000) ** (k ** 0.7) };
}
