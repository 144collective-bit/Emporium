/*
 * A map city's monorail, drawn (docs/meridian-plan.md, "The monorail"): its own chunk, fetched by the stage
 * (citystage.ts) when a map has a railway long enough. What stands where is the rules' (mapmono.ts); this only draws
 * it, and moves the trains.
 *
 * In Port Meridian's look (the owner's pictures, 2026-11-28): dark shafts, colour in the light. Windows are one small
 * texture repeated (towerface.ts), most panes dark; signs carry made-up glyphs, never words; lit lines are thin and
 * dim, so the bloom picks out the lights and never a slab.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Batch, lit, liveTex, moving, neon, rng, toon } from './kit';
import { ROAD } from './palette';
import type { CityMap, Pt } from './citymap';
import { pointAt, type Roads } from './maproads';
import { MONO, PLATFORM_HALF, beamAt, carsAlong, monoFor, trainAt, trainSide, type MonoLine } from './mapmono';
import { wall, windowsTex } from './towerface';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/* ---------- Shapes ---------- */

/** A turned rectangle's corners at height y, going round so each wall between two of them faces out */
function ring(x: number, z: number, c: number, s: number, hw: number, hd: number, y: number) {
  return [
    [-hw, -hd],
    [-hw, hd],
    [hw, hd],
    [hw, -hd],
  ].map(([u, v]) => V(x + c * u - s * v, y, z + s * u + c * v));
}
/** A flat four-cornered face, facing up (or down) */
function flat(p: THREE.Vector3[], down = false) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p.flatMap((q) => [q.x, q.y, q.z]), 3));
  g.setIndex(down ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]);
  g.computeVertexNormals();
  return g;
}
/** A turned box from y0 to y1: its four walls (windows laid at their size), its top and, if asked, its underside */
function prism(b: Batch, x: number, z: number, c: number, s: number, hw: number, hd: number, y0: number, y1: number, side: THREE.Material, top: THREE.Material | null, under: THREE.Material | null = null, u0 = 0) {
  if (y1 - y0 < 0.05 || hw < 0.05 || hd < 0.05) return;
  const lo = ring(x, z, c, s, hw, hd, y0);
  const hi = ring(x, z, c, s, hw, hd, y1);
  for (let i = 0; i < 4; i++) b.add(wall(lo[i], lo[(i + 1) % 4], hi[(i + 1) % 4], hi[i], u0 + i * 0.31, (y0 * 0.051) % 1), side);
  if (top) b.add(flat(hi), top);
  if (under) b.add(flat(lo, true), under);
}
/** A box turned to `yaw`, its middle at (x, z), from y0 up `h`: `lu` along its own way, `lv` across */
function obox(b: Batch, x: number, y0: number, z: number, yaw: number, lu: number, h: number, lv: number, mat: THREE.Material) {
  b.add(new THREE.BoxGeometry(lu, h, lv).rotateY(-yaw).translate(x, y0 + h / 2, z), mat);
}
/** A point (u along, v across) of a turned frame, in the world */
const at = (x: number, z: number, c: number, s: number, u: number, v: number): Pt => [x + c * u - s * v, z + s * u + c * v];

/**
 * A profile swept along a line: `pts` the line's points (where, how high, which way across), `prof` the profile's
 * corners (across, up) in order round it, so each face looks out
 */
function sweep(b: Batch, pts: { p: Pt; y: number; n: Pt }[], prof: [number, number][], mat: THREE.Material) {
  const pos: number[] = [];
  const idx: number[] = [];
  const m = prof.length;
  for (const q of pts) for (const [o, dy] of prof) pos.push(q.p[0] + q.n[0] * o, q.y + dy, q.p[1] + q.n[1] * o);
  for (let i = 1; i < pts.length; i++)
    for (let k = 0; k + 1 < m; k++) {
      const [a, bb, c, d] = [(i - 1) * m + k, (i - 1) * m + k + 1, i * m + k + 1, i * m + k];
      idx.push(a, bb, c, a, c, d);
    }
  if (!idx.length) return;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  b.add(g, mat);
}

/* ---------- Textures ---------- */

