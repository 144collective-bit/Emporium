/*
 * Everything that moves on its own: traffic that stops at the lights, buses,
 * Degen-style people on the sidewalks, boats, drones, the blimp and birds.
 * Vehicles and people are instanced, so a crowd costs a handful of draw calls.
 */
import * as THREE from 'three';
import { SQUARE } from './downtown';
import { FIGURE_SCALE } from './skeleton';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bare, FONT_DISPLAY, PAL, canvasTex, fx, glowTex, lit, mergeMeshes, moving, neon, rand, toon } from './kit';
import type { BikeGeometry } from './bikes';
import { CENTER, SLAB, type Env, type Tick } from './world';

import { PLAN, distToStreet, outset, pointAt, streetLength } from './streetplan';
import { DOWNTOWN, EXT, MARKET } from './layout';
import { DECK_STROLLS, HIGH_Y as LIBERTY_HIGH } from './liberty';
import { deckSlope, deckY, onHarbour } from './harbour';
import { barrierHold, swingAt } from './swingbridge';
import { departuresRoadY, departuresSlope } from './airfield';
import { heightAt, onHills, riseAlong } from './terrain';
import { WATER_Y } from './river';
import { DECK_Y as BOARDWALK_Y, STROLL, boatZ } from './waterfront';
import { IRON_TRUCK_ROUTE, JUNCTIONS, ROUTES, SOUTH_BUS_ROUTE, SPOTS, climbOn, heightOn, lightState, phaseAt, pointOn, rightOf, type Junction, type Phase, type Pt, type Route } from './routes';
import { BAR, barLean, CARS, CAR_SCALE, PAINTS, carGeometry, carMaterials, theFarCars, trailerGeometry, type CarId, type Spot } from './cars';
import { BIKES, type BikeId } from './mybike';
import { DRIVER_SCALE } from './carinside';
import { riderRoot } from './acts';
import { BAYS, BAY_DWELL, BIKE_MIX, BIKE_PAINTS, PIN_TO_MIDDLE, RIG_LEN, barLit, rigAlong, trafficLean } from './fleet';
import { isNear, tileKey, tileOf } from './tiles';
import { hideFar } from './lod';
import { clearings, gaze, makeWay, quiet, wayFace } from './makeway';
import type { Idle } from './landmarks';
import { TRENCH_WALKS } from './projects';
import { SOUTH_BUS_PAINT, SOUTH_WALKS } from './southpeople';
import { worksOf } from './ironworks';
import { SLAB_Y as ENDS_SLAB } from './endswood';
import { southLift } from './southground';
import { UPTOWN_PEOPLE, UPTOWN_WALKS } from './uptownlife';
import { CREST_MIX, CREST_PEOPLE, TOUR_PAINT } from './crestlife';
import { LOT9_PEOPLE } from './lot9';
import { CIVIC_WALKERS } from './civic';
import { CREST_RECT } from './crestmont';
import { SCHOOL_BUS_PAINT, SUNRIDGE_RECT, SUN_MIX } from './sunridge';
import { STRIP_LEAD, STRIP_MIX, STRIP_PAINTS, STRIP_RECT } from './strip';
import { DRIVE_BLOCKS } from './coral';
import { inTrenches } from './trenches';
import { CROWD_VIEW, HIP_HEIGHT, createCrowd, type Outfit } from './character';
import { CROWD_KINDS, CROWD_KINDS_LIGHT, cityOutfit, districtAt, roleOf, seeded } from './crowdlook';
import { type CrowdClip, idleFor, secondsOf, strideOf, walkFor, seated, type IdleAct } from './crowdclips';
import { PARK_PEOPLE, moment, type Moment, type ParkPerson } from './parklife';
import { PLAY_PEOPLE } from './play';
import { blinkOn, bodyMotion, braking, crossOf, heldTooLong, hornDue, indicating, newBody, newHorn, pullAway, reactionOf, resetBody, turnsOf, yieldsLeft, type Body, type Comer, type Cross, type Horn, type Mover, type Turn } from './traffic';
import { CROSS_PACE, crossingLinks, hurry, hurrying, noticing, onPhone, outAtNight, takesCrossing, walkLight, type Link } from './pedestrians';
import { busStep, newBus, pullIn, routeStops, type Bus, type RouteStop } from './transit';
import { MOORED, cruise, hornDue as boatHornDue, newBoatHorn, wakeOf } from './boats';
import { VENTS, VENT_N, puff, ventsNear, ventsOn } from './dusk';

export interface LifeOpts {
  cars: number;
  buses: number;
  walkers: number;
  /** Vehicle plan Phase 8: delivery trucks (box trucks and big rigs in turn), patrol cars, bikes and scooters */
  trucks?: number;
  police?: number;
  /** The Neon Mile's own cars (strip.ts `STRIP_MIX`) */
  strip?: number;
  bikes?: number;
  /** Crestmont's own cars, its tour bus first (crestlife.ts) */
  crest?: number;
  /** Sunridge's own cars, its school bus first (sunridge.ts, docs/suburb-plan.md Phase 5) */
  sun?: number;
  /** Crowd slots kept for people who come with a district's chunk (`addPeople()`: Sunridge's, sunlife.ts) */
  reserve?: number;
  /** Leave the characters' small details out (phones) */
  light?: boolean;
  /** The city stands still (reduced motion): the people are placed once, and picked again as the camera moves (`crowdLook`) */
  still?: boolean;
  /** How far from the camera a car is drawn in full (beyond, its far form: growth plan Phase 2) */
  far?: number;
  /** The sounds the city's life makes (sound.ts): a car's horn, a bus's doors, a boat's horn; `gain` by how far off it is */
  sfx?: (kind: LifeSfx, gain: number) => void;
}
export type LifeSfx = 'horn' | 'doors' | 'boatHorn';

/* ======================================================================
   Traffic
   ====================================================================== */

interface Vehicle {
  route: Route;
  /** One of a district's own (Crestmont's, crestlife.ts; Sunridge's, sunlife.ts): put back on its streets, never spent round the camera */
  home?: Home;
  /** Distance along the route, and the segment it's on */
  p: number;
  seg: number;
  v: number;
  vmax: number;
  len: number;
  /** Its width (your car bumps off it) */
  w: number;
  /** A car's model (the box truck and the rig's tractor too), or a bike's; its fleet (`fleetKey()`) */
  model: CarId | BikeId;
  bike: boolean;
  slot: number;
  /** Where it is this frame (for following, for your own car to bump into), and which way it faces */
  x: number;
  z: number;
  /** Its height this frame (the ground under it, or the ring highway's deck) */
  y: number;
  yaw: number;
  fx: number;
  fz: number;
  /** Its placing this frame */
  matrix: THREE.Matrix4;
  /** Drawn in full (near the camera) or its far form, and its far form's instance (cars.ts `FarCars`) */
  near: boolean;
  far: number;
  /** How it behaves (traffic.ts): its wait at a stop, its body's nod and lean, its horn, and 0..1 its own */
  mover: Mover;
  body: Body;
  horn: Horn;
  seed: number;
  /** Its brake lights, and which way it's indicating (what the lights showed this frame) */
  brake: boolean;
  turn: 'L' | 'R' | null;
  /** A bus's stops (transit.ts), or a delivery truck's loading bays (fleet.ts): which, and where it is in them */
  bus: Bus | null;
  stops: 'bus' | 'bay' | null;
  /** Hazard lights on (a truck standing at its bay) */
  hazard: boolean;
  /** Where it's drawn this frame (the rig's tractor ahead of its middle) */
  dx: number;
  dz: number;
  dyaw: number;
  /** The big rig's trailer: its placing this frame, where it's drawn, its far form */
  trailer: { matrix: THREE.Matrix4; x: number; z: number; yaw: number; far: number; seg: [number, number, number] } | null;
  /** A patrol car: its light bar's first instance in the tail mesh (-1: not a patrol car) */
  bar: number;
  /** A bike: how far it leans, the way it faced last frame, its rider (`riders`) */
  lean: number;
  last: number;
  rider: number;
  /** The junction it's coming up to or inside this frame (traffic.ts `yieldsLeft()`): `j` its number (-1 none), `phase` its way through */
  comer: Comer & { j: number; phase: Phase | null };
  /** How long it has stood behind a parked vehicle (traffic.ts `heldTooLong()`) */
  held: number;
}

const ROAD_Y = 0.035;

/** The player in walk mode: cars stop rather than drive through them. `r` is how far they reach (more in a car). */
export const walker = { x: 0, z: 0, y: 0, on: false, r: 0 };
/** A swing of his fists on the street (brawl.ts): anyone within `r` of (x, z) steps aside, for `t` seconds more */
export const swing = { x: 0, z: 0, r: 0, t: 0 };
/**
 * Anything else in the road the traffic stops short of: a taxi pulled up or on its way (taxi.ts), and your own
 * vehicles left parked (drive.ts, `parked`: the traffic queues behind them, toots once, and a car held out of sight
 * too long is put back on the road elsewhere, traffic.ts `heldTooLong()`)
 */
export const stoppers: { x: number; z: number; y?: number; r: number; on: boolean; parked?: boolean }[] = [];
/** Where the traffic and the people on the sidewalks are, so your car can bump them softly (drive.ts) */
export const bodies = {
  /** (`y`: the ground under it, or up on the raised ring highway's deck: nothing at street level meets those) */
  cars: [] as { x: number; z: number; y: number; yaw: number; len: number; w: number; model: string; v: number; bike: boolean }[],
  /** Other players' vehicles in the road, driven or left parked (remote.ts, each frame): the traffic stops short of them, as of `stoppers` */
  others: [] as { x: number; z: number; y: number; yaw: number; len: number; w: number; r: number; on: boolean; parked: boolean }[],
  /** Other players on foot (remote.ts): the traffic stops short of them, as it does of you */
  afoot: [] as { x: number; z: number; y: number; r: number; on: boolean; parked?: boolean }[],
  /** (`act`: what an idle person is doing, 'sit' on a bench: walk.ts leaves their bench alone) */
  people: [] as { x: number; z: number; act?: string }[],
  /** The traffic's boats in the lanes (your hire boat bumps softly off them, boat.ts) */
  boats: [] as { x: number; z: number; yaw: number; len: number; beam: number }[],
};
/**
 * The traffic and the boats are spent where you are (growth plan Phase 7): a car further than `POOL_R`
 * from what the camera's looking at, out of sight (or further than `POOL_FAR`, in sight or not), is put
 * back on the road somewhere within `POOL_R` of it, out of sight; a boat drifting past `BOAT_R` comes
 * round from the other side
 */
const POOL_R = 170;
const POOL_FAR = 320;
/** A car is only put back where you can see it this far from the camera, or further */
const POOL_SEEN = 130;
const BOAT_R = 170;

/** The spots cars can be put back at (routes.ts SPOTS), by tile: worked out when first wanted, after the new
 * interchanges' traffic is in (routes.ts `useTraffic()`, Phase 7a1) */
let byTile: Map<string, typeof SPOTS> | null = null;
const spotsByTile = () => (byTile ??= (() => {
  const m = new Map<string, typeof SPOTS>();
  for (const s of SPOTS) {
    const k = tileKey(...tileOf(s.x, s.z));
    let l = m.get(k);
    if (!l) m.set(k, (l = []));
    l.push(s);
  }
  return m;
})());
/** The spots within r of x, z */
function spotsNear(x: number, z: number, r: number) {
  const out: typeof SPOTS = [];
  const [i0, j0] = tileOf(x - r, z - r);
  const [i1, j1] = tileOf(x + r, z + r);
  for (let i = i0; i <= i1; i++)
    for (let j = j0; j <= j1; j++) {
      const l = spotsByTile().get(tileKey(i, j));
      if (l) for (const s of l) if (Math.hypot(s.x - x, s.z - z) < r) out.push(s);
    }
  return out;
}

/** A district with cars of its own: its land, where they're put (on its streets, on routes that keep to them at least
 * half the way round), its bus's livery and its cars in turn */
interface Home {
  rect: readonly [number, number, number, number];
  spots: typeof SPOTS;
  bus: string;
  mix: CarId[];
  /** Its first car's model (a bus, unless it says) and paints of its own for some models (the Strip's taxis) */
  lead: CarId;
  paints: Partial<Record<CarId, string>>;
}
const inRect = (r: readonly [number, number, number, number], x: number, z: number, m = 0) => x > r[0] - m && x < r[2] + m && z > r[1] - m && z < r[3] + m;
const homeOf = (rect: readonly [number, number, number, number], bus: string, mix: CarId[], lead: CarId = 'bus', paints: Partial<Record<CarId, string>> = {}): Home => {
  const share = ROUTES.map((r) => r.pts.filter(([x, z]) => inRect(rect, x, z)).length / Math.max(1, r.pts.length));
  return { rect, spots: SPOTS.filter((s) => inRect(rect, s.x, s.z) && share[s.r] >= 0.5), bus, mix, lead, paints };
};
/** (each worked out when the traffic's built, after the new interchanges' routes are in: Phase 7a1)
 * Crestmont's (crestmont.ts: its tour bus and its coupes, town cars and supercars) and Sunridge's (sunridge.ts: its
 * school bus and its family cars) */
