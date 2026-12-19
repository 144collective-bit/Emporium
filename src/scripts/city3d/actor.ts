/*
 * Degen on screen (docs/film-plan.md Phase 4, docs/guide/film.md): the
 * film's actor drawn by the director (director.ts), a chunk of its own
 * fetched only when a film has him.
 *
 * On foot he moves as other players do (remote.ts): his own animator on the
 * motion capture (animator.ts, the same clips walk mode plays), fed from his
 * path in the film (film.ts `propPace()`: its velocity and heading on the
 * city's clock, so slow motion slows his legs with the traffic), the
 * planted-feet walk (locomotion.ts) under it until the capture's in. An act
 * on a key (film.ts `actAt()`: the emotes, emotes.ts) plays from its moment:
 * a wave, a cheer or a salute over his legs through the upper mask, a dance
 * taking all of him. Stepped on the film's time a frame at a time (a
 * recording seeks frame by frame); a jump (a scrub, a cut, a seek back) starts
 * the animator afresh and plays it through the second before (`PREROLL`), so
 * he's settled in his stride wherever the film is put.
 *
 * Riding, he sits on his bike, in his kart or at the hire boat's wheel (their
 * own chunks: bikes.ts, karts.ts, boat.ts, as other players are drawn,
 * remoteveh.ts), the vehicle moved along the path: its wheels rolled by the
 * ground covered (film.ts `propDistance()`), steered and leant into its
 * bends, a bike's foot down as it stops.
 *
 * Dressed in the film's own look (film.ts `Film.look`, else as he is in the
 * art), the same on any machine that records it.
 */
import * as THREE from 'three';
import { FIGURE_SCALE } from './skeleton';
import { HOLDING, RELAXED, createDegen, headsReady, loadHeads, lookOutfit, type Degen } from './character';
import { copyPose, createLocomotion, placeRoot, type Locomotion, type Root } from './locomotion';
import { GAITS, newMove, stepMove, type MoveState } from './movesim';
import { wrap } from './inertia';
import { loadMocap } from './mocap-load';
import { actAt, actorSpan, cityPace, onScreen, propAt, propDistance, propPace, type Film, type Prop } from './film';
import { CAR_PAINTS, type BikeId, type KartId } from './vehicleids';
import { DEFAULT_LOOK, type Look } from '../net/profile-data';
import type { Motion } from './remote';

const SCALE = FIGURE_SCALE;
/** The animator's step (the city's seconds): a frame of a recording at most */
const STEP = 1 / 30;
/** A move further than this (the city's seconds) since the last frame is a jump: started afresh, and played through this long before */
const JUMP = 0.5;
const PREROLL = 1;
/** How long an act takes to come in and go (the city's seconds) */
const ACT_EASE = 0.2;
/** Gravity in tiles a second squared (bike-sim.ts `G`), for a lean into a bend */
const G = 9.8 / 1.8;
const clamp = THREE.MathUtils.clamp;
const smooth = (x: number) => x * x * (3 - 2 * x);

let motion: Motion | null = null;
let motionAsk: Promise<Motion> | null = null;
/** The motion capture, the animator and the emotes (as walk mode loads them), once for every actor */
export function loadMotion(): Promise<Motion> {
  motionAsk ??= Promise.all([import('./animator'), loadMocap(), import('./onfoot')]).then(([anim, data, onFoot]) => (motion = { anim, data, onFoot }));
  return motionAsk;
}

export interface Actor {
  /** What it was made as (a different look, kind, model or paint makes it again) */
  readonly key: string;
  /** Where the film has him at `t` (hidden when he's not on screen) */
  pose(film: Film, p: Prop, t: number): void;
  dispose(): void;
}

/** What an actor is made as */
export const actorKey = (p: Prop, look: Look | undefined) => `${p.kind}/${p.model ?? ''}/${p.paint ?? ''}/${JSON.stringify(look ?? null)}`;

