/*
 * Two of a film's actors together (docs/film-plan.md Phase 4g, docs/guide/film.md; DOM-free, tested in
 * tests/filmpair.test.ts): a fist bump and a high five, right hand to right hand. Each of the two is posed on their own
 * from the same moment (film.ts `PAIR_HIT`) and the same point between them (`meetAt()`), so their hands meet wherever
 * the two of them stand: the arm reaches it (skeleton.ts `reachArm()`), the wrist turns the fist level or the palm to
 * the other's (`aimHand()`). Only the pose: where they stand is the editor's (filmedit.ts `layPairs()`), the turn to
 * each other and the walk on after the actor's (actor.ts).
 */
import * as THREE from 'three';
import { MOMENT_IN, PAIR_HIT, type Film, type PairMoment, type Prop } from './film';
import { reachArm, torsoFrame, type Limb, type Pose } from './skeleton';

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => ((x = clamp01(x)), x * x * (3 - 2 * x));

/** How high their hands meet over the ground (tiles: a fist at the chest, palms by the head) */
export const MEET_UP: Record<PairMoment, number> = { bump: 0.56, five: 0.8 };
/** How far short of the point the middle of his palm stops: his knuckles, or the thickness of his hand (tiles) */
export const SHORT: Record<PairMoment, number> = { bump: 0.02, five: 0.008 };

/** Where their hands meet: halfway between the two, as high over the ground they're on */
export function meetAt(m: PairMoment, a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + MEET_UP[m], z: (a.z + b.z) / 2 };
}

/** How far one walking at another's side is out of step with them (seconds: about a sixth of a stride), late at the left, early at the right */
const OUT_OF_STEP = 0.17;
/** How far behind the one he walks with his own steps fall (seconds; less than none, ahead): none for one walking alone */
export function stepsBehind(f: Film, p: Prop): number {
  let lag = 0;
  let q: Prop | undefined = p;
  // (one with one with one: each out of step with the next; never round)
  for (let n = 0; q && n < 4; n++) {
    const w: Prop['keys'][number]['with'] = q.keys.find((k) => k.with && k.with.side !== 'behind')?.with;
    if (!w) break;
    lag += w.side === 'left' ? OUT_OF_STEP : -OUT_OF_STEP;
    q = f.props?.find((x) => x.id === w.id);
  }
  return lag;
}
/** How much of that at `u`: all of it while he's well into a walk, none as he sets off or stops, so his feet don't slide */
export function outOfStep(at: (u: number) => { x: number; z: number }, u: number, lag: number): number {
  if (!lag) return 0;
  const q = at(u);
  const far = (v: number) => {
    const o = at(v);
    // (over a good long stretch: any quicker, and his steps hurry into a run as he sets off)
    return smooth(Math.hypot(o.x - q.x, o.z - q.z) / 1.6);
  };
  return lag * far(u - 2) * far(u + 2);
}

/** A stop on his hand's way: when (seconds from the key), and where: ahead of him, up, to his right (tiles), or the point they meet at, `back` from it */
type Way = { t: number; at?: [number, number, number]; back?: number };
const HIT = PAIR_HIT;
/** When his arm starts up */
const FROM = 0.1;
/** His hand hanging at his side (up close to him from there, and back: never out through the other's on the way) */
const DOWN: [number, number, number] = [0.03, 0.38, 0.13];
const WAYS: Record<PairMoment, Way[]> = {
  bump: [
    { t: FROM, at: DOWN },
    { t: 0.42, at: [0.1, 0.5, 0.13] },
    { t: HIT.bump, back: 0 },
    { t: HIT.bump + 0.16, back: 0 },
    { t: 1.1, at: [0.11, 0.5, 0.11] },
    { t: 1.36, at: DOWN },
  ],
  five: [
    { t: FROM, at: DOWN },
    { t: 0.28, at: [0.07, 0.58, 0.16] },
    { t: 0.45, at: [0.05, 0.86, 0.17] },
    { t: HIT.five, back: 0 },
    { t: HIT.five + 0.06, back: 0 },
    { t: 0.98, at: [0.12, 0.55, 0.08] },
    { t: 1.36, at: DOWN },
  ],
};
/** The spine leant in, and turned with his right shoulder to it, at the meeting (radians) */
const BODY: Record<PairMoment, { lean: number; twist: number }> = { bump: { lean: 0.1, twist: 0.28 }, five: { lean: 0.06, twist: 0.32 } };

const mFig = new THREE.Matrix4();
const mTorso = new THREE.Matrix4();
const mInv = new THREE.Matrix4();
const qYaw = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);
const vA = new THREE.Vector3();
const vB = new THREE.Vector3();
const vS = new THREE.Vector3();
const eu = new THREE.Euler();
const qFore = new THREE.Quaternion();
const qHand = new THREE.Quaternion();
const bx = new THREE.Vector3();
const by = new THREE.Vector3();
const bz = new THREE.Vector3();
const mB = new THREE.Matrix4();

