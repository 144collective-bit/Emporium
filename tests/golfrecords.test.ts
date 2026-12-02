/*
 * Golf's records (golfrecords.ts; the log written by golfscore.ts `logGolf()`, kept by tycoon.ts `cleanGolf()`;
 * docs/golf-game-plan.md Phase 5).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PARS, RECENT, golfBoard, logRow, metresOf, nearOf, parMark, shortDay } from '../src/scripts/city3d/golfrecords';
import { finishChallenge, finishGolfRound, logGolf } from '../src/scripts/city3d/golfscore';
import { GOLF_LOG, cleanSave, newSave } from '../src/scripts/city3d/tycoon';
import { HOLES } from '../src/scripts/city3d/golf';

const now = Date.UTC(2026, 11, 2, 12);
const today = '2026-12-02';

test("the records' log: each round, hole and challenge finished goes on it, the latest kept, through the save's migration", () => {
  const s = newSave(now);
  assert.equal(s.golf.log.length, 0);
  // A hole on its own, the front nine, a challenge
  finishGolfRound(s, { holes: [3], card: [4], now });
  finishGolfRound(s, { holes: [...Array(9).keys()], card: HOLES.slice(0, 9).map((h) => h.par + 1), now });
  finishChallenge(s, { id: 'closest', result: 2, day: today, now, hole: 7 });
  // (a challenge that counted nothing isn't logged)
  finishChallenge(s, { id: 'drive', result: null, day: today, now });
  assert.deepEqual(
    s.golf.log.map((e) => [e.kind, e.hole, e.score, e.par]),
    [
      ['hole', 3, 4, HOLES[3].par],
      ['front', -1, PARS.front + 9, PARS.front],
      ['closest', 7, 2, 0],
    ]
  );
  assert.ok(s.golf.log.every((e) => e.day === today));
  // The latest GOLF_LOG kept
  for (let i = 0; i < GOLF_LOG + 10; i++) logGolf(s, { day: today, kind: 'putts', hole: -1, score: i % 6, par: 0 });
  assert.equal(s.golf.log.length, GOLF_LOG);
  assert.equal(s.golf.log.at(-1)!.score, (GOLF_LOG + 9) % 6);
  // Through cleanSave whole; an older save without one gets none; a broken entry's dropped
  assert.deepEqual(cleanSave(JSON.parse(JSON.stringify(s)), now).golf.log, s.golf.log);
  const old = JSON.parse(JSON.stringify(s));
  delete old.golf.log;
  assert.deepEqual(cleanSave(old, now).golf.log, []);
  const bad = JSON.parse(JSON.stringify(s));
  bad.golf.log = [{ day: 'x', kind: 'front', score: 40 }, { day: today, kind: 'nope', score: 1 }, { day: today, kind: 'drive', hole: 99, score: 120, par: 0 }];
  assert.deepEqual(cleanSave(bad, now).golf.log, [{ day: today, kind: 'drive', hole: -1, score: 120, par: 0 }]);
});

test("the board: the nines' and the eighteen's bests against par, each hole's, the challenges', the latest of each, newest first", () => {
  const s = newSave(now);
  let b = golfBoard(s.golf, today);
  assert.deepEqual(b.rounds.bests.map((r) => r.value), ['—', '—', '—']);
  assert.equal(b.holes.length, 18);
  assert.ok(b.holes.every((h) => h.best === 0 && h.mark === ''));
  assert.deepEqual(b.challenges.bests.map((r) => r.value), ['—', '—', '—', '—']);
  finishGolfRound(s, { holes: [...Array(9).keys()], card: HOLES.slice(0, 9).map((h) => h.par), now });
  finishGolfRound(s, { holes: [4], card: [HOLES[4].par - 1], now });
  s.golf.holes[4] = HOLES[4].par - 1;
  finishChallenge(s, { id: 'drive', result: 120, day: today, now });
  finishChallenge(s, { id: 'putts', result: 3, day: today, now });
  finishChallenge(s, { id: 'closest', result: 0, day: today, now, hole: 7 });
  b = golfBoard(s.golf, today);
  assert.equal(b.rounds.bests[0].value, `${PARS.front} (E)`);
  // (newest first: the hole, then the nine)
  assert.deepEqual(b.rounds.recent.map((r) => r.label), ['Hole 5', 'Front nine']);
  assert.equal(b.rounds.recent[0].value, `${HOLES[4].par - 1} (−1)`);
  assert.equal(b.rounds.recent[0].note, 'Today');
  assert.equal(b.holes[4].mark, '−1');
  assert.deepEqual(b.challenges.bests.map((r) => r.value), ['In the cup', 'In the cup', metresOf(120), '3 of 5']);
  assert.deepEqual(b.challenges.recent.map((r) => r.label), ['Closest to pin · hole 8', 'Putting', 'Long drive']);
  // (only the latest RECENT)
  for (let i = 0; i < RECENT + 4; i++) logGolf(s, { day: '2026-12-01', kind: 'drive', hole: -1, score: 100, par: 0 });
  b = golfBoard(s.golf, today);
  assert.equal(b.challenges.recent.length, RECENT);
  assert.equal(b.challenges.recent[0].note, '1 Dec');
  // (a closest from another day isn't today's)
  s.golf.modes.day = '2026-12-01';
  assert.equal(golfBoard(s.golf, today).challenges.bests[0].value, '—');
});

test('the words: metres, against par, a short day', () => {
  assert.equal(metresOf(10), '18 m');
  assert.deepEqual([nearOf(1.4), nearOf(10)], ['2.5 m', '18 m']);
  assert.deepEqual([parMark(0), parMark(2), parMark(-3)], ['E', '+2', '−3']);
  assert.equal(shortDay('2026-12-02'), '2 Dec');
  assert.equal(shortDay('nonsense'), 'nonsense');
  assert.equal(logRow({ day: today, kind: 'full', hole: -1, score: 70, par: PARS.full }, today).label, 'All eighteen');
});
