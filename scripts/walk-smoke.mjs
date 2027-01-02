// A smoke test of walk mode in the built site (`npm run smoke` after `npm run build`): a headless Chromium opens the
// city and plays through it a scene at a time, each from a fresh page at its own spot: waking in his chair in the
// den (up its steps and out of the front door once the street is in), home (in through Degen's front
// door, down the hall, out again), his garage's menu, the car (in at his garage, out through its door, a drive, out), on foot (walk, sprint,
// jump, crouch, the hub open and closed), over a high wall (the compound's: in, back out, and from his eyes), over the raceway's fence, the gun store's counter, the metro (the station's card, a ride, skipped to
// the end), a kart race (the clubhouse's menu, a single race, quit), flying (into your aircraft in the hangar,
// rolling out) and the gamepad (a made-up pad: the stick, A, Start, B). It fails on any page error, any NaN geometry
// in the console, or a step that didn't happen.
//   npm run smoke -- car,foot    only these scenes
// walk.ts has little of its own under unit tests (it's
// the view), so this is the check to run before and after changing it. It's slow in the headless software
// renderer (a few frames a second), so every step waits on what it expects, not on the clock.
//   CHROMIUM_PATH=...   the browser (default: Playwright's own, else /opt/pw-browsers/chromium)
//   SMOKE_SHOTS=dir     keep a picture after each step
//   SMOKE_CLEAN=1       ... without the ?fps readout over them (it's still read, only not shown)
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { chromium } from 'playwright-core';

