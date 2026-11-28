/*
 * A map city's roads as they're driven (docs/meridian-plan.md, Phase 2; DOM-free, tested in tests/maproads.test.ts):
 * from the map file's streets (citymap.ts) to carriageways with a height at every point. A street's line with how
 * high it runs over the land (its level, and a ramp's change of level at its end), each kind's cross-section, where
 * streets meet at the same height (junctions), where lane markings run, and what road is under a point, on every
 * level at once. The stage (citystage.ts) draws these; driving and walking will stand on them.
 */
import { STREET_WIDTH, curveOf, groundAt, groundOf, inPoly, levelY, riseAt, shoreOf, type CityMap, type MapStreet, type Pt, type StreetKind } from './citymap';

export { levelY, riseAt };

/** A street's cross-section by its kind: a pavement's width on each side, its lane markings, whether it's walled in */
export const PROFILE: Record<StreetKind, { walk: number; mark: 'solid' | 'dashes' | 'none' }> = {
  channel: { walk: 0, mark: 'none' },
  motorway: { walk: 0, mark: 'solid' },
  avenue: { walk: 1.8, mark: 'dashes' },
  street: { walk: 1.3, mark: 'dashes' },
  rail: { walk: 0, mark: 'none' },
  lane: { walk: 0.5, mark: 'none' },
  path: { walk: 0, mark: 'none' },
};
/** A street's whole width: its carriageway and both pavements */
export const spanOf = (k: StreetKind) => STREET_WIDTH[k] + PROFILE[k].walk * 2;
/** How high a pavement stands over the carriageway, and a deck's or a bridge's barrier */
export const KERB_H = 0.14;
/**
 * A deck's or a bridge's edge rail: low, a kerb you go over (the owner's call, 2026-11-28: drive off a sky road
 * and you fall to the level below)
 */
export const BARRIER_H = 0.3;
/** A deck: how far apart its piers stand, how thick its slab is, how wide a pier */
export const DECK = { piers: 16, slab: 0.5, pier: 0.9 } as const;
/** How far over the ground as it's cut a road must be to be in the air (its slab, rails and piers drawn) */
export const AIR = 0.6;
/** A tunnel's headroom over its road */
export const TUNNEL_H = 3.6;
/** How far from a junction's middle the lane markings stop */
export const JUNCTION_CLEAR = 7;
/** A dash of the centre line and the gap after it */
export const DASH = { on: 3, off: 5 } as const;

/** A street as a line to drive: its curve's points, how far along each is, and how high each runs over the land */
export interface RoadLine {
  street: MapStreet;
  pts: Pt[];
  at: number[];
  rise: number[];
  length: number;
}
/** How far over its level's height a railway's track runs: clear of the sky roads it crosses */
export const RAIL_OVER = 5;
/** How long a piece of a road's line is at most: a straight street gets points along it too, to carry a ramp's ease and the land's rise */
export const LINE_STEP = 4;
export function roadLine(street: MapStreet): RoadLine {
  const pts: Pt[] = [];
  const curve = curveOf(street.pts);
  curve.forEach((p, i) => {
    if (i) {
      const a = curve[i - 1];
      const n = Math.ceil(Math.hypot(p[0] - a[0], p[1] - a[1]) / LINE_STEP);
      for (let q = 1; q < n; q++) pts.push([a[0] + ((p[0] - a[0]) * q) / n, a[1] + ((p[1] - a[1]) * q) / n]);
    }
    pts.push(p);
  });
  const at = [0];
  for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const length = at[at.length - 1];
  // (a railway rides its own viaduct, over the sky roads)
  const over = street.kind === 'rail' ? RAIL_OVER : 0;
  return { street, pts, at, length, rise: at.map((d) => riseAt(street, d, length) + over) };
}

/** The point `d` along a line: where it is, which way the line runs there (a unit vector), how high over the land */
export function pointAt(line: RoadLine, d: number): { p: Pt; dir: Pt; rise: number } {
  const { pts, at } = line;
  let i = 1;
  while (i < pts.length - 1 && at[i] < d) i++;
  const seg = at[i] - at[i - 1] || 1;
  const t = Math.min(1, Math.max(0, (d - at[i - 1]) / seg));
  const dx = pts[i][0] - pts[i - 1][0];
  const dz = pts[i][1] - pts[i - 1][1];
  const len = Math.hypot(dx, dz) || 1;
  return { p: [pts[i - 1][0] + dx * t, pts[i - 1][1] + dz * t], dir: [dx / len, dz / len], rise: line.rise[i - 1] + (line.rise[i] - line.rise[i - 1]) * t };
}

