/*
 * Golf's records (docs/golf-game-plan.md Phase 5's last piece): DOM-free (on `DOM_FREE`), tested in
 * tests/golfrecords.test.ts. The board the clubhouse's menu shows (golfgame.ts), read from the save's golf (tycoon.ts
 * `GolfSave`): its bests and its log (`GolfLogEntry`, written by golfscore.ts `logGolf()`), plain data the game server's
 * boards can take later (multiplayer is off on degenemporium.com).
 *
 * - **Rounds**: the best front nine, back nine and eighteen against their par, and the latest rounds and holes.
 * - **Holes**: each hole's par and its fewest strokes, against par.
 * - **Challenges**: Closest to the pin's best today and ever, Long drive's and Putting's bests, the latest results.
 */
import { HOLES } from './golf';
import type { GolfLogEntry, GolfSave } from './tycoon';

/** A distance in tiles as metres (a tile is about 1.8 m) */
export const metresOf = (tiles: number) => `${Math.round(tiles * 1.8)} m`;
/** Near the pin, a tenth of a metre counts: under 10 m to one place */
export const nearOf = (tiles: number) => (tiles * 1.8 < 10 ? `${(tiles * 1.8).toFixed(1)} m` : metresOf(tiles));
/** A score against par as a short mark: E, +2, −1 */
export const parMark = (toPar: number) => (toPar === 0 ? 'E' : toPar > 0 ? `+${toPar}` : `−${-toPar}`);
/** The nines' and the eighteen's pars */
export const PARS = {
  front: HOLES.slice(0, 9).reduce((a, h) => a + h.par, 0),
  back: HOLES.slice(9, 18).reduce((a, h) => a + h.par, 0),
  full: HOLES.reduce((a, h) => a + h.par, 0),
};

export interface BoardRow {
  label: string;
  value: string;
  /** A note beside it (against par, a day) */
  note?: string;
}
export interface GolfBoard {
  rounds: { bests: BoardRow[]; recent: BoardRow[] };
  holes: { n: number; name: string; par: number; best: number; mark: string }[];
  challenges: { bests: BoardRow[]; recent: BoardRow[] };
}
/** How many of the latest entries each tab lists */
export const RECENT = 8;

const KIND_NAMES: Record<GolfLogEntry['kind'], string> = { hole: 'Hole', front: 'Front nine', back: 'Back nine', full: 'All eighteen', round: 'A round', closest: 'Closest to pin', drive: 'Long drive', putts: 'Putting' };
/** A day key (YYYY-MM-DD) as a short date: 2 Dec */
export function shortDay(day: string): string {
  const [, m, d] = day.split('-').map(Number);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return m >= 1 && m <= 12 && d ? `${d} ${months[m - 1]}` : day;
}
/** A log entry's line: what it was, its score, its day */
export function logRow(e: GolfLogEntry, today: string): BoardRow {
  const when = e.day === today ? 'Today' : shortDay(e.day);
  if (e.kind === 'closest') return { label: `${KIND_NAMES.closest}${e.hole >= 0 ? ` · hole ${HOLES[e.hole].n}` : ''}`, value: e.score === 0 ? 'In the cup' : nearOf(e.score), note: when };
  if (e.kind === 'drive') return { label: KIND_NAMES.drive, value: metresOf(e.score), note: when };
  if (e.kind === 'putts') return { label: KIND_NAMES.putts, value: `${e.score} of 5`, note: when };
  const label = e.kind === 'hole' && e.hole >= 0 ? `Hole ${HOLES[e.hole].n}` : KIND_NAMES[e.kind];
  return { label, value: `${e.score} (${parMark(e.score - e.par)})`, note: when };
}

/** The board from the save's golf, `today` the day key */
export function golfBoard(g: GolfSave, today: string): GolfBoard {
  const best = (strokes: number, par: number): BoardRow['value'] => (strokes > 0 ? `${strokes} (${parMark(strokes - par)})` : '—');
  const newest = (kinds: GolfLogEntry['kind'][]) =>
    g.log
      .filter((e) => kinds.includes(e.kind))
      .slice(-RECENT)
      .reverse()
      .map((e) => logRow(e, today));
  const m = g.modes;
  return {
    rounds: {
      bests: [
        { label: 'Front nine', value: best(g.front, PARS.front), note: `par ${PARS.front}` },
        { label: 'Back nine', value: best(g.back, PARS.back), note: `par ${PARS.back}` },
        { label: 'All eighteen', value: best(g.full, PARS.full), note: `par ${PARS.full}` },
      ],
      recent: newest(['hole', 'front', 'back', 'full', 'round']),
    },
    holes: HOLES.map((h, i) => ({ n: h.n, name: h.name, par: h.par, best: g.holes[i] ?? 0, mark: g.holes[i] ? parMark(g.holes[i] - h.par) : '' })),
    challenges: {
      bests: [
        { label: 'Closest today', value: m.day === today && m.closest >= 0 ? (m.closest === 0 ? 'In the cup' : nearOf(m.closest)) : '—' },
        { label: 'Closest ever', value: m.closestBest >= 0 ? (m.closestBest === 0 ? 'In the cup' : nearOf(m.closestBest)) : '—' },
        { label: 'Long drive', value: m.drive > 0 ? metresOf(m.drive) : '—' },
        { label: 'Putting', value: m.putts >= 0 ? `${m.putts} of 5` : '—' },
      ],
      recent: newest(['closest', 'drive', 'putts']),
    },
  };
}
