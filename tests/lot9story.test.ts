// Lot 9's story, Phase 1 (docs/lot9-story-plan.md): the clues, Wick's lines, what's kept
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BACKUP_KEYS } from '../src/scripts/city3d/backup';
import { FIRE_SEATS, LOT9_IDLE, LOT9_SOLIDS, inLot9 } from '../src/scripts/city3d/lot9';
import { HOME_SOLIDS, POLE_SOLIDS } from '../src/scripts/city3d/lot9homes';
import { DARK_LOT } from '../src/scripts/city3d/lot9stage';
import { LIVE_FEATURES } from '../src/scripts/city3d/live';
import { CARAVAN, CLUES, CLUE_PAYS, DOOR_AT, LAMP_PAYS, PRINTS, STORY_KEY, WICK, cleanStory, lanternAt, notice, storyPlaces, wickLine } from '../src/scripts/city3d/lot9story';
import { BADGES, checkBadges, knownBadges } from '../src/scripts/city3d/missions';
import { count, newSave } from '../src/scripts/city3d/tycoon';

const SOLIDS = [...LOT9_SOLIDS, ...HOME_SOLIDS, ...POLE_SOLIDS];
/** His body's half width as the collisions have it, near enough */
const R = 0.2;
const free = (x: number, z: number) => inLot9(x, z) && !SOLIDS.some((b) => x > b[0] - R && x < b[2] + R && z > b[1] - R && z < b[3] + R);

test('six clues, each with somewhere to stand by it', () => {
  assert.equal(CLUES.length, 6);
  assert.equal(new Set(CLUES.map((c) => c.id)).size, 6);
  for (const p of storyPlaces(null, 0, 0)) {
    let ok = false;
    for (let a = 0; a < 16; a++) for (const d of [0, 0.4, 0.7]) ok ||= free(p.x + Math.cos((a / 8) * Math.PI) * d, p.z + Math.sin((a / 8) * Math.PI) * d);
    assert.ok(ok, `${p.id} can be stood by`);
  }
});

test('no two prompts on one spot', () => {
  const ps = storyPlaces(null, 0, 0);
  for (const a of ps) for (const b of ps) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 1.3, `${a.id} and ${b.id}`);
});

test('the footprints answer anywhere along them, clear of the dog', () => {
  for (const p of PRINTS) {
    const ps = storyPlaces(null, p.x, p.z);
    const at = ps.find((q) => q.id === 'story:prints')!;
    assert.deepEqual([at.x, at.z], [p.x, p.z]);
    for (const q of ps) if (q !== at) assert.ok(Math.hypot(q.x - p.x, q.z - p.z) > 1, q.id);
  }
});

test("Wick's in the chair nobody else sits in", () => {
  assert.equal(WICK, FIRE_SEATS[4]);
  assert.ok(!LOT9_IDLE.some((p) => Math.hypot(p.x - WICK.x, p.z - WICK.z) < 0.5));
});

test('the footprints come out of the dark caravan and none go in', () => {
  assert.equal(CARAVAN.cond, 'condemned');
  assert.equal(DARK_LOT, 'lot9-5-9');
  assert.ok(PRINTS.length >= 8);
  const [dx, dz] = CARAVAN.door;
  let last = -1;
  for (const p of PRINTS) {
    const d = Math.hypot(p.x - dx, p.z - dz);
    assert.ok(d > last, 'each further from the door');
    last = d;
    // (the toe points away from the door)
    assert.ok(Math.sin(p.ry) * (p.x - dx) + Math.cos(p.ry) * (p.z - dz) > 0);
  }
  assert.ok(PRINTS.some((p) => p.step) && PRINTS.some((p) => !p.step));
});

test('Wick says more the more you notice, then sends you to the caravan; after that, only this', () => {
  const lines = [0, 1, 2, 3, 4, 5, 6].map((n) => wickLine(n));
  assert.equal(new Set(lines).size, 5);
  assert.ok(lines[6].includes('caravan') && lines.slice(0, 6).every((l) => !l.includes('caravan')));
  assert.ok(!lines.includes(wickLine(6, true)));
  assert.ok(![...lines, wickLine(6, true)].includes(wickLine(6, true, true)), 'and another once the lamp’s lit');
});

