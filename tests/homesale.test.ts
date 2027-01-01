// The homes for sale (docs/estate-agent-plan.md, this branch's experiment): each number's its own home, as its card has it,
// with its picture; what the menu says of it is the server's answer or that there's none; and until the owner's review it
// has no price and no way out of the game.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import '../src/scripts/city3d/golfbake';
import { test } from 'node:test';
import { addressOf, DEED_DOORS } from '../src/scripts/city3d/deeddoors';
import { HOME_NFTS } from '../src/scripts/city3d/homenfts';
import { homesNow, SAYS, saysOf } from '../src/scripts/city3d/homesale';
import { DOOR_SAYS, readHomes } from '../src/scripts/net/door';
import { doorAnswer, linksOf, pretendStands, type Deed } from '../src/scripts/net/deeds';
import { SHOPS, HEIGHT } from '../src/scripts/city3d/highroad';
import { FRONT, SHOP_DRESS, STREET, STREET_SOLIDS } from '../src/scripts/city3d/highroaddress';
import { BOARD, CARD_ID, cardHome, cardLookedAt, CARDS, cardRects, cardSpots, OFFICE, officeAt, OFFICE_DOOR, OFFICE_PLACE, STREET_UP } from '../src/scripts/city3d/homeoffice';
import { PLACES } from '../src/scripts/city3d/places';
import { pathBetween } from '../src/scripts/city3d/routes';

const DIR = 'docs/home-cards/metadata';

test("every number is the home its NFT's card says, none missing or twice", () => {
  assert.equal(new Set(HOME_NFTS).size, HOME_NFTS.length);
  assert.deepEqual([...HOME_NFTS].sort(), DEED_DOORS.map((d) => d.home).sort());
  assert.equal(HOME_NFTS.length, readdirSync(DIR).length);
  for (const h of homesNow()) {
    const card = JSON.parse(readFileSync(`${DIR}/${h.n}.json`, 'utf8'));
    assert.equal(card.attributes.find((a: { trait_type: string }) => a.trait_type === 'Home ID').value, h.door.home);
    assert.equal(card.name, addressOf(h.door));
    assert.ok(existsSync(`src/assets/homes/${h.n}.webp`), `${h.n}'s picture: npm run homethumbs`);
  }
});

test('the menu says what the server does of a home, and never guesses', () => {
  const [home, other] = HOME_NFTS;
  assert.equal(saysOf(home, undefined), 'asking', 'not till it has answered');
  assert.equal(saysOf(home, null), 'unknown', 'no answer');
  assert.equal(saysOf(home, { homes: { [other]: 'yours' }, pretend: false }), 'unknown', 'one it left out');
  for (const s of ['yours', 'held', 'free', 'contract'] as const) assert.equal(saysOf(home, { homes: { [home]: s }, pretend: false }), s);
  assert.equal(saysOf('constructor', { homes: {}, pretend: false }), 'unknown');
  // (a line of its own for each, and a word for every locked door's)
  assert.equal(new Set(Object.values(SAYS)).size, Object.keys(SAYS).length);
  for (const s of Object.keys(DOOR_SAYS)) assert.ok(s === 'login' || s in SAYS, s);
});

test("the menu and the doors agree, home by home, whoever's asking, and neither says whose one is", () => {
  const setting = 'bungalow-0=tester,bungalow-1=tester,bungalow-10=neighbour,semi-1=tester,nonsense';
  for (const who of ['tester', 'neighbour', 'stranger', null, '0xABC']) {
    const all = pretendStands(who, setting);
    assert.deepEqual(Object.keys(all).sort(), [...HOME_NFTS].sort(), 'the sixteen and no more');
    for (const id of HOME_NFTS) assert.equal(all[id], doorAnswer(id, who, setting)!.state, `${id} to ${who}`);
    assert.doesNotMatch(JSON.stringify(all), /tester|neighbour|0x/i);
  }
  assert.equal(pretendStands('tester', 'bungalow-14=tester', linksOf(undefined, `bungalow-14=0x${'1'.repeat(40)}:1`) as ReadonlyMap<string, Deed>)['bungalow-14'], undefined, "a home with a deed is never the made-up holders' to say");
});