const crestHome = () => homeOf(CREST_RECT, TOUR_PAINT, CREST_MIX);
const sunHome = () => homeOf(SUNRIDGE_RECT, SCHOOL_BUS_PAINT, SUN_MIX);
/** The Neon Mile's (strip.ts, docs/strip-plan.md Phase 5): its party bus, limos, taxis, supercars and town cars */
const stripHome = () => homeOf(STRIP_RECT, '', STRIP_MIX, STRIP_LEAD, STRIP_PAINTS);
/** A home that's one route all its own: put back only on it */
const routeHome = (route: number, rest: Pick<Home, 'bus' | 'lead' | 'paints'>): Home | null => {
  const spots = SPOTS.filter((s) => s.r === route);
  if (route < 0 || !spots.length) return null;
  const xs = spots.map((s) => s.x);
  const zs = spots.map((s) => s.z);
  return { rect: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)], spots, mix: [], ...rest };
};
/** The south's bus (docs/south-plan.md Phase 6c): on its own route round the High Road, the Circus and the village
 * (routes.ts `SOUTH_BUS_ROUTE`), in Aldwyn's Green's green */
const southHome = () => routeHome(SOUTH_BUS_ROUTE, { bus: SOUTH_BUS_PAINT, lead: 'bus', paints: {} });
/** Ironside Haulage's truck (docs/industry-plan.md Phase 6c): between the depot and the Docks' gate (routes.ts
 * `IRON_TRUCK_ROUTE`), in the garage's red */
const ironHome = () => routeHome(IRON_TRUCK_ROUTE, { bus: '', lead: 'truck', paints: { truck: worksOf('depot').paint.wall } });
/** The traffic's mix of cars, repeated (buses come first, as many as the quality tier allows, then the trucks and the patrol cars) */
const MIX: CarId[] = ['hatch', 'sedan', 'van', 'hatch', 'pickup', 'sedan', 'coupe', 'hatch', 'sedan', 'van', 'pickup', 'exec'];
/** The delivery trucks, in turn */
const TRUCKS: CarId[] = ['truck', 'rig'];

/**
 * The traffic's riders (vehicle plan Phase 8): where each bike's rider sits this frame, for the crowd to draw them
 * (`buildPeople()`, kind 'ride'); off until their bike is on the road and near
 */
interface Rider {
  x: number;
  y: number;
  z: number;
  ry: number;
  scale: number;
  clip: CrowdClip;
  u: number;
  on: boolean;
}
const riders: Rider[] = [];
/** The riders' row by their bike (crowdclips.ts) */
const RIDE_CLIP: Record<BikeId, CrowdClip> = { scooter: 'scoot', streetbike: 'ride', sportbike: 'tuck', atv: 'ride' };
/** The traffic's bikes are drawn at the crowd's size (their riders are), yours at the drivers' */
const BIKE_K = 0.66 / DRIVER_SCALE;
/**
 * The bikes join the traffic once their drawing is in (bikes.ts, a chunk fetched after the boot: index.ts hands
 * `bikeGeometry` over); until then there are none on the road
 */
let joinBikes: ((make: (id: BikeId) => BikeGeometry) => void) | null = null;
export function addTrafficBikes(make: (id: BikeId) => BikeGeometry) {
  joinBikes?.(make);
  joinBikes = null;
}

/** The patrol cars' livery over their doors: SECTOR 7 PATROL by the city's own shield (fixed copy), both sides */
function liveryGeometry() {
  const s = CARS.police;
  const x0 = -0.46;
  const x1 = 0.55;
  const y0 = 0.18;
  const y1 = 0.52;
  const one = () => new THREE.PlaneGeometry(x1 - x0, y1 - y0).translate((x0 + x1) / 2, (y0 + y1) / 2, 0);
  const right = one().translate(0, 0, s.W / 2 + 0.016);
  const left = one().rotateY(Math.PI).translate(0, 0, -(s.W / 2 + 0.016));
  return mergeGeometries([right, left])!;
}
function liveryTex() {
  return canvasTex(512, 172, (c, w, h) => {
    c.fillStyle = '#f3f2f7';
    c.fillRect(0, 0, w, h);
    // The shield: a pointed shield in navy, the city's diamond in it
    const sx = 78;
    c.fillStyle = '#141a3a';
    c.beginPath();
    c.moveTo(sx - 52, 26);
    c.lineTo(sx + 52, 26);
    c.lineTo(sx + 52, 92);
    c.quadraticCurveTo(sx + 50, 132, sx, 152);
    c.quadraticCurveTo(sx - 50, 132, sx - 52, 92);
    c.closePath();
    c.fill();
    c.fillStyle = '#e219e5';
    c.beginPath();
    c.moveTo(sx, 46);
    c.lineTo(sx + 28, 84);
    c.lineTo(sx, 122);
    c.lineTo(sx - 28, 84);
    c.closePath();
    c.fill();
    c.fillStyle = '#00c2ff';
    c.beginPath();
    c.moveTo(sx, 62);
    c.lineTo(sx + 15, 84);
    c.lineTo(sx, 106);
    c.lineTo(sx - 15, 84);
    c.closePath();
    c.fill();
    // SECTOR 7 over PATROL
    c.fillStyle = '#141a3a';
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    c.font = `900 72px ${FONT_DISPLAY}`;
    c.fillText('SECTOR 7', 156, 92);
    c.font = `800 46px ${FONT_DISPLAY}`;
    c.fillStyle = '#2a3b66';
    c.fillText('P A T R O L', 158, 142);
    // A cyan line along the bottom
    c.fillStyle = '#00c2ff';
    c.fillRect(0, h - 10, w, 10);
  });
}

function lightBox(w: number, h: number, d: number) {
  return new THREE.BoxGeometry(w, h, d);
}

