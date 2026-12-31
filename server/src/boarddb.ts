/*
 * The leaderboards' counting (src/scripts/net/boards.ts has what they are), in
 * SQL over whatever runs it: the Boards object's storage, or Node's own SQLite
 * in tests/boards.test.ts. Players are known by their profile's key, which
 * never leaves the server.
 */
import { BOARDS, BOARD_TOP, SAME_MAX, leftOf, periodOf, type Board, type BoardId, type BoardRow } from '../../src/scripts/net/boards';

export interface Who {
  key: string;
  name: string;
}
/** What a city tells the boards, in order. `end`: they left, so their streak's over; `name`: they took a new one */
export type BoardEvent = { t: 'kill'; at: number; by: Who; to: Who } | { t: 'end'; key: string } | { t: 'name'; who: Who };

export type Exec = (sql: string, ...args: (string | number)[]) => Record<string, unknown>[];

export function createBoardDb(exec: Exec) {
  exec('CREATE TABLE IF NOT EXISTS tally (period TEXT, key TEXT, name TEXT, kills INTEGER, deaths INTEGER, best INTEGER, at INTEGER, PRIMARY KEY (period, key))');
  exec('CREATE INDEX IF NOT EXISTS ranked ON tally (period, kills DESC, deaths, best DESC, at)');
  exec('CREATE TABLE IF NOT EXISTS pair (day TEXT, by_key TEXT, to_key TEXT, n INTEGER, PRIMARY KEY (day, by_key, to_key))');
  exec('CREATE TABLE IF NOT EXISTS run (key TEXT PRIMARY KEY, n INTEGER)');
  let pruned = '';

  /** Days and weeks that are over go, the last of each kept for kills still on their way */
  function prune(at: number) {
    const day = periodOf('day', at);
    if (day === pruned) return;
    pruned = day;
    const before = at - 86_400_000;
    exec('DELETE FROM pair WHERE day < ?', periodOf('day', before));
    exec("DELETE FROM tally WHERE (period LIKE 'day:%' AND period < ?) OR (period LIKE 'week:%' AND period < ?)", periodOf('day', before), periodOf('week', before));
  }
  function add(at: number, w: Who, kills: number, deaths: number, best: number) {
    for (const b of BOARDS)
      exec(
        // (`at`: when they got to this many kills, so of two level the first there is ahead)
        `INSERT INTO tally VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (period, key) DO UPDATE SET name = excluded.name, kills = kills + excluded.kills,
          deaths = deaths + excluded.deaths, best = MAX(best, excluded.best), at = CASE WHEN excluded.kills > 0 THEN excluded.at ELSE at END`,
        periodOf(b, at),
        w.key,
        w.name,
        kills,
        deaths,
        best,
        at,
      );
  }
  function kill(at: number, by: Who, to: Who) {
    prune(at);
    // (their own grenade: a death, and nobody's kill)
    if (by.key !== to.key) credit(at, by, to);
    // (a death's a death, whoever's doing it)
    add(at, to, 0, 1, 0);
    exec('DELETE FROM run WHERE key = ?', to.key);
  }
  function credit(at: number, by: Who, to: Who) {
    const day = periodOf('day', at);
    exec('INSERT INTO pair VALUES (?, ?, ?, 1) ON CONFLICT (day, by_key, to_key) DO UPDATE SET n = n + 1', day, by.key, to.key);
    const n = Number(exec('SELECT n FROM pair WHERE day = ? AND by_key = ? AND to_key = ?', day, by.key, to.key)[0].n);
    if (n <= SAME_MAX) {
      exec('INSERT INTO run VALUES (?, 1) ON CONFLICT (key) DO UPDATE SET n = n + 1', by.key);
      add(at, by, 1, 0, Number(exec('SELECT n FROM run WHERE key = ?', by.key)[0].n));
    }
  }
  const row = (r: Record<string, unknown>, place: number): BoardRow => [place, String(r.name), Number(r.kills), Number(r.deaths), Number(r.best)];

  return {
    record(events: readonly BoardEvent[]) {
      for (const e of events) {
        if (e.t === 'kill') kill(e.at, e.by, e.to);
        else if (e.t === 'end') exec('DELETE FROM run WHERE key = ?', e.key);
        else exec('UPDATE tally SET name = ? WHERE key = ?', e.who.name, e.who.key);
      }
    },
    /** A board as player `key` sees it: the top places, and their own wherever it is (nobody's on it without a kill) */
    read(b: BoardId, key: string, at: number): Board {
      const p = periodOf(b, at);
      const top = exec('SELECT * FROM tally WHERE period = ? AND kills > 0 ORDER BY kills DESC, deaths, best DESC, at, key LIMIT ?', p, BOARD_TOP).map((r, i) => row(r, i + 1));
      const me = exec('SELECT * FROM tally WHERE period = ? AND key = ? AND kills > 0', p, key)[0];
      let you: BoardRow | null = null;
      if (me) {
        const [k, d, s, t] = [me.kills, me.deaths, me.best, me.at].map(Number);
        const ahead = exec('SELECT COUNT(*) AS n FROM tally WHERE period = ? AND (kills > ? OR (kills = ? AND (deaths, -best, at, key) < (?, ?, ?, ?)))', p, k, k, d, -s, t, key)[0];
        you = row(me, Number(ahead.n) + 1);
      }
      return { b, top, you, left: leftOf(b, at) };
    },
  };
}
