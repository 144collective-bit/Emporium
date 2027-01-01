// The game server's own objects (server/src: the Desk, Accounts, a Profile, a Room) for the tests, in Node. They're
// bundled here, when a test asks, with a stand-in for Cloudflare's base class: the site's type check has no Cloudflare
// types, and the site's packages don't include the server's (the log-in's signatures, which nothing here signs).
import { build } from 'esbuild';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const STAND_INS: Record<string, string> = {
  'cloudflare:workers': 'export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }',
  '@noble/curves/secp256k1.js': 'export const secp256k1 = {};',
  '@noble/hashes/sha3.js': 'export const keccak_256 = () => new Uint8Array(32);',
  '@noble/hashes/utils.js': "export const bytesToHex = (b) => Buffer.from(b).toString('hex'); export const hexToBytes = (s) => Buffer.from(s, 'hex');",
};

/** One of server/src's files, loaded */
export async function serverModule(name: string): Promise<any> {
  const dir = mkdtempSync(join(tmpdir(), 'server-'));
  const outfile = join(dir, `${name}.mjs`);
  await build({
    // (the golf course's ground's maker first, as scripts/test.mjs does for every test file: a Room loads the city's data)
    stdin: { contents: `import './src/scripts/city3d/golfbake'; export * from './server/src/${name}';`, resolveDir: process.cwd() },
    outfile,
    bundle: true,
    format: 'esm',
    platform: 'node',
    logLevel: 'error',
    plugins: [
      {
        name: 'stand-ins',
        setup(b) {
          b.onResolve({ filter: /^(cloudflare:|@noble\/)/ }, (a) => ({ path: a.path, namespace: 'stand-in' }));
          b.onLoad({ filter: /.*/, namespace: 'stand-in' }, (a) => ({ contents: STAND_INS[a.path] }));
        },
      },
    ],
  });
  try {
    return await import(pathToFileURL(outfile).href);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** An object's storage: what's put in is copied, as the real one does, so it outlives the object that put it */
export class Storage {
  data = new Map<string, unknown>();
  alarm: number | null = null;
  /** How many times the timer was set or cleared */
  alarms = 0;
  async get(key: string) {
    return structuredClone(this.data.get(key));
  }
  async put(key: string | Record<string, unknown>, value?: unknown) {
    for (const [k, v] of typeof key === 'string' ? [[key, value] as const] : Object.entries(key)) this.data.set(k, structuredClone(v));
  }
  async delete(key: string | string[]) {
    // (the real one's limit)
    if (Array.isArray(key) && key.length > 128) throw new Error('too many keys');
    for (const k of [key].flat()) this.data.delete(k);
  }
  async deleteAll() {
    this.data.clear();
  }
  async list(o: { prefix?: string; limit?: number; startAfter?: string } = {}) {
    const keys = [...this.data.keys()].sort().filter((k) => k.startsWith(o.prefix ?? '') && (o.startAfter === undefined || k > o.startAfter));
    return new Map(keys.slice(0, o.limit).map((k) => [k, structuredClone(this.data.get(k))]));
  }
  async getAlarm() {
    return this.alarm;
  }
  async setAlarm(at: number) {
    this.alarms++;
    this.alarm = at;
  }
  async deleteAlarm() {
    this.alarms++;
    this.alarm = null;
  }
}

/** What an object is made with: its storage, and nothing let in until it has loaded */
export function context(storage: Storage) {
  const ctx = {
    storage,
    ready: Promise.resolve() as Promise<unknown>,
    blockConcurrencyWhile(run: () => Promise<unknown>) {
      return (ctx.ready = run());
    },
  };
  return ctx;
}

/** A namespace of objects, each made by name the first time it's asked for */
export const namespace = (get: (name: string) => unknown) => ({ idFromName: (name: string) => name, get });
