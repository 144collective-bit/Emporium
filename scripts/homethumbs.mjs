// The homes menu's pictures (docs/estate-agent-plan.md step 1; the deeds experiment's branch only): the house off each NFT
// card (docs/home-cards/images), without the card's words, small; and one sheet of them all, each over its address, for
// the office's window (step 2: homewindow.ts), and one for its walls inside (step 2c: officeroom3d.ts). Run after `npm run homecards`: npm run homethumbs
import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { buildSync } from 'esbuild';
import sharp from 'sharp';

const [FROM, TO] = ['docs/home-cards/images', 'src/assets/homes'];
mkdirSync(TO, { recursive: true });
let kb = 0;
for (const f of readdirSync(FROM)) {
  const out = await sharp(`${FROM}/${f}`).extract({ left: 0, top: 0, width: 1500, height: 1240 }).resize(640).webp({ quality: 80 }).toFile(`${TO}/${f.replace('.png', '.webp')}`);
  kb += out.size / 1024;
}
console.log(`[homes] ${readdirSync(TO).length} pictures, ${Math.round(kb)} KB together`);

/* The window's sheet: the office's A-board's picture along the bottom; over it, four by four in the NFTs' order, a white card each, a dark line round it */
const [W, H, PIC] = [256, 216, 174];
const edge = Buffer.from(`<svg width="${W}" height="${H}"><rect x="2" y="2" width="${W - 4}" height="${H - 4}" fill="none" stroke="#1b1a22" stroke-width="4"/></svg>`);
// (homewindow.ts reads where it is: 208 by 288)
const word = (t, y, size, fill) => `<text x="104" y="${y}" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-weight="700" font-size="${size}" fill="${fill}">${t}</text>`;
const board = Buffer.from(`<svg width="208" height="288"><rect width="208" height="288" fill="#1b2c49"/><rect x="8" y="8" width="192" height="272" fill="none" stroke="#f1e6cf" stroke-width="4"/><path d="M104 34 L160 80 L146 80 L146 122 L62 122 L62 80 L48 80 Z" fill="#f1e6cf"/><rect x="92" y="88" width="24" height="34" fill="#1b2c49"/>${word('Endswood', 172, 29, '#f1e6cf')}${word('Homes', 208, 29, '#f1e6cf')}${word('Come and look', 252, 18, '#ffcf4a')}</svg>`);
const all = await Promise.all(
  Array.from({ length: 16 }, async (_, i) => {
    const name = JSON.parse(readFileSync(`docs/home-cards/metadata/${i + 1}.json`, 'utf8')).name.split(',')[0];
    const [left, top] = [(i % 4) * W, Math.floor(i / 4) * H];
    const text = `<svg width="${W}" height="${H - PIC}"><rect width="100%" height="100%" fill="#ffffff"/><text x="${W / 2}" y="28" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-weight="700" font-size="${name.length > 14 ? 23 : 26}" fill="#1b1a22">${name}</text></svg>`;
    return [
      { input: await sharp(`${TO}/${i + 1}.webp`).resize(W - 16, PIC - 8, { fit: 'cover' }).toBuffer(), left: left + 8, top: top + 8 },
      { input: Buffer.from(text), left, top: top + PIC },
    ];
  })
);
const out = await sharp({ create: { width: W * 4, height: H * 4 + 288, channels: 3, background: '#ffffff' } }).composite([...all.flat(), { input: board, left: 0, top: H * 4 }, ...all.map((_, i) => ({ input: edge, left: (i % 4) * W, top: Math.floor(i / 4) * H }))]).webp({ quality: 82 }).toFile('src/assets/homes-window.webp');
console.log(`[homes] the window's sheet, ${Math.round(out.size / 1024)} KB`);

/* The office's inside: the same cards twice the size, four by four; along the bottom the four colour schemes, the office's
   name and the model's title (officeroom3d.ts reads where each is). A half-size one for phones */