function buildTraffic(scene: THREE.Scene, opts: LifeOpts, tick: (f: Tick) => void) {
  const vehicles: Vehicle[] = [];
  const counts = new Map<string, number>();
  const nTrucks = opts.trucks ?? 0;
  const nPolice = opts.police ?? 0;
  const nBikes = opts.bikes ?? 0;
  const nCrest = opts.crest ?? 0;
  const nSun = opts.sun ?? 0;
  const nStrip = opts.strip ?? 0;
  const total = opts.cars + opts.buses + nTrucks + nPolice;
  /** Where each route turns (traffic.ts), for the indicators */
  const turnsBy = new Map<Route, Turn[]>();
  const turnsFor = (r: Route) => {
    let t = turnsBy.get(r);
    if (!t) turnsBy.set(r, (t = turnsOf(r.pts, r.cum)));
    return t;
  };
  /** How each route crosses each of its junctions (traffic.ts `crossOf()`: a left turn crosses the oncoming lane), worked out once */
  const crossBy = new Map<Route, Cross[]>();
  const crossesFor = (r: Route) => {
    let t = crossBy.get(r);
    if (!t) {
      // (the way in a little before the box, the way out a little after it: the corners are rounded through the box)
      const dirAt = (p: number) => pointOn(r, ((p % r.len) + r.len) % r.len, 0).dir;
      crossBy.set(r, (t = r.stops.map((s) => crossOf(dirAt(s.enter - 1), dirAt(s.exit + 4)))));
    }
    return t;
  };
  /** The bus stops along each route (transit.ts), and the loading bays (fleet.ts), worked out the first time a bus or a truck takes it */
  const stopsBy = new Map<Route, RouteStop[]>();
  const baysBy = new Map<Route, RouteStop[]>();
  const stopsOf = (v: Vehicle) => {
    const by = v.stops === 'bay' ? baysBy : stopsBy;
    let t = by.get(v.route);
    if (!t) by.set(v.route, (t = routeStops(v.route, v.stops === 'bay' ? BAYS : undefined)));
    return t;
  };
  /** Which fleet a vehicle is drawn in */
  const fleetKey = (v: { model: string; bike: boolean }) => (v.bike ? `bike:${v.model}` : v.model);
  let nBars = 0;
  const newVehicle = (i: number, model: CarId | BikeId, bike: boolean, spot: (typeof SPOTS)[number]): Vehicle => {
    const key = bike ? `bike:${model}` : model;
    const slot = counts.get(key) ?? 0;
    counts.set(key, slot + 1);
    const seed = (i * 0.7548776662) % 1;
    const truck = model === 'truck' || model === 'rig';
    return {
      route: ROUTES[spot.r],
      p: spot.p,
      seg: 0,
      v: 0,
      vmax: model === 'bus' || model === 'partybus' ? 3.2 : model === 'limo' ? 3.6 + rand() * 0.6 : truck ? 3.2 + rand() * 0.8 : model === 'van' || model === 'pickup' ? 3.8 + rand() * 1.5 : 4.2 + rand() * 2,
      len: bike ? BIKES[model as BikeId].L * BIKE_K : model === 'rig' ? RIG_LEN : CARS[model as CarId].L,
      w: bike ? BIKES[model as BikeId].W * BIKE_K : CARS[model as CarId].W,
      model,
      bike,
      slot,
      x: 0,
      z: 0,
      y: 0,
      yaw: 0,
      fx: 1,
      fz: 0,
      matrix: new THREE.Matrix4(),
      near: true,
      far: -1,
      mover: { v: 0, held: 0, react: reactionOf(i) },
      body: newBody(0, 0),
      horn: newHorn(seed),
      seed,
      brake: false,
      turn: null,
      bus: model === 'bus' || truck ? newBus() : null,
      stops: model === 'bus' ? 'bus' : truck ? 'bay' : null,
      hazard: false,
      dx: 0,
      dz: 0,
      dyaw: 0,
      trailer: model === 'rig' ? { matrix: new THREE.Matrix4(), x: 0, z: 0, yaw: 0, far: -1, seg: [0, 0, 0] } : null,
      bar: model === 'police' ? nBars++ : -1,
      lean: 0,
      last: NaN,
      rider: -1,
      comer: { turn: 'S', fx: 1, fz: 0, d: Infinity, v: 0, inBox: false, stood: 0, i, j: -1, phase: null },
      held: 0,
    };
  };
  // Every car starts somewhere round the home view, a little apart
  const start = spotsNear(CENTER.x, CENTER.z, POOL_R);
  for (let i = 0; i < total; i++) {
    const k = i - opts.buses;
    const model: CarId = i < opts.buses ? 'bus' : k < nTrucks ? TRUCKS[k % TRUCKS.length] : k < nTrucks + nPolice ? 'police' : MIX[(k - nTrucks - nPolice) % MIX.length];
    const spot = start[Math.floor(((i * 7919) % 1000) / 1000 * start.length)] ?? SPOTS[i % SPOTS.length];
    vehicles.push(newVehicle(i, model, false, spot));
  }
  // The districts' own (docs/crestmont-plan.md Phase 8: Crestmont's tour bus and its coupes, town cars and supercars;
  // docs/suburb-plan.md Phase 5: Sunridge's school bus and its family cars), on the routes that keep mostly to their streets
  let extra = 0;
  const [south, iron] = [southHome(), ironHome()];
  for (const [home, n] of [
    [crestHome(), nCrest],
    [sunHome(), nSun],
    [stripHome(), nStrip],
    ...(south ? ([[south, 1]] as const) : []),
    ...(iron ? ([[iron, 1]] as const) : []),
  ] as const)
    for (let k = 0; k < n && home.spots.length; k++) {
      const v = newVehicle(total + extra++, k === 0 ? home.lead : home.mix[(k - 1) % home.mix.length], false, home.spots[Math.floor((((k * 7919) % 1000) / 1000) * home.spots.length)]);
      v.home = home;
      vehicles.push(v);
    }
  /** Put a car back on the road near x, z: out of sight, clear of the others; it keeps its speed */
  const respawn = (v: Vehicle, x: number, z: number, near = spotsNear(x, z, POOL_R)) => {
    for (let tries = 0; tries < 16 && near.length; tries++) {
      const s = near[Math.floor(rand() * near.length)];
      if (Math.hypot(s.x - x, s.z - z) < 40) continue;
      carBall.center.set(s.x, (onHills(s.x, s.z) ? heightAt(s.x, s.z) : 0) + 0.6, s.z);
      carBall.radius = 3;
      // In sight only far off, past what the camera's looking at (where it's a speck in its far form)
      const fromEye = Math.hypot(s.x - CROWD_VIEW.eye.x, s.z - CROWD_VIEW.eye.z);
      if (CROWD_VIEW.frustum.intersectsSphere(carBall) && (fromEye < POOL_SEEN || fromEye < Math.hypot(x - CROWD_VIEW.eye.x, z - CROWD_VIEW.eye.z) + 20)) continue;
      if (vehicles.some((o) => o !== v && Math.hypot(o.x - s.x, o.z - s.z) < 9 + o.len / 2)) continue;
      v.route = ROUTES[s.r];
      v.p = s.p;
      v.seg = 0;
      if (v.bus) Object.assign(v.bus, newBus());
      place(v);
      resetBody(v.body, v.v, v.yaw);
      v.last = NaN;
      v.held = 0;
      return true;
    }
    return false;
  };
  /** A point `q` along a vehicle's route (round the loop), pulled in to the kerb as its stop or bay asks */
  const along = (v: Vehicle, q: number, seg: number, k: number) => {
    const len = v.route.len;
    const o = pointOn(v.route, ((q % len) + len) % len, seg);
    return { x: o.at[0] - o.dir[1] * k, z: o.at[1] + o.dir[0] * k, dx: o.dir[0], dz: o.dir[1], seg: o.seg };
  };
  const place = (v: Vehicle) => {
    const o = pointOn(v.route, v.p, v.seg);
    v.seg = o.seg;
    [v.x, v.z] = o.at;
    [v.fx, v.fz] = o.dir;
    v.yaw = Math.atan2(-v.fz, v.fx);
    // A bus in the inner lane pulls in to the kerb for its stop and back out after (transit.ts), and a truck for its bay
    const pull = (q: number) => (v.bus ? pullIn(q, v.route.len, stopsOf(v)) : 0);
    const k = pull(v.p + v.len / 2);
    v.x -= v.fz * k;
    v.z += v.fx * k;
    v.dx = v.x;
    v.dz = v.z;
    v.dyaw = v.yaw;
    // The big rig: the tractor ahead of the middle, the trailer from its axles to the kingpin on the fifth wheel
    const tr = v.trailer;
    if (tr) {
      const a = rigAlong(v.p);
      const t = along(v, a.tractor, tr.seg[0], pull(a.tractor + CARS.rig.L / 2));
      const pin = along(v, a.pin, tr.seg[1], pull(a.pin));
      const ax = along(v, a.axles, tr.seg[2], pull(a.axles));
      tr.seg = [t.seg, pin.seg, ax.seg];
      v.dx = t.x;
      v.dz = t.z;
      v.dyaw = Math.atan2(-t.dz, t.dx);
      const ux = pin.x - ax.x;
      const uz = pin.z - ax.z;
      const ul = Math.hypot(ux, uz) || 1;
      tr.x = pin.x - (ux / ul) * PIN_TO_MIDDLE;
      tr.z = pin.z - (uz / ul) * PIN_TO_MIDDLE;
      tr.yaw = Math.atan2(-uz / ul, ux / ul);
    }
  };
  vehicles.forEach(place);
  for (const v of vehicles) resetBody(v.body, 0, v.yaw);

  bodies.cars = vehicles;
  // One fleet per model: its paint (each car its own colour) and its details; the bus's windows glow at night
  const mats = carMaterials();
  const busGlow = lit(new THREE.MeshToonMaterial({ color: '#2a3b66', emissive: '#ffd36b' }), 0.05, 1.6);
  /**
   * Each model's meshes (in full, and its far form), and this frame's cars: only the ones in view are
   * drawn, those in the sun's shadow box first (`shadow` of them), so the shadow map leaves the rest out
   */
  interface Fleet {
    meshes: THREE.InstancedMesh[];
    front: Vehicle[];
    back: Vehicle[];
    view: number;
    shadow: number;
    /** Each one's placing and its paint (by its slot in the fleet) */
    pick(v: Vehicle): THREE.Matrix4;
    paints: THREE.Color[];
  }
  const fleets = new Map<string, Fleet>();
  const farDist = opts.far ?? Infinity;
  const moving: THREE.InstancedMesh[] = [];
  /** A fleet of `n`: the paint (each its own colour from `hexes`) and the details, and whatever else it carries */
  const addFleet = (key: string, n: number, hexes: string[], meshes: THREE.InstancedMesh[], pick = (v: Vehicle) => v.matrix) => {
    const f: Fleet = { meshes, front: [], back: [], view: 0, shadow: 0, pick, paints: Array.from({ length: n }, (_, i) => new THREE.Color(hexes[(i * 5 + 2) % hexes.length])) };
    for (const m of meshes) {
      m.castShadow = true;
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.onBeforeShadow = () => void (m.count = f.shadow);
      m.onBeforeRender = () => void (m.count = f.view);
      // (the cars are never inked: kit.ts BARE)
      bare(m);
      scene.add(m);
    }
    meshes[0].setColorAt(0, new THREE.Color());
    meshes[0].instanceColor!.setUsage(THREE.DynamicDrawUsage);
    fleets.set(key, f);
    moving.push(...meshes);
    return f;
  };
  const pair = (paint: THREE.BufferGeometry, detail: THREE.BufferGeometry, n: number) => [new THREE.InstancedMesh(paint, mats.paint, n), new THREE.InstancedMesh(detail, mats.detail, n)];
  // (the patrol cars' livery panels ride with their fleet: one draw for all of them)
  const livery = toon('#ffffff', { map: liveryTex(), name: 'car-livery' });
  for (const [model, n] of counts) {
    const g = carGeometry(model as CarId, { crew: true });
    const list = pair(g.paint, g.detail, n);
    if (g.glow) list.push(new THREE.InstancedMesh(g.glow, busGlow, n));
    if (model === 'police') list.push(new THREE.InstancedMesh(liveryGeometry(), livery, n));
    addFleet(model, n, PAINTS[model as CarId], list);
  }
  // The big rigs' trailers, each placed where its rig's is this frame
  const nRigs = counts.get('rig') ?? 0;
  if (nRigs) {
    const tg = trailerGeometry();
    addFleet('trailer', nRigs, ['#f3f2f7', '#f3f2f7', '#9a96b8', '#ffd23f'], pair(tg.paint, tg.detail, nRigs), (v) => v.trailer!.matrix);
  }
  // (the tour bus and the school bus in their own liveries)
  for (const v of vehicles) {
    if (v.home && v.model === 'bus') fleets.get('bus')!.paints[v.slot].set(v.home.bus);
    const own = v.home?.paints[v.model as CarId];
    if (own) fleets.get(v.model)!.paints[v.slot].set(own);
  }
  // Each car's far form, in its own paint, in the city's one mesh of far cars (one draw for all of them; the trailer its own)
  const farCars = theFarCars();
  for (const v of vehicles) {
    v.far = farCars.add(v.model as CarId, fleets.get(fleetKey(v))!.paints[v.slot]);
    if (v.trailer) v.trailer.far = farCars.add('trailer', fleets.get('trailer')!.paints[v.slot]);
  }
  const nVeh = vehicles.length + nBikes;
  // Headlights: faint by day, on at dusk. The tail mesh carries each car's two brake lights (red, brighter
  // while it brakes) and four indicators (amber, flashing before a turn; folded to nothing otherwise), the
  // colour per instance over a white material: one draw for all of them (city life plan, Phase 1)
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  const head = new THREE.InstancedMesh(lightBox(0.03, 0.08, 0.17), neon('#fff6c8', 0.12, 3), nVeh * 2);
  const PER_CAR = 6;
  // (and after them the patrol cars' light bars, two lenses each)
  const tail = new THREE.InstancedMesh(lightBox(0.03, 0.07, 0.15), neon('#ffffff', 0.8, 3), nVeh * PER_CAR + nBars * 2);
  for (const m of [head, tail]) {
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    moving.push(m);
  }
  tail.setColorAt(0, new THREE.Color());
  tail.instanceColor!.setUsage(THREE.DynamicDrawUsage);
  // (folded away until there's a vehicle for them: the bikes' wait for the bikes)
  for (const m of [head, tail]) for (let i = 0; i < m.count; i++) m.setMatrixAt(i, ZERO);
  const TAIL_DIM = new THREE.Color('#ff2b2b').multiplyScalar(0.55);
  const TAIL_BRAKE = new THREE.Color('#ff2b2b').multiplyScalar(1.3);
  const AMBER = new THREE.Color('#ffb020').multiplyScalar(1.2);
  const NONE = new THREE.Matrix4().makeScale(0, 0, 0);
  const BIKE_SCALE = new THREE.Vector3(BIKE_K, BIKE_K, BIKE_K);
  // (an indicator lens: 0.04 tall, 0.1 wide, bigger than an ink outline)
  const LENS = new THREE.Vector3(1, 0.57, 0.67);
  // The patrol cars' light bars: a lens lit over each dark one, a touch bigger (cars.ts `BAR`)
  const BAR_LEAN = barLean();
  const BAR_SCALE = new THREE.Vector3((BAR.w + 0.012) / 0.03, (BAR.h + 0.01) / 0.07, ((BAR.d + 0.012) * barLean()) / 0.15).multiplyScalar(CAR_SCALE);
  const BAR_COL = [new THREE.Color('#3d6bff').multiplyScalar(1.5), new THREE.Color('#e219e5').multiplyScalar(1.4)];
  scene.add(fx(head), fx(tail));

  // The bikes, once their drawing is in (`addTrafficBikes()`): each a vehicle like the cars, its rider one of the crowd
  const bikeGeos = new Map<string, BikeGeometry>();
  for (let i = 0; i < nBikes; i++) riders.push({ x: 0, y: 0, z: 0, ry: 0, scale: 0.66, clip: 'ride', u: 0, on: false });
  joinBikes = (make) => {
    const fresh: Vehicle[] = [];
    for (let i = 0; i < nBikes; i++) {
      const v = newVehicle(total + i, BIKE_MIX[i % BIKE_MIX.length], true, SPOTS[(i * 977) % SPOTS.length]);
      v.rider = i;
      fresh.push(v);
    }
    for (const [key, n] of counts) {
      if (!key.startsWith('bike:')) continue;
      const g = make(key.slice(5) as BikeId);
      bikeGeos.set(key, g);
      addFleet(key, n, BIKE_PAINTS, pair(g.paint, g.detail, n));
    }
    // Onto the road near what you're looking at, out of sight
    for (const v of fresh) {
      vehicles.push(v);
      if (!respawn(v, CROWD_VIEW.focus.x, CROWD_VIEW.focus.z)) place(v);
      resetBody(v.body, 0, v.yaw);
    }
  };


  // Headlight beams on the road
  // (the bikes' wait under the ground until there are bikes)
  const beamPos = new Float32Array(nVeh * 3).map((_, i) => (i % 3 === 1 ? -50 : 0));
  const beamGeo = new THREE.BufferGeometry();
  beamGeo.setAttribute('position', new THREE.BufferAttribute(beamPos, 3));
  const beamMat = lit(new THREE.PointsMaterial({ color: '#fff0c0', map: glowTex, size: 1.6, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), 0, 0.28);
  scene.add(fx(new THREE.Points(beamGeo, beamMat)));


  // Traffic lights at the lit junctions: one pole on the right of each way in, facing the traffic it holds.
  // Poles, housings and lamps are three instanced meshes, the lamps lit per instance.
  const colors = { r: '#ff2b2b', y: '#ffc23d', g: '#2bff88' };
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const poleMats: THREE.Matrix4[] = [];
  const boxMats: THREE.Matrix4[] = [];
  const lamps: { m: THREE.Matrix4; j: Junction; phase: Phase; c: 'r' | 'y' | 'g' }[] = [];
  /** The left-turn arrows under the lamps where an avenue has a turn lane (docs/highway-plan.md Phase 6, routes.ts `arrows`) */
  const arrowLamps: { m: THREE.Matrix4; j: Junction; phase: Phase }[] = [];
  const tq = new THREE.Quaternion();
  const yAxis = new THREE.Vector3(0, 1, 0);
  for (const j of JUNCTIONS) {
    // (and a ramp meter's, at its on-ramp's foot facing the frontage road's traffic: docs/exits-plan.md 6a3)
    if (!j.lit && !j.meter) continue;
    for (const s of j.streets) {
      if (j.meter && s.kind === 'ramp') continue;
      // Each way the street comes into the junction: from before it along the street and from after it
      // (a diagonal only from its far end; round a loop, both)
      const len = streetLength(s);
      let along = 0;
      for (let d = 0, best = Infinity; d <= len; d += 0.5) {
        const q = pointAt(s, d).at;
        const e = Math.hypot(q[0] - j.at[0], q[1] - j.at[1]);
        if (e < best) [best, along] = [e, d];
      }
      const ins: Pt[] = [];
      for (const back of [-6, 6]) {
        const d = along + back;
        if (s.loop) ins.push(pointAt(s, (d + len) % len).at);
        else if (d >= 0 && d <= len) ins.push(pointAt(s, d).at);
      }
      for (const from of ins) {
        const l = Math.hypot(j.at[0] - from[0], j.at[1] - from[1]);
        const u: Pt = [(j.at[0] - from[0]) / l, (j.at[1] - from[1]) / l];
        const r = rightOf(...u);
        // Back from the junction along the kerb until clear of the other streets' asphalt
        let x = 0;
        let z = 0;
        for (let back = 0; back < 12; back += 0.1) {
          x = j.at[0] - u[0] * back + r[0] * (s.half + 0.35);
          z = j.at[1] - u[1] * back + r[1] * (s.half + 0.35);
          if (j.streets.every((o) => o === s || distToStreet(o, [x, z]) > o.half + 0.3)) break;
        }
        const ry = Math.atan2(-u[0], -u[1]);
        const phase = phaseAt(j, u);
        tq.setFromAxisAngle(yAxis, ry);
        poleMats.push(new THREE.Matrix4().compose(new THREE.Vector3(x, SLAB + 0.95, z), tq, new THREE.Vector3(0.07, 1.9, 0.07)));
        const arrow = j.arrows.includes(phase);
        boxMats.push(new THREE.Matrix4().compose(new THREE.Vector3(x, SLAB + (arrow ? 1.665 : 1.75), z), tq, new THREE.Vector3(0.2, arrow ? 0.72 : 0.55, 0.16)));
        if (arrow) {
          const off = new THREE.Vector3(0, 0, 0.085).applyAxisAngle(yAxis, ry);
          arrowLamps.push({ m: new THREE.Matrix4().compose(new THREE.Vector3(x + off.x, SLAB + 1.92 - 3 * 0.17, z + off.z), tq, new THREE.Vector3(1, 1, 1)), j, phase });
        }
        (['r', 'y', 'g'] as const).forEach((c, k) => {
          const off = new THREE.Vector3(0, 0, 0.085).applyAxisAngle(yAxis, ry);
          lamps.push({ m: new THREE.Matrix4().compose(new THREE.Vector3(x + off.x, SLAB + 1.92 - k * 0.17, z + off.z), tq, new THREE.Vector3(1, 1, 1)), j, phase, c });
        });
      }
    }
  }
  const instanced = (geo: THREE.BufferGeometry, mat: THREE.Material, list: THREE.Matrix4[]) => {
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((m, i) => im.setMatrixAt(i, m));
    return im;
  };
  const poles = instanced(unit, toon('#1b1830'), poleMats);
  poles.castShadow = true;
  const boxes = instanced(unit, toon('#14121f'), boxMats);
  const lampMesh = instanced(
    new THREE.CircleGeometry(0.06, 12),
    new THREE.MeshBasicMaterial({ color: '#ffffff' }),
    lamps.map((l) => l.m)
  );
  lamps.forEach((_, i) => lampMesh.setColorAt(i, new THREE.Color(1, 1, 1)));
  scene.add(poles, boxes, fx(lampMesh));
  // (an arrow pointing to the driver's left: the lamp's own -x)
  const arrowShape = new THREE.Shape([
    new THREE.Vector2(-0.065, 0),
    new THREE.Vector2(-0.01, 0.05),
    new THREE.Vector2(-0.01, 0.018),
    new THREE.Vector2(0.055, 0.018),
    new THREE.Vector2(0.055, -0.018),
    new THREE.Vector2(-0.01, -0.018),
    new THREE.Vector2(-0.01, -0.05),
  ]);
  const arrowMesh = instanced(new THREE.ShapeGeometry(arrowShape), new THREE.MeshBasicMaterial({ color: '#ffffff' }), arrowLamps.map((l) => l.m));
  arrowLamps.forEach((_, i) => arrowMesh.setColorAt(i, new THREE.Color(1, 1, 1)));
  if (arrowLamps.length) scene.add(fx(arrowMesh));
  const lampCol = new THREE.Color();
  const base = { r: new THREE.Color(colors.r), y: new THREE.Color(colors.y), g: new THREE.Color(colors.g) };
  /** The phases with a car inside each junction */
  const occupied = JUNCTIONS.map(() => new Set<Phase>());

  const M = new THREE.Matrix4();
  const L = new THREE.Matrix4();
  const T = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const q2 = new THREE.Quaternion();
  const lean = new THREE.Euler();
  const T0 = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const carBall = new THREE.Sphere();

  /** How fast a car may go to stop short of someone (or something) in its road (roadahead.ts, fetched after the start: nobody's in the road before that) */
  let shortOf: typeof import('./roadahead').shortOf = () => Infinity;
  void import('./roadahead').then((m) => (shortOf = m.shortOf));

  /** How far a car is from the camera (for how loud it is) */
  const offEye = (v: { x: number; z: number }) => Math.hypot(v.x - CROWD_VIEW.eye.x, v.z - CROWD_VIEW.eye.z);

  tick(({ t, dt, night }) => {
    // Lamp states
    lamps.forEach((l, i) => {
      const s = lightState(l.j, l.phase, t);
      lampMesh.setColorAt(i, lampCol.copy(base[l.c]).multiplyScalar(s === l.c ? 1.6 + night * 1.6 : 0.12));
    });
    lampMesh.instanceColor!.needsUpdate = true;
    arrowLamps.forEach((l, i) => {
      const s = lightState(l.j, l.phase, t, true);
      arrowMesh.setColorAt(i, lampCol.copy(s === 'r' ? base.r : s === 'y' ? base.y : base.g).multiplyScalar(s === 'r' ? 0.1 : 1.6 + night * 1.6));
    });
    if (arrowLamps.length) arrowMesh.instanceColor!.needsUpdate = true;

    // (everything it stops short of: the parked, the taxis, the other players and their vehicles)
    const stops = [...stoppers, ...bodies.others, ...bodies.afoot];
    // Junctions with a vehicle still inside them, by the phase it came in on; and each vehicle's own junction this
    // frame (the one it's inside, else the one it's coming up to), how it crosses it and how long it has stood at its
    // line, for the left turns (traffic.ts `yieldsLeft()`)
    for (const o of occupied) o.clear();
    for (const v of vehicles) {
      const c = v.comer;
      c.j = -1;
      c.phase = null;
      c.d = Infinity;
      c.inBox = false;
      c.fx = v.fx;
      c.fz = v.fz;
      c.v = v.v;
      const crosses = crossesFor(v.route);
      const front = v.p + v.len / 2;
      for (let k = 0; k < v.route.stops.length; k++) {
        const s = v.route.stops[k];
        const d = s.enter - 1.0 - front;
        if (front > s.enter && v.p - v.len / 2 < s.exit) {
          occupied[s.j.ix].add(s.phase);
          if (c.inBox) continue;
          c.inBox = true;
        } else if (c.inBox || d < -0.05 || d > 10 || d >= c.d) continue;
        c.j = s.j.ix;
        c.phase = s.phase;
        c.turn = crosses[k];
        c.d = d;
      }
      // Standing at its line (not short of it in a queue, not in the box)
      c.stood = !c.inBox && c.d < 1.5 && v.v < 0.3 ? c.stood + dt : 0;
    }

    // The swing bridge's barriers (swingbridge.ts): down while it swings for the tall ship
    const swingShut = swingAt(Date.now() / 1000).shut;
    for (const v of vehicles) {
      let target = v.vmax;
      // (the traffic coming onto it waits at them)
      const hold = barrierHold(v.x, v.z, v.fx, v.fz, v.len / 2, swingShut);
      if (hold < 12) target = Math.min(target, Math.max(0, (hold - 0.6) * 1.3));
      // Follow whoever is ahead going the same way (any route: routes share lanes)
      for (const o of vehicles) {
        // (up on the raised highway or its ramps and down under them never meet)
        if (o === v || o.fx * v.fx + o.fz * v.fz < 0.5 || Math.abs(o.y - v.y) > 1.5) continue;
        const rx = o.x - v.x;
        const rz = o.z - v.z;
        const along = rx * v.fx + rz * v.fz;
        if (along <= 0 || along > 12) continue;
        if (Math.abs(rx * v.fz - rz * v.fx) > 0.9) continue;
        const gap = along - (o.len + v.len) / 2;
        target = Math.min(target, Math.max(0, (gap - 0.9) * 1.6));
      }
      // Stop lines: just before each junction, for red, late yellow or traffic still crossing the other way
      for (const s of v.route.stops) {
        const d = s.enter - 1.0 - (v.p + v.len / 2);
        if (d < -0.05 || d > 10) continue;
        const light = s.j.lit || s.j.meter ? lightState(s.j, s.phase, t, s.left) : 'g';
        let blocked = false;
        for (const ph of occupied[s.j.ix]) if (ph !== s.phase) blocked = true;
        // Turning left across the oncoming lane: wait at the line for whoever's coming the other way on the same
        // green, in the box or about to be (traffic.ts yieldsLeft; two left-turners let the first to arrive go)
        const me = v.comer;
        if (!blocked && me.j === s.j.ix && me.turn === 'L')
          for (const o of vehicles) {
            if (o === v || o.comer.j !== s.j.ix || o.comer.phase !== s.phase || Math.abs(o.y - v.y) > 1.5) continue;
            if (yieldsLeft(me, o.comer)) {
              blocked = true;
              break;
            }
          }
        if (light === 'r' || (light === 'y' && d > 1.2) || blocked) target = Math.min(target, Math.max(0, d * 1.3));
      }
      // Someone walking in the road ahead (or anything else in it): stop short of them
      // (at its own height: up on the raised highway, only what's up there)
      const byYou = walker.on && Math.abs(walker.y - v.y) < 1.5 ? shortOf(v, walker) : Infinity;
      target = Math.min(target, byYou);
      // (and your vehicles left parked in the road, drive.ts: the traffic queues behind them)
      let byParked = Infinity;
      for (const w of stops) {
        if (!w.on || Math.abs((w.y ?? 0) - v.y) >= 1.5) continue;
        const short = shortOf(v, w);
        if (w.parked) byParked = Math.min(byParked, short);
        target = Math.min(target, short);
      }
      // Standing behind a parked vehicle: how long for (a car held too long, out of sight, is put back elsewhere below)
      v.held = byParked < 0.1 && v.v < 0.1 ? v.held + dt : 0;
      // Held up by you: a toot after a while, again now and then; behind a parked vehicle once (quieter the further off)
      // (never a patrol car: they never bother you)
      const heldUp = v.v < 0.1 && (byYou < 0.1 || byParked < 0.1);
      if (v.model !== 'police' && hornDue(v.horn, heldUp, dt, v.seed) && (byYou < 0.1 || v.horn.n === 1) && opts.sfx) opts.sfx('horn', Math.max(0, 1 - offEye(v) / 45) * 0.9);
      // A bus stops at its stops (transit.ts): slowing in, standing with its doors open (the traffic behind waits), pulling away;
      // a delivery truck at its loading bays (fleet.ts), standing longer with its hazards on
      if (v.bus) {
        const bay = v.stops === 'bay';
        const bs = busStep(v.bus, v.p + v.len / 2, v.v, v.route.len, stopsOf(v), dt, v.seed, bay ? BAY_DWELL : undefined);
        target = Math.min(target, bs.cap);
        v.hazard = bay && v.bus.at >= 0;
        if (bs.doors && opts.sfx && !bay) opts.sfx('doors', Math.max(0, 1 - offEye(v) / 40) * 0.8);
      }
      // Stopped, it waits its own reaction time before moving off (a queue peels from the front)
      v.mover.v = v.v;
      target = pullAway(v.mover, target, dt);
      v.brake = braking(v.v, target);
      const acc = target > v.v ? 1.8 : 5;
      v.v += Math.max(-acc * dt, Math.min(acc * dt, target - v.v));
      v.p += v.v * dt;
      v.turn = indicating(turnsFor(v.route), v.p + v.len / 2, v.route.len);
      // Round and round: every route is a loop
      if (v.p > v.route.len) {
        v.p -= v.route.len;
        v.seg = 0;
      }
    }
    // Spent where you are: a car far off and out of sight goes back on the road near you, out of sight
    if (CROWD_VIEW.on) {
      const f = CROWD_VIEW.focus;
      for (const v of vehicles) {
        carBall.center.set(v.x, (onHills(v.x, v.z) ? heightAt(v.x, v.z) : 0) + 0.6, v.z);
        carBall.radius = v.len / 2 + 1;
        const inView = CROWD_VIEW.frustum.intersectsSphere(carBall);
        const seen = inView && Math.hypot(v.x - CROWD_VIEW.eye.x, v.z - CROWD_VIEW.eye.z) < POOL_FAR;
        // Stood behind a parked vehicle too long with nobody looking (traffic.ts): back on the road elsewhere, so a
        // vehicle left in a junction never stalls a lane for good
        if (heldTooLong(v.held, seen)) {
          respawn(v, f.x, f.z, v.home?.spots);
          continue;
        }
        // (a district's own: back on its streets once it's wandered off them, out of sight)
        if (v.home) {
          if (inRect(v.home.rect, v.x, v.z, 20) || seen) continue;
          respawn(v, f.x, f.z, v.home.spots);
          continue;
        }
        const d = Math.hypot(v.x - f.x, v.z - f.z);
        if (d < POOL_R || (d < POOL_FAR && inView)) continue;
        respawn(v, f.x, f.z);
      }
    }

    // Instances: the cars in view, those in the sun's shadow box first (the shadow map draws only them),
    // in full near the camera and in their far form beyond (culled by three.js, one car at a time)
    for (const f of fleets.values()) f.front.length = f.back.length = 0;
    let hi = 0;
    let ti = 0;
    const QY = new THREE.Quaternion();
    const ONE = new THREE.Vector3(1, 1, 1);
    const lamp = (mesh: THREE.InstancedMesh, i: number, at: THREE.Matrix4, p: Readonly<Spot> | null, col?: THREE.Color, scale = ONE) => {
      // (a lamp on a bowed nose or tail is turned to face out of it: cars.ts `Spot`)
      mesh.setMatrixAt(i, p ? L.multiplyMatrices(at, p[4] ?? T.compose(T0.set(p[0], p[1], p[2]), QY.setFromAxisAngle(up, p[3] ?? 0), scale)) : NONE);
      if (col) mesh.setColorAt(i, col);
    };
    vehicles.forEach((v, idx) => {
      place(v);
      // The body nods under braking and leans out of a turn (traffic.ts), on top of its heading
      bodyMotion(v.body, v.v, v.dyaw, dt);
      // (over Harbour Bridge's hump: up it, its nose along the deck's slope; harbour.ts)
      // (and up and down the airport's departures deck: its ramps climb along x; airfield.ts)
      // (and up and down Crestmont's hill roads, on their beds: terrain.ts)
      const rise = (x: number, z: number, yaw: number) =>
        onHills(x, z) ? Math.atan(riseAlong(x, z, Math.cos(yaw), -Math.sin(yaw))) : onHarbour(x, z) ? Math.atan(-Math.sin(yaw) * deckSlope(z)) : Math.atan(Math.cos(yaw) * departuresSlope(x, z));
      const groundY = (x: number, z: number) => (onHills(x, z) ? heightAt(x, z) : onHarbour(x, z) ? deckY(z) : departuresRoadY(x, z));
      // (up on the raised highway's deck and its ramps: the route's own height, routes.ts heightOn)
      const ry = heightOn(v.route, v.p, v.seg);
      const hb = ry > 0.02 ? ry : groundY(v.dx, v.dz);
      v.y = hb;
      const climb = ry > 0.02 ? Math.atan(climbOn(v.route, v.p, v.seg)) : rise(v.dx, v.dz, v.dyaw);
      if (v.bike) {
        // A bike leans into its turns, a little (fleet.ts), and is drawn at its rider's size
        const rate = Number.isNaN(v.last) ? 0 : Math.atan2(Math.sin(v.dyaw - v.last), Math.cos(v.dyaw - v.last)) / Math.max(dt, 1e-3);
        v.last = v.dyaw;
        v.lean += (trafficLean(v.v, rate) - v.lean) * (1 - Math.exp(-6 * Math.min(dt, 0.25)));
        q.setFromAxisAngle(up, v.dyaw).multiply(q2.setFromEuler(lean.set(v.lean, 0, climb)));
        M.compose(T0.set(v.dx, ROAD_Y + hb, v.dz), q, BIKE_SCALE);
      } else {
        q.setFromAxisAngle(up, v.dyaw).multiply(q2.setFromEuler(lean.set(v.body.roll, 0, v.body.pitch + climb)));
        M.makeRotationFromQuaternion(q).setPosition(v.dx, ROAD_Y + hb, v.dz);
      }
      v.matrix.copy(M);
      // The rig's trailer behind it, along its own heading (no nod or lean: it follows the tractor)
      const tr = v.trailer;
      if (tr) {
        const ta = rigAlong(v.p).axles;
        const tq = ((ta % v.route.len) + v.route.len) % v.route.len;
        const ty = heightOn(v.route, tq, tr.seg[2]);
        const th = ty > 0.02 ? ty : groundY(tr.x, tr.z);
        q.setFromAxisAngle(up, tr.yaw).multiply(q2.setFromEuler(lean.set(0, 0, ty > 0.02 ? Math.atan(climbOn(v.route, tq, tr.seg[2])) : rise(tr.x, tr.z, tr.yaw))));
        tr.matrix.makeRotationFromQuaternion(q).setPosition(tr.x, ROAD_Y + th, tr.z);
      }
      v.near = !CROWD_VIEW.on || isNear(Math.hypot(v.x - CROWD_VIEW.eye.x, CROWD_VIEW.eye.y, v.z - CROWD_VIEW.eye.z), farDist, v.near);
      // (nor anything on a street a cut scene keeps empty: makeway.ts)
      const off = !!quiet.rect && inRect(quiet.rect, v.x, v.z, 0);
      // (a bike far off isn't drawn at all: it has no far form, it's a speck)
      if (v.far >= 0) {
        farCars.show(v.far, !v.near && !off);
        if (!v.near) farCars.place(v.far, M);
      }
      if (tr) {
        farCars.show(tr.far, !v.near && !off);
        if (!v.near) farCars.place(tr.far, tr.matrix);
      }
      const key = fleetKey(v);
      const f = fleets.get(key)!;
      const tf = tr ? fleets.get('trailer')! : null;
      let drawn = false;
      if (off) drawn = false;
      else if (v.near && !CROWD_VIEW.on) {
        f.front.push(v);
        tf?.front.push(v);
        drawn = true;
      } else if (v.near) {
        carBall.center.set(v.x, hb + 0.6, v.z);
        carBall.radius = v.len / 2 + 0.6;
        const shadow = !CROWD_VIEW.shadowOn || CROWD_VIEW.shadow.intersectsSphere(carBall);
        if (shadow) {
          f.front.push(v);
          tf?.front.push(v);
          drawn = true;
        } else if (CROWD_VIEW.frustum.intersectsSphere(carBall)) {
          f.back.push(v);
          tf?.back.push(v);
          drawn = true;
        }
      }
      // Its rider, sat on its seat (the crowd draws them: buildPeople)
      if (v.rider >= 0) {
        const r = riders[v.rider];
        r.on = drawn;
        if (drawn) {
          const id = v.model as BikeId;
          const [sx, sy] = BIKES[id].seat;
          const [, ry] = riderRoot(id);
          T0.set(sx, sy, 0).applyMatrix4(M);
          r.x = T0.x;
          r.y = T0.y - (sy - ry) * BIKE_K;
          r.z = T0.z;
          r.ry = Math.atan2(Math.cos(v.dyaw), -Math.sin(v.dyaw));
          r.scale = DRIVER_SCALE * BIKE_K;
          r.clip = RIDE_CLIP[id];
          const k = Math.min(1, Math.abs(v.v) / 1.2);
          r.u = 1 - k * k * (3 - 2 * k);
        }
      }
      // Its lamps: two head and two tail (a bike one of each), on the trailer's tail for a rig
      const bg = v.bike ? bikeGeos.get(key)! : null;
      const g = bg ? null : carGeometry(v.model as CarId, { crew: true });
      const tg = tr ? trailerGeometry() : null;
      const back = tr ? tr.matrix : M;
      for (let k = 0; k < 2; k++) {
        lamp(head, hi++, M, off ? null : bg ? (k ? null : bg.head) : g!.head[k]);
        lamp(tail, ti++, back, off ? null : bg ? (k ? null : bg.tail) : (tg ?? g!).tail[k], v.brake ? TAIL_BRAKE : TAIL_DIM);
      }
      // The indicators: the turning side's two lenses (right is +z, the car's left -z) while the flash is on; both
      // sides (the hazards) on a truck standing at its bay
      const on = !off && (v.turn || v.hazard) && blinkOn(t, v.seed);
      for (let k = 0; k < 4; k++) {
        const side = k % 2 === 0 ? 'R' : 'L';
        if (on && !bg && (v.hazard || side === v.turn)) lamp(tail, ti, k < 2 ? M : back, k < 2 ? g!.turn[k] : (tg ? tg.turn[k - 2] : g!.turn[k]), AMBER, LENS);
        else tail.setMatrixAt(ti, NONE);
        ti++;
      }
      // A patrol car's light bar, now and then (fleet.ts)
      if (v.bar >= 0) {
        const lit = off ? 0 : barLit(t, v.seed);
        for (const k of [0, 1] as const) {
          const i = nVeh * PER_CAR + v.bar * 2 + k;
          if (lit === k + 1) lamp(tail, i, M, [BAR.x * CAR_SCALE, BAR.y * CAR_SCALE, (k ? 1 : -1) * BAR.z * BAR_LEAN * CAR_SCALE], BAR_COL[k], BAR_SCALE);
          else tail.setMatrixAt(i, NONE);
        }
      }
      beamPos.set([v.x + v.fx * (v.len / 2 + 1.4), off ? -50 : 0.06, v.z + v.fz * (v.len / 2 + 1.4)], idx * 3);
    });
    for (const f of fleets.values()) {
      let k = 0;
      for (const v of [...f.front, ...f.back]) {
        const at = f.pick(v);
        for (const m of f.meshes) m.setMatrixAt(k, at);
        f.meshes[0].setColorAt(k, f.paints[v.slot]);
        k++;
      }
      f.shadow = f.front.length;
      f.view = k;
      f.meshes[0].instanceColor!.needsUpdate = true;
      // (no draw call at all for a fleet with nobody in it)
      for (const m of f.meshes) m.visible = k > 0;
    }
    for (const m of moving) m.instanceMatrix.needsUpdate = true;
    tail.instanceColor!.needsUpdate = true;
    beamGeo.attributes.position.needsUpdate = true;
  });
}

/* ======================================================================
   People
   ====================================================================== */

/** A closed walk round a block on its sidewalk: corners, and the distance along it at each */
interface Loop {
  pts: Pt[];
  cum: number[];
  len: number;
  /** The block it goes round (its number among the walks), and the crossings leaving from each corner (pedestrians.ts) */
  block: number;
  exits: Map<number, Link[]>;
}
interface Person {
  kind: 'walk' | 'idle' | 'park' | 'ride';
  /** A walker round one of the south's blocks: their feet on its pavement as the ground rolls (southpeople.ts) */
  lift?: boolean;
  /** A rider in the traffic: their bike's (`riders`) */
  ride?: number;
  /** Westlake Park's people (parklife.ts): where they are is a function of the time */
  park?: ParkPerson;
  m?: Moment;
  loop?: Loop;
  /** The corner the walker last passed */
  seg: number;
  /** Distance from the kerb: each lane has its own, so walkers never share a line */
  inset: number;
  /** Standing height (or seat height for someone sitting) */
  y?: number;
  act?: Idle['act'];
  /** How big (PERSON_SCALE unless set: kids) */
  scale?: number;
  /** An idle only sometimes there (`Idle.when`): stood out of the world while it says no, back at `home` when it does */
  when?: (hour: number) => boolean;
  home?: { x: number; z: number };
  /** How far they've walked in all (their walk is played at its stride from it) */
  walked: number;
  u: number;
  dir: 1 | -1;
  speed: number;
  phase: number;
  x: number;
  z: number;
  ry: number;
  /** Facing actually shown, eased towards ry so corners turn smoothly */
  face: number;
  /** City life plan, Phase 3: on a crossing (from where to where, how far along), or waiting at the kerb for one */
  cross?: { x0: number; z0: number; x1: number; z1: number; len: number; s: number; link: Link };
  wait?: { link: Link; since: number };
  /** How many crossings they've reached (whether they take one is their own pattern) */
  crossed: number;
  seed: number;
  /** Noticing you: how long they keep looking */
  notice: { hold: number };
  /** Brushed by you (the revamp's Phase 3): a step aside, out and back over `BUMP.t` */
  bump?: { x: number; z: number; t: number };
}
/** Slots kept in the crowd for people who come with a district's chunk (`LifeOpts.reserve`), and those who came before it was built */
const spare: Person[] = [];
const early: { idle: Idle[]; movers: ParkPerson[] }[] = [];
/** A still city's people picked again for what the camera sees (character.ts `look()`): index.ts, each frame under reduced motion */
export let crowdLook: (() => void) | undefined;
/** Places everyone again for the last frame (buildPeople's), after a chunk's people have taken their spare slots */
let repaint: (() => void) | null = null;
/**
 * People who come with a district's chunk (Sunridge's, sunlife.ts): each takes a spare slot in the crowd, with
 * whatever outfit the boot gave it; past the spare slots the rest are left out. The chunk trims its own lists for phones.
 */
/**
 * Who in the crowd's standing about is cheering (docs/kart-west-plan.md Phase 4): set by the kart park's race to a
 * test of where a person stands (kartcrowd.ts `excited()`), null otherwise; checked only for those looking, chatting
 * or sitting, and keep it cheap (a box first)
 */
export const CHEER: { fn: ((x: number, z: number) => boolean) | null } = { fn: null };

/** Dresses a spare slot's person for where they've been put (set by `buildPeople()` once the crowd's meshes exist) */
let dresser: ((p: Person) => void) | null = null;
export function addPeople(idle: readonly Idle[], movers: readonly ParkPerson[]) {
  if (!bodies.people.length) {
    early.push({ idle: [...idle], movers: [...movers] });
    return;
  }
  for (const c of idle) {
    const p = spare.pop();
    if (!p) break;
    Object.assign(p, { x: c.x, z: c.z, y: c.y, act: c.act, scale: c.scale, ry: c.ry, face: c.ry, when: c.when, home: c.when && { x: c.x, z: c.z } });
    dresser?.(p);
  }
  for (const pp of movers) {
    const p = spare.pop();
    if (!p) break;
    Object.assign(p, { kind: 'park', park: pp, m: moment(), face: NaN });
    dresser?.(p);
  }
  repaint?.();
}
/** The row an idle person's act plays (a queue stands in their own idle) */
const clipOf = (act: IdleAct, idle: CrowdClip): CrowdClip => (act === 'queue' ? idle : act);
/** The bump: within `r` (plus the walker's reach) of you going by, they step `out` aside and back over `t` seconds */
const BUMP = { r: 0.42, out: 0.14, t: 0.45 };
/** Where someone stands making way for a film (makeway.ts) */
const wayOut = { x: 0, z: 0 };

/** Sidewalk lanes round the outside of a block: two each way, each at its own distance from the lot and its own pace */
const WALK_LANES: { inset: number; dir: 1 | -1; speed: number }[] = [
  { inset: -0.16, dir: 1, speed: 0.6 },
  { inset: -0.31, dir: 1, speed: 0.52 },
  { inset: -0.47, dir: -1, speed: 0.56 },
  { inset: -0.62, dir: -1, speed: 0.48 },
];
const PERSON_SCALE = FIGURE_SCALE;
/** How far the hips sit above the feet when seated, at PERSON_SCALE */
const SEAT_DROP = (HIP_HEIGHT - 0.03) * PERSON_SCALE;

function buildPeople(scene: THREE.Scene, opts: LifeOpts, crowd: Idle[], tick: (f: Tick) => void) {
  const people: Person[] = [];
  // Round downtown's blocks (the square and the pocket parks too), and the south row's (the street life across the river),
  // and round Liberty Bridge's high walkways and galleries, up between its towers
  const walks: { poly: Pt[]; y?: number; lift?: boolean }[] = [
    ...PLAN.blocks.filter((b) => b.id.startsWith('dt-') || (b.use === 'district' && b.ref!.startsWith('S'))).map((b) => ({ poly: b.poly })),
    ...DECK_STROLLS.map((poly) => ({ poly, y: LIBERTY_HIGH })),
  ];
  // ...and round The Trenches' blocks nearest The Block, with walkers of their own (so downtown keeps its crowd)
  const town = walks.length;
  walks.push(...PLAN.blocks.filter((b) => TRENCH_WALKS.includes(b.id)).map((b) => ({ poly: b.poly })));
  // ...and round Uptown's blocks by the plaza and the diagonal (finance plan Phase 6)
  walks.push(...PLAN.blocks.filter((b) => UPTOWN_WALKS.includes(b.id)).map((b) => ({ poly: b.poly })));
  // ...and round the south's: the High Road's north side and the village's blocks round St Aldwyn's (docs/south-plan.md
  // Phase 6c), their feet on the pavement as the ground rolls
  walks.push(...PLAN.blocks.filter((b) => SOUTH_WALKS.includes(b.id)).map((b) => ({ poly: b.poly, lift: true })));
  // ...and up and down the waterfront's boardwalk
  walks.push({ poly: STROLL, y: BOARDWALK_Y });
  // ...and round Crestmont's Drive (docs/crestmont-plan.md Phase 8), its shoppers carrying their bags
  const drive = walks.length;
  walks.push(...PLAN.blocks.filter((b) => (DRIVE_BLOCKS as readonly string[]).includes(b.id)).map((b) => ({ poly: b.poly })));
  // ...and round the Neon Mile's two rows (docs/strip-plan.md Phase 5), with their shopping too
  walks.push(...PLAN.blocks.filter((b) => b.ref === 'strip').map((b) => ({ poly: b.poly })));
  const shopper = (p: Person) => p.kind === 'walk' && p.loop!.block >= drive && (p.phase * 7) % 3 < 2;
  const walkers = Math.round((opts.walkers * walks.length) / town);
  const blocks = walks.map((w) => w.poly);
  // The crossings between the blocks (pedestrians.ts): at the lit junctions, over one street (not from the bridge's walkway);
  // at the interchanges' frontage roads' junctions too since docs/exits-plan.md 7a3 (their sidewalks on the far side
  // from the deck: exits3d.ts)
  const links = crossingLinks(
    walks.map((w) => (w.y === undefined ? w.poly : [])),
    PLAN.streets
  );
  const nearestIdx = (pts: Pt[], at: Pt, tol: number) => {
    let best = -1;
    let bd = tol;
    pts.forEach((q, i) => {
      const d = Math.hypot(q[0] - at[0], q[1] - at[1]);
      if (d < bd) [bd, best] = [d, i];
    });
    return best;
  };
  const loops = new Map<string, Loop>();
  const loopOf = (b: number, inset: number) => {
    const key = `${b}:${inset}`;
    let l = loops.get(key);
    if (!l) {
      const pts = outset(blocks[b], -inset);
      const cum = [0];
      for (let i = 1; i <= pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i % pts.length][0] - pts[i - 1][0], pts[i % pts.length][1] - pts[i - 1][1]));
      // Each crossing leaves from the lane's corner nearest the block's
      const exits = new Map<number, Link[]>();
      for (const link of links) {
        if (link.a !== b) continue;
        const k = nearestIdx(pts, link.from, 1.5);
        if (k < 0) continue;
        if (!exits.has(k)) exits.set(k, []);
        exits.get(k)!.push(link);
      }
      loops.set(key, (l = { pts, cum, len: cum.at(-1)!, block: b, exits }));
    }
    return l;
  };
  // Spread walkers evenly round each lane. Everyone in a lane keeps the same
  // pace, so nobody walks through the person in front.
  const perLane = new Map<string, number[]>();
  for (let i = 0; i < walkers; i++) {
    const key = `${i % blocks.length}:${Math.floor(i / blocks.length) % WALK_LANES.length}`;
    if (!perLane.has(key)) perLane.set(key, []);
    perLane.get(key)!.push(i);
  }
  for (const [key, members] of perLane) {
    const [b, l] = key.split(':').map(Number);
    const lane = WALK_LANES[l];
    const loop = loopOf(b, lane.inset);
    const off = rand() * loop.len;
    members.forEach((_, k) => {
      const u = (off + (k / members.length) * loop.len) % loop.len;
      // (the side they start on, so the first frame doesn't read as a corner passed)
      let seg = 0;
      while (seg < loop.pts.length - 1 && loop.cum[seg + 1] < u) seg++;
      people.push({
        kind: 'walk',
        loop,
        seg,
        inset: lane.inset,
        y: walks[b].y,
        lift: walks[b].lift,
        u,
        dir: lane.dir,
        speed: lane.speed,
        phase: rand() * 6,
        x: 0,
        z: 0,
        ry: 0,
        face: NaN,
        walked: 0,
        crossed: 0,
        seed: rand(),
        notice: { hold: 0 },
      });
    });
  }
  // Phones (the trim): every other idle person in The Trenches and downtown (the square, the market, the landmarks)
  const busy = (c: Idle) =>
    inTrenches(c.x, c.z) || (c.x > -6 && c.x < DOWNTOWN + 6 && c.z > -6 && c.z < DOWNTOWN + 6) || (c.x > MARKET.ox - 2 && c.x < MARKET.ox + 11 && c.z > MARKET.oz - 2 && c.z < MARKET.oz + 11);
  let every = 0;
  const idlers = opts.light ? crowd.filter((c) => !busy(c) || every++ % 2 === 0) : crowd;
  for (const c of idlers) people.push({ kind: 'idle', seg: 0, inset: 0, u: 0, dir: 1, speed: 0, phase: rand() * 6, x: c.x, z: c.z, y: c.y, act: c.act, scale: c.scale, when: c.when, home: c.when ? { x: c.x, z: c.z } : undefined, ry: c.ry, face: c.ry, walked: 0, crossed: 0, seed: rand(), notice: { hold: 0 } });
  // Westlake Park's walkers, joggers, dog walkers, picnics, players and boaters (phones: half of them, the trim)
  // ...and Uptown's joggers on the esplanade and cyclists in the bike lanes (uptownlife.ts), and the kids at play
  // on The Trenches' courts and swings (play.ts, at their own size), the same way
  // (and Lot 9's kids on their bikes and running round its lanes: lot9.ts)
  for (const pp of [...PARK_PEOPLE, ...UPTOWN_PEOPLE, ...PLAY_PEOPLE, ...CREST_PEOPLE, ...LOT9_PEOPLE, ...CIVIC_WALKERS]) if (!(opts.light && pp.trim)) people.push({ kind: 'park', park: pp, m: moment(), seg: 0, inset: 0, u: 0, dir: 1, speed: 0, phase: rand() * 6, x: 0, z: 0, ry: 0, face: NaN, walked: 0, crossed: 0, seed: rand(), notice: { hold: 0 } });
  // The traffic's riders (vehicle plan Phase 8): sat on their bikes wherever the traffic puts them (buildTraffic)
  riders.forEach((_, k) => people.push({ kind: 'ride', ride: k, seg: 0, inset: 0, u: 0, dir: 1, speed: 0, phase: 0, x: -1e5, z: -1e5, ry: 0, face: 0, walked: 0, crossed: 0, seed: rand(), notice: { hold: 0 } }));
  // The spare slots (`addPeople()`): idle, far out of the world until a district's chunk fills them
  for (let k = 0; k < (opts.reserve ?? 0); k++) {
    const p: Person = { kind: 'idle', seg: 0, inset: 0, u: 0, dir: 1, speed: 0, phase: rand() * 6, x: -1e5, z: -1e5, ry: 0, face: 0, walked: 0, crossed: 0, seed: rand(), notice: { hold: 0 } };
    people.push(p);
    spare.push(p);
  }
  bodies.people = people;
  for (const e of early.splice(0)) addPeople(e.idle, e.movers);

  // Everyone is the shared Degen body in a city outfit by where they are and what they do (crowdlook.ts, the polish
  // plan's Phase 8: Uptown's suits and coats, The Trenches' hoodies and track, the park's joggers in track, the
  // Docks' and the Yards' workers in hi-vis, Crestmont's smart casual, the Neon Mile's party colours...), each
  // seeded from their own number so no two neighbours match; a phone in the hand of those reading one (the revamp's
  // Phase 6: an idle whose act is 'phone', and one walker in seven), a shopping bag on Crestmont's Drive
  // (the riders all in hoodies: one kind of the crowd's meshes for them, not two, wherever they ride; phones carry one
  // kind more than they did, the owner's call: `CROWD_KINDS_LIGHT`)
  const kinds = opts.light ? CROWD_KINDS_LIGHT : CROWD_KINDS;
  const phoneOf = (p: Person) => (p.kind === 'idle' ? p.act === 'phone' : p.kind === 'walk' && onPhone(p.phase / 6));
  const outfitFor = (p: Person): Outfit => {
    const r = seeded(p.seed);
    if (p.kind === 'ride') return cityOutfit(r, { district: 'town', role: 'walk', kinds: ['hoodie'] });
    // (the first spare slots, one of each kind, hold a golf club before a chunk fills them: so every kind's meshes
    // carry the club for the golfers who come with the course's chunk, docs/golf-plan.md Phase 5)
    const k = spare.indexOf(p);
    if (k >= 0 && k < kinds.length) return { ...cityOutfit(r, { role: 'golfer', kinds: [kinds[k]] }), held: 'club' };
    // (where they'll be: a walker's block, a mover's place at the start of the clock, an idle's spot)
    let x = p.x;
    let z = p.z;
    let role = roleOf({ act: p.act, scale: p.scale });
    if (p.kind === 'walk' && p.loop) {
      [x, z] = p.loop.pts[0];
      role = roleOf({ shopper: shopper(p) });
    } else if (p.kind === 'park' && p.park) {
      const m = p.park.at(0, moment());
      x = m.x;
      z = m.z;
      role = roleOf({ clip: m.clip, scale: p.park.scale, id: p.park.id });
    }
    const o = cityOutfit(r, { district: districtAt(x, z), role, kinds });
    return phoneOf(p) ? { ...o, held: 'phone' } : shopper(p) ? { ...o, held: 'shopping' } : role === 'golfer' ? { ...o, held: 'club' } : o;
  };
  const people3d = createCrowd(scene, people.map(outfitFor), { light: opts.light, still: opts.still });
  // (a spare slot filled later takes its district's look: `addPeople()`)
  dresser = (p) => {
    const i = people.indexOf(p);
    if (i >= 0) people3d.dress(i, outfitFor(p));
  };
  /** Start a walker over a crossing: from where they stand to the other block's lane corner */
  const startCrossing = (p: Person, link: Link) => {
    const to = loopOf(link.b, p.inset);
    const kb = nearestIdx(to.pts, link.to, 1.5);
    if (kb < 0) return false;
    const [x1, z1] = to.pts[kb];
    p.cross = { x0: p.x, z0: p.z, x1, z1, len: Math.hypot(x1 - p.x, z1 - p.z) || 0.01, s: 0, link };
    p.wait = undefined;
    return true;
  };
  // (how fast you're going: from where you were; a jump is a fast travel, not a run)
  let walkerX = 0;
  let walkerZ = 0;
  let walkerV = 0;
  /** Every person placed for the frame (`env`); a chunk's people added since are placed again by `repaint()` */
  const place = ({ t, dt, rain, hour }: Env) => {
    const pace = hurry(rain);
    {
      const dj = Math.hypot(walker.x - walkerX, walker.z - walkerZ);
      walkerV = walker.on && dj < 2 ? dj / Math.max(dt, 1e-3) : 0;
      walkerX = walker.x;
      walkerZ = walker.z;
      swing.t = Math.max(0, swing.t - dt);
    }
    people.forEach((p, i) => {
      // On a bike in the traffic: wherever it is (off while it isn't drawn)
      if (p.kind === 'ride') {
        const r = riders[p.ride!];
        // (nowhere while off: your car never bumps a rider who isn't there)
        p.x = r.on ? r.x : -1e5;
        p.z = r.on ? r.z : -1e5;
        if (r.on) people3d.set(i, r.x, r.y, r.z, r.ry, r.scale, r.clip, r.u);
        return;
      }
      // Late at night some have gone home; the benches' sitters go in out of the rain (city life plan, Phase 3)
      if (p.kind === 'walk' && !outAtNight(i, hour)) return;
      if (p.act && seated(clipOf(p.act, 'idle')) && rain > 0.6) return;
      // You, close by: a walker stops and watches you pass (not in the middle of the road)
      const looking = p.kind === 'walk' && !p.cross && noticing(p.notice, Math.hypot(walker.x - p.x, walker.z - p.z), walker.r, walker.on, dt);
      let standing = looking;
      // Brushed by you going past: a step aside and back (the look is noticing()'s)
      if (p.kind !== 'park' && !(p.act && seated(clipOf(p.act, 'idle'))) && walker.on && walkerV > 0.5 && !p.bump) {
        const dx = p.x - walker.x;
        const dz = p.z - walker.z;
        const dd = Math.hypot(dx, dz);
        if (dd < BUMP.r + walker.r && dd > 1e-3) p.bump = { x: dx / dd, z: dz / dd, t: BUMP.t };
      }
      // A swing of his fists near them: a step aside, away from him (never a hit: the crowd is never a target)
      if (swing.t > 0 && !p.bump && p.kind !== 'park' && !(p.act && seated(clipOf(p.act, 'idle')))) {
        const dx = p.x - walker.x;
        const dz = p.z - walker.z;
        const dd = Math.hypot(dx, dz);
        if (Math.hypot(p.x - swing.x, p.z - swing.z) < swing.r && dd > 1e-3) p.bump = { x: dx / dd, z: dz / dd, t: BUMP.t };
      }
      if (p.bump && (p.bump.t -= dt) <= 0) p.bump = undefined;
      if (p.kind === 'walk' && looking) p.ry = Math.atan2(walker.x - p.x, walker.z - p.z);
      else if (p.kind === 'walk' && p.cross) {
        // Over the crossing, a little quicker than their stroll
        const c = p.cross;
        c.s = Math.min(c.len, c.s + p.speed * pace * CROSS_PACE * dt);
        const f = c.s / c.len;
        p.x = c.x0 + (c.x1 - c.x0) * f;
        p.z = c.z0 + (c.z1 - c.z0) * f;
        p.ry = Math.atan2(c.x1 - c.x0, c.z1 - c.z0);
        p.walked += p.speed * pace * CROSS_PACE * dt;
        if (c.s >= c.len) {
          // Onto the other block's lane, at the corner they arrived at, the same way round
          const to = loopOf(c.link.b, p.inset);
          const kb = nearestIdx(to.pts, [c.x1, c.z1], 0.1);
          p.loop = to;
          p.seg = Math.max(0, kb);
          p.u = to.cum[p.seg];
          p.cross = undefined;
        }
      } else if (p.kind === 'walk' && p.wait) {
        // At the kerb until the cars have red with time to get over; a long wait and they carry on round
        if (walkLight(p.wait.link, t, p.speed * pace)) startCrossing(p, p.wait.link);
        else if (t - p.wait.since > 25) p.wait = undefined;
        else {
          // (facing across, the `wait` row below: a look both ways)
          standing = true;
          p.ry = Math.atan2(p.wait.link.to[0] - p.x, p.wait.link.to[1] - p.z);
        }
      } else if (p.kind === 'walk') {
        const lp = p.loop!;
        const was = p.seg;
        p.u = (p.u + p.dir * p.speed * pace * dt + lp.len) % lp.len;
        // The side of the block they're on
        let k = p.seg;
        while (lp.cum[k + 1] < p.u) k++;
        while (lp.cum[k] > p.u) k--;
        p.seg = k;
        const a = lp.pts[k];
        const c = lp.pts[(k + 1) % lp.pts.length];
        const f = (p.u - lp.cum[k]) / (lp.cum[k + 1] - lp.cum[k] || 1);
        p.x = a[0] + (c[0] - a[0]) * f;
        p.z = a[1] + (c[1] - a[1]) * f;
        // Facing along the side (reversed when walking the other way round)
        p.ry = Math.atan2(c[0] - a[0], c[1] - a[1]) + (p.dir === -1 ? Math.PI : 0);
        p.walked += p.speed * pace * dt;
        // Past a corner with a crossing (standing at it, not a jump of the side's index): some take it (their
        // own pattern), waiting for the lights
        if (k !== was) {
          const corner = p.dir === 1 ? k : (k + 1) % lp.pts.length;
          const exits = lp.exits.get(corner);
          const at = lp.pts[corner];
          if (exits?.length && Math.hypot(at[0] - p.x, at[1] - p.z) < 0.8) {
            p.crossed++;
            if (takesCrossing(p.seed, p.crossed)) {
              const link = exits[p.crossed % exits.length];
              if (!walkLight(link, t, p.speed * pace) || !startCrossing(p, link)) p.wait = { link, since: t };
            }
          }
        }
      } else if (p.kind === 'park') {
        const m = p.park!.at(t, p.m!);
        p.x = m.x;
        p.z = m.z;
        p.ry = m.ry;
        p.walked += m.speed * dt;
      }
      // Each plays a baked clip (crowdclips.ts): their own walk at its stride, so their feet stay put on the
      // pavement; their own idle; the rest from where their own offset puts them in it
      const seed = p.phase / 6;
      // (in the rain everyone hurries: the walk with the head down and the arms in, the revamp's Phase 6; one in
      // seven walks reading their phone, and keeps reading at a kerb instead of looking both ways)
      const phone = p.kind === 'walk' && onPhone(seed);
      const walkClip: CrowdClip = hurrying(rain) ? 'hurry' : phone ? 'phonewalk' : walkFor(seed);
      const idleClip = idleFor(seed);
      const playAt = (c: CrowdClip) => t / secondsOf(c) + seed;
      // Turn corners over a few frames instead of snapping
      if (Number.isNaN(p.face)) p.face = p.ry;
      // (a film's to watch, makeway.ts `gaze`: whoever's stood by turns to it, no quicker than they would)
      const drawn = gaze.on && p.kind === 'idle' && !(p.act && seated(clipOf(p.act, 'idle'))) && Math.hypot(p.x - gaze.cx, p.z - gaze.cz) < gaze.r;
      const ry = drawn ? Math.atan2(gaze.x - p.x, gaze.z - p.z) : p.ry;
      const turn = Math.atan2(Math.sin(ry - p.face), Math.cos(ry - p.face));
      p.face += turn * Math.min(1, dt * (drawn ? 3.5 : 9));
      const y = p.lift ? ENDS_SLAB + southLift(p.x, p.z) : p.act && seated(clipOf(p.act, 'idle')) ? (p.y ?? SLAB) - SEAT_DROP : (p.y ?? SLAB);
      // (an idle only sometimes there, the civic square's people by day: out of the world the rest of the time)
      if (p.when && p.home) {
        const here = p.when(hour);
        p.x = here ? p.home.x : -1e5;
        p.z = here ? p.home.z : -1e5;
      }
      const bk = p.bump ? BUMP.out * Math.sin(Math.PI * (1 - p.bump.t / BUMP.t)) : 0;
      let bx = p.x + (p.bump?.x ?? 0) * bk;
      let bz = p.z + (p.bump?.z ?? 0) * bk;
      // (a film's spots kept clear, makeway.ts: they bend round them, a walker turned with the curve; a bench's
      // sitter stays sat)
      let face = p.face;
      if (clearings.length && !(p.act && seated(clipOf(p.act, 'idle')))) {
        if (p.kind === 'walk' && !standing) face = wayFace(bx, bz, p.face);
        makeWay(bx, bz, wayOut);
        bx = wayOut.x;
        bz = wayOut.z;
      }
      if (p.kind === 'park') {
        const m = p.m!;
        const c = m.clip;
        const sc = p.park!.scale ?? PERSON_SCALE;
        const py = seated(c) ? m.y - (HIP_HEIGHT - 0.03) * sc : m.y;
        const clip = c === 'walk' ? walkClip : c === 'idle' ? idleClip : c;
        const u = c === 'walk' || c === 'jog' ? p.walked / (strideOf(clip) * sc) + seed : m.since !== undefined ? m.since / secondsOf(clip) : playAt(clip);
        people3d.set(i, p.x, py, p.z, p.face, sc, clip, u);
      } else if (p.kind === 'walk' && standing) {
        // Stopped: watching you go by, or at a kerb (the `wait` row from the moment they stopped: a look both ways)
        const c: CrowdClip = looking ? idleClip : p.wait ? (phone ? 'phone' : 'wait') : 'look';
        people3d.set(i, bx, y, bz, face, PERSON_SCALE, c, c === 'wait' ? (t - p.wait!.since) / secondsOf('wait') : playAt(c));
      }
      else if (p.kind === 'walk') people3d.set(i, bx, y, bz, face, PERSON_SCALE, walkClip, p.walked / (strideOf(walkClip) * PERSON_SCALE) + seed);
      else {
        let clip = clipOf(p.act ?? 'look', idleClip);
        // (cheering, while something asks for it: the kart park's fans as the karts go by, kart.ts)
        if (CHEER.fn && (p.act === 'look' || p.act === 'chat' || p.act === 'sit' || !p.act) && CHEER.fn(p.x, p.z)) clip = seated(clip) ? 'sitcheer' : 'cheer';
        people3d.set(i, bx, y, bz, face, p.scale ?? PERSON_SCALE, clip, playAt(clip));
      }
    });
    people3d.commit();
  };
  let last: Env | null = null;
  tick((env) => {
    last = env;
    place(env);
  });
  // (under reduced motion the ticks run on the first frame only: a chunk's people, added after it, are placed here)
  repaint = () => last && place({ ...last, dt: 0 });
  crowdLook = people3d.look;
}

