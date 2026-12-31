/*
 * Walk mode: play as Degen.
 *
 * - Look: mouse (pointer lock after a click), drag, touch or a gamepad's
 *   right stick. You can look up at the towers and sky as well as down.
 * - Move: WASD / arrows / joystick / left stick, on springs (movesim.ts:
 *   speeding up, slowing down and turning with real weight), a run by
 *   default, a sprint (hold Shift; the touch Sprint button locks it), a walk
 *   (Caps Lock toggles it) and a jump with coyote time, buffering and
 *   variable height.
 * - His body on foot is motion capture (animator.ts, docs/animation-plan.md)
 *   once its clips have loaded, jumps and landings too; with a gun in his
 *   hands or aiming only its legs and hips, under his own upper body (the
 *   gun's hold); emoting and in a hard landing's roll it's the procedural
 *   walk (locomotion.ts), blended across. Q / E held peek round a corner.
 * - F does what the prompt says (doors, counters, getting in and out).
 * - Camera: first person when you start walking (with Degen's hands on the
 *   rifle once he's geared up). V, or scrolling out, swaps to over the
 *   shoulder, pulled in when a building or the ground is in the way. Wider
 *   field of view when running; hold the right mouse button to aim.
 * - A solid world, kerbs, door prompts that open a building's panel.
 * - The garage office door opens the garage menu: the camera swings round to
 *   the showroom turntable while you pick your car.
 * - Get in your car (at the turntable, or wherever you left it) and drive
 *   (drive.ts); get out anywhere.
 * - The kart hut's door opens the kart park's menu (kart-ui.ts) and the
 *   trainer's counter the Fight Club's (fight-ui.ts).
 * - The hangar office's door at the airport opens the hangar menu (the
 *   camera looks into the hangar while you pick); get in your aircraft and
 *   fly (fly.ts), land anywhere and get out.
 */
import { SUN_DOORS } from './sunplaces';
import { FIGURE_SCALE, UPPER_ARM, type Pose as BodyPose } from './skeleton';
import * as THREE from 'three';
import type { Heard } from './finish';
import type { DeathCam } from './deathcam';
import type { SpotId } from '../../lib/city';
import { PLAYER, RELAXED, createDegen, type Outfit } from './character';
import { playerDegen } from './playerfig';
import type { CueStance, TableRect } from './cuestance';
import type { DartStance } from './dartstance';
import type { BowlStance } from './bowlstance';
import { LAND_CROUCH, LAND_ROLL, copyPose, createLocomotion, placeRoot, type Root } from './locomotion';
import type { Animator } from './animator';
import type { Contact } from './contact';
import { loadMocap } from './mocap-load';
import { createFollow } from './follow';
import type { Interest } from './gaze';
import { GAITS, STAIRS, climbAhead, newMove, startSlide, stepMove, stepSlide, type Slide } from './movesim';
import { slidePose } from './poses';
import type { Over } from './vault';
import type { StepInput } from './footsteps';
import type { ClimbCue, CueState, Stage } from './wallclimb';
import { springVel } from './inertia';
import type { MoData } from './mocap';
import type { Sfx } from './combat';
import { createCombatLazy } from './combat-lazy';
import { lazy } from './lazy';
import type { Hotbar } from './inventory-ui';
import type { GunShop } from './gunshop';
import { ARMS, AVENUE_DOORS } from './avenue';
import { onDeck } from './waterfront';
import { onEsplanade } from './boulevard';
import { carStatsOf, kartStatsOf, ownsCar, takedown } from './tycoon';
import type { GarageUI } from './garage-ui';
import { loadCar, type Voice } from './mycar';
import { DEFAULT_CAR } from './mycar';
import { BIKES, DEFAULT_BIKE, loadBike } from './mybike';
import type { Garage } from './garage';
import type { createDrive } from './drive';
import type { createFly } from './fly';
import type { PlaneId } from './vehicleids';
import { lazyFront } from './lazyfront';
import type { HangarUI } from './hangar-ui';
import { HANGAR_OF, loadPlane, type HangarId } from './myplane';
import { DECK_CAMERA, HANGAR_DOOR, HANGAR_SPOT, departuresWall, departuresY, type AircraftKind, type Pose } from './airfield';
import type { PadHost, PadState, pollPad as PollPad } from './walkpad';
import { onKey as onKeyOf, type KeyHost } from './walkkeys';
import { wireTouch, type TouchHost } from './walktouch';
import { KARTS2, KART2_LAND, KART2_PLACE } from './kartswitch';
import type { RaceStart } from './kart-types';
import type { Cond } from './kartcircuit';
import { COUNTER, TRAINER } from './fightsite';
import { MOMENT, type Mark, type Moment, type Vehicle, alightMark, benchMark, bikeMark, chairMark, seatMark, boardMark, carMark, counterMark, crateMark, createMoment, doorMark, liftMark } from './moments';
import { inWorld } from './carinside';
import { CARS } from './cars';
import { toon } from './kit';
import { BENCHES } from './pedestrians';
import type { Fight, FightClub, FightInput, FightUI } from './fight-types';
import type { KartPark, KartRace, KartUI } from './kart-types';
import { CUPS } from './kart-cups';
import type { KartInput } from './kart-sim';
import { abandonSeries, seriesNext } from './tycoon';
import { CAMERA_GRID, DOORS, GARAGE_SITE, RACK, SOLIDS, SOLID_GRID, SOLID_GRIDS, STALL_SPOT, TURNTABLE_BOX, WALK_SPAWN, addSolids, rayBoxes, type Box } from './solids';
import { ENERGY, createBoosts } from './boosts';
import { BoxGrid } from './boxgrid';
import { count } from './tycoon';
import { SLAB, type Tick } from './world';
import { BX as LIBERTY_X, FACES, LIBERTY_CAMERA, LOW_Y, TO_MIDDLE, footbridgeWall, footbridgeY, leavesAt, onLeaves } from './liberty';
import { BARRIERS as SWING_BARRIERS, BARRIER_WALLS, SX as SWING_X, betweenBarriers, onSwingDeck, swingAt } from './swingbridge';
import { LAKEHOUSE_DOOR, RIM, inLake, onBridge as onParkBridge, onCafeDeck, onGrand, onJetty, onTerrace } from './westlake';
import { WALK_UNDER, viaductSurface, walkOff } from './viaground';
import { skyDeckWall, upOnDeck } from './skydeck';
import { MALL_CAMERA, mallWall } from './mallinside';
import { LINK_CAMERA, linkUp, linkWall } from './malllink';
import { COURT_CAMERA, courtWall } from './courtinside';
import { cxCamTop, cxCameraAt, inComplex, cxCeil, cxDuck, cxLows, cxSeat, cxStuckStep, cxWall, solidStops, toLocal as cxLocal, toWorld as cxWorld } from './complexplan';
import { skyUp, skyWall } from './southsky';
import { BASE_HANGAR_DOOR, BASE_HANGAR_SPOT, visitorsUp, visitorsWall } from './airbase';
import { WORLD_BOUNDS, design } from './layout';
import { WATER_Y, inChannel, inWater } from './river';
import { inBasin } from './docks';
import { ENDS_DOORS } from './endsplaces';
import { LARK_PLACE_DOORS } from './larkplaces';
import { PUB_CAMERA } from './highroad';
import { PUB_MID, inPub, pubSeatNear } from './pubroom';
import { inSealed, sealedCamera, sealedSeats, sealedWall, type SealedSeat } from './sealed';
import { DEN_CAM, HOME_GARAGE_DOOR, HOME_WORKSHOP_DOOR, WORKSHOP_CAMERA, homeCamera, homeLevel, homeSeats, homeWall, inHouse, denCamTop, onDenSteps, onDenWay, onSteps, onRoof, roofWall } from './home';
import { CITYHALL_DOOR, COURT_DOOR, POLICE_DOOR } from './civic';
import { DEEP, DOWN as UNDER_DOWN } from './underground';
import { HARBOUR_MASTER } from './docksport';
import { HALL_DOOR } from './ironpower';
import { SITE_DOORS } from './crestsites';
import { GOLF_CLUBHOUSE } from './golflift';
import type { GolfGame } from './golfgame';
import { CORAL_DOORS } from './coral';
import { RESORTS } from './resorts';
import { SPHERE_DOOR } from './stripmarks';
import { hillsAlong, onHills } from './terrain';
import { onRolls, rollsAlong } from './rolls';
import { HIRE } from './riverbus';
import type { Boat } from './boat';
import { onHarbour } from './harbour';
import { SPOTS, pointOn, ROUTES } from './routes';
import { bodies, swing } from './life';
import type { Partners, StreetFists } from './brawl';
import type { PartnerId } from './fight-moves';
import type { FightStart } from './fight-types';
import type { Hub } from './hub';
import type { GameDeps } from './ui';
import type { Mode } from '../net/protocol';
import { live } from './live-client';
import type { FeatureId } from './live';
import type { BotLevel } from './catalog';
import { layoutControls } from './controls';
import { cleanTouch, type TouchPrefs } from './touchlayout';
import { UNDER, createGroundHeight } from './groundheight';
import { RIDE_CAM, WALK_ZOOM, nextView, rideLook, startRide, viewName, type RideKind, type ViewId, type ViewKind } from './views';
import type { ModeId } from './keymap';
import { inPedalZone, inSteerZone, type Screen } from './touchdrive';
import { holdMode, press, type HoldInput, type HoldJob, type Holds } from './comfort';
import { fovShift, type AutoAds } from './settings';
import { actions, acted, onSettings, setSettings, settings as storedSettings } from './settings-store';
import { flyInput } from './flight-sim';
import type { CardInput } from './ctrlcard';
import { LENS, nearFor } from './lens';
import type { FpStep } from './fpstep';

/** What a prompt can open: a landmark's door, or one of walk mode's own places and vehicles */
type Near = SpotId | 'gear' | 'garage' | 'hangar' | 'car' | 'plane' | 'boat' | 'karts' | 'trainer' | 'bench' | 'stand' | 'put' | `place:${string}` | `spar:${PartnerId}`;
/** The prompts the owner can close (live settings, live.ts) and the feature that closes each */
const GATED: Partial<Record<Near, FeatureId>> = { gear: 'guns', garage: 'drive', hangar: 'fly', karts: 'karts', trainer: 'fight', boat: 'boat', golfclub: 'golf' };
/** The landmarks' doors, Trench Avenue's, the Harbour Master's, Ironside Works' (the turbine hall's), Sunridge's, the resorts', the Sphere's and Crestmont's (their prompts open their panels) */
const ALL_DOORS = [...DOORS, ...AVENUE_DOORS, { id: 'harbourmaster' as const, ...HARBOUR_MASTER.door }, { id: 'ironside' as const, ...HALL_DOOR }, ...SUN_DOORS, ...RESORTS.map((r) => ({ id: r.id, ...r.door })), { id: 'sphere' as const, ...SPHERE_DOOR }, ...ENDS_DOORS, ...SITE_DOORS, { id: 'golfclub' as const, ...GOLF_CLUBHOUSE.door }, ...CORAL_DOORS, { id: 'cityhall' as const, ...CITYHALL_DOOR }, { id: 'police' as const, ...POLICE_DOOR }, { id: 'courthouse' as const, ...COURT_DOOR }, { id: 'lakehouse' as const, ...LAKEHOUSE_DOOR }, ...LARK_PLACE_DOORS];
/** Doors with a word of their own (the viewpoints: nothing to enter) */
const DOOR_LABEL: Partial<Record<string, string>> = { overlook: 'Look out', reservoir: 'Look out', golfclub: 'Play golf' };
/** Prompts that say their own label (the rest say "Enter ...") */
const OWN_LABEL = new Set<string>(['gear', 'garage', 'hangar', 'car', 'plane', 'boat', 'karts', 'trainer', 'bench', 'stand', 'put', ...Object.keys(DOOR_LABEL)]);
/** The Armoury's counter top (its drawing grid: the counter's box, a little in from its front edge) and height over the slab */
const RACK_TOP = (([x, z]) => ({ x, z }))(design(24.7, 27.4));
const RACK_TOP_H = 0.48;
/** The trainer's counter top (its near edge, a little in) and height */
const TRAINER_TOP = { x: TRAINER.x, z: COUNTER.z1 - 0.1 };
const TRAINER_TOP_H = 0.44;
/** The hangar menu's shot: from the doors, looking in at your aircraft */
const HANGAR_VIEW = { eye: new THREE.Vector3(HANGAR_SPOT.x - 6.5, 3.4, HANGAR_SPOT.z + 12.5), at: new THREE.Vector3(HANGAR_SPOT.x, 1.2, HANGAR_SPOT.z) };
/** Northgate Air Base's hangar (docs/airbase-aircraft-plan.md): looking in from the apron, ahead and to the right of its spot */
const BASE_HANGAR_VIEW = { eye: new THREE.Vector3(BASE_HANGAR_SPOT.x + 8.5, 4.6, BASE_HANGAR_SPOT.z - 13.5), at: new THREE.Vector3(BASE_HANGAR_SPOT.x, 1.6, BASE_HANGAR_SPOT.z) };

/** Facing the Emporium's doors, the tower over his shoulder */
const SPAWN_YAW = WALK_SPAWN.yaw;
/** His body's circle (0.22 when he was 0.85: in step with his size) */
const RADIUS = 0.17;
/** His speeds (movesim.ts): a walk (Caps Lock), the run he goes at, the sprint (Shift), and walking while he aims */
const { walk: WALK, run: RUN, sprint: SPRINT } = GAITS;
/**
 * First person with empty hands: the pace (a share of RUN) over which his swinging arms come into shot (from a
 * walk: WALK is 0.28 of RUN; the owner's calls, arms at a walk too), and over which the walk's low, small swing
 * grows into the jog's (and the view's step with it: fpfeel.ts)
 */
const FP_PUMP = [0.12, 0.26] as const;
const FP_WALK = [0.3, 0.6] as const;
/** How far the first-person view narrows with the fists' guard up (degrees) */
const GUARD_ZOOM = 5;
const AIMING = 1.09;
/** Carrying a crate: how near its destination (the car's boot, the place) counts as there */
const PUT_R = 1.8;
/**
 * Crouched (animation Phase 5: C toggles, B on a gamepad, the touch Crouch
 * button; crouching while sprinting slides): how fast he goes, and how far
 * the camera comes down crouched and sliding (tiles at his scale)
 */
const CROUCH = { speed: 0.43, cam: 0.33, slideCam: 0.42 };
/**
 * Peeking (Q / E held; LB / RB while aiming on a gamepad; on touch, aiming
 * by a corner): how far the upper body leans out over the hips (radians),
 * how far the camera goes out with it over the shoulder (tiles; `eye` in
 * first person, and its roll), how much slower he goes leaning right out,
 * the half-life it comes and goes with, and the head's levelling
 */
const PEEK = { lean: 0.42, cam: 0.35, eye: 0.23, roll: 0.08, slow: 0.55, ease: 0.07, level: 0.85 };
/**
 * Peeking by a corner on touch (aiming): the view straight ahead blocked
 * within `near` (tiles), and clear for `far` from `side` out to one side;
 * looked at `every` seconds
 */
const CORNER = { near: 1.4, far: 3.5, side: 0.55, every: 0.2 };
/**
 * The jump's speed up and gravity (3.9 and 11.5 when he was 0.85): in proportion with his size, as his speeds are
 * (docs/scale-plan.md), so a jump is as high for him and as long in the air as it was; and the pull down once
 * Jump is let go
 */
const JUMP = 3.03;
const GRAVITY = 8.92;
const CUT_JUMP = 12.4;
/** How long a hard landing shakes the camera */
const LAND_SHAKE = 0.3;
/**
 * A menu whose module loads the first time it's opened (the gun store, the garage's, the hangar's and the
 * trainer's: none in the boot): until then it's shut (`open` false, its other calls do nothing) and a call in `opens` loads it and then
 * opens it. The menus are closures over object literals, so a method called on the stand-in is the real one's.
 */
function lazyMenu<T extends object>(opens: (keyof T & string)[], load: () => Promise<T>, what: string): T & { loaded(): Promise<T> } {
  let real: T | null = null;
  // (a load that failed is forgotten, so the next try asks again, and said once: lazy.ts; the page's own
  // `vite:preloadError` handler, CityMap.astro, reloads a page whose files a new version replaced, before he's in the city)
  const get = lazy(() => load().then((m) => (real = m)), what);
  return new Proxy({} as T & { loaded(): Promise<T> }, {
    get(_, k) {
      // (fetch it without opening it: a street spar wants the fight's HUD with no menu first)
      if (k === 'loaded') return get;
      if (real) return (real as Record<PropertyKey, unknown>)[k];
      if (k === 'open') return false;
      if (typeof k === 'string' && opens.includes(k as keyof T & string))
        return (...a: unknown[]) =>
          void get()
            .then((m) => (m as Record<string, (...x: unknown[]) => void>)[k](...a))
            .catch(() => {});
      return () => {};
    },
  });
}

/** The gaze before its module is in: straight ahead */
const STILL_GAZE = { yaw: 0, pitch: 0 };
/** His size: everyone's (skeleton.ts `FIGURE_SCALE`) */
const SCALE = FIGURE_SCALE;
/** The camera's pitch flattened to under a low ceiling in the house (`flat`) */
const FLAT_PITCH = 0.05;
/** Stood still in the Emporium, a view with less room than this (it hides him) swings round, trying these turns nearest first */
/** The climb's sounds (wallclimb.ts `climbCues()`): each cue's sound and how loud */
const CLIMB_SFX = { grab: ['climbGrab', 0.9], mesh: ['climbMesh', 0.8], scuff: ['climbScuff', 0.7], land: ['climbLand', 1] } as const;
const SEAT_SQUEEZE = 0.6;
/** The same in a deed's bungalow (sealed.ts), whose rooms are smaller: sooner, and all the way round to where there's room */
const ROOM_SQUEEZE = 0.85;
const SEAT_TURNS = [0.6, -0.6, 1.2, -1.2, 1.8, -1.8, Math.PI];
/** Getting into your car: how far through the reach to the handle the door starts to open (of the clip up to the car taking him) */
const HAND_ON = 0.35;
/** The quick swap's fade out (ms), as fast travel's */
const QUICK_FADE = 260;
/** How far you can go: the world's edge */
const BOUNDS = WORLD_BOUNDS;
/** The garage's turntable in a grid's copy (the grids hold their own copies of the boxes: matched by numbers) */
const isTurntable = (b: Box) => b[0] === TURNTABLE_BOX[0] && b[1] === TURNTABLE_BOX[1] && b[2] === TURNTABLE_BOX[2] && b[3] === TURNTABLE_BOX[3];
/** What your own car bumps into: everything solid but the turntable it starts on */
const CAR_SOLIDS = SOLIDS.filter((b) => b !== TURNTABLE_BOX);
/** What a car or an aircraft bumps into, in the collision grid (boxgrid.ts) */
const CAR_GRID = new BoxGrid(CAR_SOLIDS);
// (solids added later, a district's, join it too)
SOLID_GRIDS.push(CAR_GRID);
const inBox = (b: Box, x: number, z: number, pad = 0) => x > b[0] - pad && x < b[2] + pad && z > b[1] - pad && z < b[3] + pad;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const damp = (k: number, dt: number) => 1 - Math.exp(-k * dt);

const SETTINGS_KEY = 'degen-city-walk-v1';
/**
 * The walk's settings: look speed, invert, aim when firing, the touch buttons and hold or toggle are the settings
 * record's now (settings-store.ts, docs/settings-plan.md: the hub's Settings sets them, the walk follows); the walk
 * keeps only what it remembers itself in its own key, the control cards seen
 */
interface Settings {
  sens: number;
  invert: boolean;
  autoAds: AutoAds;
  /** The touch buttons' size, opacity and hand (docs/controls-plan.md Phase 4) */
  touch: TouchPrefs;
  /** The modes whose control card has been shown (docs/views-plan.md Phase 4: once each, then on request) */
  seen: string[];
  /** Sprint, aim, crouch and block: hold or toggle (docs/views-plan.md Phase 5; comfort.ts) */
  holds: Holds;
}
function loadSettings(): Settings {
  const s = storedSettings();
  let seen: string[] = [];
  try {
    const w = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}');
    seen = Array.isArray(w.seen) ? w.seen.filter((m: unknown) => typeof m === 'string').slice(0, 16) : [];
  } catch {
    /* none seen */
  }
  return { sens: s.sens, invert: s.invert, autoAds: s.autoAds, touch: s.touch, seen, holds: s.holds };
}
/** How long the sight stays up after the trigger is let go (so single shots don't flicker in and out) */
const AUTO_ADS_HOLD = 0.35;

/* ---------- The character ---------- */

/* ---------- Walk mode ---------- */

/** A ride (taxi.ts, the metro): each frame it moves on and says where Degen is (in it); `end` when walk mode stops mid-ride */
/**
 * A game played on foot in walk mode (laser tag, docs/emporium-plan.md Phase 9: lasertag-ui.ts): while it's on, the
 * fire button is its (the mouse's left, RT, the touch Fire), the gun stays holstered and the fists down, his arm's out
 * holding `held` (on his chest, as a gun is), and `frame()` runs once the camera's placed each frame
 */
export interface FootPlay {
  trigger(on: boolean, touch: boolean): void;
  frame(dt: number): void;
  held: THREE.Object3D;
}

export interface Ride {
  /** Which ride (the toast names its first person: views.ts `RIDE_FIRST`) */
  kind: RideKind;
  update(dt: number, t: number): { x: number; z: number; y?: number };
  end(): void;
}

export interface WalkDeps {
  /** The hub, the pause screen (hub.ts): while it's open the keys and the gamepad are its; Start opens it */
  hub?: Hub;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  canvas: HTMLCanvasElement;
  root: HTMLElement;
  /** Footprints and heights of what's built on your units and big lots */
  placedSolids(): Box[];
  /** Open a landmark's panel in place */
  openSpot(id: SpotId): void;
  /** Called on any input, so the frame cap knows we're busy */
  touched(): void;
  tick(f: Tick): void;
  sfx(kind: Sfx, gain?: number, from?: Heard): void;
  /** The garage on the south bank (its turntable shows the car being picked) */
  garage: Garage;
  /** Your engine's sound: revs 0..1, or negative for off, its voice by what you're in, the throttle 0..1 (sound.ts) */
  engine(revs: number, voice?: Voice, load?: number): void;
  /** Your car's tyres sliding, 0..1 (sound.ts) */
  tyres(level: number): void;
  /** His feet each frame on foot, for his footsteps (footsteps.ts, played by sound.ts) */
  feet(inp: Omit<StepInput, 'rain'>): void;
  /** Your business's places on foot (your stall, your units): where to stand, and the prompt's label */
  places(): { id: string; x: number; z: number; label: string }[];
  /** Open one of them (tycoon-ui.ts) */
  openPlace(id: string): void;
  /** The economy, for the shops in walk mode (buying, mods) */
  game: GameDeps;
  /** Riverside Raceway (its clubhouse door opens the kart menu; races run on its track) */
  kartPark: KartPark;
  /** A kart race's conditions on the sky; null puts the visitor's own back */
  raceConditions(cond: Cond | null): void;
  /** The airport's own aircraft, where they are now (yours bumps softly off them) */
  airTraffic(): { kind: AircraftKind; pose: Pose }[];
  /** Your aircraft's engine: which it is and its revs 0..1, negative for off */
  aero(id: PlaneId, revs: number): void;
  /** The Fight Club on the south bank (the trainer's counter opens its menu; fights run in its ring) */
  fightClub: FightClub;
  /** A ride's Skip (the gamepad's B on a ride: the taxi's, the metro's, the monorail's or the river bus's) */
  skipRide?(): void;
  /** The world map: open or close it (the gamepad's View at the wheel), and whether it's open (the pad's driving waits) */
  worldMap?(): void;
  mapOpen?(): boolean;
  /** The scene before a bout, if it's due (cutscenes.ts): the bout starts once it's over (null: straight in) */
  cutScene?(foe: BotLevel): Promise<unknown> | null;
  reduced: boolean;
  low: boolean;
}

