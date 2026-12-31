/*
 * Blood and bodies for online PvP (docs/multiplayer-plan.md "PvP"; the owner's
 * call, 2026-12-27: full gore, no filter), in the city's own style: flat toon
 * red, hard edges, no textures. Only pvp-view.ts makes one, so nobody who
 * isn't online downloads it.
 *
 * - What came off is the server's word (pvp-sim.ts `GORE`); here it's drawn:
 *   the bone is shut (skinned clothes go with it), a stump put on the joint
 *   above, and the limb thrown off as a piece of its own.
 * - Drops, meat and stains are one instanced mesh each, reused round and
 *   round: three draw calls however much blood there is, plus the bodies.
 * - A drop leaves a stain where it lands; a shot also throws a stain on a wall
 *   close behind (its slope read from three rays); a body lies in a pool that
 *   spreads. Bodies stay `BODY_STAY` seconds, the oldest going first past the
 *   cap, and sink away.
 * - Phones get fewer of everything. Under reduced motion nothing flies: the
 *   body lies where it fell, in its pool.
 */
import * as THREE from 'three';
import { bare, moving, toon } from './kit';
import { createDegen, loadHeads, lookOutfit, headsReady, type Degen } from './character';
import { FIGURE_SCALE } from './figure';
import { GORE, ZONE, type Zone } from './pvp-sim';
import type { BoneName } from './skeleton';
import type { Look } from '../net/profile-data';

const S = FIGURE_SCALE;
const RED = '#a30812';
const DARK = '#6d040b';
const BONE = '#e9dcc3';
const BODY_STAY = 25;
const G = 9;
const UP = new THREE.Vector3(0, 1, 0);

export interface GoreDeps {
  scene: THREE.Scene;
  low: boolean;
  reduced: boolean;
  groundAt(x: number, z: number, y: number): number;
  rayWorld(from: THREE.Vector3, dir: THREE.Vector3, max: number): number;
}
export interface Death {
  look: Look;
  x: number;
  y: number;
  z: number;
  face: number;
  /** Where the shot landed and which way it was going */
  at: THREE.Vector3;
  dir: THREE.Vector3;
  zone: Zone;
  off: number;
  /** A neck snapped (finish.ts): no blood, and the head hangs */
  neck?: boolean;
}

/** A blot with a ragged edge and a few drops thrown clear of it, flat (y up), about 1 across */
function blot() {
  const r = [0.42, 0.33, 0.47, 0.36, 0.4, 0.5, 0.31, 0.44, 0.35, 0.49, 0.38, 0.3, 0.46, 0.37];
  const s = new THREE.Shape(r.map((k, i) => new THREE.Vector2(Math.cos((i / r.length) * Math.PI * 2) * k, Math.sin((i / r.length) * Math.PI * 2) * k)));
  const spots: [number, number, number][] = [
    [0.58, 0.2, 0.05],
    [-0.5, 0.42, 0.065],
    [0.1, -0.62, 0.045],
    [-0.62, -0.2, 0.035],
  ];
  const drops = spots.map(([x, y, k]) => new THREE.Shape().absarc(x, y, k, 0, Math.PI * 2, false) as THREE.Shape);
  return new THREE.ShapeGeometry([s, ...drops], 5).rotateX(-Math.PI / 2);
}

interface Bit {
  p: THREE.Vector3;
  v: THREE.Vector3;
  size: number;
  life: number;
  spin: number;
  /** The ground under it, read on its way down */
  floor: number;
}
interface Limb {
  g: THREE.Group;
  v: THREE.Vector3;
  spin: THREE.Vector3;
  floor: number;
  still: boolean;
  drip: number;
}
interface Body {
  fig: Degen;
  t: number;
  /** How far it's gone over, and how fast */
  tip: number;
  w: number;
  axis: THREE.Vector3;
  yaw: THREE.Quaternion;
  slide: THREE.Vector3;
  vy: number;
  limbs: Limb[];
  /** Stumps still pumping: where, and for how long */
  spurts: { on: THREE.Object3D; t: number; next: number }[];
  pooled: boolean;
  off: number;
  /** Its neck broken: the head hangs round the wrong way */
  neck: boolean;
}

