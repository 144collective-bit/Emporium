/*
 * The lanes, skill alley and the retro museum, drawn (docs/emporium-plan.md Phase 10; where everything stands is
 * gamefloors.ts, the rules arcade-bowl.ts and the ten arcade-<id>.ts). Built into the inside's batch
 * (complexinside3d.ts), in its chunk:
 *
 * - **The lanes**: each lane's maple bed raised on the floor, its gutters, the approach behind the foul line (a neon
 *   line), the arrows, the kickbacks round the deck, the pit, a hood over each pair's pins lit along its front, the
 *   ball return between. The pins (every lane's racked) are one instanced mesh, the balls another; while a game's on
 *   (`showBowl()`, run by arcade-ui.ts) your pair's pins and balls follow it, the aim's line shown as dots along the
 *   hook it will take.
 * - **Skill alley's machines**: Hoop Shot's netted ramp up to its hoop, Ring Roll's alley up to its rings, Flash
 *   Wall's panel of lights, Bell Ringer's tower and bell.
 * - **The museum's cabinets**: squarer and older than the grand hall's, side art in their colours, an attract still
 *   of their game on the screen (no words), each with a brass plaque on a post (its history on the game's card).
 *
 * No numbers anywhere. Nothing moves between games.
 */
import * as THREE from 'three';
import { Batch, PAL, canvasTex, lit, toon } from './kit';
import { BALL_R, GUTTER, HEAD, LANE_HALF, PIN_R, PIT, SPOTS, START_X, pathOf } from './arcade-bowl';
import { RETRO_GAMES, cabinet } from './arcade';
import {
  DECK_FROM,
  FOUL_X,
  GAME_SPOTS,
  LANE_K,
  LANE_PAIRS,
  LANE_W,
  LANE_Z,
  MACHINE,
  MACHINES,
  PIT_X,
  RETRO_CAB,
  RETRO_CABS,
  cabAt,
  lanePoint,
  laneView,
  laneX,
  onFloor,
  plaqueAt,
  plateTurn,
  plateY,
  type LanePair,
} from './gamefloors';
import { TOWERS } from './complex';
import { BOWL_FP, bowlStance, type BowlNow, type BowlStance } from './bowlstance';

/** The bed's top over the floor; the gutters' floor */
const BED = 0.05;
const GUTTER_Y = 0.025;
/** A pin's height (the rules' metre `LANE_K`), the ball's radius */
const PIN_H = 0.38 * LANE_K;
const BALL = BALL_R * LANE_K;
const PIN = PIN_R * LANE_K;

/** The states the drawing reads (arcade-bowl.ts's: their names) */
interface PinS {
  x: number;
  z: number;
  vx: number;
  vz: number;
  down: boolean;
  out: boolean;
  up: boolean;
}
interface SideS {
  pins: PinS[];
  ball3: { x: number; z: number; gutter: boolean; live: boolean };
}
interface BowlS {
  phase: string;
  aim: number;
  spin: number;
  power: number;
  you: SideS;
  house: SideS;
}

interface Built {
  pins: THREE.InstancedMesh;
  balls: THREE.InstancedMesh;
  dots: THREE.InstancedMesh;
  meter: THREE.Mesh;
}
let built: Built | null = null;
const DOTS = 14;
/** The power's bar in first person: down the lane past the foul line, in its left gutter (the rules' metres), where a
 * phone held upright sees it too */
const FP_METER = { x: -GUTTER + 0.07, z: BOWL_FP.look.arrows };

type TowerId = 'main' | 'west';
const towerOf = (t: TowerId) => TOWERS.find((q) => q.id === t)!;

