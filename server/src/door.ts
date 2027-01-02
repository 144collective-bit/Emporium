/*
 * The way into a city: the Durable Object of each, kept thin. The city itself
 * (room.ts, and with it every wall and hill shots stop at) takes over a second
 * to load, and Cloudflare turns away a Worker whose own start takes more than
 * one. So it loads as a city opens, inside its Durable Object, which may take
 * 30, and the Worker starts with none of it.
 *
 * The data the site bakes (baked.ts: the ground, the terraces, the lamps...) is
 * handed over first (scripts/bake-server.mjs writes it): worked out here
 * instead it would be ten seconds more, and the golf course's ground can't be.
 */
import { DurableObject } from 'cloudflare:workers';
import type { Env } from './index';
import { PROTOCOL } from '../../src/scripts/net/protocol';
import { opening } from './opening';
import type { Orders } from './desk-rules';
import type { City } from './room';

async function open(env: Env): Promise<City> {
  (globalThis as { __cityTestBaked?: unknown }).__cityTestBaked = (await import('./baked.gen.json')).default;
  const { City } = await import('./room');
  (await import('./walls')).layWalls();
  return new City(env);
}

export class Room extends DurableObject<Env> {
  private city = opening(() => open(this.env));

  async fetch(req: Request) {
    return (await this.city.get()).fetch(req);
  }
  /** Opened before anyone's at the door (index.ts `/health?city`) */
  async ready() {
    await this.city.get();
  }
  /** The version of the game this city's on (index.ts `/health?city`) */
  version() {
    return PROTOCOL;
  }
  /** How many are in it, for a friend's link (index.ts `/play?city`); none in one nobody has opened, which this doesn't open */
  async heads() {
    return (await this.city.now)?.heads ?? 0;
  }
  /** From accounts.ts (room.ts `poke()`); a city nobody has opened has nobody in it to tell */
  async poke(key: string, what: 'name' | 'out') {
    await (await this.city.now)?.poke(key, what);
  }
  /** From the Desk (room.ts `orders()`); nor is one opened for it */
  async orders(o: Orders) {
    await (await this.city.now)?.orders(o);
  }
}
