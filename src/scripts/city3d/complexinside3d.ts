/*
 * Inside the Emporium complex, drawn (docs/emporium-plan.md Phase 4; the rules are complexinside.ts): its own chunk,
 * loaded the first time the camera comes near (towers.ts), shown only while it's near. The stairs (treads on a dark
 * spine, glass sides with a steel cap; the openings over them railed on the floor above), the open hall's rails on the
 * mezzanine and the dome gallery, the core's bridges to their lifts, the grand hall's doorways' frames, the lift doors on every floor's core, the roofs'
 * rails and the lifts' houses on them; every floor finished as a hall (the owner's pick): a soft neon edge round it in
 * its zone's colour and its game's spot, a low plinth ringed in light, till the game comes. Nothing written; one
 * batch, a handful of draw calls.
 */
import * as THREE from 'three';
import { Batch, PAL, canvasTex, lit, neon, toon } from './kit';
import { complexGlass } from './podiums';
import { ATRIUM_R, CORE_BRIDGE, CX_FLIGHTS, CX_FLOORS, holeCorners, holed, podY, toWorld, type CxFlight } from './complexinside';
import { LIFT_HOUSE, liftDoors } from './complexlifts';
import { CX_DOORWAYS, PODIUM, TOWERS, doorwayRect } from './complex';
import { SLAB as S } from './world';
import { BENCH, BENCHES, CAB, CLAW, DANCE, DRESS_CABINETS, FLOOR_STRIPS, HISCORE_WALL, HOCKEY, LOUNGE, LOUNGES, PLAY_CABINETS, SNACK_BAR, type CabinetSpot } from './arcadehall';
import { CASE, chuteAt, clawCase } from './claw3d';
import { hallOfFame } from './hallfame3d';
import { poolHall } from './poolhall3d';
import { gameFloors } from './gamefloors3d';
import { miniCourse } from './minigolf3d';
import { droneHangar } from './drone3d';
import { freeCourse } from './freerun3d';
import { simRigs } from './simrig3d';
import { eastFloors } from './eastfloors3d';
import { skyFloors } from './skyfloors3d';
import { theatre } from './theatre3d';
import { laserArena } from './lasertag3d';
import { CABINETS, RIVALS, cabinet } from './arcade';

type Pt = [number, number];
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** A zone's light, by its name (the plan's zones: each its own colour, cycling his palette) */
const ZONE_LIGHT = [PAL.cyan, PAL.magenta, '#7cf4a0', '#ffd36a', '#9a7cff'];

