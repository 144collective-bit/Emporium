/*
 * The finishing move on screen (online only; finish.ts has the rule, the server the word): two Degens of its own, in
 * the clothes of the two it's happening to, who are out of sight meanwhile. So everyone sees the same thing, those
 * two included, their cameras drawn round to the side.
 *
 * - `poseFinish()` is the move by the clock: a hand over the mouth and one behind the head, the struggle, the head wound
 *   one way to be thrown the other. The hands are on the head whatever it does (`reachArm()`).
 * - No blood. The body it leaves is gore.ts's (`neck`).
 * - Under reduced motion the camera's put there, not drawn round, and nobody struggles.
 */
import * as THREE from 'three';
import { createDegen, headsReady, loadHeads, lookOutfit, type Degen } from './character';
import type { DeathCam } from './deathcam';
import { FINISH, graspAt } from './finish';
import { moving } from './kit';
import type { Stood } from './pvp-sim';
import { FIGURE_SCALE, reachArm } from './skeleton';
import type { Look } from '../net/profile-data';

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** The last moment before the neck goes: held there till the server says it has (then the body's gore.ts's) */
const WOUND = FINISH.snap - 0.05;
/** Where his hands are on their head (its own space): the back of it, and across the mouth and the jaw */
const GRIPS = [new THREE.Vector3(-0.1, 0.12, -0.05), new THREE.Vector3(0.05, 0.05, 0.13)] as const;
const at = new THREE.Vector3();
/** Both of them `t` seconds in, up to `WOUND` (`calm`: no struggling) */
export function poseFinish(by: Degen, to: Degen, t: number, calm: boolean) {
  const hold = smooth(0, 0.22, t);
  // (their head turned a little one way, to be thrown the other)
  const wind = smooth(FINISH.snap - 0.4, WOUND, t);
  const fight = calm ? 0 : hold * (1 - 0.6 * smooth(0.9, FINISH.snap, t));
  const kick = Math.sin(t * 17) * fight;
  const V = to.pose;
  V.bob = -0.03 * hold;
  V.lean = -0.16 * hold;
  V.twist = 0.12 * kick;
  V.side = 0.05 * Math.sin(t * 11) * fight;
  V.headYaw = -0.5 * wind;
  V.headPitch = 0.2 * hold;
  // (their hands up at the arm across their throat, clawing)
  for (const i of [0, 1] as const) Object.assign(V.arms[i], { fwd: (0.62 + 0.16 * Math.sin(t * 23 + i * 2) * fight) * hold + 0.1, out: 0.12 + 0.12 * hold, bend: 1.95 * hold + 0.15, twist: 0, reach: 0 });
  Object.assign(V.legs[0], { fwd: 0.3 * hold + 0.22 * kick, bend: 0.35 * hold + 0.25 * Math.abs(kick) });
  Object.assign(V.legs[1], { fwd: 0.18 * hold - 0.22 * kick, bend: 0.3 * hold + 0.25 * Math.abs(kick) });
  V.grip = [0.55, 0.55];
  to.update();
  to.g.updateMatrixWorld(true);

  const P = by.pose;
  P.bob = -0.02 * hold;
  P.lean = 0.08 * hold;
  P.twist = 0.05 * kick - 0.12 * wind;
  P.headPitch = -0.1 * hold;
  P.headYaw = 0.25 * hold;
  Object.assign(P.legs[0], { fwd: 0.22 * hold, out: 0.08, bend: 0.12 * hold });
  Object.assign(P.legs[1], { fwd: -0.24 * hold, out: 0.08, bend: 0.14 * hold });
  by.update();
  by.g.updateMatrixWorld(true);
  const head = to.rig.bones.head;
  for (const i of [0, 1] as const) {
    head.localToWorld(at.copy(GRIPS[i]));
    const a = P.arms[i];
    reachArm(P, i, by.torso.worldToLocal(at));
    a.fwd *= hold;
    a.out = 0.08 + (a.out - 0.08) * hold;
    a.bend = 0.15 + (a.bend - 0.15) * hold;
    a.twist = (a.twist ?? 0) * hold;
    a.reach = (a.reach ?? 0) * hold;
  }
  P.grip = [0.35 + 0.3 * hold, 0.35 + 0.3 * hold];
  by.update();
}

/** A look at the two of them from the side, drawn round to it (or put there: `reduced`) */
export function createFinishCam(camera: THREE.PerspectiveCamera, them: Stood, reduced: boolean): DeathCam {
  let t = 0;
  const mid = new THREE.Vector3();
  const out = new THREE.Vector3();
  let side = 0;
  return (dt, _pos, yaw, room) => {
    const mean = graspAt(them);
    mid.set((them.x + mean.x) / 2, them.y + 0.5, (them.z + mean.z) / 2);
    const way = (s: number) => out.set(Math.sin(them.face + s * 1.15) * 0.97, 0.24, Math.cos(them.face + s * 1.15) * 0.97);
    // (in front and to a side: the nearer one to where the camera is, or the other with a wall there)
    if (!side) {
      const near = Math.sin(yaw - them.face) >= 0 ? 1 : -1;
      side = room(mid, way(near), 1.5, 0.35, 0.5) >= room(mid, way(-near), 1.5, 0.35, 0.5) - 0.3 ? near : -near;
    }
    t += dt;
    way(side);
    out.multiplyScalar(room(mid, out, 1.75 - (reduced ? 0 : 0.25 * Math.min(1, t / FINISH.snap)), 0.35, 0.5)).add(mid);
    if (reduced) camera.position.copy(out);
    else camera.position.lerp(out, 1 - Math.exp(-7 * dt));
    camera.lookAt(mid);
    return yaw;
  };
}

