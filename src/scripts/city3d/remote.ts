/*
 * Other players in multiplayer: each one a full Degen in their own outfit
 * and gun (with its finish), smoothed between the server's snapshots (drawn a little
 * in the past so there's always a snapshot either side), with walk, run,
 * jump, gun and emote poses, and a name tag with their rank badge that
 * shows emote and phrase bubbles.
 *
 * The animation revamp's Phase 5: once walk mode has the motion capture and
 * its animator (`Motion`, walk.ts's), each player near enough moves on an
 * animator of their own (animator.ts), fed from where they're drawn: their
 * own movement springs follow the velocity seen between frames and the
 * facing the server sends, as the stick drives the player's. The gun hold
 * and the emotes go on top as before (with a gun in hand the animator gives
 * only the legs and hips). Near players run it every frame, further ones at
 * `FAR_DT`, and past `ANIM_FAR` (or in the air, or emoting) the planted-feet
 * walk (locomotion.ts) carries on as before.
 *
 * In a vehicle (docs/multiplayer-plan.md, "What others see": their mode in
 * the snapshot's flags and what they're in, `PlayerInfo.veh`) they're drawn
 * in it (remoteveh.ts): their car, bike, kart, aircraft or the hire boat;
 * riding a taxi, the metro or the river bus they're out of sight (the ride
 * carries them). A jump between two snapshots (fast travel, the end of a ride
 * or a race: further than the way they're moving goes, `jumped()`) is drawn
 * as a jump, not a slide across the city.
 */
import * as THREE from 'three';
import { FIGURE_SCALE } from './skeleton';
import { CROWD_VIEW, HOLDING, RELAXED, createDegen, headsReady, loadHeads, lookOutfit, type Degen } from './character';
import { copyPose, createLocomotion, placeRoot, type Locomotion, type Root } from './locomotion';
import type { Animator } from './animator';
import type { MoData } from './mocap';
import { onLens } from './lens';
import { heardFrom, pace, stepLoud, type Heard } from './finish';
import { newMove, stepMove, type MoveState } from './movesim';
import { wrap } from './inertia';
import { buildGun, gunSpec, type Gun } from './guns';
import { holdGun, newStance, type Stance } from './stance';
import { WEAPONS } from './combat-sim';
import { homeInside } from './deeddoors';
import { RANKS } from '../net/profile-data';
import { EMOTES, PHRASES } from '../net/chat';
import { FLAG, INTERP_DELAY, lowOf, jumped as leapt, modeOf, sameVehicle, vehFace, type Parked, type PlayerInfo, type SnapRow } from '../net/protocol';
import { THROW_TIME, throwArm } from './nadeview';
import { heardHere } from './enginesound';
import { BIKE_VOICE } from './mybike';
import { VOICE } from './mycar';
import type { BikeId, CarId, PlaneId } from './vehicleids';
import { bodies } from './life';
import { inRoad, parkedVehicle, remoteVehicle, type RemoteVehicle } from './remoteveh';
import { CHEST, LOW, heightOf, hitBody, type BodyHit, type Stood } from './pvp-sim';

/** Same size as the walker */
const SCALE = FIGURE_SCALE;
const TAG_RANGE = 30;
/** How near a vehicle somebody left parked is drawn (tiles), and how long one just taken stands on until its driver's seen in it (seconds) */
const PARKED_FAR = 130;
const TAKEN = 1.5;
/** The motion capture and its animator module, once walk mode has them */
export interface Motion {
  anim: typeof import('./animator');
  data: MoData;
  /** The emotes (and the gaze and the vault, walk mode's), loaded with it */
  onFoot: typeof import('./onfoot');
}
/** Within this of the camera a player's animator runs every frame, to `ANIM_FAR` at `FAR_DT`, beyond it not at all */
const ANIM_NEAR = 25;
const ANIM_FAR = 70;
const FAR_DT = 1 / 30;
/** A move between frames further than this is a jump (a warp, a fast travel): the animator starts afresh */
const JUMP = 1.55;
const smooth = (x: number) => x * x * (3 - 2 * x);

interface Sample {
  t: number;
  x: number;
  y: number;
  z: number;
  face: number;
  pitch: number;
  speed: number;
  flags: number;
}