const PARTS: { bit: number; up: BoneName; low: BoneName; arm: boolean }[] = [
  { bit: GORE.armL, up: 'armL', low: 'foreL', arm: true },
  { bit: GORE.armR, up: 'armR', low: 'foreR', arm: true },
  { bit: GORE.legL, up: 'legL', low: 'shinL', arm: false },
  { bit: GORE.legR, up: 'legR', low: 'shinR', arm: false },
];

export function createGore(d: GoreDeps) {
  const MAX = d.low ? { drops: 90, meat: 24, stains: 60, bodies: 3 } : { drops: 260, meat: 70, stains: 200, bodies: 8 };
  const red = toon(RED);
  const dark = toon(DARK);
  const bone = toon(BONE);
  // (over the ground it lies on, whatever that is: lifted a hair and drawn nearer in depth)
  const stainMat = toon(DARK, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide });
  const group = moving(new THREE.Group());
  group.name = 'gore';
  d.scene.add(group);
  const pool = (geo: THREE.BufferGeometry, mat: THREE.Material, n: number, ink: boolean) => {
    const m = new THREE.InstancedMesh(geo, mat, n);
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const none = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < n; i++) m.setMatrixAt(i, none);
    if (!ink) bare(m);
    group.add(m);
    return m;
  };
  const dropMesh = pool(new THREE.IcosahedronGeometry(0.5, 0), red, MAX.drops, false);
  const meatMesh = pool(new THREE.IcosahedronGeometry(0.5, 0).scale(1, 0.7, 1.3), red, MAX.meat, true);
  const stainMesh = pool(blot(), stainMat, MAX.stains, false);
  meatMesh.castShadow = true;
  stainMesh.receiveShadow = true;

  const bits = (n: number): Bit[] => Array.from({ length: n }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), size: 0, life: 0, spin: 0, floor: -1e9 }));
  const drops = bits(MAX.drops);
  const meat = bits(MAX.meat);
  let nextDrop = 0;
  let nextMeat = 0;
  let nextStain = 0;
  /** Pools still spreading */
  const growing: { i: number; at: THREE.Vector3; q: THREE.Quaternion; size: number; to: number }[] = [];
  const bodies: Body[] = [];
  let frame = 0;

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const q2 = new THREE.Quaternion();
  const v = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const rnd = (a: number, b: number) => a + Math.random() * (b - a);

  function stain(at: THREE.Vector3, normal: THREE.Vector3, size: number, to = 0) {
    const i = nextStain;
    nextStain = (nextStain + 1) % MAX.stains;
    const g = growing.findIndex((o) => o.i === i);
    if (g >= 0) growing.splice(g, 1);
    const turn = new THREE.Quaternion().setFromUnitVectors(UP, normal).multiply(q.setFromAxisAngle(UP, Math.random() * Math.PI * 2));
    // (each a hair over the last, so two never share a plane)
    const p = at.clone().addScaledVector(normal, 0.008 + (i % 12) * 0.0008);
    stainMesh.setMatrixAt(i, m4.compose(p, turn, sc.setScalar(size)));
    stainMesh.instanceMatrix.needsUpdate = true;
    if (to > size) growing.push({ i, at: p, q: turn, size, to });
  }
  function drop(at: THREE.Vector3, dir: THREE.Vector3, speed: number, wide: number, size: number) {
    if (d.reduced) return;
    const b = drops[nextDrop];
    nextDrop = (nextDrop + 1) % MAX.drops;
    b.p.copy(at);
    b.v.copy(dir).multiplyScalar(speed * rnd(0.35, 1)).add(v2.set(rnd(-wide, wide), rnd(-wide * 0.3, wide), rnd(-wide, wide)));
    b.size = size * rnd(0.5, 1.2);
    b.life = 2.5;
    b.floor = -1e9;
  }
  function chunk(at: THREE.Vector3, dir: THREE.Vector3, speed: number) {
    if (d.reduced) return;
    const b = meat[nextMeat];
    nextMeat = (nextMeat + 1) % MAX.meat;
    b.p.copy(at);
    b.v.copy(dir).multiplyScalar(speed * rnd(0.2, 1)).add(v2.set(rnd(-1.6, 1.6), rnd(0.8, 3), rnd(-1.6, 1.6)));
    b.size = rnd(0.03, 0.075);
    b.life = BODY_STAY * rnd(0.6, 1);
    b.spin = rnd(-12, 12);
    b.floor = -1e9;
  }
  /** Blood on whatever's close behind: where the shot's way meets it, lying on its slope */
  function wall(at: THREE.Vector3, dir: THREE.Vector3, size: number) {
    const reach = 2.6;
    const t = d.rayWorld(at, dir, reach);
    if (t >= reach - 0.01) return;
    const side = v.crossVectors(dir, UP);
    if (side.lengthSq() < 0.01) return;
    side.normalize();
    const up = new THREE.Vector3().crossVectors(side, dir).normalize();
    const p0 = at.clone().addScaledVector(dir, t);
    const beside = (by: THREE.Vector3) => {
      const from = at.clone().addScaledVector(by, 0.06);
      return from.addScaledVector(dir, d.rayWorld(from, dir, reach + 0.6));
    };
    const a = beside(side).sub(p0);
    const b = beside(up).sub(p0);
    const n = a.cross(b);
    // (one of the three went past an edge: nothing flat to lie on)
    if (n.lengthSq() < 1e-8 || a.length() > 1) return;
    n.normalize();
    if (n.dot(dir) > 0) n.negate();
    if (-n.dot(dir) < 0.15) return;
    stain(p0, n, size);
  }

  /** A limb of its own, in the colours of what it wore, red at the end it came off */
  function limb(look: Look, arm: boolean): THREE.Group {
    const o = lookOutfit(look);
    const g = moving(new THREE.Group());
    const len = arm ? 0.2 : 0.27;
    const r = arm ? 0.036 : 0.05;
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, y: number, z = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(0, y, z);
      m.castShadow = true;
      g.add(m);
    };
    add(new THREE.CapsuleGeometry(r, len, 3, 8), toon(arm ? o.top : o.bottom), 0);
    if (arm) add(new THREE.SphereGeometry(0.04, 8, 6), toon(o.skin ?? '#c68a5e'), -len / 2 - 0.05);
    else add(new THREE.BoxGeometry(0.085, 0.07, 0.19), toon(o.shoes), -len / 2 - 0.05, 0.045);
    add(new THREE.SphereGeometry(r * 1.12, 8, 6), red, len / 2 + 0.005);
    add(new THREE.CylinderGeometry(0.013, 0.013, 0.07, 6), bone, len / 2 + 0.05);
    g.scale.setScalar(S);
    return g;
  }
  function throwLimb(b: Body, look: Look, part: (typeof PARTS)[number], from: THREE.Object3D, dir: THREE.Vector3) {
    const g = limb(look, part.arm);
    from.getWorldPosition(g.position);
    g.rotation.set(rnd(-1, 1), rnd(0, 6), rnd(-1, 1));
    group.add(g);
    const l: Limb = { g, v: dir.clone().multiplyScalar(rnd(1.4, 3)).add(v.set(rnd(-1.2, 1.2), rnd(1.6, 3.2), rnd(-1.2, 1.2))), spin: new THREE.Vector3(rnd(-9, 9), rnd(-5, 5), rnd(-9, 9)), floor: 0, still: false, drip: 0 };
    if (d.reduced) {
      g.position.x += dir.x * 0.5;
      g.position.z += dir.z * 0.5;
      rest(l);
    }
    b.limbs.push(l);
  }
  function rest(l: Limb) {
    const p = l.g.position;
    p.y = d.groundAt(p.x, p.z, p.y) + 0.035;
    l.g.rotation.set(Math.PI / 2, 0, l.g.rotation.z);
    l.still = true;
    stain(v.set(p.x, p.y - 0.035, p.z), UP, 0.22);
  }

  /** Shut a bone away and cap the joint it hung from */
  function sever(b: Body, name: BoneName, size: number, spurt: number) {
    const bn = b.fig.rig.bones[name];
    const on = bn.parent!;
    const stump = new THREE.Group();
    stump.position.copy(bn.position);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(size, 8, 6), red);
    const nub = new THREE.Mesh(new THREE.SphereGeometry(size * 0.45, 6, 5), bone);
    // (the bone's end, out past the red, the way the limb went)
    nub.position.copy(name === 'head' ? v.set(0, size * 0.75, 0) : v.set(0, -size * 0.75, 0));
    stump.add(cap, nub);
    on.add(stump);
    bn.scale.setScalar(0.0001);
    if (!d.reduced) b.spurts.push({ on: stump, t: spurt, next: 0 });
  }

  /** The figure limp: its arms thrown out and its knees gone, more so the further it's fallen */
  function limp(b: Body, k: number) {
    const P = b.fig.pose;
    P.lean = 0.25 * (1 - k);
    P.headPitch = -0.35 * k;
    P.headYaw = b.neck ? 1.75 : 0.5 * k;
    P.headRoll = b.neck ? 0.5 : 0;
    Object.assign(P.arms[0], { fwd: 0.4 + 0.5 * k, out: 0.3 + 0.9 * k, bend: 0.5 });
    Object.assign(P.arms[1], { fwd: 0.2 + 0.2 * k, out: 0.2 + 1.2 * k, bend: 0.8 });
    const buckle = Math.sin(Math.min(1, k * 1.4) * Math.PI) * 0.8;
    Object.assign(P.legs[0], { fwd: buckle * 0.7 + 0.1 * k, out: 0.05 + 0.2 * k, bend: buckle + 0.25 * k });
    Object.assign(P.legs[1], { fwd: buckle * 0.5, out: 0.05 + 0.12 * k, bend: buckle * 1.1 + 0.5 * k });
    P.bob = -buckle * 0.12;
    P.grip = [0.25, 0.25];
    b.fig.update();
  }
  function lay(b: Body) {
    const g = b.fig.g;
    g.quaternion.copy(q.setFromAxisAngle(b.axis, b.tip)).multiply(b.yaw);
  }
  function drop1(b: Body) {
    group.remove(b.fig.g);
    b.fig.dispose();
    for (const l of b.limbs) {
      group.remove(l.g);
      l.g.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    }
  }

  function flow(pts: Bit[], mesh: THREE.InstancedMesh, dt: number, isMeat: boolean) {
    let any = false;
    for (let i = 0; i < pts.length; i++) {
      const b = pts[i];
      if (b.life <= 0) continue;
      any = true;
      b.life -= dt;
      const moves = b.v.lengthSq() > 0;
      if (moves) {
        b.v.y -= G * dt;
        b.p.addScaledVector(b.v, dt);
        // (every few frames, a few of them at a time: the ground costs more to read than a drop does to move)
        if (b.v.y < 0 && (b.floor < -1e8 || (i + frame) % 4 === 0)) b.floor = d.groundAt(b.p.x, b.p.z, b.p.y + 0.2);
        const floor = b.floor;
        if (b.p.y < floor + b.size * 0.4) {
          b.p.y = floor + b.size * 0.4;
          if (!isMeat) {
            stain(v.set(b.p.x, floor, b.p.z), UP, b.size * rnd(2.2, 4.5));
            b.life = 0;
          } else if (Math.abs(b.v.y) > 1.2) {
            b.v.set(b.v.x * 0.45, -b.v.y * 0.3, b.v.z * 0.45);
          } else {
            b.v.set(0, 0, 0);
            stain(v.set(b.p.x, floor, b.p.z), UP, b.size * 2.6);
          }
        }
      }
      if (b.life <= 0) m4.makeScale(0, 0, 0);
      else {
        // (drops stretch the way they fly)
        if (!isMeat && moves) {
          q.setFromUnitVectors(UP, v.copy(b.v).normalize());
          sc.set(b.size, b.size * (1 + Math.min(2.2, b.v.length() * 0.35)), b.size);
        } else {
          q.setFromAxisAngle(v.set(0.6, 0.8, 0).normalize(), moves ? b.spin * b.life : b.spin);
          sc.setScalar(b.size * Math.min(1, b.life * 2));
        }
        m4.compose(b.p, q, sc);
      }
      mesh.setMatrixAt(i, m4);
    }
    if (any) mesh.instanceMatrix.needsUpdate = true;
  }

  return {
    get bodies() {
      return bodies.length;
    },
    /** A shot lands: a spray out of the far side, a little back at the shooter, more the harder it hits */
    hit(at: THREE.Vector3, dir: THREE.Vector3, damage: number, zone: Zone) {
      const n = Math.round(Math.min(26, 5 + damage * 0.3) * (d.low ? 0.45 : 1));
      for (let i = 0; i < n; i++) drop(at, dir, 4.2, 0.9, 0.032);
      const back = v.copy(dir).negate().clone();
      for (let i = 0; i < n / 4; i++) drop(at, back, 1.6, 0.7, 0.022);
      if (d.reduced) stain(v.set(at.x, d.groundAt(at.x, at.z, at.y), at.z), UP, 0.15);
      wall(at, dir, zone === ZONE.head ? 0.55 : 0.2 + Math.min(0.45, damage * 0.006));
    },
    /** Someone dies: their body, what came off it, and the mess */
    async death(k: Death): Promise<void> {
      const o = lookOutfit(k.look);
      if (!headsReady(o)) await loadHeads().catch(() => {});
      const fig = createDegen(o);
      fig.g.scale.setScalar(S);
      fig.g.position.set(k.x, k.y, k.z);
      if (fig.held) fig.held.visible = false;
      group.add(fig.g);
      const flat = new THREE.Vector3(k.dir.x, 0, k.dir.z);
      if (flat.lengthSq() < 0.01) flat.set(-Math.sin(k.face), 0, -Math.cos(k.face));
      flat.normalize();
      // (something close behind: they go down the other way, not through it)
      if (d.rayWorld(v.set(k.x, k.y + 0.5, k.z), flat, 1) < 0.95) flat.negate();
      const hard = k.off & GORE.burst ? 2.6 : k.off ? 1.8 : 1.1;
      const b: Body = {
        fig,
        t: 0,
        tip: 0.05,
        w: hard,
        axis: new THREE.Vector3().crossVectors(UP, flat).normalize(),
        yaw: new THREE.Quaternion().setFromAxisAngle(UP, k.face),
        slide: flat.clone().multiplyScalar(d.reduced ? 0 : hard * 0.9),
        vy: 0,
        limbs: [],
        spurts: [],
        // (no blood from a neck)
        pooled: k.neck === true,
        off: k.off,
        neck: k.neck === true,
      };
      limp(b, 0);
      lay(b);
      fig.g.updateMatrixWorld(true);
      if (k.off & GORE.head) {
        const head = fig.rig.bones.head.getWorldPosition(new THREE.Vector3());
        head.y += 0.08;
        sever(b, 'head', 0.055, 2.6);
        for (let i = 0; i < (d.low ? 5 : 12); i++) chunk(head, k.dir, 3);
        for (let i = 0; i < (d.low ? 14 : 40); i++) drop(head, k.dir, 4.5, 2, 0.036);
      }
      for (const part of PARTS) {
        if (!(k.off & part.bit)) continue;
        // (a burst takes it at the shoulder or the hip; a rifle's round at the elbow or the knee)
        const name = k.off & GORE.burst ? part.up : part.low;
        throwLimb(b, k.look, part, fig.rig.bones[name], k.dir);
        sever(b, name, part.arm ? 0.042 : 0.058, 2);
      }
      if (k.off & GORE.burst) {
        const wound = new THREE.Mesh(new THREE.SphereGeometry(0.1, 9, 7).scale(1.1, 1.2, 0.8), dark);
        wound.position.set(0, 0.22, 0.05);
        fig.torso.add(wound);
        for (let i = 0; i < (d.low ? 10 : 26); i++) chunk(k.at, k.dir, 4);
        for (let i = 0; i < (d.low ? 20 : 60); i++) drop(k.at, k.dir, 5, 2.4, 0.04);
      }
      if (!k.neck) wall(k.at, k.dir, k.off ? 1 : 0.6);
      bodies.push(b);
      while (bodies.length > MAX.bodies) drop1(bodies.shift()!);
      if (d.reduced) {
        b.tip = Math.PI / 2;
        b.w = 0;
        limp(b, 1);
        fig.g.position.y = d.groundAt(k.x, k.z, k.y);
      }
    },
    update(dt: number) {
      if (dt <= 0 && !d.reduced) return;
      const step = Math.min(dt, 0.05);
      frame++;
      flow(drops, dropMesh, step, false);
      flow(meat, meatMesh, step, true);
      for (let i = growing.length - 1; i >= 0; i--) {
        const g = growing[i];
        g.size = d.reduced ? g.to : g.size + (g.to - g.size) * Math.min(1, step * 0.35);
        stainMesh.setMatrixAt(g.i, m4.compose(g.at, g.q, sc.setScalar(g.size)));
        stainMesh.instanceMatrix.needsUpdate = true;
        if (g.to - g.size < 0.02) growing.splice(i, 1);
      }
      for (let i = bodies.length - 1; i >= 0; i--) {
        const b = bodies[i];
        b.t += Math.max(step, d.reduced ? 1 / 60 : 0);
        const p = b.fig.g.position;
        const floor = d.groundAt(p.x, p.z, p.y + 0.2);
        // (shot out of the sky, or off a roof: down first)
        if (p.y > floor + 0.02) {
          b.vy -= G * step;
          p.y = Math.max(floor, p.y + b.vy * step);
        } else if (b.t < BODY_STAY) {
          p.y = floor;
          b.vy = 0;
        }
        if (b.tip < Math.PI / 2 || b.w !== 0) {
          b.w += (1.6 + 10 * Math.sin(b.tip)) * step;
          b.tip += b.w * step;
          if (b.tip >= Math.PI / 2) {
            b.tip = Math.PI / 2;
            b.w = b.w > 2.4 && !d.reduced ? -b.w * 0.16 : 0;
          }
          if (b.slide.lengthSq() > 0.001) {
            // (no further than the wall behind)
            const s = b.slide.length() * step;
            if (d.rayWorld(v.set(p.x, p.y + 0.35, p.z), v2.copy(b.slide).normalize(), 1) > 0.7 + s) p.addScaledVector(b.slide, step);
            b.slide.multiplyScalar(Math.exp(-2.6 * step));
          }
          limp(b, Math.min(1, b.tip / (Math.PI / 2)));
        } else if (!b.pooled && p.y <= floor + 0.02) {
          b.pooled = true;
          b.fig.g.updateMatrixWorld(true);
          const c = b.fig.rig.bones[b.off & GORE.head ? 'neck' : 'chest'].getWorldPosition(new THREE.Vector3());
          c.y = d.groundAt(c.x, c.z, p.y + 0.2);
          stain(c, UP, 0.25, b.off ? 1.7 : 1.15);
        }
        lay(b);
        // (on its back or front: up by half its own thickness)
        if (p.y <= floor + 0.001) p.y = floor + Math.sin(b.tip) * 0.06;
        for (const s of b.spurts) {
          s.t -= step;
          s.next -= step;
          if (s.t <= 0 || s.next > 0) continue;
          // (in beats, weaker each time)
          s.next = 0.03 + (Math.sin(b.t * 9) > 0 ? 0 : 0.1);
          s.on.getWorldPosition(v);
          const from = v.clone();
          s.on.getWorldQuaternion(q2);
          const way = new THREE.Vector3(0, s.on.parent === b.fig.rig.bones.neck ? 1 : -1, 0).applyQuaternion(q2);
          for (let n = 0; n < (d.low ? 1 : 3); n++) drop(from, way, 1.2 + s.t, 0.35, 0.03);
        }
        for (const l of b.limbs) {
          if (l.still) continue;
          l.v.y -= G * step;
          const lp = l.g.position;
          lp.addScaledVector(l.v, step);
          l.g.rotation.x += l.spin.x * step;
          l.g.rotation.y += l.spin.y * step;
          l.g.rotation.z += l.spin.z * step;
          l.drip -= step;
          if (l.drip <= 0) {
            l.drip = 0.05;
            drop(lp, UP, 0.2, 0.3, 0.026);
          }
          const f = d.groundAt(lp.x, lp.z, lp.y + 0.2) + 0.035;
          if (lp.y < f) {
            lp.y = f;
            if (l.v.y < -1.4) {
              l.v.set(l.v.x * 0.5, -l.v.y * 0.32, l.v.z * 0.5);
              l.spin.multiplyScalar(0.5);
              stain(v.set(lp.x, f - 0.035, lp.z), UP, 0.16);
            } else rest(l);
          }
        }
        if (b.t > BODY_STAY) {
          p.y = floor + 0.06 - (b.t - BODY_STAY) * 0.18;
          for (const l of b.limbs) l.g.position.y -= 0.12 * step;
          if (b.t > BODY_STAY + 1.6) {
            drop1(b);
            bodies.splice(i, 1);
          }
        }
      }
    },
    /** Out of the city: the bodies and the blood go */
    clear() {
      for (const b of bodies.splice(0)) drop1(b);
      growing.length = 0;
      m4.makeScale(0, 0, 0);
      for (const [mesh, n] of [[dropMesh, MAX.drops], [meatMesh, MAX.meat], [stainMesh, MAX.stains]] as const) {
        for (let i = 0; i < n; i++) mesh.setMatrixAt(i, m4);
        mesh.instanceMatrix.needsUpdate = true;
      }
      for (const b of [...drops, ...meat]) b.life = 0;
    },
  };
}
export type Gore = ReturnType<typeof createGore>;