interface Duet {
  by: number;
  to: number;
  them: Stood;
  from: { x: number; z: number } | null;
  t: number;
  snapped: boolean;
  a: Degen | null;
  b: Degen | null;
}
export interface FinishViewDeps {
  scene: THREE.Scene;
  reduced: boolean;
  /** Somebody of the two is out of it: seen, and able to move, again */
  free(id: number): void;
}
export function createFinishView(d: FinishViewDeps) {
  const all: Duet[] = [];
  const drop = (g: Degen | null) => {
    if (!g) return;
    g.g.removeFromParent();
    g.dispose();
  };
  function end(o: Duet) {
    const i = all.indexOf(o);
    if (i < 0) return;
    all.splice(i, 1);
    drop(o.a);
    drop(o.b);
    d.free(o.by);
    if (!o.snapped) d.free(o.to);
  }
  function figure(look: Look, at: Stood) {
    const f = createDegen(lookOutfit(look));
    f.g.scale.setScalar(FIGURE_SCALE);
    f.g.position.set(at.x, at.y, at.z);
    f.g.rotation.y = at.face;
    if (f.held) f.held.visible = false;
    moving(f.g);
    d.scene.add(f.g);
    return f;
  }
  return {
    get count() {
      return all.length;
    },
    /** Is this player in one? */
    has: (id: number) => all.some((o) => o.by === id || (o.to === id && !o.snapped)),
    /** `from`: where he was as he went for them */
    start(by: number, to: number, them: Stood, looks: [Look, Look], from: { x: number; z: number } | null) {
      const o: Duet = { by, to, them, from: d.reduced ? null : from, t: 0, snapped: false, a: null, b: null };
      all.push(o);
      const make = () => {
        if (!all.includes(o)) return;
        o.a = figure(looks[0], graspAt(them));
        if (!o.snapped) o.b = figure(looks[1], them);
      };
      // (a character's head may still be on its way: docs/characters-plan.md)
      if (looks.every((l) => headsReady(lookOutfit(l)))) make();
      else loadHeads().then(make, make);
    },
    /** The neck's gone: where they stood, for their body, or null if it wasn't being drawn */
    snap(by: number, to: number): Stood | null {
      const o = all.find((q) => q.by === by && q.to === to);
      if (!o) return null;
      o.snapped = true;
      o.t = Math.max(o.t, FINISH.snap);
      drop(o.b);
      o.b = null;
      return o.them;
    },
    /** Broken off: both of them are out of it */
    stop(by: number) {
      for (const o of all.filter((q) => q.by === by)) end(o);
    },
    update(dt: number) {
      for (const o of [...all]) {
        o.t += dt;
        if (o.a && o.from) {
          // (the last step in)
          const g = graspAt(o.them);
          const k = smooth(0, 0.2, o.t);
          o.a.g.position.set(o.from.x + (g.x - o.from.x) * k, g.y, o.from.z + (g.z - o.from.z) * k);
          if (k === 1) o.from = null;
        }
        if (o.a && o.b) poseFinish(o.a, o.b, Math.min(o.t, WOUND), d.reduced);
        else if (o.a) letGo(o.a, o.t);
        if (o.snapped ? o.t >= FINISH.snap + FINISH.after : o.t > FINISH.snap + 3) end(o);
      }
    },
    clear() {
      for (const o of [...all]) end(o);
    },
  };
}
/** His arms coming down, nobody in them any more */
function letGo(f: Degen, t: number) {
  const k = 1 - smooth(FINISH.snap + 0.1, FINISH.snap + FINISH.after, t);
  const P = f.pose;
  P.twist = 0.3 * k;
  P.lean = 0.08 * k;
  P.bob = -0.02 * k;
  P.headYaw = 0.25 * k;
  P.headPitch = -0.3 * smooth(FINISH.snap, FINISH.snap + 0.3, t);
  Object.assign(P.arms[0], { fwd: 1.35 * k, out: 0.08 + 0.25 * k, bend: 0.15 + 0.9 * k, twist: 0, reach: 0 });
  Object.assign(P.arms[1], { fwd: 1.2 * k, out: 0.08 + 0.35 * k, bend: 0.15 + 1.1 * k, twist: 0, reach: 0 });
  Object.assign(P.legs[0], { fwd: 0.22 * k, out: 0.05, bend: 0.1 * k + 0.04 });
  Object.assign(P.legs[1], { fwd: -0.24 * k, out: 0.05, bend: 0.12 * k + 0.04 });
  P.grip = [0.3 + 0.3 * k, 0.3 + 0.3 * k];
  f.update();
}
export type FinishView = ReturnType<typeof createFinishView>;
