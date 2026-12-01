/*
 * A map city's monorail (docs/meridian-plan.md, "The monorail"; DOM-free, tested in tests/mapmono.test.ts). The owner's
 * calls (2026-12-01): the railways become monorail lines on the same routes, a straddle beam at the railways' height
 * just over the sky roads, two trains a line of three cars each.
 *
 * - **A line** is a street of kind `rail` (its line from maproads.ts `roadLine()`, the beam's top `rise` over the land).
 *   It's two beams side by side, `MONO.gauge` apart, a train shuttling on each: out to the far end and back, stopping
 *   at every station, so the two never meet.
 * - **Pylons** stand on the line's middle, a crossbeam carrying both beams, about every `MONO.pylon.every` tiles,
 *   slid along until they're clear of every road at every level (a carriageway, a pavement, a deck).
 * - **A station** is a place of kind `station` on the line: an island platform between the beams, a canopy over both
 *   tracks, and a lift core down to the street, set where the ground is clear.
 * - **The trains** run to a timetable (`trainAt()`), a function of the clock, the same for everyone.
 *
 * The drawing is mapcity3d.ts; what a car runs into is `monoBlocks()`. Made-up names only.
 */
import type { CityMap, Pt } from './citymap';
import { nearestAlong, pointAt, type RoadLine, type Roads } from './maproads';
import type { Block } from './mapdrive';

/** All in tiles (and seconds) */
export const MONO = {
  /** Between the two beams' middles */
  gauge: 6,
  /** A beam: its top's width, its bottom's, and how deep it is under the top */
  beam: { top: 1, bottom: 0.8, d: 1.4 },
  /** A car: length, width, height from its floor, the gap between two, and how far its floor stands over the beam's top */
  car: { L: 8.2, W: 2.4, H: 2.6, gap: 0.6, floor: 0.35 },
  cars: 3,
  /** About how far apart the pylons stand, how far one may slide to find clear ground, how wide its column is */
  pylon: { every: 20, slide: 8, w: 1.8 },
  /** A station: its platform's length, the canopy's height over the floor, the lift core's size */
  station: { len: 32, canopy: 4.2, core: 3.8 },
  /** A train's top speed and its pick-up (and slowing) */
  run: { top: 15, accel: 1.6 },
  /** How long it stands at a station, and at the end of the line before it heads back */
  dwell: { station: 12, end: 9 },
  /** How far a train's middle stops short of the line's end */
  end: 16,
} as const;

/** A whole train's length */
export const TRAIN_L = MONO.cars * MONO.car.L + (MONO.cars - 1) * MONO.car.gap;
/** The island platform's half width: from the line's middle out to just short of a car's side */
export const PLATFORM_HALF = MONO.gauge / 2 - MONO.car.W / 2 - 0.12;

export interface MonoStation {
  id: string;
  name: string;
  /** Where along the line its platform's middle is */
  d: number;
  /** Its lift core: where it stands, and how far along the line */
  core: Pt;
  coreD: number;
}
export interface MonoPylon {
  at: Pt;
  d: number;
  /** The line's way there (radians, as atan2(z, x)) */
  yaw: number;
}
/** One leg of a train's timetable: standing at a stop, or running from one to the next */
interface Leg {
  t0: number;
  dur: number;
  from: number;
  to: number;
  run: boolean;
}
export interface MonoLine {
  /** Which of the roads' lines it is */
  line: number;
  id: string;
  length: number;
  stations: MonoStation[];
  pylons: MonoPylon[];
  /** Where a train stops, end to end: the two ends and every station between */
  stops: number[];
  /** A train's timetable over one cycle, out and back */
  legs: Leg[];
  cycle: number;
}
export interface Mono {
  lines: MonoLine[];
}

/** Whether a railway is long enough to be a monorail line (a short one is drawn as the stage's plain viaduct) */
export const monoable = (line: { street: { kind: string }; length: number }) => line.street.kind === 'rail' && line.length >= TRAIN_L + MONO.end * 2 + 10;

