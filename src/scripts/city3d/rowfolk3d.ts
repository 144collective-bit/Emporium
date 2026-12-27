/*
 * Tallow Row's people (docs/lot9-story-plan.md Phase 3; tallowrow.ts `FOLK` has who and where): one sweeping, one at the
 * window boxes with a can, one on a bench; and once everyone's home, two talking, another on a bench, and whoever the
 * boots belonged to at their door. They look up as he comes by, and nod. In the Row's own chunk (tallowrow3d.ts).
 */
import * as THREE from 'three';
import { Batch, toon } from './kit';
import { createDegen, HIP_HEIGHT, reachArm, torsoFrame, type Degen } from './character';
import { FIGURE_SCALE } from './skeleton';
import { chatPose, idlePose, sitPose } from './poses';
import type { Outfit } from './wardrobe';
import { FOLK, folkYaw, nodAt, NOTICE, ROW_Y, spot, type RowPerson } from './tallowrow';

const WEARS: Record<string, Outfit> = {
  sweeper: { kind: 'waistcoat', top: '#6a5140', bottom: '#3c3a44', shoes: '#2a201b', shirt: '#d9cdb4', face: true, skin: '#8a5a3e', hair: '#3a302c', cut: 'crop', height: 1.02 },
  waterer: { kind: 'chore', top: '#5d7063', bottom: '#4a4038', shoes: '#33271f', face: true, skin: '#e0b592', hair: '#b9b2ac', cut: 'bun', headShape: 'round', height: 0.93 },
  sitter: { kind: 'shirt', top: '#a8705a', bottom: '#3a4152', shoes: '#2a201b', face: true, skin: '#c99a78', beanie: '#7a6a4a', skully: true, height: 0.98 },
  talker: { kind: 'overcoat', top: '#55505e', bottom: '#2f2c36', shoes: '#241c18', shirt: '#d9cdb4', tie: '#6a3a40', face: true, skin: '#6e4632', hair: '#26201e', cut: 'twists', height: 1.03 },
  listener: { kind: 'chore', top: '#8a5f42', bottom: '#3f4a58', shoes: '#2a201b', face: true, skin: '#d8a884', hair: '#7a4a2c', cut: 'long', height: 0.95 },
  second: { kind: 'waistcoat', top: '#4c5a70', bottom: '#4a4038', shoes: '#241c18', shirt: '#e6dcc6', face: true, skin: '#a8714e', hair: '#d6d3dc', cut: 'buzz', height: 0.97 },
  boots: { kind: 'shirt', top: '#c0a878', bottom: '#4a4038', shoes: '#8a4a3a', face: true, skin: '#c08a66', hair: '#54382a', cut: 'curls', height: 1 },
};
/** The bench's seat over the cobbles (tallowrow3d.ts `thing()`) */
const SEAT = 0.335;
/** The most a head turns to him (radians) */
const TURN = 1.05;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

interface One {
  p: RowPerson;
  g: THREE.Group;
  d: Degen;
  x: number;
  z: number;
  ry: number;
  seed: number;
  yaw: number;
  /** When they saw him, by the clock they're posed by (null: they haven't, or he's been gone a while) */
  saw: number | null;
  /** What's in their hands, moved with them */
  tool?: (t: number) => void;
}

const frame = new THREE.Matrix4();
const at = new THREE.Vector3();
/** Both hands (or one) on places of the figure's own (its feet at 0, its front +z) */
function hold(d: Degen, hands: readonly [0 | 1, THREE.Vector3][]) {
  torsoFrame(d.pose, frame).invert();
  for (const [i, v] of hands) reachArm(d.pose, i, at.copy(v).applyMatrix4(frame));
  d.pose.grip = [1, 1];
}

/** A broom, swept from side to side in front of them */
function broom(o: One) {
  const b = new Batch();
  b.add(new THREE.CylinderGeometry(0.018, 0.018, 1.12, 6).translate(0, 0.68, 0), toon('#8a6a44'));
  b.add(new THREE.CylinderGeometry(0.035, 0.1, 0.17, 8).scale(1.3, 1, 0.6).translate(0, 0.085, 0), toon('#c8a860'));
  const g = new THREE.Group();
  b.build(g, { cast: true });
  o.d.g.add(g);
  const up = new THREE.Vector3(0, 1, 0);
  const [foot, top] = [new THREE.Vector3(), new THREE.Vector3()];
  const [hi, lo] = [new THREE.Vector3(), new THREE.Vector3()];
  o.tool = (t) => {
    const k = Math.sin(t * 1.9);
    // (pushed one way, lifted a little on its way back)
    const lift = Math.max(0, -Math.cos(t * 1.9)) * 0.05;
    foot.set(0.05 + k * 0.34, 0.03 + lift, 0.62);
    top.set(-0.04 - k * 0.05, 1.2, 0.22);
    const way = top.clone().sub(foot).normalize();
    g.position.copy(foot);
    g.quaternion.setFromUnitVectors(up, way);
    const p = o.d.pose;
    p.lean = 0.16;
    p.twist = -k * 0.16;
    p.headPitch -= 0.2;
    hold(o.d, [[0, hi.copy(foot).addScaledVector(way, 0.98)], [1, lo.copy(foot).addScaledVector(way, 0.66)]]);
  };
}

