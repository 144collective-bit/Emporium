/*
 * Which city a new player goes to (the game server's Lobby, server/src/lobby.ts), apart from it so it can be tested.
 * Every city with someone in it says how many it has each `REPORT_EVERY`; one not heard from for `STALE` is empty (its
 * room has gone), so the first has to be well inside the second. No DOM.
 */
import { ROOM_SIZE } from './protocol';

/** How often a city with players in it reports its head count (ms) */
export const REPORT_EVERY = 30_000;
/** A count older than this is an empty city's */
export const STALE = 120_000;

export function createCities() {
  const counts = new Map<string, { n: number; at: number }>();
  return {
    /** The first city with a free spot; the spot's held until that city next reports */
    assign(now: number): string {
      for (let i = 1; i <= 500; i++) {
        const name = `City ${i}`;
        const c = counts.get(name);
        const n = c && now - c.at < STALE ? c.n : 0;
        if (n < ROOM_SIZE) {
          counts.set(name, { n: n + 1, at: now });
          return name;
        }
      }
      return 'City 1';
    },
    report(name: string, n: number, now: number) {
      counts.set(name, { n, at: now });
    },
  };
}
