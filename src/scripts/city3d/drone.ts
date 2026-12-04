/*
 * The drone hangar and its race (docs/emporium-plan.md Phase 12, the owner's calls, 2026-12-03: the drone flies out of
 * the hangar's doors on main T17-19 on flying's own controls, through rings round the three towers against the clock).
 * DOM-free (on `DOM_FREE`), seeded, tested in tests/drone.test.ts; drawn by drone3d.ts (the hangar into the inside's
 * batch, the drone and the rings while a race is on), run by arcade-ui.ts in its `3d` mode.
 *
 * - **The hangar**: main T17-19 (`HANGAR_FLOORS`), the drones on their racks; on T17 the launch pad by the hangar's
 *   doors, an opening in the glass of the plate's north face (`DOOR`, towers.ts cuts the glass there), a rail across
 *   it at the floor (you never walk out). You stand at the pad's rail to fly (`droneStand()`).
 * - **The controls** are flying's helicopter's (keymap.ts `plane`): A / D (←/→) turn it, W / S (↑/↓) fly it ahead
 *   and back, Shift / Space up, C / Q down; let go and it holds where it is. It's quick but it eases into its speed.
 * - **Collisions are soft**, as flying's are: it slides off the towers (each floor's square, turned with it, up to
 *   the crowns), the sky bridges, never below the city's roofs (`FLOOR_Y`) or out of the race's box; inside the
 *   hangar its walls, floor and ceiling, out only through the doors. No damage, no crash.
 * - **The race**: through `RINGS` in order (the next one lit), from the doors round the west tower, past the main
 *   tower's scoreboard, round the east tower and over the top back to the doors, against the clock. A ring counts
 *   when the drone goes through it the way it faces. Finished: points by the time (`raceScore()`); out of time
 *   (`LIMIT`): a hundred a ring.
 */
import { arcadeRng, type ArcadeInput, type ArcadeRules, type ChipEv } from './arcade';
import { BRIDGE, BRIDGES, CROWN_H, HANGAR_DOOR, TOWERS, towerFloorY, towerRoof, towerTurn, type Tower } from './complex';
import { toLocal, toWorld, towerY } from './complexplan';
import { SLAB as S } from './world';

type V3 = { x: number; y: number; z: number };
const main = TOWERS.find((t) => t.id === 'main')!;

/** The hangar's floors (0-based: T17-19); the launch floor, its doors on the plate's north face (local −z) */
export const HANGAR_FLOORS = [16, 17, 18];
export const LAUNCH = HANGAR_DOOR.floor;
export const DOOR = HANGAR_DOOR;
const H = main.half;
/** The launch pad on the plate (by the doors, in from them), where you stand (behind its rail) */
export const PAD: [number, number] = [0, -H + 1.25];
export const hangarY = (i: number) => towerY(main, i);
export const hangarTurn = (i: number) => towerTurn(main, i);
export const onHangar = (i: number, lx: number, lz: number) => toWorld(main.cx, main.cz, hangarTurn(i), lx, lz);
/** The racks along the side walls (on every hangar floor): out from the wall to `x0`, along it to ±`z` */
export const RACK = { x0: 5.45, x1: 6.1, z: 3.2 } as const;
/** The pad's rail you stand behind (x0, z0, x1, z1 on the plate) */
export const PAD_RAIL: [number, number, number, number] = [PAD[0] + 0.55, PAD[1] + 0.95, PAD[0] + 1.75, PAD[1] + 0.99];
type Rect = [number, number, number, number];
/** The racks' footprints, floor by floor (x0, z0, x1, z1) */
export function rackFeet(): { floor: number; b: Rect }[] {
  return HANGAR_FLOORS.flatMap((floor) => [
    { floor, b: [-RACK.x1, -RACK.z, -RACK.x0, RACK.z] as Rect },
    { floor, b: [RACK.x0, -RACK.z, RACK.x1, RACK.z] as Rect },
  ]);
}
/** What stops you in the hangar: the racks, the pad's rail */
export function hangarFeet(): { floor: number; b: Rect }[] {
  return [...rackFeet(), { floor: LAUNCH, b: PAD_RAIL }];
}

