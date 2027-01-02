// A full city, played by scripted players (docs/multiplayer-plan.md "The load test"): does the game server keep time with
// 16 in it, all shooting each other? It starts a local copy of the server with made-up wallets of its own, in a folder
// that's deleted after. It only ever talks to that copy: never point it at a real server, whose boards it would fill.
//   npm run loadtest                        16 players, 20 s out on the streets, then 30 s in one fight
//   npm run loadtest -- --players 8 --street 10 --brawl 60 --baked
import { build } from 'esbuild';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { monitorEventLoopDelay } from 'node:perf_hooks';
import { pathToFileURL } from 'node:url';

const root = resolve(import.meta.dirname, '..');
const opt = (name, or) => {
  const i = process.argv.indexOf(`--${name}`);
  const n = i < 0 ? or : Number(process.argv[i + 1]);
  if (!Number.isInteger(n) || n < 1) throw new Error(`--${name} takes a whole number, 1 or more`);
  return n;
};
const PLAYERS = opt('players', 16);
const PHASES = [
  ['street', opt('street', 20)],
  ['brawl', opt('brawl', 30)],
];
// (the log-in takes 20 a while from one address)
if (PLAYERS > 16) throw new Error('A city holds 16');

const dir = mkdtempSync(join(tmpdir(), 'loadtest-'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const bots = [];
let server;
let log = '';

async function stop() {
  for (const b of bots) b.stop();
  // Its whole group: wrangler, and the workerd it starts, which is the last to go
  const group = (signal) => {
    try {
      return process.kill(-server.pid, signal);
    } catch {
      return false;
    }
  };
  if (server?.pid && group('SIGTERM')) {
    for (let i = 0; i < 50 && group(0); i++) await sleep(100);
    group('SIGKILL');
  }
  rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => void stop().finally(() => process.exit(1)));

/* ---------- The server ---------- */

const freePort = () =>
  new Promise((ok, no) => {
    const s = createServer().once('error', no);
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => ok(port));
    });
  });

