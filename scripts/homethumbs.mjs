// The homes menu's pictures (docs/estate-agent-plan.md step 1; the deeds experiment's branch only): the house off each NFT
// card (docs/home-cards/images), without the card's words, small; and one sheet of them all, each over its address, for
// the office's window (step 2: homewindow.ts). Run after `npm run homecards`: npm run homethumbs
import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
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
