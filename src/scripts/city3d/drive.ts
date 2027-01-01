/*
 * Driving your own car, or your kart (walk mode): get in at the vehicle,
 * drive anywhere in the city, get out wherever you stop. drive-sim.ts holds
 * the rules (arcade handling, soft collisions); this is the view: the
 * vehicle on screen, the camera, the speed readout and the engine.
 *
 * - The car lives on the garage's turntable until you first get in; after
 *   that it stays where you leave it (until it's sent home from the garage,
 *   or the page reloads).
 * - The kart stands in the kart park's pits between races (the owner's
 *   call: it can be taken out and driven anywhere too, with Degen seated in
 *   it). It goes back to the pits when a race starts. On the track it rides
 *   the decks and the banking (`track()`, kartpark.ts trackSurfaceAt).
 * - Your motorbike (vehicle plan Phase 7) waits on its stand at the garage;
 *   it rides on the cars' rules tuned as a bike (bike-sim.ts), leaning into
 *   the turns (the whole bike, you with it) and resting on your left foot as
 *   it stops. Its cameras (V): near, far and your helmet's.
 * - All three can be out at once; you're in one at a time.
 * - A joyride (docs/airbase-breakin-plan.md Phase 2): one of the base's tanks, ATVs, jeeps or trucks taken where it
 *   stands (airbaseloans.ts), driven with its own handling, and gone back to its spot as you get out: nothing saved.
 *   Parked, they're soft round you as your own parked vehicles are.
 * - Cameras (V, the gamepad's right stick pressed, the touch View button;
 *   views.ts, docs/views-plan.md): near and far chase cameras that swing in
 *   behind (look around with the mouse, a drag or the right stick; they
 *   settle back behind), and first person: the driver's seat in your car
 *   once it's fitted out (carride.ts `eye()`; the roof camera stands in
 *   until then), the helmet on your bike, the seat in your kart. Every time
 *   you get in it starts near.
 * - Your car fitted out (carride.ts, the cars' fine-detail chunk) rides its
 *   own springs, turns its steering wheel and needles, swings its door, lays
 *   its skid marks and its lamps' pools (`ride()`); the kart, and your car
 *   until then, lean on the drawn-on roll and pitch here.
 * - Traffic stops for you (`walker` in life.ts reaches further in a car);
 *   you bump softly off other cars and people, never through them. A vehicle
 *   you leave parked in the road is a `stopper` (life.ts, the polish plan's
 *   Phase 6): the traffic queues behind it and toots once; a car held out of
 *   sight too long is put back on the road elsewhere.
 * - The handling comes from the model's numbers with the garage's mods on
 *   (`stats()`, carStatsOf in tycoon.ts), tuned again every time you get
 *   in, so an upgrade bought while the car was parked counts at once.
 */
import * as THREE from 'three';
import { type Degen, type Outfit } from './character';
import { playerDegen, playerIn } from './playerfig';
import type { Sfx } from './combat';
import { CARS, createCar, type Car } from './cars';
import { createBike } from './bikes';
import { tankGroup } from './airbasevehicles3d';
import { LOAN_DRIVE, LOAN_NAME, loanCircles, nearestLoan, parkedLoansNear, setTaken, type Loan } from './airbaseloans';
import type { CarId } from './vehicleids';
import { inWorld } from './carinside';
import { bankRoll, carLights, circles, gearOf, motorOf, newCar, newSignal, reachOf, skidding, stepCar, tune, type CarState, type DriveInput, type DriveTune, type TurnSignal } from './drive-sim';
import { EXITS_NEW } from './exitswitch';
import { blinkOn } from './traffic';
import { DECK_WALLS, departuresSurface } from './airfield';
import { viaWallsNear } from './viaground';
import { BARRIER_WALLS, swingAt } from './swingbridge';
import type { Garage } from './garage';
import type { Kart } from './karts';
import type { Bike } from './bikes';
import { BIKES, BIKE_DRIVE, BIKE_VOICE, type BikeId, type MyBike } from './mybike';
import { footDown, restLean, stepLean, tuneBike } from './bike-sim';
import { bodies, stoppers } from './life';
import { DRIVE, FEEL, STOCK_LOOK, VOICE, type MyCar, type PlayerCar, type Voice } from './mycar';
import { KART_FEEL, KART_SIZE, type KartId } from './mykart';
import { CHASE, chaseDistance, nextView, START_VIEW, type ViewId } from './views';
import type { Box } from './solids';
import { LENS } from './lens';
import { fovShift } from './settings';
import { settings as storedSettings } from './settings-store';

