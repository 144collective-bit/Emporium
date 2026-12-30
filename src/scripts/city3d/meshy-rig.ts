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
 *    `R` bones are on +x), merged, the four largest kept. Meshy's rig has no
 *    fingers: `withFingers()` gives them theirs.
 *
 * Positions are in the model's bind space (y up, facing +z, as the game's
 * figure); the result is in the figure's own space at scale 1.
 */
import * as THREE from 'three';
import { BONES, BONE_INDEX, type BoneName } from './skeleton';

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

/* ---------- His hands (Phase 4): the fingers on the game's finger bones ---------- */

/**
 * Where his fingers' joints are at rest, the right hand's (the left's
 * mirrored), measured on the model: the knuckles' line and the fingers'
 * middle joints (one bend across all four, about z), the index finger's z
 * and the others', and the thumb's root and joint. His hand's half as long
 * again as the code figure's, so the bones are moved to him
 * (`fingerJoints()`) rather than him to them.
 */
const KNUCKLE = { x: 0.15, y: 0.462 };
const MIDDLE = { x: 0.137, y: 0.428 };
const INDEX_Z = 0.047;
const FIN_Z = 0.002;
/** Between the index finger and the next */
const SPLIT_Z = 0.036;
const THUMB_ROOT: [number, number, number] = [0.123, 0.508, 0.047];
const THUMB_MID: [number, number, number] = [0.109, 0.477, 0.053];
/** The web between the thumb and the palm: below it, what's inside this x is thumb */
const WEB = { x: 0.122, y: 0.486 };
/** How far his fingers bend at rest at each joint, taken out of the mesh: a pose's curl is laid on straight fingers */
const REST_CURL = [0.28, 0.22];

/** The finger bones' joints on him at rest */
export function fingerJoints(): [BoneName, THREE.Vector3][] {
  return (['L', 'R'] as const).flatMap((S): [BoneName, THREE.Vector3][] => {
    const s = S === 'L' ? -1 : 1;
    const at = (x: number, y: number, z: number) => new THREE.Vector3(s * x, y, z);
    // (the middle joints where they are once the fingers are straightened)
    const c = Math.cos(REST_CURL[0]);
    const k = Math.sin(REST_CURL[0]);
    const dx = MIDDLE.x - KNUCKLE.x;
    const dy = MIDDLE.y - KNUCKLE.y;
    const mx = KNUCKLE.x + dx * c - dy * k;
    const my = KNUCKLE.y + dx * k + dy * c;
    return [
      [`idx1${S}`, at(KNUCKLE.x, KNUCKLE.y, INDEX_Z)],
      [`idx2${S}`, at(mx, my, INDEX_Z)],
      [`fin1${S}`, at(KNUCKLE.x, KNUCKLE.y, FIN_Z)],
      [`fin2${S}`, at(mx, my, FIN_Z)],
      [`thb1${S}`, at(...THUMB_ROOT)],
      [`thb2${S}`, at(...THUMB_MID)],
    ];
  });
}

const ramp = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** How much of a point of the right hand is each finger bone's (the rest is the hand's): [idx1, idx2, fin1, fin2, thb1, thb2] */
export function fingerShare(x: number, y: number, z: number): [number, number, number, number, number, number] {
  // The thumb: all that's inside the web's x below it; over it, near its own line, fading into the palm
  const below = ramp(WEB.y + 0.004, WEB.y - 0.004, y) * ramp(WEB.x + 0.003, WEB.x - 0.003, x) * ramp(0.44, 0.45, y);
  const t = Math.min(1, Math.max(0, (THUMB_ROOT[1] - y) / (THUMB_ROOT[1] - THUMB_MID[1])));
  const off = Math.hypot(x - THUMB_ROOT[0] - (THUMB_MID[0] - THUMB_ROOT[0]) * t, z - THUMB_ROOT[2] - (THUMB_MID[2] - THUMB_ROOT[2]) * t);
  const over = ramp(THUMB_ROOT[1] + 0.006, WEB.y - 0.002, y) * ramp(0.024, 0.012, off) * ramp(WEB.y - 0.006, WEB.y + 0.002, y);
  const thumb = Math.max(below, over);
  const far = ramp(THUMB_MID[1] + 0.006, THUMB_MID[1] - 0.006, y);
  // The fingers, below the knuckles (along the finger's own slant)
  const d = (KNUCKLE.y - y) * 0.93 + (KNUCKLE.x - x) * 0.36;
  const finger = ramp(-0.011, 0.011, d) * (1 - thumb);
  const mid = Math.hypot(KNUCKLE.x - MIDDLE.x, KNUCKLE.y - MIDDLE.y);
  const tip = ramp(mid - 0.009, mid + 0.009, d);
  const index = ramp(SPLIT_Z - 0.003, SPLIT_Z + 0.003, z);
  return [finger * index * (1 - tip), finger * index * tip, finger * (1 - index) * (1 - tip), finger * (1 - index) * tip, thumb * (1 - far), thumb * far];
}

