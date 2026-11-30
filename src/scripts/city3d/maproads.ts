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
  // (a slip road: one lane, no pavement, no line down its middle: a line along each edge)
  slip: { walk: 0, mark: 'solid' },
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
  /**
   * A slip road's two mouths, worked out with the junctions (`roadsOf()`): how far along it leaves the road it joins
   * at its start and reaches the one at its end, and how much of the flare each side has at each (right then left;
   * 1 where it meets that road square or leans towards that side, less where it leans away: a mouth fills the
   * inside of the bend, and never pokes out behind it)
   */
  mouth?: { from: number; to: number; start: [number, number]; end: [number, number] };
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

/**
 * A slip road's mouth (the owner's call, 2026-11-29: "a much wider exit/entrance that curves outwards and widens as
 * it approaches the junction"): over its last `run` tiles at each end its carriageway widens by up to `out` on each
 * side, slowly at first and then faster, so its edges curve out into the road it joins.
 */
export const FLARE = { run: 26, out: 8 } as const;
/**
 * Half a road's carriageway `d` tiles along it, on its right (`side` 1) or its left (-1), or the wider of the two
 * (0): half its kind's width, and a slip road's flare towards each end, widest where it reaches the edge of the
 * road it joins
 */
export function halfAt(line: Pick<RoadLine, 'street' | 'length' | 'mouth'>, d: number, side: -1 | 0 | 1 = 0): number {
  const half = STREET_WIDTH[line.street.kind] / 2;
  if (line.street.kind !== 'slip') return half;
  const m = line.mouth ?? { from: 0, to: line.length, start: [1, 1], end: [1, 1] };
  const run = Math.max(1, Math.min(FLARE.run, (m.to - m.from) / 2));
  const share = (f: [number, number]) => (side > 0 ? f[0] : side < 0 ? f[1] : Math.max(f[0], f[1]));
  // (widest at the joined road's edge; inside that road it draws quickly back to its own width, or its far edge
  // would stick out of the joined road's other side)
  const e0 = d < m.from ? Math.max(0, 1 - (m.from - d) / 3) : Math.max(0, 1 - (d - m.from) / run);
  const e1 = d > m.to ? Math.max(0, 1 - (d - m.to) / 3) : Math.max(0, 1 - (m.to - d) / run);
  return half + FLARE.out * Math.max(e0 * e0 * share(m.start), e1 * e1 * share(m.end));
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
export function nearestAlong(line: RoadLine, x: number, z: number): { d: number; off: number; rise: number; side: -1 | 1 } {
  let best: { d: number; off: number; rise: number; side: -1 | 1 } = { d: 0, off: Infinity, rise: line.rise[0], side: 1 };
  for (let i = 1; i < line.pts.length; i++) {
    const [ax, az] = line.pts[i - 1];
    const [bx, bz] = line.pts[i];
    const len2 = (bx - ax) ** 2 + (bz - az) ** 2;
    const t = len2 ? Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / len2)) : 0;
    const off = Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t);
    // (which side of the line the point is on: its right, going along it, or its left)
    if (off < best.off) best = { d: line.at[i - 1] + (line.at[i] - line.at[i - 1]) * t, off, rise: line.rise[i - 1] + (line.rise[i] - line.rise[i - 1]) * t, side: (x - ax) * -(bz - az) + (z - az) * (bx - ax) >= 0 ? 1 : -1 };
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
  /** Half its carriageway's width there (a slip road's mouth is wider) */
  half: number;
  /** Which side of its line the point is on: its right (1), going along it, or its left (-1) */
  side: -1 | 1;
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
  const junctions = junctionsOf(lines);
  const meets: number[][] = lines.map(() => []);
  for (const j of junctions) {
    meets[j.a].push(j.da);
    meets[j.b].push(j.db);
  }
  // A slip road's mouths: where it leaves the carriageway of the road it joins at each end, and how square it
  // meets it on each side
  lines.forEach((l, i) => {
    if (l.street.kind !== 'slip') return;
    const mouth = { from: 0, to: l.length, start: [1, 1] as [number, number], end: [1, 1] as [number, number] };
    for (const j of junctions) {
      if (j.a !== i && j.b !== i) continue;
      const [d, o, dO] = j.a === i ? [j.da, lines[j.b], j.db] : [j.db, lines[j.a], j.da];
      const atStart = d < l.length / 2;
      if (atStart ? d > 6 : d < l.length - 6) continue;
      // (how far along the slip's own middle clears the other road's carriageway)
      let out = 0;
      const halfO = STREET_WIDTH[o.street.kind] / 2;
      while (out < Math.min(30, l.length / 2 - 1)) {
        const p = pointAt(l, atStart ? out : l.length - out);
        const n = nearestAlong(o, p.p[0], p.p[1]);
        if (n.off >= halfO && n.d > 0 && n.d < o.length) break;
        out += 0.5;
      }
      // (the slip's way, leading away from the junction, there; and the other road's line)
      const here = pointAt(l, atStart ? out : l.length - out);
      const u: Pt = atStart ? here.dir : [-here.dir[0], -here.dir[1]];
      const t = pointAt(o, dO).dir;
      const shares = ([1, -1] as const).map((side) => {
        // (this side's normal of the slip, as it's laid; the other road's edge runs off to this side along ±t)
        const n: Pt = [-here.dir[1] * side, here.dir[0] * side];
        const sign = Math.sign(t[0] * n[0] + t[1] * n[1]) || 1;
        const cos = (u[0] * t[0] + u[1] * t[1]) * sign;
        return cos >= 0 ? 1 : Math.max(0, 1 + cos) ** 2;
      }) as [number, number];
      // (a way down into a channel has no mouth at its foot: it runs out onto the floor between its trench's banks)
      const flare: [number, number] = o.street.kind === 'channel' ? [0, 0] : shares;
      if (atStart) [mouth.from, mouth.start] = [out, flare];
      else [mouth.to, mouth.end] = [l.length - out, flare];
    }
    l.mouth = mouth;
  });
  // (a slip road's edge lines run between its mouths: none is painted across the road it joins)
  const marks = lines.map((l, i) =>
    PROFILE[l.street.kind].mark === 'none' ? [] : markRuns(l.length, meets[i]).map(([a, b]) => (l.mouth ? [Math.max(a, l.mouth.from + 1), Math.min(b, l.mouth.to - 1)] : [a, b]) as [number, number]).filter(([a, b]) => b - a > 0.5)
  );
  const cells = new Map<number, number[]>();
  const key = (cx: number, cz: number) => (cx + 512) * 4096 + (cz + 512);
  lines.forEach((l, i) => {
    // (a line is filed under every square it passes, widened by its own width: its points, and steps along each
    // piece between them, since a straight street is two points however long it is)
    const seen = new Set<number>();
    const half = spanOf(l.street.kind) / 2 + (l.street.kind === 'slip' ? FLARE.out : 0);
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
  /** Every road under a point; with `pad`, every road within that much of its edge too */
  const at = (x: number, z: number, pad = 0): Surface[] => {
    const out: Surface[] = [];
    const land = groundAt(map, x, z);
    for (const i of cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) {
      const l = lines[i];
      const n = nearestAlong(l, x, z);
      const kind = l.street.kind;
      // (a railway's track is nothing to drive or stand on)
      const half = halfAt(l, n.d, n.side);
      if (kind === 'rail' || n.off > half + PROFILE[kind].walk + pad) continue;
      // (a slip road's wide mouth stops at its end: it's no half circle out past the middle of the road it joins)
      if (kind === 'slip' && (n.d <= 0 || n.d >= l.length) && n.off > STREET_WIDTH[kind] / 2 + pad) continue;
      const walk = n.off > half;
      out.push({ id: l.street.id, kind, line: i, rise: n.rise, y: land + n.rise + (walk ? KERB_H : 0), off: n.off, along: n.d, half, side: n.side, walk });
    }
    // A pavement is cut back where another road's carriageway passes at its height (a junction): what's there is
    // road, at the road's own height, so a car crossing a junction meets no kerb
    for (const s of out)
      if (s.walk && out.some((o) => o !== s && !o.walk && o.kind !== 'channel' && Math.abs(o.rise - s.rise) <= MEET_Y)) {
        s.walk = false;
        s.y = land + s.rise;
      }
    return out.sort((a, b) => b.y - a.y);
  };
  /** The piers under what's in the air: where each stands, the ground at its foot and the slab's underside at its top */
  const piers: { x: number; z: number; foot: number; top: number }[] = [];
  lines.forEach((l, i) => {
    let next = DECK.piers / 2;
    for (let k = 1; k < l.pts.length; k++)
      for (; next <= l.at[k]; next += DECK.piers) {
        const [x, z] = l.pts[k];
        if (!air[i][k] || wet(x, z)) continue;
        // (never in a road that passes below: the pier is left out, and the deck spans it)
        if (at(x, z, DECK.pier).some((s) => s.line !== i && s.rise < l.rise[k] - 2)) continue;
        const foot = dug.ground(x, z);
        const top = groundAt(map, x, z) + l.rise[k] - DECK.slab;
        if (top - foot > 1.2) piers.push({ x, z, foot, top });
      }
  });
  return { lines, junctions, marks, meets, at, under, air, piers, wet, ground: dug.ground, cut: dug.cut, land: (x: number, z: number) => groundAt(map, x, z) };
}
export type Roads = ReturnType<typeof roadsOf>;

/* ---------- Lanes, and what a junction is made of (docs/meridian-plan.md, R2) ---------- */

/** A line painted along a road: how far off its middle (to the right of the way the road's drawn, in tiles), solid or dashed, and whether it parts the two ways */
export interface LaneLine {
  off: number;
  solid: boolean;
  centre: boolean;
}
/**
 * The lines painted along a road, by its kind (the owner's call: drive on the right; a motorway three lanes each
 * way with a divider, an avenue two each way, a street one): the line that parts the two ways, the dashes between
 * lanes going the same way, and a motorway's edge lines.
 */
export function laneLines(kind: StreetKind): LaneLine[] {
  const w = STREET_WIDTH[kind];
  if (kind === 'motorway') {
    const lane = (w / 2 - 0.5) / 3;
    return [{ off: 0, solid: true, centre: true }, ...[-2, -1, 1, 2].map((n) => ({ off: n * lane, solid: false, centre: false })), ...[-1, 1].map((n) => ({ off: n * (w / 2 - 0.35), solid: true, centre: false }))];
  }
  // (an avenue and a street have a thin line along each kerb too: the gutter's edge)
  const gutters = [-1, 1].map((n) => ({ off: n * (w / 2 - GUTTER), solid: true, centre: false }));
  if (kind === 'avenue') return [{ off: 0, solid: true, centre: true }, ...[-1, 1].map((n) => ({ off: (n * w) / 4, solid: false, centre: false })), ...gutters];
  if (kind === 'street') return [{ off: 0, solid: false, centre: true }, ...gutters];
  if (kind === 'slip') return [-1, 1].map((n) => ({ off: n * (w / 2 - 0.3), solid: true, centre: false }));
  return [];
}
/** How far in from the kerb a road's edge line is painted */
export const GUTTER = 0.3;
/** How many lanes a road has each way */
export const lanesEachWay = (kind: StreetKind) => (kind === 'motorway' ? 3 : kind === 'avenue' ? 2 : kind === 'street' || kind === 'lane' ? 1 : 0);

/** A kerb's corner at a junction is rounded to this radius, and a stop line stands this far back from the road it gives way to */
export const CORNER_R = 2.2;
export const STOP_BACK = 1;
/** How near its end a road must meet another to be ending there (a T's stem), not passing through */
const END = 3;

/** Whether a road's line is a ring (a roundabout): it ends where it starts */
export const isLoop = (l: Pick<RoadLine, 'pts'>) => Math.hypot(l.pts[0][0] - l.pts[l.pts.length - 1][0], l.pts[0][1] - l.pts[l.pts.length - 1][1]) < 0.5;

/** A rounded kerb corner: the quarter of pavement that fills it, a fan round `o` from `ta` to `tb` */
export interface Corner {
  /** Where the two kerb lines would meet, the fan's centre, and where the round meets each kerb */
  c: Pt;
  o: Pt;
  ta: Pt;
  tb: Pt;
  r: number;
  /** How high over the land the roads are there */
  rise: number;
  /** The two roads (their lines) */
  lines: [number, number];
}
/** A traffic light: a post on the pavement by a stop line, facing the traffic that comes up to it (the owner's pick: where avenues meet) */
export interface Signal {
  at: Pt;
  /** The way the traffic it faces is going (a unit vector) */
  go: Pt;
  rise: number;
  /** Showing green (the first of the two roads) or red: they stand still, for now */
  green: boolean;
}
/** A stop line: across the right-hand half of a road, facing the traffic that comes up to the junction */
export interface Stop {
  line: number;
  /** How far along the line it's painted, and whether the traffic it stops runs the way the line's drawn (1) or against it (-1) */
  d: number;
  way: 1 | -1;
}

/** Where two lines meet: each a point and a way */
function meetOf(p: Pt, u: Pt, q: Pt, v: Pt): Pt | null {
  const den = u[0] * v[1] - u[1] * v[0];
  if (Math.abs(den) < 1e-6) return null;
  const t = ((q[0] - p[0]) * v[1] - (q[1] - p[1]) * v[0]) / den;
  return [p[0] + u[0] * t, p[1] + u[1] * t];
}
const unit = (x: number, z: number): Pt => {
  const l = Math.hypot(x, z) || 1;
  return [x / l, z / l];
};

/**
 * What every junction of a map's roads is made of: its rounded kerb corners and its stop lines. A road that ends on
 * another (a T's stem, an arm of a roundabout) gets a corner each side and gives way; where two roads cross, there's
 * a corner in each of the four quarters and the narrower gives way (both, when they're alike). Two roads that meet
 * end to end are one road carrying on: no corners. Corners only where both roads have pavements.
 */
/** The outside of a bend where two roads meet end to end: a fan about the join, from one road's edge round to the other's */
export interface Bend {
  at: Pt;
  rise: number;
  /** The ways out from the join to each road's edge on that side (unit vectors) */
  from: Pt;
  to: Pt;
  /** Half the carriageway there, and the pavement's width beyond it */
  half: number;
  walk: number;
  /** One of the two roads (its line) */
  line: number;
}
export function junctionKit(roads: Pick<Roads, 'lines' | 'junctions'>): { corners: Corner[]; stops: Stop[]; signals: Signal[]; bends: Bend[] } {
  const corners: Corner[] = [];
  const stops: Stop[] = [];
  const signals: Signal[] = [];
  const bends: Bend[] = [];
  const closed = isLoop;
  /** A corner between two kerb lines: each a point on it and the way along it leading away from the junction */
  const corner = (pa: Pt, ua: Pt, pb: Pt, ub: Pt, rise: number, lines: [number, number]) => {
    const c = meetOf(pa, ua, pb, ub);
    if (!c) return;
    const cos = Math.max(-1, Math.min(1, ua[0] * ub[0] + ua[1] * ub[1]));
    const theta = Math.acos(cos);
    // (only where the roads meet near enough square for a round to make sense)
    if (theta < 0.75 || theta > 2.4) return;
    const len = CORNER_R / Math.tan(theta / 2);
    const mid = unit(ua[0] + ub[0], ua[1] + ub[1]);
    const far = CORNER_R / Math.sin(theta / 2);
    corners.push({ c, o: [c[0] + mid[0] * far, c[1] + mid[1] * far], ta: [c[0] + ua[0] * len, c[1] + ua[1] * len], tb: [c[0] + ub[0] * len, c[1] + ub[1] * len], r: CORNER_R, rise, lines });
  };
  for (const j of roads.junctions) {
    const [A, B] = [roads.lines[j.a], roads.lines[j.b]];
    if (A.street.kind === 'rail' || B.street.kind === 'rail' || A.street.kind === 'channel' || B.street.kind === 'channel') continue;
    const ends = (l: RoadLine, d: number) => !closed(l) && (d < END || d > l.length - END);
    const [ea, eb] = [ends(A, j.da), ends(B, j.db)];
    if (ea && eb) {
      // Two roads end to end at a bend: the gap on the outside of the bend, between the end of one and the end of
      // the other, is filled with a fan of road and pavement
      const pA = pointAt(A, j.da);
      const pB = pointAt(B, j.db);
      const a: Pt = j.da < END ? pA.dir : [-pA.dir[0], -pA.dir[1]];
      const b: Pt = j.db < END ? pB.dir : [-pB.dir[0], -pB.dir[1]];
      for (const s of [-1, 1]) {
        const nA: Pt = [-a[1] * s, a[0] * s];
        const nB: Pt = [b[1] * s, -b[0] * s];
        if (!(nA[0] * b[0] + nA[1] * b[1] < -0.04 && nB[0] * a[0] + nB[1] * a[1] < -0.04)) continue;
        // (not where a third road leaves the same point that way: the gap is that road's own mouth)
        const mid = unit(nA[0] + nB[0], nA[1] + nB[1]);
        const reach = Math.min(STREET_WIDTH[A.street.kind], STREET_WIDTH[B.street.kind]) / 2 + 1;
        const probe: Pt = [j.at[0] + mid[0] * reach, j.at[1] + mid[1] * reach];
        const third = roads.junctions.some((o) => {
          if (o === j || Math.hypot(o.at[0] - j.at[0], o.at[1] - j.at[1]) > 3) return false;
          return [o.a, o.b].some((k) => k !== j.a && k !== j.b && nearestAlong(roads.lines[k], probe[0], probe[1]).off < spanOf(roads.lines[k].street.kind) / 2 + 0.5);
        });
        if (!third)
          bends.push({ at: j.at, rise: j.rise, from: nA, to: nB, half: Math.min(STREET_WIDTH[A.street.kind], STREET_WIDTH[B.street.kind]) / 2, walk: Math.min(PROFILE[A.street.kind].walk, PROFILE[B.street.kind].walk), line: j.a });
      }
      continue;
    }
    const walks = PROFILE[A.street.kind].walk > 0 && PROFILE[B.street.kind].walk > 0;
    const [wa, wb] = [STREET_WIDTH[A.street.kind], STREET_WIDTH[B.street.kind]];
    const [pa, pb] = [pointAt(A, j.da), pointAt(B, j.db)];
    const perp = (u: Pt): Pt => [-u[1], u[0]];
    // How far back from the junction's middle a road's stop line stands: clear of the other road's carriageway by
    // STOP_BACK right across its own width, which is further back the more the two meet at a slant
    const slant = Math.abs(pa.dir[0] * pb.dir[0] + pa.dir[1] * pb.dir[1]);
    const square = Math.max(0.5, Math.sqrt(1 - Math.min(1, slant) ** 2));
    const backOf = (other: number, own: number) => (other / 2 + (own / 2) * slant) / square + STOP_BACK;
    // Where two avenues meet on the ground there are traffic lights: every arm has a stop line and a light
    const lit = A.street.kind === 'avenue' && B.street.kind === 'avenue' && !closed(A) && !closed(B) && Math.abs(j.rise) < 0.5;
    if (lit)
      for (const [L, i, d, wo, green, O] of [
        [A, j.a, j.da, wb, true, B],
        [B, j.b, j.db, wa, false, A],
      ] as const) {
        const back = backOf(wo, STREET_WIDTH[L.street.kind]);
        for (const way of [1, -1] as const) {
          const at = d - way * back;
          if (at < 2 || at > L.length - 2) continue;
          stops.push({ line: i, d: at, way });
          const side = STREET_WIDTH[L.street.kind] / 2 + 0.7;
          // (on the pavement to the right of the traffic it faces; where the roads meet at a slant, back along its
          // own road until it's off the other's carriageway)
          for (let more = 0; more <= 8; more += 0.5) {
            const q = pointAt(L, Math.min(L.length, Math.max(0, at - way * more)));
            const go: Pt = [q.dir[0] * way, q.dir[1] * way];
            const spot: Pt = [q.p[0] - go[1] * side, q.p[1] + go[0] * side];
            if (more < 8 && nearestAlong(O, spot[0], spot[1]).off < wo / 2 + 0.6) continue;
            signals.push({ at: spot, go, rise: q.rise, green });
            break;
          }
        }
      }
    if (ea !== eb) {
      // A T: the stem ends on the road that passes through
      const [E, ie, it, de, we, wt, pe, pt] = ea ? ([A, j.a, j.b, j.da, wa, wb, pa, pb] as const) : ([B, j.b, j.a, j.db, wb, wa, pb, pa] as const);
      const atStart = de < END;
      // (the stem's way, leading away from the junction)
      const ue: Pt = atStart ? pe.dir : [-pe.dir[0], -pe.dir[1]];
      const ne = perp(ue);
      const nt = perp(pt.dir);
      const st = Math.sign(nt[0] * ue[0] + nt[1] * ue[1]) || 1;
      // (a slip road has no kerb to round: its mouth flares out into the road it joins)
      if (walks)
        for (const s of [-1, 1]) {
          const kerbE: Pt = [pe.p[0] + ne[0] * s * (we / 2), pe.p[1] + ne[1] * s * (we / 2)];
          const along = Math.sign(pt.dir[0] * ne[0] * s + pt.dir[1] * ne[1] * s) || 1;
          // (the through road's kerb where the round will meet it, not at the junction's middle: a roundabout's
          // ring or a bending avenue has turned a little by there)
          const T = roads.lines[it];
          let dd = (ea ? j.db : j.da) + along * (we / 2 + CORNER_R);
          dd = closed(T) ? ((dd % T.length) + T.length) % T.length : Math.min(T.length, Math.max(0, dd));
          const there = pointAt(T, dd);
          const nThere = perp(there.dir);
          const kerbThere: Pt = [there.p[0] + nThere[0] * st * (wt / 2), there.p[1] + nThere[1] * st * (wt / 2)];
          corner(kerbE, ue, kerbThere, [there.dir[0] * along, there.dir[1] * along], j.rise, [ie, it]);
        }
      // The stem gives way: its stop line stands back from the through road's kerb
      const back = backOf(wt, E.street.kind === 'slip' ? 0 : we);
      // (a slip road gives way where it lands, not where it leaves the road above)
      const leaving = E.street.kind === 'slip' && pe.rise > 1;
      if (!lit && !leaving && E.length > back * 2 + 4) stops.push({ line: ie, d: atStart ? back : E.length - back, way: atStart ? -1 : 1 });
    } else {
      // A crossing: a corner in each quarter
      const [na, nb] = [perp(pa.dir), perp(pb.dir)];
      if (walks)
        for (const sa of [-1, 1])
          for (const sb of [-1, 1]) {
            const kerbA: Pt = [pa.p[0] + na[0] * sa * (wa / 2), pa.p[1] + na[1] * sa * (wa / 2)];
            const kerbB: Pt = [pb.p[0] + nb[0] * sb * (wb / 2), pb.p[1] + nb[1] * sb * (wb / 2)];
            const alongA = Math.sign(pa.dir[0] * nb[0] * sb + pa.dir[1] * nb[1] * sb) || 1;
            const alongB = Math.sign(pb.dir[0] * na[0] * sa + pb.dir[1] * na[1] * sa) || 1;
            corner(kerbA, [pa.dir[0] * alongA, pa.dir[1] * alongA], kerbB, [pb.dir[0] * alongB, pb.dir[1] * alongB], j.rise, [j.a, j.b]);
          }
      // The narrower gives way, each side of the crossing; both when they're alike
      for (const [L, i, d, wo] of [
        [A, j.a, j.da, wb],
        [B, j.b, j.db, wa],
      ] as const) {
        const mine = STREET_WIDTH[L.street.kind];
        if (lit || mine > wo || closed(L)) continue;
        const back = backOf(wo, mine);
        if (d - back > 2) stops.push({ line: i, d: d - back, way: 1 });
        if (d + back < L.length - 2) stops.push({ line: i, d: d + back, way: -1 });
      }
    }
  }
  // (a footpath is walked, not driven: nothing stops on it)
  return { corners, stops: stops.filter((st) => roads.lines[st.line].street.kind !== 'path'), signals, bends };
}

/** Street lamps: how far apart along a road, by its kind (none down a lane, a path or a channel), and how high the lamp's head is */
export const LAMP_EVERY: Partial<Record<StreetKind, number>> = { motorway: 26, avenue: 20, street: 22 };
export const LAMP_H = 4.2;
/** How far from a junction's middle a lamp stands at least: clear of its corners, its stop lines and its crossings */
export const LAMP_CLEAR = 12;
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
export function lampsOf(roads: Pick<Roads, 'lines' | 'under' | 'meets' | 'land' | 'at'>): Lamp[] {
  const out: Lamp[] = [];
  roads.lines.forEach((l, i) => {
    const every = LAMP_EVERY[l.street.kind];
    if (!every) return;
    const half = spanOf(l.street.kind) / 2;
    let side = i % 2 ? 1 : -1;
    for (let d = every / 2; d < l.length; d += every) {
      side = -side;
      if (roads.meets[i].some((m) => Math.abs(m - d) < LAMP_CLEAR)) continue;
      let k = 1;
      while (k < l.pts.length - 1 && l.at[k] < d) k++;
      if (roads.under[i][k]) continue;
      const p = pointAt(l, d);
      // (across the road: the line's way turned a quarter)
      const ax = -p.dir[1] * side;
      const az = p.dir[0] * side;
      const x = p.p[0] - ax * (half - 0.25);
      const z = p.p[1] - az * (half - 0.25);
      // (never in another road: where a road meets one at a slant its pavement is cut a long way back)
      if (roads.at(x, z, 0.5).some((s) => s.line !== i && s.off <= s.half + 0.5 && Math.abs(s.rise - p.rise) < MEET_Y)) continue;
      out.push({ x, z, y: roads.land(p.p[0], p.p[1]) + p.rise + (PROFILE[l.street.kind].walk ? KERB_H : 0), ax, az, reach: half - 0.25 - STREET_WIDTH[l.street.kind] * 0.22 });
    }
  });
  return out;
}

/**
 * Crash barriers (the owner's call, 2026-11-30: "a barrier on the sky road's tight bends"): on a raised motorway
 * (the sky road, the motorway's deck) a real barrier stands along the outside of every bend tighter than `radius`,
 * from `lead` before it to `lead` after. Everywhere else a deck's edge is the low rail you can still drive off.
 */
export const GUARD = { radius: 112, lead: 16, h: 1.1, t: 0.4, out: 0.35 } as const;
/** A stretch of crash barrier: along a road's line from `from` to `to`, on its right (1) or its left (-1) */
export interface Guard {
  line: number;
  side: -1 | 1;
  from: number;
  to: number;
}
export function guardsOf(roads: Pick<Roads, 'lines'>): Guard[] {
  const out: Guard[] = [];
  roads.lines.forEach((l, n) => {
    if (l.street.kind !== 'motorway' || l.street.level !== 1 || l.street.to !== undefined) return;
    const W = 5;
    let open: Guard | null = null;
    for (let i = W; i < l.pts.length - W; i++) {
      const a = Math.atan2(l.pts[i][1] - l.pts[i - W][1], l.pts[i][0] - l.pts[i - W][0]);
      const b = Math.atan2(l.pts[i + W][1] - l.pts[i][1], l.pts[i + W][0] - l.pts[i][0]);
      const turn = Math.atan2(Math.sin(b - a), Math.cos(b - a));
      const tight = Math.abs(turn) > 1e-4 && (l.at[i + W] - l.at[i - W]) / 2 / Math.abs(turn) < GUARD.radius;
      // (a turn to the right, going along the line, has its outside on the left)
      const side = turn > 0 ? -1 : 1;
      if (tight && open && open.side === side) open.to = l.at[i];
      else {
        if (open) out.push(open);
        open = tight ? { line: n, side, from: l.at[i], to: l.at[i] } : null;
      }
    }
    if (open) out.push(open);
  });
  return out.map((g) => ({ ...g, from: Math.max(6, g.from - GUARD.lead), to: Math.min(roads.lines[g.line].length - 6, g.to + GUARD.lead) })).filter((g) => g.to - g.from > 8);
}
/**
 * What a car runs into along the crash barriers: a row of small blocks at the deck's edge (x0, z0, x1, z1, foot, top),
 * left out where another road's carriageway is (a slip road's mouth is never walled off)
 */
export function guardSolids(roads: Pick<Roads, 'lines' | 'at' | 'land'>, guards: readonly Guard[] = guardsOf(roads)): [number, number, number, number, number, number][] {
  const out: [number, number, number, number, number, number][] = [];
  for (const g of guards) {
    const l = roads.lines[g.line];
    const off = STREET_WIDTH[l.street.kind] / 2 + GUARD.out;
    for (let d = g.from; d <= g.to; d += 0.6) {
      const p = pointAt(l, d);
      const [x, z] = [p.p[0] - p.dir[1] * g.side * off, p.p[1] + p.dir[0] * g.side * off];
      if (roads.at(x, z, 0.6).some((s) => s.line !== g.line && !s.walk && Math.abs(s.rise - p.rise) < MEET_Y)) continue;
      const y = roads.land(p.p[0], p.p[1]) + p.rise;
      out.push([x - 0.32, z - 0.32, x + 0.32, z + 0.32, y - 0.4, y + GUARD.h]);
    }
  }
  return out;
}

/** The steepest a line climbs or drops, as a rise over its run (0 for a level street) */
export function steepest(line: RoadLine) {
  let s = 0;
  for (let i = 1; i < line.pts.length; i++) s = Math.max(s, Math.abs(line.rise[i] - line.rise[i - 1]) / (line.at[i] - line.at[i - 1] || 1));
  return s;
}
