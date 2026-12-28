// The homes' NFT cards (docs/home-cards-plan.md; the deeds experiment's branch only): `npm run homecards` takes a picture
// of every home whose front door can open and writes, ready to look over and to upload:
//   docs/home-cards/images/1.png ...     the card: the house, its address, its area and what it is
//   docs/home-cards/metadata/1.json ...  its name, description and details
//   docs/home-cards/README.md            the same, to read and to copy from
// Which number is which home is settled the first time and never changes after (an NFT's number can't): a home already
// numbered keeps it, and a new one takes the next.
// Run after a build with a game server (the door plates are in no other): PUBLIC_GAME_SERVER=http://localhost:8787 npm run build
//   npm run homecards -- bungalow-14,bungalow-3   these pictures only     CARDS_OUT=dir   the pictures there instead, for a look
// The picture is the city's own drawing (its ink and light) by day, with its camera held where the card wants it; nobody
// in it, nothing driving by.
import { build } from 'esbuild';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import sharp from 'sharp';

const DIR = 'docs/home-cards';
const [IMAGES, META] = [process.env.CARDS_OUT ?? join(DIR, 'images'), join(DIR, 'metadata')];
const t0 = Date.now();
const log = (...a) => console.log('[cards]', `${Math.round((Date.now() - t0) / 1000)} s`, ...a);
/** The card, and the picture's part of it (px) */
const CARD = 1500;
const STRIP = 250;
/** The window as the city loads: big enough for the desktop's detail */
const LOAD = { width: 900, height: 750 };
/** ...and once its detail's settled, while it builds what's near each home */
const SMALL = { width: 360, height: 300 };

const tmp = mkdtempSync(join(tmpdir(), 'homecards-'));
await build({
  stdin: { contents: `import './golfbake';\nexport { DEED_DOORS } from './deeddoors';\nexport { ENDS_LAMPS } from './endswood';\nexport { deedHome, homeAddress, KIND_NAMES } from './deedhomes';\nexport { lookOf } from './deedlooks';\nexport { cardOrder, cardText } from './homecards';`, resolveDir: resolve('src/scripts/city3d'), loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', outfile: join(tmp, 'homes.mjs'), logLevel: 'error',
});
const { DEED_DOORS, ENDS_LAMPS, deedHome, homeAddress, KIND_NAMES, cardOrder, cardText } = await import(pathToFileURL(join(tmp, 'homes.mjs')).href);
rmSync(tmp, { recursive: true, force: true });

/* ---------- Which number is which home, and what's written ---------- */
mkdirSync(IMAGES, { recursive: true });
mkdirSync(META, { recursive: true });
const was = readdirSync(META).filter((f) => /^\d+\.json$/.test(f)).sort((a, b) => parseInt(a) - parseInt(b)).map((f) => JSON.parse(readFileSync(join(META, f), 'utf8')).attributes.find((a) => a.trait_type === 'Home ID').value);
const homes = cardOrder(DEED_DOORS.map((d) => deedHome(d.home)), was);
homes.forEach((h, i) => writeFileSync(join(META, `${i + 1}.json`), `${JSON.stringify(cardText(h, i + 1), null, 2)}\n`));
const texts = homes.map((h, i) => cardText(h, i + 1));
writeFileSync(
  join(DIR, 'README.md'),
  [
    "# The homes' NFT cards",
    '',
    '> Written by `npm run homecards`; don\'t edit it by hand. The plan: [home-cards-plan](../home-cards-plan.md). **The first sixteen approved by the owner, 2026-12-28. Nothing here has been uploaded or minted.**',
    '',
    '| No. | Name | What it is | Inside | Home ID | Picture |',
    '|---|---|---|---|---|---|',
    ...homes.map((h, i) => `| ${i + 1} | ${homeAddress(h)} | ${KIND_NAMES[h.kind]} | ${texts[i].attributes.find((a) => a.trait_type === 'Inside').value} | \`${h.id}\` | [${i + 1}.png](images/${i + 1}.png) |`),
    '',
    '## Descriptions',
    '',
    ...texts.flatMap((t, i) => [`**${i + 1}. ${t.name}**`, '', t.description, '']),
  ].join('\n')
);
console.log(`[cards] ${homes.length} homes numbered`);

/* ---------- The pictures ---------- */
const only = process.argv[2]?.split(',');
const todo = homes.filter((h) => !only || only.includes(h.id));
const DIST = resolve('dist');
if (!existsSync(join(DIST, 'index.html'))) {
  console.error('[cards] no built site: run `PUBLIC_GAME_SERVER=http://localhost:8787 npm run build` first');
  process.exit(1);
}
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.bin': 'application/octet-stream', '.ktx2': 'image/ktx2', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const server = createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const f = join(DIST, p);
  if (!f.startsWith(DIST) || !existsSync(f)) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream' }).end(readFileSync(f));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const origin = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || (existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined),
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const ctx = await browser.newContext({ viewport: LOAD });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('[cards] page error', e.message));
await page.addInitScript(() => {
  localStorage.setItem('degen-city-online-v1', 'off');
  // (every detail of the houses, without the shadow maps, which take this renderer minutes)
  localStorage.setItem('degen-city-settings-v1', JSON.stringify({ quality: 'medium', shadows: false }));
  // (the city's own frames can be held while a picture's taken: a big frame takes this renderer seconds)
  const own = requestAnimationFrame.bind(window);
  let held = null;
  window.requestAnimationFrame = (f) => own((t) => (held ? held.push(f) : f(t)));
  window.__still = (on) => {
    const was = held;
    held = on ? (held ?? []) : null;
    if (!on) for (const f of was ?? []) window.requestAnimationFrame(f);
  };
});