/** How much of each vertex is the forearm's or the hand's: what's in one skin when he's dressed (his own picture has his hands in two tones, and a sleeve painted to the wrist) */
export function bareShare(skinIndex: ArrayLike<number>, skinWeight: ArrayLike<number>) {
  const out = new Float32Array(skinIndex.length / 4);
  for (let i = 0; i < skinIndex.length; i++) if (BARE_BONES.has(skinIndex[i])) out[i >> 2] += skinWeight[i];
  return out;
}
const BARE_BONES = new Set(BONES.flatMap((b, i) => (/^(fore|hand|idx|fin|thb)/.test(b) ? [i] : [])));

/** How low the sleeves come at rest (a bare forearm's end the same): the lowest point on a forearm of what's worn; none, Infinity */
export function sleeveEnd(worn: { position: ArrayLike<number>; skinIndex: ArrayLike<number>; skinWeight: ArrayLike<number> }[]) {
  let y = Infinity;
  for (const g of worn)
    for (let i = 0; i < g.skinIndex.length; i++) if (g.skinWeight[i] > 0.5 && FORE_BONES.has(g.skinIndex[i])) y = Math.min(y, g.position[(i >> 2) * 3 + 1]);
  return y;
}
const FORE_BONES = new Set([BONE_INDEX.foreL, BONE_INDEX.foreR]);

/** Give his hands their fingers: each hand's weight shared out to its finger bones, the fingers straightened at rest (`r` changed in place) */
export function withFingers(r: Retargeted) {
  const { position: P, normal: N, tangent: T, skinIndex, skinWeight } = r;
  const turn = (a: Float32Array, i: number, c: number, s: number, cx = 0, cy = 0) => {
    const x = a[i] - cx;
    const y = a[i + 1] - cy;
    a[i] = cx + x * c - y * s;
    a[i + 1] = cy + x * s + y * c;
  };
  for (let i = 0; i < P.length / 3; i++) {
    const s = P[i * 3] < 0 ? -1 : 1;
    const S = s < 0 ? 'L' : 'R';
    const hand = BONE_INDEX[`hand${S}`];
    const w = new Map<number, number>();
    for (let k = 0; k < 4; k++) if (skinWeight[i * 4 + k]) w.set(skinIndex[i * 4 + k], skinWeight[i * 4 + k]);
    const h = w.get(hand) ?? 0;
    // (only what's nearly all hand: the thigh's beside it)
    if (h < 0.5) continue;
    const share = fingerShare(P[i * 3] * s, P[i * 3 + 1], P[i * 3 + 2]);
    const total = share.reduce((a, b) => a + b, 0);
    if (total <= 0) continue;
    const curl = [share[0] + share[1] + share[2] + share[3], share[1] + share[3]];
    // Straightened: the tips about the middle joint, then all of it about the knuckles
    for (const [a, by, at] of [
      [REST_CURL[1], curl[1], MIDDLE],
      [REST_CURL[0], curl[0], KNUCKLE],
    ] as const) {
      const c = Math.cos(a * by);
      const k = Math.sin(a * by) * s;
      turn(P, i * 3, c, k, at.x * s, at.y);
      turn(N, i * 3, c, k);
      if (T) turn(T, i * 4, c, k);
    }
    w.set(hand, h * (1 - total));
    (['idx1', 'idx2', 'fin1', 'fin2', 'thb1', 'thb2'] as const).forEach((b, k) => w.set(BONE_INDEX[`${b}${S}`], h * share[k]));
    const top = [...w].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = top.reduce((a, [, x]) => a + x, 0);
    for (let k = 0; k < 4; k++) {
      skinIndex[i * 4 + k] = top[k]?.[0] ?? 0;
      skinWeight[i * 4 + k] = (top[k]?.[1] ?? 0) / sum;
    }
  }
}

/* ---------- Dressed (Phase 3): the body hidden under the clothes, the hats fitted to his head ---------- */

/** How far out from the body a garment counts as over it, and how far in (where the body comes through it) */
export const COVER_OUT = 0.05;
export const COVER_IN = 0.07;
/** The cover grid's cell */
const CELL = 0.01;

/**
 * Which of the body's vertices are under the clothes: a garment's surface
 * within `COVER_OUT` outside the vertex along its normal, or within
 * `COVER_IN` inside it (where the body comes through the cloth). The
 * garments (`cover`: geometries skinned at rest, the figure's space) are
 * laid into a grid of 1 cm cells first. `skip` vertices (the head) are never
 * covered.
 */