/** A watering can, tipped over the box and back */
function can(o: One) {
  const b = new Batch();
  const tin = toon('#6f8a8f');
  b.add(new THREE.CylinderGeometry(0.085, 0.1, 0.19, 10).translate(0, -0.1, 0), tin);
  b.add(new THREE.CylinderGeometry(0.014, 0.022, 0.3, 6).rotateX(0.9).translate(0, -0.03, 0.19), tin);
  b.add(new THREE.CylinderGeometry(0.036, 0.014, 0.05, 8).rotateX(0.9).translate(0, 0.075, 0.32), tin);
  b.add(new THREE.TorusGeometry(0.075, 0.012, 5, 12, Math.PI).rotateY(Math.PI / 2).translate(0, -0.01, 0), tin);
  const g = new THREE.Group();
  b.build(g, { cast: true });
  o.d.g.add(g);
  // (the water: a few thin lines of it, from the rose down to the leaves)
  const w = new Batch();
  for (const x of [-0.022, 0, 0.022]) w.add(new THREE.CylinderGeometry(0.004, 0.004, 0.2, 4).translate(x, -0.1, 0), toon('#b8d8e6'));
  const water = new THREE.Group();
  w.build(water);
  o.d.g.add(water);
  const hand = new THREE.Vector3();
  const rose = new THREE.Vector3();
  o.tool = (t) => {
    const k = Math.min(1, Math.max(0, Math.sin(t * 0.7) * 1.6 + 0.4));
    hand.set(0.12 + Math.sin(t * 0.45) * 0.05, 0.98 + k * 0.03, 0.3);
    g.position.copy(hand);
    g.rotation.x = 0.1 + k * 0.62;
    water.visible = k > 0.75;
    rose.set(0, 0.09, 0.34).applyEuler(g.rotation).add(hand);
    water.position.copy(rose);
    o.d.pose.lean = 0.08;
    o.d.pose.headPitch -= 0.22;
    hold(o.d, [[1, hand]]);
  };
}

export function makeFolk(into: THREE.Object3D) {
  const all: One[] = [];
  const shade = new THREE.MeshBasicMaterial({ color: '#120c14', transparent: true, opacity: 0.38, depthWrite: false, fog: false });
  const round = new THREE.CircleGeometry(0.21, 20).rotateX(-Math.PI / 2);
  function add(p: RowPerson) {
    const wears = WEARS[p.id];
    const d = createDegen(wears, 2);
    const g = new THREE.Group();
    d.g.scale.setScalar(FIGURE_SCALE * (wears.height ?? 1));
    g.add(d.g);
    const [x, z] = spot(p.s, p.u);
    // (the flagstones are a step up from the cobbles, and a doorstep's another)
    const y = p.does === 'sit' ? ROW_Y + SEAT + 0.02 - (HIP_HEIGHT - 0.03) * FIGURE_SCALE * (wears.height ?? 1) : ROW_Y + (p.does === 'door' ? 0.085 : 0.036);
    g.position.set(x, y, z);
    const ry = folkYaw(p);
    g.rotation.y = ry;
    const s = new THREE.Mesh(round, shade);
    s.position.y = ROW_Y + 0.045 - y;
    g.add(s);
    const o: One = { p, g, d, x, z, ry, seed: p.s * 1.7, yaw: 0, saw: null };
    if (p.does === 'sweep') broom(o);
    if (p.does === 'water') can(o);
    into.add(g);
    all.push(o);
  }
  for (const p of FOLK) if (!p.home) add(p);
  let last = NaN;
  return {
    /** Who's there: the ones always about, and (`home`) everybody */
    show(about: boolean, home: boolean) {
      if (home && all.length < FOLK.length) for (const p of FOLK) if (p.home) add(p);
      for (const o of all) o.g.visible = o.p.home ? home : about;
    },
    /** As they are at `t`, him at `him` */
    pose(t: number, him: { x: number; z: number } | null) {
      const dt = Number.isFinite(last) ? Math.min(0.1, Math.max(0, t - last)) : 1;
      last = t;
      for (const o of all) {
        if (!o.g.visible) continue;
        const p = o.d.pose;
        if (o.p.does === 'sit') {
          sitPose(p, t, o.seed);
          p.headYaw *= 0.6;
        } else if (o.p.does === 'chat') chatPose(p, t, o.p.id === 'talker' ? 0.4 : 2.1);
        else idlePose(p, t, o.seed);
        let want = p.headYaw;
        if (him) {
          const d = Math.hypot(him.x - o.x, him.z - o.z);
          if (d < NOTICE.near) o.saw ??= t;
          else if (d > NOTICE.gone) o.saw = null;
          if (o.saw !== null && d < NOTICE.near * 1.3) want = Math.max(-TURN, Math.min(TURN, wrap(Math.atan2(him.x - o.x, him.z - o.z) - o.ry)));
        }
        o.yaw += (want - o.yaw) * (1 - Math.exp(-dt * 4));
        p.headYaw = o.yaw;
        // (looked up first, then the nod; what they're doing goes on)
        const nod = o.saw === null ? 0 : nodAt(t - o.saw - 0.35);
        const since = o.saw === null ? 0 : Math.min(1, t - o.saw);
        o.tool?.(t);
        const busy = o.tool ? p.headPitch * (1 - since) : p.headPitch;
        p.headPitch = busy - nod;
        o.d.update();
      }
    },
  };
}
export type Folk = ReturnType<typeof makeFolk>;
