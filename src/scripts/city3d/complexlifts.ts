/*
 * The Emporium complex's lifts and its floors' names (docs/emporium-plan.md Phase 4; the floors themselves are
 * complexinside.ts): DOM-free, loaded the first time you come near the complex (index.ts), tested in
 * tests/complexinside.test.ts. Four lifts in the main tower's core, two in each twin's, one floor picker each
 * (skylift-ui.ts) listing every floor of its tower by name and its roof; their doors' prompts; each zone's coming-soon
 * spot (the plan's table: the floors' names till their games come); the grand hall's playable cabinets' prompts
 * (arcadehall.ts); the walk camera's boxes round you in the complex
 * (`cameraAt()`). Made-up names only.
 */
import { SKY_SPOTS } from './skyfloors';
import { GAME_SPOTS } from './gamefloors';
import { TAG_START, tagStart } from './lasertag';
import { BEAM_DEEP, FREE_FLOORS, freeFeet, freeStart } from './freerun';
import { BRIDGE, BRIDGES, GALLERIES, bridgeSpan, MAIN_PODIUM, P2_H, PODIUM, PODIUMS, PODIUM_H, TOWERS, facePieces, midOf, pieceBox, towerTurn, type Tower } from './complex';
import { BAND_DOWN, BAND_UP, CX_FLOORS, CX_RAILS, RING, cxFloor, inShape, levelFloors, onFloor, roofY, segDist, toWorld, towerY, type CxFloor, type Shape } from './complexinside';
import { setCxHooks } from './complexplan';
import { FLOOR_STANDS, PLAY_CABINETS } from './arcadehall';
import { cabinet } from './arcade';

type TowerId = Tower['id'];
const S = 0.15;

/** Each tower's zones' names, in complexinside.ts `ZONE_STARTS`' order (short: the picker's labels) */
const ZONE_NAMES: Record<TowerId, string[]> = {
  main: ['The Cabinets', 'Laser tag', 'Bridge lounge', 'The lanes', 'Mini golf', 'Hall of fame', 'Holo gallery', 'Drone hangar', 'Free-run', 'Studio and club', 'Sky lounges', 'Sky deck'],
  west: ['Pool hall', 'Darts lounge', 'Skill alley', 'Sky bridge', 'Retro museum', 'Skill alley', 'Sky bridge', 'Sky lounges'],
  east: ['Racing sims', 'Holo theatre', 'Sky bridge', 'Rhythm hall', 'VR rooms', 'Sky bridge', 'Sky lounges'],
};
/** The podiums' floors' names */
const PODIUM_NAMES: Record<string, string> = {
  'main:p1': 'Grand hall',
  'main:p2': 'Mezzanine',
  'main:p3': 'Dome gallery',
  'west:p2': 'Galleries',
  'west:p3': 'Upper floor',
  'east:p2': 'Galleries',
  'east:p3': 'Upper floor',
};
/** A coming-soon spot's name, by its prompt's floor id (index.ts's toast) */
export const soonName = (id: string) => zoneName(cxFloor(id));
/** A floor's zone's name: what its coming-soon spot says (null: none there) */
export function zoneName(f: CxFloor): string | null {
  if (f.zone !== null) return ZONE_NAMES[f.tower][f.zone];
  return f.spot ? PODIUM_NAMES[f.id] ?? null : null;
}
/** Floors named for what's on them, not their zone: the main tower's T25 is the first sky lounge (skyfloors.ts
 * `LOUNGE_FLOORS`) though in the studio and club's zone, its stair down to the club; the picker called it "Studio and club" */
const OWN_NAMES: Record<string, string> = { 'main:t25': 'Sky lounges' };
/** A floor's name in its lift's picker: a tower's floor its number and zone, the podiums' by name, the roofs */
export function floorName(f: CxFloor): string {
  if (f.index !== null) return `${f.index + 1} · ${OWN_NAMES[f.id] ?? ZONE_NAMES[f.tower][f.zone!]}`;
  return PODIUM_NAMES[f.id] ?? 'Roof';
}

export interface CxLift {
  tower: TowerId;
  name: string;
  /** The floors it stops at, lowest first */
  stops: string[];
}
export const CX_LIFTS: CxLift[] = TOWERS.map((t) => ({
  tower: t.id,
  name: t.id === 'main' ? 'The Emporium' : t.id === 'west' ? 'West tower' : 'East tower',
  stops: CX_FLOORS.filter((f) => f.tower === t.id).map((f) => f.id),
}));
export const cxLift = (t: TowerId) => CX_LIFTS.find((l) => l.tower === t)!;

