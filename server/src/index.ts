/*
 * Sector 7 game server (Cloudflare Worker).
 *
 * - GET /health: a quick "ok" (`?city`: the next player's city opened, and the version of the game it's on, "ok 12").
 * - GET /play (WebSocket): the Lobby picks a city with room (16 players each,
 *   more cities open as they fill) and the connection is handed to that city's
 *   Room, which runs the game and talks to each player's Profile. `?city=3`, from a friend's link: that city, if
 *   there's somebody in it and room.
 *
 * - /auth (HTTP, JSON): logging in with a wallet and its basic profile, see accounts.ts.
 * - GET /deeds/door (JSON): the deeds experiment (docs/deeds-plan.md): does a home's front door open for whoever asks?
 * - GET /deeds/homes (JSON): how every home with a door stands, for the homes menu: taken or not, never whose
 *   Those linked to an NFT ask PulseChain (deeds.ts), the rest are made up. Only on a Worker with `DEEDS_PRETEND` set
 *   (wrangler.estate.jsonc); nothing on any other.
 * - Everything else: the website itself (static files built into ../dist).
 *
 * Only pages listed in ALLOWED_ORIGINS can connect.
 */
import { doorAnswer, linksOf, pretendStands } from '../../src/scripts/net/deeds';
import type { DoorAnswer, HomesAnswer } from '../../src/scripts/net/door';
import { canTake, cityName, cityNumber } from '../../src/scripts/net/invite';
import { Accounts, bearer } from './accounts';
import { Boards } from './boards';
import { Deeds } from './deeds';
import { Desk } from './desk';
import { Lobby } from './lobby';
import { Profile } from './profile';
import { Room } from './door';

export { Accounts, Boards, Deeds, Desk, Lobby, Profile, Room };

export interface Env {
  LOBBY: DurableObjectNamespace<Lobby>;
  ROOMS: DurableObjectNamespace<Room>;
  PROFILES: DurableObjectNamespace<Profile>;
  ACCOUNTS: DurableObjectNamespace<Accounts>;
  BOARDS: DurableObjectNamespace<Boards>;
  DESK: DurableObjectNamespace<Desk>;
  /** The deeds experiment's Worker only */
  DEEDS?: DurableObjectNamespace<Deeds>;
  /** The built website (wrangler.jsonc "assets") */
  ASSETS?: Fetcher;
  ALLOWED_ORIGINS: string;
  /** The network wallets log in on: 943 (PulseChain Testnet v4) or 369 (PulseChain) */
  AUTH_CHAIN_ID?: string;
  /** The game's records (desk.ts): where they are, the key anyone may see, and the game server's own (a secret). Any one missing: none kept */
  RECORDS_URL?: string;
  RECORDS_PUBLIC_KEY?: string;
  RECORDS_KEY?: string;
  /** Who holds which home, made up (`home=name`, comma between): every home but those linked to an NFT */
  DEEDS_PRETEND?: string;
  /** All sixteen homes' collection, its address alone (docs/homes-link-plan.md): a secret, so a deploy keeps it. Without it, `DEEDS_TEST`'s */
  DEEDS_HOMES?: string;
  /** One home linked for a try, `home=contract:number` (docs/deeds-check-plan.md): a secret too. Without either, none */
  DEEDS_TEST?: string;
  /** Where the NFTs are (369, PulseChain), and the public nodes to ask, in order (commas between) */
  DEEDS_CHAIN_ID?: string;
  DEEDS_NODES?: string;
  /** Where the NFTs' details are read, to see that each is its own home's: IPFS gateways, in order (commas between) */
  DEEDS_PAGES?: string;
  /**
   * Typed screen names (docs/deeds-plan.md "Screen names"), both secrets set in Cloudflare's dashboard, never in the repo:
   * the owner's own wallet (without it nobody can type a name, as nobody could take a bad one back), and the words no
   * name may hold (commas between).
   */
  OWNER_WALLET?: string;
  NAMES_BLOCKED?: string;
}

const allowed = (origin: string | null, env: Env) => !!origin && env.ALLOWED_ORIGINS.split(',').map((s) => s.trim()).includes(origin);

