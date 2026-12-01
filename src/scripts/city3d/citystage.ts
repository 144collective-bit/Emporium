/*
 * The stage (docs/cities-plan.md, Phase 1): a city that's a map file (citymap.ts) drawn in 3D, in the city's own
 * look (kit.ts's toon materials and batches, post.ts's ink outlines and bloom, palette.ts's colours). Its own chunk,
 * fetched only when the address asks for another city (`?city=`, cities.ts): it reads nothing of Sector 7's.
 *
 * Phase 1 draws the map as a plan in 3D (the ground with its tile grid, the edge wall, water, streets as ribbons,
 * zones as tinted land, places and the spawn as markers) with a camera to look round. It's drawn only when something
 * changes (no render loop of its own), so it stands still under reduced motion as it is.
 */
import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { Batch, fx, liveTex, neon, setGroundLift, toon, updateLights } from './kit';
import { createPost } from './post';
import { COVER, STONE, KERB, ROAD } from './palette';
import { DECK_Y, STREET_WIDTH, census, districtAt, groundAt, groundOf, halfOf, isBlank, shoreOf, type CityMap, type DistrictKind, type MapPlace, type Pt, type ZoneUse } from './citymap';
import type { StageDrive } from './stagedrive';
import { LANDMARKS } from './maplandmarks';
import { monoable } from './mapmono';
import { BARRIER_H, CORNER_R, DECK, KERB_H, LAMP_H, RAIL_OVER, PROFILE, TUNNEL_H, FLARE, GUARD, dashesOf, guardsOf, halfAt, isLoop, junctionKit, lampsOf, laneLines, nearestAlong, pointAt, roadsOf, spanOf, type Lamp, type RoadLine, type Roads } from './maproads';

/** One square of the ground's grid, in tiles, and the bolder line every so many squares */
export const GRID = { cell: 10, bold: 5 } as const;
/** The wall round the level: how high and how thick */
const EDGE = { h: 7, t: 3 } as const;
/** How far the ground runs on past the wall, into the haze */
const APRON = 600;
/** The sky and its light, by day and in a city locked to night: the haze the far ground fades into, the sky's and the ground's glow, the sun or the moon */
const SKIES = {
  cycle: { sky: '#8fc7e8', high: '#5aa6e0', up: '#dff1ff', down: '#3a4a40', glow: 1.5, sun: '#fff3da', shine: 1.3, haze: 0 },
  // (the owner's pictures, 2026-11-28: a cold teal haze that swallows the distance, the sky a dark strip overhead)
  night: { sky: '#0f3440', high: '#041018', up: '#9fc9d2', down: '#2c3038', glow: 1.7, sun: '#b4d8e4', shine: 1.0, haze: 0.0036 },
} as const;
/** The glow's settings (the owner's call: Sector 7's rule holds, with a setting to turn it up or down by hand): the bloom's strength at each */
export const GLOWS = { Low: 0.35, Normal: 0.8, High: 1.5 } as const;
export type Glow = keyof typeof GLOWS;
/** Where the stage keeps its settings (in the game's backup: backup.ts `BACKUP_KEYS`) */
export const STAGE_KEY = 'degen-city-stage-v1';
/** A district's land by its character, from the ground palette */
const DISTRICT_COVER: Record<DistrictKind, string> = { port: COVER.concrete, towers: COVER.gravel, oldtown: COVER.bare, industry: COVER.gravel, wasteland: COVER.dirt, arrivals: COVER.dryGrass };
const WATER = '#2f7fb0';
/** A zone's land by its use, from the ground palette */
const ZONE_COVER: Record<ZoneUse, string> = { homes: COVER.garden, shops: COVER.concrete, towers: COVER.paving, works: COVER.gravel, park: COVER.lawn, plaza: COVER.paving };
/** Heights over the ground, each layer clear of the next (nothing flush) */
const LIFT = { zone: 0.1, water: 0.18, street: 0.28, pad: 0.36, mark: 0.46 } as const;

export interface Stage {
  stop(): void;
  start(): void;
  /** The camera back where it started */
  home(): void;
  /** Takes the stage down (the map creator rebuilds it on a changed map) */
  dispose(): void;
  readonly map: CityMap;
  /** What the last frame cost (the review shots and `?fps` read it) */
  info(): { calls: number; triangles: number };
}

/** The ground's texture: one bold square of the grid (GRID.bold cells a side), repeating over the level */
function gridTex(renderer: THREE.WebGLRenderer) {
  const tex = liveTex(256, 256, (ctx, w, h) => {
    // (white, the lines a little darker: the ground's own colour is carried by its points, the land's or a district's)
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    const step = w / GRID.bold;
    ctx.strokeStyle = '#e2e2e2';
    ctx.lineWidth = 1.5;
    for (let i = 1; i < GRID.bold; i++) {
      ctx.beginPath();
      ctx.moveTo(i * step, 0);
      ctx.lineTo(i * step, h);
      ctx.moveTo(0, i * step);
      ctx.lineTo(w, i * step);
      ctx.stroke();
    }
    ctx.strokeStyle = '#cdcdcd';
    ctx.lineWidth = 4;
    ctx.strokeRect(0, 0, w, h);
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  tex.needsUpdate = true;
  return tex;
}

/** A flat outline as geometry lying on the ground at height `y` (the map's z is the world's z) */
function polyGeo(poly: readonly Pt[], y: number) {
  const shape = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)));
  const g = new THREE.ShapeGeometry(shape);
  g.rotateX(-Math.PI / 2);
  g.translate(0, y, 0);
  return g;
}

/** The heights a map's streets are drawn at: the land as it lies (streets bridge a channel), and the ground as cut */
interface Heights {
  land(x: number, z: number): number;
  ground(x: number, z: number): number;
  /** How deep a channel's cut is at a point (0 off one) */
  cut(x: number, z: number): number;
}

/** A road's line as the stage draws it: each point, the way across the road there (a unit vector), and its height */
interface Laid {
  pts: Pt[];
  across: Pt[];
  y: number[];
  /** How much wider than its kind the road is at each point, on its right and on its left (a slip road's mouth) */
  grow: [number, number][];
}
/** An offset across a laid line, pushed out by the line's widening at point i (the middle stays the middle) */
const outBy = (l: Laid, i: number, off: number) => (Math.abs(off) < 0.3 ? off : off + Math.sign(off) * l.grow[i][off > 0 ? 0 : 1]);
function lay(pts: readonly Pt[], yAt: (i: number) => number, growAt: (i: number) => [number, number] = () => [0, 0]): Laid {
  const across = pts.map((_, i) => {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [-(b[1] - a[1]) / len, (b[0] - a[0]) / len] as Pt;
  });
  return { pts: pts.map((p) => [p[0], p[1]] as Pt), across, y: pts.map((_, i) => yAt(i)), grow: pts.map((_, i) => growAt(i)) };
}

/**
 * A flat band along a laid line between two offsets across it (`from` to `to`, in tiles from the centre line), `dy`
 * over the line's own height, facing up. `only(i)` leaves out the pieces it says no to (piece i runs from point i - 1
 * to i).
 */
function band(l: Laid, from: number, to: number, dy: number, only?: (i: number) => boolean, down = false) {
  if (down) [from, to] = [to, from];
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i < l.pts.length; i++) {
    const [x, z] = l.pts[i];
    const [ax, az] = l.across[i];
    // (the higher offset first: the face then looks up)
    const [f, t] = [outBy(l, i, from), outBy(l, i, to)];
    pos.push(x + ax * t, l.y[i] + dy, z + az * t, x + ax * f, l.y[i] + dy, z + az * f);
    if (i && (!only || only(i))) idx.push(2 * i - 2, 2 * i, 2 * i - 1, 2 * i - 1, 2 * i, 2 * i + 1);
  }
  if (!idx.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A low wall along a laid line at an offset across it, `h` high and `t` thick, where `only` says (a barrier, a parapet) */
function wall(b: Batch, l: Laid, off: number, h: number, t: number, mat: THREE.Material, only: (i: number) => boolean) {
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i < l.pts.length; i++) {
    const [x, z] = l.pts[i];
    const [ax, az] = l.across[i];
    const at = outBy(l, i, off);
    for (const [o, dy] of [[at - t / 2, 0], [at - t / 2, h], [at + t / 2, h], [at + t / 2, 0]] as const) pos.push(x + ax * o, l.y[i] + dy, z + az * o);
    if (!i || !only(i)) continue;
    const p = 4 * (i - 1);
    const q = 4 * i;
    // The inner face, the top and the outer face of this piece (wound to face out from the wall)
    for (const [u, v] of [[1, 0], [2, 1], [3, 2]] as const) idx.push(p + u, q + u, p + v, p + v, q + u, q + v);
  }
  if (!idx.length) return;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  b.add(g, mat);
}

