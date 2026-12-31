// Records a film (director.ts, films.ts; docs/film-plan.md) to an MP4 for posting. Run after `npm run build`:
//   npm run film -- trailer           → film/trailer.mp4 (not kept in git)
//   npm run film -- scene-home        one of the cut scenes (scenefilms.ts: scene-home, scene-emporium, scene-fight, scene-lot9, scene-caravan, scene-row, scene-lamp)
//   npm run film -- my-cut.json       a film made in director's mode (`?director`, its Save file), by its own id
// It serves the built site and opens it in a headless Chromium with ?film=<id>&rec, waits for every district and site
// to be built, then puts the film at each frame's moment in turn (window.__film.seek), waits for it to be drawn and
// shoots it, piping the frames to ffmpeg (H.264, yuv420p, faststart: what X and Telegram take). The renderer's speed
// doesn't matter: the city runs on the film's clock, so a slow frame is still the right picture.
//   FILM_FPS=30              frames a second (24, 30 or 60)
//   FILM_SIZE=1920x1080      the picture's size (default 1280x720)
//   FILM_FROM=6 FILM_TO=10.5 only these seconds (a cut to check)
//   FILM_STILLS=0.5,7,12     only stills at these seconds, as PNGs in film/<id>-stills/ (the framing, quickly)
//   FILM_MUSIC=0             without its music (filmscore.ts: the trailer's and its phone cut's; other films have none)
//   FILM_MUSIC=only          its music alone, as a WAV (to hear it, or lay it under stretches joined up), in seconds
//   CHROMIUM_PATH=...        the browser (default: Playwright's own, else /opt/pw-browsers/chromium)
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';

const arg = process.argv[2] ?? 'trailer';
// (a film from director's mode: put in the headless browser's own store, where ?film= finds the owner's films: director.ts)
const fromFile = arg.endsWith('.json') ? JSON.parse(readFileSync(resolve(arg), 'utf8')) : null;
const id = String(fromFile?.id ?? arg).replace(/[^\w-]/g, '');
const DIST = resolve(process.env.DIST ?? 'dist');
if (!existsSync(join(DIST, 'index.html'))) {
  console.error('[film] no built site: run `npm run build` first');
  process.exit(1);
}
const log = (...a) => console.log('[film]', ...a);
const fps = Number(process.env.FILM_FPS ?? 30);
const [width, height] = (process.env.FILM_SIZE ?? '1280x720').split('x').map(Number);
const stills = process.env.FILM_STILLS?.split(',').map(Number).filter(Number.isFinite);

/* ---------- Its music ---------- */
/** The film's music over these seconds of it, made here and written as a WAV (null: it has none, or none's wanted) */
async function music(filmId, from, to) {
  if (process.env.FILM_MUSIC === '0') return null;
  // (the golf course's ground's maker first, as the tests have it: scripts/test.mjs)
  const src = "import './golfbake'; import { filmById } from './films'; import { filmMusic } from './filmscore'; import { wavOf } from '../music/synth'; export const wav = (id, a, b) => { const f = filmById(id); const m = f && filmMusic(f, a, b); return m ? wavOf(m) : null; };";
  const r = await build({ stdin: { contents: src, resolveDir: resolve('src/scripts/city3d'), loader: 'ts' }, bundle: true, write: false, format: 'esm', platform: 'node', packages: 'external', loader: { '.glb': 'empty' }, logLevel: 'error' });
  // (beside the project's own packages, so what's left as imports is found)
  const file = resolve(`film/.music-${process.pid}.mjs`);
  mkdirSync(resolve('film'), { recursive: true });
  writeFileSync(file, r.outputFiles[0].text);
  try {
    const bytes = (await import(pathToFileURL(file).href)).wav(filmId, from, to);
    if (!bytes) return null;
    const wav = resolve(`film/${filmId}-music.wav`);
    writeFileSync(wav, bytes);
    return wav;
  } finally {
    rmSync(file, { force: true });
  }
}
if (process.env.FILM_MUSIC === 'only') {
  const wav = await music(id, process.env.FILM_FROM && Number(process.env.FILM_FROM), process.env.FILM_TO && Number(process.env.FILM_TO));
  log(wav ? `its music: ${wav}` : 'it has no music');
  process.exit(wav ? 0 : 1);
}