/** The lift's stop someone `y` high is at (null: none of its floors) */
export function cxStopAt(t: TowerId, y: number): string | null {
  return (
    cxLift(t).stops.find((id) => {
      const f = cxFloor(id);
      return y >= f.y - BAND_DOWN && y < f.y + BAND_UP;
    }) ?? null
  );
}

/** The doors round a floor's core, north, east, south, west: each one's spot in front of it and the way out of it */
const DOOR_OUT = 0.45;
const DIRS: { dx: number; dz: number; yaw: number }[] = [
  { dx: 0, dz: -1, yaw: 0 },
  { dx: 1, dz: 0, yaw: -Math.PI / 2 },
  { dx: 0, dz: 1, yaw: Math.PI },
  { dx: -1, dz: 0, yaw: Math.PI / 2 },
];
/** A clear spot `m` round on floor `f` */
export const clearOn = (f: CxFloor, x: number, z: number, m: number) =>
  onFloor(f, x, z) && RING.every(([dx, dz]) => onFloor(f, x + dx * m, z + dz * m)) && !CX_RAILS.some((r) => f.y >= r.y0 && f.y < r.y1 && segDist(r.a, r.b, x, z) < m);
/** A floor's lift doors you can stand at (south first; worked out once a floor) */
const doorsOf = new Map<string, { x: number; z: number; yaw: number }[]>();
export function liftDoors(f: CxFloor): { x: number; z: number; yaw: number }[] {
  let d = doorsOf.get(f.id);
  if (!d) doorsOf.set(f.id, (d = doorsAround(f)));
  return d;
}
function doorsAround(f: CxFloor): { x: number; z: number; yaw: number }[] {
  return [2, 1, 3, 0]
    .map((k) => DIRS[k])
    .flatMap(({ dx, dz, yaw }) => {
      const [x, z] = [f.core.cx + dx * (f.core.r + DOOR_OUT), f.core.cz + dz * (f.core.r + DOOR_OUT)];
      return clearOn(f, x, z, 0.3) ? [{ x, z, yaw }] : [];
    });
}
/**
 * How far out from the core a ride lets you out, past its door: far enough that the camera behind you is out on the
 * floor, not in the shaft (`ARRIVE_OUT` where the floor's clear that far; else as far as it is: a twin's 18th floor,
 * its flights' rails either side of the core, keeps you near the door, and the view eases round from the shaft there,
 * walk.ts)
 */
export const ARRIVE_OUT = 1.5;
const ARRIVE_STEP = 0.05;
/** How far out from the core along door `d`'s line the floor stays clear (from `DOOR_OUT`; at most `ARRIVE_OUT`) */
function clearOut(f: CxFloor, d: { x: number; z: number }): number {
  const [ux, uz] = [d.x - f.core.cx, d.z - f.core.cz];
  const l = Math.hypot(ux, uz) || 1;
  let out = DOOR_OUT;
  for (let s = DOOR_OUT + ARRIVE_STEP; s <= ARRIVE_OUT + 1e-9; s += ARRIVE_STEP) {
    const [x, z] = [f.core.cx + (ux / l) * (f.core.r + s), f.core.cz + (uz / l) * (f.core.r + s)];
    if (!clearOn(f, x, z, 0.3) || f.stairs.some((q) => inShape(q, x, z))) break;
    out = s;
  }
  return out;
}
/** Where a ride to floor `id` lets you out (`y` over the slab, as walk.ts `placeAt()`): stepped out from its door, facing out */
export function cxArrival(id: string): { x: number; z: number; y: number; yaw: number } {
  const f = cxFloor(id);
  // (the first door, south first, clear all the way out; else the one clear furthest)
  let best = liftDoors(f)[0];
  let most = -1;
  for (const d of liftDoors(f)) {
    const out = clearOut(f, d);
    if (out > most + 1e-9) (most = out), (best = d);
    if (out >= ARRIVE_OUT - 1e-9) break;
  }
  const s = Math.max(most, DOOR_OUT);
  const [ux, uz] = [best.x - f.core.cx, best.z - f.core.cz];
  const l = Math.hypot(ux, uz) || 1;
  return { x: f.core.cx + (ux / l) * (f.core.r + s), z: f.core.cz + (uz / l) * (f.core.r + s), y: f.y - S, yaw: best.yaw };
}