/** Where a line comes nearest a point: how far along, how far off to the side, and how high it runs there */
export function nearestAlong(line: RoadLine, x: number, z: number): { d: number; off: number; rise: number } {
  let best = { d: 0, off: Infinity, rise: line.rise[0] };
  for (let i = 1; i < line.pts.length; i++) {
    const [ax, az] = line.pts[i - 1];
    const [bx, bz] = line.pts[i];
    const len2 = (bx - ax) ** 2 + (bz - az) ** 2;
    const t = len2 ? Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / len2)) : 0;
    const off = Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t);
    if (off < best.off) best = { d: line.at[i - 1] + (line.at[i] - line.at[i - 1]) * t, off, rise: line.rise[i - 1] + (line.rise[i] - line.rise[i - 1]) * t };
  }
  return best;
}

/** A junction: where two streets meet at the same height */
export interface Junction {
  at: Pt;
  rise: number;
  /** The two streets, by their place in the lines, and how far along each */
  a: number;
  b: number;
  da: number;
  db: number;
}
/** How far apart in height two roads may be and still meet (a ramp joins a road a little before it's level) */
export const MEET_Y = 1.2;

/** Where two segments cross, as a share along each (null when they don't) */
function cross(a: Pt, b: Pt, c: Pt, d: Pt): [number, number] | null {
  const rx = b[0] - a[0];
  const rz = b[1] - a[1];
  const sx = d[0] - c[0];
  const sz = d[1] - c[1];
  const den = rx * sz - rz * sx;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((c[0] - a[0]) * sz - (c[1] - a[1]) * sx) / den;
  const u = ((c[0] - a[0]) * rz - (c[1] - a[1]) * rx) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [t, u] : null;
}

const boxOf = (l: RoadLine, pad: number) => {
  const xs = l.pts.map((p) => p[0]);
  const zs = l.pts.map((p) => p[1]);
  return [Math.min(...xs) - pad, Math.min(...zs) - pad, Math.max(...xs) + pad, Math.max(...zs) + pad];
};

/**
 * Every junction of a set of lines: where two cross, and where one's end lies on another, both at the same height
 * (a sky road over a street is no junction). Two of the same pair close together are one.
 */
export function junctionsOf(lines: readonly RoadLine[]): Junction[] {
  const out: Junction[] = [];
  const boxes = lines.map((l) => boxOf(l, spanOf(l.street.kind) / 2));
  const add = (j: Junction) => {
    if (!out.some((o) => o.a === j.a && o.b === j.b && Math.hypot(o.at[0] - j.at[0], o.at[1] - j.at[1]) < JUNCTION_CLEAR)) out.push(j);
  };
  for (let a = 0; a < lines.length; a++)
    for (let b = a + 1; b < lines.length; b++) {
      const [A, B] = [lines[a], lines[b]];
      if (boxes[a][0] > boxes[b][2] || boxes[b][0] > boxes[a][2] || boxes[a][1] > boxes[b][3] || boxes[b][1] > boxes[a][3]) continue;
      for (let i = 1; i < A.pts.length; i++)
        for (let k = 1; k < B.pts.length; k++) {
          const hit = cross(A.pts[i - 1], A.pts[i], B.pts[k - 1], B.pts[k]);
          if (!hit) continue;
          const ra = A.rise[i - 1] + (A.rise[i] - A.rise[i - 1]) * hit[0];
          const rb = B.rise[k - 1] + (B.rise[k] - B.rise[k - 1]) * hit[1];
          if (Math.abs(ra - rb) > MEET_Y) continue;
          const at: Pt = [A.pts[i - 1][0] + (A.pts[i][0] - A.pts[i - 1][0]) * hit[0], A.pts[i - 1][1] + (A.pts[i][1] - A.pts[i - 1][1]) * hit[0]];
          add({ at, rise: (ra + rb) / 2, a, b, da: A.at[i - 1] + (A.at[i] - A.at[i - 1]) * hit[0], db: B.at[k - 1] + (B.at[k] - B.at[k - 1]) * hit[1] });
        }
      // An end lying on the other street (a T, or two streets end to end)
      for (const [E, O, e, o] of [
        [A, B, a, b],
        [B, A, b, a],
      ] as const)
        for (const end of [0, E.pts.length - 1]) {
          const n = nearestAlong(O, E.pts[end][0], E.pts[end][1]);
          if (n.off > spanOf(O.street.kind) / 2 + 1 || Math.abs(n.rise - E.rise[end]) > MEET_Y) continue;
          const de = end ? E.length : 0;
          add(e < o ? { at: E.pts[end], rise: E.rise[end], a: e, b: o, da: de, db: n.d } : { at: E.pts[end], rise: E.rise[end], a: o, b: e, da: n.d, db: de });
        }
    }
  return out;
}

