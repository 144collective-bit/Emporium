/*
 * Pool's and darts' moving pieces, shared by the Emporium's pool hall and darts lounge (poolhall3d.ts) and the Brook &
 * Lantern's table and board (pubgames3d.ts, docs/pub-games-plan.md): the balls (one instanced mesh for every table, a
 * second for the stripes' bands), the cue and the aim's guide, the darts and their flights, the sight; and the board's
 * face. Each place says where its table and board stand through a `TableAt` and a `BoardAt`: the rules' table (x −1 to
 * 1 by z −0.5 to 0.5, arcade-pool.ts `TABLE`) and board (radius 1 to the double's edge, arcade-darts.ts) in the world.
 * No numbers on the balls or round the board.
 */
import * as THREE from 'three';
import { PAL, canvasTex, toon } from './kit';
import { cuePull, cueStance, cueView, type CueStance, type TableRect } from './cuestance';
import { dartStance, type DartStance } from './dartstance';

/** The rules' ball's radius (arcade-pool.ts `BALL_R`: tests/poolhall.test.ts holds them equal) */
export const BALL = 0.028;
/** The board's scoring ring's share of the whole board (the Emporium's: poolhall.ts `BOARD_R` / `BOARD.r`) */
export const RING_SHARE = 0.117 / 0.16;
/** Each table's instances in the balls' mesh */
export const PER = 16;
/** The balls' colours, 1 to 8 (9 to 15 the same as stripes) and the cue ball */
const BALL_COLOURS = ['#f4f1e8', '#f5c400', '#1d4fd8', '#d7263d', '#6b2fb3', '#ff7a1a', '#1c8c4e', '#7a1f2b', '#111114'];
const colourOf = (n: number) => (n === 0 ? BALL_COLOURS[0] : n <= 8 ? BALL_COLOURS[n] : BALL_COLOURS[n - 8]);

type V3 = { x: number; y: number; z: number };
/** The states the drawing reads (arcade-pool.ts's and arcade-darts.ts's: their names) */
export interface PoolState {
  balls: { n: number; x: number; z: number; on: boolean; ax: number; az: number }[];
  aim: number;
  power: number;
  phase: string;
  turn?: string;
}
export interface DartsState {
  sight: { x: number; y: number };
  darts: { x: number; y: number; by: string }[];
  flying: { from: string; x: number; y: number; f: number } | null;
  phase: string;
  turn?: string;
}

/** A table in the world: its game, the rules' unit in metres, its turn (the rules' x along it turned by this about
 * the up axis, as three's `rotateY`), a point of it (the rules' x, z, `h` over its floor), its cloth's height */
export interface TableAt {
  game: 'pool8' | 'pool9';
  k: number;
  turn: number;
  point(x: number, z: number, h: number): V3;
  cloth: number;
  /** The rail's outside, half its length and half across (the world's metres) */
  rail: readonly [number, number];
}
/** A board in the world: its facing into it (a dart's +z turned by this), the oche's distance (in metres), a point of
 * it (the rules' x to the right as you face it, y up, `out` off its face) */
export interface BoardAt {
  into: number;
  oche: number;
  point(x: number, y: number, out: number): V3;
}

