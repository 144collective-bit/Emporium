/*
 * Crestmont's planting round its sites: the station's garden, the hotel's palms, and the ground the planting keeps off.
 * DOM-free, and apart from crestsites.ts because only the district's chunk reads it: the start-up code doesn't carry it.
 */
import { CREST_BLOCKS, type Rect } from './crestmont';
import { type Pt, HOTEL, OVERLOOK, ASTERLY, BELVEDERE, FENCE, SITE_LEVELS } from './crestsites';

/** The hotel's palms: date palms round the drive's island and along the front, fan palms round the pool garden */
export const HOTEL_PALMS: { x: number; z: number; kind: 'fan' | 'date' }[] = (() => {
  const [x0, , x1, z1] = HOTEL.block;
  const out: { x: number; z: number; kind: 'fan' | 'date' }[] = [];
  out.push({ x: HOTEL.island.x, z: HOTEL.island.z - 2.6, kind: 'date' }, { x: HOTEL.island.x, z: HOTEL.island.z + 2.6, kind: 'date' });
  for (const z of [z1 - 21.5, z1 - 13, z1 - 4.5]) out.push({ x: x0 + 3.5, z, kind: 'fan' });
  // (on the east side clear of Linden Way's palms and the cabanas)
  for (const z of [z1 - 21.5, z1 - 13]) out.push({ x: x1 - 4.5, z, kind: 'fan' });
  return out;
})();

/** In the hotel's drive off the boulevard (the street's palms keep off) */
export const inHotelDrive = (x: number, z: number, m = 0) => x > HOTEL.drive[0] - m && x < HOTEL.drive[2] + m && z > HOTEL.drive[1] - m && z < HOTEL.drive[3] + m;

/** On a site's ground (with its ease, padded `m`) or the overlook's path: the planting keeps off */
export function onSite(x: number, z: number, m = 0) {
  for (const l of SITE_LEVELS) {
    const e = l.ease + m;
    if (x > l.rect[0] - e && x < l.rect[2] + e && z > l.rect[1] - e && z < l.rect[3] + e) return true;
  }
  const near = ([ax, az]: Pt, [bx, bz]: Pt, r: number) => {
    const [vx, vz] = [bx - ax, bz - az];
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1)));
    return Math.hypot(x - ax - vx * t, z - az - vz * t) < r + m;
  };
  if (near(OVERLOOK.path[0], OVERLOOK.path[1], 1.6)) return true;
  // (and the Belvedere's round on the walk)
  if (Math.hypot(x - BELVEDERE.x, z - BELVEDERE.z) < BELVEDERE.r + 0.8 + m) return true;
  // (and under THE ASTERLY and its terrace, out over the slope)
  const [ax0, az0, ax1, az1] = [ASTERLY.body[0], Math.min(ASTERLY.body[1], ASTERLY.terrace[1]), ASTERLY.body[2], Math.max(ASTERLY.body[3], ASTERLY.terrace[3])];
  if (x > ax0 - 1 - m && x < ax1 + 1 + m && z > az0 - 1 - m && z < az1 + 1 + m) return true;
  const [fx0, fz0, fx1, fz1] = FENCE;
  return x > fx0 - 1 - m && x < fx1 + 1 + m && z > fz0 - 1 - m && z < fz1 + 1 + m;
}

/**
 * The station garden (the loop's H22): Crestmont station's block (crest-0-0, kept for it: estates.ts `KEPT`) was a
 * broad bare lawn round the station's pillars and stair tower. A paved apron round the tower's foot, paths from it out
 * to the block's west, north and south edges (the sidewalks), and planted beds in groups on the lawn either side,
 * clear of the paths and the station's solids (drawn by crestsites3d.ts; tested in tests/crestsites.test.ts)
 */
export const STATION_GARDEN = (() => {
  const block = CREST_BLOCKS.find((b) => b.id === 'crest-0-0')!.rect;
  /** The stair tower's foot (metro.ts's Crestmont station) and the apron round it */
  const tower: Rect = [310.8, -42.1, 313.3, -39.7];
  const apron: Rect = [tower[0] - 1.4, tower[1] - 1.4, tower[2] + 1.4, tower[3] + 1.4];
  const mid = (tower[0] + tower[2]) / 2;
  const w = 1.6;
  /** The paths (x0, z0, x1, z1): west to the sidewalk, north and south to the block's edges */
  const paths: Rect[] = [
    [block[0], (tower[1] + tower[3]) / 2 - w / 2, apron[0], (tower[1] + tower[3]) / 2 + w / 2],
    [mid - w / 2, block[1], mid + w / 2, apron[1]],
    [mid - w / 2, apron[3], mid + w / 2, block[3]],
  ];
  /** The beds: their middles and radii, in groups either side of the paths */
  const beds: { at: [number, number]; r: number }[] = [
    { at: [319.5, -52.5], r: 1.9 },
    { at: [323.8, -48.4], r: 1.3 },
    { at: [306.2, -53], r: 1.5 },
    { at: [307.4, -49.3], r: 0.9 },
    { at: [319.8, -19.5], r: 2.1 },
    { at: [324.2, -14.2], r: 1.4 },
    { at: [306.4, -21.8], r: 1.6 },
    { at: [306.9, -13.4], r: 1.1 },
  ];
  return { block, tower, apron, paths, beds, w };
})();