/** The stretches of a line (from, to, in tiles along it) where its lane markings run: all of it but round its junctions */
export function markRuns(length: number, junctionsAt: readonly number[], clear = JUNCTION_CLEAR): [number, number][] {
  const gaps = junctionsAt.map((d) => [d - clear, d + clear] as [number, number]).sort((a, b) => a[0] - b[0]);
  const runs: [number, number][] = [];
  let from = 0;
  for (const [a, b] of gaps) {
    if (a > from) runs.push([from, Math.min(a, length)]);
    from = Math.max(from, b);
  }
  if (from < length) runs.push([from, length]);
  return runs.filter(([a, b]) => b - a > 0.5);
}

/** A run cut into dashes */
export function dashesOf([from, to]: [number, number], on: number = DASH.on, off: number = DASH.off): [number, number][] {
  const out: [number, number][] = [];
  for (let d = from + off / 2; d + on <= to; d += on + off) out.push([d, d + on]);
  return out;
}

/** A road under a point */
export interface Surface {
  id: string;
  kind: StreetKind;
  /** Which of the roads' lines it is */
  line: number;
  /** How high it is there: over the land, and in the world */
  rise: number;
  y: number;
  /** How far the point is from its centre line, and how far along it */
  off: number;
  along: number;
  /** On its pavement, not its carriageway */
  walk: boolean;
}

/** The size of a square of the index's grid, in tiles */
const CELL = 24;

/**
 * A map's roads, worked out once: every street's line, the junctions, where each line's markings run, and `at(x,
 * z)`: every road under a point, the highest first (a sky road over a street over a channel are three).
 */
export function roadsOf(map: Pick<CityMap, 'streets' | 'hills' | 'water'>) {
  const lines = map.streets.map(roadLine);
  const dug = groundOf(map);
  const shores = map.water.map((w) => shoreOf(w.poly));
  /** In the water (the sea, a canal) */
  const wet = (x: number, z: number) => shores.some((s) => inPoly(s, [x, z]));
  // Each line's pieces (piece k runs from point k - 1 to k): under the ground (a tunnel), or in the air (a deck, a
  // ramp well up, a street over a channel's cut or over water)
  const under = lines.map((l) => l.pts.map((p, k) => k > 0 && l.street.kind !== 'channel' && (l.rise[k] + l.rise[k - 1]) / 2 + dug.cut(p[0], p[1]) < -0.4));
  const air = lines.map((l, i) =>
    l.pts.map((p, k) => k > 0 && !under[i][k] && l.street.kind !== 'channel' && (Math.max(l.rise[k], l.rise[k - 1]) + dug.cut(p[0], p[1]) > AIR || (wet(p[0], p[1]) && l.rise[k] > -0.4)))
  );
  /** The piers under what's in the air: where each stands, the ground at its foot and the slab's underside at its top */
  const piers: { x: number; z: number; foot: number; top: number }[] = [];
  lines.forEach((l, i) => {
    let next = DECK.piers / 2;
    for (let k = 1; k < l.pts.length; k++)
      for (; next <= l.at[k]; next += DECK.piers) {
        const [x, z] = l.pts[k];
        if (!air[i][k] || wet(x, z)) continue;
        const foot = dug.ground(x, z);
        const top = groundAt(map, x, z) + l.rise[k] - DECK.slab;
        if (top - foot > 1.2) piers.push({ x, z, foot, top });
      }
  });
  const junctions = junctionsOf(lines);
  const meets: number[][] = lines.map(() => []);
  for (const j of junctions) {
    meets[j.a].push(j.da);
    meets[j.b].push(j.db);
  }
  const marks = lines.map((l, i) => (PROFILE[l.street.kind].mark === 'none' ? [] : markRuns(l.length, meets[i])));
  const cells = new Map<number, number[]>();
  const key = (cx: number, cz: number) => (cx + 512) * 4096 + (cz + 512);
  lines.forEach((l, i) => {
    // (a line is filed under every square it passes, widened by its own width: its points, and steps along each
    // piece between them, since a straight street is two points however long it is)
    const seen = new Set<number>();
    const half = spanOf(l.street.kind) / 2;
    const file = (x: number, z: number) => {
      for (let cx = Math.floor((x - half - 3) / CELL); cx <= Math.floor((x + half + 3) / CELL); cx++)
        for (let cz = Math.floor((z - half - 3) / CELL); cz <= Math.floor((z + half + 3) / CELL); cz++) seen.add(key(cx, cz));
    };
    for (let k = 0; k < l.pts.length; k++) {
      file(l.pts[k][0], l.pts[k][1]);
      if (!k) continue;
      const steps = Math.ceil((l.at[k] - l.at[k - 1]) / (CELL / 2));
      for (let q = 1; q < steps; q++) file(l.pts[k - 1][0] + ((l.pts[k][0] - l.pts[k - 1][0]) * q) / steps, l.pts[k - 1][1] + ((l.pts[k][1] - l.pts[k - 1][1]) * q) / steps);
    }
    for (const k of seen) {
      if (!cells.has(k)) cells.set(k, []);
      cells.get(k)!.push(i);
    }
  });
  const at = (x: number, z: number): Surface[] => {
    const out: Surface[] = [];
    const land = groundAt(map, x, z);
    for (const i of cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) {
      const l = lines[i];
      const n = nearestAlong(l, x, z);
      const kind = l.street.kind;
      // (a railway's track is nothing to drive or stand on)
      if (kind === 'rail' || n.off > spanOf(kind) / 2) continue;
      const walk = n.off > STREET_WIDTH[kind] / 2;
      out.push({ id: l.street.id, kind, line: i, rise: n.rise, y: land + n.rise + (walk ? KERB_H : 0), off: n.off, along: n.d, walk });
    }
    return out.sort((a, b) => b.y - a.y);
  };
  return { lines, junctions, marks, meets, at, under, air, piers, wet, ground: dug.ground, cut: dug.cut, land: (x: number, z: number) => groundAt(map, x, z) };
}
export type Roads = ReturnType<typeof roadsOf>;