const { LOOKS } = await import(`data:text/javascript;base64,${Buffer.from(buildSync({ entryPoints: ['src/scripts/city3d/deedlooks.ts'], bundle: true, format: 'esm', write: false }).outputFiles[0].contents).toString('base64')}`);
const FONT = 'font-family="DejaVu Sans, Arial, sans-serif" font-weight="700"';
const [IW, IH, IPIC] = [512, 432, 348];
const inside = await Promise.all(
  Array.from({ length: 16 }, async (_, i) => {
    const name = JSON.parse(readFileSync(`docs/home-cards/metadata/${i + 1}.json`, 'utf8')).name.split(',')[0];
    const [left, top] = [(i % 4) * IW, Math.floor(i / 4) * IH];
    const frame = `<svg width="${IW}" height="${IH}"><rect y="${IPIC}" width="${IW}" height="${IH - IPIC}" fill="#fffdf6"/><text x="${IW / 2}" y="${IPIC + 54}" text-anchor="middle" ${FONT} font-size="40" fill="#1b2c49">${name}</text><rect x="5" y="5" width="${IW - 10}" height="${IH - 10}" fill="none" stroke="#1b1a22" stroke-width="10"/></svg>`;
    return [
      { input: await sharp(`${FROM}/${i + 1}.png`).extract({ left: 0, top: 0, width: 1500, height: 1240 }).resize(IW, IPIC, { fit: 'cover' }).toBuffer(), left, top },
      { input: Buffer.from(frame), left, top },
    ];
  })
);
const swatch = (k, i) => {
  const [x, L] = [20 + i * 246, LOOKS[k]];
  const five = [L.wall, L.feature, L.sofa, L.units, L.bed].map((c, j) => `<rect x="${x + 12 + j * 41}" y="112" width="38" height="120" fill="${c}"/>`).join('');
  return `<rect x="${x}" y="96" width="230" height="206" fill="#fffdf6" stroke="#1b1a22" stroke-width="5"/>${five}<text x="${x + 115}" y="280" text-anchor="middle" ${FONT} font-size="34" fill="#1b2c49">${k[0].toUpperCase()}${k.slice(1)}</text>`;
};
const strip = `<svg width="2048" height="320"><rect width="1024" height="320" fill="#f1e6cf"/><text x="512" y="66" text-anchor="middle" ${FONT} font-size="46" fill="#1b2c49">Four colour schemes inside</text>${Object.keys(LOOKS).map(swatch).join('')}
<rect x="1024" width="1024" height="160" fill="#1b2c49"/><rect x="1036" y="12" width="1000" height="136" fill="none" stroke="#f1e6cf" stroke-width="5"/><text x="1536" y="108" text-anchor="middle" ${FONT} font-size="84" fill="#f1e6cf">Endswood Homes</text>
<rect x="1024" y="160" width="640" height="160" fill="#f1e6cf"/><text x="1344" y="256" text-anchor="middle" ${FONT} font-size="42" fill="#1b2c49">Look at a home for the way</text>
<rect x="1664" y="160" width="384" height="160" fill="#fffdf6"/><rect x="1672" y="168" width="368" height="144" fill="none" stroke="#1b2c49" stroke-width="6"/><text x="1856" y="260" text-anchor="middle" ${FONT} font-size="58" fill="#1b2c49">Show home</text></svg>`;
const wall = await sharp({ create: { width: 2048, height: 2048, channels: 3, background: '#ffffff' } }).composite([...inside.flat(), { input: Buffer.from(strip), left: 0, top: IH * 4 }]).png().toBuffer();
for (const [f, size] of [['homes-room', 2048], ['homes-room-small', 1024]]) {
  const r = await sharp(wall).resize(size).webp({ quality: 80 }).toFile(`src/assets/${f}.webp`);
  console.log(`[homes] ${f}, ${Math.round(r.size / 1024)} KB`);
}

/* The show home's paint chart (showhome3d.ts): a column a scheme, its paints over the homes that have it */
const cards = Array.from({ length: 16 }, (_, i) => JSON.parse(readFileSync(`docs/home-cards/metadata/${i + 1}.json`, 'utf8')));
const cols = Object.keys(LOOKS).map((k, i) => {
  const [x, L] = [i * 256, LOOKS[k]];
  const paints = [L.wall, L.feature, L.sofa, L.units, L.bed, L.door].map((c, j) => `<rect x="${x + 20 + (j % 3) * 73}" y="${148 + Math.floor(j / 3) * 66}" width="68" height="61" fill="${c}"/>`).join('');
  const names = cards.filter((c) => c.attributes.find((a) => a.trait_type === 'Inside').value.toLowerCase() === k).map((c, j) => `<text x="${x + 128}" y="${330 + j * 40}" text-anchor="middle" ${FONT} font-size="22" fill="#23222a">${c.name.split(',')[0]}</text>`).join('');
  return `<rect x="${x + 6}" y="86" width="244" height="418" fill="#fffdf6" stroke="#1b1a22" stroke-width="4"/><text x="${x + 128}" y="130" text-anchor="middle" ${FONT} font-size="34" fill="#1b2c49">${k[0].toUpperCase()}${k.slice(1)}</text>${paints}${names}`;
});
const chart = await sharp(Buffer.from(`<svg width="1024" height="512"><rect width="1024" height="512" fill="#1b2c49"/><text x="512" y="56" text-anchor="middle" ${FONT} font-size="38" fill="#f1e6cf">Every home has this layout. Colours differ</text>${cols.join('')}</svg>`)).webp({ quality: 85 }).toFile('src/assets/homes-chart.webp');
console.log(`[homes] the paint chart, ${Math.round(chart.size / 1024)} KB`);
