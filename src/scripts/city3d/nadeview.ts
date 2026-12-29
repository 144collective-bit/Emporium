/*
 * Grenades on screen (online PvP: only pvp-view.ts makes one). The flight is
 * grenade.ts's, the same as the server's; where one goes off, and whom it
 * hurts, is the server's word.
 *
 * - `throwArm()` is the throw itself, on his free arm, laid over whatever the
 *   rest of him is doing (a gun stays in the other hand): the player's through
 *   walk mode's `layer`, everyone else's by remote.ts.
 * - A blast: a fireball, smoke and rubble in two instanced meshes used round
 *   and round, a scorch on the ground, and a roll of the camera (never its
 *   direction, so it can't pull your aim). No lights are added, which would
 *   make every material in the city start again.
 * - Phones get fewer pieces. Under reduced motion nothing flies or shakes: one
 *   still puff that fades, and the scorch.
 */
import * as THREE from 'three';
import { heardFrom, type Heard } from './finish';
import { BLAST_CARRIES } from './gunsound';
import type { Sfx } from './combat';
import { flyGrenade, grenadeWorld, newGrenade, NADE, type Grenade } from './grenade';
import { bare, moving, toon } from './kit';
import type { Pose } from './skeleton';

/** How big a blast is drawn, to look like its reach (grenade.ts `BLAST`) */
const BIG = 1.25;
/** How long the arm takes (seconds) */
export const THROW_TIME = 0.62;
/** The free arm `t` seconds into a throw: up and back, over the top, and down again */
export function throwArm(P: Pose, t: number) {
  const a = P.arms[1];
  // seconds, forward, out, bend, the shoulders' turn
  const KEYS = [
    [0.14, 2.75, 0.5, 1.75, 0.22],
    [0.27, 1.75, 0.2, 0.15, -0.2],
    [0.4, 0.85, 0.12, 0.2, -0.16],
  ];
  const amt = Math.min(1, t / 0.1, Math.max(0, (THROW_TIME - t) / 0.2));
  let k = KEYS[0];
  for (let i = 0; i < KEYS.length - 1; i++) {
    const [p, q] = [KEYS[i], KEYS[i + 1]];
    if (t < p[0]) break;
    const u = Math.min(1, (t - p[0]) / (q[0] - p[0]));
    k = p.map((n, j) => n + (q[j] - n) * u);
  }
  const mix = (from: number, to: number) => from + (to - from) * amt;
  a.fwd = mix(a.fwd, k[1]);
  a.out = mix(a.out, k[2]);
  a.bend = mix(a.bend, k[3]);
  a.twist = mix(a.twist ?? 0, 0);
  a.wrist = undefined;
  P.twist += k[4] * amt;
}

interface Puff {
  p: THREE.Vector3;
  v: THREE.Vector3;
  t: number;
  life: number;
  from: number;
  to: number;
  smoke: boolean;
}
interface Rock {
  p: THREE.Vector3;
  v: THREE.Vector3;
  life: number;
  size: number;
  floor: number;
}

export interface NadeViewDeps {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  low: boolean;
  reduced: boolean;
  groundAt(x: number, z: number, y: number): number;
  sfx(kind: Sfx, gain?: number, from?: Heard): void;
}

