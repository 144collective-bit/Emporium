/*
 * The course close up while a round's on (the upgrade's Phase 1, the looks: docs/golf-game-plan.md), the golf game's
 * chunk's (golfgame.ts makes it):
 *
 * - **The sharp turf**: the hole being played painted again at `NEAR.px` pixels a tile (phones `NEAR.pxLow`), its box
 *   only (`holeBox()`), a hair over the course's own turf (golf3d.ts `TURF_LIFT` + `NEAR.lift`): crisp fairway and
 *   green edges and stripes, the bunkers' soft lip and rake lines, the grass mottled (golf3d.ts `drawTurf()`'s `fine`).
 *   Painted while the round's on (a live texture, `liveTex()`: none of it baked, so the textures' budget is as it was),
 *   again when the hole changes, and let go when the round ends; the course's own turf leaves its box to it (golf3d.ts
 *   `turfHole()`), so no blurrier edge shows past a sharp one.
 * - **The grass's tufts**: blades of grass in the long grass round the ball (`tuftsAt()`: the rough and the native
 *   grass, never what's mown), one instanced mesh, laid again where each shot's played from; fewer on phones.
 *
 * Both on the FX layer (kit.ts `fx()`: no ink round them, as the course's turf has none).
 */
import * as THREE from 'three';
import { fx, liveTex, toon } from './kit';
import { COVER } from './palette';
import { HOLES, greenOf, surfaceAt, type Surface } from './golf';
import { GOLF_RECT, GOLF_STEP, golfLift } from './golflift';
import { TURF_LIFT, drawTurf, mixHex, turfHole, turfMesh } from './golf3d';

type Rect = [number, number, number, number];

/** The sharp turf: pixels a tile (phones fewer), the most pixels a side, how far past the hole's line and green its box
 * reaches, how far over the course's turf it's laid */
export const NEAR = { px: 8, pxLow: 4, maxSide: 2048, maxSideLow: 1024, pad: 28, lift: 0.006 };
/** The tufts: how far round the ball (phones nearer), how many at most, how many to a square tile of long grass */
export const TUFTS = { reach: 14, reachLow: 9, max: 2400, maxLow: 700, density: 4 };
/** The long grass a tuft grows in, and its colour (the palette's: what's painted under it) */
const TUFT_COLOURS: Partial<Record<Surface, string>> = { rough: COVER.courseRough, native: COVER.courseNative, cut: COVER.firstCut };

/** A hole's box: its line (tee to green) and its green, `pad` round, snapped out to the course's grid, inside its box */
export function holeBox(i: number, pad = NEAR.pad): Rect {
  const h = HOLES[i];
  const g = greenOf(h);
  const r = Math.max(...h.green) + pad;
  const xs = [...h.line.map((p) => p[0]), g.at[0] - r, g.at[0] + r];
  const zs = [...h.line.map((p) => p[1]), g.at[1] - r, g.at[1] + r];
  const snap = (v: number, up: boolean) => (up ? Math.ceil(v / GOLF_STEP) : Math.floor(v / GOLF_STEP)) * GOLF_STEP;
  const [x0, z0, x1, z1] = GOLF_RECT;
  return [
    Math.max(x0, snap(Math.min(...xs) - pad, false)),
    Math.max(z0, snap(Math.min(...zs) - pad, false)),
    Math.min(x1, snap(Math.max(...xs) + pad, true)),
    Math.min(z1, snap(Math.max(...zs) + pad, true)),
  ];
}
/** The texture's size for a box: `px` a tile, its longer side held to `maxSide` */
export function nearSize(box: Rect, low: boolean): [number, number] {
  const [w, h] = [box[2] - box[0], box[3] - box[1]];
  const k = Math.min(low ? NEAR.pxLow : NEAR.px, (low ? NEAR.maxSideLow : NEAR.maxSide) / Math.max(w, h));
  return [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))];
}

/** A seeded number in [0, 1) */
function rnd(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = Math.imul(s ^ (s >>> 15), 2246822519) >>> 0;
    s = Math.imul(s ^ (s >>> 13), 3266489917) >>> 0;
    return ((s ^= s >>> 16) >>> 0) / 4294967296;
  };
}
/** Where the tufts stand round a point: in the long grass only (`TUFT_COLOURS`), seeded by the point (the same spot, the
 * same tufts), `max` at most */
