/*
 * Hologram mini golf, drawn (docs/emporium-plan.md Phase 11; the holes minigolf.ts, the rules arcade-mini.ts). Built
 * into the inside's batch (complexinside3d.ts, in its chunk) with the floors' other games:
 *
 * - **Each hole** on its patch: a dark frame, the felt (a hologram grid over it where it's level), the rails round it
 *   with a light along their tops, its walls, posts and bumpers, its ramps and plateaus, its river (bridges over it),
 *   its loop (a ring of light over its gate), its spinners' hubs, a tee mat, the cup and its flag (no numbers).
 * - **The moving pieces**: the ball, the aim's dots, the spinners' bars (one instanced mesh). While a round's on
 *   (`showMini()`, run by arcade-ui.ts) the ball's where the rules have it, the bars turn on the round's clock; at
 *   rest they stand still and the ball's put away. The camera's golf's (`miniCam()`: minigolf.ts `miniView()`).
 */
import * as THREE from 'three';
import { Batch, PAL, toon } from './kit';
import { HOLES, holeFloor, holePatch, holePoint, miniTurn, miniView, miniY, type Hole, type Patch } from './minigolf';
import { BALL_R, CUP_R, heightAt, spinnerAt } from './arcade-mini';
import { TOWERS } from './complex';

/** The felt's top over the floor; the rails' height and thickness */
const FELT = 0.04;
const RAIL_H = 0.075;
const RAIL_T = 0.04;
/** Each floor's light, round the floors (the zones' colours) */
const FLOOR_LIGHT = ['#7cf4a0', PAL.cyan, PAL.magenta];
const DOTS = 12;

const main = TOWERS.find((t) => t.id === 'main')!;
type Rect = readonly [number, number, number, number];

interface Built {
  ball: THREE.Mesh;
  dots: THREE.InstancedMesh;
  bars: THREE.InstancedMesh;
}
let built: Built | null = null;
/** Every spinner on the course: its hole and itself */
const SPINNERS = HOLES.flatMap((h, k) => (h.spinners ?? []).map((sp) => ({ k, sp })));

/** A box over a rect of a hole's frame (world units: x along, z across) whose top runs from `h0` to `h1` along `axis` */
function slab(r: Rect, y0: number, h0: number, h1: number, axis: 'u' | 'v'): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(r[2] - r[0], 1, r[3] - r[1]);
  const pos = g.attributes.position;
  for (let n = 0; n < pos.count; n++) {
    const [x, y, z] = [pos.getX(n) + (r[0] + r[2]) / 2, pos.getY(n), pos.getZ(n) + (r[1] + r[3]) / 2];
    const f = axis === 'u' ? (x - r[0]) / (r[2] - r[0] || 1) : (z - r[1]) / (r[3] - r[1] || 1);
    pos.setXYZ(n, x, y > 0 ? y0 + h0 + (h1 - h0) * f : 0, z);
  }
  g.computeVertexNormals();
  return g;
}

