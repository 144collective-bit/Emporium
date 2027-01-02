// The game server really starts, and two players can join it (docs/guide/multiplayer.md). The type check can't tell: the
// server once stopped as it loaded with its types all right.
//   npm run smoke:server     (needs `npm ci --prefix server` first)
// 1. What the Worker does as it loads, before anyone connects, is held to START_MS (Cloudflare refuses a Worker over 1 s).
// 2. It runs in Cloudflare's own runtime (wrangler dev, on this machine only): two players join, see each other, one
//    leaves and comes back; then a city fills and the next player is let into the second one.
import { build } from 'esbuild';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

/** The most work (CPU ms) the server may do as it loads: well inside Cloudflare's 1000, whose machines may be slower */
const START_MS = 400;
const root = resolve(import.meta.dirname, '..');
const need = createRequire(join(root, 'server/package.json'));
const WebSocket = need('ws');
const dir = mkdtempSync(join(tmpdir(), 'server-smoke-'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ok = (is, what) => {
  if (!is) throw new Error(what);
  console.log(`  ok  ${what}`);
};
let dev;
let log = '';
/** wrangler and the runtime it starts, all of them */
const stop = () => {
  try {
    if (dev?.pid) process.kill(-dev.pid, 'SIGTERM');
  } catch {
    /* gone already */
  }
};

try {
  const made = spawnSync(process.execPath, [join(root, 'scripts/shotworld.mjs')], { stdio: 'inherit' });
  if (made.status) throw new Error('scripts/shotworld.mjs failed');

  const stub = join(dir, 'workers.mjs');
  writeFileSync(stub, 'export class DurableObject {}');
  const bundle = join(dir, 'server.mjs');
  await build({
    entryPoints: [join(root, 'server/src/index.ts')],
    bundle: true,
    format: 'esm',
    outfile: bundle,
    alias: { 'cloudflare:workers': stub },
    define: { __FREE_PLAY__: 'true' },
    logLevel: 'error',
  });
  const timer = join(dir, 'start.mjs');
  writeFileSync(timer, "const a = process.cpuUsage(); await import('./server.mjs'); const b = process.cpuUsage(a); console.log((b.user + b.system) / 1000);");
  const starts = [1, 2, 3].map(() => {
    const r = spawnSync(process.execPath, [timer], { encoding: 'utf8' });
    if (r.status) throw new Error(`the server stopped as it loaded:\n${r.stderr}`);
    return Number(r.stdout);
  });
  const ms = Math.round(Math.min(...starts));
  ok(ms <= START_MS, `loads in ${ms} ms of work (at most ${START_MS})`);

  const port = await new Promise((res) => {
    const s = createServer().listen(0, '127.0.0.1', () => {
      const p = s.address().port;
      s.close(() => res(p));
    });
  });
  const ORIGIN = 'http://localhost:4321';
  const classes = { LOBBY: 'Lobby', ROOMS: 'Room', PROFILES: 'Profile', ACCOUNTS: 'Accounts' };
  const config = join(dir, 'wrangler.json');
  // (the server's own config without the website: no build, no files to serve)
  writeFileSync(
    config,
    JSON.stringify({
      name: 'server-smoke',
      main: join(root, 'server/src/index.ts'),
      compatibility_date: '2025-09-01',
      define: { __FREE_PLAY__: 'true' },
      durable_objects: { bindings: Object.entries(classes).map(([name, class_name]) => ({ name, class_name })) },
      migrations: [{ tag: 'v1', new_sqlite_classes: Object.values(classes) }],
      vars: { ALLOWED_ORIGINS: ORIGIN, AUTH_CHAIN_ID: '943' },
    })
  );
  const env = { ...process.env, WRANGLER_SEND_METRICS: 'false', CLOUDFLARE_CF_FETCH_ENABLED: 'false', CI: '1' };
  for (const k of ['HTTP_PROXY', 'HTTPS_PROXY', 'http_proxy', 'https_proxy']) delete env[k];
  dev = spawn(process.execPath, [join(root, 'server/node_modules/wrangler/bin/wrangler.js'), 'dev', '--local', '--ip', '127.0.0.1', '--port', String(port), '--inspector-port', '0', '-c', config, '--persist-to', join(dir, 'state')], { env, detached: true });
  for (const s of [dev.stdout, dev.stderr]) s.on('data', (d) => (log += d));
  let gone = false;
  dev.on('exit', () => (gone = true));
  const at = `127.0.0.1:${port}`;
  let up = false;
  for (let i = 0; i < 120 && !up && !gone; i++) {
    up = await fetch(`http://${at}/health`).then((r) => r.ok, () => false);
    if (!up) await wait(500);
  }
  ok(up, "starts in Cloudflare's runtime");

  const source = (await import('node:fs')).readFileSync(join(root, 'src/scripts/net/protocol.ts'), 'utf8');
  const PROTOCOL = Number(/export const PROTOCOL = (\d+)/.exec(source)[1]);
  const ROOM_SIZE = Number(/export const ROOM_SIZE = (\d+)/.exec(source)[1]);
  /** Joins as the browser does; resolves once welcomed (or turned away) */
  const join_ = (token) =>
    new Promise((res, rej) => {
      const ws = new WebSocket(`ws://${at}/play`, { origin: ORIGIN });
      const p = { ws, got: [], welcome: null, snap: null, send: (m) => ws.send(JSON.stringify(m)) };
      p.at = (x, z) => p.send({ t: 'in', p: [x, 0.15, z], f: 0, k: 0, s: 0, fl: 0, o: [x, 2, z], d: [0, 0, 1], pt: 0 });
      ws.on('open', () => p.send({ t: 'hello', v: PROTOCOL, token }));
      ws.on('message', (d) => {
        const m = JSON.parse(String(d));
        if (m.t === 'snap') p.snap = m;
        else p.got.push(m);
        if (m.t === 'welcome') p.welcome = m;
        if (m.t === 'welcome' || m.t === 'full' || m.t === 'error') res(p);
      });
      ws.on('error', rej);
      setTimeout(() => rej(new Error('no answer to a hello in 15 s')), 15_000).unref();
    });
  const token = (i) => `smoke-${String(i).padStart(3, '0')}-`.padEnd(40, 'x');
  const until = async (f, what) => {
    for (let i = 0; i < 100 && !f(); i++) await wait(50);
    ok(f(), what);
  };

  const a = await join_(token(1));
  const b = await join_(token(2));
  ok(a.welcome && b.welcome && a.welcome.room === b.welcome.room, 'two players join the same city');
  a.at(0, 0);
  b.at(2, 0);
  await until(() => a.snap?.p.length === 2 && b.snap?.p.length === 2, 'they see each other');
  b.ws.close();
  await until(() => a.got.some((m) => m.t === 'leave' && m.id === b.welcome.you), 'one leaves, the other is told');
  const back = await join_(token(2));
  ok(back.welcome?.profile.name === b.welcome.profile.name, 'back again under the same name');

  const more = [];
  for (let i = 3; i <= ROOM_SIZE; i++) more.push(await join_(token(i)));
  ok(more.every((p) => p.welcome?.room === a.welcome.room), `the city fills (${ROOM_SIZE})`);
  const next = await join_(token(99));
  ok(next.welcome && next.welcome.room !== a.welcome.room, 'the next player gets a second city');
  console.log('The game server works.');
} catch (e) {
  console.error(`\nFAILED: ${e.message}`);
  if (log) console.error(log.split('\n').filter((l) => l.trim() && !/^\s+(at|GET|POST|curl) /.test(l)).slice(-25).join('\n'));
  process.exitCode = 1;
} finally {
  stop();
  await wait(500);
  rmSync(dir, { recursive: true, force: true });
}
process.exit();
