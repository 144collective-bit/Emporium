/*
 * The loading line's rules (docs/spawn-plan.md Phase 4): how far the street outside his house has come, and what the
 * line under the header says. DOM-free, tested in tests/spawn.test.ts; streetline.ts draws it.
 *
 * - **How far**: what's left (the sites still waiting near the gates, and `DUE_SITES` for a district not in yet, whose
 *   sites nobody knows until it is) against the most there has been. It never goes back, though a district coming in
 *   can add to what's left.
 * - **When**: not in the first `LINE_AFTER` (a street that's up as he wakes says nothing); then until it's ready, and
 *   `LINE_READY` more to say so, unless it never showed.
 */
/** What a district that hasn't loaded counts for, in sites */
export const DUE_SITES = 40;
/** How long he's been in the room before the line shows (ms) */
export const LINE_AFTER = 700;
/** How long it stays to say the street's ready (ms) */
export const LINE_READY = 2200;
export const LINE_COPY = { wait: 'The street is loading', ready: 'The street is ready' };

export interface StreetWait {
  /** 0 to 1 */
  part: number;
  text: string;
  on: boolean;
}

/** One wait, asked a few times a second: `ms` since he woke */
export function createStreetWait(): (o: { due: number; waiting: number; ready: boolean; ms: number }) => StreetWait {
  let most = 0;
  let part = 0;
  let shown = false;
  return ({ due, waiting, ready, ms }) => {
    const left = due * DUE_SITES + waiting;
    most = Math.max(most, left);
    if (ready) return { part: 1, text: LINE_COPY.ready, on: shown };
    part = Math.max(part, most ? 1 - left / most : 0);
    shown ||= ms >= LINE_AFTER;
    return { part, text: LINE_COPY.wait, on: shown };
  };
}
