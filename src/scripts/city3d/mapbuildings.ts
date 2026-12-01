/*
 * A map city's buildings (docs/meridian-plan.md, "The buildings"; DOM-free, tested in tests/mapbuildings.test.ts). The
 * owner's call (2026-12-01): "dense and complex, with buildings that overpass roads and have the metro monorail
 * through them".
 *
 * - **Plots** are laid along every street, avenue, lane and footpath on the ground, in rows back from the road (the
 *   first row facing it, more behind with alleys between), then the blocks' insides are filled. Each is turned to
 *   the road it's nearest. Nothing stands on a road at any level (a carriageway, a pavement, a deck over it), in the
 *   water, a park, a roundabout's island, the channel's cut, a place's ground, or by the monorail.
 * - **A district's character** (`STYLE`) sets how wide, deep and tall its buildings run and how many tiers they
 *   step back in: The Spires' towers (taller towards Meridian Spire, always well under it), Lantern Row's narrow
 *   crowded blocks, Ironside's sheds, the port's warehouses, The Burn's few ruins, Arrivals' mid-rise.
 * - **Bridges** (`Span`): where buildings face each other across a street, some are joined by a block over it, high
 *   enough for anything to pass under, never under a deck or by the monorail.
 * - **Bores**: here and there the monorail runs straight through a building, its two tracks in a lit tunnel
 *   through the building's middle floors.
 *
 * Laid on a grid of squares a tile across (what's taken and why), so a city's thousands of plots are worked out in a
 * moment; the result is kept per map's roads. The drawing is mapcity3d.ts; what a car runs into is `buildingBlocks()`.
 */
import { BANK, STREET_WIDTH, districtAt, shoreOf, type CityMap, type DistrictKind, type Pt } from './citymap';
import { PROFILE, halfAt, isLoop, pointAt, type Roads } from './maproads';
import { MONO, monoOf, type Mono } from './mapmono';
import type { Block } from './mapdrive';

export type BuildingKind = 'tower' | 'block' | 'shed' | 'warehouse' | 'ruin';
/** A tier of a building: stepped in `inset` from its footprint on every side, from `y0` to `y1` over its foot */
export interface Tier {
  inset: number;
  y0: number;
  y1: number;
}
export interface Building {
  /** Its middle, and the angle its width runs along (atan2(z, x) of the road it fronts) */
  x: number;
  z: number;
  yaw: number;
  /** Its footprint: width (along the road), depth (back from it) */
  w: number;
  d: number;
  /** Its foot (the lowest ground under it) and its height over that */
  base: number;
  h: number;
  tiers: Tier[];
  kind: BuildingKind;
  district: DistrictKind | null;
  /** Which of its two long faces fronts the road: the one at -depth/2 (-1) or +depth/2 (1), along (-sin yaw, cos yaw) */
  front: -1 | 1;
  /** A number of its own, for its looks */
  seed: number;
  /** The monorail runs through it along its width: the tunnel's bottom and top (world heights) and its breadth */
  bore?: { y0: number; y1: number; across: number; line: number };
}
/** A block over a road, between the buildings each side of it */
export interface Span {
  /** Its middle (over the road), and the road's way there (radians) */
  x: number;
  z: number;
  yaw: number;
  /** How long it is across the road, how thick along it */
  across: number;
  along: number;
  /** Its underside and its top (world heights) */
  y0: number;
  y1: number;
  seed: number;
}
export interface CityBuildings {
  buildings: Building[];
  spans: Span[];
}

