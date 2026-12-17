/*
 * Flying your own aircraft (walk mode, Airport Phase 2): get in at the
 * hangar, take off, fly anywhere over Sector 7, land and get out wherever
 * you touch down. flight-sim.ts holds the rules (arcade handling, soft
 * collisions); this is the view: the aircraft on screen, the cameras, the
 * readout and the engine.
 *
 * - Your aircraft (the one picked at the hangar, myplane.ts) stands in the
 *   hangar until you first get in; after that it stays where you land it,
 *   until the hangar menu brings it home, walk mode ends in the air or the
 *   page reloads.
 * - It's drawn as a fleet of one (aircraft.ts createFleet), so the props and
 *   rotor spin, the gear folds and the beacons blink like the airport's own.
 * - Cameras (V, the gamepad's right stick pressed, the touch View button;
 *   views.ts): near and far chase cameras that swing in behind (look around
 *   with the mouse, a drag or the right stick; they settle back) and the
 *   cockpit, which banks with it. Every time you climb in it starts near.
 * - It bumps softly off the airport's aircraft (their spheres, flight-sim.ts
 *   HULLS) and everything solid; nothing is ever damaged.
 */
import * as THREE from 'three';
import { createFleet, type Fleet, type ModelKind } from './aircraft';
import { HANGAR_ROOF, HANGAR_SPOT, type AircraftKind, type Pose } from './airfield';
import { BASE_HANGAR_ROOF, BASE_HANGAR_SPOT } from './airbase';
import { PARKED } from './airbasedress';
import { AIR_LOANS, setTaken, taken, type AirLoan } from './airbaseloans';
import type { Sfx } from './combat';
import { CEILING, TUNES, canLeave, flyReach, hullAt, newFlight, type FlyInput, type FlyState, type FlyTune } from './flight-sim';
import type { stepFly } from './flight-step';
import { lazy } from './lazy';
import { paintHex } from './mycar';
import { FLY, HANGAR_OF, type MyPlane, type PlaneId } from './myplane';
import type { Box } from './solids';
import { CHASE, chaseDistance, nextView, START_VIEW, type ViewId } from './views';
import { fovShift } from './settings';
import { settings as storedSettings } from './settings-store';

export interface FlyDeps {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  root: HTMLElement;
  /** Your saved aircraft (model and paint) */
  myPlane(): MyPlane;
  /** Every solid box in the city (landmarks, placed buildings) */
  /** The solid boxes within `reach` of a point (the collision grid's answer) */
  solids(x: number, z: number, reach: number): Box[];
  /** The ground's height (the raised blocks and sidewalks) */
  groundAt(x: number, z: number): number;
  /** How far the camera can sit from a point along a direction before something's in the way */
  cameraRoom(from: THREE.Vector3, dir: THREE.Vector3, want: number): number;
  /** Is a spot free for Degen to stand on (getting out)? */
  free(x: number, z: number): boolean;
  /** The airport's own aircraft, where they are now */
  traffic(): { kind: AircraftKind; pose: Pose }[];
  sfx(kind: Sfx, gain?: number): void;
  /** The engine's voice: revs 0..1, negative for off */
  aero(kind: 'prop' | 'jet' | 'heli', revs: number): void;
  bounds: Box;
}

const damp = (k: number, dt: number) => 1 - Math.exp(-k * dt);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Tiles per second to km/h, and tiles to metres (a tile is about 1.8 m) */
const KMH = 1.8 * 3.6;
const METRES = 1.8;
const MODEL: Record<PlaneId, ModelKind> = { prop: 'prop', bizjet: 'bizjet', heli: 'heli', fighter: 'fighter', chopper: 'utility' };
const VOICE: Record<PlaneId, 'prop' | 'jet' | 'heli'> = { prop: 'prop', bizjet: 'jet', heli: 'heli', fighter: 'jet', chopper: 'heli' };
/** The nose camera: just ahead of the nose (forward, up), clear of the propeller and the rotor */
const NOSE: Record<PlaneId, [number, number]> = { prop: [3.05, 1.2], bizjet: [4.7, 1.25], heli: [2.05, 1.2], fighter: [5.3, 1.5], chopper: [3.1, 1.5] };
/** Where Degen climbs out: forward along the left side, clear of the fuselage or the skids (the jet's by its ladder,
 * ahead of the wing; the big helicopter's at its sliding door) */