export interface DriveDeps {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  root: HTMLElement;
  garage: Garage;
  /** Your saved car (model and paint) */
  myCar(): MyCar;
  /** A model's 0..1 handling with its mods on (carStatsOf in tycoon.ts: a car's or a bike's) */
  stats(model: PlayerCar | BikeId): { speed: number; accel: number; grip: number };
  /** Your saved motorbike (vehicle plan Phase 7) */
  myBike(): MyBike;
  /** Your kart in the pits (kart.ts): where it stands when it's home, taking it out, and bringing it back; its handling */
  kart: {
    home(): { x: number; z: number; yaw: number } | null;
    takeOut(): { kart: Kart; model: KartId; name: string; x: number; z: number; yaw: number } | null;
    bringBack(): void;
    stats(model: KartId): { speed: number; accel: number; grip: number };
  };
  /** What Degen wears (the kart's driver is a seated Degen in the same look) */
  outfit(): Outfit;
  /** The kart track's surface under a point (height and banking), if it's on the track at about this height */
  track(x: number, z: number, yNow: number): { y: number; roll: number } | null;
  /** Every solid box in the city (landmarks, placed buildings) */
  /** The solid boxes within `reach` of a point (the collision grid's answer; everything the car could touch this step) */
  solids(x: number, z: number, reach: number): Box[];
  /** The ground's height (the raised blocks and sidewalks) */
  /** The ground under a point (`y`: how high the car is, for ground with a level over another: the airport's deck) */
  groundAt(x: number, z: number, y?: number): number;
  /** How far the camera can sit from a point along a direction before something's in the way */
  cameraRoom(from: THREE.Vector3, dir: THREE.Vector3, want: number): number;
  /** Is a spot free for Degen to stand on (getting out)? */
  free(x: number, z: number): boolean;
  sfx(kind: Sfx, gain?: number): void;
  /** The engine's note: revs 0..1 (negative: off), its voice by what you're in (sound.ts) */
  engine(revs: number, voice?: Voice, load?: number): void;
  /** The tyres' screech while sliding, 0..1 (0 is silent) */
  tyres(level: number): void;
  bounds: Box;
  /** prefers-reduced-motion: no camera shake on bumps, no speed widening of the view */
  reduced?: boolean;
}

const damp = (k: number, dt: number) => 1 - Math.exp(-k * dt);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** How long the door stays open as you get out, before it shuts behind you (seconds) */
const DOOR_HOLD = 0.9;
/** Tiles per second to km/h (a tile is about 1.8 m) */
const KMH = 1.8 * 3.6;