export function createWalk(d: WalkDeps) {
  const { camera, canvas, root } = d;
  const hero = {
    ...createDegen(PLAYER),
    ring: new THREE.Mesh(
      new THREE.RingGeometry(0.28, 0.36, 32),
      new THREE.MeshBasicMaterial({ color: '#00eaff', transparent: true, opacity: 0.55, depthWrite: false, fog: false })
    ),
  };
  hero.ring.rotation.x = -Math.PI / 2;
  hero.ring.layers.set(1);
  hero.g.scale.setScalar(SCALE);
  hero.g.visible = hero.ring.visible = false;
  d.scene.add(hero.g, hero.ring);
  /**
   * Carrying (moments.ts, the revamp's Phase 4 step 2): a crate of goods picked up at one of your places and
   * carried to your car's boot (or the other way), for the business card's Load / Unload; `done` moves the goods
   * once it's set down where it's going
   */
  let carrying: { dir: 'load' | 'unload'; to: { x: number; z: number }; stage: 'pick' | 'carry' | 'put'; done: () => void } | null = null;
  /** The crate is in his hands (between the pick's lift and the put's set-down) */
  let crateUp = false;
  let carryAmt = 0;
  const crate = new THREE.Mesh(new THREE.BoxGeometry(MOMENT.crate.w, MOMENT.crate.h, MOMENT.crate.d), toon('#b9874a'));
  crate.visible = false;
  d.scene.add(crate);
  /** The crate put away (walk mode ending, a ride, a vehicle): nothing moved */
  const dropCrate = () => {
    carrying = null;
    crateUp = false;
    crate.visible = false;
  };
  /** His feet and body on the move (locomotion.ts): planted feet, gaits, landings, the idle */
  const loco = createLocomotion();
  /** ...and the motion capture over it on foot (animator.ts), once its clips are in; how much of it shows */
  let animator: Animator | null = null;
  /** ...its code (its own chunk, fetched with the clips the first time he walks) */
  let anim: typeof import('./animator') | null = null;
  /** The emotes, the gaze and the vault (onfoot.ts), loaded with the animator: until then none of them plays */
  let onFoot: typeof import('./onfoot') | null = null;
  /** ...and the clips it plays (other players' animators play the same: `motion`) */
  let mocapData: MoData | null = null;
  let animLoading = false;
  /** The motion capture's state, for ?fps: loading, on, or failed to fetch (the procedural walk stands in and it's tried again) */
  let mocapState: 'loading' | 'on' | 'failed' = 'loading';
  let mocapWarned = false;
  /** After a failed fetch, when it's next tried (ms, performance.now) */
  let mocapRetryAt = 0;
  let mocapW = 0;
  /**
   * First person's feel on foot (fpstep.ts on fpfeel.ts, docs/fp-arms-plan.md Phase 1): his steps' clock, the eye's
   * ride on them and the view's step; in the fists' chunk (brawl.ts), so none of it is in the boot
   */
  let fpStep: FpStep | null = null;
  /** The head's follow-through in turns (follow.ts) */
  const headFollow = createFollow();
  /** How much of his upper body is his own pose over the motion capture's legs (the gun's hold, an arm out aiming) */
  let upperW = 0;
  /** Something more of his upper body, from outside (online: a grenade thrown); true while it's at it */
  let layer: ((P: BodyPose, dt: number) => boolean) | null = null;
  /**
   * Contact (contact.ts, the revamp's Phase 3): what his body does about what he touches (a hand on a wall, the
   * shoulder's give brushing past, a squeeze, a lean on a rail), a layer on the motion capture's pose; looks only,
   * never his speed (no hitch or stagger: the owner's call, 2026-11). Its code comes with the animator's. Phones
   * leave out the hands and the lean.
   */
  let contactMod: typeof import('./contact') | null = null;
  let contact: Contact | null = null;
  let contactRot: Float32Array | null = null;
  const contactBoxes: Box[] = [];
  const contactPeople: { x: number; z: number }[] = [];
  /** The peek: how far he's leaning (-1 his left to 1 his right), eased; the gamepad's lean, the touch corner's, and when it was looked for */
  let peek = 0;
  let padLean = 0;
  let cornerLean = 0;
  let cornerIn = 0;
  /** Crouched, and how far into it (eased); the slide under way, and how much of its pose shows */
  let crouched = false;
  /** Put down by a free-run beam over him (`underBeam()`), not by you: he stands again once out from under it */
  let beamDown = false;
  const underBeam = () => cxDuck(pos.x, pos.z, pos.y, RADIUS);
  let crouchAmt = 0;
  let slide: Slide | null = null;
  let slideAmt = 0;
  /** Going over something low (Jump at it, vault.ts): how far into it, the ground at the start and the landing, how fast he came at it; how much of its pose shows, and the last one (to blend out of) */
  let over: { o: Over; t: number; g0: number; g1: number; v: number } | null = null;
  /** The gun was put away for a wall's climb (drawn again as he lands) */
  let overDrew = false;
  /**
   * A climb from his eyes (climbview.ts, docs/climb-plan.md Phase 4): the way he faced as he set off and how far his
   * body has turned since (the first-person view turns with it), the stage he's in, and how much the arms are the
   * climb's (fistsview.ts)
   */
  let climbFace0 = 0;
  let climbTurn = 0;
  let climbStage: Stage | '' = '';
  let climbArms = 0;
  let climbTipNow = 0;
  /** ...and whether it's a fence he's on (his arms drawn nearer his middle on a narrow screen: climbview.ts) */
  let climbMesh = false;
  /**
   * ...and in third person (Phase 5): past the top the wall's between him and a camera behind him, so the camera
   * comes round to the side with room (climbview.ts `climbCamAz()`): on from the dismount, where it's going (the way
   * from him to it, null behind him as ever), how far round from `yaw` it is now, and whether he ran on at the landing
   * (it goes back behind him; stood still it stays till he moves or looks, and is then where `yaw` is)
   */
  let climbCam: Over | null = null;
  let climbAz: number | null = null;
  /** ...and its sounds: which hands and feet were planted the frame before (wallclimb.ts `climbCues()`) */
  let climbCue: CueState | null = null;
  const climbCueOut: ClimbCue[] = [];
  let camSwing = 0;
  let climbRanOn = false;
  const climbEye = new THREE.Vector3();
  const climbFwd = new THREE.Vector3();
  const climbQ = new THREE.Quaternion();
  let overAmt = 0;
  let overLast: Over | null = null;
  /** Seconds the procedural landing (a crouch or a roll) still has, before the motion capture takes him back */
  let landHold = 0;
  const lastPos = new THREE.Vector3();
  /** His movement springs (movesim.ts) */
  const ms = newMove();
  /** The root's lean and roll as the procedural walk has them, less as the motion capture takes over */
  const root0: Root = { roll: 0, pitch: 0, pivot: 0 };
  /** The camera's dip on a hard stop, and how fast it's moving */
  let dip = 0;
  let dipV = 0;
  // A hard landing's shake (seconds left of it, and how hard)
  let shakeT = 0;
  let shakeK = 0;
  /** Seconds since the camera last turned (a while standing still, he looks round by himself) */
  let camStill = 0;
  let lookAround = 0;
  let gazePitch = 0;
  // The gaze (gaze.ts): what his head is drawn to, on top of the pose
  let gaze: ReturnType<typeof import('./gaze').createGaze> | null = null;
  const interests: Interest[] = [];
  let lastYaw = 0;
  let headYaw = 0;
  let headPitch = 0;
  /** An emote playing on Degen (seen in third person, and by other players) */
  let emote: { id: string; t: number } | null = null;
  let speedNow = 0;

  const $ = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
  // Opening a door panel frees the mouse so its links can be clicked
  const openSpot = (id: SpotId) => {
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    d.openSpot(id);
  };
  const prompt = $<HTMLButtonElement>('[data-walk-prompt]');
  const stick = $('[data-walk-stick]');
  const knob = stick.querySelector<HTMLElement>('span')!;
  const runBtn = $<HTMLButtonElement>('[data-walk-run]');
  const crouchBtn = $<HTMLButtonElement>('[data-walk-crouch]');
  /** The camera's touch buttons: on foot (up top, lit in first person) and in each ride's bar (shown while riding) */
  const viewBtn = $<HTMLButtonElement>('[data-walk-view]');
  const rideViewBtns = [...root.querySelectorAll<HTMLButtonElement>('[data-ride-view]')];

  const settings = loadSettings();
  /** (the walk's own key keeps only the control cards seen; the rest is the settings record's) */
  const saveSettings = () => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({ seen: settings.seen }));
    } catch {
      /* fine: they just won't stick */
    }
  };
  // Hold or toggle (comfort.ts): as it works on each input until one is picked in Settings > Controls
  const hm = (job: HoldJob, input: HoldInput) => holdMode(settings.holds, job, input);
  // The touch controls' places: the same slots in every mode, at the player's size, opacity and hand
  // (touchlayout.ts, docs/controls-plan.md); Settings > Touch sets them, and Arrange buttons moves them
  const controls = layoutControls(root, () => settings.touch);
  const setTouch = (next: Partial<TouchPrefs>) => setSettings({ touch: cleanTouch({ ...settings.touch, ...next }) });
  // The hub's Settings changed something (settings-ui.ts): the walk follows
  onSettings((s, keys) => {
    settings.sens = s.sens;
    settings.invert = s.invert;
    settings.autoAds = s.autoAds;
    if (keys.includes('holds')) {
      settings.holds = s.holds;
      // (a change lets go of whatever was held or toggled on)
      letGoHolds();
    }
    if (keys.includes('touch')) {
      settings.touch = s.touch;
      controls.refresh();
    }
  });
  // Arrange buttons (Phase 6): its own chunk, loaded the first time it's opened
  root.querySelector('[data-tc-arrange]')?.addEventListener('click', () => {
    void lazy(() => import('./arrange-ui'), 'the button layout')().then(({ openArrange }) => openArrange({ root, prefs: () => settings.touch, save: (arrange) => setTouch({ arrange }) }));
  });
  // Settings > Camera > On foot (walking): first person, not kept
  actions.fp = { on: () => firstPerson, set: (on) => setFirstPerson(on) };

  const SPAWN = new THREE.Vector3(WALK_SPAWN.x, SLAB, WALK_SPAWN.z);
  let active = false;
  const pos = SPAWN.clone();
  const vel = new THREE.Vector2();
  let vy = 0;
  let grounded = true;
  let coyote = 0;
  let jumpBuffer = 0;
  let jumpHeld = false;
  let face = 0;
  /** Where the others are told he is, in a vehicle (its height, an aircraft's in the air) */
  const netPos = new THREE.Vector3();
  let phase = 0;
  let runAmt = 0;
  let air = 0;

  let yaw = SPAWN_YAW;
  let pitch = 0.5;
  /**
   * How far behind him the camera sits to begin with (the mouse wheel sets it after): closer on an upright
   * screen, whose narrow view leaves him small at the distance a wide one frames him well
   */
  const homeZoom = () => (innerHeight > innerWidth ? WALK_ZOOM.upright : WALK_ZOOM.wide);
  let zoom = homeZoom();
  let camDist = zoom;
  /** How far the camera has flattened under a low ceiling in the house (0 not, 1 level behind him: below) */
  let flat = 0;
  /** ...and sunk behind him in the den's steps' tunnel as he comes up it (home.ts `DEN_CAM`) */
  let sink = 0;
  /** On the den's steps or by their door (0 to 1, eased): the view keeps him in it however low the camera is */
  let denAmt = 0;
  /** On the den's steps (0 to 1, eased): the camera low behind him under the stair */
  let lowAmt = 0;
  /** How far the camera has come in from over his shoulder to straight behind him in the house (0 not, 1 behind him) */
  let centre = 0;
  let firstPerson = false;
  let aim = false;
  /** Aiming right now: held aim, or the sight brought up by firing (Aim when firing) */
  let aimNow = false;
  let autoAdsT = 0;
  /** The touch Sprint button's lock, and Caps Lock's walk */
  let sprintLock = false;
  let walkLock = false;
  let baseFov = camera.fov;
  /** The city's near plane, which the walk pulls in as walls come close to the lens (lens.ts) */
  // (the city's own, not whatever the camera has when the walk is made: City view's moves with its height, lens.ts)
  const baseNear = LENS.base;
  const setNear = (v: number) => {
    if (camera.near === v) return;
    camera.near = v;
    camera.updateProjectionMatrix();
  };
  let fov = 52;
  const pivot = new THREE.Vector3();
  const keys = new Set<string>();
  /** The touch stick: x / y as the finger sits in the ring, sx / sy shaped for the wheel (touchdrive.ts `stickRead()`),
   *  the finger following it (-1: none), the middle it reads from, and whether it floated there (at the wheel) */
  const joy = { x: 0, y: 0, sx: 0, sy: 0, id: -1, ox: 0, oy: 0, float: false };
  const pad = { x: 0, y: 0, run: false, prev: [] as boolean[] };
  let near: { id: Near; label: string } | null = null;
  /** The getting-in moment whose door has been swung open (once each) */
  let swungFor: Mark | null = null;
  /**
   * The game's moments (moments.ts, the revamp's Phase 4): a door's push, a lean on a counter, a sit on a bench,
   * played between the prompt's press and what it opens; walk.ts walks him onto the mark, then its keyed pose
   * takes over from the motion capture (`momentAmt`), the root shifted onto a seat (`momentDy`)
   */
  const moments: Moment = createMoment();
  moments.scale = SCALE;
  let momentAmt = 0;
  let momentDy = 0;
  /** Sitting down, where the camera goes: a three-quarter view from whichever side of him has the room */
  let benchYaw = 0;
  /**
   * Woken on a seat (`enter()`'s `seat`): once he's up, the camera comes round behind him to this, then it's yours.
   * Any turn of the view by hand ends it at once (`look()`), and it gives up after `WAKE_SWING` s whatever happens:
   * it must never hold the view against you (it did, turning while it swung, until both were added)
   */
  let wakeYaw: number | null = null;
  const WAKE_SWING = 2.5;
  let wakeLeft = 0;
  /** When the view was last turned by hand (`look()`): the swing off a squeezed seat leaves it alone a moment after */
  let lookedAt = 0;
  /** Where the camera's coming round to in a bungalow's tight corner (null: it isn't) */
  let roomYaw: number | null = null;
  /** The view as that turn last left it: put anywhere else since (a door's fade, fast travel), the turn's off */
  let roomLeft = 0;
  const benchEye = new THREE.Vector3();
  const benchDir = new THREE.Vector3();
  function pickBenchYaw(mk: { face: number; y: number; seat?: { x: number; z: number } }) {
    if (!mk.seat) return;
    let best = -1;
    // (in a deed's bungalow, a wall close behind its seats: round to beside or in front of him where that has clearly more)
    for (const side of inSealed(pos.x, pos.z, pos.y) ? [1, -1, 1.6, -1.6, 2.4, -2.4] : [1, -1]) {
      const y = mk.face + Math.PI + side;
      benchEye.set(mk.seat.x, mk.y + 0.7, mk.seat.z);
      benchDir.set(Math.sin(y) * Math.cos(0.35), Math.sin(0.35), Math.cos(y) * Math.cos(0.35));
      const room = cameraRoom(benchEye, benchDir, zoom, 0.35, 0.9);
      if (room > best + (Math.abs(side) > 1 ? 0.2 : 0)) (best = room), (benchYaw = y);
    }
  }
  /** What a prompt is a moment at: its mark, null to open at once, or 'quick' for the swap with a fade (your car's side blocked) */
  const markFor = (n: { id: Near; label: string }): Mark | null | 'quick' => {
    const y = groundAt(pos.x, pos.z, pos.y);
    const door = (at: { x: number; z: number }) => doorMark(at, pos.x, pos.z, y, (bx, bz) => blocked(bx, bz, pos.y));
    if (n.id === 'gear') return n.label === ARMS.name ? counterMark({ x: ARMS.counter.x, z: ARMS.street }, y + ARMS.hatch.y, y, pos.x, pos.z) : counterMark(RACK_TOP, y + RACK_TOP_H, y, pos.x, pos.z);
    if (n.id === 'trainer') return counterMark(TRAINER_TOP, y + TRAINER_TOP_H, y, pos.x, pos.z);
    // (a sparring partner: the spar starts at once)
    if (n.id.startsWith('spar:')) return null;
    if (n.id === 'garage') return door(garageAt === 'workshop' ? HOME_WORKSHOP_DOOR : garageAt === 'home' ? HOME_GARAGE_DOOR : GARAGE_SITE.door);
    if (n.id === 'hangar') return door(hangarAt === 'base' ? BASE_HANGAR_DOOR : HANGAR_DOOR);
    if (n.id === 'karts') return door(KART2_PLACE.door);
    // Getting in (step 2): the car's or the kart's side nearest him, the aircraft's door, the hire boat's ladder
    if (n.id === 'car') {
      const v = drive.doorOf(pos.x, pos.z);
      if (!v) return null;
      // Your motorbike (vehicle plan Phase 7): beside it on his side, both hands to the grips, a leg over the seat
      if (v.kind === 'bike' && v.bike) return bikeMark(v, BIKES[v.bike], pos.x, pos.z, y, (bx, bz) => blocked(bx, bz, pos.y));
      // Your car (vehicle plan Phase 3): by the door on his side, onto its real seat; that side blocked, the quick
      // swap; under reduced motion always the quick version, no fade
      const inside = v.kind === 'car' && v.model ? inWorld(v.model) : null;
      if (!inside?.door) return sideMark(v.kind, v, MOMENT[v.kind].seat);
      if (d.reduced) return null;
      // (at home the turntable is stood on to get in: carMark's spot is by the door, on the disc)
      return carMark(v, { hip: inside.hip, door: inside.door }, pos.x, pos.z, y, SCALE, (bx, bz) => blocked(bx, bz, pos.y, isTurntable)) ?? 'quick';
    }
    if (n.id === 'plane') {
      if (fly.active) return null;
      const p = fly.doorOf();
      return sideMark('plane', { x: p.x, z: p.z, yaw: p.yaw, W: p.side * 2 }, MOMENT.plane.sill, p.u);
    }
    if (n.id === 'boat') return boating() ? null : boardMark('boat', HIRE.door, { x: HIRE.x, z: HIRE.z, y: y + MOMENT.boat.deck }, pos.x, pos.z, y, (bx, bz) => blocked(bx, bz, pos.y));
    if (n.id === 'bench') {
      // (a seat in his house, docs/den-plan.md Phase 4: its own height, sat back into it or, at a desk, risen beside it)
      const hs = nearestHomeSeat();
      if (hs) {
        const sy = groundAt(hs.s.x, hs.s.z, pos.y);
        return hs.s.stand ? chairMark(hs.s, hs.s.stand, sy) : seatMark(hs.s, sy);
      }
      // (a seat in the Emporium's theatre or a sky lounge, theatre.ts, skyfloors.ts: on the floor he stands on, as a
      // seat at home; under the seat itself is its solid, so the ground there would be the floor below)
      const ts = cxSeat(pos.x, pos.z, pos.y, MOMENT.stand.bench);
      if (ts) return seatMark(ts, groundAt(pos.x, pos.z, pos.y));
      // (a seat in the Brook & Lantern, pubroom.ts: a stool, a booth's bench, the settle, an armchair; its floor's
      // the ground he stands on, under the seat is its solid)
      const ps = pubSeatNear(pos.x, pos.z);
      if (ps) {
        const sy = groundAt(pos.x, pos.z, pos.y);
        return ps.s.stand ? chairMark(ps.s, ps.s.stand, sy) : seatMark(ps.s, sy);
      }
      const b = nearestBench();
      return b ? benchMark(b, groundAt(b.x, b.z, pos.y)) : null;
    }
    if (n.id.startsWith('place:')) {
      const id = n.id.slice(6);
      if (!(id.startsWith('lift:') || id.startsWith('metro:') || id.startsWith('mono:'))) return null;
      const pl = d.places().find((q) => q.id === id);
      if (!pl) return null;
      // (a lift: walked into, turned to face out, then the fade; a station's door is pushed)
      return id.startsWith('lift:') ? liftMark(pl, pos.x, pos.z, y) : door(pl);
    }
    const dr = ALL_DOORS.find((q) => q.id === n.id);
    return dr ? door(dr) : null;
  };
  /** Getting into a vehicle (moments.ts): the mark at the side of its body nearest him, the seat `seatY` up in its middle (`along` its length) */
  const sideMark = (v: Vehicle, b: { x: number; z: number; yaw: number; W: number }, seatY: number, along = 0): Mark => {
    const y = groundAt(pos.x, pos.z, pos.y);
    const fx = Math.cos(b.yaw);
    const fz = -Math.sin(b.yaw);
    const rx = Math.sin(b.yaw);
    const rz = Math.cos(b.yaw);
    const cx = b.x + fx * along;
    const cz = b.z + fz * along;
    const side = (pos.x - cx) * rx + (pos.z - cz) * rz >= 0 ? 1 : -1;
    return boardMark(v, { x: cx + rx * side * (b.W / 2), z: cz + rz * side * (b.W / 2) }, { x: cx, z: cz, y: y + seatY }, pos.x, pos.z, y, (bx, bz) => blocked(bx, bz, pos.y));
  };
  /** Out of a vehicle (moments.ts): from its seat (`from`, `seatY` up) to where he stands, the vehicle giving him back as he steps down */
  const alight = (v: Vehicle, from: { x: number; z: number }, out: { x: number; z: number }, seatY: number) => {
    const y = groundAt(out.x, out.z, pos.y);
    moments.start(alightMark(v, { x: from.x, z: from.z, y: y + seatY }, out, y, face), undefined, out.x, out.z);
  };
  /** Carrying: the crate set down (where it's going, the goods move; anywhere else, nothing does) */
  const putDown = () => {
    if (!carrying || carrying.stage !== 'carry' || moments.active) return;
    const c = carrying;
    const here = Math.hypot(c.to.x - pos.x, c.to.z - pos.z) < PUT_R;
    const at = here ? c.to : { x: pos.x + Math.sin(face) * 0.6, z: pos.z + Math.cos(face) * 0.6 };
    if (!here) c.done = () => d.game.toast('Put down · nothing moved', 2500);
    c.stage = 'put';
    contact?.reset();
    moments.start(crateMark('put', at, pos.x, pos.z, groundAt(at.x, at.z, pos.y), (bx, bz) => blocked(bx, bz, pos.y)), () => (crateUp = false), pos.x, pos.z);
  };
  /**
   * The nearest seat in his house on his floor (home.ts `homeSeats()`, docs/den-plan.md Phase 4), by how far he is from
   * where he'd stand up onto: in front of it, or beside a desk's chair
   */
  const nearestHomeSeat = () => {
    // (or in a deed's home, sealed.ts)
    const sealed = inSealed(pos.x, pos.z, pos.y);
    if (!sealed && !inHouse(pos.x, pos.z, pos.y)) return null;
    const lv = homeLevel(pos.y);
    let best: (SealedSeat & { stand?: { x: number; z: number } }) | null = null;
    let bd = 0.8;
    for (const s of (sealed ? sealedSeats() : homeSeats()) as readonly (SealedSeat & { level?: string; stand?: { x: number; z: number } })[]) {
      if (!sealed && s.level !== lv) continue;
      const at = s.stand ?? { x: s.x + Math.sin(s.ry) * MOMENT.stand.bench, z: s.z + Math.cos(s.ry) * MOMENT.stand.bench };
      const dd = Math.hypot(at.x - pos.x, at.z - pos.z);
      if (dd < bd) {
        best = s;
        bd = dd;
      }
    }
    return best ? { s: best, d: bd } : null;
  };
  /** The nearest bench nobody's sitting on, within reach */
  const nearestBench = () => {
    let best: { x: number; z: number; ry: number } | null = null;
    let bd = 0.95;
    for (const b of BENCHES) {
      const dd = Math.hypot(b.x - pos.x, b.z - pos.z);
      if (dd >= bd) continue;
      if (bodies.people.some((q) => q.act === 'sit' && Math.hypot(q.x - b.x, q.z - b.z) < 0.45)) continue;
      best = b;
      bd = dd;
    }
    return best;
  };
  const seated = () => moments.active && moments.mark?.kind === 'bench' && moments.phase !== 'approach';
  const act = () => {
    // A moment under way: F again cuts the approach or a door short; seated, it stands him up
    if (moments.active) {
      if (moments.phase === 'hold' && moments.mark?.kind === 'bench') moments.release();
      else moments.skip();
      return;
    }
    if (!near) return;
    // Closed for now by the owner (live settings): getting into things, never out of them
    const f = near.id === 'car' ? (drive.active ? null : 'drive') : near.id === 'plane' ? (fly.active ? null : 'fly') : near.id === 'boat' ? (boating() ? null : 'boat') : near.id.startsWith('spar:') ? 'fight' : GATED[near.id];
    const shut = f && live.closed(f);
    if (shut) return d.game.toast(shut, 3000);
    const n = near;
    const open = () => {
      if (n.id === 'gear') shop.show(n.label === ARMS.name ? ARMS.name : 'Armoury');
      else if (n.id === 'garage') garageUI.show(garageTab, garageAt === 'workshop' ? 'Workshop' : 'Garage');
      else if (n.id === 'hangar') hangarUI.show(hangarAt);
      else if (n.id === 'plane') (fly.active ? leavePlane() : board());
      else if (n.id === 'boat') (boating() ? leaveBoat() : takeBoat());
      else if (n.id === 'karts') void loadKarts().then(() => kartUI.show());
      else if (n.id === 'golfclub') startGolf();
      else if (n.id === 'trainer') fightUI.show();
      else if (n.id.startsWith('spar:')) startFight({ kind: 'street', partner: n.id.slice(5) as PartnerId });
      else if (n.id === 'car') (drive.active ? getOut() : getIn());
      else if (n.id === 'put') putDown();
      else if (n.id === 'bench' || n.id === 'stand') return;
      // (a snack, an energy drink, a nitro can or flyers are bought there and then: the mouse stays captured)
      else if (n.id.startsWith('place:buy:')) hotbar?.buy(n.id.slice(10));
      else if (n.id.startsWith('place:')) {
        if (document.pointerLockElement === canvas) document.exitPointerLock();
        d.openPlace(n.id.slice(6));
      } else openSpot(n.id as SpotId);
    };
    // (on foot and not in the middle of something: the moment first, then what it opens as the hand lands; an emote
    // under way is cut short for it, or Sit after the club's dance did nothing till the dance was over)
    emote = null;
    const mk = !drive.active && !over && !slide && !carrying ? markFor(n) : null;
    if (mk === 'quick') {
      // (the city fades out and in round the swap, as fast travel's does)
      root.classList.add('is-fading');
      setTimeout(() => {
        open();
        requestAnimationFrame(() => root.classList.remove('is-fading'));
      }, QUICK_FADE);
    } else if (mk) {
      contact?.reset();
      pickBenchYaw(mk);
      moments.start(mk, open, pos.x, pos.z);
    } else open();
  };

  /**
   * The ground under a point (groundheight.ts): a slab, or the street; the decks, bridges and floors when `yNow` is
   * up (or down) there; at the kart park the circuit's own
   */
  /** Liberty Bridge's leaves are down and its gates open (liberty.ts: they lift for the tall ship; never under reduced motion) */
  const leavesOpen = () => d.reduced || !leavesAt(Date.now() / 1000).shut;
  /** The swing bridge's barriers down (swingbridge.ts): it's swinging, or about to, for the tall ship */
  const swingShut = () => !d.reduced && swingAt(Date.now() / 1000).shut;
  // (the layers of ground, in the order that resolves their overlaps: groundheight.ts, tested)
  const groundAt = createGroundHeight({ leavesOpen });
  /** Scratch for the collision grid's answers */
  const nearBoxes: Box[] = [];
  const onBridge = (x: number, z: number) => onHarbour(x, z, 0.15) || onSwingDeck(x, z, 0.15);
  /** The other players' parked vehicles (multiplayer.ts) */
  let theirs = (_x: number, _z: number, _pad: number, _from: { x: number; y: number; z: number }) => false;
  /** `y`: how high Degen is (up on Liberty Bridge only its parapets stop you; under it, its pillars and stairs do) */
  function blocked(x: number, z: number, y = 0, skip?: (b: Box) => boolean) {
    if (x < BOUNDS[0] || x > BOUNDS[2] || z < BOUNDS[1] || z > BOUNDS[3]) return true;
    // Inside Degen's house (home.ts, docs/home-plan.md Phase 3): only the room's walls, what stands in it and the
    // stair's rails stop you (docs/house-plan.md Phase 2: the stair walked)
    if (inHouse(x, z, y)) return homeWall(x, z, RADIUS, y);
    // In a deed's home (sealed.ts, docs/deeds-plan.md Phase 2), under the ground: only its own walls and furniture
    if (inSealed(x, z, y)) return sealedWall(x, z, RADIUS);
    // ...and up on his roof terrace (docs/ends-far-west-plan.md Phase 3) only its rail, the hatch's kerb (open by
    // the roof's steps' head: docs/house-plan.md Phase 3) and what stands on it
    if (onRoof(x, z, y)) return roofWall(x, z, RADIUS);
    // Below ground (underground.ts: Lot 9's tunnel, the Circus's subways and plaza): down there only their walls stop you;
    // at street level the open cuttings' and the well's edges do
    if (UNDER.inZone(x, z)) {
      if (y < UNDER_DOWN) return UNDER.wall(x, z, y, RADIUS);
      if (UNDER.wall(x, z, y, RADIUS)) return true;
    }
    const open = leavesOpen();
    if (footbridgeY(x, z, y, RADIUS, open) !== null) return false;
    if (footbridgeWall(x, z, y, RADIUS, open)) return true;
    // The airport's departures deck (airfield.ts): up there only its parapets, the hall's face and your car stop you
    if (departuresY(x, z, y, RADIUS) !== null) return drive.blocks(x, z, RADIUS);
    if (departuresWall(x, z, y, RADIUS)) return true;
    // The raised highway's ramps (viaground.ts): walked onto no further than their foot, walked under where they're high
    if (y < WALK_UNDER && walkOff(x, z, RADIUS)) return true;
    // Sector 7 Tower's sky deck (skydeck.ts): up there only its rail, the lift house and the viewers stop you
    if (upOnDeck(x, z, y - SLAB)) return skyDeckWall(x, z, RADIUS);
    // Up in Endswood's sky network (southsky.ts): only its railings stop you (off its galleries, bridges and decks)
    if (skyUp(x, z, y)) return skyWall(x, z, y, RADIUS);
    // On the air base's visitors' centre's stair or up on its terrace (airbase.ts): only their rails stop you
    if (visitorsUp(x, z, y)) return visitorsWall(x, z, y, RADIUS);
    // Up in Starlight Mall's Skywalk (malllink.ts): only its edges and what stands on your floor stop you
    if (linkUp(x, z, y)) return linkWall(x, z, y, RADIUS);
    // Inside Starlight Mall (mallinside.ts): the upper floor's edges and what stands on your floor; in the Skywalk's
    // pavilion at street level, its escalators' sides; in Palm Court (courtinside.ts), its upper floor's edges
    if (mallWall(x, z, y, RADIUS) || linkWall(x, z, y, RADIUS) || courtWall(x, z, y, RADIUS)) return true;
    // Inside the Emporium complex (complexinside.ts): the edges of the floor you're on, its openings, cores and rails;
    // the free-run's ledges and bars (but for a bar on the way over it: `tryOver()`), and its beams unless he's down
    if (cxWall(x, z, y, RADIUS, !!skip)) return true;
    if (!crouched && !slide && cxDuck(x, z, y, RADIUS)) return true;
    // (the river is a wall at its edges, wherever they curve (river.ts), but at the bridges, on The Trenches' boardwalk and pier and on Uptown's esplanade: their railings are the decks' edges)
    if (inWater(x, z, -0.3) && !onBridge(x, z) && !onDeck(x, z, RADIUS) && !onEsplanade(x, z, RADIUS)) return true;
    // ...and the swing bridge's barriers while they're down (swingbridge.ts)
    if (swingShut() && BARRIER_WALLS.some((b) => inBox(b, x, z, RADIUS))) return true;
    // ...and the Docks' basin at its quays' edge (docks.ts; the avenue crosses its mouth on a bridge)
    if (inBasin(x, z, -0.3)) return true;
    // Riverside Raceway's tunnel and cuttings (kartswitch.ts): their walls under their tops
    if (KARTS2.wall?.(x, z, y, RADIUS)) return true;
    // Westlake Park's lake (westlake.ts): you stop on the lawn at its stone rim, but out along the jetty (its edges stop you)
    if (inLake(x, z, RADIUS + RIM.w + 0.1) && !onJetty(x, z, RADIUS) && !onTerrace(x, z, RADIUS) && !onParkBridge(x, z, RADIUS) && !onGrand(x, z, RADIUS) && !onCafeDeck(x, z, RADIUS)) return true;
    // (in the complex, not what's under his feet: up on the side podiums' floors he stood over their solid bodies,
    // `solidStops()`)
    if (SOLID_GRID.near(x, z, RADIUS, nearBoxes).some((b) => inBox(b, x, z, RADIUS) && !skip?.(b) && solidStops(b, x, z, y))) return true;
    if (drive.blocks(x, z, RADIUS) || fly.blocks(x, z, RADIUS) || theirs(x, z, RADIUS, pos)) return true;
    return d.placedSolids().some((b) => inBox(b, x, z, RADIUS));
  }
  /** Where he can't step at his own height (contact.ts asks, for a rail: an edge nothing solid explains) */
  const contactBlocked = (bx: number, bz: number) => blocked(bx, bz, pos.y);

  /** How far the camera can sit from the pivot along `dir` before something's in the way. */
  function cameraRoom(from: THREE.Vector3, dir: THREE.Vector3, want: number, min = 0.35, skipUnder = 0.5, pad = 0.18) {
    let t = want;
    // (down below ground, underground.ts: the walls, floor and roof of Lot 9's tunnel, the Circus's subways and its plaza)
    const sealed = inSealed(pos.x, pos.z, pos.y);
    const under = !sealed && from.y < 0.6 && UNDER.inZone(from.x, from.z);
    if (under) t = UNDER.room(from.x, from.y, from.z, dir.x, dir.y, dir.z, t);
    // (in the house: its floors are under the street's in the basement and on the den's steps)
    const indoors = sealed || inHouse(pos.x, pos.z, pos.y);
    // Ground (and kerb) below
    if (dir.y < 0 && !under) {
      const g = groundAt(from.x, from.z, from.y);
      const floor = (indoors ? g : Math.max(g, 0.035)) + 0.22;
      t = Math.min(t, (from.y - floor) / -dir.y);
    }
    // (and Crestmont's hills along the way, terrain.ts: a slope rising behind him; and the rolls outside the town,
    // rolls.ts: neither down in the tunnel, whose own room is the ground's there, nor from down in the river's channel
    // (the boat's chase camera, below street level over the water, river.ts WATER_Y): both read anything under street
    // level as under the ground, and neither reaches the river)
    const wet = from.y < 0.3 && inChannel(from.x, from.z);
    // (nor in the house: down in its basement and on the den's steps his head is under the ground's level, and read as
    // in a hill the camera squashed into it; the house's own boxes are its room, homeCamera())
    if (!under && !wet && !indoors) {
      t = hillsAlong(from, dir, t);
      t = rollsAlong(from, dir, t);
    }
    // Only the boxes under the camera's line can be in its way (padded as the test below pads them)
    // (and Liberty Bridge's towers over their arches and its walkways' roofs, which you walk under: a bottom, b[5])
    // (the house's ceilings, floors and walls are never skipped as low: its basement's walls and the den's steps are
    // under the slab, and skipped the camera looked through them)
    // (and up a tower of the Emporium complex, the glass and the ceiling of the floor you're on: complexinside.ts)
    const cxBoxes = cxCameraAt(pos.x, pos.z, pos.y);
    const house = (sealed ? sealedCamera() : cxBoxes.length ? [...homeCamera(pos.y), ...cxBoxes] : homeCamera(pos.y, onSteps(pos.x, pos.z, pos.y))) as number[][];
    for (const b of [...CAMERA_GRID.alongRay(from, dir, t, 0.18, nearBoxes), ...d.placedSolids(), ...LIBERTY_CAMERA, ...DECK_CAMERA, ...MALL_CAMERA, ...LINK_CAMERA, ...COURT_CAMERA, ...WORKSHOP_CAMERA, ...(Math.hypot(pos.x - PUB_MID[0], pos.z - PUB_MID[1]) < 16 ? PUB_CAMERA : []), ...house] as number[][]) {
      if (b[4] < skipUnder && !house.includes(b)) continue;
      const lo = [b[0] - pad, b[5] ?? 0, b[1] - pad];
      const hi = [b[2] + pad, b[4] + 0.15, b[3] + pad];
      const o = [from.x, from.y, from.z];
      const v = [dir.x, dir.y, dir.z];
      let t0 = 0;
      let t1 = t;
      let hit = true;
      for (let k = 0; k < 3 && hit; k++) {
        if (Math.abs(v[k]) < 1e-6) {
          if (o[k] < lo[k] || o[k] > hi[k]) hit = false;
          continue;
        }
        let a = (lo[k] - o[k]) / v[k];
        let c = (hi[k] - o[k]) / v[k];
        if (a > c) [a, c] = [c, a];
        t0 = Math.max(t0, a);
        t1 = Math.min(t1, c);
        if (t0 > t1) hit = false;
      }
      if (hit && t0 > 0.01) t = Math.min(t, t0);
    }
    return Math.max(min, t - Math.min(0.15, pad));
  }

  /** Distance along a ray to the first building or the ground (for shots). */
  const rayWorld = (from: THREE.Vector3, dir: THREE.Vector3, max: number) => rayBoxes(from, dir, max, d.placedSolids());

  // Target practice (combat.ts) is a chunk of its own, fetched once the first frame is drawn (combat-lazy.ts stands in)
  const combat = createCombatLazy(
    {
      scene: d.scene,
      camera,
      root,
      tick: d.tick,
      ground: SLAB,
      rayWorld,
      sfx: d.sfx,
      game: d.game,
      // Each takedown counts for the city's game (XP, missions)
      onTakedown(kind, hand) {
        takedown(d.game.save(), kind, hand);
        d.game.commit();
      },
    },
    (go) => requestAnimationFrame(() => setTimeout(go, 0))
  );
  /**
   * A menu opened, a race or a fight begun, a vehicle taken: walking's keys let go, Degen stood still,
   * the trigger and the sight down, and (`free`) the mouse freed
   */
  function still(free = true) {
    keys.clear();
    jumpHeld = false;
    vel.set(0, 0);
    setAim(false);
    combat.trigger(false);
    combat.trigger(false, true);
    if (free && document.pointerLockElement === canvas) document.exitPointerLock();
  }
  // The Armoury's store and workbench at its counter: frees the mouse and pauses walking while it's open
  const shop = lazyMenu<GunShop>(['show', 'take'], async () => (await import('./gunshop')).createGunShop(root, {
    lifetime: () => combat.lifetime,
    weapon: () => combat.weapon,
    geared: () => combat.geared,
    equip: (id) => combat.equip(id),
    may: (id) => combat.canTake(id),
    loadoutChanged: () => combat.setLoadout(),
    game: d.game,
    setMods: (id) => combat.setMods(id),
    onOpen() {
      still();
    },
    onClose: () => {
      moments.release();
      canvas.focus({ preventScroll: true });
    },
  }), 'the gun store');
  combat.onLifetime(() => shop.refresh());
  // The inventory's hotbar and the Bag tab (inventory-ui.ts, a chunk of its own fetched when walking starts): fists,
  // his loadout, the thing in his hand, his snacks. A key pressed before it's in waits for it.
  let hotbar: Hotbar | null = null;
  const loadHotbar = lazy(
    () =>
    import('./inventory-ui')
      .then(({ createHotbar }) => {
        hotbar = createHotbar(root, {
          game: d.game,
          combat,
          touched: d.touched,
          // The inventory (Tab): the mouse freed for dragging, Degen stood still, as at a counter
          opened() {
            still();
          },
          closed: () => canvas.focus({ preventScroll: true }),
          // (Phase 5: what can be used here; the energy drink on foot, the nitro at your own car's or bike's wheel)
          here: () => ({
            onFoot: !drive.active && !fly.active && !karts.active && !boat?.active && !fighting() && !ride,
            car: drive.active && (drive.vehicle?.kind === 'car' || drive.vehicle?.kind === 'bike'),
            atStall: !drive.active && Math.hypot(pos.x - STALL_SPOT.x, pos.z - STALL_SPOT.z) < 1.6,
          }),
          boosts,
          now: boostNow,
        });
      }),
    'your bag'
  );
  /** The consumables' boosts on him (boosts.ts, the inventory plan's Phase 5): the energy drink and the nitro, on this clock */
  const boosts = createBoosts();
  const boostNow = () => performance.now() / 1000;
  /** How many nitro cans, in the speed readout's Nitro button */
  const nitroN = root.querySelector<HTMLElement>('[data-drive-nitro-n]');
  /** N in your car (X on a gamepad, the touch Nitro button): a nitro can from the bag */
  const useNitro = () => void (hotbar ? hotbar.use('nitro') : loadHotbar().then(() => hotbar?.use('nitro')));
  /** Pick a hotbar slot (0-6), or step through the fists and the guns */
  const pickSlot = (n: number) => (hotbar ? hotbar.pick(n) : void loadHotbar().then(() => hotbar?.pick(n)));
  /** Open or close the inventory (Tab, the Bag button, View on a gamepad) */
  const toggleInv = () => (hotbar ? hotbar.toggle() : void loadHotbar().then(() => hotbar?.toggle()));
  const stepSlot = (dir: 1 | -1) => (hotbar ? hotbar.step(dir) : void loadHotbar().then(() => hotbar?.step(dir)));
  // Fists on the street (brawl.ts, docs/inventory-plan.md Phase 2, a chunk of its own fetched when walking starts):
  // empty hands are his fists. The right mouse button held lifts the guard (the owner's call, 2026-11), and with it up
  // a click punches, G kicks and Space standing dodges; on a gamepad LB held, then X, Y and A; on touch the Guard (the
  // Block button, toggled) with Punch and Kick showing while it's up, in Fire's, Aim's and Reload's places
  let fists: StreetFists | null = null;
  let partners: Partners | null = null;
  /** The partner a street spar is with (they're hidden while the fight draws its own) */
  let sparWith: PartnerId | null = null;
  let fistsMod: typeof import('./brawl') | null = null;
  /** His own fists in first person (fistsview.ts, the polish plan's Phase 8), and a kick's bob of the view still to settle */
  let fistsView: import('./brawl').FistsView | null = null;
  let kickBob = 0;
  /**
   * The punch's feel in first person (the owner's call, 2026-11: subtle): a landed punch holds the fight a few frames
   * (`hitStop`, seconds left) with a small kick of the view forward (`hitKick`), and the view turns and leans a touch
   * with each punch (fparm.ts PUNCH_FEEL); the arms dip on a landing (`landDip`, this frame's)
   */
  let hitStop = 0;
  let hitKick = 0;
  let landDip = 0;
  const loadFists = lazy(
    () =>
    import('./brawl')
      .then((m) => {
        fistsMod = m;
        fists = m.createStreetFists(d.game.save().fight.style);
        fistsView = m.createFistsView(d.scene, d.low);
        fistsView.setOutfit(outfit);
        fpStep = m.createFpStep(root);
        // The sparring partners waiting on the street (Phase 3): drawn near him, solid where they stand
        partners = m.createPartners(d.scene, d.low, (x, z) => groundAt(x, z));
        // (solid where they stand: into the grids now, not the city's SOLIDS, whose lawn walks were routed at the load)
        addSolids(m.PARTNER_SOLIDS);
      }),
    'the fists'
  );
  /**
   * The guard's and the whole-body moves' share of his pose; the right mouse button in the ring (the block); on the
   * street the right mouse button and LB held (or toggled on) lift the guard (the owner's call, 2026-11); the last
   * "out of breath"
   */
  let guardAmt = 0;
  let wholeAmt = 0;
  let mouseBlock = false;
  let mouseGuard = false;
  let padGuard = false;
  /** The guard on toggle on a gamepad: LB turned it on */
  let padGuardOn = false;
  const blockBtnEl = root.querySelector<HTMLButtonElement>('[data-fight-block]');
  let tiredAt = -1e9;
  let fistsShown = false;
  /** His hands are empty and he's on his feet with nothing else on: the fists are his */
  const fistsReady = () => !play && !cabinetView && !!fists && !!hotbar?.handsEmpty && !hotbar.open && !carrying && !drive.active && !fly.active && !karts.active && !boat?.active && !fighting() && !ride && !shop.open && !garageUI.open && !hangarUI.open && !kartUI.open && !fightUI.open;

  /* ---------- The control card (docs/views-plan.md Phase 4): the mode's keys for the input in use ---------- */
  const cardEl = root.querySelector<HTMLElement>('[data-ctrlcard]');
  const cardMod = lazy(() => import('./ctrlcard'), 'the controls card');
  /** The mode it shows (null: hidden), the seconds left when it came up by itself (0: it stays), the mode last seen */
  let cardMode: ModeId | null = null;
  let cardLeft = 0;
  let lastMode: ModeId | null = null;
  let inputKind: CardInput = matchMedia('(hover: none) and (pointer: coarse)').matches ? 'touch' : 'keys';
  /** How long it stays up the first time in a mode */
  const CARD_AUTO = 9;
  function modeNow(): ModeId {
    if (ride) return 'ride';
    if (fighting()) return 'ring';
    if (karts.active) return 'kart';
    if (golf?.active) return 'golf';
    if (boating()) return 'boat';
    if (fly.active) return 'plane';
    if (drive.active) return drive.vehicle?.kind === 'bike' ? 'bike' : 'car';
    if (play) return 'tag';
    if (combat.armed) return 'armed';
    // (by what's in his hands, not whether the fists' chunk is in yet: empty hands are the fists)
    return carrying || (hotbar && !hotbar.handsEmpty) ? 'foot' : 'fists';
  }
  function paintCard() {
    const m = cardMode;
    if (!cardEl || !m) return;
    void cardMod().then((c) => {
      if (cardMode !== m) return;
      c.paint(cardEl, m, inputKind);
      cardEl.hidden = false;
    });
  }
  function showCard(m: ModeId, auto: boolean) {
    cardMode = m;
    cardLeft = auto ? CARD_AUTO : 0;
    paintCard();
  }
  function hideCard() {
    const was = !!cardMode;
    cardMode = null;
    cardLeft = 0;
    if (cardEl) cardEl.hidden = true;
    return was;
  }
  /** `/`, the d-pad's down: show it for where you are, or close it */
  const askCard = () => void (cardMode ? hideCard() : showCard(modeNow(), false));
  function setInput(k: CardInput) {
    if (k === inputKind) return;
    inputKind = k;
    if (cardMode) paintCard();
  }
  /** A toast is up (the first-run pile-up, docs/polish-plan.md Phase 3: the card waits for it) */
  const toasts = Array.from(root.querySelectorAll<HTMLElement>('.city-toast'));
  const toastUp = () => toasts.some((t) => t.classList.contains('is-on'));
  /** Each frame: a mode met for the first time brings its card up for a while; asked for, it follows the mode. Never
   * over a game: an arcade cabinet, a table, the oche or the lanes (opening one puts the gun away, a mode met for the
   * first time; walk mode's keys aren't the game's), the mode seen again once it's closed */
  function cardFrame(dt: number) {
    if (cabinetView) {
      if (cardMode) hideCard();
      return;
    }
    if (d.hub?.open || hotbar?.open || shop.open || garageUI.open || hangarUI.open || kartUI.open || fightUI.open || moments.active) return;
    if (!cardMode && toastUp()) return;
    // (nor in a sealed room, sealed.ts: nothing's to be learnt over the furniture. One up as he goes in is met again outside)
    if ((!cardMode || cardLeft > 0) && inSealed(pos.x, pos.z, pos.y)) {
      if (cardMode) {
        settings.seen = settings.seen.filter((id) => id !== cardMode);
        lastMode = null;
        hideCard();
      }
      return;
    }
    const m = modeNow();
    if (m !== lastMode) {
      lastMode = m;
      if (cardMode && !cardLeft) showCard(m, false);
      else if (!settings.seen.includes(m)) {
        settings.seen.push(m);
        saveSettings();
        showCard(m, true);
      } else hideCard();
    }
    // (on touch it's over the road: gone soon after you pull away)
    if (cardLeft > 0 && (cardLeft -= inputKind === 'touch' && drive.state?.speed ? dt * 4 : dt) <= 0) hideCard();
  }
  cardEl?.querySelector('[data-ctrlcard-close]')?.addEventListener('click', hideCard);
  root.querySelector('[data-ctrlcard-open]')?.addEventListener('click', () => {
    d.hub?.close();
    if (active) showCard(modeNow(), false);
  });
  window.addEventListener('pointerdown', (e) => active && setInput(e.pointerType === 'touch' ? 'touch' : 'keys'), true);
  // The garage menu: like the store it frees the mouse and pauses walking; the camera goes to the
  // turntable (from over the shoulder, so the first-person hands stay out of the shot)
  let fpBeforeGarage = false;
  /** Which garage's door the Garage prompt is at: the city's office, or Degen's own at home (home.ts) */
  let garageAt: 'home' | 'city' | 'workshop' = 'city';
  /** The tab its menu opens on: the model, or its kit from the workshop's door at home */
  let garageTab: 'model' | 'kit' = 'model';
  const garageUI = lazyMenu<GarageUI>(['show'], async () => (await import('./garage-ui')).createGarageUI(root, {
    preview: (c) => d.garage.show(c),
    // Kept: if your car is out on the streets, it comes home
    keep(c) {
      drive.recall();
      d.garage.show(c);
    },
    cancel(saved) {
      if (drive.away) d.garage.clear();
      else d.garage.show(saved);
    },
    away: () => drive.away,
    // Your motorbike on its stand, as the car on the turntable (vehicle plan Phase 7)
    previewBike: (b) => d.garage.showBike(b),
    keepBike(b) {
      drive.recallBike();
      d.garage.showBike(b);
    },
    cancelBike(saved) {
      if (drive.bikeAway) d.garage.clearBike();
      else d.garage.showBike(saved);
    },
    bikeAway: () => drive.bikeAway,
    game: d.game,
    focus: (f) => d.garage.focus(f),
    onOpen() {
      still();
      fpBeforeGarage = firstPerson;
      if (firstPerson) setFirstPerson(false);
      // (at the city garage the car and the bike come to its turntable and stand, a showroom, while the menu is open;
      // at home they're looked at where they live: garage.ts)
      d.garage.at(garageAt);
      d.garage.spin(true);
    },
    onClose() {
      d.garage.spin(false);
      d.garage.at('home');
      if (fpBeforeGarage) setFirstPerson(true);
      canvas.focus({ preventScroll: true });
    },
  }), 'the garage');
  // The car and the aircraft are chunks of their own (docs/header-plan.md, the boot's trim), fetched once the first frame
  // is drawn, as target practice is; until they're in, a front answers "not driving, nothing near" (lazyfront.ts)
  const afterFirstFrame = (go: () => void) => requestAnimationFrame(() => setTimeout(go, 0));
  // Your car: get in where it is, drive, get out anywhere
  const driveDeps: Parameters<typeof createDrive>[0] = {
    scene: d.scene,
    camera,
    root,
    garage: d.garage,
    // (a premium car saved in the browser only counts while the save owns it)
    myCar: () => {
      const c = loadCar();
      return ownsCar(d.game.save(), c.model) ? c : { ...DEFAULT_CAR };
    },
    stats: (model) => carStatsOf(d.game.save(), model),
    // Your motorbike (vehicle plan Phase 7), as your car: only one the save owns
    myBike: () => {
      const b = loadBike();
      return ownsCar(d.game.save(), b.model) ? b : { ...DEFAULT_BIKE };
    },
    // Your kart, out of the pits and back (kart.ts keeps the show kart); its handling with its mods
    kart: {
      home: () => karts.home(),
      takeOut: () => karts.takeOut(),
      bringBack: () => karts.bringBack(),
      stats: (model) => {
        const k = kartStatsOf(d.game.save(), model);
        return { speed: k.speed, accel: k.accel, grip: k.handling };
      },
    },
    outfit: () => outfit,
    // (Riverside Raceway's road, hill and tunnel floor are the city's ground, groundheight.ts's `riverside` layer: no track of its own)
    track: () => null,
    // The boxes within `reach` of where the car is (the collision grid's answer, then placed buildings)
    solids: (x, z, reach) => {
      const near = CAR_GRID.near(x, z, reach);
      return d.placedSolids().length ? [...near, ...d.placedSolids()] : near;
    },
    groundAt,
    cameraRoom,
    free: (x, z) => !blocked(x, z),
    sfx: d.sfx,
    engine: d.engine,
    tyres: d.tyres,
    bounds: [BOUNDS[0], BOUNDS[1], BOUNDS[2], BOUNDS[3], 0],
    reduced: d.reduced,
  };
  const drive = lazyFront<ReturnType<typeof createDrive>>(
    () => import('./drive').then((m) => m.createDrive(driveDeps)),
    'your car',
    {
      active: false,
      state: null,
      carState: null,
      height: 0,
      inCar: false,
      away: false,
      kartAway: false,
      bikeAway: false,
      vehicle: null,
      left: [],
      frozen: false,
      get model() {
        return driveDeps.myCar().model;
      },
      nearCar: () => Infinity,
      nearLabel: () => 'Get in',
    },
    afterFirstFrame
  );

  // Your aircraft: get in at the hangar (or wherever you landed it), fly, land and get out
  const flyDeps: Parameters<typeof createFly>[0] = {
    scene: d.scene,
    camera,
    root,
    myPlane: loadPlane,
    solids: (x, z, reach) => {
      const near = CAR_GRID.near(x, z, reach);
      return d.placedSolids().length ? [...near, ...d.placedSolids()] : near;
    },
    groundAt,
    cameraRoom,
    free: (x, z) => !blocked(x, z),
    traffic: d.airTraffic,
    sfx: d.sfx,
    aero: d.aero,
    bounds: [BOUNDS[0], BOUNDS[1], BOUNDS[2], BOUNDS[3], 0],
  };
  const fly = lazyFront<ReturnType<typeof createFly>>(
    () => import('./fly').then((m) => m.createFly(flyDeps)),
    'your aircraft',
    {
      active: false,
      // (on the ground at the hangar, where an aircraft not flown yet stands: the world map's marker, never drawn while home)
      // (the base's two stand in its hangar)
      state: (() => {
        const h = HANGAR_OF[loadPlane().model] === 'base' ? BASE_HANGAR_SPOT : HANGAR_SPOT;
        return { x: h.x, y: 0, z: h.z, yaw: h.yaw, ground: true, gear: true };
      })() as unknown as ReturnType<typeof createFly>['state'],
      away: false,
      canLeave: false,
      name: 'aircraft',
      label: 'Fly the aircraft',
      near: () => Infinity,
    },
    afterFirstFrame
  );
  /** Which hangar's door you're at (the airport's or Northgate Air Base's): its menu, its camera */
  let hangarAt: HangarId = 'airport';
  // The hangar menu: like the garage's, it frees the mouse and pauses walking while the camera looks into the hangar
  let fpBeforeHangar = false;
  const hangarUI = lazyMenu<HangarUI>(['show'], async () => (await import('./hangar-ui')).createHangarUI(root, {
    // (through the aircraft's own chunk: a change made before it was in isn't lost)
    preview: (p) => void fly.loaded().then((f) => f.preview(p)),
    keep: (p) => void fly.loaded().then((f) => f.recall(p)),
    cancel: (saved) => void fly.loaded().then((f) => f.cancel(saved)),
    away: () => fly.away,
    onOpen() {
      still();
      fpBeforeHangar = firstPerson;
      if (firstPerson) setFirstPerson(false);
    },
    onClose() {
      if (fpBeforeHangar) setFirstPerson(true);
      canvas.focus({ preventScroll: true });
    },
  }), 'the hangar');
  /** Flying input from the gamepad */
  const padFly = { turn: 0, stick: 0, lever: 0 };

  /** Driving input from the gamepad and the touch pedals */
  const padDrive = { steer: 0, throttle: 0, handbrake: false };
  const pedals = { gas: false, brake: false };
  const pedalBtns = [$('[data-drive-gas]'), $('[data-drive-brake]')];
  /** The screen for the floating stick's and the pedals' zones */
  function screen(): Screen {
    // (in the screen's own numbers, as the fingers' are: the city fills it)
    const r = root.getBoundingClientRect();
    const head = r.top + (parseFloat(root.style.getPropertyValue('--head-h')) || 56);
    return { w: r.right, h: r.bottom, head, stickLeft: !settings.touch.left };
  }
  /** At the wheel (your car, bike or kart, the boat, your aircraft, a kart race): the stick floats, the pedals reach */
  const atWheelNow = () => drive.active || fly.active || boating() || karts.active;
  /* ---------- The kart park: the hut's menu, the race on its track (kart-ui.ts, kart.ts) ---------- */

  /** What Degen wears (the kart's driver wears the same) */
  let outfit: Outfit = PLAYER;
  /**
   * The hut's menu and the race (kart-ui.ts, kart.ts) come in their own chunk (kartgame.ts), loaded when Degen comes
   * near the park or asks at the hut; until then they stand idle
   */
  const NO_KART_UI: KartUI = { open: false, show() {}, close: () => false, step() {}, stepTab() {}, take() {}, showHud() {}, setMap() {}, paintHud() {}, count() {}, pop() {}, showResult() {}, update() {} };
  const NO_KARTS: KartRace = { active: false, sim: null, start() {}, setGhosts() {}, update() {}, exit: () => ({ x: pos.x, z: pos.z, yaw }), preview() {}, idle() {}, home: () => null, takeOut: () => null, bringBack() {}, toggleView: () => 'near' };
  let kartUI: KartUI = NO_KART_UI;
  let karts: KartRace = NO_KARTS;
  /** The kart park's chunk was asked for (coming near it; a failed fetch is asked again at the hut) */
  let kartsAsked = false;
  const loadKarts = lazy(
    () =>
      import('./kartgame').then(({ createKartUI, createKartRace }) => {
        kartUI = makeKartUI(createKartUI);
        karts = makeKartRace(createKartRace);
      }),
    'the kart park'
  );
  /** Your hire boat (boat.ts, river plan step 4c): its own chunk, loaded the first time you take it */
  let boat: Boat | null = null;
  const boating = () => !!boat?.active;
  const loadBoat = lazy(
    () =>
      import('./boat').then(({ createBoat }) =>
        (boat = createBoat({ scene: d.scene, camera, root, outfit: () => outfit, cameraRoom, lanes: () => bodies.boats, sfx: (k, g) => d.sfx(k, g), engine: (r, v) => d.engine(r, v), reduced: d.reduced }))
      ),
    'the boat'
  );
  /** Near enough the park to fetch them (its land and a margin) */
  const nearKarts = (x: number, z: number) => x > KART2_LAND[0] - 80 && x < KART2_LAND[2] + 80 && z > KART2_LAND[1] - 80 && z < KART2_LAND[3] + 80;
  const makeKartUI = (createKartUI: typeof import('./kart-ui').createKartUI) => createKartUI(root, {
    game: d.game,
    start: (setup) => startKart(setup),
    // A series: the results card's Next race starts the cup's next course; Drop ends the series
    nextRace() {
      if (karts.active) leaveKart();
      const s = d.game.save();
      const sr = s.karts.series;
      const race = seriesNext(s);
      if (!sr || !race) return;
      startKart({ course: race.course, cup: sr.cup, cls: CUPS[sr.cup].cls, laps: race.laps, cond: race.cond });
    },
    quitSeries() {
      const s = d.game.save();
      if (!s.karts.series) return;
      abandonSeries(s);
      d.game.commit();
    },
    preview: (k) => karts.preview(k),
    onOpen() {
      clearPedals();
      kartBtns.drift = kartBtns.item = false;
      still();
    },
    onClose() {
      // The results card closed: out of the kart
      if (karts.active && karts.sim?.done) leaveKart();
      canvas.focus({ preventScroll: true });
    },
    quit: () => abandonKart(),
  });
  const makeKartRace = (createKartRace: typeof import('./kart').createKartRace) => createKartRace({
    scene: d.scene,
    camera,
    root,
    park: d.kartPark,
    ui: kartUI,
    game: d.game,
    outfit: () => outfit,
    sfx: d.sfx,
    engine: d.engine,
    conditions: d.raceConditions,
    reduced: d.reduced,
    low: d.low,
  });
  /* ---------- The Fight Club: the trainer's menu, the fight in its ring (fight-ui.ts, fight.ts) ---------- */

  // (the menu loads the first time the trainer opens it: not in the boot)
  const fightUI = lazyMenu<FightUI>(['show'], async () => (await import('./fight-ui')).createFightUI(root, {
    game: d.game,
    start: (setup) => startFight(setup),
    snack: () => void fight?.snack(),
    onOpen() {
      clearPedals();
      fightBtns.block = false;
      still();
      void loadFight();
    },
    onClose() {
      moments.release();
      // The bout card closed: out of the ring
      if (fighting() && (fightDone || fightOver())) leaveFight();
      canvas.focus({ preventScroll: true });
    },
    quit: () => quitFight(),
  }), 'the trainer');
  /** The fight itself (fight.ts and the figures' clips) comes in its own chunk, when the trainer's menu first opens */
  let fight: Fight | null = null;
  const loadFight = lazy(
    () =>
    import('./fight').then(({ createFight }) => {
      fight = createFight({
        scene: d.scene,
        camera,
        root,
        club: d.fightClub,
        ui: fightUI,
        game: d.game,
        groundAt: (x, z) => groundAt(x, z, pos.y),
        outfit: () => outfit,
        sfx: d.sfx,
        reduced: d.reduced,
        low: d.low,
        motion: () => (anim && mocapData && onFoot ? { anim, data: mocapData, onFoot } : null),
      });
      return fight;
    }),
    'the fight'
  );
  const fighting = () => !!fight?.active;
  /** The card is up (the fight's over): closing it leaves the ring */
  let fightDone = false;
  const fightOver = () => !!fight?.sim?.over;
  /** The buttons while fighting: Block held (the ring) or the Guard (the street), Punch / Kick / Dodge pressed (edges) */
  const fightBtns = { punch: false, kick: false, block: false, dodge: false, guard: false };
  const padFight = { x: 0, y: 0, block: false };
  let fightUIReady = false;
  /** What of him showed as a cut scene took the picture (`stage()`) */
  let staged: { g: boolean; ring: boolean } | null = null;
  function startFight(setup: FightStart, shown = false) {
    if (fighting()) return;
    // (the first bout's scene, docs/film-plan.md Phase 9; the menu away first)
    const scene = !shown && setup.kind === 'bout' ? d.cutScene?.(setup.bot) : null;
    if (scene) {
      fightUI.close();
      // (the fight itself loading behind it: straight in after)
      void Promise.all([loadFight(), fightUI.loaded()]).catch(() => {});
      void scene.then(() => startFight(setup, true));
      return;
    }
    // (still loading, the fight and its HUD: it starts as soon as they're here)
    if (!fight || !fightUIReady) {
      void Promise.all([loadFight(), fightUI.loaded()]).then(() => {
        fightUIReady = true;
        startFight(setup, true);
      });
      return;
    }
    fightUI.close();
    if (drive.active) getOut();
    if (combat.armed) combat.toggleHolster();
    // (the fists' guard down: the fight has its own; walk mode's frame doesn't run while it's on)
    fists?.brawl.cancel();
    fistsShown = false;
    guardAmt = wholeAmt = 0;
    letGoGuard();
    mouseBlock = false;
    root.classList.remove('is-fists', 'is-guard');
    labelBlockBtn(true);
    fightBtns.punch = fightBtns.kick = fightBtns.block = fightBtns.dodge = false;
    still();
    hero.g.visible = hero.ring.visible = false;
    near = null;
    prompt.hidden = true;
    fightDone = false;
    fightQuit.reset();
    sparWith = setup.kind === 'street' ? setup.partner : null;
    fight.start(setup);
    canvas.focus({ preventScroll: true });
    d.touched();
  }
  /** Out of the ring: Degen stands up outside the ropes */
  function leaveFight() {
    if (!fight?.active) return;
    const out = fight.exit();
    fightDone = false;
    sparWith = null;
    pos.set(out.x, groundAt(out.x, out.z), out.z);
    vel.set(0, 0);
    vy = 0;
    yaw = out.yaw;
    face = yaw + Math.PI;
    pitch = firstPerson ? -0.05 : 0.35;
    pivot.set(0, 0, 0);
    camDist = zoom;
    camera.fov = fov = baseFov;
    camera.updateProjectionMatrix();
    hero.g.visible = !firstPerson;
    hero.ring.visible = !firstPerson;
    keys.clear();
    clearPedals();
    fightBtns.punch = fightBtns.kick = fightBtns.block = fightBtns.dodge = false;
    near = null;
    d.touched();
  }
  /** Quit a fight (a bout is forfeited): the card comes up; true if there was one */
  /**
   * The race's and the fight's Quit ask once (docs/polish-plan.md Phase 3, the owner's call): the first press, from
   * the HUD's button, Esc or Start, arms it and the button reads "Press again" for a moment; the second quits.
   */
  const QUIT_ARM = 2.5;
  function twoPress(sel: string) {
    const btn = root.querySelector<HTMLButtonElement>(sel);
    const label = btn?.textContent ?? 'Quit';
    let until = 0;
    let timer = 0;
    const reset = () => {
      until = 0;
      clearTimeout(timer);
      if (btn) btn.textContent = label;
    };
    return {
      /** True on the second press within the moment; the first arms it */
      ask() {
        if (performance.now() < until) {
          reset();
          return true;
        }
        reset();
        until = performance.now() + QUIT_ARM * 1000;
        if (btn) btn.textContent = 'Press again';
        timer = window.setTimeout(reset, QUIT_ARM * 1000);
        return false;
      },
      reset,
    };
  }
  const kartQuit = twoPress('[data-kart-quit]');
  const fightQuit = twoPress('[data-fight-quit]');
  function quitFight() {
    if (!fight?.active) return false;
    if (!fightDone) {
      if (!fightQuit.ask()) return true;
      fightDone = true;
      fight.quit();
    }
    return true;
  }

  /** The touch Drift button, held */
  const kartBtns = { drift: false, item: false };
  const padKart = { steer: 0, throttle: 0, drift: false, item: false };
  function startKart(setup: RaceStart) {
    if (karts.active) return;
    kartQuit.reset();
    kartUI.close();
    if (drive.active) getOut();
    drive.recallKart();
    if (combat.armed) combat.toggleHolster();
    kartBtns.drift = kartBtns.item = false;
    still();
    hero.g.visible = hero.ring.visible = false;
    near = null;
    prompt.hidden = true;
    karts.start(setup);
    canvas.focus({ preventScroll: true });
    d.touched();
  }
  /** Out of the kart: Degen stands up by the hut */
  function leaveKart() {
    if (!karts.active) return;
    const out = karts.exit();
    pos.set(out.x, groundAt(out.x, out.z), out.z);
    vel.set(0, 0);
    vy = 0;
    yaw = out.yaw;
    face = yaw + Math.PI;
    pitch = firstPerson ? -0.05 : 0.35;
    pivot.set(0, 0, 0);
    camDist = zoom;
    camera.fov = fov = baseFov;
    camera.updateProjectionMatrix();
    hero.g.visible = !firstPerson;
    hero.ring.visible = !firstPerson;
    keys.clear();
    clearPedals();
    kartBtns.drift = kartBtns.item = false;
    near = null;
    d.touched();
  }
  /** Abandon a race (no prize); true if there was one */
  function abandonKart() {
    if (!karts.active) return false;
    const done = !!karts.sim?.done;
    // (a race still on asks once: the HUD's Quit reads "Press again")
    if (!done && !kartUI.open && !kartQuit.ask()) return true;
    kartQuit.reset();
    kartUI.close();
    leaveKart();
    if (!done) d.game.toast('Race abandoned · no prize', 3500);
    return true;
  }

  /** Tiles driven since the last time they were counted (counted every ten, not every frame) */
  let driven = 0;
  function getIn() {
    if (combat.armed) combat.toggleHolster();
    // (in by your car's passenger door, the moment's: he slides over to the wheel)
    if (!drive.enter(pos.x, pos.z, moments.mark?.kind === 'board' ? (moments.mark.side ?? 0) : 0)) return;
    boarded();
  }
  function getOut() {
    // (not up on the raised highway or its ramps: nowhere to stand there, viaground.ts)
    if (drive.height > 1 && viaductSurface(pos.x, pos.z, -1) !== null) return d.game.toast('Leave the highway first', 2500);
    const out = drive.exit();
    if (!out) return;
    standAt(out);
    // (your car: from its real seat, the hips at its hip point; under reduced motion just out, the quick version)
    if (out.seat !== undefined && d.reduced) return;
    alight(out.kind, out.from, out, out.seat !== undefined ? out.seat - 0.03 * SCALE : MOMENT[out.kind].seat);
  }
  /** Into your aircraft (the gun is holstered) */
  function board() {
    if (drive.active || karts.active) return;
    if (combat.armed) combat.toggleHolster();
    if (!fly.enter()) return;
    boarded();
  }
  /** Out of it: only on the ground and stopped */
  function leavePlane() {
    const out = fly.exit();
    if (!out) {
      d.game.toast('Land and stop first', 2500);
      return;
    }
    standAt(out);
    alight('plane', out.from, out, MOMENT.plane.sill);
  }
  /** Down the ladder into the hire boat (the gun is holstered) */
  function takeBoat() {
    if (drive.active || karts.active || fly.active || ride) return;
    void loadBoat()
      .then((b) => {
        if (!active || drive.active || fly.active || karts.active || ride || fighting()) return;
        if (combat.armed) combat.toggleHolster();
        if (!b.enter()) return;
        boarded();
      })
      .catch(() => d.game.toast('Boat hire closed · try again', 2500));
  }
  /** Out of it: only alongside a landing (or at its mooring), stopped */
  function leaveBoat() {
    const out = boat?.exit();
    if (!out) {
      d.game.toast('Stop at a landing first', 2500);
      return;
    }
    standAt(out);
    alight('boat', out.from, out, MOMENT.boat.deck);
  }
  /** Degen steps out of a vehicle, looking the way it faces */
  function standAt(out: { x: number; z: number; yaw: number }) {
    pos.set(out.x, groundAt(out.x, out.z), out.z);
    vel.set(0, 0);
    vy = 0;
    // Looking the way the car was facing
    const carYaw = out.yaw - Math.PI / 2;
    yaw = Math.atan2(-Math.cos(carYaw), Math.sin(carYaw));
    face = yaw + Math.PI;
    pitch = firstPerson ? -0.05 : 0.35;
    pivot.set(0, 0, 0);
    camDist = zoom;
    keys.clear();
    clearPedals();
    near = null;
    d.touched();
  }
  /** How far the camera has swung over to the showroom (0..1), and which (the garage's turntable or the hangar) */
  let showroom = 0;
  let showFrom: 'garage' | 'hangar' | 'cabinet' = 'garage';
  /** An arcade cabinet's screen the camera eases onto while its game's open (arcade-ui.ts, `frameAt()`) */
  let cabinetView: { eye: THREE.Vector3; at: THREE.Vector3; hero: boolean; cue: CueStance | null; table: TableRect | null; dart: DartStance | null; bowl: BowlStance | null } | null = null;
  /** Where he stands for a pool shot (cuestance.ts): in with the first game of it, not the boot's */
  let cueMod: typeof import('./cuestance') | null = null;
  const loadCue = lazy(() => import('./cuestance').then((m) => (cueMod = m)), 'the cue');
  /** His arms down a pool shot in first person (cuehands.ts, docs/table-fp-plan.md), loaded the first time */
  let cueHands: import('./cuehands').CueHands | null = null;
  const loadCueHands = lazy(
    () =>
      import('./cuehands').then((m) => {
        cueHands = m.createCueHands(d.scene, d.low);
        cueHands.setOutfit(outfit);
      }),
    'the cue'
  );
  /** His arm at the oche in first person (darthands.ts, docs/table-fp-plan.md Phase 3), loaded the first time */
  let dartHands: import('./darthands').DartHands | null = null;
  const loadDartHands = lazy(
    () =>
      import('./darthands').then((m) => {
        dartHands = m.createDartHands(d.scene, d.low);
        dartHands.setOutfit(outfit);
      }),
    'the dart'
  );
  /** His arm on the lanes' approach in first person (bowlhands.ts, docs/table-fp-plan.md Phase 4), loaded the first time */
  let bowlHands: import('./bowlhands').BowlHands | null = null;
  const loadBowlHands = lazy(
    () =>
      import('./bowlhands').then((m) => {
        bowlHands = m.createBowlHands(d.scene, d.low);
        bowlHands.setOutfit(outfit);
      }),
    'the ball'
  );
  const showEye = new THREE.Vector3();
  const shownEye = new THREE.Vector3();
  const shownAt = new THREE.Vector3();
  let viewShifted = false;
  hero.torso.add(combat.gun);
  /** A game played on foot, when one's on (`play()`) */
  let play: FootPlay | null = null;
  /** The fire button as the touch controls and the pad press it: the game on foot's while it's on, else the gun's */
  const fire = {
    trigger: (on: boolean, touch?: boolean) => (play ? play.trigger(on, !!touch) : combat.trigger(on, touch)),
    reload: () => void (play ? undefined : combat.reload()),
    toggleHolster: () => void (play ? undefined : combat.toggleHolster()),
  };
  let aimAmt = 0;
  let armAmt = 0;
  let recoil = 0;
  /**
   * The recoil the view will give back once the string ends (gunfeel.ts `recover`): up (radians of pitch) and to
   * the side (of yaw). Pulling against it yourself (`look()`) uses it up, so the view never overshoots.
   */
  let owedPitch = 0;
  let owedYaw = 0;
  /** Seconds since the last shot's kick */
  let sinceKick = 1;

  /* ---------- Input ---------- */

  const look = (dx: number, dy: number, k: number) => {
    // On a ride: look round freely (views.ts RIDE_CAM; it stays where you leave it)
    if (ride) {
      rideLook(dx * k * settings.sens, dy * k * settings.sens * (settings.invert ? -1 : 1));
      d.touched();
      return;
    }
    if (boat?.active) {
      boat.look(dx * k * settings.sens, dy * k * settings.sens * (settings.invert ? -1 : 1));
      d.touched();
      return;
    }
    if (fly.active) {
      fly.look(dx * k * settings.sens, dy * k * settings.sens * (settings.invert ? -1 : 1));
      d.touched();
      return;
    }
    if (drive.active) {
      drive.look(dx * k * settings.sens, dy * k * settings.sens * (settings.invert ? -1 : 1));
      d.touched();
      return;
    }
    // (the view turned by hand: waking's swing round behind him lets go, `wakeYaw`; the swing off a squeezed seat
    // waits, `lookedAt`)
    wakeYaw = null;
    lookedAt = performance.now();
    // Finer control down the sight
    k *= 1 - combat.aimed * 0.4;
    const dyaw = -dx * k * settings.sens;
    yaw += dyaw;
    const limit = firstPerson ? 1.35 : 1.3;
    const low = firstPerson ? -1.35 : -0.55;
    const was = pitch;
    pitch = THREE.MathUtils.clamp(pitch + dy * k * settings.sens * (settings.invert ? -1 : 1), low, limit);
    // Pulling against the recoil uses up what the view would give back (down against the climb, across against the side)
    if (owedPitch > 0 && pitch > was) owedPitch = Math.max(0, owedPitch - (pitch - was));
    if (owedYaw * dyaw > 0) owedYaw = Math.abs(dyaw) >= Math.abs(owedYaw) ? 0 : owedYaw - dyaw;
    d.touched();
  };
  const tryJump = () => {
    d.touched();
    // (the guard up and standing, it's a dodge: moving, a jump as ever)
    if (fistsReady() && fists!.brawl.up && grounded && vel.length() < fistsMod!.BRAWL.still) {
      fightBtns.dodge = true;
      return;
    }
    jumpBuffer = 0.14;
  };
  /** C, B or the touch Crouch button: a slide when sprinting, else into or out of a crouch */
  const crouchPress = () => {
    d.touched();
    if (slide) return;
    const fast = grounded ? startSlide(ms) : null;
    if (fast) slide = fast;
    else crouched = !crouched;
  };
  function setFirstPerson(on: boolean) {
    firstPerson = on;
    root.classList.toggle('is-fp', on);
    if (!on && zoom < 1.5) zoom = homeZoom();
    // (the Settings tab's On foot row follows)
    acted();
    viewBtn.setAttribute('aria-pressed', String(on));
    viewBtn.setAttribute('aria-label', on ? 'Camera view: over the shoulder' : 'Camera view: first person');
    if (on) pitch = THREE.MathUtils.clamp(pitch, -1.35, 1.35);
    else pitch = Math.max(pitch, -0.55);
  }
  function setSprintLock(on: boolean) {
    sprintLock = on;
    runBtn.setAttribute('aria-pressed', String(on));
  }
  /** What's held or toggled on, let go (a hold or toggle setting changed) */
  function letGoHolds() {
    setSprintLock(false);
    if (aim) setAim(false);
    mouseR = false;
    setBlock(false);
    mouseBlock = false;
    letGoGuard();
  }
  /** The touch Block button's state (lit while it's on, as a toggle) */
  function setBlock(on: boolean) {
    fightBtns.block = on;
    blockBtnEl?.setAttribute('aria-pressed', String(on));
  }
  /** On the street the Block button is the Guard: its state, lit while it's up */
  function setGuard(on: boolean) {
    fightBtns.guard = on;
    blockBtnEl?.setAttribute('aria-pressed', String(on));
  }
  /** The guard let go on every input (hands no longer empty, a fight, a setting changed) */
  function letGoGuard() {
    mouseGuard = padGuard = padGuardOn = false;
    if (fightBtns.guard) setGuard(false);
  }
  /** The touch button's words: the ring's Block, or the street's Guard */
  function labelBlockBtn(ring: boolean) {
    if (!blockBtnEl) return;
    blockBtnEl.setAttribute('aria-label', ring ? 'Block (hold)' : 'Guard');
    const w = blockBtnEl.querySelector('.tc-word');
    if (w) w.textContent = ring ? 'Block' : 'Guard';
  }
  /** Crouch held (comfort.ts: crouch on hold): his key, button or touch button down */
  let crouchKey = false;
  let crouchPad = false;
  let crouchTouch = false;
  /** A press or let-go of crouch on `input`: on hold it crouches while held (a slide when sprinting, as ever) */
  function crouchInput(input: HoldInput, down: boolean) {
    if (hm('crouch', input) === 'toggle') {
      if (down) crouchPress();
      return;
    }
    if (input === 'keys') crouchKey = down;
    else if (input === 'pad') crouchPad = down;
    else crouchTouch = down;
    if (down && !crouched && !slide) crouchPress();
  }
  /** The camera at the wheel (V, the right stick pressed, the touch View button; views.ts): the next view, named in a toast */
  function nextCam() {
    let kind: ViewKind | RideKind | 'ring' | 'foot' | null = null;
    let view: ViewId | null = null;
    // (a ride, the ring and a kart race have theirs; on foot, over the shoulder or first person)
    if (ride) {
      RIDE_CAM.view = nextView(RIDE_CAM.view);
      [kind, view] = [ride.kind, RIDE_CAM.view];
    } else if (fighting()) [kind, view] = ['ring', fight!.toggleView()];
    else if (karts.active) [kind, view] = ['kart', karts.toggleView()];
    else if (boat?.active) [kind, view] = ['boat', boat.toggleView()];
    else if (fly.active) [kind, view] = ['plane', fly.toggleView()];
    else if (drive.active) {
      const r = drive.toggleView();
      if (r) [kind, view] = [r.kind, r.view];
    } else if (active) {
      setFirstPerson(!firstPerson);
      [kind, view] = ['foot', firstPerson ? 'first' : 'near'];
    }
    if (kind && view) d.game.toast(`Camera · ${viewName(kind, view)}`, 1200);
  }

  /** The keyboard (walkkeys.ts, docs/walk-plan.md Phase 2): what it reads and calls of walk mode */
  const keyHost: KeyHost = {
    nitro: useNitro,
    d,
    get active() {
      return active;
    },
    get hotbar() {
      return hotbar;
    },
    get kartUI() {
      return kartUI;
    },
    get ride() {
      return ride;
    },
    get fight() {
      return fight;
    },
    get boat() {
      return boat;
    },
    get karts() {
      return karts;
    },
    get golf() {
      return golf;
    },
    get near() {
      return near;
    },
    get sprintLock() {
      return sprintLock;
    },
    get jumpHeld() {
      return jumpHeld;
    },
    set jumpHeld(v) {
      jumpHeld = v;
    },
    get walkLock() {
      return walkLock;
    },
    set walkLock(v) {
      walkLock = v;
    },
    keys,
    shop,
    garageUI,
    hangarUI,
    fightUI,
    fly,
    drive,
    combat: fire,
    fightBtns,
    moments,
    fighting,
    emotesOpen: () => !!root.querySelector('[data-emotes][open]:not([data-hub-emotes] *)'),
    setInput,
    askCard,
    nextCam,
    hm,
    act,
    tryJump,
    crouchInput,
    fistsReady,
    setSprintLock,
    toggleInv,
    stepSlot,
    pickSlot,
  };
  const onKey = (e: KeyboardEvent, down: boolean) => onKeyOf(e, down, keyHost);
  // A click punches and the right button held blocks while fighting, as on the street (the mouse isn't captured in the ring)
  canvas.addEventListener('mousedown', (e) => {
    if (active && fighting()) {
      if (e.button === 0) fightBtns.punch = true;
      else if (e.button === 2) mouseBlock = press(hm('block', 'keys'), mouseBlock, true);
    }
  });
  // Switching away lets go of everything (keys, buttons, sticks, a look drag)
  window.addEventListener('blur', () => {
    keys.clear();
    padLean = 0;
    jumpHeld = false;
    mouseL = mouseR = mouseBlock = false;
    if (hm('guard', 'keys') === 'hold') mouseGuard = false;
    padGuard = false;
    crouchKey = crouchPad = crouchTouch = false;
    setAim(false);
    combat.trigger(false);
    combat.trigger(false, true);
    endJoy();
    clearPedals();
    drag = null;
  });

  // Mouse: click to capture it (pointer lock), then just move to look
  const locked = () => document.pointerLockElement === canvas;
  // Esc frees the mouse first; browsers may release the lock before the key event arrives
  let unlockedAt = -1e9;
  // Some pages can't capture the mouse (embedded frames, some browsers): then a click
  // fires straight away and dragging looks around
  let noLock = !('requestPointerLock' in canvas);
  document.addEventListener('pointerlockerror', () => (noLock = true));
  document.addEventListener('pointerlockchange', () => {
    root.classList.toggle('is-looking', locked());
    if (!locked()) {
      unlockedAt = performance.now();
      if (mouseL) fire.trigger(false);
      mouseL = false;
    }
  });
  document.addEventListener('mousemove', (e) => {
    if (active && locked()) look(e.movementX, e.movementY, 0.0024);
  });
  canvas.addEventListener('contextmenu', (e) => active && e.preventDefault());

  // Mouse buttons: mousedown / mouseup fire for every button, even a second one
  // pressed while another is held (pointerdown doesn't, so fire-while-aiming was
  // lost). Right aims; left fires once the mouse is captured, so the click that
  // captures it doesn't fire.
  let mouseL = false;
  let mouseR = false;
  // Taps send mouse events too (after the touch): only a real mouse fires and aims here
  let lastPointer = 'mouse';
  canvas.addEventListener('pointerdown', (e) => (lastPointer = e.pointerType), true);
  canvas.addEventListener('mousedown', (e) => {
    if (!active || lastPointer !== 'mouse' || fighting()) return;
    // (a game on foot: its fire on the left button, once the mouse is captured)
    if (play) {
      if (e.button === 0 && (locked() || noLock)) {
        mouseL = true;
        play.trigger(true, false);
      }
      d.touched();
      return;
    }
    // Empty hands: the right button held lifts the guard (the owner's call, 2026-11), and a click punches with it
    // up (once the mouse is captured; brawl-sim.ts throws nothing without the guard)
    if (fistsReady()) {
      if (e.button === 0 && (locked() || noLock)) fightBtns.punch = true;
      if (e.button === 2) mouseGuard = press(hm('guard', 'keys'), mouseGuard, true);
      d.touched();
      return;
    }
    // (aim on toggle: a right-click puts the sight up, the next takes it down)
    if (e.button === 2) {
      if (hm('aim', 'keys') === 'toggle') setAim(!aim);
      else aim = mouseR = true;
    }
    if (e.button === 0 && (locked() || noLock)) {
      mouseL = true;
      combat.trigger(true);
    }
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 2 && hm('block', 'keys') === 'hold') mouseBlock = false;
    if (e.button === 2 && hm('guard', 'keys') === 'hold') mouseGuard = false;
    if (e.button === 2 && mouseR) aim = mouseR = false;
    if (e.button === 0 && mouseL) {
      mouseL = false;
      fire.trigger(false);
    }
  });

  // Drag to look (touch, or a mouse before it's captured)
  let drag: { id: number; x: number; y: number; touch: boolean } | null = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (!active) return;
    // At the wheel, a touch on the city low on the stick's side is the stick, and one round the pedals a pedal
    if (e.pointerType !== 'mouse' && atWheelNow()) {
      const sc = screen();
      if (inSteerZone(e.clientX, e.clientY, sc) && startJoy(e, canvas, true)) return;
      if (inPedalZone(e.clientX, e.clientY, sc, rectOf(pedalBtns[0]), rectOf(pedalBtns[1]))) return pressPedal(e, canvas);
    }
    if (e.pointerType === 'mouse') {
      if (!locked() && !noLock) {
        const req = canvas.requestPointerLock?.() as unknown as Promise<void> | undefined;
        req?.catch?.(() => (noLock = true));
      }
      if (locked()) return;
    }
    if (!drag) drag = { id: e.pointerId, x: e.clientX, y: e.clientY, touch: e.pointerType !== 'mouse' };
  });
  window.addEventListener('pointermove', (e) => {
    if (!active || !drag || e.pointerId !== drag.id || locked()) return;
    look(e.clientX - drag.x, e.clientY - drag.y, drag.touch ? 0.0075 : 0.005);
    drag.x = e.clientX;
    drag.y = e.clientY;
  });
  // A cancelled touch (the browser took it over) must not leave the drag stuck
  for (const ev of ['pointerup', 'pointercancel'] as const)
    window.addEventListener(ev, (e) => {
      if (drag && e.pointerId === drag.id) drag = null;
    });
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!active || drive.active || fly.active) return;
      // Aiming, the wheel does nothing: a scroll down the scope swapped the gun away or dropped him out of first
      // person, his aiming arm in front of the lens (the owner's report, 2026-12-08)
      if (aimNow && combat.armed) {
        e.preventDefault();
        return;
      }
      // With the mouse captured the wheel steps the hotbar (as a shooter's does); free, it sets the camera's distance
      if (locked() && !boating() && !karts.active && !fighting()) {
        if (e.deltaY) hotbar?.wheel(Math.sign(e.deltaY) as 1 | -1);
        e.preventDefault();
        return;
      }
      zoom = THREE.MathUtils.clamp(zoom * (1 + Math.sign(e.deltaY) * 0.12), 0.8, 16);
      if (zoom < 1.2 && !firstPerson) setFirstPerson(true);
      else if (zoom >= 1.2 && firstPerson && e.deltaY > 0) setFirstPerson(false);
      d.touched();
      e.preventDefault();
    },
    { passive: false }
  );

  /** The touch controls (walktouch.ts, docs/walk-plan.md Phase 3): the page, walk mode's shared objects, and what they read and call */
  const touchHost: TouchHost = {
    nitro: useNitro,
    d,
    get active() {
      return active;
    },
    get ride() {
      return ride;
    },
    get boat() {
      return boat;
    },
    get crouched() {
      return crouched;
    },
    get firstPerson() {
      return firstPerson;
    },
    get sprintLock() {
      return sprintLock;
    },
    get ring() {
      return fighting();
    },
    get jumpHeld() {
      return jumpHeld;
    },
    set jumpHeld(v) {
      jumpHeld = v;
    },
    get aim() {
      return aim;
    },
    set aim(v) {
      aim = v;
    },
    drive,
    combat: fire,
    hm,
    tryJump,
    setSprintLock,
    crouchInput,
    crouchPress,
    nextCam,
    setBlock,
    setGuard,
    quitFight,
    act,
    look,
    stepSlot,
  };
  const { startJoy, endJoy, pressPedal, clearPedals, rectOf, setAim } = wireTouch(
    { window, document, Element, root, $, stick, knob, runBtn, crouchBtn, pedalBtns, rideViewBtns, blockBtnEl, prompt },
    { joy, pedals, kartBtns, fightBtns },
    touchHost
  );

  // Gamepad: left stick move, right stick look, A jump, LB / L3 run, Y enter, View the inventory, R3 first person,
  // RT fire, LT aim, X reload, D-pad up holster, RB / D-pad left-right step the hotbar (the weapons and empty hands);
  // with empty hands LB held lifts the guard, and with it up X punches, Y kicks (nothing to do there), A dodges standing
  /** The gamepad (walkpad.ts, docs/walk-plan.md Phase 1): what it reads and calls of walk mode, and what it fills */
  const padState: PadState = { pad, drive: padDrive, kart: padKart, fly: padFly, fight: padFight };
  const padHost: PadHost = {
    nitro: useNitro,
    d,
    get hotbar() {
      return hotbar;
    },
    get karts() {
      return karts;
    },
    get golf() {
      return golf;
    },
    get kartUI() {
      return kartUI;
    },
    get ride() {
      return ride;
    },
    get fight() {
      return fight;
    },
    get boat() {
      return boat;
    },
    get near() {
      return near;
    },
    get sprintLock() {
      return sprintLock;
    },
    get jumpHeld() {
      return jumpHeld;
    },
    set jumpHeld(v) {
      jumpHeld = v;
    },
    get aim() {
      return aim;
    },
    set aim(v) {
      aim = v;
    },
    get padLean() {
      return padLean;
    },
    set padLean(v) {
      padLean = v;
    },
    get padGuard() {
      return padGuard;
    },
    set padGuard(v) {
      padGuard = v;
    },
    get padGuardOn() {
      return padGuardOn;
    },
    set padGuardOn(v) {
      padGuardOn = v;
    },
    shop,
    garageUI,
    hangarUI,
    fightUI,
    fly,
    drive,
    combat,
    fightBtns,
    moments,
    fighting,
    quitFight,
    abandonKart,
    look,
    setInput,
    setAim,
    still,
    askCard,
    nextCam,
    hm,
    act,
    tryJump,
    crouchInput,
    fistsReady,
    setSprintLock,
    toggleInv,
    stepSlot,
  };
  // The gamepad's handling (walkpad.ts): fetched the first time a pad's connected (docs/south-plan.md 6a), nothing to
  // poll till then
  let pollPadOf: typeof PollPad | null = null;
  let padLoading = false;
  const pollPad = (dt: number) => {
    const gp = Array.from(navigator.getGamepads?.() ?? []).find((p) => p && p.connected);
    if (pollPadOf) return pollPadOf(gp, dt, padState, padHost);
    if (gp && !padLoading) {
      padLoading = true;
      void import('./walkpad').then(
        (m) => (pollPadOf = m.pollPad),
        () => (padLoading = false)
      );
    }
  };

  /* ---------- Per frame ---------- */

  /**
   * Jump at something low straight ahead (going `dir`): over it, if it's a
   * low thing (vault.ts), the landing's clear and near his own ground, and
   * nothing but low things under the arc stands in the way over. A wall
   * marked to climb (docs/climb-plan.md Phase 1) the same, its landing
   * lower by more; not with a crate in his arms.
   */
  function tryOver(dir: number) {
    const g0 = groundAt(pos.x, pos.z, pos.y + 0.3);
    const ahead = SOLID_GRID.near(pos.x + Math.sin(dir) * 1.1, pos.z + Math.cos(dir) * 1.1, 1.5, []);
    if (!onFoot || DEEP.on) return null;
    const o = onFoot.overAhead(pos.x, pos.z, dir, g0, ahead, RADIUS) ?? overCx(dir, g0);
    if (!o || (onFoot.staged(o) && carrying)) return null;
    const g1 = groundAt(o.x1, o.z1, g0 + 0.3);
    if (!onFoot.overLand(o, g1) || blocked(o.x1, o.z1, g1)) return null;
    const n = onFoot.staged(o) ? Math.max(24, Math.ceil(o.dur * 8)) : 10;
    for (let k = 1; k < n; k++) {
      const at = onFoot.overAt(o, k / n, g0, g1);
      if (blocked(at.x, at.z, at.y, (b) => (onFoot!.isLow(b) || onFoot!.isWall(b)) && b[4] <= o.top + 0.02)) return null;
    }
    return { o, t: 0, g0, g1, v: speedNow };
  }

  /**
   * The free-run's bars on a tower's turned floor (complexinside.ts `cxLows()`, docs/emporium-plan.md Phase 12): looked
   * for on the plate, square to it, as vault.ts does outside, and the way over brought back into the world
   */
  function overCx(dir: number, g0: number) {
    const lows = onFoot ? cxLows(pos.x, pos.z, pos.y) : null;
    if (!lows || !onFoot) return null;
    const [lx, lz] = cxLocal(lows.cx, lows.cz, lows.th, pos.x, pos.z);
    const [ox, oz] = cxLocal(0, 0, lows.th, 0, 0);
    const [dx, dz] = cxLocal(0, 0, lows.th, Math.sin(dir), Math.cos(dir));
    const o = onFoot.overAhead(lx, lz, Math.atan2(dx - ox, dz - oz), g0, lows.boxes, RADIUS, () => true);
    if (!o) return null;
    const [x0, z0] = cxWorld(lows.cx, lows.cz, lows.th, o.x0, o.z0);
    const [x1, z1] = cxWorld(lows.cx, lows.cz, lows.th, o.x1, o.z1);
    return { ...o, dir, x0, z0, x1, z1 };
  }

  const headAt = new THREE.Vector3();
  const sideDir = new THREE.Vector3();
  const lookDir = new THREE.Vector3();
  const outAt = new THREE.Vector3();
  /**
   * Aiming by a corner (touch): with the view straight ahead blocked close by,
   * the side it's clear from a lean out to (1 his right, -1 his left, 0 neither)
   */
  function cornerSide() {
    headAt.set(pos.x, pos.y + 1.0 * SCALE, pos.z);
    lookDir.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    if (cameraRoom(headAt, lookDir, CORNER.near + 0.15, 0) >= CORNER.near) return 0;
    for (const sgn of [1, -1]) {
      sideDir.set(Math.cos(yaw) * sgn, 0, -Math.sin(yaw) * sgn);
      if (cameraRoom(headAt, sideDir, CORNER.side + 0.15, 0) < CORNER.side) continue;
      outAt.copy(headAt).addScaledVector(sideDir, CORNER.side);
      if (cameraRoom(outAt, lookDir, CORNER.far + 0.15, 0) >= CORNER.far) return sgn;
    }
    return 0;
  }

  const offset = new THREE.Vector3();
  const pivotWant = new THREE.Vector3();
  const view = new THREE.Vector3();
  const lookAt = new THREE.Vector3();
  const lensFwd = new THREE.Vector3();
  const lensSide = new THREE.Vector3();
  const lensDir = new THREE.Vector3();

  /**
   * The garage's showroom shot: while its menu is open the camera eases over to look at the
   * turntable, and the picture slides so the car sits in the space the panel leaves free (left of
   * it on wide screens, above the bottom sheet on phones).
   */
  const showHead = new THREE.Vector3();
  /**
   * Down on your pool shot in third person (docs/table-fp-plan.md Phase 2): walked round the table to his spot behind
   * the cue ball (cuestance.ts `cueSpot()`, `cueRoute()`) and bent over the cue (moments.ts's `cue`), the spot and his
   * hands kept on the live aim; up again when it isn't his shot. Turned too far for a shuffle, he stands and walks round
   */
  function cueBody() {
    const v = cabinetView;
    const st = !firstPerson && v?.cue && v.table ? v.cue : null;
    const mk = moments.mark;
    const mine = moments.active && mk?.kind === 'cue';
    // (a shot out of his reach over the rail: he stands, the cue on its own)
    const spot = st && v?.table && cueMod ? cueMod.cueSpot(st, v.table) : null;
    if (!cueMod || !st || !v?.table || !spot?.reach) {
      if (mine && moments.phase !== 'back') moments.release();
      return;
    }
    // (the right hand round the butt; the left on the cloth, the bridge's palm a little on from its wrist)
    const w = st.hand.wrist;
    const hands = [st.grip, { x: w.x + st.hand.fwd.x * 0.05 * st.scale, y: w.y, z: w.z + st.hand.fwd.z * 0.05 * st.scale }];
    if (!mine) {
      if (!moments.active) moments.start({ kind: 'cue', x: spot.x, z: spot.z, y: pos.y, face: spot.face, hands, via: cueMod.cueRoute(v.table, pos, spot) }, undefined, pos.x, pos.z);
      return;
    }
    if (moments.phase === 'back') return;
    if (moments.phase !== 'approach' && Math.hypot(spot.x - mk.x, spot.z - mk.z) > cueMod.CUE_TP.drift * SCALE) {
      moments.release();
      return;
    }
    mk.x = spot.x;
    mk.z = spot.z;
    mk.face = spot.face;
    mk.hands = hands;
  }
  function frameShowroom(dt: number) {
    const showing = garageUI.open || hangarUI.open || !!cabinetView;
    if (showing) showFrom = cabinetView ? 'cabinet' : hangarUI.open ? 'hangar' : 'garage';
    showroom += ((showing ? 1 : 0) - showroom) * damp(showing ? 3.5 : 6, dt);
    if (showroom < 0.003) {
      showroom = 0;
      if (viewShifted) {
        camera.clearViewOffset();
        viewShifted = false;
      }
      return;
    }
    const s = showroom * showroom * (3 - 2 * showroom);
    const v = showFrom === 'cabinet' && cabinetView ? cabinetView : showFrom === 'hangar' ? (hangarAt === 'base' ? BASE_HANGAR_VIEW : HANGAR_VIEW) : d.garage.view;
    // Upright screens see less across: step back so the whole car fits (a cabinet's screen: as it's framed)
    const back = showFrom === 'cabinet' ? 1 : THREE.MathUtils.clamp(1.15 / camera.aspect, 1, 1.9);
    // (the workshop's view moves from part to part as you pick: eased, not cut; the first frame starts on it)
    showEye.copy(v.eye).sub(v.at).multiplyScalar(back).add(v.at);
    // (and in first person on the lanes' approach the eye's his as he walks up and slides: kept to, not eased after)
    if (showroom < 0.02 || shownEye.lengthSq() === 0 || (firstPerson && cabinetView?.bowl)) (shownEye.copy(showEye), shownAt.copy(v.at));
    else (shownEye.lerp(showEye, damp(4, dt)), shownAt.lerp(v.at, damp(4, dt)));
    camera.position.lerp(shownEye, s);
    lookAt.lerp(shownAt, s);
    camera.lookAt(lookAt);
    // (down a pool shot in first person he's the eye, his own arms drawn on the cue: cuehands.ts; nor while the camera's
    // still easing out of his head after the shot, his cap filling the view)
    const inHead = firstPerson && camera.position.distanceToSquared(showHead.copy(hero.g.position).setY(hero.g.position.y + 1.0 * SCALE)) < 0.36;
    hero.g.visible = showFrom !== 'cabinet' || (!!cabinetView?.hero && !(firstPerson && (cabinetView.cue || cabinetView.dart || cabinetView.bowl)) && !inHead);
    if (showFrom === 'cabinet') return;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const c = canvas.getBoundingClientRect();
    const r = (showFrom === 'hangar' ? hangarUI.panel : garageUI.panel).getBoundingClientRect();
    let ox = 0;
    let oy = 0;
    if (r.width && r.height && w && h) {
      if (r.top - c.top > h * 0.3) {
        // Bottom sheet: centre the car between the header and the sheet
        const head = root.querySelector('.city-head')?.getBoundingClientRect().bottom ?? c.top;
        oy = h / 2 - (Math.max(0, head - c.top) + (r.top - c.top)) / 2;
      } else ox = w / 2 - Math.max(0, r.left - c.left) / 2;
    }
    camera.setViewOffset(w, h, ox * s, oy * s, w, h);
    viewShifted = true;
  }

  /** A car (or bike, or kart) between the swing bridge's barriers as they come down: put back behind the nearer one, facing off */
  function offSwing(st: { x: number; z: number; yaw: number }) {
    const north = st.z < (SWING_BARRIERS.n + SWING_BARRIERS.s) / 2;
    return { x: SWING_X + (north ? 0.85 : -0.85), z: north ? SWING_BARRIERS.n - 3 : SWING_BARRIERS.s + 3, yaw: north ? Math.PI / 2 : -Math.PI / 2 };
  }
  function driveFrame(dt: number, t: number) {
    const st = drive.state as { x: number; z: number; yaw: number; speed: number; vx: number; vz: number; steer: number } | null;
    if (st && betweenBarriers(st.x, st.z) && swingShut()) {
      Object.assign(st, offSwing(st), { speed: 0, vx: 0, vz: 0, steer: 0 });
      d.game.toast('Kestrel Bridge · Opening for a ship', 3500);
    }
    const k = (a: string, b: string) => (keys.has(a) || keys.has(b) ? 1 : 0);
    let steer = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft');
    let throttle = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown');
    if (joy.id >= 0) {
      steer = joy.sx;
      // The stick pedals too, unless a pedal is held
      if (!pedals.gas && !pedals.brake) throttle = -joy.sy;
    }
    if (pedals.gas || pedals.brake) throttle = (pedals.gas ? 1 : 0) - (pedals.brake ? 1 : 0);
    if (padDrive.steer) steer = padDrive.steer;
    if (padDrive.throttle) throttle = padDrive.throttle;
    // (a nitro can burning: your car or bike only, never the kart)
    const kind = drive.vehicle?.kind;
    const boost = kind !== 'kart' && boosts.on('nitro', boostNow()) ? 1 : 0;
    driven += drive.update(dt, { throttle, steer, handbrake: jumpHeld || padDrive.handbrake, boost });
    // Every ten tiles the distance goes on the save's counters (missions watch them)
    if (driven >= 10) {
      count(d.game.save(), 'driven', Math.floor(driven));
      driven -= Math.floor(driven);
      d.game.commit();
    }
    const s = drive.state!;
    pos.set(s.x, groundAt(s.x, s.z, drive.height), s.z);
    speedNow = Math.hypot(s.vx, s.vz);
    hero.g.visible = hero.ring.visible = false;
    // The rest of the city carries on (drones, dummies)
    combat.update(dt, t, false);
    combat.view(dt, t, { firstPerson: false, aim: false, move: 0, phase: 0, run: 0, air: 0 });
    // The prompt: Get out
    const want = { id: 'car' as const, label: root.classList.contains('on-bike') ? 'Get off' : 'Get out' };
    if (near?.id !== want.id) {
      near = want;
      prompt.hidden = false;
      prompt.querySelector('[data-walk-label]')!.textContent = near.label;
    }
  }

  /** On the water in the hire boat: steer and throttle as in the car; Get out once it lies stopped alongside a landing */
  function boatFrame(dt: number, t: number) {
    const k = (a: string, b: string) => (keys.has(a) || keys.has(b) ? 1 : 0);
    let steer = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft');
    let throttle = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown');
    if (joy.id >= 0) {
      steer = joy.sx;
      if (!pedals.gas && !pedals.brake) throttle = -joy.sy;
    }
    if (pedals.gas || pedals.brake) throttle = (pedals.gas ? 1 : 0) - (pedals.brake ? 1 : 0);
    if (padDrive.steer) steer = padDrive.steer;
    if (padDrive.throttle) throttle = padDrive.throttle;
    const b = boat!;
    b.update(dt, { throttle, steer });
    const s = b.state;
    pos.set(s.x, WATER_Y + 0.5, s.z);
    speedNow = Math.hypot(s.vx, s.vz);
    hero.g.visible = hero.ring.visible = false;
    combat.update(dt, t, false);
    combat.view(dt, t, { firstPerson: false, aim: false, move: 0, phase: 0, run: 0, air: 0 });
    const want = b.canLeave ? { id: 'boat' as const, label: 'Get out' } : null;
    if (near?.id !== want?.id) {
      near = want;
      prompt.hidden = !near;
      if (near) prompt.querySelector('[data-walk-label]')!.textContent = near.label;
    }
  }

  /**
   * Riding (a taxi or the metro, growth plan Phase 8): the ride moves Degen (hidden in it) and its own
   * camera; the keys and the stick wait, the rest of the city carries on
   */
  let ride: Ride | null = null;
  function rideFrame(dt: number, t: number) {
    const r = ride!;
    const at = r.update(dt, t);
    // (the ride may have ended this frame and stood Degen at its end)
    if (ride !== r) return;
    pos.set(at.x, at.y ?? groundAt(at.x, at.z), at.z);
    vel.set(0, 0);
    speedNow = 0;
    hero.g.visible = hero.ring.visible = false;
    combat.update(dt, t, false);
    combat.view(dt, t, { firstPerson: false, aim: false, move: 0, phase: 0, run: 0, air: 0 });
    if (near) {
      near = null;
      prompt.hidden = true;
    }
  }

  /**
   * In your aircraft: the stick turns and climbs, the pedals go faster and slower. On the keyboard WASD flies it (the
   * owner's call, 2026-11-29): A / D turn, W / S the stick forward and back (a plane's nose down and up; the
   * helicopter ahead and back), Shift or Space and C or Q the lever up and down (a plane's throttle; the helicopter up
   * and down). The arrows are the stick too. The touch stick and the gamepad's left stick are laid out the same
   * (pushed up is forward: a plane dives), the pedals and the triggers the lever
   */
  function flyFrame(dt: number, t: number) {
    const k = (a: string, b: string) => (keys.has(a) || keys.has(b) ? 1 : 0);
    let turn = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft');
    let stick = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown');
    let lever = (keys.has('ShiftLeft') || keys.has('ShiftRight') || jumpHeld ? 1 : 0) - k('KeyC', 'KeyQ');
    if (joy.id >= 0) {
      turn = joy.sx;
      stick = -joy.sy;
    }
    if (pedals.gas || pedals.brake) lever = (pedals.gas ? 1 : 0) - (pedals.brake ? 1 : 0);
    if (padFly.turn) turn = padFly.turn;
    if (padFly.stick) stick = padFly.stick;
    if (padFly.lever) lever = padFly.lever;
    // (Settings > Controls > Invert flying: a plane's stick forward climbs)
    fly.update(dt, flyInput(fly.kind, stick, lever, turn, storedSettings().invertFly));
    const s = fly.state;
    pos.set(s.x, groundAt(s.x, s.z), s.z);
    speedNow = Math.hypot(s.vx, s.vz);
    hero.g.visible = hero.ring.visible = false;
    // The rest of the city carries on
    combat.update(dt, t, false);
    combat.view(dt, t, { firstPerson: false, aim: false, move: 0, phase: 0, run: 0, air: 0 });
    // The prompt: Get out once it's down and stopped
    const want = fly.canLeave ? { id: 'plane' as const, label: 'Get out' } : null;
    if (near?.id !== want?.id) {
      near = want;
      prompt.hidden = !near;
      if (near) prompt.querySelector('[data-walk-label]')!.textContent = near.label;
    }
  }

  /** In the ring: the fight takes the stick and the buttons, in your facing's frame */
  function fightFrame(dt: number, t: number) {
    const k = (a: string, b: string) => (keys.has(a) || keys.has(b) ? 1 : 0);
    let right = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft');
    let fwd = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown');
    if (joy.id >= 0) {
      right = joy.x;
      fwd = -joy.y;
    } else if (padFight.x || padFight.y) {
      right = padFight.x;
      fwd = -padFight.y;
    }
    const inp: FightInput = { fwd, right, punch: fightBtns.punch, kick: fightBtns.kick, block: fightBtns.block || padFight.block || mouseBlock, dodge: fightBtns.dodge };
    fightBtns.punch = fightBtns.kick = fightBtns.dodge = false;
    fight!.update(dt, inp);
    const you = fight!.sim?.fighter('you');
    if (you) {
      pos.set(you.x, groundAt(you.x, you.z), you.z);
      speedNow = you.moving * 3;
    }
    hero.g.visible = hero.ring.visible = false;
    // The rest of the city carries on (drones, dummies)
    combat.update(dt, t, false);
    combat.view(dt, t, { firstPerson: false, aim: false, move: 0, phase: 0, run: 0, air: 0 });
    if (near) {
      near = null;
      prompt.hidden = true;
    }
  }

  /* ---------- Golf (docs/golf-game-plan.md): Play golf at Knob Hill's door; the round is golfgame.ts's own chunk ---------- */
  let golf: GolfGame | null = null;
  const loadGolf = lazy(() => import('./golfgame'), 'golf');
  /** Where he stood at the door when he asked to play: he's put back there after */
  const golfFrom = { x: GOLF_CLUBHOUSE.spawn.x, z: GOLF_CLUBHOUSE.spawn.z };
  function startGolf() {
    void loadGolf().then((m) => {
      if (!active || golf?.active || drive.active || fly.active || karts.active) return;
      if (combat.armed) combat.toggleHolster();
      golfFrom.x = pos.x;
      golfFrom.z = pos.z;
      golf ??= m.createGolfGame({ scene: d.scene, camera, root, hero, scale: SCALE, toast: (text, ms) => d.game.toast(text, ms), game: d.game, prizes: () => !live.closed('prizes'), end: endGolf, sfx: (k) => d.sfx(k), reduced: d.reduced, low: d.low });
      keys.clear();
      near = null;
      prompt.hidden = true;
      golf.open();
    });
  }
  /** The round over (or quit): Degen back on foot at the clubhouse's door, where he asked to play */
  function endGolf() {
    const s = golfFrom;
    pos.set(s.x, groundAt(s.x, s.z), s.z);
    vel.set(0, 0);
    vy = 0;
    // (facing the door again, the camera behind him)
    const door = GOLF_CLUBHOUSE.door;
    face = Math.atan2(door.x - s.x, door.z - s.z);
    yaw = face - Math.PI;
    keys.clear();
    d.touched();
  }
  /** Any moment he's in over at once, and a crate put away */
  function dropMoment() {
    moments.cancel();
    dropCrate();
    momentAmt = momentDy = 0;
  }
  /** A car, plane or boat has him: out of sight, the moment that got him in over */
  function boarded() {
    still(false);
    hero.g.visible = hero.ring.visible = false;
    near = null;
    moments.cancel();
    dropCrate();
    d.touched();
  }
  const quitGolf = () => (golf?.active ? (golf.quit(), true) : false);
  /** In a round: the game has the keys and the camera; Degen stands where it puts him */
  function golfFrame(dt: number, t: number) {
    golf!.frame(dt, t);
    // (the menu up: he stands where he is; a round on: where the game puts him)
    if (golf!.playing) pos.set(golf!.at.x, golf!.at.y, golf!.at.z);
    combat.update(dt, t, false);
    if (near) {
      near = null;
      prompt.hidden = true;
    }
  }

  /** In the kart: the sim takes the pedals, the stick and the buttons; the view does the rest */
  function kartFrame(dt: number, t: number) {
    const k = (a: string, b: string) => (keys.has(a) || keys.has(b) ? 1 : 0);
    let steer = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft');
    let throttle = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown');
    if (joy.id >= 0) {
      steer = joy.sx;
      if (!pedals.gas && !pedals.brake) throttle = -joy.sy;
    }
    if (pedals.gas || pedals.brake) throttle = (pedals.gas ? 1 : 0) - (pedals.brake ? 1 : 0);
    if (padKart.steer) steer = padKart.steer;
    if (padKart.throttle) throttle = padKart.throttle;
    // (E, the gamepad's X or the touch Item button: an items race's item, kart-sim.ts takes the press)
    const inp: KartInput = { throttle, steer, drift: jumpHeld || kartBtns.drift || padKart.drift, item: keys.has('KeyE') || kartBtns.item || padKart.item };
    karts.update(dt, inp);
    const p = karts.sim?.player;
    if (p) {
      pos.set(p.x, p.y, p.z);
      speedNow = p.speed;
    }
    hero.g.visible = hero.ring.visible = false;
    // The rest of the city carries on
    combat.update(dt, t, false);
    combat.view(dt, t, { firstPerson: false, aim: false, move: 0, phase: 0, run: 0, air: 0 });
    if (near) {
      near = null;
      prompt.hidden = true;
    }
  }

  /**
   * Dead, or in a finishing move (online PvP, pvp-view.ts): his body is gore.ts's, lying where he fell. The keys are off and the camera
   * is deathcam.ts's (null: he's alive) until the server stands him somewhere (`rise()`).
   */
  let dead: DeathCam | null = null;
  /** Dead, or in or on something: not to be put anywhere */
  const busy = () => !!(dead || ride || drive.active || fly.active || boating() || karts.active || fighting());
  function deadFrame(dt: number, t: number) {
    vel.set(0, 0);
    speedNow = 0;
    hero.g.visible = hero.ring.visible = false;
    pos.y = groundAt(pos.x, pos.z, pos.y);
    combat.update(dt, t, false);
    combat.view(dt, t, { firstPerson: false, aim: false, move: 0, phase: 0, run: 0, air: 0 });
    fistsView?.hide();
    if (near) {
      near = null;
      prompt.hidden = true;
    }
    yaw = dead!(dt, pos, yaw, cameraRoom);
  }

  function update(dt: number, t: number) {
    if (!active) return;
    // (the near plane is the walk's own on foot, below; the car and the kart set their own; everything else has the city's)
    if (!drive.active && !karts.active) setNear(baseNear);
    pollPad(dt);
    cardFrame(dt);
    // (the boosts on now, as chips, whatever he's in; Nitro on touch while there's a can for your car or bike)
    hotbar?.paintBoosts();
    const cans = drive.active && drive.vehicle?.kind !== 'kart' ? (d.game.save().inventory.items.nitro ?? 0) : 0;
    if (cans > 0 !== root.classList.contains('has-nitro')) root.classList.toggle('has-nitro', cans > 0);
    if (cans > 0 && nitroN && nitroN.textContent !== String(cans)) nitroN.textContent = String(cans);
    kartUI.update(dt);
    fightUI.update(dt);
    if (dead) return deadFrame(dt, t);
    if (ride) return rideFrame(dt, t);
    partners?.update(dt, pos.x, pos.z, sparWith);
    if (fighting()) return fightFrame(dt, t);
    if (golf?.active) return golfFrame(dt, t);
    if (karts.active) return kartFrame(dt, t);
    if (!kartsAsked && nearKarts(pos.x, pos.z)) {
      kartsAsked = true;
      void loadKarts().catch(() => {});
    }
    karts.idle(dt);
    if (boat?.active) return boatFrame(dt, t);
    if (fly.active) return flyFrame(dt, t);
    fly.idle(dt);
    if (drive.active) return driveFrame(dt, t);
    // ...and your car if it's parked between them
    const pc = drive.carState;
    if (pc && betweenBarriers(pc.x, pc.z) && swingShut()) {
      const o = offSwing(pc);
      drive.bring(o.x, o.z, o.yaw);
    }
    // The swing bridge's barriers coming down while he's between them: he's put back behind the nearer one
    if (betweenBarriers(pos.x, pos.z) && swingShut()) {
      const north = pos.z < (SWING_BARRIERS.n + SWING_BARRIERS.s) / 2;
      const z = north ? SWING_BARRIERS.n - 0.9 : SWING_BARRIERS.s + 0.9;
      pos.set(SWING_X + THREE.MathUtils.clamp(pos.x - SWING_X, -2.4, 2.4), groundAt(SWING_X, z, pos.y) , z);
      vel.set(0, 0);
      d.game.toast('Kestrel Bridge · Opening for a ship', 3500);
    }
    // Liberty Bridge's gates shutting while he's out on its leaves: he's walked back through to the nearer tower
    if (pos.y > LOW_Y - 0.4 && pos.y < LOW_Y + 1.5 && onLeaves(pos.x, pos.z) && !leavesOpen()) {
      const i = pos.z < (FACES[0] + FACES[1]) / 2 ? 0 : 1;
      pos.set(LIBERTY_X + THREE.MathUtils.clamp(pos.x - LIBERTY_X, -1.1, 1.1), LOW_Y + 0.035, FACES[i] - TO_MIDDLE[i] * 0.8);
      vel.set(0, 0);
      d.game.toast('Liberty Bridge · Lifting for a ship', 3500);
    }

    // What the player wants, in camera space
    let ix = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    let iz = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
    let sprint = sprintLock || keys.has('ShiftLeft') || keys.has('ShiftRight') || pad.run;
    if (joy.id >= 0) {
      ix = joy.x;
      iz = -joy.y;
      sprint ||= Math.hypot(joy.x, joy.y) > 0.9;
    } else if (pad.x || pad.y) {
      ix = pad.x;
      iz = -pad.y;
      sprint ||= Math.hypot(pad.x, pad.y) > 0.95;
    }
    // (a moment under way: the keys wait; seated, pushing the stick stands him up)
    if (moments.active) {
      if (moments.phase === 'hold' && moments.mark?.kind === 'bench' && Math.hypot(ix, iz) > 0.3) moments.release();
      ix = iz = 0;
    }
    const mag = Math.min(1, Math.hypot(ix, iz));
    const n = Math.hypot(ix, iz) || 1;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const dirX = ((fx * iz - fz * ix) / n) * mag;
    const dirZ = ((fz * iz + fx * ix) / n) * mag;
    // Aim when firing: the sight comes up while the trigger is held, and stays a moment after
    const autoFire = settings.autoAds === 'always' ? combat.firing : settings.autoAds === 'touch' ? combat.touchFiring : false;
    autoAdsT = combat.armed && autoFire ? AUTO_ADS_HOLD : Math.max(0, autoAdsT - dt);
    // (empty hands have nothing to aim: a sight still held from the gun that was swapped away lets go, and his arm
    // isn't left raised for it, in shot in first person)
    if (aim && hotbar?.handsEmpty) {
      setAim(false);
      mouseR = false;
    }
    aimNow = (aim || autoAdsT > 0) && !hotbar?.handsEmpty;
    const shooting = combat.armed && (aimNow || combat.firing);
    // Peeking: Q / E, the gamepad's lean, or on touch aiming by a corner; as far out as there's room for
    cornerIn -= dt;
    if (aimNow && lastPointer === 'touch') {
      if (cornerIn <= 0) {
        cornerIn = CORNER.every;
        cornerLean = cornerSide();
      }
    } else cornerLean = 0;
    const peekWant = (keys.has('KeyE') ? 1 : 0) - (keys.has('KeyQ') ? 1 : 0) || padLean || cornerLean;
    let leanRoom = 0;
    if (peekWant) {
      headAt.set(pos.x, pos.y + 1.0 * SCALE, pos.z);
      sideDir.set(Math.cos(yaw) * peekWant, 0, -Math.sin(yaw) * peekWant);
      leanRoom = THREE.MathUtils.clamp(cameraRoom(headAt, sideDir, PEEK.cam + 0.15, 0) / PEEK.cam, 0, 1);
    }
    peek += (peekWant * leanRoom - peek) * (1 - Math.exp((-Math.LN2 * dt) / PEEK.ease));
    if (Math.abs(peek) < 1e-4) peek = 0;
    // (sprinting stands him up out of a crouch)
    if (crouched && sprint && mag > 0.1 && !slide) crouched = false;
    // Fists on the street (brawl.ts): the fight's moves timed for him, from the presses (the touch buttons, the
    // mouse, G, the pad) gathered in fightBtns; anything else in his hands, or anything else on, and they stop
    // (a style bought or picked at the trainer: the fists in it from his next move)
    const style = d.game.save().fight.style;
    if (fists && fistsMod && !fists.brawl.move && fists.style !== style) fists = fistsMod.createStreetFists(style);
    const fistsOn = fistsReady() && !moments.active && !over && !slide;
    if (!fistsOn && fists && (fists.brawl.up || fists.brawl.move)) fists.brawl.cancel();
    // (the guard: the right mouse button, LB or the touch Guard; punches, kicks and the dodge only with it up)
    const guardHeld = mouseGuard || padGuard || fightBtns.guard;
    const fistStep = fistsOn
      ? fists!.brawl.step(hitStop > 0 ? 0 : dt, pos.x, pos.z, face, { punch: fightBtns.punch, kick: fightBtns.kick, dodge: fightBtns.dodge, guard: guardHeld, sprinting: sprint && mag > 0.1, dx: dirX, dz: dirZ })
      : null;
    if (!fighting()) fightBtns.punch = fightBtns.kick = fightBtns.dodge = false;
    // (an energy drink on: never out of breath)
    if (fistsOn && boosts.on('energy', boostNow())) fists!.brawl.refill();
    const guardUp = fistsOn && fists!.brawl.up;
    const rooted = fistsOn && fists!.brawl.rooted;
    if (fistsOn !== fistsShown) {
      fistsShown = fistsOn;
      root.classList.toggle('is-fists', fistsOn);
      labelBlockBtn(!fistsOn);
      // (hands full, or anything else on: the guard let go, so it isn't up again the moment they're empty)
      if (!fistsOn) letGoGuard();
    }
    // (touch: Punch and Kick show while the guard's up)
    if (guardUp !== root.classList.contains('is-guard')) root.classList.toggle('is-guard', guardUp);
    // (up stairs a climb's pace: the stairs takes' walking, a brisk climb running; movesim.ts STAIRS)
    const climbing = mag > 0.1 && climbAhead(groundAt, pos.x, pos.z, pos.y, dirX, dirZ, SCALE);
    // (an energy drink on: his run and sprint quicker, boosts.ts ENERGY)
    const pep = boosts.on('energy', boostNow()) ? ENERGY.speed : 1;
    const top = Math.min(shooting ? AIMING : sprint ? SPRINT * pep : walkLock ? WALK : RUN * pep, crouched ? CROUCH.speed : Infinity, climbing ? (walkLock ? STAIRS.walk : STAIRS.run) : Infinity, carrying ? RUN * MOMENT.crate.slow : Infinity, guardUp ? fistsMod!.BRAWL.guardSpeed : Infinity) * (1 - (1 - PEEK.slow) * Math.abs(peek));

    // Towards it on the springs (movesim.ts; hardly any control in the air), facing where he's
    // going, or where you look when aiming / in first person; a moment's approach walks him onto its mark
    cueBody();
    const mg = moments.update({ dt, x: pos.x, z: pos.z, face, speed: vel.length() });
    // Getting into your car: its door swings open as the hand comes to the handle (and shuts again if he never gets in)
    const bm = moments.mark;
    if (bm?.kind === 'board' && bm.side !== undefined && bm !== swungFor && moments.phase === 'play' && moments.u >= (bm.fireAt ?? 1) * HAND_ON) {
      swungFor = bm;
      drive.swing(pos.x, pos.z, bm.side, 2.5);
    }
    // (sitting down he turns his back to the bench, where the camera would be: it comes round to his front-left,
    // a three-quarter view of him on the bench, and is yours again once he's seated)
    if (moments.active && moments.mark?.kind === 'bench' && (moments.phase === 'approach' || moments.phase === 'play')) yaw += wrap(benchYaw - yaw) * damp(4, dt);
    // (woken on his sofa, docs/spawn-plan.md: up off it, the view swings round behind him, so ahead is into the room)
    if (wakeYaw !== null && !(moments.active && moments.phase === 'hold')) {
      yaw += wrap(wakeYaw - yaw) * damp(3, dt);
      wakeLeft -= dt;
      if (Math.abs(wrap(wakeYaw - yaw)) < 0.01 || wakeLeft <= 0) wakeYaw = null;
    }
    // (a kick or the dodge: he stands for it; the guard up, he faces where you look, as aiming)
    const gx = mg ? mg.dx * mg.speed : rooted ? 0 : dirX * top;
    const gz = mg ? mg.dz * mg.speed : rooted ? 0 : dirZ * top;
    const lookFace = yaw + Math.PI;
    const faceGoal = mg ? (mg.face ?? undefined) : aim || firstPerson || shooting || peekWant || guardUp ? lookFace : undefined;
    ms.vx = vel.x;
    ms.vz = vel.y;
    ms.face = face;
    if (over) {
      // Over something low: along the way over, his feet over its top (vault.ts), the springs carried along
      over.t += dt;
      const u = Math.min(1, over.t / over.o.dur);
      const at = onFoot!.overAt(over.o, u, over.g0, over.g1);
      vel.set((at.x - pos.x) / dt, (at.z - pos.z) / dt);
      pos.set(at.x, at.y, at.z);
      ms.vx = vel.x;
      ms.vz = vel.y;
      ms.ax = ms.az = ms.w = 0;
      ms.face = at.face;
      if (onFoot!.staged(over.o)) {
        // (from his eyes the view turns as his body does; the landing dips it as a drop's does)
        climbTurn = at.face - climbFace0;
        const stage = onFoot!.climbView(over.o, over.t).stage;
        if (stage === 'land' && climbStage !== 'land' && firstPerson && !d.reduced) landDip = onFoot!.CLIMB_VIEW.land;
        climbStage = stage;
      }
      if (u >= 1) {
        // (the look left where the climb turned it: the way he went, as far off it as he was looking when he set off)
        if (firstPerson && !d.reduced && onFoot!.staged(over.o)) yaw = wrap(yaw + climbTurn);
        climbTurn = 0;
        ms.face = over.o.dir;
        // (the gun put away for a wall is back in his hands)
        if (overDrew) combat.toggleHolster();
        overDrew = false;
        // (down: on at a run with the stick pushed, at most as fast as he came at it; else stopping)
        climbRanOn = Math.hypot(gx, gz) > 0.01;
        const v = climbRanOn ? Math.min(over.v, RUN) : 0.4;
        ms.vx = Math.sin(over.o.dir) * v;
        ms.vz = Math.cos(over.o.dir) * v;
        vel.set(ms.vx, ms.vz);
        overLast = over.o;
        over = null;
      }
    } else {
      if (slide) {
        // (a slide carries him on, slowing; when it's done he runs on with the stick pushed, or stays down in a crouch)
        if (!stepSlide(slide, ms, gx, gz, dt) || !grounded) {
          slide = null;
          crouched = Math.hypot(gx, gz) < 0.01;
        }
      } else {
        stepMove(ms, gx, gz, grounded, dt, faceGoal);
      }
      vel.set(ms.vx, ms.vz);
      // (getting into your car at home, the approach steps onto the turntable)
      const skip = moments.active && moments.mark?.kind === 'board' && moments.mark.side !== undefined ? isTurntable : undefined;
      // (under a free-run beam he stays down, however he came to stand there (crouch let go or toggled, a sprint, put
      // there by a lift or a fast travel), and stands again once out from under it if it was this that put him down:
      // stood under one, he was "in" it, taken for stuck, and every step was let through, the glass and the floor's
      // openings too: the fourth glitch walk)
      if (!slide && underBeam()) {
        if (!crouched) beamDown = crouched = true;
      } else if (beamDown) beamDown = crouched = false;
      const stuck = blocked(pos.x, pos.z, pos.y, skip);
      // (stuck, he steps out of whatever holds him, but in the complex never off his floor: `cxStuckStep()`)
      const nx = pos.x + vel.x * dt;
      if (stuck ? cxStuckStep(nx, pos.z, pos.y) : !blocked(nx, pos.z, pos.y, skip)) pos.x = nx;
      else vel.x = 0;
      const nz = pos.z + vel.y * dt;
      if (stuck ? cxStuckStep(pos.x, nz, pos.y) : !blocked(pos.x, nz, pos.y, skip)) pos.z = nz;
      else vel.y = 0;
      // (a slide into something stops there, crouched)
      if (slide && (vel.x !== ms.vx || vel.y !== ms.vz)) {
        slide = null;
        crouched = true;
      }
    }
    // What the fists' moves move him themselves (a strike's step in, a dodge's slide), through the same walls
    if (fistStep && (fistStep.dx || fistStep.dz)) {
      const nx = pos.x + fistStep.dx;
      if (!blocked(nx, pos.z, pos.y)) pos.x = nx;
      const nz = pos.z + fistStep.dz;
      if (!blocked(pos.x, nz, pos.y)) pos.z = nz;
    }
    // ...and what they do: the whoosh of a swing (the crowd near it steps aside), a strike landing on a dummy or
    // a drone in front of him (combat-sim `melee()`: its hit and takedown are combat.ts's to show), out of breath
    if (fistStep)
      for (const e of fistStep.events) {
        if (e.kind === 'swing' || e.kind === 'dodge') {
          d.sfx('whoosh', e.kind === 'swing' ? 0.5 : 0.35);
          if (e.kind === 'swing') {
            swing.x = pos.x + Math.sin(face) * 0.6;
            swing.z = pos.z + Math.cos(face) * 0.6;
            swing.r = fistsMod!.MOVES[e.move].reach + fistsMod!.BRAWL.crowd;
            swing.t = 0.4;
          }
        } else if (e.kind === 'strike') {
          // (a kick in first person: the leg's out of shot, so the view bobs with it; not under reduced motion)
          if (firstPerson && !d.reduced && fistsMod!.MOVES[e.move].kind === 'kick') kickBob = fistsMod!.KICK.settle;
          // (three landing close together on a dummy: a street chain, for the mission)
          const hit = combat.melee(e.move, pos.x, pos.y, pos.z, face);
          // (a landed punch or kick: the fight held a moment and the view kicked forward, first person, not under reduced motion)
          if (hit && firstPerson && !d.reduced) {
            hitStop = fistsMod!.PUNCH_FEEL.stop;
            hitKick = fistsMod!.PUNCH_FEEL.kickTime;
          }
          if (fists!.brawl.landed(hit)) {
            count(d.game.save(), 'streetChains', 1);
            d.game.commit();
            d.game.toast('Chain of three', 1500);
          }
        }
        else if (e.kind === 'tired' && performance.now() - tiredAt > 4000) {
          tiredAt = performance.now();
          d.game.toast('Out of breath', 2200);
        }
      }
    const speed = vel.length();

    face = ms.face;
    // Seated (moments.ts): the root on the seat, down to it
    // (his feet kept on the floor he sat down on, `seatFloor`: over a seat that's a solid, the Emporium's theatre and
    // lounges, the ground under it reads as the floor below, and he'd sink a floor sitting there and stand up on it)
    let seatFloor: number | null = null;
    {
      const rs = moments.root();
      if (rs) {
        pos.x = rs.x;
        pos.z = rs.z;
        vel.set(0, 0);
        ms.vx = ms.vz = 0;
        if (moments.mark?.kind === 'bench') seatFloor = moments.mark.y;
        momentDy = rs.y - (seatFloor ?? pos.y);
      } else momentDy = 0;
    }

    // Jumping: buffered presses, a little coyote time, release early for a short hop
    coyote = grounded ? 0.12 : coyote - dt;
    // (Jump going at something low goes over it instead: vault.ts)
    if (!over && jumpBuffer > 0 && coyote > 0 && grounded && mag > 0.3) {
      const o = tryOver(Math.atan2(dirX, dirZ));
      if (o) {
        over = o;
        climbFace0 = onFoot!.overAt(o.o, 0, o.g0, o.g1).face;
        climbTurn = climbTipNow = 0;
        climbStage = '';
        climbCue = onFoot!.newCues();
        // (a wall takes both hands: the gun's put away for it, and drawn again on the far side)
        overDrew = !!onFoot?.staged(o.o) && combat.armed;
        if (overDrew) combat.toggleHolster();
        jumpBuffer = 0;
        crouched = false;
        slide = null;
      }
    }
    if (!over && jumpBuffer > 0 && coyote > 0) {
      vy = JUMP;
      grounded = false;
      coyote = jumpBuffer = 0;
      // (out of a crouch or a slide, up)
      crouched = false;
      slide = null;
    }
    // (the press waits a moment for the ground: counted down after it's looked at, so a slow frame can't lose it)
    jumpBuffer -= dt;
    if (over) vy = 0;
    else {
      vy -= (GRAVITY + (!jumpHeld && vy > 0 ? CUT_JUMP : 0)) * dt;
      pos.y += vy * dt;
      // (the free-run's ceiling: his head stops under the floor above's slab, complexinside.ts `cxCeil()` the highest
      // his feet go there)
      const top = vy > 0 ? cxCeil(pos.x, pos.z, pos.y) : null;
      if (top !== null && pos.y > top) {
        pos.y = top;
        vy = 0;
      }
    }
    const ground = seatFloor ?? groundAt(pos.x, pos.z, pos.y + 0.3);
    const fall = vy;
    const wasGrounded = grounded;
    // Down a slope (Crestmont's hills) he keeps his feet rather than stepping off into the air at every stride
    if (wasGrounded && vy <= 0 && !over && pos.y > ground && pos.y - ground < 0.05 + speed * dt * 0.9 && (onHills(pos.x, pos.z) || onRolls(pos.x, pos.z))) pos.y = ground;
    if (pos.y <= ground) {
      // Kerbs: step up smoothly rather than pop
      pos.y = pos.y < ground - 0.05 ? pos.y + (ground - pos.y) * damp(20, dt) : ground;
      vy = 0;
      grounded = true;
    } else if (pos.y > ground + 0.04) grounded = false;

    // A hard landing at a run plays the procedural roll before the motion capture takes him back (it
    // lands everything else itself: animator.ts); the camera dips with every landing and shakes with a hard one
    if (grounded && !wasGrounded) {
      if (-fall > LAND_ROLL && speed > 1.55) landHold = 0.75;
      else if (!animator && -fall > LAND_CROUCH) landHold = 0.5;
      // (first person, the arms dip with the landing and spring back: fistsview.ts)
      if (!d.reduced && firstPerson) landDip = THREE.MathUtils.clamp((-fall - 1) / 7, 0, 1);
      if (!d.reduced && !firstPerson) {
        dipV -= 31 * 0.16 * THREE.MathUtils.clamp((-fall - 2) / 8, 0, 1);
        if (-fall > LAND_CROUCH) {
          shakeT = LAND_SHAKE;
          shakeK = 0.035 * THREE.MathUtils.clamp((-fall - LAND_CROUCH) / (LAND_ROLL - LAND_CROUCH), 0.3, 1);
        }
      }
    }
    landHold = Math.max(0, landHold - dt);

    // Animation: the feet planted as he goes (locomotion.ts), then emotes, the gun and the head on top
    // (runAmt: how far into a sprint)
    runAmt += (THREE.MathUtils.clamp((speed - RUN) / (SPRINT - RUN), 0, 1) - runAmt) * damp(8, dt);
    air += ((grounded ? 0 : 1) - air) * damp(12, dt);
    loco.update({ dt, t, x: pos.x, y: pos.y, z: pos.z, vx: vel.x, vz: vel.y, face, grounded, vy: grounded ? fall : vy, scale: SCALE, ground: groundAt, armed: combat.armed });
    phase = loco.phase;
    const stride = Math.min(1, speed / RUN);
    const P = hero.pose;
    copyPose(loco.pose, P);
    speedNow = speed;
    if (emote) {
      emote.t += dt;
      if (!onFoot || onFoot.emoteOver(emote.id, emote.t) || speed > 0.6) emote = null;
      // (emotes.ts: the wave, the cheer and the salute take only his upper body, over the captured legs and hips
      // through the upper mask below; the dance takes everything, the motion capture stepping aside)
      else if (!combat.armed) onFoot.emotePose(P, emote.id, emote.t);
    }
    const dancing = !!emote && !!onFoot && !combat.armed && !onFoot.emoteUpper(emote.id);
    const emoting = !!emote && !combat.armed && !dancing;
    // Fists: the fight's clip on him (brawl.ts), the guard, a punch and the block on the upper body over the walk,
    // a kick and the dodge on all of him (the motion capture stepping aside for those, as for the dance)
    guardAmt += ((guardUp ? 1 : 0) - guardAmt) * damp(guardUp ? 14 : 6, dt);
    wholeAmt += ((rooted ? 1 : 0) - wholeAmt) * damp(rooted ? 22 : 10, dt);
    if (fists) fists.lay(P, guardAmt, wholeAmt);
    // The slide's pose, blended in quickly and out a little slower (the motion capture steps aside for it)
    slideAmt += ((slide ? 1 : 0) - slideAmt) * damp(slide ? 18 : 9, dt);
    // (crouch on hold: let go, he stands, a slide ending in a crouch too)
    if (crouched && !slide && settings.holds.crouch === 'hold' && !crouchKey && !crouchPad && !crouchTouch && !underBeam()) crouched = false;
    crouchAmt += ((crouched ? 1 : 0) - crouchAmt) * damp(10, dt);
    if (crouchBtn.ariaPressed !== String(crouched)) crouchBtn.setAttribute('aria-pressed', String(crouched));
    slidePose(P, slideAmt);
    // ...and going over something low, its keyed pose with the hands planted on its top (blended out from its end)
    overAmt += ((over ? 1 : 0) - overAmt) * damp(over ? 30 : 8, dt);
    const ov = over?.o ?? overLast;
    const held = ov && onFoot && overAmt > 0.01 ? onFoot.overPose(P, ov, over ? Math.min(1, over.t / over.o.dur) : 1, overAmt, pos.x, pos.y, pos.z, face, SCALE) : null;
    // (a wall's or a fence's sounds, docs/climb-plan.md Phase 5: a hand on the top or in the mesh, a foot on its face, the landing)
    if (over && onFoot && climbCue && climbStage && onFoot.staged(over.o)) for (const cue of onFoot.climbCues(climbCue, held ?? null, climbStage, !!over.o.mesh, climbCueOut)) d.sfx(CLIMB_SFX[cue][0], CLIMB_SFX[cue][1]);
    // (down on a pool shot: his feet onto the spot and him round to the line as the aim turns, a shuffle)
    const cm = moments.mark;
    if (cm?.kind === 'cue' && (moments.phase === 'play' || moments.phase === 'hold')) {
      const k = damp(6, dt);
      pos.x += (cm.x - pos.x) * k;
      pos.z += (cm.z - pos.z) * k;
      face += wrap(cm.face - face) * k;
    }
    // ...and a moment's keyed pose (the door push, the lean on the counter, the sit), the motion capture stepping aside
    momentAmt += ((moments.posing ? 1 : 0) - momentAmt) * damp(moments.posing ? 12 : 8, dt);
    if (momentAmt > 0.01 && onFoot) onFoot.momentPose(P, moments, momentAmt, pos.x, pos.y + momentDy, pos.z, face, SCALE, t);
    // ...and a crate in both hands on the walk between a pick and a put (the hold has the arms, as a gun does)
    carryAmt += ((carrying && crateUp && !moments.posing ? 1 : 0) - carryAmt) * damp(10, dt);
    if (carryAmt > 0.01 && onFoot) onFoot.carryPose(P, carryAmt, pos.x, pos.y, pos.z, face, SCALE);
    // The crate itself: on the ground at the mark, in his hands, or on its way between
    if (carrying) {
      const mk = moments.mark;
      const inMoment = moments.active && (mk?.kind === 'pick' || mk?.kind === 'put');
      const c = !onFoot ? null : inMoment ? onFoot.crateAt(moments, pos.x, pos.y, pos.z, face, SCALE) : crateUp ? onFoot.carriedAt(pos.x, pos.y, pos.z, face, SCALE) : null;
      crate.visible = !!c;
      if (c) {
        crate.position.set(c.x, c.y, c.z);
        crate.rotation.y = inMoment ? mk!.face : face;
      }
      if (carrying.stage === 'pick' && crateUp) carrying.stage = 'carry';
      else if (carrying.stage === 'put' && !moments.active) {
        const done = carrying.done;
        dropCrate();
        done();
      }
    }
    // Recoil kicks the view up and to the side by the gun's pattern (gunfeel.ts); the rifle rides the shoulder.
    // When the string ends the view comes back part of the way, less what you pulled back yourself.
    const kick = combat.update(dt, t, aimNow, speed, !grounded);
    if (kick.up || kick.side) {
      const was = pitch;
      pitch = Math.max(firstPerson ? -1.35 : -0.55, pitch - kick.up);
      yaw -= kick.side;
      owedPitch += (was - pitch) * kick.recover;
      owedYaw += kick.side * kick.recover;
      recoil = Math.min(0.04, recoil + kick.up);
      sinceKick = 0;
    } else sinceKick += dt;
    if (sinceKick > 0.12 && (owedPitch || owedYaw)) {
      const back = Math.min(1, dt * 9);
      pitch += owedPitch * back;
      yaw += owedYaw * back;
      owedPitch *= 1 - back;
      owedYaw *= 1 - back;
      if (Math.abs(owedPitch) + Math.abs(owedYaw) < 1e-4) owedPitch = owedYaw = 0;
    }
    if (!combat.armed) owedPitch = owedYaw = 0;
    recoil = Math.max(0, recoil - dt * 0.35);
    aimAmt += ((shooting ? 1 : 0) - aimAmt) * damp(14, dt);
    hotbar?.update();
    // Both hands on the gun (after walking and jumping have posed the arms)
    const gunInHand = combat.geared && combat.poseGun(P, { aim: aimAmt, pitch, recoil, run: runAmt, dt });
    const layered = !!layer?.(P, dt);
    if (!gunInHand && (aimNow || play) && !carrying) Object.assign(P.arms[1], { fwd: 1.45, out: 0.05, bend: 0.15, twist: 0 });
    // The head follows the camera: turns towards where you look, tilts up and down
    const lookYaw = THREE.MathUtils.clamp(wrap(lookFace - face), -0.9, 0.9);
    headYaw += ((speed < 0.25 || aim ? lookYaw : 0) - headYaw) * damp(8, dt);
    headPitch += (THREE.MathUtils.clamp((0.35 - pitch) * 0.6, -0.45, 0.55) - headPitch) * damp(8, dt);
    // The gaze: his head drawn to people passing, cars going by and the way he's about to turn, and a
    // look round by himself standing (gaze.ts); the camera's own look wins over it standing or aiming
    camStill = Math.abs(wrap(yaw - lastYaw)) > 0.002 ? 0 : camStill + dt;
    lastYaw = yaw;
    interests.length = 0;
    for (const p of bodies.people) if (Math.abs(p.x - pos.x) < 8 && Math.abs(p.z - pos.z) < 8) interests.push({ x: p.x, z: p.z, y: pos.y + 1.1 * SCALE, kind: 'person', moving: p.act === undefined, id: `p${p.x.toFixed(1)},${p.z.toFixed(1)}` });
    // (not the ring highway's traffic up on its deck)
    for (const c of bodies.cars) if (Math.abs(c.x - pos.x) < 8 && Math.abs(c.z - pos.z) < 8 && c.y < 2) interests.push({ x: c.x, z: c.z, y: pos.y + 0.6, kind: 'car', weight: 0.7, moving: true, id: `c${c.model}${Math.round(c.x)},${Math.round(c.z)}` });
    const gaz = gaze ? gaze.update({ dt, x: pos.x, y: pos.y + 1.1 * SCALE, z: pos.z, face: animator ? animator.face : face, ahead: face, speed, interests }) : STILL_GAZE;
    const gazeW = combat.armed || aim ? 0 : speed < 0.25 ? 1 - Math.min(1, Math.abs(lookYaw) / 0.35) : 1;
    lookAround += (gaz.yaw * gazeW - lookAround) * damp(10, dt);
    gazePitch += (gaz.pitch * gazeW - gazePitch) * damp(10, dt);
    // (on top of the locomotion's own: the head kept steady while the body turns and leans under it;
    // with his cheek on a rifle's stock the head is the gun's)
    const free = gunInHand ? 1 - combat.cheek : 1;
    P.headYaw += (headYaw + lookAround) * free;
    P.headPitch += (headPitch + gazePitch) * free;
    // The hands on the motion capture: as the playing take closes them (animator.ts GRIP), unless something's in them
    if (animator && mocapW > 0 && !P.grip) {
      const g = RELAXED + (animator.grip - RELAXED) * mocapW;
      P.grip = [g, g];
    }
    hero.update();
    // On foot, unarmed and not showing off, the motion capture: blended in and out over a moment
    if (!animator && !animLoading && performance.now() >= mocapRetryAt) {
      animLoading = true;
      Promise.all([import('./animator'), import('./contact'), loadMocap(), import('./onfoot')]).then(
        ([m, cm, data, of]) => {
          anim = m;
          onFoot = of;
          gaze ??= of.createGaze(11);
          mocapData = data;
          animator = m.createAnimator(data);
          // The packs it reaches for now and then (the crouched walks, the standing jumps, the stairs climb:
          // mocap-load.ts `LAZY_PACKS`), fetched the first time a search wants one and joined on; other players'
          // animators made after that get them too (`motion`)
          animator.need = (pack) =>
            void loadMocap(pack).then(
              (more) => {
                animator?.extend(more);
                if (animator) mocapData = animator.data;
              },
              () => {},
            );
          contactMod = cm;
          contact = cm.createContact({ hands: !d.low });
          contactRot = new Float32Array(animator.rot.length);
          mocapState = 'on';
        },
        // (it can be tried again: the procedural walk carries on meanwhile; say so once, so a reverted-looking
        // run is never a silent fallback)
        (err) => {
          animLoading = false;
          mocapState = 'failed';
          mocapRetryAt = performance.now() + 10000;
          console.warn('Sector 7: the motion capture did not load, the simpler walk stands in', err);
          if (!mocapWarned) {
            mocapWarned = true;
            d.game.toast('Simple walk for now · reload to retry', 5000);
          }
        },
      );
    }
    let drawFace = face;
    // ...with a gun in his hands or an arm out aiming, only its legs and hips: his own pose over them
    const mocapOn = !!animator && landHold <= 0 && !dancing && !slide && !over && !moments.posing && wholeAmt < 0.5;
    upperW = THREE.MathUtils.clamp(upperW + (gunInHand || aim || carryAmt > 0.01 || emoting || layered || guardAmt > 0.05 ? dt / 0.15 : -dt / 0.15), 0, 1);
    if (animator && anim) {
      // (a fresh start after a jump in place: walking started, a fast travel, the end of a ride)
      if ((mocapW < 0.01 && mocapOn) || lastPos.distanceToSquared(pos) > 4) {
        animator.reset();
        contact?.reset();
        headFollow.reset();
      }
      // (over a quarter second back in, less going out so a slide or an emote still answers at once: quicker, the two poses swapped with a jolt)
      mocapW = THREE.MathUtils.clamp(mocapW + (mocapOn ? dt / 0.25 : -dt / 0.15), 0, 1);
      if (mocapW > 0) {
        const w = mocapW * mocapW * (3 - 2 * mocapW);
        const u = upperW * upperW * (3 - 2 * upperW);
        animator.update({ dt, x: pos.x, y: pos.y, z: pos.z, move: ms, gx, gz, scale: SCALE, ground: groundAt, feet: groundAt, sprint: runAmt, grounded, vy: grounded ? fall : vy, jump: JUMP, gravity: GRAVITY, faceGoal, crouch: crouchAmt });
        // (shown facing the way the motion capture turns him; his own upper body turned back to the springs' facing)
        drawFace = face + wrap(animator.face - face) * mocapW;
        // Contact (contact.ts): on the pose before the figure takes it, not with a gun in his hands (the hold has the arms)
        let rot: Float32Array = animator.rot;
        if (contact && contactMod && contactRot && !moments.active && !carrying) {
          contactBoxes.length = 0;
          SOLID_GRID.near(pos.x, pos.z, 1.2, contactBoxes);
          for (const b of d.placedSolids()) if (b[0] - 1.2 < pos.x && pos.x < b[2] + 1.2 && b[1] - 1.2 < pos.z && pos.z < b[3] + 1.2) contactBoxes.push(b);
          contactPeople.length = 0;
          for (const p of bodies.people) if (p.act === undefined && Math.abs(p.x - pos.x) < 1.5 && Math.abs(p.z - pos.z) < 1.5) contactPeople.push(p);
          const st = contact.update({ dt, x: pos.x, y: pos.y, z: pos.z, face: drawFace, scale: SCALE, speed, moving: mag > 0.1, walls: contactBoxes, people: contactPeople, blocked: contactBlocked });
          if (u < 0.5 && (st.hand || st.lean || st.give.w > 1e-3 || st.squeeze.w > 1e-3)) {
            contactRot.set(animator.rot);
            contactMod.applyContact(contactRot, animator.hips, st, pos.x, pos.y, pos.z, drawFace, SCALE);
            rot = contactRot;
          }
        }
        anim.applyTo(hero.rig, rot, animator.hips, w, u, face - drawFace);
        anim.addLook(hero.rig, headYaw + lookAround, headPitch * 0.5 + gazePitch, w * (1 - u));
        // Follow-through (follow.ts): the head a few frames behind the chest as it turns
        const trail = headFollow.update(dt, drawFace + anim.chestYaw(hero.rig));
        if (!firstPerson) anim.addLook(hero.rig, trail, 0, w * (1 - u));
      }
      // (upright on a wall: his hands and feet are put on it from where his figure stands)
      const upright = onFoot?.staged(over?.o ?? overLast) ? 1 - overAmt : 1;
      root0.roll = loco.root.roll * (1 - mocapW) * upright;
      root0.pitch = loco.root.pitch * (1 - mocapW) * upright;
      root0.pivot = loco.root.pivot;
    }
    // The peek: the upper body out over the hips towards where you look, the head kept level (less so with his cheek on a stock)
    if (peek && anim) anim.addLean(hero.rig, peek * PEEK.lean, wrap(lookFace - drawFace), PEEK.level * (1 - 0.6 * (gunInHand ? combat.cheek : 0)));
    lastPos.copy(pos);
    // His footsteps: a foot down is the capture's locked or the walk's planted; none while something else has his legs
    const own = !slide && !over && !dancing && !moments.posing && wholeAmt < 0.5;
    d.feet({ dt, x: pos.x, y: pos.y, z: pos.z, speed, face, grounded, vy: grounded ? fall : vy, crouch: crouchAmt, sliding: !!slide, feet: !own ? null : animator && mocapW > 0.5 ? animator.feet.map((f) => f.locked) : loco.feet.map((f) => f.stance) });
    placeRoot(hero.g, pos.x, pos.y + momentDy, pos.z, animator ? drawFace : face, SCALE, animator ? root0 : loco.root);
    hero.ring.position.set(pos.x, ground + 0.02, pos.z);
    (hero.ring.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - air * 0.6);

    // Camera: over the shoulder, pulled in when something's in the way
    // Armed, he steps further left of the crosshair so it never sits on his head
    armAmt += ((combat.armed || play ? 1 : 0) - armAmt) * damp(6, dt);
    // (less of it on an upright screen, whose narrow view would put him at its edge; armed, all of it, so the
    // crosshair stays off his head)
    let shoulder = firstPerson ? 0 : THREE.MathUtils.clamp(1 - zoom / 10, 0, 1) * 0.3 * Math.min(1, camera.aspect) + armAmt * 0.33;
    // (his eye: lower crouched, lower still sliding)
    const eyeY = pos.y + momentDy + ((firstPerson ? 1.2 : 1.0) - crouchAmt * CROUCH.cam - slideAmt * CROUCH.slideCam) * SCALE + 0.05;
    // (in the house, the shoulder's line beside something tall close behind him (the den's bar's shelf at the foot of
    // its steps) squashed the camera into him or sank it among the bottles: where straight behind him has clearly more
    // room it eases in behind him, and back out as the room opens; the flat pitch the same: below)
    let centreWant = 0;
    if (shoulder > 0.01 && !combat.armed && (inHouse(pos.x, pos.z, pos.y) || inSealed(pos.x, pos.z, pos.y))) {
      const p = Math.max(pitch, -0.12);
      offset.set(Math.sin(yaw) * Math.cos(p), Math.sin(p), Math.cos(yaw) * Math.cos(p));
      headAt.set(pos.x + Math.cos(yaw) * shoulder, eyeY, pos.z - Math.sin(yaw) * shoulder);
      const beside = cameraRoom(headAt, offset, zoom, 0.35, 0.5);
      headAt.set(pos.x, eyeY, pos.z);
      if (cameraRoom(headAt, offset, zoom, 0.35, 0.5) > beside + 0.3) centreWant = 1;
    }
    centre += (centreWant - centre) * damp(5, dt);
    shoulder *= 1 - centre;
    // (a peek takes it out with him: further over his right shoulder, or across to his left; never into a wall beside him)
    let lateral = firstPerson ? peek * PEEK.eye : shoulder + peek * (peek > 0 ? PEEK.cam : 2 * shoulder + PEEK.cam);
    if (Math.abs(lateral) > 0.01) {
      const sgn = Math.sign(lateral);
      headAt.set(pos.x, eyeY, pos.z);
      sideDir.set(Math.cos(yaw) * sgn, 0, -Math.sin(yaw) * sgn);
      lateral = sgn * Math.min(Math.abs(lateral), cameraRoom(headAt, sideDir, Math.abs(lateral) + 0.15, 0));
    }
    pivotWant.set(pos.x + Math.cos(yaw) * lateral, eyeY, pos.z - Math.sin(yaw) * lateral);
    if (pivot.lengthSq() === 0) pivot.copy(pivotWant);
    // (a sprint pulls ahead of the camera a touch; a hard stop dips it and lets it settle)
    const follow = firstPerson ? 18 : 18 - 6 * runAmt;
    pivot.x += (pivotWant.x - pivot.x) * damp(follow, dt);
    pivot.z += (pivotWant.z - pivot.z) * damp(follow, dt);
    const brake = d.reduced || firstPerson ? 0 : THREE.MathUtils.clamp(-(ms.ax * Math.sin(face) + ms.az * Math.cos(face)) / 40, 0, 1);
    [dip, dipV] = springVel(dip, dipV, -0.05 * brake, 0.12, dt);
    pivot.y += (pivotWant.y + dip - pivot.y) * damp(firstPerson ? 25 : 10, dt);
    // Looking up tilts the view but keeps the camera behind him (not down at his feet),
    // so he drops to the bottom of the frame and the sky opens up
    // (down below ground the camera keeps low behind him, under the roof, instead of pinned to his head: underground.ts)
    // (and on the den's steps under the house's stair, eased in and out: home.ts `onDenSteps()`)
    const lowRoof = !firstPerson && ((pos.y < UNDER_DOWN && UNDER.inZone(pos.x, pos.z) && UNDER.roofed(pos.x, pos.z)));
    lowAmt += ((onDenSteps(pos.x, pos.z, pos.y) ? 1 : 0) - lowAmt) * damp(7, dt);
    let camPitch = firstPerson ? pitch : lowRoof ? THREE.MathUtils.clamp(pitch, -0.12, 0.1) : Math.max(pitch, -0.12);
    if (!firstPerson && camPitch > 0.1) camPitch += (0.1 - camPitch) * lowAmt;
    // (in the house, under a ceiling close over his head (climbing the stair into the well's edge), the camera rising
    // behind him met it at once and squashed into him: where a level camera has clearly more room it eases down to
    // that, under the ceiling, and back up as the room opens)
    let flatWant = 0;
    // (and in the Brook & Lantern, its ceiling as low: pubroom.ts)
    if (!firstPerson && camPitch > FLAT_PITCH && (inHouse(pos.x, pos.z, pos.y) || inPub(pos.x, pos.z) || inSealed(pos.x, pos.z, pos.y))) {
      offset.set(Math.sin(yaw) * Math.cos(camPitch), Math.sin(camPitch), Math.cos(yaw) * Math.cos(camPitch));
      const high = cameraRoom(pivot, offset, zoom, 0.35, 0.5);
      offset.set(Math.sin(yaw) * Math.cos(FLAT_PITCH), Math.sin(FLAT_PITCH), Math.cos(yaw) * Math.cos(FLAT_PITCH));
      if (cameraRoom(pivot, offset, zoom, 0.35, 0.5) > high + 0.3) flatWant = 1;
    }
    flat += (flatWant - flat) * damp(5, dt);
    if (camPitch > FLAT_PITCH) camPitch += (FLAT_PITCH - camPitch) * flat;
    // (coming up the den's steps or the stair, the ceiling's edge and then the flight over the door were in the way of a camera
    // level behind him, and it squashed into him the whole way out, hidden: where lower has clearly more room, looked
    // for a little ahead of his climb, it sinks into the tunnel behind him and tips up to him)
    const denWay = !firstPerson && onDenWay(pos.x, pos.z, pos.y);
    const wallGap = denWay ? DEN_CAM.pad : 0.18;
    let sinkWant = 0;
    // (out of their door in the room, only while they're what's behind him; and never with the steps rising behind him,
    // on his way down)
    const rises = () => groundAt(pos.x + Math.sin(yaw) * 0.4, pos.z + Math.cos(yaw) * 0.4, pos.y + 0.3) > pos.y + 0.05;
    if (denWay && camPitch > DEN_CAM.sink && (Math.cos(yaw) < -0.3 || onSteps(pos.x, pos.z, pos.y)) && !rises()) {
      headAt.copy(pivot).setY(pivot.y + DEN_CAM.ahead);
      const roomAt = (from: THREE.Vector3, p: number) => {
        offset.set(Math.sin(yaw) * Math.cos(p), Math.sin(p), Math.cos(yaw) * Math.cos(p));
        return cameraRoom(from, offset, zoom, 0.35, 0.5, wallGap);
      };
      if (roomAt(pivot, DEN_CAM.sink) > Math.min(roomAt(pivot, camPitch), roomAt(headAt, camPitch)) + 0.2) sinkWant = 1;
    }
    sink += (sinkWant - sink) * damp(7, dt);
    if (camPitch > DEN_CAM.sink) camPitch += (DEN_CAM.sink - camPitch) * sink;
    denAmt += ((denWay ? 1 : 0) - denAmt) * damp(7, dt);
    offset.set(Math.sin(yaw) * Math.cos(camPitch), Math.sin(camPitch), Math.cos(yaw) * Math.cos(camPitch));
    const want = firstPerson ? 0 : zoom * (aimNow ? 0.62 : 1);
    // (seated, a bench's back or anything else that low doesn't pull the camera in onto him)
    let room = firstPerson ? 0 : cameraRoom(pivot, offset, want, 0.35, seated() ? 0.9 : 0.5, wallGap);
    // (stood still anywhere in the Emporium with the view so squeezed it hides him: by a seat, the theatre's or a
    // lounge's armchair facing out with the glass just behind its sitting spot, by a lift's doors with the shaft behind
    // him, at a game with its machine or the glass behind him, on a flight under the floor above: it eases round to the
    // side with room, unless turned by hand a moment ago)
    // (a deed's bungalow the same: there it goes on to where it was going, not only till he just shows, which left it at
    // the back of his head)
    const still = !firstPerson && !moments.active && speed < 0.3 && performance.now() - lookedAt > 800;
    const sealed = still && inSealed(pos.x, pos.z, pos.y);
    if (!sealed || yaw !== roomLeft || (roomYaw !== null && Math.abs(wrap(roomYaw - yaw)) < 0.03)) roomYaw = null;
    if (still && (roomYaw !== null || (sealed ? room < Math.min(ROOM_SQUEEZE, want - 0.05) : room < SEAT_SQUEEZE && inComplex(pos.x, pos.z)))) {
      let to = roomYaw ?? yaw;
      let most = room;
      for (const turn of roomYaw === null ? SEAT_TURNS : []) {
        offset.set(Math.sin(yaw + turn) * Math.cos(camPitch), Math.sin(camPitch), Math.cos(yaw + turn) * Math.cos(camPitch));
        const r = cameraRoom(pivot, offset, want, 0.35, 0.5);
        if (r > most + 0.2) (most = r), (to = yaw + turn);
        if (r >= want - 0.05) break;
      }
      if (sealed && to !== yaw) roomYaw = to;
      yaw += wrap(to - yaw) * damp(3, dt);
      roomLeft = yaw;
      offset.set(Math.sin(yaw) * Math.cos(camPitch), Math.sin(camPitch), Math.cos(yaw) * Math.cos(camPitch));
      room = cameraRoom(pivot, offset, want, 0.35, 0.5);
    }
    // (over a wall or a fence, docs/climb-plan.md Phase 5: from getting off its top the wall's between him and a camera
    // behind him, which squeezed into his head and snapped there. It comes round to the side with room instead and
    // looks along the wall at him. Only the camera turns: the stick's forward is the way he was going. He runs on, it
    // goes back behind him; stood still it stays, and is his from there as he moves, aims or looks)
    if (firstPerson || d.reduced) climbCam = null;
    else if (over && onFoot?.staged(over.o) && onFoot.climbDown(climbStage)) {
      if (climbCam !== over.o) {
        const o = (climbCam = over.o);
        const eye = over.g1 + SCALE + 0.05;
        climbAz = onFoot.climbCamAz(yaw, o.dir, want, (az) => {
          headAt.set(o.x1, eye, o.z1);
          sideDir.set(Math.sin(az) * Math.cos(camPitch), Math.sin(camPitch), Math.cos(az) * Math.cos(camPitch));
          return cameraRoom(headAt, sideDir, want, 0.35, 0.5);
        });
      }
    } else if (climbCam) {
      // (off again over something else, or run on: back behind him)
      if (over || climbRanOn) climbAz = null;
      else if (mag > 0.1 || aimNow || performance.now() - lookedAt < 120) {
        yaw = wrap(yaw + camSwing);
        camSwing = 0;
        climbAz = null;
      }
      if (climbAz === null && Math.abs(camSwing) < 0.01) climbCam = null;
    }
    if (climbCam) {
      const to = climbAz === null ? 0 : wrap(climbAz - yaw);
      camSwing += wrap(to - camSwing) * damp(climbAz === null ? onFoot!.CLIMB_CAM.back : onFoot!.CLIMB_CAM.ease, dt);
      offset.set(Math.sin(yaw + camSwing) * Math.cos(camPitch), Math.sin(camPitch), Math.cos(yaw + camSwing) * Math.cos(camPitch));
      room = cameraRoom(pivot, offset, want, 0.35, 0.5);
    } else camSwing = 0;
    camDist = room < camDist ? room : camDist + (room - camDist) * damp(4, dt);
    camera.position.copy(pivot).addScaledVector(offset, camDist);
    if (shakeT > 0) {
      shakeT = Math.max(0, shakeT - dt);
      // (Settings > Camera > Camera shake off: none)
      const k = storedSettings().shake ? shakeK * (shakeT / LAND_SHAKE) ** 2 : 0;
      camera.position.x += Math.sin(shakeT * 71) * k * Math.cos(yaw);
      camera.position.z -= Math.sin(shakeT * 71) * k * Math.sin(yaw);
      camera.position.y += Math.sin(shakeT * 53 + 1) * k;
    }
    hitStop = Math.max(0, hitStop - dt);
    if (hitKick > 0 && fistsMod) {
      const { kick, kickTime } = fistsMod.PUNCH_FEEL;
      hitKick = Math.max(0, hitKick - dt);
      const k = Math.sin(Math.PI * (1 - hitKick / kickTime)) * kick * SCALE;
      camera.position.x += Math.sin(yaw) * -k;
      camera.position.z += Math.cos(yaw) * -k;
    }
    if (kickBob > 0 && fistsMod) {
      kickBob = Math.max(0, kickBob - dt);
      camera.position.y -= fistsMod.KICK.bob * Math.sin(Math.PI * (1 - kickBob / fistsMod.KICK.settle));
    }
    // The eye rides the steps (the capture's hips' rise and fall, else the procedural walk's), his steps' clock and
    // the view's step: the head side to side over the foot he's on, a footfall's dip (the jolts only with Settings >
    // Camera shake on); the roll, the nod and the sprint's punch laid on below
    fpStep?.frame(camera, dt, animator, mocapW, loco.cycle, firstPerson && !d.reduced, stride, runAmt, air, combat.aimed, yaw, vy, landDip);
    // (down in the den, the camera keeps under its joists, looking the same way: home.ts `denCamTop()`)
    if (!firstPerson && homeLevel(pos.y) === 'base' && inHouse(pos.x, pos.z, pos.y)) camera.position.y = Math.min(camera.position.y, denCamTop(...camera.position.toArray()));
    // (and on the Emporium complex's sky bridges, under their low roofs: complexinside.ts `cxCamTop()`)
    const bridgeTop = firstPerson ? null : cxCamTop(pos.x, pos.z, pos.y);
    if (bridgeTop !== null) camera.position.y = Math.min(camera.position.y, bridgeTop);
    // (first person over a wall or a fence, climbview.ts: the eye in his head where the climb has it, kept clear of the
    // wall; the look turned with his body and tipped to his hands, over the top, down the far side; under reduced
    // motion only the eye)
    const cv = firstPerson && over && onFoot?.staged(over.o) ? onFoot.climbView(over.o, over.t) : null;
    // (over anything low with his hands free, his body's arms too, the hand he vaults on where it is on the top: the
    // eye goes into his head for it as well, his body diving forward over the thing; not under reduced motion)
    const overArms = !!cv || (firstPerson && !!over && !d.reduced && fistsReady());
    let viewYaw = yaw + camSwing;
    // (on the den's steps the camera's held low behind him: the view with it, or looking down he was over its top)
    let viewPitch = firstPerson ? pitch : pitch + (Math.min(pitch, camPitch + DEN_CAM.down) - pitch) * denAmt;
    /** The eye in his head, where his body has it this frame (into `climbEye`), and the way he faces, level (`climbFwd`) */
    const headEye = () => {
      hero.g.updateMatrixWorld(true);
      const b = hero.rig.bones;
      const unit = b.armR.getWorldPosition(climbEye).distanceTo(b.foreR.getWorldPosition(climbFwd)) / UPPER_ARM;
      climbFwd.set(0, 0, 1).applyQuaternion(hero.g.getWorldQuaternion(climbQ)).setY(0).normalize();
      b.head.getWorldPosition(climbEye);
      climbEye.y += onFoot!.CLIMB_VIEW.eye.up * unit;
      climbEye.addScaledVector(climbFwd, onFoot!.CLIMB_VIEW.eye.fwd * unit);
    };
    if (cv && onFoot && over) {
      headEye();
      // (back from his head a little, more on a narrow screen, so both hands fit in the view, less the further down he
      // looks: his shoulders stay under it; never nearer the wall than the lens can be)
      climbMesh = !!over.o.mesh;
      camera.position.lerp(climbEye, cv.amt).addScaledVector(climbFwd, -onFoot.climbBack(camera.aspect, climbMesh, d.reduced ? -pitch : climbTipNow) * cv.amt);
      onFoot.clearOf(over.o, camera.position, camera.position);
      if (!d.reduced) {
        // (the look on his hands while they're what he's watching, else where the stage has it)
        const b = hero.rig.bones;
        b.handL.getWorldPosition(climbEye).add(b.handR.getWorldPosition(climbFwd)).multiplyScalar(0.5);
        climbTipNow = onFoot.tipStep(climbTipNow, onFoot.climbLook(cv, onFoot.aimTip(camera.position, climbEye)), dt);
        viewYaw = yaw + climbTurn;
        viewPitch = THREE.MathUtils.clamp(pitch - climbTipNow, -1.35, 1.35);
      }
    } else if (overArms && onFoot && over) {
      const amt = onFoot.vaultEye(over.t / over.o.dur);
      if (amt > 0) {
        headEye();
        camera.position.lerp(climbEye, amt);
        onFoot.clearOf(over.o, camera.position, camera.position);
      }
    }
    view.set(Math.sin(viewYaw) * Math.cos(viewPitch), Math.sin(viewPitch), Math.cos(viewYaw) * Math.cos(viewPitch));
    lookAt.copy(camera.position).sub(view);
    camera.lookAt(lookAt);
    // (leaning out in first person, the view tilts with his head a little)
    if (firstPerson && peek && !d.reduced) camera.rotateZ(-peek * PEEK.roll);
    // (first person, the view's step: its roll over the foot he's on and a footfall's nod: fpfeel.ts)
    fpStep?.turn(camera);
    // (first person, the view turns a touch with each punch's shoulder and leans in: fparm.ts PUNCH_FEEL)
    if (firstPerson && !d.reduced && fistsOn && fistsMod) {
      const c = fists!.brawl.clip();
      const feel = fistsMod.PUNCH_FEEL;
      const turn = feel.turn[c.id as keyof typeof feel.turn];
      if (turn !== undefined) {
        const m = fistsMod.MOVES[c.id as keyof typeof fistsMod.MOVES];
        const e = fistsMod.punchEnvelope(c.frame, m.startup, m.active, m.recovery);
        camera.rotateY(turn * e);
        camera.rotateX(feel.lean[c.id as keyof typeof feel.lean] * e);
      }
    }
    // The near plane in as a wall comes close to the lens, straight ahead or at the view's edges (at the city's 0.5 the
    // wall was cut away and you saw through it), out again when nothing is: lens.ts
    lensFwd.copy(view).negate();
    lensSide.set(-lensFwd.z, 0, lensFwd.x).normalize();
    const spread = Math.min(1.5, Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
    let gap = cameraRoom(camera.position, lensFwd, LENS.probe, 0) + 0.15;
    for (const sgn of [-1, 1]) {
      lensDir.copy(lensFwd).addScaledVector(lensSide, sgn * spread).normalize();
      gap = Math.min(gap, cameraRoom(camera.position, lensDir, LENS.probe, 0) + 0.15);
    }
    setNear(nearFor(gap, firstPerson, baseNear));
    // (the wall straight ahead, level, up to a metre, for the gun to lift at (fpfeel.ts GUN_CARRY.wall): first person
    // with it out only; looking at the floor isn't one)
    let gunWall = Infinity;
    if (firstPerson && combat.armed) {
      lensDir.set(lensFwd.x, 0, lensFwd.z);
      if (lensDir.lengthSq() > 1e-6) gunWall = cameraRoom(camera.position, lensDir.normalize(), 1, 0);
    }
    // (seated, the bench and what's round it may keep the camera close: he still shows; and on the den's steps)
    hero.g.visible = !firstPerson && camDist > (seated() || denWay ? 0.3 : 0.6);
    frameShowroom(dt);
    hero.ring.visible = !firstPerson;
    // (an arcade game on, the pool table's or a cabinet's: the gun put away as laser tag's, and nothing of the first
    // person's hands drawn over its view; the owner's report, 2026-12-08: at pool the gun stayed up)
    if (cabinetView && combat.armed) combat.toggleHolster();
    // (down a pool shot in first person: his arms on the cue, once the camera's down there with him)
    cueHands?.update(firstPerson && cabinetView?.cue && showroom > 0.5 ? cabinetView.cue : null);
    dartHands?.update(firstPerson && cabinetView?.dart && showroom > 0.5 ? cabinetView.dart : null);
    bowlHands?.update(firstPerson && cabinetView?.bowl && showroom > 0.5 ? cabinetView.bowl : null);
    combat.view(dt, t, { firstPerson: firstPerson && !cabinetView, aim: aimNow, move: stride, phase, run: runAmt, air, feel: fpStep, wall: gunWall });
    // (a game on foot: the gun kept holstered, then its frame, the camera placed)
    if (play) {
      if (combat.armed) combat.toggleHolster();
      play.held.visible = !firstPerson;
      play.frame(dt);
    }
    // (over a wall or a fence his arms are the climb's, whatever's in the hotbar: his hands on its top, in its mesh;
    // and over anything low with his hands free, his body's too: `overArms`, above)
    climbArms += ((overArms ? 1 : 0) - climbArms) * damp(overArms ? 14 : 8, dt);
    // Empty hands in first person: his own arms, his body's (fistsview.ts): the skeleton as posed this frame (the
    // motion capture, and the fight's clips with the guard up) read from an eye in his head
    fistsView?.update(camera, dt, { guard: guardAmt, run: THREE.MathUtils.smoothstep(stride, FP_PUMP[0], FP_PUMP[1]), sprint: runAmt, walk: 1 - THREE.MathUtils.smoothstep(stride, FP_WALK[0], FP_WALK[1]), feel: fpStep, land: landDip, still: d.reduced, climb: climbArms, squeeze: cv ? onFoot?.climbSqueeze(camera.aspect, climbMesh) : undefined, vault: !cv }, firstPerson && (fistsOn || climbArms > 0.01), { rig: hero.rig, root: hero.g });
    landDip = 0;

    // Field of view widens with speed, narrows when aiming, and in first person a touch with the guard up (the
    // owner's call, 2026-11: the fight in focus)
    const wantFov =
      (firstPerson ? 70 : 52) +
      fovShift(storedSettings()) +
      (d.reduced ? 0 : 2 * Math.min(1, speed / RUN) + 6 * runAmt - (firstPerson ? GUARD_ZOOM * guardAmt : 0) + (fpStep?.fov ?? 0)) -
      (aimNow ? (firstPerson && combat.armed ? combat.adsZoom : 10) : 0);
    fov += (wantFov - fov) * damp(6, dt);
    if (Math.abs(camera.fov - fov) > 0.05) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }

    // Door prompts, and the Armoury's gun store counter
    let best: { id: Near; label: string } | null = null;
    let bestD = 1.7;
    const atCounter = Math.hypot(RACK.x - pos.x, RACK.z - pos.z);
    if (atCounter < 1.1) {
      best = { id: 'gear', label: 'Gun store' };
      bestD = 0;
    }
    // ...and Trench Arms' hatch, the same store under its own name
    const atHatch = Math.hypot(ARMS.counter.x - pos.x, ARMS.counter.z - pos.z);
    if (atHatch < 1.1) {
      best = { id: 'gear', label: ARMS.name };
      bestD = 0;
    }
    if (shop.open && Math.min(atCounter, atHatch) > 2) shop.close();
    if (Math.hypot(GARAGE_SITE.door.x - pos.x, GARAGE_SITE.door.z - pos.z) < 1.3) {
      best = { id: 'garage', label: 'Garage' };
      bestD = 0;
      garageAt = 'city';
      garageTab = 'model';
    }
    // Degen's own garage at home (home.ts): the same menu, by its door on his driveway
    if (Math.hypot(HOME_GARAGE_DOOR.x - pos.x, HOME_GARAGE_DOOR.z - pos.z) < 1) {
      best = { id: 'garage', label: 'Garage' };
      bestD = 0;
      garageAt = 'home';
      garageTab = 'model';
    }
    // ...and his workshop's console (docs/workshop-plan.md): the same menu, opened on its kit, the car on the lift
    if (Math.hypot(HOME_WORKSHOP_DOOR.x - pos.x, HOME_WORKSHOP_DOOR.z - pos.z) < 1) {
      best = { id: 'garage', label: 'Workshop' };
      bestD = 0;
      garageAt = 'workshop';
      garageTab = 'kit';
    }
    // The clubhouse's door, at Riverside Raceway
    if (!drive.active && Math.hypot(KART2_PLACE.door.x - pos.x, KART2_PLACE.door.z - pos.z) < 1.4) {
      best = { id: 'karts', label: 'Clubhouse' };
      bestD = 0;
    }
    // The trainer's counter, at the Fight Club
    if (!drive.active && Math.hypot(TRAINER.x - pos.x, TRAINER.z - pos.z) < 1.4) {
      best = { id: 'trainer', label: 'Trainer' };
      bestD = 0;
    }
    // A sparring partner waiting on the street (brawlsite.ts)
    const sp = drive.active ? null : partners?.near(pos.x, pos.z);
    if (sp) {
      best = { id: `spar:${sp.id}`, label: `Spar · ${sp.name}` };
      bestD = 0;
    }
    let placeD = Infinity;
    if (!drive.active) {
      // (and the snack bars, the inventory chunk's; the nearest, where two are close: a lift's Up and Down doors)
      let near = 1;
      for (const p of hotbar ? [...d.places(), ...hotbar.doors] : d.places()) {
        const pd = Math.hypot(p.x - pos.x, p.z - pos.z);
        if (pd < near) {
          near = placeD = pd;
          best = { id: `place:${p.id}`, label: p.label };
          bestD = 0;
        }
      }
    }
    // The hire boat's ladder by Downtown's landing (river plan step 4c)
    if (!drive.active && Math.hypot(HIRE.door.x - pos.x, HIRE.door.z - pos.z) < 1) {
      best = { id: 'boat', label: 'Take a boat' };
      bestD = 0;
    }
    // The hangar office's door at the airport, and the door into Northgate Air Base's hangar
    for (const [at, dr] of [
      ['airport', HANGAR_DOOR],
      ['base', BASE_HANGAR_DOOR],
    ] as const)
      if (Math.hypot(dr.x - pos.x, dr.z - pos.z) < 1.2) {
        best = { id: 'hangar', label: 'Hangar' };
        bestD = 0;
        if (!hangarUI.open) hangarAt = at;
      }
    // Your car or kart, or your aircraft: whichever is nearer
    const carD = garageUI.open ? Infinity : drive.nearCar(pos.x, pos.z);
    const planeD = hangarUI.open ? Infinity : fly.near(pos.x, pos.z);
    if (Math.min(carD, planeD) < 0.75) {
      best = carD <= planeD ? { id: 'car', label: drive.nearLabel(pos.x, pos.z) } : { id: 'plane', label: fly.label };
      bestD = 0;
    }
    // (inside the Brook & Lantern its door's "Enter" isn't asked: he's in)
    const inThePub = inPub(pos.x, pos.z);
    for (const door of ALL_DOORS) {
      if (inThePub && door.id === 'brook') continue;
      const dd = Math.hypot(door.x - pos.x, door.z - pos.z);
      if (dd < bestD) {
        bestD = dd;
        best = { id: door.id, label: DOOR_LABEL[door.id] ?? ('label' in door ? (door.label as string) : null) ?? root.querySelector(`[data-pin="${door.id}"] .city-pin-title`)?.textContent ?? door.id };
      }
    }
    // A free bench to sit on (moments.ts); seated, standing up
    if (seated()) best = { id: 'stand', label: 'Stand up' };
    else if (!drive.active) {
      // (a seat in his house wins over the house's own prompts when it's the nearer: the office's chair by its desk)
      const hs = nearestHomeSeat();
      if (hs && (!best || ((best.id.startsWith('place:home:') || best.id.startsWith('place:deed:')) && hs.d < placeD))) best = { id: 'bench', label: 'Sit' };
      else if (!best && (nearestBench() || cxSeat(pos.x, pos.z, pos.y, MOMENT.stand.bench) || (inThePub && pubSeatNear(pos.x, pos.z)))) best = { id: 'bench', label: 'Sit' };
    }
    // (down in Tallow Row, only its own ways: nothing up in the street over it)
    if (DEEP.on) {
      const p = d.places().find((q) => Math.hypot(q.x - pos.x, q.z - pos.z) < 1);
      best = p ? { id: `place:${p.id}`, label: p.label } : null;
    }
    // Carrying a crate: set it down (where it's going, or anywhere)
    if (carrying) best = carrying.stage === 'carry' ? { id: 'put', label: Math.hypot(carrying.to.x - pos.x, carrying.to.z - pos.z) < PUT_R ? (carrying.dir === 'load' ? 'Load the car' : 'Unload here') : 'Put it down' } : null;
    if (best?.id !== near?.id || best?.label !== near?.label) {
      near = best;
      prompt.hidden = !near;
      if (near) prompt.querySelector('[data-walk-label]')!.textContent = OWN_LABEL.has(near.id) || near.id.startsWith('place:') || near.id.startsWith('spar:') ? near.label : `Enter ${near.label}`;
    }
  }

  return {
    /** Use a snack or a boost from the hub's Bag tab (docs/header-plan.md): the hotbar's own use, where it works */
    useItem(id: import('./catalog').ItemId) {
      void (hotbar ? hotbar.use(id) : loadHotbar().then(() => hotbar?.use(id)));
    },
    /** For the headless checks (index.ts `__city`, `?fps`): a race at the kart park, the kart game fetched first */
    race: (setup: RaceStart) => loadKarts().then(() => startKart(setup)),
    /** First person (the arcade asks: pool's shots are then played down the cue) */
    get firstPerson() {
      return firstPerson;
    },
    get active() {
      return active;
    },
    get position() {
      return pos;
    },
    get facing() {
      return face;
    },
    get looking() {
      return locked();
    },
    /** Driving your car? */
    get driving() {
      return drive.active;
    },
    /** For the headless checks (scripts/walk-smoke.mjs `exits-*`): the drive (its `bring()`, `height`, `vehicle`) */
    get drive() {
      return drive;
    },
    /** Flying your aircraft? */
    get flying() {
      return fly.active;
    },
    /** ...and off the ground? */
    get airborne() {
      return fly.active && !fly.state.ground;
    },
    /** In a kart at the kart park? */
    get karting() {
      return karts.active;
    },
    /** In the ring at the Fight Club? */
    get fighting() {
      return fighting();
    },
    /** Your aircraft: where it stands (home in the hangar, or wherever you landed it), or flies */
    get plane() {
      const s = fly.state;
      return { x: s.x, z: s.z, away: fly.away };
    },
    /** On foot (not driving, flying, karting, fighting or riding): free to take a taxi or travel */
    get onFoot() {
      return active && !drive.active && !fly.active && !boating() && !karts.active && !fighting() && !ride;
    },
    /** At the wheel of your car, bike or kart, your aircraft or the hire boat (M opens the world map there too) */
    get atWheel() {
      return active && (drive.active || fly.active || boating());
    },
    /** In a taxi or on the metro */
    get riding() {
      return !!ride;
    },
    /** Start a ride (on foot only: false otherwise), or end it (null: Degen stands where the ride left him) */
    setRide(r: Ride | null) {
      if (r && (busy())) return false;
      ride = r;
      keys.clear();
      jumpHeld = false;
      setAim(false);
      if (r) {
        // (the ride has him: the moment that got him in is over, and a crate is put away)
        moments.cancel();
        dropCrate();
        // (every ride starts near, looking ahead: views.ts)
        startRide();
      }
      for (const b of rideViewBtns) b.hidden = !r;
      if (r && locked()) document.exitPointerLock();
      root.classList.toggle('is-riding', !!r);
      if (!r) hero.g.visible = hero.ring.visible = !firstPerson;
      return true;
    },
    /**
     * Bring my car (the world map, growth plan Phase 8): to the nearest lane round you, facing the way it
     * runs, clear of the traffic. False if you're driving it, or there's no road within reach
     */
    bringCar() {
      if (drive.active) return false;
      let best: { x: number; z: number; yaw: number; d: number } | null = null;
      for (const sp of SPOTS) {
        const d = Math.hypot(sp.x - pos.x, sp.z - pos.z);
        // (at street level: never up on the raised highway or a ramp)
        if (d > 45 || d < 3 || sp.y > 0.05 || (best && d >= best.d)) continue;
        if ([...bodies.cars, ...bodies.others].some((c) => Math.hypot(c.x - sp.x, c.z - sp.z) < 7)) continue;
        const dir = pointOn(ROUTES[sp.r], sp.p, 0).dir;
        best = { x: sp.x, z: sp.z, yaw: Math.atan2(-dir[1], dir[0]), d };
      }
      return !!best && drive.bring(best.x, best.z, best.yaw);
    },
    /** A cut scene has the picture (cutscenes.ts): everything held let go, Degen and his hands out of it; and back as he was */
    stage(on: boolean) {
      if (!active) return;
      if (on) {
        still(false);
        endJoy();
        clearPedals();
        staged = { g: hero.g.visible, ring: hero.ring.visible };
        hero.g.visible = hero.ring.visible = false;
        combat.view(0, 0, { firstPerson: false, aim: false, move: 0, phase: 0, run: 0, air: 0 });
        fistsView?.hide();
      } else if (staged) {
        hero.g.visible = staged.g;
        hero.ring.visible = staged.ring;
        staged = null;
      }
    },
    /** Stand Degen somewhere else at once, looking the way he faces (fast travel, the end of a taxi or metro ride) */
    placeAt(at: { x: number; z: number; yaw: number; y?: number; seat?: { x: number; z: number; h: number } }) {
      if (busy()) return false;
      // (`y`: up somewhere, the sky deck's floor over the slab: the lift)
      pos.set(at.x, groundAt(at.x, at.z, at.y === undefined ? 0 : SLAB + at.y), at.z);
      vel.set(0, 0);
      vy = 0;
      grounded = true;
      over = slide = null;
      climbTurn = camSwing = 0;
      climbCam = null;
      dropMoment();
      yaw = at.yaw;
      face = yaw + Math.PI;
      pitch = firstPerson ? -0.05 : 0.35;
      pivot.set(0, 0, 0);
      camDist = zoom;
      keys.clear();
      near = null;
      prompt.hidden = true;
      // (`seat`: sat down on it now, as at his desk at home, standing up beside it where he was put: the sims' rigs)
      // (and the view on him there as on any seat, a three-quarter view from the side with room: left behind him, the
      // rig's seat back filled the screen once its card was shut)
      if (at.seat) {
        const mk = chairMark({ x: at.seat.x, z: at.seat.z, ry: face, h: at.seat.h }, { x: pos.x, z: pos.z }, pos.y);
        moments.sit(mk);
        pickBenchYaw(mk);
        yaw = benchYaw;
      }
      d.touched();
      return true;
    },
    /** Your car, if it's out of the garage: where it is, its model, and whether you're in it */
    get car() {
      const st = drive.carState;
      return st ? { x: st.x, z: st.z, yaw: st.yaw, model: drive.model, driving: drive.inCar, speed: st.speed } : null;
    },
    /** A taxi at the kerb (taxi.ts): walk him up to its door and in (moments.ts), then `go` (the ride) */
    boardAt(v: { x: number; z: number; yaw: number; W: number }, go: () => void) {
      if (!active || drive.active || fly.active || boating() || karts.active || fighting() || ride || moments.active || over || slide || emote || carrying) return false;
      contact?.reset();
      moments.start(sideMark('car', v, MOMENT.car.seat), go, pos.x, pos.z);
      return true;
    },
    /**
     * Carry a crate of goods (the business card's Load / Unload, moments.ts): from one of your places (`at`) to
     * your car's boot, or the other way; `done` moves the goods once it's set down there. False if he can't now.
     */
    carry(dir: 'load' | 'unload', at: { x: number; z: number }, done: () => void) {
      const c = drive.carState;
      if (!c || !active || drive.active || fly.active || boating() || karts.active || fighting() || ride || moments.active || over || slide || emote || carrying) return false;
      if (combat.armed) combat.toggleHolster();
      const fx = Math.cos(c.yaw);
      const fz = -Math.sin(c.yaw);
      const back = CARS[drive.model].L / 2 + 0.35;
      const boot = { x: c.x - fx * back, z: c.z - fz * back };
      let from = dir === 'load' ? at : boot;
      // (standing on the spot already: the crate just ahead of him)
      if (Math.hypot(from.x - pos.x, from.z - pos.z) < 0.6) from = { x: pos.x + Math.sin(face) * 0.6, z: pos.z + Math.cos(face) * 0.6 };
      carrying = { dir, to: dir === 'load' ? boot : at, stage: 'pick', done };
      contact?.reset();
      moments.start(crateMark('pick', from, pos.x, pos.z, groundAt(from.x, from.z, pos.y), (bx, bz) => blocked(bx, bz, pos.y)), () => (crateUp = true), pos.x, pos.z);
      return true;
    },
    onKey: (e: KeyboardEvent, down: boolean) => (dead ? false : onKey(e, down)),
    update,
    groundAt,
    rayWorld,
    /** Killed (online PvP): out of whatever he's in and gone from sight, the camera on where he fell */
    die(cam: DeathCam) {
      if (!active) return;
      if (dead) return void (dead = cam);
      still(false);
      hideCard();
      quitGolf();
      if (karts.active) leaveKart();
      if (fighting()) leaveFight();
      if (drive.active) {
        const out = drive.exit();
        if (out) pos.set(out.x, groundAt(out.x, out.z), out.z);
      }
      if (fly.active) fly.abandon(loadPlane());
      if (boating()) boat!.abandon();
      endJoy();
      clearPedals();
      dropMoment();
      over = slide = emote = climbCam = null;
      cabinetView = null;
      vel.set(0, 0);
      vy = 0;
      combat.setDown(true);
      root.classList.remove('is-fists', 'is-guard');
      camera.fov = fov = baseFov;
      camera.updateProjectionMatrix();
      dead = cam;
    },
    /** Back on his feet at a place (the server's pick) */
    rise(at: { x: number; z: number; yaw: number; y?: number }) {
      dead = null;
      combat.setDown(false);
      if (!active) return;
      hero.g.visible = hero.ring.visible = !firstPerson;
      this.placeAt(at);
    },
    /** The rifle and target practice (the Profile panel and multiplayer talk to it) */
    combat,
    /** Dress Degen in a new outfit (the wardrobe) */
    setLook(o: Outfit) {
      outfit = o;
      const vis = hero.g.visible;
      d.scene.remove(hero.g);
      // The gun moves to the new body; only the old body's geometry and bones go
      combat.gun.removeFromParent();
      hero.dispose();
      Object.assign(hero, playerDegen(o));
      hero.g.scale.setScalar(SCALE);
      hero.g.visible = vis;
      hero.torso.add(combat.gun);
      if (play) hero.torso.add(play.held);
      d.scene.add(hero.g);
      combat.setOutfit(o);
      fistsView?.setOutfit(o);
      cueHands?.setOutfit(o);
      dartHands?.setOutfit(o);
      bowlHands?.setOutfit(o);
    },
    /** Made again in what he's wearing (his model has just loaded: playerfig.ts) */
    remake() {
      this.setLook(outfit);
    },
    playEmote(id: string) {
      emote = { id, t: 0 };
    },
    set layer(f: (P: BodyPose, dt: number) => boolean) {
      layer = f;
    },
    /** The emote under way, if any (for the headless checks: the club's dance begun) */
    get emoting() {
      return emote?.id ?? null;
    },
    /** The motion capture and its animator module, once they're in (remote.ts: other players move on it too) */
    get motion() {
      return anim && mocapData && onFoot ? { anim, data: mocapData, onFoot } : null;
    },
    /** What other players need to see of us, for the game server */
    /** The motion capture: loading, on, or failed to fetch (the ?fps readout) */
    get mocap() {
      return mocapState;
    },
    netState() {
      const mode: Mode = ride ? 'ride' : fly.active ? 'fly' : karts.active ? 'kart' : drive.active || boating() ? 'drive' : fighting() || golf?.active || cabinetView || play ? 'fight' : 'walk';
      // In a vehicle the others see it (docs/multiplayer-plan.md "What others see"): its heading and height, not his
      const v = fly.active ? fly.state : boating() ? boat!.state : karts.active ? karts.sim?.player : drive.active ? drive.state : null;
      if (!v) return { pos, face, pitch, speed: speedNow, air: !grounded, run: runAmt > 0.5, aim: aimNow, mode, gear: false, low: crouched || !!slide };
      const y = fly.active ? fly.state.y : boating() ? WATER_Y : karts.active ? (karts.sim?.player.y ?? pos.y) : pos.y;
      netPos.set(pos.x, y, pos.z);
      return { pos: netPos, face: v.yaw + Math.PI / 2 /* protocol.ts `vehFace()`, written out: the boot's code needn't hold the protocol */, pitch, speed: speedNow, air: fly.active && !fly.state.ground, run: false, aim: false, mode, gear: fly.active && fly.state.gear, low: false };
    },
    /** His own vehicles, for everyone else to draw: the one he's in, and those left parked (multiplayer.ts `vehicleOf()`) */
    own: drive,
    /** Your kart, its model and paint */
    myKart: () => d.game.save().karts,
    /** Something of the other players' in his way (their parked cars) */
    set others(f: typeof theirs) {
      theirs = f;
    },
    /** The server put us back (we moved somewhere impossible); only on foot (a car, a kart, an aircraft or a ride says where Degen is) */
    fix(x: number, y: number, z: number) {
      if (busy()) return;
      pos.set(x, y, z);
      vel.set(0, 0);
    },
    /** Start walking; `spawn` puts Degen somewhere else (the kart park's gate from its panel) */
    /**
     * Into walk mode: at the walk's start, `?spawn=`, or `spawn`; `seat` given, sat on it already (a bench's middle and
     * the way its sitter faces, `h` its seat over the ground: waking on his sofa at home, docs/spawn-plan.md), up off
     * it with `standUp()` or the first push of the keys
     */
    enter(spawn?: { x: number; z: number; yaw: number; y?: number }, seat?: { x: number; z: number; ry: number; h: number; back?: number; stand?: { x: number; z: number } }, first = false) {
      active = true;
      // A few steps back from the doors, so the arcade tower fills the view
      pos.copy(SPAWN).add(new THREE.Vector3(Math.sin(SPAWN_YAW), 0, Math.cos(SPAWN_YAW)).multiplyScalar(WALK_SPAWN.back));
      vel.set(0, 0);
      vy = 0;
      grounded = true;
      face = 0;
      yaw = SPAWN_YAW;
      crouched = false;
      slide = null;
      over = null;
      climbTurn = camSwing = 0;
      climbCam = null;
      emote = null;
      dropMoment();
      // ?spawn=x,z[,yaw[,y]] in the address: start walking somewhere else (for checking a place on real devices); `y`,
      // how high, picks the floor where floors stand over one another (Degen's house upstairs: home.ts)
      const at = new URLSearchParams(location.search).get('spawn')?.split(',').map(Number);
      if (at && at.length >= 2 && at.every(Number.isFinite)) {
        pos.set(at[0], groundAt(at[0], at[1], at[3] ?? 0), at[1]);
        if (at.length > 2) yaw = at[2];
      }
      if (spawn) {
        // (`y`: up on a floor over the slab, as `placeAt()`: Starlight Mall's station in the Skywalk)
        pos.set(spawn.x, groundAt(spawn.x, spawn.z, spawn.y === undefined ? 0 : SLAB + spawn.y), spawn.z);
        yaw = spawn.yaw;
      }
      // (his body facing the way the camera looks: the place in front of him, not always the same way)
      face = yaw + Math.PI;
      // Over the shoulder by default; V (or the Controls panel) swaps to first person
      // (`first`: Multiplayer starts in first person, looking straight ahead)
      pitch = first ? 0 : 0.35;
      zoom = camDist = homeZoom();
      pivot.set(0, 0, 0);
      setFirstPerson(first);
      baseFov = camera.fov;
      fov = camera.fov;
      hero.g.visible = hero.ring.visible = true;
      if (seat) {
        const y = groundAt(seat.x, seat.z, pos.y);
        const mk = seat.stand ? chairMark(seat, seat.stand, y) : seatMark(seat, y);
        pos.set(mk.x, y, mk.z);
        face = mk.face;
        // (on the sofa the camera's in front of him, looking back at him on it: behind him is the sofa's back and the
        // wall; at a desk it's over his shoulder, looking at what he's at; once he's up it swings round behind him,
        // `wakeYaw`)
        wakeYaw = spawn?.yaw ?? wrap(mk.face - Math.PI);
        wakeLeft = WAKE_SWING;
        // (at the desk, nearly side on, him in profile and the screens beside him: straight behind, the chair's tall
        // back hid him; from higher up, the view looked down past him at the floor)
        yaw = seat.stand ? wrap(wakeYaw + 1.2) : wrap(mk.face + 0.35);
        moments.sit(mk);
      } else wakeYaw = null;
      hotbar?.reset();
      void loadHotbar();
      void loadFists();
      root.dataset.mode = 'walk';
    },
    /** Up off the seat he was sat on as walking started (`enter()`'s `seat`), if he's still on it */
    standUp() {
      if (moments.active && moments.phase === 'hold' && moments.mark?.kind === 'bench') moments.release();
    },
    exit() {
      dead = null;
      combat.setDown(false);
      hideCard();
      lastMode = null;
      boosts.clear();
      hotbar?.paintBoosts();
      root.classList.remove('has-nitro');
      // Leaving walk mode on a ride: it ends where it is
      if (ride) {
        const r = ride;
        ride = null;
        r.end();
      }
      // Leaving walk mode in the car: it stays parked where it is
      if (drive.active) getOut();
      // In your aircraft: it stays where it stands if it's down, else it goes home to the hangar
      if (fly.active) {
        if (fly.canLeave) leavePlane();
        else fly.abandon(loadPlane());
      }
      hangarUI.close();
      // (the fists down)
      fists?.brawl.cancel();
      partners?.hide();
      mouseBlock = fistsShown = false;
      letGoGuard();
      guardAmt = wholeAmt = 0;
      root.classList.remove('is-fists', 'is-guard');
      // On the water: the hire boat goes home
      boat?.abandon();
      // ...and a kart race is abandoned too
      if (karts.active) {
        kartUI.close();
        leaveKart();
      }
      kartUI.close();
      // ...and a fight (a bout is forfeited)
      if (fighting()) {
        fightUI.close();
        leaveFight();
      }
      fightUI.close();
      active = false;
      dropMoment();
      root.classList.remove('is-fp');
      keys.clear();
      jumpHeld = mouseL = mouseR = false;
      setAim(false);
      shop.close();
      garageUI.close();
      hotbar?.close();
      combat.exit();
      endJoy();
      clearPedals();
      near = null;
      prompt.hidden = true;
      hero.g.visible = hero.ring.visible = false;
      if (locked()) document.exitPointerLock();
      camera.fov = baseFov;
      camera.near = baseNear;
      camera.updateProjectionMatrix();
      root.dataset.mode = 'explore';
    },
    /** Esc: the control card first (true if it was up) */
    closeCard: () => hideCard(),
    /** Esc: close the gun store, the garage, the kart or fight menu if one is open, or abandon a kart race or a fight (true if it did) */
    closeShop() {
      return !!hotbar?.close() || shop.close() || garageUI.close() || hangarUI.close() || kartUI.close() || abandonKart() || fightUI.close() || quitFight() || quitGolf();
    },
    /** The hub opened: Degen stands still, the mouse is freed */
    pause() {
      still();
    },
    /** True if Esc was used to free the mouse (so it shouldn't also stop walking). */
    /** Ease the camera onto a view (an arcade cabinet's screen, arcade-ui.ts) and hold it there; null lets it go back.
     * `hero`: he stays in the shot (at a pool table or the oche, Phase 8); a cabinet's view hides him */
    frameAt(view: { eye: { x: number; y: number; z: number }; at: { x: number; y: number; z: number }; cue?: CueStance; table?: TableRect; dart?: DartStance; bowl?: BowlStance } | null, hero = false) {
      // (a game opening: the trigger and the sight let go; the frame keeps the gun put away while it's on)
      if (view && !cabinetView) {
        combat.trigger(false);
        combat.trigger(false, true);
        mouseL = false;
        setAim(false);
      }
      cabinetView = view ? { eye: new THREE.Vector3(view.eye.x, view.eye.y, view.eye.z), at: new THREE.Vector3(view.at.x, view.at.y, view.at.z), hero, cue: view.cue ?? null, table: view.table ?? null, dart: view.dart ?? null, bowl: view.bowl ?? null } : null;
      if (view?.cue && !cueMod) void loadCue();
      if (view?.cue && firstPerson && !cueHands) void loadCueHands();
      if (view?.dart && !dartHands) void loadDartHands();
      if (view?.bowl && !bowlHands) void loadBowlHands();
    },
    /** A game on foot on (laser tag: lasertag-ui.ts) or off (null) */
    play(p: FootPlay | null) {
      if (play) {
        play.trigger(false, false);
        hero.torso.remove(play.held);
      }
      play = p;
      root.classList.toggle('is-tagging', !!p);
      if (p) {
        if (combat.armed) combat.toggleHolster();
        combat.trigger(false);
        combat.trigger(false, true);
        mouseL = false;
        hero.torso.add(p.held);
      }
    },
    releaseMouse() {
      if (locked()) {
        document.exitPointerLock();
        return true;
      }
      return performance.now() - unlockedAt < 250;
    },
  };
}
