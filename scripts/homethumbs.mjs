// The homes menu's pictures (docs/estate-agent-plan.md step 1; the deeds experiment's branch only): the house off each NFT
// card (docs/home-cards/images), without the card's words, small. Run after `npm run homecards`: npm run homethumbs
import { mkdirSync, readdirSync } from 'node:fs';
import sharp from 'sharp';

const [FROM, TO] = ['docs/home-cards/images', 'src/assets/homes'];
mkdirSync(TO, { recursive: true });
let kb = 0;
for (const f of readdirSync(FROM)) {
  const out = await sharp(`${FROM}/${f}`).extract({ left: 0, top: 0, width: 1500, height: 1240 }).resize(640).webp({ quality: 80 }).toFile(`${TO}/${f.replace('.png', '.webp')}`);
  kb += out.size / 1024;
}
console.log(`[homes] ${readdirSync(TO).length} pictures, ${Math.round(kb)} KB together`);
