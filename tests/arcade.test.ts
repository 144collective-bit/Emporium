// The Emporium's arcade (docs/emporium-plan.md Phase 5): the arcade card, a run's XP, the hall's furnishings
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALL_GAMES, ARCADE_XP, ARCADE_XP_DAY, CABINETS, DAILY_XP, RIVALS, TIERS, arcadeRng, dailyFor, finishArcadeRun, hiScores, tierOf } from '../src/scripts/city3d/arcade';
import { dayKey } from '../src/scripts/city3d/tycoon';
import { BENCHES, CAB, CLAW, DANCE, DRESS_CABINETS, FLOOR_STANDS, HISCORE_WALL, HOCKEY, LOUNGES, PLAY_CABINETS, SNACK_BAR, hallBlocks } from '../src/scripts/city3d/arcadehall';
import { FLOOR_GAMES, PLUSHIES } from '../src/scripts/city3d/arcade';
import { PLUSHIE_KINDS } from '../src/scripts/city3d/tycoon';
import { ARCADE_IDS, cleanArcade, cleanSave, emptyArcade, newSave } from '../src/scripts/city3d/tycoon';
import { CX_DOORWAYS, MAIN_PODIUM, doorwayRect } from '../src/scripts/city3d/complex';
import { cxFloorAt, cxWall, podY } from '../src/scripts/city3d/complexinside';
import { cxPlaces } from '../src/scripts/city3d/complexlifts';

const DAY = Date.UTC(2026, 11, 2, 12);

test('the cabinets: four, each with its colours, a mark and its controls; the arcade card on the save', () => {
  assert.deepEqual(CABINETS.map((c) => c.id), ARCADE_IDS.slice(0, 4));
  for (const c of CABINETS) assert.ok(c.mark > 0 && c.colours.length === 2 && c.controls.length > 0 && !/\d/.test(c.name));
  const s = newSave(DAY);
  assert.deepEqual(s.arcade, emptyArcade());
  // An older save has played nothing; bad data's cleaned
  assert.deepEqual(cleanArcade(undefined), emptyArcade());
  const c = cleanArcade({ plays: { breaker: 3, nope: 9, stack: -2 }, best: { runner: 1234.6, dash: 'x' }, day: '2026-12-02', xp: 90 });
  assert.deepEqual(c, { plays: { breaker: 3 }, best: { runner: 1235 }, day: '2026-12-02', xp: 90, plushies: emptyArcade().plushies, daily: emptyArcade().daily });
  assert.deepEqual(cleanArcade({ plushies: [2, -1, 'x', 4.4] }).plushies.slice(0, 4), [2, 0, 0, 4]);
  assert.equal(cleanArcade({ day: 'soon', xp: 5 }).xp, 0);
  // (kept through the save's own cleaning)
  s.arcade.best.stack = 21;
  assert.equal(cleanSave(JSON.parse(JSON.stringify(s)), DAY)?.arcade.best.stack, 21);
});

test('a run: counted, its best kept, its XP for a play, over the mark and a new best, capped a day', () => {
  const s = newSave(DAY);
  const xp0 = s.xp;
  // (two cabinets that aren't the day's challenge, so its XP doesn't come into it)
  const [g1, g2] = CABINETS.filter((c) => c.id !== dailyFor(dayKey(DAY)).id && c.id !== dailyFor(dayKey(DAY + 86400000)).id);
  const m = g1.mark;
  const r1 = finishArcadeRun(s, g1.id, m + 10, DAY);
  assert.equal(r1.xp, ARCADE_XP.play + ARCADE_XP.mark + ARCADE_XP.best);
  assert.ok(r1.best && r1.over && r1.was === 0);
  assert.equal(s.arcade.plays[g1.id], 1);
  assert.equal(s.arcade.best[g1.id], m + 10);
  assert.equal(s.xp, xp0 + r1.xp);
  // A worse run: a play only, the best kept
  const r2 = finishArcadeRun(s, g1.id, 5, DAY);
  assert.equal(r2.xp, ARCADE_XP.play);
  assert.ok(!r2.best && !r2.over);
  assert.equal(s.arcade.best[g1.id], m + 10);
  // The day's cap: past it nothing, and it says so; the next day starts over
  let total = r1.xp + r2.xp;
  for (let k = 0; k < 40; k++) total += finishArcadeRun(s, g2.id, g2.mark * 10 + k, DAY).xp;
  assert.equal(total, ARCADE_XP_DAY);
  assert.ok(finishArcadeRun(s, g2.id, g2.mark * 100, DAY).capped);
  assert.equal(finishArcadeRun(s, g2.id, g2.mark * 200, DAY + 86400000).xp, ARCADE_XP.play + ARCADE_XP.mark + ARCADE_XP.best);
  // (nonsense scores held in reason)
  assert.equal(finishArcadeRun(s, 'dash', -5, DAY + 86400000).score, 0);
});

