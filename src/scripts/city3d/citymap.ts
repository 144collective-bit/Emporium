/*
 * A city as a map file (docs/cities-plan.md; DOM-free, tested in tests/citymap.test.ts): the land, water, streets,
 * zones and places of a city other than Sector 7, as plain data the stage (citystage.ts) draws and the map creator
 * edits. Sector 7 itself is written in code and isn't one of these.
 *
 * In tiles, as Sector 7 is, centred on 0, 0: x east, z south. Everything read from a file, the editor or the
 * browser's storage goes through `cleanMap()`, which keeps what's sound and drops the rest, so a hand-edited or an
 * old file can't break the stage.
 */

export type Pt = [number, number];

/** The file's version: raise it with a migration in `cleanMap()` when a shape changes */
export const MAP_VERSION = 2;

/** The level's width and depth in tiles: no smaller than a few blocks, no wider than Sector 7's own world */
export const SIZE_MIN = 64;
export const SIZE_MAX = 1400;

export type StreetKind = 'channel' | 'motorway' | 'avenue' | 'street' | 'slip' | 'rail' | 'lane' | 'path';
/**
 * A street's whole width in tiles, kerb to kerb, by its kind (a path is for walking and bikes only; a channel is a
 * drained flood channel, a wide concrete cut below the ground, always sunk, to drive along; a rail is a railway's
 * track, never driven; a motorway is three lanes each way and a divider, an avenue two each way, a street one, at
 * about 1.7 tiles a lane: the owner's call, 2026-11-28)
 */
export const STREET_WIDTH: Record<StreetKind, number> = { channel: 22, motorway: 11, avenue: 7.2, street: 4, slip: 3.6, rail: 3, lane: 2.4, path: 1.2 };
/** A street's level: -1 sunk (a channel in the open, anything else a tunnel), 0 on the ground, 1 raised on a deck */
export type Level = -1 | 0 | 1;
/** How far below the ground a sunk street runs, and how wide a channel's sloping bank is on each side */
export const SUNK_Y = 5;
/** How far along its end a ramp changes level */
export const RAMP_RUN = 46;
export const BANK = 7;

/** How high a raised street's deck stands over the ground, in tiles */
export const DECK_Y = 7;

export type WaterKind = 'river' | 'lake' | 'sea';
export type ZoneUse = 'homes' | 'shops' | 'towers' | 'works' | 'park' | 'plaza';
export type PlaceKind = 'airport' | 'landmark' | 'safe' | 'jump' | 'station';
/** What a city is about, which picks its ground and its light (the plan: one idea a city) */
export type Theme = 'temperate' | 'coast' | 'desert' | 'mountain' | 'neon';
/** The sky: the day's round as Sector 7 has it, or a city locked to night */
export type Sky = 'cycle' | 'night';
/** A district's character: what its land, buildings, lamps and crowd are like */
export type DistrictKind = 'port' | 'towers' | 'oldtown' | 'industry' | 'wasteland' | 'arrivals';

export const STREET_KINDS: readonly StreetKind[] = ['channel', 'motorway', 'avenue', 'street', 'slip', 'rail', 'lane', 'path'];
export const WATER_KINDS: readonly WaterKind[] = ['river', 'lake', 'sea'];
export const ZONE_USES: readonly ZoneUse[] = ['homes', 'shops', 'towers', 'works', 'park', 'plaza'];
export const PLACE_KINDS: readonly PlaceKind[] = ['airport', 'landmark', 'safe', 'jump', 'station'];
export const THEMES: readonly Theme[] = ['temperate', 'coast', 'desert', 'mountain', 'neon'];
export const DISTRICT_KINDS: readonly DistrictKind[] = ['port', 'towers', 'oldtown', 'industry', 'wasteland', 'arrivals'];

