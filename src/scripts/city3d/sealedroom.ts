/*
 * A sealed room made ready to walk in (sealed.ts, docs/deeds-plan.md Phase 2): what's inside it, what stops him and
 * what the camera keeps to, worked out from its walls and furniture. Loaded with the homes' doors, not the boot. DOM-free.
 */
import type { Sealed, SealedRect, SealedSeat } from './sealed';

export interface SealedRoom {
  /** Its inside, wall to wall (x0, z0, x1, z1) */
  rect: SealedRect;
  /** Its floor's height in the world, and its ceiling's over that */
  floor: number;
  ceil: number;
  /** What stops him: partitions and furniture, each `h` tall over the floor (`y0`: its foot, a lintel's) */
  things: readonly { rect: SealedRect; h: number; y0?: number }[];
  seats: readonly SealedSeat[];
}

/** A thing this tall is in the camera's way; it looks over the rest */
const TALL = 0.8;

export function sealRoom({ rect: [x0, z0, x1, z1], floor, ceil, things, seats }: SealedRoom): Sealed {
  const [lo, hi, t] = [floor - 1, floor + ceil + 1, 0.5];
  return {
    floor,
    seats,
    inside: (x, z, y) => y > floor - 0.5 && y < floor + ceil && x > x0 - 0.3 && x < x1 + 0.3 && z > z0 - 0.3 && z < z1 + 0.3,
    wall: (x, z, r) => x - r < x0 || x + r > x1 || z - r < z0 || z + r > z1 || things.some(({ rect: f, y0 }) => !y0 && x + r > f[0] && x - r < f[2] && z + r > f[1] && z - r < f[3]),
    // (x0, z0, x1, z1, top, bottom: walk.ts `cameraRoom()`)
    camera: [
      [x0 - t, z0 - t, x0, z1 + t, hi, lo],
      [x1, z0 - t, x1 + t, z1 + t, hi, lo],
      [x0 - t, z0 - t, x1 + t, z0, hi, lo],
      [x0 - t, z1, x1 + t, z1 + t, hi, lo],
      [x0 - t, z0 - t, x1 + t, z1 + t, hi, floor + ceil],
      ...things.filter((f) => f.h >= TALL).map((f) => [...f.rect, floor + f.h, floor + (f.y0 ?? 0)]),
    ],
  };
}