test("the caravan's door answers only once it lets you in, and then before the prints on its step", () => {
  assert.ok(!storyPlaces(null, ...DOOR_AT).some((p) => p.id === 'story:down'));
  const ps = storyPlaces(null, ...DOOR_AT, true);
  const near = ps.map((p) => ({ id: p.id, d: Math.hypot(p.x - DOOR_AT[0], p.z - DOOR_AT[1]) })).filter((p) => p.d < 1);
  assert.deepEqual(near.map((p) => p.id), ['story:down']);
  // (the prints are still there to look at, off the step)
  assert.ok(storyPlaces(null, PRINTS.at(-1)!.x, PRINTS.at(-1)!.z, true).some((p) => p.id === 'story:prints'));
});

test('her lantern: by her chair, left on the hook once she’s sent you down, back with her and lit', () => {
  const found = CLUES.map((c) => c.id);
  assert.equal(lanternAt({ v: 1, found: found.slice(1) }), 'chair');
  assert.equal(lanternAt({ v: 1, found }), 'hook');
  assert.equal(lanternAt({ v: 1, found: [], been: true }), 'hook');
  assert.equal(lanternAt({ v: 1, found, been: true, lit: true }), 'lit');
});

test('the Lamplighter badge: nowhere to be seen till it’s earned, then once', () => {
  const s = newSave(1);
  assert.ok(BADGES.some((b) => b.id === 'lamplighter' && b.hush) && !knownBadges(s).some((b) => b.id === 'lamplighter'));
  assert.equal(knownBadges(s).length, BADGES.length - 1);
  count(s, 'lamps', 1);
  assert.deepEqual(checkBadges(s).map((b) => b.id), ['lamplighter']);
  assert.ok(knownBadges(s).some((b) => b.id === 'lamplighter') && !checkBadges(s).length);
});

test('short copy: no numbers, no counting', () => {
  for (const c of CLUES) for (const t of [c.name, c.see, c.say, c.act]) {
    assert.ok(t.length <= 70, t);
    assert.ok(!/\d/.test(t), t);
  }
});

test('kept: each once, anything else dropped', () => {
  const s = cleanStory(null);
  assert.deepEqual(s, { v: 1, found: [] });
  assert.ok(notice(s, 'dog'));
  assert.ok(!notice(s, 'dog'));
  assert.ok(notice(s, 'sign'));
  assert.deepEqual(cleanStory(JSON.parse(JSON.stringify(s))).found, ['dog', 'sign']);
  assert.deepEqual(cleanStory({ found: ['dog', 'dog', 'nope', 4, null, 'photo'] }).found, ['dog', 'photo']);
  // (been down: kept, and nothing else taken for it)
  assert.equal(cleanStory({ found: [], been: true }).been, true);
  for (const been of [1, 'yes', false, null]) assert.ok(!('been' in cleanStory({ found: [], been })));
  // (the lamp lit: and so he's been)
  assert.deepEqual(cleanStory({ found: [], lit: true }), { v: 1, found: [], been: true, lit: true });
  assert.ok(!('lit' in cleanStory({ found: [], been: true, lit: 1 })));
  assert.ok(LAMP_PAYS.dorras > 0 && LAMP_PAYS.dorras <= 1000 && LAMP_PAYS.xp > CLUE_PAYS.xp);
  for (const bad of [4, 'x', [], { found: 'dog' }]) assert.deepEqual(cleanStory(bad).found, []);
  assert.ok((BACKUP_KEYS as readonly string[]).includes(STORY_KEY));
  assert.ok(CLUE_PAYS.dorras > 0 && CLUE_PAYS.dorras <= 100 && CLUE_PAYS.xp > 0);
});

test('its card up, F closes it; the owner can shut it off', () => {
  assert.equal(storyPlaces('dog', 0, 0).find((p) => p.id === 'story:dog')!.label, 'Close');
  assert.equal(storyPlaces('dog', 0, 0).filter((p) => p.label === 'Close').length, 1);
  assert.ok(LIVE_FEATURES.some((f) => f.id === 'story'));
});
