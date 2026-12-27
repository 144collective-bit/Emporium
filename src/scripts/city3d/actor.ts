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
 *
 * With a car (Phase 4b): getting in, he plays walk mode's moment on the
 * film's time (moments.ts `carMark()`, momentposes.ts: his hand to the
 * handle, the door swinging open, the step in and down onto the seat), then
 * sits at the wheel of the film's car, fitted out as your own is (carcabin.ts:
 * seen through its glass, his hands on the wheel turning with its steering,
 * carride.ts `ride()`); its door shut behind him on the film's time
 * (`doorAt()`); getting out is the same backwards. Flying, he's in one of the
 * five aircraft (aircraft.ts `createFleet()`): pitched into its climbs,
 * banked into its turns, its gear down near the ground, its props or rotors
 * turning.
 *
 * Two together (Phase 4g): a fist bump and a high five (filmpair.ts), each
 * turned to the other, their right hands meeting between them.
 */
import * as THREE from 'three';
import { FIGURE_SCALE } from './skeleton';
import { HOLDING, RELAXED, headsReady, loadHeads, lookOutfit, type Degen } from './character';
import { playerDegen } from './playerfig';
import { copyPose, createLocomotion, placeRoot, type Locomotion, type Root } from './locomotion';
import { GAITS, newMove, stepMove, type MoveState } from './movesim';
import { wrap } from './inertia';
import { loadMocap } from './mocap-load';
import { actAt, actorSpan, airAt, benchNear, BOARD_IN, BOARD_OUT, carryingAt, cityPace, crates, doorAt, doorSpot, FILM_JUMP, HOVERS, isPaired, jumpsOf, lookOf, lookTarget, MOMENT_IN, MOMENT_TURN, momentAt, momentSpan, onScreen, pairOf, PLANE_AIR, propAt, propDistance, propPace, rideAt, type Film, type MomentNow, type Prop } from './film';
import { meetAt, outOfStep, pairPose, stepsBehind } from './filmpair';
import { CAR_PAINTS, type BikeId, type KartId, type PlaneId } from './vehicleids';
import { HIP_HEIGHT } from './skeleton';
import { MOMENT, alightMark, benchMark, chairMark, counterMark, crateMark, doorMark, smooth as easeM, type Mark, type Moment } from './moments';
import type { Over } from './vault';
import { toon } from './kit';
import { groundUnder } from './freecam';
import type { Car } from './cars';
import { CAR_SCALE } from './carspec';
import { INTERIORS } from './carinside';
import type { CarState } from './drive-sim';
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

/** What actors are made of fetched ahead (a cut scene's coming up: cutscenes.ts) */
export const warmActors = () => void Promise.all([loadMotion(), loadHeads()]).catch(() => {});

/** The film's cars, by their prop's id (the director's), for getting him into one */
export type CarsOf = (id: string) => Car | null;

export interface Actor {
  /** What it was made as (a different look, kind, model or paint makes it again) */
  readonly key: string;
  /** Where the film has him at `t` (hidden when he's not on screen); `cars` the film's cars, for him getting into one; `cam` where the camera is (a look into the lens) */
  pose(film: Film, p: Prop, t: number, cars?: CarsOf, cam?: { x: number; y: number; z: number }): void;
  dispose(): void;
}

/** The aircraft's models (remoteveh.ts's), off the ground above this (tiles) it flies, below this its gear is down */
const PLANE_MODEL: Record<PlaneId, 'prop' | 'bizjet' | 'heli' | 'fighter' | 'utility'> = { prop: 'prop', bizjet: 'bizjet', heli: 'heli', fighter: 'fighter', chopper: 'utility' };
const PLANE_GEAR = 10;

/** A car's top speed for its rev counter's sweep (tiles a second), and how long getting in or out takes him to turn */
const TOP = 30;
const TURN_IN = 0.2;
/** Sliding over from the passenger's seat to the wheel (carride.ts `SLIDE`) */
const SLIDE = 0.5;
/** Where he leaves the car's door getting out: away from it, turned this much to its front */
const OUT_TURN = 0.45;