/** A district's buildings: width, depth and height ranges, how many tiers, how far each steps in, rows of plots behind the road, how full, how often a bridge */
interface Style {
  kind: BuildingKind;
  w: [number, number];
  d: [number, number];
  h: [number, number];
  tiers: [number, number];
  step: [number, number];
  setback: [number, number];
  rows: number;
  fill: number;
  span: number;
}
export const STYLE: Record<DistrictKind | 'none', Style> = {
  towers: { kind: 'tower', w: [10, 20], d: [10, 18], h: [30, 120], tiers: [2, 4], step: [1, 2.4], setback: [0.6, 1.4], rows: 3, fill: 0.95, span: 0.7 },
  oldtown: { kind: 'block', w: [5, 9], d: [6, 10], h: [8, 24], tiers: [1, 2], step: [0.6, 1.2], setback: [0.2, 0.5], rows: 3, fill: 1, span: 0.65 },
  industry: { kind: 'shed', w: [14, 28], d: [12, 22], h: [6, 15], tiers: [1, 1], step: [0, 0], setback: [1, 2.5], rows: 2, fill: 0.8, span: 0.2 },
  port: { kind: 'warehouse', w: [16, 30], d: [12, 20], h: [7, 16], tiers: [1, 2], step: [0.8, 1.5], setback: [1, 2], rows: 2, fill: 0.85, span: 0 },
  arrivals: { kind: 'block', w: [8, 16], d: [8, 14], h: [10, 34], tiers: [1, 3], step: [0.8, 1.6], setback: [0.8, 1.6], rows: 2, fill: 0.7, span: 0.4 },
  wasteland: { kind: 'ruin', w: [5, 10], d: [5, 10], h: [3, 9], tiers: [1, 1], step: [0, 0], setback: [1, 3], rows: 1, fill: 0.25, span: 0 },
  none: { kind: 'block', w: [8, 14], d: [8, 14], h: [10, 30], tiers: [1, 2], step: [0.8, 1.4], setback: [0.6, 1.4], rows: 2, fill: 0.8, span: 0.4 },
};
/** The tallest anything here may stand: well under Meridian Spire (maplandmarks.ts `SPIRE_H`, 238) */
export const BUILDING_MAX = 190;
/** How much clear height is left under a bridge, by the road it crosses */
export const CLEAR: Partial<Record<string, number>> = { avenue: 10, street: 8.5, lane: 7.5 };
/** The gap kept between two buildings, and between a building and a road's edge */
const GAP = 0.6;

/** A point (u along, v across) of a turned frame */
const at = (x: number, z: number, c: number, s: number, u: number, v: number): Pt => [x + c * u - s * v, z + s * u + c * v];
/** Whether two turned rectangles overlap (the separating axis test over their four ways) */
function overlaps(ax: number, az: number, ac: number, as: number, ahw: number, ahd: number, bx: number, bz: number, bc: number, bs: number, bhw: number, bhd: number) {
  const dx = bx - ax;
  const dz = bz - az;
  for (const [nx, nz] of [
    [ac, as],
    [-as, ac],
    [bc, bs],
    [-bs, bc],
  ]) {
    const ra = ahw * Math.abs(ac * nx + as * nz) + ahd * Math.abs(-as * nx + ac * nz);
    const rb = bhw * Math.abs(bc * nx + bs * nz) + bhd * Math.abs(-bs * nx + bc * nz);
    if (Math.abs(dx * nx + dz * nz) >= ra + rb) return false;
  }
  return true;
}

/** A seeded random number generator (mulberry32): the same city every time */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- The grid: what's taken, square by square ---------- */