async function startServer() {
  // (the city's baked data takes most of a minute: --baked uses what an earlier run left, if nothing in the city has changed)
  if (!process.argv.includes('--baked')) await new Promise((ok, no) => spawn(process.execPath, ['scripts/bake-server.mjs'], { cwd: root, stdio: 'inherit' }).once('exit', (c) => (c ? no(new Error('bake-server failed')) : ok())));
  const port = await freePort();
  const url = `http://localhost:${port}`;
  // Its own settings: no website, no records, no homes, no secrets
  const real = await readConfig();
  const config = {
    name: 'emporium-loadtest',
    main: join(root, 'server/src/index.ts'),
    compatibility_date: real.compatibility_date,
    define: real.define,
    durable_objects: real.durable_objects,
    migrations: real.migrations,
    vars: { ALLOWED_ORIGINS: url, AUTH_CHAIN_ID: '943' },
  };
  writeFileSync(join(dir, 'wrangler.json'), JSON.stringify(config));
  server = spawn(process.execPath, [join(root, 'server/node_modules/wrangler/bin/wrangler.js'), 'dev', '--local', '--config', join(dir, 'wrangler.json'), '--port', String(port), '--ip', '127.0.0.1', '--inspector-port', '0', '--persist-to', join(dir, 'state')], {
    cwd: dir,
    detached: true,
    env: { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false' },
  });
  for (const s of [server.stdout, server.stderr]) s.on('data', (d) => (log = (log + d).slice(-8000)));
  for (let i = 0; i < 120; i++) {
    if (server.exitCode !== null) break;
    const r = await fetch(`${url}/health?city`).catch(() => null);
    if (r?.ok) return url;
    await sleep(500);
  }
  throw new Error(`The server didn't start:\n${log}`);
}
/** wrangler.jsonc, read as esbuild reads a script: its comments go */
async function readConfig() {
  const { transform } = await import('esbuild');
  const text = readFileSync(join(root, 'server/wrangler.jsonc'), 'utf8');
  const { code } = await transform(`export default ${text}`, { loader: 'js' });
  return (await import(`data:text/javascript,${encodeURIComponent(code)}`)).default;
}

/** Processor seconds used so far by the server's group (Linux only) */
function cpuSeconds() {
  try {
    let ticks = 0;
    for (const pid of readdirSync('/proc').filter((n) => /^\d+$/.test(n))) {
      let f;
      try {
        f = readFileSync(`/proc/${pid}/stat`, 'utf8');
      } catch {
        continue;
      }
      const name = f.slice(f.indexOf('(') + 1, f.lastIndexOf(')'));
      const rest = f.slice(f.lastIndexOf(')') + 2).split(' ');
      if (Number(rest[2]) === server.pid && name.startsWith('workerd')) ticks += Number(rest[11]) + Number(rest[12]);
    }
    return ticks / 100;
  } catch {
    return 0;
  }
}

/* ---------- The players ---------- */

async function shared() {
  const file = join(dir, 'shared.mjs');
  await build({
    stdin: {
      contents: `export { FLAG, GROUND, INPUT_HZ, INTERP_DELAY, PROTOCOL, SNAP_HZ } from './src/scripts/net/protocol';
export { CHEST, EYE } from './src/scripts/city3d/pvp-sim';
export { TRENCH_STARTS, startSpot } from './src/scripts/city3d/trenchstart';`,
      resolveDir: root,
      loader: 'ts',
    },
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile: file,
    logLevel: 'error',
    define: { __FREE_PLAY__: 'true' },
  });
  return import(pathToFileURL(file).href);
}

const need = createRequire(join(root, 'server/package.json'));
const { secp256k1 } = await import(pathToFileURL(need.resolve('@noble/curves/secp256k1.js')).href);
const { keccak_256 } = await import(pathToFileURL(need.resolve('@noble/hashes/sha3.js')).href);
const hex = (b) => Buffer.from(b).toString('hex');

/** A wallet made for this run, logged in as a page does it */
async function logIn(url) {
  const key = secp256k1.utils.randomSecretKey();
  const address = `0x${hex(keccak_256(secp256k1.getPublicKey(key, false).slice(1)).slice(-20))}`;
  const post = async (path, body) => {
    const r = await fetch(url + path, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: url }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error(`${path}: ${r.status} ${await r.text()}`);
    return r.json();
  };
  const { nonce, message } = await post('/auth/nonce', { address });
  const text = new TextEncoder().encode(message);
  const hash = keccak_256(Buffer.concat([Buffer.from(`\x19Ethereum Signed Message:\n${text.length}`), text]));
  const s = secp256k1.sign(hash, key, { prehash: false, format: 'recovered' });
  const signature = `0x${hex(s.slice(1))}${(27 + s[0]).toString(16)}`;
  return (await post('/auth/session', { nonce, signature })).token;
}

const WALK = 4;
function player(url, token, S, city) {
  const ws = new WebSocket(`${url.replace('http', 'ws')}/play${city ? `?city=${city}` : ''}`, { headers: { Origin: url } });
  const b = { id: 0, room: '', me: null, closed: null, fixes: 0, sent: 0, got: 0, bytes: 0, snaps: [], pings: [], kills: 0, shots: 0, seen: 0, mode: 'street', stop: () => (clearInterval(beat), ws.close()) };
  let home = null;
  let at = null;
  let rows = [];
  let pt = 0;
  let ptAt = 0;
  let angle = 0;
  let warped = 0;
  let pinged = 0;
  let beat;
  const say = (m) => {
    if (ws.readyState !== 1) return;
    ws.send(JSON.stringify(m));
    b.sent++;
  };
  b.brawl = (spot, i) => {
    b.mode = 'brawl';
    home = spot;
    angle = (i / PLAYERS) * Math.PI * 2;
  };
  const tick = () => {
    const now = performance.now();
    if (now - pinged > 500) {
      pinged = now;
      say({ t: 'ping', c: now });
    }
    if (!home) return;
    // (the dead keep sending, as a page does; the server holds them where they fell)
    const dead = b.me?.[8] > 0;
    let fl = S.FLAG.run;
    const r = b.mode === 'brawl' ? 5 : 2;
    if (!dead) angle += WALK / r / S.INPUT_HZ;
    const want = { x: home.x + Math.cos(angle) * r, z: home.z + Math.sin(angle) * r };
    if (!at) at = want;
    else if (!dead && Math.hypot(want.x - at.x, want.z - at.z) <= 1) at = want;
    // (back to the fight by a jump, which is taken once a second at most; they wait where they came back till then)
    else if (!dead && now - warped > 1200) {
      warped = now;
      fl |= S.FLAG.warp;
      at = want;
    }
    const y = S.GROUND;
    let d = [Math.sin(angle), 0, Math.cos(angle)];
    if (b.mode === 'brawl' && !dead) {
      let best = null;
      let bd = 15;
      for (const o of rows) {
        const far = Math.hypot(o[1] - at.x, o[3] - at.z);
        if (o[0] !== b.id && !(o[7] & (S.FLAG.dead | S.FLAG.safe)) && far < bd) [best, bd] = [o, far];
      }
      if (best) {
        const v = [best[1] - at.x, best[2] + S.CHEST - (y + S.EYE), best[3] - at.z];
        const l = Math.hypot(...v) || 1;
        d = v.map((n) => n / l);
        // (bursts, as people shoot; a fist-sized magazine needs its reloads)
        if (now % 1000 < 700) fl |= S.FLAG.fire | S.FLAG.aim;
      }
      const [mag, , reloading, , , armed] = b.me ?? [];
      if (b.me && !armed) say({ t: 'kit', l: ['rifle'], w: 'rifle' });
      else if (b.me && !mag && !reloading) say({ t: 'reload' });
      if (Math.random() < 0.01) say({ t: 'nade', d });
    }
    const clock = pt + (now - ptAt) / 1000;
    const c = (n) => Math.round(n * 100) / 100;
    say({ t: 'in', p: [c(at.x), y, c(at.z)], f: c(Math.atan2(d[0], d[2])), k: 0, s: WALK, fl, o: [c(at.x), c(y + S.EYE), c(at.z)], d: d.map((n) => Math.round(n * 1000) / 1000), pt: clock, rt: clock - S.INTERP_DELAY });
  };
  ws.onopen = () => say({ t: 'hello', v: S.PROTOCOL, auth: token });
  ws.onclose = (e) => (b.closed = `${e.code} ${e.reason}`);
  ws.onmessage = (e) => {
    const now = performance.now();
    b.got++;
    b.bytes += e.data.length;
    const m = JSON.parse(e.data);
    if (m.t === 'welcome') {
      b.id = m.you;
      b.room = m.room;
      home = S.TRENCH_STARTS[(m.you - 1) % S.TRENCH_STARTS.length];
      // (not all on the same beat)
      setTimeout(() => (beat = setInterval(tick, 1000 / S.INPUT_HZ)), Math.random() * 50);
    } else if (m.t === 'snap') {
      b.snaps.push([now, m.pt]);
      [rows, b.me, pt, ptAt, b.seen] = [m.p, m.me, m.pt, now, m.p.length];
    } else if (m.t === 'pong') b.pings.push(now - m.c);
    else if (m.t === 'fix') {
      b.fixes++;
      at = { x: m.p[0], z: m.p[2] };
    } else if (m.t === 'spawn') at = { x: m.x, z: m.z };
    else if (m.t === 'ev')
      for (const v of m.e) {
        if (v[0] === 'd' && v[1] === b.id && v[2] !== b.id) b.kills++;
        if (v[0] === 's' && v[1] === b.id) b.shots++;
      }
  };
  bots.push(b);
  return b;
}

/* ---------- What it found ---------- */

const pick = (list, q) => {
  const s = [...list].sort((a, b) => a - b);
  return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * q))] : NaN;
};
const COUNTS = ['sent', 'got', 'bytes', 'fixes', 'kills', 'shots'];