/** The drone's radius (tiles), its speeds (ahead, back, up, down: tiles a second), how quick it turns and eases */
export const DRONE = { r: 0.32, ahead: 8, back: 4, up: 4.5, down: 4, turn: 1.9, ease: 2.6 } as const;
/** Never lower than the city's roofs outside the complex; the race's box (x0, z0, x1, z1, top) */
export const FLOOR_Y = S + 14;
export const BOX = [-22, 2, 82, 60, S + 66] as const;
/** The race's time limit (seconds) and a ring's radius */
export const LIMIT = 150;
export const RING_R = 1.7;

/* ---------- The towers as solids ---------- */

const floorOf = (t: Tower, y: number) => Math.max(0, Math.min(t.floors - 1, Math.floor((y - S - towerFloorY(t, 0)) / t.fh)));
const topOf = (t: Tower) => S + towerRoof(t) + CROWN_H;
/** Inside the hangar's room on the launch floor (with `m` to spare), in its plate's frame */
export function inHangar(x: number, y: number, z: number, m = 0): boolean {
  const y0 = hangarY(LAUNCH);
  if (y < y0 || y > y0 + main.fh) return false;
  const [lx, lz] = toLocal(main.cx, main.cz, hangarTurn(LAUNCH), x, z);
  return Math.abs(lx) < H - m && Math.abs(lz) < H - m;
}
/** In the doors' opening (crossing the face there): its local x within the doors, at their height */
function inDoor(lx: number, y: number, r: number): boolean {
  const y0 = hangarY(LAUNCH);
  return Math.abs(lx) < DOOR.w / 2 - r && y > y0 + r && y < y0 + DOOR.h - r * 0.5;
}