/** Degen made for a film: the look's head first if it's a character's, the vehicle's chunk if he rides, the capture if he walks */
export async function makeActor(scene: THREE.Scene, film: Film, p: Prop): Promise<Actor> {
  const outfit = lookOutfit(film.look ?? DEFAULT_LOOK);
  if (!headsReady(outfit)) await loadHeads();
  const key = actorKey(p, film.look);
  if (p.kind === 'degen') {
    // (the planted-feet walk stands in if the capture doesn't come)
    await loadMotion().catch(() => null);
    return onFoot(scene, createDegen(outfit), key);
  }
  return riding(scene, createDegen(outfit), p, key);
}

function onFoot(scene: THREE.Scene, fig: Degen, key: string): Actor {
  fig.g.scale.setScalar(SCALE);
  if (fig.held) fig.held.visible = true;
  scene.add(fig.g);
  const anim = motion?.anim.createAnimator(motion.data) ?? null;
  let move: MoveState = newMove(0);
  let loco: Locomotion = createLocomotion();
  const root0: Root = { roll: 0, pitch: 0, pivot: 0 };
  /** The city's time he was last stepped to (null: start afresh) */
  let last: number | null = null;

  /** One step of his animator and his planted-feet walk to `u` on the city's clock */
  function step(at: ReturnType<typeof propPace>, u: number, dt: number) {
    const q = at(u);
    const face = q.yaw + Math.PI / 2;
    const vx = q.speed * Math.cos(q.yaw);
    const vz = -q.speed * Math.sin(q.yaw);
    const ground = () => q.y;
    loco.update({ dt, t: u, x: q.x, y: q.y, z: q.z, vx, vz, face, grounded: true, vy: 0, scale: SCALE, ground, armed: false });
    if (!anim || dt <= 0) return;
    stepMove(move, vx, vz, true, dt, face);
    const sprint = clamp((q.speed - GAITS.run) / (GAITS.sprint - GAITS.run), 0, 1);
    anim.update({ dt, x: q.x, y: q.y, z: q.z, move, gx: vx, gz: vz, scale: SCALE, ground, sprint, grounded: true, vy: 0, faceGoal: face });
  }

  return {
    key,
    pose(film, p, t) {
      const shown = onScreen(film, p, t);
      fig.g.visible = shown;
      if (!shown) {
        last = null;
        return;
      }
      const at = propPace(film, p);
      const u = cityPace(film, t);
      // (a jump: afresh, played through the second before so he's in his stride)
      if (last === null || u < last - 1e-6 || u - last > JUMP) {
        const q = at(u);
        anim?.reset();
        move = newMove(q.yaw + Math.PI / 2);
        loco = createLocomotion();
        const begin = cityPace(film, actorSpan(film, p)[0]);
        last = Math.max(begin, u - PREROLL);
        step(at, last, 0);
      }
      while (last < u - 1e-6) {
        const dt = Math.min(STEP, u - last);
        last += dt;
        step(at, last, dt);
      }
      const q = at(u);
      const face = q.yaw + Math.PI / 2;
      const P = fig.pose;
      copyPose(loco.pose, P);
      // His act: an upper-body one over the capture's legs (the upper mask), the dance all of him
      let upper = 0;
      let dance = 0;
      const act = actAt(film, p, t);
      const of = motion?.onFoot;
      if (act && of) {
        const len = of.emoteSeconds(act.act);
        if (act.since < len) {
          of.emotePose(P, act.act, act.since);
          const k = smooth(clamp(Math.min(act.since, len - act.since) / ACT_EASE, 0, 1));
          if (of.emoteUpper(act.act)) upper = k;
          else dance = k;
        }
      }
      const w = anim && motion ? smooth(1 - dance) : 0;
      // (his hands as the playing take closes them)
      if (anim && w > 0 && !P.grip) {
        const g = RELAXED + (anim.grip - RELAXED) * w;
        P.grip = [g, fig.held?.visible ? Math.max(g, HOLDING) : g];
      }
      fig.update();
      if (anim && motion && w > 0) {
        motion.anim.applyTo(fig.rig, anim.rot, anim.hips, w, upper, face - anim.face);
        root0.roll = loco.root.roll * (1 - w);
        root0.pitch = loco.root.pitch * (1 - w);
        root0.pivot = loco.root.pivot;
        placeRoot(fig.g, q.x, q.y, q.z, face + wrap(anim.face - face) * w, SCALE, root0);
      } else placeRoot(fig.g, q.x, q.y, q.z, face, SCALE, loco.root);
    },
    dispose() {
      scene.remove(fig.g);
      fig.dispose();
    },
  };
}