/** How near a floor's height someone's feet are, to be at its lift's doors (not on a flight going by them) */
export const LIFT_LEVEL = 0.3;
/** The prompts on the floors someone `y` high is on the level of: the lifts' doors and the zones' coming-soon spots */
const xz = (p: { x: number; z: number }) => ({ x: p.x, z: p.z });
export function cxPlaces(y: number): { id: string; x: number; z: number; label: string }[] {
  return levelFloors(y).flatMap((f) => {
    const zone = zoneName(f);
    // (and in the grand hall, the arcade's playable cabinets: arcadehall.ts, arcade-ui.ts)
    const play =
      f.id === 'main:p1'
        ? PLAY_CABINETS.map((c) => ({ id: `arcade:${c.id}`, x: c.stand.x, z: c.stand.z, label: cabinet(c.id).name }))
        : f.id === 'main:p2'
          ? FLOOR_STANDS.map((c) => ({ id: `arcade:${c.id}`, x: c.x, z: c.z, label: cabinet(c.id).name }))
          : [
              // (the towers' tables, boards, lanes, machines and cabinets, Phases 8 and 10: gamefloors.ts; the spot's
              // index after the @)
              ...GAME_SPOTS.flatMap((t, k) => (t.tower === f.tower && t.floor === f.index ? [{ id: `arcade:${t.game}@${k}`, ...xz(t.stand), label: cabinet(t.game).name }] : [])),
              // (the laser tag arena's start, on the main tower's T5, Phase 9: lasertag.ts)
              ...(f.tower === 'main' && f.index === TAG_START.floor ? [{ id: 'lasertag', ...xz(tagStart()), label: cabinet('tag').name }] : []),
              // (the free-run's start, on the main tower's T20, Phase 12: freerun.ts)
              ...(f.tower === 'main' && f.index === FREE_FLOORS[0] ? [{ id: 'freerun', ...xz(freeStart()), label: cabinet('run').name }] : []),
              // (the top floors' studio, dance floor, juice bars and photo booth, Phase 14: skyfloors.ts)
              ...SKY_SPOTS.filter((s) => s.tower === f.tower && s.floor === f.index).map((s) => ({ id: s.id, ...xz(s.stand), label: s.label })),
            ];
    // (a lift's doors only stood on its floor: a tower's flights run up past the doors, and halfway up one the floor
    // below's still on your level)
    const doors = Math.abs(y - f.y) < LIFT_LEVEL ? liftDoors(f) : [];
    return [...doors.map((d) => ({ id: `cx-lift:${f.tower}`, x: d.x, z: d.z, label: 'Lift' })), ...(f.spot && zone ? [{ id: `cx-soon:${f.id}`, x: f.spot[0], z: f.spot[1], label: zone }] : []), ...play];
  });
}

/* ---------- The walk camera in the complex ---------- */

type Pt = [number, number];
type CamBox = [number, number, number, number, number, number];
/**
 * What the walk camera bumps into of the podiums, the galleries and the bridges: the podiums' faces over their first
 * floor (open where the galleries meet them on the second), their upper floors' slabs and roofs (the main one's round
 * the open hall), the galleries' and the bridges' floors, roofs and sides (world heights)
 */
export function podiumCamera(): CamBox[] {
  const out: CamBox[] = [];
  const pY = (k: number) => S + PODIUM.plinth + k * PODIUM.floor + 0.012;
  const top = S + PODIUM_H + 0.12;
  const galleryAt = (x: number, z: number) => GALLERIES.some((g) => x >= g.x0 - 0.5 && x <= g.x1 + 0.5 && z >= g.z0 && z <= g.z1);
  for (const rect of [MAIN_PODIUM, PODIUMS.west, PODIUMS.east]) {
    for (const p of facePieces(rect, PODIUM.r, 0.8)) {
      const [mx, mz] = midOf(p);
      out.push([...pieceBox(p, 0.08), top, galleryAt(mx, mz) ? pY(2) - 0.15 : S + P2_H - 0.05]);
    }
    const [x0, z0, x1, z1] = rect;
    const main = rect === MAIN_PODIUM;
    const bands: [number, number, number, number][] = main ? [[x0, z0, x1, z0 + 3.6], [x0, z1 - 3.6, x1, z1], [x0, z0, x0 + 3.6, z1], [x1 - 3.6, z0, x1, z1]] : [rect];
    for (const k of main ? [1, 2] : [2]) for (const b of bands) out.push([...b, pY(k), pY(k) - 0.15]);
    out.push([...rect, top, S + PODIUM_H - 0.04]);
  }
  for (const g of GALLERIES) {
    out.push([g.x0, g.z0, g.x1, g.z1, pY(1), pY(1) - 0.15], [g.x0, g.z0, g.x1, g.z1, top, S + PODIUM_H - 0.04]);
    for (const z of [g.z0, g.z1]) out.push([g.x0, z - 0.06, g.x1, z + 0.06, top, pY(1)]);
  }
  for (const b of BRIDGES)
    for (const sd of [-1, 1]) {
      const [za, zb] = [b.z + sd * (BRIDGE.gap / 2), b.z + sd * (BRIDGE.gap / 2 + BRIDGE.w)].sort((p, q) => p - q);
      const y = S + b.y;
      // (its floor and sides: its roof's too low to keep the camera under, `cameraTop()` keeps it down)
      out.push([b.x0, za, b.x1, zb, y, y - 0.12]);
      for (const z of [za, zb]) out.push([b.x0, z - 0.04, b.x1, z + 0.04, y + BRIDGE.h, y]);
    }
  return out;
}
const PODIUM_CAMERA = podiumCamera();

