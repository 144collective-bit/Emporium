// The deeds' list of homes (docs/deeds-plan.md Phase 1): `npm run deedhomes` adds any house the city has gained to
// src/data/deed-homes.json, after those already there, and writes docs/deeds-homes.md for reading. It never changes or
// drops a home that's in the list: if the city no longer agrees with one, it says which and writes nothing.
import { build } from 'esbuild';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const LIST = 'src/data/deed-homes.json';
const dir = mkdtempSync(join(tmpdir(), 'deedhomes-'));
const out = join(dir, 'homes.mjs');
const city = resolve('src/scripts/city3d');
await build({
  stdin: { contents: `import './golfbake';\nexport { cityHomes } from './deedhomesfrom';\nexport { KIND_NAMES } from './deedhomes';`, resolveDir: city, loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'error',
});
const { cityHomes, KIND_NAMES } = await import(pathToFileURL(out).href);
rmSync(dir, { recursive: true, force: true });

const now = cityHomes();
const was = existsSync(LIST) ? JSON.parse(readFileSync(LIST, 'utf8')) : [];
const byId = new Map(now.map((h) => [h.id, h]));
// (a street's numbers were given when its homes were listed: a new house takes the next one, and nobody's changes)
const same = (a, b) => b && ['kind', 'area', 'street', 'door', 'out', 'box'].every((k) => JSON.stringify(a[k]) === JSON.stringify(b[k]));
const wrong = was.filter((h) => !same(h, byId.get(h.id)));
if (wrong.length) {
  console.error(`The city no longer agrees with the list; nothing written:\n${wrong.map((h) => `  ${h.id} (${h.street}): ${byId.has(h.id) ? 'moved or changed' : 'gone'}`).join('\n')}`);
  process.exit(1);
}
const known = new Set(was.map((h) => h.id));
const all = [...was];
for (const h of now.filter((q) => !known.has(q.id))) all.push(was.length ? { ...h, no: Math.max(0, ...all.filter((q) => q.street === h.street).map((q) => q.no)) + 1 } : h);
writeFileSync(LIST, `[\n${all.map((h) => JSON.stringify(h)).join(',\n')}\n]\n`);

const areas = [...new Set(all.map((h) => h.area))];
const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const md = [
  '# The homes a deed can open',
  '',
  '> Written by `npm run deedhomes` from `src/data/deed-homes.json`; don\'t edit it by hand. The plan: [deeds-plan](deeds-plan.md).',
  '',
  `**${all.length} homes** on ${new Set(all.map((h) => h.street)).size} streets. A home's **ID** is for good: it's what a deed holds. Its **number** only tells it from`,
  'the others on its street in a list; it never shows on a sign. "At" is its front door on the city\'s map (x, z).',
  '',
  '| Area | Kind | Homes |',
  '|---|---|---|',
  ...areas.flatMap((a) => [...new Set(all.filter((h) => h.area === a).map((h) => h.kind))].map((k) => `| ${a} | ${KIND_NAMES[k]} | ${all.filter((h) => h.area === a && h.kind === k).length} |`)),
];
for (const a of areas) {
  md.push('', `## ${a}`);
  for (const s of [...new Set(all.filter((h) => h.area === a).map((h) => h.street))].sort((p, q) => p.localeCompare(q))) {
    const homes = all.filter((h) => h.area === a && h.street === s).sort((p, q) => p.no - q.no);
    md.push('', `### ${s} (${count(homes.length, 'home')})`, '', '| Number | Kind | ID | At |', '|---|---|---|---|', ...homes.map((h) => `| ${h.no} | ${KIND_NAMES[h.kind]} | \`${h.id}\` | ${Math.round(h.door[0])}, ${Math.round(h.door[1])} |`));
  }
}
writeFileSync('docs/deeds-homes.md', `${md.join('\n')}\n`);
console.log(`${all.length} homes (${all.length - was.length} new) in ${LIST} and docs/deeds-homes.md`);