/** A rack at rest: the 8-ball triangle or the 9-ball diamond at x 0.5, the cue ball at −0.5 */
export function restRack(game: 'pool8' | 'pool9'): PoolState['balls'] {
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

/** The board's face: its rings and segments, its number ring left plain (no numbers); the scoring ring `RING_SHARE`
 * of its radius */
export function boardFace(): THREE.Texture {
  return canvasTex(256, 256, (c) => {
    const m = 128;
    const R = 128 * (0.117 / 0.16);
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
}

const m4 = new THREE.Matrix4();
const q = new THREE.Quaternion();
const e = new THREE.Euler();
const v = new THREE.Vector3();
const one = new THREE.Vector3(1, 1, 1);
const none = new THREE.Vector3(0, 0, 0);
const col = new THREE.Color();

/**
 * The moving pieces for `tables` tables and a board, into `g`: their balls' size the rules' at `k` metres to the unit,
 * the cue, the darts and the sight `s` times the Emporium's size
 */
export function tablePieces(g: THREE.Group, o: { tables: number; k: number; s?: number; low: boolean; steel: THREE.Material; light: (c: string) => THREE.Material }) {
  const s = o.s ?? 1;
  const seg = o.low ? 10 : 14;
  const r = BALL * o.k;
  const make = (geo: THREE.BufferGeometry, n: number, mat: THREE.Material = toon('#ffffff')) => {
    const m = new THREE.InstancedMesh(geo, mat, n);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false;
    g.add(m);
    return m;
  };
  const bodies = make(new THREE.SphereGeometry(r, seg, seg - 4), o.tables * PER);
  const bands = make(new THREE.CylinderGeometry(r * 1.012, r * 1.012, r * 0.9, seg, 1, true), o.tables * PER);
  const cue = new THREE.Group();
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.011, 0.9, 8).rotateZ(-Math.PI / 2).translate(-0.45, 0, 0), toon('#c49a6c'));
  const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.0062, 0.0062, 0.012, 8).rotateZ(Math.PI / 2).translate(0.006, 0, 0), toon('#2f6bd8'));
  cue.add(stick, tip);
  cue.scale.setScalar(s);
  cue.visible = false;
  const guide = new THREE.Mesh(new THREE.BoxGeometry(1, 0.003, 0.004).translate(0.5, 0, 0), o.light(PAL.cyan));
  guide.visible = false;
  // (a dart: its tip at its middle, pointing +z; its barrel and flights behind)
  const darts = make(new THREE.CylinderGeometry(0.0035, 0.002, 0.11, 6).rotateX(-Math.PI / 2).translate(0, 0, -0.055).scale(s, s, s), 4, o.steel);
  const flights = make(new THREE.BoxGeometry(0.03, 0.03, 0.002).translate(0, 0, -0.1).scale(s, s, s), 4);
  const sight = new THREE.Mesh(new THREE.TorusGeometry(0.012 * s, 0.0022 * s, 4, 20), o.light('#7cf4a0'));
  sight.visible = false;
  g.add(cue, guide, sight);
  darts.count = flights.count = 0;

  /** Table `i`'s balls: the state's, or a rack at rest (`balls` null; `hide`: none at all) */
  function rack(i: number, t: TableAt, balls: PoolState['balls'] | null, hide = false) {
    const list = hide ? [] : (balls ?? restRack(t.game));
    for (let j = 0; j < PER; j++) {
      const ball = list[j];
      const at = i * PER + j;
      if (!ball || !ball.on) {
        m4.compose(v.set(0, -999, 0), q.identity(), none);
        bodies.setMatrixAt(at, m4);
        bands.setMatrixAt(at, m4);
        continue;
      }
      const p = t.point(ball.x, ball.z, t.cloth + r);
      // (rolled: turned by how far it's gone each way, and with the table)
      e.set(ball.az, t.turn, -ball.ax, 'YXZ');
      q.setFromEuler(e);
      m4.compose(v.set(p.x, p.y, p.z), q, one);
      bodies.setMatrixAt(at, m4);
      const stripe = ball.n > 8;
      bodies.setColorAt(at, col.set(stripe ? BALL_COLOURS[0] : colourOf(ball.n)));
      m4.compose(v.set(p.x, p.y, p.z), q, stripe ? one : none);
      bands.setMatrixAt(at, m4);
      bands.setColorAt(at, col.set(colourOf(ball.n)));
    }
    for (const m of [bodies, bands]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }

  /**
   * Pool's game shown on table `i` (null: its rack back at rest; `hide`: no balls at all). `stance`: down the shot in
   * first person (cuestance.ts), the cue from its tip there resting in his bridge, else at its own tilt
   */
  function pool(i: number, t: TableAt, st: PoolState | null, hide = false, stance: CueStance | null = null) {
    if (!st) {
      rack(i, t, null, hide);
      cue.visible = guide.visible = false;
      return;
    }
    rack(i, t, st.balls);
    // The cue and its guide while a shot's lined up (yours, or the house's thinking)
    const cueBall = st.balls.find((b2) => b2.n === 0 && b2.on);
    const aiming = !!cueBall && (st.phase === 'aim' || st.phase === 'charge' || st.phase === 'house');
    cue.visible = aiming;
    guide.visible = aiming && st.turn !== 'house';
    if (!aiming || !cueBall) return;
    const at = cueAt(t, st, cueBall, s);
    const { yaw, ball: p } = at;
    const tip = stance?.tip ?? at.tip;
    cue.position.set(tip.x, tip.y, tip.z);
    // (resting in his bridge: tipped up from the tip through it)
    const rest = stance?.bridge;
    cue.rotation.set(0, yaw, rest ? -Math.atan2(rest.y - tip.y, Math.hypot(rest.x - tip.x, rest.z - tip.z)) : -0.08);
    guide.position.set(p.x, p.y - r + 0.004 * s, p.z);
    guide.rotation.set(0, yaw, 0);
    guide.scale.set(0.5 * s, 1, 1);
  }

  /** Darts' game shown at a board: the darts in it, one in the air, your sight; null clears it. In first person
   * (`fp`, dartstance.ts) your dart's in his hand till it's let go, and flies from his fingers */
  function board(b: BoardAt | null, st: DartsState | null, fp: DartStance | null = null) {
    if (!st || !b) {
      darts.count = flights.count = 0;
      sight.visible = false;
      return;
    }
    let n = 0;
    const put = (x: number, y: number, out: number, by: string) => {
      if (n >= 4) return;
      const p = b.point(x, y, out);
      e.set(0, b.into, 0);
      q.setFromEuler(e);
      m4.compose(v.set(p.x, p.y, p.z), q, one);
      darts.setMatrixAt(n, m4);
      flights.setMatrixAt(n, m4);
      flights.setColorAt(n, col.set(by === 'house' ? PAL.magenta : PAL.cyan));
      n++;
    };
    for (const d of st.darts.slice(-3)) put(d.x, d.y, 0.017 * s, d.by);
    // (one in the air: from his hand at the oche toward where it'll land; in first person from his fingers, once
    // they've let it go)
    if (st.flying && fp && st.flying.from === 'you') {
      const u = (st.flying.f - fp.release) / (1 - fp.release);
      if (u >= 0 && n < 4) {
        const land = b.point(st.flying.x, st.flying.y, 0.017 * s);
        e.set(0, b.into, 0);
        q.setFromEuler(e);
        m4.compose(v.set(fp.from.x + (land.x - fp.from.x) * u, fp.from.y + (land.y - fp.from.y) * u + Math.sin(u * Math.PI) * 0.03, fp.from.z + (land.z - fp.from.z) * u), q, one);
        darts.setMatrixAt(n, m4);
        flights.setMatrixAt(n, m4);
        flights.setColorAt(n, col.set(PAL.cyan));
        n++;
      }
    } else if (st.flying) {
      const f = st.flying.f;
      const out = (0.017 * s + (1 - f) * b.oche * 0.9);
      put(st.flying.x * f, st.flying.y * f + Math.sin(f * Math.PI) * 0.6, out, st.flying.from);
    }
    darts.count = flights.count = n;
    darts.instanceMatrix.needsUpdate = flights.instanceMatrix.needsUpdate = true;
    if (flights.instanceColor) flights.instanceColor.needsUpdate = true;
    // (your sight on the board while you aim)
    sight.visible = st.phase === 'aim' && st.turn !== 'house';
    if (sight.visible) {
      const p = b.point(st.sight.x, st.sight.y, 0.03 * s);
      sight.position.set(p.x, p.y, p.z);
      sight.rotation.set(0, b.into, 0);
    }
  }
  return { rack, pool, board };
}
/**
 * Where the cue is while a shot's lined up (`st` lining up on `ball`, the cue ball): the cue ball's middle, the cue's
 * tip (drawn back by the power while it's charged, `pull` at full power), the shot's way on the floor and its turn (`yaw`, the cue's), `s`
 * the pieces' size. The drawing's, and first person's (cuestance.ts)
 */
