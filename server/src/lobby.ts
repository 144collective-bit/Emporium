/*
 * The Lobby: one for the whole game. Hands each new player a city with a free
 * spot ("City 1", then "City 2" when that's full, and so on): the rules are
 * src/scripts/net/cities.ts. Rooms report their real head count whenever
 * someone joins, leaves or is turned away, and every half minute while anyone
 * is in them; counts not refreshed for two minutes are treated as empty.
 */
import { DurableObject } from 'cloudflare:workers';
import { createCities } from '../../src/scripts/net/cities';
import type { Env } from './index';

export class Lobby extends DurableObject<Env> {
  private cities = createCities();

  async assign(): Promise<string> {
    return this.cities.assign(Date.now());
  }

  async report(name: string, n: number) {
    this.cities.report(name, n, Date.now());
  }
}
