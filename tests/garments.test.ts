// His wardrobe at home (docs/house-detail-plan.md Phase 1): garments.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CUTS, createLookFeed, foldedOf, hatsOf, railOf, shoesOf, wardrobeKey } from '../src/scripts/city3d/garments';
import { DEFAULT_LOOK, HATS, KINDS, SHOE_STYLES, type Look } from '../src/scripts/net/profile-data';

const look = (o: Partial<Look> = {}): Look => ({ ...DEFAULT_LOOK, ...o });

test('every top has its cut: a length, sleeves, a neck; the long coats longer than the tees', () => {
  for (const k of KINDS) assert.ok(CUTS[k] && CUTS[k].len > 0.2 && CUTS[k].thick > 0, k);
  assert.ok(CUTS.overcoat.len > CUTS.tee.len && CUTS.coveralls.len > CUTS.hoodie.len);
  assert.ok(CUTS.hoodie.hood && !CUTS.tee.hood);
  assert.ok(CUTS.puffer.thick > CUTS.shirt.thick);
});

test('the rails: his top first, face out, in his colours; every other kind once after it', () => {
  const l = look({ kind: 'bomber', top: '#123456' });
  const rail = railOf(l);
  assert.equal(rail[0].kind, 'bomber');
  assert.ok(rail[0].mine && rail[0].colour === '#123456');
  assert.equal(rail.filter((h) => h.mine).length, 1);
  assert.deepEqual([...new Set(rail.map((h) => h.kind))].sort(), [...KINDS].sort());
  assert.equal(rail.length, KINDS.length);
  // (fewer on phones, his still first)
  const low = railOf(l, true);
  assert.ok(low.length < rail.length && low[0].mine);
  // (with no look yet, every kind, none his)
  assert.ok(railOf(null).every((h) => !h.mine) && railOf(null).length === KINDS.length);
});

test('his bottoms folded over his hanger, but none under coveralls', () => {
  assert.deepEqual(foldedOf(look({ kind: 'hoodie', bottoms: 'cargo', bottom: '#222222' })), { bottoms: 'cargo', colour: '#222222' });
  assert.equal(foldedOf(look({ kind: 'coveralls' })), null);
});

test('the shoe wall: every style, his first in his colour; the cap rail: every hat, his first', () => {
  const l = look({ shoeStyle: 'boot', shoes: '#abcdef', hat: 'bucket', hatColor: '#654321' });
  const pairs = shoesOf(l, 20);
  assert.equal(pairs.length, 20);
  assert.ok(pairs[0].mine && pairs[0].style === 'boot' && pairs[0].colour === '#abcdef');
  assert.deepEqual([...new Set(pairs.map((p) => p.style))].sort(), [...SHOE_STYLES].sort());
  const hats = hatsOf(l);
  assert.ok(hats[0].mine && hats[0].hat === 'bucket' && hats[0].colour === '#654321');
  assert.deepEqual(hats.map((h) => h.hat).sort(), [...HATS].sort());
  // (bare-headed: every hat, none his)
  assert.ok(hatsOf(look({ hat: null })).every((h) => !h.mine));
});

test('the feed: the drawing hears his look at once, and again only when what the wardrobe shows changes', () => {
  const feed = createLookFeed();
  const heard: (Look | null)[] = [];
  feed.on((l) => heard.push(l));
  assert.equal(heard.length, 1);
  const l = look({ kind: 'tee' });
  feed.set(l);
  feed.set({ ...l });
  assert.equal(heard.length, 2);
  feed.set({ ...l, chain: !l.chain });
  assert.equal(heard.length, 2, 'the shades\' chain isn\'t in the wardrobe');
  feed.set({ ...l, top: '#000001' });
  assert.equal(heard.length, 3);
  assert.notEqual(wardrobeKey(l), wardrobeKey({ ...l, shoes: '#000002' }));
});
