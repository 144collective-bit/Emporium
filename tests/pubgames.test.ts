// The Brook & Lantern's pool and darts played (pubgames.ts, pubroom.ts `PUB_GAMES`, `PUB_PLAY`; docs/pub-games-plan.md,
// the owner's calls, 2026-12-05): the rules' table on the pub's felt and its board on the pub's, turned as the pieces
// draw them; where he stands to play each, facing it, clear of the furniture; the cameras in the room under its
// ceiling; the regulars named for the house; the board's face the Emporium's share.
import '../src/scripts/city3d/golfbake';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PUB_BOARD, PUB_CLOTH, PUB_INTO, PUB_OCHE, PUB_PIECES, PUB_RIVAL, PUB_STANDS, PUB_TABLE_K, PUB_TURN, pubBoardPoint, pubDartsView, pubPoolView, pubStand, pubTablePoint, rivalLine, type PubGame } from '../src/scripts/city3d/pubgames';
import { PUB_FLOOR, PUB_GAMES, ROOM, inPub, pubLocal, pubWorld } from '../src/scripts/city3d/pubroom';
import { DARTS, POOL } from '../src/scripts/city3d/pubfurniture';
import { PUB_ROOM_SOLIDS } from '../src/scripts/city3d/pubdress';
import { BOARD, BOARD_R } from '../src/scripts/city3d/poolhall';
import { RING_SHARE } from '../src/scripts/city3d/tablegame3d';
import { TABLE_GAMES } from '../src/scripts/city3d/arcade';

type Pt = [number, number];
const GAMES: PubGame[] = ['pool8', 'pool9', 'darts', 'clock'];
const near = (a: number, b: number, e = 1e-9) => Math.abs(a - b) < e;
/** Degen's radius on foot (walk.ts `RADIUS`) */
const R = 0.17;
const hits = (p: Pt, r = R) => PUB_ROOM_SOLIDS.some((b) => p[0] > b[0] - r && p[0] < b[2] + r && p[1] > b[1] - r && p[1] < b[3] + r);

test("the rules' table lies on the pub's felt, inside its cushions, turned as the pieces turn it", () => {
  // (its corners just inside the rails, at the cloth's height)
  for (const [x, z] of [[-1, -0.5], [1, -0.5], [-1, 0.5], [1, 0.5]]) {
    const p = pubTablePoint(x, z);
    const [u, v] = pubLocal(p.x, p.z);
    assert.ok(Math.abs(u - POOL.at[0]) <= POOL.along / 2 - 0.06 + 1e-9 && Math.abs(v - POOL.at[1]) <= POOL.across / 2 - 0.05, `${x}, ${z}`);
    assert.ok(near(p.y, PUB_FLOOR + PUB_CLOTH));
  }
  // (2 by 1, the felt's own shape: its across fits as its along does)
  assert.ok(near(PUB_TABLE_K, POOL.along / 2 - 0.06) && PUB_TABLE_K / 2 <= POOL.across / 2 - 0.05);
  // (the rules' +x is three's +x turned by PUB_TURN; its +z the same turn's +z)
  const o = pubTablePoint(0, 0);
  const ax = pubTablePoint(1, 0);
  const az = pubTablePoint(0, 1);
  assert.ok(near((ax.x - o.x) / PUB_TABLE_K, Math.cos(PUB_TURN), 1e-6) && near((ax.z - o.z) / PUB_TABLE_K, -Math.sin(PUB_TURN), 1e-6));
  assert.ok(near((az.x - o.x) / PUB_TABLE_K, Math.sin(PUB_TURN), 1e-6) && near((az.z - o.z) / PUB_TABLE_K, Math.cos(PUB_TURN), 1e-6));
  assert.ok(PUB_PIECES > 0.5 && PUB_PIECES < 0.8);
});

