// The map of Ironside Works, the industrial quarter (docs/industry-plan.md Phase 0): the land west of Riverside Raceway
// from the city's own data (wall.ts, river.ts, docks.ts, kartcircuit2.ts, outskirts.ts, rolls.ts, the street plan: all
// DOM-free), and the quarter's draft over it (`DRAFT`, this file's: where each works might stand, for the owner to move
// before anything is built). It also prints the survey the plan quotes.
//   npm run industrymap        writes docs/industry-map.png
import { build } from 'esbuild';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';

/** The draft (world numbers, x across, z north to south): nothing here is built */
const DRAFT = {
  /** The quarter's edge, wandering: a street's width off the raceway, clear of the wall's floodlights */
  edge: [
    [-748, 146], [-720, 143], [-690, 145], [-668, 143], [-640, 144], [-612, 162], [-598, 166],
    [-596, 200], [-599, 236], [-595, 268], [-598, 300], [-594, 326], [-600, 340],
    [-640, 343], [-690, 339], [-722, 344], [-746, 338], [-749, 290], [-745, 240], [-750, 190],
  ],
  /** Ironside Road: off the country road's turning loop, a loop of its own bending round the knoll and the tanks */
  road: [
    [-654.3, 161], [-653, 172], [-650, 182], [-651, 204], [-658, 224], [-660, 250], [-655, 276], [-652, 298], [-656, 310],
    [-676, 314], [-694, 310], [-703, 300], [-706, 268], [-702, 236], [-707, 206], [-703, 188], [-692, 180], [-672, 178], [-656, 174], [-653, 172],
  ],
  /** The lanes off it: to the depot, to the scrapyard's gate, the water works' drive */
  lanes: [
    [[-676, 314], [-674, 330]],
    [[-706, 268], [-722, 270]],
    [[-692, 180], [-700, 168]],
  ],
  /** Footpaths through, so nothing is a dead end on foot */
  paths: [
    [[-650, 204], [-632, 214], [-616, 238], [-606, 262], [-603, 300], [-612, 322]],
    [[-656, 310], [-640, 318], [-624, 322], [-612, 322]],
    [[-722, 270], [-738, 262], [-742, 226], [-736, 196], [-724, 176], [-700, 168]],
    [[-694, 310], [-712, 322], [-730, 332]],
  ],
  works: [
    { name: 'Water works', rect: [-744, 148, -676, 170], fill: '#8fb3c4' },
    { name: 'Gate and café', rect: [-644, 164, -628, 176], fill: '#c9a36b' },
    { name: 'Foundry', rect: [-644, 182, -602, 204], fill: '#9a6a52' },
    { name: 'Turbine hall', rect: [-698, 190, -662, 220], fill: '#8d7f75' },
    { name: 'Fuel yard', rect: [-698, 240, -666, 262], fill: '#6d6a66' },
    { name: 'Switchyard', rect: [-698, 272, -664, 302], fill: '#b9b7a8' },
    { name: 'Cannery', rect: [-744, 184, -712, 204], fill: '#a9917a' },
    { name: 'Sawmill and timber yard', rect: [-744, 212, -712, 240], fill: '#b89a6a' },
    { name: 'Scrapyard', rect: [-746, 250, -712, 296], fill: '#8a7a6a' },
    { name: 'Cement works', rect: [-646, 268, -604, 298], fill: '#b5b0a6' },
    { name: 'Truck depot', rect: [-704, 318, -648, 338], fill: '#9c9c96' },
    { name: 'Cottages and allotments', rect: [-640, 306, -602, 338], fill: '#c7b79a' },
  ],
  /** The water works' round tanks, the power station's chimneys, the tip's mound, the cement works' silos */
  tanks: [[-730, 159, 7], [-712, 159, 7], [-694, 159, 7]],
  chimneys: [[-688, 229], [-672, 229]],
  mound: { at: [-732, 318], rx: 17, rz: 13 },
  silos: [[-612, 276], [-612, 284], [-612, 292]],
  /** The knoll the road bends round: left rough, a slag bank and trees, the raceway behind it */
  knoll: { at: [-618, 236], rx: 20, rz: 26 },
  /** The intake under the country road to the river, and the wires east, south of the raceway, to the Southfield road */
  intake: [[-712, 148], [-712, 128]],
  pylons: [[-664, 300], [-640, 322], [-600, 328], [-560, 322], [-520, 326], [-480, 332], [-440, 338]],
};