const SUBS = 6;
/** A turned square's edge in pieces, each piece's box from `y0` to `y1` (skipping where `skip` stands) */
function edgeBoxes(cx: number, cz: number, th: number, H: number, y0: number, y1: number, skip: Shape[]): CamBox[] {
  const out: CamBox[] = [];
  const n = Math.ceil((2 * H) / 0.6);
  for (let k = 0; k < 4; k++) {
    for (let j = 0; j < n; j++) {
      const u0 = -H + (j * 2 * H) / n;
      const at = (u: number): Pt => (k === 0 ? [u, -H] : k === 1 ? [H, u] : k === 2 ? [u, H] : [-H, u]);
      // (a piece only partly over an opening (a sky bridge's door) is cut to what's glass, in sixths: else its box
      // stood in the door and squeezed the camera behind him as he went through)
      let from: number | null = null;
      for (let q = 0; q <= SUBS; q++) {
        const [v0, v1] = [u0 + (q * 2 * H) / n / SUBS, u0 + ((q + 1) * 2 * H) / n / SUBS];
        const m = toWorld(cx, cz, th, ...at((v0 + v1) / 2));
        const glass = q < SUBS && !skip.some((s) => inShape(s, m[0], m[1]));
        if (glass && from === null) from = v0;
        if (!glass && from !== null) {
          const [a, b] = [toWorld(cx, cz, th, ...at(from)), toWorld(cx, cz, th, ...at(v0))];
          out.push([Math.min(a[0], b[0]) - 0.04, Math.min(a[1], b[1]) - 0.04, Math.max(a[0], b[0]) + 0.04, Math.max(a[1], b[1]) + 0.04, y1, y0]);
          from = null;
        }
      }
    }
  }
  return out;
}
/**
 * The free-run's glass panes on a floor of the main tower (freerun.ts) as the camera's boxes, floor to ceiling, in
 * pieces along each: the camera stays on the band behind him, never out past a pane's end looking back through it
 */
function paneBoxes(t: Tower, i: number, y0: number, y1: number): CamBox[] {
  return freeBoxes(t, i, 'pane', () => [y0, y1]);
}
/**
 * The free-run's beams on a floor of the main tower (freerun.ts) as the camera's boxes, the beam's underside to its
 * top (freerun.ts `BEAM_DEEP`): crouched under one, the camera behind him comes in under it instead of
 * riding over it with the beam between it and him (the fourth glitch walk)
 */