/** Bits of a square: a road or anything else nothing is built on; the monorail's way; a building; something up in the air over it */
const TAKEN = 1;
const RAIL = 2;
const BUILT = 4;
const OVER = 8;
class Grid {
  readonly w: number;
  readonly h: number;
  readonly ox: number;
  readonly oz: number;
  readonly cells: Uint8Array;
  constructor(size: [number, number]) {
    this.w = Math.ceil(size[0]);
    this.h = Math.ceil(size[1]);
    this.ox = -size[0] / 2;
    this.oz = -size[1] / 2;
    this.cells = new Uint8Array(this.w * this.h);
  }
  /** Marks every square within `r` of a point */
  disc(x: number, z: number, r: number, bit: number) {
    const i0 = Math.max(0, Math.floor(x - r - this.ox));
    const i1 = Math.min(this.w - 1, Math.floor(x + r - this.ox));
    const j0 = Math.max(0, Math.floor(z - r - this.oz));
    const j1 = Math.min(this.h - 1, Math.floor(z + r - this.oz));
    const r2 = r * r;
    for (let j = j0; j <= j1; j++) {
      const cz = this.oz + j + 0.5 - z;
      for (let i = i0; i <= i1; i++) {
        const cx = this.ox + i + 0.5 - x;
        if (cx * cx + cz * cz <= r2) this.cells[j * this.w + i] |= bit;
      }
    }
  }
  /** Marks every square inside an outline (a scan across each row) */
  fill(poly: readonly Pt[], bit: number) {
    if (poly.length < 3) return;
    let zmin = Infinity;
    let zmax = -Infinity;
    for (const p of poly) [zmin, zmax] = [Math.min(zmin, p[1]), Math.max(zmax, p[1])];
    const j0 = Math.max(0, Math.floor(zmin - this.oz));
    const j1 = Math.min(this.h - 1, Math.floor(zmax - this.oz));
    for (let j = j0; j <= j1; j++) {
      const z = this.oz + j + 0.5;
      const xs: number[] = [];
      for (let k = 0; k < poly.length; k++) {
        const [a, b] = [poly[k], poly[(k + 1) % poly.length]];
        if (a[1] <= z === b[1] <= z) continue;
        xs.push(a[0] + ((z - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
      }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const i0 = Math.max(0, Math.floor(xs[k] - this.ox));
        const i1 = Math.min(this.w - 1, Math.floor(xs[k + 1] - this.ox));
        for (let i = i0; i <= i1; i++) this.cells[j * this.w + i] |= bit;
      }
    }
  }
  /** Marks every square along a line of points, within `r` of it */
  along(pts: readonly Pt[], r: (k: number) => number, bit: number) {
    for (let k = 1; k < pts.length; k++) {
      const [a, b] = [pts[k - 1], pts[k]];
      const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.7));
      for (let q = 0; q <= n; q++) this.disc(a[0] + ((b[0] - a[0]) * q) / n, a[1] + ((b[1] - a[1]) * q) / n, r(k), bit);
    }
  }
  /** The squares a turned rectangle covers (with `pad` round it): calls `each` with each square's index; stops when it says so */
  rect(x: number, z: number, c: number, s: number, hw: number, hd: number, pad: number, each: (i: number) => boolean | void) {
    const ew = hw + pad;
    const ed = hd + pad;
    const r = Math.abs(c) * ew + Math.abs(s) * ed;
    const q = Math.abs(s) * ew + Math.abs(c) * ed;
    const i0 = Math.max(0, Math.floor(x - r - this.ox));
    const i1 = Math.min(this.w - 1, Math.floor(x + r - this.ox));
    const j0 = Math.max(0, Math.floor(z - q - this.oz));
    const j1 = Math.min(this.h - 1, Math.floor(z + q - this.oz));
    if (i0 > i1 || j0 > j1) return false;
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const dx = this.ox + i + 0.5 - x;
        const dz = this.oz + j + 0.5 - z;
        if (Math.abs(dx * c + dz * s) > ew || Math.abs(-dx * s + dz * c) > ed) continue;
        if (each(j * this.w + i) === false) return false;
      }
    return true;
  }
  /** Whether a turned rectangle is clear of every square with one of `mask`'s bits, and wholly on the map */
  free(x: number, z: number, c: number, s: number, hw: number, hd: number, mask: number) {
    const r = Math.abs(c) * hw + Math.abs(s) * hd;
    const q = Math.abs(s) * hw + Math.abs(c) * hd;
    if (x - r < this.ox + 4 || x + r > this.ox + this.w - 4 || z - q < this.oz + 4 || z + q > this.oz + this.h - 4) return false;
    return this.rect(x, z, c, s, hw, hd, 0, (i) => (this.cells[i] & mask ? false : undefined));
  }
  mark(x: number, z: number, c: number, s: number, hw: number, hd: number, pad: number, bit: number) {
    this.rect(x, z, c, s, hw, hd, pad, (i) => {
      this.cells[i] |= bit;
    });
  }
}