/** Builds it into `g`; the returned check shows it while the camera's within reach of the complex */
export function complexInside(g: THREE.Group, low: boolean): (cam: THREE.Camera) => void {
  const b = new Batch();
  const glass = complexGlass();
  const steel = toon('#2a2f40');
  const tread = toon('#d9dee8');
  const cap = toon('#c9d2e0');
  const door = toon('#4a5070');
  const plinth = toon('#1f2230');
  const lights = new Map<string, THREE.Material>();
  const light = (c: string) => lights.get(c) ?? (lights.set(c, neon(c, 0.7, 1.1)), lights.get(c)!);

  /** A straight piece from a to b (world), `w` wide and `h` high, its bottom at its ends' heights (sloped if they differ) */
  const beam = (a: THREE.Vector3, c: THREE.Vector3, w: number, h: number, mat: THREE.Material) => {
    const d = c.clone().sub(a);
    const len = d.length();
    if (len < 1e-3) return;
    const geo = new THREE.BoxGeometry(w, h, len);
    const m = new THREE.Matrix4().lookAt(V(0, 0, 0), d, V(0, 1, 0));
    geo.applyMatrix4(m).translate((a.x + c.x) / 2, (a.y + c.y) / 2 + h / 2, (a.z + c.z) / 2);
    b.add(geo, mat);
  };
  /** A glass side (`h` high) along a to b with a steel cap on it */
  const rail = (a: THREE.Vector3, c: THREE.Vector3, h = 0.5) => {
    beam(a, c, 0.02, h, glass);
    beam(a.clone().setY(a.y + h), c.clone().setY(c.y + h), 0.05, 0.035, cap);
  };

  /* ----- The stairs, and the openings over them ----- */
  const flight = (f: CxFlight) => {
    const [x0, x1, z0, z1] = f.b;
    const w = (lx: number, lz: number, y: number) => {
      const [x, z] = toWorld(f.cx, f.cz, f.th, lx, lz);
      return V(x, y, z);
    };
    const n = Math.max(6, Math.round((z1 - z0) / 0.28));
    const rise = (f.y1 - f.y0) / n;
    for (let k = 0; k < n; k++) {
      const za = z0 + ((z1 - z0) * k) / n;
      const zb = z0 + ((z1 - z0) * (k + 1)) / n;
      const y = f.y0 + rise * (k + 1);
      const [x, z] = toWorld(f.cx, f.cz, f.th, (x0 + x1) / 2, (za + zb) / 2);
      b.add(new THREE.BoxGeometry(x1 - x0 - 0.04, 0.04, zb - za + 0.02).rotateY(f.th).translate(x, y - 0.02, z), tread);
    }
    // Its spine under the treads, its glass sides
    beam(w((x0 + x1) / 2, z0, f.y0 - 0.12), w((x0 + x1) / 2, z1, f.y1 - 0.12), 0.24, 0.1, steel);
    for (const lx of [x0 + 0.01, x1 - 0.01]) rail(w(lx, z0, f.y0), w(lx, z1, f.y1), 0.55);
    // The opening's edges on the floor above: its sides on from the flight's, its foot end across
    if (holed(f)) {
      const [p0, p1, p2, p3] = holeCorners(f).map(([x, z]) => V(x, f.y1, z));
      rail(p0, p1, 0.55);
      rail(p1, p2, 0.55);
      rail(p3, p0, 0.55);
    }
  };
  for (const f of CX_FLIGHTS) flight(f);

  /* ----- The grand hall's doorways: open, in slim dark frames lit along their heads ----- */
  const sill = S + PODIUM.plinth;
  for (const d of CX_DOORWAYS) {
    const [dx0, dz0, dx1, dz1] = doorwayRect(d, 0);
    const along = d.face === 'n' || d.face === 's';
    const [mx, mz] = [(dx0 + dx1) / 2, (dz0 + dz1) / 2];
    for (const sd of [-1, 1]) b.add(new THREE.BoxGeometry(0.1, 1.46, 0.1).translate(along ? mx + (sd * d.w) / 2 : mx, sill + 0.73, along ? mz : mz + (sd * d.w) / 2), steel);
    b.add(new THREE.BoxGeometry(along ? d.w + 0.16 : 0.18, 0.08, along ? 0.18 : d.w + 0.16).translate(mx, sill + 1.5, mz), steel);
    b.add(new THREE.BoxGeometry(along ? d.w : 0.03, 0.02, along ? 0.03 : d.w).translate(mx, sill + 1.45, mz + (d.face === 's' ? 0.1 : d.face === 'n' ? -0.1 : 0)), light(PAL.cyan));
  }

  /* ----- The open hall's rails on the mezzanine and the dome gallery; the core's bridges over it ----- */
  const main = TOWERS[0];
  const [MX, MZ] = [main.cx, main.cz];
  for (const k of [1, 2]) {
    const y = podY(k);
    const seg = low ? 32 : 56;
    for (let j = 0; j < seg; j++) {
      const [a0, a1] = [(j / seg) * Math.PI * 2, ((j + 1) / seg) * Math.PI * 2];
      const pa: Pt = [MX + Math.cos(a0) * ATRIUM_R, MZ + Math.sin(a0) * ATRIUM_R];
      const pb: Pt = [MX + Math.cos(a1) * ATRIUM_R, MZ + Math.sin(a1) * ATRIUM_R];
      const [mx, mz] = [(pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2];
      // (open at the core's bridge, and on the mezzanine where the grand hall's flight comes up)
      if (Math.abs(mx - MX) < CORE_BRIDGE.w / 2 + 0.05 && mz > MZ) continue;
      if (k === 1 && Math.abs(mz - MZ) < 0.55 && mx < MX) continue;
      rail(V(pa[0], y, pa[1]), V(pb[0], y, pb[1]), 0.55);
    }
    // The bridge to the core's south door: its deck and glass sides
    const len = CORE_BRIDGE.z1 - CORE_BRIDGE.z0;
    b.add(new THREE.BoxGeometry(CORE_BRIDGE.w, 0.12, len).translate(MX, y - 0.065, (CORE_BRIDGE.z0 + CORE_BRIDGE.z1) / 2), steel);
    for (const s of [-1, 1]) rail(V(MX + (s * CORE_BRIDGE.w) / 2, y, CORE_BRIDGE.z0 + 0.25), V(MX + (s * CORE_BRIDGE.w) / 2, y, CORE_BRIDGE.z1 - 0.1), 0.55);
  }

  /* ----- Every floor: its lift doors, its neon edge and its game's spot; the roofs' rails and lift houses ----- */
  for (const f of CX_FLOORS) {
    const roof = f.id.endsWith(':roof');
    const t = TOWERS.find((q) => q.id === f.tower)!;
    const col = ZONE_LIGHT[((f.zone ?? 0) + (f.tower === 'main' ? 0 : f.tower === 'west' ? 2 : 4)) % ZONE_LIGHT.length];
    // (the lift's house up on the roof, round the core)
    if (roof) b.add(new THREE.CylinderGeometry(f.core.r, f.core.r, LIFT_HOUSE, low ? 10 : 18).translate(f.core.cx, f.y + LIFT_HOUSE / 2, f.core.cz), steel);
    for (const d of liftDoors(f)) {
      // (on the core's face: a door between dark posts, its head lit)
      const [ux, uz] = [d.x - f.core.cx, d.z - f.core.cz];
      const l = Math.hypot(ux, uz) || 1;
      const [fx, fz] = [f.core.cx + (ux / l) * (f.core.r + 0.01), f.core.cz + (uz / l) * (f.core.r + 0.01)];
      const ry = Math.atan2(ux, uz);
      b.add(new THREE.BoxGeometry(0.8, 1.15, 0.04).rotateY(ry).translate(fx, f.y + 0.575, fz), door);
      for (const s of [-1, 1]) b.add(new THREE.BoxGeometry(0.07, 1.25, 0.07).rotateY(ry).translate(fx + (s * 0.44 * uz) / l, f.y + 0.625, fz - (s * 0.44 * ux) / l), steel);
      b.add(new THREE.BoxGeometry(0.88, 0.025, 0.03).rotateY(ry).translate(fx + (ux / l) * 0.02, f.y + 1.2, fz + (uz / l) * 0.02), light(col));
    }
    if (f.index !== null || roof) {
      const H = t.half;
      const e = roof ? H - 0.3 : H - 0.2;
      const corner = (sx: number, sz: number) => {
        const [x, z] = toWorld(t.cx, t.cz, f.turn, sx * e, sz * e);
        return V(x, f.y + 0.01, z);
      };
      const ring = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
      for (let k = 0; k < 4; k++) {
        if (roof) rail(ring[k], ring[(k + 1) % 4], 0.6);
        else if (!low) beam(ring[k], ring[(k + 1) % 4], 0.03, 0.012, light(col));
      }
    }
    if (f.spot && !roof) {
      const [x, z] = f.spot;
      b.add(new THREE.CylinderGeometry(0.34, 0.38, 0.22, low ? 10 : 18).translate(x, f.y + 0.11, z), plinth);
      b.add(new THREE.TorusGeometry(0.36, 0.015, 4, low ? 16 : 28).rotateX(Math.PI / 2).translate(x, f.y + 0.23, z), light(col));
    }
  }

  const inside = new THREE.Group();
  inside.name = 'complex-inside';
  arcadeHall(b, low, steel, light);
  floorGames(b, low, steel, glass, light);
  // (the daily board and the hall of fame: hallfame3d.ts, painted again from the save when what they show changes)
  const fame = hallOfFame(b, inside, low, steel, glass, light);
  // (the west tower's pool hall and darts lounge: poolhall3d.ts, the balls and darts moved while a game's on)
  poolHall(b, inside, low, steel, light);
  // (the main tower's lanes, the west's skill alley and retro museum: gamefloors3d.ts, the pins and balls moved in a game)
  gameFloors(b, inside, low, steel, light);
  // (the main tower's hologram mini golf over T11-13: minigolf3d.ts, the ball and the spinners' bars moved in a round)
  miniCourse(b, inside, low, steel, light);
  // (the main tower's drone hangar over T17-19: drone3d.ts, its racks and pad; the race's drone and rings hung outside)
  droneHangar(b, inside, low, steel, light);
  // (the main tower's free-run course over T20-22: freerun3d.ts, its panes, ledges, bars, beams, drops and gates)
  freeCourse(b, low, steel, light, glass);
  // (the east tower's sim rigs over T1-4: simrig3d.ts)
  simRigs(b, low, steel, light);
  // (the east tower's hologram theatre over T5-7: theatre3d.ts, its stages and seats; the show over each played below)
  const show = theatre(b, inside, low, steel, light);
  // (the east tower's rhythm hall over T9-12 and VR rooms over T13-15: eastfloors3d.ts)
  eastFloors(b, low, steel, light);
  // (the towers' top floors, Phase 14: skyfloors3d.ts, the studio, the club, the lounges and the deck; the dance
  // floor's tiles stepped below)
  const club = skyFloors(b, inside, low, steel, light, glass);
  // (the main tower's laser tag arena: lasertag3d.ts, its cover, its shafts' rails, the start's pad)
  laserArena(b, low, glass, cap, light);
  b.build(inside, { cast: false, receive: false });
  // (the claw machine's insides: the plushies and the claw, moved while it's played: claw3d.ts)
  clawCase(inside, low);
  inside.visible = false;
  g.add(inside);
  const reach = 48;
  const at = new THREE.Vector3();
  return (cam) => {
    at.setFromMatrixPosition(cam.matrixWorld);
    inside.visible = Math.hypot(at.x - MX, at.z - MZ) < reach;
    if (inside.visible) {
      fame();
      show(at.y, performance.now() / 1000);
      club(at.y, performance.now() / 1000);
    }
  };
}

/* ----- The grand hall as the arcade (docs/emporium-plan.md Phase 5; where everything stands is arcadehall.ts) ----- */

/** A box `w` across, `h` high, `d` deep, its foot's middle at local (lx, ly, lz) of a thing at x, z turned `ry` */
function placed(b: Batch, x: number, y: number, z: number, ry: number, lx: number, ly: number, lz: number, w: number, h: number, d: number, mat: THREE.Material, tilt = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (tilt) g.rotateX(tilt);
  g.translate(lx, ly + h / 2, lz).rotateY(ry).translate(x, y, z);
  b.add(g, mat);
}
/**
 * The cabinets (the four playable lit in their games' colours, their screens a still of each from one sheet; the rows'
 * dark), the snack bar, the benches, the floor's neon strips, the hi-score wall of made-up names (no numbers), the
 * mezzanine's lounges
 */
function arcadeHall(b: Batch, low: boolean, steel: THREE.Material, light: (c: string) => THREE.Material) {
  const fy = podY(0);
  const body = toon('#16141f');
  const dark = toon('#0f1622');
  // One sheet of the four playable screens (an attract still each, no words), and one of the hi-score wall
  const screens = canvasTex(256, 64, (c) => {
    CABINETS.forEach((cb, i) => {
      const x0 = i * 64;
      const g = c.createLinearGradient(0, 0, 0, 64);
      g.addColorStop(0, '#0b0918');
      g.addColorStop(1, '#1c1240');
      c.fillStyle = g;
      c.fillRect(x0, 0, 64, 64);
      c.fillStyle = cb.colours[0];
      // (each a shape of its game: bricks, roofs, a stack, lanes)
      if (cb.id === 'breaker') for (let r = 0; r < 4; r++) for (let k = 0; k < 6; k++) (c.fillStyle = r % 2 ? cb.colours[1] : cb.colours[0]), c.fillRect(x0 + 4 + k * 9.5, 8 + r * 6, 8, 4);
      if (cb.id === 'runner') for (let k = 0; k < 4; k++) c.fillRect(x0 + k * 17, 40 + ((k * 7) % 12), 13, 24);
      if (cb.id === 'stack') for (let k = 0; k < 6; k++) (c.fillStyle = k % 2 ? cb.colours[1] : cb.colours[0]), c.fillRect(x0 + 18 + (k % 3) * 2, 56 - k * 7, 28 - k * 2, 6);
      if (cb.id === 'dash') {
        c.fillStyle = '#14121c';
        c.fillRect(x0 + 8, 0, 48, 64);
        c.fillStyle = cb.colours[0];
        for (let k = 0; k < 4; k++) c.fillRect(x0 + 19 + (k % 3) * 12, 6 + k * 15, 6, 9);
      }
      c.fillStyle = cb.colours[1];
      c.fillRect(x0 + 28, 50, 8, 6);
    });
  });
  const screenMat = lit(new THREE.MeshBasicMaterial({ map: screens }), 0.95, 1.15);
  const wallTex = canvasTex(512, 256, (c) => {
    c.fillStyle = '#07060f';
    c.fillRect(0, 0, 512, 256);
    CABINETS.forEach((cb, i) => {
      const x0 = 8 + i * 126;
      c.fillStyle = cb.colours[0];
      c.fillRect(x0, 10, 118, 16);
      c.font = 'bold 15px monospace';
      c.textBaseline = 'middle';
      RIVALS.slice(i % 3, (i % 3) + 8).forEach((name, k) => {
        c.fillStyle = k === 0 ? cb.colours[1] : '#f1efe6';
        c.fillText(name, x0 + 10, 44 + k * 26);
        // (a bar a row for its standing: no numbers on a sign)
        c.fillStyle = cb.colours[0];
        c.fillRect(x0 + 62, 40 + k * 26, 48 - k * 5, 8);
      });
    });
  });
  const wallMat = lit(new THREE.MeshBasicMaterial({ map: wallTex }), 0.95, 1.15);

  const cabinetAt = (c: CabinetSpot, play: (typeof CABINETS)[number] | null) => {
    const { x, z, ry } = c;
    // (the body; its sloped top over the screen; the control panel jutting out; the marquee lit along its front)
    placed(b, x, fy, z, ry, 0, 0, 0, CAB.w, CAB.h, CAB.d, body);
    placed(b, x, fy, z, ry, 0, 0.72, CAB.d / 2 + 0.11, CAB.w - 0.04, 0.06, 0.24, body, -0.25);
    placed(b, x, fy, z, ry, 0, CAB.h - 0.02, CAB.d / 2 - 0.02, CAB.w - 0.02, 0.012, 0.04, play ? light(play.colours[0]) : steel);
    if (play) {
      // (its sides striped in its colours, its stick and buttons, its screen a still of its game)
      for (const sx of [-1, 1]) for (const [k, col] of play.colours.entries()) placed(b, x, fy, z, ry, sx * (CAB.w / 2 + 0.004), 0.25 + k * 0.32, 0, 0.006, 0.18, CAB.d - 0.1, toon(col));
      placed(b, x, fy, z, ry, -0.12, 0.79, CAB.d / 2 + 0.12, 0.03, 0.09, 0.03, steel);
      placed(b, x, fy, z, ry, -0.12, 0.88, CAB.d / 2 + 0.12, 0.05, 0.04, 0.05, toon(play.colours[1]));
      for (const [k, col] of play.colours.entries()) placed(b, x, fy, z, ry, 0.06 + k * 0.1, 0.78, CAB.d / 2 + 0.1, 0.045, 0.02, 0.045, toon(col));
      const i = CABINETS.indexOf(play);
      const g = new THREE.PlaneGeometry(CAB.w - 0.16, 0.36);
      const uv = g.attributes.uv as THREE.BufferAttribute;
      for (let v = 0; v < uv.count; v++) uv.setX(v, (i + uv.getX(v)) / 4);
      g.rotateX(-0.12).translate(0, fy + 1.0, CAB.d / 2 + 0.006).rotateY(ry).translate(x, 0, z);
      b.add(g, screenMat);
    } else placed(b, x, fy, z, ry, 0, 0.82, CAB.d / 2 + 0.003, CAB.w - 0.16, 0.36, 0.006, dark);
  };
  for (const c of PLAY_CABINETS) cabinetAt(c, cabinet(c.id));
  for (const c of DRESS_CABINETS) cabinetAt(c, null);

  // The snack bar: its counter (a neon edge along its front), the back counter's panels and a drinks fridge, its stools
  const counter = toon('#2a2433');
  const top = toon('#d9dee8');
  for (const [x0, z0, x1, z1] of SNACK_BAR.counter) {
    b.add(new THREE.BoxGeometry(x1 - x0, 0.52, z1 - z0).translate((x0 + x1) / 2, fy + 0.26, (z0 + z1) / 2), counter);
    b.add(new THREE.BoxGeometry(x1 - x0 + 0.06, 0.04, z1 - z0 + 0.06).translate((x0 + x1) / 2, fy + 0.54, (z0 + z1) / 2), top);
  }
  {
    const [x0, z0, x1] = SNACK_BAR.counter[0];
    b.add(new THREE.BoxGeometry(x1 - x0, 0.02, 0.02).translate((x0 + x1) / 2, fy + 0.46, z0 - 0.012), light(PAL.magenta));
    const [bx0, bz0, bx1, bz1] = SNACK_BAR.back;
    b.add(new THREE.BoxGeometry(bx1 - bx0, 0.5, bz1 - bz0).translate((bx0 + bx1) / 2, fy + 0.25, (bz0 + bz1) / 2), counter);
    // (the menu board over it: panels of colour, no words or prices)
    ['#ffd36a', '#00eaff', '#ff3ea5', '#7cf4a0'].forEach((col, k) => b.add(new THREE.BoxGeometry(0.5, 0.3, 0.02).translate(bx0 + 0.4 + k * 0.6, fy + 0.95, bz1 - 0.02), light(col)));
    b.add(new THREE.BoxGeometry(0.5, 0.95, 0.4).translate(bx1 + 0.3, fy + 0.475, bz1 - 0.2), toon('#3a3f58'));
    b.add(new THREE.BoxGeometry(0.4, 0.75, 0.01).translate(bx1 + 0.3, fy + 0.5, bz1 - 0.405), light('#7fdfff'));
  }
  for (const s of SNACK_BAR.stools) {
    b.add(new THREE.CylinderGeometry(0.03, 0.05, 0.42, 6).translate(s.x, fy + 0.21, s.z), steel);
    b.add(new THREE.CylinderGeometry(0.13, 0.13, 0.05, low ? 8 : 12).translate(s.x, fy + 0.44, s.z), toon(PAL.magenta));
  }
  // Benches
  for (const bn of BENCHES) {
    placed(b, bn.x, fy, bn.z, bn.ry, 0, 0.2, 0, BENCH.w, 0.08, BENCH.d, toon('#2f3448'));
    for (const sx of [-1, 1]) placed(b, bn.x, fy, bn.z, bn.ry, sx * (BENCH.w / 2 - 0.12), 0, 0, 0.06, 0.2, BENCH.d - 0.06, steel);
  }
  // The floor's neon strips, a hair over the hall's floor
  for (const [[x0, z0], [x1, z1]] of FLOOR_STRIPS) {
    const len = Math.hypot(x1 - x0, z1 - z0);
    b.add(new THREE.BoxGeometry(0.035, 0.008, len).rotateY(Math.atan2(x1 - x0, z1 - z0)).translate((x0 + x1) / 2, fy + 0.006, (z0 + z1) / 2), light(PAL.cyan));
  }
  // The hi-score wall high on the core, its frame lit
  {
    const w = HISCORE_WALL;
    const hgt = w.y1 - w.y0;
    const g = new THREE.PlaneGeometry(w.w, hgt).rotateY(w.ry).translate(w.x, fy + w.y0 + hgt / 2, w.z - 0.02);
    b.add(g, wallMat);
    for (const sy of [w.y0 - 0.03, w.y1 + 0.03]) b.add(new THREE.BoxGeometry(w.w + 0.1, 0.04, 0.05).translate(w.x, fy + sy, w.z - 0.03), light(PAL.magenta));
  }
  // The mezzanine's lounges: a low sofa with its back to the hall's wall side, a table in front, looking down
  const py = podY(1);
  for (const l of LOUNGES) {
    placed(b, l.x, py, l.z, l.ry, 0, 0, 0, LOUNGE.w, LOUNGE.h, LOUNGE.d, toon('#2f5546'));
    placed(b, l.x, py, l.z, l.ry, 0, LOUNGE.h, -LOUNGE.d / 2 + 0.08, LOUNGE.w, 0.3, 0.16, toon('#2f5546'));
    placed(b, l.x, py, l.z, l.ry, 0, 0, LOUNGE.d / 2 + 0.32, 0.7, 0.24, 0.36, toon('#1f2230'));
  }
}

/** The mezzanine's floor games (Phase 6; arcadehall.ts): the claw machine's body and glass case, the air hockey table, the dance floor's lit tiles */
function floorGames(b: Batch, low: boolean, steel: THREE.Material, glass: THREE.Material, light: (c: string) => THREE.Material) {
  const fy = podY(1);
  // The claw machine: a cabinet base, its glass case on four posts, a lit marquee over it, the chute in its front left
  {
    const { x, z, w, h } = CLAW;
    const base = toon('#2a2433');
    b.add(new THREE.BoxGeometry(w, CASE.floor, w).translate(x, fy + CASE.floor / 2, z), base);
    b.add(new THREE.BoxGeometry(w - 0.04, 0.01, w - 0.04).translate(x, fy + CASE.floor + 0.004, z), toon('#3a2f58'));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add(new THREE.BoxGeometry(0.04, CASE.top - CASE.floor, 0.04).translate(x + sx * (w / 2 - 0.02), fy + (CASE.floor + CASE.top) / 2, z + sz * (w / 2 - 0.02)), steel);
    for (let k = 0; k < 4; k++) {
      const ry = (k * Math.PI) / 2;
      b.add(new THREE.PlaneGeometry(w - 0.06, CASE.top - CASE.floor).translate(0, 0, w / 2 - 0.02).rotateY(ry).translate(x, fy + (CASE.floor + CASE.top) / 2, z), glass);
    }
    b.add(new THREE.BoxGeometry(w, h - CASE.top, w).translate(x, fy + (CASE.top + h) / 2, z), base);
    b.add(new THREE.BoxGeometry(w + 0.01, 0.025, 0.02).translate(x, fy + h - 0.05, z + w / 2), light('#7cf4a0'));
    b.add(new THREE.BoxGeometry(w + 0.01, 0.025, 0.02).translate(x, fy + CASE.top + 0.02, z + w / 2), light('#ff3ea5'));
    const [cx, cz] = chuteAt();
    b.add(new THREE.BoxGeometry(0.2, 0.012, 0.2).translate(cx, fy + CASE.floor + 0.02, cz), light('#ffd36a'));
    // (its controls on the base's front: a stick and the button)
    b.add(new THREE.BoxGeometry(w - 0.1, 0.06, 0.16).translate(x, fy + CASE.floor - 0.03, z + w / 2 + 0.06), base);
    b.add(new THREE.CylinderGeometry(0.012, 0.012, 0.08, 6).translate(x - 0.12, fy + CASE.floor + 0.04, z + w / 2 + 0.06), steel);
    b.add(new THREE.SphereGeometry(0.025, 8, 6).translate(x - 0.12, fy + CASE.floor + 0.09, z + w / 2 + 0.06), toon('#ff3ea5'));
    b.add(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 10).translate(x + 0.12, fy + CASE.floor + 0.01, z + w / 2 + 0.06), toon('#7cf4a0'));
  }
  // The air hockey table: its legs, its deck in dark blue with a neon rim, the goals in its ends
  {
    const { x, z, w, d, h } = HOCKEY;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add(new THREE.BoxGeometry(0.06, h - 0.06, 0.06).translate(x + sx * (w / 2 - 0.08), fy + (h - 0.06) / 2, z + sz * (d / 2 - 0.08)), steel);
    b.add(new THREE.BoxGeometry(w, 0.08, d).translate(x, fy + h - 0.04, z), toon('#1f2230'));
    b.add(new THREE.BoxGeometry(w - 0.08, 0.005, d - 0.08).translate(x, fy + h + 0.003, z), toon('#163a6a'));
    for (const sz of [-1, 1]) b.add(new THREE.BoxGeometry(w, 0.03, 0.03).translate(x, fy + h + 0.015, z + sz * (d / 2 - 0.015)), light(sz < 0 ? '#ff3ea5' : '#00eaff'));
    for (const sx of [-1, 1]) b.add(new THREE.BoxGeometry(0.03, 0.03, d).translate(x + sx * (w / 2 - 0.015), fy + h + 0.015, z), light('#9a7cff'));
    b.add(new THREE.BoxGeometry(0.006, 0.004, d - 0.1).translate(x, fy + h + 0.007, z), light('#ffffff'));
    // (the mallets and the puck at rest)
    for (const [dx, c] of [[-0.42, '#ffd36a'], [0.42, '#00eaff']] as [number, string][]) b.add(new THREE.CylinderGeometry(0.045, 0.05, 0.03, low ? 8 : 14).translate(x + dx, fy + h + 0.02, z), toon(c));
    b.add(new THREE.CylinderGeometry(0.03, 0.03, 0.008, low ? 8 : 12).translate(x, fy + h + 0.009, z), toon('#f1efe6'));
  }
  // The dance floor: a square of tiles in his colours, lit, a hair over the mezzanine's floor
  {
    const n = low ? 4 : 6;
    const t = DANCE.size / n;
    // (painted, not lit: a whole floor of light would wash out; a thin neon edge round it)
    const cols = ['#8a2a6a', '#1f6a7a', '#4a3a8a', '#2f6a4a'];
    for (let i = 0; i < n; i++)
      for (let k = 0; k < n; k++) {
        const x = DANCE.x - DANCE.size / 2 + (i + 0.5) * t;
        const z = DANCE.z - DANCE.size / 2 + (k + 0.5) * t;
        b.add(new THREE.BoxGeometry(t - 0.04, 0.008, t - 0.04).translate(x, fy + 0.006, z), toon(cols[(i + k * 2) % cols.length]));
      }
    for (const [dx, dz, w, d] of [[0, -1, 1, 0], [0, 1, 1, 0], [-1, 0, 0, 1], [1, 0, 0, 1]] as [number, number, number, number][])
      b.add(new THREE.BoxGeometry(w * DANCE.size + 0.04, 0.01, d * DANCE.size + 0.04).translate(DANCE.x + (dx * DANCE.size) / 2, fy + 0.008, DANCE.z + (dz * DANCE.size) / 2), light('#ff3ea5'));
    b.add(new THREE.BoxGeometry(DANCE.size + 0.06, 0.006, DANCE.size + 0.06).translate(DANCE.x, fy + 0.002, DANCE.z), toon('#14121c'));
  }
}
