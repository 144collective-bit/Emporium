// The map of Northgate Air Base made smaller (docs/airbase-shrink-plan.md): today's north from the city's own data
// (airbase.ts, wall.ts, outskirts.ts, golf.ts, highway.ts: all DOM-free) with the plan's draft lines over it, for the
// owner's sign-off. The draft's numbers are this file's `DRAFT`; they go into airbase.ts when its phases are built.
//   npm run airbasemap        writes docs/airbase-shrink-map.png
import { build } from 'esbuild';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';

/** The plan's draft lines (world numbers, x across, z north to south) */
const DRAFT = {
  // The wall's gate: the gap between the floodlights at -124 and -88 (no camera in it), its yard 21 either side
  wallGate: [-121, -758, -91, -746],
  yard: 21,
  // The new line, clockwise from the south-west corner: the south and west sides are today's
  fence: [
    [-730, -330], [-640, -318], [-520, -326], [-400, -312], [-300, -318], [-200, -306], [-110, -312], [-52, -306],
    [-40, -380], [-48, -470], [-38, -560], [-50, -650], [-44, -728],
    [-70, -736], [-70, -760], [-142, -760], [-142, -736], [-300, -738], [-450, -732], [-600, -736], [-700, -730],
    [-722, -650], [-732, -560], [-724, -460], [-732, -380],
  ],
  mainGate: { x: -43, z: -404 },
  gateDrive: [[-4.5, -396], [-24, -402], [-43, -404]],
  avenue: [[-43, -404], [-150, -404], [-190, -440], [-200, -470]],
  wallRoad: [[-78, -404], [-78, -700], [-92, -724], [-106, -746]],
  serviceRoad: [[-150, -404], [-270, -410], [-335, -400]],
  parade: [-102, -362, -58, -324],
  hq: [-102, -394, -58, -370],
  mess: [-310, -344, -270, -324],
  motorPool: [-420, -400, -335, -328],
};