/** Walk mode's moment at `u` of its way (moments.ts `createMoment()`), as momentposes.ts reads it: the film's own time, no state */
function clipAt(mark: Mark, u: number): Moment {
  const amount = () => (mark.kind === 'board' ? easeM((u / (mark.fireAt ?? 1) - 0.45) / 0.55) : 1 - easeM(u));
  return { mark, u, amount, lifted: () => 0 } as unknown as Moment;
}
/** ...and any of the others (Phase 4d) with its amount and (a crate) how far it's lifted, worked out by the film */
const fakeMoment = (mark: Mark, u: number, amount: number, lifted = 0) => ({ mark, u, amount: () => amount, lifted: () => lifted }) as unknown as Moment;
/** His eye over his feet (tiles), how far his head turns to a look before his body turns the rest, and up or down */
const EYE = 0.92;
const HEAD_MOST = 0.9;
const PITCH_MOST = 0.45;

/**
 * The mark of his moment (Phase 4d) on its key, as walk mode makes it (moments.ts): where he stands is his key's place
 * (the editor put it there), facing the thing; a sit on the bench by the point, else on the point facing his key
 */
function markOf(mo: MomentNow, y: number): Mark | null {
  const k = mo.key;
  if (!k.on) return null;
  const on = { x: k.on[0], z: k.on[2] };
  let m: Mark;
  if (mo.moment === 'door') m = doorMark(on, k.x, k.z, y);
  else if (mo.moment === 'lean') m = counterMark(on, k.on[1], y, k.x, k.z);
  else if (mo.moment === 'pick' || mo.moment === 'put') {
    m = crateMark(mo.moment, on, k.x, k.z, y);
    if (m.seat) m.seat.y = groundUnder(on.x, on.z) + MOMENT.crate.h / 2;
  } else if (mo.moment === 'sit' && k.chair) m = chairMark({ ...on, ...k.chair }, k, y);
  else if (mo.moment === 'sit') m = benchMark(benchNear(on.x, on.z) ?? { x: on.x, z: on.z, ry: Math.atan2(k.x - on.x, k.z - on.z) }, y);
  else return null;
  m.x = k.x;
  m.z = k.z;
  m.y = y;
  return m;
}
/** Where his root is getting in or out (moments.ts `root()`): from his mark down onto the seat, or back */
function rootAt(mark: Mark, k: number) {
  const s = mark.seat!;
  const seatY = s.y - (HIP_HEIGHT - 0.03) * SCALE;
  return { x: mark.x + (s.x - mark.x) * k, y: mark.y + (seatY - mark.y) * k, z: mark.z + (s.z - mark.z) * k };
}

/** What an actor is made as */
export const actorKey = (p: Prop, look: Look | undefined) => `${p.kind}/${p.model ?? ''}/${p.paint ?? ''}/${JSON.stringify(look ?? null)}`;

/** Degen made for a film: the look's head first if it's a character's, the vehicle's chunk if he rides, the capture if he walks */
export async function makeActor(scene: THREE.Scene, film: Film, p: Prop): Promise<Actor> {
  const look = lookOf(film, p);
  const outfit = lookOutfit(look ?? DEFAULT_LOOK);
  if (!headsReady(outfit)) await loadHeads();
  const key = actorKey(p, look);
  if (p.kind === 'degen') {
    // (the planted-feet walk stands in if the capture doesn't come)
    await loadMotion().catch(() => null);
    return onFoot(scene, playerDegen(outfit), key);
  }
  return riding(scene, playerDegen(outfit), p, key);
}

