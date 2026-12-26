/*
 * The game server's walls worked out from the city (net/walls.ts reads them): run when the server's built
 * (scripts/serverwalls.mjs) and by its test, never by the page or the server. DOM-free.
 */
import type { PackedGround, PackedWalls } from '../net/walls';
import { GOLF_RECT, GOLF_STEP } from './golflift';
import { TERRAIN_RECT } from './hills';
import { EXT } from './layout';
import { ROLL, rollsAt } from './rolls';
import { SHOT_BOXES } from './solids';
import { SOUTH_GROUND_RECT } from './southground';
import { heightAt } from './terrain';

type Rect = readonly [number, number, number, number];
function pack(at: (x: number, z: number) => number, rect: Rect, step: number): PackedGround {
  const [x0, z0] = [Math.floor(rect[0] / step) * step, Math.floor(rect[1] / step) * step];
  const [nx, nz] = [Math.ceil((rect[2] - x0) / step) + 1, Math.ceil((rect[3] - z0) / step) + 1];
  const h: number[] = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) h.push(at(x0 + i * step, z0 + j * step));
  const q = Math.max(1e-6, h.reduce((m, y) => Math.max(m, Math.abs(y)), 0)) / 32767;
  const out = new DataView(new ArrayBuffer(h.length * 2));
  h.forEach((y, i) => out.setInt16(i * 2, Math.round(y / q), true));
  let raw = '';
  for (let i = 0; i < out.byteLength; i++) raw += String.fromCharCode(out.getUint8(i));
  return { rect: [...rect], x0, z0, step, nx, nz, q, h: btoa(raw) };
}
const within = (r: Rect) => (x: number, z: number) => x > r[0] && x < r[2] && z > r[1] && z < r[3];

export function cityWalls(): PackedWalls {
  const hilly = within(TERRAIN_RECT);
  // (a point on the edge, or over the hills' land, is the other ground's to say: sampled as flat there)
  const off = (r: Rect) => (x: number, z: number) => (within(r)(x, z) && !hilly(x, z) ? heightAt(x, z) : 0);
  return {
    boxes: SHOT_BOXES().map((b) => [...b]),
    hills: pack((x, z) => (hilly(x, z) ? heightAt(x, z) : 0), TERRAIN_RECT, 1),
    south: pack(off(SOUTH_GROUND_RECT), SOUTH_GROUND_RECT, 1),
    golf: pack(off(GOLF_RECT), GOLF_RECT, GOLF_STEP),
    rolls: pack(rollsAt, [EXT[0] - 2 * ROLL.cell, EXT[0] - 2 * ROLL.cell, EXT[1] + 2 * ROLL.cell, EXT[1] + 2 * ROLL.cell], ROLL.cell),
    up: ROLL.up,
  };
}
