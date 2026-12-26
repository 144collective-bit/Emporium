/*
 * Degen as a Meshy model (docs/model-plan.md), the rules: DOM-free, so the
 * tests read it. A model rigged by Meshy's auto-rigger (24 bones: `Hips`,
 * three up the spine, `neck`, `Head`, per side a shoulder, arm, forearm,
 * hand, thigh, shin, foot and toes) is moved onto the game's own skeleton
 * (skeleton.ts `BONES`), so everything that poses the code figure
 * (`poseSkeleton()`, the motion capture, the animator, the fight clips, the
 * guns' IK) poses him unchanged.
 *
 * `retarget()` does it once, when he's loaded, in three steps:
 * 1. **Into the game's rest pose.** Meshy rigs in an A-pose (arms 45 degrees
 *    out); the game's bones rest with the arms hanging straight down and
 *    the feet flat ahead. Each Meshy bone is turned, down the hierarchy, so
 *    it points the way its game bone points at rest, and the mesh is skinned
 *    into that pose on the CPU.
 * 2. **Scaled to the existing figure** (the owner's call: "scale him to the
 *    existing one"): uniformly, so his head's joint is at the game head's
 *    height over his soles; then each bone's part of the mesh is moved by
 *    its weight so its joint lands on the game's joint (his proportions are
 *    within a few percent of the code body's: hips, knees, shoulders, neck).
 *    Last, his soles are set on the ground.
 * 3. **Weighted to the game's bones**: each Meshy bone's weight given to its
 *    game bone (by which side of the body it's on, not its name: the game's
 *    `R` bones are on +x), merged, the four largest kept. The fingers take
 *    no weight (Meshy's rig has none): his hands stay open.
 *
 * Positions are in the model's bind space (y up, facing +z, as the game's
 * figure); the result is in the figure's own space at scale 1.
 */
import * as THREE from 'three';
import { BONE_INDEX, type BoneName } from './skeleton';

/** Meshy's bone names, without the side, to the game's (the side is added by where the bone is) */
const BY_NAME: Record<string, BoneName | `${'clav' | 'arm' | 'fore' | 'hand' | 'leg' | 'shin' | 'foot' | 'toe'}`> = {
  Hips: 'hips',
  Spine02: 'spine1',
  Spine01: 'spine2',
  Spine: 'chest',
  neck: 'neck',
  Head: 'head',
  head_end: 'head',
  headfront: 'head',
  Shoulder: 'clav',
  Arm: 'arm',
  ForeArm: 'fore',
  Hand: 'hand',
  UpLeg: 'leg',
  Leg: 'shin',
  Foot: 'foot',
  ToeBase: 'toe',
};
/** The child a bone points at, for turning it into the game's rest pose (bones with none keep their parent's turn) */
const AIM: Partial<Record<BoneName | string, BoneName | string>> = {
  spine1: 'spine2',
  spine2: 'chest',
  chest: 'neck',
  neck: 'head',
  clav: 'arm',
  arm: 'fore',
  fore: 'hand',
  leg: 'shin',
  shin: 'foot',
  foot: 'toe',
};

export interface MeshyBone {
  name: string;
  /** Index of the parent in the list, or -1 */
  parent: number;
  /** The joint's position at bind (the inverse of the bone's inverse bind matrix's translation) */
  at: [number, number, number];
}
export interface MeshyInput {
  bones: MeshyBone[];
  position: Float32Array;
  normal: Float32Array;
  /** xyzw, or null */
  tangent: Float32Array | null;
  skinIndex: ArrayLike<number>;
  skinWeight: ArrayLike<number>;
}
export interface Retargeted {
  position: Float32Array;
  normal: Float32Array;
  tangent: Float32Array | null;
  /** Game bone indices (`BONE_INDEX`), four a vertex */
  skinIndex: Uint16Array;
  skinWeight: Float32Array;
  /** The uniform scale taken (model units to the figure's) */
  scale: number;
  /** Meshy bones that found no game bone (none for a Meshy rig) */
  unmapped: string[];
}

/** The game bone a Meshy bone's name maps to, by its name and its side (+x is the game's `R`) */
export function gameBone(name: string, x: number): BoneName | null {
  const side = /^(Left|Right)/.exec(name);
  const base = side ? name.slice(side[1].length) : name;
  const g = BY_NAME[base];
  if (!g) return null;
  if (!side) return g as BoneName;
  return `${g}${x >= 0 ? 'R' : 'L'}` as BoneName;
}

const v = new THREE.Vector3();
const w = new THREE.Vector3();
const n = new THREE.Vector3();

/**
 * Move a Meshy-rigged mesh onto the game's skeleton. `rest` is each game
 * bone's joint at rest in the figure's space (`makeSkeleton()` with its
 * world matrices updated).
 */