/** How long a run of `len` takes from a stand to a stand: up to speed, along, and down again */
export function runTime(len: number, top: number = MONO.run.top, a: number = MONO.run.accel) {
  return len > (top * top) / a ? len / top + top / a : 2 * Math.sqrt(len / a);
}
/** How far along a run of `len` a train is `t` seconds after it left */
export function runAt(len: number, t: number, top: number = MONO.run.top, a: number = MONO.run.accel) {
  const total = runTime(len, top, a);
  if (t <= 0) return 0;
  if (t >= total) return len;
  const v = len > (top * top) / a ? top : Math.sqrt(len * a);
  const ta = v / a;
  if (t < ta) return 0.5 * a * t * t;
  if (t > total - ta) return len - 0.5 * a * (total - t) ** 2;
  return 0.5 * a * ta * ta + v * (t - ta);
}

/** The beam's top under a line at `d` along it, on the right (1) or the left (-1) beam: where, how high, which way */
export function beamAt(roads: Pick<Roads, 'land'>, line: RoadLine, d: number, side: -1 | 1) {
  const p = pointAt(line, Math.min(line.length, Math.max(0, d)));
  const o = (side * MONO.gauge) / 2;
  const x = p.p[0] - p.dir[1] * o;
  const z = p.p[1] + p.dir[0] * o;
  return { x, z, y: roads.land(p.p[0], p.p[1]) + p.rise, dir: p.dir };
}

/** Whether a footprint `r` round a point is clear of every road at every level, and dry */
const clearAt = (roads: Pick<Roads, 'at' | 'wet'>, x: number, z: number, r: number) => roads.at(x, z, r).length === 0 && !roads.wet(x, z);

/** A map's monorail, worked out once */
export function monoOf(map: Pick<CityMap, 'places'>, roads: Pick<Roads, 'lines' | 'at' | 'wet' | 'land'>): Mono {
  const lines: MonoLine[] = [];
  roads.lines.forEach((l, n) => {
    if (!monoable(l)) return;
    const lo = MONO.end;
    const hi = l.length - MONO.end;
    // Its stations: the places on it, each with a lift core where the ground below the platform is clear
    const stations: MonoStation[] = [];
    for (const p of map.places) {
      if (p.kind !== 'station') continue;
      const near = nearestAlong(l, p.at[0], p.at[1]);
      if (near.off > 3) continue;
      const d = Math.min(hi, Math.max(lo, near.d));
      let core: Pt | null = null;
      let coreD = d;
      for (let k = 0; k <= MONO.station.len / 2 - 3 && !core; k += 1)
        for (const s of k ? [k, -k] : [0]) {
          const q = pointAt(l, d + s);
          if (clearAt(roads, q.p[0], q.p[1], MONO.station.core / 2 + 0.8)) {
            core = q.p;
            coreD = d + s;
            break;
          }
        }
      stations.push({ id: p.id, name: p.name, d, core: core ?? pointAt(l, d).p, coreD });
    }
    stations.sort((a, b) => a.d - b.d);
    // The pylons: about every `every`, each slid along to clear ground (none where a station's core stands)
    const pylons: MonoPylon[] = [];
    for (let target = 3; target < l.length - 2; ) {
      let placed = false;
      for (let k = 0; k <= MONO.pylon.slide && !placed; k++)
        for (const s of k ? [k, -k] : [0]) {
          const d = target + s;
          if (d < 2 || d > l.length - 2) continue;
          const q = pointAt(l, d);
          if (stations.some((st) => Math.abs(st.coreD - d) < MONO.station.core)) continue;
          if (!clearAt(roads, q.p[0], q.p[1], MONO.pylon.w / 2 + 0.5)) continue;
          pylons.push({ at: q.p, d, yaw: Math.atan2(q.dir[1], q.dir[0]) });
          target = d + MONO.pylon.every;
          placed = true;
          break;
        }
      if (!placed) target += MONO.pylon.slide + 1;
    }
    // The timetable: out through every stop to the far end, and back
    const stops = [lo, ...stations.map((s) => s.d).filter((d) => d > lo + 1 && d < hi - 1), hi];
    const legs: Leg[] = [];
    let t = 0;
    // (out to the far end, then back as far as the stop after the first: the run home closes the cycle)
    const way = [...stops, ...stops.slice(1, -1).reverse()];
    for (let i = 0; i < way.length; i++) {
      const end = i === 0 || i === stops.length - 1;
      const dwell = end ? MONO.dwell.end : MONO.dwell.station;
      legs.push({ t0: t, dur: dwell, from: way[i], to: way[i], run: false });
      t += dwell;
      if (i < way.length - 1) {
        const dur = runTime(Math.abs(way[i + 1] - way[i]));
        legs.push({ t0: t, dur, from: way[i], to: way[i + 1], run: true });
        t += dur;
      }
    }
    // (and the run home from the last stop back to the first)
    const back = runTime(Math.abs(way[way.length - 1] - way[0]));
    if (way.length > 1 && way[way.length - 1] !== way[0]) {
      legs.push({ t0: t, dur: back, from: way[way.length - 1], to: way[0], run: true });
      t += back;
    }
    lines.push({ line: n, id: l.street.id, length: l.length, stations, pylons, stops, legs, cycle: t });
  });
  return { lines };
}