export function miniCourse(b: Batch, g: THREE.Group, low: boolean, steel: THREE.Material, light: (c: string) => THREE.Material) {
  if (built) return;
  /** A piece on hole `k`'s frame (x along, z across, y over the floor) into the world */
  const put = (geo: THREE.BufferGeometry, k: number) => {
    const p = holePatch(k);
    const f = holeFloor(k);
    return geo
      .rotateY(Math.atan2(-p.ud[1], p.ud[0]))
      .translate(p.o[0], miniY(f), p.o[1])
      .rotateY(miniTurn(f))
      .translate(main.cx, 0, main.cz);
  };
  const frame = toon('#0d141c');
  const felt = toon('#0f6b62');
  const grid = toon('#2bbfa6');
  const rail = toon('#1b2233');
  const wall = toon('#2a3350');
  const water = toon('#1d5fd0');
  const wood = toon('#8a5a32');
  const post = toon('#d9dde8');
  const bumper = toon(PAL.magenta);
  const cup = toon('#05060a');
  const tee = toon('#1a9c86');
  const flagMat = FLOOR_LIGHT.map((c) => toon(c));
  const wr = (p: Patch, q: Rect): Rect => [q[0] * p.L, q[1] * p.W, q[2] * p.L, q[3] * p.W];

  HOLES.forEach((h: Hole, k: number) => {
    const p = holePatch(k);
    const fl = Math.floor(k / 6);
    const col = FLOOR_LIGHT[fl];
    const [L, W] = [p.L, p.W / 2];
    const box = (x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, mat: THREE.Material) =>
      b.add(put(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), k), mat);
    // The frame under it all and the felt; the hologram grid where it's level
    box(-RAIL_T, -W - RAIL_T, L + RAIL_T, W + RAIL_T, 0, FELT - 0.006, frame);
    box(0, -W, L, W, FELT - 0.012, FELT, felt);
    if (!low && !h.ramps) {
      for (let x = 0.5; x < L - 0.1; x += 0.5) box(x - 0.004, -W, x + 0.004, W, FELT, FELT + 0.004, grid);
      for (let z = -W + 0.55; z < W - 0.1; z += 0.55) box(0, z - 0.004, L, z + 0.004, FELT, FELT + 0.004, grid);
    }
    // The ramps and plateaus (their tops a little over the felt where they start from it)
    for (const r of h.ramps ?? []) b.add(put(slab(wr(p, r.b), FELT + 0.006, r.h[0], r.h[1], r.axis), k), felt);
    // The rails round the patch, a light along their tops
    /** A thin line of light along a rail's or a wall's top, down its long way (never its whole top) */
    const line = (x0: number, z0: number, x1: number, z1: number, y: number) => {
      const [mx, mz] = [(x0 + x1) / 2, (z0 + z1) / 2];
      if (x1 - x0 >= z1 - z0) box(x0, mz - 0.006, x1, mz + 0.006, y, y + 0.008, light(col));
      else box(mx - 0.006, z0, mx + 0.006, z1, y, y + 0.008, light(col));
    };
    const edge = (x0: number, z0: number, x1: number, z1: number) => {
      box(x0, z0, x1, z1, FELT - 0.01, FELT + RAIL_H, rail);
      if (!low) line(x0, z0, x1, z1, FELT + RAIL_H);
    };
    edge(-RAIL_T, -W - RAIL_T, L + RAIL_T, -W);
    edge(-RAIL_T, W, L + RAIL_T, W + RAIL_T);
    edge(-RAIL_T, -W, 0, W);
    edge(L, -W, L + RAIL_T, W);
    const top = (x: number, z: number) => FELT + heightAt(h, p, x, z);
    for (const q of h.walls ?? []) {
      const r = wr(p, q);
      const y0 = Math.max(top(r[0], r[1]), top(r[2], r[3]));
      box(r[0], r[1], r[2], r[3], FELT - 0.01, y0 + RAIL_H, wall);
      if (!low) line(r[0], r[1], r[2], r[3], y0 + RAIL_H);
    }
    // Posts and bumpers (a bumper's ring lit)
    for (const [u, v, r, kick] of h.posts ?? []) {
      const [x, z] = [u * p.L, v * p.W];
      const y0 = top(x, z);
      b.add(put(new THREE.CylinderGeometry(r, r, 0.1, low ? 10 : 18).translate(x, y0 + 0.05, z), k), kick ? bumper : post);
      if (kick) b.add(put(new THREE.TorusGeometry(r + 0.004, 0.01, 4, low ? 12 : 20).rotateX(Math.PI / 2).translate(x, y0 + 0.07, z), k), light(PAL.cyan));
    }
    // The river (a lit edge each side where it meets the felt) and its bridges
    for (const q of h.water ?? []) {
      const r = wr(p, q);
      box(r[0], r[1], r[2], r[3], FELT, FELT + 0.006, water);
      if (!low) for (const x of [r[0], r[2]]) if (x > 0.01 && x < L - 0.01) box(x - 0.006, r[1], x + 0.006, r[3], FELT + 0.006, FELT + 0.012, light(PAL.cyan));
    }
    for (const q of h.bridges ?? []) {
      const r = wr(p, q);
      box(r[0], r[1], r[2], r[3], FELT, FELT + 0.014, wood);
    }
    // The loop: a ring of light standing over its gate, the gate's floor lit
    if (h.loop) {
      const r = wr(p, h.loop.b);
      const [mx, mz] = [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2];
      const y0 = top(mx, mz);
      const rad = Math.min(0.34, (r[3] - r[1]) / 2);
      b.add(put(new THREE.TorusGeometry(rad, 0.018, 6, low ? 18 : 32).translate(mx, y0 + rad + 0.01, mz), k), light(col));
      if (!low) b.add(put(new THREE.TorusGeometry(rad * 0.8, 0.01, 4, low ? 14 : 24).rotateY(Math.PI / 2).translate(mx, y0 + rad + 0.01, mz), k), light(PAL.cyan));
      box(r[0], r[1] + 0.02, r[2], r[3] - 0.02, y0 + 0.001, y0 + 0.006, light(col));
    }
    // The spinners' hubs (the bars move: below)
    for (const sp of h.spinners ?? []) {
      const [x, z] = [sp.at[0] * p.L, sp.at[1] * p.W];
      b.add(put(new THREE.CylinderGeometry(0.035, 0.045, 0.09, low ? 8 : 12).translate(x, top(x, z) + 0.045, z), k), steel);
    }
    // The tee's mat, the cup and its flag
    const [tx, tz] = [h.tee[0] * p.L, h.tee[1] * p.W];
    box(tx - 0.1, tz - 0.1, tx + 0.1, tz + 0.1, top(tx, tz), top(tx, tz) + 0.006, tee);
    const [cx, cz] = [h.cup[0] * p.L, h.cup[1] * p.W];
    const cy = top(cx, cz);
    b.add(put(new THREE.CylinderGeometry(CUP_R, CUP_R, 0.006, low ? 12 : 20).translate(cx, cy + 0.004, cz), k), cup);
    b.add(put(new THREE.CylinderGeometry(0.006, 0.006, 0.42, 5).translate(cx, cy + 0.21, cz), k), steel);
    b.add(put(new THREE.BoxGeometry(0.004, 0.08, 0.13).translate(cx, cy + 0.37, cz + 0.068), k), flagMat[fl]);
  });

  /* ----- The moving pieces ----- */
  const ball = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, low ? 10 : 14, low ? 8 : 10), toon('#ffffff'));
  ball.visible = false;
  g.add(ball);
  const make = (geo: THREE.BufferGeometry, n: number, mat: THREE.Material) => {
    const m = new THREE.InstancedMesh(geo, mat, n);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false;
    g.add(m);
    return m;
  };
  const dots = make(new THREE.CylinderGeometry(0.014, 0.014, 0.004, 8), DOTS, light(PAL.cyan));
  dots.count = 0;
  const bars = make(new THREE.BoxGeometry(1, 0.035, 0.03), Math.max(1, SPINNERS.length), light(PAL.magenta));
  built = { ball, dots, bars };
  setBars(0);
}

