/*
 * The Lobby: one for the whole game. Hands each new player a city with a free
 * spot ("City 1", then "City 2" when that's full, and so on). Rooms report their
 * real head count whenever someone joins or leaves, and every 45 seconds; counts
 * not refreshed for two minutes are treated as empty.
 */
import { DurableObject } from 'cloudflare:workers';
import { CITIES, cityName } from '../../src/scripts/net/invite';
import { ROOM_SIZE } from '../../src/scripts/net/protocol';
import type { Env } from './index';

const STALE = 120_000;

export class Lobby extends DurableObject<Env> {
  private counts = new Map<string, { n: number; at: number }>();

  /** The first city with a free spot; reserves it until that room reports in */
  async assign(): Promise<string> {
    const name = await this.next();
    this.counts.set(name, { n: this.count(name) + 1, at: Date.now() });
    return name;
  }
  private count(name: string) {
    const c = this.counts.get(name);
    return c && Date.now() - c.at < STALE ? c.n : 0;
  }
  /** That city, with nothing reserved */
  async next(): Promise<string> {
    for (let i = 1; i <= CITIES; i++) {
      const name = cityName(i);
      if (this.count(name) < ROOM_SIZE) return name;
    }
    return 'City 1';
  }

  /** A place in a city a friend's link asks for, which has said how many it has (index.ts) */
  async take(name: string, n: number) {
    this.counts.set(name, { n: n + 1, at: Date.now() });
  }

  async report(name: string, n: number) {
    this.counts.set(name, { n, at: Date.now() });
  }
}
