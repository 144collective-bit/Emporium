/*
 * Northgate Air Base's drawing-only data (docs/military-plan.md; DOM-free, on `DOM_FREE`): what only its chunks
 * (airbase3d.ts, airbasefield3d.ts) and the tests read, kept out of the boot (airbase.ts is the boot's: its lines, solids,
 * lamps and keep): what's parked on the airfield, the apron's kit, the aircraft's grey, the searchlights' sweep and the
 * range's lanes.
 */
import { FENCE_RUNS, GATES, HANGARS, OPEN_HANGAR, SHELTERS, PIER, VISITORS, VISITOR_CENTRE, WALL_PANEL, FIRE_STATION, gatePt, inAirbase, toRun } from './airbase';
import type { Pt } from './streetplan';
import type { Rect } from './tiles';
import type { Box } from './solids';

/** How many lanes the range has (scenery) */
export const RANGE_LANES = 6;

/**
 * What's parked on the airfield (Phase 2; the base's own models since docs/airbase-aircraft-plan.md): made-up,
 * unarmed aircraft in the base's grey (milcraft.ts), each [x, z, yaw] (yaw π/2: the nose north, to the taxiway; -π/2
 * south). The transports on the apron's east stands, the trainers and the helicopters along its west, a fighter in
 * the open hangar's west half (your own from the base's hangar stands in its east half: `BASE_HANGAR_SPOT`) and three
 * on the stubs before their shelters, noses to the north taxiway
 */
export type ParkedKind = 'transport' | 'trainer' | 'utility' | 'fighter';
export const PARKED: { kind: ParkedKind; livery: string; at: [number, number, number] }[] = [
  { kind: 'transport', livery: '#5d6b52', at: [-290, -488, Math.PI / 2] },
  { kind: 'transport', livery: '#6f7a8c', at: [-250, -488, Math.PI / 2] },
  ...[-462, -448, -434, -420].map((x) => ({ kind: 'trainer' as const, livery: '#8a93a3', at: [x, -496, Math.PI / 2] as [number, number, number] })),
  { kind: 'utility', livery: '#5d6b52', at: [-340, -496, Math.PI / 2] },
  { kind: 'utility', livery: '#6f7a8c', at: [-318, -496, Math.PI / 2] },
  { kind: 'fighter', livery: '#6f7a8c', at: [HANGARS[OPEN_HANGAR][0] + 11, -446, Math.PI / 2] },
  ...[1, 4, 7].map((i) => ({ kind: 'fighter' as const, livery: i === 4 ? '#5d6b52' : '#6f7a8c', at: [SHELTERS[i][0], SHELTERS[i][1] + 8, -Math.PI / 2] as [number, number, number] })),
];
/** The apron's vehicles: a tug and a fuel bowser (x, z, yaw), and the windsock between the runway and the taxiway */
export const APRON_VEHICLES: { kind: 'tug' | 'bowser'; at: [number, number, number] }[] = [
  { kind: 'tug', at: [-274, -480, 0] },
  { kind: 'bowser', at: [-392, -482, Math.PI / 2] },
];
export const WINDSOCK: Pt = [-420, -526];

/** The base's aircraft's grey (moved to airframe.ts, where the base's own models take it) */
export { BASE_GREY, baseGrey } from './airframe';

/** A watchtower's searchlight: its sweep about the way into the base (radians either side) and its beam's length */
export const SWEEP = 0.8;
export const BEAM_L = 26;
/** Where a watchtower's searchlight looks at rest: straight in from the run of fence it stands by (its yaw about y,
 * from +x, as `Math.atan2(-dz, dx)`), so its sweep stays over the base whatever the world's size */
export function searchRest([x, z]: Pt): number {
  let best: [Pt, Pt] = FENCE_RUNS[0];
  for (const r of FENCE_RUNS) if (toRun(x, z, r) < toRun(x, z, best)) best = r;
  const [a, b] = best;
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let [nx, nz] = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len];
  if (!inAirbase(x + nx * 8, z + nz * 8)) [nx, nz] = [-nx, -nz];
  return Math.atan2(-nz, nx);
}

/** The wall's lights (Phase 6, the owner's call: on its top, facing out, lighting its outer face and the grass at
 * night): every `WALL_LIGHT_GAP` along each run, each at a point on the line and facing out (nx, nz: away from the base) */