/** A round hill: the ground rises to `height` at `at` and eases to nothing `radius` away */
export interface MapHill {
  id: string;
  at: Pt;
  radius: number;
  height: number;
}
export interface MapWater {
  id: string;
  kind: WaterKind;
  poly: Pt[];
}
/** A street: the points it was drawn through (its centre line is the curve through them, `curveOf()`) */
export interface MapStreet {
  id: string;
  kind: StreetKind;
  pts: Pt[];
  /** -1 sunk `SUNK_Y` below the ground, 0 on it, 1 raised on a deck `DECK_Y` up (a channel is always -1) */
  level: Level;
  /**
   * A ramp: the level it ends on, when that isn't the one it starts on. It runs at `level` and changes over its last
   * `RAMP_RUN` tiles (all of it, when it's shorter): maproads.ts `riseAt()`
   */
  to?: Level;
}
/** A named part of the city with a character of its own (several outlines may share a name) */
export interface MapDistrict {
  id: string;
  kind: DistrictKind;
  name: string;
  poly: Pt[];
}
/** Land with a use: the stage fills it from the building kits */
export interface MapZone {
  id: string;
  use: ZoneUse;
  poly: Pt[];
}
export interface MapPlace {
  id: string;
  kind: PlaceKind;
  /** Its name on the map: made-up copy from the file, never typed by a visitor */
  name: string;
  at: Pt;
  /** Which way it fronts, in radians (0 fronts south, +z, as Sector 7's landmarks do) */
  yaw: number;
}
export interface CityMap {
  v: number;
  id: string;
  name: string;
  /** Width (x) and depth (z) in tiles */
  size: [number, number];
  theme: Theme;
  sky: Sky;
  /** Where Degen stands on arriving, and which way he faces */
  spawn: { at: Pt; yaw: number };
  hills: MapHill[];
  water: MapWater[];
  streets: MapStreet[];
  zones: MapZone[];
  districts: MapDistrict[];
  places: MapPlace[];
}

/** How many of each a map may hold: a file past these is cut short, so a huge one can't stall a phone */
export const LIMITS = { hills: 64, water: 64, streets: 600, zones: 600, districts: 40, places: 120, pts: 400, name: 40 } as const;
/** A hill's size: at most as high as Sector 7's hills run */
export const HILL = { radius: [4, 400], height: [0.5, 60] } as const;

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** To the centimetre: a map file stays short and reads the same after a save and a load */
const round = (v: number) => Math.round(v * 100) / 100;

/** An id: lower-case letters, digits and dashes, 1 to 32 long ('' when nothing's left) */
export function cleanId(v: unknown): string {
  if (typeof v !== 'string') return '';
  return v
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
}

/** A name: plain text on one line, no markup, at most `LIMITS.name` long */
export function cleanName(v: unknown): string {
  if (typeof v !== 'string') return '';
  return v
    .replace(/[<>&"'`\\]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, LIMITS.name);
}

/** Half the level's width and depth */
export const halfOf = (size: readonly [number, number]): Pt => [size[0] / 2, size[1] / 2];

/** Whether a point is on the level, `margin` in from its edge */
export function inMap(map: Pick<CityMap, 'size'>, p: Pt, margin = 0) {
  const [hx, hz] = halfOf(map.size);
  return Math.abs(p[0]) <= hx - margin && Math.abs(p[1]) <= hz - margin;
}

function cleanPt(v: unknown, size: readonly [number, number]): Pt | null {
  if (!Array.isArray(v)) return null;
  const x = num(v[0]);
  const z = num(v[1]);
  if (x === null || z === null) return null;
  const [hx, hz] = halfOf(size);
  return [round(clamp(x, -hx, hx)), round(clamp(z, -hz, hz))];
}

/** A line or an outline's points: sound ones only, none twice running, cut at the limit */
function cleanPts(v: unknown, size: readonly [number, number], closed: boolean): Pt[] {
  if (!Array.isArray(v)) return [];
  const out: Pt[] = [];
  for (const raw of v) {
    const p = cleanPt(raw, size);
    if (!p) continue;
    const last = out[out.length - 1];
    if (last && last[0] === p[0] && last[1] === p[1]) continue;
    out.push(p);
    if (out.length >= LIMITS.pts) break;
  }
  // (an outline whose last point repeats its first is the same outline without it)
  if (closed && out.length > 1 && out[0][0] === out[out.length - 1][0] && out[0][1] === out[out.length - 1][1]) out.pop();
  return out;
}

/** A polygon's area in square tiles (never negative) */
export function areaOf(poly: readonly Pt[]) {
  let a = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x0, z0] = poly[i];
    const [x1, z1] = poly[(i + 1) % poly.length];
    a += x0 * z1 - x1 * z0;
  }
  return Math.abs(a) / 2;
}

/** A line's length in tiles */
export function lengthOf(pts: readonly Pt[]) {
  let d = 0;
  for (let i = 1; i < pts.length; i++) d += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return d;
}

/** How long a piece of a drawn curve runs at most, in tiles */
export const CURVE_STEP = 3;

/** A point on the Catmull-Rom curve from b to c (a before, d after), t from 0 to 1 */
function spline(a: Pt, b: Pt, c: Pt, d: Pt, t: number): Pt {
  const f = (i: 0 | 1) => 0.5 * (2 * b[i] + (c[i] - a[i]) * t + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t * t + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * t * t * t);
  return [round(f(0)), round(f(1))];
}