/** The drone pushed out of what it's in (the towers, the bridges, the hangar's walls, the floor and the box) */
export function collide(p: V3, v: V3, r = DRONE.r): boolean {
  let hit = false;
  const [bx0, bz0, bx1, bz1, top] = BOX;
  if (p.x < bx0) (p.x = bx0), (v.x = Math.max(0, v.x)), (hit = true);
  if (p.x > bx1) (p.x = bx1), (v.x = Math.min(0, v.x)), (hit = true);
  if (p.z < bz0) (p.z = bz0), (v.z = Math.max(0, v.z)), (hit = true);
  if (p.z > bz1) (p.z = bz1), (v.z = Math.min(0, v.z)), (hit = true);
  if (p.y > top) (p.y = top), (v.y = Math.min(0, v.y));
  // Inside the hangar: its floor, ceiling and walls, out only through the doors
  const y0 = hangarY(LAUNCH);
  const [hx, hz] = toLocal(main.cx, main.cz, hangarTurn(LAUNCH), p.x, p.z);
  const inRoom = Math.abs(hx) < H && Math.abs(hz) < H && p.y > y0 - 0.2 && p.y < y0 + main.fh;
  if (inRoom) {
    let [lx, lz] = [hx, hz];
    if (p.y < y0 + r) (p.y = y0 + r), (v.y = Math.max(0, v.y));
    if (p.y > y0 + main.fh - 0.15 - r) (p.y = y0 + main.fh - 0.15 - r), (v.y = Math.min(0, v.y));
    const e = H - 0.2 - r;
    const out = lz < -e && inDoor(lx, p.y, r);
    if (!out) {
      // (the racks along the side walls)
      const ex = Math.abs(lz) < RACK.z + r ? RACK.x0 - r : e;
      if (Math.abs(lx) > ex) (lx = Math.sign(lx) * ex), (hit = true);
      if (Math.abs(lz) > e) (lz = Math.sign(lz) * e), (hit = true);
    } else lx = Math.max(-(DOOR.w / 2 - r), Math.min(DOOR.w / 2 - r, lx));
    // (the core)
    const cr = main.half * 0.24 + r;
    const d = Math.hypot(lx, lz);
    if (d < cr) [lx, lz] = d < 1e-6 ? [0, -cr] : [(lx / d) * cr, (lz / d) * cr];
    if (lx !== hx || lz !== hz) {
      [p.x, p.z] = toWorld(main.cx, main.cz, hangarTurn(LAUNCH), lx, lz);
      v.x *= 0.5;
      v.z *= 0.5;
    }
    return hit;
  }
  if (p.y < FLOOR_Y && !nearDoor(p)) (p.y = FLOOR_Y), (v.y = Math.max(0, v.y));
  // The towers: each floor's square turned with it, up to the crowns
  for (const t of TOWERS) {
    if (p.y > topOf(t) + r || Math.hypot(p.x - t.cx, p.z - t.cz) > t.half * 1.5 + r) continue;
    const i = floorOf(t, p.y);
    const th = towerTurn(t, i);
    let [lx, lz] = toLocal(t.cx, t.cz, th, p.x, p.z);
    const e = t.half + 0.1 + r;
    if (Math.abs(lx) >= e || Math.abs(lz) >= e) continue;
    // (the doors: into the hangar there)
    if (t === main && i === LAUNCH && inDoor(lx, p.y, r) && lz < 0) continue;
    // (out the nearest face, a slide along it)
    const [dx, dz] = [e - Math.abs(lx), e - Math.abs(lz)];
    if (dx < dz) lx = Math.sign(lx) * e;
    else lz = Math.sign(lz) * e;
    [p.x, p.z] = toWorld(t.cx, t.cz, th, lx, lz);
    const [nx, nz] = dx < dz ? toWorldDir(th, Math.sign(lx), 0) : toWorldDir(th, 0, Math.sign(lz));
    const vn = v.x * nx + v.z * nz;
    if (vn < 0) (v.x -= vn * nx), (v.z -= vn * nz);
    hit = true;
  }
  // The sky bridges: boxes between the towers
  for (const br of BRIDGES) {
    const [z0, z1] = [br.z - BRIDGE.gap / 2 - BRIDGE.w - r, br.z + BRIDGE.gap / 2 + BRIDGE.w + r];
    const [y0b, y1b] = [S + br.y - 0.15 - r, S + br.y + BRIDGE.h + 0.1 + r];
    if (p.x < br.x0 || p.x > br.x1 || p.z < z0 || p.z > z1 || p.y < y0b || p.y > y1b) continue;
    const [du, dd] = [y1b - p.y, p.y - y0b];
    if (du < dd) (p.y = y1b), (v.y = Math.max(0, v.y));
    else (p.y = y0b), (v.y = Math.min(0, v.y));
    hit = true;
  }
  return hit;
}
/** A direction on a turned plate in the world */
function toWorldDir(th: number, lx: number, lz: number): [number, number] {
  const [ox, oz] = toWorld(0, 0, th, 0, 0);
  const [x, z] = toWorld(0, 0, th, lx, lz);
  return [x - ox, z - oz];
}
/** Just outside the doors (where it may be lower than the roofs' line: it's up the tower) */
function nearDoor(p: V3): boolean {
  const [lx, lz] = toLocal(main.cx, main.cz, hangarTurn(LAUNCH), p.x, p.z);
  return Math.abs(lx) < 4 && lz < 0 && lz > -H - 4 && p.y > hangarY(LAUNCH) - 1;
}

/* ---------- The course ---------- */

