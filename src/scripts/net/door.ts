/*
 * What a deed's front door is told by the game server (docs/deeds-plan.md; this branch's experiment only): the words both
 * sides use, and the page's reading of them. The rule behind them is the server's (deeds.ts), with the list of homes,
 * which the page never loads. No DOM or scene code.
 */
/** `yours`: it opens. `held`: somebody else's. `free`: nobody holds it. Only `yours` ever opens a door */
export type DoorState = 'yours' | 'held' | 'free';
export interface DoorAnswer {
  home: string;
  state: DoorState;
}

/** A made-up name (Phase 2: `?deeds=name`): small letters only, so nothing else a page is opened with reaches the server */
const NAME = /^[a-z]{1,16}$/;
export const pretendName = (v: unknown): string | null => (typeof v === 'string' && NAME.test(v) ? v : null);

/** An answer as the page may trust it: this home's, in one of the three words; anything else is no answer at all */
export function readAnswer(v: unknown, home: string): DoorState | null {
  const a = v as Partial<DoorAnswer> | null;
  return a && typeof a === 'object' && a.home === home && (a.state === 'yours' || a.state === 'held' || a.state === 'free') ? a.state : null;
}
