/*
 * The Emporium complex's centre (docs/emporium-plan.md Phase 3; where everything stands is complex.ts): the main
 * podium with the grand front over the plaza, the glass dome over the grand hall, the three twisting glass towers (the
 * old Emporium's design, far bigger: the main one the skyline's tallest, the twins turning the other way), their
 * crowns, the sky bridges between them, the glass galleries across the closed streets; the show: the LED scoreboard up
 * the main tower's face, the equaliser up its corners and edges, the orbiting hologram billboards, and Degen's
 * hologram dancing on its crown. The Emporium's spot is the grand front.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { nearGate } from './nearby';
import { Batch, FONT_DISPLAY, PAL, canvasTex, fx, glowMat, lit, liveTex, neon, neonSign, occlude, toon } from './kit';
import { PLAYER, createDegen, idlePose } from './character';
import { CROWD_PACK, loadMocap } from './mocap-load';
import { createCapturePlayer, type CapturePlayer } from './captureplay';
import { SLAB as S, addLamp } from './world';
import type { Idle, LandmarkCtx, Spot } from './landmarks';
import { V, sign, signMat, spot, unitBox } from './landmark-kit';
import { SHOWS, WALL_W, drawWall, holoMaterial } from './emporium';
import { CEILING_STEP, FLOOR_STEP, ceilingPanels, floorTiles, tileUv } from './cxfinish';
import { band, complexGlass, galleryEnd, outline, offset, plate, strip } from './podiums';
import { CX_FLIGHTS, CX_GLASS, CX_VOIDS, holeCorners, holed, podY, toLocal, toWorld } from './complexplan';
import {
  BRIDGE,
  BRIDGES,
  bridgeSpan,
  CX_DOORWAYS,
  CROWN_H,
  DOME,
  EMPORIUM_DOOR,
  GALLERIES,
  HANGAR_DOOR,
  HOLO_TOP,
  MAIN_PODIUM,
  PODIUM,
  PODIUM_H,
  TOWERS,
  doorwayRect,
  towerFloorY,
  towerRoof,
  towerTurn,
  type Tower,
} from './complex';
import { PLANT, SOIL, STONE } from './palette';

/**
 * The main tower's floors by what they'll hold (the plan's table, provisional): each zone's tint, seen through the
 * glass on its floors (the insides come in Phase 4 on); 0-based floor numbers, T1 is 0
 */
const MAIN_ZONES: [number, number, string][] = [
  [0, 4, '#5a2a6a'],
  [4, 7, '#6a2a2a'],
  [7, 8, '#2a5a5a'],
  [8, 10, '#6a4a22'],
  [10, 13, '#3a5a2a'],
  [13, 15, '#6a5a22'],
  [15, 16, '#2a5a5a'],
  [16, 19, '#22503a'],
  [19, 22, '#5a2a2a'],
  [22, 25, '#4a2a6a'],
  [25, 31, '#2a3a6a'],
  [31, 34, '#3a4a5a'],
];
const TWIN_ZONES: [number, number, string][] = [
  [0, 4, '#5a3a22'],
  [4, 7, '#5a2a3a'],
  [7, 8, '#2a5a5a'],
  [8, 12, '#4a2a5a'],
  [12, 15, '#3a4a2a'],
  [15, 16, '#2a5a5a'],
  [16, 22, '#2a3a6a'],
];

/** The made-up titles on the orbiting billboards (the games' to come: no words but these, no numbers) */
const BILLBOARDS = ['NEON RUNNER', 'PULSE BREAKER', 'TRENCH DASH', 'SKY STACK', 'GAME ON', 'INSERT COIN'];