const DOOR: Record<PlaneId, [number, number]> = { prop: [0.7, 1.15], bizjet: [2.65, 1.2], heli: [0.35, 1.45], fighter: [2.3, 1.35], chopper: [0.1, 1.55] };
/** Where each one lives: the hangar it's picked at (the airport's, or Northgate Air Base's) */
const homeOf = (id: PlaneId) => (HANGAR_OF[id] === 'base' ? BASE_HANGAR_SPOT : HANGAR_SPOT);
/** The base's parked aircraft, as spheres (each stand's): bumped off as the airport's are, but for one taken */
const PARKED_HULLS = PARKED.map((p, i) => ({ id: `air-${i}`, hull: hullAt({ x: p.at[0], y: 0, z: p.at[1], yaw: p.at[2] }, p.kind) }));

/** One aircraft on screen: a fleet of one, its pose from the sim's state */
interface Craft {
  id: PlaneId;
  fleet: Fleet;
  state: FlyState;
}

/** One step of flying (flight-step.ts, its own chunk): fetched when you come near your aircraft or climb in */
let step: typeof stepFly | null = null;
const loadStep = lazy(() => import('./flight-step').then((m) => (step = m.stepFly)), 'flying');
/** How near your aircraft (tiles) its handling is fetched */
const FETCH_NEAR = 40;