interface Remote {
  info: PlayerInfo;
  fig: Degen;
  pivot: THREE.Group;
  gun: Gun;
  /** How far they're turned side-on to hold their gun */
  stance: Stance;
  samples: Sample[];
  /** Last time this player was in a snapshot (local seconds) */
  seenAt: number;
  /** Their walk and run with planted feet, from where they're drawn each frame (and where that was last frame) */
  loco: Locomotion;
  last: { x: number; z: number } | null;
  aim: number;
  air: number;
  reload: number;
  /** 0 put away .. 1 in hand */
  draw: number;
  emote: { id: string; t: number } | null;
  /** Their animator on the motion capture, once it's in and they're near enough; how much of it shows, and how much the upper body is their own (the gun's) */
  anim: Animator | null;
  move: MoveState;
  mocapW: number;
  upperW: number;
  /** Time since their animator last stepped (far ones step less often) */
  animDt: number;
  root0: Root;
  tag: HTMLElement;
  bubble: HTMLElement;
  bubbleT: number;
  muted: boolean;
  /** What they're in, drawn (null on foot) */
  veh: RemoteVehicle | null;
  /** What they've left parked, by what it is and where: drawn once it's near enough (`drop` takes it away), `gone` seconds after they've taken it */
  parked: Map<string, { v: Parked; drop: (() => void) | null; gone: number }>;
  /** Where they were drawn last frame, if they were, and whether a shot can hurt them there (pvp-sim.ts) */
  drawn: Stood | null;
  /** How far into a crouch (eased, as walk.ts's own) */
  low: number;
  open: boolean;
  /** Killed and not back yet: gore.ts has their body */
  dead: boolean;
  /** In a finishing move (finishview.ts draws the two of them) */
  held: boolean;
  /** When they were last heard to take a step (local seconds) */
  stepAt: number;
  /** Seconds into throwing a grenade (nadeview.ts), or -1 */
  toss: number;
}