/** Builds the three floors' pieces into `b` (fixed) and the lanes' moving ones into `g` */
export function gameFloors(b: Batch, g: THREE.Group, low: boolean, steel: THREE.Material, light: (c: string) => THREE.Material) {
  if (built) return;
  /** A piece built on tower `t`'s floor `i`'s plate at lx, y, lz (y over the floor), turned `ry` on it */
  const put = (geo: THREE.BufferGeometry, t: TowerId, i: number, lx: number, y: number, lz: number, ry = 0) => {
    const tw = towerOf(t);
    return geo.rotateY(ry).translate(lx, plateY(t, i) + y, lz).rotateY(plateTurn(t, i)).translate(tw.cx, 0, tw.cz);
  };
  const boxAt = (t: TowerId, i: number, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, mat: THREE.Material) =>
    b.add(put(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), t, i, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), mat);

  /* ----- The lanes ----- */
  const maple = toon('#d8a35f');
  const approach = toon('#c48c4c');
  const gutter = toon('#1a1922');
  const kick = toon('#2a2438');
  const hood = toon('#14121c');
  const pit = toon('#060608');
  const arrow = toon('#6b3e1c');
  for (const p of LANE_PAIRS) {
    const i = p.floor;
    const s = p.side;
    for (const which of ['you', 'house'] as const) {
      const mz = s * LANE_Z[which];
      const hw = LANE_HALF * LANE_K;
      const gw = GUTTER * LANE_K;
      // (the bed from the foul line to the pit, the approach behind it, the gutters each side)
      boxAt('main', i, FOUL_X, laneX(PIT - 0.3), 0, BED, mz - hw, mz + hw, maple);
      boxAt('main', i, laneX(-2.3), FOUL_X - 0.005, 0, BED - 0.01, mz - gw, mz + gw, approach);
      for (const k of [-1, 1]) boxAt('main', i, FOUL_X, laneX(PIT - 0.3), 0, GUTTER_Y, mz + k * hw + (k < 0 ? -(gw - hw) : 0.005), mz + k * hw + (k > 0 ? gw - hw : -0.005), gutter);
      // (the foul line, the arrows a V of seven)
      b.add(put(new THREE.BoxGeometry(0.012, 0.006, hw * 2), 'main', i, FOUL_X + 0.006, BED + 0.002, mz), light(PAL.cyan));
      if (!low)
        for (let k = -3; k <= 3; k++) {
          const z = 4.6 + Math.abs(k) * 0.3;
          b.add(put(new THREE.ConeGeometry(0.018, 0.07, 3).rotateZ(-Math.PI / 2).scale(1, 0.12, 1), 'main', i, laneX(z), BED + 0.003, mz + k * 0.13 * LANE_K), arrow);
        }
      // (the pit at the end, dark)
      boxAt('main', i, laneX(PIT - 0.3), PIT_X, -0.02, 0.01, mz - gw, mz + gw, pit);
    }
    // (the kickbacks: low walls each side of the pair's decks; the divider between; the hood over both, lit along its
    // front; the ball return's hump on the approach)
    const zs = [s * (LANE_Z.you - LANE_W / 2), s * (LANE_Z.house + LANE_W / 2)];
    const [zin, zout] = [Math.min(...zs), Math.max(...zs)];
    const mid = s * (LANE_Z.you + LANE_Z.house) / 2;
    const deck0 = laneX(DECK_FROM - 0.6);
    for (const z of [zin, zout]) boxAt('main', i, deck0, PIT_X + 0.1, 0, 0.36, z - 0.04, z + 0.04, kick);
    boxAt('main', i, FOUL_X, PIT_X + 0.1, 0, 0.09, mid - 0.06, mid + 0.06, kick);
    boxAt('main', i, deck0 + 0.15, PIT_X + 0.12, 0.44, 0.78, zin - 0.04, zout + 0.04, hood);
    if (!low) b.add(put(new THREE.BoxGeometry(0.02, 0.025, zout - zin), 'main', i, deck0 + 0.14, 0.47, (zin + zout) / 2), light(PAL.magenta));
    boxAt('main', i, PIT_X + 0.1, PIT_X + 0.12, 0, 0.78, zin - 0.04, zout + 0.04, hood);
    // (the ball return: a hood on the approach between the lanes, a ball resting on it)
    b.add(put(new THREE.BoxGeometry(0.5, 0.2, 0.16), 'main', i, laneX(-1.6), 0.1, mid), kick);
    b.add(put(new THREE.SphereGeometry(BALL, low ? 8 : 12, low ? 6 : 8), 'main', i, laneX(-1.6) - 0.1, 0.2 + BALL, mid), toon(PAL.cyan));
    // (a bench behind the approach)
    boxAt('main', i, laneX(-2.9) - 0.15, laneX(-2.9) + 0.15, 0.2, 0.26, mid - 0.7, mid + 0.7, toon('#2f3448'));
    for (const k of [-1, 1]) boxAt('main', i, laneX(-2.9) - 0.1, laneX(-2.9) + 0.1, 0, 0.2, mid + k * 0.6 - 0.04, mid + k * 0.6 + 0.04, steel);
  }

  /* ----- Skill alley ----- */
  const wood = toon('#3a2418');
  const body = toon('#1d1a2b');
  for (const m of MACHINES) {
    const i = m.floor;
    const c = cabinet(m.game);
    const [x0, x1] = [m.lx - MACHINE.l / 2, m.lx + MACHINE.l / 2];
    const hw = MACHINE.w / 2;
    const z = m.lz;
    // (its sides, low at your end, its front panel lit in its colour)
    for (const k of [-1, 1]) boxAt('west', i, x0, x1, 0, 0.62, z + k * hw - 0.03, z + k * hw + 0.03, body);
    boxAt('west', i, x0, x0 + 0.06, 0, 0.5, z - hw, z + hw, body);
    if (!low) b.add(put(new THREE.BoxGeometry(0.012, 0.025, MACHINE.w - 0.08), 'west', i, x0 - 0.008, 0.46, z), light(c.colours[0]));
    if (m.game === 'hoops') {
      // (a ramp of boards up to the hoop, nets of thin rails each side, the backboard and its ring, balls waiting)
      b.add(put(new THREE.BoxGeometry(MACHINE.l - 0.5, 0.03, MACHINE.w - 0.1).rotateZ(0.14), 'west', i, m.lx - 0.1, 0.42, z), wood);
      for (const k of [-1, 1]) for (const y of [0.85, 1.1]) boxAt('west', i, x0 + 0.2, x1 - 0.1, y, y + 0.012, z + k * hw - 0.006, z + k * hw + 0.006, steel);
      boxAt('west', i, x1 - 0.06, x1, 0.62, 1.38, z - 0.36, z + 0.36, toon('#f1efe6'));
      if (!low) boxAt('west', i, x1 - 0.068, x1 - 0.062, 0.86, 1.1, z - 0.13, z + 0.13, light(c.colours[0]));
      b.add(put(new THREE.TorusGeometry(0.11, 0.012, 5, low ? 12 : 20).rotateX(Math.PI / 2), 'west', i, x1 - 0.2, 0.92, z), toon('#ff7a1a'));
      for (let k = 0; k < 3; k++) b.add(put(new THREE.SphereGeometry(0.07, low ? 8 : 12, low ? 6 : 8), 'west', i, x0 + 0.2, 0.17, z - 0.2 + k * 0.2), toon('#ff7a1a'));
    } else if (m.game === 'roll') {
      // (an alley rising to the rings: a tilted backboard of rings, lit; a ball rack at your end)
      b.add(put(new THREE.BoxGeometry(MACHINE.l - 0.7, 0.03, MACHINE.w - 0.16).rotateZ(0.12), 'west', i, m.lx - 0.15, 0.4, z), wood);
      b.add(put(new THREE.BoxGeometry(0.06, 0.8, MACHINE.w - 0.1).rotateZ(-0.5), 'west', i, x1 - 0.3, 0.75, z), body);
      ['#7cf4a0', '#ffd36a', '#ff3ea5'].forEach((col, k) => {
        const r = 0.28 - k * 0.09;
        b.add(put(new THREE.TorusGeometry(r, 0.012, 4, low ? 14 : 24).rotateY(Math.PI / 2).rotateZ(-0.5), 'west', i, x1 - 0.33 + k * 0.003, 0.75, z), light(col));
      });
      for (let k = 0; k < 3; k++) b.add(put(new THREE.SphereGeometry(0.05, low ? 8 : 12, low ? 6 : 8), 'west', i, x0 + 0.18, 0.55, z - 0.15 + k * 0.15), toon('#efe6cf'));
    } else if (m.game === 'react') {
      // (a wall of round lights, four by four, at the far end; a padded rail at your end)
      boxAt('west', i, x1 - 0.12, x1, 0, 1.4, z - hw, z + hw, body);
      for (let r = 0; r < 4; r++)
        for (let k = 0; k < 4; k++) {
          const col = (r + k) % 3 === 0 ? c.colours[0] : (r + k) % 3 === 1 ? c.colours[1] : '#3a3f58';
          b.add(put(new THREE.CylinderGeometry(0.07, 0.07, 0.02, low ? 10 : 16).rotateZ(Math.PI / 2), 'west', i, x1 - 0.13, 0.45 + r * 0.24, z - 0.3 + k * 0.2), (r + k) % 3 === 2 ? toon(col) : light(col));
        }
    } else {
      // (the strength tester: a tall post with its bands of colour, the bell on top, the pad and the mallet)
      const px = x1 - 0.3;
      boxAt('west', i, px - 0.08, px + 0.08, 0, 1.36, z - 0.08, z + 0.08, body);
      ['#7cf4a0', '#ffd36a', '#ff9a3c', '#ff3ea5'].forEach((col, k) => boxAt('west', i, px - 0.085, px - 0.081, 0.3 + k * 0.25, 0.5 + k * 0.25, z - 0.05, z + 0.05, low ? toon(col) : light(col)));
      b.add(put(new THREE.SphereGeometry(0.1, low ? 10 : 16, low ? 6 : 10, 0, Math.PI * 2, 0, Math.PI / 2), 'west', i, px, 1.36, z), toon('#ffd36a'));
      b.add(put(new THREE.CylinderGeometry(0.16, 0.18, 0.06, low ? 10 : 16), 'west', i, px - 0.45, 0.03, z), toon('#d7263d'));
      b.add(put(new THREE.CylinderGeometry(0.02, 0.02, 0.6, 6).rotateZ(0.4), 'west', i, px - 0.7, 0.3, z + 0.3), wood);
      b.add(put(new THREE.BoxGeometry(0.14, 0.09, 0.09).rotateZ(0.4), 'west', i, px - 0.82, 0.58, z + 0.3), toon('#6b2fb3'));
    }
  }

  /* ----- The retro museum ----- */
  const sheet = canvasTex(384, 64, (cx) => {
    RETRO_GAMES.forEach((gm, k) => {
      const x0 = k * 64;
      cx.fillStyle = '#05050a';
      cx.fillRect(x0, 0, 64, 64);
      const [a, b2] = gm.colours;
      const px = (x: number, y: number, w: number, h: number, col: string) => ((cx.fillStyle = col), cx.fillRect(x0 + x, y, w, h));
      // (each a still of its game, chunky: no words)
      if (gm.id === 'lander') {
        for (let x = 0; x < 64; x += 8) px(x, 50 + ((x * 7) % 9), 8, 14, '#6b6f86');
        px(24, 50, 16, 3, b2);
        px(29, 22, 6, 6, a), px(27, 28, 2, 4, a), px(35, 28, 2, 4, a);
      } else if (gm.id === 'vault') {
        for (const [x, y, w, h] of [[4, 4, 56, 3], [4, 57, 56, 3], [4, 4, 3, 56], [57, 4, 3, 56], [16, 16, 32, 3], [16, 45, 32, 3], [30, 19, 3, 12]]) px(x, y, w, h, b2);
        for (let k2 = 0; k2 < 5; k2++) px(10 + k2 * 10, 10, 2, 2, a);
        px(22, 33, 5, 5, a), px(42, 26, 5, 5, '#ff3ea5');
      } else if (gm.id === 'raid') {
        for (let r = 0; r < 3; r++) for (let k2 = 0; k2 < 5; k2++) px(8 + k2 * 10, 8 + r * 8, 6, 4, r % 2 ? b2 : a);
        px(28, 52, 8, 5, a), px(31, 48, 2, 4, a), px(31, 36, 1, 6, '#ffffff');
      } else if (gm.id === 'volley') {
        px(6, 22, 3, 14, a), px(55, 30, 3, 14, a), px(36, 28, 3, 3, b2);
        for (let y = 2; y < 64; y += 8) px(31, y, 2, 4, '#3a3f58');
      } else if (gm.id === 'worm') {
        for (let k2 = 0; k2 < 9; k2++) px(10 + Math.min(k2, 5) * 5, 30 - Math.max(0, k2 - 5) * 5, 5, 5, a);
        px(48, 14, 4, 4, b2);
      } else {
        for (let x = 0; x < 64; x += 4) px(x, 0, 4, 10 + ((x * 5) % 11), b2), px(x, 50 - ((x * 3) % 9), 4, 20, b2);
        px(18, 28, 8, 5, a), px(16, 26, 12, 1, a);
      }
    });
  });
  const screenMat = lit(new THREE.MeshBasicMaterial({ map: sheet }), 0.95, 1.15);
  const cabBody = toon('#241a16');
  const brass = toon('#b08a3e');
  for (const c of RETRO_CABS) {
    const i = c.floor;
    const [x, z] = cabAt(c);
    const ry = c.side > 0 ? Math.PI : 0;
    const gm = cabinet(c.game);
    const k = RETRO_GAMES.findIndex((q) => q.id === c.game);
    const { w, d, h } = RETRO_CAB;
    // (the body, squared off; its marquee lit; side art in its colours; the panel; the screen's still)
    const at = (ox: number, oy: number, oz: number, bw: number, bh: number, bd: number, mat: THREE.Material, tilt = 0) => {
      const geo = new THREE.BoxGeometry(bw, bh, bd).rotateX(tilt).translate(ox, oy, oz);
      b.add(put(geo, 'west', i, x, 0, z, ry), mat);
    };
    at(0, h / 2, 0, w, h, d, cabBody);
    at(0, h - 0.09, d / 2 + 0.006, w - 0.06, 0.12, 0.012, light(gm.colours[0]));
    for (const sx of [-1, 1]) {
      at(sx * (w / 2 + 0.004), 0.5, 0, 0.006, 0.5, d - 0.12, toon(gm.colours[0]));
      at(sx * (w / 2 + 0.005), 0.42, 0.04, 0.006, 0.12, d - 0.3, toon(gm.colours[1]));
    }
    at(0, 0.74, d / 2 + 0.1, w - 0.04, 0.05, 0.22, cabBody, -0.2);
    at(-0.12, 0.8, d / 2 + 0.11, 0.025, 0.07, 0.025, steel);
    at(0.1, 0.78, d / 2 + 0.1, 0.05, 0.02, 0.05, toon(gm.colours[1]));
    const sg = new THREE.PlaneGeometry(w - 0.18, 0.3);
    const uv = sg.attributes.uv as THREE.BufferAttribute;
    for (let v = 0; v < uv.count; v++) uv.setX(v, (k + uv.getX(v)) / RETRO_GAMES.length);
    sg.rotateX(-0.1).translate(0, 0.98, d / 2 + 0.007);
    b.add(put(sg, 'west', i, x, 0, z, ry), screenMat);
    // (the plaque on its post, leant back, beside it)
    const [px, pz] = plaqueAt(c);
    b.add(put(new THREE.CylinderGeometry(0.02, 0.03, 0.8, 6), 'west', i, px, 0.4, pz), steel);
    b.add(put(new THREE.BoxGeometry(0.22, 0.015, 0.16).rotateX(0.5), 'west', i, px, 0.82, pz, ry), brass);
  }

  /* ----- The lanes' moving pieces: the pins, the balls, the aim's dots, the power's bar ----- */
  const make = (geo: THREE.BufferGeometry, n: number, mat: THREE.Material) => {
    const m = new THREE.InstancedMesh(geo, mat, n);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false;
    g.add(m);
    return m;
  };
  // (a pin: turned, its belly and neck, a red band round the neck)
  const prof = [
    [0, 0],
    [0.45, 0],
    [0.62, 0.12],
    [1, 0.33],
    [0.7, 0.55],
    [0.42, 0.68],
    [0.5, 0.86],
    [0.36, 0.98],
    [0, 1],
  ].map(([r, y]) => new THREE.Vector2(r * PIN * 1.3, y * PIN_H));
  const pins = make(new THREE.LatheGeometry(prof, low ? 6 : 10), LANE_PAIRS.length * 20, toon('#f4f1e8'));
  const balls = make(new THREE.SphereGeometry(BALL, low ? 10 : 14, low ? 8 : 10), LANE_PAIRS.length * 2, toon('#ffffff'));
  const dots = make(new THREE.CylinderGeometry(0.02, 0.02, 0.004, 8), DOTS, light(PAL.cyan));
  dots.count = 0;
  const meter = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1, 0.04).translate(0, 0.5, 0), light(PAL.magenta));
  meter.visible = false;
  g.add(meter);
  built = { pins, balls, dots, meter };
  LANE_PAIRS.forEach((_, k) => setPair(k, null));
}