test('the hi-score tables: made-up rivals and you, best first; no number on the hall\'s wall', () => {
  const t = hiScores('runner', 99999);
  assert.equal(t[0].name, 'YOU');
  assert.ok(t.every((r, i) => i === 0 || t[i - 1].score >= r.score));
  assert.ok(hiScores('runner', 0).every((r) => !r.you));
  assert.ok(RIVALS.every((n) => /^[A-Z]+$/.test(n)));
  // (the seeded generator: the same seed, the same run)
  const [a, b] = [arcadeRng(7), arcadeRng(7)];
  for (let k = 0; k < 20; k++) assert.equal(a(), b());
});

test('the hall: every cabinet, the snack bar and the benches inside it, clear of its doorways, the core and each other; under its ceiling', () => {
  const [x0, z0, x1, z1] = MAIN_PODIUM;
  const blocks = hallBlocks();
  const p1 = blocks.filter((b) => b.floor === 'main:p1');
  assert.equal(p1.length, PLAY_CABINETS.length + DRESS_CABINETS.length + SNACK_BAR.counter.length + 1 + BENCHES.length);
  const overlap = (a: number[], b: number[]) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
  for (const { rect } of p1) {
    assert.ok(rect[0] > x0 + 0.3 && rect[2] < x1 - 0.3 && rect[1] > z0 + 0.3 && rect[3] < z1 - 0.3, `inside the hall: ${rect}`);
    for (const d of CX_DOORWAYS) assert.ok(!overlap(rect, doorwayRect(d, 1.2)), 'clear of a doorway');
    assert.ok(Math.hypot((rect[0] + rect[2]) / 2 - (x0 + x1) / 2, (rect[1] + rect[3]) / 2 - (z0 + z1) / 2) > 2.4, 'clear of the core');
  }
  const cabs = [...PLAY_CABINETS, ...DRESS_CABINETS];
  for (let i = 0; i < cabs.length; i++) for (let k = i + 1; k < cabs.length; k++) assert.ok(Math.hypot(cabs[i].x - cabs[k].x, cabs[i].z - cabs[k].z) > CAB.w - 0.01, 'cabinets apart');
  // (the hall's about 1.45 high under the mezzanine: a cabinet fits; the hi-score wall's up in the open hall)
  assert.ok(CAB.h < podY(1) - podY(0) - 0.25);
  assert.ok(HISCORE_WALL.y0 > CAB.h);
  assert.ok(blocks.filter((b) => b.floor === 'main:p2').length === LOUNGES.length + 2);
});

test('each playable cabinet: stood at clear, its prompt there, its body solid', () => {
  const y = podY(0);
  const here = cxPlaces(y);
  for (const c of PLAY_CABINETS) {
    assert.ok(!cxWall(c.stand.x, c.stand.z, y, 0.25), `${c.id}: stood at clear`);
    assert.equal(cxFloorAt(c.stand.x, c.stand.z, y), y);
    const p = here.find((q) => q.id === `arcade:${c.id}`);
    assert.ok(p && Math.hypot(p.x - c.stand.x, p.z - c.stand.z) < 1e-9 && p.label === CABINETS.find((k) => k.id === c.id)!.name);
    assert.ok(cxWall(c.x, c.z, y, 0.25), `${c.id}: its body`);
  }
  // (two stands apart enough that the nearest prompt is the cabinet you're at)
  for (let i = 1; i < PLAY_CABINETS.length; i++) assert.ok(Math.hypot(PLAY_CABINETS[i].stand.x - PLAY_CABINETS[i - 1].stand.x, PLAY_CABINETS[i].stand.z - PLAY_CABINETS[i - 1].stand.z) >= 0.95);
});

test('the mezzanine\'s floor games: each stood at clear with its prompt; the claw machine and the table solid, the dance floor walked on', () => {
  const y = podY(1);
  const here = cxPlaces(y);
  assert.deepEqual(FLOOR_GAMES.map((g) => g.id).sort(), ['claw', 'dance', 'hockey']);
  for (const st of FLOOR_STANDS) {
    assert.ok(!cxWall(st.x, st.z, y, 0.25), `${st.id}: stood at clear`);
    assert.equal(cxFloorAt(st.x, st.z, y), y, `${st.id}: on the mezzanine`);
    assert.ok(here.some((p) => p.id === `arcade:${st.id}` && Math.hypot(p.x - st.x, p.z - st.z) < 1e-9));
  }
  assert.ok(cxWall(CLAW.x, CLAW.z, y, 0.25) && cxWall(HOCKEY.x, HOCKEY.z, y, 0.25));
  assert.ok(!cxWall(DANCE.x, DANCE.z, y, 0.25) && cxFloorAt(DANCE.x, DANCE.z, y) === y, 'the dance floor walked on');
  // (each under the dome gallery's floor: the mezzanine's about 1.5 high)
  assert.ok(CLAW.h < podY(2) - podY(1) - 0.1);
  // The plushies: made-up names, one for each kind the card counts
  assert.equal(PLUSHIES.length, PLUSHIE_KINDS);
  assert.ok(PLUSHIES.every((p) => /^[A-Z][a-z]+$/.test(p.name)));
});

