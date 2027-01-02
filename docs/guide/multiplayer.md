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
- **Playing online takes a wallet log-in** (the owner's call, 2027-01): there are no guests online any more. Play on
  the title screen opens the log-in card first (`account-ui.ts` `logIn()`) and carries on by itself once logged in;
  closed without, it's back to the menu. The room refuses a `hello` without a good log-in (close code 4006, "Log in to
  play online": the browser forgets that log-in), then asks the Desk whether the wallet may play. A banned one gets
  `{ t: 'banned', until, why }` and close code 4007, when joining or when put out of a city, and reads `bannedLine()`
  (`client.ts`: until when in their own time, and why if the reason is a known one): on the title screen as the reason
  it couldn't get in, while walking as the toast that stays and in the Online tab. Both codes are in `client.ts`'s
  `STOP`, so the browser doesn't come straight back; Rejoin tries again (with no log-in, it opens the card). Put out
  while walking, they walk on alone, as after any lost connection. If the Desk doesn't answer, the
  bans the room has heard of hold and everyone else plays on; each time the room tells the Desk who is in it, the
  Desk answers with who of them is banned, and they're put out (`server/README.md`, "Records"). Put out in a fight is
  leaving in one: held by the neck they're killed, holding somebody they let go, and their grenades go with them.
  **No player is ever sent another's wallet**: `PlayerInfo` has none, no board, home or name says whose, and no error
  or close reason names one (`tests/desk.test.ts` reads every message). A player's number in a room is never given
  out again while the city is open.
- **What others see** (the plan's "Testing on workers.dev" step 2): other
  players in their vehicles. What you're in goes to the room as a `veh`
  message (protocol.ts `Vehicle`: kind, model, paint; `cleanVehicle()` on
  the server, the ids from `vehicleids.ts`, DOM-free; `PlayerInfo.veh`;
  `PROTOCOL` 5; 6 since PvP, 7 since grenades, 8 with the homes, 9 with the finishing move, 10 with parked vehicles, 12 since online takes a log-in), and in a vehicle the controls carry its place and heading
  (`walk.netState()`, `vehFace()` / `faceYaw()`, an aircraft's height and
  `FLAG.gear`). `remoteveh.ts` draws it from their snapshots: the car
  steering and braking (a Hyper Comet or a Street GT, parked ones too, in the street's light cut of its model:
  `theirCar()`, `wearStreet()` in carstreet.ts), the bike leaning with its rider, the kart with its
  driver, the aircraft pitching and banking (airframe.ts's surfaces and
  gear), the hire boat with its driver at the wheel (boat.ts
  `seatAtHelm()` / `helmPose()`); out of sight on a ride. A jump between
  snapshots (`jumped()`) is drawn as a jump. Check it on a local Worker:
  build with `PUBLIC_GAME_SERVER=http://localhost:8787`, run `wrangler dev`
  in `server/` with `ALLOWED_ORIGINS` set to it (and without the config's
  `build` step, so run `node scripts/bake-server.mjs` first).
- **Kill leaderboards** (the owner's picks, 2026-12-27): Today, This week and
  All time in the hub's Online tab while you're online: ten places by kills,
  with deaths and the best streak (kills in one life), and your own row
  wherever it is. A day ends at midnight UTC, a week with Sunday; no prizes.
  Kills of the same player count `SAME_MAX` (5) times a day, so nobody farms a
  friend (deaths always count). What both sides share is `net/boards.ts`;
  the counting is `server/src/boarddb.ts` (SQL, tested on Node's own SQLite in
  `tests/boards.test.ts`), kept by the one `Boards` Durable Object
  (`boards.ts`). A room sends it kills, leavers and new names every 5 s and
  before anyone reads a board (`tell()` in `room.ts`); players are known there
  by their profile's key, which never goes to a browser. The view is
  `boards-ui.ts` with `boards.css`, in the multiplayer's chunk; it asks only
  while it's on screen, every 10 s.
- The plan and decisions are in `docs/multiplayer-plan.md`; keep it up to
  date. Phase 1 (hangout, player profiles, shared target practice) and PvP's
  first version and the kill leaderboards are built.
- The game server lives in `server/` (Cloudflare Worker + Durable Objects:
  Lobby, Room per city of 16, Profile per player, Accounts for wallet
  logins, Boards for the kill leaderboards, the Desk for the records). See `server/README.md`.
  The server decides hits, scores and profiles; browsers only predict their
  own shots. New rules go in `combat-sim.ts` (shared), never only in the view.
- **The Desk** (`server/src/desk.ts`, its rules in `desk-rules.ts`, DOM-free
  and with no Cloudflare imports; `tests/desk.test.ts`, with the server's
  objects run in Node by `tests/serverkit.ts`): one for the whole game. About
  every 30 seconds while anybody is online it exchanges records with
  a database: who is online and who left, for the bans in force and the
  records to wipe. Off while any of `RECORDS_URL`, `RECORDS_PUBLIC_KEY` (both
  filled in for the test copy alone, `env.test`) and the secret `RECORDS_KEY` is missing.
  Play never depends on it: with the database down the last bans hold and the
  rest waits. Never send or keep where a player walked, an IP address, a
  device, a balance or past visits; never log a wallet, a name, the key or an
  answer. Its word to a city goes through the door (`door.ts` `orders()`), which
  never opens one for it. Anything new kept by wallet on the server goes in
  `Accounts.erase()`, or a deleted record leaves it behind. What it sends,
  keeps and for how long: `server/README.md`, "Records".
- Shared code the server bundles must stay free of DOM and scene code:
  `src/scripts/net/*` (except `client.ts`), `combat-sim.ts`. What a shot
  meets is `shotray.ts`, which `solids.ts` `rayBoxes()` runs.
  The server's type check (`npm run check --prefix server`, in the "Deploy
  game server" Action) follows type-only imports too: a rules file names a
  type from a drawing file's neighbour, never the drawing file (a crowd's
  `Idle` is `idle.ts`'s; `landmarks.ts` re-exports it), and
  `server/src/env.d.ts` declares the `import.meta.url` that `baked.ts` reads.
  `src/scripts/net/protocol.ts` is the wire format; bump `PROTOCOL` when it
  changes incompatibly.
- **On the branch with the homes** the city's online parts are one chunk (`netparts.ts`: the switch, multiplayer, the
  homes' doors), and the page's wallet start another (`walletstart.ts`).
- **A home with a deed** (`emporium-estate` only, `docs/deeds-check-plan.md`): the page sends its login to `GET /deeds/door` and gets
  one word back (`net/door.ts`, with what each says); `server/src/deeds.ts` proves the login, `chain.ts` reads the NFT's
  holder from PulseChain, `holders.ts` keeps the answer. Never an address in an answer or a log. A wallet is only ever
  asked for its address and a signed login: `wallet.ts` has no payment in it, and asks WalletConnect for no leave to send one.
- **All sixteen homes linked by one setting** (`docs/homes-link-plan.md`; off until `DEEDS_HOMES` is set): `net/deeds.ts` `linksOf()` makes the
  links from the collection's address and the numbers in `homenfts.ts` (nothing of the city in it: the server's start loads it);
  `server/src/linked.ts` says how each stands, once its NFT's own details say it's that home. `chain.ts` asks PulseChain in fours.
  `npm run deedcheck -- 0x…` looks a collection over with the same code.
- **Nobody's inside a linked home on their page's word**: `room.ts` `input()` asks `Deeds` by the login's wallet before it takes a place
  in one (`homepass.ts`), and puts anybody else back where they were. The made-up homes and the office aren't asked about.
- **Addresses** (the same branch, `docs/home-cards-plan.md`): a home's is `homeAddress()` (`deedhomes.ts`), an opening door's
  `addressOf()` (`deeddoors.ts`: its prompt and the fade), its number plate `doorplates.ts`, and the NFTs' cards
  `npm run homecards`.
- **Endswood Homes** (this branch's experiment, `docs/estate-agent-plan.md` step 1): the menu of the homes, a page of the hub opened by a
  button on its Map tab (`netparts.ts` `putHomes()`, so only a build with a game server has it): `homes-ui.ts`, its own chunk; which NFT is
  which home in `homenfts.ts` and what a home can say in `homesale.ts` (DOM-free); its styles `homes.css`, its pictures `src/assets/homes` (`npm run
  homethumbs`, off the NFT cards). Nothing's for sale yet, and it says so: no prices, no way to Mintra. *Take me
  there* is a waypoint (`hubHooks.map.pin()`, which takes a spot and a name).
- **The homes' office** (the same plan's step 2), Endswood Homes on the High Road (`shop-16`, the trade `homes` in `highroaddress.ts`): its
  door goes inside (below; `netparts.ts` joins it to the deeds' `prompts()` and `use()`), its window's cards are
  `homewindow.ts` (one mesh, one picture, `src/assets/homes-window.webp`, `npm run homethumbs`), drawn within 30 of it once the street's
  own chunk is in. `homeoffice.ts` writes its door and windows down rather than read the street's data (the test holds the two together),
  and nothing lazy but `netparts.ts` imports it, so it stays out of the boot. `netparts.ts` adds its place to `PLACES` as it
  loads, before the save is read. Stood at a window, the prompt is the card he's looking at (`cardLookedAt()`, off the camera), and opens
  that home's page. Its A-board (`BOARD`; the street's, by the pillar) has its name from the same picture as the cards.
- **Guns stay away indoors**: in the office, its show home and a deed's own home, `combat-sim.ts` `stow()` puts the one in hand away and
  lets none be drawn, on both sides (`indoors()` in `room.ts` as a player's place comes in, each frame in `netparts.ts`).
  Trying to draw says so; out in the street it's his to draw again, and nobody can hurt him for the first `PVP.safe` seconds unless he
  attacks first (`cameOut()`). All their doors are shut to somebody in a fight (`PVP.hideAfter`, `mayHide()`).
  Through any of them the page always says it jumped (`isJump()`, deeddoors.ts): by distance alone a slow page took it
  for a sprint, and the room now and then put its player back in the street.
- **The office's inside** (the same plan's step 2c): `officerect.ts` where it is (all the server needs: `homeInside()` says
  `homes:office` in it), `officeroom.ts` its layout, what he's looking at (`lookedAt()`: a picture, or a house on the model) and Marnie's
  lines, `officeroom3d.ts` its drawing (a chunk loaded with the first visit; its pictures one sheet, `homes-room.webp`, half the size on
  phones: `npm run homethumbs`), `office-ui.ts` the door, the prompts and the way out, through the homes' own fade and camera
  (`deed-ui.ts` `enter()`). `roompaint.ts` is the painting it shares with the homes' rooms. Safe as a home is, but anyone can go in,
  so the server keeps out whoever's in a fight (`PVP.hideAfter`) and protects whoever comes out (`cameOut()`); the page only says so
  (`multiplayer.ts` `fighting`). Marnie turns to whoever's near the desk (`agentFaces()`), nods (the crowd's `nod` row) and has a line for
  what he's done, once a visit (`visitLines()`, 50 letters at most, so one line on a phone). The picture he's looking at has a gold frame.
  Two players through a door together don't land on one spot: `arrivals.ts` `arrive()` gives each their own round it, by their number in
  the city (`mp.id`), clear of the walls. And anybody the camera's inside isn't drawn that frame (`remote.ts`, `onLens()`), as the crowd.
- **How each home stands in the menu** (`docs/homes-next-plan.md` round 2): `GET /deeds/homes` says all sixteen at once in the doors' own words
  (`yours`, `held`, `free`, `contract`), never whose; `yours` only to the login that holds it. The made-up ones are `net/deeds.ts`
  `pretendStands()`, those linked to an NFT `server/src/deeds.ts` `stands()`, kept as long as a door's answer and counted in the same limit. One
  that couldn't be checked is left out. The page reads it strictly (`net/door.ts` `readHomes()`), asks as the menu opens (not again for
  `FRESH`), puts it in where it stands (`homes-ui.ts` `fill()`), and says "Can't check now" rather than guess (`homesale.ts` `saysOf()`).