/** A strip of made-up glyphs (no word, no number: the city's own script), lit on black */
function glyphTex(seed: number, colour: string, tall: boolean) {
  const r = rng(seed);
  const [w, h] = tall ? [64, 256] : [256, 64];
  const tex = liveTex(w, h, (ctx) => {
    ctx.fillStyle = '#05060c';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = colour;
    ctx.lineWidth = 3;
    ctx.lineCap = 'square';
    const cell = tall ? w : h;
    const n = Math.floor((tall ? h : w) / cell);
    for (let k = 0; k < n; k++) {
      const [ox, oy] = tall ? [0, k * cell] : [k * cell, 0];
      const pad = cell * 0.22;
      ctx.beginPath();
      // (three to five strokes on a little grid: bars, hooks, a slash, a dot)
      for (let q = 3 + Math.floor(r() * 3); q > 0; q--) {
        const g = () => pad + Math.round(r() * 2) * ((cell - pad * 2) / 2);
        const [x0, y0, x1, y1] = [g(), g(), g(), g()];
        ctx.moveTo(ox + x0, oy + y0);
        ctx.lineTo(ox + (r() < 0.5 ? x0 : x1), oy + y1);
      }
      ctx.stroke();
    }
  });
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
/** A car's windows: a row of panes, lit, between dark pillars */
function carWindowsTex() {
  const tex = liveTex(256, 32, (ctx, w, h) => {
    ctx.fillStyle = '#05070d';
    ctx.fillRect(0, 0, w, h);
    for (let k = 0; k < 8; k++) {
      ctx.fillStyle = k % 3 === 1 ? '#bff4ff' : '#ffe2b8';
      ctx.globalAlpha = 0.55 + (k % 2) * 0.3;
      ctx.fillRect(k * 32 + 4, 5, 24, h - 10);
    }
    ctx.globalAlpha = 1;
  });
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/* ---------- The monorail ---------- */

/** Points along a line from d0 to d1 about every `step`: where, how high the beam's top is, which way across */
function along(roads: Pick<Roads, 'land'>, line: Roads['lines'][number], d0: number, d1: number, side: number, step = 2) {
  const out: { p: Pt; y: number; n: Pt }[] = [];
  const n = Math.max(1, Math.ceil((d1 - d0) / step));
  for (let k = 0; k <= n; k++) {
    const q = pointAt(line, d0 + ((d1 - d0) * k) / n);
    const nn: Pt = [-q.dir[1], q.dir[0]];
    const o = (side * MONO.gauge) / 2;
    out.push({ p: [q.p[0] + nn[0] * o, q.p[1] + nn[1] * o], y: roads.land(q.p[0], q.p[1]) + q.rise, n: nn });
  }
  return out;
}

function buildMonorail(scene: THREE.Scene, roads: Roads, lines: MonoLine[]) {
  const b = new Batch();
  const lights = new Batch();
  const topMat = toon('#59607a');
  const sideMat = toon('#363b4e');
  const underMat = toon('#1d2132');
  const railMat = toon('#9aa0b8');
  const concrete = toon('#2c3142');
  const plinth = toon('#232736');
  const deck = toon('#3c4257');
  const glassMat = toon('#0b151d', { emissive: new THREE.Color('#3fe0ff'), emissiveIntensity: 0.04 });
  const yellow = toon(ROAD.yellow);
  const coreMat = toon('#1d2232', { emissive: new THREE.Color('#ffffff'), emissiveMap: windowsTex(53, 0.2, ['#bff4ff', '#7fe9ff']), emissiveIntensity: 1 });
  const doorMat = toon('#2a1f14', { emissive: new THREE.Color('#ffd9a0'), emissiveIntensity: 0.35 });
  const white = neon('#dff6ff', 0.8, 0.95);
  const red = neon('#ff2a3d', 1, 1.1);
  const { beam } = MONO;
  for (const ml of lines) {
    const l = roads.lines[ml.line];
    const accent = neon(ml.id.includes('south') ? '#ff2a6d' : '#3fe0ff', 1, 1.05);
    // The two beams: a tapered concrete section, a lit strip under each, a power rail along each side
    for (const side of [-1, 1]) {
      const pts = along(roads, l, 0, l.length, side);
      const [t, bo] = [beam.top / 2, beam.bottom / 2];
      sweep(b, pts, [[-t, 0], [t, 0]], topMat);
      sweep(b, pts, [[t, 0], [bo, -beam.d]], sideMat);
      sweep(b, pts, [[bo, -beam.d], [-bo, -beam.d]], underMat);
      sweep(b, pts, [[-bo, -beam.d], [-t, 0]], sideMat);
      sweep(lights, pts, [[0.07, -beam.d - 0.02], [-0.07, -beam.d - 0.02]], accent);
      for (const sg of [-1, 1]) sweep(b, pts, sg > 0 ? [[t + 0.03, -0.4], [t + 0.01, -0.62]] : [[-t - 0.01, -0.62], [-t - 0.03, -0.4]], railMat);
    }
    // The pylons: a plinth, a tapering column with a lit seam, a crossbeam under both beams with a red light at each end
    for (const p of ml.pylons) {
      const q = pointAt(l, p.d);
      const topY = roads.land(p.at[0], p.at[1]) + q.rise - beam.d;
      const foot = roads.ground(p.at[0], p.at[1]) - 0.4;
      const capY = topY - 1;
      const yaw = Math.atan2(q.dir[1], q.dir[0]);
      obox(b, p.at[0], foot, p.at[1], yaw, 2.8, 0.9, 2.8, plinth);
      const h = capY - foot - 0.9;
      b.add(new THREE.CylinderGeometry(MONO.pylon.w * 0.42, MONO.pylon.w * 0.62, h, 4).rotateY(Math.PI / 4 - yaw).translate(p.at[0], foot + 0.9 + h / 2, p.at[1]), concrete);
      for (const sg of [-1, 1]) {
        const [sx, sz] = [p.at[0] + q.dir[0] * sg * MONO.pylon.w * 0.42, p.at[1] + q.dir[1] * sg * MONO.pylon.w * 0.42];
        obox(lights, sx, foot + 2.5, sz, yaw, 0.08, Math.max(0.5, h - 3), 0.1, accent);
      }
      obox(b, p.at[0], capY, p.at[1], yaw, 1.7, 1, MONO.gauge + 1.8, concrete);
      for (const sg of [-1, 1]) {
        const [ex, ez] = [p.at[0] - q.dir[1] * sg * (MONO.gauge / 2 + 0.9), p.at[1] + q.dir[0] * sg * (MONO.gauge / 2 + 0.9)];
        obox(lights, ex, capY + 0.3, ez, yaw, 0.25, 0.25, 0.25, red);
      }
    }
    // The stations
    for (const st of ml.stations) {
      const d0 = Math.max(0, st.d - MONO.station.len / 2);
      const d1 = Math.min(l.length, st.d + MONO.station.len / 2);
      const mid = along(roads, l, d0, d1, 0);
      const floor = MONO.car.floor;
      const ph = PLATFORM_HALF;
      // The island platform between the beams: its deck, its edges' yellow lines, screens along each edge
      sweep(b, mid.map((q) => ({ ...q, y: q.y + floor })), [[-ph, 0], [ph, 0], [ph, -0.8], [-ph, -0.8], [-ph, 0]], deck);
      for (const sg of [-1, 1]) {
        sweep(b, mid.map((q) => ({ ...q, y: q.y + floor + 0.01 })), [[sg * (ph - 0.35), 0], [sg * (ph - 0.15), 0]].sort((u, v) => u[0] - v[0]) as [number, number][], yellow);
        // (the screens: a low dark glass barrier, a thin lit rail along its top)
        const e = sg * (ph - 0.05);
        sweep(b, mid.map((q) => ({ ...q, y: q.y + floor })), sg > 0 ? [[e, 0], [e, 1.1]] : [[e, 1.1], [e, 0]], glassMat);
        sweep(lights, mid.map((q) => ({ ...q, y: q.y + floor })), [[e - 0.04, 1.12], [e + 0.04, 1.12]], accent);
      }
      // The canopy over both tracks: a slab on columns down the platform's middle, lit underneath and along its edges
      const cw = MONO.gauge / 2 + MONO.car.W / 2 + 0.7;
      const roofY = mid.map((q) => ({ ...q, y: q.y + floor + MONO.station.canopy }));
      sweep(b, roofY, [[-cw, 0.35], [cw, 0.35], [cw, 0], [-cw, 0], [-cw, 0.35]], concrete);
      for (const o of [-1.2, 1.2]) sweep(lights, roofY, [[o + 0.08, -0.02], [o - 0.08, -0.02]], white);
      for (const sg of [-1, 1]) sweep(lights, roofY, sg > 0 ? [[cw + 0.02, 0.2], [cw + 0.02, 0.14]] : [[-cw - 0.02, 0.14], [-cw - 0.02, 0.2]], accent);
      for (let d = d0 + 2; d <= d1 - 2; d += 6) {
        const q = pointAt(l, d);
        const y = roads.land(q.p[0], q.p[1]) + q.rise + floor;
        obox(b, q.p[0], y, q.p[1], Math.atan2(q.dir[1], q.dir[0]), 0.35, MONO.station.canopy, 0.35, concrete);
      }
      // Its name in the city's glyphs, hanging under the canopy at each end
      const sign = lit(new THREE.MeshBasicMaterial({ map: glyphTex(st.id.length * 37 + Math.round(st.d), ml.id.includes('south') ? '#ff6ad5' : '#7fe9ff', false) }), 0.9, 1.05);
      for (const d of [d0 + 3, d1 - 3]) {
        const q = pointAt(l, d);
        const y = roads.land(q.p[0], q.p[1]) + q.rise + floor + MONO.station.canopy - 1.3;
        obox(lights, q.p[0], y, q.p[1], Math.atan2(q.dir[1], q.dir[0]), 0.12, 0.7, 2.8, sign);
      }
      // The lift core down to the street: windowed, a lit door each side, a tall glyph sign up its face
      const cq = pointAt(l, st.coreD);
      const yaw = Math.atan2(cq.dir[1], cq.dir[0]);
      const ground = roads.ground(st.core[0], st.core[1]);
      const under = roads.land(cq.p[0], cq.p[1]) + cq.rise + floor - 0.8;
      const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
      const half = MONO.station.core / 2;
      prism(b, st.core[0], st.core[1], c, s, half, half, ground - 0.4, under, coreMat, null, null, 0.2);
      for (const sg of [-1, 1]) {
        const [dx, dz] = at(st.core[0], st.core[1], c, s, 0, sg * (half + 0.03));
        obox(b, dx, ground, dz, yaw, 1.6, 2.5, 0.06, doorMat);
        const [kx, kz] = at(st.core[0], st.core[1], c, s, 0, sg * (half + 0.9));
        obox(b, kx, ground + 2.7, kz, yaw, 2.6, 0.18, 1.8, concrete);
      }
      const [gx, gz] = at(st.core[0], st.core[1], c, s, half + 0.08, 0);
      obox(lights, gx, ground + 3.4, gz, yaw, 0.1, Math.max(2, under - ground - 5), 1.2, sign);
    }
    // Buffers at the line's two ends: a lit block on each beam
    for (const d of [1.2, l.length - 1.2])
      for (const side of [-1, 1] as const) {
        const q = beamAt(roads, l, d, side);
        obox(lights, q.x, q.y, q.z, Math.atan2(q.dir[1], q.dir[0]), 0.4, 0.5, 1, red);
      }
  }
  const group = new THREE.Group();
  b.build(group, { cast: false, lift: false });
  lights.build(group, { cast: false, lift: false });
  scene.add(group);
  return group;
}

/* ---------- The trains ---------- */

type Part = 'body' | 'skirt' | 'glass' | 'stripe' | 'light' | 'roof';
/** A car's shape in its own frame (x along it, y up from its floor, z across), part by part; `nose` gives it a sloped nose at +x */
function carParts(nose: boolean): Record<Part, THREE.BufferGeometry> {
  const { L, W, H } = MONO.car;
  const hl = L / 2;
  const shape = new THREE.Shape();
  const pts: [number, number][] = nose
    ? [[-hl, -0.5], [hl - 0.4, -0.5], [hl, 0.15], [hl, 0.75], [hl - 2.3, H], [-hl + 0.35, H], [-hl, H - 0.35]]
    : [[-hl, -0.5], [hl, -0.5], [hl, H - 0.35], [hl - 0.35, H], [-hl + 0.35, H], [-hl, H - 0.35]];
  shape.moveTo(...pts[0]);
  for (const p of pts.slice(1)) shape.lineTo(...p);
  const body = new THREE.ExtrudeGeometry(shape, { depth: W - 0.12, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 1 }).translate(0, 0, -(W - 0.12) / 2);
  const box = (lx: number, ly: number, lz: number, x: number, y: number, z: number) => new THREE.BoxGeometry(lx, ly, lz).translate(x, y, z);
  const glassLen = nose ? L - 3.6 : L - 1.6;
  const glassX = nose ? -0.9 : 0;
  const parts: Record<Part, THREE.BufferGeometry[]> = {
    body: [body],
    skirt: [box(L - 1, 0.8, W - 0.2, 0, -0.9, 0)],
    glass: [box(glassLen, 0.9, W + 0.04, glassX, 1.45, 0)],
    stripe: [box(L - (nose ? 1.2 : 0.4), 0.12, W + 0.05, nose ? -0.4 : 0, 0.55, 0)],
    light: nose ? [box(0.06, 0.12, W * 0.7, hl + 0.02, 0.45, 0)] : [box(0.01, 0.01, 0.01, 0, 0, 0)],
    roof: [box(3, 0.3, 1.2, -0.4, H + 0.15, 0)],
  };
  if (nose) {
    // (the windscreen: a dark pane laid on the nose's slope)
    const slope = Math.atan2(H - 0.75, 2.3);
    parts.glass.push(new THREE.BoxGeometry(1.9, 0.05, W - 0.5).rotateZ(-slope).translate(hl - 1.2, (H + 0.75) / 2 + 0.06, 0));
  }
  const out = {} as Record<Part, THREE.BufferGeometry>;
  for (const k of Object.keys(parts) as Part[]) {
    const list = parts[k].map((g) => {
      const n = g.index ? g.toNonIndexed() : g;
      for (const a of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(a)) n.deleteAttribute(a);
      return n;
    });
    out[k] = list.length > 1 ? mergeGeometries(list)! : list[0];
  }
  return out;
}

function buildTrains(scene: THREE.Scene, roads: Roads, lines: MonoLine[]) {
  const mats: Record<Part, THREE.Material> = {
    body: toon('#232836'),
    skirt: toon('#11131b'),
    glass: toon('#0a0f18', { emissive: new THREE.Color('#ffffff'), emissiveMap: carWindowsTex(), emissiveIntensity: 1 }),
    stripe: neon('#3fe0ff', 1, 1.1),
    light: neon('#e6fbff', 1, 1.2),
    roof: toon('#3a4052'),
  };
  const stripes = lines.map((ml) => neon(ml.id.includes('south') ? '#ff2a6d' : '#3fe0ff', 1, 1.1));
  const [endParts, midParts] = [carParts(true), carParts(false)];
  const perLine = 2;
  const ends = lines.length * perLine * 2;
  const mids = lines.length * perLine * (MONO.cars - 2);
  const group = moving(new THREE.Group());
  const meshes: { mesh: THREE.InstancedMesh; nose: boolean; line: number | null }[] = [];
  for (const [parts, nose, count] of [
    [endParts, true, ends],
    [midParts, false, mids],
  ] as const)
    for (const k of Object.keys(parts) as Part[]) {
      if (k === 'stripe')
        lines.forEach((_, li) => {
          const m = new THREE.InstancedMesh(parts[k], stripes[li], count / lines.length);
          m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
          meshes.push({ mesh: m, nose, line: li });
          group.add(m);
        });
      else {
        const m = new THREE.InstancedMesh(parts[k], mats[k], count);
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        meshes.push({ mesh: m, nose, line: null });
        group.add(m);
      }
    }
  for (const { mesh } of meshes) mesh.frustumCulled = false;
  scene.add(group);
  const o = new THREE.Object3D();
  o.rotation.order = 'YZX';
  /** Puts every car where the timetable has it at time `t` */
  return (t: number) => {
    const slots = new Map<THREE.InstancedMesh, number>();
    lines.forEach((ml, li) => {
      const l = roads.lines[ml.line];
      for (let k = 0; k < perLine; k++) {
        const train = trainAt(ml, k, t);
        const side = trainSide(k);
        carsAlong(train).forEach((d, i) => {
          const nose = i === 0 || i === MONO.cars - 1;
          // (the leading car's nose faces the way it's going, the last car's the other way)
          const facing = i === MONO.cars - 1 ? -train.dir : train.dir;
          const q = beamAt(roads, l, d, side);
          const [a, b] = [beamAt(roads, l, d - MONO.car.L / 2, side), beamAt(roads, l, d + MONO.car.L / 2, side)];
          const [hx, hz] = [q.dir[0] * facing, q.dir[1] * facing];
          o.position.set(q.x, q.y + MONO.car.floor, q.z);
          o.rotation.set(0, Math.atan2(-hz, hx), Math.atan2((b.y - a.y) * facing, MONO.car.L));
          o.updateMatrix();
          for (const m of meshes) {
            if (m.nose !== nose || (m.line !== null && m.line !== li)) continue;
            const n = slots.get(m.mesh) ?? 0;
            m.mesh.setMatrixAt(n, o.matrix);
            slots.set(m.mesh, n + 1);
          }
        });
      }
    });
    for (const { mesh } of meshes) mesh.instanceMatrix.needsUpdate = true;
  };
}

/**
 * Draws a map city's monorail into the stage's scene. Returns what moves the trains each frame (null when nothing
 * moves: no monorail, or the visitor asks for less motion, when the trains stand where the clock had them on arrival).
 */
export function dressCity(scene: THREE.Scene, map: CityMap, roads: Roads, still: boolean): ((t: number) => void) | null {
  const mono = monoFor(map, roads);
  if (!mono.lines.length) return null;
  buildMonorail(scene, roads, mono.lines);
  const move = buildTrains(scene, roads, mono.lines);
  move(Date.now() / 1000);
  return still ? null : move;
}
