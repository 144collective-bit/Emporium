# Degen City game server

The multiplayer server for Degen City: a Cloudflare Worker with six kinds
of Durable Object. (Plot sales for PLS were retired: district plots are
bought with Dorras in the city's own game, in the browser.) The same Worker also serves the website
(a static build) at https://emporium.144collective.workers.dev.

| File | What it does |
| --- | --- |
| `src/index.ts` | The Worker: `/health`, and `/play` (WebSocket) which asks the Lobby for a city and hands the connection to it. Only pages in `ALLOWED_ORIGINS` (wrangler.jsonc) can connect. |
| `src/lobby.ts` | One for the whole game: picks a city with a free spot (16 players each; "City 2" opens when "City 1" is full). |
| `src/door.ts` | The way into a city: its Durable Object, which loads `room.ts` as it opens (Cloudflare gives the Worker's own start a second). |
| `src/opening.ts` | A city that fails to load isn't kept shut: the next player in opens it again (`tests/opening.test.ts`). |
| `src/room.ts` | One per city, for players logged in with a wallet: runs the shared combat rules (`src/scripts/city3d/combat-sim.ts`) at 60 Hz, checks movement and shots, sends positions 15 times a second, relays emotes and fixed phrases, banks points in profiles. Player against player: `src/scripts/city3d/pvp-sim.ts`'s rules. |
| `src/namebook.ts`, `src/namerules.ts` | Typed screen names: who has which, held and blocked ones, reports; and what a name may be. |
| `src/profile.ts` | One per player: player name, wardrobe look, rifle finish, lifetime score (rank comes from the score). Addressed by a hash of the wallet's address (`src/keys.ts`). |
| `src/accounts.ts` | One for the game: logging in with a wallet (`/auth/nonce`, `/auth/session`, `/auth/me`, `/auth/rename`, `/auth/logout`). The wallet signs a one-time message (no gas); the session token (30 days, only its hash stored) opens the wallet's profile in the rooms. |
| `src/boards.ts`, `src/boarddb.ts` | The kill leaderboards: one Durable Object for the whole game, and its counting in SQL (`docs/guide/multiplayer.md`). |
| `src/desk.ts` | One for the game: the Desk, the only part that talks to the game's records (a database). See "Records" below. Its rules are in `src/desk-rules.ts` (no Cloudflare imports; `tests/desk.test.ts`). |

Shared with the site (bundled in): `src/scripts/net/` (protocol, names, ranks,
wardrobe, emotes, phrases, the sign-in message), `src/scripts/city3d/combat-sim.ts`
and `src/scripts/city3d/solids.ts`. Keep those free of DOM and scene code.

## Records

Players logged in with a wallet have a record in a database, kept up to date by the Desk. Three settings turn it on:

| Setting | Where | What |
| --- | --- | --- |
| `RECORDS_URL` | `vars` in `wrangler.jsonc` and `wrangler.estate.jsonc`: filled in for the test copy (`env.test`), empty for the others | The database's address |
| `RECORDS_PUBLIC_KEY` | the same | Its public key, which opens nothing by itself |
| `RECORDS_KEY` | a secret, typed in by the owner in Cloudflare's dashboard as the ones below are | The game server's own key. Never in code, a commit or a log |

With any one missing or empty there are no records and no bans; online play still takes a wallet log-in.

- The first two are in the config, not typed into the dashboard, because a release puts the config's values back: typed
  in there, the next release would blank them and the bans would stop without a word.
- **One Worker at a time uses the records**: two would each mark the other's players as gone and miss its wipes. When
  moving to another, make a new key for it, which cuts off the old one.
- Never run a local Worker with `--env test` and a `RECORDS_KEY`: it would talk to the real database.

- Each room tells the Desk who is in it when somebody joins or leaves, and every 20 seconds. A room silent for 60
  seconds counts as empty. The Desk answers with who of them is banned, and the room puts them out. Nobody waits for
  the telling, and one that hangs is given up after 10 seconds; they're numbered, so if it lands after a newer one the
  Desk passes it over. The score told counts the points still on their way to the profile.
- While anyone is online, the Desk makes one exchange every 30 seconds (`game_sync`): who is online, who has left
  and which wipes are done, for the bans in force and the records to wipe. With nobody online and nothing waiting
  its timer is off.
- **Sent for each player**: wallet, name (the one other players see, typed or made up, told again at once when it changes), the pieces worn, rank, score, city and when they joined it. Never where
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
- A wipe ends the wallet's log-ins (`Accounts.forget()`), puts it out of every city, then clears all that's kept of it
  (`Accounts.erase()`, the same as `POST /auth/delete`): its name (held for 30 days, nobody's on it), its place on the
  boards (and a kill still on its way to them doesn't bring it back), the homes' kept answers that name it, and its
  profile. Only when all of it has worked is it acknowledged. Logging in again starts a new record. The room closes
  with 4006 (log in), as it does for a join with no good log-in. Left behind, on hashes alone: when its name was last
  changed, for 30 days, so that deleting isn't a way to change it sooner, and for a day that it was deleted.
- `POST /auth/delete` clears this side only: the record in the database is the database's to delete.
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

`POST /auth/everywhere` ends every login of a wallet; `POST /auth/delete` forgets its player ("Records" above says what goes). A deploy keeps both secrets.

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