const dir = mkdtempSync(join(tmpdir(), 'airbasemap-'));
try {
  const out = join(dir, 'm.mjs');
  await build({
    stdin: { contents: `import './golfbake';\nexport * as W from './wall';\nexport * as A from './airbase';\nexport * as G from './golf';\nexport { inWoods } from './outskirts';\nexport { HIGHWAY } from './highway';\nexport { KART_AREA } from './kartfacility';`, resolveDir: resolve('src/scripts/city3d'), loader: 'ts' },
    define: { __CITY_BUILT__: 'false', __FREE_PLAY__: 'true' },
    outfile: out,
    bundle: true,
    format: 'esm',
    platform: 'node',
    packages: 'external',
    logLevel: 'error',
  });
  const { W, A, G, inWoods, HIGHWAY, KART_AREA } = await import(pathToFileURL(out).href);
  const S = 2.5;
  const [X0, Z0, X1, Z1] = [-775, -775, 500, -150];
  const [w, h] = [(X1 - X0) * S, (Z1 - Z0) * S];
  const KEY = 150;
  const px = (x) => ((x - X0) * S).toFixed(1);
  const pz = (z) => ((z - Z0) * S).toFixed(1);
  const pts = (l) => l.map(([x, z]) => `${px(x)},${pz(z)}`).join(' ');
  const rect = ([x0, z0, x1, z1], fill, extra = '') => `<rect x="${px(x0)}" y="${pz(z0)}" width="${((x1 - x0) * S).toFixed(1)}" height="${((z1 - z0) * S).toFixed(1)}" fill="${fill}" ${extra}/>`;
  const label = (x, z, t, extra = '') => `<text x="${px(x)}" y="${pz(z)}" font-family="Helvetica, Arial, sans-serif" ${/font-size/.test(extra) ? '' : 'font-size="22"'} ${/text-anchor/.test(extra) ? '' : 'text-anchor="middle"'} ${/fill=/.test(extra) ? '' : 'fill="#1d2030"'} ${/stroke=/.test(extra) ? '' : 'stroke="#fff"'} stroke-width="5" paint-order="stroke" ${extra}>${t}</text>`;
  const line = (l, colour, width, extra = '') => `<polyline points="${pts(l)}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round" ${extra}/>`;
  /** Something that goes: its shape in grey, crossed out */
  const gone = (r) => rect(r, '#b8b8b8', 'fill-opacity="0.55" stroke="#8a2d2d" stroke-width="2" stroke-dasharray="6 5"') + line([[r[0], r[1]], [r[2], r[3]]], '#8a2d2d', 2) + line([[r[2], r[1]], [r[0], r[3]]], '#8a2d2d', 2);
  const NEW = 'stroke="#d81b78" stroke-width="4"';
  const s = [];
  s.push(`<rect width="${w}" height="${h + KEY}" fill="#f3f1e6"/>`, `<rect width="${w}" height="${h}" fill="#cfe0b4"/>`);
  // The pine woods, in 6-tile squares
  for (let z = Z0; z < Z1; z += 6) for (let x = X0; x < X1; x += 6) if (inWoods(x + 3, z + 3)) s.push(rect([x, z, x + 6, z + 6], '#7da564'));
  // Inside the new line, and the land it gives back
  s.push(`<polygon points="${pts(A.FENCE)}" fill="#fff" fill-opacity="0.28"/>`, `<polygon points="${pts(DRAFT.fence)}" fill="#8f9a6a" fill-opacity="0.35"/>`);
  // The golf course, the kart park, the highway, the two country roads back to their old loops
  s.push(`<polygon points="${pts(G.COURSE)}" fill="#9fd08a" stroke="#5c8a4c" stroke-width="2"/>`, label(400, -560, 'Golf course'));
  s.push(rect(KART_AREA, '#e6dccb', 'stroke="#9a9080" stroke-width="2"'), label((KART_AREA[0] + KART_AREA[2]) / 2, -170, 'Kart park'));
  s.push(line(HIGHWAY, '#70748a', 12), label(30, -180, 'Ring highway'));
  for (const x of [-4.5, 64.5]) s.push(line([[x, -170], [x, -660]], '#8d8fa0', 7), `<circle cx="${px(x)}" cy="${pz(-660)}" r="${6 * S}" fill="none" stroke="#8d8fa0" stroke-width="5"/>`);
  s.push(label(64.5, -676, 'Both roads back to their old loops'));
  // The wall, its floodlights along the north
  s.push(`<rect x="${px(-772)}" y="${pz(-772)}" width="${w}" height="${12 * S}" fill="#8894a8"/>`, `<rect x="${px(-772)}" y="${pz(-772)}" width="${12 * S}" height="${h}" fill="#8894a8"/>`);
  for (const f of W.FLOODS) if (f.side === 'n' && f.x < X1) s.push(`<circle cx="${px(f.x)}" cy="${pz(-760)}" r="4" fill="#e8b84a"/>`);
  // The airfield, as it stands
  s.push(rect(A.APRON, '#9aa0ac'), rect(A.FUEL_FARM, '#b9a56a', 'stroke="#555" stroke-width="1.5"'), rect(A.FIRE_STATION, '#e0603c'));
  for (const r of A.HANGARS) s.push(rect(r, '#4f6a94', 'stroke="#333" stroke-width="1.5"'));
  s.push(line([[A.RUNWAY.x0 ?? -620, -540], [A.RUNWAY.x1 ?? -120, -540]], '#2a2d38', 12 * S), line([[-620, -540], [-120, -540]], '#fff', 2, 'stroke-dasharray="14 12"'));
  s.push(line([[-680, -540], [-620, -540]], '#d9a520', 2), line([[-120, -540], [-60, -540]], '#d9a520', 2));
  s.push(line([[-610, -516], [-130, -516]], '#565b6c', 7 * S), line([[-580, -578], [-140, -578]], '#565b6c', 5 * S));
  for (const [x, z] of A.SHELTERS) s.push(rect([x - 8, z - 10, x + 8, z + 10], '#6e7a5c', 'stroke="#333" stroke-width="1.5"'), line([[x, z + 10], [x, -578]], '#565b6c', 4 * S));
  s.push(`<circle cx="${px(A.TOWER[0])}" cy="${pz(A.TOWER[1])}" r="8" fill="#c0392b"/>`, `<circle cx="${px(A.WATER_TOWER.x)}" cy="${pz(A.WATER_TOWER.z)}" r="8" fill="#3c6ea0"/>`);
  s.push(rect(A.RANGE, '#cdb98a', 'stroke="#555" stroke-width="1.5"'));
  for (const r of A.BARRACKS) s.push(rect(r, '#7b8266', 'stroke="#333" stroke-width="1.5"'));
  s.push(rect(A.VISITORS, '#b9bcc8', 'stroke="#555" stroke-width="1.5"'), rect(A.VISITOR_CENTRE, '#2f8fb5'), rect(A.VISITORS_DRIVE, '#8d8fa0'));
  // What goes
  for (const r of [A.PARADE, A.HQ, ...A.SERVICES.map((q) => q.rect), A.MOTOR_POOL, [185, -440, 250, -350], [A.RADAR.x - 12, A.RADAR.z - 12, A.RADAR.x + 12, A.RADAR.z + 12], A.WALL_GATE]) s.push(gone(r));
  s.push(line(A.AVENUE, '#8a2d2d', 3, 'stroke-dasharray="8 7"'), line(A.FENCE.concat([A.FENCE[0]]), '#6b6b6b', 3, 'stroke-dasharray="10 8"'));
  // What's new
  s.push(line(DRAFT.gateDrive, '#3b3e4d', 9), line(DRAFT.avenue, '#3b3e4d', 9), line(DRAFT.wallRoad, '#3b3e4d', 7), line(DRAFT.serviceRoad, '#3b3e4d', 6));
  s.push(rect(DRAFT.parade, '#d6cdb8', NEW), rect(DRAFT.hq, '#7d5a3c', NEW), rect(DRAFT.mess, '#7b8266', NEW), rect(DRAFT.motorPool, '#a9a9a0', NEW), rect(DRAFT.wallGate, '#c0392b', NEW));
  s.push(line(DRAFT.fence.concat([DRAFT.fence[0]]), '#d81b78', 5));
  s.push(rect([DRAFT.mainGate.x - 3, DRAFT.mainGate.z - 6, DRAFT.mainGate.x + 3, DRAFT.mainGate.z + 6], '#d81b78'));
  // The names
  s.push(label(-400, -690, 'NORTHGATE AIR BASE', 'font-size="40" font-weight="700"'), label(-370, -640, 'Hardened shelters'), label(-370, -534, 'Runway (stays)', 'fill="#fff" stroke="#2a2d38"'));
  s.push(label(-335, -480, 'Apron and hangars'), label(-548, -436, 'Fuel farm'), label(-658, -426, 'Firing range (stays)'), label(-187, -394, 'Barracks (all twelve stay)'));
  s.push(label(-80, -310, 'HQ and parade (new)', 'fill="#a0125a"'), label(-290, -306, 'Mess (new)', 'fill="#a0125a"'), label(-378, -408, 'Motor pool (new)', 'fill="#a0125a"'));
  s.push(label(8, -410, 'Main gate (new)', 'fill="#a0125a" text-anchor="start"'), label(-106, -716, 'Wall gate (new)', 'fill="#a0125a"'), label(-120, -610, 'Wall road', 'text-anchor="start" dx="46"'));
  s.push(label(-55, -246, "Visitors' centre (stays)"), label(170, -470, 'Given back: bare land', 'font-size="34" fill="#555"'), label(170, -440, "(the old line dashed, what goes crossed out)", 'fill="#555"'));
  s.push(label(128, -372, 'Motor pool'), label(218, -340, 'Heliport'), label(205, -524, 'Radar'), label(-34, -730, 'Old wall gate', 'text-anchor="start" dx="50"'));
  // The key
  s.push(`<rect y="${h}" width="${w}" height="${KEY}" fill="#f3f1e6"/>`);
  const key = [['#d81b78', 'New line, gate and buildings'], ['#6b6b6b', "Today's line (dashed)"], ['#8a2d2d', 'Goes (crossed out)'], ['#3b3e4d', "The base's new roads"], ['#7da564', 'Pine woods today'], ['#e8b84a', "The wall's floodlights"]];
  key.forEach(([c, t], i) => s.push(`<rect x="${40 + i * 520}" y="${h + 40}" width="34" height="22" fill="${c}"/>`, `<text x="${86 + i * 520}" y="${h + 59}" font-family="Helvetica, Arial, sans-serif" font-size="24" fill="#1d2030">${t}</text>`));
  s.push(`<text x="40" y="${h + 118}" font-family="Helvetica, Arial, sans-serif" font-size="22" fill="#555">North is up. Draft for sign-off: Northgate Air Base in the north-west only (docs/airbase-shrink-plan.md). 1 tile is about 1.8 m.</text>`);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h + KEY}">${s.join('')}</svg>`;
  await sharp(Buffer.from(svg)).png().toFile('docs/airbase-shrink-map.png');
  console.log('docs/airbase-shrink-map.png');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