test("the server's answer is read strictly: only homes and words it knows, and anything else is no answer", () => {
  for (const v of [null, undefined, 'yours', 7, [], {}, { homes: null }, { homes: [] }, { homes: 'x' }]) assert.equal(readHomes(v), null);
  const got = readHomes({ homes: { 'bungalow-1': 'yours', 'bungalow-2': 'login', 'bungalow-3': '<b>', '<img>': 'free', 'bungalow-4': 'free' }, pretend: false, out: 'yes', holder: '0xabc' });
  assert.deepEqual(got, { homes: { 'bungalow-1': 'yours', 'bungalow-4': 'free' }, pretend: false });
  assert.deepEqual(readHomes({ homes: {}, out: true }), { homes: {}, pretend: true, out: true }, "made up unless it says it isn't");
});

test('the menu has no way out to a sale yet', () => {
  for (const f of ['homesale.ts', 'homes-ui.ts']) assert.doesNotMatch(readFileSync(`src/scripts/city3d/${f}`, 'utf8'), /https?:|window\.open|location\.(href|assign)|<a /, f);
  const menu = readFileSync('src/scripts/city3d/homes-ui.ts', 'utf8');
  assert.doesNotMatch(menu, /Buy on|Sell on|For sale|\bPLS\b|Price/, 'no price, and no button to buy or sell');
  assert.match(menu, /Sales aren't open yet/);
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

test("the office's board stands clear of its window and its door, and its name is on it where it's drawn", () => {
  const t = STREET.find((q) => q.kind === 'aboard' && q.shop === SHOPS.find((s) => s.name === OFFICE.name)!.id)!;
  assert.ok(t, 'laid');
  for (const [a, b] of [[BOARD.x, t.x], [BOARD.v, t.v], [BOARD.out, t.size[1]], [BOARD.h, t.size[2]]]) assert.ok(Math.abs(a - b) < 1e-6, `${a}, not ${b}`);
  assert.ok(BOARD.w < t.size[0] && BOARD.tall < t.size[2]);
  assert.ok(readFileSync('src/scripts/city3d/highroad3d.ts', 'utf8').includes(`const lean = ${BOARD.lean};`));
  for (const [a, b] of [...OFFICE.windows, [OFFICE.door - 0.3, OFFICE.door + 0.3]]) assert.ok(BOARD.x + t.size[0] / 2 <= a || BOARD.x - t.size[0] / 2 >= b);
});

test("stood at a window, the card he looks at is the home that opens; at the door, or looking away, it's the door", () => {
  const spots = cardSpots();
  const eyeAt = (x: number, v: number, y = 1) => {
    const [px, pz] = officeAt(x, v);
    return { x: px, y, z: pz };
  };
  const looked = (x: number, v: number, at: { x: number; y: number; z: number }) => {
    const e = eyeAt(x, v);
    const d = [at.x - e.x, at.y - e.y, at.z - e.z];
    const l = Math.hypot(...d);
    return cardLookedAt({ ...e, y: 0.14 }, e, { x: d[0] / l, y: d[1] / l, z: d[2] / l });
  };
  // (every card, looked at from in front of it)
  spots.forEach((s, i) => {
    const x = OFFICE.windows.flatMap((w) => cardRects(w).map((r) => (r.x0 + r.x1) / 2))[i];
    if (Math.abs(x - OFFICE.door) > 0.4) assert.equal(looked(x, 0.5, s), i);
  });
  assert.equal(looked(OFFICE.door, 0.5, spots[0]), -1, 'at the door');
  const e = eyeAt(-1.4, 0.5);
  assert.equal(cardLookedAt({ ...e, y: 0.14 }, e, { x: OFFICE.face[0], y: 0, z: OFFICE.face[1] }), -1, 'looking at the road');
  assert.equal(looked(-1.4, 4, spots[0]), -1, 'across the road');
  // (its prompt's id is that home's number, the door's none)
  for (const n of [1, 16]) assert.equal(cardHome(CARD_ID + n), n);
  assert.equal(cardHome(OFFICE_DOOR.id), 0);
  assert.deepEqual(homesNow().map((h) => h.n), spots.map((_, i) => i + 1));
});

test('online the menu never says the game is paused', () => {
  const net = readFileSync('src/scripts/city3d/netparts.ts', 'utf8');
  assert.match(net, /home \? 'Online: safe in here' : 'Online: you can still be hit'/);
  assert.match(net, /\.mk-kind \[data-hub-walk\]/);
  assert.match(readFileSync('src/components/CityMap.astro', 'utf8'), /<p class="mk-kind"><span data-hub-walk>Paused</);
});
