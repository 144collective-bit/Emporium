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
import { Batch, PAL, canvasTex, lit, toon } from './kit';
import { BOARD, BOARD_R, DART_LANES, OCHE, POOL_TABLE, POOL_TABLES, TABLE_HALF, TABLE_K, TABLE_SPOTS, WEST, boardPoint, dartsView, floorTurn, floorY, poolView, standAt, tablePoint, type DartLane, type PoolTable } from './poolhall';

/** The rules' ball's radius (arcade-pool.ts `BALL_R`: tests/poolhall.test.ts holds them equal) */
export const BALL = 0.028;
/** The cloth's top over the floor (the bed's box's top) */
const CLOTH = POOL_TABLE.h - 0.015;
/** The balls' colours, 1 to 8 (9 to 15 the same as stripes) and the cue ball */
const BALL_COLOURS = ['#f4f1e8', '#f5c400', '#1d4fd8', '#d7263d', '#6b2fb3', '#ff7a1a', '#1c8c4e', '#7a1f2b', '#111114'];
const colourOf = (n: number) => (n === 0 ? BALL_COLOURS[0] : n <= 8 ? BALL_COLOURS[n] : BALL_COLOURS[n - 8]);

/** The states the drawing reads (arcade-pool.ts's and arcade-darts.ts's: their names) */
interface PoolState {
  balls: { n: number; x: number; z: number; on: boolean; ax: number; az: number }[];
  aim: number;
  power: number;
  phase: string;
  turn?: string;
}
interface DartsState {
  sight: { x: number; y: number };
  darts: { x: number; y: number; by: string }[];
  flying: { from: string; x: number; y: number; f: number } | null;
  phase: string;
  turn?: string;
}

/** A rack at rest: the 8-ball triangle or the 9-ball diamond at x 0.5, the cue ball at −0.5 */
function restRack(game: 'pool8' | 'pool9'): PoolState['balls'] {
  const d = BALL * 2.02;
  const row = d * Math.cos(Math.PI / 6);
  const out: PoolState['balls'] = [{ n: 0, x: -0.5, z: 0, on: true, ax: 0, az: 0 }];
  if (game === 'pool8') {
    const order = [1, 9, 2, 10, 8, 3, 11, 4, 12, 5, 13, 6, 14, 7, 15];
    let k = 0;
    for (let r = 0; r < 5; r++) for (let c = 0; c <= r; c++) out.push({ n: order[k++], x: 0.5 + r * row, z: (c - r / 2) * d, on: true, ax: k * 1.3, az: k * 0.7 });
  } else {
    const rows = [1, 2, 3, 2, 1];
    const order = [1, 2, 3, 4, 9, 5, 6, 7, 8];
    let k = 0;
    rows.forEach((m, r) => {
      for (let c = 0; c < m; c++) out.push({ n: order[k++], x: 0.5 + r * row, z: (c - (m - 1) / 2) * d, on: true, ax: k * 1.1, az: k * 0.9 });
    });
  }
  return out;
}

