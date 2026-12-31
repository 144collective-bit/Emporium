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

export const preloadCity = (baked) => ({
  name: 'preload-city',
  hooks: {
    'astro:build:done': ({ dir }) => {
      const dist = fileURLToPath(dir);
      const files = readdirSync(join(dist, '_astro'));
      const city = files.filter((f) => /^city3d\.[\w-]+\.js$/.test(f));
      if (city.length !== 1) throw new Error(`preload-city: ${city.length} city3d files in the build, one expected`);
      const links = importsOf(city[0], (f) => readFileSync(join(dist, '_astro', f), 'utf8')).map((f) => `<link rel="modulepreload" href="/_astro/${f}">`);
      if (files.includes(baked)) links.push(`<link rel="preload" as="fetch" crossorigin href="/_astro/${baked}">`);
      const page = join(dist, 'index.html');
      const html = readFileSync(page, 'utf8');
      if (!html.includes('</head>')) throw new Error('preload-city: no head in index.html');
      writeFileSync(page, html.replace('</head>', () => links.join('') + '</head>'));
    },
  },
});