/** Marks what can't be built on: every road at every level, the water, the parks, the islands, the places, the monorail */
export function groundGrid(map: Pick<CityMap, 'size' | 'water' | 'zones' | 'places' | 'spawn'>, roads: Pick<Roads, 'lines'>, mono: Mono) {
  const g = new Grid(map.size);
  for (const l of roads.lines) {
    const k = l.street.kind;
    if (k === 'rail') continue;
    const extra = k === 'channel' ? BANK : 0;
    g.along(l.pts, (i) => halfAt(l, l.at[i]) + PROFILE[k].walk + 0.4 + extra + (l.rise[i] < -0.3 ? 4.7 : 0), TAKEN);
    // (what's up in the air over the ground: nothing is built under it, nor a bridge through it)
    const up = l.pts.map((_, i) => l.rise[i] > 1);
    if (up.some(Boolean)) g.along(l.pts, (i) => (up[i] || up[i - 1] ? halfAt(l, l.at[i]) + PROFILE[k].walk + 2 : 0), OVER);
    if (isLoop(l)) g.fill(l.pts, TAKEN);
  }
  for (const w of map.water) {
    const shore = shoreOf(w.poly);
    g.fill(shore, TAKEN);
    g.along([...shore, shore[0]], () => 1.2, TAKEN);
  }
  for (const z of map.zones) {
    g.fill(z.poly, TAKEN);
    g.along([...z.poly, z.poly[0]], () => 1.5, TAKEN);
  }
  for (const p of map.places) {
    const r = p.kind === 'airport' ? 36 : p.kind === 'jump' ? 14 : p.kind === 'landmark' ? 12 : 0;
    if (r) g.disc(p.at[0], p.at[1], r, TAKEN);
  }
  g.disc(map.spawn.at[0], map.spawn.at[1], 16, TAKEN);
  // The monorail: its way (wide enough for its trains and a little more), its pylons and its stations' cores
  for (const ml of mono.lines) {
    const l = roads.lines[ml.line];
    g.along(l.pts, () => MONO.gauge / 2 + MONO.car.W / 2 + 2.5, RAIL);
    g.along(l.pts, () => MONO.gauge / 2 + MONO.car.W / 2 + 1.5, OVER);
    // (the pylons are on the monorail's own way: a building it runs through stands over them, and hides them)
    for (const p of ml.pylons) g.disc(p.at[0], p.at[1], MONO.pylon.w / 2 + 1.2, RAIL);
    for (const st of ml.stations) {
      g.disc(st.core[0], st.core[1], MONO.station.core / 2 + 1.5, TAKEN);
      // (a station's platform and canopy are wider than the line: kept clear of everything)
      const a = pointAt(l, Math.max(0, st.d - MONO.station.len / 2));
      const b = pointAt(l, Math.min(l.length, st.d + MONO.station.len / 2));
      g.along([a.p, b.p], () => MONO.gauge / 2 + MONO.car.W / 2 + 4, RAIL | OVER);
    }
  }
  return g;
}

/* ---------- The buildings ---------- */

const pick = (r: () => number, [a, b]: readonly [number, number]) => a + (b - a) * r();