/** The complex's centre, from buildLandmarks(): the Emporium's spot */
export function complexCentre(scene: THREE.Scene, ctx: LandmarkCtx, crowd: Idle[]): Spot {
  const low = ctx.low;
  const n = low ? 3 : 6;
  const r = PODIUM.r;
  const glass = complexGlass();
  const main = TOWERS[0];
  const sp = spot(scene, 'emporium', V(EMPORIUM_DOOR.x, 2.2, EMPORIUM_DOOR.z + 1.4), 12, V(EMPORIUM_DOOR.x, PODIUM_H + DOME.h + 2.6, MAIN_PODIUM[3] - 2));
  const g = sp.group;
  const b = new Batch();
  const glassB = new Batch();
  const slabEdge = toon('#e4ebf4');
  const fin = toon('#2a2f40');
  const plinth = toon('#1f2230');
  const floorIn = toon('#8b98b5', { map: floorTiles() });
  const roofTop = toon('#2a2d3c');
  const holoCyan = neon(PAL.cyan, 0.9, 1.2);
  const holoMagenta = neon(PAL.magenta, 0.9, 1.2);
  const planterMat = toon(STONE.edge);
  const soil = toon(SOIL.bed);
  const shrubs = [toon(PLANT.shrub), toon(PLANT.shrubDark), toon(PLANT.clipped)];

  /* ----- The main podium: as the side ones, its grand front on the plaza ----- */
  const [x0, z0, x1, z1] = MAIN_PODIUM;
  const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  const face = outline(MAIN_PODIUM, r, n);
  const plinthTop = S + PODIUM.plinth;
  band(b, offset(face, MAIN_PODIUM, r, 0.02), S, plinthTop, 0.06, plinth);
  // (open at the grand hall's doorways, and where the galleries meet it on the mezzanine: Phase 4, walked)
  const inDoor = (x: number, z: number) => CX_DOORWAYS.some((d) => {
    const [a0, b0, a1, b1] = doorwayRect(d, 0.3);
    return x > a0 && x < a1 && z > b0 && z < b1;
  });
  for (let k = 0; k < PODIUM.floors; k++) {
    const y0 = plinthTop + k * PODIUM.floor;
    strip(glassB, face, y0 + 0.1, y0 + PODIUM.floor - 0.06, glass, k === 0 ? inDoor : k === 1 ? galleryEnd : undefined);
  }
  for (let k = 0; k <= PODIUM.floors; k++) {
    const y = plinthTop + k * PODIUM.floor;
    band(b, offset(face, MAIN_PODIUM, r, 0.006), y - 0.06, y + 0.1, 0.1, slabEdge);
  }
  const holoAt = offset(face, MAIN_PODIUM, r, 0.11);
  band(b, holoAt, plinthTop + PODIUM.floor - 0.1, plinthTop + PODIUM.floor - 0.08, 0.012, holoCyan);
  band(b, holoAt, PODIUM_H - 0.1, PODIUM_H - 0.08, 0.012, holoMagenta);
  // (fins on the north and the sides; the grand front is glass end to end)
  const finAt = (x: number, z: number, ry: number) => b.add(new THREE.BoxGeometry(0.06, PODIUM_H - PODIUM.plinth, 0.12).rotateY(ry).translate(x, plinthTop + (PODIUM_H - PODIUM.plinth) / 2, z), fin);
  for (let x = x0 + r + 0.6; x < x1 - r - 0.3; x += 1.2) if (!inDoor(x, z0)) finAt(x, z0 - 0.06, 0);
  for (let z = z0 + r + 0.6; z < z1 - r - 0.3; z += 1.2) for (const x of [x0 - 0.06, x1 + 0.06]) if (!inDoor(x, z) && !galleryEnd(x, z)) finAt(x, z, Math.PI / 2);
  // Inside, through the glass: the grand hall's floor, the mezzanine, the dome gallery's ring
  const inner = offset(face, MAIN_PODIUM, r, -0.08);
  for (let k = 0; k < PODIUM.floors; k++) {
    const y = plinthTop + k * PODIUM.floor;
    if (k === 0) b.add(tileUv(plate(inner, y + 0.012), FLOOR_STEP), floorIn);
    else {
      // (the upper floors a ring round the hall, open over its middle under the dome)
      const ringPts = offset(face, MAIN_PODIUM, r, -0.08);
      const hole = outline([cx - 5.5, cz - 5.5, cx + 5.5, cz + 5.5], 5.5, n);
      const shape = new THREE.Shape(ringPts.map(([x, z]) => new THREE.Vector2(x, -z)));
      shape.holes.push(new THREE.Path(hole.map(([x, z]) => new THREE.Vector2(x, -z))));
      for (const f of CX_FLIGHTS) if (f.upper === (k === 1 ? 'main:p2' : 'main:p3') && holed(f)) shape.holes.push(new THREE.Path(holeCorners(f).map(([x, z]) => new THREE.Vector2(x, -z))));
      const ring = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
      b.add(tileUv(ring, FLOOR_STEP).translate(0, y + 0.012, 0), floorIn);
    }
  }
  // The grand front: wide steps along the plaza, a long glass canopy edged in light, the doors, the Emporium's sign
  // and his logo over them
  for (let k = 0; k < 3; k++) b.box(x0 + r + 0.4 - k * 0.3, S, z1 + 0.1 + k * 0.32, x1 - x0 - 2 * r - 0.8 + k * 0.6, 0.2 - k * 0.065, 0.36, toon(k % 2 ? '#3a3e52' : '#2f3345'));
  b.box(x0 + r, plinthTop + PODIUM.floor + 0.1, z1, x1 - x0 - 2 * r, 0.05, 1.8, fin);
  glassB.add(new THREE.BoxGeometry(x1 - x0 - 2 * r - 0.04, 0.02, 1.76).translate(cx, plinthTop + PODIUM.floor + 0.17, z1 + 0.9), glass);
  b.box(x0 + r, plinthTop + PODIUM.floor + 0.09, z1 + 1.78, x1 - x0 - 2 * r, 0.025, 0.025, holoCyan);
  // (the doorways open in the glass, Phase 4: their frames are the inside's, complexinside3d.ts)
  g.add(sign(signMat(neonSign('THE EMPORIUM', PAL.cyan, { board: null }), 1, 1.6, 0.02), 7.2, 1.8, cx, plinthTop + PODIUM.floor + 1.05, z1 + 0.05));
  {
    const lw = 4.2;
    const lh = lw * (494 / 729);
    const logo = new THREE.Mesh(new THREE.PlaneGeometry(lw, lh), lit(new THREE.MeshBasicMaterial({ map: ctx.logo, transparent: true, alphaTest: 0.04, side: THREE.DoubleSide }), 1, 1.25));
    logo.position.set(cx, PODIUM_H + 0.35 + lh / 2, z1 - 0.3);
    occlude(logo, ctx.logo);
    g.add(fx(logo));
  }
  // The main tower's core, down through the grand hall to its floor (its lifts: complexinside.ts)
  b.add(new THREE.CylinderGeometry(main.half * 0.24, main.half * 0.24, PODIUM_H + 0.1 - PODIUM.plinth, low ? 10 : 18).translate(cx, plinthTop + (PODIUM_H + 0.1 - PODIUM.plinth) / 2, cz), toon('#3a3f58'));
  // Planters at its feet: along the north face and the sides, either side of their doors (the south is the steps')
  for (const [a0, b0, a1, b1] of [
    [x0 + r, z0 - 0.55, cx - 0.9, z0],
    [cx + 0.9, z0 - 0.55, x1 - r, z0],
    [x0 - 0.55, z0 + r, x0, cz - 3.4],
    [x1, z0 + r, x1 + 0.55, cz - 3.4],
  ] as [number, number, number, number][]) {
    b.box(a0, S, b0, a1 - a0, 0.4, b1 - b0, planterMat);
    b.box(a0 + 0.05, S + 0.38, b0 + 0.05, a1 - a0 - 0.1, 0.03, b1 - b0 - 0.1, soil);
    const along = a1 - a0 > b1 - b0;
    const len = along ? a1 - a0 : b1 - b0;
    for (let t = 0.3; t < len - 0.2; t += 0.45) {
      const [x, z] = along ? [a0 + t, (b0 + b1) / 2] : [(a0 + a1) / 2, b0 + t];
      b.add(new THREE.SphereGeometry(0.24, low ? 5 : 7, low ? 3 : 5).scale(1, 0.8, 1).translate(x, S + 0.54, z), shrubs[Math.floor(t * 5) % 3]);
    }
  }
  // Its roof round the dome
  b.add(plate(offset(face, MAIN_PODIUM, r, 0.1), PODIUM_H + 0.1), roofTop);

  /* ----- The dome: a shallow glass cap round the main tower, its ribs and rings in light ----- */
  {
    const R = (DOME.r * DOME.r + DOME.h * DOME.h) / (2 * DOME.h);
    const a0 = Math.asin(DOME.r / R);
    const pts: THREE.Vector2[] = [];
    const steps = low ? 8 : 16;
    for (let k = 0; k <= steps; k++) {
      const a = a0 * (1 - k / steps);
      const rr = R * Math.sin(a);
      if (rr < main.half - 0.2) break;
      pts.push(new THREE.Vector2(rr, PODIUM_H + 0.1 + R * Math.cos(a) - (R - DOME.h)));
    }
    glassB.add(new THREE.LatheGeometry(pts, low ? 24 : 48).translate(cx, 0, cz), glass);
    const ribs = low ? 8 : 16;
    for (let k = 0; k < ribs; k++) {
      const phi = (k / ribs) * Math.PI * 2;
      const curve = new THREE.CatmullRomCurve3(pts.map((p) => V(cx + Math.cos(phi) * p.x, p.y, cz + Math.sin(phi) * p.x)));
      b.add(new THREE.TubeGeometry(curve, pts.length * 2, 0.035, 4, false), k % 2 ? fin : slabEdge);
    }
    for (const p of [pts[0], pts[Math.floor(pts.length / 2)]]) b.add(new THREE.TorusGeometry(p.x, 0.03, 4, low ? 24 : 64).rotateX(Math.PI / 2).translate(cx, p.y, cz), holoCyan);
  }

  /* ----- The galleries across the closed streets: glass on the upper storeys, the street walked under ----- */
  for (const gl of GALLERIES) {
    const rect: [number, number, number, number] = [gl.x0 - 0.3, gl.z0, gl.x1 + 0.3, gl.z1];
    const pts = outline(rect, 0.4, 2);
    const yb = S + gl.y0;
    // (its floor level with the mezzanine's, a hair under the podiums' plates where it runs into them; its glass along
    // its sides, open at its ends into them: Phase 4, walked)
    const top = podY(1) - 0.005;
    b.add(new THREE.BoxGeometry(gl.x1 - gl.x0 + 0.2, 0.14, gl.z1 - gl.z0).translate((gl.x0 + gl.x1) / 2, top - 0.07, (gl.z0 + gl.z1) / 2), slabEdge);
    b.add(new THREE.BoxGeometry(gl.x1 - gl.x0 + 0.6, 0.12, gl.z1 - gl.z0).translate((gl.x0 + gl.x1) / 2, PODIUM_H + 0.06, (gl.z0 + gl.z1) / 2), roofTop);
    for (const z of [gl.z0, gl.z1]) glassB.add(new THREE.PlaneGeometry(gl.x1 - gl.x0, PODIUM_H - top).translate((gl.x0 + gl.x1) / 2, (top + PODIUM_H) / 2, z), glass);
    band(b, offset(pts, rect, 0.4, 0.04), yb - 0.04, yb - 0.02, 0.012, holoCyan);
    for (let x = gl.x0 + 0.6; x < gl.x1 - 0.3; x += 1.2) for (const z of [gl.z0 - 0.05, gl.z1 + 0.05]) b.add(new THREE.BoxGeometry(0.06, PODIUM_H - gl.y0, 0.1).translate(x, yb + (PODIUM_H - gl.y0) / 2, z), fin);
  }

  /* ----- The towers ----- */
  const wallFloors: number[] = [];
  for (const t of TOWERS) drawTower(b, glassB, t, t.id === 'main' ? MAIN_ZONES : TWIN_ZONES, t.id === 'main' ? wallFloors : null, low);

  /* ----- The sky bridges: two glass walkways each, their floors lit ----- */
  // (each only between the towers' faces, cut along them as they're turned on its floor, `bridgeSpan()`: never on into
  // a tower's floor; at the height it's walked, the slab's `S` up as the towers' floors)
  const bridgeFloor = lit(new THREE.MeshBasicMaterial({ color: '#7fdfff' }), 0.6, 0.9);
  for (const br of BRIDGES) {
    const Y = S + br.y;
    for (const side of [-1, 1] as const) {
      const { za, zb, w, e } = bridgeSpan(br, side);
      // (a stretch of the walkway from z0 to z1 between the towers as a flat shape, its ends along their plates' edges,
      // sampled across it: a turned plate's corner can fall in its width)
      const quad = (z0: number, z1: number, flip: boolean) => {
        const zs = Array.from({ length: 7 }, (_, k) => z0 + ((z1 - z0) * k) / 6);
        return new THREE.Shape([...zs.map((z) => [e(z), z]), ...zs.reverse().map((z) => [w(z), z])].map(([x, z]) => new THREE.Vector2(x, flip ? z : -z)));
      };
      const z = (za + zb) / 2;
      // (its slab's top a little under the floor's: where it meets a tower's, whose slab runs out past the face, never flush)
      b.add(new THREE.ExtrudeGeometry(quad(za - 0.05, zb + 0.05, false), { depth: 0.12, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, Y - 0.126, 0), slabEdge);
      b.add(new THREE.ShapeGeometry(quad(z - BRIDGE.w / 4, z + BRIDGE.w / 4, false)).rotateX(-Math.PI / 2).translate(0, Y + 0.006, 0), bridgeFloor);
      for (const zs of [za, zb]) {
        const [x0, x1] = [w(zs), e(zs)];
        glassB.add(new THREE.PlaneGeometry(x1 - x0, BRIDGE.h).translate((x0 + x1) / 2, Y + BRIDGE.h / 2, zs), glass);
      }
      glassB.add(new THREE.ShapeGeometry(quad(za, zb, true)).rotateX(Math.PI / 2).translate(0, Y + BRIDGE.h, 0), glass);
      b.add(new THREE.ExtrudeGeometry(quad(za - 0.05, zb + 0.05, false), { depth: 0.05, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, Y + BRIDGE.h - 0.005, 0), fin);
      // (its ribs frames round the walkway, walked through: a post each side and a beam over, Phase 4)
      for (let x = Math.max(w(za), w(z), w(zb)) + 0.6; x < Math.min(e(za), e(z), e(zb)) - 0.4; x += 1.6) {
        for (const s of [-1, 1]) b.add(new THREE.BoxGeometry(0.05, BRIDGE.h, 0.06).translate(x, Y + BRIDGE.h / 2, z + (s * (BRIDGE.w + 0.04)) / 2), fin);
        b.add(new THREE.BoxGeometry(0.05, 0.06, BRIDGE.w + 0.1).translate(x, Y + BRIDGE.h - 0.03, z), fin);
      }
    }
  }

  b.build(g);
  const glassGroup = new THREE.Group();
  glassGroup.name = 'complex-centre-glass';
  glassB.build(glassGroup, { cast: false, receive: false });
  g.add(fx(glassGroup));

  /* ----- The show: drawn every frame only while the camera is near it (its shows run on the clock) ----- */
  const near = nearGate();
  const isNear = () => near(main.cx, main.cz);
  scoreboard(g, main, wallFloors, ctx, isNear);
  equaliser(g, main, ctx, isNear);
  billboards(g, main, ctx, low);
  crownHologram(g, main, ctx, isNear);
  insideOnDemand(g, main, low);

  // People at the grand front: a queue at the doors, a few on the steps; lamps either side
  for (let k = 0; k < 6; k++) crowd.push({ x: cx - 3.8 - k * 0.5, z: z1 + 1.2, ry: Math.PI / 2, act: 'queue' });
  crowd.push({ x: cx + 3.2, z: z1 + 1.5, ry: Math.PI, act: 'chat' }, { x: cx + 3.7, z: z1 + 1.8, ry: -2.2, act: 'chat' }, { x: cx + 6, z: z1 + 1.1, ry: Math.PI, act: 'phone' });
  addLamp(x0 + r + 0.2, z1 + 1.6, 0);
  addLamp(x1 - r - 0.2, z1 + 1.6, 0);
  return sp;
}

/** One twisting tower: each floor's slab, its glass (but where the scoreboard is), its corner columns, its floor tinted by what it'll hold, its ceiling's light, the core; its crown */
function drawTower(b: Batch, glassB: Batch, t: Tower, zones: [number, number, string][], wallFloors: number[] | null, low: boolean) {
  const glass = complexGlass();
  const slab = toon('#e4ebf4');
  const column = toon('#2a2f40');
  const core = toon('#3a3f58');
  const ceiling = lit(new THREE.MeshBasicMaterial({ color: '#dfe6ff', map: ceilingPanels() }), 0.75, 1.0);
  const tints = new Map(zones.map(([, , c]) => [c, lit(new THREE.MeshBasicMaterial({ color: c, map: floorTiles() }), 1, 1.35)]));
  const H = t.half;
  const loc = (th: number, lx: number, lz: number): [number, number] => [t.cx + lx * Math.cos(th) + lz * Math.sin(th), t.cz - lx * Math.sin(th) + lz * Math.cos(th)];
  const boxIn = (th: number, lx: number, y: number, lz: number, w: number, h: number, d: number, mat: THREE.Material, ry = 0) => {
    const [x, z] = loc(th, lx, lz);
    b.add(new THREE.BoxGeometry(w, h, d).rotateY(th + ry).translate(x, y + h / 2, z), mat);
  };
  const N = t.floors;
  // (a floor's openings over the stairs up into it, Phase 4: its corners in the floor's own turned frame)
  // (and the laser tag arena's open shafts, Phase 9, the sky deck's drop and its glass floor, Phase 14: complexplan.ts
  // `CX_VOIDS`, `CX_GLASS`, on their floor's plate: the ceiling
  // under one is cut in the floor below's frame)
  const openings = (i: number, th: number) => [
    ...CX_FLIGHTS.filter((f) => f.upper === `${t.id}:t${i + 1}` && holed(f)).map((f) => holeCorners(f).map(([x, z]) => toLocal(t.cx, t.cz, th, x, z))),
    ...[...CX_VOIDS, ...CX_GLASS].filter((v) => v.tower === t.id && v.floor === i).map(({ b: [x0, x1, z0, z1] }) =>
      ([[x0, z0], [x1, z0], [x1, z1], [x0, z1]] as [number, number][]).map(([lx, lz]) => toLocal(t.cx, t.cz, th, ...toWorld(t.cx, t.cz, towerTurn(t, i), lx, lz))),
    ),
  ];
  /** A square `h` either side, its openings cut, flat in the turned frame (up: its face up; else down, a ceiling) */
  const square = (h: number, holes: [number, number][][], up: boolean) => {
    const sh = new THREE.Shape([new THREE.Vector2(-h, -h), new THREE.Vector2(h, -h), new THREE.Vector2(h, h), new THREE.Vector2(-h, h)]);
    for (const o of holes) sh.holes.push(new THREE.Path(o.map(([lx, lz]) => new THREE.Vector2(lx, up ? -lz : lz))));
    return sh;
  };
  for (let i = 0; i < N; i++) {
    const th = towerTurn(t, i);
    const y = S + towerFloorY(t, i) - 0.1;
    const FH = t.fh;
    const tint = tints.get(zones.find(([a, c]) => i >= a && i < c)![2])!;
    const [fx0, fz0] = loc(th, 0, 0);
    const holes = openings(i, th);
    if (!holes.length) {
      boxIn(th, 0, y, 0, H * 2 + 0.12, 0.1, H * 2 + 0.12, slab);
      b.add(tileUv(new THREE.PlaneGeometry(H * 2 - 0.1, H * 2 - 0.1).rotateX(-Math.PI / 2), FLOOR_STEP).rotateY(th).translate(fx0, y + 0.104, fz0), tint);
    } else {
      b.add(new THREE.ExtrudeGeometry(square(H + 0.06, holes, true), { depth: 0.1, bevelEnabled: false }).rotateX(-Math.PI / 2).rotateY(th).translate(fx0, y, fz0), slab);
      b.add(tileUv(new THREE.ShapeGeometry(square(H - 0.05, holes, true)).rotateX(-Math.PI / 2), FLOOR_STEP).rotateY(th).translate(fx0, y + 0.104, fz0), tint);
    }
    const above = i + 1 < N ? openings(i + 1, th) : [];
    if (!above.length) b.add(tileUv(new THREE.PlaneGeometry(H * 2 - 0.4, H * 2 - 0.4).rotateX(Math.PI / 2), CEILING_STEP).rotateY(th).translate(fx0, y + FH - 0.006, fz0), ceiling);
    else b.add(tileUv(new THREE.ShapeGeometry(square(H - 0.2, above, false)).rotateX(Math.PI / 2), CEILING_STEP).rotateY(th).translate(fx0, y + FH - 0.006, fz0), ceiling);
    b.add(new THREE.CylinderGeometry(H * 0.24, H * 0.24, FH - 0.1, low ? 8 : 14).translate(fx0, y + 0.1 + (FH - 0.1) / 2, fz0), core);
    // (a corner's column, but where a sky bridge's walkway comes in over it: a plate turned far puts it in the door)
    for (const [ccx, ccz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const [kx, kz] = loc(th, ccx * (H - 0.06), ccz * (H - 0.06));
      const inDoor = BRIDGES.some((br) => br.floor === i && (t.id === 'main' || br.twin === t.id) && kx > br.x0 && kx < br.x1 && ([-1, 1] as const).some((sd) => { const { za, zb } = bridgeSpan(br, sd); return kz > za - 0.1 && kz < zb + 0.1; }));
      if (!inDoor) boxIn(th, ccx * (H - 0.06), y + 0.1, ccz * (H - 0.06), 0.16, FH - 0.1, 0.16, column);
    }
    const wall = !!wallFloors && i >= 1 && i <= N - 2;
    if (wall) wallFloors!.push(i);
    for (let k = 0; k < 4; k++) {
      if (wall && k === 0) continue;
      const phi = (k * Math.PI) / 2;
      const [gx, gz] = loc(th, Math.sin(phi) * H, Math.cos(phi) * H);
      // (open where a sky bridge's walkways meet it, Phase 4: in pieces round them)
      const a = th + phi;
      const cuts = bridgeCuts(t, i, gx, gz, a, H);
      // (the drone hangar's doors, Phase 12: open on T17's north face, the glass over them kept)
      if (t.id === 'main' && i === HANGAR_DOOR.floor && k === 2) {
        const [d0, d1] = [-HANGAR_DOOR.w / 2, HANGAR_DOOR.w / 2];
        cuts.push([d0, d1]);
        cuts.sort((p, q) => p[0] - q[0]);
        const tall = FH - 0.1 - HANGAR_DOOR.h;
        glassB.add(new THREE.PlaneGeometry(d1 - d0, tall).rotateY(a).translate(gx, y + 0.1 + HANGAR_DOOR.h + tall / 2, gz), glass);
      }
      let u = -H;
      for (const [c0, c1] of [...cuts, [H, H] as [number, number]]) {
        if (c0 - u > 0.02) {
          const m = (u + c0) / 2;
          glassB.add(new THREE.PlaneGeometry(c0 - u, FH - 0.1).rotateY(a).translate(gx + m * Math.cos(a), y + 0.1 + (FH - 0.1) / 2, gz - m * Math.sin(a)), glass);
        }
        u = Math.max(u, c1);
      }
    }
  }
  // The roof, and the crown: an open frame of four legs leaning in to a ring, his colours along them
  const thTop = towerTurn(t, N);
  const roofY = S + towerRoof(t);
  boxIn(thTop, 0, roofY - 0.1, 0, H * 2 + 0.24, 0.16, H * 2 + 0.24, column);
  const crownH = t.id === 'main' ? CROWN_H : CROWN_H * 0.7;
  const ringR = t.id === 'main' ? 1.6 : 0.9;
  const legs = t.id === 'main' ? toon('#3a3060') : column;
  const lineMat = neon(t.id === 'main' ? PAL.magenta : PAL.cyan, 0.9, 1.25);
  const ringMat = neon(PAL.cyan, 0.9, 1.25);
  const top = V(t.cx, roofY + crownH, t.cz);
  for (const [ccx, ccz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const [bx, bz] = loc(thTop, ccx * (H - 0.2), ccz * (H - 0.2));
    const foot = V(bx, roofY + 0.06, bz);
    const head = V(t.cx + ccx * ringR * 0.7, roofY + crownH, t.cz + ccz * ringR * 0.7);
    const dir = head.clone().sub(foot);
    const len = dir.length();
    const leg = unitBox.clone().scale(0.16, len, 0.16);
    leg.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.clone().normalize()));
    b.add(leg.translate((foot.x + head.x) / 2, (foot.y + head.y) / 2, (foot.z + head.z) / 2), legs);
    const line = unitBox.clone().scale(0.03, len, 0.03);
    line.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.clone().normalize()));
    b.add(line.translate((foot.x + head.x) / 2 + 0.09, (foot.y + head.y) / 2, (foot.z + head.z) / 2 + 0.09), lineMat);
  }
  b.add(new THREE.TorusGeometry(ringR, 0.06, 6, 40).rotateX(Math.PI / 2).translate(top.x, top.y, top.z), ringMat);
  b.add(new THREE.CylinderGeometry(ringR * 0.9, ringR, 0.14, 32).translate(top.x, top.y - 0.05, top.z), column);
  if (t.id !== 'main') {
    // (the twins' crowns: a slim spire of light over the ring)
    b.add(new THREE.CylinderGeometry(0.04, 0.08, 3.2, 6).translate(top.x, top.y + 1.6, top.z), lineMat);
  }
}

