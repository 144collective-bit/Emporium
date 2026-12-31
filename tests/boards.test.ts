// The kill leaderboards: the days and weeks (net/boards.ts) and the counting (server/src/boarddb.ts), on a real SQLite
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { BOARD_TOP, SAME_MAX, isBoard, leftOf, leftText, periodOf } from '../src/scripts/net/boards';
import { createBoardDb, type BoardEvent } from '../server/src/boarddb';

const HOUR = 3_600_000;
const SUN = Date.UTC(2026, 11, 27, 12);
const who = (k: string) => ({ key: k, name: `Name ${k}` });
const kill = (by: string, to: string, at = SUN): BoardEvent => ({ t: 'kill', at, by: who(by), to: who(to) });
function db() {
  const sql = new DatabaseSync(':memory:');
  const exec = (q: string, ...a: (string | number)[]) => sql.prepare(q).all(...a) as Record<string, unknown>[];
  return { ...createBoardDb(exec), exec };
}

test('a day ends at midnight UTC, a week with Sunday', () => {
  assert.equal(periodOf('day', SUN), 'day:2026-12-27');
  assert.equal(periodOf('week', SUN), 'week:2026-12-21');
  assert.equal(periodOf('week', SUN + 12 * HOUR), 'week:2026-12-28');
  assert.equal(periodOf('week', SUN + 12 * HOUR - 1), 'week:2026-12-21');
  assert.equal(leftOf('day', SUN), 12 * HOUR);
  assert.equal(leftOf('week', SUN + 12 * HOUR), 7 * 24 * HOUR);
  assert.equal(leftOf('all', SUN), 0);
  assert.deepEqual([leftText(76 * HOUR), leftText(5.2 * HOUR), leftText(20)], ['3d 4h', '5h 12m', '1m']);
  assert.ok(isBoard('week') && !isBoard('year') && !isBoard(undefined));
});

test('ranked by kills, then fewer deaths, the better streak, who got there first', () => {
  const d = db();
  d.record([kill('b', 'x', SUN), kill('a', 'x', SUN + 1), kill('a', 'y', SUN + 2), kill('c', 'x', SUN + 3), kill('y', 'c', SUN + 4)]);
  const b = d.read('day', 'c', SUN + 5);
  assert.deepEqual(b.top, [
    [1, 'Name a', 2, 0, 2],
    [2, 'Name b', 1, 0, 1],
    [3, 'Name c', 1, 1, 1],
    [4, 'Name y', 1, 1, 1],
  ]);
  assert.deepEqual(b.you, [3, 'Name c', 1, 1, 1]);
  assert.equal(d.read('day', 'x', SUN).you, null, 'nobody is on it without a kill');
});

test('your own place, however far down, is the one the whole order gives', () => {
  const d = db();
  const all: BoardEvent[] = [];
  for (let i = 0; i < 30; i++) for (let k = 0; k <= i % 7; k++) all.push(kill(`p${i}`, `v${k}`, SUN + i * 10 + k));
  d.record(all);
  const order = d.exec('SELECT key FROM tally WHERE period = ? AND kills > 0 ORDER BY kills DESC, deaths, best DESC, at, key', periodOf('day', SUN)).map((r) => r.key);
  assert.equal(order.length, 30);
  order.forEach((k, i) => assert.equal(d.read('day', String(k), SUN).you![0], i + 1));
  assert.equal(d.read('day', 'p0', SUN).top.length, BOARD_TOP);
});

test('the same player only counts so often a day, but dies every time', () => {
  const d = db();
  d.record(Array.from({ length: SAME_MAX + 4 }, () => kill('a', 'pal')));
  assert.deepEqual(d.read('all', 'a', SUN).you, [1, 'Name a', SAME_MAX, 0, SAME_MAX]);
  d.record([kill('a', 'other'), kill('pal', 'z')]);
  assert.equal(d.read('all', 'a', SUN).you![2], SAME_MAX + 1);
  assert.equal(d.read('all', 'pal', SUN).you![3], SAME_MAX + 4);
  d.record([kill('a', 'pal', SUN + 24 * HOUR)]);
  assert.equal(d.read('all', 'a', SUN).you![2], SAME_MAX + 2, 'a new day');
});

test('a streak ends with a death or leaving, the best one stays', () => {
  const d = db();
  d.record([kill('a', 'x'), kill('a', 'y'), kill('a', 'z'), kill('x', 'a'), kill('a', 'x')]);
  assert.equal(d.read('day', 'a', SUN).you![4], 3);
  d.record([kill('a', 'y'), { t: 'end', key: 'a' }, kill('a', 'z'), kill('a', 'w')]);
  assert.equal(d.read('day', 'a', SUN).you![4], 3, 'two and two, not four');
});

test('a new day and week start empty, all time carries on, and what is over is cleared away', () => {
  const d = db();
  d.record([kill('a', 'x')]);
  const mon = SUN + 13 * HOUR;
  assert.equal(d.read('day', 'a', mon).top.length, 0);
  assert.equal(d.read('week', 'a', mon).top.length, 0);
  assert.equal(d.read('all', 'a', mon).top.length, 1);
  // (a kill from just before midnight, told just after)
  d.record([kill('b', 'x', mon), kill('a', 'y', SUN + 12 * HOUR - 1)]);
  assert.equal(d.read('day', 'a', SUN).you![2], 2);
  d.record([kill('b', 'x', mon + 9 * 24 * HOUR)]);
  assert.deepEqual(d.exec('SELECT DISTINCT period FROM tally ORDER BY period').map((r) => r.period), ['all', 'day:2027-01-06', 'week:2027-01-04']);
  assert.equal(d.exec('SELECT * FROM pair').length, 1);
});

test('a new name shows on every board', () => {
  const d = db();
  d.record([kill('a', 'x'), { t: 'name', who: { key: 'a', name: 'Fresh' } }]);
  assert.equal(d.read('week', 'a', SUN).top[0][1], 'Fresh');
});

test('killed by your own grenade: a death and the end of a streak, nobody’s kill', () => {
  const d = db();
  d.record([kill('a', 'x'), kill('a', 'a'), kill('a', 'y')]);
  assert.deepEqual(d.read('day', 'a', SUN).you, [1, 'Name a', 2, 1, 1]);
});