const lerpAngle = (a: number, b: number, k: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

export function createRemotes(scene: THREE.Scene, camera: THREE.PerspectiveCamera, layer: HTMLElement, motion: () => Motion | null = () => null, step: (gain: number, from: Heard) => void = () => {}) {
  const players = new Map<number, Remote>();
  /** Local clock minus the server's clock, smoothed */
  let offset: number | null = null;
  /** The server time everyone was drawn at last frame, no later than the newest snapshot */
  let drawnAt: number | undefined;
  let newest = 0;
  const now = () => performance.now() / 1000;

  /** A player's figure built again (a new look, or their head's chunk in) */
  function refigure(r: Remote, info: PlayerInfo) {
    unride(r);
    r.gun.dispose();
    dropFigure(r);
    Object.assign(r, figure(info));
  }
  function figure(info: PlayerInfo) {
    const o = lookOutfit(info.look);
    // (a character's head, docs/characters-plan.md: built again once its chunk is in)
    if (!headsReady(o))
      loadHeads().then(() => {
        const r = players.get(info.id);
        if (r && r.info === info) refigure(r, info);
      }, () => {});
    const fig = createDegen(o);
    fig.g.scale.setScalar(SCALE);
    fig.g.visible = false;
    if (fig.held) fig.held.visible = true;
    const pivot = new THREE.Group();
    const gun = buildGun(info.weapon, info.skin, { shadows: true });
    pivot.add(gun.group);
    pivot.visible = false;
    fig.torso.add(pivot);
    scene.add(fig.g);
    return { fig, pivot, gun };
  }
  function dropFigure(r: Pick<Remote, 'fig'>) {
    scene.remove(r.fig.g);
    // Geometry and bones are built per figure; materials are shared (cached), so only those go
    r.fig.dispose();
  }

  function paintTag(r: Remote) {
    const rank = RANKS.find((k) => k.id === r.info.rank) ?? RANKS[0];
    r.tag.querySelector('b')!.textContent = r.info.name;
    const badge = r.tag.querySelector<HTMLElement>('.mp-rank')!;
    badge.textContent = rank.name;
    badge.dataset.rank = rank.id;
  }

  function showBubble(r: Remote, text: string, seconds: number) {
    if (r.muted) return;
    r.bubble.textContent = text;
    r.bubble.hidden = false;
    r.bubbleT = seconds;
  }

  const head = new THREE.Vector3();
  const ear = new THREE.Vector3();
  const scr = new THREE.Vector3();
  /** Out of their vehicle: it goes, and their Degen stands in the city again */
  function unride(r: Pick<Remote, 'veh' | 'fig' | 'last' | 'anim'>) {
    if (!r.veh) return;
    r.veh.dispose();
    r.veh = null;
    if (!r.fig.g.parent) scene.add(r.fig.g);
    r.last = null;
    r.anim?.reset();
  }
  /** The name tag over their head (hidden far away or behind the camera) */
  function placeTag(r: Remote, x: number, y: number, z: number, dist: number, dt: number, w: number, h: number, apart = false) {
    r.bubbleT -= dt;
    if (r.bubbleT <= 0) r.bubble.hidden = true;
    head.set(x, y + (1.3 - LOW[1].drop * r.low) * SCALE, z);
    scr.copy(head).project(camera);
    const show = !apart && dist < TAG_RANGE && scr.z < 1 && Math.abs(scr.x) < 1.1 && Math.abs(scr.y) < 1.1;
    r.tag.hidden = !show;
    if (show) {
      r.tag.style.transform = `translate(${((scr.x * 0.5 + 0.5) * w).toFixed(1)}px, ${((-scr.y * 0.5 + 0.5) * h).toFixed(1)}px) translate(-50%, -100%)`;
      r.tag.style.opacity = String(THREE.MathUtils.clamp((TAG_RANGE - dist) / 8, 0, 1));
    }
  }

  /** What they've left parked: drawn, and in the road for the traffic, your own car and your feet */
  function parkedOf(r: Remote, dt: number, myHome: ReturnType<typeof homeInside>) {
    const now = r.info.parked ?? [];
    for (const v of now) {
      const key = JSON.stringify(v);
      if (!r.parked.has(key)) r.parked.set(key, { v, drop: null, gone: 0 });
    }
    for (const [key, q] of r.parked) {
      const [x, y, z, yaw] = q.v.at;
      // (taken: it stands until they're seen driving it, or a moment, so it's never missing between the two)
      const still = now.some((v) => JSON.stringify(v) === key);
      if (still) q.gone = 0;
      else if ((q.gone += dt) > TAKEN || now.some((v) => v.k === q.v.k) || r.veh?.tag.k === q.v.k) {
        q.drop?.();
        r.parked.delete(key);
        continue;
      }
      const far = Math.hypot(x - camera.position.x, z - camera.position.z);
      const seen = far < (q.drop ? PARKED_FAR + 10 : PARKED_FAR) && homeInside(x, z, y) === myHome;
      if (seen && !q.drop) q.drop = parkedVehicle(scene, q.v);
      else if (!seen && q.drop) {
        q.drop();
        q.drop = null;
      }
      const body = seen && inRoad(q.v, x, y, z, vehFace(yaw), 0);
      if (body) bodies.others.push(body);
    }
  }

  return {
    get count() {
      return players.size;
    },
    list() {
      return [...players.values()].map((r) => ({ id: r.info.id, name: r.info.name, typed: r.info.typed, rank: r.info.rank, muted: r.muted }));
    },
    add(info: PlayerInfo) {
      if (players.has(info.id)) this.remove(info.id);
      const tag = document.createElement('div');
      tag.className = 'mp-tag';
      tag.innerHTML = '<em class="mp-bubble" hidden></em><b></b><span class="mp-rank"></span>';
      tag.hidden = true;
      layer.append(tag);
      const r: Remote = {
        info,
        ...figure(info),
        stance: newStance(),
        samples: [],
        seenAt: 0,
        loco: createLocomotion(),
        last: null,
        aim: 0,
        air: 0,
        reload: 0,
        draw: 0,
        emote: null,
        anim: null,
        move: newMove(0),
        mocapW: 0,
        upperW: 0,
        animDt: 0,
        root0: { roll: 0, pitch: 0, pivot: 0 },
        tag,
        bubble: tag.querySelector('em')!,
        bubbleT: 0,
        muted: false,
        veh: null,
        parked: new Map(),
        drawn: null,
        low: 0,
        open: false,
        dead: false,
        held: false,
        stepAt: 0,
        toss: -1,
      };
      players.set(info.id, r);
      paintTag(r);
    },
    remove(id: number) {
      const r = players.get(id);
      if (!r) return;
      unride(r);
      for (const q of r.parked.values()) q.drop?.();
      r.gun.dispose();
      dropFigure(r);
      r.tag.remove();
      players.delete(id);
    },
    clear() {
      for (const id of [...players.keys()]) this.remove(id);
      bodies.others.length = bodies.afoot.length = 0;
      offset = null;
      drawnAt = undefined;
    },
    get drawnAt() {
      return drawnAt;
    },
    /** A player's name and look, and where they're drawn (null: out of sight) */
    who(id: number) {
      const r = players.get(id);
      return r ? { name: r.info.name, look: r.info.look, at: r.drawn } : null;
    },
    /** What everybody's left parked, for a shot to stop on */
    *parked() {
      for (const r of players.values()) yield* r.info.parked ?? [];
    },
    /** They've thrown a grenade */
    toss(id: number) {
      const r = players.get(id);
      if (r) r.toss = 0;
    },
    /** Killed: out of sight until they're back */
    fell(id: number) {
      const r = players.get(id);
      if (!r) return;
      unride(r);
      r.dead = true;
      r.emote = null;
    },
    /** In a finishing move, or out of it */
    hold(id: number, on: boolean) {
      const r = players.get(id);
      if (!r) return;
      r.held = on;
      r.emote = null;
      r.last = null;
    },
    /** The nearest player a finishing move could be done on (finish.ts), where they're drawn */
    /** Where everybody was last heard to be */
    spots: () => [...players.values()].flatMap((r) => r.samples.at(-1) ?? []),
    near(ok: (at: Stood) => boolean) {
      let best: { id: number; d: number } | null = null;
      for (const r of players.values()) {
        if (!r.open || !r.drawn || r.veh || r.held || r.dead || r.air > 0.5 || !ok(r.drawn)) continue;
        const d = r.fig.g.position.distanceToSquared(camera.position);
        if (!best || d < best.d) best = { id: r.info.id, d };
      }
      return best?.id ?? null;
    },
    back(id: number) {
      const r = players.get(id);
      if (!r) return;
      r.dead = r.held = false;
      r.samples.length = 0;
      r.last = null;
      r.anim?.reset();
    },
    /** The first player a ray meets, as they're drawn (our own shots' tracers stop there; the server decides) */
    hit(from: THREE.Vector3, dir: THREE.Vector3, max: number, past: number) {
      let best: (BodyHit & { id: string }) | null = null;
      for (const r of players.values()) {
        if (!r.open || !r.drawn) continue;
        const h = hitBody(from, dir, best ? best.dist : max, r.drawn, r.veh ? r.veh.tag.k : null);
        if (h && h.dist >= past - 0.2) best = { ...h, id: String(r.info.id) };
      }
      return best;
    },
    *aims() {
      for (const r of players.values()) if (r.open && r.drawn) yield { x: r.drawn.x, y: r.drawn.y + heightOf(CHEST, r.drawn.low), z: r.drawn.z };
    },
    /** A player's name, outfit, finish or rank changed */
    setInfo(info: PlayerInfo) {
      const r = players.get(info.id);
      if (!r) return this.add(info);
      if (JSON.stringify(info.look) !== JSON.stringify(r.info.look)) refigure(r, info);
      else if (info.weapon !== r.info.weapon) {
        // They took another gun at the store
        r.pivot.remove(r.gun.group);
        r.gun.dispose();
        r.gun = buildGun(info.weapon, info.skin, { shadows: true });
        r.pivot.add(r.gun.group);
      } else if (info.skin !== r.info.skin) r.gun.setSkin(info.skin);
      r.info = info;
      paintTag(r);
    },
    mute(id: number, on: boolean) {
      const r = players.get(id);
      if (!r) return;
      r.muted = on;
      if (on) r.bubble.hidden = true;
    },
    /** `pt` is the server's clock when the snapshot was taken */
    snapshot(pt: number, rows: SnapRow[]) {
      const t = now();
      newest = pt;
      const off = t - pt;
      // Follow the fastest-arriving snapshots, drifting slowly when the network settles
      offset = offset === null || off < offset ? off : offset + (off - offset) * 0.02;
      for (const [id, x, y, z, face, pitch, speed, flags] of rows) {
        const r = players.get(id);
        if (!r) continue;
        r.samples.push({ t: pt, x, y, z, face, pitch, speed, flags });
        if (r.samples.length > 12) r.samples.shift();
        r.seenAt = t;
      }
    },
    emote(id: number, e: string) {
      const r = players.get(id);
      if (!r) return;
      r.emote = { id: e, t: 0 };
      showBubble(r, EMOTES.find((k) => k.id === e)?.icon ?? '', 2.5);
    },
    say(id: number, i: number) {
      const r = players.get(id);
      if (r && PHRASES[i]) showBubble(r, PHRASES[i], 3.5);
    },
    /** Where a player's shots come out (for their tracers) */
    muzzle(id: number, out: THREE.Vector3) {
      const r = players.get(id);
      if (!r?.fig.g.visible) return null;
      if (r.pivot.visible) return r.gun.group.localToWorld(out.copy(gunSpec(r.gun.id).muzzle));
      return out.copy(r.fig.g.position).setY(r.fig.g.position.y + 1.1 * SCALE);
    },
    /** `me`: where we stand, to hear from */
    update(dt: number, t: number, me?: THREE.Vector3) {
      if (offset === null) return;
      const at = now() - offset - INTERP_DELAY;
      drawnAt = Math.min(at, newest);
      const w = layer.clientWidth;
      const h = layer.clientHeight;
      ear.copy(me ?? camera.position);
      const myHome = homeInside(camera.position.x, camera.position.z, camera.position.y);
      bodies.others.length = bodies.afoot.length = 0;
      for (const r of players.values()) {
        parkedOf(r, dt, myHome);
        const s = r.samples;
        const away = now() - r.seenAt > 0.6 || !s.length || r.dead || (s[s.length - 1].flags & FLAG.dead) !== 0;
        r.fig.g.visible = !away;
        if (away) {
          r.open = false;
          if (!r.dead) r.drawn = null;
          r.tag.hidden = true;
          continue;
        }
        // The two snapshots either side of the render time
        let a = s[0];
        let b = s[s.length - 1];
        for (let i = 0; i < s.length - 1; i++) {
          if (s[i].t <= at && s[i + 1].t >= at) {
            a = s[i];
            b = s[i + 1];
            break;
          }
        }
        let k = b.t > a.t ? THREE.MathUtils.clamp((at - a.t) / (b.t - a.t), 0, 1) : 1;
        // (a jump between the two is drawn as one: where they were, then where they are)
        if (a !== b && leapt(a, b, b.t - a.t, b.flags)) k = k < 1 ? 0 : 1;
        const x = a.x + (b.x - a.x) * k;
        const y = a.y + (b.y - a.y) * k;
        const z = a.z + (b.z - a.z) * k;
        const face = lerpAngle(a.face, b.face, k);
        const pitch = a.pitch + (b.pitch - a.pitch) * k;
        const speed = a.speed + (b.speed - a.speed) * k;
        const flags = k < 0.5 ? a.flags : b.flags;
        const armed = (flags & FLAG.armed) !== 0;
        const mode = modeOf(flags);
        const low = lowOf(flags, speed);
        r.drawn = { x, y, z, face, low };
        r.low += ((low ? 1 : 0) - r.low) * (1 - Math.exp(-10 * dt));
        r.open = !(flags & FLAG.safe) && mode !== 'ride' && mode !== 'kart' && mode !== 'fight';
        r.tag.classList.toggle('is-safe', (flags & FLAG.safe) !== 0);
        head.set(x, y, z);
        const camDist = head.distanceTo(camera.position);
        // (one of us inside a home a deed opens, the other not: neither sees the other)
        const apart = homeInside(x, z, y) !== myHome;

        // In a vehicle: drawn in it (their Degen seated in the open ones); riding a taxi, the metro or the river bus: out of sight
        const want = (mode === 'drive' || mode === 'kart' || mode === 'fly') && r.info.veh ? r.info.veh : null;
        if (r.veh && !sameVehicle(r.veh.tag, want)) unride(r);
        if (want && !r.veh) r.veh = remoteVehicle(scene, want, r.fig);
        if (r.veh || mode === 'ride') {
          r.pivot.visible = false;
          r.emote = null;
          r.fig.g.visible = !!r.veh?.carries && r.veh.ready;
          r.veh?.place({ x, y, z, face, speed, flags, dt, t });
          const v = r.veh?.tag;
          // (in the road for the traffic and your own car; not in a kart race, on its own track)
          const body = v && mode === 'drive' && !apart && inRoad(v, x, y, z, face, speed);
          if (body) bodies.others.push(body);
          if (v && !apart) heardHere(`${v.k}${r.info.id}`, v.k === 'car' ? VOICE[v.id as CarId] : v.k === 'bike' ? BIKE_VOICE[v.id as BikeId] : v.k === 'plane' ? (v.id as PlaneId) : v.k, x, y, z, Math.abs(speed), (flags & FLAG.air) !== 0);
          if (mode === 'ride') r.tag.hidden = true;
          else placeTag(r, x, y + (r.veh?.tag.k === 'plane' ? 1.2 : 0.2), z, camDist, dt, w, h, apart);
          continue;
        }
        if (apart || r.held) {
          placeTag(r, x, y, z, camDist, dt, w, h, apart);
          r.fig.g.visible = r.pivot.visible = false;
          r.last = null;
          if (apart) r.drawn = null;
          continue;
        }
        // (on foot in the road: the traffic stops for them as it does for you)
        bodies.afoot.push({ x, y, z, r: 0, on: true });

        // Pose: their walk or run with planted feet (locomotion.ts, from how they're moving as drawn), the gun, an emote
        const P = r.fig.pose;
        const run = THREE.MathUtils.clamp((speed - 2.4) / 3, 0, 1);
        // (a jump between frames is a warp: no velocity from it, and the animator starts afresh)
        const jumped = !!r.last && Math.hypot(x - r.last.x, z - r.last.z) > JUMP;
        const vx = r.last && dt > 0 && !jumped ? (x - r.last.x) / dt : 0;
        const vz = r.last && dt > 0 && !jumped ? (z - r.last.z) / dt : 0;
        r.last = { x, z };
        const air = (flags & FLAG.air) !== 0;
        const foot = Math.floor(r.loco.cycle * 2);
        r.loco.update({ dt, t, x, y, z, vx, vz, face, grounded: !air, vy: 0, scale: SCALE, ground: () => y, armed });
        copyPose(r.loco.pose, P);
        // Somebody running close by is heard, a foot at a time (finish.ts), or on a machine too slow to see each one, regularly
        if (!air && (Math.floor(r.loco.cycle * 2) !== foot || now() - r.stepAt > 0.4)) {
          const going = pace(s);
          const loud = stepLoud(going, Math.hypot(x - ear.x, y - ear.y, z - ear.z));
          if (loud > 0.02) {
            r.stepAt = now();
            const look = camera.matrixWorld.elements;
            step(loud, { ...heardFrom(x - ear.x, z - ear.z, look[0], look[2]), foot: { x, y, z, speed: going } });
          }
        }
        // The motion capture (animator.ts), near enough: their springs follow the velocity seen and the facing sent
        head.set(x, y, z);
        const dist = head.distanceTo(camera.position);
        const mo = motion();
        // (the planted-feet walk can't crouch: somebody low has the animator from anywhere, or they'd stand taller than they can be hit)
        const near = dist < ANIM_FAR || r.low > 0.02;
        if (mo && near && !r.anim) {
          r.anim = mo.anim.createAnimator(mo.data);
          r.move = newMove(face);
        }
        // (an upper-body emote plays over the animator's legs through the upper mask, as the gun does; the dance takes everything)
        const dancing = !!r.emote && !!mo && !mo.onFoot.emoteUpper(r.emote.id);
        const mocapOn = !!mo && !!r.anim && near && !dancing && !air;
        r.mocapW = THREE.MathUtils.clamp(r.mocapW + (mocapOn ? dt / 0.25 : -dt / 0.15), 0, 1);
        if (r.anim && r.mocapW > 0) {
          if (jumped) {
            r.anim.reset();
            r.move = newMove(face);
          }
          r.animDt += dt;
          if (dist < ANIM_NEAR || r.animDt >= FAR_DT) {
            stepMove(r.move, vx, vz, !air, r.animDt, face);
            r.anim.update({ dt: r.animDt, x, y, z, move: r.move, gx: vx, gz: vz, scale: SCALE, ground: () => y, sprint: run, grounded: !air, vy: 0, faceGoal: face, crouch: r.low });
            r.animDt = 0;
          }
        }
        if (r.emote) {
          r.emote.t += dt;
          if (!mo || mo.onFoot.emoteOver(r.emote.id, r.emote.t) || speed > 0.6) r.emote = null;
          else mo.onFoot.emotePose(P, r.emote.id, r.emote.t);
        }
        r.aim += (((flags & (FLAG.aim | FLAG.fire)) !== 0 ? 1 : 0) - r.aim) * Math.min(1, dt * 14);
        r.reload = flags & FLAG.reload ? (r.reload + dt / WEAPONS[r.gun.id].reload) % 1 : 0;
        // Drawn and put away (not seen once away: other players' gear isn't sent)
        r.draw = THREE.MathUtils.clamp(r.draw + (armed ? dt : -dt) / 0.45, 0, 1);
        r.pivot.visible = r.draw > 0;
        if (r.fig.held) r.fig.held.visible = !r.pivot.visible;
        r.air += ((air ? 1 : 0) - r.air) * Math.min(1, dt * 12);
        // Hands on the gun last, so walking and jumping don't pull them off it
        const holding = r.draw > 0 && !r.emote;
        if (holding) holdGun(P, r.stance, r.pivot, r.gun, { aim: r.aim, ready: 1 - run, draw: r.draw, pitch, recoil: 0, reload: r.reload, dt });
        if (r.toss >= 0) {
          r.toss += dt;
          if (r.toss < THROW_TIME) throwArm(P, r.toss);
          else r.toss = -1;
        }
        // (the head looks where they look, unless it's down on a rifle's stock)
        const free = holding ? 1 - r.stance.cheek : r.emote ? 0 : 1;
        const look = THREE.MathUtils.clamp((0.35 - pitch) * 0.6, -0.45, 0.55);
        P.headPitch = THREE.MathUtils.lerp(P.headPitch, look, free);
        P.headYaw *= 1 - free;
        // (their hands as the playing take closes them, as the player's)
        if (r.anim && r.mocapW > 0 && !P.grip) {
          const g = RELAXED + (r.anim.grip - RELAXED) * r.mocapW;
          P.grip = [g, r.fig.held?.visible ? Math.max(g, HOLDING) : g];
        }
        r.fig.update();
        // ...with a gun in hand the animator gives only the legs and hips: their own upper body over them, as the player's
        r.upperW = THREE.MathUtils.clamp(r.upperW + (holding || r.toss >= 0 || (r.emote && !dancing) ? dt / 0.15 : -dt / 0.15), 0, 1);
        if (mo && r.anim && r.mocapW > 0) {
          const w = smooth(r.mocapW);
          const u = smooth(r.upperW);
          mo.anim.applyTo(r.fig.rig, r.anim.rot, r.anim.hips, w, u, face - r.anim.face);
          mo.anim.addLook(r.fig.rig, 0, look * 0.5 * free, w * (1 - u));
          r.root0.roll = r.loco.root.roll * (1 - w);
          r.root0.pitch = r.loco.root.pitch * (1 - w);
          r.root0.pivot = r.loco.root.pivot;
          placeRoot(r.fig.g, x, y, z, face + wrap(r.anim.face - face) * w, SCALE, r.root0);
        } else placeRoot(r.fig.g, x, y, z, face, SCALE, r.loco.root);
        // (with the lens inside them, as the crowd: not drawn that frame rather than seen from inside, lens.ts)
        const eye = CROWD_VIEW.eye;
        if (dist < 2 && onLens(x - eye.x, y + 0.6 * SCALE - eye.y, z - eye.z, CROWD_VIEW.near, SCALE)) r.fig.g.visible = r.pivot.visible = false;

        placeTag(r, x, y, z, dist, dt, w, h);
      }
    },
  };
}

export type Remotes = ReturnType<typeof createRemotes>;