export interface Ring {
  at: V3;
  /** The way it's flown through (a unit vector, level) */
  dir: [number, number];
}
/** The doors' middle outside and the way out (level) */
export function doorOut(d: number, up = 0.62): V3 {
  const [x, z] = onHangar(LAUNCH, 0, -H - d);
  return { x, y: hangarY(LAUNCH) + up, z };
}
const W = (x: number, y: number, z: number): V3 => ({ x, y: S + y, z });
/** The waypoints the rings stand on: out of the doors, round the west tower, past the scoreboard, round the east one, over the top, back */
const PATH: V3[] = [
  doorOut(3.5),
  W(15.5, 29.5, 17),
  W(5, 27, 15.5),
  W(-7, 25, 27),
  W(2, 23, 42.5),
  W(18.6, 22.5, 42),
  W(30, 25, 45),
  W(41.4, 28.5, 42),
  W(55, 32, 44),
  W(66.5, 36, 31),
  W(56, 40, 15.5),
  W(42, 44, 14),
  W(30, 46, 13),
  W(18, 42, 16),
  W(21.5, 35.5, 18.5),
  doorOut(2.6),
];
export const RINGS: Ring[] = PATH.map((at, k) => {
  const [a, b] = [PATH[Math.max(0, k - 1)], PATH[Math.min(PATH.length - 1, k + 1)]];
  const [dx, dz] = k === PATH.length - 1 ? [-(a.x - at.x), -(a.z - at.z)] : [b.x - a.x, b.z - a.z];
  // (the last, at the doors: flown back in toward them)
  const l = Math.hypot(dx, dz) || 1;
  return { at, dir: k === PATH.length - 1 ? (() => { const [ix, iz] = toWorldDir(hangarTurn(LAUNCH), 0, 1); return [ix, iz] as [number, number]; })() : [dx / l, dz / l] };
});

/** Through ring `g` between two points this step (crossing its plane the way it faces, inside its radius) */
export function through(g: Ring, a: V3, b: V3): boolean {
  const sa = (a.x - g.at.x) * g.dir[0] + (a.z - g.at.z) * g.dir[1];
  const sb = (b.x - g.at.x) * g.dir[0] + (b.z - g.at.z) * g.dir[1];
  if (!(sa < 0 && sb >= 0)) return false;
  const k = sa / (sa - sb);
  const [x, y, z] = [a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k];
  return Math.hypot(x - g.at.x, y - g.at.y, z - g.at.z) < RING_R;
}

/* ---------- The race ---------- */

export interface State {
  rng: () => number;
  phase: 'fly' | 'done' | 'over';
  pos: V3;
  vel: V3;
  yaw: number;
  /** Its tilt (the view's): forward and to the side */
  pitch: number;
  roll: number;
  /** The next ring; the clock; the finished time */
  next: number;
  t: number;
  time: number;
  /** The pause after the finish */
  wait: number;
  ev: ChipEv[];
  hud: string;
}
/** Points for a finish in `time` seconds, or for the rings got out of time */
export const raceScore = (time: number | null, rings: number) => (time === null ? rings * 100 : Math.max(2000, Math.round(12000 - time * 100)));
/** Where it starts: on the pad, facing out of the doors */
export function launchPose(): { pos: V3; yaw: number } {
  const [x, z] = onHangar(LAUNCH, PAD[0], PAD[1] - 0.45);
  const [ox, oz] = toWorldDir(hangarTurn(LAUNCH), 0, -1);
  return { pos: { x, y: hangarY(LAUNCH) + 0.45, z }, yaw: Math.atan2(ox, oz) };
}
export function createDrone(seed: number): State {
  const { pos, yaw } = launchPose();
  const s: State = { rng: arcadeRng(seed), phase: 'fly', pos, vel: { x: 0, y: 0, z: 0 }, yaw, pitch: 0, roll: 0, next: 0, t: 0, time: 0, wait: 0, ev: [], hud: '' };
  hud(s);
  return s;
}
function hud(s: State) {
  const clock = (v: number) => `${Math.floor(v / 60)}:${String(Math.floor(v % 60)).padStart(2, '0')}`;
  s.hud = s.phase === 'fly' ? `Ring ${Math.min(RINGS.length, s.next + 1)} of ${RINGS.length} · ${clock(s.t)}` : s.phase === 'done' || s.next >= RINGS.length ? `Finished · ${clock(s.time)}` : `Out of time · ${s.next} rings`;
}
/** The drone a step on: its controls (the helicopter's), its ease into them, the solids, the rings */
export function stepDrone(s: State, input: ArcadeInput & { sink?: boolean }, dt: number) {
  s.ev.length = 0;
  if (s.phase === 'over') return;
  if (s.phase === 'done') {
    s.wait += dt;
    if (s.wait > 1.2) s.phase = 'over';
    hud(s);
    return;
  }
  s.t += dt;
  const turn = (input.left ? 1 : 0) - (input.right ? 1 : 0);
  const stick = (input.up ? 1 : 0) - (input.down ? 1 : 0);
  const lever = (input.action ? 1 : 0) - (input.sink ? 1 : 0);
  s.yaw += turn * DRONE.turn * dt;
  const [fx, fz] = [Math.sin(s.yaw), Math.cos(s.yaw)];
  const sp = stick > 0 ? DRONE.ahead : DRONE.back;
  const want = { x: fx * stick * sp, y: lever > 0 ? DRONE.up : lever < 0 ? -DRONE.down : 0, z: fz * stick * sp };
  const k = Math.min(1, DRONE.ease * dt);
  const prevV = { ...s.vel };
  s.vel.x += (want.x - s.vel.x) * k;
  s.vel.y += (want.y - s.vel.y) * k * 1.6;
  s.vel.z += (want.z - s.vel.z) * k;
  // (the tilt: into its acceleration, as a quad leans)
  const ax = (s.vel.x - prevV.x) / Math.max(dt, 1e-3);
  const az = (s.vel.z - prevV.z) / Math.max(dt, 1e-3);
  const fwdA = ax * fx + az * fz;
  s.pitch += (Math.max(-0.45, Math.min(0.45, fwdA * 0.05 + stick * 0.18)) - s.pitch) * Math.min(1, 6 * dt);
  s.roll += (turn * -0.3 - s.roll) * Math.min(1, 6 * dt);
  const a = { ...s.pos };
  s.pos.x += s.vel.x * dt;
  s.pos.y += s.vel.y * dt;
  s.pos.z += s.vel.z * dt;
  if (collide(s.pos, s.vel) && Math.hypot(s.vel.x, s.vel.z) > 2) s.ev.push('hit');
  // The rings in order
  const g = RINGS[s.next];
  if (g && through(g, a, s.pos)) {
    s.next++;
    s.ev.push(s.next >= RINGS.length ? 'score' : 'blip');
    if (s.next >= RINGS.length) {
      s.time = s.t;
      s.phase = 'done';
    }
  }
  if (s.phase === 'fly' && s.t >= LIMIT) {
    s.phase = 'done';
    s.ev.push('lose');
  }
  hud(s);
}
export const rules: ArcadeRules<State> = {
  w: 320,
  h: 180,
  create: createDrone,
  step: stepDrone,
  score: (s) => (s.phase === 'fly' ? s.next * 100 : raceScore(s.next >= RINGS.length ? s.time : null, s.next)),
  over: (s) => s.phase === 'over',
};