/**
 * The inside (Phase 4: its stairs, rails, lift doors, its floors finished as halls) is its own chunk
 * (complexinside3d.ts), loaded the first time the camera comes near and shown only while it is: asked before each
 * frame by a mesh with nothing to draw (no draw call; a still city's ticks run once, so not a tick)
 */
function insideOnDemand(g: THREE.Group, main: Tower, low: boolean) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3));
  geo.setDrawRange(0, 0);
  const probe = new THREE.Mesh(geo, new THREE.MeshBasicMaterial());
  probe.frustumCulled = false;
  probe.name = 'complex-inside-probe';
  const at = new THREE.Vector3();
  let shown: ((cam: THREE.Camera) => void) | null = null;
  let asked = false;
  probe.onBeforeRender = (_r, _s, cam) => {
    if (shown) return shown(cam);
    at.setFromMatrixPosition(cam.matrixWorld);
    if (asked || Math.hypot(at.x - main.cx, at.z - main.cz) > 45) return;
    asked = true;
    void import('./complexinside3d').then((m) => (shown = m.complexInside(g, low))).catch(() => (asked = false));
  };
  g.add(probe);
}

/**
 * Where a sky bridge's walkways cross a tower's face on floor `i` (the face's middle gx, gz, turned `a`, `H` either side
 * of it): the stretches along the face, from and to, to leave open
 */
