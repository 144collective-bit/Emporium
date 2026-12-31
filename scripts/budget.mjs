// Budgets that fail the build (performance phase 2): what a visitor downloads before the city
// is up, held to fixed sizes. Run after `astro build` (`npm run budget`); the "Build site" Action
// runs it, so a change that makes the start heavier than this fails before it reaches the site.
// Raise a budget only on purpose (and say why in the commit), never just to get a build through.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

/** Kilobytes, gzipped (what goes over the wire) */
const BUDGETS = {
  /** The homepage's HTML */
  page: 110,
  /** The script the page starts with, and everything it imports straight away */
  pageJs: 8,
  /**
   * The 3D city's code before it's up: its chunk and everything that chunk imports straight away (raised from 640
   * on purpose for Uptown's plaza, finance plan Phase 3: its solids, trees, lamps and people must be there at the
   * boot; its drawing and drawing-only data are Uptown's own chunk's; and from 642 for Uptown's redesign, Phase 5,
   * the owner's call: the traffic's routes round its new streets (baked, 5 KB), the street plan and the slim towers
   * (4 KB), the lay-bys' cars and the alleys' solids (2 KB), its streets' asphalt and lamps at the boot (2 KB); and
   * from 654 for Phase 6, the owner's picks: Sector 7 Tower as a place (its spot, the lift and walking on the sky
   * deck), Uptown's joggers and cyclists in the crowd, its sound and the executive helicopter's flight (2 KB); the
   * tower's drawing, the night lights and the bikes are Uptown's own chunk's; and from 658 for the river four times
   * as wide, docs/river-plan.md step 1, the owner's call: its natural shape (river.ts), the water's mesh and its banks
   * (world.ts), the walls the cars stop at and the traffic's new routes without the avenue bridges (3 KB): the water
   * is seen from the home view, so it's drawn at the boot; and from 662 for step 2, the owner's design: Harbour
   * Bridge as a place (its towers, deck, cables and stays, harbour3d.ts, 4 KB) and the water lowered under the
   * streets (the banks' slopes and quay walls): a landmark seen from the home view, drawn at the boot as Liberty
   * Bridge is; and from 666 for step 4, the owner's picks: more boats (the lane boats doubled, the police launch, the
   * river's life loaded as you approach) and the river bus's stops as places (their gangways' prompts, the railings
   * and the promenades' lamps, trees and benches opening round them, the stops on the world map), 2 KB: the boats,
   * the landings, the bus's loop, its timetable and its rides are their own chunks'; and from 670 for Southbank
   * Docks' port, docs/docks-plan.md Phase 3, the owner's go: what the boot must know of it, 3 KB (the cranes',
   * stacks', sheds' and yards' solids, the Harbour Master as a place, the dry dock cut into the quay at the boot);
   * its drawing is the docks' chunk); and Sunridge (docs/suburb-plan.md, the owner's call: "raise the limit when
   * needed, we want quality"): its streets, blocks, wall and lamps in the street plan and the traffic's routes round its
   * loop (about 8 KB, less the 5 KB the baked data's makers gave back when they folded out of the browser's code);
   * and from 680 for the Neon Mile (docs/strip-plan.md, the owner's go: "raise the budget") meeting the menu plan's
   * kit and the blend plan's ground on main: its resorts, landmarks and monorail as places, its solids and its traffic;
   * and from 690 for Southfield (docs/blend-plan.md Phase 5a, under the owner's standing call to raise it when needed):
   * its streets, blocks, solids, lamps, trees and people in the boot and the traffic's routes round its yards' ring;
   * and from 700 for the raised highway (docs/highway-plan.md Phase 1b, under the owner's standing call): the
   * viaduct's shape and its exits' ramps, which the land use, The Trenches and Westlake Park read at the boot;
   * and for the views plan on main (docs/views-plan.md Phases 1-4, under the same standing call): one camera system
   * for every vehicle, ride, race and the ring, and the control card's hooks in walk mode (the key table itself is
   * its own chunk); the two together from 720; and from 730 for Endswood Estate (docs/estate-plan.md Phases 2-5,
   * under the same standing call): its streets' routes, its blocks' and street level's solids, and its decks walked on;
   * and from 740 on purpose (the owner's call, 2026-11-18): main had grown to 739.8 with the south's re-laying, and
   * the stability plan's tier by the graphics, its step-down order and the texture keys (gputier.ts, quality.ts,
   * texscope.ts: ~1.7 KB, which must run before the city builds) took it over; the ?fps-only texture breakdown went
   * to its own chunk (texrows.ts) first; and from 750 to 760 on purpose (the owner's call, 2026-11-19, "raise it to
   * 760"): main stood at 749.9 and Crestmont's ground fixes took it to 750.7 (the hills' grass grid's lines on every
   * level and finer where the hills curve, the drives graded from their roads, the reservoir's basin; what only the
   * chunks read went to drawn.ts and the searches were baked first), leaving room for the premium upgrade's phases;
   * the wardrobe plan's Phases 1-8 (docs/wardrobe-plan.md, raised for it on its own branch the same day, the owner's
   * call) take about 8 of that room: the player's figure draws every piece he can wear at the boot (wardrobe.ts), the
   * crowd dresses by district (crowdlook.ts); the fitting room is its own chunk; and from 760 to 765 on purpose (the
   * owner's call, 2026-11-20): with the wardrobe merged the boot stood at 758.8, and the inventory's Phase 5 (the
   * energy drink, the nitro, the flyers and their boosts, boosts.ts and the sellers, read by tycoon.ts and walk.ts at
   * the boot) took it to 760.7, leaving about 4 KB for the next small feature; and from 765 to 770 on purpose (the
   * owner's call, 2026-11-20, "Raise it to 770 KB"): Crestmont's premium upgrade's Phases 4-5 (THE ASTERLY, the coral
   * pair, the cable car's stations and doors, the Belvedere and the glasshouse, their places, doors and solids, read
   * by the boot's places, map and walk-in doors) took it to 765.0; what only the chunks read is in them; and Northgate Air Base's
   * (the owner's calls, 2026-11-20, docs/military-plan.md): its lines, solids, lamps, keep, look and sound at the boot,
   * about 4.5 KB, its drawing-only data in its chunks' airbasedress.ts; and from 770 to 775 on purpose (the owner's call,
   * 2026-11-21, "Raise it to 775 KB"): the boot stood at 769.8 with Northgate's and Sunridge's latest, and Endswood's
   * brutalist band on the wall atlas (docs/brutalist-plan.md Phase 1, painted at the boot with the rest of the atlas)
   * took it to 770.3 (the far aircraft moved to a chunk of their own to make room first); the same day the owner raised
   * it for the settings too ("raise the boot budget to 772 KB for the settings", docs/settings-plan.md): the settings
   * record and its store (settings.ts, settings-store.ts: the tier, time, sky and labels are read before the city is
   * built), about 1.2 KB, inside the 775; the Settings tab's rows, pickers and screen are their own chunks
   * (settings-rows.ts, settings-ui.ts); and Northgate's visitors' stair (Phase 6, the owner's call: its floor in the
   * ground's layers and its rails in walk.ts, both at the boot), about 0.5 KB, inside the 775 too
   */
  bootJs: 775,
  /** Any one piece loaded later (a feature, when it's used) */
  lazyJs: 60,
  /**
   * Any one piece of the wallet's log-in library (`wallet-*`, named apart in astro.config.mjs): only in a build with
   * a game server (the Worker's, workers.dev), loaded only when someone connects a wallet. Its own budget, on purpose
   * (the owner's call, 2026-11): @walletconnect's core alone is 112 KB, which had held the Worker's build at lazyJs
   */
  walletJs: 120,
  /**
   * Any one piece of the video editor's media library (`media-*`, named apart in astro.config.mjs): loaded only by
   * `?editor`, which is shut on the public site, so no visitor to the game downloads it. Its own budget, on purpose
   * (docs/editor-plan.md, 2026-12-25): the AAC encoder, for browsers that have none, is about 290 KB
   */
  mediaJs: 320,
  /** All the CSS */
  css: 60,
  /**
   * The textures made at build time (scripts/bake-textures.mjs), as phones fetch them (KTX2, already compressed).
   * Raised from 2300 on purpose (the owner's call, 2026-11): with every one of the 118 phone textures baked (as most
   * bakes now do: a texture is only left to paint when its noon and midnight runs differ), the set is about 2340 KB,
   * which held the Worker's build red on main. Raised again on purpose (the owner's call, 2026-11-14: the stability
   * plan's Phase 4.3): the districts' textures are baked too, 189 a set (3282 KB for phones, 4729 for the rest), a
   * download about 0.9 MB (phones) to 1.3 MB bigger that took the desktop's painted textures from 55 to 12 MB on the
   * GPU
   */
  texLow: 3450,
  /**
   * ... and as everyone else does. From 4950 to 4955 on purpose (the owner's call, 2026-11-20): main alone at 4942.9,
   * Northgate Air Base's signs' atlas (cut to its three rows, 1024 by 192) took the merge to 4952.1
   */
  texFull: 4955,
  /** Their transcoder (three's Basis wasm and its script) */
  transcoder: 300,
  /**
   * The motion capture's core pack (`clips.bin`, fetched when walking starts; raw bytes: the server doesn't
   * compress it). Delta-coded since the revamp's Phase 1 (docs/animation-revamp-plan.md): 495 KB where plain
   * 16-bit numbers made 703; room for Phase 2's takes; down from 660 with the polish plan's Phase 8, which moved
   * the crouched walks, the standing jumps and the stairs climb into packs fetched on first use (464 KB left)
   */
  mocap: 600,
  /** The recordings (src/assets/audio), raw, fetched only once sound is on (docs/sound-plan.md, the owner's call: "up to about 2 MB", then "up to 4 MB", 2026-12-29) */
  audio: 4096,
  /** Those packs together (`clips-crouch.bin`, `clips-jumps.bin`, `clips-stairs.bin`: mocap-load.ts `LAZY_PACKS`) */
  mocapLazy: 120,
  /** The crowd's pack (`clips-crowd.bin`, fetched at the boot and swapped into the crowd's rows: crowdclips.ts) */
  mocapCrowd: 80,
};