export function createFly(d: FlyDeps) {
  const { camera, root } = d;
  const hud = root.querySelector<HTMLElement>('[data-fly-hud]')!;
  const speedEl = hud.querySelector<HTMLElement>('[data-fly-speed]')!;
  const altEl = hud.querySelector<HTMLElement>('[data-fly-alt]')!;
  const powerEl = hud.querySelector<HTMLElement>('[data-fly-power]')!;
  const leverEl = hud.querySelector<HTMLElement>('[data-fly-lever]');
  const stateEl = hud.querySelector<HTMLElement>('[data-fly-state]')!;
  const gas = root.querySelector<HTMLElement>('[data-drive-gas]');
  const brake = root.querySelector<HTMLElement>('[data-drive-brake]');

  /** One fleet per model and slot (yours, and the hangar's showroom while yours is away), made when first needed */
  const fleets = new Map<string, Fleet>();
  function fleetFor(slot: 'own' | 'show' | 'loan', id: PlaneId) {
    const key = `${slot}:${id}`;
    let f = fleets.get(key);
    if (!f) {
      f = createFleet(MODEL[id], ['#ffffff']);
      f.group.name = `my-${id}`;
      d.scene.add(f.group);
      fleets.set(key, f);
    }
    return f;
  }
  const home = (id: PlaneId) => {
    const h = homeOf(id);
    return newFlight(h.x, h.z, h.yaw);
  };
  function dress(slot: 'own' | 'show', p: MyPlane, state: FlyState): Craft {
    for (const [k, f] of fleets) if (k.startsWith(`${slot}:`)) f.group.visible = false;
    const fleet = fleetFor(slot, p.model);
    fleet.group.visible = true;
    fleet.paint(0, paintHex(p.paint));
    const c = { id: p.model, fleet, state };
    pose(c, 0, 0);
    return c;
  }
  const pose = (c: Craft, t: number, dt: number, stick?: { turn: number; climb: number }) => {
    const s = c.state;
    // (flying, the stick moves the control surfaces straight: airframe.ts)
    c.fleet.set(0, { x: s.x, y: s.y, z: s.z, yaw: s.yaw, pitch: s.pitch, roll: s.roll, v: s.speed, ground: s.ground, gear: s.gear, power: s.spool, stick });
    c.fleet.update(t, dt);
  };

  /** Yours: at home in the hangar, flying, or parked wherever you landed (or, on a joyride, the base's one you took) */
  let craft = dress('own', d.myPlane(), home(d.myPlane().model));
  /** On a joyride (docs/airbase-breakin-plan.md): the base's aircraft you took, and yours, left where it stood */
  let borrowed: AirLoan | null = null;
  let own: Craft | null = null;
  /** The base's aircraft nearest you on foot, when it's nearer than yours (for the prompt, the door and climbing in) */
  let offer: AirLoan | null = null;
  function takeOut(a: AirLoan) {
    own = craft;
    borrowed = a;
    const fleet = fleetFor('loan', a.plane);
    for (const [k, f] of fleets) if (k.startsWith('loan:')) f.group.visible = false;
    fleet.group.visible = true;
    fleet.paint(0, a.livery);
    craft = { id: a.plane, fleet, state: newFlight(a.x, a.z, a.yaw) };
    pose(craft, clock, 0);
    setTaken(a.id, true);
  }
  /** Out of it: it's back on its stand, nothing kept, and yours is yours again */
  function giveBack() {
    if (!borrowed || !own) return;
    craft.fleet.group.visible = false;
    setTaken(borrowed.id, false);
    craft = own;
    own = null;
    borrowed = null;
    tune = TUNES[craft.id];
  }
  /** The hangar menu's pick while yours is away */
  let show: Craft | null = null;
  let flying = false;
  let tune: FlyTune = TUNES[craft.id];
  /** The camera (V; views.ts): near, far, the cockpit */
  let view: ViewId = START_VIEW;
  let camYaw = 0;
  let lookYaw = 0;
  let lookPitch = 0;
  let lookIdle = 0;
  let shake = 0;
  /** Seconds since the last bump's sound (sliding along a wall touches it every frame: one bump, not a buzz) */
  let sinceBump = 1;
  let fov = 60;
  let clock = 0;
  const camPos = new THREE.Vector3();
  const pivot = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const at = new THREE.Vector3();
  const goal = new THREE.Vector3();
  let camReady = false;

  const atHome = () => {
    const c = own ?? craft;
    const s = c.state;
    const h = homeOf(c.id);
    return Math.hypot(s.x - h.x, s.z - h.z) < 0.8 && Math.abs(wrap(s.yaw - h.yaw)) < 0.2 && s.y < 0.3;
  };
  /** The airport's aircraft nearby, as spheres */
  const soft: { x: number; y: number; z: number; r: number }[] = [];
  function gatherSoft(s: FlyState) {
    soft.length = 0;
    for (const { kind, pose: p } of d.traffic()) {
      if (Math.abs(p.x - s.x) > 30 || Math.abs(p.z - s.z) > 30 || Math.abs(p.y - s.y) > 20) continue;
      for (const c of hullAt(p, kind)) soft.push(c);
    }
    for (const { id, hull } of PARKED_HULLS) {
      if (taken.has(id)) continue;
      for (const c of hull) if (Math.abs(c.x - s.x) < 30 && Math.abs(c.z - s.z) < 30 && Math.abs(c.y - s.y) < 20) soft.push(c);
    }
    return soft;
  }
  /** The pedals are the lever flying (walk.ts flyFrame): a plane's Faster and Slower, the helicopter's Up and Down */
  function setPedals(on: boolean) {
    const heli = tune.kind === 'heli';
    const up = on ? (heli ? 'Up' : 'Faster') : 'Gas';
    const down = on ? (heli ? 'Down' : 'Slower') : 'Brake';
    if (gas) {
      (gas.querySelector('.tc-word') ?? gas).textContent = up;
      gas.setAttribute('aria-label', up);
    }
    if (brake) {
      (brake.querySelector('.tc-word') ?? brake).textContent = down;
      brake.setAttribute('aria-label', on ? down : 'Brake and reverse');
    }
  }

  return {
    get active() {
      return flying;
    },
    get state() {
      return craft.state;
    },
    /** Is your aircraft out of the hangar? */
    get away() {
      return !atHome();
    },
    /** A plane or the helicopter (walk.ts lays the keys out by it) */
    get kind() {
      return tune.kind;
    },
    /** What you're flying */
    get name() {
      return FLY[craft.id].name;
    },
    /** The prompt on foot: your own (Fly the …) or the base's nearest (Take the jet, Take the helicopter) */
    get label() {
      if (!flying && offer) return offer.plane === 'fighter' ? 'Take the jet' : 'Take the helicopter';
      return `Fly the ${FLY[craft.id].name}`;
    },
    /** Can you climb out here (on the ground, stopped)? */
    get canLeave() {
      return canLeave(craft.state);
    },
    /** Your aircraft's door for getting in (moments.ts): where it stands, its heading, the door along it and the body's side there */
    doorOf() {
      if (!flying && offer) {
        const [u, side] = DOOR[offer.plane];
        return { x: offer.x, z: offer.z, yaw: offer.yaw, u, side: side - 0.45 };
      }
      const s = craft.state;
      const [u, side] = DOOR[craft.id];
      return { x: s.x, z: s.z, yaw: s.yaw, u, side: side - 0.45 };
    },
    /** How far a point is from your aircraft's door (for the Get in prompt) */
    near(x: number, z: number) {
      if (flying) return Infinity;
      const s = craft.state;
      const mine = s.y > 1.5 ? Infinity : Math.min(...hullAt(s, tune.hull).map((c) => Math.hypot(c.x - x, c.z - z) - c.r));
      // (the base's fighters and helicopters on their stands, taken for a joyride: airbaseloans.ts)
      offer = null;
      let reach = mine;
      for (const a of AIR_LOANS) {
        if (taken.has(a.id) || Math.abs(a.x - x) > 14 || Math.abs(a.z - z) > 14) continue;
        const r = Math.min(...hullAt({ x: a.x, y: 0, z: a.z, yaw: a.yaw }, TUNES[a.plane].hull).map((c) => Math.hypot(c.x - x, c.z - z) - c.r));
        if (r < reach) {
          reach = r;
          offer = a;
        }
      }
      if (!step && reach < FETCH_NEAR) void loadStep().catch(() => {});
      return reach;
    },
    /** Does your parked aircraft block this spot (walking)? Only its body, so you can walk under the wings */
    blocks(x: number, z: number, pad: number) {
      if (flying) return false;
      const s = craft.state;
      return hullAt(s, tune.hull).some((c, i) => c.y - c.r < s.y + 1.4 && i < 3 && Math.hypot(c.x - x, c.z - z) < c.r + pad);
    },
    /** The hangar menu: show a pick (on your aircraft at home, or in the showroom slot while yours is away) */
    preview(p: MyPlane) {
      if (flying) return;
      // (at home: the pick stands in its own hangar, which may be the other one: the base's two live at the base)
      if (atHome()) {
        craft = dress('own', p, HANGAR_OF[p.model] === HANGAR_OF[craft.id] ? craft.state : home(p.model));
        tune = TUNES[craft.id];
        if (show) show.fleet.group.visible = false;
        show = null;
      } else show = dress('show', p, home(p.model));
    },
    /** Closed without keeping: your saved aircraft goes back, the showroom empties */
    cancel(saved: MyPlane) {
      if (show) show.fleet.group.visible = false;
      show = null;
      if (atHome()) {
        craft = dress('own', saved, HANGAR_OF[saved.model] === HANGAR_OF[craft.id] ? craft.state : home(saved.model));
        tune = TUNES[craft.id];
      }
    },
    /** Kept (or brought home): your aircraft is back in the hangar, as picked */
    recall(p: MyPlane) {
      if (flying) return;
      if (show) show.fleet.group.visible = false;
      show = null;
      craft = dress('own', p, home(p.model));
      tune = TUNES[craft.id];
    },
    /** Climb in */
    enter() {
      if (flying) return false;
      if (!step) void loadStep().catch(() => {});
      if (offer) takeOut(offer);
      offer = null;
      flying = true;
      tune = TUNES[craft.id];
      const s = craft.state;
      s.ground = true;
      s.speed = s.vx = s.vz = s.vy = 0;
      s.power = 0;
      camYaw = s.yaw;
      lookYaw = lookPitch = 0;
      // (Settings > Camera > Vehicle view: where every flight starts)
      view = storedSettings().carView;
      camReady = false;
      fov = camera.fov;
      hud.hidden = false;
      root.classList.add('is-driving', 'is-flying');
      root.dataset.plane = FLY[craft.id].name;
      setPedals(true);
      d.sfx('door');
      return true;
    },
    /** Climb out (only on the ground, stopped): returns where Degen steps out; it stays parked */
    exit() {
      if (!flying || !canLeave(craft.state)) return null;
      flying = false;
      const s = craft.state;
      s.speed = s.vx = s.vz = s.vy = 0;
      s.power = 0;
      hud.hidden = true;
      root.classList.remove('is-driving', 'is-flying');
      delete root.dataset.plane;
      setPedals(false);
      d.aero(VOICE[craft.id], -1);
      d.sfx('door');
      // Out of the left side by the door if there's room, else the right, behind or ahead
      const [u, side] = DOOR[craft.id];
      const fx = Math.cos(s.yaw);
      const fz = -Math.sin(s.yaw);
      const rx = Math.sin(s.yaw);
      const rz = Math.cos(s.yaw);
      const end = tune.L / 2 + 0.5;
      const spots: [number, number][] = [
        [s.x + fx * u - rx * side, s.z + fz * u - rz * side],
        [s.x + fx * u + rx * side, s.z + fz * u + rz * side],
        [s.x - fx * end, s.z - fz * end],
        [s.x + fx * end, s.z + fz * end],
      ];
      const [x, z] = spots.find(([px, pz]) => d.free(px, pz)) ?? spots[0];
      // (a joyride's over the moment you're out: it's back on its stand)
      giveBack();
      // (`from`: the seat behind the door, for the step down, moments.ts)
      return { x, z, yaw: s.yaw + Math.PI / 2, from: { x: s.x + fx * u, z: s.z + fz * u } };
    },
    /** Leaving walk mode in the air: you're set down by the hangar and the aircraft goes home */
    abandon(p: MyPlane) {
      if (!flying) return;
      flying = false;
      hud.hidden = true;
      root.classList.remove('is-driving', 'is-flying');
      delete root.dataset.plane;
      setPedals(false);
      d.aero(VOICE[craft.id], -1);
      // (on a joyride it goes back to its stand, and yours stays where you left it)
      if (borrowed) return giveBack();
      craft = dress('own', p, home(p.model));
      tune = TUNES[craft.id];
    },
    /** The next view (V): near, far, the cockpit; returns it, for the toast */
    toggleView(): ViewId {
      view = nextView(view);
      camReady = false;
      return view;
    },
    look(dx: number, dy: number) {
      lookYaw = THREE.MathUtils.clamp(lookYaw - dx, -2.6, 2.6);
      lookPitch = THREE.MathUtils.clamp(lookPitch + dy, -0.4, 0.8);
      lookIdle = 0;
    },
    /** Not flying: the engine winds down and the props and rotor slow to a stop */
    idle(dt: number) {
      clock += dt;
      const s = craft.state;
      if (s.spool > 0) {
        s.spool = Math.max(0, s.spool - dt * 0.35);
        pose(craft, clock, dt);
      } else craft.fleet.update(clock, dt);
    },
    /** One frame of flying; returns how far it moved (tiles) */
    update(dt: number, inp: FlyInput) {
      if (!flying) return 0;
      clock += dt;
      const s = craft.state;
      const T = tune;
      const px = s.x;
      const pz = s.z;
      // (it sits still the moment until its handling's in: fetched on the way up to it, `FETCH_NEAR`)
      const hit = !step ? 0 : step(s, inp, T, Math.min(dt, 1 / 20), { boxes: d.solids(s.x, s.z, flyReach(s)), ceilings: [HANGAR_ROOF, BASE_HANGAR_ROOF], soft: gatherSoft(s), ground: d.groundAt }, d.bounds);
      sinceBump += dt;
      if (hit > 1.5) {
        if (sinceBump > 0.4) d.sfx('bump', Math.min(1, hit / 8));
        if (sinceBump > 0.4) shake = Math.min(0.3, hit * 0.03);
        sinceBump = 0;
      }
      pose(craft, clock, dt, { turn: inp.turn, climb: inp.climb });

      // Readout: speed, height over the ground, the lever (or the rotor), and what it's doing
      const ground = d.groundAt(s.x, s.z);
      const kmh = String(Math.round(Math.hypot(s.vx, s.vz) * KMH));
      if (speedEl.textContent !== kmh) speedEl.textContent = kmh;
      const alt = String(Math.max(0, Math.round((s.y - ground) * METRES)));
      if (altEl.textContent !== alt) altEl.textContent = alt;
      const lever = T.kind === 'plane' ? s.power : s.spool;
      powerEl.style.setProperty('--v', lever.toFixed(2));
      // (the lever's setting in words too: it stays where you leave it, so it's shown plainly)
      if (leverEl) {
        const pct = `${Math.round(lever * 100)}%`;
        if (leverEl.textContent !== pct) leverEl.textContent = pct;
      }
      const status = T.kind === 'heli' ? (s.ground ? (s.spool < 0.7 ? 'Rotor' : 'Ready') : Math.hypot(s.vx, s.vz) > 2 ? 'Flying' : 'Hover') : s.ground ? (s.speed > T.rotate * 0.6 ? 'Rotate' : 'Taxi') : s.y > CEILING - 2 ? 'Ceiling' : 'Flying';
      if (stateEl.textContent !== status) stateEl.textContent = status;
      d.aero(VOICE[craft.id], T.kind === 'plane' ? Math.min(1, 0.1 + s.spool * 0.62 + (Math.abs(s.speed) / T.top) * 0.28) : Math.min(1, s.spool * 0.82 + (Math.abs(s.vy) / T.climb) * 0.1 + (Math.abs(s.speed) / T.top) * 0.1));

      // Cameras
      lookIdle += dt;
      if (lookIdle > 1.2) {
        lookYaw += (0 - lookYaw) * damp(2.5, dt);
        lookPitch += (0 - lookPitch) * damp(2.5, dt);
      }
      const noseCam = view === 'first';
      const chase = CHASE.plane[view === 'far' ? 'far' : 'near'];
      camYaw += wrap(s.yaw - camYaw) * damp(noseCam ? 20 : 2.6, dt);
      const yaw = camYaw + lookYaw;
      const fx = Math.cos(yaw);
      const fz = -Math.sin(yaw);
      if (noseCam) {
        const [u, h] = NOSE[craft.id];
        const nx = Math.cos(s.yaw);
        const nz = -Math.sin(s.yaw);
        camera.position.set(s.x + nx * u, s.y + h + Math.sin(s.pitch) * u, s.z + nz * u);
        const p = s.pitch + lookPitch * 0.6;
        at.set(camera.position.x + fx * Math.cos(p) * 10, camera.position.y + Math.sin(p) * 10 - 0.6, camera.position.z + fz * Math.cos(p) * 10);
        camera.up.set(0, 1, 0);
        camera.lookAt(at);
        // It banks with the aircraft
        camera.rotateZ(-s.roll * 0.85);
      } else {
        const pitchC = chase.pitch + lookPitch + (s.ground ? 0.06 : 0);
        pivot.set(s.x, s.y + T.tall * 0.55, s.z);
        dir.set(-fx * Math.cos(pitchC), Math.sin(pitchC), -fz * Math.cos(pitchC));
        const want = chaseDistance(chase, T.L, Math.hypot(s.vx, s.vz));
        const room = d.cameraRoom(pivot, dir, want);
        goal.copy(pivot).addScaledVector(dir, room);
        if (!camReady) camPos.copy(goal);
        camPos.lerp(goal, damp(9, dt));
        camera.position.copy(camPos);
        at.set(s.x + Math.cos(s.yaw) * 2.5, s.y + T.tall * 0.5, s.z - Math.sin(s.yaw) * 2.5);
        camera.up.set(0, 1, 0);
        camera.lookAt(at);
      }
      camReady = true;
      // (Settings > Camera > Camera shake off: none)
      if (!storedSettings().shake) shake = 0;
      if (shake > 0) {
        camera.position.x += (Math.random() - 0.5) * shake;
        camera.position.y += (Math.random() - 0.5) * shake;
        shake = Math.max(0, shake - dt * 1.2);
      }
      const wantFov = (noseCam ? 70 : (chase.fov ?? 58)) + fovShift(storedSettings()) + Math.min(1, Math.hypot(s.vx, s.vz) / T.top) * 12;
      fov += (wantFov - fov) * damp(4, dt);
      if (Math.abs(camera.fov - fov) > 0.05) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
      return Math.hypot(s.x - px, s.z - pz);
    },
  };
}

export type Fly = ReturnType<typeof createFly>;
