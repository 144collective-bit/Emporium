/*
 * The airport's landside planting and its road signs (airfield.ts has the rest of its plan). DOM-free, and apart because
 * only the airport's chunk draws them and nothing of them is asked at the start: the start-up code doesn't carry them.
 */
import { type Pt, ROAD, LOOP, CARGO_ROAD, MSCP, HOTEL, GA_ROAD, type RoadSign } from './airfield';

export const ROAD_SIGNS: RoadSign[] = [
  // On the south bank avenue's south verge: for the traffic each way, the airport's drive to the south
  { x: 288, z: 144.2, y: 2.2, yaw: -Math.PI / 2, w: 3.4, text: 'airport-r', posts: [] },
  { x: 314, z: 144.2, y: 2.2, yaw: Math.PI / 2, w: 3.4, text: 'airport-l', posts: [] },
  // Over the drive coming south: Cargo Road and the multi-storey off to the left, the terminal straight on; then
  // the forecourt's loop off to the left for departures and arrivals
  { x: ROAD.x, z: CARGO_ROAD.z - 12, y: 4.3, yaw: Math.PI, w: 6.4, text: 'cargo', posts: [ROAD.x - ROAD.half - 1.6, ROAD.x + ROAD.half + 1.6] },
  { x: ROAD.x, z: LOOP.out - 8, y: 4.3, yaw: Math.PI, w: 6.4, text: 'terminal', posts: [ROAD.x - ROAD.half - 1.6, ROAD.x + ROAD.half + 1.6] },
  // On Cargo Road before the multi-storey's drive, for the traffic coming east
  { x: MSCP.rect[0] - 9, z: CARGO_ROAD.z + CARGO_ROAD.half + 2.2, y: 2.0, yaw: -Math.PI / 2, w: 2.2, text: 'park', posts: [] },
  // On the GA road's north verge past its loop's way in, facing the traffic off the avenue
  { x: GA_ROAD.loopX + 8, z: GA_ROAD.z - GA_ROAD.half - 2.6, y: 2.0, yaw: -Math.PI / 2, w: 3.2, text: 'ga', posts: [] },
];

/**
 * Planting: beds of flowers along the drive's verges between its trees (x, z), clipped hedges along the short-stay
 * car park (x0, z0, x1, z1), and shrubs round the hotel and the multi-storey (x, z)
 */
export const BEDS: Pt[] = (() => {
  const out: Pt[] = [];
  for (let z = ROAD.z0 + 24; z < LOOP.out - 10; z += 14)
    for (const s of [-1, 1]) {
      const x = ROAD.x + s * (ROAD.half + 3.2);
      // (clear of the junctions, the gantries and the hotel's front)
      if (Math.abs(z - CARGO_ROAD.z) < 9 || ROAD_SIGNS.some((r) => r.posts.length && Math.abs(r.z - z) < 4)) continue;
      if (s > 0 && z > HOTEL.rect[1] - 4 && z < HOTEL.rect[3] + 4) continue;
      out.push([x, z]);
    }
  return out;
})();

export const SHRUBS: Pt[] = [
  ...[0.15, 0.35, 0.65, 0.85].map((f): Pt => [HOTEL.rect[2] + 1.6, HOTEL.rect[1] + f * (HOTEL.rect[3] - HOTEL.rect[1])]),
  ...[0.12, 0.3, 0.5, 0.7, 0.88].map((f): Pt => [MSCP.rect[0] + f * (MSCP.rect[2] - MSCP.rect[0]), MSCP.rect[1] - 1.8]),
  ...[0.2, 0.5, 0.8].map((f): Pt => [MSCP.rect[2] + 1.8, MSCP.rect[1] + f * (MSCP.rect[3] - MSCP.rect[1])]),
];