/** A building's tiers by its style: a podium and a shaft stepping in for a tower; one or two for the rest */
function tiersOf(st: Style, w: number, d: number, h: number, r: () => number): Tier[] {
  const n = Math.round(pick(r, st.tiers));
  if (n <= 1) return [{ inset: 0, y0: 0, y1: h }];
  const out: Tier[] = [];
  let inset = 0;
  let y = 0;
  for (let k = 0; k < n; k++) {
    const last = k === n - 1;
    // (a tower's first tier is its podium: low and wide)
    const share = st.kind === 'tower' && k === 0 ? Math.min(0.22, 12 / h) : last ? 1 : (1 - y / h) * (0.45 + r() * 0.25);
    const y1 = last ? h : Math.min(h - 3, y + Math.max(3, h * share));
    out.push({ inset, y0: y, y1 });
    y = y1;
    inset = Math.min(inset + pick(r, st.step), (Math.min(w, d) - 4) / 2);
    if (y >= h - 1) break;
  }
  out[out.length - 1].y1 = h;
  return out;
}

/**
 * A city's buildings, laid once: the bores first (they need room by the monorail before anything else takes it),
 * then the plots along every road, row by row, then the blocks' insides, then the bridges over the streets.
 */
export function buildingsOf(map: Pick<CityMap, 'size' | 'water' | 'zones' | 'places' | 'spawn' | 'districts'>, roads: Pick<Roads, 'lines' | 'land' | 'ground' | 'meets' | 'at'>, mono: Mono): CityBuildings {
  const g = groundGrid(map, roads, mono);
  const r = seeded(7331);
  const buildings: Building[] = [];
  const near = new Map<number, number[]>();
  const nkey = (x: number, z: number) => (Math.floor(x / 24) + 256) * 1024 + Math.floor(z / 24) + 256;
  const styleAt = (p: Pt) => {
    const d = map.districts.length ? districtAt(map, p) : null;
    return { kind: d?.kind ?? null, st: STYLE[d?.kind ?? 'none'] };
  };
  const baseOf = (x: number, z: number, c: number, s: number, hw: number, hd: number) => {
    let lo = Infinity;
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]]) lo = Math.min(lo, roads.ground(x + c * hw * u - s * hd * v, z + s * hw * u + c * hd * v));
    return lo;
  };
  // (Meridian Spire's foot, if there is one: The Spires' towers rise towards it)
  const spire = map.places.find((p) => p.id === 'meridian-spire')?.at ?? null;
  /**
   * The exact check after the grid's quick one (the grid sees squares a tile across, so an edge can be out by most of
   * one): every point round the footprint's edge clear of every road, and the footprint clear of its neighbours'
   */
  const exact = (x: number, z: number, c: number, s: number, hw: number, hd: number) => {
    const pts: Pt[] = [[x, z]];
    const nu = Math.max(1, Math.ceil((hw * 2) / 1.5));
    const nv = Math.max(1, Math.ceil((hd * 2) / 1.5));
    for (let k = 0; k <= nu; k++) for (const v of [-hd, hd]) pts.push(at(x, z, c, s, -hw + (2 * hw * k) / nu, v));
    for (let k = 1; k < nv; k++) for (const u of [-hw, hw]) pts.push(at(x, z, c, s, u, -hd + (2 * hd * k) / nv));
    if (pts.some((p) => roads.at(p[0], p[1], 0.3).length > 0)) return false;
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++)
        for (const k of near.get(nkey(x + dx * 24, z + dz * 24)) ?? []) {
          const o = buildings[k];
          if (overlaps(x, z, c, s, hw + GAP / 2, hd + GAP / 2, o.x, o.z, Math.cos(o.yaw), Math.sin(o.yaw), o.w / 2 + GAP / 2, o.d / 2 + GAP / 2)) return false;
        }
    return true;
  };
  const add = (b: Building) => {
    buildings.push(b);
    g.mark(b.x, b.z, Math.cos(b.yaw), Math.sin(b.yaw), b.w / 2, b.d / 2, GAP, BUILT);
    const k = nkey(b.x, b.z);
    const list = near.get(k);
    if (list) list.push(buildings.length - 1);
    else near.set(k, [buildings.length - 1]);
  };
  const heightOf = (st: Style, kind: DistrictKind | null, x: number, z: number) => {
    let h = pick(r, st.h);
    if (kind === 'towers' && spire) h *= 1 + 0.7 * Math.max(0, 1 - Math.hypot(x - spire[0], z - spire[1]) / 280) * r();
    return Math.min(BUILDING_MAX, h);
  };

  // 1. The bores: the monorail straight through a building, where its line runs straight over clear ground
  for (const ml of mono.lines) {
    const l = roads.lines[ml.line];
    for (let d = 30; d < l.length - 60; d += 3) {
      const len = 22 + r() * 12;
      const [a, b] = [pointAt(l, d), pointAt(l, d + len)];
      // (straight enough: no point between strays from the chord)
      let bend = 0;
      for (let q = 1; q < 6; q++) {
        const m = pointAt(l, d + (len * q) / 6).p;
        const t = q / 6;
        bend = Math.max(bend, Math.hypot(m[0] - (a.p[0] + (b.p[0] - a.p[0]) * t), m[1] - (a.p[1] + (b.p[1] - a.p[1]) * t)));
      }
      if (bend > 0.8) continue;
      const mid = d + len / 2;
      if (ml.stations.some((st) => Math.abs(st.d - mid) < MONO.station.len / 2 + len / 2 + 8)) continue;
      const [x, z] = [(a.p[0] + b.p[0]) / 2, (a.p[1] + b.p[1]) / 2];
      const yaw = Math.atan2(b.p[1] - a.p[1], b.p[0] - a.p[0]);
      const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
      const across = 18 + r() * 6;
      if (!g.free(x, z, c, s, len / 2, across / 2, TAKEN | BUILT) || !exact(x, z, c, s, len / 2, across / 2)) continue;
      const { kind, st } = styleAt([x, z]);
      if (r() > (kind === 'towers' ? 0.8 : kind === 'oldtown' ? 0.55 : 0.4)) continue;
      const base = baseOf(x, z, c, s, len / 2, across / 2);
      // (the tunnel: from under the beams to over the trains' roofs, wherever along the building)
      let lo = Infinity;
      let hi = -Infinity;
      for (let q = 0; q <= 8; q++) {
        const p = pointAt(l, d + (len * q) / 8);
        const y = roads.land(p.p[0], p.p[1]) + p.rise;
        [lo, hi] = [Math.min(lo, y), Math.max(hi, y)];
      }
      const y0 = lo - MONO.beam.d - 0.8;
      const y1 = hi + MONO.car.floor + MONO.car.H + 1.2;
      if (y0 - base < 3) continue;
      const tall = kind === 'towers' ? 50 + r() * 80 : 26 + r() * 30;
      const h = Math.min(BUILDING_MAX, Math.max(tall, y1 - base + 8));
      // (no tier steps in until well over the tunnel: its walls stand full width beside it)
      const tiers = tiersOf({ ...st, kind: st.kind === 'ruin' ? 'block' : st.kind }, len, across, h, r);
      while (tiers.length > 1 && tiers[0].y1 < y1 - base + 3) {
        tiers[1].y0 = 0;
        tiers.shift();
      }
      tiers[0].inset = 0;
      add({ x, z, yaw, w: len, d: across, base, h, tiers, kind: kind === 'towers' ? 'tower' : st.kind === 'ruin' ? 'block' : st.kind, district: kind, front: 1, seed: Math.floor(r() * 1e9), bore: { y0, y1, across: MONO.gauge + MONO.car.W + 2, line: ml.line } });
      d += len + 40;
    }
  }

  // 2. The plots along the roads, row by row: the first facing the road, the rest behind with alleys between
  interface Front {
    line: number;
    side: -1 | 1;
    d0: number;
    d1: number;
    /** How far the building's face stands from the road's middle */
    face: number;
    b: number;
  }
  const fronts: Front[] = [];
  const order = (k: string) => (k === 'avenue' ? 0 : k === 'street' ? 1 : k === 'lane' ? 2 : 3);
  const frontable = roads.lines
    .map((l, n) => ({ l, n }))
    .filter(({ l }) => ['avenue', 'street', 'lane', 'path'].includes(l.street.kind) && l.street.level === 0 && l.street.to === undefined && !isLoop(l))
    .sort((a, b) => order(a.l.street.kind) - order(b.l.street.kind));
  for (let row = 0; row < 3; row++)
    for (const { l, n } of frontable)
      for (const side of [1, -1] as const)
        for (let d = 3; d < l.length - 3; ) {
          const here = pointAt(l, d);
          const { kind, st } = styleAt(here.p);
          if (row >= st.rows) {
            d += 6;
            continue;
          }
          const w = pick(r, st.w);
          const depth = pick(r, st.d);
          const set = pick(r, st.setback);
          const half = STREET_WIDTH[l.street.kind] / 2 + PROFILE[l.street.kind].walk;
          const face = half + set + row * (st.d[1] + 1.6);
          const at = pointAt(l, Math.min(l.length, d + w / 2));
          const nx = -at.dir[1] * side;
          const nz = at.dir[0] * side;
          const [x, z] = [at.p[0] + nx * (face + depth / 2), at.p[1] + nz * (face + depth / 2)];
          const yaw = Math.atan2(at.dir[1], at.dir[0]);
          const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
          if (r() > st.fill || !g.free(x, z, c, s, w / 2, depth / 2, TAKEN | RAIL | BUILT) || !exact(x, z, c, s, w / 2, depth / 2)) {
            d += 2;
            continue;
          }
          const base = baseOf(x, z, c, s, w / 2, depth / 2);
          const h = heightOf(st, kind, x, z);
          add({ x, z, yaw, w, d: depth, base, h, tiers: tiersOf(st, w, depth, h, r), kind: st.kind, district: kind, front: side === 1 ? -1 : 1, seed: Math.floor(r() * 1e9) });
          if (row === 0) fronts.push({ line: n, side, d0: d, d1: d + w, face: half + set, b: buildings.length - 1 });
          d += w + GAP + r() * 1.2;
        }

  // 3. The blocks' insides: a lattice over the land, each spot tried with a building turned as its nearest neighbour is
  for (let z = -map.size[1] / 2 + 8; z < map.size[1] / 2 - 8; z += 5)
    for (let x = -map.size[0] / 2 + 8; x < map.size[0] / 2 - 8; x += 5) {
      const i = Math.floor(z - g.oz) * g.w + Math.floor(x - g.ox);
      if (g.cells[i]) continue;
      const { kind, st } = styleAt([x, z]);
      if (r() > st.fill * 0.9) continue;
      let yaw = 0;
      let best = Infinity;
      for (let dx = -1; dx <= 1; dx++)
        for (let dz = -1; dz <= 1; dz++)
          for (const k of near.get(nkey(x + dx * 24, z + dz * 24)) ?? []) {
            const b = buildings[k];
            const dd = Math.hypot(b.x - x, b.z - z);
            if (dd < best) [best, yaw] = [dd, b.yaw];
          }
      if (best > 60) continue;
      const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
      for (const shrink of [1, 0.75, 0.55]) {
        const w = Math.max(4.5, pick(r, st.w) * shrink);
        const depth = Math.max(4.5, pick(r, st.d) * shrink);
        if (!g.free(x, z, c, s, w / 2, depth / 2, TAKEN | RAIL | BUILT) || !exact(x, z, c, s, w / 2, depth / 2)) continue;
        const base = baseOf(x, z, c, s, w / 2, depth / 2);
        const h = heightOf(st, kind, x, z) * (0.7 + r() * 0.4);
        add({ x, z, yaw, w, d: depth, base, h: Math.min(BUILDING_MAX, h), tiers: tiersOf(st, w, depth, Math.min(BUILDING_MAX, h), r), kind: st.kind, district: kind, front: r() < 0.5 ? -1 : 1, seed: Math.floor(r() * 1e9) });
        break;
      }
    }

  // 4. The bridges: where two buildings face each other across a street, some are joined over it
  const spans: Span[] = [];
  const byLine = new Map<number, Front[]>();
  for (const f of fronts) {
    const list = byLine.get(f.line);
    if (list) list.push(f);
    else byLine.set(f.line, [f]);
  }
  for (const [n, list] of byLine) {
    const l = roads.lines[n];
    const clear = CLEAR[l.street.kind];
    if (!clear) continue;
    let last = -Infinity;
    for (const a of list.filter((f) => f.side === -1))
      for (const b of list.filter((f) => f.side === 1)) {
        const lo = Math.max(a.d0, b.d0);
        const hi = Math.min(a.d1, b.d1);
        if (hi - lo < 4.5) continue;
        const mid = (lo + hi) / 2;
        if (mid - last < 16 || roads.meets[n].some((m) => Math.abs(m - mid) < 12)) continue;
        const [A, B] = [buildings[a.b], buildings[b.b]];
        const st = STYLE[A.district ?? 'none'];
        if (r() > st.span) continue;
        const p = pointAt(l, mid);
        const roadY = roads.land(p.p[0], p.p[1]) + p.rise;
        const y0 = roadY + clear;
        // (in The Spires, where both sides are tall, a bridge may be whole floors over the avenue)
        const tall = A.kind === 'tower' && B.kind === 'tower' && r() < 0.45;
        const y1 = y0 + (tall ? 9 + r() * 16 : 3.5 + r() * 5);
        if (Math.min(A.base + A.h, B.base + B.h) < y1 + 1.5) continue;
        // (from inside one building's face to inside the other's, over the road)
        const o0 = -a.face - 1.2;
        const o1 = b.face + 1.2;
        const oc = (o0 + o1) / 2;
        const nx = -p.dir[1];
        const nz = p.dir[0];
        const [x, z] = [p.p[0] + nx * oc, p.p[1] + nz * oc];
        const yaw = Math.atan2(p.dir[1], p.dir[0]);
        const along = Math.min(hi - lo - 1, tall ? 7 + r() * 7 : 4 + r() * 5);
        // (never through anything up in the air: a deck, the monorail)
        if (!g.rect(x, z, Math.cos(yaw), Math.sin(yaw), along / 2, (o1 - o0) / 2, 0, (i) => (g.cells[i] & OVER ? false : undefined))) continue;
        spans.push({ x, z, yaw, across: o1 - o0, along, y0, y1, seed: Math.floor(r() * 1e9) });
        last = mid;
      }
  }
  return { buildings, spans };
}