const dist = process.argv[2] ?? 'dist';
const astro = join(dist, '_astro');
const gz = (file) => gzipSync(readFileSync(file)).length / 1024;
const read = (name) => readFileSync(join(astro, name), 'utf8');
const files = readdirSync(astro);

/** A chunk and the chunks it imports statically (`from"./x.js"`, `import"./x.js"`), all the way down */
function closure(start) {
  const seen = new Set();
  const walk = (name) => {
    if (seen.has(name)) return;
    seen.add(name);
    for (const m of read(name).matchAll(/(?:from|import)\s*["']\.\/([\w.-]+\.js)["']/g)) walk(m[1]);
  };
  start.forEach(walk);
  return seen;
}
const sum = (names) => [...names].reduce((s, n) => s + gz(join(astro, n)), 0);

const html = readFileSync(join(dist, 'index.html'), 'utf8');
const entries = [...html.matchAll(/<script[^>]*type="module"[^>]*src="\/_astro\/([\w.-]+\.js)"/g)].map((m) => m[1]);
const page = closure(entries);
const city = files.find((f) => /^city3d\.[\w-]+\.js$/.test(f));
if (!city) throw new Error('no city3d chunk in ' + astro);
const boot = closure([city]);
for (const n of page) boot.delete(n);
const later = files.filter((f) => f.endsWith('.js') && !boot.has(f) && !page.has(f));
/** The wallet's pieces (astro.config.mjs names them `wallet-*`), held to their own budget; the rest are lazyJs's */
const wallet = later.filter((f) => f.startsWith('wallet-'));
const media = later.filter((f) => f.startsWith('media-'));
const lazy = later.filter((f) => !f.startsWith('wallet-') && !f.startsWith('media-'));
const biggest = (names) => names.map((f) => [f, gz(join(astro, f))]).sort((a, b) => b[1] - a[1])[0] ?? ['-', 0];
const biggestLazy = biggest(lazy);
const biggestWallet = biggest(wallet);
const biggestMedia = biggest(media);
const css = files.filter((f) => f.endsWith('.css'));
/** On CI the texture sets must be there (scripts/bake-textures.mjs ran): a row goes red without them */
let missingTex = false;
// The city's baked data (baked.ts: the routes and the rest, one hashed JSON file fetched beside the boot's code)
const bakedFile = files.find((f) => /^baked\.[\w-]+\.json$/.test(f));

const rows = [
  ['page', gz(join(dist, 'index.html')), 'index.html'],
  ['pageJs', sum(page), [...page].join(' ')],
  ['bootJs', sum(boot), [...boot].join(' ')],
  ['lazyJs', biggestLazy[1], `${biggestLazy[0]} (the biggest of ${lazy.length})`],
  ['walletJs', biggestWallet[1], wallet.length ? `${biggestWallet[0]} (the biggest of ${wallet.length})` : '(none: no game server in this build)'],
  ['mediaJs', biggestMedia[1], `${biggestMedia[0]} (the biggest of ${media.length})`],
  ['css', sum(css), `${css.length} files`],
  ['baked', bakedFile ? gz(join(astro, bakedFile)) : 0, bakedFile ?? '(none: the city would work its data out itself)'],
];
// The textures made at build time, if they were (without them the city paints its own, as before)
const tex = html.match(/<script type="application\/json" id="city-tex">(.*?)<\/script>/s);
if (tex) {
  const { transcoder, sets } = JSON.parse(tex[1]);
  const bytes = (set) => [...new Set(Object.values(sets[set]).map((t) => t.file))].reduce((s, f) => s + readFileSync(join(astro, f)).length, 0) / 1024;
  const tdir = join(astro, transcoder);
  rows.push(['texLow', bytes('low'), `${Object.keys(sets.low).length} textures`]);
  rows.push(['texFull', bytes('full'), `${Object.keys(sets.full).length} textures`]);
  rows.push(['transcoder', readdirSync(tdir).reduce((s, f) => s + gz(join(tdir, f)), 0), transcoder]);
} else if (process.env.CI) {
  // A build on CI without them is a bake that failed (the Action's and the Worker's builds run it): red, not silent
  rows.push(['texLow', 0, '(no textures made at build time: the bake did not run or failed)']);
  rows.push(['texFull', 0, '(no textures made at build time)']);
  missingTex = true;
} else console.log('(no textures made at build time: the city paints them)');
// The motion capture's core pack (named by its contents), raw: any other pack is fetched on first use
const mocap = files.filter((f) => /^clips\.[\w-]+\.bin$/.test(f));
if (mocap.length) rows.push(['mocap', mocap.reduce((s, f) => s + readFileSync(join(astro, f)).length, 0) / 1024, `${mocap.join(' ')} (${mocap.map((f) => gz(join(astro, f)).toFixed(0)).join(' ')} KB gz)`]);
const lazyPacks = files.filter((f) => /^clips-(crouch|jumps|stairs)\.[\w-]+\.bin$/.test(f));
if (lazyPacks.length) rows.push(['mocapLazy', lazyPacks.reduce((s, f) => s + readFileSync(join(astro, f)).length, 0) / 1024, `${lazyPacks.join(' ')} (${lazyPacks.map((f) => gz(join(astro, f)).toFixed(0)).join(' ')} KB gz)`]);
const audio = files.filter((f) => f.endsWith('.mp3'));
if (audio.length) rows.push(['audio', audio.reduce((s, f) => s + readFileSync(join(astro, f)).length, 0) / 1024, `${audio.length} recordings`]);
const crowdPack = files.filter((f) => /^clips-crowd\.[\w-]+\.bin$/.test(f));
if (crowdPack.length) rows.push(['mocapCrowd', crowdPack.reduce((s, f) => s + readFileSync(join(astro, f)).length, 0) / 1024, `${crowdPack.join(' ')} (${crowdPack.map((f) => gz(join(astro, f)).toFixed(0)).join(' ')} KB gz)`]);
let failed = false;
for (const [key, kb, what] of rows) {
  // (a row with no budget is for information: it never fails the build)
  const info = !(key in BUDGETS);
  const over = (!info && kb > BUDGETS[key]) || (missingTex && key.startsWith('tex'));
  failed ||= over;
  const of = info ? '        ' : ` of ${String(BUDGETS[key]).padStart(4)}`;
  console.log(`${over ? 'OVER' : info ? 'info' : 'ok  '} ${key.padEnd(10)} ${kb.toFixed(1).padStart(7)} KB${of} KB${key.startsWith('tex') || key.startsWith('mocap') ? '   ' : ' gz'}  ${what}`);
}
if (failed) {
  console.error('A budget is blown (scripts/budget.mjs): make the start lighter, or load the new part when it is used.');
  process.exit(1);
}