async function phase(name, seconds, S) {
  for (const b of bots) [b.snaps, b.pings] = [[], []];
  const was = bots.map((b) => COUNTS.map((k) => b[k]));
  const cpu = cpuSeconds();
  const own = monitorEventLoopDelay({ resolution: 5 });
  own.enable();
  const t0 = performance.now();
  await sleep(seconds * 1000);
  const took = (performance.now() - t0) / 1000;
  own.disable();
  const sum = Object.fromEntries(COUNTS.map((k, i) => [k, bots.reduce((n, b, j) => n + b[k] - was[j][i], 0)]));
  const gaps = bots.flatMap((b) => b.snaps.slice(1).map((s, i) => s[0] - b.snaps[i][0]));
  const pings = bots.flatMap((b) => b.pings);
  // The game's clock against the one on the wall: under 1, the city runs slow
  const pace = Math.min(...bots.map((b) => (b.snaps.length > 1 ? ((b.snaps.at(-1)[1] - b.snaps[0][1]) * 1000) / (b.snaps.at(-1)[0] - b.snaps[0][0]) : 0)));
  const seen = Math.min(...bots.map((b) => b.seen));
  return {
    name,
    players: bots.length,
    'in everyone’s view': seen,
    'snapshots a second, each': +(bots.reduce((n, b) => n + b.snaps.length, 0) / bots.length / took).toFixed(1),
    'snapshot gap ms (half, 95%, 99%, worst)': [0.5, 0.95, 0.99, 1].map((q) => Math.round(pick(gaps, q))).join(', '),
    'answer ms (half, 95%, worst)': [0.5, 0.95, 1].map((q) => +pick(pings, q).toFixed(1)).join(', '),
    'game clock against real time': +pace.toFixed(3),
    'server processor, % of a core': cpu ? Math.round(((cpuSeconds() - cpu) / took) * 100) : 'n/a',
    'messages in a second, whole city': Math.round(sum.sent / took),
    'KB a second down, each': +(sum.bytes / bots.length / took / 1000).toFixed(1),
    'shots, kills': `${sum.shots}, ${sum.kills}`,
    'snap-backs': sum.fixes,
    'this script’s own delay ms (99%)': Math.round(own.percentile(99) / 1e6),
    ok: seen === bots.length && pace > 0.98 && pick(gaps, 0.99) < (1000 / S.SNAP_HZ) * 2 && bots.every((b) => !b.closed) && sum.fixes === 0 && (name !== 'brawl' || bots.length < 2 || sum.kills > 0),
  };
}