export function createNadeView(d: NadeViewDeps) {
  const MAX = d.low ? { puffs: 28, rocks: 24, marks: 6 } : { puffs: 72, rocks: 70, marks: 14 };
  const world = grenadeWorld();
  const group = moving(new THREE.Group());
  group.name = 'grenades';
  d.scene.add(group);

  const bodyGeo = new THREE.IcosahedronGeometry(NADE.size, 1).scale(1, 1.3, 1);
  const capGeo = new THREE.BoxGeometry(0.035, 0.05, 0.035).translate(0, 0.09, 0);
  const lampGeo = new THREE.IcosahedronGeometry(0.03, 0).translate(0, 0.125, 0);
  const olive = toon('#4d5a2c');
  const steel = toon('#8a8f98');
  const lampOn = new THREE.MeshBasicMaterial({ color: '#ff2030' });
  const lampOff = toon('#3a0a0e');

  const none = new THREE.Matrix4().makeScale(0, 0, 0);
  const pool = (geo: THREE.BufferGeometry, mat: THREE.Material, n: number, ink = false) => {
    const m = new THREE.InstancedMesh(geo, mat, n);
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < n; i++) m.setMatrixAt(i, none);
    group.add(ink ? m : bare(m));
    return m;
  };
  const puffMesh = pool(new THREE.IcosahedronGeometry(0.5, 1), new THREE.MeshBasicMaterial(), MAX.puffs, true);
  const white = new THREE.Color(1, 1, 1);
  for (let i = 0; i < MAX.puffs; i++) puffMesh.setColorAt(i, white);
  const rockMesh = pool(new THREE.IcosahedronGeometry(0.5, 0), toon('#3b3733'), MAX.rocks);
  const markMesh = pool(new THREE.CircleGeometry(0.5, 11).rotateX(-Math.PI / 2), toon('#17130f', { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), MAX.marks);

  const puffs: Puff[] = Array.from({ length: MAX.puffs }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), t: 1, life: 0, from: 0, to: 0, smoke: false }));
  const rocks: Rock[] = Array.from({ length: MAX.rocks }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0, size: 0, floor: 0 }));
  let nextPuff = 0;
  let nextRock = 0;
  let nextMark = 0;
  let shake = 0;
  let clock = 0;

  const flying = new Map<number, { g: Grenade; o: THREE.Group; lamp: THREE.Mesh; heard: number; quiet: number }>();
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const col = new THREE.Color();
  const HOT = [new THREE.Color('#fff6cf'), new THREE.Color('#ffc531'), new THREE.Color('#ff7a1f'), new THREE.Color('#d8321a'), new THREE.Color('#5a2a20')];
  const SMOKE = [new THREE.Color('#8a7a6c'), new THREE.Color('#5d554e'), new THREE.Color('#3f3b38')];
  const rnd = (a: number, b: number) => a + Math.random() * (b - a);
  const near = (p: { x: number; y: number; z: number }, reach: number) => Math.max(0, 1 - Math.hypot(p.x - d.camera.position.x, p.y - d.camera.position.y, p.z - d.camera.position.z) / reach);

  function puff(x: number, y: number, z: number, v: [number, number, number], from: number, to: number, life: number, smoke: boolean) {
    const b = puffs[nextPuff];
    nextPuff = (nextPuff + 1) % MAX.puffs;
    b.p.set(x, y, z);
    b.v.set(...v);
    Object.assign(b, { t: 0, life, from, to, smoke });
  }
  function drop(id: number) {
    const n = flying.get(id);
    if (n) group.remove(n.o);
    flying.delete(id);
  }

  return {
    /** In the air or lying about (for the headless checks) */
    get flying() {
      return flying.size;
    },
    /** The nearest grenade to a point within `reach` tiles, or null: the warning */
    close(x: number, y: number, z: number, reach: number): { x: number; z: number } | null {
      let best: { x: number; z: number } | null = null;
      for (const { g, quiet } of flying.values()) {
        if (g.t < quiet) continue;
        const r = Math.hypot(g.p.x - x, g.p.y - y, g.p.z - z);
        if (r < reach) {
          reach = r;
          best = g.p;
        }
      }
      return best;
    },
    /** `mine`: our own, no warning of it till it's had time to get away */
    thrown(id: number, mine: boolean, p: [number, number, number], v: [number, number, number]) {
      drop(id);
      const o = new THREE.Group();
      const lamp = new THREE.Mesh(lampGeo, lampOff);
      o.add(new THREE.Mesh(bodyGeo, olive), new THREE.Mesh(capGeo, steel), lamp);
      o.position.set(...p);
      group.add(o);
      flying.set(id, { g: newGrenade({ x: p[0], y: p[1], z: p[2] }, { x: v[0], y: v[1], z: v[2] }), o, lamp, heard: 0, quiet: mine ? 1.2 : 0 });
      d.sfx('whoosh', near(o.position, 25) * 0.8);
    },
    blast(id: number, x: number, y: number, z: number) {
      drop(id);
      const at = { x, y, z };
      const look = d.camera.matrixWorld.elements;
      const from = heardFrom(x - d.camera.position.x, z - d.camera.position.z, look[0], look[2]);
      const dist = Math.hypot(x - d.camera.position.x, y - d.camera.position.y, z - d.camera.position.z);
      // Its bang from where it went off (gunsound.ts), and close by a rumble under it that's all round him
      if (dist < BLAST_CARRIES) d.sfx('boom', 1, { ...from, dist });
      d.sfx('thunder', near(at, 45) * 0.3);
      const floor = d.groundAt(x, z, y + 0.2);
      if (y - floor < 1) {
        q.setFromAxisAngle(sc.set(0, 1, 0), Math.random() * 6);
        markMesh.setMatrixAt(nextMark, m4.compose(new THREE.Vector3(x, floor + 0.006 + nextMark * 0.0008, z), q, sc.setScalar(rnd(2.1, 2.7) * BIG)));
        markMesh.instanceMatrix.needsUpdate = true;
        nextMark = (nextMark + 1) % MAX.marks;
      }
      if (d.reduced) return puff(x, y + 0.5, z, [0, 0, 0], 1.6 * BIG, 1.6 * BIG, 0.7, true);
      shake = Math.max(shake, near(at, 16 * BIG) ** 2);
      puff(x, y + 0.3, z, [0, 0.5, 0], 0.8 * BIG, 3 * BIG, 0.38, false);
      for (let i = 0; i < (d.low ? 5 : 12); i++) {
        const a = Math.random() * Math.PI * 2;
        const s = rnd(1.5, 4.5) * BIG;
        puff(x, y + 0.25, z, [Math.cos(a) * s, rnd(1, 4.5), Math.sin(a) * s], rnd(0.4, 0.7) * BIG, rnd(0.9, 1.6) * BIG, rnd(0.45, 0.8), false);
      }
      for (let i = 0; i < (d.low ? 4 : 10); i++) {
        const a = Math.random() * Math.PI * 2;
        const s = rnd(0.4, 1.8) * BIG;
        puff(x + Math.cos(a) * 0.4, y + rnd(0.2, 0.9), z + Math.sin(a) * 0.4, [Math.cos(a) * s, rnd(0.7, 1.9), Math.sin(a) * s], rnd(0.3, 0.6) * BIG, rnd(0.8, 1.6) * BIG, rnd(1.2, 2.2), true);
      }
      for (let i = 0; i < (d.low ? 8 : 22); i++) {
        const r = rocks[nextRock];
        nextRock = (nextRock + 1) % MAX.rocks;
        const a = Math.random() * Math.PI * 2;
        const s = rnd(2, 8) * BIG;
        r.p.set(x, y + 0.1, z);
        r.v.set(Math.cos(a) * s, rnd(3, 8.5), Math.sin(a) * s);
        r.life = rnd(1.6, 3);
        r.size = rnd(0.04, 0.13);
        r.floor = floor;
      }
    },
    /** After walk mode has placed the camera */
    update(dt: number) {
      clock += dt;
      for (const [id, n] of flying) {
        const out = flyGrenade(n.g, dt, world);
        // (its thrower left, or the word's late: it waits a moment for the blast, then goes)
        if (out && (n.g.owed > 1.5 || dt <= 0)) {
          drop(id);
          continue;
        }
        n.o.position.set(n.g.p.x, n.g.p.y, n.g.p.z);
        if (!n.g.still && !d.reduced) n.o.rotation.set(n.g.t * 9, n.g.t * 5, 0);
        // (quicker as the fuse runs down; under reduced motion it's simply lit)
        const left = Math.max(0, NADE.fuse - n.g.t);
        n.lamp.material = d.reduced || Math.sin((clock * 6) / (0.35 + left * 0.4)) > 0 ? lampOn : lampOff;
        if (n.g.bounces > n.heard) {
          n.heard = n.g.bounces;
          d.sfx('hitMetal', near(n.g.p, 22) * 0.5);
        }
      }
      let any = false;
      puffs.forEach((b, i) => {
        if (b.life <= 0) return;
        any = true;
        b.t += dt / b.life;
        if (b.t >= 1) {
          b.life = 0;
          puffMesh.setMatrixAt(i, none);
          return;
        }
        b.v.multiplyScalar(Math.exp(-(b.smoke ? 1.6 : 4) * dt));
        b.p.addScaledVector(b.v, dt);
        // (grown fast, then eaten away to nothing: solid shapes, so no see-through layers to draw over each other)
        const grow = 1 - (1 - b.t) ** 3;
        const gone = b.t < 0.55 ? 1 : 1 - ((b.t - 0.55) / 0.45) ** 2;
        puffMesh.setMatrixAt(i, m4.compose(b.p, q.identity(), sc.setScalar((b.from + (b.to - b.from) * grow) * gone)));
        const ramp = b.smoke ? SMOKE : HOT;
        const k = b.t * (ramp.length - 1);
        const j = Math.min(ramp.length - 2, Math.floor(k));
        puffMesh.setColorAt(i, col.copy(ramp[j]).lerp(ramp[j + 1], k - j));
      });
      if (any) {
        puffMesh.instanceMatrix.needsUpdate = true;
        puffMesh.instanceColor!.needsUpdate = true;
      }
      any = false;
      rocks.forEach((r, i) => {
        if (r.life <= 0) return;
        any = true;
        r.life -= dt;
        r.v.y -= 14 * dt;
        r.p.addScaledVector(r.v, dt);
        if (r.p.y < r.floor + r.size / 2) {
          r.p.y = r.floor + r.size / 2;
          r.v.set(r.v.x * 0.4, r.v.y < -2 ? -r.v.y * 0.3 : 0, r.v.z * 0.4);
        }
        q.setFromAxisAngle(sc.set(0.6, 0.8, 0), r.life * 7);
        rockMesh.setMatrixAt(i, r.life <= 0 ? none : m4.compose(r.p, q, sc.setScalar(r.size * Math.min(1, r.life * 3))));
      });
      if (any) rockMesh.instanceMatrix.needsUpdate = true;
      if (shake > 0.01) {
        d.camera.rotateZ(Math.sin(clock * 47) * shake * 0.05);
        shake *= Math.exp(-5 * dt);
      }
    },
    clear() {
      for (const id of [...flying.keys()]) drop(id);
      shake = 0;
      for (const b of [...puffs, ...rocks]) b.life = 0;
      for (const [m, n] of [[puffMesh, MAX.puffs], [rockMesh, MAX.rocks], [markMesh, MAX.marks]] as const) {
        for (let i = 0; i < n; i++) m.setMatrixAt(i, none);
        m.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
