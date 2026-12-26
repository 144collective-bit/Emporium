/*
 * What a shot meets, as the game server has it (docs/deeds-plan.md, the log of 2026-12-26): the city's walls and its
 * ground's heights, worked out when the server is built (`npm run server:walls`: wallsfrom.ts packs them) and only read
 * here. The server used to work every wall in the city out as it started, which took it far past the second Cloudflare
 * allows. DOM-free, and it must never import the city's own solids or terrain (tests/serverwalls.test.ts).
 *
 * Opened when a room first needs it, not as the server starts.
 */
import { BoxGrid } from '../city3d/boxgrid';
import { boxesAlong, groundAlong, swellsAlong, type At } from '../city3d/shotray';

type Rect = [number, number, number, number];
/** A piece of ground: its heights every `step` from x0, z0, row by row, whole numbers of `q`, 16 bits each in base64;
 * between them each square is two flat triangles, split from its low corner to its high one (golflift.ts, rolls.ts) */
export interface PackedGround {
  rect: Rect;
  x0: number;
  z0: number;
  step: number;
  nx: number;
  nz: number;
  q: number;
  h: string;
}
export interface PackedWalls {
  boxes: number[][];
  /** Crestmont's hills, the south's ground, the golf course (in the city's order: the hills' land is theirs alone) */
  hills: PackedGround;
  south: PackedGround;
  golf: PackedGround;
  rolls: PackedGround;
  /** The highest the rolls swell */
  up: number;
}

function openGround(g: PackedGround) {
  const raw = atob(g.h);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  const view = new DataView(bytes.buffer);
  const h = new Float32Array(g.nx * g.nz);
  for (let i = 0; i < h.length; i++) h[i] = view.getInt16(i * 2, true) * g.q;
  const inside = (x: number, z: number) => x > g.rect[0] && x < g.rect[2] && z > g.rect[1] && z < g.rect[3];
  return {
    inside,
    at(x: number, z: number) {
      if (!inside(x, z)) return 0;
      const [u, v] = [(x - g.x0) / g.step, (z - g.z0) / g.step];
      const i = Math.max(0, Math.min(g.nx - 2, Math.floor(u)));
      const j = Math.max(0, Math.min(g.nz - 2, Math.floor(v)));
      const [fu, fv] = [u - i, v - j];
      const k = j * g.nx + i;
      const [h00, h10, h01, h11] = [h[k], h[k + 1], h[k + g.nx], h[k + g.nx + 1]];
      return fu >= fv ? h00 + (h10 - h00) * fu + (h11 - h10) * fv : h00 + (h01 - h00) * fv + (h11 - h01) * fu;
    },
  };
}

/** The packed walls opened: how far a ray goes before it meets something, at most `max` (solids.ts `rayBoxes()`) */
export function openWalls(text: string) {
  const p = JSON.parse(text) as PackedWalls;
  const grid = new BoxGrid(p.boxes as unknown as ConstructorParameters<typeof BoxGrid>[0]);
  const [hills, south, golf, rolls] = [p.hills, p.south, p.golf, p.rolls].map(openGround);
  const height = (x: number, z: number) => (hills.inside(x, z) ? hills.at(x, z) : south.at(x, z) + golf.at(x, z));
  return (from: At, dir: At, max: number) => {
    let t = max;
    if (dir.y < 0) t = Math.min(t, (from.y - 0.1) / -dir.y);
    t = Math.min(...[p.hills, p.south, p.golf].map((g) => groundAlong(height, g.rect, from, dir, t, 0, 0.5)));
    t = swellsAlong(rolls.at, p.up, from, dir, t, 0.1, 0.5);
    return boxesAlong(grid.alongRay(from, dir, t) as unknown as number[][], from, dir, t);
  };
}