/* ---------- Where you stand, the camera ---------- */

/** Where you stand to fly: behind the pad's rail, facing the doors */
export function droneStand(): { x: number; z: number; y: number; yaw: number } {
  const [lx, lz] = [PAD[0] + 1.1, PAD[1] + 1.3];
  const [x, z] = onHangar(LAUNCH, lx, lz);
  const [tx, tz] = onHangar(LAUNCH, PAD[0], PAD[1] - 2);
  return { x, z, y: hangarY(LAUNCH), yaw: Math.atan2(-(tx - x), -(tz - z)) };
}
/** The chase camera behind the drone, a little over it; in the hangar, kept inside its room */
export function droneView(pos: V3, yaw: number): { eye: V3; at: V3 } {
  const [fx, fz] = [Math.sin(yaw), Math.cos(yaw)];
  const eye = { x: pos.x - fx * 2.4, y: pos.y + 0.8, z: pos.z - fz * 2.4 };
  if (inHangar(pos.x, pos.y, pos.z, 0)) {
    const y0 = hangarY(LAUNCH);
    eye.y = Math.min(eye.y, y0 + main.fh - 0.25);
    const [lx, lz] = toLocal(main.cx, main.cz, hangarTurn(LAUNCH), eye.x, eye.z);
    const e = H - 0.35;
    [eye.x, eye.z] = toWorld(main.cx, main.cz, hangarTurn(LAUNCH), Math.max(-e, Math.min(e, lx)), Math.max(-e, Math.min(e, lz)));
  }
  return { eye, at: { x: pos.x + fx * 3, y: pos.y + 0.1, z: pos.z + fz * 3 } };
}