function bridgeCuts(t: Tower, i: number, gx: number, gz: number, a: number, H: number): [number, number][] {
  const out: [number, number][] = [];
  for (const br of BRIDGES) {
    if (br.floor !== i || (t.id !== 'main' && br.twin !== t.id)) continue;
    const other = TOWERS.find((q) => q.id === (t.id === 'main' ? br.twin : 'main'))!;
    // (the faces looking the bridge's way: the one that faces it, and the one beside where a corner turned far falls
    // in a walkway's width, `bridgeSpan()`)
    if (Math.sin(a) * Math.sign(other.cx - t.cx) < 0.2) continue;
    for (const sd of [-1, 1]) {
      const [za, zb] = [br.z + sd * (BRIDGE.gap / 2), br.z + sd * (BRIDGE.gap / 2 + BRIDGE.w)];
      const [u0, u1] = [(gz - za) / Math.sin(a), (gz - zb) / Math.sin(a)].sort((p, q) => p - q);
      if (u1 > -H && u0 < H) out.push([Math.max(-H, u0), Math.min(H, u1)]);
    }
  }
  return out.sort((p, q) => p[0] - q[0]);
}

/** The LED scoreboard up the main tower's south face (the old Emporium's wall, far taller): one face of each floor but the lowest and the top, twisting with it, playing the pixel shows */
function scoreboard(g: THREE.Group, t: Tower, floors: number[], ctx: LandmarkCtx, isNear: () => boolean) {
  const H = floors.length * 12;
  const tex = liveTex(WALL_W, H, () => {});
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  const c = (tex.image as HTMLCanvasElement).getContext('2d')!;
  const mat = lit(new THREE.MeshBasicMaterial({ map: tex }), 1, 1.1);
  const loc = (th: number, lx: number, lz: number): [number, number] => [t.cx + lx * Math.cos(th) + lz * Math.sin(th), t.cz - lx * Math.sin(th) + lz * Math.cos(th)];
  const panels = floors.map((i, j) => {
    const geo = new THREE.PlaneGeometry(t.half * 2, t.fh - 0.1);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let v = 0; v < uv.count; v++) uv.setY(v, (j + uv.getY(v)) / floors.length);
    const th = towerTurn(t, i);
    const [x, z] = loc(th, 0, t.half + 0.012);
    return geo.rotateY(th).translate(x, S + towerFloorY(t, i) + (t.fh - 0.1) / 2, z);
  });
  const wall = new THREE.Mesh(mergeGeometries(panels, false)!, mat);
  wall.userData.keep = true;
  for (const p of panels) p.dispose();
  occlude(wall, tex);
  g.add(fx(wall));
  let show = 0;
  let frameN = 0;
  let next = 0;
  let nextShow = 7;
  drawWall(c, H, SHOWS[0], 0, ctx.degen);
  tex.needsUpdate = true;
  ctx.tick(({ t: now }) => {
    if (!isNear() || now < next) return;
    next = now + 0.125;
    frameN++;
    if (now > nextShow) {
      nextShow = now + 7;
      show = (show + 1) % SHOWS.length;
      frameN = 0;
    }
    drawWall(c, H, SHOWS[show], frameN, ctx.degen);
    tex.needsUpdate = true;
  });
}