function onFoot(scene: THREE.Scene, fig: Degen, key: string): Actor {
  fig.g.scale.setScalar(SCALE);
  if (fig.held) fig.held.visible = true;
  scene.add(fig.g);
  const anim = motion?.anim.createAnimator(motion.data) ?? null;
  // (the packs it reaches for now and then, as walk mode's: a standing jump's take-off)
  if (anim) anim.need = (pack) => void loadMocap(pack).then((more) => anim.extend(more), () => {});
  /** His jumps' take-offs on the city's time (Phase 4d), for the steps */
  let jumps: number[] = [];
  /** How far his steps fall behind the one he walks beside (Phase 4g), so they're not in lockstep */
  let behind = 0;
  /** The film's crates (Phase 4d: walk mode's), one for each he picks up */
  const crateMat = toon('#b9874a');
  const crateGeo = new THREE.BoxGeometry(MOMENT.crate.w, MOMENT.crate.h, MOMENT.crate.d);
  const crateMeshes: THREE.Mesh[] = [];
  const crateMesh = (i: number) => {
    while (crateMeshes.length <= i) {
      const m = new THREE.Mesh(crateGeo, crateMat);
      m.scale.setScalar(SCALE / FIGURE_SCALE);
      scene.add(m);
      crateMeshes.push(m);
    }
    return crateMeshes[i];
  };
  const hideCrates = () => crateMeshes.forEach((m) => (m.visible = false));
  let move: MoveState = newMove(0);
  let loco: Locomotion = createLocomotion();
  const root0: Root = { roll: 0, pitch: 0, pivot: 0 };
  /** The city's time he was last stepped to (null: start afresh) */
  let last: number | null = null;

  /** One step of his animator and his planted-feet walk to `u` on the city's clock */
  function step(at: ReturnType<typeof propPace>, u: number, dt: number) {
    const q = at(u - outOfStep(at, u, behind));
    const face = q.yaw + Math.PI / 2;
    const vx = q.speed * Math.cos(q.yaw);
    const vz = -q.speed * Math.sin(q.yaw);
    const ground = () => q.y;
    // (off the ground in a jump: Phase 4d, on the game's take-off and gravity)
    const air = airAt(jumps, u);
    const y = q.y + (air?.y ?? 0);
    loco.update({ dt, t: u, x: q.x, y, z: q.z, vx, vz, face, grounded: !air, vy: air?.vy ?? 0, scale: SCALE, ground, armed: false });
    if (!anim || dt <= 0) return;
    stepMove(move, vx, vz, !air, dt, face);
    const sprint = clamp((q.speed - GAITS.run) / (GAITS.sprint - GAITS.run), 0, 1);
    anim.update({ dt, x: q.x, y, z: q.z, move, gx: vx, gz: vz, scale: SCALE, ground, sprint, grounded: !air, vy: air?.vy ?? 0, jump: FILM_JUMP.v, gravity: FILM_JUMP.g, faceGoal: face });
  }

  /** The car he's sat in (its `seat()` has him), and the door of one he last swung */
  let seatedIn: Car | null = null;
  let swung: { car: Car; side: number } | null = null;
  let rodeAt: number | null = null;
  const unseat = () => {
    if (!seatedIn) return;
    seatedIn.seat?.(null);
    seatedIn = null;
    scene.add(fig.g);
    fig.g.scale.setScalar(SCALE);
  };
  const rideCar = { x: 0, z: 0, yaw: 0, speed: 0, vx: 0, vz: 0, steer: 0, yawRate: 0, drift: 0 } as CarState;

  return {
    key,
    pose(film, p, t, cars, cam) {
      // The door of his car on the film's time, shut again on any he's done with
      const dr = doorAt(film, p, t);
      const dc = dr ? (cars?.(dr.car.id) ?? null) : null;
      if (swung && (swung.car !== dc || swung.side !== dr?.side)) swung.car.doorAt?.(swung.side, 0);
      swung = dc?.doorAt && dr ? (dc.doorAt(dr.side, dr.k), { car: dc, side: dr.side }) : null;

      const r = rideAt(film, p, t);
      const car = r ? (cars?.(r.car.id) ?? null) : null;
      const u = cityPace(film, t);
      // At the wheel: sat in the car (it carries him), his hands on its wheel as it steers, the body on its springs
      if (r?.phase === 'seated') {
        last = null;
        hideCrates();
        if (!car?.seat) {
          unseat();
          fig.g.visible = false;
          return;
        }
        if (seatedIn !== car) {
          unseat();
          car.seat(fig);
          seatedIn = car;
        }
        fig.g.visible = true;
        // (in by the passenger's door, across to the wheel as walk mode slides him: carride.ts, on the film's time)
        const hip = INTERIORS[car.spec.id].hip[2];
        const slide = r.side && p.keys[r.key].ride === 'in' ? smooth(clamp((r.since - BOARD_IN) / SLIDE, 0, 1)) : 1;
        fig.g.position.z = -hip + 2 * hip * slide;
        const q = propAt(film, r.car, t);
        const dt = rodeAt === null ? 0 : clamp(u - rodeAt, 0, 0.1);
        rodeAt = u;
        const wheelbase = car.spec.L * 0.6 * CAR_SCALE;
        // (the cars' steering: right positive, drive-sim.ts; the film's turn is left positive)
        Object.assign(rideCar, { x: q.x, z: q.z, yaw: q.yaw, speed: q.speed, vx: q.speed * Math.cos(q.yaw), vz: -q.speed * Math.sin(q.yaw), steer: -clamp(Math.atan(wheelbase * q.turn), -0.55, 0.55), yawRate: q.turn * q.speed });
        car.ride?.(rideCar, dt, 0, q.accel, clamp(q.speed / TOP, 0.08, 1), TOP, q.y, (x, z) => groundUnder(x, z));
        return;
      }
      rodeAt = null;
      unseat();
      const shown = onScreen(film, p, t);
      fig.g.visible = shown;
      if (!shown) {
        last = null;
        hideCrates();
        return;
      }
      const at = propPace(film, p);
      jumps = jumpsOf(film, p);
      behind = jumps.length ? 0 : stepsBehind(film, p);
      // (a jump: afresh, played through the second before so he's in his stride; getting out, from his key)
      if (last === null || u < last - 1e-6 || u - last > JUMP) {
        const q = at(u);
        anim?.reset();
        move = newMove(q.yaw + Math.PI / 2);
        loco = createLocomotion();
        // (from his path's start if that's before he's seen: already in his stride at the cut)
        let begin = cityPace(film, Math.min(p.keys[0].at, actorSpan(film, p)[0]));
        if (r?.phase === 'out') begin = Math.max(begin, u - r.since);
        last = Math.max(begin, u - PREROLL);
        step(at, last, 0);
      }
      while (last < u - 1e-6) {
        const dt = Math.min(STEP, u - last);
        last += dt;
        step(at, last, dt);
      }
      const q = at(u);
      // (off the ground in a jump)
      q.y += airAt(jumps, u)?.y ?? 0;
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
      // Getting into or out of a car: walk mode's moment on the film's time, the capture stepping aside
      let w = anim && motion ? smooth(1 - dance) : 0;
      let rx = q.x;
      let ry = q.y;
      let rz = q.z;
      let rf = face;
      const k = r ? p.keys[r.key] : null;
      const mark = r && k && car ? doorSpot(film, r.car, k.at, k.x, k.z) : null;
      if (r && k && mark?.seat && of) {
        let m: Mark = mark;
        let mu: number;
        if (r.phase === 'in') {
          mu = r.since / (mark.t ?? 1);
          rf = face + wrap(mark.face - face) * smooth(clamp(r.since / TURN_IN, 0, 1));
          w *= 1 - smooth(clamp(r.since / TURN_IN, 0, 1));
        } else {
          // (out of the door he went in by, away from it and a little to its front; the capture back as he's clear)
          const cq = propAt(film, r.car, k.at);
          const sg = r.side ? 1 : -1;
          const out = Math.atan2(sg * Math.sin(cq.yaw) + OUT_TURN * Math.cos(cq.yaw), sg * Math.cos(cq.yaw) - OUT_TURN * Math.sin(cq.yaw));
          m = alightMark('car', mark.seat, { x: k.x, z: k.z }, mark.y, out);
          mu = r.since / BOARD_OUT;
          const back = smooth(clamp((mu - 0.75) / 0.25, 0, 1));
          rf = out + wrap(face - out) * back;
          w *= back;
        }
        const mm = clipAt(m, clamp(mu, 0, 1));
        const rt = rootAt(m, mm.amount());
        rx = rt.x;
        ry = rt.y;
        rz = rt.z;
        of.momentPose(P, mm, 1, rx, ry, rz, rf, SCALE, u);
      }
      // A moment on foot (Phase 4d): walk mode's keyed pose on the film's time, the capture stepping aside for it
      const mo = r ? null : momentAt(film, p, t);
      let look: { yaw: number; pitch: number; w: number } | null = null;
      let crateNow: { x: number; y: number; z: number; face: number } | null = null;
      if (mo && of) {
        const s = mo.since;
        const len = mo.len;
        const ease = (a: number) => smooth(clamp(a, 0, 1));
        // (in and out of it over `span`; one lasting to the end of his path never comes out)
        const inOut = (span: number) => ease(s / span) * (Number.isFinite(len) ? 1 - ease((s - (len - span)) / span) : 1);
        const k = mo.key;
        if (mo.moment === 'look' || mo.moment === 'camera') {
          // His head to it, his body turning the rest of the way
          const tg = mo.moment === 'camera' ? (cam ?? null) : lookTarget(film, k, t);
          if (tg) {
            const dx = tg.x - rx;
            const dz = tg.z - rz;
            const rel = wrap(Math.atan2(dx, dz) - rf);
            const lw = inOut(MOMENT_IN.look);
            const head = clamp(rel, -HEAD_MOST, HEAD_MOST);
            rf += (rel - head) * lw;
            look = { yaw: head, pitch: clamp(Math.atan2(tg.y - (ry + EYE), Math.hypot(dx, dz)), -PITCH_MOST, PITCH_MOST), w: lw };
          }
        } else if (mo.moment === 'vault') {
          // Over it to his next key (vault.ts, as walk mode goes over), its time the keys'
          const nk = p.keys[mo.i + 1];
          if (k.over && nk && len > 1e-3) {
            const g0 = groundUnder(k.x, k.z);
            const g1 = groundUnder(nk.x, nk.z);
            const o = { kind: k.over.kind, box: [0, 0, 0, 0, k.over.top], dir: Math.atan2(nk.x - k.x, nk.z - k.z), x0: k.x, z0: k.z, x1: nk.x, z1: nk.z, near: k.over.near, far: k.over.far, top: k.over.top, h: k.over.top - g0, dur: len, g0, g1, len: Math.hypot(nk.x - k.x, nk.z - k.z) } as Over;
            const v = clamp(s / len, 0, 1);
            const o2 = of.overAt(o, v, g0, g1);
            rx = o2.x;
            ry = o2.y;
            rz = o2.z;
            rf = o2.face;
            const aside = ease(v / 0.1) * (1 - ease((v - 0.9) / 0.1));
            w *= 1 - aside;
            of.overPose(P, o, v, aside, rx, ry, rz, rf, SCALE);
          }
        } else if (isPaired(mo.moment)) {
          // A fist bump or a high five (Phase 4g): turned to them, his right hand to theirs between the two
          const o = pairOf(film, p, k);
          if (o) {
            const b = propAt(film, o, k.at);
            rf += wrap(Math.atan2(b.x - rx, b.z - rz) - rf) * inOut(MOMENT_TURN);
            // (on his own feet for it: the capture's sway would take his hand off theirs)
            w *= 1 - inOut(0.3);
            pairPose(P, mo.moment, s, rx, ry, rz, rf, SCALE, meetAt(mo.moment, { x: k.x, y: groundUnder(k.x, k.z), z: k.z }, b));
          }
        } else if (mo.moment !== 'jump') {
          const mark = markOf(mo, q.y);
          if (mark) {
            // Turned to it, then its clip: a door's push, down onto the seat, onto the counter, down to the crate
            rf += wrap(mark.face - rf) * inOut(MOMENT_TURN);
            w *= 1 - inOut(0.15);
            const after = Math.max(0, s - MOMENT_TURN);
            let mu = 0;
            let amount = 0;
            let lifted = 0;
            if (mo.moment === 'door') {
              mu = clamp(s / MOMENT.door.t, 0, 1);
              amount = s < MOMENT.door.t ? easeM(mu / 0.5) * (1 - easeM((mu - 0.7) / 0.3)) : 0;
            } else if (mo.moment === 'pick' || mo.moment === 'put') {
              mu = clamp(after / MOMENT.crate.t, 0, 1);
              amount = s > MOMENT_TURN ? Math.sin(Math.PI * mu) : 0;
              const fa = MOMENT.crate.fireAt;
              const up = easeM((mu - fa) / (1 - fa));
              lifted = mo.moment === 'pick' ? up : 1 - up;
            } else {
              const [down, upT] = mo.moment === 'sit' ? [MOMENT.bench.down, MOMENT.bench.up] : [MOMENT.counter.in, MOMENT.counter.out];
              mu = clamp(after / down, 0, 1);
              amount = easeM(mu) * (Number.isFinite(len) ? 1 - easeM((s - (len - upT)) / upT) : 1);
            }
            const mm = fakeMoment(mark, mu, amount, lifted);
            if (mo.moment === 'sit') {
              const rt = rootAt(mark, amount);
              rx = rt.x;
              ry = rt.y;
              rz = rt.z;
            }
            of.momentPose(P, mm, 1, rx, ry, rz, rf, SCALE, u);
            if (mo.moment === 'pick' || mo.moment === 'put') {
              const c = of.crateAt(mm, rx, ry, rz, rf, SCALE);
              if (c) crateNow = { ...c, face: mark.face };
            }
          }
        }
      }
      // A crate in both hands on the walk between a pick and a put (the capture's legs under it)
      const carrying = !r && !crateNow && carryingAt(film, p, t) && !!of;
      if (carrying && of) {
        of.carryPose(P, 1, rx, ry, rz, rf, SCALE);
        upper = Math.max(upper, 1);
        const c = of.carriedAt(rx, ry, rz, rf, SCALE);
        crateNow = { ...c, face: rf };
      }
      // The crates: where each stands, or the one he has
      hideCrates();
      crates(p).forEach(([a, b], ci) => {
        const m = crateMesh(ci);
        const [a0, a1] = momentSpan(film, p, a);
        const mine = mo && (mo.i === a || mo.i === b);
        if (mine || (u >= a1 - 1e-9 && (b === null || u < cityPace(film, p.keys[b].at)))) {
          if (!crateNow) return;
          m.position.set(crateNow.x, crateNow.y, crateNow.z);
          m.rotation.y = crateNow.face;
        } else {
          const at = u < a0 ? p.keys[a].on : b !== null && u >= momentSpan(film, p, b)[1] - 1e-9 ? p.keys[b].on : null;
          if (!at) return;
          m.position.set(at[0], groundUnder(at[0], at[2]) + (MOMENT.crate.h / 2) * (SCALE / FIGURE_SCALE), at[2]);
          m.rotation.y = 0;
        }
        m.visible = true;
      });
      // (his hands as the playing take closes them)
      if (anim && w > 0 && !P.grip) {
        const g = RELAXED + (anim.grip - RELAXED) * w;
        P.grip = [g, fig.held?.visible ? Math.max(g, HOLDING) : g];
      }
      fig.update();
      if (anim && motion && w > 0) {
        motion.anim.applyTo(fig.rig, anim.rot, anim.hips, w, upper, rf - anim.face);
        if (look) motion.anim.addLook(fig.rig, look.yaw, look.pitch, look.w);
        root0.roll = loco.root.roll * (1 - w);
        root0.pitch = loco.root.pitch * (1 - w);
        root0.pivot = loco.root.pivot;
        placeRoot(fig.g, rx, ry, rz, rf + wrap(anim.face - rf) * w, SCALE, root0);
      } else placeRoot(fig.g, rx, ry, rz, rf, SCALE, loco.root);
    },
    dispose() {
      if (swung) swung.car.doorAt?.(swung.side, 0);
      for (const m of crateMeshes) scene.remove(m);
      crateGeo.dispose();
      crateMat.dispose();
      unseat();
      scene.remove(fig.g);
      fig.dispose();
    },
  };
}

