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
import { Batch, PAL, neon, toon } from './kit';
import { complexGlass } from './podiums';
import { ATRIUM_R, CORE_BRIDGE, CX_FLIGHTS, CX_FLOORS, holeCorners, holed, podY, toWorld, type CxFlight } from './complexinside';
import { liftDoors } from './complexlifts';
import { CX_DOORWAYS, PODIUM, TOWERS, doorwayRect } from './complex';
import { SLAB as S } from './world';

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
    if (roof) b.add(new THREE.CylinderGeometry(f.core.r, f.core.r, 1.5, low ? 10 : 18).translate(f.core.cx, f.y + 0.75, f.core.cz), steel);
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
  b.build(inside, { cast: false, receive: false });
  inside.visible = false;
  g.add(inside);
  const reach = 48;
  const at = new THREE.Vector3();
  return (cam) => {
    at.setFromMatrixPosition(cam.matrixWorld);
    inside.visible = Math.hypot(at.x - MX, at.z - MZ) < reach;
  };
}