const m4 = new THREE.Matrix4();
const q = new THREE.Quaternion();
const e = new THREE.Euler();
const v = new THREE.Vector3();
const one = new THREE.Vector3(1, 1, 1);
const none = new THREE.Vector3(0, 0, 0);
const col = new THREE.Color();
const BALL_COL = { you: PAL.magenta, house: PAL.cyan };
const restPins = (): PinS[] => SPOTS.map(([x, z]) => ({ x, z, vx: 0, vz: 0, down: false, out: false, up: true }));
const restBall = { x: START_X, z: -0.4, gutter: false, live: false };

/** Pair `k`'s pins and balls: the game's sides, or racked at rest; `fp` his stance in first person (your ball where it
 * says: in his hand, or on its way from his fingers) */
function setPair(k: number, st: BowlS | null, fp: BowlStance | null = null) {
  const B = built;
  if (!B) return;
  const p = LANE_PAIRS[k];
  const turn = plateTurn('main', p.floor);
  (['you', 'house'] as const).forEach((which, w) => {
    const side = st?.[which];
    const list = side?.pins ?? restPins();
    for (let j = 0; j < 10; j++) {
      const pin = list[j];
      const at = k * 20 + w * 10 + j;
      if (!pin || !pin.up || pin.out) {
        m4.compose(v.set(0, -999, 0), q.identity(), none);
        B.pins.setMatrixAt(at, m4);
        continue;
      }
      const pt = lanePoint(p, which, pin.x, pin.z, BED);
      if (pin.down) {
        // (lying the way it was knocked, on its side: the rules' z down the lane is the plate's x; still, its own way)
        const moving = Math.abs(pin.vx) + Math.abs(pin.vz) > 0.01;
        e.set(Math.PI / 2, turn + (moving ? Math.atan2(pin.vz, pin.vx) : Math.PI / 2 + (j % 3) - 1), 0, 'YXZ');
        q.setFromEuler(e);
        m4.compose(v.set(pt.x, pt.y + PIN * 1.2, pt.z), q, one);
      } else m4.compose(v.set(pt.x, pt.y, pt.z), q.identity(), one);
      B.pins.setMatrixAt(at, m4);
    }
    const ball = side?.ball3 ?? restBall;
    const held = which === 'you' && fp?.ball;
    const shown = !!side && (!!held || ball.live || (ball.z < 0.1 && !(fp && which === 'you')));
    const bp = held || lanePoint(p, which, ball.x, Math.max(ball.z, -0.4), (ball.gutter ? GUTTER_Y : BED) + BALL);
    m4.compose(shown ? v.set(bp.x, bp.y, bp.z) : v.set(0, -999, 0), q.identity(), shown ? one : none);
    B.balls.setMatrixAt(k * 2 + w, m4);
    B.balls.setColorAt(k * 2 + w, col.set(BALL_COL[which]));
  });
  B.pins.instanceMatrix.needsUpdate = B.balls.instanceMatrix.needsUpdate = true;
  if (B.balls.instanceColor) B.balls.instanceColor.needsUpdate = true;
}