const DIST = resolve(process.env.DIST ?? 'dist');
if (!existsSync(join(DIST, 'index.html'))) {
  console.error('[smoke] no built site: run `npm run build` first');
  process.exit(1);
}
const shots = process.env.SMOKE_SHOTS;
if (shots) mkdirSync(shots, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.bin': 'application/octet-stream', '.ktx2': 'image/ktx2', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const server = createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const f = join(DIST, p);
  if (!f.startsWith(DIST) || !existsSync(f)) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream' }).end(readFileSync(f));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || (existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined),
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const only = process.argv[2]?.split(',');
let failed = 0;

/** One scene: a fresh page at `spawn` (x,z), walking, then `play(t)`; a page error or a throw fails it. `device` is the
 * browser's context instead of a desktop's (a phone: its size, touch); `query` is added to the page's address */
async function scene(name, spawn, play, init, device, query = '') {
  if (only && !only.includes(name)) return;
  const ctx = await browser.newContext(device ?? { viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  if (init) await page.addInitScript(init);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // Geometry with NaN corners fails it too (three's bounding-box warning, or the city leaving the triangles out): on
  // a real GPU it can black the screen out (docs/stability-plan.md), though this software renderer draws on
  page.on('console', (m) => {
    if (/NaN/.test(m.text())) errors.push(m.text().slice(0, 300));
  });
  let n = 0;
  const step = async (what) => {
    console.log(`[smoke] ${name}: ok  ${what}`);
    if (shots) await page.screenshot({ path: join(shots, `${name}-${String(++n).padStart(2, '0')}.png`), timeout: 300000 }).catch(() => {});
  };
  /** Where Degen (or what he's in) is, from the ?fps readout ("at x, z") */
  const where = () =>
    page.evaluate(() => {
      const m = document.querySelector('.city-stats')?.textContent.match(/at (-?[\d.]+), (-?[\d.]+)/);
      return m ? [Number(m[1]), Number(m[2])] : null;
    });
  const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  /** Wait for something in the page, or fail saying what */
  const until = async (what, fn, arg, timeout = 180000) => {
    await page.waitForFunction(fn, arg, { timeout, polling: 500 }).catch(() => {
      throw new Error(`waited for: ${what}`);
    });
  };
  const t = {
    page,
    step,
    where,
    until,
    has: (sel) => page.evaluate((s) => !!document.querySelector(s), sel),
    click: (sel) => page.evaluate((s) => document.querySelector(s).click(), sel),
    /** Hold a key (and any `extra`) until he has moved `far` from where he was */
    async go(key, far, what, extra = []) {
      const from = await where();
      for (const k of [...extra, key]) await page.keyboard.down(k);
      try {
        await until(
          `${what}: ${far} tiles from ${from.join(', ')}`,
          ([x, z, far]) => {
            const m = document.querySelector('.city-stats')?.textContent.match(/at (-?[\d.]+), (-?[\d.]+)/);
            return !!m && Math.hypot(Number(m[1]) - x, Number(m[2]) - z) >= far;
          },
          [from[0], from[1], far]
        );
      } finally {
        for (const k of [key, ...extra]) await page.keyboard.up(k);
      }
      await step(`${what} (${dist(from, await where()).toFixed(1)} tiles)`);
    },
    /** Hold a key until `fn(arg)` holds in the page (a rail or wall ahead stops him if he's early) */
    async hold(key, what, fn, arg = null, timeout = 30000) {
      const from = await where();
      await page.keyboard.down(key);
      try {
        // (checked every frame, so he stops where it says)
        await page.waitForFunction(fn, arg, { timeout, polling: 'raf' }).catch(async () => {
          throw new Error(`waited for: ${what} (stopped at ${(await where())?.join(', ')})`);
        });
      } finally {
        await page.keyboard.up(key);
      }
      await step(`${what} (${dist(from, await where()).toFixed(1)} tiles)`);
    },
    /** Hold a key until the walk prompt reads `label` (a rail or wall ahead stops him if he's early); `timeout` for a long
     * walk (at the headless renderer's frame or so a second he covers about 5 tiles in the default 30 s) */
    async toward(key, label, what, timeout = 30000) {
      const from = await where();
      await page.keyboard.down(key);
      try {
        await until(`${what}: the "${label}" prompt`, (l) => (document.querySelector('[data-walk-prompt]:not([hidden])')?.textContent ?? '').toLowerCase().includes(l), label.toLowerCase(), timeout);
      } finally {
        await page.keyboard.up(key);
      }
      await step(`${what} (${dist(from, await where()).toFixed(1)} tiles)`);
    },
    /** The walk prompt reading `label`, then F */
    async prompt(label) {
      await until(`the "${label}" prompt`, (l) => (document.querySelector('[data-walk-prompt]:not([hidden])')?.textContent ?? '').toLowerCase().includes(l), label.toLowerCase(), 120000);
      await step(`the "${label}" prompt shows`);
      await page.keyboard.press('f');
    },
  };
  let why = '';
  try {
    // (no spot given: he wakes where everyone does, in his room at home, docs/spawn-plan.md)
    await page.goto(`http://127.0.0.1:${server.address().port}/?fps${spawn ? `&spawn=${spawn}` : ''}${query}`);
    if (process.env.SMOKE_CLEAN) await page.addStyleTag({ content: '.city-stats { opacity: 0 !important; }' });
    await t.click('[data-start-guest]');
    // (Single player goes straight into walking)
    await t.click('[data-start-single]');
    await until('the start menu to go', () => !document.querySelector('.has-start'), null, 600000);
    await until('walk mode', () => document.body.classList.contains('is-walking') && /at -?[\d.]+, -?[\d.]+/.test(document.querySelector('.city-stats')?.textContent ?? ''), null, 300000);
    // (a new visitor's first time: the scene of him waking up plays into it, docs/film-plan.md Phase 9; watched through
    // in `wakescene`, skipped in the others)
    if (!spawn) {
      const cut = await page.evaluate(() => !!document.querySelector('.film.is-scene'));
      if (cut && name !== 'wakescene') await page.keyboard.press('Escape');
      await until('the waking scene to end', () => !document.querySelector('.film'));
      await step(cut ? 'the waking scene, over to the game' : 'no waking scene (too slow to come in: scenes.ts `READY_IN`)');
    }
    await step(`walking, at ${(await where()).join(', ')}`);
    await play(t);
  } catch (e) {
    why = e.message.split('\n')[0];
    if (shots) await page.screenshot({ path: join(shots, `${name}-failed.png`), timeout: 300000 }).catch(() => {});
  }
  await ctx.close();
  if (why) console.error(`[smoke] ${name}: FAILED: ${why}`);
  for (const e of errors) console.error(`[smoke] ${name}: page error: ${e}`);
  if (why || errors.length) failed++;
}

// Waking up (docs/spawn-plan.md): no spot given, so he starts where every visit does, sat in his chair at the den's
// trading desk (the owner's call, 2026-11-30, home.ts DEN_SEAT); he stays sat until a key moves him, then up the
// den's steps into the room, and the front door waits ("Getting ready…") until the street outside is built, then out
const at = () => {
  const m = document.querySelector('.city-stats')?.textContent.match(/at (-?[\d.]+), (-?[\d.]+)/);
  return m ? [Number(m[1]), Number(m[2]), / · down /.test(document.querySelector('.city-stats')?.textContent ?? '')] : null;
};
/** The page's clock run slow (a second in it for every six), so this renderer's frame or two a second keeps up with a
 * cut scene, which is left out when it can't come in within a few seconds */
const SLOW = () => {
  const K = 6;
  const now = performance.now.bind(performance);
  performance.now = () => now() / K;
  const later = window.setTimeout.bind(window);
  window.setTimeout = (f, ms = 0, ...a) => later(f, ms * K, ...a);
  const frame = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (f) => frame((t) => f(t / K));
};
await scene('wake', null, async (t) => {
  const [x, z] = await t.where();
  if (!(z > 389.9 && z < 390.8 && x > -234.3 && x < -233.4)) throw new Error(`woke at ${x}, ${z}, not in the den's chair`);
  await t.step(`woke sat at the den's desk, at ${x}, ${z}`);
  // (still sat a few seconds on: he gets up when you move, not by himself)
  await t.page.waitForTimeout(4000);
  const [x2, z2] = await t.where();
  if (Math.hypot(x2 - x, z2 - z) > 0.05) throw new Error(`he got up by himself, to ${x2}, ${z2}`);
  await t.step('still sat, waiting for a move');
  // (the view side on to him, turned toward the screens, south: its forward is -z of its matrix, so +z of the world
  // is its -z)
  await t.until('the view turned toward the screens', () => (window.__city?.camera.matrixWorld.elements[10] ?? 0) < -0.2);
  await t.step('looking at the screens');
  // (the view faces south, so S is north, A east, D west, W south: up out of the chair and back from the desk, east
  // along the den past the stool, north to the steps' foot, then up them as the den scene comes down)
  const fn = (want) => new Function(`const m = (${at.toString()})(); return !!m && (${want});`);
  await t.hold('s', 'up out of the chair and back from the desk', fn('m[1] < 389.5'));
  await t.hold('a', 'east along the den', fn('m[0] > -229.0'));
  await t.hold('s', 'north to the steps', fn('m[1] < 387.1'));
  await t.hold('a', 'to the steps\' foot', fn('m[0] > -228.25'));
  await t.hold('s', 'up under the first flight to the turn', fn('m[1] < 384.7'));
  await t.hold('d', 'across the turn', fn('m[0] < -228.85'));
  await t.hold('w', 'up under the second flight and out by the den\'s door', fn('m[1] > 386.8 && !m[2]'));
  await t.step(`up in the room, at ${(await t.where()).join(', ')}`);
  // (wide of the dining table and the stair's well, where a slow frame's coast (about 0.6) can't run him into anything: south
  // behind the dining table, west to the lounge's side of the hall, north up it to the front wall, east along it to
  // the front door's prompt)
  await t.hold('w', 'behind the dining table', fn('m[1] > 388.9'));
  await t.hold('d', 'west to the hall\'s lounge side', fn('m[0] < -232.4'));
  await t.hold('s', 'north up the hall to the front wall', fn('m[1] < 384.8'));
  await t.toward('a', 'Front door', 'along to the front door');
  await t.prompt('Front door');
  await t.until('him to be outside', () => {
    const m = document.querySelector('.city-stats')?.textContent.match(/at (-?[\d.]+), (-?[\d.]+)/);
    return !!m && Number(m[2]) < 383.5;
  });
  await t.step('out by the front door');
  // (the loading line, streetline.ts: gone once the street's up)
  await t.until('the loading line to go', () => document.querySelector('[data-street]').hidden);
  await t.step('no loading line outside');
});

// A new visitor's first time (scenes.ts): the waking scene watched through, over to the game's own camera, and seen
await scene('wakescene', null, async (t) => {
  const seen = await t.page.evaluate(() => localStorage.getItem('degen-city-scenes-v1') ?? '');
  if (!seen.includes('home')) throw new Error(`the waking scene not seen (${seen || 'nothing kept'})`);
  const [x, z] = await t.where();
  if (!(z > 389.9 && z < 390.8 && x > -234.3 && x < -233.4)) throw new Error(`left at ${x}, ${z}, not in the den's chair`);
  await t.step('marked seen, sat at the desk');
}, SLOW);

// Turning while he gets up (the owner's report, 2026-11-18: after the couch the view wouldn't turn): the view dragged
// round by hand as he stands must stay where it's put, not be pulled back behind him
await scene('wakelook', null, async (t) => {
  // (a tap of a move key: up out of the chair onto the spot beside it)
  await t.page.keyboard.down('s');
  await t.page.waitForTimeout(400);
  await t.page.keyboard.up('s');
  await t.until('him to stand up', () => {
    const m = document.querySelector('.city-stats')?.textContent.match(/at (-?[\d.]+), (-?[\d.]+)/);
    return !!m && Number(m[1]) > -233.5;
  });
  await t.step('stood up');
  // (a drag across the canvas: the view turns, walk.ts look())
  const yawOf = () => t.page.evaluate(() => { const e = window.__city.camera.matrixWorld.elements; return Math.atan2(-e[8], -e[10]); });
  const box = await t.page.locator('canvas').first().boundingBox();
  const [cx, cy] = [box.x + box.width / 2, box.y + box.height / 2];
  await t.page.mouse.move(cx, cy);
  await t.page.mouse.down();
  for (let i = 1; i <= 10; i++) await t.page.mouse.move(cx + i * 30, cy);
  await t.page.mouse.up();
  const turned = await yawOf();
  await t.step(`turned the view by hand, to ${turned.toFixed(2)}`);
  // (some frames later it's still where it was put: the swing behind him let go)
  await t.until('a few frames', () => true);
  await t.page.waitForTimeout(4000);
  const after = await yawOf();
  const off = Math.abs(Math.atan2(Math.sin(after - turned), Math.cos(after - turned)));
  if (off > 0.15) throw new Error(`the view was pulled back: ${turned.toFixed(2)} to ${after.toFixed(2)}`);
  await t.step(`still there (${after.toFixed(2)})`);
});

// Home (home.ts): in the yard of Degen's compound in the far west, in through his front door (a fade into the room), a
// few steps in, and out again by the same door
await scene('home', '-232.1,382.45,3.14', async (t) => {
  const inside = () => t.until('him to be inside', () => {
    const m = document.querySelector('.city-stats')?.textContent.match(/at (-?[\d.]+), (-?[\d.]+)/);
    return !!m && Number(m[2]) > 384.0 && Number(m[2]) < 391.3;
  });
  await t.prompt('Go in');
  await inside();
  await t.step(`inside, at ${(await t.where()).join(', ')}`);
  // (back as far as he went: a fixed 1.0 left him wherever the walk in's coasting put him, at a frame or two a
  // second sometimes nearer another prompt than the door's)
  const hall = await t.where();
  await t.go('w', 1.2, 'walked down the hall');
  const down = await t.where();
  await t.go('s', Math.hypot(down[0] - hall[0], down[1] - hall[1]), 'and back to the door');
  await t.prompt('Front door');
  await t.until('him to be outside', () => {
    const m = document.querySelector('.city-stats')?.textContent.match(/at (-?[\d.]+), (-?[\d.]+)/);
    return !!m && Number(m[2]) < 383.5;
  });
  await t.step('out by the front door');
});

// Getting started's second step from his yard (guide.ts `guideWay()`): the compass points the way to it with no waypoint
// set, and Y calls a taxi there; the offer goes while one's on its way, and comes back when it's cancelled
await scene('guidetaxi', '-232.1,381,0', async (t) => {
  const offered = () => !document.querySelector('[data-compass]').hidden && !document.querySelector('[data-compass-taxi]').hidden;
  await t.until('the way to the step, and a taxi', offered);
  const says = await t.page.evaluate(() => document.querySelector('[data-compass-dist]').textContent + ' ' + document.querySelector('[data-compass-name]').textContent);
  if (!/^\d+ m Stock your stall$/.test(says)) throw new Error(`the compass says "${says}"`);
  await t.step(`the compass: ${says}`);
  await t.page.keyboard.press('y');
  await t.until('the taxi called', () => /taxi/i.test(document.querySelector('[data-taxi]:not([hidden])')?.textContent ?? ''));
  await t.until('the offer to go', () => document.querySelector('[data-compass-taxi]').hidden);
  await t.step('Y called the taxi');
  await t.click('[data-taxi-cancel]');
  await t.until('the offer back', offered);
  await t.step('cancelled, and on offer again');
}, () => localStorage.setItem('degen-city-tycoon-v1', JSON.stringify({ v: 1, dorras: 600, counters: { leftHome: 1 }, guide: { step: 1, hidden: false, steps: 8 } })));

// His garage's menu: in the yard by the pier between its two doors, the garage menu open and closed
await scene('homegarage', '-238.35,380', async (t) => {
  await t.prompt('Garage');
  await t.until('the garage menu', () => !!document.querySelector('[data-garage]:not([hidden])'));
  await t.step('the garage menu opened at home');
  await t.click('[data-garage-close]');
  await t.until('the garage menu to close', () => !document.querySelector('[data-garage]:not([hidden])'), null, 60000);
  await t.step('the garage menu closed');
});

// Up through the house (docs/house-plan.md Phases 2 and 3: the turned stair and the roof's steps, walked): at the
// stair's foot in his room, up the first flight to the half landing, across it, up the second to the landing; up the
// roof's steps over the first flight to their platform in the hatch, west out onto the terrace, a few steps along the
// rail, and back in and down them to the landing again
const shows = (label) => (l) => (document.querySelector('[data-walk-prompt]:not([hidden])')?.textContent ?? '').includes(l);
const upNowHome = () => Number(document.querySelector('.city-stats')?.textContent.match(/ · up ([\d.]+)/)?.[1] ?? 0);
await scene('hometerrace', '-228,387.3,0', async (t) => {
  await t.go('w', 2.5, 'walked up the first flight');
  await t.go('a', 0.95, 'across the half landing');
  await t.go('s', 2.4, 'and up the second flight');
  await t.until('him up on the landing', () => Number(document.querySelector('.city-stats')?.textContent.match(/ · up ([\d.]+)/)?.[1] ?? 0) > 1.3, null, 60000);
  await t.step(`up on the landing (${(await t.page.evaluate(upNowHome)).toFixed(1)}), at ${(await t.where()).join(', ')}`);
  // (how far past the stair's head he stops varies: east over the first flight's head, where the roof's steps start,
  // then north up them till the hatch's kerb stops him on their platform)
  await t.hold('d', 'over to the roof\'s steps\' foot', () => Number(document.querySelector('.city-stats')?.textContent.match(/at (-?[\d.]+)/)?.[1] ?? -999) > -228.3);
  // (he glides on a little once a key's let go, so he may come to rest past the steps' middle, against a side rail's
  // end: then he's walked on holding a key toward their middle too, till the rail's end slides him in and he climbs)
  await t.page.keyboard.down('w');
  let side = '';
  try {
    let last = await t.where();
    const t0 = Date.now();
    for (;;) {
      await t.page.waitForTimeout(100);
      const now = await t.where();
      if ((await t.page.evaluate(upNowHome)) > 2.6 && now[1] < 384.8) break;
      if (Date.now() - t0 > 30000) throw new Error(`waited for: up the roof's steps to their platform (stopped at ${now.join(', ')})`);
      const moved = Math.abs(now[1] - last[1]) > 0.005;
      if (!side && !moved && now[1] > 386.3) await t.page.keyboard.down((side = now[0] > -228.1 ? 'a' : 'd'));
      else if (side && now[1] < 386.4) {
        await t.page.keyboard.up(side);
        side = '';
      }
      last = now;
    }
  } finally {
    await t.page.keyboard.up('w');
    if (side) await t.page.keyboard.up(side);
  }
  await t.step(`up the roof's steps to their platform, at ${(await t.where()).join(', ')}`);
  await t.go('a', 0.9, 'out of the hatch onto the terrace');
  await t.until('him up on the terrace', () => Number(document.querySelector('.city-stats')?.textContent.match(/ · up ([\d.]+)/)?.[1] ?? 0) > 2.6, null, 60000);
  await t.step(`up on the terrace (${(await t.page.evaluate(upNowHome)).toFixed(1)}), at ${(await t.where()).join(', ')}`);
  await t.go('a', 1.0, 'walked along the terrace');
  await t.hold('d', 'back in on the steps\' platform', () => Number(document.querySelector('.city-stats')?.textContent.match(/at (-?[\d.]+)/)?.[1] ?? -999) > -228.25);
  await t.hold('s', 'down the roof\'s steps', () => {
    const m = document.querySelector('.city-stats')?.textContent.match(/at (-?[\d.]+), (-?[\d.]+) · up ([\d.]+)/);
    return !!m && Number(m[3]) < 1.6 && Number(m[2]) > 386.6;
  });
  await t.step(`down on the landing again (${(await t.page.evaluate(upNowHome)).toFixed(1)}), at ${(await t.where()).join(', ')}`);
});

// Down the stair (docs/house-plan.md Phase 2): from the landing at the second flight's head, down it to the half
// landing, across, down the first flight into the room
await scene('homestairs', '-229,387.2,0,1.3', async (t) => {
  await t.until('him on the landing', () => Number(document.querySelector('.city-stats')?.textContent.match(/ · up ([\d.]+)/)?.[1] ?? 0) > 1.3, null, 60000);
  await t.go('w', 2.4, 'walked down the second flight');
  await t.go('d', 0.95, 'across the half landing');
  // (the room stops him about 2.7 on: the next check's his being down in it)
  await t.go('s', 2.3, 'and down the first flight');
  await t.until('him down in the room', () => !/ · up /.test(document.querySelector('.city-stats')?.textContent ?? '') && Number(document.querySelector('.city-stats')?.textContent.match(/at (-?[\d.]+), (-?[\d.]+)/)?.[2] ?? 0) > 386.6, null, 60000);
  await t.step(`down in the room, at ${(await t.where()).join(', ')}`);
});

// Upstairs, the office's desk (docs/compound-plan.md Phase 3): it opens the business card, which closes again
await scene('homedesk', '-234.25,389.95,3.14,1.45', async (t) => {
  await t.prompt('Desk');
  await t.until('the business card', () => !!document.querySelector('.city.is-hub'), null, 60000);
  await t.step('the business card opened at the desk');
  await t.page.keyboard.press('Escape');
  await t.until('the card to close', () => !document.querySelector('.city.is-hub'), null, 60000);
  await t.step('the card closed');
});

// Down to his basement (docs/compound-plan.md Phase 4; docs/house-plan.md Phase 3: the den's steps, walked): through the
// den's door under the stair in his room, down under the second flight to the turn, across, down under the first to
// the den's floor, a few steps into the den, back, and up the same way to the room
const downHome = () => Number(document.querySelector('.city-stats')?.textContent.match(/ · down ([\d.]+)/)?.[1] ?? 0);
await scene('homeden', '-229,387.05,0', async (t) => {
  await t.hold('w', 'through the den\'s door and down under the second flight', () => {
    const m = document.querySelector('.city-stats')?.textContent.match(/at (-?[\d.]+), (-?[\d.]+) · down ([\d.]+)/);
    return !!m && Number(m[3]) >= 0.5 && Number(m[2]) < 384.7;
  });
  await t.hold('d', 'across the turn', () => Number(document.querySelector('.city-stats')?.textContent.match(/at (-?[\d.]+)/)?.[1] ?? -999) > -228.2);
  await t.hold('s', 'down under the first flight to the den\'s floor', () => {
    const m = document.querySelector('.city-stats')?.textContent.match(/at (-?[\d.]+), (-?[\d.]+) · down ([\d.]+)/);
    return !!m && Number(m[3]) >= 1.1 && Number(m[2]) > 386.7;
  });
  await t.step(`down in the den (${(await t.page.evaluate(downHome)).toFixed(1)}), at ${(await t.where()).join(', ')}`);
  await t.go('a', 1.2, 'walked into the den');
  await t.hold('d', 'and back to the steps\' foot', () => Number(document.querySelector('.city-stats')?.textContent.match(/at (-?[\d.]+)/)?.[1] ?? -999) > -228.25);
  await t.hold('w', 'up under the first flight to the turn', () => {
    const m = document.querySelector('.city-stats')?.textContent.match(/at (-?[\d.]+), (-?[\d.]+)/);
    return !!m && Number(m[2]) < 384.7;
  });
  // (west past the spine's end: the den's doorway is the flight's whole width, so anywhere under the flight goes out)
  await t.hold('a', 'across the turn', () => Number(document.querySelector('.city-stats')?.textContent.match(/at (-?[\d.]+)/)?.[1] ?? -999) < -228.85);
  await t.hold('s', 'up under the second flight and out by the den\'s door', () => {
    const m = document.querySelector('.city-stats')?.textContent.match(/at (-?[\d.]+), (-?[\d.]+)/);
    return !!m && Number(m[2]) > 386.8 && !/ · down /.test(document.querySelector('.city-stats')?.textContent ?? '');
  });
  await t.step(`up in the room again, at ${(await t.where()).join(', ')}`);
});

// His workshop (docs/workshop-plan.md): inside at its console, the garage's menu opened on its kit, the car on the lift
await scene('homeworkshop', '-229.8,372.28', async (t) => {
  await t.prompt('Workshop');
  await t.until('the garage menu on its kit', () => !!document.querySelector('[data-garage]:not([hidden]) [data-tab="kit"][aria-selected="true"], [data-garage]:not([hidden]) [data-tab="kit"].is-on, [data-garage]:not([hidden]) [data-tab="kit"][aria-pressed="true"]'));
  await t.step('the garage menu opened on its kit at the workshop');
  await t.click('[data-garage] [data-tab="wheels"]');
  await t.page.waitForTimeout(6000);
  await t.step('the wheels tab, close on a wheel, the lift up');
  await t.click('[data-garage-close]');
  await t.until('the garage menu to close', () => !document.querySelector('[data-garage]:not([hidden])'), null, 60000);
  await t.step('the garage menu closed');
});

// ...and walked into from the yard: through its roller door to the console
await scene('homeworkshopdoor', '-231.6,378.4,0', async (t) => {
  await t.step('on the drive, facing the workshop');
  await t.go('w', 5.8, 'walked in through the roller door');
  const [x, z] = await t.where();
  if (!(z < 373.2 && x > -236 && x < -227.2)) throw new Error(`not inside the workshop: at ${x}, ${z}`);
  await t.step(`inside, at ${x}, ${z}`);
});

// The city garage's showroom (garage.ts): its menu at the office door, the camera close on a wheel for the wheels tab
await scene('citygarage', '89.4,144.6', async (t) => {
  await t.prompt('Garage');
  await t.until('the garage menu', () => !!document.querySelector('[data-garage]:not([hidden])'));
  await t.step('the garage menu opened at the showroom');
  await t.click('[data-garage] [data-tab="wheels"]');
  await t.page.waitForTimeout(6000);
  await t.step('the wheels tab, close on a wheel on the turntable');
  await t.click('[data-garage-close]');
  await t.until('the garage menu to close', () => !document.querySelector('[data-garage]:not([hidden])'), null, 60000);
  await t.step('the garage menu closed');
});

// In his house (home.ts HOME_USES): at the den's vault (docs/interior-plan.md Phase 1), the stash's card opens and
// closes; at the wardrobe upstairs, the fitting room opens in Drop 001's panel and closes
await scene('homestash', '-231.75,384.55,0,-1.17', async (t) => {
  await t.prompt('Stash');
  await t.until('the stash card', () => !!document.querySelector('[data-stash]:not([hidden]) [data-stash-inv]'));
  await t.step('the stash opened');
  await t.click('[data-stash-close]');
  await t.until('the stash to close', () => !document.querySelector('[data-stash]:not([hidden])'), null, 60000);
  await t.step('the stash closed');
});
// (the wardrobe is the dressing room's rails upstairs now, docs/interior-plan.md Phase 3)
await scene('homewardrobe', '-232.35,386.77,3.14,1.45', async (t) => {
  await t.prompt('Wardrobe');
  await t.until('the fitting room', () => !!document.querySelector('[data-panel]:not([hidden]) [data-fit-items]'));
  await t.step('the fitting room opened at the wardrobe');
  await t.click('[data-panel-close]');
  await t.until('the fitting room to close', () => !document.querySelector('[data-panel] [data-fit-items]') || !!document.querySelector('[data-panel][hidden]'), null, 60000);
  await t.step('the fitting room closed');
});

// The car: beside it in Degen's garage at home (home.ts CAR_HOME), in, out through the door and down the driveway, out
// Your motorbike (bikes.ts, docs/bikes-plan.md): on at home, ridden out of the garage, off; the scooter a new save
// starts with, then the Alley Cat and the Neon Blade (the save's bike set before the page loads)
const rideBike = async (t) => {
  await t.prompt('Get on');
  await t.until('on the bike', () => !!document.querySelector('.city.is-driving'));
  await t.step('on the bike');
  await t.go('w', 4, 'rode out of the garage');
  await t.page.keyboard.press('f');
  await t.until('off the bike', () => !document.querySelector('.city.is-driving'));
  await t.step('off the bike');
};
await scene('bike', '-239.95,382.6', rideBike);
for (const [name, model, paint] of [['bike-street', 'streetbike', 'red'], ['bike-sport', 'sportbike', 'cyan']])
  await scene(name, '-239.85,382.6', rideBike, `localStorage.setItem('degen-city-bike-v1', ${JSON.stringify(JSON.stringify({ model, paint }))})`);

await scene('car', '-241.3,379.3', async (t) => {
  await t.prompt('Get in');
  await t.until('in the car', () => !!document.querySelector('.city.is-driving'));
  await t.step('in the car');
  await t.go('w', 4, 'drove out of the garage');
  await t.page.keyboard.press('f');
  await t.until('out of the car', () => !document.querySelector('.city.is-driving'));
  await t.step('out of the car');
});

// The motorway's new interchanges behind `?exits=new` (docs/exits-plan.md 6c3): at each, your car up an on-ramp from
// its frontage road onto the climb, then down an off-ramp from beside the deck to the ground, holding its lane (the
// ramps run straight along the ring's sides: no steering); at the north, also round the ring's banked corner, the car
// leaning with it (banking.ts). Started where each drive starts (walk.ts's `drive`, the debug hook: drive.ts `bring()`
// takes a height and moves the car you're in; its `height` and `vehicle.lean` read); the numbers are the new plan's (exitsplan.ts), the deck at 3.8.
const EXIT_DRIVES = {
  north: { on: { x: 77.5, z: -161.3, yaw: 0, y: 0.24 }, off: { x: -87.5, z: -161.3, yaw: 0, y: 3.56 }, corner: { x: 240.38, z: -155.06, yaw: -0.57, y: 3.8 } },
  east: { on: { x: 266.3, z: 150, yaw: -1.57, y: 0.24 }, off: { x: 266.3, z: -87.5, yaw: -1.57, y: 3.56 } },
  south: { on: { x: -17.5, z: 311.3, yaw: -3.14, y: 0.24 }, off: { x: 147.5, z: 311.3, yaw: -3.14, y: 3.56 } },
  west: { on: { x: -206.3, z: -17.5, yaw: 1.57, y: 0.24 }, off: { x: -206.3, z: 220, yaw: 1.57, y: 3.56 } },
};
for (const [side, drive] of Object.entries(EXIT_DRIVES))
  await scene(
    `exits-${side}`,
    `${drive.on.x},${drive.on.z}`,
    async (t) => {
      const height = () => t.page.evaluate(() => globalThis.__city.walk.drive.height);
      /** Off the ramp's line (it runs along x or z): how far across it from where it started */
      const across = async (from) => {
        const at = await t.where();
        return Math.abs(Math.cos(from.yaw)) > 0.5 ? Math.abs(at[1] - from.z) : Math.abs(at[0] - from.x);
      };
      const start = async (at, what) => {
        // (your car brought there, at its height; walking, you're standing on it: in you get; driving, it's moved on)
        if (!(await t.page.evaluate((a) => globalThis.__city.walk.drive.bring(a.x, a.z, a.yaw, a.y), at))) throw new Error(`no car at ${what}`);
        if (!(await t.page.evaluate(() => globalThis.__city.walk.driving))) await t.page.keyboard.press('f');
        await t.until(`in the car at ${what}`, () => !!document.querySelector('.city.is-driving'));
        await t.step(`in the car at ${what} (${(await height()).toFixed(2)} up)`);
      };
      await start(drive.on, 'the on-ramp\'s foot');
      await t.hold('w', 'up the on-ramp, climbing', (y) => globalThis.__city.walk.drive.height >= y, drive.on.y + 1.2, 240000);
      if ((await across(drive.on)) > 1.2) throw new Error(`off its lane: ${(await across(drive.on)).toFixed(2)} across`);
      await start(drive.off, 'the off-ramp, beside the deck');
      await t.hold('w', 'down the off-ramp to the ground', () => globalThis.__city.walk.drive.height < 0.6, null, 240000);
      if ((await across(drive.off)) > 1.2) throw new Error(`off its lane: ${(await across(drive.off)).toFixed(2)} across`);
      if (drive.corner) {
        await start(drive.corner, "the ring's corner, up on the deck");
        await t.go('w', 4, 'round the corner');
        const lean = await t.page.evaluate(() => globalThis.__city.walk.drive.vehicle.lean);
        const up = await height();
        if (Math.abs(lean) < 0.03 || Math.abs(up - 3.8) > 0.2) throw new Error(`not banked on the deck: leaning ${lean.toFixed(3)}, ${up.toFixed(2)} up`);
        await t.step(`leaning with the corner's banking (${lean.toFixed(3)}), on the deck`);
      }
    },
    undefined,
    undefined,
    '&exits=new'
  );

// On foot, out on the garage's forecourt (open ground all round): walk, sprint, jump, crouch, and the hub
await scene('foot', '86,138.5', async (t) => {
  await t.go('w', 1.5, 'walked');
  await t.go('w', 2.5, 'sprinted', ['Shift']);
  await t.page.keyboard.press('Space');
  await t.page.waitForTimeout(3000);
  await t.step('jumped');
  await t.page.keyboard.press('c');
  await t.go('s', 0.6, 'crouched and backed up');
  await t.page.keyboard.press('c');
  // (a first Esc may only free the mouse)
  for (let i = 0; i < 2 && !(await t.has('.city.is-hub')); i++) {
    await t.page.keyboard.press('Escape');
    await t.page.waitForTimeout(2500);
  }
  if (!(await t.has('.city.is-hub'))) throw new Error('the hub did not open on Esc');
  await t.step('the hub opened');
  await t.page.keyboard.press('Escape');
  await t.until('the hub to close', () => !document.querySelector('.city.is-hub'), null, 60000);
  if (!(await t.page.evaluate(() => document.body.classList.contains('is-walking')))) throw new Error('walking ended when the hub closed');
  await t.step('the hub closed, still walking');
});

// Over a high wall (docs/climb-plan.md): Jump running at Degen's compound's wall climbs it (the staged climb,
// wallclimb.ts) down into the compound, back out over it to the street, and over it once more from his eyes
// (climbview.ts): the wall stands from z 368 to 368.3, he lands about half a tile past it
const climbOver = async (t, key, what, past) => {
  await t.page.keyboard.down(key);
  try {
    // (Jump as he runs at it: pressed again if a slow frame had him out of reach, or in the air from the last press)
    for (let i = 0; i < 30; i++) {
      await t.page.keyboard.press('Space');
      if (await t.page.waitForFunction(past, null, { timeout: 4000, polling: 'raf' }).then(() => true, () => false)) break;
    }
  } finally {
    await t.page.keyboard.up(key);
  }
  if (!(await t.page.evaluate(past))) throw new Error(`${what}: not over it (at ${(await t.page.evaluate(at))?.join(', ')})`);
  await t.step(what);
  // (the landing done and the camera settled before the next)
  await t.page.waitForTimeout(4000);
};
// (run on a little past the landing: the camera's back behind him then, so S is back at the wall. Landed stood
// still it stays beside him, and the stick goes by it)
const inCompound = () => Number(document.querySelector('.city-stats')?.textContent.match(/at -?[\d.]+, (-?[\d.]+)/)?.[1]) > 369.4;
const inStreet = () => Number(document.querySelector('.city-stats')?.textContent.match(/at -?[\d.]+, (-?[\d.]+)/)?.[1]) < 367.7;
await scene('climb', '-240,367.5,3.14159', async (t) => {
  await climbOver(t, 'w', 'climbed the compound wall, down inside it', inCompound);
  await climbOver(t, 's', 'climbed back out to the street', inStreet);
  await t.page.keyboard.press('v');
  await t.page.waitForTimeout(2500);
  await climbOver(t, 'w', 'climbed it from his eyes', inCompound);
  if (!(await t.page.evaluate(() => document.body.classList.contains('is-walking')))) throw new Error('walking ended over the wall');
});

// Over Riverside Raceway's fence (kartvenue2.ts FENCE2_BOXES, marked a fence to climb as the venue's solids join): its
// north run stands from z 145 to 145.12; in over it from the river's side, and back out
const inRaceway = () => Number(document.querySelector('.city-stats')?.textContent.match(/at -?[\d.]+, (-?[\d.]+)/)?.[1]) > 146.2;
const outOfRaceway = () => Number(document.querySelector('.city-stats')?.textContent.match(/at -?[\d.]+, (-?[\d.]+)/)?.[1]) < 144.7;
await scene('kartfence', '-555,144.2,3.14159', async (t) => {
  await climbOver(t, 'w', "climbed the raceway's fence, down inside it", inRaceway);
  await climbOver(t, 's', 'climbed back out to the riverside', outOfRaceway);
  if (!(await t.page.evaluate(() => document.body.classList.contains('is-walking')))) throw new Error('walking ended over the fence');
});

// Things worth carrying (docs/inventory-plan.md Phase 5): an energy drink bought at an Uptown coffee cart (inventory.ts
// SELLERS), drunk from the hotbar, its boost's chip counting down
await scene('items', '-184.3,0.55', async (t) => {
  await t.prompt('Energy drink');
  await t.until('an energy drink in the hotbar', () => [...document.querySelectorAll('.hb-slot')].some((s) => /Energy/.test(s.getAttribute('aria-label') ?? '')));
  await t.step('an energy drink bought');
  const i = await t.page.evaluate(() => [...document.querySelectorAll('.hb-slot')].findIndex((s) => /Energy/.test(s.getAttribute('aria-label') ?? '')));
  await t.page.keyboard.press(`Digit${i + 1}`);
  await t.until('its chip counting down', () => /\d+s/.test(document.querySelector('[data-boosts]:not([hidden])')?.textContent ?? ''), null, 60000);
  await t.step('drunk: its chip counting down');
});

// The gun store: at the Armoury's counter (solids.ts RACK), the store open and closed
await scene('guns', '50.7,54.7', async (t) => {
  await t.prompt('Gun store');
  await t.until('the gun store', () => !!document.querySelector('[data-shop]:not([hidden])'));
  await t.step('the gun store opened');
  await t.click('[data-shop-close]');
  await t.until('the gun store to close', () => !document.querySelector('[data-shop]:not([hidden])'), null, 60000);
  await t.step('the gun store closed');
});

// The metro: at Downtown station's door (metro.ts STATIONS), its card, a ride, skipped to the end
await scene('metro', '68.4,37.5', async (t) => {
  const from = await t.where();
  await t.prompt('Metro');
  await t.until('the station card', () => !!document.querySelector('[data-metro]:not([hidden]) [data-trip^="metro:"]'));
  await t.step('the station card opened (both lines)');
  await t.click('[data-metro] [data-trip^="metro:"]');
  await t.until('the ride', () => !!document.querySelector('.city.is-riding'));
  await t.step('riding');
  await t.page.waitForTimeout(4000);
  await t.click('[data-metro-skip]');
  await t.until('the ride to end', () => !document.querySelector('.city.is-riding'));
  // (the readout is painted once a second: wait for it to say where he stepped out)
  await t.until('him to step out at another station', ([x, z]) => {
    const m = document.querySelector('.city-stats')?.textContent.match(/at (-?[\d.]+), (-?[\d.]+)/);
    return !!m && Math.hypot(Number(m[1]) - x, Number(m[2]) - z) > 30;
  }, from, 60000);
  await t.step(`stepped out at ${(await t.where()).join(', ')}`);
});

// A kart race: at Riverside Raceway's clubhouse's door (kartswitch.ts KART2_PLACE.door), a single race started (the
// header names the raceway), driven a little, quit
await scene('karts', '-517,172.9', async (t) => {
  await t.prompt('Clubhouse');
  await t.until('the clubhouse menu', () => !!document.querySelector('[data-karts]:not([hidden]) [data-kart-single]'));
  await t.step('the clubhouse menu opened');
  await t.click('[data-karts] [data-kart-single]');
  await t.until('the race', () => !!document.querySelector('.city.is-karting'), null, 300000);
  const named = await t.page.evaluate(() => document.querySelector('.city')?.dataset.kart ?? '');
  if (!/Riverside/.test(named)) throw new Error(`racing on ${named}, not Riverside Raceway`);
  await t.step('on the grid at Riverside Raceway');
  // (the lights, then the clock runs)
  await t.page.keyboard.down('w');
  const clock = () => t.page.evaluate(() => document.querySelector('[data-kart-clock]')?.textContent ?? '');
  const c0 = await clock();
  await t.until('the race clock to run', (c) => (document.querySelector('[data-kart-clock]')?.textContent ?? '') !== c, c0, 240000);
  await t.page.waitForTimeout(6000);
  await t.page.keyboard.up('w');
  await t.step(`racing, the clock at ${await clock()}`);
  // (two presses quit a race, the second while the first's ask still shows)
  for (let i = 0; i < 4 && (await t.has('.city.is-karting')); i++) {
    await t.page.keyboard.press('Escape');
    await t.page.waitForTimeout(500);
    await t.page.keyboard.press('Escape');
    await t.page.waitForTimeout(3000);
  }
  if (await t.has('.city.is-karting')) throw new Error('the race did not end on Esc');
  await t.step('quit the race');
});

// Golf (docs/golf-game-plan.md Phase 2): at Knob Hill's door, Play golf, the 1st tee, a swing (start, power on the
// way up, accuracy on the way down), the ball off and the next shot to play, Esc out
await scene('golf', '528,-497.6', async (t) => {
  await t.prompt('Play golf');
  await t.until('the golf menu', () => !!document.querySelector('.golf-menu:not([hidden]) [data-golf-one]'), null, 120000);
  await t.step('the menu');
  await t.click('.golf-menu [data-golf-front]');
  await t.until('the round', () => !!document.querySelector('.golf-hud:not([hidden])'), null, 120000);
  await t.step('on the 1st tee');
  const stroke = () => t.page.evaluate(() => document.querySelector('[data-golf-stroke]')?.textContent ?? '');
  // (the hole's fly-over first: any key skips it, then the swing's tip)
  await t.page.keyboard.press('Space');
  await t.until('the fly-over skipped', () => document.querySelector('[data-golf-tip]')?.textContent === 'Space: swing', null, 60000);
  await t.step('the fly-over skipped');
  await t.page.keyboard.press('Space');
  await t.page.waitForTimeout(800);
  await t.page.keyboard.press('Space');
  await t.page.waitForTimeout(1250);
  await t.page.keyboard.press('Space');
  await t.step('the swing');
  await t.until('the next shot', () => (document.querySelector('[data-golf-stroke]')?.textContent ?? '') === 'Stroke 2', null, 60000);
  await t.step(`the ball played: ${await stroke()}, ${await t.page.evaluate(() => document.querySelector('[data-golf-to]')?.textContent ?? '')}`);
  // (Esc closes the control card first if it's up, then quits)
  for (let i = 0; i < 3 && (await t.has('.city.is-golfing')); i++) {
    await t.page.keyboard.press('Escape');
    await t.page.waitForTimeout(1500);
  }
  if (await t.has('.city.is-golfing')) throw new Error('the round did not end on Esc');
  await t.step(`quit the round, ${await t.page.evaluate(() => document.querySelector('.city-stats')?.textContent?.match(/at -?[\d.]+, -?[\d.]+/)?.[0] ?? '')}`);
  // (the round left part-way is kept: the menu offers to carry it on)
  await t.page.waitForTimeout(1500);
  await t.prompt('Play golf');
  await t.until('Continue on the menu', () => !!document.querySelector('.golf-menu:not([hidden]) [data-golf-continue]:not([hidden])'), null, 120000);
  await t.step(`the menu offers ${await t.page.evaluate(() => document.querySelector('[data-golf-continue]')?.textContent ?? '')}`);
  // A hole played through (Phase 4): the 1st on its own, every shot the meter's three presses, till its card
  await t.click('.golf-menu [data-golf-one]');
  await t.until('the 1st tee', () => !!document.querySelector('.golf-hud:not([hidden])'), null, 120000);
  await t.page.keyboard.press('KeyF');
  for (let shot = 1; shot <= 12; shot++) {
    await t.until(
      'a shot to play or the card',
      () => !!document.querySelector('.golf-card:not([hidden])') || document.querySelector('[data-golf-tip]')?.textContent === 'Space: swing',
      null,
      120000
    );
    if (await t.has('.golf-card:not([hidden])')) break;
    await t.page.keyboard.press('Space');
    await t.page.waitForTimeout(700);
    await t.page.keyboard.press('Space');
    await t.page.waitForTimeout(1250);
    await t.page.keyboard.press('Space');
    // (the ball off: the tip goes till the next shot's ready)
    await t.until('the swing', () => document.querySelector('[data-golf-tip]')?.textContent !== 'Space: accuracy', null, 60000);
    await t.page.waitForTimeout(1500);
  }
  await t.until("the hole's card", () => !!document.querySelector('.golf-card:not([hidden])'), null, 120000);
  const card = await t.page.evaluate(() => `${document.querySelector('[data-golf-card-score]')?.textContent} · ${document.querySelector('[data-golf-card-line]')?.textContent} · ${document.querySelector('[data-golf-card-take]')?.textContent}`);
  await t.step(`the hole played: ${card}`);
  await t.click('.golf-card [data-golf-done]');
  await t.until('the round over', () => !document.querySelector('.city.is-golfing'), null, 60000);
  await t.step('back at the door');
});

// Golf on a phone on its side (Phase 4): the touch controls, a club down, and the swing's pull-back (a real touch
// dragged down the screen and let go)
await scene(
  'golf-touch',
  '528,-497.6',
  async (t) => {
    await t.prompt('Play golf');
    await t.until('the golf menu', () => !!document.querySelector('.golf-menu:not([hidden]) [data-golf-one]'), null, 120000);
    await t.click('.golf-menu [data-golf-one]');
    await t.until('the touch controls', () => !!document.querySelector('.golf-hud:not([hidden]) .golf-touch [data-golf-view]')?.getClientRects().length, null, 120000);
    const cdp = await t.page.context().newCDPSession(t.page);
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    // (a tap skips the hole's fly-over)
    const mid = await t.page.evaluate(() => {
      const b = document.querySelector('[data-golf-pull]').getBoundingClientRect();
      return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
    });
    await touch('touchStart', mid.x, mid.y);
    await touch('touchEnd', 0, 0);
    await t.until('the pull-back tip', () => document.querySelector('[data-golf-tip]')?.textContent === 'Pull back to swing', null, 60000);
    await t.step('on the tee, by touch');
    const r = await t.page.evaluate(() => {
      const b = document.querySelector('[data-golf-pull]').getBoundingClientRect();
      return { x: b.left + b.width / 2, y: b.top + 10 };
    });
    await touch('touchStart', r.x, r.y);
    for (let i = 1; i <= 8; i++) await touch('touchMove', r.x + i, r.y + i * 13);
    await t.until('the pull drawn', () => !document.querySelector('[data-golf-pull-line]')?.hidden, null, 30000);
    await t.step('pulled back');
    await touch('touchEnd', 0, 0);
    await t.until('the next shot', () => (document.querySelector('[data-golf-stroke]')?.textContent ?? '') === 'Stroke 2', null, 90000);
    await t.step(`the ball played by touch: ${await t.page.evaluate(() => document.querySelector('[data-golf-to]')?.textContent ?? '')}`);
    await t.click('[data-golf-quit]');
    await t.until('the round left', () => !document.querySelector('.city.is-golfing'), null, 60000);
    await t.step('quit');
  },
  undefined,
  { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true }
);

// Flying: beside your aircraft in Hangar 1 (airfield.ts HANGAR_SPOT), in, rolling out under power (Shift the lever up:
// WASD flies it, W / S the stick, walk.ts flyFrame)
await scene('fly', '126.8,347.4', async (t) => {
  await t.prompt('Fly the');
  await t.until('in the aircraft', () => !!document.querySelector('.city.is-flying'));
  await t.step('in the aircraft');
  await t.go('Shift', 4, 'rolled out');
});

// Endswood's sky network (southsky.ts): at The Core's lift door (its north face), up to the third floor and down again;
// then from the foot of its stair (its south face, facing up it) walked up to its landing
const upNow = () => Number(document.querySelector('.city-stats')?.textContent.match(/ · up ([\d.]+)/)?.[1] ?? 0);
await scene('sky', '-50.15,370.6,2.926', async (t) => {
  await t.prompt('Lift');
  await t.until('the lift card', () => !!document.querySelector('[data-metro]:not([hidden]) [data-lift-to="3"]'));
  await t.step('the lift card opened');
  await t.click('[data-lift-to="3"]');
  await t.until('up on the third floor', (f) => Number(document.querySelector('.city-stats')?.textContent.match(/ · up ([\d.]+)/)?.[1] ?? 0) > 3, null, 120000);
  await t.step(`up on the third floor (${(await t.page.evaluate(upNow)).toFixed(1)})`);
  await t.prompt('Lift');
  await t.until('the lift card again', () => !!document.querySelector('[data-metro]:not([hidden]) [data-lift-to="0"]'));
  await t.click('[data-lift-to="0"]');
  await t.until('back on the ground', () => !/ · up /.test(document.querySelector('.city-stats')?.textContent ?? ''), null, 120000);
  await t.step('back on the ground');
});
// The Emporium complex walked (complexinside.ts, docs/emporium-plan.md Phase 4): in through the grand front's middle
// door to the grand hall and on to the core's south lift door, the main tower's lift up to its thirteenth floor, a walk there, the lift to its roof
await scene('emporium', '30,40.6,0', async (t) => {
  await t.go('w', 2.5, 'in through the grand front');
  // (the complex's grand hall is deep since its rebuild, docs/emporium-plan.md: about 8 tiles from the door to the core)
  await t.toward('w', 'Lift', 'across the grand hall to the core', 120000);
  await t.prompt('Lift');
  await t.until('the lift card', () => !!document.querySelector('[data-metro]:not([hidden]) [data-lift-to="13"]'));
  await t.step('the lift card opened');
  await t.click('[data-lift-to="13"]');
  await t.until('up on the thirteenth floor', () => Number(document.querySelector('.city-stats')?.textContent.match(/ · up ([\d.]+)/)?.[1] ?? 0) > 20, null, 120000);
  await t.step(`up on the thirteenth floor (${(await t.page.evaluate(upNow)).toFixed(1)})`);
  // (since Phase 11 its floor's mini golf holes ring the core: a short walk out on the walkway between them; he's let
  // out stepped out from the lift, a hole's edge ahead, so along the walkway to his right)
  await t.go('d', 0.6, 'walked out across the floor');
  await t.toward('a', 'Lift', 'back to the lift');
  await t.prompt('Lift');
  await t.until('the lift card again', () => !!document.querySelector('[data-metro]:not([hidden]) [data-lift-to]'));
  await t.page.evaluate(() => [...document.querySelectorAll('[data-metro] [data-lift-to]')].at(-1).click());
  await t.until('up on the roof', () => Number(document.querySelector('.city-stats')?.textContent.match(/ · up ([\d.]+)/)?.[1] ?? 0) > 55, null, 120000);
  await t.step(`up on the roof (${(await t.page.evaluate(upNow)).toFixed(1)})`);
});
// The Emporium's arcade (arcade-ui.ts, docs/emporium-plan.md Phase 5): at Pulse Breaker's cabinet in the grand hall, F,
// the camera onto its screen and the game over the city, Start, a few seconds' play, Esc back to the hall
// The cut scenes in play (scenes.ts): in at the Emporium's front doors for the first time, its scene; then not again
await scene(
  'cutscenes',
  '30,40.6,0',
  async (t) => {
    const film = () => !!document.querySelector('.film.is-scene');
    await t.page.keyboard.down('w');
    await t.until("the Emporium's scene at its doors", film, null, 90000).finally(() => t.page.keyboard.up('w'));
    const from = await t.where();
    await t.step(`the scene at the doors, from ${from.join(', ')}`);
    await t.until('it to come in, or be left out', () => !document.querySelector('.film') || !!window.__film?.ready, null, 90000);
    // (its Sound button: on at a press, off at M, and neither skips it. Left out if the scene was)
    if (await t.page.evaluate(film)) {
      const lit = (v) => t.until(`the Sound button ${v ? 'on' : 'off'}`, (v) => !document.querySelector('.film.is-scene') || document.querySelector('[data-film-sound]')?.getAttribute('aria-pressed') === v, String(v), 30000);
      await t.page.evaluate(() => document.querySelector('[data-film-sound]').click());
      await lit(true);
      await t.page.waitForTimeout(300);
      if (!(await t.page.evaluate(film))) throw new Error('the Sound button skipped the scene');
      await t.step('its Sound button turned the sound on, the scene still going');
      await t.page.keyboard.press('m');
      await lit(false);
      await t.step('and M turned it off');
    }
    await t.page.waitForTimeout(500);
    await t.page.keyboard.press('Escape');
    await t.until('it skipped', () => !document.querySelector('.film'));
    const to = await t.where();
    if (Math.hypot(to[0] - from[0], to[1] - from[1]) > 0.6) throw new Error(`moved by the scene, to ${to.join(', ')}`);
    if (!(await t.page.evaluate(() => (localStorage.getItem('degen-city-scenes-v1') ?? '').includes('emporium')))) throw new Error('the scene not marked seen');
    await t.step('skipped, back where he was, marked seen');
    await t.go('w', 0.8, 'walking on into the hall');
    if (await t.page.evaluate(film)) throw new Error('the scene came again');
  },
  SLOW,
  undefined,
  '&scenes'
);
// Lot 9's (the owner's pick of 2026-12-26): in at its gate off the avenue, its scene all the way through, left standing where he was
await scene(
  'lot9scene',
  '-19.4,507,1.571',
  async (t) => {
    const film = () => !!document.querySelector('.film.is-scene');
    await t.page.keyboard.down('w');
    await t.until("Lot 9's scene at its gate", film, null, 90000).finally(() => t.page.keyboard.up('w'));
    const from = await t.where();
    await t.step(`the scene at the gate, from ${from.join(', ')}`);
    await t.until('it over, back in the game', () => !document.querySelector('.film'), null, 120000);
    const to = await t.where();
    if (Math.hypot(to[0] - from[0], to[1] - from[1]) > 0.6) throw new Error(`moved by the scene, to ${to.join(', ')}`);
    if (!(await t.page.evaluate(() => (localStorage.getItem('degen-city-scenes-v1') ?? '').includes('lot9')))) throw new Error('the scene not marked seen');
    await t.step('played through, back where he was, marked seen');
    await t.go('w', 0.8, 'walking on up the lane');
    if (await t.page.evaluate(film)) throw new Error('the scene came again');
  },
  SLOW,
  undefined,
  '&scenes'
);
// Lot 9's story, Phase 1 (docs/lot9-story-plan.md): Wick by the fire, a clue looked at (its card, its pay, kept), shut with
// F and by walking off, Wick saying more for it, and what's noticed listed in the hub's Missions tab
await scene('lot9story', '-71.1,511.7,0', async (t) => {
  const card = () => document.querySelector('[data-story]:not([hidden])')?.textContent ?? '';
  const shut = () => !document.querySelector('[data-story]:not([hidden])');
  const put = (x, z, yaw) => t.page.evaluate(([x, z, yaw]) => globalThis.__city.walk.enter({ x, z, yaw }), [x, z, yaw]);
  await t.prompt('Talk');
  await t.until("Wick's first line", () => /Fire's free/.test(document.querySelector('[data-story]:not([hidden])')?.textContent ?? ''), null, 30000);
  await t.step(`Wick: ${(await t.page.evaluate(card)).replace(/\s+/g, ' ').trim()}`);
  await t.prompt('Close');
  await t.until('her card shut with F', shut, null, 30000);
  for (const [id, label, x, z, says] of [
    ['prints', 'Look', -42.9, 534.6, 'Nobody went in'],
    ['cable', 'Look', -56.0, 531.0, 'goes down'],
    ['sign', 'Look', -121.0, 522.6, 'no such street'],
    ['photo', 'Look', -24.7, 508.8, 'no sky'],
    ['dog', 'Look', -42.9, 539.0, 'listening'],
    ['radio', 'Listen', -69.6, 512.2, 'station'],
  ]) {
    await put(x, z, 0);
    await t.prompt(label);
    await t.until(`${id}'s card`, (w) => (document.querySelector('[data-story]:not([hidden])')?.textContent ?? '').includes(w), says, 30000);
    if (!/\+20 XP/.test(await t.page.evaluate(card))) throw new Error(`${id}: no pay on the first look`);
    if (!(await t.page.evaluate((id) => JSON.parse(localStorage.getItem('degen-city-story-v1')).found.includes(id), id))) throw new Error(`${id} not kept`);
    await t.step(`${id} noticed`);
  }
  // (the last one's card goes as he's somewhere else)
  await put(-71.1, 511.7, 0);
  await t.prompt('Talk');
  await t.until('Wick saying more', () => /when you're ready/.test(document.querySelector('[data-story]:not([hidden])')?.textContent ?? ''), null, 30000);
  await t.step('Wick knows');
  await t.page.keyboard.press('Escape');
  await t.until('shut with Esc', shut, null, 30000);
  await t.click('[data-hub-open]');
  await t.click('[data-hub] [data-tab="missions"]');
  await t.until('six noticed in the hub', () => document.querySelectorAll('[data-noticed]:not([hidden]) li').length === 6, null, 30000);
  await t.step('listed in Missions');
});
// Lot 9's story, Phase 2: everything noticed, so the caravan lets him in: its scene, then Tallow Row's, him stood at the
// stairs' foot; a walk down the Row; back up on to the caravan's step; and down again, with no scene this time
const NOTICED = () => localStorage.getItem('degen-city-story-v1') ?? localStorage.setItem('degen-city-story-v1', JSON.stringify({ v: 1, found: ['prints', 'cable', 'sign', 'photo', 'dog', 'radio'] }));
await scene(
  'lot9row',
  '-44,536.8,1.571',
  async (t) => {
    const film = () => !!document.querySelector('.film.is-scene');
    const none = () => !document.querySelector('.film') && !document.querySelector('.city.is-black, .city.is-fading');
    const below = () => /go up/i.test(document.querySelector('[data-walk-prompt]:not([hidden])')?.textContent ?? '');
    const top = await t.where();
    await t.prompt('Go down');
    await t.until("the caravan's scene", film, null, 120000);
    await t.step('the caravan opening');
    await t.until("Tallow Row's scene", () => (localStorage.getItem('degen-city-scenes-v1') ?? '').includes('caravan') && !!document.querySelector('.film.is-scene'), null, 150000);
    await t.step('Tallow Row');
    await t.until('it over', none, null, 150000);
    await t.until('him at the foot of the stairs', below, null, 60000);
    const foot = await t.where();
    if (!(await t.page.evaluate(() => JSON.parse(localStorage.getItem('degen-city-story-v1')).been))) throw new Error('his having been not kept');
    if (await t.page.evaluate(() => document.querySelector('.city').classList.contains('is-black'))) throw new Error('left in the dark');
    await t.step(`down there, at ${foot.join(', ')}`);
    await t.go('w', 5, 'walking down the Row');
    if (await t.page.evaluate(below)) throw new Error('"Go up" away from the stairs');
    await t.toward('s', 'Go up', 'back to the stairs', 120000);
    await t.prompt('Go up');
    await t.until('him up on the step', () => /go down/i.test(document.querySelector('[data-walk-prompt]:not([hidden])')?.textContent ?? ''), null, 60000);
    // (from the walk itself: the readout's a moment behind)
    const up = await t.page.evaluate(() => [globalThis.__city.walk.position.x, globalThis.__city.walk.position.z]);
    if (Math.hypot(up[0] - top[0], up[1] - top[1]) > 1.6) throw new Error(`came up at ${up.join(', ')}`);
    await t.until('the fade gone', none, null, 60000);
    await t.step('back up in Lot 9');
    await t.prompt('Go down');
    await t.until('him down again', below, null, 60000);
    if (await t.page.evaluate(film)) throw new Error('the scenes came again');
    await t.step('down again, no scene');
  },
  // (a script's own text: both, in the page)
  `(${SLOW})();(${NOTICED})();`,
  undefined,
  '&scenes'
);
// Its ending (docs/lot9-story-plan.md Phase 3): down again having been, the far end's last lamp lit, its scene, what it
// pays and its badge; nothing left to light, and still lit once he's been up and come back
const BEEN = () => {
  localStorage.getItem('degen-city-story-v1') ?? localStorage.setItem('degen-city-story-v1', JSON.stringify({ v: 1, found: ['prints', 'cable', 'sign', 'photo', 'dog', 'radio'], been: true }));
  localStorage.getItem('degen-city-scenes-v1') ?? localStorage.setItem('degen-city-scenes-v1', JSON.stringify({ v: 1, seen: ['home', 'emporium', 'fight', 'lot9', 'caravan', 'row'] }));
};
await scene(
  'lot9lamp',
  '-44,536.8,1.571',
  async (t) => {
    const none = () => !document.querySelector('.film') && !document.querySelector('.city.is-black, .city.is-fading');
    const says = (l) => (document.querySelector('[data-walk-prompt]:not([hidden])')?.textContent ?? '').toLowerCase().includes(l);
    const save = () => t.page.evaluate(() => { const s = JSON.parse(localStorage.getItem('degen-city-tycoon-v1')); return { dorras: s.dorras, xp: s.xp, lamps: s.counters.lamps ?? 0 }; });
    // (straight to the far end: walking the Row's the scene before's)
    const toLamp = () => t.page.evaluate(() => globalThis.__city.walk.placeAt({ x: -102.6, z: 536.35, y: -6.6, yaw: Math.PI / 2 }));
    await t.prompt('Go down');
    await t.until('him down', says, 'go up', 120000);
    const before = await save();
    await toLamp();
    await t.prompt('Light it');
    await t.until('its scene', () => !!document.querySelector('.film.is-scene'), null, 120000);
    await t.step('the last scene');
    await t.until('it over', none, null, 150000);
    await t.until('it kept', () => JSON.parse(localStorage.getItem('degen-city-story-v1')).lit === true, null, 30000);
    const after = await save();
    if (after.lamps !== 1 || after.dorras <= before.dorras || after.xp <= before.xp) throw new Error(`paid ${JSON.stringify([before, after])}`);
    if (!JSON.stringify(await t.page.evaluate(() => localStorage.getItem('degen-city-tycoon-v1'))).includes('lamplighter')) throw new Error('no Lamplighter badge');
    await t.step(`lit: +${after.dorras - before.dorras}, +${after.xp - before.xp} XP, the badge`);
    const said = await t.page.evaluate(() => document.querySelector('[data-econ-toast]')?.textContent);
    if (!/^The last lamp · \+\d+ Dorras, \+\d+ XP$/.test(said ?? '')) throw new Error(`said "${said}"`);
    if (await t.page.evaluate(says, 'light it')) throw new Error('still asking to light it');
    const [x, z] = await t.page.evaluate(() => [globalThis.__city.walk.position.x, globalThis.__city.walk.position.z]);
    if (Math.hypot(x + 102.6, z - 536.35) > 2) throw new Error(`left at ${x}, ${z}`);
    await t.go('s', 3, 'walking away down the Row');
    await toLamp();
    await t.page.waitForTimeout(1500);
    if (await t.page.evaluate(says, 'light it')) throw new Error('asks again');
    await t.step('nothing left to light');
  },
  `(${SLOW})();(${BEEN})();`,
  undefined,
  '&scenes'
);
await scene('arcade', '33.77,27.3,-1.5708', async (t) => {
  await t.prompt('Pulse Breaker');
  await t.until('the game over the city', () => !!document.querySelector('.arcade:not([hidden]) [data-arcade-start]'), null, 120000);
  await t.step('the cabinet opened');
  // (the day's challenge line: there, shown only on its game's card: Phase 7)
  const daily = await t.page.evaluate(() => { const e = document.querySelector('[data-arcade-daily]'); return e ? (e.hidden ? 'not today' : e.textContent) : null; });
  if (daily === null) throw new Error('no daily challenge line on the ready card');
  await t.step(`the daily line (${daily})`);
  await t.click('[data-arcade-start]');
  await t.page.keyboard.down('ArrowRight');
  await t.page.keyboard.press('Space');
  await t.page.waitForTimeout(3000);
  await t.page.keyboard.up('ArrowRight');
  await t.until('playing', () => document.querySelector('[data-arcade-ready]')?.hasAttribute('hidden') === true, null, 30000);
  await t.step(`playing (score ${await t.page.evaluate(() => document.querySelector('[data-arcade-score]')?.textContent)})`);
  await t.page.keyboard.press('Escape');
  await t.until('back in the hall', () => !document.querySelector('.arcade:not([hidden])') && document.body.classList.contains('is-walking'), null, 30000);
  await t.step('back in the hall');
});
// The mezzanine's floor games (Phase 6): the claw machine in 3D (a go: move, drop, the claw comes back), then the
// dance floor (its steps over him dancing), each closed back to the mezzanine
await scene('floorgames', '23.8,24.4,0', async (t) => {
  await t.page.evaluate(() => globalThis.__city?.walk.enter({ x: 23.8, z: 24.4, y: 1.96, yaw: 0 }));
  await t.prompt('Claw Machine');
  await t.until('the claw machine', () => !!document.querySelector('.arcade.is-3d:not([hidden]) [data-arcade-start]'), null, 120000);
  await t.step('the claw machine opened');
  await t.click('[data-arcade-start]');
  await t.page.keyboard.down('ArrowLeft');
  await t.page.waitForTimeout(1500);
  await t.page.keyboard.up('ArrowLeft');
  await t.page.keyboard.press('Space');
  await t.until('the go over', () => !document.querySelector('[data-arcade-over]')?.hasAttribute('hidden'), null, 120000);
  await t.step(`the go over (${await t.page.evaluate(() => document.querySelector('[data-arcade-prize]')?.hasAttribute('hidden') ? 'no plushie' : 'a plushie')})`);
  await t.click('[data-arcade-done]');
  await t.until('back on the mezzanine', () => !document.querySelector('.arcade:not([hidden])'), null, 30000);
  await t.page.evaluate(() => globalThis.__city?.walk.enter({ x: 36.2, z: 25.1, y: 1.96, yaw: 0 }));
  await t.prompt('Dance Floor');
  await t.until('the dance floor', () => !!document.querySelector('.arcade.is-overlay:not([hidden]) [data-arcade-start]'), null, 120000);
  await t.click('[data-arcade-start]');
  await t.page.waitForTimeout(4000);
  await t.step('dancing');
  await t.page.keyboard.press('Escape');
  await t.until('back on the mezzanine', () => !document.querySelector('.arcade:not([hidden])'), null, 30000);
  await t.step('back on the mezzanine');
});
// The west tower's pool hall and darts lounge (Phase 8): at an 8-ball table on its first floor, the break (aim, hold
// the button, let go) and the balls rolling; then at a 501 board, a dart thrown; each closed back to the floor
const extra = () => document.querySelector('[data-arcade-extra]')?.textContent ?? '';
// Laser tag in the main tower's T5-7 (Phase 9): its card at the start's pad, a round started, the blaster fired (the
// mouse's left), the round ended early from its strip, its card's score, back to walking
const tagState = () => globalThis.__city?.tag()?.state ?? null;
await scene('lasertag', '29.57,26.38,0.1232', async (t) => {
  for (const k of [0, 1]) {
    if (k) await t.page.waitForTimeout(3000);
    await t.page.evaluate(() => globalThis.__city?.walk.enter({ x: 29.57, z: 26.38, y: 11.65, yaw: 0.1232 }));
  }
  await t.prompt('Laser Tag');
  await t.until('its card', () => !!document.querySelector('.ltag:not([hidden]) [data-ltag-ready]:not([hidden])'), null, 120000);
  await t.step('its card');
  await t.click('[data-ltag-start]');
  await t.until('the round on', () => !!globalThis.__city?.tag()?.playing && !document.querySelector('.ltag-strip[hidden]'), null, 30000);
  await t.step('the round on');
  // (the first click may capture the mouse; then held, the blaster fires)
  const box = await t.page.locator('canvas').first().boundingBox();
  const [cx, cy] = [box.x + box.width / 2, box.y + box.height / 2];
  await t.page.mouse.click(cx, cy);
  await t.page.mouse.move(cx, cy);
  await t.page.mouse.down();
  await t.until('the blaster fired', () => (globalThis.__city?.tag()?.state?.shots ?? 0) > 1, null, 60000);
  await t.page.mouse.up();
  await t.step(`the blaster fired (${JSON.stringify(await t.page.evaluate(tagState))})`);
  await t.click('[data-ltag-quit]');
  await t.until('the round over', () => !!document.querySelector('.ltag:not([hidden]) [data-ltag-over]:not([hidden])'), null, 30000);
  await t.step(`the round over (${await t.page.evaluate(() => document.querySelector('[data-ltag-final]')?.textContent)})`);
  await t.click('[data-ltag-done]');
  await t.until('back to walking', () => !document.querySelector('.ltag:not([hidden])') && !document.querySelector('.city.is-tagging'), null, 30000);
  await t.step('back in the arena');
});
await scene('pooldarts', '5.95,32.8,-1.5708', async (t) => {
  for (const k of [0, 1]) {
    if (k) await t.page.waitForTimeout(3000);
    await t.page.evaluate(() => globalThis.__city?.walk.enter({ x: 5.95, z: 32.8, y: 5.25, yaw: -1.5708 }));
  }
  await t.prompt('8-Ball');
  await t.until('the pool table', () => !!document.querySelector('.arcade.is-3d:not([hidden]) [data-arcade-start]'), null, 120000);
  await t.step('the table opened');
  await t.click('[data-arcade-start]');
  await t.page.keyboard.down('ArrowLeft');
  await t.page.waitForTimeout(300);
  await t.page.keyboard.up('ArrowLeft');
  const before = await t.page.evaluate(extra);
  await t.page.keyboard.down('Space');
  await t.page.waitForTimeout(900);
  await t.page.keyboard.up('Space');
  await t.until('the break played', (b) => (document.querySelector('[data-arcade-extra]')?.textContent ?? '') !== b, before, 120000);
  await t.step(`the break played (${await t.page.evaluate(extra)})`);
  await t.page.keyboard.press('Escape');
  await t.until('back by the table', () => !document.querySelector('.arcade:not([hidden])'), null, 30000);
  for (const k of [0, 1]) {
    if (k) await t.page.waitForTimeout(3000);
    await t.page.evaluate(() => globalThis.__city?.walk.enter({ x: 5.814, z: 32.017, y: 11.65, yaw: 2.9512 }));
  }
  await t.prompt('501');
  await t.until('the oche', () => !!document.querySelector('.arcade.is-3d:not([hidden]) [data-arcade-start]'), null, 120000);
  await t.click('[data-arcade-start]');
  const first = await t.page.evaluate(extra);
  await t.page.keyboard.press('Space');
  await t.until('a dart thrown', (b) => (document.querySelector('[data-arcade-extra]')?.textContent ?? '') !== b, first, 60000);
  await t.step(`a dart thrown (${await t.page.evaluate(extra)})`);
  await t.page.keyboard.press('Escape');
  await t.until('back at the oche', () => !document.querySelector('.arcade:not([hidden])'), null, 30000);
  await t.step('back in the darts lounge');
});
// The Brook & Lantern's table and oche (docs/pub-games-plan.md): 8-ball's break against Benny at the table's west end,
// then a dart at 501 against Dot, the oche's regular stood back while it's on; each closed back to the room
await scene('pub', '-142.92,402.82,1.2218', async (t) => {
  for (const k of [0, 1]) {
    if (k) await t.page.waitForTimeout(3000);
    await t.page.evaluate(() => globalThis.__city?.walk.enter({ x: -142.916, z: 402.816, y: 0.15, yaw: 1.2218 }));
  }
  await t.prompt('Pool · 8-ball');
  await t.until('the pub table', () => !!document.querySelector('.arcade.is-3d:not([hidden]) [data-arcade-start]'), null, 120000);
  await t.step(`the table opened (${await t.page.evaluate(() => document.querySelector('[data-arcade-line]')?.textContent)})`);
  await t.click('[data-arcade-start]');
  await t.page.keyboard.down('ArrowLeft');
  await t.page.waitForTimeout(300);
  await t.page.keyboard.up('ArrowLeft');
  const before = await t.page.evaluate(extra);
  await t.page.keyboard.down('Space');
  await t.page.waitForTimeout(900);
  await t.page.keyboard.up('Space');
  await t.until('the break played', (b) => (document.querySelector('[data-arcade-extra]')?.textContent ?? '') !== b, before, 120000);
  await t.step(`the break played (${await t.page.evaluate(extra)})`);
  await t.page.keyboard.press('Escape');
  await t.until('back by the pub table', () => !document.querySelector('.arcade:not([hidden])'), null, 30000);
  for (const k of [0, 1]) {
    if (k) await t.page.waitForTimeout(3000);
    await t.page.evaluate(() => globalThis.__city?.walk.enter({ x: -144.919, z: 400.863, y: 0.15, yaw: 1.2218 }));
  }
  await t.prompt('Darts · 501');
  await t.until('the pub oche', () => !!document.querySelector('.arcade.is-3d:not([hidden]) [data-arcade-start]'), null, 120000);
  await t.step(`the oche opened (${await t.page.evaluate(() => document.querySelector('[data-arcade-line]')?.textContent)})`);
  await t.click('[data-arcade-start]');
  const first = await t.page.evaluate(extra);
  await t.page.keyboard.press('Space');
  await t.until('a dart thrown at the pub', (b) => (document.querySelector('[data-arcade-extra]')?.textContent ?? '') !== b, first, 60000);
  await t.step(`a dart thrown (${await t.page.evaluate(extra)})`);
  await t.page.keyboard.press('Escape');
  await t.until('back at the pub oche', () => !document.querySelector('.arcade:not([hidden])'), null, 30000);
  await t.step('back in the pub');
});
// The lanes, skill alley and the retro museum (Phase 10): a ball bowled on the main tower's T9 lanes (aim, hold the
// button, let go) and the frame's count; Moon Hop played at its museum cabinet on the west tower's T9; a shot at Hoop
// Shot's machine on its T7; each closed back to the floor
const enterAt = async (t, at) => {
  for (const k of [0, 1]) {
    if (k) await t.page.waitForTimeout(3000);
    await t.page.evaluate((a) => globalThis.__city?.walk.enter(a), at);
  }
};
await scene('lanes', '25.845,34.991,-1.3136', async (t) => {
  await enterAt(t, { x: 25.845, z: 34.991, y: 18.05, yaw: -1.3136 });
  // (walk mode's key list asked for, as the hub's Settings › Keys does: it goes when a game opens, its keys aren't the
  // game's)
  await t.page.evaluate(() => document.querySelector('[data-ctrlcard-open]')?.click());
  await t.until('the key list up', () => !document.querySelector('[data-ctrlcard]')?.hasAttribute('hidden'), null, 30000);
  await t.prompt('Ten-Pin');
  await t.until('the lane', () => !!document.querySelector('.arcade.is-3d:not([hidden]) [data-arcade-start]'), null, 120000);
  await t.step('the lane opened');
  await t.click('[data-arcade-start]');
  await t.page.waitForTimeout(1500);
  await t.until('no key list over the game', () => !!document.querySelector('[data-ctrlcard]')?.hasAttribute('hidden'), null, 5000);
  await t.step('no key list over the game');
  const before = await t.page.evaluate(extra);
  await t.page.keyboard.down('Space');
  await t.page.waitForTimeout(700);
  await t.page.keyboard.up('Space');
  await t.until('a ball bowled', (b) => (document.querySelector('[data-arcade-extra]')?.textContent ?? '') !== b, before, 120000);
  await t.step(`a ball bowled (${await t.page.evaluate(extra)})`);
  await t.page.keyboard.press('Escape');
  await t.until('back on the approach', () => !document.querySelector('.arcade:not([hidden])'), null, 30000);
  await enterAt(t, { x: 6.302, z: 32.217, y: 18.05, yaw: 2.7608 });
  await t.prompt('Moon Hop');
  await t.until('the museum cabinet', () => !!document.querySelector('.arcade:not([hidden]) [data-arcade-start]') && !document.querySelector('[data-arcade-plaque]')?.hasAttribute('hidden'), null, 120000);
  await t.step('the museum cabinet and its plaque');
  await t.click('[data-arcade-start]');
  await t.page.keyboard.down('Space');
  await t.page.waitForTimeout(1500);
  await t.page.keyboard.up('Space');
  await t.step(`hopping (${await t.page.evaluate(extra)})`);
  await t.page.keyboard.press('Escape');
  await t.until('back in the museum', () => !document.querySelector('.arcade:not([hidden])'), null, 30000);
  await enterAt(t, { x: 5.054, z: 32.644, y: 14.85, yaw: -1.8564 });
  await t.prompt('Hoop Shot');
  await t.until('the machine', () => !!document.querySelector('.arcade:not([hidden]) [data-arcade-start]'), null, 120000);
  await t.click('[data-arcade-start]');
  await t.page.keyboard.down('Space');
  await t.page.waitForTimeout(600);
  await t.page.keyboard.up('Space');
  await t.page.waitForTimeout(1500);
  await t.step(`a shot (${await t.page.evaluate(() => document.querySelector('[data-arcade-score]')?.textContent)})`);
  await t.page.keyboard.press('Escape');
  await t.until('back in skill alley', () => !document.querySelector('.arcade:not([hidden])'), null, 30000);
  await t.step('back in skill alley');
  // (mini golf on the main tower's T11, Phase 11: a putt with golf's three presses)
  await enterAt(t, { x: 28.3604, z: 32.9426, y: 21.25, yaw: -1.2628 });
  await t.prompt('Holo Links');
  await t.until('the first tee', () => !!document.querySelector('.arcade.is-strip:not([hidden]) [data-arcade-start]'), null, 120000);
  await t.click('[data-arcade-start]');
  for (const wait of [200, 650, 520]) {
    await t.page.keyboard.press('Space');
    await t.page.waitForTimeout(wait);
  }
  await t.until('a putt played', () => /Stroke 2|Hole 2/.test(document.querySelector('[data-arcade-extra]')?.textContent ?? ''), null, 120000);
  await t.step(`a putt (${await t.page.evaluate(extra)})`);
  await t.page.keyboard.press('Escape');
  await t.until('back by the tee', () => !document.querySelector('.arcade:not([hidden])'), null, 30000);
  // (the drone race out of the main tower's hangar on T17, Phase 12: straight out of the doors through the first ring)
  await enterAt(t, { x: 29.1004, z: 25.8496, y: 30.85, yaw: 0.8145 });
  await t.prompt('Ring Run');
  await t.until('the pad', () => !!document.querySelector('.arcade.is-3d:not([hidden]) [data-arcade-start]'), null, 120000);
  await t.click('[data-arcade-start]');
  await t.page.keyboard.down('KeyW');
  await t.until('out through the first ring', () => /Ring 2/.test(document.querySelector('[data-arcade-extra]')?.textContent ?? ''), null, 120000);
  await t.page.keyboard.up('KeyW');
  await t.step(`out of the doors (${await t.page.evaluate(extra)})`);
  await t.page.keyboard.press('Escape');
  await t.until('back at the pad', () => !document.querySelector('.arcade:not([hidden])'), null, 30000);
  // (the free-run on T20, Phase 12: a run started, down into the drop and put back at the start's gate)
  await enterAt(t, { x: 34.0745, z: 30.7489, y: 35.65, yaw: -2.5564 });
  await t.prompt('Sky Dash');
  await t.until('the ready card', () => !!document.querySelector('[data-run-ready]:not([hidden]) [data-run-start]'), null, 120000);
  await t.click('[data-run-start]');
  await t.until('the run on', () => /^Check 1 of 8/.test(document.querySelector('[data-run-hud]')?.textContent ?? ''), null, 60000);
  await t.step(`the run on (${await t.page.evaluate(() => document.querySelector('[data-run-hud]')?.textContent)})`);
  await t.page.waitForTimeout(1500);
  await t.page.evaluate(() => globalThis.__city.walk.placeAt({ x: 32.7337, z: 34.1566, y: 35.65, yaw: 2.156 }));
  await t.until('a fall into the drop', () => (globalThis.__city.run()?.state?.falls ?? 0) >= 1, null, 60000);
  await t.until('put back at the start', () => Math.hypot(globalThis.__city.walk.position.x - 35.6513, globalThis.__city.walk.position.z - 32.2233) < 0.3, null, 30000);
  await t.step('down into the drop and back at the start');
  await t.click('[data-run-quit]');
  await t.until('the result card', () => !!document.querySelector('[data-run-over]:not([hidden])'), null, 30000);
  await t.click('[data-run-done]');
  await t.until('the card closed', () => !document.querySelector('.ltag:not([hidden])'), null, 30000);
  // (a sim rig on the east tower's T1, Phase 13: the lights, away on the gas, the clock running; sat in the rig after)
  await enterAt(t, { x: 51.95, z: 32.79, y: 5.25, yaw: -3.1416 });
  await t.prompt('Sim Rig');
  await t.until('the rig\'s card', () => !!document.querySelector('.arcade:not([hidden]) [data-arcade-ready]:not([hidden]) [data-arcade-start]'), null, 120000);
  await t.click('[data-arcade-start]');
  await t.page.keyboard.down('ArrowUp');
  await t.until('away from the lights', () => /^Lap 1 of 2 · 0:0[1-9]/.test(document.querySelector('[data-arcade-extra]')?.textContent ?? ''), null, 180000);
  await t.page.keyboard.up('ArrowUp');
  await t.step(`racing (${await t.page.evaluate(extra)})`);
  await t.page.keyboard.press('Escape');
  await t.until('sat in the rig', () => !document.querySelector('.arcade:not([hidden])') && /Stand up/i.test(document.querySelector('[data-walk-prompt]:not([hidden])')?.textContent ?? ''), null, 30000);
  await t.step('sat in the rig');
  // (the hologram theatre on the east tower's T5, Phase 13: Sit on a seat in front of the stage)
  await t.page.keyboard.press('s');
  await enterAt(t, { x: 52.251, z: 27.314, y: 11.65, yaw: 1.9738 });
  await t.prompt('Sit');
  await t.until('sat in the theatre', () => /Stand up/i.test(document.querySelector('[data-walk-prompt]:not([hidden])')?.textContent ?? ''), null, 30000);
  await t.step('sat in the theatre');
  // (stood up again on the theatre's own floor, not dropped to one below: the key held till he's up, as a push while
  // he's still sitting down does nothing; on a slow machine the sit outlasts a short press)
  await t.page.keyboard.down('s');
  await t.until('stood up in the theatre', () => !/Stand up/i.test(document.querySelector('[data-walk-prompt]:not([hidden])')?.textContent ?? '') && globalThis.__city.walk.position.y > 11.3, null, 30000);
  await t.page.keyboard.up('s');
  await t.step(`stood up on the theatre's floor (${(await t.page.evaluate(() => globalThis.__city.walk.position.y)).toFixed(2)})`);
  // (a VR booth on the east tower's T13: Far Worlds started, looked round, closed)
  await enterAt(t, { x: 49.8001, z: 31.7581, y: 24.45, yaw: 2.5704 });
  await t.prompt('Far Worlds');
  await t.until('the booth\'s card', () => !!document.querySelector('.arcade:not([hidden]) [data-arcade-ready]:not([hidden]) [data-arcade-start]'), null, 120000);
  await t.click('[data-arcade-start]');
  await t.page.keyboard.down('ArrowRight');
  await t.until('looking round', () => /^Found 0 of 6 · \d+s/.test(document.querySelector('[data-arcade-extra]')?.textContent ?? ''), null, 120000);
  await t.page.keyboard.up('ArrowRight');
  await t.step(`in the headset (${await t.page.evaluate(extra)})`);
  await t.page.keyboard.press('Escape');
  await t.until('out of the booth', () => !document.querySelector('.arcade:not([hidden])'), null, 30000);
  await t.step('out of the booth');
  // (the photo studio on the main tower's T23, Phase 14: on the mark, a pose, the shot snapped and framed as a comic
  // page, closed)
  await enterAt(t, { x: 33.0406, z: 33.6285, y: 40.45, yaw: 0.6776 });
  await t.prompt('Photo studio');
  await t.until('the studio\'s card', () => !!document.querySelector('.photo:not([hidden]) [data-photo-snap]'), null, 60000);
  await t.click('[data-photo-pose="cheer"]');
  await t.click('[data-photo-snap]');
  await t.until('the photo', () => !!document.querySelector('.photo:not([hidden]) [data-photo-done]:not([hidden]) img[src^="blob:"]'), null, 60000);
  await t.step(`the photo (${await t.page.evaluate(() => { const i = document.querySelector('[data-photo-img]'); return `${i.naturalWidth}x${i.naturalHeight}`; })})`);
  await t.click('[data-photo-close]');
  await t.until('the studio closed', () => !document.querySelector('.photo:not([hidden])'), null, 30000);
  // (the dance club on T24: Dance on its floor)
  await enterAt(t, { x: 32.4398, z: 32.6978, y: 42.05, yaw: -2.4332 });
  await t.prompt('Dance');
  // (on the floor once the club's chunk is in: going on before then, the late arrival used to pull him back from the lounge)
  await t.until('on the dance floor', () => globalThis.__city.walk.emoting === 'dance', null, 60000);
  await t.step('dancing in the club');
  // (a sky lounge on T27: Sit in an armchair facing out at the view)
  await enterAt(t, { x: 22.4881, z: 28.8342, y: 46.85, yaw: 3.9424 });
  await t.prompt('Sit');
  await t.until('sat in the lounge', () => /Stand up/i.test(document.querySelector('[data-walk-prompt]:not([hidden])')?.textContent ?? ''), null, 30000);
  await t.step('sat in a lounge chair');
  // (and up again on the lounge's own floor: sat over the chair's solid, he used to sink a floor)
  await t.page.keyboard.down('s');
  await t.until('stood up in the lounge', () => !/Stand up/i.test(document.querySelector('[data-walk-prompt]:not([hidden])')?.textContent ?? '') && globalThis.__city.walk.position.y > 46.5, null, 30000);
  await t.page.keyboard.up('s');
  await t.step(`stood up on the lounge's floor (${(await t.page.evaluate(() => globalThis.__city.walk.position.y)).toFixed(2)})`);
});
await scene('stair', '-56.6,377.6,-1.786', async (t) => {
  await t.go('w', 4, 'walked up the stair');
  await t.until('up the stair', () => Number(document.querySelector('.city-stats')?.textContent.match(/ · up ([\d.]+)/)?.[1] ?? 0) > 2, null, 60000);
  await t.step(`up the stair (${(await t.page.evaluate(upNow)).toFixed(1)})`);
});

// The Circus below ground (circus.ts, docs/south-plan.md Phase 4b): from the top of the north-east subway's ramp, down it,
// under the road and out on to the sunken plaza's floor
const downNow = () => Number(document.querySelector('.city-stats')?.textContent.match(/ · down ([\d.]+)/)?.[1] ?? 0);
await scene('circus', '-76.05,395.78,2.88', async (t) => {
  await t.go('w', 8, 'walked down the ramp');
  await t.until('down in the subway', () => Number(document.querySelector('.city-stats')?.textContent.match(/ · down ([\d.]+)/)?.[1] ?? 0) > 1.5, null, 60000);
  await t.step(`down in the subway (${(await t.page.evaluate(downNow)).toFixed(1)})`);
  await t.go('w', 9, 'walked under the road into the plaza');
  await t.until('on the plaza floor', () => Number(document.querySelector('.city-stats')?.textContent.match(/ · down ([\d.]+)/)?.[1] ?? 0) > 1.8, null, 60000);
  await t.step(`on the plaza floor (${(await t.page.evaluate(downNow)).toFixed(1)})`);
});

// An underpass (underpasses.ts, docs/south-plan.md Phase 4c): through the one under Endswood Road's bend, down one
// side, under the road and up the other
await scene('underpass', '23.67,384.43,1.198', async (t) => {
  await t.go('w', 10, 'walked down under the road');
  await t.until('down under the road', () => Number(document.querySelector('.city-stats')?.textContent.match(/ · down ([\d.]+)/)?.[1] ?? 0) > 1.5, null, 60000);
  await t.step(`under the road (${(await t.page.evaluate(downNow)).toFixed(1)})`);
  await t.go('w', 12, 'walked up the far side');
  await t.until('up at street level again', () => !/ · down /.test(document.querySelector('.city-stats')?.textContent ?? ''), null, 60000);
  await t.step('up at street level on the far side');
});

// The High Road's underground station (southline.ts, docs/south-plan.md Phase 4e): from the sidewalk in through its
// door, down its stairs (west), along the ticket hall and down the escalator to the platform
await scene('station', '-158.47,389.10,-0.295', async (t) => {
  await t.go('w', 2.9, 'in through the door to the middle of the landing');
  await t.go('a', 9, 'down the stairs to the ticket hall');
  await t.until('down in the ticket hall', () => Number(document.querySelector('.city-stats')?.textContent.match(/ · down ([\d.]+)/)?.[1] ?? 0) > 1.7, null, 60000);
  await t.step(`in the ticket hall (${(await t.page.evaluate(downNow)).toFixed(1)})`);
  // Lined up with the escalator first: the hall (2.8 either side of the line) is wider than the escalator (1.0), and the
  // stairs leave him about a tile off its middle, where, at this software renderer's frame a second, he could stop
  // against its side wall at the top. Its line's way and offset (the highroad-escalator passage, southline.ts): s and w
  // step him across it
  const ESC = [0.2947, 415.45];
  const across = ([a, c]) => {
    const m = document.querySelector('.city-stats')?.textContent.match(/at (-?[\d.]+), (-?[\d.]+)/);
    return m ? -Math.sin(a) * Number(m[1]) + Math.cos(a) * Number(m[2]) - c : 0;
  };
  const off = await t.page.evaluate(across, ESC);
  if (Math.abs(off) > 0.3) {
    await t.hold(off < 0 ? 's' : 'w', 'lined up with the escalator', ([a, c]) => {
      const m = document.querySelector('.city-stats')?.textContent.match(/at (-?[\d.]+), (-?[\d.]+)/);
      return !!m && Math.abs(-Math.sin(a) * Number(m[1]) + Math.cos(a) * Number(m[2]) - c) < 0.25;
    }, ESC);
  }
  await t.step(`lined up with the escalator (${(await t.page.evaluate(across, ESC)).toFixed(2)} off its middle)`);
  await t.go('a', 16, 'along the hall and down the escalator');
  await t.until('down on the platform', () => Number(document.querySelector('.city-stats')?.textContent.match(/ · down ([\d.]+)/)?.[1] ?? 0) > 6, null, 60000);
  await t.step(`on the platform (${(await t.page.evaluate(downNow)).toFixed(1)})`);
});

// The Trenches' underground station (southline.ts, Phase 4f): from The Block's plaza by the raised station's tower,
// down its stairs (south-east) and on into the side of its ticket hall (the High Road's walk goes on down to a platform)
await scene('trenches', '-101.03,180.75,-2.581', async (t) => {
  await t.go('w', 12, 'down the stairs into the ticket hall');
  await t.until('down in the ticket hall', () => Number(document.querySelector('.city-stats')?.textContent.match(/ · down ([\d.]+)/)?.[1] ?? 0) > 1.7, null, 60000);
  await t.step(`in the ticket hall (${(await t.page.evaluate(downNow)).toFixed(1)})`);
});

// Lot 9's and Aldwyn's Green's underground stations (Phase 4f): down each one's stairs from the street into its ticket hall
for (const [name, spawn, far] of [
  ['lot9station', '-115.58,471.00,-3.062', 10],
  ['aldwynsstation', '-230.49,458.34,-1.736', 27],
]) {
  await scene(name, spawn, async (t) => {
    await t.go('w', far, 'down the stairs into the ticket hall');
    await t.until('down in the ticket hall', () => Number(document.querySelector('.city-stats')?.textContent.match(/ · down ([\d.]+)/)?.[1] ?? 0) > 1.7, null, 60000);
    await t.step(`in the ticket hall (${(await t.page.evaluate(downNow)).toFixed(1)})`);
  });
}

// The tube (tube-ui.ts, docs/south-plan.md Phase 4g): on Aldwyn's Green's platform, its card, a ride to the High Road
// seen from inside the carriage, skipped, stepping out on the High Road's platform
await scene('tube', '-213.5,440.4,0,-6.55', async (t) => {
  await t.prompt('Tube');
  await t.until('the tube card', () => !!document.querySelector('[data-metro]:not([hidden]) [data-trip="tube:highroad"]'));
  await t.step('the tube card opened');
  await t.click('[data-metro] [data-trip="tube:highroad"]');
  await t.until('the ride', () => !!document.querySelector('.city.is-riding'));
  await t.step('riding, inside the carriage');
  await t.page.waitForTimeout(7000);
  await t.step('riding on, the tunnel going by');
  await t.click('[data-metro-skip]');
  await t.until('the ride to end', () => !document.querySelector('.city.is-riding'));
  // (by the High Road platform's Tube door: the readout's once a second, so not the train's last place mid-ride)
  await t.until('him to step out at the High Road', ([x, z]) => {
    const m = document.querySelector('.city-stats')?.textContent.match(/at (-?[\d.]+), (-?[\d.]+)/);
    return !!m && Math.hypot(Number(m[1]) - x, Number(m[2]) - z) < 3;
  }, [-189.1, 376.8], 60000);
  await t.step(`stepped out at ${(await t.where()).join(', ')} (${(await t.page.evaluate(downNow)).toFixed(1)} down)`);
});

// Changing lines (trips.ts, tube-ui.ts, docs/south-plan.md Phase 4h): at Downtown's metro door, the card for both
// lines, a trip to the tube's High Road (the metro to The Trenches, the change, the tube on), skipped to its very end
await scene('change', '68.4,37.5', async (t) => {
  await t.prompt('Metro');
  await t.until('the card for both lines', () => !!document.querySelector('[data-metro]:not([hidden]) [data-trip="tube:highroad"]'));
  await t.step('the card for both lines');
  await t.click('[data-metro] [data-trip="tube:highroad"]');
  await t.until('the ride', () => !!document.querySelector('.city.is-riding'));
  await t.step('riding the metro towards The Trenches');
  await t.click('[data-metro-skip]');
  await t.until('the ride to end', () => !document.querySelector('.city.is-riding'));
  // (on the High Road's platform, by its Tube door)
  await t.until('him to step out at the High Road', ([x, z]) => {
    const m = document.querySelector('.city-stats')?.textContent.match(/at (-?[\d.]+), (-?[\d.]+)/);
    return !!m && Math.hypot(Number(m[1]) - x, Number(m[2]) - z) < 3;
  }, [-189.1, 376.8], 60000);
  await t.step(`stepped out at ${(await t.where()).join(', ')} (${(await t.page.evaluate(downNow)).toFixed(1)} down)`);
});

// The world map and a taxi (worldmap.ts, taxi.ts, loaded the first time one's called): the map open (M), the tube's
// Trenches station found (its line drawn, docs/south-plan.md Phase 4h), Taxi here, the taxi on its way, cancelled
await scene('taxi', '68.4,37.5', async (t) => {
  await t.page.keyboard.press('KeyM');
  await t.until('the world map', () => !!document.querySelector('[data-worldmap]:not([hidden])'));
  await t.page.selectOption('[data-wm-find]', 'tube-trenches');
  await t.until("the tube station's card", () => !!document.querySelector('[data-wm-card]:not([hidden]) [data-wm-act="taxi"]:not(:disabled)'));
  await t.step("the map: the tube's Trenches station");
  await t.click('[data-wm-act="taxi"]');
  await t.until('the taxi on its way', () => !!document.querySelector('[data-taxi]:not([hidden])'));
  await t.step(`the taxi called: ${await t.page.evaluate(() => document.querySelector('[data-taxi-text]')?.textContent ?? '')}`);
  await t.click('[data-taxi-cancel]');
  await t.until('the taxi sent away', () => !!document.querySelector('[data-taxi][hidden]'));
  await t.step('the taxi cancelled');
});

// The gamepad (walkpad.ts): a made-up pad in the page, the left stick pushed, A, then Start for the hub
await scene(
  'pad',
  '86,138.5',
  async (t) => {
    const from = await t.where();
    await t.page.evaluate(() => (window.__pad.axes[1] = -1));
    await t.until('the stick to walk him', ([x, z]) => {
      const m = document.querySelector('.city-stats')?.textContent.match(/at (-?[\d.]+), (-?[\d.]+)/);
      return !!m && Math.hypot(Number(m[1]) - x, Number(m[2]) - z) >= 1.5;
    }, from);
    await t.page.evaluate(() => (window.__pad.axes[1] = 0));
    await t.step('the left stick walked him');
    const press = async (i, ms = 1500) => {
      await t.page.evaluate((i) => (window.__pad.buttons[i] = { pressed: true, value: 1 }), i);
      await t.page.waitForTimeout(ms);
      await t.page.evaluate((i) => (window.__pad.buttons[i] = { pressed: false, value: 0 }), i);
      await t.page.waitForTimeout(ms);
    };
    await press(0);
    await t.step('A (jump)');
    await press(9);
    await t.until('Start to open the hub', () => !!document.querySelector('.city.is-hub'), null, 60000);
    await t.step('Start opened the hub');
    // (held longer: headless, in software, the hub's frames come a second or two apart, so a shorter press can fall
    // between two of them; a real pad is read every frame)
    await press(1, 4000);
    await t.until('B to close the hub', () => !document.querySelector('.city.is-hub'), null, 60000);
    await t.step('B closed the hub');
  },
  () => {
    window.__pad = { connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    navigator.getGamepads = () => [window.__pad];
  }
);

// The touch controls (walktouch.ts): fingers made up in the page (pointer events of the touch kind): the stick pushed
// up walks him and lets go when its finger lifts, Swap draws a gun and Aim presses, a finger on Gas holds the pedal
// until it lifts
await scene('touch', '86,138.5', async (t) => {
  const finger = (sel, type, o = {}) =>
    t.page.evaluate(
      ([sel, type, o]) => {
        const el = sel === 'window' ? window : document.querySelector(sel);
        const r = sel === 'window' ? null : el.getBoundingClientRect();
        const at = r ? { clientX: r.left + r.width / 2 + (o.dx ?? 0), clientY: r.top + r.height / 2 + (o.dy ?? 0) } : { clientX: o.x ?? 0, clientY: o.y ?? 0 };
        el.dispatchEvent(new PointerEvent(type, { pointerId: o.id ?? 11, pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true, ...at }));
      },
      [sel, type, o]
    );
  const from = await t.where();
  // (pushed well past the ring's top edge: full ahead, whatever size the ring is drawn)
  await finger('[data-walk-stick]', 'pointerdown', { id: 11, dy: -400 });
  await t.until('the stick to walk him', ([x, z]) => {
    const m = document.querySelector('.city-stats')?.textContent.match(/at (-?[\d.]+), (-?[\d.]+)/);
    return !!m && Math.hypot(Number(m[1]) - x, Number(m[2]) - z) >= 1.5;
  }, from);
  await t.until('the stick to be held', () => document.querySelector('[data-walk-stick]').classList.contains('is-held'), null, 30000);
  await t.step('the stick walked him');
  await finger('window', 'pointerup', { id: 11 });
  await t.until('the stick to be let go', () => !document.querySelector('[data-walk-stick]').classList.contains('is-held'), null, 30000);
  await t.step('the stick let go');
  // (empty hands have nothing to aim, so the sight lets go at once: walk.ts. Swap draws the starter rifle first)
  await finger('[data-walk-swap]', 'pointerdown', { id: 14 });
  await finger('[data-walk-swap]', 'pointerup', { id: 14 });
  await t.until('Swap to draw a gun', () => !!document.querySelector('.is-armed'), null, 60000);
  await t.step('Swap drew a gun');
  await finger('[data-walk-aim]', 'pointerdown', { id: 12 });
  await t.until('Aim to be pressed', () => document.querySelector('[data-walk-aim]').getAttribute('aria-pressed') === 'true', null, 30000);
  await t.step('Aim pressed');
  await finger('[data-walk-aim]', 'pointerup', { id: 12 });
  await finger('[data-drive-gas]', 'pointerdown', { id: 13 });
  await t.until('Gas to be held', () => document.querySelector('[data-drive-gas]').classList.contains('is-held'), null, 30000);
  await finger('window', 'pointerup', { id: 13 });
  await t.until('Gas to be let go', () => !document.querySelector('[data-drive-gas]').classList.contains('is-held'), null, 30000);
  await t.step('Gas held and let go');
});

await browser.close();
server.close();
if (failed) {
  console.error(`[smoke] ${failed} scene${failed > 1 ? 's' : ''} failed`);
  process.exit(1);
}
console.log('[smoke] walk mode is fine');