/** The equaliser: the main tower's corners four bars, its floors' edges pulsing up it (one instanced mesh, its colours per instance) */
function equaliser(g: THREE.Group, t: Tower, ctx: LandmarkCtx, isNear: () => boolean) {
  const N = t.floors;
  const HS = t.half;
  const FH = t.fh;
  const loc = (th: number, lx: number, lz: number): [number, number] => [t.cx + lx * Math.cos(th) + lz * Math.sin(th), t.cz - lx * Math.sin(th) + lz * Math.cos(th)];
  const segs: { kind: 'bar' | 'edge'; i: number; k: number }[] = [];
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const mats: THREE.Matrix4[] = [];
  for (let i = 0; i < N; i++) {
    const th = towerTurn(t, i);
    const y = S + towerFloorY(t, i) - 0.1;
    for (let k = 0; k < 4; k++) {
      const cx = k === 0 || k === 3 ? -1 : 1;
      const cz = k < 2 ? -1 : 1;
      const [x, z] = loc(th, cx * (HS + 0.05), cz * (HS + 0.05));
      mats.push(m4.compose(V(x, y + 0.1 + (FH - 0.1) / 2, z), q.setFromEuler(e.set(0, th, 0)), V(0.09, FH - 0.2, 0.09)).clone());
      segs.push({ kind: 'bar', i, k });
      const phi = (k * Math.PI) / 2;
      const [ex, ez] = loc(th, Math.sin(phi) * (HS + 0.07), Math.cos(phi) * (HS + 0.07));
      mats.push(m4.compose(V(ex, y + 0.05, ez), q.setFromEuler(e.set(0, th + phi, 0)), V(HS * 2 + 0.06, 0.04, 0.04)).clone());
      segs.push({ kind: 'edge', i, k });
    }
  }
  const mesh = new THREE.InstancedMesh(unitBox, lit(new THREE.MeshBasicMaterial({ color: '#ffffff' }), 0.5, 1.05), segs.length);
  mesh.userData.keep = true;
  mats.forEach((mm, j) => mesh.setMatrixAt(j, mm));
  const col = new THREE.Color();
  const pink = new THREE.Color('#ff2fb9');
  const violet = new THREE.Color('#8f3dff');
  const cyan = new THREE.Color('#00eaff');
  const white = new THREE.Color('#ffffff');
  const grad = (f: number) => (f < 0.5 ? col.copy(pink).lerp(violet, f * 2) : col.copy(violet).lerp(cyan, (f - 0.5) * 2));
  const paint = (now: number) => {
    const beat = Math.pow(1 - ((now * 2) % 1), 3);
    const level = [0, 1, 2, 3].map((k) => THREE.MathUtils.clamp(0.3 + 0.32 * Math.sin(now * (1.9 + k * 0.45) + k * 1.7) + 0.38 * beat * (k % 2 ? 0.8 : 1), 0.08, 1));
    segs.forEach((s, j) => {
      const f = s.i / (N - 1);
      if (s.kind === 'bar') {
        const top = Math.round(level[s.k] * (N - 1));
        if (s.i === top) col.copy(white);
        else grad(f).multiplyScalar(s.i < top ? 1 : 0.1);
      } else {
        const wave = Math.pow(Math.max(0, Math.sin(s.i * 0.35 - now * 5)), 4);
        grad(f).multiplyScalar(0.15 + 0.85 * Math.max(wave, beat * 0.5));
      }
      mesh.setColorAt(j, col);
    });
    mesh.instanceColor!.needsUpdate = true;
  };
  paint(0);
  g.add(fx(mesh));
  ctx.tick(({ t: now }) => {
    if (isNear()) paint(now);
  });
}

