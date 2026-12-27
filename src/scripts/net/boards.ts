/*
 * The kill leaderboards (the owner's picks, 2026-12-27): today's, this week's and
 * all time's, ranked by kills. A day ends at midnight UTC, a week with Sunday.
 * What the browser and the game server share; the counting is the server's
 * (server/src/boarddb.ts). No prizes. No DOM, no scene code.
 */
export const BOARDS = ['day', 'week', 'all'] as const;
export type BoardId = (typeof BOARDS)[number];

/** Places shown */
export const BOARD_TOP = 10;
/** Kills of the same player that count in a day: after that they don't, so nobody farms a friend */
export const SAME_MAX = 5;

/** place, name, kills, deaths, best streak (kills in one life) */
export type BoardRow = [number, string, number, number, number];
/** `left`: ms until it starts again (0: never) */
export interface Board {
  b: BoardId;
  top: BoardRow[];
  you: BoardRow | null;
  left: number;
}

const DAY = 86_400_000;
const dayOf = (ms: number) => Math.floor(ms / DAY);
/** The Monday of a day's week (day 0, 1 January 1970, was a Thursday) */
const mondayOf = (day: number) => day - ((((day + 3) % 7) + 7) % 7);
const date = (day: number) => new Date(day * DAY).toISOString().slice(0, 10);

export const isBoard = (b: unknown): b is BoardId => BOARDS.includes(b as BoardId);

/** What a board's tallies are kept under: a new day or week is a new one, so there's nothing to reset */
export function periodOf(b: BoardId, ms: number): string {
  const d = dayOf(ms);
  return b === 'all' ? 'all' : `${b}:${date(b === 'day' ? d : mondayOf(d))}`;
}

/** How long a board has left (ms); 0 for all time's */
export function leftOf(b: BoardId, ms: number): number {
  const d = dayOf(ms);
  return b === 'all' ? 0 : (b === 'day' ? d + 1 : mondayOf(d) + 7) * DAY - ms;
}

/** "3d 4h", "5h 12m", "9m" */
export function leftText(ms: number): string {
  const m = Math.max(1, Math.ceil(ms / 60_000));
  const h = Math.floor(m / 60);
  return h >= 24 ? `${Math.floor(h / 24)}d ${h % 24}h` : h ? `${h}h ${m % 60}m` : `${m}m`;
}