const pairOf = (spot: number) => GAME_SPOTS[spot]?.pair ?? null;
let lastPair = -1;
/** First person on the approach (the arcade's last view asked): the ball in his hand (docs/table-fp-plan.md Phase 4) */
let bowlFp = false;
/** His stance on a pair's approach in first person (bowlstance.ts) */
const stanceOn = (p: LanePair, st: BowlS) => bowlStance((x, z, h) => lanePoint(p, 'you', x, z, h), st as unknown as BowlNow);
/** Ten-Pin's game shown on its pair of lanes (`spot`: gamefloors.ts `GAME_SPOTS`); null racks them at rest */
export function showBowl(s: unknown, spot: number) {
  if (!built) return;
  const p = pairOf(spot);
  const k = p ? LANE_PAIRS.indexOf(p) : lastPair;
  if (k < 0) return;
  const st = s as BowlS | null;
  if (!st) {
    setPair(k, null);
    built.dots.count = 0;
    built.meter.visible = false;
    lastPair = -1;
    return;
  }
  lastPair = k;
  const P = LANE_PAIRS[k];
  const fp = bowlFp ? stanceOn(P, st) : null;
  setPair(k, st, fp);
  // (lining up and holding: the line the ball will take, as dots down the lane; the power's bar beside the foul line)
  const lining = st.phase === 'aim' || st.phase === 'power';
  if (lining) {
    const path = pathOf(st.aim, st.phase === 'power' ? st.power : 0.6, st.spin, HEAD - 1, (HEAD - 1) / DOTS).pts;
    let n = 0;
    for (const [x, z] of path) {
      if (n >= DOTS) break;
      const pt = lanePoint(P, 'you', Math.max(-GUTTER, Math.min(GUTTER, x)), z, BED + 0.003);
      m4.compose(v.set(pt.x, pt.y, pt.z), q.identity(), one);
      built.dots.setMatrixAt(n++, m4);
    }
    built.dots.count = n;
    built.dots.instanceMatrix.needsUpdate = true;
  } else built.dots.count = 0;
  built.meter.visible = st.phase === 'power';
  if (built.meter.visible) {
    // (in first person down the lane in its left gutter, where his eye sees it as he walks up)
    if (fp) {
      const m = lanePoint(P, 'you', FP_METER.x, FP_METER.z, GUTTER_Y);
      built.meter.position.set(m.x, m.y, m.z);
    } else {
      const [mx, mz] = onFloor('main', P.floor, FOUL_X - 0.2, P.side * (LANE_Z.you - LANE_W / 2 - 0.12));
      built.meter.position.set(mx, plateY('main', P.floor), mz);
    }
    built.meter.scale.set(1, 0.05 + st.power * 0.6, 1);
  }
}
/** The camera on the lanes: behind your ball as it rolls, on the pins as they fall, behind it at rest between; in first
 * person (`first`) from his eyes on the approach, his stance with it (`bowl`) */
export function bowlCam(s: unknown, spot: number, first = false) {
  bowlFp = first;
  const p = pairOf(spot);
  if (!p) return null;
  const st = s as BowlS | null;
  if (first && st) {
    const fp = stanceOn(p as LanePair, st);
    return { eye: fp.eye, at: fp.at, bowl: fp };
  }
  const b = st?.you.ball3;
  const rolling = !!st && st.phase === 'roll' && !!b;
  return laneView(p as LanePair, rolling && b ? { x: b.x, z: b.live ? Math.max(0, b.z) : HEAD } : null);
}