export function cueAt(t: TableAt, st: PoolState, ball: { x: number; z: number }, s = 1, pull = 0.18) {
  const r = BALL * t.k;
  const p = t.point(ball.x, ball.z, t.cloth + r);
  // (the aim on the table turned into the world with the table)
  const yaw = -st.aim + t.turn;
  const back = (0.02 + (st.phase === 'charge' ? st.power * pull : 0)) * s;
  const dir = { x: Math.cos(yaw), z: -Math.sin(yaw) };
  return { ball: p, tip: { x: p.x - dir.x * back, y: p.y + 0.012 * s, z: p.z - dir.z * back }, dir, yaw };
}
/** His stance down your shot at a table in first person (cuestance.ts, `s` the pieces' size); null while it isn't
 * yours to play (the house's turn, the balls rolling) */
export function cueStanceAt(t: TableAt, st: PoolState | null, s = 1): CueStance | null {
  if (!st || st.turn === 'house' || (st.phase !== 'aim' && st.phase !== 'charge')) return null;
  const c = st.balls.find((b2) => b2.n === 0 && b2.on);
  if (!c) return null;
  // (the cue at rest by the ball, then drawn back along its line, no further than the bridge lets it)
  const at = cueAt(t, st, c, s, 0);
  const drawn = st.phase === 'charge' ? st.power * cuePull(s) * s : 0;
  return cueStance(at.ball, t.point(c.x, c.z, t.cloth).y, at.dir, at.tip, undefined, drawn);
}
/** The table on the floor (cuestance.ts's `TableRect`): its middle, its length's way, the rail's outside */
export function tableRect(t: TableAt): TableRect {
  const c = t.point(0, 0, 0);
  const e = t.point(1, 0, 0);
  const l = Math.hypot(e.x - c.x, e.z - c.z) || 1;
  return { x: c.x, z: c.z, ax: (e.x - c.x) / l, az: (e.z - c.z) / l, hx: t.rail[0], hz: t.rail[1] };
}
/**
 * The camera at a table while your shot's lined up: in first person his eye down the cue, in third the view back over
 * him bent over it (cuestance.ts `cueView()`); with it his stance (`cue`) and the table (`table`) for walk.ts. Null when
 * it isn't your shot (the table's own view then)
 */
export function cueCam(t: TableAt, st: PoolState | null, first: boolean, s = 1) {
  const cue = cueStanceAt(t, st, s);
  if (!cue) return null;
  const v = first ? { eye: cue.eye, at: cue.at } : cueView(cue);
  return { ...v, cue, table: tableRect(t) };
}
/**
 * His stance at a board in first person (dartstance.ts): his feet at `feet`, the dart in his hand on your throws (your
 * turn while you aim, and through your dart's flight), down between them; null without a game
 */
export function dartStanceAt(b: BoardAt, feet: V3, st: DartsState | null): DartStance | null {
  if (!st) return null;
  const yours = st.turn !== 'house' && (st.phase === 'aim' || (st.phase === 'flying' && st.flying?.from === 'you'));
  return dartStance(feet, b.point(0, 0, 0), b.into, b.point(st.sight.x, st.sight.y, 0), st.flying?.from === 'you' ? st.flying.f : null, yours);
}
export type TablePieces = ReturnType<typeof tablePieces>;
