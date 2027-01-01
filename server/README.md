# Degen City game server

The multiplayer server for Degen City: a Cloudflare Worker with five kinds
of Durable Object. (Plot sales for PLS were retired: district plots are
bought with Dorras in the city's own game, in the browser.) The same Worker also serves the website
(a static build) at https://emporium.144collective.workers.dev.

| File | What it does |
| --- | --- |
| `src/index.ts` | The Worker: `/health`, and `/play` (WebSocket) which asks the Lobby for a city and hands the connection to it. Only pages in `ALLOWED_ORIGINS` (wrangler.jsonc) can connect. |
| `src/lobby.ts` | One for the whole game: picks a city with a free spot (16 players each; "City 2" opens when "City 1" is full). |
| `src/room.ts` | One per city, for players logged in with a wallet: runs the shared combat rules (`src/scripts/city3d/combat-sim.ts`) at 60 Hz, checks movement and shots, sends positions 15 times a second, relays emotes and fixed phrases, banks points in profiles. |
| `src/walls.ts` | The city's walls, ground and gun counters for the rooms, loaded when a city opens. See "The city's data" below. |
| `src/profile.ts` | One per player: player name, wardrobe look, rifle finish, lifetime score (rank comes from the score). Addressed by a hash of the wallet's address (`src/keys.ts`). |
| `src/accounts.ts` | One for the game: logging in with a wallet (`/auth/nonce`, `/auth/session`, `/auth/me`, `/auth/rename`, `/auth/logout`). The wallet signs a one-time message (no gas); the session token (30 days, only its hash stored) opens the wallet's profile in the rooms. |
| `src/desk.ts` | One for the game: the Desk, the only part that talks to the game's records (a database). See "Records" below. Its rules are in `src/desk-rules.ts` (no Cloudflare imports; `tests/desk.test.ts`). |

Shared with the site (bundled in): `src/scripts/net/` (protocol, names, ranks,
wardrobe, emotes, phrases, the sign-in message), `src/scripts/city3d/combat-sim.ts`
and `src/scripts/city3d/solids.ts`. Keep those free of DOM and scene code.

## The city's data, and starting quickly

Cloudflare gives a Worker one second of work to start, and refuses a deploy that takes longer. Its size limit is
64 MiB before compression, on the free plan too. (Both as of January 2027:
https://developers.cloudflare.com/workers/platform/limits/.) Working the city's ground out takes about 12 seconds,
so the server never does:

- **The data is the site's.** After the site is built, `scripts/server-data.mjs` takes what the server's code asks
  for out of the built site's own file (`dist/_astro/baked.<hash>.json`) and writes `.baked/city.json`. Git ignores
  that file: `wrangler deploy` and `wrangler dev` make it each time (`build` in `wrangler.jsonc`). With no built site,
  one older than the city's code, or a piece missing, it stops the build and says so.
- **The walls load when a city opens**, not as the Worker starts (`src/walls.ts`): laying them out from that data
  still takes about two seconds. The first player into a city waits for it; the Worker itself starts in about 50 ms.
  Nothing loaded at the start may import `solids.ts`, or anything that reads `baked.ts`.

`npm test -- serverstart` at the repo root bundles the Worker as a deploy does, starts it, and checks its time and
that its data, ground and walls are the site's (but for the walls a district adds when its own drawing loads, which
the server doesn't have yet). To see what a deploy would upload, without deploying:
`npx wrangler deploy --dry-run`. To see where the start's time goes: `npx wrangler check startup`.

## Records

Players logged in with a wallet have a record in a database, kept up to date by the Desk. Three settings turn it on:

| Setting | Where | What |
| --- | --- | --- |
| `RECORDS_URL` | `vars` in `wrangler.jsonc` | The database's address |
| `RECORDS_PUBLIC_KEY` | `vars` in `wrangler.jsonc` | Its public key, which opens nothing by itself |
| `RECORDS_KEY` | a secret: `npx wrangler secret put RECORDS_KEY` | The game server's own key. Never in code, a commit or a log |

With any one missing or empty there are no records and no bans; online play still takes a wallet log-in.

- Each room tells the Desk who is in it when somebody joins or leaves, and every 20 seconds. A room silent for 60
  seconds counts as empty. The Desk answers with who of them is banned, and the room puts them out. Nobody waits for
  the telling, and one that hangs is given up after 10 seconds; they're numbered, so if it lands after a newer one the
  Desk passes it over. The score told counts the points still on their way to the profile.
- While anyone is online, the Desk makes one exchange every 30 seconds (`game_sync`): who is online, who has left
  and which wipes are done, for the bans in force and the records to wipe. With nobody online and nothing waiting
  its timer is off.
- **Sent for each player**: wallet, name, the pieces worn, rank, score, city and when they joined it. Never where
  they walked, an IP address, a device, a balance or past visits.
- **Kept in the Desk's storage**: each open city's players (until they leave), those who left (until an exchange has
  said so; 3,000 at most), wipes (until acknowledged), the last bans (wallets scrambled) and the exchange's pace.
- If the database is down, the last bans hold and everybody else plays on. It tries again after 30, 60, 120, then
  every 300 seconds. A request is given up after 10 seconds. An answer that isn't the expected shape changes nothing.
- `mayJoin(wallet)` says whether a wallet may play, refreshing a copy of the bans over 30 seconds old first (2
  seconds at most). A room asks it before it lets anyone in. A banned player is told until when and why (`banned`)
  and the connection closes with 4007. One already in a city is put out the same way once the Desk has heard of the
  ban: after the exchange that brings it, or by its answer to the room's next telling, which needs no exchange. So a
  new ban takes about 30 seconds while the database answers. While it's failing the Desk can't hear of new bans, and
  after that it may take up to five minutes more, until the next try.
- **If the Desk itself doesn't answer** a room within 3 seconds, or fails, the bans that room has already heard of
  hold (kept in its memory while the city is open) and everyone else plays on. Somebody banned whom the room hadn't
  heard of gets in, and is put out by the first telling the Desk answers (20 seconds apart at most), whether the
  database is back or not.
- A wipe ends the wallet's log-ins (`Accounts.forget()`), puts it out of every city, then deletes its profile
  (`Profile.wipe()`). Only when all three have worked is it acknowledged. Logging in again starts a new record. The
  room closes with 4006 (log in), as it does for a join with no good log-in.
- A log-in is checked again once its profile is open (`Accounts.still()`), as a wipe may fall in between: the
  profile made by that is taken away again (`Profile.unmake()`), unless the wallet has logged in afresh. One older
  than a minute stays: that was only a log-out.
- Failures are logged by their kind only ("timed out", "refused (401)"): never a wallet, a name, a key or an answer.

## Deploying from GitHub through Cloudflare (Workers Builds)

**Paused** (the owner's call, 2026-11): no automatic Cloudflare deploys for now. Workers Builds is to be
disconnected in the dashboard (*Workers & Pages* → **emporium** → *Settings* → *Build*), and the "Deploy game
server" Action runs only when started by hand. Resume both together when the owner asks.

The Worker is called **emporium** (it must match `"name"` in `wrangler.jsonc`)
and is connected to this GitHub repository in Cloudflare, so Cloudflare builds
and deploys it on every push to `main`. It serves the game server **and the
whole website** at https://emporium.144collective.workers.dev:
`wrangler deploy` runs the site build first (`build` in `wrangler.jsonc`), takes
the game server's data out of it, and publishes `../dist` as static assets. Its build settings (*Workers & Pages* →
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
   it should say `ok`. Then join a city from the site, to see that one opens ("Cost" below).
7. **Check the address**: the site is built against the address in `build`
   in `wrangler.jsonc` (`PUBLIC_GAME_SERVER`) and listed in `ALLOWED_ORIGINS`;
   change both if your subdomain differs. The site is published with the
   Worker, so the **Online** pill appears in walk mode straight away.

After that, every push to `main` that touches the server redeploys it
automatically.

## Cost

Durable Objects with SQLite storage are available on Cloudflare's free
Workers plan. That plan may allow only 10 ms of work a request, though, and
opening a city takes about two seconds (its walls: above). So straight after
the first deploy, join a city: if you're cut off, or never get in, it needs the
paid Workers plan (from about $5 a month plus usage). `/health` answering `ok`
doesn't show this. A busy public beta will likely need the paid plan anyway.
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

To run the Worker against a site you have already built, without building it again, use a copy of `wrangler.jsonc`
without its `build`, and make the server's data first: `node scripts/server-data.mjs` at the repo root.

`npm run check` type-checks the server (it doesn't need the data).
