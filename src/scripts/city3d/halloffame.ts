/*
 * The Emporium's daily challenge board and its hall of fame (docs/emporium-plan.md Phase 7, the owner's calls,
 * 2026-12-02): where they stand and what they show, DOM-free (on `DOM_FREE`), tested in tests/halloffame.test.ts;
 * drawn by hallfame3d.ts in the inside's chunk, the walls they make in complexinside.ts.
 *
 * - **The daily board**: just inside the grand hall's front, east of its east door, turned to whoever walks in: today's
 *   game (arcade.ts `dailyFor()`) lit in its colours, the target as a bar filled by your best at it today, a tick when
 *   it's beaten. No numbers.
 * - **The hall of fame**: the main tower's floors 14 and 15 (their own zone, the stairs between them). On 14 a board a
 *   game round the glass: you against the made-up rivals (arcade.ts `RIVALS`), ranked, each a bar; no numbers. On 15
 *   a glass case a game round the glass too (`aroundTheGlass()`, by count since Phase 10), a star in it bronze, silver or gold as your best passes its tiers
 *   (arcade.ts `tierOf()`), its name on the plinth.
 *
 * Positions on the tower's floors are on its plate (x, z out from its middle, turned with the floor: complexplan.ts
 * `toWorld()`).
 */
import { ALL_GAMES, RIVALS, TIERS, dailyFor, tierOf, type ArcadeId } from './arcade';
import { MX } from './arcadehall';
import { MAIN_PODIUM } from './complex';
import type { ArcadeSave } from './tycoon';

/** The hall of fame's floors on the main tower (0-based: floors 14 and 15) */
export const FAME_FLOORS = { boards: 13, cases: 14 } as const;

/**
 * A game's place round one of the hall's floors (since Phase 10, laid out by count, so every game has its own):
 * spread along the glass's four sides in `ALL_GAMES`' order, north, east, south then west, each side's share evenly
 * along it, facing in (`ry` turns a thing facing +z)
 */
export function aroundTheGlass(n: number, out: number, along: number): { lx: number; lz: number; ry: number }[] {
  const per = [0, 1, 2, 3].map((side) => Math.floor(n / 4) + (side < n % 4 ? 1 : 0));
  const res: { lx: number; lz: number; ry: number }[] = [];
  per.forEach((k, side) => {
    for (let j = 0; j < k; j++) {
      const t = -along + ((j + 0.5) * 2 * along) / k;
      if (side === 0) res.push({ lx: t, lz: out, ry: Math.PI });
      else if (side === 1) res.push({ lx: out, lz: -t, ry: -Math.PI / 2 });
      else if (side === 2) res.push({ lx: -t, lz: -out, ry: 0 });
      else res.push({ lx: -out, lz: t, ry: Math.PI / 2 });
    }
  });
  return res;
}
/** How many a side of the hall takes at most */
const perSide = Math.ceil(ALL_GAMES.length / 4);
/** How far along each side from its middle the things spread (clear of the corners) */
const ALONG = 5.0;
/** A board: `w` across (narrower as the games grow, to fit a side's share), `h` high, its foot `y0` over the floor, on two legs, `d` deep */
export const FAME_BOARD = { w: Math.min(1.6, (2 * ALONG) / perSide - 0.3), h: 1.0, y0: 0.32, d: 0.06 } as const;
/** The boards round floor 14's glass, facing in, a game each, in `ALL_GAMES`' order */
export const FAME_BOARDS: { id: ArcadeId; lx: number; lz: number; ry: number }[] = aroundTheGlass(ALL_GAMES.length, 5.75, ALONG).map((p, i) => ({ id: ALL_GAMES[i].id, ...p }));

/** A trophy case: its plinth `p` square and `ph` high, its glass `g` square and `gh` high over it */
export const FAME_CASE = { p: 0.5, ph: 0.5, g: 0.44, gh: 0.46 } as const;
/** The cases round floor 15, a ring inside the boards' line under them, facing in (their name plate and star toward the room) */
export const FAME_CASES: { id: ArcadeId; lx: number; lz: number; ry: number }[] = aroundTheGlass(ALL_GAMES.length, 4.85, 4.4).map((p, i) => ({ id: ALL_GAMES[i].id, ...p }));

/** The daily board just inside the grand front, east of its east door (clear of its way in), turned south-west to whoever comes in */
export const DAILY_BOARD = { x: MX + 4.6, z: MAIN_PODIUM[3] - 1.0, w: 1.0, h: 0.62, y0: 0.45, d: 0.06, ry: -Math.PI / 5 } as const;