/** His right wrist turned so his palm faces `palm` with his fingers along `fingers` (both in the torso frame), `w` of the way from straight on the forearm */
export function aimHand(l: Limb, palm: THREE.Vector3, fingers: THREE.Vector3, w: number) {
  // (the forearm in the torso frame, as poseSkeleton turns it)
  qFore.setFromEuler(eu.set(-l.fwd, l.twist ?? 0, -l.out, 'XYZ')).multiply(qHand.setFromEuler(eu.set(-l.bend, 0, 0, 'XYZ')));
  // (the right hand's own: its palm +x, its fingers -y)
  by.copy(fingers).multiplyScalar(-1).normalize();
  bx.copy(palm).addScaledVector(by, -by.dot(palm)).normalize();
  bz.crossVectors(bx, by);
  qHand.setFromRotationMatrix(mB.makeBasis(bx, by, bz)).premultiply(qFore.invert());
  qFore.identity().slerp(qHand, clamp01(w));
  eu.setFromQuaternion(qFore, 'YXZ');
  l.wrist = { roll: eu.y, bend: -eu.x, flex: eu.z };
}

/** How far into it his arm is (0 at his side, 1 on its way), `s` seconds from the key */
export function pairAmount(m: PairMoment, s: number): number {
  return smooth((s - FROM) / 0.2) * (1 - smooth((s - (MOMENT_IN[m] - 0.2)) / 0.2));
}

/**
 * His part of it laid on the pose, `s` of the city's seconds from the key: him at (x, y, z) facing `face` (three's
 * figure's: his front (sin, cos)) at `scale`, their hands to meet at `meet`
 */
export function pairPose(p: Pose, m: PairMoment, s: number, x: number, y: number, z: number, face: number, scale: number, meet: { x: number; y: number; z: number }) {
  const w = pairAmount(m, s);
  if (w <= 0.001) return;
  const ways = WAYS[m];
  const hit = HIT[m];
  // The body into it, and out again
  const k = smooth((s - FROM) / (hit - FROM)) * (1 - smooth((s - hit - 0.12) / 0.55));
  // (a wind up first: the shoulder back as the hand goes up)
  const wind = m === 'five' ? smooth((s - FROM) / 0.25) * (1 - smooth((s - 0.4) / (hit - 0.4))) : 0;
  p.lean += (BODY[m].lean - p.lean) * k;
  p.twist += (BODY[m].twist - p.twist) * k - 0.22 * wind;
  p.headPitch += (0.04 - p.headPitch) * w;
  p.headYaw *= 1 - w;
  // The other hand easy at his side
  const o = p.arms[1];
  o.fwd += (0.05 - o.fwd) * w;
  o.out += (0.12 - o.out) * w;
  o.bend += (0.3 - o.bend) * w;
  // Where his hand is on its way
  mFig.compose(vA.set(x, y, z), qYaw.setFromAxisAngle(UP, face), vS.set(scale, scale, scale));
  const fx = Math.sin(face);
  const fz = Math.cos(face);
  const place = (q: Way, out: THREE.Vector3) =>
    q.at
      ? // (his right is the rig's -x: (-cos, sin) of the way he faces)
        out.set(x + fx * q.at[0] - fz * q.at[2], y + q.at[1], z + fz * q.at[0] + fx * q.at[2])
      : out.set(meet.x - fx * (SHORT[m] + (q.back ?? 0)), meet.y, meet.z - fz * (SHORT[m] + (q.back ?? 0)));
  let i = 0;
  while (i < ways.length - 1 && ways[i + 1].t <= s) i++;
  const a = ways[i];
  const b = ways[Math.min(i + 1, ways.length - 1)];
  const u = b.t > a.t ? clamp01((s - a.t) / (b.t - a.t)) : 0;
  // (in fast, landing on it: not slowed to a stop before it)
  const e = b.back !== undefined && a.at ? u * u * (1.6 - 0.6 * u) : smooth(u);
  place(a, vA).lerp(place(b, vB), e);
  torsoFrame(p, mTorso);
  mInv.multiplyMatrices(mFig, mTorso).invert();
  const l = p.arms[0];
  const was = { ...l };
  reachArm(p, 0, vA.applyMatrix4(mInv));
  // (a fist level, its knuckles to theirs; a palm up, flat to theirs)
  const turn = m === 'bump' ? smooth((s - 0.3) / 0.3) : smooth((s - 0.25) / 0.2) * (1 - smooth((s - hit - 0.06) / 0.25));
  if (m === 'bump') aimHand(l, vA.set(0, -1, 0).transformDirection(mInv), vB.set(fx, 0, fz).transformDirection(mInv), turn);
  else aimHand(l, vA.set(fx, 0, fz).transformDirection(mInv), vB.set(0, 1, 0).transformDirection(mInv), turn);
  for (const f of ['fwd', 'out', 'bend'] as const) l[f] = was[f] + (l[f] - was[f]) * w;
  l.twist = (was.twist ?? 0) + ((l.twist ?? 0) - (was.twist ?? 0)) * w;
  l.reach = (was.reach ?? 0) + ((l.reach ?? 0) - (was.reach ?? 0)) * w;
  if (l.wrist) l.wrist = { roll: l.wrist.roll * w, bend: l.wrist.bend * w, flex: (l.wrist.flex ?? 0) * w };
  p.grip = m === 'bump' ? [0.2 + 0.8 * smooth((s - 0.2) / 0.2) * (1 - smooth((s - 0.95) / 0.35)), 0.25] : [0.2 - 0.2 * turn, 0.25];
}
