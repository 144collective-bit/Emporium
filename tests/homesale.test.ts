// The homes for sale (docs/estate-agent-plan.md, this branch's experiment): each number's its own home, as its card has it,
// with its picture; and until the owner's review nothing in the menu is a real price or a way out of the game.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { addressOf, DEED_DOORS } from '../src/scripts/city3d/deeddoors';
import { HOME_NFTS, homesNow, MINTRA, PREVIEW, SAYS, type SaleState } from '../src/scripts/city3d/homesale';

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
