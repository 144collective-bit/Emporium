/*
 * What the title screen says, and how full its bar is, while Multiplayer waits for the game server (the owner's call,
 * 2026-12-26). DOM-free; joinscreen.ts draws it, tests/joining.test.ts holds it.
 *
 * The server can't say how far through its own start it is, so the bar is honest about steps, not seconds: it creeps
 * through each step ever slower and never reaches the step's end until the server really gets there. It never goes back.
 */
import type { NetState } from './client';

export interface JoinNow {
  /** ms since this try began */
  waited: number;
  /** ms since the server first answered, or null while it hasn't */
  awake: number | null;
  /** The connection (client.ts), and why it failed */
  state: NetState;
  detail?: string;
}
export interface JoinView {
  text: string;
  /** The bar, 0 to 1 */
  p: number;
  done: boolean;
  failed: boolean;
}

/** Said after this long (ms) that it's still going; given up on after that */
export const SLOW = 8000;
export const GIVE_UP = 60_000;
/** Where the bar's steps end: the server started, a city found */
export const STEPS = { server: 0.6, city: 0.95 } as const;
const creep = (ms: number, pace: number) => 1 - Math.exp(-Math.max(0, ms) / pace);

export function joinView({ waited, awake, state, detail }: JoinNow): JoinView {
  const p = awake === null ? STEPS.server * creep(waited, 9000) : STEPS.server + (STEPS.city - STEPS.server) * creep(awake, 4000);
  const fail = (text: string) => ({ text, p, done: false, failed: true });
  if (state === 'online') return { text: 'Entering…', p: 1, done: true, failed: false };
  if (state === 'full') return fail('Every city is full · try again soon');
  if (state === 'error') return fail(detail ?? 'Something went wrong');
  if (waited >= GIVE_UP) return fail("Can't reach the server");
  const text = awake !== null ? 'Finding a city…' : waited < SLOW ? 'Starting the server…' : 'Still starting the server…';
  return { text, p, done: false, failed: false };
}