export function tuftsAt(x: number, z: number, reach: number, max: number): { x: number; z: number; s: Surface; k: number; turn: number }[] {
  const r = rnd(Math.round(x * 7) * 73856093 ^ Math.round(z * 7) * 19349663);
  const out: { x: number; z: number; s: Surface; k: number; turn: number }[] = [];
  const tries = Math.round(Math.PI * reach * reach * TUFTS.density);
  for (let n = 0; n < tries && out.length < max; n++) {
    // (more of them near the ball: a point's distance out the square root of a draw, eased in)
    const d = reach * Math.pow(r(), 0.6);
    const a = r() * Math.PI * 2;
    const [px, pz] = [x + Math.cos(a) * d, z + Math.sin(a) * d];
    const s = surfaceAt(px, pz);
    const k = r();
    const turn = r() * Math.PI * 2;
    if (!s || !TUFT_COLOURS[s] || d < 0.35) continue;
    out.push({ x: px, z: pz, s, k, turn });
  }
  return out;
}
/** A tuft: three blades leaning out from its foot, darker at the foot (vertex colours), about a hand high */
function tuftGeometry(): THREE.BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];
  for (let b = 0; b < 3; b++) {
    const a = (b / 3) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    // (ankle high: a person stands about 0.8 tiles)
    const w = 0.012;
    const [lean, hgt] = [0.03, 0.07 + b * 0.015];
    // (a blade: its foot's two corners and its tip, leant out)
    pos.push(-s * w, 0, c * w, s * w, 0, -c * w, c * lean, hgt, s * lean);
    col.push(0.72, 0.72, 0.72, 0.72, 0.72, 0.72, 1.12, 1.12, 1.12);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

export interface GolfNear {
  /** The hole being played (its sharp turf painted, if it's a new one) */
  hole(i: number): void;
  /** The tufts laid round where the ball is */
  tufts(x: number, z: number): void;
  /** The round's over: the texture let go, nothing shown */
  clear(): void;
}
export function createGolfNear(group: THREE.Group, low: boolean): GolfNear {
  // The sharp turf
  const turfMat = toon('#ffffff', { alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const turf = fx(new THREE.Mesh(new THREE.BufferGeometry(), turfMat));
  turf.name = 'golf near turf';
  turf.visible = false;
  turf.frustumCulled = false;
  turf.receiveShadow = true;
  let on = -1;
  // The tufts
  const reach = low ? TUFTS.reachLow : TUFTS.reach;
  const max = low ? TUFTS.maxLow : TUFTS.max;
  const tuftMat = toon('#ffffff', { vertexColors: true, side: THREE.DoubleSide });
  const tufts = fx(new THREE.InstancedMesh(tuftGeometry(), tuftMat, max));
  tufts.name = 'golf tufts';
  tufts.count = 0;
  tufts.frustumCulled = false;
  tufts.visible = false;
  const tint: Partial<Record<Surface, THREE.Color>> = {};
  for (const [s, c] of Object.entries(TUFT_COLOURS)) tint[s as Surface] = new THREE.Color(mixHex(c, COVER.fairwayStripe, 0.25));
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const v = new THREE.Vector3();
  const sc = new THREE.Vector3();
  let tuftsAtKey = '';
  group.add(turf, tufts);

  return {
    hole(i) {
      if (i === on) return;
      on = i;
      const box = holeBox(i);
      const [w, h] = nearSize(box, low);
      turfMat.map?.dispose();
      turfMat.map = liveTex(w, h, (ctx, cw, ch) => drawTurf(ctx, cw, ch, box, true));
      turfMat.map.anisotropy = 8;
      turfMat.needsUpdate = true;
      turf.geometry.dispose();
      turf.geometry = turfMesh(box, false, TURF_LIFT + NEAR.lift, box) ?? new THREE.BufferGeometry();
      turf.visible = true;
      // (the course's own turf leaves this box to it: its blurrier edges would show past these)
      turfHole(box);
    },
    tufts(x, z) {
      const key = `${x.toFixed(1)},${z.toFixed(1)}`;
      if (key === tuftsAtKey) return;
      tuftsAtKey = key;
      const at = tuftsAt(x, z, reach, max);
      at.forEach((t, n) => {
        q.setFromAxisAngle(up, t.turn);
        const k = 0.7 + t.k * 0.7;
        m4.compose(v.set(t.x, golfLift(t.x, t.z) + TURF_LIFT, t.z), q, sc.set(k, k * (0.8 + t.k * 0.5), k));
        tufts.setMatrixAt(n, m4);
        tufts.setColorAt(n, tint[t.s]!);
      });
      tufts.count = at.length;
      tufts.instanceMatrix.needsUpdate = true;
      if (tufts.instanceColor) tufts.instanceColor.needsUpdate = true;
      tufts.visible = at.length > 0;
    },
    clear() {
      on = -1;
      tuftsAtKey = '';
      turf.visible = tufts.visible = false;
      turfHole(null);
      tufts.count = 0;
      turfMat.map?.dispose();
      turfMat.map = null;
      turfMat.needsUpdate = true;
      turf.geometry.dispose();
      turf.geometry = new THREE.BufferGeometry();
    },
  };
}
