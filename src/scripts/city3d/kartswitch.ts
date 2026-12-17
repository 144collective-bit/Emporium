/*
 * Riverside Raceway's numbers the boot holds (docs/kart-harbour-plan.md: built behind `?karts=new`, on for everyone
 * since Phase 8). DOM-free and light, so the boot needn't load the circuit: index.ts loads the park's rules
 * (kartcourse2.ts) and hands the city its ground (`surfaceAt`, groundheight.ts's `riverside` layer); the trees keep off
 * its land (`KART2_LAND`, `KART2_KEEP`), its tunnel's walls join the solids, its drawing loads as a district
 * (districts.ts `karts2`) and the clubhouse races there. The place's own numbers (`KART2_PLACE`: the clubhouse, its
 * door, its trophy cabinet, the show kart, where you walk in) are written out from kartvenue2.ts and kartpark2.ts,
 * tested equal (tests/kartswitch.test.ts).
 */
import type { Rect } from './kartpark2';

/** The park's land (kartpark2.ts `KART2_AREA`, written out so the boot needn't load it; tested equal) */
export const KART2_LAND: Rect = [-585, 138.7, -410, 342];

/** The land the park takes, piece by piece (kartpark2.ts `KART2_RECTS`: the site, the gate's path, the service road's strip) */
export const KART2_KEEP: Rect[] = [
  [-585, 145, -410, 300],
  [-501, 138.7, -495, 145],
  [-427.2, 301.3, -420.8, 342],
  [-487.2, 301.3, -420.8, 307.7],
];

export const KARTS2: {
  /** The park is on (always, since the switch: kept for the site worker and the district's `when`) */
  on: boolean;
  /** Its ground for walking and driving (kartcourse2.ts `riversideSurfaceAt()`), once its rules have loaded */
  surfaceAt: ((x: number, z: number, yNow: number) => number | null) | null;
  /** Its tunnel's and cuttings' walls on foot (kartcourse2.ts `riversideWall()`) */
  wall: ((x: number, z: number, y: number, r: number) => boolean) | null;
} = { on: true, surfaceAt: null, wall: null };

/**
 * The place (the `karts` spot): the site, the clubhouse's footprint and height, where you stand at its door (the
 * menu's prompt and the ring), the trophy cabinet's run along its north front, the show kart beside the door, and
 * where you walk in (inside the gate, looking south across the plaza: walk.ts looks along -z at yaw 0)
 */
export const KART2_PLACE = {
  site: [-585, 145, -410, 300] as Rect,
  club: [-527, 174, -507, 185] as Rect,
  clubH: 7.2,
  door: { x: -517, z: 172.9 },
  cabinet: { x0: -514.6, x1: -509.4, z: 173.62, y: 0.9 },
  show: { x: -522.5, z: 171.6, yaw: Math.PI / 2 },
  spawn: { x: -498, z: 148.5, yaw: Math.PI },
} as const;
