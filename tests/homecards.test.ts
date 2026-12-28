// The homes' NFT cards (docs/home-cards-plan.md, this branch's experiment): every file in docs/home-cards agrees with the
// homes' list, numbered 1 up with none missing, and says nothing it mustn't.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { DEED_DOORS } from '../src/scripts/city3d/deeddoors';
import { deedHome, homeAddress } from '../src/scripts/city3d/deedhomes';
import { cardOrder, cardText, type CardText } from '../src/scripts/city3d/homecards';

const DIR = 'docs/home-cards';
const files = readdirSync(`${DIR}/metadata`);
const card = (n: number) => JSON.parse(readFileSync(`${DIR}/metadata/${n}.json`, 'utf8')) as CardText;
const idOf = (c: CardText) => c.attributes.find((a) => a.trait_type === 'Home ID')!.value;
const homes = DEED_DOORS.map((d) => deedHome(d.home)!);

test('a card for every home with a door, 1 up with none missing, each its own', () => {
  assert.deepEqual(files.sort(), homes.map((_, i) => `${i + 1}.json`).sort());
  const ids = files.map((_, i) => idOf(card(i + 1)));
  assert.deepEqual([...ids].sort(), homes.map((h) => h.id).sort());
  assert.equal(ids[0], 'bungalow-14', "the first is the first home's");
  ids.forEach((id, i) => {
    assert.deepEqual(card(i + 1), cardText(deedHome(id)!, i + 1), `${i + 1}.json is as homecards.ts writes it`);
    assert.equal(card(i + 1).name, homeAddress(deedHome(id)!));
  });
});

test('every card has its picture: a square, 1500 or more, well under the 25 MB a file may be', () => {
  for (let n = 1; n <= homes.length; n++) {
    const f = `${DIR}/images/${n}.png`;
    assert.ok(existsSync(f), f);
    const png = readFileSync(f);
    const [w, h] = [png.readUInt32BE(16), png.readUInt32BE(20)];
    assert.ok(w === h && w >= 1500, `${f}: ${w} x ${h}`);
    assert.ok(png.length > 40_000 && png.length < 5_000_000, `${f}: ${png.length} bytes`);
  }
  assert.equal(readdirSync(`${DIR}/images`).length, homes.length);
});

test('a number once given never changes, whatever homes are added', () => {
  const ids = files.map((_, i) => idOf(card(i + 1)));
  assert.deepEqual(cardOrder(homes, ids).map((h) => h.id), ids);
  assert.deepEqual(cardOrder(homes).map((h) => h.id), ids, 'and the first order is what the list makes');
  const more = cardOrder([...homes, { ...homes[0], id: 'new-home', street: 'Aaa Street' }], ids);
  assert.deepEqual(more.slice(0, ids.length).map((h) => h.id), ids);
  assert.equal(more[ids.length].id, 'new-home');
  assert.throws(() => cardOrder(homes.slice(1), ids), /has a number/);
});

test('no price, return or promise in what a card says', () => {
  for (let i = 1; i <= homes.length; i++) {
    const all = JSON.stringify(card(i));
    assert.doesNotMatch(all, /\$|\b(price|profit|yield|apy|roi|resale|resell|rent|earn|returns?|value goes|rare|guarantee\w*|forever|dorras?|token|floor)\b/i);
    assert.match(card(i).description, /not an investment/);
  }
});
