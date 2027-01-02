// The city's own code named in the page's head (an Astro integration, astro.config.mjs): without it the browser learns
// of its hundred-odd files only once the page's script has come and run, with it they come beside that script. The
// baked data (baked.ts) too. Only what `import('../scripts/city3d/index')` brings at once, not what the city loads later.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Every file `entry` imports as it loads, itself first: `read` gives a file's code */
export function importsOf(entry, read) {
  const all = new Set([entry]);
  for (const f of all) for (const m of read(f).matchAll(/(?:\bfrom|\bimport)\s*["']\.\/([\w.-]+\.js)["']/g)) all.add(m[1]);
  return [...all];
}

/**
 * What Multiplayer asks for once the city's built, whoever joins (the chunks' names): its own code, and the streets most
 * of The Trenches' starts stand among (trenchstart.ts; tests/preloadcity.test.ts holds the list to them). Fetched with
 * a low priority after the city's own files, they're there by the time they're wanted.
 */
export const JOIN_STREETS = ['uptown3d', 'viaduct3d', 'turnlanes3d', 'streetwear3d', 'rural3d', 'trenchsites3d', 'nightmarket3d', 'riversidesites3d'];
export const JOIN_FILES = ['netparts', ...JOIN_STREETS];

/** `join`: the chunks named above, in a build with a game server */
export const preloadCity = (baked, asked = []) => ({
  name: 'preload-city',
  hooks: {
    'astro:build:done': ({ dir }) => {
      const dist = fileURLToPath(dir);
      const files = readdirSync(join(dist, '_astro'));
      const city = files.filter((f) => /^city3d\.[\w-]+\.js$/.test(f));
      if (city.length !== 1) throw new Error(`preload-city: ${city.length} city3d files in the build, one expected`);
      const read = (f) => readFileSync(join(dist, '_astro', f), 'utf8');
      const first = importsOf(city[0], read);
      const links = first.map((f) => `<link rel="modulepreload" href="/_astro/${f}">`);
      const later = new Set();
      for (const name of asked) {
        // (a chunk of the name that imports nothing of its own is a part two chunks share: the one that's asked for is the bigger)
        const [own] = files.filter((f) => f.startsWith(`${name}.`) && f.endsWith('.js')).sort((a, b) => read(b).length - read(a).length);
        if (!own) throw new Error(`preload-city: no ${name} file in the build`);
        for (const f of importsOf(own, read)) if (!first.includes(f)) later.add(f);
      }
      if (files.includes(baked)) links.push(`<link rel="preload" as="fetch" crossorigin href="/_astro/${baked}">`);
      for (const f of later) links.push(`<link rel="modulepreload" fetchpriority="low" href="/_astro/${f}">`);
      const page = join(dist, 'index.html');
      const html = readFileSync(page, 'utf8');
      if (!html.includes('</head>')) throw new Error('preload-city: no head in index.html');
      writeFileSync(page, html.replace('</head>', () => links.join('') + '</head>'));
    },
  },
});