/* ======================================================================
   River, sky traffic
   ====================================================================== */

function buildBoats(scene: THREE.Scene, opts: LifeOpts, tick: (f: Tick) => void) {
  /** A boat's hull, bow and cabin (one mesh) with its lamp, and its wake (its own material: it trails the speed) */
  const boat = (color: string, withWake: boolean) => {
    const g = moving(new THREE.Group());
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.28, 0.6), toon(color));
    hull.position.y = 0.1;
    const bow = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.5, 4).rotateZ(-Math.PI / 2).rotateX(Math.PI / 4), toon(color));
    bow.position.set(1.0, 0.1, 0);
    bow.scale.set(1, 0.5, 1);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.32, 0.46), toon('#2a3b66'));
    cabin.position.set(-0.2, 0.4, 0);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), neon(PAL.warm, 0.5, 3));
    lamp.position.set(-0.2, 0.62, 0);
    g.add(mergeMeshes([hull, bow, cabin], { cast: true, receive: true }), fx(lamp));
    // (on phones its lamp and wake aren't drawn past the tier's far: under a pixel there; lod.ts, docs/phone-far-plan.md Phase 4)
    hideFar(lamp);
    let wake: THREE.Mesh | null = null;
    if (withWake) {
      const wakeMat = new THREE.MeshBasicMaterial({ color: '#cfefff', transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, map: glowTex });
      wake = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), wakeMat);
      wake.rotation.x = -Math.PI / 2;
      wake.position.set(-1.4, 0.03, 0);
      g.add(fx(wake));
      hideFar(wake);
    }
    scene.add(g);
    return { g, wake };
  };
  const boats: { g: THREE.Group; wake: THREE.Mesh; x: number; lane: number; v: number; ph: number; horn: ReturnType<typeof newBoatHorn>; lights?: THREE.Mesh[] }[] = [];
  // Two to a lane (river plan step 4a), spread across the river, each lane one way; a lane's two keep one pace (the
  // same phase in cruise(), boats.ts), half the window apart, so they never close up. The middle lane's second is the
  // police launch, its light bar flashing blue and red
  const specs: [string, number, number, number, boolean][] = [
    ['#f3f2f7', 0, 1.1, -25, false],
    ['#4fb0ff', 0, 1.1, BOAT_R - 25, false],
    ['#e23b3b', 2, -0.8, 25, false],
    ['#2fae6b', 2, -0.8, 25 + BOAT_R, false],
    ['#ffd23f', 1, 0.6, 0, false],
    ['#23305e', 1, 0.6, BOAT_R, true],
  ];
  const phases = [rand() * 6, rand() * 6, rand() * 6];
  for (const [color, lane, v, off, police] of specs) {
    const { g, wake } = boat(color, true);
    let lights: THREE.Mesh[] | undefined;
    if (police) {
      // A white band along the hull, a light bar on the cabin (blue and red, flashing in turn)
      const band = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.06, 0.62), toon('#f3f2f7'));
      band.position.set(0, 0.18, 0);
      g.add(band);
      lights = ['#3d6bff', '#ff2d3d'].map((c, k) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.18), neon(c, 1.2, 2.4));
        m.position.set(-0.2, 0.6, k ? 0.11 : -0.11);
        g.add(fx(m));
        hideFar(m);
        return m;
      });
    }
    boats.push({ g, wake: wake!, x: CENTER.x + off, lane, v, ph: phases[lane], horn: newBoatHorn(), lights });
  }
  // The odd boat tied up at a jetty (boats.ts), riding the water
  const moored = MOORED.map((m) => {
    const { g } = boat(m.color, false);
    g.position.set(m.x, WATER_Y + 0.02, m.z);
    g.rotation.y = m.yaw;
    return { g, ph: m.x * 0.37 };
  });
  const shared = boats.map(() => ({ x: 0, z: 0, yaw: 0, len: 2, beam: 0.6 }));
  tick(({ t, dt }) => {
    bodies.boats.length = 0;
    for (const [i, b] of boats.entries()) {
      // Cruising, the speed easing up and down (boats.ts); the wake trails it
      const speed = cruise(b.v, t, b.ph);
      b.x += speed * dt;
      // The whole river, but only round you: a boat drifting off one way comes back round from the other
      const f = CROWD_VIEW.on ? CROWD_VIEW.focus.x : CENTER.x;
      const lo = Math.max(EXT[0] + 6, f - BOAT_R);
      const hi = Math.min(EXT[1] - 6, f + BOAT_R);
      b.g.visible = hi - lo > 30;
      if (!b.g.visible) continue;
      if (b.x > hi) b.x = lo + ((b.x - hi) % (hi - lo));
      if (b.x < lo) b.x = hi - ((lo - b.x) % (hi - lo));
      // A horn coming up to each bridge (quieter the further off)
      if (boatHornDue(b.horn, b.x, speed) && opts.sfx && dt > 0) opts.sfx('boatHorn', Math.max(0, 1 - Math.hypot(b.x - CROWD_VIEW.eye.x, boatZ(b.lane, b.x) - CROWD_VIEW.eye.z) / 90) * 0.7);
      const w = wakeOf(speed, Math.abs(b.v));
      b.wake.scale.set(w.len, w.width, 1);
      b.wake.position.x = -(0.75 + w.len / 2);
      (b.wake.material as THREE.MeshBasicMaterial).opacity = 0.35 * w.alpha;
      // ...along the river's curves, swinging round Pier 7's head, turning into the swing
      const z = boatZ(b.lane, b.x);
      const slope = (boatZ(b.lane, b.x + 0.5) - boatZ(b.lane, b.x - 0.5)) * Math.sign(b.v);
      b.g.position.set(b.x, WATER_Y + 0.02 + Math.sin(t * 1.6 + b.ph) * 0.03, z);
      b.g.rotation.set(0, (b.v < 0 ? Math.PI : 0) - Math.atan(slope), Math.sin(t * 1.2 + b.ph) * 0.03);
      Object.assign(shared[i], { x: b.x, z, yaw: b.g.rotation.y });
      bodies.boats.push(shared[i]);
      if (b.lights) {
        const on = Math.floor(t * 3) % 2;
        b.lights.forEach((m, k) => (m.visible = on === k));
      }
    }
    for (const m of moored) {
      m.g.position.y = WATER_Y + 0.02 + Math.sin(t * 1.3 + m.ph) * 0.025;
      m.g.rotation.z = Math.sin(t * 0.9 + m.ph) * 0.025;
    }
  });
}