test('the daily challenge: a game a day from every one in turn, its target over its mark; beaten once a day for its XP, over the cap', () => {
  const seen = new Set<string>();
  for (let d = 0; d < 400; d++) {
    const day = dayKey(DAY + d * 86400000);
    const c = dailyFor(day);
    assert.deepEqual(dailyFor(day), c, 'the same all day');
    seen.add(c.id);
    assert.ok(c.target >= Math.min(TIERS[c.id][0], 1));
  }
  assert.equal(seen.size, ALL_GAMES.length, 'every game in turn');
  const s = newSave(DAY);
  const c = dailyFor(dayKey(DAY));
  // (the day's cap used up first: the challenge's XP comes on top)
  s.arcade.day = dayKey(DAY);
  s.arcade.xp = ARCADE_XP_DAY;
  const under = finishArcadeRun(s, c.id, Math.max(0, c.target - 1), DAY);
  assert.ok(!under.daily && s.arcade.daily.best === Math.max(0, c.target - 1));
  const beat = finishArcadeRun(s, c.id, c.target, DAY);
  assert.ok(beat.daily && beat.xp === DAILY_XP && s.arcade.daily.done);
  assert.ok(!finishArcadeRun(s, c.id, c.target * 2, DAY).daily, 'once a day');
  // (another game doesn't count; a new day starts over)
  const other = ALL_GAMES.find((g) => g.id !== c.id)!.id;
  assert.ok(!finishArcadeRun(s, other, 1e6, DAY).daily);
  finishArcadeRun(s, other, 1, DAY + 86400000);
  assert.equal(s.arcade.daily.day, dayKey(DAY + 86400000));
});

test('the hall of fame\'s tiers: bronze, silver, gold by a game\'s best (the claw\'s by the kinds of plushie home)', () => {
  for (const g of ALL_GAMES) {
    if (g.id === 'claw') continue;
    const [b, sv, gd] = TIERS[g.id];
    assert.ok(b <= sv && sv <= gd);
    assert.equal(tierOf(g.id, 0), 0);
    assert.equal(tierOf(g.id, b), 1);
    assert.equal(tierOf(g.id, sv), 2);
    assert.equal(tierOf(g.id, gd), 3);
  }
  assert.deepEqual([0, 1, 4, 8].map((k) => tierOf('claw', 0, k)), [0, 1, 2, 3]);
});

test('pool and darts join the arcade (Phase 8): on the card, in the daily challenge\'s turn, with tiers; a day\'s best kept for its own game', () => {
  for (const id of ['pool8', 'pool9', 'darts', 'clock'] as const) {
    assert.ok(ALL_GAMES.some((g) => g.id === id) && TIERS[id][0] < TIERS[id][1] && TIERS[id][1] < TIERS[id][2]);
    assert.equal(tierOf(id, TIERS[id][2]), 3);
  }
  const seen = new Set<string>();
  for (let k = 0; k < 400; k++) seen.add(dailyFor(dayKey(DAY + k * 86400000)).id);
  for (const id of ['pool8', 'pool9', 'darts', 'clock']) assert.ok(seen.has(id), `${id} has its days`);
  for (let k = 0; k < 400; k++) {
    const c = dailyFor(dayKey(DAY + k * 86400000));
    if (['pool8', 'pool9', 'darts'].includes(c.id)) assert.equal(c.target, 10000, 'a win');
  }
  // (a best made at the day's old game, before the turn changed, doesn't count for its new one)
  const s = newSave(DAY);
  const c = dailyFor(dayKey(DAY));
  const other = ALL_GAMES.find((g) => g.id !== c.id)!.id;
  s.arcade.daily = { day: dayKey(DAY), id: other, best: 1e6, done: true };
  const r = finishArcadeRun(s, c.id, c.target, DAY);
  assert.ok(r.daily && s.arcade.daily.id === c.id && s.arcade.daily.best === c.target);
  // (and the save keeps the day's game, or drops one it doesn't know)
  assert.equal(cleanArcade({ daily: { day: '2026-12-03', id: 'pool9', best: 5, done: false } }).daily.id, 'pool9');
  assert.equal(cleanArcade({ daily: { day: '2026-12-03', id: 'bowling', best: 5, done: false } }).daily.id, '');
});
