// Finds in the world (docs/inventory-plan.md Phase 7, finds.ts): six sets of five lying on the pavements, one set to a
// district, each spot clear of anything solid and of every prompt; the save's list cleaned; picking one up (XP, once);
// a set full earning its badge (missions.ts); the prompt's reach; the owner's switch for them (live.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FINDS, FIND_IDS, FIND_R, FIND_SETS, FIND_XP, cleanFinds, findNear, pickUp, setProgress, type FindSetId } from '../src/scripts/city3d/finds';
import { BADGES, checkBadges, hasBadge } from '../src/scripts/city3d/missions';
import { cleanSave, newSave } from '../src/scripts/city3d/tycoon';
import { SOLID_GRID } from '../src/scripts/city3d/solids';
import { PLAN, distToStreet, onSlab } from '../src/scripts/city3d/streetplan';
import { districtAt, type District } from '../src/scripts/city3d/crowdlook';
import { SELLERS } from '../src/scripts/city3d/inventory';
import { PARTNERS } from '../src/scripts/city3d/brawlsite';
import { BENCHES } from '../src/scripts/city3d/pedestrians';
import { PLACES } from '../src/scripts/city3d/places';
import { LIVE_FEATURES } from '../src/scripts/city3d/live';

const NOW = Date.UTC(2026, 11, 3, 12);
const WHERE: Record<FindSetId, District> = { stubs: 'town', caps: 'trenches', cufflinks: 'uptown', tags: 'docks', cones: 'crest', marbles: 'ends' };

test('six sets of five, one to a district, made-up names, each its own colour and badge', () => {
  assert.equal(FIND_SETS.length, 6);
  assert.equal(FINDS.length, 30);
  assert.equal(FIND_IDS.size, 30);
  for (const k of ['id', 'name', 'one', 'area', 'colour', 'badge'] as const) assert.equal(new Set(FIND_SETS.map((f) => f[k])).size, 6, k);
  for (const f of FIND_SETS) {
    assert.equal(FINDS.filter((x) => x.set === f.id).length, 5, f.id);
    for (const t of [f.name, f.one, f.badge]) assert.ok(!/[^A-Za-z ]/.test(t), t);
    assert.match(f.colour, /^#[0-9a-f]{6}$/);
    assert.ok(f.xp > 0);
  }
});

test('each lies on the pavement well inside its district, clear of anything solid and of the roads', () => {
  const clear = (x: number, z: number, r: number) => !SOLID_GRID.near(x, z, r).some(([x0, z0, x1, z1]) => x > x0 - r && x < x1 + r && z > z0 - r && z < z1 + r);
  for (const f of FINDS) {
    const at = `${f.id} at ${f.x}, ${f.z}`;
    assert.equal(districtAt(f.x, f.z), WHERE[f.set], at);
    for (let i = 0; i < 8; i++) assert.equal(districtAt(f.x + 6 * Math.cos((i * Math.PI) / 4), f.z + 6 * Math.sin((i * Math.PI) / 4)), WHERE[f.set], `${at}: near its district's edge`);
    assert.ok(onSlab(PLAN, [f.x, f.z]), `${at}: off the pavement`);
    assert.ok(clear(f.x, f.z, 0.5), `${at}: something solid`);
    for (const s of PLAN.streets) assert.ok(distToStreet(s, [f.x, f.z]) > s.half + 0.5, `${at}: on ${s.id}`);
  }
});

test('spread out, and well away from every other prompt', () => {
  for (const a of FINDS) for (const b of FINDS) if (a !== b && a.set === b.set) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 25, `${a.id} and ${b.id}`);
  const others = [
    ...SELLERS.map((b) => ({ id: b.id, x: b.x, z: b.z })),
    ...PARTNERS.map((p) => ({ id: p.id, x: p.x, z: p.z })),
    ...BENCHES.map((b, i) => ({ id: `bench ${i}`, x: b.x, z: b.z })),
    ...PLACES.map((p) => ({ id: p.id, x: p.at.x, z: p.at.z })),
  ];
  for (const f of FINDS) for (const o of others) assert.ok(Math.hypot(f.x - o.x, f.z - o.z) > 3, `${f.id} by ${o.id}`);
});

test('the save keeps the finds picked up: known ids, each once; a save from before them has none', () => {
  assert.deepEqual(newSave(NOW).finds, []);
  assert.deepEqual(cleanFinds(['caps-1', 'caps-1', 'junk', 7, 'stubs-5']), ['caps-1', 'stubs-5']);
  assert.deepEqual(cleanFinds('caps-1'), []);
  const s = cleanSave({ v: 15, finds: ['tags-2', 'nope', 'tags-2'] }, NOW);
  assert.deepEqual(s.finds, ['tags-2']);
  assert.deepEqual(cleanSave({ v: 15 }, NOW).finds, []);
  assert.deepEqual(cleanSave(JSON.parse(JSON.stringify(s)), NOW).finds, ['tags-2']);
});

test('picking one up: once, for XP; the prompt only for one not yet found, within reach', () => {
  const s = newSave(NOW);
  const f = FINDS[0];
  assert.equal(findNear(s, f.x + FIND_R * 0.9, f.z)?.id, f.id);
  assert.equal(findNear(s, f.x + FIND_R * 1.1, f.z), null);
  const xp = s.xp;
  const r = pickUp(s, f.id);
  assert.ok(r.ok && r.n === 1 && r.of === 5 && !r.full);
  assert.equal(s.xp, xp + FIND_XP);
  assert.deepEqual(pickUp(s, f.id), { ok: false, why: 'owned' });
  assert.deepEqual(pickUp(s, 'junk'), { ok: false, why: 'place' });
  assert.equal(s.xp, xp + FIND_XP);
  assert.equal(findNear(s, f.x, f.z), null, 'found: no prompt');
});

test("a set full earns its badge (XP only), once; the others' stay locked", () => {
  const s = newSave(NOW);
  assert.equal(BADGES.filter((b) => 'set' in b.on).length, 6);
  for (const f of FINDS.filter((x) => x.set === 'cones').slice(0, 4)) pickUp(s, f.id);
  assert.equal(setProgress(s, 'cones').full, false);
  assert.ok(!checkBadges(s).some((b) => b.id === 'finds-cones'));
  const last = FINDS.filter((x) => x.set === 'cones')[4];
  const r = pickUp(s, last.id);
  assert.ok(r.ok && r.full && r.n === 5);
  const dorras = s.dorras;
  const xp = s.xp;
  const fresh = checkBadges(s).filter((b) => b.id.startsWith('finds-'));
  assert.deepEqual(fresh.map((b) => b.id), ['finds-cones']);
  assert.equal(s.xp, xp + FIND_SETS.find((f) => f.id === 'cones')!.xp);
  assert.equal(s.dorras, dorras);
  assert.ok(hasBadge(s, 'finds-cones') && !hasBadge(s, 'finds-caps'));
  assert.equal(checkBadges(s).length, 0);
});

test('the owner can switch picking them up off (live settings)', () => {
  assert.ok(LIVE_FEATURES.some((f) => f.id === 'finds'));
});