export const WALL_LIGHT_GAP = 15;
export const WALL_LIGHTS: { x: number; z: number; nx: number; nz: number }[] = FENCE_RUNS.flatMap(([a, c]) => {
  const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
  const n = Math.floor(len / WALL_LIGHT_GAP);
  if (n < 1) return [];
  const [ux, uz] = [(c[0] - a[0]) / len, (c[1] - a[1]) / len];
  // (out: the side of the line the base isn't on)
  const mid: Pt = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
  const s = inAirbase(mid[0] - uz, mid[1] + ux) ? 1 : -1;
  const [nx, nz] = [uz * s, -ux * s];
  // (spread evenly along the run, half a gap in from each end, each moved to the middle of its panel: clear of the
  // panels' joints, which stand every `WALL_PANEL` as the drawing spreads them)
  const panels = Math.max(1, Math.round(len / WALL_PANEL));
  return Array.from({ length: n }, (_, k) => {
    const t = (Math.min(panels - 1, Math.floor(((k + 0.5) / n) * panels)) + 0.5) / panels;
    return { x: a[0] + (c[0] - a[0]) * t, z: a[1] + (c[1] - a[1]) * t, nx, nz };
  });
});
/** A lamp on the outer face of each gate's piers (Phase 6's polish), facing out of the base as the wall's lights do */
export const PIER_LIGHTS: { x: number; z: number; nx: number; nz: number }[] = GATES.flatMap((g) => {
  // (out of the base: the gate's own +d, airbase.ts `gatePt()`)
  const [nx, nz] = [Math.round(Math.sin(g.ry)), Math.round(Math.cos(g.ry))];
  return [-g.half - PIER / 2, g.half + PIER / 2].map((a) => {
    const [x, z] = gatePt(g, a, PIER / 2);
    return { x, z, nx, nz };
  });
});

/* ---------- The visitors' car park's dressing (the loop's polish, 2026-12-05; drawing only) ---------- */

/** The paved forecourt before the visitors' centre's door (where you stand) */
export const VISITOR_FORECOURT: Rect = [VISITOR_CENTRE[0], VISITOR_CENTRE[3], VISITOR_CENTRE[2], VISITOR_CENTRE[3] + 3.6];
/** The fire station's hose tower at its back east corner, and its height (the loop's polish, 2026-12-05; the chunk's,
 * their solids joining the grids as airbasefield3d.ts comes in: `FIELD_SOLIDS`) */
export const FIRE_TOWER: Rect = [FIRE_STATION[2] - 4.5, FIRE_STATION[3] - 4.5, FIRE_STATION[2], FIRE_STATION[3]];
export const FIRE_TOWER_H = 9.4;
/** The fuel farm's pump house, inside its bund between the big tanks and the small one (its door south, to the
 * tanks), and its height */
export const PUMP_HOUSE: Rect = [-541, -489, -535.5, -484.5];
export const PUMP_H = 2.6;
export const FIELD_SOLIDS: Box[] = [
  [...FIRE_TOWER, FIRE_TOWER_H],
  [...PUMP_HOUSE, PUMP_H],
];
/** The visitors' car park's dressing (the loop's polish, 2026-12-05; the chunk's, its cars' solids joining the grids
 * when it comes in): the two rows of bays (their middles in z), and the cars parked in them (x, z: a fixed scatter,
 * about two bays in five) */
export const VISITOR_BAY_ROWS = [VISITORS[1] + 22, VISITORS[3] - 5.2] as const;
export const VISITOR_CARS: Pt[] = VISITOR_BAY_ROWS.flatMap((z, row) => (row ? [1, 4, 5, 9, 13, 14, 18, 22] : [0, 3, 7, 8, 12, 16, 19, 23]).map((k): Pt => [VISITORS[0] + 4.3 + 2.6 * k, z]));
export const VISITOR_CAR_SOLIDS: Box[] = VISITOR_CARS.map(([x, z]): Box => [x - 0.95, z - 2.2, x + 0.95, z + 2.2, 1.5]);
/** The kerbed island at each bay row's west end, its tree the city's (airbase.ts `VISITOR_TREES`) */
export const VISITOR_ISLANDS: Rect[] = VISITOR_BAY_ROWS.map((z): Rect => [VISITORS[0] + 0.4, z - 2.4, VISITORS[0] + 2.5, z + 2.4]);
/** The cars in the bays (`VISITOR_CARS`) as `parkedCars()` takes them: model, x, z, yaw (along the bays,
 * nose in), paint */
export const visitorCars = (): [string, number, number, number, string][] => {
  const models = ['hatch', 'sedan', 'pickup', 'hatch', 'van', 'coupe'];
  const paints = ['#f3f2f7', '#2b2d3a', '#8a86a8', '#2aabee', '#e23b3b', '#5d6b52', '#ffd23f'];
  return VISITOR_CARS.map(([x, z], n) => [models[n % models.length], x, z, z === VISITOR_BAY_ROWS[0] ? Math.PI / 2 : -Math.PI / 2, paints[n % paints.length]]);
};

