# Wallet log-in and multiplayer

Part of the project guide (`CLAUDE.md` is its index). Moved here word for word from `CLAUDE.md`;
keep it up to date when what it describes changes.

## Logging in with a wallet

- **Logging in with a wallet** (`wallet.ts`, `account.ts`, `account-ui.ts`;
  the server's `accounts.ts`, the sign-in message in `src/scripts/net/auth.ts`)
  is part of multiplayer (being tested on workers.dev only): a player profile that follows the
  wallet. It never sends a transaction. No explorer or wallet-brand links;
  only the confirmed links in `src/data/site.ts` are linked.

## Multiplayer (beta, testing)

- **Being tested on workers.dev only** (the owner's call): multiplayer runs
  only on https://emporium.144collective.workers.dev, the Worker in
  `server/` that serves its own copy of the site, built with
  `PUBLIC_GAME_SERVER`. degenemporium.com (Hostinger) stays single-player,
  built without it (see Hosting). Getting it fit for today's city is
  `docs/multiplayer-plan.md`'s "Testing on workers.dev". **Paused for now**
  (the owner's call, 2026-11): no automatic Cloudflare deploys (Workers
  Builds to be disconnected, the "Deploy game server" Action by hand only)
  and Vercel's Git deployments off (`vercel.json`); resume when the owner
  asks.
- **Movement checks** (`protocol.ts`, tested in `tests/protocol.test.ts`):
  the world is `WORLD_BOUNDS`; the 'in' message's flags carry how you're
  getting about (`MODES`, `modeBits()` / `modeOf()`: walk, drive, kart,
  fly, ride, fight; from `walk.netState()`) and each has its top speed
  (`SPEEDS`, `moveOk()`); a jump the browser sees itself make (fast travel,
  the end of a ride or a race) goes with `FLAG.warp`, which the server
  takes once every `WARP_GAP`. A snap-back (`fix`) only moves Degen on
  foot. Gearing up works at either gun store's counter (the Armoury's
  `RACK`, Trench Arms' `ARMS.counter`), and `equip` / `swap` carry the
  mods on your guns (`cleanMods()`: the save is the browser's).
- **Playing online takes a wallet log-in** (the owner's call, 2027-01): a guest plays offline. The room refuses a
  `hello` without a good one (close code 4006, "Log in to play online": the browser forgets the log-in), then asks
  the Desk whether the wallet may play. A banned one gets `{ t: 'banned', until, why }` and close code 4007, when
  joining or when put out of a city; its player stays in their own city, offline, and reads `bannedLine()`
  (`client.ts`: until when in their own time, and why if the reason is a known one). Both codes are in `client.ts`'s
  `STOP`, so the browser doesn't come straight back; pressing Online tries again. If the Desk doesn't answer, the
  bans the room has heard of hold and everyone else plays on; each time the room tells the Desk who is in it, the
  Desk answers with who of them is banned, and they're put out (`server/README.md`, "Records").
  **No player is ever sent another's wallet**: `PlayerInfo` has none, and no error or close reason names one
  (`tests/desk.test.ts` reads every message). A player's number in a room is never given out again while the city
  is open.
- **What others see** (the plan's "Testing on workers.dev" step 2): other
  players in their vehicles. What you're in goes to the room as a `veh`
  message (protocol.ts `Vehicle`: kind, model, paint; `cleanVehicle()` on
  the server, the ids from `vehicleids.ts`, DOM-free; `PlayerInfo.veh`;
  since `PROTOCOL` 5), and in a vehicle the controls carry its place and heading
  (`walk.netState()`, `vehFace()` / `faceYaw()`, an aircraft's height and
  `FLAG.gear`). `remoteveh.ts` draws it from their snapshots: the car
  steering and braking, the bike leaning with its rider, the kart with its
  driver, the aircraft pitching and banking (airframe.ts's surfaces and
  gear), the hire boat with its driver at the wheel (boat.ts
  `seatAtHelm()` / `helmPose()`); out of sight on a ride. A jump between
  snapshots (`jumped()`) is drawn as a jump. Check it on a local Worker:
  build with `PUBLIC_GAME_SERVER=http://localhost:8787`, run `wrangler dev`
  in `server/` with `ALLOWED_ORIGINS` set to it (and without the config's
  `build` step: run `node scripts/server-data.mjs` after the site's build
  instead, for the server's data).
- The plan and decisions are in `docs/multiplayer-plan.md`; keep it up to
  date. Phase 1 (hangout, player profiles, shared target practice) is built;
  leaderboards and south-bank PvP come next.
- The game server lives in `server/` (Cloudflare Worker + Durable Objects:
  Lobby, Room per city of 16, Profile per player, Accounts for wallet
  logins, the Desk for the records). See `server/README.md`.
  The server decides hits, scores and profiles; browsers only predict their
  own shots. New rules go in `combat-sim.ts` (shared), never only in the view.
- **The Desk** (`server/src/desk.ts`, its rules in `desk-rules.ts`, DOM-free
  and with no Cloudflare imports; `tests/desk.test.ts`, with the server's
  objects run in Node by `tests/serverkit.ts`): one for the whole game. About
  every 30 seconds while anybody is online it exchanges records with
  a database: who is online and who left, for the bans in force and the
  records to wipe. Off while any of `RECORDS_URL`, `RECORDS_PUBLIC_KEY` (both
  empty in `wrangler.jsonc` for now) and the secret `RECORDS_KEY` is missing.
  Play never depends on it: with the database down the last bans hold and the
  rest waits. Never send or keep where a player walked, an IP address, a
  device, a balance or past visits; never log a wallet, a name, the key or an
  answer. What it sends, keeps and for how long: `server/README.md`, "Records".
- **The server starts on the site's own data** (`server/src/walls.ts`,
  `scripts/server-data.mjs`, tested in `tests/serverstart.test.ts`):
  Cloudflare allows a Worker one second to start, and the city's ground
  alone takes about 12 to work out. The server's build takes the keys its
  code asks `baked()` for out of the built site's baked file (into
  `server/.baked/city.json`, never committed), `__CITY_BUILT__` in
  `wrangler.jsonc` makes a missing key an error, and a Room loads the walls
  (`solids.ts`, and what the site does to them for every visitor as it
  boots and then on foot: the raceway's land levelled, its walls and masts,
  the sparring partners) when it's first opened. **Not there yet**: the
  walls a district adds when its own chunk loads (every other
  `addSolids()`: the council estate, the High Road's street, Sunridge's
  houses, Crestmont's gardens, the air base's field and more), so online a
  shot passes through those. Nothing the Worker loads as it starts
  may import `solids.ts` or a module that bakes. A change the site's boot
  makes to the walls or the ground goes in `walls.ts` too: the test reads
  the boot's own steps (`tests/bootwalls.ts`) and fails until it does. More in
  `server/README.md`.
- Shared code the server bundles must stay free of DOM and scene code:
  `src/scripts/net/*` (except `client.ts`), `combat-sim.ts`, `solids.ts`.
  The server's type check (`npm run check --prefix server`, in the "Deploy
  game server" Action) follows type-only imports too: a rules file names a
  type from a drawing file's neighbour, never the drawing file (a crowd's
  `Idle` is `idle.ts`'s; `landmarks.ts` re-exports it), and
  `server/src/env.d.ts` declares the `import.meta.url` that `baked.ts` reads
  and the server's data file, which isn't there in a fresh copy.
  `src/scripts/net/protocol.ts` is the wire format; bump `PROTOCOL` when it
  changes incompatibly.
- Nothing typed by players ever shows: player names come from the word lists
  and emotes / phrases from the fixed lists in `chat.ts` (`src/scripts/net/`). Review any
  new words or phrases for the content rules below (no token details, no
  financial talk). The server re-checks every value players send.
- Player profiles: player name (from the word lists, reroll), wardrobe look,
  rifle finish, lifetime score and rank, stored on the server against a hash
  of the wallet's address (`server/src/keys.ts`). Offline, the Profile panel
  keeps the look and finish in the browser. (Guests had profiles too, against
  a token in `degen-city-player-v1`, until online took a wallet: nothing reads
  that key any more.)
- **Log in with a wallet** (`account.ts`, `account-ui.ts`; server
  `server/src/accounts.ts`, the `Accounts` Durable Object, `/auth/*`): the
  wallet signs `signInMessage()` with a one-time nonce (personal_sign, no
  transaction, no gas); the server recovers the signer and issues a 30-day
  session token (only its hash is stored; the browser keeps it as
  `degen-city-account-v1`). One login covers everything: the room opens the
  wallet's own profile (the token rides in `hello`). A wallet's first login starts a fresh profile (no guest score,
  name or look carried over), and its look never overwrites the browser's
  own guest look. The **Connect wallet** button sits in the header's tools (`.nav-account`,
  rendered by `CityMap.astro` when there's a game server,
  "Connect" on phones) and in the hub's Profile tab (`[data-account-open]`);
  both open the profile card (`[data-account]`). The account and card are
  made with the page (`CityMap.astro`), not with the 3D city, so they work
  before 3D has loaded; `bootCity()` gets them and fills
  in their `hooks` (Online switch, rename). The card shows:
  player name, rank, lifetime score, the wallet (short) and network, with
  New name and Log out. Only the visitor sees their own address; other
  players only see the player name. Logging in works with the city offline too
  (it's the way online), and the log-in card says what is kept: "Your wallet
  address and play record are kept to run the online city." Logged in but
  offline, the card offers Go online, and says why if the server turned them
  away.
- The site only shows the Online pill and the Online / Offline switch when
  built with `PUBLIC_GAME_SERVER` (set by the Worker's build). Only pages in
  `ALLOWED_ORIGINS`
  (`server/wrangler.jsonc`) can connect.
- **The Online / Offline switch** (`online.ts`, `[data-online-switch]` in the
  mode header, remembered as `degen-city-online-v1`, online by default) is
  one choice for the whole city, and being online takes that choice and a
  wallet log-in (`onlineNow()`). Without a log-in the city starts offline and
  says nothing; pressing Online (or Multiplayer on the start menu, or Go
  online) opens the log-in card, and logging in goes online. Logging out goes
  offline; neither changes the saved choice, so whoever chose Offline stays
  offline after logging in. Turned away by the server, the city goes offline
  and says why (`refuse()`), until Online is pressed again or the next visit. Online: walking joins the shared city
  (`multiplayer.ts` connects only while walking). Offline: solo walking, and
  nothing calls the game server. Go online / Leave in the Online pill flip the same switch. Its
  dot: grey off, cyan ready, yellow joining, green in a city, red full or
  unreachable. It reads "On / Off" up to 900px wide; up to 420px only the
  current side shows (a tap flips it) and City / Walk are icons, so
  the mode header keeps the title.
- PvP will only ever happen across the river (south bank), in the Fight
  Club's ring; the city north of the bridges stays a safe hangout.