/* ---------- The built site, served ---------- */
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.webp': 'image/webp', '.avif': 'image/avif', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.ktx2': 'image/ktx2', '.bin': 'application/octet-stream', '.woff2': 'font/woff2' };
const server = createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const f = join(DIST, p);
  if (!f.startsWith(DIST) || !existsSync(f)) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream' }).end(readFileSync(f));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const origin = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || (existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined),
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const out = resolve('film');
mkdirSync(out, { recursive: true });

try {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  // (a busy machine, another film recording beside this one, can keep the page from answering for a while)
  page.setDefaultTimeout(600000);
  // (the same night every time: what runs on the wall clock, the swing bridge and the tall ship, stands the same)
  await page.clock.setFixedTime(new Date('2026-06-01T23:30:00Z'));
  await page.addInitScript((kept) => {
    try {
      localStorage.setItem('city-card', 'hidden');
      if (kept) localStorage.setItem('degen-city-films-v1', kept);
    } catch {}
  }, fromFile ? JSON.stringify({ v: 1, films: [fromFile] }) : null);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  const t0 = Date.now();
  // (a cut scene's film, `scene-<id>`, for a phone held upright: scenefilms.ts)
  await page.goto(`${origin}/?film=${id}&rec${height > width ? '&tall' : ''}`);
  await page.waitForFunction(() => globalThis.__film?.ready, null, { timeout: 1800000, polling: 1000 });
  const film = await page.evaluate(() => ({ id: globalThis.__film.id, name: globalThis.__film.name, length: globalThis.__film.length }));
  log(`${film.name}: ${film.length.toFixed(1)} s; the city built in ${Math.round((Date.now() - t0) / 1000)} s`);
  if (film.id !== id) log(`(no film "${id}": recording "${film.id}")`);
  const clip = await page.locator('[data-city3d]').boundingBox();
  // (Chrome's own capture, made for speed: three times quicker than page.screenshot() with the software renderer)
  const cdp = await ctx.newCDPSession(page);

  /** The film at `t`, built and drawn, shot */
  const frame = async (t) => {
    await page.evaluate((s) => globalThis.__film.seek(s), t);
    // (the director builds what the view asked for first, a few seconds at most, then draws it: director.ts `waiting`)
    await page.waitForFunction(() => globalThis.__film.frames >= 1, null, { timeout: 600000, polling: 50 });
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', clip: { ...clip, scale: 1 }, optimizeForSpeed: true });
    return Buffer.from(data, 'base64');
  };

  if (stills?.length) {
    const dir = join(out, `${film.id}-stills`);
    mkdirSync(dir, { recursive: true });
    for (const t of stills) {
      const file = join(dir, `${t.toFixed(2).padStart(6, '0')}.png`);
      writeFileSync(file, await frame(t));
      log(`  ${t} s → ${file}`);
    }
  } else {
    const from = Number(process.env.FILM_FROM ?? 0);
    const to = Math.min(film.length, Number(process.env.FILM_TO ?? film.length));
    const first = Math.round(from * fps);
    const last = Math.ceil(to * fps - 1e-6);
    const file = join(out, `${film.id}${process.env.FILM_FROM || process.env.FILM_TO ? `-${from}-${to}` : ''}.mp4`);
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file], { stdio: ['pipe', 'inherit', 'inherit'] });
    const done = new Promise((r, j) => ff.on('close', (c) => (c === 0 ? r() : j(new Error(`ffmpeg exited ${c}`)))));
    const started = Date.now();
    for (let i = first; i < last; i++) {
      const png = await frame(i / fps);
      if (!ff.stdin.write(png)) await new Promise((r) => ff.stdin.once('drain', r));
      const n = i - first + 1;
      if (n % fps === 0 || i === last - 1) {
        const each = (Date.now() - started) / n;
        log(`  ${n}/${last - first} frames · ${(each / 1000).toFixed(2)} s each · about ${Math.round(((last - first - n) * each) / 60000)} min to go`);
      }
    }
    ff.stdin.end();
    await done;
    const wav = fromFile ? null : await music(film.id, first / fps, last / fps);
    if (wav) {
      const silent = file.replace(/\.mp4$/, '-silent.mp4');
      renameSync(file, silent);
      const mux = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-i', silent, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', file], { stdio: 'inherit' });
      await new Promise((r, j) => mux.on('close', (c) => (c === 0 ? r() : j(new Error(`ffmpeg exited ${c}`)))));
      rmSync(silent);
      rmSync(wav);
      log('its music laid under it');
    }
    log(`done: ${file}`);
  }
  if (errors.length) log(`page errors:\n  ${errors.join('\n  ')}`);
  await ctx.close();
} finally {
  await browser.close();
  server.close();
}
