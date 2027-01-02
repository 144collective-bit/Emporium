/*
 * Inviting friends (docs/guide/multiplayer.md "Inviting friends"): a link with a city's number in it, `?city=3`. Shared by the
 * page, which makes and reads it, and the game server, which decides. No DOM or scene code (tests/invite.test.ts).
 */
import { ROOM_SIZE } from './protocol';

/** As many cities as the Lobby opens */
export const CITIES = 500;
export const cityName = (n: number) => `City ${n}`;

/** A city's number as somebody sent it: 1 to `CITIES` in plain digits, or null */
export function cityNumber(v: unknown): number | null {
  const n = typeof v === 'string' && /^[1-9]\d{0,2}$/.test(v) ? Number(v) : 0;
  return n >= 1 && n <= CITIES ? n : null;
}
/** The number of the city a player's in, from its name */
export const numberOf = (room: string) => cityNumber(room.replace(/^City /, ''));
/** The city a page's address asks for */
export const invitedTo = (search: string) => cityNumber(new URLSearchParams(search).get('city'));
/** The link to send: the page it's on, and nothing else of its address */
export const inviteLink = (page: { origin: string; pathname: string }, city: number) => `${page.origin}${page.pathname}?city=${city}`;

/** Into the city asked for? Only one with somebody in it, and room: an empty one is nobody's friend's any more */
export const canTake = (players: number) => players > 0 && players < ROOM_SIZE;
/** What a player reads who was asked to one city and let into another */
export const missedLine = (room: string) => `Your friend's city is full or empty · you're in ${room}`;