test("the rules' board is on the pub's, its right to his right at the oche, a dart's +z into it", () => {
  // (the board's face off the wall, in front of the cabinet's back; the rules' 1 inside the drawn board)
  assert.ok(PUB_BOARD.face < ROOM.x1 - 0.04 && PUB_BOARD.face > ROOM.x1 - 0.08);
  assert.ok(near(PUB_BOARD.r / DARTS.r, RING_SHARE));
  assert.ok(near(RING_SHARE, BOARD_R / BOARD.r));
  assert.ok(PUB_OCHE > 1 && PUB_OCHE < 1.3);
  const c = pubBoardPoint(0, 0);
  assert.ok(near(c.y, PUB_FLOOR + DARTS.y));
  const st = pubStand('darts');
  // (he faces it: walk.ts's yaw 0 faces −z)
  const [fx, fz] = [-Math.sin(st.yaw), -Math.cos(st.yaw)];
  const [dx, dz] = [c.x - st.x, c.z - st.z];
  const d = Math.hypot(dx, dz);
  assert.ok(near(dx / d, fx, 1e-6) && near(dz / d, fz, 1e-6));
  // (a dart's +z turned by PUB_INTO points the way he faces)
  assert.ok(near(Math.sin(PUB_INTO), fx, 1e-6) && near(Math.cos(PUB_INTO), fz, 1e-6));
  // (the rules' +x is to his right: facing f, the right is (−f.z, f.x))
  const r = pubBoardPoint(1, 0);
  const [rx, rz] = [(r.x - c.x) / PUB_BOARD.r, (r.z - c.z) / PUB_BOARD.r];
  assert.ok(near(rx, -fz, 1e-6) && near(rz, fx, 1e-6));
  // (up is up; out is toward him)
  assert.ok(near(pubBoardPoint(0, 1).y - c.y, PUB_BOARD.r));
  const out = pubBoardPoint(0, 0, 0.5);
  assert.ok(Math.hypot(out.x - st.x, out.z - st.z) < d);
});

test('he stands at each game clear of the furniture, in the room, facing it; at its prompt for pool', () => {
  for (const g of GAMES) {
    const s = pubStand(g);
    assert.ok(inPub(s.x, s.z) && !hits([s.x, s.z]), g);
    assert.equal(s.y, PUB_FLOOR);
    const [u, v] = pubLocal(s.x, s.z);
    assert.ok(near(u, PUB_STANDS[g][0], 1e-6) && near(v, PUB_STANDS[g][1], 1e-6));
    // (the pool games' prompts where he stands; the darts' within a metre of the oche)
    const at = PUB_GAMES.find((p) => p.game === g)!.at;
    const gap = Math.hypot(at[0] - u, at[1] - v);
    assert.ok(g.startsWith('pool') ? gap < 1e-9 : gap < 1, `${g} ${gap}`);
  }
  // (8-ball from the table's west end, 9-ball from its east; the darts on the oche's line)
  assert.ok(PUB_STANDS.pool8[0] < POOL.at[0] - POOL.along / 2 && PUB_STANDS.pool9[0] > POOL.at[0] + POOL.along / 2);
  assert.ok(Math.abs(PUB_STANDS.darts[0] - DARTS.oche) < 0.1 && PUB_STANDS.darts[1] === DARTS.v);
  assert.deepEqual(PUB_STANDS.clock, PUB_STANDS.darts);
});

test("the cameras are in the room, under its ceiling, looking at the game", () => {
  const inside = (p: { x: number; y: number; z: number }) => inPub(p.x, p.z) && p.y > PUB_FLOOR + 0.3 && p.y < PUB_FLOOR + ROOM.ceil - 0.15;
  for (const g of ['pool8', 'pool9'] as const) {
    const rest = pubPoolView(g, null);
    assert.ok(inside(rest.eye), g);
    // (from his end of the table)
    const [eu] = pubLocal(rest.eye.x, rest.eye.z);
    assert.ok(Math.sign(eu - POOL.at[0]) === Math.sign(PUB_STANDS[g][0] - POOL.at[0]));
    // (behind the cue ball wherever it is and whichever way it aims)
    for (const [x, z] of [[-0.9, -0.4], [0.9, 0.4], [0, 0]]) for (let a = 0; a < 6.3; a += 0.7) assert.ok(inside(pubPoolView(g, { x, z, aim: a }).eye), `${x} ${z} ${a}`);
  }
  const dv = pubDartsView();
  assert.ok(inside(dv.eye));
  // (behind him, not past the oche)
  assert.ok(pubLocal(dv.eye.x, dv.eye.z)[0] < DARTS.oche - 0.4);
});

test('the regulars play him: named for the house in the lines, Dot at the oche, Benny at the table', () => {
  assert.equal(PUB_RIVAL.darts, 'Dot');
  assert.equal(PUB_RIVAL.pool8, 'Benny');
  assert.equal(rivalLine('darts', 'House wins'), 'Dot wins');
  assert.equal(rivalLine('darts', 'You 301 · House 140 · dart 2'), 'You 301 · Dot 140 · dart 2');
  assert.equal(rivalLine('pool8', "Foul · house's turn"), "Foul · Benny's turn");
  assert.equal(rivalLine('pool9', 'House foul · your shot'), 'Benny foul · your shot');
  assert.equal(rivalLine('pool8', 'Your break'), 'Your break');
  for (const g of GAMES) {
    const card = TABLE_GAMES.find((c) => c.id === g)!;
    assert.ok(!/house/i.test(rivalLine(g, card.line)), card.line);
  }
  assert.equal(rivalLine('darts', TABLE_GAMES.find((c) => c.id === 'darts')!.line), 'Count down from 501 against Dot; finish on a double');
});