interface Built {
  bodies: THREE.InstancedMesh;
  bands: THREE.InstancedMesh;
  cue: THREE.Group;
  guide: THREE.Mesh;
  darts: THREE.InstancedMesh;
  flights: THREE.InstancedMesh;
  sight: THREE.Mesh;
}
let built: Built | null = null;
/** Each table's first instance in the balls' mesh (16 a table) */
const PER = 16;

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
  const face = canvasTex(256, 256, (c) => {
    // (a board's rings and segments, its number ring left plain: no numbers)
    const m = 128;
    const R = 128 * (BOARD_R / BOARD.r);
    c.fillStyle = '#121214';
    c.beginPath();
    c.arc(m, m, 128, 0, Math.PI * 2);
    c.fill();
    const ring = (r0: number, r1: number, a: string, b2: string) => {
      for (let k = 0; k < 20; k++) {
        const a0 = -Math.PI / 2 - Math.PI / 20 + (k * Math.PI) / 10;
        c.fillStyle = k % 2 ? b2 : a;
        c.beginPath();
        c.arc(m, m, r1 * R, a0, a0 + Math.PI / 10);
        c.arc(m, m, r0 * R, a0 + Math.PI / 10, a0, true);
        c.fill();
      }
    };
    ring(0.953, 1, '#d7263d', '#1c8c4e');
    ring(0.629, 0.953, '#111114', '#efe6cf');
    ring(0.582, 0.629, '#d7263d', '#1c8c4e');
    ring(0.0935, 0.582, '#111114', '#efe6cf');
    c.fillStyle = '#1c8c4e';
    c.beginPath();
    c.arc(m, m, 0.0935 * R, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#d7263d';
    c.beginPath();
    c.arc(m, m, 0.0374 * R, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#c9d2e0';
    c.lineWidth = 1.2;
    for (const r of [0.0935, 0.582, 0.629, 0.953, 1]) {
      c.beginPath();
      c.arc(m, m, r * R, 0, Math.PI * 2);
      c.stroke();
    }
  });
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
  const seg = low ? 10 : 14;
  const r = BALL * TABLE_K;
  const make = (geo: THREE.BufferGeometry, n: number, mat: THREE.Material = toon('#ffffff')) => {
    const m = new THREE.InstancedMesh(geo, mat, n);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false;
    g.add(m);
    return m;
  };
  const bodies = make(new THREE.SphereGeometry(r, seg, seg - 4), POOL_TABLES.length * PER);
  const bands = make(new THREE.CylinderGeometry(r * 1.012, r * 1.012, r * 0.9, seg, 1, true), POOL_TABLES.length * PER);
  const cue = new THREE.Group();
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.011, 0.9, 8).rotateZ(-Math.PI / 2).translate(-0.45, 0, 0), toon('#c49a6c'));
  const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.0062, 0.0062, 0.012, 8).rotateZ(Math.PI / 2).translate(0.006, 0, 0), toon('#2f6bd8'));
  cue.add(stick, tip);
  cue.visible = false;
  const guide = new THREE.Mesh(new THREE.BoxGeometry(1, 0.003, 0.004).translate(0.5, 0, 0), light(PAL.cyan));
  guide.visible = false;
  // (a dart: its tip at its middle, pointing +z; its barrel and flights behind)
  const darts = make(new THREE.CylinderGeometry(0.0035, 0.002, 0.11, 6).rotateX(-Math.PI / 2).translate(0, 0, -0.055), 4, steel);
  const flights = make(new THREE.BoxGeometry(0.03, 0.03, 0.002).translate(0, 0, -0.1), 4);
  const sight = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.0022, 4, 20), light('#7cf4a0'));
  sight.visible = false;
  g.add(cue, guide, sight);
  built = { bodies, bands, cue, guide, darts, flights, sight };
  POOL_TABLES.forEach((_, k) => rack(k, null));
  darts.count = flights.count = 0;
}

