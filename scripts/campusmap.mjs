// The map of Larkhill, the hospital and university quarter (docs/campus-plan.md Phase 0): the land east of Crestmont
// from the city's own data (wall.ts, river.ts, golf.ts, crestmont.ts, outskirts.ts, airfield.ts, the street plan: all
// DOM-free), and the quarter's draft over it (`DRAFT`, this file's: where each building might stand, for the owner to
// move before anything is built). It also prints the survey the plan quotes.
//   npm run campusmap        writes docs/campus-map.png
import { build } from 'esbuild';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';

/** The draft (world numbers, x across, z north to south): nothing here is built */
const DRAFT = {
  /** The quarter's edge, wandering: off Crestmont's east side, under the golf course's hedge, clear of the wall's floodlights */
  edge: [
    [459, -64], [478, -67], [496, -65], [499, -40], [512, -35], [560, -33], [604, -34], [650, -34], [700, -36], [748, -34], [789, -32],
    [791, 16], [788, 50], [790, 72], [742, 74], [694, 72], [640, 74], [590, 72], [536, 74], [482, 73], [460, 70], [458, 30], [461, -10], [457, -40],
  ],
  /** The cross lanes between the four roads, wandering; the service lane to the sports ground */
  lanes: [
    [[549, -4.5], [551, 6], [547, 17], [550, 30], [546, 43], [549, 54], [547, 64.5]],
    [[643, -4.5], [645, 7], [642, 17], [644, 30], [641, 43], [644, 55], [642, 64.5]],
    [[700, 17], [712, 14], [722, 6], [728, -6]],
  ],
  /** Footpaths: the river walk, the wood's path, the quads' ways through, round the track to the garden */
  paths: [
    [[466, 69], [520, 70], [580, 69], [640, 71], [700, 69], [750, 71], [786, 68]],
    [[503, -30], [530, -34], [580, -28], [620, -31], [660, -26], [700, -30], [716, -26]],
    [[580, 17], [580, 43]], [[626, 17], [624, 30], [626, 43]], [[666, 17], [667, 43]],
    [[728, -6], [750, 18], [752, 34], [770, 60], [786, 68]],
    [[700, 43], [716, 46], [736, 43]],
    [[600, 64.5], [602, 69]], [[520, 64.5], [520, 70]],
  ],
  buildings: [
    { name: 'Car park', rect: [463, -38, 494, -10], fill: '#a9a9a0' },
    { name: 'Larkhill General', rect: [508, -32, 568, -9], fill: '#d9dde2' },
    { name: 'Ward block (to about 20)', rect: [520, -30, 556, -15], fill: '#9fb4c8' },
    { name: 'Shops and cafés', rect: [484, 0, 540, 13], fill: '#c9a36b' },
    { name: 'Science block', rect: [558, 0, 600, 13], fill: '#9cc7c4' },
    { name: 'Lecture theatres', rect: [606, 0, 636, 13], fill: '#b9a78c' },
    { name: "Students' union", rect: [652, 0, 684, 13], fill: '#c98f6b' },
    { name: 'The Old Quad', rect: [558, 20, 600, 40], fill: '#c8b78f' },
    { name: 'Library', rect: [606, 21, 636, 39], fill: '#bfae86' },
    { name: 'Great hall', rect: [652, 21, 686, 39], fill: '#c8b78f' },
    { name: 'Halls of residence', rect: [484, 46, 540, 61], fill: '#b99a82' },
    { name: 'Halls', rect: [558, 46, 636, 61], fill: '#b99a82' },
    { name: 'New quad', rect: [652, 46, 686, 61], fill: '#c8b78f' },
    { name: 'Staff houses', rect: [484, 21, 540, 39], fill: '#c7b79a' },
    { name: 'Pavilion', rect: [712, -30, 728, -22], fill: '#e3ddd0' },
    { name: 'Glasshouse', rect: [736, 36, 766, 50], fill: '#a8d5cf' },
    { name: 'Boathouse', rect: [654, 67, 670, 73], fill: '#8fa9b8' },
  ],
  /** The quads' lawns, the patients' garden, the clock tower, the helipad on the ward block's roof */
  lawns: [[566, 25, 592, 35], [660, 50, 678, 57], [463, -62, 494, -44]],
  tower: [603, 30],
  helipad: [538, -22.5],
  /** The running track and its field, the botanic garden with its pond */
  track: { at: [752, -6], rx: 28, rz: 17 },
  garden: [[712, 26], [744, 22], [786, 26], [788, 66], [740, 68], [710, 62]],
  pond: { at: [774, 44], rx: 8, rz: 6 },
  /** Larkhill Wood: the pines kept, north of the top road */
  wood: [[572, -34], [640, -33], [700, -34], [704, -10], [640, -9], [574, -10]],
};