export function retarget(src: MeshyInput, rest: Record<BoneName, THREE.Vector3>): Retargeted {
  const B = src.bones;
  const nb = B.length;
  const J = B.map((b) => new THREE.Vector3(...b.at));
  const map = B.map((b, i) => gameBone(b.name, J[i].x));
  const unmapped = B.filter((_, i) => !map[i]).map((b) => b.name);
  // The anchor: the first bone up the chain with a game bone of its own at the same joint
  // (head_end and headfront share the head's)
  const anchor = B.map((_, i) => {
    let k = i;
    while (B[k].parent >= 0 && map[B[k].parent] === map[k]) k = B[k].parent;
    return k;
  });
  // Parents before children (Meshy lists them so, but don't rely on it)
  const order: number[] = [];
  const seen = new Set<number>();
  const visit = (i: number) => {
    if (seen.has(i)) return;
    if (B[i].parent >= 0) visit(B[i].parent);
    seen.add(i);
    order.push(i);
  };
  for (let i = 0; i < nb; i++) visit(i);

  // 1. Each bone's turn into the game's rest pose (R) and its joint there (P)
  const R = B.map(() => new THREE.Quaternion());
  const P = J.map((j) => j.clone());
  const q = new THREE.Quaternion();
  for (const i of order) {
    const p = B[i].parent;
    if (p >= 0) {
      R[i].copy(R[p]);
      P[i].copy(J[i]).sub(J[p]).applyQuaternion(R[p]).add(P[p]);
    }
    const g = map[i];
    if (!g || anchor[i] !== i) continue;
    const kind = g.replace(/[LR]$/, '');
    const aim = AIM[kind];
    if (!aim) continue;
    const side = g.endsWith('L') ? 'L' : g.endsWith('R') ? 'R' : '';
    const target = (kind === 'spine1' || kind === 'spine2' || kind === 'chest' || kind === 'neck' ? aim : `${aim}${side}`) as BoneName;
    const c = order.find((k) => B[k].parent === i && map[k] === target);
    if (c === undefined) continue;
    // Where it points now (with its parent's turn), and where the game's bone points at rest
    v.copy(J[c]).sub(J[i]).applyQuaternion(R[i]).normalize();
    w.copy(rest[target]).sub(rest[g]).normalize();
    q.setFromUnitVectors(v, w);
    R[i].premultiply(q);
  }

  // 2. The scale: his head's joint at the game head's height over his soles
  const pos = src.position;
  const nv = pos.length / 3;
  const idx = src.skinIndex;
  const wt = src.skinWeight;
  const posed = new Float32Array(nv * 3);
  const normal = new Float32Array(nv * 3);
  const tangent = src.tangent ? new Float32Array(nv * 4) : null;
  let sole = Infinity;
  for (let i = 0; i < nv; i++) {
    n.set(0, 0, 0);
    const acc = new THREE.Vector3();
    const nAcc = new THREE.Vector3();
    const tAcc = new THREE.Vector3();
    for (let k = 0; k < 4; k++) {
      const wk = wt[i * 4 + k];
      if (!wk) continue;
      const b = idx[i * 4 + k];
      v.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]).sub(J[b]).applyQuaternion(R[b]).add(P[b]);
      acc.addScaledVector(v, wk);
      v.set(src.normal[i * 3], src.normal[i * 3 + 1], src.normal[i * 3 + 2]).applyQuaternion(R[b]);
      nAcc.addScaledVector(v, wk);
      if (src.tangent) {
        v.set(src.tangent[i * 4], src.tangent[i * 4 + 1], src.tangent[i * 4 + 2]).applyQuaternion(R[b]);
        tAcc.addScaledVector(v, wk);
      }
    }
    posed[i * 3] = acc.x;
    posed[i * 3 + 1] = acc.y;
    posed[i * 3 + 2] = acc.z;
    if (acc.y < sole) sole = acc.y;
    nAcc.normalize();
    normal[i * 3] = nAcc.x;
    normal[i * 3 + 1] = nAcc.y;
    normal[i * 3 + 2] = nAcc.z;
    if (tangent && src.tangent) {
      tAcc.normalize();
      tangent[i * 4] = tAcc.x;
      tangent[i * 4 + 1] = tAcc.y;
      tangent[i * 4 + 2] = tAcc.z;
      tangent[i * 4 + 3] = src.tangent[i * 4 + 3];
    }
  }
  const headI = B.findIndex((_, i) => map[i] === 'head' && anchor[i] === i);
  const scale = headI >= 0 ? rest.head.y / (P[headI].y - sole) : 1;

  // ...then each bone's share moved so its joint lands on the game's joint
  const offset = B.map((_, i) => {
    const g = map[i];
    if (!g) return new THREE.Vector3();
    const a = anchor[i];
    return rest[g].clone().sub(v.copy(P[a]).sub(w.set(0, sole, 0)).multiplyScalar(scale));
  });
  const position = new Float32Array(nv * 3);
  let ground = Infinity;
  for (let i = 0; i < nv; i++) {
    v.set(posed[i * 3], posed[i * 3 + 1] - sole, posed[i * 3 + 2]).multiplyScalar(scale);
    for (let k = 0; k < 4; k++) {
      const wk = wt[i * 4 + k];
      if (wk) v.addScaledVector(offset[idx[i * 4 + k]], wk);
    }
    position[i * 3] = v.x;
    position[i * 3 + 1] = v.y;
    position[i * 3 + 2] = v.z;
    if (v.y < ground) ground = v.y;
  }
  // His soles on the ground
  for (let i = 0; i < nv; i++) position[i * 3 + 1] -= ground;

  // 3. The weights, on the game's bones
  const skinIndex = new Uint16Array(nv * 4);
  const skinWeight = new Float32Array(nv * 4);
  const sum = new Map<number, number>();
  for (let i = 0; i < nv; i++) {
    sum.clear();
    for (let k = 0; k < 4; k++) {
      const wk = wt[i * 4 + k];
      const g = map[idx[i * 4 + k]];
      if (!wk || !g) continue;
      const gi = BONE_INDEX[g];
      sum.set(gi, (sum.get(gi) ?? 0) + wk);
    }
    const top = [...sum].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const t = top.reduce((s, [, x]) => s + x, 0) || 1;
    top.forEach(([gi, x], k) => {
      skinIndex[i * 4 + k] = gi;
      skinWeight[i * 4 + k] = x / t;
    });
    // (no weight at all: on the hips, so nothing is left at the origin)
    if (!top.length) {
      skinIndex[i * 4] = BONE_INDEX.hips;
      skinWeight[i * 4] = 1;
    }
  }
  return { position, normal, tangent, skinIndex, skinWeight, scale, unmapped };
}