/**
 * The smooth line through a street's drawn points (the owner's pick: click points, the bends smoothed): it passes
 * through every point, in pieces no longer than `CURVE_STEP`. Two points are a straight run.
 */
export function curveOf(pts: readonly Pt[], closed = false): Pt[] {
  const n = pts.length;
  if (n < 3) return pts.map((p) => [p[0], p[1]] as Pt);
  const at = (i: number) => (closed ? pts[((i % n) + n) % n] : pts[Math.min(n - 1, Math.max(0, i))]);
  const out: Pt[] = [];
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const b = at(i);
    const c = at(i + 1);
    const steps = Math.max(1, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / CURVE_STEP));
    for (let k = 0; k < steps; k++) out.push(spline(at(i - 1), b, c, at(i + 2), k / steps));
  }
  if (!closed) out.push([pts[n - 1][0], pts[n - 1][1]]);
  return out;
}

/** Water's shore: the smooth outline through its drawn points */
export const shoreOf = (poly: readonly Pt[]) => curveOf(poly, true);

/** Whether a point is inside an outline */
export function inPoly(poly: readonly Pt[], p: Pt) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if (zi > p[1] !== zj > p[1] && p[0] < ((xj - xi) * (p[1] - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

const oneOf = <T extends string>(v: unknown, all: readonly T[]): T | null => (all.includes(v as T) ? (v as T) : null);
const rec = (v: unknown): Record<string, unknown> | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null);

/** A list's sound items, each id once, cut at its limit; an item with no id takes one from its place in the list */
function cleanList<T extends { id: string }>(v: unknown, limit: number, prefix: string, one: (r: Record<string, unknown>, id: string) => T | null): T[] {
  if (!Array.isArray(v)) return [];
  const out: T[] = [];
  const seen = new Set<string>();
  for (const raw of v) {
    if (out.length >= limit) break;
    const r = rec(raw);
    if (!r) continue;
    let id = cleanId(r.id) || `${prefix}-${out.length + 1}`;
    while (seen.has(id)) id = `${id.slice(0, 28)}-${seen.size + 1}`;
    const item = one(r, id);
    if (!item) continue;
    seen.add(id);
    out.push(item);
  }
  return out;
}

/**
 * A map from anything (a file, the editor, the browser's storage): what's sound is kept, the rest dropped or
 * clamped, and what's missing takes the blank map's. Null when it isn't a map at all (no id).
 */
export function cleanMap(raw: unknown): CityMap | null {
  const r = rec(raw);
  if (!r) return null;
  const id = cleanId(r.id);
  if (!id) return null;
  // (a file from a later version than this code knows is read as far as it's sound)
  const sz = Array.isArray(r.size) ? r.size : [];
  const size: [number, number] = [Math.round(clamp(num(sz[0]) ?? 600, SIZE_MIN, SIZE_MAX)), Math.round(clamp(num(sz[1]) ?? 600, SIZE_MIN, SIZE_MAX))];
  const sp = rec(r.spawn);
  const spawn = { at: (sp && cleanPt(sp.at, size)) || ([0, 0] as Pt), yaw: round(num(sp?.yaw) ?? 0) };

  const hills = cleanList<MapHill>(r.hills, LIMITS.hills, 'hill', (h, hid) => {
    const at = cleanPt(h.at, size);
    const radius = num(h.radius);
    const height = num(h.height);
    if (!at || radius === null || height === null) return null;
    return { id: hid, at, radius: round(clamp(radius, HILL.radius[0], HILL.radius[1])), height: round(clamp(height, HILL.height[0], HILL.height[1])) };
  });
  const water = cleanList<MapWater>(r.water, LIMITS.water, 'water', (w, wid) => {
    const poly = cleanPts(w.poly, size, true);
    if (poly.length < 3 || areaOf(poly) < 1) return null;
    return { id: wid, kind: oneOf(w.kind, WATER_KINDS) ?? 'lake', poly };
  });
  const streets = cleanList<MapStreet>(r.streets, LIMITS.streets, 'street', (s, sid) => {
    const pts = cleanPts(s.pts, size, false);
    if (pts.length < 2 || lengthOf(pts) < 1) return null;
    const kind = oneOf(s.kind, STREET_KINDS) ?? 'street';
    // (version 1 knew the ground and the deck; a channel is a cut in the ground whatever the file says)
    const level: Level = kind === 'channel' || s.level === -1 ? -1 : s.level === 1 ? 1 : 0;
    const to: Level | null = kind === 'channel' ? null : s.to === -1 ? -1 : s.to === 1 ? 1 : s.to === 0 ? 0 : null;
    return to !== null && to !== level ? { id: sid, kind, pts, level, to } : { id: sid, kind, pts, level };
  });
  const zones = cleanList<MapZone>(r.zones, LIMITS.zones, 'zone', (z, zid) => {
    const poly = cleanPts(z.poly, size, true);
    if (poly.length < 3 || areaOf(poly) < 1) return null;
    return { id: zid, use: oneOf(z.use, ZONE_USES) ?? 'homes', poly };
  });
  const districts = cleanList<MapDistrict>(r.districts, LIMITS.districts, 'district', (d, did) => {
    const poly = cleanPts(d.poly, size, true);
    if (poly.length < 3 || areaOf(poly) < 1) return null;
    return { id: did, kind: oneOf(d.kind, DISTRICT_KINDS) ?? 'oldtown', name: cleanName(d.name) || 'Unnamed', poly };
  });
  const places = cleanList<MapPlace>(r.places, LIMITS.places, 'place', (p, pid) => {
    const at = cleanPt(p.at, size);
    if (!at) return null;
    return { id: pid, kind: oneOf(p.kind, PLACE_KINDS) ?? 'landmark', name: cleanName(p.name) || 'Unnamed', at, yaw: round(num(p.yaw) ?? 0) };
  });

  return { v: MAP_VERSION, id, name: cleanName(r.name) || 'Unnamed city', size, theme: oneOf(r.theme, THEMES) ?? 'temperate', sky: r.sky === 'night' ? 'night' : 'cycle', spawn, hills, water, streets, zones, districts, places };
}

/** How far in from the south edge a blank level's arrivals pad stands, as a share of its depth */
const ARRIVALS_IN = 0.35;

/**
 * A blank open level: flat ground, nothing built, the arrivals airport's spot towards the south edge and Degen
 * standing just north of it facing the open land.
 */
export function blankMap(id: string, name: string, size: [number, number] = [600, 600]): CityMap {
  const depth = clamp(size[1], SIZE_MIN, SIZE_MAX);
  const z = round(depth / 2 - depth * ARRIVALS_IN);
  const map = cleanMap({
    id,
    name,
    size,
    theme: 'temperate',
    spawn: { at: [0, z - 20], yaw: Math.PI },
    places: [{ id: 'arrivals', kind: 'airport', name: 'Arrivals', at: [0, z], yaw: Math.PI }],
  });
  if (!map) throw new Error(`blankMap: "${id}" is no id`);
  return map;
}

/** A hill's height over the flat at a point: a smooth dome, level on top and at its foot */
function hillAt(h: MapHill, x: number, z: number) {
  const d = Math.hypot(x - h.at[0], z - h.at[1]) / h.radius;
  if (d >= 1) return 0;
  const t = 1 - d * d;
  return h.height * t * t;
}

/**
 * The land's height at a point before anything's cut into it: the highest hill over it (hills that overlap don't
 * stack), 0 on the flat. Streets on the ground and decks follow this, so they bridge a channel rather than dip in.
 */
export function groundAt(map: Pick<CityMap, 'hills'>, x: number, z: number) {
  let y = 0;
  for (const h of map.hills) y = Math.max(y, hillAt(h, x, z));
  return y;
}

/** A level's height over the land */
export const levelY = (l: Level) => (l === 1 ? DECK_Y : l === -1 ? -SUNK_Y : 0);

/** How far from its end a ramp is already level: the half width of the widest road it may join, and a little */
export const RAMP_FLAT = 6.5;

/**
 * How high a street runs over the land `d` tiles along it: its level's height, and for a ramp an eased change to
 * the level it ends on over its last `RAMP_RUN` tiles (the whole of it, when it's shorter), level at both ends.
 */
export function riseAt(s: Pick<MapStreet, 'level' | 'to'>, d: number, length: number) {
  const from = levelY(s.level);
  if (s.to === undefined) return from;
  // (level over its last RAMP_FLAT tiles: where it lies in the road it joins, it's at that road's own height)
  const flat = Math.min(RAMP_FLAT, length / 4);
  const run = Math.min(RAMP_RUN, length - flat);
  const t = Math.min(1, Math.max(0, (d - (length - flat - run)) / (run || 1)));
  return from + (levelY(s.to) - from) * t * t * (3 - 2 * t);
}

/** Where a line of points comes nearest a point: how far off, and which piece (ending at point `i`) and how far along it */
function nearOn(line: readonly Pt[], x: number, z: number) {
  let best = { d: Infinity, i: 1, t: 0 };
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1];
    const [bx, bz] = line[i];
    const len2 = (bx - ax) ** 2 + (bz - az) ** 2;
    const t = len2 ? Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / len2)) : 0;
    const d = Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t);
    if (d < best.d) best = { d, i, t };
  }
  return best;
}