let good = false;
try {
  const [url, S] = await Promise.all([startServer(), shared()]);
  // (one at a time: the Lobby fills a city in the order they come)
  for (let i = 0; i < PLAYERS; i++) {
    const b = player(url, await logIn(url), S);
    for (let w = 0; w < 200 && !b.id && !b.closed; w++) await sleep(50);
    if (!b.id) throw new Error(`Player ${i + 1} didn't get in (${b.closed ?? 'no answer'})\n${log}`);
  }
  const rooms = new Set(bots.map((b) => b.room));
  if (rooms.size > 1) throw new Error(`They were split up: ${[...rooms].join(', ')}`);
  // One more than it holds: they get a city of their own, and nobody here is put out
  if (PLAYERS === 16) {
    const come = async (who, city, want) => {
      const b = player(url, await logIn(url), S, city);
      for (let w = 0; w < 200 && !b.id && !b.closed; w++) await sleep(50);
      if (b.room !== want) throw new Error(`${who} should have got ${want}: ${b.closed ?? b.room}`);
      console.log(`${who} got ${b.room}`);
      return b;
    };
    const first = await come('The 17th player, by a link to the full city,', 1, 'City 2');
    // One leaves City 1: the next would go there, but for a friend's link; a link to an empty city is as good as none
    bots.splice(15, 1)[0].stop();
    await sleep(500);
    const friend = await come('A friend, by a link to City 2,', 2, 'City 2');
    await come('Somebody by a link to an empty city', 9, 'City 1');
    for (const b of [first, friend]) {
      b.stop();
      bots.splice(bots.indexOf(b), 1);
    }
  }
  await sleep(2000);
  const all = [];
  for (const [name, seconds] of PHASES) {
    if (name === 'brawl') {
      bots.forEach((b, i) => b.brawl(S.TRENCH_STARTS[0], i));
      await sleep(4000);
    }
    const r = await phase(name, seconds, S);
    all.push(r);
    console.log(`\n${r.ok ? 'ok  ' : 'FAIL'} ${name}, ${seconds} s`);
    for (const [k, v] of Object.entries(r)) if (!['name', 'ok'].includes(k)) console.log(`  ${k.padEnd(42)} ${v}`);
  }
  for (const b of bots) if (b.closed) console.log(`  Player ${b.id} was cut off: ${b.closed}`);
  good = all.every((r) => r.ok);
} catch (e) {
  console.error(e);
} finally {
  await stop();
}
process.exit(good ? 0 : 1);