const m4 = new THREE.Matrix4();
const q = new THREE.Quaternion();
const e = new THREE.Euler();
const v = new THREE.Vector3();
const one = new THREE.Vector3(1, 1, 1);
const none = new THREE.Vector3(0, 0, 0);
const col = new THREE.Color();
/** Table `k`'s balls into the mesh: the state's, or a rack at rest */
function rack(k: number, balls: PoolState['balls'] | null) {
  if (!built) return;
  const t = POOL_TABLES[k];
  const list = balls ?? restRack(t.game);
  const r = BALL * TABLE_K;
  for (let j = 0; j < PER; j++) {
    const ball = list[j];
    const at = k * PER + j;
    if (!ball || !ball.on) {
      m4.compose(v.set(0, -999, 0), q.identity(), none);
      built.bodies.setMatrixAt(at, m4);
      built.bands.setMatrixAt(at, m4);
      continue;
    }
    const p = tablePoint(t, ball.x, ball.z, CLOTH + r);
    // (rolled: turned by how far it's gone each way, and with the floor)
    e.set(ball.az, floorTurn(t.floor), -ball.ax, 'YXZ');
    q.setFromEuler(e);
    m4.compose(v.set(p.x, p.y, p.z), q, one);
    built.bodies.setMatrixAt(at, m4);
    const stripe = ball.n > 8;
    built.bodies.setColorAt(at, col.set(stripe ? BALL_COLOURS[0] : colourOf(ball.n)));
    m4.compose(v.set(p.x, p.y, p.z), q, stripe ? one : none);
    built.bands.setMatrixAt(at, m4);
    built.bands.setColorAt(at, col.set(colourOf(ball.n)));
  }
  for (const m of [built.bodies, built.bands]) {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }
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
  if (!st) {
    rack(k, null);
    built.cue.visible = built.guide.visible = false;
    lastPool = -1;
    return;
  }
  lastPool = k;
  rack(k, st.balls);
  // The cue and its guide while a shot's lined up (yours, or the house's thinking)
  const cueBall = st.balls.find((b2) => b2.n === 0 && b2.on);
  const aiming = !!cueBall && (st.phase === 'aim' || st.phase === 'charge' || st.phase === 'house');
  built.cue.visible = aiming;
  built.guide.visible = aiming && st.turn !== 'house';
  if (!aiming || !cueBall) return;
  const T = POOL_TABLES[k];
  const r = BALL * TABLE_K;
  const p = tablePoint(T, cueBall.x, cueBall.z, CLOTH + r);
  // (the aim on the table turned into the world: the table's x, z turned with its floor)
  const yaw = -(st.aim) + floorTurn(T.floor);
  const back = 0.02 + (st.phase === 'charge' ? st.power * 0.18 : 0);
  built.cue.position.set(p.x - Math.cos(yaw) * back, p.y + 0.012, p.z + Math.sin(yaw) * back);
  built.cue.rotation.set(0, yaw, -0.08);
  built.guide.position.set(p.x, p.y - r + 0.004, p.z);
  built.guide.rotation.set(0, yaw, 0);
  built.guide.scale.set(0.5, 1, 1);
}
/** The camera at the table: behind the cue ball while a shot's lined up, else from over its side */
export function poolCam(s: unknown, spot: number) {
  const t = spotIs(spot, 'pool');
  if (!t) return null;
  const st = s as PoolState | null;
  const cueBall = st?.balls.find((b2) => b2.n === 0 && b2.on);
  const lining = !!st && !!cueBall && (st.phase === 'aim' || st.phase === 'charge' || st.phase === 'house');
  return poolView(t, lining && cueBall ? { x: cueBall.x, z: cueBall.z, aim: st!.aim } : null);
}

/** Darts' game shown at its board: the darts in it, one in the air, your sight; null clears it */
export function showDarts(s: unknown, spot: number) {
  if (!built) return;
  const l = spotIs(spot, 'darts');
  const st = s as DartsState | null;
  if (!st || !l) {
    built.darts.count = built.flights.count = 0;
    built.sight.visible = false;
    return;
  }
  const turn = floorTurn(l.floor);
  // (into the board: along the plate's +z, its face looking back along −z, turned with the floor)
  const into = turn;
  let n = 0;
  const put = (x: number, y: number, out: number, by: string) => {
    if (n >= 4 || !built) return;
    const p = boardPoint(l, x, y, out);
    e.set(0, into, 0);
    q.setFromEuler(e);
    m4.compose(v.set(p.x, p.y, p.z), q, one);
    built.darts.setMatrixAt(n, m4);
    built.flights.setMatrixAt(n, m4);
    built.flights.setColorAt(n, col.set(by === 'house' ? PAL.magenta : PAL.cyan));
    n++;
  };
  for (const d of st.darts.slice(-3)) put(d.x, d.y, 0.017, d.by);
  // (one in the air: from his hand at the oche toward where it'll land)
  if (st.flying) {
    const f = st.flying.f;
    const out = 0.017 + (1 - f) * OCHE * 0.9;
    put(st.flying.x * f, st.flying.y * f + Math.sin(f * Math.PI) * 0.6, out, st.flying.from);
  }
  built.darts.count = built.flights.count = n;
  built.darts.instanceMatrix.needsUpdate = built.flights.instanceMatrix.needsUpdate = true;
  if (built.flights.instanceColor) built.flights.instanceColor.needsUpdate = true;
  // (your sight on the board while you aim)
  built.sight.visible = st.phase === 'aim' && st.turn !== 'house';
  if (built.sight.visible) {
    const p = boardPoint(l, st.sight.x, st.sight.y, 0.03);
    built.sight.position.set(p.x, p.y, p.z);
    built.sight.rotation.set(0, into, 0);
  }
}
/** The camera at the oche: over his shoulder on the board */
export function dartsCam(_s: unknown, spot: number) {
  const l = spotIs(spot, 'darts');
  return l ? dartsView(l as DartLane) : null;
}
/** Where he stands at a spot (re-exported for the smoke test's checks) */
export const standOf = (spot: number) => (TABLE_SPOTS[spot] ? standAt(TABLE_SPOTS[spot]) : null);
export type { PoolTable };