/** A map city's monorail and buildings, worked out once for its roads (the stage's drawing and its driving share them) */
const kept = new WeakMap<object, { mono: Mono; city: CityBuildings }>();
export function cityOf(map: Pick<CityMap, 'size' | 'water' | 'zones' | 'places' | 'spawn' | 'districts'>, roads: Roads) {
  let got = kept.get(roads);
  if (!got) {
    const mono = monoOf(map, roads);
    got = { mono, city: map.districts.length ? buildingsOf(map, roads, mono) : { buildings: [], spans: [] } };
    kept.set(roads, got);
  }
  return got;
}

/** What a car runs into: each building's ground floor up to its top (or to its tunnel's floor), and each bridge */
export function buildingBlocks(city: CityBuildings): Block[] {
  const out: Block[] = [];
  for (const b of city.buildings)
    out.push({ x: b.x, z: b.z, hw: b.w / 2, hd: b.d / 2, c: Math.cos(b.yaw), s: Math.sin(b.yaw), foot: b.base - 1, top: b.bore ? b.bore.y0 : b.base + b.h });
  for (const s of city.spans) out.push({ x: s.x, z: s.z, hw: s.along / 2, hd: s.across / 2, c: Math.cos(s.yaw), s: Math.sin(s.yaw), foot: s.y0, top: s.y1 });
  return out;
}