/** The orbiting hologram billboards: the games' made-up titles on soft panels circling the main tower at three heights, turning slowly (still under reduced motion) */
function billboards(g: THREE.Group, t: Tower, ctx: LandmarkCtx, low: boolean) {
  const tex = canvasTex(1024, 1024, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    BILLBOARDS.forEach((title, k) => {
      const [col, row] = [k % 2, Math.floor(k / 2)];
      const [x, y, cw, ch] = [col * (w / 2), row * (h / 3), w / 2, h / 3];
      const grd = c.createLinearGradient(x, y, x, y + ch);
      grd.addColorStop(0, 'rgba(0,234,255,0.30)');
      grd.addColorStop(1, 'rgba(226,25,229,0.30)');
      c.fillStyle = grd;
      c.fillRect(x + 12, y + 12, cw - 24, ch - 24);
      c.strokeStyle = k % 2 ? '#ff6ad5' : '#00eaff';
      c.lineWidth = 6;
      c.strokeRect(x + 12, y + 12, cw - 24, ch - 24);
      c.fillStyle = '#ffffff';
      c.font = `900 ${Math.round(ch * 0.2)}px ${FONT_DISPLAY}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(title, x + cw / 2, y + ch / 2, cw - 60);
    });
  });
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false });
  const ring = new THREE.Group();
  const parts: THREE.BufferGeometry[] = [];
  const heights = [S + towerFloorY(t, 10), S + towerFloorY(t, 20), S + towerFloorY(t, 29)];
  const R = t.half * Math.SQRT2 + 2.4;
  heights.forEach((y, h) => {
    const count = low ? 2 : 3;
    for (let k = 0; k < count; k++) {
      const idx = (h * 3 + k) % BILLBOARDS.length;
      const a = (k / count) * Math.PI * 2 + h * 0.9;
      const gq = new THREE.PlaneGeometry(4.2, 2.1);
      const uv = gq.attributes.uv as THREE.BufferAttribute;
      const [col, row] = [idx % 2, Math.floor(idx / 2)];
      for (let v = 0; v < uv.count; v++) uv.setXY(v, (col + uv.getX(v)) / 2, 1 - (row + 1 - uv.getY(v)) / 3);
      parts.push(gq.rotateY(a + Math.PI / 2).translate(Math.cos(a) * R, y, -Math.sin(a) * R));
    }
  });
  const mesh = new THREE.Mesh(mergeGeometries(parts, false)!, mat);
  mesh.renderOrder = 3;
  ring.add(mesh);
  ring.position.set(t.cx, 0, t.cz);
  g.add(fx(ring));
  ctx.tick(({ t: now }) => {
    ring.rotation.y = now * 0.05;
  });
}

/** Degen's hologram dancing on the main tower's crown, far bigger than the old one's: up to `HOLO_TOP` */
function crownHologram(g: THREE.Group, t: Tower, ctx: LandmarkCtx, isNear: () => boolean) {
  const base = S + towerRoof(t) + CROWN_H + 0.05;
  const hs = (HOLO_TOP - (towerRoof(t) + CROWN_H)) / 1.25;
  const holo = createDegen(PLAYER);
  holo.g.scale.setScalar(hs);
  const mat = holoMaterial(base, 1.25 * hs);
  holo.g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      const m = o as THREE.Mesh;
      m.material = mat;
      m.castShadow = false;
    }
  });
  holo.g.position.set(t.cx, base, t.cz);
  let dance: ((p: typeof holo.pose, t: number) => void) | null = null;
  import('./emotes').then((m) => (dance = m.dancePose), () => {});
  let capture: CapturePlayer | null = null;
  loadMocap(CROWD_PACK).then((d) => (capture = createCapturePlayer(d)), () => {});
  const ROUND = 28;
  const DANCE = 16;
  const EASE = 0.6;
  g.add(fx(holo.g));
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(hs * 0.55, 1.4, hs * 1.3, 24, 1, true), lit(glowMat('#00eaff', 1, null), 0.03, 0.08));
  cone.position.set(t.cx, base + hs * 0.65, t.cz);
  g.add(fx(cone));
  ctx.tick(({ t: now, night }) => {
    if (!isNear()) return;
    mat.uniforms.time.value = now;
    const glitch = Math.sin(now * 0.9) > 0.985 ? 1 : 0;
    mat.uniforms.power.value = (1.7 - night * 0.4) * (glitch ? 0.4 + Math.random() * 0.6 : 1);
    holo.g.rotation.y = now * 0.3;
    const phase = now % ROUND;
    const standing = !!capture?.ready && phase >= DANCE;
    if (dance && !standing) dance(holo.pose, now);
    else idlePose(holo.pose, now);
    holo.update();
    if (standing) {
      const edge = Math.min(phase - DANCE, ROUND - phase) / EASE;
      capture!.idle(holo.rig, now, Math.min(1, edge));
    }
  });
}
