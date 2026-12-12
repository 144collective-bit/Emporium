/*
 * Your own aircraft: which one, what paint. Picked at the airport's hangar
 * (its three) or Northgate Air Base's (its jet and its helicopter; hangar-ui.ts)
 * and kept in the browser; it stands in the hangar it was picked at. All are free and only for
 * the city (the owner's call): never sold, priced, or tied to the store or
 * the token. How each one flies is flight-sim.ts.
 *
 * Kept free of the DOM and of scene code, like the other shared data.
 */
import { CAR_PAINTS, HANGAR_OF, PLAYER_AIRCRAFT, readSaved, type HangarId, type PaintId, type PlaneId } from './vehicleids';
export { HANGAR_OF, PLAYER_AIRCRAFT, type HangarId, type PlaneId };

/** What the hangar says about each one (made-up names, never a real maker) */
export const FLY: Record<PlaneId, { name: string; kind: string; blurb: string }> = {
  prop: { name: 'Sky Hopper', kind: 'Prop plane', blurb: 'Slow, steady, easy to land' },
  bizjet: { name: 'Neon Dart', kind: 'Small jet', blurb: 'Fast and far, needs a long run' },
  heli: { name: 'Whirlybird', kind: 'Helicopter', blurb: 'Hovers, lands on any flat roof' },
  // (the base's two, picked at its hangar: unarmed, the base's grey under your paint)
  fighter: { name: 'Arcwing', kind: 'Fast jet', blurb: 'Quickest in the sky, turns hard' },
  chopper: { name: 'Rotorhound', kind: 'Big helicopter', blurb: 'Steady, roomy, lands on flat ground' },
};
/** The aircraft picked at a hangar */
export const AIRCRAFT_AT = (h: HangarId) => PLAYER_AIRCRAFT.filter((id) => HANGAR_OF[id] === h);

/** The same twelve paints as the garage */
export const PLANE_PAINTS = CAR_PAINTS;

export interface MyPlane {
  model: PlaneId;
  paint: PaintId;
}
export const DEFAULT_PLANE: MyPlane = { model: 'prop', paint: 'magenta' };

/** A saved aircraft, made safe: unknown models or paints fall back to the default */
export function cleanPlane(v: unknown): MyPlane {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const model = PLAYER_AIRCRAFT.find((m) => m === o.model) ?? DEFAULT_PLANE.model;
  const paint = PLANE_PAINTS.find((p) => p.id === o.paint)?.id ?? DEFAULT_PLANE.paint;
  return { model, paint };
}

/** Where the browser keeps it (backup.ts lists the key too) */
export const PLANE_KEY = 'degen-city-plane-v1';
/** Your saved aircraft (or the default); hangar-ui.ts saves it */
export function loadPlane(): MyPlane {
  try {
    return cleanPlane(readSaved(PLANE_KEY));
  } catch {
    return { ...DEFAULT_PLANE };
  }
}
