/*
 * Playing alone on a site with a game server: put away, not taken out (the owner's call, 2026-12-28). The title screen
 * there is one Play button into the shared city, and nothing takes a player offline. `SOLO` true brings back the log-in
 * screen, Single player and the Online / Offline switch. A build without a game server never asks: it's all solo.
 * DOM-free (tests/solo.test.ts).
 */
import type { NetState } from './client';

export const SOLO: boolean = false;

/** How long till a player still walking knocks again on cities that were all full (ms) */
export const FULL_AGAIN = 10_000;

/** What stays on screen while a player who was in a city isn't: with no switch in the header, nothing else says so */
export function lostNote(state: NetState, detail?: string, code?: number): string | null {
  // (banned: until when and why is all there is to say, and Rejoin won't change it)
  if (code === 4007 && detail) return detail;
  if (state === 'retrying') return 'Connection lost · rejoining…';
  if (state === 'full') return 'Every city is full · trying again…';
  if (state === 'error') return `${detail ?? 'Disconnected'} · Menu › Online to rejoin`;
  return null;
}