/** How wide the picture sees, up and down (degrees), from as far off as it's wanted: nearer or further, it zooms to match */
const FOV = 41;
const ASPECT = CARD / (CARD - STRIP);
const WANTED = Math.hypot(12 - 0.9, 4.4);
/**
 * Where the camera stands for a home: out from its front corner, a little raised, low enough to see the number under the
 * porch. Its garage's side, unless a street lamp stands in the picture there: then the nearest spot to it with none
 * before the house
 */
function view(h) {
  const d = DEED_DOORS.find((q) => q.home === h.id);
  const [x0, z0, x1, z1] = h.box;
  const [ox, oz] = h.out;
  // (the garage is on the other side of the door from the house's own middle)
  const s = -Math.sign((d.mid[0] - d.door[0]) * -oz + (d.mid[1] - d.door[1]) * ox);
  const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  const to = [cx + ox * 0.9, d.base + 0.95, cz + oz * 0.9];
  let best = null;
  for (const side of [s, -s])
    for (const out of [12, 11.5, 12.5, 11, 13, 10.5, 10, 9.5, 9])
      for (const along of [4.4, 3.6, 5.2, 2.8, 6, 2, 6.8, 1.2, 7.6]) {
        const at = [cx + ox * out - oz * side * along, d.base + 3, cz + oz * out + ox * side * along];
        const look = Math.atan2(to[0] - at[0], to[2] - at[2]);
        const far = Math.hypot(to[0] - at[0], to[2] - at[2]);
        const tall = Math.tan((FOV * Math.PI) / 360) * (WANTED / far);
        const half = Math.atan(tall * ASPECT);
        let bad = Math.abs(out - 12) * 0.3 + Math.abs(along - 4.4) * 0.3 + (side === s ? 0 : 1);
        for (const [lx, lz, ry] of ENDS_LAMPS)
          // (its post, and its arm's end)
          for (const [px, pz] of [[lx, lz], [lx + Math.cos(ry) * 0.9, lz - Math.sin(ry) * 0.9]]) {
            const r = Math.hypot(px - at[0], pz - at[2]);
            const off = Math.abs(Math.atan2(Math.sin(Math.atan2(px - at[0], pz - at[2]) - look), Math.cos(Math.atan2(px - at[0], pz - at[2]) - look)));
            // (nor too near one to see past)
            if (r < 1.8) bad += 20;
            else if (r < far + 1 && off < half + 0.03) bad += off < half * 0.85 ? 10 : 4;
          }
        if (!best || bad < best.bad) best = { bad, at, fov: (Math.atan(tall) * 360) / Math.PI };
      }
  if (best.bad >= 4) log(`${homeAddress(h)}: a lamp's in the picture wherever it's taken from`);
  return { door: d.door, out: h.out, at: best.at, to, fov: best.fov };
}
const first = view(todo[0]);
await page.goto(`${origin}/?fps&spawn=${first.door[0] + first.out[0] * 1.6},${first.door[1] + first.out[1] * 1.6},0`);
await page.evaluate(() => {
  document.querySelector('[data-start-guest]')?.click();
  document.querySelector('[data-start-single]')?.click();
});
await page.waitForFunction(() => globalThis.__city?.walk?.active, null, { timeout: 180000 });
await page.evaluate(() => {
  globalThis.__city.sky.setTime('day');
  globalThis.__city.sky.setWeather('clear');
});
log('in the city');
await page.setViewportSize(SMALL);
const card = await ctx.newPage();
await card.setViewportSize({ width: CARD, height: CARD });
await card.goto(`${origin}/404.html`);
await card.addStyleTag({ content: `
  :root { --font-pixel: 'Pixelify Sans', monospace; }
  body { margin: 0; background: #0b0b10; overflow: hidden; }
  .hc { position: fixed; inset: 0; z-index: 9999; background: #0b0b10; color: #fff; }
  .hc img { display: block; width: ${CARD}px; height: ${CARD - STRIP}px; object-fit: cover; }
  .hc div { box-sizing: border-box; height: ${STRIP}px; border-top: 10px solid #ffc62e; padding: 0 56px; display: grid; grid-template-columns: 1fr auto; align-items: center; align-content: center; gap: 14px 40px; }
  .hc b { font: 500 92px/1 var(--font-pixel); color: #ffc62e; white-space: nowrap; }
  .hc span { font: 34px/1.2 var(--font-mono); white-space: nowrap; }
  .hc i { font-style: normal; text-align: right; }
  .hc .dim { color: #9a9aab; }
` });
for (const h of todo) {
  const v = view(h);
  // (he stands at its door, so what's near it is built and drawn as it is near; then the city's held, and one frame drawn
  // through all of its own passes from where the card wants it)
  await page.evaluate((v) => globalThis.__city.walk.placeAt({ x: v.door[0] + v.out[0] * 1.6, z: v.door[1] + v.out[1] * 1.6, yaw: Math.atan2(-v.out[0], -v.out[1]) }), v);
  // (its district's chunk fetched, then all that's round it built)
  if (h === todo[0]) await page.waitForFunction(([x, z]) => globalThis.__city.works.waitingNear(x, z, 45), v.door, { timeout: 120000, polling: 50 });
  await page.waitForTimeout(3000);
  await page.waitForFunction(([x, z]) => !globalThis.__city.works.waitingNear(x, z, 45), v.door, { timeout: 180000, polling: 300 });
  await page.waitForTimeout(1500);
  log('stood there');
  await page.evaluate(() => {
    globalThis.__still(true);
    globalThis.__city.renderer.setPixelRatio(1);
  });
  await page.setViewportSize({ width: CARD, height: CARD - STRIP });
  await page.waitForTimeout(400);
  const shot = await page.evaluate(async (v) => {
    const { scene, renderer } = globalThis.__city;
    const hid = [];
    let url = '';
    await globalThis.__draws((c) => {
      // Nothing that moves in the picture (kit.ts `isMoving()`: him, anyone about, the traffic), nor his mark on the ground;
      // the sky clear over the wall far off (its murk, wall3d.ts)
      scene.traverse((o) => {
        if (o.visible && (o.isSkinnedMesh || o.userData.moving || (o.isInstancedMesh && o.instanceMatrix.usage === 35048) || o.geometry?.type === 'RingGeometry' || o.name === 'wall-murk')) {
          o.visible = false;
          hid.push(o);
        }
      });
      c.fov = v.fov;
      c.aspect = renderer.domElement.width / renderer.domElement.height;
      c.position.set(...v.at);
      c.lookAt(...v.to);
      c.updateProjectionMatrix();
      c.updateMatrixWorld(true);
      // (read before the browser takes the frame away)
      queueMicrotask(() => (url = renderer.domElement.toDataURL('image/png')));
    });
    for (const o of hid) o.visible = true;
    return url;
  }, v);
  await page.setViewportSize(SMALL);
  await page.evaluate(() => globalThis.__still(false));
  const n = homes.indexOf(h) + 1;
  await card.evaluate(
    async ([src, no, street, area, kind]) => {
      document.querySelector('.hc')?.remove();
      const el = document.createElement('section');
      el.className = 'hc';
      el.innerHTML = '<img alt=""><div><b></b><i><span></span></i><span></span><i><span class="dim"></span></i></div>';
      const [b, k, a, id] = [el.querySelector('b'), ...el.querySelectorAll('span')];
      b.textContent = `${no} ${street}`;
      k.textContent = kind;
      a.textContent = `${area} · Sector 7`;
      id.textContent = 'The Trenches';
      el.querySelector('img').src = src;
      document.body.append(el);
      await el.querySelector('img').decode();
      await document.fonts.load("500 92px 'Pixelify Sans'", b.textContent);
      if (!document.fonts.check("500 92px 'Pixelify Sans'", b.textContent)) throw new Error("the card's lettering didn't load");
    },
    [shot, h.no, h.street, h.area, KIND_NAMES[h.kind]]
  );
  await card.waitForTimeout(200);
  // (flat colours: a palette holds them, at a third of the size)
  writeFileSync(join(IMAGES, `${n}.png`), await sharp(await card.screenshot()).png({ palette: true, quality: 100, effort: 8 }).toBuffer());
  log(`${n}.png  ${homeAddress(h)}`);
}
await browser.close();
server.close();