/**
 * Steam from the vents in The Trenches' streets at night (city life plan, Phase 4, dusk.ts): the few nearest the
 * camera, each a soft sprite rising and fading, one mesh of points in the FX layer. None on phones.
 */
function buildSteam(scene: THREE.Scene, opts: LifeOpts, tick: (f: Tick) => void) {
  if (opts.light || !VENTS.length) return;
  const n = Math.min(VENT_N, VENTS.length);
  const pos = new Float32Array(n * 3);
  const alpha = new Float32Array(n);
  const size = new Float32Array(n);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('alpha', new THREE.BufferAttribute(alpha, 1).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('psize', new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
  const scale = { value: 1400 };
  const mat = new THREE.ShaderMaterial({
    uniforms: { map: { value: glowTex }, uScale: scale },
    vertexShader: /* glsl */ `
      attribute float alpha; attribute float psize; uniform float uScale; varying float vA;
      void main() {
        vA = alpha;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = psize * uScale / max(1.0, -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D map; varying float vA;
      void main() {
        float a = texture2D(map, gl_PointCoord).a * vA * 0.8;
        gl_FragColor = vec4(vec3(0.78, 0.78, 0.86), a);
      }`,
    transparent: true,
    depthWrite: false,
    fog: false,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.visible = false;
  // (a point's size on screen from its size in the world: the screen's height over the camera's field of view)
  const sz = new THREE.Vector2();
  pts.onBeforeRender = (r, _s, cam) => {
    scale.value = (r.getDrawingBufferSize(sz).y * 0.5) / Math.tan(((cam as THREE.PerspectiveCamera).fov * Math.PI) / 360);
  };
  scene.add(fx(pts));
  const seeds = VENTS.map((v) => (Math.abs(Math.sin(v[0] * 3.1 + v[1] * 1.7)) % 1));
  tick(({ t, night }) => {
    const eye = CROWD_VIEW.eye;
    const near = ventsNear(eye.x, eye.z, n);
    const d0 = Math.hypot(VENTS[near[0]][0] - eye.x, VENTS[near[0]][1] - eye.z);
    pts.visible = ventsOn(night, d0);
    if (!pts.visible) return;
    near.forEach((vi, i) => {
      const v = VENTS[vi];
      const p = puff(t, seeds[vi]);
      // Drifting a little as it rises
      pos.set([v[0] + p.y * 0.18, 0.05 + p.y, v[1] + p.y * 0.1], i * 3);
      alpha[i] = p.alpha * Math.max(0, 1 - Math.hypot(v[0] - eye.x, v[1] - eye.z) / 60);
      size[i] = p.size;
    });
    for (const a of [geo.attributes.position, geo.attributes.alpha, geo.attributes.psize]) a.needsUpdate = true;
  });
}

function buildDrones(scene: THREE.Scene, tick: (f: Tick) => void) {
  const drones: { g: THREE.Group; ph: number; r: number; h: number; blink: THREE.Mesh }[] = [];
  // Spinning rotors read as blurred discs: one see-through mesh for all four
  const blur = new THREE.MeshBasicMaterial({ color: '#c9c4e6', transparent: true, opacity: 0.45, depthWrite: false });
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group();
    const parts = [new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.34), toon('#1b1830'))];
    const discs: THREE.Mesh[] = [];
    for (const [x, z] of [
      [0.22, 0.22],
      [-0.22, 0.22],
      [0.22, -0.22],
      [-0.22, -0.22],
    ]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.04), toon('#1b1830'));
      arm.position.set(x, 0.04, z);
      parts.push(arm);
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.12, 14).rotateX(-Math.PI / 2), blur);
      disc.position.set(x, 0.07, z);
      discs.push(disc);
    }
    g.add(mergeMeshes(parts), fx(mergeMeshes(discs, { cast: false, receive: false })));
    const blink = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), neon(i % 2 ? '#2bff88' : '#ff2b2b', 1.5, 4));
    blink.position.y = -0.06;
    g.add(fx(blink));
    scene.add(g);
    drones.push({ g, ph: i * 1.7, r: 2.5 + i * 1.2, h: 6 + (i % 3) * 1.6, blink });
  }
  // (their figure-eights over the hologram plaza, clear of the complex's towers: docs/emporium-plan.md Phase 3)
  const [px, pz] = [(SQUARE.box[0] + SQUARE.box[2]) / 2, (SQUARE.box[1] + SQUARE.box[3]) / 2];
  tick(({ t }) => {
    for (const d of drones) {
      const a = t * (0.18 + d.r * 0.004) + d.ph;
      d.g.position.set(px + Math.sin(a) * d.r * 1.4, d.h + Math.sin(t * 0.9 + d.ph) * 0.4, pz + Math.sin(a * 2) * d.r * 0.7);
      d.g.rotation.y = -a;
      d.g.rotation.z = Math.cos(a) * 0.12;
      d.blink.visible = Math.sin(t * 6 + d.ph) > 0.2;
    }
  });
}

