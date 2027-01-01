/*
 * Other players' vehicles (docs/multiplayer-plan.md, "What others see"): a
 * player in their car, motorbike, kart, aircraft or the hire boat is drawn
 * in it, its model and paint from what they told the room (protocol.ts
 * `Vehicle`), placed where their snapshots put it (its heading from their
 * facing, `faceYaw()`), and moving as it's seen to move: wheels rolling, a
 * car's front wheels steered, a bike leaning into its turns with the rider's
 * foot down as it stops, a kart's driver tipping into a drift, an aircraft
 * pitching with its climb and banking with its turn (its control surfaces
 * and gear are airframe.ts's, the gear down when they say so), the boat
 * rising at the bow with its wheel turned. Their Degen sits on the bike,
 * in the kart and at the boat's wheel (the car's glass and the aircraft's
 * hide him). The bike, the kart and the boat are their own chunks, fetched
 * the first time anyone is seen in one.
 */
import * as THREE from 'three';
import { CAR_SCALE, FINE, createCar } from './cars';
import { createFleet, type Fleet } from './aircraft';
import { camoPaint } from './camo';
import { paintHex, type PaintId, type PlayerCar } from './mycar';
import { BIKES, QUAD, type BikeId } from './mybike';
import { KART_SIZE, type KartId } from './mykart';
import { CARS, type CarId } from './carspec';
import type { bodies } from './life';
import type { PlaneId } from './myplane';
import type { Degen } from './character';
import { FLAG, faceYaw, type Parked, type Vehicle } from '../net/protocol';

/** Gravity in tiles a second squared, as bike-sim.ts `G` (written here, not imported: the multiplayer's chunk importing
 * bike-sim.ts split it from the boot's code into a file of its own, about 0.4 KB more to download) */
const G = 9.8 / 1.8;

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = THREE.MathUtils.clamp;
const MODEL: Record<PlaneId, 'prop' | 'bizjet' | 'heli' | 'fighter' | 'utility'> = { prop: 'prop', bizjet: 'bizjet', heli: 'heli', fighter: 'fighter', chopper: 'utility' };

/** Where they are this frame, as drawn (interpolated between snapshots) */
export interface VehFrame {
  x: number;
  y: number;
  z: number;
  face: number;
  speed: number;
  flags: number;
  dt: number;
  t: number;
}

export interface RemoteVehicle {
  readonly tag: Vehicle;
  /** Their Degen is drawn in it (on the bike, in the kart, at the boat's wheel): the vehicle poses him */
  readonly carries: boolean;
  /** Its model has come (the bike, the kart and the boat are fetched first) */
  readonly ready: boolean;
  place(f: VehFrame): void;
  dispose(): void;
}

/**
 * Another player's car, `crew` with somebody at the wheel. The ones made from a model wear the street's light cut of it
 * (carstreet.ts `wearStreet()`): at once if its file's in, else found by their mark when it comes. The rest are as built.
 * `camo`: camouflaged, its patches in this paint
 */
function theirCar(id: CarId, hex: string, crew: boolean, camo?: PaintId) {
  const car = createCar(id, hex);
  if (camo) {
    const { body } = car.parts;
    const m = camoPaint(body.material as THREE.MeshToonMaterial, paintHex(camo), 1);
    body.material = m;
    const was = car.dispose;
    car.dispose = () => (was(), m.dispose());
  }
  car.group.userData.theirs = { car, crew };
  FINE.street?.(car, crew);
  return car;
}

/** What a vehicle takes up in the road, for the traffic to stop short of and yours to bump (life.ts `bodies.others`); null for an aircraft or a boat */
export function inRoad(tag: Vehicle, x: number, y: number, z: number, face: number, speed: number): (typeof bodies.others)[number] | null {
  const s = tag.k === 'car' ? CARS[tag.id as PlayerCar] : tag.k === 'bike' ? BIKES[tag.id as BikeId] : tag.k === 'kart' ? KART_SIZE : null;
  return s && { x, y, z, yaw: faceYaw(face), len: s.L, w: s.W, r: Math.min(1, s.L / 2), on: true, parked: Math.abs(speed) < 0.3 };
}

