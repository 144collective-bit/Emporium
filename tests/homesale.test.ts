// The homes for sale (docs/estate-agent-plan.md, this branch's experiment): each number's its own home, as its card has it,
// with its picture; and until the owner's review nothing in the menu is a real price or a way out of the game.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import '../src/scripts/city3d/golfbake';
import { test } from 'node:test';
import { addressOf, DEED_DOORS } from '../src/scripts/city3d/deeddoors';
import { HOME_NFTS, homesNow, MINTRA, PREVIEW, SAYS, type SaleState } from '../src/scripts/city3d/homesale';
import { SHOPS, HEIGHT } from '../src/scripts/city3d/highroad';
import { FRONT, SHOP_DRESS, STREET_SOLIDS } from '../src/scripts/city3d/highroaddress';
import { CARDS, cardRects, OFFICE, OFFICE_DOOR, OFFICE_PLACE, STREET_UP } from '../src/scripts/city3d/homeoffice';
import { PLACES } from '../src/scripts/city3d/places';
import { pathBetween } from '../src/scripts/city3d/routes';

const DIR = 'docs/home-cards/metadata';

test("every number is the home its NFT's card says, none missing or twice", () => {
  assert.equal(new Set(HOME_NFTS).size, HOME_NFTS.length);
  assert.deepEqual([...HOME_NFTS].sort(), DEED_DOORS.map((d) => d.home).sort());
  assert.equal(HOME_NFTS.length, readdirSync(DIR).length);
  for (const h of homesNow({})) {
    const card = JSON.parse(readFileSync(`${DIR}/${h.n}.json`, 'utf8'));
    assert.equal(card.attributes.find((a: { trait_type: string }) => a.trait_type === 'Home ID').value, h.door.home);
    assert.equal(card.name, addressOf(h.door));
    assert.ok(existsSync(`src/assets/homes/${h.n}.webp`), `${h.n}'s picture: npm run homethumbs`);
  }
});

test("a home nothing's said of is coming soon, with no price and no button", () => {
  for (const h of homesNow({})) assert.deepEqual([h.state, h.price, MINTRA[h.state]], ['soon', undefined, undefined]);
  assert.equal(MINTRA.owned, undefined, "nor has somebody's home");
});

test('the preview shows one of everything a home can say, a price only where it is for sale, and none a real one', () => {
  const homes = homesNow(PREVIEW);
  for (const id of Object.keys(PREVIEW)) assert.ok(HOME_NFTS.includes(id), id);
  assert.deepEqual([...new Set(homes.map((h) => h.state))].sort(), (Object.keys(SAYS) as SaleState[]).sort());
  for (const h of homes) {
    assert.equal(!!h.price, h.state === 'sale', h.door.home);
    if (h.price) assert.match(h.price, /^[0,]+ PLS$/, 'noughts only');
  }
});

test('the menu has no way out to a sale yet', () => {
  for (const f of ['homesale.ts', 'homes-ui.ts']) assert.doesNotMatch(readFileSync(`src/scripts/city3d/${f}`, 'utf8'), /https?:|window\.open|location\.(href|assign)|<a /, f);
});

test("on a phone a tap in the hub doesn't fold the emotes kept in it, which would close the hub", () => {
  const page = readFileSync('src/components/CityMap.astro', 'utf8');
  const found = page.match(/querySelectorAll<HTMLDetailsElement>\('\[data-pop\]\[open\][^']*'\)/g) ?? [];
  assert.ok(found.length > 0);
  for (const q of found) assert.ok(q.includes(':not([data-hub-emotes] *)'), q);
});

test("the homes' office: its door, its windows and its card spots the shop's own, its prompt and arrival clear, no price in it", () => {
  const s = SHOPS.find((q) => q.name === OFFICE.name)!;
  const d = SHOP_DRESS.find((q) => q.id === s.id)!;
  const by = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.002, `${a}, not ${b}`);
  assert.equal(d.trade, 'homes');
  assert.ok(d.late, 'its window lit after dark');
  [...s.at, ...s.face, s.base].forEach((v, i) => by([...OFFICE.at, ...OFFICE.face, OFFICE.base][i], v));
  by(OFFICE.door, d.door);
  const w = s.w / 2 - FRONT.pier;
  const ends = d.flat! < 0 ? [d.flat! + FRONT.flatDoor / 2 + 0.05, w] : [-w, d.flat! - FRONT.flatDoor / 2 - 0.05];
  const windows = [[ends[0], d.door - FRONT.door / 2], [d.door + FRONT.door / 2, ends[1]]];
  windows.flat().forEach((v, i) => by(OFFICE.windows.flat()[i], v));
  // (a card for every home, inside the glass, none on another)
  const cards = OFFICE.windows.map((q) => cardRects(q));
  assert.equal(cards.flat().length, HOME_NFTS.length);
  for (const [i, rs] of cards.entries())
    for (const r of rs) {
      assert.ok(r.x0 > OFFICE.windows[i][0] && r.x1 < OFFICE.windows[i][1] && r.y0 > FRONT.riser + 0.03 && r.y1 < HEIGHT.shop - 0.3 - FRONT.shutterBox - 0.05);
      for (const o of rs) assert.ok(o === r || o.x0 >= r.x1 || r.x0 >= o.x1 || o.y0 >= r.y1 || r.y0 >= o.y1);
    }
  // (on the board, 5 mm out of it at least, behind the glass; and not there before the street is)
  const drawn = readFileSync('src/scripts/city3d/highroad3d.ts', 'utf8');
  const board = Number(drawn.match(/case 'homes':[^]*?k\.box\(.*, (-[\d.]+), CREAM\)/)![1]);
  assert.ok(CARDS.v >= board + 0.005 && CARDS.v < -0.05);
  assert.ok(drawn.includes(`mesh.name = '${STREET_UP}'`));
  // (out on the sidewalk, clear of what stands there)
  for (const p of [OFFICE_DOOR, OFFICE_PLACE.at])
    for (const b of STREET_SOLIDS) assert.ok(p.x < b[0] - 0.18 || p.x > b[2] + 0.18 || p.z < b[1] - 0.18 || p.z > b[3] + 0.18, 'something in the way');
  // (a taxi gets there, from the middle of the city)
  assert.ok(pathBetween([0, 0], [OFFICE_PLACE.at.x, OFFICE_PLACE.at.z]));
  // (its own id: no other place's, and the homes' button and the office the same menu)
  assert.ok(!PLACES.some((q) => q.id === OFFICE_PLACE.id));
  assert.match(readFileSync('src/scripts/city3d/homes-ui.ts', 'utf8'), new RegExp(`HOMES_NAME = '${OFFICE.name}'`));
  for (const f of ['homeoffice.ts', 'homewindow.ts']) assert.doesNotMatch(readFileSync(`src/scripts/city3d/${f}`, 'utf8'), /https?:|PLS|mintra/i);
});