function beamBoxes(t: Tower, i: number, y: number): CamBox[] {
  return freeBoxes(t, i, 'beam', (h) => [y + h, y + h + BEAM_DEEP]);
}
/** A kind of the free-run's pieces on a floor as the camera's boxes, in pieces along each (a turned tower's box round a long one is wide) */
function freeBoxes(t: Tower, i: number, kind: 'pane' | 'beam', ys: (h: number) => [number, number]): CamBox[] {
  const out: CamBox[] = [];
  if (t.id !== 'main' || !FREE_FLOORS.includes(i)) return out;
  const th = towerTurn(t, i);
  for (const p of freeFeet(kind).filter((q) => q.floor === i)) {
    const [y0, y1] = ys(p.h);
    const [x0, z0, x1, z1] = p.b;
    const alongX = x1 - x0 >= z1 - z0;
    const len = alongX ? x1 - x0 : z1 - z0;
    const n = Math.max(1, Math.ceil(len / 0.6));
    for (let j = 0; j < n; j++) {
      const [a0, a1] = [j / n, (j + 1) / n];
      const r = alongX ? [x0 + (x1 - x0) * a0, z0, x0 + (x1 - x0) * a1, z1] : [x0, z0 + (z1 - z0) * a0, x1, z0 + (z1 - z0) * a1];
      const c = [toWorld(t.cx, t.cz, th, r[0], r[1]), toWorld(t.cx, t.cz, th, r[2], r[1]), toWorld(t.cx, t.cz, th, r[0], r[3]), toWorld(t.cx, t.cz, th, r[2], r[3])];
      const xs = c.map((q) => q[0]);
      const zs = c.map((q) => q[1]);
      out.push([Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs), y1, y0]);
    }
  }
  return out;
}
/** The lift's house on a roof, how tall (complexinside3d.ts draws it) */
export const LIFT_HOUSE = 1.5;
/** A floor's core (its lift shaft) as the camera's box, floor to `top`: the camera's kept out of the shaft behind you */
const coreBox = (f: CxFloor, top: number): CamBox => [f.core.cx - f.core.r, f.core.cz - f.core.r, f.core.cx + f.core.r, f.core.cz + f.core.r, top, f.y - 0.1];
const camCache = new Map<string, CamBox[]>();
const near: CamBox[] = [];
/**
 * The walk camera's boxes round someone at x, z, `y` high in the complex: up a tower, its floor's glass and ceiling;
 * else the podiums', the galleries' and the bridges' near him
 */
export function cameraAt(x: number, z: number, y: number): CamBox[] {
  const f = y > PODIUM_H ? levelFloors(y).find((q) => (q.index !== null || q.id.endsWith(':roof')) && onFloor(q, x, z)) : undefined;
  // (up on a roof, its lift's house round the core, `LIFT_HOUSE` tall: complexinside3d.ts)
  if (f && f.index === null) {
    let boxes = camCache.get(f.id);
    if (!boxes) camCache.set(f.id, (boxes = [coreBox(f, f.y + LIFT_HOUSE)]));
    return boxes;
  }
  if (!f) {
    near.length = 0;
    for (const b of PODIUM_CAMERA) if (x > b[0] - 4 && x < b[2] + 4 && z > b[1] - 4 && z < b[3] + 4) near.push(b);
    return near;
  }
  let boxes = camCache.get(f.id);
  if (!boxes) {
    const t = TOWERS.find((q) => q.id === f.tower)!;
    const H = t.half;
    const top = f.index! + 1 < t.floors ? towerY(t, f.index! + 1) : roofY(t);
    const reach = H * Math.SQRT2;
    boxes = [...edgeBoxes(t.cx, t.cz, f.turn, H, f.y - 0.1, top, f.over.filter((s) => s.k === 'rr')), [t.cx - reach, t.cz - reach, t.cx + reach, t.cz + reach, top + 0.05, top - 0.12], ...paneBoxes(t, f.index!, f.y - 0.1, top), ...beamBoxes(t, f.index!, f.y), coreBox(f, top)];
    camCache.set(f.id, boxes);
  }
  return boxes;
}
/** How far into a tower from a sky bridge's door the camera's still held under the bridge's roof (it rides behind him, out on the bridge) */
export const BRIDGE_REACH = 1.8;
/**
 * The walk camera's highest on a sky bridge out between the towers (its roof `BRIDGE.h` over the walkway, under where
 * the camera rides): a little under the roof; and in a tower by its door, `BRIDGE_REACH` in, where the camera behind
 * him can be out on the bridge; null anywhere else
 */
export function cameraTop(x: number, z: number, y: number): number | null {
  for (const br of BRIDGES) {
    const fy = S + br.y;
    if (Math.abs(y - fy) > 0.6 || x < br.x0 || x > br.x1) continue;
    for (const sd of [-1, 1] as const) {
      const { za, zb, w, e } = bridgeSpan(br, sd);
      if (z < za - 0.3 || z > zb + 0.3) continue;
      if (x > w(z) - BRIDGE_REACH && x < e(z) + BRIDGE_REACH) return fy + BRIDGE.h - 0.2;
    }
  }
  return null;
}
setCxHooks({ camera: cameraAt, camTop: cameraTop });
