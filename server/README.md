# Degen City game server

The multiplayer server for Degen City: a Cloudflare Worker with five kinds
of Durable Object. (Plot sales for PLS were retired: district plots are
bought with Dorras in the city's own game, in the browser.) The same Worker also serves the website
(a static build) at https://emporium.144collective.workers.dev.

| File | What it does |
| --- | --- |
| `src/index.ts` | The Worker: `/health`, and `/play` (WebSocket) which asks the Lobby for a city and hands the connection to it. Only pages in `ALLOWED_ORIGINS` (wrangler.jsonc) can connect. |
| `src/lobby.ts` | One for the whole game: picks a city with a free spot (16 players each; "City 2" opens when "City 1" is full). |
| `src/door.ts` | The way into a city: its Durable Object, which loads `room.ts` as it opens (Cloudflare gives the Worker's own start a second). |
| `src/opening.ts` | A city that fails to load isn't kept shut: the next player in opens it again (`tests/opening.test.ts`). |
| `src/room.ts` | One per city: runs the shared combat rules (`src/scripts/city3d/combat-sim.ts`) at 60 Hz, checks movement and shots, sends positions 15 times a second, relays emotes and fixed phrases, banks points in profiles. Player against player: `src/scripts/city3d/pvp-sim.ts`'s rules. |
| `src/namebook.ts`, `src/namerules.ts` | Typed screen names: who has which, held and blocked ones, reports; and what a name may be. |
| `src/profile.ts` | One per player: player name, wardrobe look, rifle finish, lifetime score (rank comes from the score). Addressed by a hash of the browser's secret guest token, or of the wallet address once logged in (`src/keys.ts`). |
| `src/accounts.ts` | One for the game: logging in with a wallet (`/auth/nonce`, `/auth/session`, `/auth/me`, `/auth/rename`, `/auth/logout`). The wallet signs a one-time message (no gas); the session token (30 days, only its hash stored) opens the wallet's profile in the rooms. |
| `src/boards.ts`, `src/boarddb.ts` | The kill leaderboards: one Durable Object for the whole game, and its counting in SQL (`docs/guide/multiplayer.md`). |

Shared with the site (bundled in): `src/scripts/net/` (protocol, names, ranks,
wardrobe, emotes, phrases, the sign-in message), `src/scripts/city3d/combat-sim.ts`
and `src/scripts/city3d/solids.ts`. Keep those free of DOM and scene code.

## Deploying from GitHub through Cloudflare (Workers Builds)

**Paused** (the owner's call, 2026-11): no automatic Cloudflare deploys for now. Workers Builds is to be
disconnected in the dashboard (*Workers & Pages* → **emporium** → *Settings* → *Build*), and the "Deploy game
server" Action runs only when started by hand. Resume both together when the owner asks.

The Worker is called **emporium** (it must match `"name"` in `wrangler.jsonc`)
and is connected to this GitHub repository in Cloudflare, so Cloudflare builds
and deploys it on every push to `main`. It serves the game server **and the
whole website** at https://emporium.144collective.workers.dev:
`wrangler deploy` runs the site build first (`build` in `wrangler.jsonc`) and
publishes `../dist` as static assets. Its build settings (*Workers & Pages* →
**emporium** → *Settings* → *Build*):

| Setting | Value |
| --- | --- |
| Git branch | `main` |
| Root directory | `server` |
| Build command | `cd .. && npm ci && cd server && npm ci` (the server bundles shared code from `src/`, which needs the site's three.js) |
| Deploy command | `npx wrangler deploy` |
| Build watch paths | leave empty (the Worker carries the website now, so every change should redeploy it) |

The server and the site live at `https://emporium.144collective.workers.dev`;
the site is built against that address. With this
in place, the GitHub Action route below isn't needed (leave its secrets unset
so only one system deploys).

## A test copy

`emporium-test` (`env.test` in `wrangler.jsonc`) is a Worker of its own at
https://emporium-test.144collective.workers.dev, for trying a branch before it
goes to `main`: its own players, cities and accounts, and the official one is
never touched. **The owner's go, 2026-12-27, is for this one only**: the official
one stays paused. Either:

- GitHub: *Actions* → **Deploy game server** → *Run workflow*, the branch
  picked, target `test` (needs the two secrets below); or
- by hand, logged in to Cloudflare: `npx wrangler deploy --env test` in `server/`.

Then `/health` there should say `ok`. To take it down again:
`npx wrangler delete --env test`.

## One-time setup with GitHub Actions instead (the owner)

1. **Create a Cloudflare account** (free) at https://dash.cloudflare.com/sign-up.
2. **Pick your workers.dev subdomain**: in the dashboard open *Workers & Pages*.
   The first time, it asks you to choose a subdomain (for example
   `144collective`). The game server and the site will live at
   `https://emporium.<your-subdomain>.workers.dev`.
3. **Make an API token**: profile icon (top right) → *My Profile* → *API
   Tokens* → *Create Token* → use the **Edit Cloudflare Workers** template →
   choose your account → *Continue to summary* → *Create Token*. Copy it (it's
   shown once).
4. **Find your Account ID**: *Workers & Pages* overview, right-hand side
   (*Account details*), or the long code in the dashboard URL.
5. **Add them to GitHub**: the repository → *Settings* → *Secrets and
   variables* → *Actions* → *New repository secret*:
   - `CLOUDFLARE_API_TOKEN` = the token from step 3
   - `CLOUDFLARE_ACCOUNT_ID` = the ID from step 4
6. **Deploy**: *Actions* → **Deploy game server** → *Run workflow*. When it
   finishes, open `https://emporium.<your-subdomain>.workers.dev/health`;
   it should say `ok`.
7. **Check the address**: the site is built against the address in `build`
   in `wrangler.jsonc` (`PUBLIC_GAME_SERVER`) and listed in `ALLOWED_ORIGINS`;
   change both if your subdomain differs. The site is published with the
   Worker, so the **Online** pill appears in walk mode straight away.

After that, every push to `main` that touches the server redeploys it
automatically.

## The deeds experiment's Worker (this branch only)

`wrangler.estate.jsonc` is a second Worker, **emporium-estate** (`docs/deeds-plan.md`), with an address and storage of
its own. On this branch the "Deploy game server" Action deploys `emporium-test` (with the homes) or, target `estate`,
this one, never the official `emporium`: *Actions* → **Deploy game server** → *Run workflow* → pick this branch. By hand: `npx wrangler deploy --config wrangler.estate.jsonc`. Always
name the config: a plain `npx wrangler deploy` (or `npm run deploy`) is `emporium`.

Its start is kept short as `emporium`'s is (`src/door.ts`; `tests/serverstart.test.ts` checks).

`GET /deeds/door?home=<id>&as=<name>` answers whether a home opens (`src/scripts/net/deeds.ts`), only where
`DEEDS_PRETEND` is set (made-up holders, `bungalow-0=tester` and so on), so `emporium` never has it.

**The homes linked to an NFT** (`docs/deeds-check-plan.md`, `docs/homes-link-plan.md`) ask PulseChain instead: who's asking is the wallet's login
(`Authorization: Bearer`), who holds the NFT is read from the public nodes in `DEEDS_NODES` (`src/chain.ts`), and answers
are kept 5 minutes for the holder, 30 seconds for anyone else, an hour with no node answering (`src/holders.ts`, in the
`Deeds` object; `src/linked.ts` puts it together). The game rooms ask too, before anybody's inside one (`src/homepass.ts`). A
secret links them, typed in as the ones below are, and kept by a deploy:

- `DEEDS_HOMES`: the collection's address alone. Every home, by the numbers settled in `src/scripts/city3d/homenfts.ts`; each NFT's
  details have to say it's that home (read once from `DEEDS_PAGES`, IPFS gateways), or that home stays shut. Look the collection
  over first: `npm run deedcheck -- 0x…`. Delete it and the homes are as they were.

- `DEEDS_TEST`: `bungalow-14=<the collection's address>:<the NFT's number>`. One home only, for a try; not read once
  `DEEDS_HOMES` is set. Delete it and nobody holds that home. Mistyped, every home's door says it can't check, rather than fall back to a made-up holder.

**Screen names** (`docs/deeds-plan.md` "Screen names"): a wallet's player may type a name nobody else has
(`POST /auth/name`; `src/namebook.ts` who has which, `src/namerules.ts` what a name may be). Off until the Worker has the
owner's wallet, as only that wallet can take a bad name back. Two secrets, typed in by the owner in Cloudflare's dashboard
(*Workers & Pages* → the Worker → *Settings* → *Variables and Secrets* → *Add*, type *Secret*), never in the repo or chat:

- `OWNER_WALLET`: the owner's own wallet address (public, `0x…`). Never a key or a recovery phrase.
- `NAMES_BLOCKED`: words no name may hold, commas between. Optional.

`POST /auth/everywhere` ends every login of a wallet; `POST /auth/delete` forgets its player (the name is held for 30
days with no address on it). A deploy keeps both secrets.

## Cost

Durable Objects with SQLite storage are available on Cloudflare's free
Workers plan, which is plenty for building and testing. A busy public beta
will likely need the paid Workers plan (from about $5 a month plus usage).
Check Cloudflare's current limits and pricing before switching it on, and
set a usage alert in the dashboard.

## Running it locally

```sh
cd server
npm install
npm run dev            # http://localhost:8787 (uses ../node_modules for three.js: run npm install at the repo root first)
```

`npm run dev` here also builds the website (with `PUBLIC_GAME_SERVER` pointing at
workers.dev) and serves it at http://localhost:8787.

Then build the site against it from the repo root:

```sh
PUBLIC_GAME_SERVER=http://localhost:8787 npm run build && npx astro preview
```

The server needs the city's baked data (`src/baked.gen.json`): the build makes it; running without the
config's `build` step, make it with `node scripts/bake-server.mjs` from the repo root.

`npm run check` type-checks the server.