/** A part of a laid line, from `a` to `b` tiles along it (its own points between, and one made at each end) */
function part(line: RoadLine, laid: Laid, a: number, b: number): Laid {
  const cutAt = (d: number) => {
    let i = 1;
    while (i < line.pts.length - 1 && line.at[i] < d) i++;
    const t = Math.min(1, Math.max(0, (d - line.at[i - 1]) / (line.at[i] - line.at[i - 1] || 1)));
    const mix = (u: number, v: number) => u + (v - u) * t;
    return { p: [mix(laid.pts[i - 1][0], laid.pts[i][0]), mix(laid.pts[i - 1][1], laid.pts[i][1])] as Pt, n: laid.across[i], y: mix(laid.y[i - 1], laid.y[i]), g: [mix(laid.grow[i - 1][0], laid.grow[i][0]), mix(laid.grow[i - 1][1], laid.grow[i][1])] as [number, number] };
  };
  const out: Laid = { pts: [], across: [], y: [], grow: [] };
  const push = (c: { p: Pt; n: Pt; y: number; g: [number, number] }) => (out.pts.push(c.p), out.across.push(c.n), out.y.push(c.y), out.grow.push(c.g));
  push(cutAt(a));
  for (let i = 0; i < line.pts.length; i++) if (line.at[i] > a + 0.01 && line.at[i] < b - 0.01) push({ p: laid.pts[i], n: laid.across[i], y: laid.y[i], g: laid.grow[i] });
  push(cutAt(b));
  return out;
}

/** How near a junction a road's line is drawn in short pieces (so its pavement is cut close to the other road's kerb), and how short */
const FINE = { near: 12, step: 0.7 } as const;

/** A road's line with more points near its junctions; `src[i]` is the piece of the line's own that piece i is part of */
function refine(line: RoadLine, meets: readonly number[], near: number = FINE.near): RoadLine & { src: number[] } {
  const out = { street: line.street, pts: [line.pts[0]], at: [0], rise: [line.rise[0]], length: line.length, src: [0] };
  for (let k = 1; k < line.pts.length; k++) {
    const [d0, d1] = [line.at[k - 1], line.at[k]];
    const close = meets.some((m) => m > d0 - near && m < d1 + near);
    const n = close ? Math.max(1, Math.ceil((d1 - d0) / FINE.step)) : 1;
    for (let q = 1; q <= n; q++) {
      const t = q / n;
      out.pts.push([line.pts[k - 1][0] + (line.pts[k][0] - line.pts[k - 1][0]) * t, line.pts[k - 1][1] + (line.pts[k][1] - line.pts[k - 1][1]) * t]);
      out.at.push(d0 + (d1 - d0) * t);
      out.rise.push(line.rise[k - 1] + (line.rise[k] - line.rise[k - 1]) * t);
      out.src.push(k);
    }
  }
  return out;
}

/** A flat four-cornered mark on a road: centred at p, `la` each way along `a` and `lb` each way along `b` (unit vectors), at height y, facing up */
function mark(p: Pt, a: Pt, la: number, bb: Pt, lb: number, y: number) {
  const g = new THREE.BufferGeometry();
  const c = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].flatMap(([u, v]) => [p[0] + a[0] * la * u + bb[0] * lb * v, y, p[1] + a[1] * la * u + bb[1] * lb * v]);
  g.setAttribute('position', new THREE.Float32BufferAttribute(c, 3));
  // (wound to face up whichever way a and b turn)
  g.setIndex(a[0] * bb[1] - a[1] * bb[0] > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]);
  g.computeVertexNormals();
  return g;
}

/**
 * A map's roads (docs/meridian-plan.md, Phase 2 and R2), each at its own heights (their batch isn't lifted): the
 * carriageway; pavements a kerb up on each side, cut back where another road passes; the lanes painted by the
 * road's kind (maproads.ts `laneLines()`), stopping at the junctions; at each junction the kerbs' rounded corners,
 * stop lines and crossings (`junctionKit()`); a roundabout's island; and where a road is in the air (a deck, a ramp,
 * a bridge over a channel or water) its slab's edge, low rails and piers down to the ground as cut. A channel is its
 * concrete floor in its cut. A road under the ground is a tube: floor, walls, roof, a lit strip.
 */