/**
 * A car, bike or kart another player has left parked, standing where they left it: the bike over on its stand, as
 * your own rests. Returns how to take it away.
 */
export function parkedVehicle(scene: THREE.Scene, v: Parked): () => void {
  const hex = paintHex(v.p);
  const [x, y, z, yaw] = v.at;
  let gone = false;
  let drop = () => {};
  const stand = (m: { group: THREE.Group; dispose(): void }, lean = 0) => {
    m.group.position.set(x, y, z);
    m.group.rotation.set(lean, yaw, 0, 'YXZ');
    scene.add(m.group);
    drop = () => {
      m.group.removeFromParent();
      m.dispose();
    };
  };
  if (v.k === 'car') stand(theirCar(v.id as PlayerCar, hex, false, v.c));
  else if (v.k === 'bike') void import('./bikes').then(({ createBike }) => gone || stand(createBike(v.id as BikeId, hex), QUAD[v.id as BikeId] ? 0 : STAND));
  else void import('./karts').then(({ createKart }) => gone || stand(createKart(v.id as KartId, hex, { detail: 1 })));
  return () => {
    gone = true;
    drop();
  };
}
/** Does a vehicle stood still (another player's) stop somebody walking to x, z, from `from`? Not if they're already in it: it was put down on them, and they walk out */
export const parkedBy = (list: typeof bodies.others, x: number, z: number, pad: number, from: { x: number; y: number; z: number }) =>
  list.some((o) => {
    if (!o.parked || Math.abs(o.y - from.y) > 1.5) return false;
    const c = Math.cos(o.yaw);
    const s = Math.sin(o.yaw);
    const on = (px: number, pz: number) => Math.abs((px - o.x) * c - (pz - o.z) * s) < o.len / 2 + pad && Math.abs((px - o.x) * s + (pz - o.z) * c) < o.w / 2 + pad;
    return on(x, z) && !on(from.x, from.z);
  });
/** How far over a parked bike rests: bike-sim.ts `REST.lean` (written here for the reason `G` is; tests/inroad.test.ts holds them the same) */
export const STAND = -0.12;