/** How much wider than its carriageway a ramp's trench is on each side, and how wide the trench's bank is */
export const TRENCH = { side: 2.2, bank: 2.5 } as const;

/**
 * The ground as it's drawn and stood on: the land (`groundAt()`) with what's dug into it. A channel's cut is
 * `SUNK_Y` deep across its width, sloping up over `BANK` on each side. A ramp that goes below the ground (into a
 * channel, or a tunnel's way up) has a trench as deep as the ramp is there, so the road is open to the sky where
 * it climbs; the rest of a tunnel is under the land, which stays whole over it. Made once for a map (the curves are
 * worked out here, not at every point): `ground(x, z)` is the height, `cut(x, z)` how deep it's dug there (0 where
 * it isn't).
 */
export function groundOf(map: Pick<CityMap, 'hills' | 'streets'>) {
  interface Cut {
    line: Pt[];
    /** How deep at each point of the line */
    deep: number[];
    half: number;
    bank: number;
    box: number[];
  }
  const cuts: Cut[] = [];
  const add = (line: Pt[], deep: number[], half: number, bank: number) => {
    const reach = half + bank;
    const xs = line.map((p) => p[0]);
    const zs = line.map((p) => p[1]);
    cuts.push({ line, deep, half, bank, box: [Math.min(...xs) - reach, Math.min(...zs) - reach, Math.max(...xs) + reach, Math.max(...zs) + reach] });
  };
  for (const s of map.streets) {
    const line = curveOf(s.pts);
    if (s.kind === 'channel') add(line, line.map(() => SUNK_Y), STREET_WIDTH.channel / 2, BANK);
    else if (s.to !== undefined && Math.min(s.level, s.to) === -1) {
      // The stretch that's between the ground and the tunnel's depth: its trench (a run of the line's points)
      const at = [0];
      for (let i = 1; i < line.length; i++) at.push(at[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
      const deep = at.map((d) => -riseAt(s, d, at[at.length - 1]));
      const open = (i: number) => deep[i] > 0.02 && deep[i] < SUNK_Y - 0.25;
      let from = -1;
      for (let i = 0; i <= line.length; i++) {
        if (i < line.length && open(i)) {
          if (from < 0) from = Math.max(0, i - 1);
        } else if (from >= 0) {
          const to = Math.min(line.length - 1, i);
          if (to > from) add(line.slice(from, to + 1), deep.slice(from, to + 1).map((v) => Math.max(0, v)), STREET_WIDTH[s.kind] / 2 + TRENCH.side, TRENCH.bank);
          from = -1;
        }
      }
    }
  }
  const cut = (x: number, z: number) => {
    let deep = 0;
    for (const c of cuts) {
      if (x < c.box[0] || z < c.box[1] || x > c.box[2] || z > c.box[3]) continue;
      const n = nearOn(c.line, x, z);
      const t = 1 - Math.min(1, Math.max(0, (n.d - c.half) / c.bank));
      if (t <= 0) continue;
      const here = c.deep[n.i - 1] + (c.deep[n.i] - c.deep[n.i - 1]) * n.t;
      deep = Math.max(deep, here * t * t * (3 - 2 * t));
    }
    return deep;
  };
  return { cut, ground: (x: number, z: number) => groundAt(map, x, z) - cut(x, z) };
}

/** The district a point is in (the first whose outline holds it), or null on open land */
export const districtAt = (map: Pick<CityMap, 'districts'>, p: Pt) => map.districts.find((d) => inPoly(d.poly, p)) ?? null;

/** Whether a point is in the water */
export const inWater = (map: Pick<CityMap, 'water'>, p: Pt) => map.water.some((w) => inPoly(shoreOf(w.poly), p));

/** The map as the text of its file: stable, so the same map always makes the same file */
export const mapText = (map: CityMap) => JSON.stringify(cleanMap(map));

/** What a map holds, for the stage's bar and the editor */
export function census(map: CityMap) {
  return {
    tiles: map.size[0] * map.size[1],
    hills: map.hills.length,
    water: map.water.length,
    streets: map.streets.length,
    streetLength: Math.round(map.streets.reduce((a, s) => a + lengthOf(curveOf(s.pts)), 0)),
    zones: map.zones.length,
    districts: new Set(map.districts.map((d) => d.name)).size,
    places: map.places.length,
  };
}

/** Whether a map is still blank: nothing drawn on it but the places it started with */
export const isBlank = (map: CityMap) => !map.hills.length && !map.water.length && !map.streets.length && !map.zones.length;