function buildBlimp(scene: THREE.Scene, tick: (f: Tick) => void) {
  const g = moving(new THREE.Group());
  const hull = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 16), toon('#cfc8f0'));
  hull.scale.set(3.6, 1.05, 1.05);
  hull.castShadow = true;
  const gondola = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.35, 0.45), toon('#2c1f68'));
  gondola.position.y = -1.1;
  g.add(hull, gondola);
  for (const [ry, rx] of [
    [0, 0],
    [0, Math.PI / 2],
  ]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.4, 0.06), toon(PAL.magenta));
    fin.position.set(-3.3, 0, 0);
    fin.rotation.set(rx, ry, 0);
    g.add(fin);
  }
  const banner = canvasTex(1024, 192, (c) => {
    c.fillStyle = '#0b0a18';
    c.fillRect(0, 0, 1024, 192);
    c.font = `900 120px ${FONT_DISPLAY}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.shadowColor = PAL.pink;
    c.shadowBlur = 26;
    c.fillStyle = '#ffffff';
    c.fillText('GM DEGEN', 512, 102);
  });
  const mat = lit(new THREE.MeshBasicMaterial({ map: banner, side: THREE.DoubleSide }), 0.9, 1.7);
  for (const side of [1, -1]) {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.64), mat);
    b.position.set(0, 0, side * 1.07);
    if (side < 0) b.rotation.y = Math.PI;
    g.add(fx(b));
  }
  scene.add(g);
  // Cruises back and forth behind the city, so it never parks in front of the camera
  tick(({ t }) => {
    const k = Math.sin(t * 0.025);
    const heading = Math.cos(t * 0.025) >= 0 ? 0 : Math.PI;
    g.position.set(CENTER.x + k * 40, 17 + Math.sin(t * 0.3) * 0.4, CENTER.z - 26 + k * 6);
    g.rotation.y += ((heading - 0.15) - g.rotation.y) * 0.02;
  });
}

function buildBirds(scene: THREE.Scene, tick: (f: Tick) => void) {
  const wing = new THREE.BufferGeometry();
  wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.32, 0, -0.08, 0, 0, -0.16], 3));
  wing.computeVertexNormals();
  const mat = toon('#14121f', { side: THREE.DoubleSide });
  // Two flocks of seven, every wing one instance of a single mesh
  const FLOCKS = 2;
  const BIRDS = 7;
  const wings = new THREE.InstancedMesh(wing, mat, FLOCKS * BIRDS * 2);
  wings.frustumCulled = false;
  wings.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(wings);
  const bird = new THREE.Object3D();
  const w = new THREE.Object3D();
  bird.add(w);
  tick(({ t, day }) => {
    wings.visible = day > 0.35;
    if (!wings.visible) return;
    let n = 0;
    for (let f = 0; f < FLOCKS; f++) {
      const ph = f * 40;
      const k0 = ((t * 1.4 + ph) % 120) - 60;
      // (the second flock's lane south of the complex's towers, over the plaza: docs/emporium-plan.md Phase 3)
      const [fx0, fy, fz] = [CENTER.x + k0, 12 + ph * 0.05, CENTER.z - 18 + f * 33 + Math.sin(t * 0.2) * 3];
      for (let i = 0; i < BIRDS; i++) {
        const k = Math.ceil(i / 2) * (i % 2 ? 1 : -1);
        bird.position.set(fx0 - Math.abs(k) * 0.7, fy, fz + k * 0.6);
        bird.rotation.set(0, Math.PI / 2, 0);
        const a = Math.sin(t * 9 + i) * 0.7;
        for (const side of [1, -1]) {
          w.scale.x = side;
          w.rotation.z = a * side;
          bird.updateMatrixWorld(true);
          wings.setMatrixAt(n++, w.matrixWorld);
        }
      }
    }
    wings.instanceMatrix.needsUpdate = true;
  });
}

export function buildLife(scene: THREE.Scene, opts: LifeOpts, crowd: Idle[], tick: (f: Tick) => void) {
  buildTraffic(scene, opts, tick);
  buildPeople(scene, opts, crowd, tick);
  buildBoats(scene, opts, tick);
  buildSteam(scene, opts, tick);
  buildDrones(scene, tick);
  buildBlimp(scene, tick);
  buildBirds(scene, tick);
}