/** Under reduced motion the swing bridge never swings (swingbridge.ts) */
const STILL = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function createDrive(d: DriveDeps) {
  const { camera, root } = d;
  const hud = root.querySelector<HTMLElement>('[data-drive-hud]')!;
  const speedEl = hud.querySelector<HTMLElement>('[data-drive-speed]')!;
  const gearEl = hud.querySelector<HTMLElement>('[data-drive-gear]')!;

  /** A vehicle out in the city: the car (off the turntable), the kart (out of the pits) or the bike (off its stand) */
  interface Out {
    kind: 'car' | 'kart' | 'bike';
    name: string;
    model: PlayerCar | KartId | BikeId | CarId | 'tank';
    /** A joyride's: the base's vehicle it is (drive.ts takes it back as you get out), its handling and its engine */
    loan?: Loan;
    fixed?: DriveTune;
    voice?: Voice;
    /** Your bike, for its rider's pose and the helmet's eye */
    bike?: Bike;
    /** How far over it leans (the bike's: positive to its right) */
    lean?: number;
    group: THREE.Group;
    drive(dist: number, steer: number): void;
    dispose(): void;
    seat?(degen: Degen | null, from?: number): void;
    /** Your car, for its hooks once it's fitted out (carride.ts: `ride` says it leaned the body itself, `eye` is the seat's view) */
    car?: Car;
    /** Its lights: the car's, the bike's (its indicators too) and the kart's rear light (the brakes and reverse only) */
    lights?(brake: boolean, reverse: boolean, turn: 'L' | 'R' | null): void;
    state: CarState;
    tune: DriveTune;
    holder: THREE.Group;
    /** Where it sits: the ground or the track's deck, and the banking's tilt */
    y: number;
    bank: number;
    /** The roof camera's height and how far forward it sits */
    roof: number;
    roofFwd: number;
    /** How far below level the seat camera looks, 6 ahead (your kart's: kartframe.ts `EYE_DIP`; the roof camera's 0.35) */
    dip?: number;
    /** Its entry in the traffic's `stoppers` (life.ts): on while it's parked, moved with it */
    stop: (typeof stoppers)[number];
  }
  let car: Out | null = null;
  let kart: Out | null = null;
  let bike: Out | null = null;
  /** A joyride (only ever while you're in it) */
  let loan: Out | null = null;
  /** The one being driven */
  let out: Out | null = null;
  const active = () => !!out;
  /** The seated Degen for the kart, made once */
  let driver: Degen | null = null;
  let driverIs = '';
  /** Locked (a countdown): no throttle or steering, handbrake on */
  let frozen = false;
  /** The camera (V; views.ts): near, far, first person (the seat, the helmet; the roof's until your car's fitted out) */
  let view: ViewId = START_VIEW;
  // (the city's own near plane, not whatever the camera has now: City view and the walk move theirs, lens.ts)
  const near0 = LENS.base;
  let camYaw = 0;
  let lookYaw = 0;
  let lookPitch = 0;
  let lookIdle = 0;
  let shake = 0;
  let roll = 0;
  let pitch = 0;
  let lastSpeed = 0;
  let fov = 60;
  /** The lights' memory (the indicators' hold), the clock for the flash, the horn's last toot */
  const signal: TurnSignal = newSignal();
  let clock = 0;
  let lastHorn = -1;
  const camPos = new THREE.Vector3();
  const pivot = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const at = new THREE.Vector3();
  let camReady = false;
  /** In your car's driver's seat (its view): the root's `in-seat`, where the dials are in shot (walk.css moves the Get out prompt off them) */
  let seated = false;

  function tuneOf(v: Out): DriveTune {
    if (v.fixed) return v.fixed;
    if (v.kind === 'car') {
      const s = CARS[v.model as PlayerCar];
      return tune(d.stats(v.model as PlayerCar), { L: s.L, W: s.W, wheelbase: s.axles[1] - s.axles[0] }, FEEL[v.model as PlayerCar]);
    }
    if (v.kind === 'bike') return tuneBike(d.stats(v.model as BikeId), v.model as BikeId);
    // A kart: small, quick off the line, a little slower than a race pace on the open road, with a feel of its own (mykart.ts)
    const k = d.kart.stats(v.model as KartId);
    return tune({ speed: k.speed * 0.8, accel: k.accel, grip: k.grip }, KART_SIZE, KART_FEEL);
  }

  /** A fresh stopper for a vehicle taken out: about half its length round its middle, once it's tuned (`take()`) */
  const newStop = (): Out['stop'] => ({ x: 0, z: 0, y: 0, r: 0, on: false, parked: true });
  /** A vehicle taken out: tuned, its stopper sized and joined to the traffic's, placed */
  function take(v: Out) {
    v.tune = tuneOf(v);
    v.stop.r = Math.min(1, v.tune.L / 2);
    stoppers.push(v.stop);
    place(v);
    return v;
  }
  /** A vehicle sent home: out of the traffic's way */
  function unstop(v: Out) {
    const k = stoppers.indexOf(v.stop);
    if (k >= 0) stoppers.splice(k, 1);
  }
  /** The parked vehicles' footprints as circles (for walking round them) */
  const parkedCircles = () => [car, kart, bike].flatMap((v) => (v && v !== out ? circles(v.state, v.tune) : []));
  const outs = () => [car, kart, bike].filter((v): v is Out => !!v);
  /** The base's vehicles parked near a point, as circles (walked and driven round, as your own parked ones) */
  const loanCirclesNear = (x: number, z: number, reach: number) => parkedLoansNear(x, z, reach).flatMap(loanCircles);

  function place(v: Out) {
    const s = v.state;
    v.holder.position.set(s.x, v.y, s.z);
    v.holder.rotation.y = s.yaw;
    // The traffic stops short of it while it's parked (life.ts stoppers), at its height
    v.stop.x = s.x;
    v.stop.z = s.z;
    v.stop.y = v.y;
    v.stop.on = v !== out;
    // (a parked bike rests on its side stand, a touch over to its left)
    v.group.rotation.set((v === out ? roll : v.kind === 'bike' ? restLean(v.model as BikeId) : 0) + v.bank, 0, v === out ? pitch : 0);
  }

  /** Your motorbike off its stand at the garage (vehicle plan Phase 7) */
  function takeBike(): Out | null {
    const taken = d.garage.takeOutBike();
    if (!taken) return null;
    const model = d.myBike().model;
    const holder = new THREE.Group();
    d.scene.add(holder);
    holder.add(taken.bike.group);
    taken.bike.group.position.set(0, 0, 0);
    const spec = BIKES[model];
    const v: Out = {
      kind: 'bike',
      name: spec.name,
      model,
      bike: taken.bike,
      lean: restLean(model),
      group: taken.bike.group,
      drive: (dist, steer) => taken.bike.drive(dist, steer),
      dispose: () => taken.bike.dispose(),
      lights: (brake, reverse, turn) => taken.bike.lights(brake, reverse, turn),
      seat: (deg) => taken.bike.seat(deg),
      state: newCar(taken.x, taken.z, taken.yaw),
      tune: {} as DriveTune,
      holder,
      y: d.groundAt(taken.x, taken.z),
      bank: 0,
      roof: taken.bike.eye.y,
      roofFwd: taken.bike.eye.x,
      stop: newStop(),
    };
    return take(v);
  }

  /** The kart out of the pits, standing where it was shown */
  function takeKart(): Out | null {
    const taken = d.kart.takeOut();
    if (!taken) return null;
    const holder = new THREE.Group();
    d.scene.add(holder);
    holder.add(taken.kart.group);
    taken.kart.group.position.set(0, 0, 0);
    const v: Out = {
      kind: 'kart',
      name: taken.name,
      model: taken.model,
      group: taken.kart.group,
      drive: (dist, steer) => taken.kart.drive(dist, steer),
      dispose: () => taken.kart.dispose(),
      lights: (brake, reverse, turn) => taken.kart.lights?.(brake, reverse, turn),
      seat: (deg) => taken.kart.seat(deg),
      state: newCar(taken.x, taken.z, taken.yaw),
      tune: {} as DriveTune,
      holder,
      y: d.groundAt(taken.x, taken.z),
      bank: 0,
      // (the seat camera at his eyes: kartframe.ts `eyeOf()`)
      roof: taken.kart.eye.y,
      roofFwd: taken.kart.eye.x,
      dip: taken.kart.eyeDip,
      stop: newStop(),
    };
    return take(v);
  }
  function takeCar(): Out | null {
    const taken = d.garage.takeOut();
    if (!taken) return null;
    const model = d.myCar().model;
    const holder = new THREE.Group();
    d.scene.add(holder);
    holder.add(taken.car.group);
    taken.car.group.position.set(0, 0, 0);
    const spec = CARS[model];
    const v: Out = {
      kind: 'car',
      name: spec.name,
      model,
      group: taken.car.group,
      drive: (dist, steer) => taken.car.drive(dist, steer),
      dispose: () => taken.car.dispose(),
      lights: (brake, reverse, turn) => taken.car.lights(brake, reverse, turn),
      // (you at the wheel once the car's been fitted out: carcabin.ts, after the boot)
      seat: (deg, from) => taken.car.seat?.(deg, from),
      car: taken.car,
      state: newCar(taken.x, taken.z, taken.yaw),
      tune: {} as DriveTune,
      holder,
      y: d.groundAt(taken.x, taken.z),
      bank: 0,
      roof: spec.cabin[1][1] + 0.28,
      roofFwd: spec.cabin[2][0] * 0.6,
      stop: newStop(),
    };
    return take(v);
  }
  /** One of the base's vehicles taken where it stands for a joyride: its body, its handling, no saving */
  function takeLoan(l: Loan): Out {
    const holder = new THREE.Group();
    d.scene.add(holder);
    const base = { name: l.kind === 'atv' ? BIKES.atv.name : LOAN_DRIVE[l.kind].name, loan: l, state: newCar(l.x, l.z, l.yaw), tune: {} as DriveTune, holder, y: d.groundAt(l.x, l.z), bank: 0, stop: newStop() };
    let v: Out;
    if (l.kind === 'atv') {
      const b = createBike('atv', l.paint);
      v = { ...base, kind: 'bike', model: 'atv', bike: b, lean: 0, group: b.group, drive: (dist, steer) => b.drive(dist, steer), dispose: () => b.dispose(), lights: (br, rv, tn) => b.lights(br, rv, tn), seat: (deg) => b.seat(deg), roof: b.eye.y, roofFwd: b.eye.x, fixed: tuneBike(BIKE_DRIVE.atv, 'atv') };
    } else if (l.kind === 'tank') {
      // (you're inside it, out of sight: the camera on its turret's hatch for the first person view)
      const g = tankGroup();
      const D = LOAN_DRIVE.tank;
      v = { ...base, kind: 'car', model: 'tank', group: g, drive: () => {}, dispose: () => g.traverse((o) => void (o as THREE.Mesh).geometry?.dispose()), roof: 2.1, roofFwd: -0.3, fixed: tune(D.stats, D.size, D.feel), voice: 'v8' };
    } else {
      const id: CarId = l.kind === 'jeep' ? 'offroad' : 'truck';
      // (the Mud Buster as your own would be: its doors, its inside, him at its wheel)
      const mine = l.kind === 'jeep';
      const c: Car = createCar(id, l.paint, mine, l.camo ? { ...STOCK_LOOK, livery: 'camo', accent: l.camo } : undefined);
      const spec = CARS[id];
      const D = LOAN_DRIVE[l.kind];
      v = { ...base, kind: 'car', model: id, group: c.group, drive: (dist, steer) => c.drive(dist, steer), dispose: () => c.dispose(), lights: (br, rv, tn) => c.lights(br, rv, tn), roof: spec.cabin[1][1] + 0.28, roofFwd: spec.cabin[2][0] * 0.6, fixed: tune(D.stats, D.size, D.feel), ...(mine ? { car: c, seat: (deg, from) => c.seat?.(deg, from) } : {}) };
    }
    holder.add(v.group);
    v.group.position.set(0, 0, 0);
    setTaken(l.id, true);
    return take(v);
  }
  /** A joyride over: it's gone back to its spot */
  function giveBack(v: Out) {
    unstop(v);
    v.seat?.(null);
    v.dispose();
    v.holder.removeFromParent();
    if (v.loan) setTaken(v.loan.id, false);
    if (loan === v) loan = null;
  }

  /** How far a point is from a vehicle you could get into: parked ones, the turntable's car, the pits' kart */
  function nearest(x: number, z: number): { d: number; kind: 'car' | 'kart' | 'bike'; loan?: Loan } | null {
    let best: { d: number; kind: 'car' | 'kart' | 'bike'; loan?: Loan } | null = null;
    const offer = (dist: number, kind: 'car' | 'kart' | 'bike', l?: Loan) => {
      if (!best || dist < best.d) best = { d: dist, kind, loan: l };
    };
    // (the base's, for a joyride: as a bike or a car, whichever it rides as)
    const nl = out ? null : nearestLoan(x, z);
    if (nl) offer(nl.d, nl.loan.kind === 'atv' ? 'bike' : 'car', nl.loan);
    for (const v of outs()) if (v !== out) offer(Math.min(...circles(v.state, v.tune).map((c) => Math.hypot(c.x - x, c.z - z) - c.r)), v.kind);
    if (!car && d.garage.hasCar) offer(Math.hypot(d.garage.turntable.x - x, d.garage.turntable.z - z) - d.garage.turntable.r, 'car');
    const home = kart ? null : d.kart.home();
    if (home) offer(Math.hypot(home.x - x, home.z - z) - 0.9, 'kart');
    if (!bike && d.garage.hasBike) offer(Math.hypot(d.garage.bikeSpot.x - x, d.garage.bikeSpot.z - z) - 0.5, 'bike');
    return best;
  }

  /** Things to bump softly: nearby traffic and other players' vehicles (two circles each) and people */
  const soft: { x: number; z: number; r: number }[] = [];
  function gatherSoft(s: CarState, y: number) {
    soft.length = 0;
    for (const v of [...bodies.cars, ...bodies.others]) {
      // (only what's at your height: the raised highway's traffic and what's under it never meet)
      if (Math.abs(v.x - s.x) > 8 || Math.abs(v.z - s.z) > 8 || Math.abs(v.y - y) > 1.5) continue;
      const w = v.w * 0.5;
      const reach = v.len / 2 - w;
      const fx = Math.cos(v.yaw);
      const fz = -Math.sin(v.yaw);
      for (const o of [-reach, reach]) soft.push({ x: v.x + fx * o, z: v.z + fz * o, r: w });
    }
    for (const p of bodies.people) {
      if (y > 1 || Math.abs(p.x - s.x) > 5 || Math.abs(p.z - s.z) > 5) continue;
      soft.push({ x: p.x, z: p.z, r: 0.28 });
    }
    // (the base's parked ones you could take: bumped softly, as the traffic)
    if (y < 1) for (const c of loanCirclesNear(s.x, s.z, 8)) soft.push(c);
    return soft;
  }

  /** Out of what you're in: it stops where it is; returns where Degen steps out and which way he faces */
  function stepOut(v: Out) {
    out = null;
    const s = v.state;
    s.speed = s.vx = s.vz = 0;
    s.steer = 0;
    roll = pitch = 0;
    v.seat?.(null);
    place(v);
    hud.hidden = true;
    root.classList.remove('is-driving', 'in-car', 'on-bike', 'in-seat');
    seated = false;
    delete root.dataset.car;
    d.engine(-1);
    d.tyres(0);
    v.lights?.(false, false, null);
    camera.near = near0;
    camera.updateProjectionMatrix();
    if (v.kind === 'car') d.sfx('door');
    // Out of the left door if there's room, else the right, the back or the front
    const fx = Math.cos(s.yaw);
    const fz = -Math.sin(s.yaw);
    const rx = Math.sin(s.yaw);
    const rz = Math.cos(s.yaw);
    const side = v.tune.W / 2 + 0.45;
    const end = v.tune.L / 2 + 0.45;
    const spots: [number, number][] = [
      [s.x - rx * side, s.z - rz * side],
      [s.x + rx * side, s.z + rz * side],
      [s.x - fx * end, s.z - fz * end],
      [s.x + fx * end, s.z + fz * end],
    ];
    const i = Math.max(0, spots.findIndex(([px, pz]) => d.free(px, pz)));
    const [x, z] = spots[i];
    // Your car: out of a front door (it swings open and shut behind him) from that side's seat; `from` is where the
    // step out starts (moments.ts), `seat` the hips' height there
    const n = v.kind === 'car' && !v.loan ? inWorld(v.model as PlayerCar) : null;
    if (n?.door && i < 2) {
      v.car?.door?.(i, DOOR_HOLD);
      const off = (i ? 1 : -1) * Math.abs(n.hip[2]);
      return { x, z, yaw: s.yaw + Math.PI / 2, kind: v.kind, from: { x: s.x + fx * n.hip[0] + rx * off, z: s.z + fz * n.hip[0] + rz * off }, seat: n.hip[1] };
    }
    // Off the bike: from its seat, his hips at its height
    if (v.kind === 'bike') {
      const b = BIKES[v.model as BikeId];
      v.lean = restLean(v.model as BikeId);
      place(v);
      return { x, z, yaw: s.yaw + Math.PI / 2, kind: v.kind, from: { x: s.x + fx * b.seat[0], z: s.z + fz * b.seat[0] }, seat: b.seat[1] };
    }
    return { x, z, yaw: s.yaw + Math.PI / 2, kind: v.kind, from: { x: s.x, z: s.z } };
  }

  return {
    get active() {
      return active();
    },
    /** The vehicle being driven, else your car out in the city (parked), for the traffic and the camera */
    get state() {
      return (out ?? car)?.state ?? null;
    },
    /** Your car's own state, out of the garage (driving or parked); null while it's on the turntable */
    get carState() {
      return car?.state ?? null;
    },
    /** How high what you're in is (up on the raised highway's deck or a ramp, viaground.ts; 0 when nothing's out) */
    get height() {
      return out?.y ?? 0;
    },
    /** Driving the car (not the kart)? */
    get inCar() {
      return !!out && out.kind === 'car';
    },
    /** Is your car out of the garage? */
    get away() {
      return !!car;
    },
    /** Is the kart out of the pits? */
    get kartAway() {
      return !!kart;
    },
    /** Is your motorbike off its stand? */
    get bikeAway() {
      return !!bike;
    },
    get model() {
      return (car?.model as PlayerCar | undefined) ?? d.myCar().model;
    },
    /** What's left parked (not the one you're in): for the other players to see (multiplayer.ts) */
    get left() {
      return outs().filter((v) => v !== out);
    },
    /** What you're driving (and how far it leans with the road's banking, radians: the headless checks'); `loan`: one of the base's */
    get vehicle() {
      return out ? { kind: out.kind, name: out.name, model: out.model, lean: out.bank, loan: out.loan } : null;
    },
    /** How far Degen is from a vehicle he can get into (Infinity if there isn't one), and which it is */
    nearCar(x: number, z: number) {
      return nearest(x, z)?.d ?? Infinity;
    },
    nearKind(x: number, z: number) {
      return nearest(x, z)?.kind ?? null;
    },
    /** What the prompt says at the nearest: get on a bike, get in a car, take one of the base's for a joyride */
    nearLabel(x: number, z: number) {
      const n = nearest(x, z);
      if (n?.loan) return `Take the ${LOAN_NAME[n.loan.kind]}`;
      return n?.kind === 'bike' ? 'Get on' : 'Get in';
    },
    /**
     * The nearest vehicle you could get into (the turntable's car and the pits' kart count), for getting in
     * (moments.ts): its body's middle, heading and size
     */
    doorOf(x: number, z: number): { kind: 'car' | 'kart' | 'bike'; x: number; z: number; yaw: number; W: number; L: number; model?: PlayerCar; bike?: BikeId } | null {
      const n = nearest(x, z);
      if (!n) return null;
      // (one of the base's: its side, the ATV as a bike; a car's door the quick way, it's no car of yours)
      if (n.loan) {
        const l = n.loan;
        const sz = l.kind === 'atv' ? BIKES.atv : LOAN_DRIVE[l.kind].size;
        return { kind: n.kind, x: l.x, z: l.z, yaw: l.yaw, W: sz.W, L: sz.L, bike: l.kind === 'atv' ? 'atv' : undefined };
      }
      if (n.kind === 'bike') {
        if (bike) return { kind: 'bike', x: bike.state.x, z: bike.state.z, yaw: bike.state.yaw, W: bike.tune.W, L: bike.tune.L, bike: bike.model as BikeId };
        const id = d.myBike().model;
        const sp = d.garage.bikeSpot;
        return { kind: 'bike', x: sp.x, z: sp.z, yaw: sp.yaw, W: BIKES[id].W, L: BIKES[id].L, bike: id };
      }
      if (n.kind === 'car') {
        if (car) return { kind: 'car', x: car.state.x, z: car.state.z, yaw: car.state.yaw, W: car.tune.W, L: car.tune.L, model: car.model as PlayerCar };
        const model = d.myCar().model;
        // (on the turntable: the way it faces there)
        return { kind: 'car', x: d.garage.turntable.x, z: d.garage.turntable.z, yaw: d.garage.yaw, W: CARS[model].W, L: CARS[model].L, model };
      }
      if (kart) return { kind: 'kart', x: kart.state.x, z: kart.state.z, yaw: kart.state.yaw, W: kart.tune.W, L: kart.tune.L };
      const home = d.kart.home();
      return home ? { kind: 'kart', x: home.x, z: home.z, yaw: home.yaw, W: 0.95, L: 1.2 } : null;
    },
    /** Open your car's front door nearest a point (0 the driver's, 1 the passenger's), shut again after `hold` seconds: the hand on its handle (vehicle plan Phase 3) */
    swing(x: number, z: number, side: number, hold: number) {
      if (nearest(x, z)?.kind !== 'car') return;
      (car ? car.car : d.garage.car)?.door?.(side, hold);
    },
    /** Does a parked vehicle block this spot (walking)? */
    blocks(x: number, z: number, pad: number) {
      if (parkedCircles().some((c) => Math.hypot(c.x - x, c.z - z) < c.r + pad)) return true;
      if (loanCirclesNear(x, z, 6).some((c) => Math.hypot(c.x - x, c.z - z) < c.r + pad)) return true;
      // (your car at home in Degen's garage, home.ts: its body, as long and wide as it is; on the showroom's turntable
      // the turntable's own box stops you)
      if (!car && d.garage.hasCar && d.garage.where === 'home') {
        const { x: cx, z: cz } = d.garage.turntable;
        const yaw = d.garage.yaw;
        const spec = CARS[d.myCar().model];
        const [fx, fz] = [Math.cos(yaw), -Math.sin(yaw)];
        const along = (x - cx) * fx + (z - cz) * fz;
        const across = -(x - cx) * fz + (z - cz) * fx;
        return Math.abs(along) < spec.L / 2 + pad && Math.abs(across) < spec.W / 2 + pad;
      }
      return false;
    },
    /** Get into the nearest vehicle (from the turntable, the pits, or wherever it's parked); `from` 1: by your car's passenger door */
    enter(x: number, z: number, from = 0) {
      if (out) return false;
      const n = nearest(x, z);
      if (!n) return false;
      let v: Out | null;
      if (n.loan) v = loan = takeLoan(n.loan);
      else if (n.kind === 'car') v = car ?? (car = takeCar());
      else if (n.kind === 'bike') v = bike ?? (bike = takeBike());
      else v = kart ?? (kart = takeKart());
      if (!v) return false;
      out = v;
      // Mods may have been bought since it was parked
      v.tune = tuneOf(v);
      if (v.seat) {
        // (made again when he's changed his clothes, or his model has come in since: playerfig.ts)
        const o = d.outfit();
        const is = `${playerIn()}${JSON.stringify(o)}`;
        if (is !== driverIs) {
          driver?.g.removeFromParent();
          driver?.dispose();
          driver = playerDegen(o);
          driverIs = is;
        }
        v.seat(driver!, from);
      }
      camYaw = v.state.yaw;
      lookYaw = lookPitch = 0;
      roll = pitch = 0;
      // (Settings > Camera > Vehicle view: where every drive starts)
      view = storedSettings().carView;
      camReady = false;
      fov = camera.fov;
      place(v);
      hud.hidden = false;
      root.classList.add('is-driving');
      root.classList.toggle('in-car', v.kind === 'car');
      root.classList.toggle('on-bike', v.kind === 'bike');
      root.dataset.car = v.name;
      signal.side = null;
      // (a bike and a kart have no door)
      if (v.kind === 'car') d.sfx('door');
      return true;
    },
    /** Get out: the vehicle stays parked; returns where Degen steps out and which way he faces */
    exit() {
      if (!out) return null;
      const v = out;
      const off = stepOut(v);
      // (a joyride's over: it's gone back to its spot)
      if (v.loan) giveBack(v);
      return off;
    },
    /**
     * Bring the car to x, z facing yaw (the world map's Bring my car, growth plan Phase 8): off the turntable if
     * it's home, or from wherever it's parked; not while you're driving
     */
    bring(x: number, z: number, yaw: number, y?: number) {
      // (parked; or, for the headless checks, the car you're in moved on: scripts/walk-smoke.mjs `exits-*`)
      if (out && out !== car) return false;
      const v = car ?? (car = takeCar());
      if (!v) return false;
      const s = v.state;
      s.x = x;
      s.z = z;
      s.yaw = yaw;
      s.speed = s.vx = s.vz = s.steer = 0;
      // (`y`: up on something, the headless checks' raised highway: scripts/walk-smoke.mjs `exits-*`)
      v.y = y ?? d.groundAt(x, z);
      place(v);
      return true;
    },
    /** Send the car home (the garage brought it back): it leaves the streets */
    recall() {
      if (!car || out === car) return;
      unstop(car);
      car.dispose();
      car.holder.removeFromParent();
      car = null;
    },
    /** Send your bike home to its stand (the garage kept another): it leaves the streets */
    recallBike() {
      if (!bike || out === bike) return;
      unstop(bike);
      bike.seat?.(null);
      bike.dispose();
      bike.holder.removeFromParent();
      bike = null;
    },
    /** The kart goes back to the pits (a race is starting, or the hut sends it home) */
    recallKart() {
      if (!kart || out === kart) return;
      unstop(kart);
      kart.seat?.(null);
      kart.dispose();
      kart.holder.removeFromParent();
      kart = null;
      d.kart.bringBack();
    },
    /** The next view (V): near, far, first person; returns what's being driven and the view now, for the toast */
    toggleView() {
      if (!out) return null;
      view = nextView(view);
      camReady = false;
      return { kind: out.kind, view };
    },
    /** Look around from the chase camera (it settles back behind the car) */
    look(dx: number, dy: number) {
      lookYaw = THREE.MathUtils.clamp(lookYaw - dx, -2.6, 2.6);
      lookPitch = THREE.MathUtils.clamp(lookPitch + dy, -0.25, 0.7);
      lookIdle = 0;
    },
    /** The horn (H, the Horn button, the gamepad's stick press): your car's and your bike's, a toot at most twice a second */
    horn() {
      if (!out || out.kind === 'kart' || clock - lastHorn < 0.5) return;
      lastHorn = clock;
      d.sfx('horn');
    },
    /** Is the car locked (a countdown)? */
    get frozen() {
      return frozen;
    },
    set frozen(on: boolean) {
      frozen = on;
    },
    /** One frame of driving; returns how far the car moved (tiles) */
    update(dt: number, inp: DriveInput) {
      if (!out) return 0;
      const v = out;
      const s = v.state;
      const T = v.tune;
      // Up on the track's deck, what's below the deck (its pillars) is no obstacle
      // What it could touch this step: its length, how far it goes and a push or two
      const near = d.solids(s.x, s.z, reachOf(s));
      const boxes = v.y > 0.5 ? near.filter((b) => b[4] > v.y + 0.2) : near;
      // Up on the airport's departures deck or its ramps, its parapets (down below they'd be walls in the open)
      if (v.y > 0.5 && departuresSurface(s.x, s.z) !== null) boxes.push(...DECK_WALLS);
      // ...and the raised highway's: its ramps' sides, and its parapets when it's up there (viaground.ts)
      viaWallsNear(s.x, s.z, reachOf(s), v.y, boxes);
      // ...and the swing bridge's barriers while they're down (swingbridge.ts; never under reduced motion: it stays shut)
      if (!STILL && swingAt(Date.now() / 1000).shut) boxes.push(...BARRIER_WALLS);
      // (your car's wheel and pedals squeezed on, not switched: drivefeel.ts)
      if (v.car?.feel) inp = v.car.feel(inp, s, T.top, dt);
      if (frozen) inp = { throttle: 0, steer: 0, handbrake: true };
      const px = s.x;
      const pz = s.z;
      // (the highway's banking behind the switch: exitswitch.ts `EXITS_NEW.bank`, banking.ts)
      const tilt = EXITS_NEW.bank?.(s.x, s.z, v.y);
      const bank = tilt ? bankRoll(tilt, s.yaw) : 0;
      const hit = stepCar(s, inp, T, Math.min(dt, 1 / 20), { boxes, soft: gatherSoft(s, v.y), up: v.y > 1, bank }, d.bounds);
      const moved = Math.hypot(s.x - px, s.z - pz);
      clock += dt;
      if (hit > 1.2) {
        d.sfx('bump', Math.min(1, hit / 7));
        if (!d.reduced) shake = Math.min(0.25, hit * 0.03);
      }
      // The lights (drive-sim.ts carLights): brake lights, reversing lights, the indicators flashing
      const lights = carLights(s, frozen ? { throttle: 0, steer: 0, handbrake: false } : inp, signal, dt);
      v.lights?.(lights.brake, lights.reverse, lights.turn && blinkOn(clock) ? lights.turn : null);
      // The tyres: a screech while they slide (your car's marks under its rear wheels are carride.ts's)
      const slip = skidding(s, inp);
      d.tyres(slip > 0 ? Math.min(1, slip / 4) : 0);

      // The body: up the kerbs smoothly (and the kart track's ramps, decks and banking), leans into turns and squats under gas or brakes
      const track = d.track(s.x, s.z, v.y);
      v.y += (Math.max(d.groundAt(s.x, s.z, v.y), track?.y ?? -Infinity) - v.y) * damp(14, dt);
      v.bank += (-Math.atan(track?.roll ?? bank) - v.bank) * damp(8, dt);
      const accel = (s.speed - lastSpeed) / Math.max(dt, 1e-3);
      lastSpeed = s.speed;
      // Readout and engine: four gears up the speed range (drive-sim.ts gearOf), the revs dropping at each shift
      const kmh = Math.round(Math.abs(s.speed) * KMH);
      if (speedEl.textContent !== String(kmh)) speedEl.textContent = String(kmh);
      // (an electric car: one gear, 'D', and a motor's whine, vehicle plan Phase 6; your kart a single speed, 1, with no gearbox to shift)
      const box = v.kind === 'car' && DRIVE[v.model as PlayerCar]?.electric ? motorOf(s.speed, T.top, inp.throttle) : v.kind === 'kart' ? motorOf(s.speed, T.top, inp.throttle, 1) : gearOf(s.speed, T.top, inp.throttle);
      const gear = String(box.gear);
      if (gearEl.textContent !== gear) gearEl.textContent = gear;
      // The engine's voice by what you're in (sound.ts; the polish pass, the owner's call)
      const voice: Voice = v.voice ? v.voice : v.kind === 'car' ? VOICE[v.model as CarId] : v.kind === 'bike' ? BIKE_VOICE[v.model as BikeId] : 'kart';
      d.engine(0.12 + box.revs * 0.72 + Math.max(0, inp.throttle) * 0.13, voice, inp.throttle);
      // Your bike leans into its turns, onto your left foot as it stops (bike-sim.ts), you with it;
      // your car fitted out rides its springs (and turns its wheel, its needles, lays its marks); else the body's drawn-on lean
      if (v.bike) {
        v.lean = stepLean(v.lean ?? 0, s, v.model as BikeId, dt);
        roll = v.lean;
        pitch += (THREE.MathUtils.clamp(accel * 0.004, -0.04, 0.04) - pitch) * damp(6, dt);
        v.bike.pose(-s.steer, footDown(s, v.model as BikeId));
      } else if (!v.car?.ride?.(s, dt, slip, accel, box.revs, T.top, v.y, d.groundAt)) {
        roll += (THREE.MathUtils.clamp(s.yawRate * s.speed * 0.012, -0.07, 0.07) - roll) * damp(6, dt);
        pitch += (THREE.MathUtils.clamp(accel * 0.006, -0.05, 0.05) - pitch) * damp(6, dt);
      }
      v.drive(s.speed * dt, -s.steer);
      place(v);
      const y = v.y;
      // Camera
      lookIdle += dt;
      if (lookIdle > 1.2) {
        lookYaw += (0 - lookYaw) * damp(2.5, dt);
        lookPitch += (0 - lookPitch) * damp(2.5, dt);
      }
      // The chase camera follows the way the car is going (in reverse it stays behind the nose)
      const first = view === 'first';
      if (seated !== (first && !!v.car?.eye)) root.classList.toggle('in-seat', (seated = !seated));
      camYaw += wrap(s.yaw - camYaw) * damp(first ? 20 : 3.2, dt);
      const yaw = camYaw + lookYaw;
      const fx = Math.cos(yaw);
      const fz = -Math.sin(yaw);
      const chase = first ? null : CHASE[v.kind][view as 'near' | 'far'];
      if (first && v.car?.eye) {
        v.car.eye(camPos, at, lookYaw, lookPitch);
        camera.position.copy(camPos);
      } else if (first && v.bike) {
        // Your helmet: his eyes, leaning with the bike, looking up the road
        camPos.copy(v.bike.eye);
        v.group.localToWorld(camPos);
        at.set(camPos.x + fx * 6, camPos.y - 0.3 + lookPitch * 4, camPos.z + fz * 6);
        camera.position.copy(camPos);
      } else if (!chase) {
        // (the kart's seat, or the roof until your car's fitted out)
        camPos.set(s.x + fx * v.roofFwd, y + v.roof, s.z + fz * v.roofFwd);
        at.set(camPos.x + fx * 6, camPos.y - (v.dip ?? 0.35) + lookPitch * 4, camPos.z + fz * 6);
        camera.position.copy(camPos);
      } else {
        const pitchC = chase.pitch + lookPitch;
        pivot.set(s.x, y + 0.9, s.z);
        dir.set(-fx * Math.cos(pitchC), Math.sin(pitchC), -fz * Math.cos(pitchC));
        const want = chaseDistance(chase, T.L, s.speed);
        const room = d.cameraRoom(pivot, dir, want);
        const goal = pivot.clone().addScaledVector(dir, room);
        if (!camReady) camPos.copy(goal);
        camPos.lerp(goal, damp(10, dt));
        camera.position.copy(camPos);
        at.set(s.x + Math.cos(s.yaw) * 1.6, y + 0.75, s.z - Math.sin(s.yaw) * 1.6);
      }
      camReady = true;
      // (Settings > Camera > Camera shake off: none)
      if (!storedSettings().shake) shake = 0;
      if (shake > 0) {
        camera.position.x += (Math.random() - 0.5) * shake;
        camera.position.y += (Math.random() - 0.5) * shake;
        shake = Math.max(0, shake - dt * 1.2);
      }
      camera.lookAt(at);
      // (the helmet's view tips with the lean)
      if (first && v.bike) camera.rotateZ(-roll * 0.6);
      const wantFov = (chase ? (chase.fov ?? 58) : 68) + fovShift(storedSettings()) + (d.reduced ? 0 : Math.min(1, Math.abs(s.speed) / T.top) * 10);
      fov += (wantFov - fov) * damp(4, dt);
      // (the seat's view is close to the dash and the wheel: the near plane comes in for it)
      // (in close in your car fitted out and in your kart's seat, so the wheel and the nose show)
      const close = first && (v.car?.eye || v.kind === 'kart') ? 0.08 : near0;
      if (Math.abs(camera.fov - fov) > 0.05 || camera.near !== close) {
        camera.fov = fov;
        camera.near = close;
        camera.updateProjectionMatrix();
      }
      return moved;
    },
  };
}

export type Drive = ReturnType<typeof createDrive>;