const dir = mkdtempSync(join(tmpdir(), 'campusmap-'));
try {
  const out = join(dir, 'm.mjs');
  await build({
    stdin: {
      contents: `import './golfbake';\nexport * as W from './wall';\nexport * as R from './river';\nexport * as G from './golf';\nexport { CREST_RECT } from './crestmont';\nexport { inWoods } from './outskirts';\nexport { rollsAt } from './rolls';\nexport { heightAt } from './terrain';\nexport { PLAN } from './streetplan';\nexport { SOLIDS } from './solids';\nexport { EXT, RIVER } from './layout';\nexport { FLIGHTS, PERIOD, poseAt } from './airfield';`,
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
  const { W, R, G, CREST_RECT, inWoods, rollsAt, heightAt, PLAN, SOLIDS, EXT, RIVER, FLIGHTS, PERIOD, poseAt } = await import(pathToFileURL(out).href);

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
  let [area, woods, golf, hi, lo] = [0, 0, 0, -Infinity, Infinity];
  for (let z = box[1]; z < box[3]; z += 2)
    for (let x = box[0]; x < box[2]; x += 2) {
      const p = [x + 1, z + 1];
      if (!inPoly(DRAFT.edge, p) || R.inWater(...p)) continue;
      area += 4;
      if (inWoods(...p)) woods += 4;
      if (inPoly(G.COURSE, p)) golf += 4;
      const y = heightAt(...p) + rollsAt(...p);
      [hi, lo] = [Math.max(hi, y), Math.min(lo, y)];
    }
  const there = (s) => s.pts.some(([x, z]) => x > box[0] && x < box[2] && z > box[1] && z < box[3]);
  const solids = SOLIDS.filter((b) => b[2] > box[0] && b[0] < W.WALL_INNER[2] - 2 && b[3] > box[1] && b[1] < box[3]);
  let lowest = { y: Infinity, id: '' };
  for (let t = 0; t < PERIOD; t += 0.25)
    for (const f of FLIGHTS) {
      const p = poseAt(f, t);
      if (p.x > box[0] - 20 && p.x < box[2] + 20 && p.z > box[1] - 20 && p.z < box[3] + 20 && p.y < lowest.y) lowest = { y: p.y, id: f.id };
    }
  console.log(`The ground's edge x ${EXT[1]}, the wall's inner face x ${W.WALL_INNER[2]}; the river z ${RIVER[0]} to ${RIVER[1]}; Crestmont to x ${CREST_RECT[2]}`);
  console.log(`The draft: x ${box[0]} to ${box[2]}, z ${box[1]} to ${box[3]} (${box[2] - box[0]} by ${box[3] - box[1]}), ${area} square tiles of land; pine woods on ${woods} (${Math.round((woods / area) * 100)}%); on the golf course ${golf}; the ground ${lo.toFixed(2)} to ${hi.toFixed(2)}`);
  console.log(`Streets there: ${PLAN.streets.filter(there).map((s) => `${s.id} (${s.kind})`).join(', ') || 'none'}`);
  console.log(`Solids on it: ${solids.length}`);
  console.log(`Flights within 20 of it: ${lowest.id ? `the lowest ${lowest.id} at ${lowest.y.toFixed(1)}` : 'none'} (of ${FLIGHTS.length})`);

  /* ---------- The drawing ---------- */
  const S = 4;
  const [X0, Z0, X1, Z1] = [440, -90, 815, 124];
  const [w, h] = [(X1 - X0) * S, (Z1 - Z0) * S];
  const KEY = 150;
  const px = (x) => ((x - X0) * S).toFixed(1);
  const pz = (z) => ((z - Z0) * S).toFixed(1);
  const pts = (l) => l.map(([x, z]) => `${px(x)},${pz(z)}`).join(' ');
  const rect = ([x0, z0, x1, z1], fill, extra = '') => `<rect x="${px(x0)}" y="${pz(z0)}" width="${((x1 - x0) * S).toFixed(1)}" height="${((z1 - z0) * S).toFixed(1)}" fill="${fill}" ${extra}/>`;
  const label = (x, z, t, extra = '') => `<text x="${px(x)}" y="${pz(z)}" font-family="Helvetica, Arial, sans-serif" ${/font-size/.test(extra) ? '' : 'font-size="16"'} ${/text-anchor/.test(extra) ? '' : 'text-anchor="middle"'} ${/fill=/.test(extra) ? '' : 'fill="#1d2030"'} ${/stroke=/.test(extra) ? '' : 'stroke="#fff"'} stroke-width="5" paint-order="stroke" ${extra}>${t}</text>`;
  const line = (l, colour, width, extra = '') => `<polyline points="${pts(l)}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round" ${extra}/>`;
  const oval = ({ at, rx, rz }, fill, extra = '') => `<ellipse cx="${px(at[0])}" cy="${pz(at[1])}" rx="${rx * S}" ry="${rz * S}" fill="${fill}" ${extra}/>`;
  const NEW = '#d81b78';
  const s = [];
  s.push(`<rect width="${w}" height="${h + KEY}" fill="#f3f1e6"/>`, `<rect width="${w}" height="${h}" fill="#cfe0b4"/>`);
  for (let z = Z0; z < Z1; z += 4)
    for (let x = X0; x < X1; x += 4) {
      if (inWoods(x + 2, z + 2)) s.push(rect([x, z, x + 4, z + 4], '#7da564'));
      else if (heightAt(x + 2, z + 2) + rollsAt(x + 2, z + 2) > 0.3) s.push(rect([x, z, x + 4, z + 4], '#bcd09c'));
    }
  // The river, the golf course, Crestmont, the wall and its floodlights
  for (let x = X0; x < X1; x += 2) {
    let [a, b] = [null, null];
    for (let z = RIVER[0] - 12; z < RIVER[1] + 12; z += 0.5) if (R.inWater(x + 1, z)) [a, b] = [a ?? z, z];
    if (a !== null) s.push(rect([x, a, x + 2, Math.min(b + 0.5, Z1)], '#8fc3de'));
  }
  s.push(label(620, 96, 'The river', 'fill="#2b5f7c" font-style="italic" font-size="19"'));
  s.push(`<polygon points="${pts(G.COURSE)}" fill="#9fd08a" stroke="#5c8a4c" stroke-width="2"/>`, label(640, -62, 'The golf course', 'font-size="26" font-weight="700" fill="#4c6f40"'));
  s.push(rect([X0, Z0, CREST_RECT[2], RIVER[0] - 3], '#d9cfc0', 'stroke="#9a9080" stroke-width="2"'), label(447, 30, 'Crestmont', 'font-size="19" transform="rotate(-90 ' + px(447) + ' ' + pz(30) + ')"'));
  s.push(rect([W.WALL_INNER[2], Z0, X1, Z1], '#8894a8'));
  for (const f of W.FLOODS) if (f.side === 'e' && f.z > Z0 && f.z < Z1) s.push(`<circle cx="${px(W.WALL_INNER[2])}" cy="${pz(f.z)}" r="5" fill="#e8b84a"/>`);
  // The draft's ground: its edge, the wood kept, the garden, the track
  s.push(`<polygon points="${pts(DRAFT.edge)}" fill="#e9e2cf" fill-opacity="0.45" stroke="${NEW}" stroke-width="4" stroke-dasharray="14 8"/>`);
  s.push(`<polygon points="${pts(DRAFT.wood)}" fill="#6f9a58" fill-opacity="0.55" stroke="#4f7a3c" stroke-width="2"/>`, `<polygon points="${pts(DRAFT.garden)}" fill="#a6d18c" stroke="#5c8a4c" stroke-width="2"/>`);
  s.push(oval(DRAFT.track, '#c96f52', 'stroke="#fff" stroke-width="2"'), oval({ at: DRAFT.track.at, rx: DRAFT.track.rx - 5, rz: DRAFT.track.rz - 5 }, '#8fc47a'), oval(DRAFT.pond, '#8fc3de', 'stroke="#5c8aa0" stroke-width="1.5"'));
  // What stands today: the streets
  for (const st of PLAN.streets) if (st.pts.some(([x, z]) => x < X1 && x > X0 && z > Z0 && z < Z1)) s.push(line(st.pts, st.kind === 'rural' ? '#8d8fa0' : '#70748a', Math.max(4, st.half * 2 * S)));
  // The draft's buildings
  for (const b of DRAFT.buildings) s.push(rect(b.rect, b.fill, 'stroke="#3a3a3a" stroke-width="1.5"'));
  for (const r of DRAFT.lawns) s.push(rect(r, '#8fc47a', 'stroke="#5c8a4c" stroke-width="1.5"'));
  s.push(`<circle cx="${px(DRAFT.helipad[0])}" cy="${pz(DRAFT.helipad[1])}" r="${4.5 * S}" fill="#f3f1e6" stroke="#c0392b" stroke-width="3"/>`, label(DRAFT.helipad[0], DRAFT.helipad[1] + 1.6, 'H', 'font-size="20" font-weight="700" fill="#c0392b" stroke="none"'));
  s.push(`<rect x="${px(DRAFT.tower[0] - 2)}" y="${pz(DRAFT.tower[1] - 2)}" width="${4 * S}" height="${4 * S}" fill="#8a6d3b" stroke="#fff" stroke-width="3"/>`);
  for (const l of DRAFT.paths) s.push(line(l, '#8a6d3b', 3, 'stroke-dasharray="6 6"'));
  for (const l of DRAFT.lanes) s.push(line(l, '#3b3e4d', 2.6 * S));
  // The names
  s.push(label(620, 117, 'LARKHILL', `font-size="40" font-weight="700" fill="#a0125a"`));
  const names = [
    [478.5, -22, 'Car park'], [478.5, -52, "Patients' garden"], [538, -34.5, 'Larkhill General'], [538, -11, 'Ward block (to about 20)', 'font-size="14"'], [512, 8, 'Shops and cafés'], [512, 31.5, 'Staff houses'], [512, 55, 'Halls of residence'],
    [579, 8, 'Science block'], [621, 8, 'Lectures'], [668, 8, "Students' union"], [579, 43.6, 'The Old Quad', 'font-size="14"'], [621, 31.5, 'Library'], [669, 31.5, 'Great hall'], [597, 55, 'Halls of residence'], [669, 64.6, 'New quad', 'font-size="14"'],
    [603, 26, 'Clock', 'font-size="13"'], [638, -20, 'Larkhill Wood (the pines kept)'], [720, -33, 'Pavilion', 'font-size="14"'], [752, -4.5, 'Sports ground'], [751, 33.5, 'Glasshouse', 'font-size="14"'], [752, 60, 'Botanic garden'], [662, 77.5, 'Boathouse', 'font-size="14"'],
    [560, 68.6, 'The river walk', 'font-size="13"'], [504, -52, 'The golf club’s drive', 'font-size="13" text-anchor="start" dx="8"'], [598, -6.5, 'ew0-e', 'font-size="12" fill="#fff" stroke="#70748a"'], [598, 15, 'ew1e-e', 'font-size="12" fill="#fff" stroke="#70748a"'], [598, 41, 'ew2e-e', 'font-size="12" fill="#fff" stroke="#70748a"'], [598, 62.5, 'ew3-e', 'font-size="12" fill="#fff" stroke="#70748a"'],
  ];
  for (const [x, z, t, extra] of names) s.push(label(x, z + 1.4, t, extra ?? ''));
  // The key
  const key = [[NEW, "The quarter's edge (draft)"], ['#3b3e4d', 'New cross lanes'], ['#8d8fa0', 'The four roads today (their lines stay)'], ['#8a6d3b', 'Footpaths through'], ['#7da564', 'Pine woods today'], ['#e8b84a', "The wall's floodlights"]];
  key.forEach(([c, t], i) => s.push(`<rect x="${30 + (i % 3) * 480}" y="${h + 26 + Math.floor(i / 3) * 34}" width="30" height="20" fill="${c}"/>`, `<text x="${68 + (i % 3) * 480}" y="${h + 43 + Math.floor(i / 3) * 34}" font-family="Helvetica, Arial, sans-serif" font-size="19" fill="#1d2030">${t}</text>`));
  s.push(`<text x="30" y="${h + 122}" font-family="Helvetica, Arial, sans-serif" font-size="19" fill="#555">North is up. A draft for the owner to move: nothing here is built (docs/campus-plan.md Phase 0). 1 tile is about 1.8 m; the quarter is about ${box[2] - box[0]} by ${box[3] - box[1]} tiles.</text>`);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h + KEY}">${s.join('')}</svg>`;
  await sharp(Buffer.from(svg)).png().toFile('docs/campus-map.png');
  console.log('docs/campus-map.png');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
