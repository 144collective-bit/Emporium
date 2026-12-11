/*
 * The west tower's pool hall and darts lounge, drawn (docs/emporium-plan.md Phase 8; where everything stands is
 * poolhall.ts, the rules arcade-pool.ts and arcade-darts.ts). Built into the inside's batch (complexinside3d.ts), in its
 * chunk: the tables (a dark wood frame, the cloth, its cushions and six pockets, a long lamp over each), the darts
 * lounge's backboards with a board each and the oche's line. The balls are one instanced mesh for every table (a rack
 * at rest on each; the one played follows the game, rolling), the stripes' white bands another; the cue, the aim's
 * guide and the darts move only while a game's on (`showPool()`, `showDarts()`, run by arcade-ui.ts). No numbers on
 * the balls or round the board. Nothing moves between games.
 */
import * as THREE from 'three';
import { Batch, PAL, lit, toon } from './kit';
import { BOARD, DART_LANES, OCHE, POOL_TABLE, POOL_TABLES, TABLE_HALF, TABLE_K, TABLE_SPOTS, WEST, boardPoint, dartsView, floorTurn, floorY, poolView, standAt, tablePoint, type DartLane, type PoolTable } from './poolhall';
import { boardFace, cueCam, cueStanceAt, dartStanceAt, tablePieces, type BoardAt, type DartsState, type PoolState, type TableAt, type TablePieces } from './tablegame3d';
import type { CueStance, TableRect } from './cuestance';

export { BALL } from './tablegame3d';

/** The cloth's top over the floor (the bed's box's top) */
const CLOTH = POOL_TABLE.h - 0.015;

/** The moving pieces (tablegame3d.ts), once the hall's built */
let built: TablePieces | null = null;
/** A table, a board, as the pieces read them */
const tableAt = (t: PoolTable): TableAt => ({ game: t.game, k: TABLE_K, turn: floorTurn(t.floor), cloth: CLOTH, rail: TABLE_HALF, point: (x, z, h) => tablePoint(t, x, z, h) });
const boardAt = (l: DartLane): BoardAt => ({ into: floorTurn(l.floor), oche: OCHE, point: (x, y, out) => boardPoint(l, x, y, out) });

/** Builds the hall into `b` (fixed) and its moving pieces into `g` */
export function poolHall(b: Batch, g: THREE.Group, low: boolean, steel: THREE.Material, light: (c: string) => THREE.Material) {
  if (built) return;
  const wood = toon('#3a2418');
  const cloth = toon('#1f6b4a');
  const cushion = toon('#1a5a3e');
  const pocket = toon('#0a0a0d');
  const shade = toon('#14121c');
  /** A piece built on floor `i`'s plate at lx, y, lz (y over the floor), turned `ry` on it */
  const put = (geo: THREE.BufferGeometry, i: number, lx: number, y: number, lz: number, ry = 0) =>
    geo.rotateY(ry).translate(lx, floorY(i) + y, lz).rotateY(floorTurn(i)).translate(WEST.cx, 0, WEST.cz);
  const [bx, bz] = POOL_TABLE.bed;
  const [hx, hz] = TABLE_HALF;
  const H = POOL_TABLE.h;

  /* ----- The tables ----- */
  for (const t of POOL_TABLES) {
    const i = t.floor;
    // (the body under the bed, the bed's cloth, the rails round it with their cushions, four legs, six pockets)
    b.add(put(new THREE.BoxGeometry(hx * 2 - 0.06, 0.16, hz * 2 - 0.06), i, t.lx, H - 0.2, t.lz), wood);
    b.add(put(new THREE.BoxGeometry(bx, 0.03, bz), i, t.lx, H - 0.03, t.lz), cloth);
    for (const s of [-1, 1]) {
      b.add(put(new THREE.BoxGeometry(hx * 2, 0.07, POOL_TABLE.rail), i, t.lx, H - 0.045, t.lz + s * (bz / 2 + POOL_TABLE.rail / 2)), wood);
      b.add(put(new THREE.BoxGeometry(POOL_TABLE.rail, 0.07, bz), i, t.lx + s * (bx / 2 + POOL_TABLE.rail / 2), H - 0.045, t.lz), wood);
      b.add(put(new THREE.BoxGeometry(bx - 0.1, 0.03, 0.025), i, t.lx, H - 0.005, t.lz + s * (bz / 2 - 0.0125)), cushion);
      b.add(put(new THREE.BoxGeometry(0.025, 0.03, bz - 0.1), i, t.lx + s * (bx / 2 - 0.0125), H - 0.005, t.lz), cushion);
      for (const s2 of [-1, 1]) b.add(put(new THREE.BoxGeometry(0.09, H - 0.28, 0.09), i, t.lx + s * (hx - 0.12), (H - 0.28) / 2, t.lz + s2 * (hz - 0.1)), wood);
    }
    for (const [px, pz] of [[-1, -1], [0, -1], [1, -1], [-1, 1], [0, 1], [1, 1]]) {
      b.add(put(new THREE.CylinderGeometry(0.038, 0.038, 0.012, low ? 8 : 14), i, t.lx + px * (bx / 2 - 0.01), H + 0.002, t.lz + pz * (bz / 2 - 0.01)), pocket);
    }
    // (its lamp: a long dark shade hung over it, lit under, on two rods from the ceiling)
    b.add(put(new THREE.BoxGeometry(bx * 0.8, 0.07, 0.2), i, t.lx, 1.2, t.lz), shade);
    if (!low) b.add(put(new THREE.BoxGeometry(bx * 0.76, 0.012, 0.03), i, t.lx, 1.19, t.lz), light(PAL.warm));
    for (const s of [-1, 1]) b.add(put(new THREE.BoxGeometry(0.015, 0.3, 0.015), i, t.lx + s * bx * 0.3, 1.39, t.lz), steel);
  }

  /* ----- The darts lounge: a backboard a board, the board on it, the oche's line ----- */
  // (a board's rings and segments, its number ring left plain: no numbers)
  const face = boardFace();
  const faceMat = lit(new THREE.MeshBasicMaterial({ map: face }), 0.92, 1.05);
  for (const l of DART_LANES) {
    const i = l.floor;
    const k = BOARD.back;
    b.add(put(new THREE.BoxGeometry(k.w, k.h, k.d), i, l.lx, k.y0 + k.h / 2, l.lz + k.d / 2 + 0.01), shade);
    // (the board: its face 5 mm off the backboard, a rim round it)
    b.add(put(new THREE.CylinderGeometry(BOARD.r, BOARD.r, 0.03, low ? 20 : 32).rotateX(Math.PI / 2), i, l.lx, BOARD.y, l.lz - 0.005), toon('#1a1a1e'));
    b.add(put(new THREE.CircleGeometry(BOARD.r, low ? 20 : 40), i, l.lx, BOARD.y, l.lz - 0.025, Math.PI), faceMat);
    if (!low) b.add(put(new THREE.BoxGeometry(k.w + 0.04, 0.025, 0.03), i, l.lx, k.y0 + k.h + 0.02, l.lz), light(l.game === 'darts' ? PAL.pink : '#7cf4a0'));
    // (the oche: a line on the floor, a hair over it)
    b.add(put(new THREE.BoxGeometry(0.6, 0.01, 0.04), i, l.lx, 0.006, l.lz - OCHE), light(PAL.cyan));
  }

  /* ----- The moving pieces: the balls (every table's), the cue and its guide, the darts and the sight ----- */
  built = tablePieces(g, { tables: POOL_TABLES.length, k: TABLE_K, low, steel, light });
  POOL_TABLES.forEach((t, k) => built!.rack(k, tableAt(t), null));
}