/** A map's monorail, worked out once for its roads (the stage's drawing and its driving share it) */
const kept = new WeakMap<object, Mono>();
export function monoFor(map: Pick<CityMap, 'places'>, roads: Pick<Roads, 'lines' | 'at' | 'wet' | 'land'>): Mono {
  let mono = kept.get(roads);
  if (!mono) kept.set(roads, (mono = monoOf(map, roads)));
  return mono;
}

/** Where train `k` of a line is at time `t` (seconds on the shared clock): its middle along the line, the way it faces, and whether it's moving */
export function trainAt(ml: MonoLine, k: number, t: number): { d: number; dir: 1 | -1; moving: boolean } {
  // (the second train runs half a cycle behind the first: when one is out at the far end the other's at home)
  const tau = (((t + (k * ml.cycle) / 2) % ml.cycle) + ml.cycle) % ml.cycle;
  let last: { d: number; dir: 1 | -1; moving: boolean } = { d: ml.stops[0], dir: 1, moving: false };
  let dir: 1 | -1 = 1;
  for (const leg of ml.legs) {
    if (leg.run) dir = leg.to >= leg.from ? 1 : -1;
    if (tau < leg.t0) break;
    if (tau < leg.t0 + leg.dur) {
      if (!leg.run) return { d: leg.from, dir, moving: false };
      const s = runAt(Math.abs(leg.to - leg.from), tau - leg.t0);
      return { d: leg.from + s * dir, dir, moving: true };
    }
    last = { d: leg.to, dir, moving: false };
  }
  return last;
}

/** Train `k`'s beam: the first on the right, the second on the left */
export const trainSide = (k: number): -1 | 1 => (k % 2 ? -1 : 1);

/** Each car of a train: where its middle is along the line (the leading car first) */
export function carsAlong(train: { d: number; dir: 1 | -1 }): number[] {
  const step = MONO.car.L + MONO.car.gap;
  return Array.from({ length: MONO.cars }, (_, i) => train.d + train.dir * ((MONO.cars - 1) / 2 - i) * step);
}

/**
 * What a car on the ground runs into: each pylon's column and each station's lift core (oriented boxes, mapdrive.ts
 * `Block`). The beams are far over everything a car drives on.
 */
export function monoBlocks(mono: Mono, roads: Pick<Roads, 'lines' | 'ground' | 'land'>): Block[] {
  const out: Block[] = [];
  for (const ml of mono.lines) {
    const l = roads.lines[ml.line];
    const top = (at: Pt, d: number) => roads.land(at[0], at[1]) + pointAt(l, d).rise - MONO.beam.d;
    for (const p of ml.pylons) {
      const h = MONO.pylon.w / 2;
      out.push({ x: p.at[0], z: p.at[1], hw: h, hd: h, c: Math.cos(p.yaw), s: Math.sin(p.yaw), foot: roads.ground(p.at[0], p.at[1]) - 1, top: top(p.at, p.d) });
    }
    for (const st of ml.stations) {
      const q = pointAt(l, st.coreD);
      const yaw = Math.atan2(q.dir[1], q.dir[0]);
      const h = MONO.station.core / 2;
      out.push({ x: st.core[0], z: st.core[1], hw: h, hd: h, c: Math.cos(yaw), s: Math.sin(yaw), foot: roads.ground(st.core[0], st.core[1]) - 1, top: top(st.core, st.coreD) });
    }
  }
  return out;
}