/** The city a player goes to: the one a friend's link asks for if it'll have them (the city says so itself, the Lobby may have forgotten it), or the first with room */
async function cityFor(env: Env, asked: number | null) {
  const lobby = env.LOBBY.get(env.LOBBY.idFromName('main'));
  if (asked) {
    const name = cityName(asked);
    const n = await env.ROOMS.get(env.ROOMS.idFromName(name))
      .heads()
      .catch(() => 0);
    if (canTake(n)) {
      await lobby.take(name, n);
      return name;
    }
  }
  return lobby.assign();
}

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === '/health') {
      // (`?city`: the page has just opened, and the city its player would get opens now, not as he joins)
      let said = 'ok';
      if (url.searchParams.has('city')) {
        const room = (async () => env.ROOMS.get(env.ROOMS.idFromName(await env.LOBBY.get(env.LOBBY.idFromName('main')).next())))();
        // (the city's own word, not this Worker's: in an update one can be ahead of the other. Asked before it opens, which
        // keeps it busy; not known in time, or by a city from before it could say: left out)
        const asked = room.then((r) => r.version()).catch(() => 0);
        ctx.waitUntil(asked.then(async () => (await room).ready()).catch(() => {}));
        const v = await Promise.race([asked, new Promise<number>((r) => setTimeout(r, 3000, 0))]);
        if (v) said += ` ${v}`;
      }
      return new Response(said, { headers: { 'Access-Control-Allow-Origin': '*' } });
    }
    if (url.pathname === '/play') {
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
      if (!allowed(req.headers.get('Origin'), env)) return new Response('Forbidden', { status: 403 });
      const room = await cityFor(env, cityNumber(url.searchParams.get('city')));
      const headers = new Headers(req.headers);
      headers.set('X-Room', room);
      return env.ROOMS.get(env.ROOMS.idFromName(room)).fetch(new Request(req, { headers }));
    }
    if (url.pathname.startsWith('/auth/')) {
      const origin = req.headers.get('Origin');
      // A page served from this Worker itself sends no Origin on a plain GET (/auth/me needs the visitor's
      // own session token); anything that changes something always comes with one
      const sameSite = !origin && req.method === 'GET';
      if (!sameSite && !allowed(origin, env)) return new Response('Forbidden', { status: 403 });
      const cors: Record<string, string> = origin
        ? {
            'Access-Control-Allow-Origin': origin,
            'Access-Control-Allow-Methods': 'GET, POST',
            'Access-Control-Allow-Headers': 'Content-Type, Authorization',
            'Access-Control-Max-Age': '600',
            Vary: 'Origin',
          }
        : {};
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
      const res = await env.ACCOUNTS.get(env.ACCOUNTS.idFromName('main')).fetch(req);
      const out = new Response(res.body, res);
      for (const [k, v] of Object.entries(cors)) out.headers.set(k, v);
      out.headers.set('Cache-Control', 'no-store');
      return out;
    }
    if ((url.pathname === '/deeds/door' || url.pathname === '/deeds/homes') && env.DEEDS_PRETEND !== undefined) {
      // Read only, and nothing in it but the doors' own words: never who holds a home
      const origin = req.headers.get('Origin');
      if (origin && !allowed(origin, env)) return new Response('Forbidden', { status: 403 });
      const headers: Record<string, string> = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin', ...(origin ? { 'Access-Control-Allow-Origin': origin } : {}) };
      // (a page of another address, a local preview, asks first whether it may send its login)
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...headers, 'Access-Control-Allow-Methods': 'GET', 'Access-Control-Allow-Headers': 'Authorization', 'Access-Control-Max-Age': '600' } });
      const say = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });
      if (req.method !== 'GET') return say({ error: 'Read only' }, 405);
      const links = linksOf(env.DEEDS_HOMES, env.DEEDS_TEST);
      if (links === 'unreadable' || (links.size && !env.DEEDS)) return say({ error: "Can't check right now" }, 503);
      const ip = req.headers.get('CF-Connecting-IP') ?? 'local';
      if (url.pathname === '/deeds/homes') {
        const homes = pretendStands(url.searchParams.get('as'), env.DEEDS_PRETEND, links);
        const pretend = Object.keys(homes).length > 0 && env.DEEDS_PRETEND.trim() !== '';
        const got = links.size ? await env.DEEDS!.get(env.DEEDS!.idFromName('main')).stands([...links.values()], bearer(req.headers.get('Authorization')), ip).catch(() => null) : null;
        if (got === 'slow') return say({ error: 'Slow down' }, 429);
        // (one that couldn't be checked is left out: the menu says so)
        Object.assign(homes, got?.homes);
        return say({ homes, pretend, ...(got?.out ? { out: true as const } : {}) } satisfies HomesAnswer);
      }
      const deed = links.get(url.searchParams.get('home') ?? '');
      if (deed) {
        const state = await env.DEEDS!.get(env.DEEDS!.idFromName('main'))
          .door(deed, bearer(req.headers.get('Authorization')), ip)
          .catch(() => null);
        if (state === 'slow') return say({ error: 'Slow down' }, 429);
        return state ? say({ home: deed.home, state } satisfies DoorAnswer) : say({ error: "Can't check right now" }, 503);
      }
      const answer = doorAnswer(url.searchParams.get('home'), url.searchParams.get('as'), env.DEEDS_PRETEND);
      return answer ? say(answer) : say({ error: 'No such home' }, 404);
    }
    return env.ASSETS ? env.ASSETS.fetch(req) : new Response('Sector 7 game server', { status: 404 });
  },
} satisfies ExportedHandler<Env>;