export function remoteVehicle(scene: THREE.Scene, tag: Vehicle, fig: Degen): RemoteVehicle {
  const hex = paintHex(tag.p);
  let ready = false;
  let gone = false;
  let place: (f: VehFrame, steer: number, lean: number, dist: number) => void = () => {};
  let drop = () => {};
  const carries = tag.k === 'bike' || tag.k === 'kart' || tag.k === 'boat';
  /** What's seen of its motion: the turn rate (smoothed), the climb, where it was */
  let rate = 0;
  let climb = 0;
  let last: { yaw: number; y: number } | null = null;
  let foot = 1;

  // (each kind's model and how it moves; the bike, the kart and the boat once their chunks are in)
  if (tag.k === 'car') {
    const car = theirCar(tag.id as PlayerCar, hex, true, tag.c);
    scene.add(car.group);
    const wheelbase = car.spec.L * 0.6 * CAR_SCALE;
    let lastSpeed = 0;
    place = (f, _steer, _lean, dist) => {
      car.group.position.set(f.x, f.y, f.z);
      car.group.rotation.set(0, faceYaw(f.face), 0);
      car.drive(dist, clamp(Math.atan((rate * wheelbase) / Math.max(f.speed, 1)), -0.55, 0.55));
      // (the brake lights while it's slowing)
      car.lights(f.speed < lastSpeed - f.dt * 2, false, null);
      lastSpeed = f.speed;
    };
    drop = () => car.dispose();
    ready = true;
  } else if (tag.k === 'plane') {
    const fleet: Fleet = createFleet(MODEL[tag.id as PlaneId], [hex]);
    scene.add(fleet.group);
    place = (f) => {
      const air = (f.flags & FLAG.air) !== 0;
      fleet.set(0, {
        x: f.x,
        y: f.y,
        z: f.z,
        yaw: faceYaw(f.face),
        pitch: air ? clamp(Math.atan2(climb, Math.max(f.speed, 4)), -0.4, 0.4) : 0,
        roll: air ? clamp(-Math.atan((f.speed * rate) / G), -0.7, 0.7) : 0,
        v: f.speed,
        ground: !air,
        gear: !air || (f.flags & FLAG.gear) !== 0,
        power: air || f.speed > 0.3 ? 1 : 0.35,
      });
      fleet.update(f.t, f.dt);
    };
    drop = () => fleet.dispose();
    ready = true;
  } else if (tag.k === 'kart')
    void import('./karts').then(({ createKart }) => {
      if (gone) return;
      const kart = createKart(tag.id as KartId, hex, { detail: 1 });
      scene.add(kart.group);
      kart.seat(fig);
      place = (f, steer, lean, dist) => {
        kart.group.position.set(f.x, f.y, f.z);
        kart.group.rotation.set(0, faceYaw(f.face), 0);
        kart.drive(dist, steer);
        kart.lean(lean);
      };
      drop = () => kart.dispose();
      ready = true;
    });
  else if (tag.k === 'bike')
    void import('./bikes').then(({ createBike }) => {
      if (gone) return;
      const bike = createBike(tag.id as BikeId, hex);
      scene.add(bike.group);
      bike.seat(fig);
      place = (f, steer, lean, dist) => {
        bike.group.position.set(f.x, f.y, f.z);
        // (leaning about its own length: its top to its right, positive, into a right turn)
        bike.group.rotation.set(lean, faceYaw(f.face), 0, 'YXZ');
        bike.drive(dist, steer);
        // (the left foot comes down as it stops)
        foot += ((f.speed < 0.8 ? 1 : 0) - foot) * Math.min(1, f.dt * 6);
        bike.pose(steer, foot);
      };
      drop = () => bike.dispose();
      ready = true;
    });
  else
    void Promise.all([import('./riverlife3d'), import('./boat')]).then(([{ hireBoat }, { seatAtHelm, helmPose }]) => {
      if (gone) return;
      const model = hireBoat();
      scene.add(model.group);
      seatAtHelm(fig, model);
      place = (f, steer) => {
        model.group.position.set(f.x, f.y, f.z);
        // (the bow up with speed)
        model.group.rotation.set(0, faceYaw(f.face), clamp(f.speed * 0.012, 0, 0.09), 'YXZ');
        helmPose(fig, model, steer);
      };
      drop = () => {
        fig.g.removeFromParent();
        model.group.removeFromParent();
        model.group.traverse((o) => void (o as THREE.Mesh).geometry?.dispose());
      };
      ready = true;
    });

  return {
    tag,
    carries,
    get ready() {
      return ready;
    },
    place(f) {
      const yaw = faceYaw(f.face);
      if (last && f.dt > 0) {
        rate += (wrap(yaw - last.yaw) / f.dt - rate) * Math.min(1, f.dt * 6);
        climb += ((f.y - last.y) / f.dt - climb) * Math.min(1, f.dt * 4);
      }
      last = { yaw, y: f.y };
      // (a turn rate's lean, as a bike's into a right turn: positive; its steer, left positive as the cars')
      const lean = clamp(-Math.atan((f.speed * rate) / G), -0.6, 0.6);
      const steer = clamp(rate * 0.35, -0.5, 0.5);
      place(f, steer, tag.k === 'kart' ? clamp(lean * 2, -1, 1) : lean, f.speed * f.dt);
    },
    dispose() {
      gone = true;
      drop();
    },
  };
}
