/*
 * A map city's buildings and monorail, drawn (docs/meridian-plan.md, "The monorail" and "The buildings"): its own
 * chunk, fetched by the stage (citystage.ts) when a map has districts or a railway. What stands where is the rules'
 * (mapbuildings.ts, mapmono.ts); this only draws it, and moves the trains.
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
import { MONO, PLATFORM_HALF, beamAt, carsAlong, trainAt, trainSide, type MonoLine } from './mapmono';
import { cityOf, type Building, type Span } from './mapbuildings';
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
/** A row of shop windows along a ground floor: panes lit in warm and neon tones, some shuttered, between dark mullions */
function shopTex() {
  const r = rng(77);
  const tex = liveTex(512, 32, (ctx, w, h) => {
    ctx.fillStyle = '#07060a';
    ctx.fillRect(0, 0, w, h);
    const tones = ['#ffd9a0', '#ffb36b', '#7fe9ff', '#ff6ad5', '#fff1d6'];
    for (let x = 4; x < w - 30; ) {
      const pw = 26 + Math.floor(r() * 30);
      if (r() < 0.75) {
        ctx.fillStyle = tones[Math.floor(r() * tones.length)];
        ctx.globalAlpha = 0.35 + r() * 0.4;
        ctx.fillRect(x, 6, pw, h - 8);
      }
      x += pw + 6;
    }
    ctx.globalAlpha = 1;
  });
  tex.wrapS = THREE.RepeatWrapping;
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

/* ---------- The buildings ---------- */

const NEONS = ['#3fe0ff', '#ff2a6d', '#ffb347', '#b56bff', '#3fe08a'];

function buildBuildings(scene: THREE.Scene, buildings: Building[], spans: Span[]) {
  const b = new Batch();
  const lights = new Batch();
  const glass = (seed: number, lit_: number, tones: string[], base: string) => toon(base, { emissive: new THREE.Color('#ffffff'), emissiveMap: windowsTex(seed, lit_, tones), emissiveIntensity: 1 });
  const facades = {
    cold: glass(7, 0.11, ['#7fe9ff', '#5fb8d8', '#bfefff', '#ffd9a0'], '#0b1422'),
    violet: glass(13, 0.09, ['#ff6ad5', '#b56bff', '#7fe9ff'], '#120d1c'),
    warm: glass(11, 0.16, ['#ffd9a0', '#ffb36b', '#ff9a6a', '#fff1d6'], '#14111a'),
    old: glass(31, 0.07, ['#ffd9a0', '#ffb36b', '#ff8a5a'], '#25222c'),
    shed: glass(41, 0.015, ['#ffd9a0', '#bfefff'], '#2c303d'),
  };
  const roof = toon('#141722');
  const ruin = toon('#24232b');
  const trim = toon('#3a3f52');
  const metal = toon('#4a5064');
  const tank = toon('#4a3f36');
  const door = toon('#0c0e14');
  const shop = toon('#0b0a0d', { emissive: new THREE.Color('#ffffff'), emissiveMap: shopTex(), emissiveIntensity: 0.85 });
  const neons = NEONS.map((c) => neon(c, 1, 1.05));
  const red = neon('#ff2a3d', 1, 1.1);
  const signs = NEONS.slice(0, 4).map((c, i) => lit(new THREE.MeshBasicMaterial({ map: glyphTex(101 + i, c, true) }), 0.9, 1.05));
  const boards = NEONS.slice(0, 4).map((c, i) => lit(new THREE.MeshBasicMaterial({ map: glyphTex(201 + i, c, false) }), 0.9, 1.05));
  const dark = toon('#07080d');

  for (const bd of buildings) {
    const r = rng(bd.seed);
    const [c, s] = [Math.cos(bd.yaw), Math.sin(bd.yaw)];
    const kind = bd.kind;
    const face =
      kind === 'tower'
        ? r() < 0.6
          ? facades.cold
          : facades.violet
        : kind === 'shed' || kind === 'warehouse'
          ? facades.shed
          : kind === 'ruin'
            ? ruin
            : bd.district === 'oldtown' || r() < 0.4
              ? facades.old
              : facades.warm;
    const u0 = r();
    const bore = bd.bore ? { y0: bd.bore.y0 - bd.base, y1: bd.bore.y1 - bd.base, half: bd.bore.across / 2 } : null;
    // Each tier, stepped in; where the monorail runs through, the tier is cut round its tunnel
    bd.tiers.forEach((t, k) => {
      const hw = bd.w / 2 - t.inset;
      const hd = bd.d / 2 - t.inset;
      // (every tier's top is roofed: a setback's terrace shows)
      const top = roof;
      const y0 = bd.base + t.y0 - (k === 0 ? 0.6 : 0);
      const y1 = bd.base + t.y1;
      if (!bore || t.y1 <= bore.y0 || t.y0 >= bore.y1) {
        prism(b, bd.x, bd.z, c, s, hw, hd, y0, y1, face, top, null, u0);
        return;
      }
      // (under the tunnel, over it, and the two walls beside it)
      if (bore.y0 > t.y0) prism(b, bd.x, bd.z, c, s, hw, hd, y0, bd.base + bore.y0, face, dark, null, u0);
      if (bore.y1 < t.y1) prism(b, bd.x, bd.z, c, s, hw, hd, bd.base + bore.y1, y1, face, top, dark, u0);
      const side = (hd - bore.half) / 2;
      if (side > 0.3)
        for (const sg of [-1, 1]) {
          const [cx, cz] = at(bd.x, bd.z, c, s, 0, sg * (bore.half + side));
          prism(b, cx, cz, c, s, hw, side, bd.base + Math.max(t.y0, bore.y0), bd.base + Math.min(t.y1, bore.y1), face, null, null, u0);
        }
    });
    // The tunnel: lit along its ceiling's edges, a lit frame round each end
    if (bore) {
      const accent = neons[bd.seed % 2 ? 0 : 1];
      const yTop = bd.base + bore.y1 - 0.15;
      for (const sg of [-1, 1]) {
        const [lx, lz] = at(bd.x, bd.z, c, s, 0, sg * (bore.half - 0.1));
        obox(lights, lx, yTop - 0.06, lz, bd.yaw, bd.w, 0.08, 0.08, accent);
      }
      for (const end of [-1, 1]) {
        const u = end * (bd.w / 2 + 0.06);
        for (const sg of [-1, 1]) {
          const [px, pz] = at(bd.x, bd.z, c, s, u, sg * bore.half);
          obox(lights, px, bd.base + bore.y0, pz, bd.yaw, 0.1, bore.y1 - bore.y0, 0.12, accent);
        }
        const [tx, tz] = at(bd.x, bd.z, c, s, u, 0);
        obox(lights, tx, bd.base + bore.y1 - 0.06, tz, bd.yaw, 0.1, 0.12, bore.half * 2, accent);
      }
    }
    const last = bd.tiers[bd.tiers.length - 1];
    const topY = bd.base + bd.h;
    const thw = bd.w / 2 - last.inset;
    const thd = bd.d / 2 - last.inset;
    const fz = bd.front * (bd.d / 2 + 0.04);
    // The ground floor: a shopfront's warm glow along the face onto the road, a fascia sign over it
    if (kind === 'block' || kind === 'tower') {
      const [sx, sz] = at(bd.x, bd.z, c, s, 0, fz);
      obox(b, sx, bd.base + 0.3, sz, bd.yaw, Math.max(1, bd.w - 1.4), 2.2, 0.06, shop);
      if (r() < 0.7) {
        const [gx, gz] = at(bd.x, bd.z, c, s, (r() - 0.5) * bd.w * 0.3, bd.front * (bd.d / 2 + 0.12));
        obox(lights, gx, bd.base + 2.7, gz, bd.yaw, Math.min(bd.w - 1, 2.5 + r() * 4), 0.9, 0.1, boards[Math.floor(r() * boards.length)]);
      }
    }
    if (kind === 'tower') {
      // A lit fin up one corner, a thin lit line round the crown, a mast with its red light
      const [fx, fzz] = at(bd.x, bd.z, c, s, (r() < 0.5 ? -1 : 1) * (thw + 0.05), (r() < 0.5 ? -1 : 1) * (thd + 0.05));
      const finH = bd.h * (0.3 + r() * 0.4);
      obox(lights, fx, topY - finH - 2, fzz, bd.yaw, 0.16, finH, 0.16, neons[Math.floor(r() * neons.length)]);
      if (r() < 0.6) {
        const crown = neons[Math.floor(r() * 3)];
        for (const [u, v, lu, lv] of [
          [0, -thd, thw * 2, 0.1],
          [0, thd, thw * 2, 0.1],
          [-thw, 0, 0.1, thd * 2],
          [thw, 0, 0.1, thd * 2],
        ]) {
          const [cx, cz] = at(bd.x, bd.z, c, s, u, v);
          obox(lights, cx, topY - 0.5, cz, bd.yaw, lu + 0.1, 0.1, lv + 0.1, crown);
        }
      }
      const mast = 4 + r() * 10;
      const [mx, mz] = at(bd.x, bd.z, c, s, (r() - 0.5) * thw, (r() - 0.5) * thd);
      obox(b, mx, topY, mz, bd.yaw, 0.25, mast, 0.25, metal);
      obox(lights, mx, topY + mast, mz, bd.yaw, 0.4, 0.4, 0.4, red);
      // A blade sign down the face onto the road, now and then
      if (r() < 0.45) {
        const [bx, bz] = at(bd.x, bd.z, c, s, (r() < 0.5 ? -1 : 1) * (bd.w / 2 - 1), bd.front * (bd.d / 2 + 0.75));
        const hh = 6 + r() * 10;
        obox(lights, bx, bd.base + 6, bz, bd.yaw, 0.15, hh, 1.4, signs[Math.floor(r() * signs.length)]);
      }
    } else if (kind === 'block') {
      // Clutter on the roof: units, a tank; a blade sign on the front
      for (let q = Math.floor(r() * 3); q >= 0; q--) {
        const [ax, az] = at(bd.x, bd.z, c, s, (r() - 0.5) * thw, (r() - 0.5) * thd);
        obox(b, ax, topY, az, bd.yaw, 1 + r(), 0.7 + r() * 0.6, 1 + r(), trim);
      }
      if (r() < 0.4) {
        const [tx, tz] = at(bd.x, bd.z, c, s, (r() - 0.5) * thw, (r() - 0.5) * thd);
        b.add(new THREE.CylinderGeometry(0.9, 0.9, 1.8, 8).translate(tx, topY + 1.4, tz), tank);
        b.add(new THREE.CylinderGeometry(0.08, 0.08, 0.5, 4).translate(tx + 0.6, topY + 0.25, tz + 0.6), metal);
      }
      if (r() < 0.6 && bd.h > 8) {
        const [bx, bz] = at(bd.x, bd.z, c, s, (r() < 0.5 ? -1 : 1) * (bd.w / 2 - 0.6), bd.front * (bd.d / 2 + 0.6));
        obox(lights, bx, bd.base + 3.6, bz, bd.yaw, 0.12, Math.min(bd.h - 5, 3 + r() * 5), 1.1, signs[Math.floor(r() * signs.length)]);
      }
    } else if (kind === 'shed' || kind === 'warehouse') {
      // Vents along the roof; a loading door on the front; now and then a stack with a red light
      for (let q = -1; q <= 1; q++) {
        const [vx, vz] = at(bd.x, bd.z, c, s, q * thw * 0.5, 0);
        obox(b, vx, topY, vz, bd.yaw, 1.4, 0.8, 1.4, trim);
      }
      const [dx, dz] = at(bd.x, bd.z, c, s, 0, bd.front * (bd.d / 2 + 0.03));
      obox(b, dx, bd.base, dz, bd.yaw, Math.min(bd.w * 0.4, 6), Math.min(bd.h * 0.6, 5), 0.06, door);
      if (kind === 'shed' && r() < 0.35) {
        const stack = bd.h + 6 + r() * 10;
        const [kx, kz] = at(bd.x, bd.z, c, s, thw * 0.6, -thd * 0.5);
        b.add(new THREE.CylinderGeometry(0.7, 0.9, stack, 10).translate(kx, bd.base + stack / 2, kz), trim);
        obox(lights, kx, bd.base + stack, kz, bd.yaw, 0.35, 0.35, 0.35, red);
      }
    }
  }
  // The bridges over the streets: glass and lit windows, a dark underside, a thin lit line along each edge under it
  for (const sp of spans) {
    const [c, s] = [Math.cos(sp.yaw), Math.sin(sp.yaw)];
    const r = rng(sp.seed);
    prism(b, sp.x, sp.z, c, s, sp.along / 2, sp.across / 2, sp.y0, sp.y1, r() < 0.5 ? facades.cold : facades.warm, roof, dark, r());
    const accent = neons[Math.floor(r() * neons.length)];
    for (const sg of [-1, 1]) {
      const [lx, lz] = at(sp.x, sp.z, c, s, sg * (sp.along / 2 - 0.1), 0);
      obox(lights, lx, sp.y0 - 0.08, lz, sp.yaw, 0.08, 0.08, sp.across - 0.4, accent);
    }
  }
  const group = new THREE.Group();
  b.build(group, { cast: false, lift: false });
  lights.build(group, { cast: false, lift: false });
  scene.add(group);
  return group;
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

function buildMonorail(scene: THREE.Scene, roads: Roads, lines: MonoLine[], inBuilding: (p: Pt) => boolean) {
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
      if (inBuilding(p.at)) continue;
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
 * Draws a map city's buildings and monorail into the stage's scene. Returns what moves the trains each frame (null
 * when nothing moves: no monorail, or the visitor asks for less motion, when the trains stand where the clock had
 * them on arrival).
 */
export function dressCity(scene: THREE.Scene, map: CityMap, roads: Roads, still: boolean): ((t: number) => void) | null {
  const { mono, city } = cityOf(map, roads);
  const bores = city.buildings.filter((b) => b.bore);
  const inBuilding = (p: Pt) =>
    bores.some((b) => {
      const [dx, dz] = [p[0] - b.x, p[1] - b.z];
      const [c, s] = [Math.cos(b.yaw), Math.sin(b.yaw)];
      return Math.abs(dx * c + dz * s) < b.w / 2 && Math.abs(-dx * s + dz * c) < b.d / 2;
    });
  buildBuildings(scene, city.buildings, city.spans);
  if (!mono.lines.length) return null;
  buildMonorail(scene, roads, mono.lines, inBuilding);
  const move = buildTrains(scene, roads, mono.lines);
  move(Date.now() / 1000);
  return still ? null : move;
}