/** Street lamps: how far apart along a road, by its kind (none down a lane, a path or a channel), and how high the lamp's head is */
export const LAMP_EVERY: Partial<Record<StreetKind, number>> = { motorway: 26, avenue: 20, street: 22 };
export const LAMP_H = 4.2;
export interface Lamp {
  /** Its foot: at the road's edge, at the road's own height */
  x: number;
  y: number;
  z: number;
  /** The way across the road to its middle from the lamp (a unit vector): its arm reaches that way */
  ax: number;
  az: number;
  /** How far its head is from the road's middle */
  reach: number;
}

/**
 * The street lamps of a map's roads: along the motorways, avenues and streets, on alternate sides, at the kerb's
 * outer edge, none in a tunnel (its roof is lit) and none within a junction's clear.
 */
export function lampsOf(roads: Pick<Roads, 'lines' | 'under' | 'meets' | 'land'>): Lamp[] {
  const out: Lamp[] = [];
  roads.lines.forEach((l, i) => {
    const every = LAMP_EVERY[l.street.kind];
    if (!every) return;
    const half = spanOf(l.street.kind) / 2;
    let side = i % 2 ? 1 : -1;
    for (let d = every / 2; d < l.length; d += every) {
      side = -side;
      if (roads.meets[i].some((m) => Math.abs(m - d) < JUNCTION_CLEAR - 1)) continue;
      let k = 1;
      while (k < l.pts.length - 1 && l.at[k] < d) k++;
      if (roads.under[i][k]) continue;
      const p = pointAt(l, d);
      // (across the road: the line's way turned a quarter)
      const ax = -p.dir[1] * side;
      const az = p.dir[0] * side;
      const x = p.p[0] - ax * (half - 0.25);
      const z = p.p[1] - az * (half - 0.25);
      out.push({ x, z, y: roads.land(p.p[0], p.p[1]) + p.rise + (PROFILE[l.street.kind].walk ? KERB_H : 0), ax, az, reach: half - 0.25 - STREET_WIDTH[l.street.kind] * 0.22 });
    }
  });
  return out;
}

/** The steepest a line climbs or drops, as a rise over its run (0 for a level street) */
export function steepest(line: RoadLine) {
  let s = 0;
  for (let i = 1; i < line.pts.length; i++) s = Math.max(s, Math.abs(line.rise[i] - line.rise[i - 1]) / (line.at[i] - line.at[i - 1] || 1));
  return s;
}