- **A home's locked front door** opens that home's page in the menu, with the server's reason at the top (`deed-ui.ts` `page`, `netparts.ts`,
  `homes-ui.ts` `door`). Not in a fight (`mp.fighting`), nor with no answer from the server: then it's the message alone.
- **The show home** (the same plan's step 2d): `showhome.ts` its paint chart, what he's looking at on it (`chartLookedAt()`) and its
  prompts; `showhome3d.ts` the chart, drawn (its picture `homes-chart.webp`, from the homes' cards: `npm run homethumbs`); the rooms are the
  homes' own (`deedroom3d.ts`, painted with `wear()`; stood in it, softly: only the colours of its corners change, over `PAINTING`).
  **See inside** on a home's page in the menu goes there in that home's colours from the office; from anywhere else it marks the way to
  the office and keeps them for when he gets there (`office-ui.ts` `wanted`). It stands behind the office underground (`SHOW_MID`), drawn one at a time with it, and
  walked as one with it (`bothRooms()`), so the fade between them changes nothing under his feet. `homeInside()` says `homes:show`
  there, so who's in one isn't seen in the other; the server has both as one safe place (`officeHas()`), so going between them is
  neither coming out nor going in.
- **The screen in one of these rooms, or a deed's home** (`roomscreen.ts`, `docs/homes-polish-plan.md`): the root's class `in-room`. The
  health, the gun slots, Guard, the gun's buttons and the grenades go (`homes.css`; only the screen's, the server's rule is its own), the
  prompt comes down over the touch buttons (`--pr-low`), and messages sit under the tick and the View button. The controls card waits
  till he's outside (`walk.ts` `cardFrame()`, `inSealed()`). The doors make the house door's sound (`rideTo()`'s last argument), and the
  street's as quiet as in Degen's house (`index.ts`, the ambience's `home`).
- **The hub's top line** (`hubLine()`, `netparts.ts`): "Paused" in the solo city; in a city with others "Online: you can still be hit", or
  "safe in here" in a home a deed opens. Nothing pauses for the others while a menu's open.
- **On the homes' Workers alone** (`emporium-estate`, `emporium-test`) a player logged in with a wallet may type a screen name, nobody else's
  (`docs/deeds-plan.md` "Screen names"; `names.ts`, `server/src/namebook.ts`, `namerules.ts`; the card's pages in
  `account-ui.ts`; Report in the player list, `PlayerInfo.typed`). Off without the `OWNER_WALLET` secret. The card also
  logs out everywhere and deletes the profile (from the game: its page says the play record kept with the wallet stays).
  Nothing else typed ever shows:
- Nothing typed by players ever shows: made-up names come from the word lists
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
  transaction, no gas; to the letter of ERC-4361, so a wallet can warn of a false site by itself, which is why it says "Ethereum
  account"); the server recovers the signer and issues a 30-day
  session token (only its hash is stored; the browser keeps it as
  `degen-city-account-v1`). One login covers everything: the room opens the
  wallet's own profile (the token rides in `hello`). A wallet's first login starts a fresh profile (no score,
  name or look carried over), and its look never overwrites the browser's
  own. The **Connect wallet** button sits in the header's tools (`.nav-account`,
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
  offline (while `SOLO` is true), the card offers Go online, and says why if
  the server turned them away.
- The site only shows the hub's Online tab when
  built with `PUBLIC_GAME_SERVER` (set by the Worker's build). Only pages in
  `ALLOWED_ORIGINS`
  (`server/wrangler.jsonc`) can connect.
- **Nobody plays alone** on a site with a game server (the owner's call, 2026-12-28: `SOLO` in `net/solo.ts`, false; true
  brings it all back): Single player, the switch below and the Online tab's Leave are hidden, and an Offline remembered
  from before counts for nothing. With no switch to show it, a player who loses his city is told (`lostNote()`, a toast
  that stays till he's back): a dropped connection rejoins by itself, full cities are tried every 10 s, and what the
  server closed on purpose (another tab, a ban, a log-in that has ended) waits for the Online tab's Rejoin.
- **The Online / Offline switch**, while `SOLO` is true (`online.ts`, `[data-online-switch]` in the
  mode header, remembered as `degen-city-online-v1`, online by default) is
  one choice for the whole city, and being online takes that choice and a
  wallet log-in (`onlineNow()`): without one the city is offline and says
  nothing, and pressing Online opens the log-in card. Logging in or out never
  changes the saved choice. Turned away by the server, the city goes offline
  and says why (`refuse()`), until Online is pressed again, another log-in or the next visit. Online: walking joins the shared city
  (`multiplayer.ts` connects only while walking). Offline: solo walking, and
  nothing calls the game server. Go online / Leave in the Online pill flip the same switch. Its
  dot: grey off, cyan ready, yellow joining, green in a city, red full or
  unreachable. It reads "On / Off" up to 900px wide; up to 420px only the
  current side shows (a tap flips it) and City / Walk are icons, so
  the mode header keeps the title.
- **Inviting friends** (the owner's ask, 2027-01-01; `net/invite.ts`, DOM-free, `tests/invite.test.ts`): **Invite friends** in
  the hub's Online tab, while in a city, gives a link to it, `?city=3`: a phone's share sheet, or copied ("Link copied"); "City
  full" when it is. Anybody with the link can use it, and it still takes a wallet log-in. The page asks `/play?city=3`, and the server (`cityFor()`, index.ts)
  asks that city itself how many are in it: with somebody there and room, in they go; full or empty, the first city
  with room as ever, and once he's on the street he's told ("Your friend's city is full or empty · you're in City 1"). The
  number goes from the address once he's in. From then on he asks for the city he was last in, so a dropped
  connection comes back to the same one if it has room. A city tells the Lobby its head count every 45 seconds as well as when
  somebody joins or leaves: before, one where nobody had come or gone for two minutes was taken as empty, and the next
  player was sent to a full city and had to try again.
- **A quicker way in** (2026-12-30, about 14.5 s to 12 on a machine with no
  graphics card): the city's files are named in the page's head, so they come
  beside the page's script (`scripts/preload-city.mjs`); the page asks the
  server for `/health?city` as it opens, which opens the next player's city
  (`door.ts` `ready()`) before he joins; and behind the title screen it's his
  street in The Trenches that's built and drawn, not Degen's house or the City
  view, with every other district after it (`makeReady()`, index.ts). Leaving
  that hidden drawing out altogether was tried: the wait came back as a 2.5 s
  freeze just after he's in.
- **The city up sooner** (2027-01-01, on a machine with no graphics card: it
  asks the server 0.8 s sooner, 1.5 s with a real connection's delay): the sums
  the city does as it loads, done quicker with the very same results (the kart
  track's line, the exits' crossings, the south's and the hills' heights, the
  tower blocks' lobbies), the boathouse's place baked, the crowd's moves worked
  out once, not twice. And what Multiplayer wants once the city's up, its own
  code and the streets round most starts, is named in the page's head too, with
  a low priority (`JOIN_FILES`, `scripts/preload-city.mjs`; a test holds the
  streets to `TRENCH_STARTS`).
- **The street he starts on, ready sooner** (2027-01-02; on such a machine, with a real connection's delay, in the
  city 15.0 s after opening the page, not 17.0 s, and moving smoothly 1.9 s sooner: the averages of 5 joins each):
  each page picks its own start as it loads (`myStart()`, `trenchstart.ts`). By the number the server gives, which
  isn't known till he's in, the street made ready was the wrong one fifteen times in sixteen. What's round it is asked for as the
  boot starts (`districts.ahead()`): the code fetched and the site worker told, a thread of its own, so it's done while the
  page does the rest; nothing's in the city till `load()` puts it there. And the first picture behind the loading screen is
  drawn from that street, as meant: the fly-in used to take the camera back over the city. Tried and left out, no quicker:
  the first picture smaller (it's each material's first use that takes the time, not the pixels), one drawn unseen
  earlier in the boot (1 s slower), the server asked before the first picture, and skipping it (in sooner, then the
  same time as stutter).
- **The street doesn't wait for the site worker** (2027-01-02; on such a machine, in the city 10.4 s after opening the
  page, not 13.4 s, and smooth about 1.4 s sooner: 4 joins each from the same starts). `districts.load()` waits till the
  worker has a district's sites too, 4 s at most, and on a slow machine the worker was still starting: every join sat
  those 4 s out, then built what's round him on the main thread in 0.15 s anyway (`works.want()`). The streets round a
  start now come in with `districts.loadNow()`, which doesn't wait, and lets go a wait already begun; the worker takes the
  rest when it's ready. Everything else still uses `load()`.
- **A part missing in an update** (2026-12-30): for some seconds after a
  deploy a file can answer 404 (24 s on the test server, old and new page
  taking turns). While the city loads, the page reloads to pick it up
  (`Base.astro`'s head), but only once `ready()` has fetched the page as it is
  now and every file it names; till then it asks twice a second and says the city
  is being updated. Once the 3D city is up (`data-view="3d"`),
  the part is asked for again instead: every `import()` goes through Vite's
  preload helper, which `scripts/retry-load.mjs` changes in the build to call
  the page's `__cityLoad`. In the city it tries for half a minute, then its
  caller hears it failed (`lazy.ts`'s toast; a district is asked for again);
  stepping in, for 7.5 s, then the page may reload. Nobody in the city is ever
  reloaded for a missing file. Before, a check joining as the estate updated was
  put back to the loading screen 2 s after getting in.
  Each update also carries the files of the version it replaces (2026-12-31,
  `scripts/keep-last.mjs`, the last step of the server's build: it fetches what
  the page that's up asks for), so an old page finds all its files whichever
  version answers, and nobody already in the city goes without a district.
  A new page can still meet the old version for a few seconds. A page and a
  server with different `PROTOCOL`s: the page reloads by itself, never once he's
  in the city. It knows as it opens: `/health?city` answers with the city's version
  (`door.ts` `version()`), the page has its own in its head (`game-server`), and
  one behind goes at once, before it loads the city (`OLD_PAGE`, at the door, catches
  the rest), and only when the page to be had is the server's version and each of
  its files has come once (`sw.js` keeps them, put on for it). A part
  missing while the city loads is asked for three times before the page reloads.
  In a copy of an update with new rules here (35 s, old and new answering at
  random), getting in took 15 to 24 s, 35 to 47 before; 10 with no update. No long cache
  time for `/_astro/`: Cloudflare puts the same one on a 404.
  `tests/reloads.test.ts`. An update of Vite that words its helper another way
  stops the build (`withRetry()`).
- **The server's start** (`server/src/door.ts`): Cloudflare turns away a Worker
  that takes over a second to load, and the city's walls and hills take longer
  (and crashed it outright without the golf course's baked ground). So a city
  loads inside its Durable Object as it opens (`City` in `room.ts`), with the
  site's baked data handed over first (`server/src/baked.gen.json`, written by
  `scripts/bake-server.mjs` in the server's build; not in the repo). Never import
  `room.ts`, or anything that loads `solids.ts`, from `index.ts`, the lobby, the
  profiles or the accounts.
- **The server's walls are the site's** (`server/src/walls.ts`, run by `door.ts` as a
  city opens): what `index.ts` and `walk.ts` do to the walls and the ground for everyone
  (the raceway's land, venue and masts, the sparring partners), done once for all the
  cities. A new step there goes in both: `tests/bootwalls.ts` reads the site's own code,
  and `tests/serverstart.test.ts` fails if the server lacks one. Walls a district adds as
  it's drawn still aren't known to the server.

- **Trying a branch**: `emporium-test` (`env.test` in `server/wrangler.jsonc`,
  `server/README.md` "A test copy") is a Worker of its own, so a test never
  overwrites the official one or its players. First deployed 2026-12-27, on
  the owner's go for the test only; the official one stays paused.

## Coming in (the owner's call, 2026-12-28)

What pressing **Play** on the title screen starts (Multiplayer, while `SOLO` is true). `index.ts`
`wake(true)` sets `multi` (and `.is-multi` on the root) for the visit:

- **On a street in The Trenches**, one of the sixteen pavement spots in `trenchstart.ts` (DOM-free,
  `tests/trenchstart.test.ts`: clear all round, open street ahead, 20 tiles apart). The browser picks its own at
  random as the page loads (`myNumber()`) and says it in the hello; the server gives him that one, or the next round with nobody
  there or about to be (`startFor()`, `welcome`'s `s`: one's kept for him till he moves, so two in at once never share); the districts within 40 tiles are
  loaded behind the loading screen. `?spawn=` still wins. The server brings the dead back to them too when they fall near
  (`SPAWNS`), and the 3 s of protection counts from the first move heard, not from the loading screen.
- **First person to start with** (`startWalking()`), every visit; V, R3, the wheel and the View button switch as ever.
- **No City view**: `stopWalking()` does nothing, the header's City / Walk buttons and "Back to City view" are put away
  (`pvp.css`), its keys leave Settings, and Esc opens and closes the menu.
- Getting started's "Head out" counts as done: he's out already.
- **Other players' shots** are heard from where they're fired, `SHOT_CARRIES` tiles off (gunsound.ts), further than any gun hits.
- **Hits and deaths are heard** from where they are: the round going in, a grunt from whoever lives, a yell from whoever
  dies unless it's the head or the neck (`pvp-view.ts`, `combat.ts` `foeHit()`; docs/sound-plan.md "The recordings").
- **Sound comes on with Play** (the owner's call, 2026-12-29), so somebody running up is heard: the page makes the audio
  context in that tap, `wake()` hands it to `soundlazy.ts` `start()`. Turned off in Settings it stays off, that visit and
  the next (`quiet` in the settings record); Settings on the title screen says what Play will do.

## PvP (the owner's call, 2026-12-27: everywhere, full gore)

- Online only: the single-player city has none of it, and `pvp-view.ts`,
  `gore.ts` and `pvp.css` load only with multiplayer.
- **The rules are `pvp-sim.ts`'s** (DOM-free, `tests/pvp.test.ts`): the numbers
  (`PVP`), a body as six boxes (`hitBody()`: limbs x0.75; a car's or an
  aircraft's box lets half through), the last second of snapshots (`at()`), what
  comes off (`gore()`), health, deaths and protection (`createPvp()`), where you
  come back (`pickSpawn()`, among `PLACES` at street level).
- **The guns against players** are `GUNS` and `landed()` there too (the owner's
  picks, 2026-12-27), never `weapons.ts`'s damage, which the practice targets
  go by. Fast kills (hits to the body up close: Rifle 4, SMG 8, Belt Feeder 5,
  Tri-Tap 5, Hand Cannon 2, Long Shot 2), any bullet to the head kills from any
  distance, the Street Sweeper kills in one blast within about two tiles (its
  pellets count double on the head, so a stray one doesn't kill), and each gun
  weakens past its own distance, measured from the shooter, not the camera.
- **The server decides** (`room.ts` "Player against player"). The shared sim asks
  it who a shot meets (`SimOptions.foe`); it looks where the shooter's screen had
  everyone (`rt` in the controls, at most half a second back), and only allows a
  hit somebody could see from where the shooter stands (`clearShot()`: the camera
  looks over walls). Fists are `swing()`. Events: `'w'` a wound, `'d'` a death,
  `'b'` back; the `spawn` message stands you somewhere. The dead can only talk. Put out of the city while dead
  (a ban, a log-in that ended), he's stood up where he fell, on his own (`leave()` in `pvp-view.ts`).
- **On screen** (`pvp-view.ts`): health, red edges and an arrow to whoever hit
  you, the kill feed, the death card; `walk.die()` / `rise()` take him out of
  whatever he's in and stand him up again, the camera on his body meanwhile
  `deathcam.ts`'s (in this chunk, not the boot's). The wallet card's hooks and the
  online switch are wired in `multiplayer.ts` for the same reason. Tags go yellow while protected.
  His own safe seconds (out of a home's or the office's door, back from the dead, just joined) count down in a yellow box over him (`.pvp-safe`, clear of the step-done and badge banner: under it, or beside it in a window under 620px high): the
  server's count, the last number in `me`, and never a moment more (`safeLeft()`). Just joined, a slow machine reads
  the server's first messages 1-2 s late, so they're counted by his own clock from sending where he is the first time, which is when
  the room starts them (`pvp.arrived()`, `createArrival()`), and never said to be more than that. Hidden in a home or the office, where he's safe anyway.
  On an upright phone the health sits on the left under the readouts, and drops a row (`pvp.css`) while a way is marked, or
  flying on one under 360 wide, where the flight readout has the row under Get out; the controls' card goes under it.
- **Grenades** (the owner's call, 2026-12-28: two each life, refilled when you
  come back; cars stay as they are). The rules are `grenade.ts`'s (DOM-free,
  `tests/grenade.test.ts`): the throw (`toss()`), the flight in fixed ticks off
  walls and over the city's ground (`flyGrenade()`, `grenadeWorld()`), the blast
  by distance (`BLAST`: death in the open within about four tiles, nothing past
  8; drawn to match, `BIG` in `nadeview.ts`), what covers you (`exposed()`: a wall saves you, low cover part of you, and a parked car, bike or kart is either, `cover.ts`, as it is to shots; it bounces off them too) and
  what comes off (`blastGore()`). The browser asks (`nade`, on foot only) and the
  server throws it from where it has you, sends the start (`'g'`), flies it and
  says where it went off (`'x'`); every browser flies the same one from the same
  rounded numbers. A blast hurts everyone near it, whoever threw it too (their own:
  a death, no kill, on the boards as well), and the dummies and drones; never the
  crowd, traffic or buildings. Weapon `-2` in `'w'` and `'d'`. The last number
  in a snapshot's `me` is how many you've left.
- **The finishing move** (the owner's call, 2026-12-28: a neck snapped from behind,
  whatever their health; the one doing it can be hurt meanwhile). The rule is
  `finish.ts`'s (DOM-free, `tests/finish.test.ts`), read by the browser to offer it (F,
  Y or a tap on "Snap neck") and by the server to allow it (`finish()` in `room.ts`):
  close behind them and facing them where his screen had them, both on foot and on the
  ground, nothing between, room to stand. Running up to somebody is heard (`stepLoud()`: a sprint from about
  13 tiles, a run from about 9; walking, crouching and aiming make no sound), a step at a
  time from `remote.ts`, and from the side they're on by the way you're looking, duller from behind (`heardFrom()`;
  `sfx()`'s `from` in `sound.ts`, on the ground they're on, `stepOf()` in `footsteps.ts`: a mono speaker, as many phones have, only gets how loud and how dull). `'n'` starts it: the server holds the two where
  they are, neither can fight, and after 1.5 s it's a death by weapon `-3` (no blood).
  Either of them killed or gone first: `'u'`, and the other's free; leaving with a hand
  over your mouth is still a kill. Everyone's screen draws the two with figures of its
  own (`finishview.ts`), the real ones out of sight; the two in it watch it through
  `walk.die()`'s hook and are stood up again with `rise()`.
- **Homes are safe** (`homeInside()`, `deeddoors.ts`): a home's room is under the
  street, where nothing here stops a shot, so nobody inside one hurts anyone, or is
  hurt, and no grenade's thrown there (`indoors()` in `room.ts`; `pvp.onFoot`).
- **Throwing**: B, LB with a gun out and not aiming, or the button by Crouch on a
  touch screen (`pvp-view.ts` `place()`: over it, beside it on a phone on its side).
  `keymap.ts` lists it; a build without a game server leaves it out. The arm is
  `nadeview.ts` `throwArm()`, laid on through `walk.layer` (you) and remote.ts (the
  others); the fireball, smoke, rubble and scorch are instanced meshes there, no
  lights. A blast rolls the camera, never turns it. It's heard `BLAST_CARRIES` tiles off, from where it went off (gunsound.ts). Reduced motion: one still puff.
- **The blood** (`gore.ts`): drops, meat and stains are one instanced mesh each,
  bodies are figures of their own (8 at once, 3 on phones, 25 s each); a bone is
  shut to take a limb off. Under reduced motion nothing flies.
