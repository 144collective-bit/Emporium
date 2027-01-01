import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { createHash } from 'node:crypto';
import { bake, splitBaked } from './scripts/bake.mjs';
import { JOIN_FILES, preloadCity } from './scripts/preload-city.mjs';
import { retryLoad } from './scripts/retry-load.mjs';

// The city's data worked out once here, not in every visitor's browser (src/scripts/city3d/baked.ts)
const SPLIT = splitBaked(await bake());
const BAKED = JSON.stringify(SPLIT.main);
// One hashed JSON file under /_astro/ (named by its contents like the code, so the service worker and a year's
// caching keep it: polish plan Phase 4); the page carries only its address. Not JavaScript, so scripts/budget.mjs
// counts it on its own row, not in the boot's code.
const BAKED_FILE = `baked.${createHash('sha256').update(BAKED).digest('base64url').slice(0, 8)}.json`;
// Each key baked apart (bake.mjs `APART`: the new interchanges' traffic) in a hashed file of its own, fetched only
// where it's asked for (baked.ts `bakedApart()`)
const APART = Object.entries(SPLIT.apart).map(([key, v]) => {
  const source = JSON.stringify(v);
  return { key, source, file: `${key}.${createHash('sha256').update(source).digest('base64url').slice(0, 8)}.json` };
});
/** Writes the baked data into the build next to the code */
const bakedAsset = () => ({
  name: 'city-baked-asset',
  apply: 'build',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: `_astro/${BAKED_FILE}`, source: BAKED });
    for (const a of APART) this.emitFile({ type: 'asset', fileName: `_astro/${a.file}`, source: a.source });
  },
});

// The owner's test phase: everything in the city's game free for a limited time. false ends it.
const FREE_FOR_NOW = true;

export default defineConfig({
  site: 'https://degenemporium.com',
  integrations: [sitemap(), preloadCity(BAKED_FILE, process.env.PUBLIC_GAME_SERVER ? JOIN_FILES : [])],
  vite: {
    plugins: [bakedAsset(), retryLoad()],
    define: {
      __CITY_BAKED_URL__: JSON.stringify(`/_astro/${BAKED_FILE}`),
      __CITY_BAKED_APART__: JSON.stringify(Object.fromEntries(APART.map((a) => [a.key, `/_astro/${a.file}`]))),
      // (the build has its baked data: what only works it out leaves the browser's code, baked.ts `BUILT`)
      __CITY_BUILT__: 'true',
      // Free play (src/scripts/city3d/freeplay.ts): everything in the city's game costs nothing. The owner's test
      // phase (2026-11, "everything is free for a limited time"): on in every build of the site, the live one too.
      // To end it, set FREE_FOR_NOW to false at the top of this file (PUBLIC_FREE_PLAY=1 still turns it on for a test build).
      __FREE_PLAY__: JSON.stringify(FREE_FOR_NOW || process.env.PUBLIC_FREE_PLAY === '1'),
    },
    build: {
      rollupOptions: {
        output: {
          // three.js on its own: it changes far less often than the city, so a return visit after a
          // deploy usually still has it cached (its file name only changes when three does)
          manualChunks: (id) => (/node_modules\/three\/(build|src)\//.test(id) ? 'three' : id.includes('vite/preload-helper') ? 'preload' : undefined),
        },
      },
    },
    // The wallet's log-in library (@walletconnect and what it brings in: only in a build with a game server, the
    // Worker's, loaded when someone connects a wallet) is named apart, `wallet-*`, so scripts/budget.mjs holds it to a
    // budget of its own (the owner's call, 2026-11): a chunk made of nothing but packages, none of them three.js's,
    // Astro's or Vite's. Every other chunk keeps Astro's own name (its `cleanChunkName()`: anything unsafe made `_`).
    // (The client's chunk names are only taken from here: Astro sets its own over the top-level output's)
    environments: {
      client: {
        build: {
          rolldownOptions: {
            output: {
              chunkFileNames: (chunk) => {
                const ids = chunk.moduleIds.filter((id) => !id.startsWith('\0'));
                // (the video editor's media library, docs/editor-plan.md: `media-*`, on a budget of its own too)
                const media = ids.length > 0 && ids.every((id) => /\/node_modules\/(mediabunny|@mediabunny)\//.test(id));
                const wallet = !media && ids.length > 0 && ids.every((id) => id.includes('/node_modules/') && !/\/node_modules\/(three|astro|@astrojs|vite)\//.test(id));
                return `_astro/${media ? 'media-' : wallet ? 'wallet-' : ''}${chunk.name.replace(/[^\w.\-/]/g, '_')}.[hash].js`;
              },
            },
          },
        },
      },
    },
  },
});