const spotIs = <K extends 'pool' | 'darts'>(spot: number, kind: K) => {
  const s = TABLE_SPOTS[spot];
  return s && s.kind === kind ? (s as Extract<(typeof TABLE_SPOTS)[number], { kind: K }>) : null;
};
let lastPool = -1;
/** Pool's game shown at its table (`spot`: poolhall.ts `TABLE_SPOTS`); null puts its rack back at rest */
export function showPool(s: unknown, spot: number) {
  if (!built) return;
  const t = spotIs(spot, 'pool');
  const k = t ? POOL_TABLES.findIndex((p) => p.floor === t.floor && p.lz === t.lz) : lastPool;
  if (k < 0) return;
  const st = s as PoolState | null;
  lastPool = st ? k : -1;
  const at = tableAt(POOL_TABLES[k]);
  built.pool(k, at, st, false, cueStanceAt(at, st));
}
/** The camera at the table: your shot down the cue (his eye in first person, back over him bent over it in third:
 * tablegame3d.ts `cueCam()`, his stance with it), else behind the cue ball on the house's turn, or from over its side */
export function poolCam(s: unknown, spot: number, first = false): { eye: V3; at: V3; cue?: CueStance; table?: TableRect } | null {
  const t = spotIs(spot, 'pool');
  if (!t) return null;
  const st = s as PoolState | null;
  const yours = cueCam(tableAt(t), st, first);
  if (yours) return yours;
  const cueBall = st?.balls.find((b2) => b2.n === 0 && b2.on);
  const lining = !!st && !!cueBall && (st.phase === 'aim' || st.phase === 'charge' || st.phase === 'house');
  return poolView(t, lining && cueBall ? { x: cueBall.x, z: cueBall.z, aim: st!.aim } : null);
}
type V3 = { x: number; y: number; z: number };

/** First person at the oche (the arcade's last view asked): your darts thrown from his hand (docs/table-fp-plan.md
 * Phase 3) */
let dartsFp = false;
/** His stance at a lane's oche in first person (dartstance.ts) */
const dartsStance = (l: DartLane, s: unknown) => {
  const at = standAt(l);
  return dartStanceAt(boardAt(l), { x: at.x, y: at.y, z: at.z }, s as DartsState | null);
};
/** Darts' game shown at its board: the darts in it, one in the air, your sight; null clears it */
export function showDarts(s: unknown, spot: number) {
  const l = spotIs(spot, 'darts') as DartLane | null;
  built?.board(l ? boardAt(l) : null, s as DartsState | null, l && dartsFp ? dartsStance(l, s) : null);
}
/** The camera at the oche: over his shoulder on the board; in first person (`first`) from his eyes, his stance with it
 * (`dart`) */
export function dartsCam(s: unknown, spot: number, first = false) {
  dartsFp = first;
  const l = spotIs(spot, 'darts') as DartLane | null;
  if (!l) return null;
  const st = first ? dartsStance(l, s) : null;
  return st ? { eye: st.eye, at: st.at, dart: st } : dartsView(l);
}
/** Where he stands at a spot (re-exported for the smoke test's checks) */
export const standOf = (spot: number) => (TABLE_SPOTS[spot] ? standAt(TABLE_SPOTS[spot]) : null);
export type { PoolTable };
