/*
 * Your own motorbike (vehicle plan Phase 7): which model, what paint, and
 * each model's numbers. Picked at the garage on the south bank (garage-ui.ts,
 * its Bikes) and kept in the browser beside your car (mycar.ts); bought and
 * tuned there like the cars (catalog.ts `BIKE_CATALOG`, the save's garage
 * shared with them: tycoon.ts). The scooter is free; the street bike and the
 * sport bike cost Dorras and a level. Only for the city: never real money,
 * never tied to the store or the token.
 *
 * DOM-free like mycar.ts: the rules (bike-sim.ts), the drawing (bikes.ts),
 * getting on (moments.ts) and the tests all read these numbers.
 *
 * Bike space as the cars': +x the front, y up, +z the bike's right; the
 * origin on the ground under its middle.
 */
import { CAR_PAINTS, PLAYER_BIKES, readSaved, type BikeId, type PaintId, type Voice } from './vehicleids';
export { PLAYER_BIKES, type BikeId };

/** Each bike's engine voice (sound.ts `engine()`): the scooter a two-stroke's buzz, the Alley Cat and the Neon Blade a fuller four-stroke */
export const BIKE_VOICE: Record<BikeId, Voice> = { scooter: 'twostroke', streetbike: 'bike', sportbike: 'bike', atv: 'bike' };
/** The four-wheeled one (the ATV, docs/airbase-aircraft-plan.md Phase 6): its wheels this far either side of the middle;
 * it sits level (no lean, no foot down) */
export const QUAD: Partial<Record<BikeId, number>> = { atv: 0.245 };
/** Where a bike's wheels sit across it: one in the middle, or the ATV's pair */
export const wheelZs = (id: BikeId) => (QUAD[id] ? [-QUAD[id]!, QUAD[id]!] : [0]);

export interface BikeSpec {
  id: BikeId;
  /** What the garage calls it (made-up names, never a real make) */
  name: string;
  /** Length and width (the bars' span) */
  L: number;
  W: number;
  /** Wheel radius and the rear tyre's width (the front's is narrower: bikes.ts); the rear and front axles (x) */
  r: number;
  tw: number;
  axles: [number, number];
  /** The seat's top where the rider's hips go (x, y) */
  seat: [number, number];
  /** The grips: x, y and how far either side of the middle */
  bars: [number, number, number];
  /** Where the feet go: the pegs (or the scooter's floorboard), x, y and how far out */
  pegs: [number, number, number];
  /** How far forward the rider leans (radians from upright): upright on the scooter, tucked on the sport bike */
  tuck: number;
}

export const BIKES: Record<BikeId, BikeSpec> = {
  // (the owner's call, 2026-12-01: in real proportion, docs/bikes-plan.md. Each was half as long again as a real one
  // with wheels a size too big; the wheelbase and the wheels came down to a real bike's, about 1.5 m and a 17" wheel
  // (the scooter's 12"), and the seat, the grips and the pegs stayed where the rider fits them)
  // A step-through scooter: small wheels, a floorboard, a leg shield and a top box
  scooter: { id: 'scooter', name: 'Hop Scoot', L: 1.14, W: 0.46, r: 0.13, tw: 0.085, axles: [-0.43, 0.39], seat: [-0.2, 0.44], bars: [0.06, 0.6, 0.16], pegs: [0.02, 0.15, 0.1], tuck: 0.08 },
  // A naked street bike: a round lamp, a tank, a flat bench, pegs under the rider
  streetbike: { id: 'streetbike', name: 'Alley Cat', L: 1.24, W: 0.5, r: 0.185, tw: 0.1, axles: [-0.44, 0.4], seat: [-0.18, 0.46], bars: [0.08, 0.6, 0.18], pegs: [-0.1, 0.2, 0.12], tuck: 0.22 },
  // A sport bike: a full fairing, a screen, clip-ons low, rear-set pegs, a tail hump
  // An ATV (the air base's, docs/airbase-aircraft-plan.md): four fat tyres, a seat over its middle, racks fore and aft,
  // wide bars, the rider's feet on its footwells
  atv: { id: 'atv', name: 'Dune Mule', L: 1.28, W: 0.66, r: 0.15, tw: 0.14, axles: [-0.42, 0.42], seat: [-0.16, 0.48], bars: [0.1, 0.6, 0.19], pegs: [-0.08, 0.22, 0.16], tuck: 0.14 },
  sportbike: { id: 'sportbike', name: 'Neon Blade', L: 1.27, W: 0.44, r: 0.185, tw: 0.12, axles: [-0.45, 0.39], seat: [-0.22, 0.48], bars: [0.06, 0.56, 0.16], pegs: [-0.22, 0.24, 0.12], tuck: 0.55 },
};

/** The steering head (x, y): where the fork turns (the bars about it), the drawing's and the rider's pose's */
export function steeringHead(id: BikeId): [number, number] {
  const s = BIKES[id];
  return id === 'scooter' ? [0.3, 0.5] : [s.axles[1] - 0.16, s.bars[1] - 0.04];
}

/** What the garage says about each, and how it rides (0..1, the stat bars and the handling) */
export const BIKE_DRIVE: Record<BikeId, { kind: string; blurb: string; speed: number; accel: number; grip: number }> = {
  scooter: { kind: 'Scooter', blurb: 'Nippy, easy, parks anywhere', speed: 0.42, accel: 0.62, grip: 0.62 },
  streetbike: { kind: 'Street bike', blurb: 'Light, punchy, upright', speed: 0.72, accel: 0.85, grip: 0.75 },
  sportbike: { kind: 'Sport bike', blurb: 'Flat out, corners hard', speed: 0.97, accel: 1, grip: 0.9 },
  atv: { kind: 'ATV', blurb: 'Four fat tyres, sure-footed', speed: 0.55, accel: 0.7, grip: 0.95 },
};

/** How many goods each carries (a top box adds more: the garage's fourth mod) */
export const BIKE_CARGO: Record<BikeId, number> = { scooter: 5, streetbike: 4, sportbike: 2, atv: 3 };

export interface MyBike {
  model: BikeId;
  paint: PaintId;
}
export const DEFAULT_BIKE: MyBike = { model: 'scooter', paint: 'magenta' };

/** A saved bike, made safe: unknown models or paints fall back to the default */
export function cleanBike(v: unknown): MyBike {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const model = PLAYER_BIKES.find((m) => m === o.model) ?? DEFAULT_BIKE.model;
  const paint = CAR_PAINTS.find((p) => p.id === o.paint)?.id ?? DEFAULT_BIKE.paint;
  return { model, paint };
}

/** Where the browser keeps it (backup.ts lists the key too) */
export const BIKE_KEY = 'degen-city-bike-v1';
/** Your saved bike (or the scooter); garage-ui.ts saves it */
export function loadBike(): MyBike {
  try {
    return cleanBike(readSaved(BIKE_KEY));
  } catch {
    return { ...DEFAULT_BIKE };
  }
}