/** Degen on his bike, in his kart or at the hire boat's wheel */
async function riding(scene: THREE.Scene, fig: Degen, p: Prop, key: string): Promise<Actor> {
  const hex = CAR_PAINTS.find((c) => c.id === p.paint)?.hex ?? CAR_PAINTS[0].hex;
  let group: THREE.Object3D;
  let place: (q: ReturnType<typeof propAt>, steer: number, lean: number, dist: number, brake: boolean, u?: number, over?: number) => void;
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
  } else if (p.kind === 'plane') {
    // (he's inside, out of sight: walk mode hides him in an aircraft's cockpit too)
    const { createFleet } = await import('./aircraft');
    const fleet = createFleet(PLANE_MODEL[(p.model ?? 'prop') as PlaneId], [hex]);
    const hover = HOVERS.includes((p.model ?? 'prop') as PlaneId);
    group = fleet.group;
    fig.g.visible = false;
    let lastU: number | null = null;
    place = (q, _steer, _lean, _dist, _brake, u = 0, over = 0) => {
      const air = over > PLANE_AIR;
      // (into its turn's bank: film.ts `propAt()`, the same the Cockpit leans with)
      const roll = q.roll;
      fleet.set(0, {
        x: q.x,
        y: q.y,
        z: q.z,
        yaw: q.yaw,
        pitch: air || hover ? q.pitch : 0,
        roll,
        v: q.speed,
        ground: !air,
        gear: over < PLANE_GEAR,
        power: air || q.speed > 0.3 ? 1 : 0.35,
        stick: { turn: clamp(-roll, -1, 1), climb: clamp(q.pitch * 2, -1, 1) },
      });
      const dt = lastU === null ? 0 : clamp(u - lastU, 0, 0.1);
      lastU = u;
      fleet.update(u, dt);
    };
    drop = () => fleet.dispose();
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
      // (an aircraft is placed by its fleet)
      if (pr.kind !== 'plane') group.position.set(q.x, q.y, q.z);
      // (its turn rate's lean, as a bike's into a right turn: positive; its steer, left positive as the cars')
      const rate = q.turn * q.speed;
      const lean = clamp(-Math.atan((q.speed * rate) / G), -0.6, 0.6);
      const steer = clamp(rate * 0.35, -0.5, 0.5);
      const dist = propDistance(film, pr, t);
      const going = t > pr.keys[0].at && t < pr.keys[pr.keys.length - 1].at;
      place(q, steer, lean, lastDist < 0 ? 0 : dist - lastDist, (q.accel < -1.2 && q.speed > 0.3) || (going && q.speed < 0.1), cityPace(film, t), q.y - groundUnder(q.x, q.z));
      lastDist = dist;
    },
    dispose() {
      drop();
      scene.remove(group);
      fig.dispose();
    },
  };
}