/** Degen on his bike, in his kart or at the hire boat's wheel */
async function riding(scene: THREE.Scene, fig: Degen, p: Prop, key: string): Promise<Actor> {
  const hex = CAR_PAINTS.find((c) => c.id === p.paint)?.hex ?? CAR_PAINTS[0].hex;
  let group: THREE.Object3D;
  let place: (q: ReturnType<typeof propAt>, steer: number, lean: number, dist: number, brake: boolean) => void;
  let drop: () => void;
  if (p.kind === 'bike') {
    const { createBike } = await import('./bikes');
    const bike = createBike((p.model ?? 'streetbike') as BikeId, hex);
    bike.seat(fig);
    group = bike.group;
    place = (q, steer, lean, dist, brake) => {
      // (leaning about its own length into a bend, pitched with the ground)
      bike.group.rotation.set(lean, q.yaw, q.pitch, 'YXZ');
      bike.drive(dist, steer);
      // (the left foot comes down as it stops)
      bike.pose(steer, clamp((1 - q.speed) / 0.6, 0, 1));
      bike.lights(brake, false, null);
    };
    drop = () => bike.dispose();
  } else if (p.kind === 'kart') {
    const { createKart } = await import('./karts');
    const kart = createKart((p.model ?? 'rocket') as KartId, hex, { detail: 2 });
    kart.seat(fig);
    group = kart.group;
    group.rotation.order = 'YZX';
    place = (q, steer, lean, dist) => {
      kart.group.rotation.set(0, q.yaw, q.pitch);
      kart.drive(dist, steer);
      kart.lean(clamp(lean * 2, -1, 1));
    };
    drop = () => kart.dispose();
  } else {
    const [{ hireBoat }, { seatAtHelm, helmPose }] = await Promise.all([import('./riverlife3d'), import('./boat')]);
    const model = hireBoat();
    seatAtHelm(fig, model);
    group = model.group;
    place = (q, steer) => {
      // (the bow up with speed)
      model.group.rotation.set(0, q.yaw, clamp(q.speed * 0.012, 0, 0.09), 'YXZ');
      helmPose(fig, model, steer);
      fig.update();
    };
    drop = () => {
      fig.g.removeFromParent();
      model.group.removeFromParent();
      model.group.traverse((o) => void (o as THREE.Mesh).geometry?.dispose());
    };
  }
  scene.add(group);
  fig.g.visible = true;
  let lastDist = -1;
  return {
    key,
    pose(film, pr, t) {
      const shown = onScreen(film, pr, t);
      group.visible = shown;
      if (!shown) {
        lastDist = -1;
        return;
      }
      const q = propAt(film, pr, t);
      group.position.set(q.x, q.y, q.z);
      // (its turn rate's lean, as a bike's into a right turn: positive; its steer, left positive as the cars')
      const rate = q.turn * q.speed;
      const lean = clamp(-Math.atan((q.speed * rate) / G), -0.6, 0.6);
      const steer = clamp(rate * 0.35, -0.5, 0.5);
      const dist = propDistance(film, pr, t);
      const going = t > pr.keys[0].at && t < pr.keys[pr.keys.length - 1].at;
      place(q, steer, lean, lastDist < 0 ? 0 : dist - lastDist, (q.accel < -1.2 && q.speed > 0.3) || (going && q.speed < 0.1));
      lastDist = dist;
    },
    dispose() {
      drop();
      scene.remove(group);
      fig.dispose();
    },
  };
}