function drawRoads(b: Batch, map: CityMap, roads: Roads, h: Heights) {
  const asphalt = toon(ROAD.asphalt);
  const walkway = toon(KERB.grit);
  const edge = toon(KERB.grit);
  const tube = toon('#2a2c3c');
  const paint = toon(ROAD.line);
  const yellow = toon(ROAD.yellow);
  const zebra = toon(ROAD.zebra);
  // The kerb: a course of lighter stone along every pavement's edge, its face down to the road
  const kerbstone = toon(STONE.kerb);
  const STONE_W = 0.24;
  const STONE_UP = KERB_H + 0.014;
  for (const p of roads.piers) b.box(p.x - DECK.pier / 2, p.foot, p.z - DECK.pier / 2, DECK.pier, p.top - p.foot, DECK.pier, edge);
  const yAt = (p: Pt, rise: number) => h.land(p[0], p[1]) + rise + LIFT.street;

  // What each junction is made of (maproads.ts): worked out first, as a pavement ends exactly where its corner's
  // round begins
  const kit = junctionKit(roads);
  /** Each road's corners: where the round meets its kerb (`t`), the way along its kerb from there (`u`), the way across its pavement (`out`) */
  const ends: { c: Pt; t: Pt; u: Pt; out: Pt; len: number }[][] = roads.lines.map(() => []);
  for (const c of kit.corners)
    c.lines.forEach((n, k) => {
      const t = k ? c.tb : c.ta;
      const len = Math.hypot(t[0] - c.c[0], t[1] - c.c[1]) || 1;
      const u: Pt = [(t[0] - c.c[0]) / len, (t[1] - c.c[1]) / len];
      const oc: Pt = [c.o[0] - c.c[0], c.o[1] - c.c[1]];
      const dot = oc[0] * u[0] + oc[1] * u[1];
      const ol = Math.hypot(oc[0] - u[0] * dot, oc[1] - u[1] * dot) || 1;
      ends[n].push({ c: c.c, t, u, out: [(oc[0] - u[0] * dot) / ol, (oc[1] - u[1] * dot) / ol], len });
    });

  /**
   * Lays a flat piece on a road: each of its points takes the height of the road's own line beside it (and `dy`
   * over that), so on a street that climbs a hill a corner's pavement or a painted line climbs with it and never
   * sinks under the road
   */
  const onRoad = (g: THREE.BufferGeometry, n: number | readonly number[], dy: number) => {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      // (at a corner, the higher of the two roads there: each is laid level across at its own middle's height, and
      // the lower one's would leave the piece under the other's edge)
      let y = -Infinity;
      for (const k of typeof n === 'number' ? [n] : n) {
        const l = roads.lines[k];
        const q = pointAt(l, nearestAlong(l, p.getX(i), p.getZ(i)).d);
        y = Math.max(y, yAt(q.p, q.rise));
      }
      p.setY(i, y + dy);
    }
    g.computeVertexNormals();
    return g;
  };
  const guards = guardsOf(roads);
  /** The roads a slip road joins, and the slip roads themselves */
  const slipped = roads.lines.map((l) => l.street.kind === 'slip');
  for (const j of roads.junctions) {
    const [sa, sb] = [roads.lines[j.a].street.kind === 'slip', roads.lines[j.b].street.kind === 'slip'];
    if (sa !== sb) slipped[sa ? j.b : j.a] = true;
  }
  roads.lines.forEach((own, n) => {
    const { kind } = own.street;
    // (a monorail line is the city's chunk's to draw: mapcity3d.ts)
    if (monoable(own)) return;
    const w = STREET_WIDTH[kind];
    const span = spanOf(kind);
    const prof = PROFILE[kind];
    // (a slip road's mouth runs a long way from its junction, and at a slant it's beside the road it joins for
    // longer still: both roads are drawn finely, and cut, that far out)
    const reach = slipped[n] ? FLARE.run + 34 : FINE.near + 4;
    const line = refine(own, roads.meets[n], slipped[n] ? FLARE.run + 30 : FINE.near);
    const laid = lay(line.pts, (i) => yAt(line.pts[i], line.rise[i]), (i) => [halfAt(own, line.at[i], 1) - w / 2, halfAt(own, line.at[i], -1) - w / 2]);
    if (kind === 'channel') {
      // (a little under its level: a way in comes down onto the floor, and two faces in one plane flicker)
      const floor = band(laid, -w / 2, w / 2, -0.03);
      if (floor) b.add(floor, walkway);
      return;
    }
    const under = (i: number) => roads.under[n][line.src[i]];
    const air = (i: number) => roads.air[n][line.src[i]];
    const loop = isLoop(own);
    // (a footpath a hair under the roads: where it crosses one, two faces in one plane flicker)
    const road = band(laid, -span / 2, span / 2, kind === 'path' ? -0.02 : 0);
    if (road) b.add(road, kind === 'path' ? toon(COVER.cartPath) : kind === 'rail' ? edge : asphalt);
    // Open where another road's carriageway passes at this height (a road that only ends there, or carries on from
    // this one's own end, doesn't open it): a pavement is cut back there, and a deck's barrier left out
    const openAt = (off: number, paved = false) => (i: number) => {
      const d = (line.at[i] + line.at[i - 1]) / 2;
      if (!roads.meets[n].some((m) => Math.abs(m - d) < reach)) return true;
      // (where the road is wider there, a slip road's mouth, the point is out at its real edge)
      const at = (outBy(laid, i, off) + outBy(laid, i - 1, off)) / 2;
      const x = (line.pts[i][0] + line.pts[i - 1][0]) / 2 + laid.across[i][0] * at;
      const z = (line.pts[i][1] + line.pts[i - 1][1]) / 2 + laid.across[i][1] * at;
      const rise = (line.rise[i] + line.rise[i - 1]) / 2;
      if (paved) {
        // By a rounded corner the pavement ends just past where the round meets the kerb (the corner's own piece
        // covers the join): the nearest corner on this side of the road says
        let near: (typeof ends)[number][number] | null = null;
        let best = Infinity;
        for (const e of ends[n]) {
          const across = (x - e.c[0]) * e.out[0] + (z - e.c[1]) * e.out[1];
          const along = (x - e.c[0]) * e.u[0] + (z - e.c[1]) * e.u[1];
          if (across < -0.3 || across > prof.walk + 0.5 || Math.abs(along) > e.len + 5) continue;
          const far = Math.hypot(x - e.t[0], z - e.t[1]);
          if (far < best) [near, best] = [e, far];
        }
        if (near) return (x - near.t[0]) * near.u[0] + (z - near.t[1]) * near.u[1] >= FINE.step / 2;
      }
      return !roads.at(x, z, CORNER_R).some((s) => {
        // (a slip road's mouth has no kerb to round: the cut is at its edge)
        let reach = s.half + CORNER_R * 0.92;
        if (s.kind === 'slip') {
          // (across a pavement's width the mouth is taken at its widest, where it meets the kerb: the pavement
          // ends square to its road there, not in steps down the mouth's curved edge)
          const o = roads.lines[s.line];
          const m = o.mouth;
          reach = (m && s.along > m.to - 3 ? halfAt(o, m.to, s.side) : m && s.along < m.from + 3 ? halfAt(o, m.from, s.side) : s.half) + 0.25;
        }
        if (s.line === n || s.kind === 'channel' || Math.abs(s.rise - rise) > 1.2 || s.off > reach) return false;
        const o = roads.lines[s.line];
        return isLoop(o) || (s.along > 0.4 && s.along < o.length - 0.4);
      });
    };
    if (prof.walk) {
      // A loop's middle (a roundabout's island side): no pavement there
      const mid: Pt = [own.pts.reduce((a, p) => a + p[0], 0) / own.pts.length, own.pts.reduce((a, p) => a + p[1], 0) / own.pts.length];
      for (const side of [-1, 1]) {
        const out = side * (w / 2 + prof.walk / 2);
        const inner = loop && Math.hypot(line.pts[0][0] + laid.across[0][0] * out - mid[0], line.pts[0][1] + laid.across[0][1] * out - mid[1]) < Math.hypot(line.pts[0][0] - mid[0], line.pts[0][1] - mid[1]);
        if (inner) continue;
        // The pavement is laid in two strips, the kerb's and the back's, each cut on its own, so the cut follows a
        // roundabout's curve or a road that meets at a slant
        for (const [from, to] of [
          [w / 2, w / 2 + prof.walk / 2],
          [w / 2 + prof.walk / 2, span / 2],
        ]) {
          const walk = band(laid, Math.min(side * from, side * to), Math.max(side * from, side * to), KERB_H, openAt((side * (from + to)) / 2, true));
          if (walk) b.add(walk, walkway);
        }
        wall(b, laid, side * (w / 2 + STONE_W / 2), STONE_UP, STONE_W, kerbstone, openAt(side * (w / 2 + prof.walk / 4), true));
      }
    }
    const slab = band(laid, -span / 2 - 0.25, span / 2 + 0.25, -DECK.slab, air);
    if (slab) b.add(slab, edge);
    for (const side of [-1, 1]) {
      // (no barrier across a slip road's mouth, or across the deck a slip road leaves)
      const clear = openAt(side * (span / 2 + 0.1));
      // (nor on a way down into a channel: below the ground there's a bank beside it, not a drop)
      // (and a slip road's own begins clear of its mouths: it doesn't meet the joined road's rail in a tick)
      const past = (i: number) => !own.mouth || (line.at[i - 1] > own.mouth.from + 2.5 && line.at[i] < own.mouth.to - 2.5);
      wall(b, laid, side * (span / 2 + 0.1), BARRIER_H + (prof.walk ? KERB_H : 0), 0.3, edge, (i) => air(i) && clear(i) && past(i) && line.rise[i] > -0.3);
    }
    // A crash barrier along the outside of a tight bend on a deck (maproads.ts `guardsOf()`): tall, solid to a car,
    // a thin lit line along its top
    for (const g of guards) {
      if (g.line !== n) continue;
      const off = g.side * (w / 2 + GUARD.out);
      const stands = (i: number) => {
        const d = (line.at[i] + line.at[i - 1]) / 2;
        return d >= g.from && d <= g.to && openAt(off)(i);
      };
      wall(b, laid, off, GUARD.h, GUARD.t, edge, stands);
      const lit = band(laid, off - 0.06, off + 0.06, GUARD.h + 0.012, stands);
      if (lit) b.add(lit, neon('#ffb347', 1, 1.1));
    }
    const roof = band(laid, -span / 2 - 0.3, span / 2 + 0.3, TUNNEL_H, under, true);
    if (roof) {
      b.add(roof, tube);
      for (const side of [-1, 1]) wall(b, laid, side * (span / 2 + 0.3), TUNNEL_H, 0.3, tube, under);
      const strip = band(laid, -0.2, 0.2, TUNNEL_H - 0.04, under, true);
      if (strip) b.add(strip, neon('#ffc531'));
    }
    // The lanes, between the junctions: the line that parts the two ways (lit down a motorway, yellow down an
    // avenue), dashes between lanes, a motorway's edge lines. Round a roundabout, one way: dashes only
    const lanes = loop ? [{ off: 0, solid: false, centre: false }] : laneLines(kind);
    for (const run of roads.marks[n]) {
      const seg = lanes.some((l) => l.solid) ? part(line, laid, run[0], run[1]) : null;
      for (const l of lanes) {
        if (l.solid && seg) {
          const half = l.centre ? 0.13 : 0.09;
          // (an edge line is never painted across another road: a slip road's across the lanes of the road it
          // joins, a motorway's across a slip road's mouth)
          const clear = l.centre
            ? undefined
            : (i: number) => {
                const at = (outBy(seg, i, l.off) + outBy(seg, i - 1, l.off)) / 2;
                const x = (seg.pts[i][0] + seg.pts[i - 1][0]) / 2 + seg.across[i][0] * at;
                const z = (seg.pts[i][1] + seg.pts[i - 1][1]) / 2 + seg.across[i][1] * at;
                const y = (seg.y[i] + seg.y[i - 1]) / 2 - LIFT.street;
                return !roads.at(x, z, 0.3).some((o) => o.line !== n && !o.walk && o.kind !== 'channel' && Math.abs(o.y - y) < 1.2);
              };
          const g = band(seg, l.off - half, l.off + half, 0.045, clear);
          if (g) b.add(g, l.centre ? (kind === 'motorway' ? neon(own.street.level === 1 ? '#3fe0ff' : '#ffb347') : yellow) : paint);
        } else if (!l.solid)
          for (const [a, c] of dashesOf(run)) {
            const g = band(part(line, laid, a, c), l.off - 0.08, l.off + 0.08, 0.04);
            if (g) b.add(g, paint);
          }
      }
    }
  });

  // The kerbs' rounded corners, each with a short piece of pavement back along each road to where the pavement's
  // own strips begin; and where a road gives way its stop line and crossing
  for (const c of kit.corners) {
    const y = yAt(c.c, c.rise) + KERB_H;
    c.lines.forEach((n, k) => {
      const walk = PROFILE[roads.lines[n].street.kind].walk;
      const e = ends[n].find((q) => q.t === (k ? c.tb : c.ta));
      if (!walk || !e) return;
      const reach = FINE.step * 1.6;
      b.add(onRoad(mark([e.t[0] + e.u[0] * (reach / 2) + e.out[0] * (walk / 2), e.t[1] + e.u[1] * (reach / 2) + e.out[1] * (walk / 2)], e.u, reach / 2, e.out, walk / 2, y), c.lines, KERB_H), walkway);
      b.add(onRoad(mark([e.t[0] + e.u[0] * (reach / 2) + e.out[0] * (STONE_W / 2), e.t[1] + e.u[1] * (reach / 2) + e.out[1] * (STONE_W / 2)], e.u, reach / 2, e.out, STONE_W / 2, y), c.lines, STONE_UP), kerbstone);
    });
    const a0 = Math.atan2(c.ta[1] - c.o[1], c.ta[0] - c.o[0]);
    let sweep = Math.atan2(c.tb[1] - c.o[1], c.tb[0] - c.o[0]) - a0;
    sweep = Math.atan2(Math.sin(sweep), Math.cos(sweep));
    // The round itself: from where the two pavements' backs meet out to the kerb's curve, so it's as deep as the
    // pavements are and no deeper (a fan about the round's own middle stood out behind them as a block)
    const [ea, eb] = [ends[c.lines[0]].find((q) => q.t === c.ta), ends[c.lines[1]].find((q) => q.t === c.tb)];
    const [wa, wb] = [PROFILE[roads.lines[c.lines[0]].street.kind].walk, PROFILE[roads.lines[c.lines[1]].street.kind].walk];
    let hub: Pt = c.o;
    const rim: Pt[] = [];
    const det = ea && eb ? ea.out[0] * eb.out[1] - ea.out[1] * eb.out[0] : 0;
    const deep = !!ea && !!eb && Math.abs(det) > 0.2 && wa > 0 && wb > 0;
    if (deep) {
      // (the point `wa` in from one kerb and `wb` in from the other)
      hub = [c.c[0] + (wa * eb!.out[1] - wb * ea!.out[1]) / det, c.c[1] + (wb * ea!.out[0] - wa * eb!.out[0]) / det];
      rim.push([c.ta[0] + ea!.out[0] * wa, c.ta[1] + ea!.out[1] * wa]);
    }
    const N = 6;
    for (let i = 0; i <= N; i++) {
      const a = a0 + (sweep * i) / N;
      rim.push([c.o[0] + Math.cos(a) * c.r, c.o[1] + Math.sin(a) * c.r]);
    }
    if (deep) rim.push([c.tb[0] + eb!.out[0] * wb, c.tb[1] + eb!.out[1] * wb]);
    const pos = [hub[0], y, hub[1]];
    const idx: number[] = [];
    rim.forEach((p, i) => {
      pos.push(p[0], y, p[1]);
      // (wound to face up whichever way the round turns)
      if (i) idx.push(0, ...(sweep > 0 ? [i + 1, i] : [i, i + 1]));
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    b.add(onRoad(g, c.lines, KERB_H), walkway);
    // The kerb round the corner: a band of stone just inside the round, and its face down to the road
    const ring: number[] = [];
    const face: number[] = [];
    const quads: number[] = [];
    for (let i = 0; i <= N * 2; i++) {
      const a = a0 + (sweep * i) / (N * 2);
      const [cx, cz] = [Math.cos(a), Math.sin(a)];
      ring.push(c.o[0] + cx * (c.r - STONE_W), y, c.o[1] + cz * (c.r - STONE_W), c.o[0] + cx * c.r, y, c.o[1] + cz * c.r);
      face.push(c.o[0] + cx * c.r, y, c.o[1] + cz * c.r, c.o[0] + cx * c.r, y, c.o[1] + cz * c.r);
      if (i) quads.push(...(sweep > 0 ? [2 * i - 2, 2 * i, 2 * i - 1, 2 * i - 1, 2 * i, 2 * i + 1] : [2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i]));
    }
    const top = new THREE.BufferGeometry();
    top.setAttribute('position', new THREE.Float32BufferAttribute(ring, 3));
    top.setIndex(quads);
    b.add(onRoad(top, c.lines, STONE_UP), kerbstone);
    // (the face: the round's own line, at the kerb's top and down at the road)
    const down = new THREE.BufferGeometry();
    down.setAttribute('position', new THREE.Float32BufferAttribute(face, 3));
    down.setIndex([...quads, ...quads.map((_, k) => quads[k - (k % 3) + [0, 2, 1][k % 3]])]);
    onRoad(down, c.lines, STONE_UP);
    const dp = down.attributes.position;
    for (let i = 1; i < dp.count; i += 2) dp.setY(i, dp.getY(i) - STONE_UP);
    down.computeVertexNormals();
    b.add(down, kerbstone);
  }
  // The outside of a bend where two roads meet end to end: a fan of road, and of pavement round it
  for (const bend of kit.bends) {
    const y = yAt(bend.at, bend.rise);
    const a0 = Math.atan2(bend.from[1], bend.from[0]);
    let sweep = Math.atan2(bend.to[1], bend.to[0]) - a0;
    sweep = Math.atan2(Math.sin(sweep), Math.cos(sweep));
    const fan = (r0: number, r1: number, dy: number, mat: THREE.Material) => {
      const pos: number[] = [];
      const idx: number[] = [];
      const N = 6;
      for (let i = 0; i <= N; i++) {
        const a = a0 + (sweep * i) / N;
        pos.push(bend.at[0] + Math.cos(a) * r0, y + dy, bend.at[1] + Math.sin(a) * r0, bend.at[0] + Math.cos(a) * r1, y + dy, bend.at[1] + Math.sin(a) * r1);
        if (i) idx.push(...(sweep > 0 ? [2 * i - 2, 2 * i, 2 * i - 1, 2 * i - 1, 2 * i, 2 * i + 1] : [2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i]));
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      b.add(onRoad(g, bend.line, dy), mat);
    };
    fan(0, bend.half + bend.walk, 0.006, asphalt);
    if (bend.walk) fan(bend.half, bend.half + bend.walk, KERB_H, walkway);
    if (bend.walk) fan(bend.half, bend.half + STONE_W, STONE_UP, kerbstone);
  }
  for (const s of kit.stops) {
    const line = roads.lines[s.line];
    const { kind } = line.street;
    if (roads.under[s.line].some((u, k) => u && Math.abs(line.at[k] - s.d) < 6)) continue;
    const w = STREET_WIDTH[kind];
    const at = pointAt(line, s.d);
    // (the way the traffic it stops is going, and its right-hand side: the half of the road it's on)
    const go: Pt = [at.dir[0] * s.way, at.dir[1] * s.way];
    const right: Pt = [-go[1], go[0]];
    const y = yAt(at.p, at.rise) + 0.05;
    // (painted on whichever road is highest there: on a hill the road it gives way to lies over its own end)
    const on = [...new Set([s.line, ...roads.at(at.p[0] + go[0] * 1.2, at.p[1] + go[1] * 1.2, 2.5).filter((o) => o.kind !== 'channel' && Math.abs(o.rise - at.rise) < 1.2).map((o) => o.line)])];
    if (kind === 'slip') {
      // A slip road is one lane: its line runs right across it, as wide as its mouth is there
      const [hr, hl] = [halfAt(line, s.d, s.way > 0 ? 1 : -1), halfAt(line, s.d, s.way > 0 ? -1 : 1)];
      b.add(onRoad(mark([at.p[0] + (right[0] * (hr - hl)) / 2, at.p[1] + (right[1] * (hr - hl)) / 2], right, (hr + hl) / 2 - 0.35, go, 0.17, y), on, 0.05), paint);
      continue;
    }
    const half = w / 4 - 0.12;
    b.add(onRoad(mark([at.p[0] + right[0] * (w / 4 + 0.04), at.p[1] + right[1] * (w / 4 + 0.04)], right, half, go, 0.17, y), on, 0.05), paint);
    // An arrow in each lane as it comes up to the line, on an avenue (straight on: nothing turns by lanes yet)
    const back = s.d - s.way * 6.5;
    if (kind === 'avenue' && back > 4 && back < line.length - 4) {
      const q = pointAt(line, back);
      const g2: Pt = [q.dir[0] * s.way, q.dir[1] * s.way];
      const r2: Pt = [-g2[1], g2[0]];
      for (const lane of [w / 8 + 0.02, (w * 3) / 8 - 0.06]) {
        const p0: Pt = [q.p[0] + r2[0] * lane, q.p[1] + r2[1] * lane];
        const at2 = (u: number, v: number) => [p0[0] + r2[0] * u + g2[0] * v, 0, p0[1] + r2[1] * u + g2[1] * v];
        const arrow = new THREE.BufferGeometry();
        arrow.setAttribute('position', new THREE.Float32BufferAttribute([...at2(-0.08, -1.1), ...at2(0.08, -1.1), ...at2(0.08, 0.3), ...at2(-0.08, 0.3), ...at2(-0.34, 0.3), ...at2(0.34, 0.3), ...at2(0, 1.1)], 3));
        // (wound to face up: the right hand and the way on turn the same way as x and z do)
        arrow.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6]);
        b.add(onRoad(arrow, s.line, 0.05), paint);
      }
    }
    // A crossing just past the line, kerb to kerb, where people walk beside the road
    if (PROFILE[kind].walk >= 1) {
      const mid: Pt = [at.p[0] + go[0] * 1.15, at.p[1] + go[1] * 1.15];
      for (let o = -w / 2 + 0.45; o <= w / 2 - 0.4; o += 0.72) b.add(onRoad(mark([mid[0] + right[0] * o, mid[1] + right[1] * o], right, 0.17, go, 0.6, y), on, 0.05), zebra);
    }
  }
  // Traffic lights where avenues meet: a post on the pavement by each stop line, its head over the kerb, one small
  // lamp lit (they stand still for now: nothing drives by them yet)
  const post = toon('#1a1f2a');
  for (const s of kit.signals) {
    const y = yAt(s.at, s.rise) + KERB_H;
    b.box(s.at[0] - 0.08, y, s.at[1] - 0.08, 0.16, 3.4, 0.16, post);
    const yaw = Math.atan2(-s.go[1], s.go[0]);
    b.add(new THREE.BoxGeometry(0.26, 0.95, 0.4).rotateY(yaw).translate(s.at[0], y + 3.0, s.at[1]), post);
    // (the lamps face the traffic coming up: back along the way it's going)
    const face: Pt = [s.at[0] - s.go[0] * 0.14, s.at[1] - s.go[1] * 0.14];
    [
      ['#ff2a3d', !s.green, 0.27],
      ['#3fe08a', s.green, -0.27],
    ].forEach(([colour, on, dy]) => {
      b.add(new THREE.BoxGeometry(0.05, 0.28, 0.28).rotateY(yaw).translate(face[0], y + 3.0 + (dy as number), face[1]), on ? neon(colour as string, 1, 1.15) : toon('#20242e'));
    });
  }
  // A roundabout's island: a kerbed disc in its middle, paved, a thin lit ring round it (not where a landmark
  // stands in the middle with a forecourt of its own)
  roads.lines.forEach((l) => {
    if (!isLoop(l) || l.street.level !== 0 || l.street.kind === 'rail') return;
    const n = l.pts.length - 1;
    const mid: Pt = [l.pts.slice(0, n).reduce((a, p) => a + p[0], 0) / n, l.pts.slice(0, n).reduce((a, p) => a + p[1], 0) / n];
    if (map.places.some((p) => LANDMARKS[p.id]?.forecourt && Math.hypot(p.at[0] - mid[0], p.at[1] - mid[1]) < 6)) return;
    const r = Math.hypot(l.pts[0][0] - mid[0], l.pts[0][1] - mid[1]) - STREET_WIDTH[l.street.kind] / 2 - 0.3;
    if (r < 3) return;
    const y = h.land(mid[0], mid[1]) + LIFT.street;
    b.add(new THREE.CylinderGeometry(r, r, 0.36, 64).translate(mid[0], y + 0.18, mid[1]), kerbstone);
    // (the owner's pick: a paved plaza, a landmark in its middle: the city's own chunk stands that, meridian3d.ts)
    b.add(new THREE.CircleGeometry(r - 0.9, 64).rotateX(-Math.PI / 2).translate(mid[0], y + 0.37, mid[1]), walkway);
    b.add(new THREE.RingGeometry(r * 0.52, r * 0.6, 64).rotateX(-Math.PI / 2).translate(mid[0], y + 0.385, mid[1]), asphalt);
    // (the lit ring stands clear over the kerb's top: nothing flush)
    b.add(new THREE.RingGeometry(r - 1.4, r - 1.24, 96).rotateX(-Math.PI / 2).translate(mid[0], y + 0.395, mid[1]), neon('#3fe0ff', 1, 1.1));
  });
}