type Rect = [number, number, number, number];
/** The boards' and cases' feet on their floors (on the plate, `[x0, z0, x1, z1]`), for the walls */
export function fameFeet(): { floor: number; b: Rect }[] {
  const out: { floor: number; b: Rect }[] = [];
  for (const s of FAME_BOARDS) {
    const side = Math.abs(Math.sin(s.ry)) > 0.5;
    const [hx, hz] = side ? [0.1, FAME_BOARD.w / 2] : [FAME_BOARD.w / 2, 0.1];
    out.push({ floor: FAME_FLOORS.boards, b: [s.lx - hx, s.lz - hz, s.lx + hx, s.lz + hz] });
  }
  const h = FAME_CASE.p / 2 + 0.02;
  for (const c of FAME_CASES) out.push({ floor: FAME_FLOORS.cases, b: [c.lx - h, c.lz - h, c.lx + h, c.lz + h] });
  return out;
}
/** The daily board's foot in the grand hall (world) */
export function dailyFoot(): Rect {
  // (round its turned foot, `w` by its legs' depth)
  const [c, s] = [Math.abs(Math.cos(DAILY_BOARD.ry)), Math.abs(Math.sin(DAILY_BOARD.ry))];
  const [hw, hd] = [DAILY_BOARD.w / 2, 0.08];
  const [ex, ez] = [hw * c + hd * s, hw * s + hd * c];
  return [DAILY_BOARD.x - ex, DAILY_BOARD.z - ez, DAILY_BOARD.x + ex, DAILY_BOARD.z + ez];
}

/** How many plushies of different kinds he's won (the claw's measure on the hall of fame) */
export const plushieKinds = (a: ArcadeSave) => a.plushies.filter((n) => n > 0).length;
/** Your measure at a game on the hall of fame: your best (the claw's, the kinds of plushie won) */
export const yoursAt = (a: ArcadeSave, id: ArcadeId) => (id === 'claw' ? plushieKinds(a) : a.best[id] ?? 0);

/**
 * A game's board: the rivals (each a fixed score from the game's tiers down: the best of them over gold, so the top
 * takes some beating) and you among them, best first, `rows` of them; each a bar, its share of the board's top.
 * Nothing written but the names.
 */
export function fameTable(id: ArcadeId, yours: number, rows = 7): { name: string; bar: number; you: boolean }[] {
  const gold = id === 'claw' ? 8 : TIERS[id][2];
  const round = gold < 100 ? 1 : 10;
  const list = RIVALS.slice(0, 9).map((name, i) => ({ name, score: Math.max(round === 1 ? 1 : round, Math.round((gold * (1.08 - i * 0.11)) / round) * round), you: false }));
  if (id === 'claw') list.forEach((r, i) => (r.score = Math.max(1, 8 - i)));
  list.push({ name: 'YOU', score: Math.max(0, yours), you: true });
  list.sort((p, q) => q.score - p.score || (p.you ? -1 : q.you ? 1 : 0));
  // (your row always shows: if you're under the cut, in the last place shown)
  let shown = list.slice(0, rows);
  if (!shown.some((r) => r.you)) shown = [...shown.slice(0, rows - 1), list.find((r) => r.you)!];
  const top = Math.max(1, list[0].score);
  return shown.map((r) => ({ name: r.name, bar: Math.max(0, Math.min(1, r.score / top)), you: r.you }));
}
/** A game's star on its case: 0 none, 1 bronze, 2 silver, 3 gold */
export const starOf = (a: ArcadeSave, id: ArcadeId) => tierOf(id, a.best[id] ?? 0, plushieKinds(a));
export const STAR_COLOURS = ['', '#c8813a', '#d4dbe6', '#ffc93a'] as const;

/** The daily board: today's game, how far your best today is to its target (0 to 1), and whether it's beaten */
export function dailyBoard(a: ArcadeSave, day: string): { id: ArcadeId; bar: number; done: boolean } {
  const dc = dailyFor(day);
  const today = a.daily.day === day && a.daily.id === dc.id;
  const best = today ? a.daily.best : 0;
  return { id: dc.id, bar: Math.max(0, Math.min(1, best / Math.max(1, dc.target))), done: today && a.daily.done };
}

/** What the boards show, as a key: when it changes they're painted again */
export function fameKey(a: ArcadeSave, day: string): string {
  return [day, a.daily.day, a.daily.best, a.daily.done, ...ALL_GAMES.map((g) => yoursAt(a, g.id))].join('|');
}