export function coveredBy(position: ArrayLike<number>, normal: ArrayLike<number>, cover: { position: ArrayLike<number>; index: ArrayLike<number> | null }[], skip?: (i: number) => boolean): Uint8Array {
  const box = new THREE.Box3();
  for (const c of cover) for (let i = 0; i < c.position.length; i += 3) box.expandByPoint(v.set(c.position[i], c.position[i + 1], c.position[i + 2]));
  const nv = position.length / 3;
  const out = new Uint8Array(nv);
  if (box.isEmpty()) return out;
  box.expandByScalar(COVER_OUT + CELL);
  const nx = Math.ceil((box.max.x - box.min.x) / CELL);
  const ny = Math.ceil((box.max.y - box.min.y) / CELL);
  const nz = Math.ceil((box.max.z - box.min.z) / CELL);
  const grid = new Uint8Array(nx * ny * nz);
  const cell = (x: number, y: number, z: number) => {
    const i = Math.floor((x - box.min.x) / CELL);
    const j = Math.floor((y - box.min.y) / CELL);
    const k = Math.floor((z - box.min.z) / CELL);
    return i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz ? -1 : (k * ny + j) * nx + i;
  };
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c3 = new THREE.Vector3();
  for (const c of cover) {
    const P = c.position;
    const tri = c.index ? c.index.length : P.length / 3;
    for (let t = 0; t < tri; t += 3) {
      const i0 = c.index ? c.index[t] : t;
      const i1 = c.index ? c.index[t + 1] : t + 1;
      const i2 = c.index ? c.index[t + 2] : t + 2;
      a.set(P[i0 * 3], P[i0 * 3 + 1], P[i0 * 3 + 2]);
      b.set(P[i1 * 3], P[i1 * 3 + 1], P[i1 * 3 + 2]);
      c3.set(P[i2 * 3], P[i2 * 3 + 1], P[i2 * 3 + 2]);
      // Points across the triangle no further apart than half a cell
      const n = Math.max(1, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c3), c3.distanceTo(a)) / (CELL / 2)));
      for (let u = 0; u <= n; u++)
        for (let s = 0; s <= n - u; s++) {
          const fu = u / n;
          const fs = s / n;
          const fw = 1 - fu - fs;
          const k = cell(a.x * fw + b.x * fu + c3.x * fs, a.y * fw + b.y * fu + c3.y * fs, a.z * fw + b.z * fu + c3.z * fs);
          if (k >= 0) grid[k] = 1;
        }
    }
  }
  const step = CELL / 2;
  for (let i = 0; i < nv; i++) {
    if (skip?.(i)) continue;
    const x = position[i * 3];
    const y = position[i * 3 + 1];
    const z = position[i * 3 + 2];
    n.set(normal[i * 3], normal[i * 3 + 1], normal[i * 3 + 2]).normalize();
    for (let d = -COVER_IN; d <= COVER_OUT; d += step) {
      const k = cell(x + n.x * d, y + n.y * d, z + n.z * d);
      if (k >= 0 && grid[k]) {
        out[i] = 1;
        break;
      }
    }
  }
  return out;
}

/** The triangles left showing: those with at most one corner covered (a triangle across a garment's edge goes under it) */
export function uncovered(index: ArrayLike<number>, covered: Uint8Array): number[] {
  const keep: number[] = [];
  for (let t = 0; t < index.length; t += 3) {
    const a = index[t];
    const b = index[t + 1];
    const c = index[t + 2];
    if (covered[a] + covered[b] + covered[c] >= 2) continue;
    keep.push(a, b, c);
  }
  return keep;
}

/**
 * The hats, shades and face gear fitted from the code head to his: each
 * point scaled about the head bone so the code head's crown (`from`, its
 * points above the head bone) fills his (`to`), its middle on his middle,
 * the tops level; a point only partly on the head (the shades' chain) only
 * that far.
 */
export function fitHead(p: [number, number, number], w: number, pivotY: number, from: THREE.Box3, to: THREE.Box3): [number, number, number] {
  if (w <= 0 || from.isEmpty() || to.isEmpty()) return p;
  const sx = (to.max.x - to.min.x) / (from.max.x - from.min.x);
  const sz = (to.max.z - to.min.z) / (from.max.z - from.min.z);
  const sy = (to.max.y - pivotY) / (from.max.y - pivotY);
  const cx = (from.max.x + from.min.x) / 2;
  const cz = (from.max.z + from.min.z) / 2;
  const tx = (to.max.x + to.min.x) / 2;
  const tz = (to.max.z + to.min.z) / 2;
  const x = tx + (p[0] - cx) * sx;
  const y = pivotY + (p[1] - pivotY) * sy;
  const z = tz + (p[2] - cz) * sz;
  return [p[0] + (x - p[0]) * w, p[1] + (y - p[1]) * w, p[2] + (z - p[2]) * w];
}