/** A street lamp's light on the road: how far it reaches across and along (longer along: a wet road's streak), and its colour */
const POOL = { across: 4.2, along: 7.5, colour: '#ff8a3a' } as const;

/**
 * The street lamps: a post at the kerb with an arm over the road and a small sodium head (lit, small: within the
 * bloom's rule), and under each a soft pool of its light stretched along the road, as a wet road gives it back. The
 * posts go in the roads' batch, the heads in the lights', the pools in one piece of their own.
 */
function drawLamps(scene: THREE.Scene, b: Batch, lights: Batch, lamps: readonly Lamp[]) {
  if (!lamps.length) return;
  const post = toon('#1a1f2a');
  const head = neon('#ffb060');
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  lamps.forEach((l, n) => {
    // (the lamp's own height is the road's as the rules have it: the road is drawn a little over that)
    const base = l.y + LIFT.street;
    b.box(l.x - 0.07, base, l.z - 0.07, 0.14, LAMP_H, 0.14, post);
    // The arm, reaching over the road, and the head under its end
    const arm = l.reach * 0.55;
    const mx = l.x + l.ax * (arm / 2);
    const mz = l.z + l.az * (arm / 2);
    b.add(new THREE.BoxGeometry(arm, 0.09, 0.09).rotateY(Math.atan2(-l.az, l.ax)).translate(mx, base + LAMP_H, mz), post);
    const hx = l.x + l.ax * arm;
    const hz = l.z + l.az * arm;
    lights.add(new THREE.BoxGeometry(0.5, 0.07, 0.22).rotateY(Math.atan2(-l.az, l.ax)).translate(hx, base + LAMP_H - 0.08, hz), head);
    // Its pool: a flat four-cornered piece under the head, long the road's way
    const [tx, tz] = [-l.az, l.ax];
    const y = base + 0.09;
    for (const [u, w] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      pos.push(hx + l.ax * u * POOL.across + tx * w * POOL.along, y, hz + l.az * u * POOL.across + tz * w * POOL.along);
      uv.push((u + 1) / 2, (w + 1) / 2);
    }
    idx.push(n * 4, n * 4 + 2, n * 4 + 1, n * 4, n * 4 + 3, n * 4 + 2);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  const glow = liveTex(64, 64, (ctx, w, h) => {
    const grad = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grad.addColorStop(0, 'rgba(255,255,255,0.5)');
    grad.addColorStop(0.45, 'rgba(255,255,255,0.16)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  });
  const pools = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: glow, color: POOL.colour, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  // (never fogged: the haze's colour added onto a pool's clear corners showed each as a pale square from above)
  pools.matrixAutoUpdate = false;
  pools.renderOrder = 2;
  scene.add(fx(pools));
}

/** The ground: flat where the map is, a mesh following its hills and its channels' cuts where it has any */
function buildGround(map: CityMap, renderer: THREE.WebGLRenderer, ground: ((x: number, z: number) => number) | null, cut: ((x: number, z: number) => number) | null = null) {
  const [w, d] = map.size;
  // (in small pieces where it has a shape or districts to colour; one piece when it's flat open land)
  const fine = !!ground || map.districts.length > 0;
  const seg = (n: number) => (fine ? Math.min(300, Math.ceil(n / 3)) : 1);
  const [nx, nz] = [seg(w), seg(d)];
  const [cw, cd] = [w / nx, d / nz];
  // Where the ground is cut (a channel, a ramp's trench) its squares are laid in SUB by SUB small ones, so a bank
  // is a slope and not a saw's edge; the squares round them too, so a small square never meets a big one on a cut
  const SUB = 4;
  const cutAt = (ix: number, iz: number) => {
    if (!cut) return false;
    for (let a = 0; a <= SUB; a++) for (let c = 0; c <= SUB; c++) if (cut(-w / 2 + (ix + a / SUB) * cw, -d / 2 + (iz + c / SUB) * cd) > 0.01) return true;
    return false;
  };
  const dug = new Uint8Array(nx * nz);
  if (cut) for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) if (cutAt(ix, iz)) dug[iz * nx + ix] = 1;
  const small = new Uint8Array(nx * nz);
  for (let iz = 0; iz < nz; iz++)
    for (let ix = 0; ix < nx; ix++) {
      if (!dug[iz * nx + ix]) continue;
      for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) if (ix + a >= 0 && ix + a < nx && iz + c >= 0 && iz + c < nz) small[(iz + c) * nx + ix + a] = 1;
    }
  // The points, shared between squares (by their place on the small squares' grid), and the triangles
  const pos: number[] = [];
  const idx: number[] = [];
  const seen = new Map<number, number>();
  const point = (gx: number, gz: number) => {
    const key = gz * (nx * SUB + 1) + gx;
    let i = seen.get(key);
    if (i === undefined) {
      i = pos.length / 3;
      const [x, z] = [-w / 2 + (gx / SUB) * cw, -d / 2 + (gz / SUB) * cd];
      pos.push(x, ground ? ground(x, z) : 0, z);
      seen.set(key, i);
    }
    return i;
  };
  for (let iz = 0; iz < nz; iz++)
    for (let ix = 0; ix < nx; ix++) {
      const isSmall = (jx: number, jz: number) => jx >= 0 && jx < nx && jz >= 0 && jz < nz && small[jz * nx + jx] === 1;
      if (!small[iz * nx + ix] && (isSmall(ix - 1, iz) || isSmall(ix + 1, iz) || isSmall(ix, iz - 1) || isSmall(ix, iz + 1))) {
        // A big square beside small ones: a fan from its middle round its edge, taking the small squares' points
        // along the sides it shares with them, so no point of theirs lies part-way along an edge of its own (a
        // pinhole otherwise)
        const [gx, gz] = [ix * SUB, iz * SUB];
        const rim: number[] = [];
        const side = (fine: boolean, at: (k: number) => [number, number]) => {
          for (let k = 0; k < SUB; k += fine ? 1 : SUB) rim.push(point(...at(k)));
        };
        side(isSmall(ix - 1, iz), (k) => [gx, gz + k]);
        side(isSmall(ix, iz + 1), (k) => [gx + k, gz + SUB]);
        side(isSmall(ix + 1, iz), (k) => [gx + SUB, gz + SUB - k]);
        side(isSmall(ix, iz - 1), (k) => [gx + SUB - k, gz]);
        const mid = point(gx + SUB / 2, gz + SUB / 2);
        rim.forEach((v, k) => idx.push(mid, v, rim[(k + 1) % rim.length]));
        continue;
      }
      const n = small[iz * nx + ix] ? SUB : 1;
      const stepG = SUB / n;
      for (let a = 0; a < n; a++)
        for (let c = 0; c < n; c++) {
          const [gx, gz] = [ix * SUB + a * stepG, iz * SUB + c * stepG];
          const [p00, p10, p01, p11] = [point(gx, gz), point(gx + stepG, gz), point(gx, gz + stepG), point(gx + stepG, gz + stepG)];
          idx.push(p00, p01, p10, p10, p01, p11);
        }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: pos.length / 3 }, (_, i) => [pos[i * 3] / w + 0.5, 0.5 - pos[i * 3 + 2] / d]).flat(), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // (the tile grid is for laying a level out: a city with districts is drawn without it)
  const tex = map.districts.length ? null : gridTex(renderer);
  const span = GRID.cell * GRID.bold;
  tex?.repeat.set(w / span, d / span);
  // Each point's colour: its district's land, or the open land's (painted into the ground, so nothing lies on it
  // to flicker against a bank)
  const p = g.attributes.position;
  const colours = new Float32Array(p.count * 3);
  const open = new THREE.Color(COVER.rough);
  const by = new Map<string, THREE.Color>();
  for (let i = 0; i < p.count; i++) {
    const d = map.districts.length ? districtAt(map, [p.getX(i), p.getZ(i)]) : null;
    let c = open;
    if (d) {
      if (!by.has(d.kind)) by.set(d.kind, new THREE.Color(DISTRICT_COVER[d.kind]));
      c = by.get(d.kind)!;
    }
    c.toArray(colours, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  const mesh = new THREE.Mesh(g, toon('#ffffff', tex ? { map: tex, vertexColors: true } : { vertexColors: true }));
  mesh.matrixAutoUpdate = false;
  return mesh;
}

/** A box standing on height `y`, centred on x, z (the kit's own takes its min corner) */
const stand = (b: Batch, x: number, y: number, z: number, w: number, h: number, d: number, mat: THREE.Material) => b.box(x - w / 2, y, z - d / 2, w, h, d, mat);

/** A place's marker: the arrivals airport's pad with its beacon, or a landmark's post */
function addPlace(b: Batch, lights: Batch, p: MapPlace, onMono: boolean) {
  const [x, z] = p.at;
  if (p.kind === 'airport') {
    stand(b, x, 0, z, 40, LIFT.pad, 24, toon(COVER.concrete));
    // (the apron's centre line, pointing the way the place fronts)
    const g = new THREE.BoxGeometry(0.5, 0.02, 18);
    g.rotateY(p.yaw);
    g.translate(x, LIFT.mark, z);
    b.add(g, toon(ROAD.yellow));
    stand(b, x - 17, 0, z, 0.6, 6, 0.6, toon(KERB.grit));
    stand(lights, x - 17, 6, z, 1.2, 0.8, 1.2, neon('#ff5a36'));
  } else if (p.kind === 'station' && !onMono) {
    // A station's stand-in: a lit sign on a post by the line
    stand(b, x, 0, z, 0.4, RAIL_OVER + DECK_Y + 3, 0.4, toon(KERB.grit));
    stand(lights, x, RAIL_OVER + DECK_Y + 3, z, 3, 0.8, 0.3, neon('#3fe0ff'));
  } else if (p.kind === 'jump') {
    // A jump: a lit wedge's stand-in, pointing the way it throws you
    const g = new THREE.BoxGeometry(5, 0.3, 1.2);
    g.rotateY(p.yaw);
    g.translate(x, LIFT.mark + 0.2, z);
    lights.add(g, neon('#ff5a36'));
  } else if (p.kind === 'landmark' && !LANDMARKS[p.id]) {
    // A landmark's stand-in until the city's built: a dark shaft with a lit cap, far taller than a deck
    stand(b, x, 0, z, 14, 110, 14, toon('#1b1d33'));
    stand(lights, x, 110, z, 6, 1.2, 6, neon('#ffc531'));
  }
}

/** The stage's bar and its hint (stage.css, the arcade kit): the city's name, what it holds, the way back */
function buildBar(root: HTMLElement, map: CityMap, test: boolean, home: () => void, drive: (() => void) | null, glow: { now: string; next(): string }) {
  const edit = location.search.replace(/[?&]edit\b[^&]*/, '');
  const bar = document.createElement('header');
  bar.className = 'stage-bar mk-skin';
  bar.dataset.stageBar = '';
  const c = census(map);
  const title = document.createElement('div');
  title.className = 'stage-id';
  const name = document.createElement('h1');
  name.className = 'stage-name';
  name.textContent = map.name;
  const sub = document.createElement('p');
  sub.className = 'stage-sub';
  const about = `${test ? 'Test level · ' : ''}${map.size[0]} x ${map.size[1]} tiles${isBlank(map) ? ' · Nothing built' : ` · ${c.streets} streets · ${c.districts} districts`}`;
  sub.textContent = about;
  title.append(name, sub);
  const acts = document.createElement('div');
  acts.className = 'stage-acts';
  const reset = document.createElement('button');
  reset.type = 'button';
  reset.className = 'mk-btn is-small';
  reset.textContent = 'Reset view';
  reset.addEventListener('click', home);
  const back = document.createElement('a');
  back.className = 'mk-btn is-small';
  back.href = location.pathname;
  back.textContent = 'Sector 7';
  // (the map creator, docs/cities-plan.md Phase 2: the same address with `edit`)
  const draw = document.createElement('a');
  draw.className = 'mk-btn is-small is-main';
  draw.href = `${location.pathname}${edit}${edit ? '&' : '?'}edit`;
  draw.textContent = 'Edit map';
  // Drive (docs/meridian-plan.md Phase 3): where there are streets to drive
  const go = document.createElement('button');
  go.type = 'button';
  go.className = 'mk-btn is-small is-main';
  go.textContent = 'Drive';
  if (drive) {
    go.addEventListener('click', drive);
    draw.classList.remove('is-main');
    acts.append(go);
  }
  // Glow: Low, Normal, High, a press at a time
  const shine = document.createElement('button');
  shine.type = 'button';
  shine.className = 'mk-btn is-small';
  shine.textContent = `Glow: ${glow.now}`;
  shine.addEventListener('click', () => (shine.textContent = `Glow: ${glow.next()}`));
  acts.append(draw, reset, shine, back);
  bar.append(title, acts);

  const hint = document.createElement('div');
  hint.className = 'stage-hint mk-skin';
  hint.setAttribute('role', 'note');
  const text = document.createElement('p');
  // Draft copy
  const touch = matchMedia('(pointer: coarse)').matches;
  const looking = touch ? 'Drag to move. Two fingers to turn and zoom.' : 'Drag to move. Right-drag to turn. Wheel to zoom.';
  const driving = touch ? 'Steer on the left. Pedals on the right.' : 'W A S D or arrows. Space: handbrake. V: view. C: cars. R: back on the road. Esc: get out.';
  text.textContent = looking;
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'stage-hint-x';
  close.setAttribute('aria-label', 'Close');
  close.textContent = '×';
  close.addEventListener('click', () => hint.remove());
  hint.append(text, close);
  root.append(bar, hint);
  return {
    remove() {
      bar.remove();
      hint.remove();
    },
    /** A line under the city's name (null: what the level holds, again) */
    say: (line: string | null) => (sub.textContent = line ?? about),
    /** The bar as it is while driving, or not */
    driving(on: boolean) {
      go.textContent = on ? 'Get out' : 'Drive';
      text.textContent = on ? driving : looking;
      // (the glow's button too: at the wheel a phone's bar holds Get out, Car and the way home)
      for (const el of [draw, reset, shine]) el.hidden = on;
    },
  };
}

/**
 * Starts the stage on a map: null where there's no 3D to be had (the page then says so). `test` marks a test level
 * on its bar; `bar: false` leaves the bar and hint out (the map creator has its own, mapeditor.ts).
 */
export function bootStage(root: HTMLElement, map: CityMap, opts: { test?: boolean; bar?: boolean } = {}): Stage | null {
  const host = root.querySelector<HTMLElement>('[data-city3d]')!;
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', alpha: false });
  } catch {
    return null;
  }
  // Phones (a touch screen no wider than a small tablet): fewer pixels, thin ink, FXAA, a smaller bloom
  const low = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 820;
  const dpr = Math.min(devicePixelRatio, low ? 1.5 : 2);
  renderer.setPixelRatio(dpr);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', `${map.name}, seen from above`);
  host.append(canvas);

  const [hx, hz] = halfOf(map.size);
  const reach = Math.hypot(hx, hz);
  const scene = new THREE.Scene();
  const sky = SKIES[map.sky];
  scene.background = new THREE.Color(sky.sky);
  scene.fog = sky.haze ? new THREE.FogExp2(sky.sky, sky.haze) : new THREE.Fog(sky.sky, reach * 1.2, reach * 2 + APRON);
  // The sky: the haze's colour at the horizon, darkening overhead (a dome, never fogged or outlined)
  {
    const dome = new THREE.SphereGeometry(reach * 1.6 + APRON, 24, 12);
    const p = dome.attributes.position;
    const low = new THREE.Color(sky.sky);
    const high = new THREE.Color(sky.high);
    const c = new THREE.Color();
    const cols = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) c.lerpColors(low, high, Math.min(1, Math.max(0, p.getY(i) / (reach * 2.6)))).toArray(cols, i * 3);
    dome.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    scene.add(fx(new THREE.Mesh(dome, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }))));
  }
  // (lit things burn at their night strength in a city locked to night)
  updateLights(map.sky === 'night' ? 1 : 0, 0);
  scene.add(new THREE.HemisphereLight(sky.up, sky.down, sky.glow));
  const sun = new THREE.DirectionalLight(sky.sun, sky.shine);
  sun.position.set(-0.5, 1, 0.35);
  scene.add(sun);

  // What stands on the ground follows its hills and its channels' cuts (kit.ts lifts each batch as it's built); a
  // flat map with neither stays one flat piece
  const shaped = map.hills.length > 0 || map.streets.some((s) => s.kind === 'channel');
  const cutGround = shaped ? groundOf(map) : null;
  const heights: Heights = { land: (x, z) => groundAt(map, x, z), ground: cutGround?.ground ?? (() => 0), cut: cutGround?.cut ?? (() => 0) };
  setGroundLift(heights.ground, shaped ? [-hx, -hz, hx, hz] : [0, 0, 0, 0]);
  scene.add(buildGround(map, renderer, shaped ? heights.ground : null, cutGround?.cut ?? null));
  // The land past the wall, into the haze: four strips round the level, not a sheet under it (a channel's cut goes
  // below the flat)
  const far = toon(COVER.rough);
  for (const [x, z, w, d] of [
    [0, -hz - APRON / 2, map.size[0] + APRON * 2, APRON],
    [0, hz + APRON / 2, map.size[0] + APRON * 2, APRON],
    [-hx - APRON / 2, 0, APRON, map.size[1]],
    [hx + APRON / 2, 0, APRON, map.size[1]],
  ]) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, -0.05, z), far);
    strip.matrixAutoUpdate = false;
    scene.add(strip);
  }

  const land = new Batch();
  // (the streets and the water are drawn at their own heights: never lifted)
  const roads = new Batch();
  const lights = new Batch();
  // The wall: four runs, their corners lapped
  const wall = toon(KERB.grit);
  stand(land, 0, 0, -hz - EDGE.t / 2, map.size[0] + EDGE.t * 2, EDGE.h, EDGE.t, wall);
  stand(land, 0, 0, hz + EDGE.t / 2, map.size[0] + EDGE.t * 2, EDGE.h, EDGE.t, wall);
  stand(land, -hx - EDGE.t / 2, 0, 0, EDGE.t, EDGE.h, map.size[1], wall);
  stand(land, hx + EDGE.t / 2, 0, 0, EDGE.t, EDGE.h, map.size[1], wall);
  for (const z of map.zones) land.add(polyGeo(z.poly, LIFT.zone), toon(ZONE_COVER[z.use]));
  for (const w of map.water) roads.add(polyGeo(shoreOf(w.poly), LIFT.water), toon(WATER));
  const net = roadsOf(map);
  drawRoads(roads, map, net, heights);
  drawLamps(scene, roads, lights, lampsOf(net));
  // (a station on a monorail line is drawn with the line, in the city's chunk)
  const monoLines = net.lines.filter(monoable);
  for (const p of map.places) addPlace(land, lights, p, p.kind === 'station' && monoLines.some((l) => nearestAlong(l, p.at[0], p.at[1]).off < 3));
  // Where Degen arrives: a lit ring, and a bar pointing the way he faces
  const [sx, sz] = map.spawn.at;
  lights.add(new THREE.RingGeometry(1.4, 1.9, 24).rotateX(-Math.PI / 2).translate(sx, LIFT.mark, sz), neon('#7bd88f', 1, 1.05));
  lights.add(new THREE.BoxGeometry(0.4, 0.02, 2.4).translate(0, 0, 1.2).rotateY(map.spawn.yaw).translate(sx, LIFT.mark, sz), neon('#7bd88f', 1, 1.05));
  land.build(scene, { cast: false });
  roads.build(scene, { cast: false, lift: false });
  lights.build(scene, { cast: false });

  let disposed = false;
  const camera = new THREE.PerspectiveCamera(45, 1, 2, reach * 2 + APRON * 2);
  const post = createPost(renderer, scene, camera, { msaa: low ? 0 : 4, bloomScale: 0.5, smaa: false, bloomMips: low ? 3 : 5, thinInk: low, fxaa: low });

  const controls = new MapControls(camera, canvas);
  controls.enableDamping = false;
  controls.minDistance = 12;
  controls.maxDistance = reach * 2.4;
  controls.maxPolarAngle = Math.PI / 2 - 0.12;
  controls.zoomToCursor = true;
  controls.listenToKeyEvents(canvas);
  controls.keyPanSpeed = 24;
  function home() {
    // Over the spawn's shoulder, looking the way Degen faces, the level laid out beyond
    const back = Math.min(90, reach * 0.3);
    controls.target.set(sx, 0, sz);
    camera.position.set(sx - Math.sin(map.spawn.yaw) * back, back * 0.42, sz - Math.cos(map.spawn.yaw) * back);
    controls.update();
    ask();
  }

  let running = true;
  let asked = 0;
  /** Draws a frame at the next chance (once, however often it's asked) */
  function ask() {
    if (!running || asked) return;
    asked = requestAnimationFrame(() => {
      asked = 0;
      draw();
    });
  }
  /**
   * What moves on its own (a monorail's trains, mapcity3d.ts): each is given the shared clock's time (seconds) before
   * every frame. While anything does, the stage draws every frame; under reduced motion nothing's added, so it stands still.
   */
  const tickers: ((t: number) => void)[] = [];
  function draw() {
    const t = Date.now() / 1000;
    for (const f of tickers) f(t);
    post.render();
  }
  let live = 0;
  function liveLoop() {
    if (live || !running || !tickers.length) return;
    live = requestAnimationFrame(() => {
      live = 0;
      if (!running) return;
      // (at the wheel the drive's own loop draws every frame)
      if (!drive?.on) draw();
      liveLoop();
    });
  }
  controls.addEventListener('change', () => {
    // (the camera's target stays on the level)
    controls.target.x = Math.min(hx, Math.max(-hx, controls.target.x));
    controls.target.z = Math.min(hz, Math.max(-hz, controls.target.z));
    ask();
  });

  function resize() {
    const w = host.clientWidth || 1;
    const h = host.clientHeight || 1;
    renderer.setSize(w, h, false);
    post.setSize(w, h, dpr);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    ask();
  }
  // The review shots (`?shots` on the address): a way to put the camera somewhere and look at something
  if (/[?&]shots\b/.test(location.search))
    (window as unknown as { __stage?: unknown }).__stage = {
      look(x: number, y: number, z: number, tx: number, ty: number, tz: number) {
        camera.position.set(x, y, z);
        controls.target.set(tx, ty, tz);
        camera.lookAt(tx, ty, tz);
        post.render();
      },
    };
  const watch = new ResizeObserver(resize);
  watch.observe(host);

  // The glow: the bloom's strength, as set by hand and kept (the owner's call)
  const readGlow = (): Glow => {
    try {
      const g = JSON.parse(localStorage.getItem(STAGE_KEY) ?? '{}')?.glow;
      return g in GLOWS ? (g as Glow) : 'Normal';
    } catch {
      return 'Normal';
    }
  };
  /** The stage's own save: the glow, the car picked (each kept without losing the other) */
  const saved = (): Record<string, unknown> => {
    try {
      const v = JSON.parse(localStorage.getItem(STAGE_KEY) ?? '{}');
      return v && typeof v === 'object' ? v : {};
    } catch {
      return {};
    }
  };
  const keep = (part: Record<string, unknown>) => {
    try {
      localStorage.setItem(STAGE_KEY, JSON.stringify({ ...saved(), ...part }));
    } catch {}
  };
  let glow = readGlow();
  const setGlow = (g: Glow) => {
    glow = g;
    post.bloom.strength = GLOWS[g];
    keep({ glow: g });
    ask();
  };
  post.bloom.strength = GLOWS[glow];
  const nextGlow = () => {
    const all = Object.keys(GLOWS) as Glow[];
    setGlow(all[(all.indexOf(glow) + 1) % all.length]);
    return glow;
  };

  // A city's own landmarks, drawn by its own chunk once the stage is up (Port Meridian's: meridian3d.ts)
  if (map.places.some((p) => LANDMARKS[p.id]))
    void import('./meridian3d').then(({ dressMeridian }) => {
      if (disposed) return;
      dressMeridian(scene, map, heights.ground);
      ask();
    });
  // A city's buildings and monorail (mapcity3d.ts, its own chunk): where it has districts or a railway long enough
  if (map.districts.length || monoLines.length)
    void import('./mapcity3d').then(({ dressCity }) => {
      if (disposed) return;
      const move = dressCity(scene, map, net, matchMedia('(prefers-reduced-motion: reduce)').matches);
      if (move) {
        tickers.push(move);
        liveLoop();
      }
      ask();
    });

  // Driving (stagedrive.ts, its own chunk, fetched on the first Drive): where the map has streets
  let drive: StageDrive | null = null;
  let loading = false;
  async function toggleDrive() {
    if (!drive) {
      if (loading) return;
      loading = true;
      try {
        const { createStageDrive } = await import('./stagedrive');
        drive = createStageDrive({ root, canvas, scene, camera, controls, map, roads: net, render: draw, say: (l) => bar?.say(l), home, left: () => bar?.driving(false), lift: LIFT.street, car: saved().car, keep: (car) => keep({ car }), acts: root.querySelector<HTMLElement>('.stage-acts') });
      } catch (err) {
        console.error(err);
        return;
      } finally {
        loading = false;
      }
    }
    bar?.driving(drive.toggle());
  }
  const bar = opts.bar === false ? null : buildBar(root, map, !!opts.test, home, map.streets.length ? toggleDrive : null, { now: glow, next: nextGlow });
  root.classList.remove('has-start');
  root.dataset.view = 'stage';
  resize();
  home();
  // (the lit signs' fonts and the bloom's chunks come in after the first frame: one more once they have)
  setTimeout(ask, 400);

  canvas.addEventListener('webglcontextlost', (e) => {
    // (its own taking down gives the context back on purpose)
    if (disposed) return;
    e.preventDefault();
    running = false;
    root.dataset.view = 'none';
    root.querySelector<HTMLElement>('[data-no3d]')!.hidden = false;
    const reload = root.querySelector<HTMLElement>('[data-no3d-reload]');
    if (reload) reload.hidden = false;
  });

  return {
    map,
    home,
    stop() {
      running = false;
      if (asked) cancelAnimationFrame(asked);
      asked = 0;
      if (live) cancelAnimationFrame(live);
      live = 0;
      drive?.pause(true);
    },
    start() {
      running = true;
      drive?.pause(false);
      ask();
      liveLoop();
    },
    info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
    dispose() {
      this.stop();
      watch.disconnect();
      controls.dispose();
      drive?.dispose();
      bar?.remove();
      disposed = true;
      scene.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      renderer.dispose();
      // (the browser keeps only so many 3D contexts: the map creator makes a stage each time 3D is opened)
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