const dir = mkdtempSync(join(tmpdir(), 'industrymap-'));
try {
  const out = join(dir, 'm.mjs');
  await build({
    stdin: {
      contents: `import './golfbake';\nexport * as W from './wall';\nexport * as R from './river';\nexport { DOCKS_RECT } from './docks';\nexport { SITE2 } from './kartcircuit2';\nexport { inWoods } from './outskirts';\nexport { rollsAt } from './rolls';\nexport { PLAN } from './streetplan';\nexport { SOLIDS } from './solids';\nexport { EXT, RIVER } from './layout';\nexport { SOUTH_GROUND_RECT } from './southground';`,
      resolveDir: resolve('src/scripts/city3d'),
      loader: 'ts',
    },
    define: { __CITY_BUILT__: 'false', __FREE_PLAY__: 'true' },
    outfile: out,
    bundle: true,
    format: 'esm',
    platform: 'node',
    packages: 'external',
    logLevel: 'error',
  });
  const { W, R, DOCKS_RECT, SITE2, inWoods, rollsAt, PLAN, SOLIDS, EXT, RIVER, SOUTH_GROUND_RECT } = await import(pathToFileURL(out).href);

  /* ---------- The survey ---------- */
  const inPoly = (poly, [x, z]) => {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [[xi, zi], [xj, zj]] = [poly[i], poly[j]];
      if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
    }
    return inside;
  };
  const box = DRAFT.edge.reduce(([a, b, c, d], [x, z]) => [Math.min(a, x), Math.min(b, z), Math.max(c, x), Math.max(d, z)], [Infinity, Infinity, -Infinity, -Infinity]);
  let [area, woods, hi, lo] = [0, 0, -Infinity, Infinity];
  for (let z = box[1]; z < box[3]; z += 2)
    for (let x = box[0]; x < box[2]; x += 2) {
      if (!inPoly(DRAFT.edge, [x + 1, z + 1])) continue;
      area += 4;
      if (inWoods(x + 1, z + 1)) woods += 4;
      const y = rollsAt(x + 1, z + 1);
      [hi, lo] = [Math.max(hi, y), Math.min(lo, y)];
    }
  const near = (s) => s.pts.some(([x, z]) => x < SITE2.x0 + 10 && x > W.WALL_INNER[0] && z > RIVER[1] && z < box[3] + 20);
  const solids = SOLIDS.filter((b) => b[2] > W.WALL_INNER[0] + 2 && b[0] < box[2] && b[3] > box[1] && b[1] < box[3]);
  console.log(`The ground's edge x ${EXT[0]}, the wall's inner face x ${W.WALL_INNER[0]}; the river z ${RIVER[0]} to ${RIVER[1]}`);
  console.log(`The Docks x ${DOCKS_RECT[0].toFixed(0)} to ${DOCKS_RECT[2].toFixed(0)}; Riverside Raceway x ${SITE2.x0} to ${SITE2.x1}, z ${SITE2.z0} to ${SITE2.z1}; the south's ground from x ${SOUTH_GROUND_RECT[0]}, z ${SOUTH_GROUND_RECT[1]}`);
  console.log(`The draft: x ${box[0]} to ${box[2]}, z ${box[1]} to ${box[3]} (${box[2] - box[0]} by ${box[3] - box[1]}), ${area} square tiles; pine woods on ${woods} of them (${Math.round((woods / area) * 100)}%); the ground rolls ${lo.toFixed(2)} to ${hi.toFixed(2)}`);
  console.log(`Streets there: ${PLAN.streets.filter(near).map((s) => `${s.id} (${s.kind})`).join(', ') || 'none'}`);
  console.log(`Solids on it: ${solids.length}`);

  /* ---------- The drawing ---------- */
  const S = 4;
  const [X0, Z0, X1, Z1] = [-775, 100, -395, 365];
  const [w, h] = [(X1 - X0) * S, (Z1 - Z0) * S];
  const KEY = 150;
  const px = (x) => ((x - X0) * S).toFixed(1);
  const pz = (z) => ((z - Z0) * S).toFixed(1);
  const pts = (l) => l.map(([x, z]) => `${px(x)},${pz(z)}`).join(' ');
  const rect = ([x0, z0, x1, z1], fill, extra = '') => `<rect x="${px(x0)}" y="${pz(z0)}" width="${((x1 - x0) * S).toFixed(1)}" height="${((z1 - z0) * S).toFixed(1)}" fill="${fill}" ${extra}/>`;
  const label = (x, z, t, extra = '') => `<text x="${px(x)}" y="${pz(z)}" font-family="Helvetica, Arial, sans-serif" ${/font-size/.test(extra) ? '' : 'font-size="19"'} ${/text-anchor/.test(extra) ? '' : 'text-anchor="middle"'} ${/fill=/.test(extra) ? '' : 'fill="#1d2030"'} ${/stroke=/.test(extra) ? '' : 'stroke="#fff"'} stroke-width="5" paint-order="stroke" ${extra}>${t}</text>`;
  const line = (l, colour, width, extra = '') => `<polyline points="${pts(l)}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round" ${extra}/>`;
  const oval = ({ at, rx, rz }, fill, extra = '') => `<ellipse cx="${px(at[0])}" cy="${pz(at[1])}" rx="${rx * S}" ry="${rz * S}" fill="${fill}" ${extra}/>`;
  const NEW = '#d81b78';
  const s = [];
  s.push(`<rect width="${w}" height="${h + KEY}" fill="#f3f1e6"/>`, `<rect width="${w}" height="${h}" fill="#cfe0b4"/>`);
  // The rolling ground (its rises) and the pine woods, in 4-tile squares
  for (let z = Z0; z < Z1; z += 4)
    for (let x = X0; x < X1; x += 4) {
      if (inWoods(x + 2, z + 2)) s.push(rect([x, z, x + 4, z + 4], '#7da564'));
      else if (rollsAt(x + 2, z + 2) > 0.25) s.push(rect([x, z, x + 4, z + 4], '#bcd09c'));
    }
  // The river, bank to bank
  for (let x = X0; x < X1; x += 2) {
    let [a, b] = [null, null];
    for (let z = RIVER[0] - 12; z < RIVER[1] + 12; z += 0.5) if (R.inWater(x + 1, z)) [a, b] = [a ?? z, z];
    if (a !== null) s.push(rect([x, Math.max(a, Z0), x + 2, b + 0.5], '#8fc3de'));
  }
  s.push(label(-600, 118, 'The river', 'fill="#2b5f7c" font-style="italic"'));
  // The wall and its floodlights
  s.push(rect([X0, Z0, W.WALL_INNER[0], Z1], '#8894a8'));
  for (const f of W.FLOODS) if (f.side === 'w' && f.z > Z0 && f.z < Z1) s.push(`<circle cx="${px(W.WALL_INNER[0])}" cy="${pz(f.z)}" r="5" fill="#e8b84a"/>`);
  // What stands today: the Docks, the raceway, the streets
  s.push(rect([DOCKS_RECT[0], DOCKS_RECT[1], X1, DOCKS_RECT[3]], '#c9c4b8', 'stroke="#8d897c" stroke-width="2"'), label(-400, 318, 'The Docks, east', 'text-anchor="end" font-size="17"'));
  s.push(rect([SITE2.x0, SITE2.z0, SITE2.x1, SITE2.z1], '#e6dccb', 'stroke="#9a9080" stroke-width="2"'), label((SITE2.x0 + SITE2.x1) / 2, 218, 'Riverside Raceway', 'font-size="30" font-weight="700" fill="#555"'), label((SITE2.x0 + SITE2.x1) / 2, 230, '(its own plan: not this one)', 'fill="#555"'));
  for (const st of PLAN.streets) if (st.pts.some(([x, z]) => x < X1 && x > X0 && z > Z0 && z < Z1)) s.push(line(st.pts, st.kind === 'rural' ? '#8d8fa0' : '#70748a', Math.max(3, st.half * 2 * S)));
  s.push(label(-520, 133, 'The riverside road (ew4-w)'), label(-664, 134, 'Its turning loop', 'text-anchor="end" font-size="16"'));
  // The draft
  s.push(`<polygon points="${pts(DRAFT.edge)}" fill="#a79f92" fill-opacity="0.32" stroke="${NEW}" stroke-width="4" stroke-dasharray="14 8"/>`);
  s.push(oval(DRAFT.knoll, '#93a877', 'fill-opacity="0.8" stroke="#6f8259" stroke-width="2"'), oval(DRAFT.mound, '#8c8672', 'stroke="#5f5a4c" stroke-width="2"'));
  for (const b of DRAFT.works) s.push(rect(b.rect, b.fill, 'stroke="#3a3a3a" stroke-width="1.5"'));
  for (const [x, z, r] of DRAFT.tanks) s.push(`<circle cx="${px(x)}" cy="${pz(z)}" r="${r * S}" fill="#6fa3bb" stroke="#3a3a3a" stroke-width="1.5"/>`);
  for (const [x, z] of DRAFT.silos) s.push(`<circle cx="${px(x)}" cy="${pz(z)}" r="${3 * S}" fill="#dcd8cf" stroke="#3a3a3a" stroke-width="1.5"/>`);
  s.push(line(DRAFT.intake, '#3f7f9c', 5, 'stroke-dasharray="8 6"'));
  s.push(line(DRAFT.pylons, '#444', 2, 'stroke-dasharray="3 7"'));
  for (const [x, z] of DRAFT.pylons) s.push(`<rect x="${px(x) - 6}" y="${pz(z) - 6}" width="12" height="12" fill="none" stroke="#222" stroke-width="2.5"/>`);
  for (const l of DRAFT.paths) s.push(line(l, '#8a6d3b', 3, 'stroke-dasharray="6 6"'));
  for (const l of DRAFT.lanes) s.push(line(l, '#3b3e4d', 5 * S * 0.6));
  s.push(line(DRAFT.road, '#3b3e4d', 3.4 * S));
  for (const [x, z] of DRAFT.chimneys) s.push(`<circle cx="${px(x)}" cy="${pz(z)}" r="${3.2 * S}" fill="#c0392b" stroke="#fff" stroke-width="3"/>`);
  // The names
  s.push(label(-676, 356, 'IRONSIDE WORKS', `font-size="40" font-weight="700" fill="#a0125a"`));
  const at = { 'Water works': [-710, 176], 'Gate and café': [-622, 172], Foundry: [-623, 196], 'Turbine hall': [-680, 208], 'Fuel yard': [-682, 254], Switchyard: [-681, 290], Cannery: [-728, 197], 'Sawmill and timber yard': [-728, 229], Scrapyard: [-729, 276], 'Cement works': [-632, 286], 'Truck depot': [-676, 331], 'Cottages and allotments': [-621, 325] };
  for (const b of DRAFT.works) s.push(label(...at[b.name], b.name === 'Sawmill and timber yard' ? 'Sawmill' : b.name === 'Cottages and allotments' ? 'Cottages' : b.name, 'font-size="17"'));
  s.push(label(-680, 236, 'Chimneys (to about 25)', 'font-size="16" fill="#8a1f14"'), label(-732, 320, 'The tip', 'font-size="17"'), label(-618, 240, 'The knoll', 'font-size="17"'), label(-618, 250, '(left rough)', 'font-size="15"'));
  s.push(label(-540, 314, 'Pylons east to the Southfield road', 'font-size="16"'), label(-712, 122, 'Intake', 'font-size="16" text-anchor="start" dx="10"'), label(-662, 246, 'Ironside Road', 'font-size="16" fill="#fff" stroke="#3b3e4d" transform=""'));
  // The key
  const key = [[NEW, "The quarter's edge (draft)"], ['#3b3e4d', 'Ironside Road and its lanes'], ['#8a6d3b', 'Footpaths through'], ['#7da564', 'Pine woods today'], ['#bcd09c', 'Rising ground'], ['#e8b84a', "The wall's floodlights"]];
  key.forEach(([c, t], i) => s.push(`<rect x="${30 + (i % 3) * 480}" y="${h + 26 + Math.floor(i / 3) * 34}" width="30" height="20" fill="${c}"/>`, `<text x="${68 + (i % 3) * 480}" y="${h + 43 + Math.floor(i / 3) * 34}" font-family="Helvetica, Arial, sans-serif" font-size="19" fill="#1d2030">${t}</text>`));
  s.push(`<text x="30" y="${h + 122}" font-family="Helvetica, Arial, sans-serif" font-size="19" fill="#555">North is up. A draft for the owner to move: nothing here is built (docs/industry-plan.md Phase 0). 1 tile is about 1.8 m; the quarter is about ${box[2] - box[0]} by ${box[3] - box[1]} tiles.</text>`);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h + KEY}">${s.join('')}</svg>`;
  await sharp(Buffer.from(svg)).png().toFile('docs/industry-map.png');
  console.log('docs/industry-map.png');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
