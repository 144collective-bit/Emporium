// Looks a homes' collection over before it's linked (docs/homes-link-plan.md): `npm run deedcheck -- 0x…` with the
// collection's address. It reads PulseChain and IPFS with the game server's own code, and only reads: nothing's signed,
// sent, paid or changed. It never prints who holds one. All sixteen right, and the address can go in `DEEDS_HOMES`.
//   DEEDS_NODES, DEEDS_PAGES   other nodes and gateways than the Worker's own (commas between)
import { build } from 'esbuild';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const tmp = mkdtempSync(join(tmpdir(), 'deedcheck-'));
await build({
  stdin: { contents: `export { createReader } from './server/src/chain';\nexport { createLinked } from './server/src/linked';\nexport { linksOf } from './src/scripts/net/deeds';\nexport { deedHome, homeAddress } from './src/scripts/city3d/deedhomes';`, resolveDir: resolve('.'), loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', outfile: join(tmp, 'check.mjs'), logLevel: 'error',
});
const { createReader, createLinked, linksOf, deedHome, homeAddress } = await import(pathToFileURL(join(tmp, 'check.mjs')).href);
rmSync(tmp, { recursive: true, force: true });

const links = process.argv[2] ? linksOf(process.argv[2], undefined) : 'unreadable';
if (links === 'unreadable') {
  console.error('Give it the collection\'s address, 0x and 40 letters and numbers: npm run deedcheck -- 0x…');
  process.exit(1);
}
const conf = readFileSync('server/wrangler.estate.jsonc', 'utf8');
const list = (name) => (process.env[name] ?? new RegExp(`"${name}": "([^"]+)"`).exec(conf)[1]).split(',').map((s) => s.trim());
const [nodes, gateways] = [list('DEEDS_NODES'), list('DEEDS_PAGES')];
const deeds = [...links.values()];

/** A question of the collection's own, as a number: null for none */
async function ask(data) {
  for (const node of nodes) {
    try {
      const res = await fetch(node, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_call', params: [{ to: deeds[0].contract, data }, 'latest'] }), signal: AbortSignal.timeout(8000) });
      const { result } = await res.json();
      if (/^0x[0-9a-f]{64}$/.test(result)) return BigInt(result);
    } catch {
      // (the next one may answer)
    }
  }
  return null;
}
let good = true;
const line = (ok, text) => {
  good &&= ok;
  console.log(ok ? '  ok  ' : '  NO  ', text);
};

// supportsInterface(ERC-721), and Mintra's own count of the most there can ever be
line((await ask(`0x01ffc9a7${'80ac58cd'.padEnd(64, '0')}`)) === 1n, 'one-of-a-kind NFTs (ERC-721)');
const most = await ask('0x91ba317a');
line(most === BigInt(deeds.length), `the most there can ever be: ${most ?? 'not said'}, of ${deeds.length}`);

const read = createReader({ nodes, chain: 369, fetch, wait: 8000 });
const held = await read.holders(deeds);
const map = new Map();
const stands = createLinked({ store: { get: async (k) => map.get(k), put: async (k, v) => void map.set(k, v) }, read, gateways, fetch, patience: 30_000 });
// (eight homes' details at a time)
await stands(deeds, '');
const how = await stands(deeds, '');
deeds.forEach((d, i) => {
  const what = !held[i] ? "couldn't be read" : !held[i].holder ? 'not made yet' : !how[i] ? "its details don't say it's this home, or couldn't be read" : how[i] === 'contract' ? 'right, but a contract holds it, not a wallet' : 'right, in a wallet';
  line(how[i] === 'held', `${String(i + 1).padStart(2)}  ${homeAddress(deedHome(d.home)).padEnd(28)} ${what}`);
});
console.log(good ? '\nAll right: this address can be linked.' : '\nNot yet: see the lines marked NO.');
process.exit(good ? 0 : 1);