const m4 = new THREE.Matrix4();
const q = new THREE.Quaternion();
const v = new THREE.Vector3();
const sc = new THREE.Vector3();
const up = new THREE.Vector3(0, 1, 0);
/** The spinners' bars at the round's time `t` */
function setBars(t: number) {
  if (!built) return;
  SPINNERS.forEach(({ k, sp }, n) => {
    const p = holePatch(k);
    const [x0, z0, x1, z1] = spinnerAt(sp, p, t);
    const [mx, mz] = [(x0 + x1) / 2, (z0 + z1) / 2];
    const a = holePoint(k, x0, z0, 0);
    const c = holePoint(k, x1, z1, 0);
    const mid = holePoint(k, mx, mz, FELT + heightAt(HOLES[k], p, mx, mz) + 0.04);
    q.setFromAxisAngle(up, Math.atan2(-(c.z - a.z), c.x - a.x));
    m4.compose(v.set(mid.x, mid.y, mid.z), q, sc.set(sp.arm, 1, 1));
    built!.bars.setMatrixAt(n, m4);
  });
  built.bars.instanceMatrix.needsUpdate = true;
}

/** The rules' state the drawing reads (arcade-mini.ts's: their names) */
interface MiniS {
  hole: number;
  phase: string;
  ball: { x: number; z: number };
  aim: number;
  t: number;
}
/** A round shown on the course: the ball, the aim's dots, the bars turning; null puts it all back at rest */
export function showMini(s: unknown) {
  if (!built) return;
  const st = s as MiniS | null;
  if (!st) {
    built.ball.visible = false;
    built.dots.count = 0;
    setBars(0);
    return;
  }
  const h = HOLES[st.hole];
  const p = holePatch(st.hole);
  const y = FELT + heightAt(h, p, st.ball.x, st.ball.z) + BALL_R;
  const at = holePoint(st.hole, st.ball.x, st.ball.z, y);
  built.ball.visible = st.phase !== 'holed' && st.phase !== 'over';
  built.ball.position.set(at.x, at.y, at.z);
  setBars(st.t);
  // (lining up: the line it's aimed along, as dots)
  const lining = st.phase === 'aim' || st.phase === 'power' || st.phase === 'accuracy';
  let n = 0;
  if (lining) {
    for (let j = 1; j <= DOTS; j++) {
      const d = j * 0.12;
      const [x, z] = [st.ball.x + Math.cos(st.aim) * d, st.ball.z + Math.sin(st.aim) * d];
      if (x < 0 || x > p.L || Math.abs(z) > p.W / 2) break;
      const pt = holePoint(st.hole, x, z, FELT + heightAt(h, p, x, z) + 0.004);
      m4.compose(v.set(pt.x, pt.y, pt.z), q.identity(), sc.set(1, 1, 1));
      built.dots.setMatrixAt(n++, m4);
    }
    built.dots.instanceMatrix.needsUpdate = true;
  }
  built.dots.count = n;
}
/** Golf's camera on the round: behind the ball down the aim, further back as it rolls */
export function miniCam(s: unknown) {
  const st = s as MiniS | null;
  if (!st) return null;
  return miniView(st.hole, st.ball, st.aim, st.phase === 'roll');
}
