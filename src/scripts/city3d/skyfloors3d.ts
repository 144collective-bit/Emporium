/*
 * The towers' top floors, drawn (docs/emporium-plan.md Phase 14; laid out in skyfloors.ts): into the inside's batch
 * (complexinside3d.ts), but the dance floor's tiles, one instanced mesh whose colours step with the beat while the
 * camera's on the club's floor (held under reduced motion).
 *
 * - **The studio**: the backdrop's wall and its paper run out over the floor (5 mm up), the mark, two soft lights
 *   (a pale box on a stand, never lit: minimal bloom), the camera on its tripod.
 * - **The club**: the dance floor's tiles in a dark frame, the DJ's booth with its decks and a thin lit edge, the
 *   speaker stacks, the juice bar with its stools.
 * - **The lounges and the deck**: each floor's rug (5 mm up) in its colours, the armchairs, the side tables, the juice
 *   bar's counter with its fruit, a plant in each corner; on the deck the rails round the drop, the glass floor on
 *   T34 and the photo booth's arch with a thin light round it.
 */
import * as THREE from 'three';
import { Batch, PAL, toon } from './kit';
import { PLANT as LEAF, TREE } from './palette';
import { TOWERS } from './complex';
import { CX_FLIGHTS, holeCorners, holed, toLocal } from './complexplan';
import { BOOTH_FLOOR, CHAIR, CHAIRS, CLUB, CLUB_FLOOR, DECK_GLASS, DECK_VOIDS, LOUNGE_FLOORS, PHOTO_BOOTH, PLANT, PLANTS, STUDIO, STUDIO_FLOOR, TABLE, TABLES, juiceBar, loungeLook, skyTurn, skyY, type TowerId } from './skyfloors';

type Rect = [number, number, number, number];
let built = false;

export function skyFloors(b: Batch, g: THREE.Group, low: boolean, steel: THREE.Material, light: (c: string) => THREE.Material, glass: THREE.Material): (camY: number, t: number) => void {
  if (built) return () => {};
  built = true;
  const tw = (t: TowerId) => TOWERS.find((q) => q.id === t)!;
  /** A piece on a floor's plate: `geo` made at the plate's (lx, h, lz), turned `ry` on the plate */
  const place = (t: TowerId, i: number, geo: THREE.BufferGeometry, lx: number, h: number, lz: number, ry = 0) =>
    geo.rotateY(ry).translate(lx, skyY(t, i) + h, lz).rotateY(skyTurn(t, i)).translate(tw(t).cx, 0, tw(t).cz);
  const box = (t: TowerId, i: number, r: Rect, y0: number, y1: number, m: THREE.Material) =>
    b.add(place(t, i, new THREE.BoxGeometry(r[2] - r[0], y1 - y0, r[3] - r[1]), (r[0] + r[2]) / 2, (y0 + y1) / 2, (r[1] + r[3]) / 2), m);
  const flat = (t: TowerId, i: number, r: Rect, h: number, m: THREE.Material) =>
    b.add(place(t, i, new THREE.PlaneGeometry(r[2] - r[0], r[3] - r[1]).rotateX(-Math.PI / 2), (r[0] + r[2]) / 2, h, (r[1] + r[3]) / 2), m);

  const dark = toon('#16141f');
  const wood = toon('#6a4a36');
  const paper = toon('#e8e4f0');
  const soft = toon('#f4f0e4');
  const pot = toon('#3a3448');
  const fruit = [toon('#ff9a3c'), toon('#7cf4a0'), toon('#ff3ea5')];
  const leaves = [toon(TREE.crowns[0]), toon(LEAF.shrub)];
  const cyan = light(PAL.cyan);
  const pink = light(PAL.magenta);
  const looks = new Map<string, { rug: THREE.Material; cloth: THREE.Material }>();
  const lookOf = (t: TowerId, i: number) => {
    const l = loungeLook(t, i);
    if (!looks.has(l.name)) looks.set(l.name, { rug: toon(l.rug), cloth: toon(l.cloth) });
    return looks.get(l.name)!;
  };

  // ----- The studio
  const S = STUDIO_FLOOR;
  box('main', S, STUDIO.wall, 0, 1.45, paper);
  flat('main', S, [STUDIO.wall[0], STUDIO.paper, STUDIO.wall[2], STUDIO.wall[1]], 0.005, paper);
  b.add(place('main', S, new THREE.RingGeometry(0.14, 0.2, low ? 12 : 20).rotateX(-Math.PI / 2), STUDIO.mark[0], 0.01, STUDIO.mark[1]), pink);
  for (const [x, z] of STUDIO.lights) {
    b.add(place('main', S, new THREE.CylinderGeometry(0.025, 0.025, 1.5, 6), x, 0.75, z), steel);
    // (the soft box turned toward the mark)
    const ry = Math.atan2(STUDIO.mark[0] - x, STUDIO.mark[1] - z);
    b.add(place('main', S, new THREE.BoxGeometry(0.55, 0.42, 0.16), x, 1.5, z, ry), dark);
    b.add(place('main', S, new THREE.BoxGeometry(0.5, 0.37, 0.01).translate(0, 0, 0.085), x, 1.5, z, ry), soft);
  }
  for (const a of [0, 2.1, 4.2]) b.add(place('main', S, new THREE.CylinderGeometry(0.015, 0.015, 1.3, 5).rotateZ(0.22).translate(0.15, 0, 0).rotateY(a), STUDIO.tripod[0], 0.62, STUDIO.tripod[1]), steel);
  b.add(place('main', S, new THREE.BoxGeometry(0.2, 0.14, 0.12), STUDIO.tripod[0], 1.3, STUDIO.tripod[1]), dark);
  b.add(place('main', S, new THREE.CylinderGeometry(0.045, 0.05, 0.1, 10).rotateX(Math.PI / 2), STUDIO.tripod[0], 1.3, STUDIO.tripod[1] + 0.1), steel);

  // ----- The club
  const C = CLUB_FLOOR;
  const [fx0, fz0, fx1, fz1] = CLUB.floor;
  box('main', C, [fx0 - 0.08, fz0 - 0.08, fx1 + 0.08, fz1 + 0.08], 0, 0.02, dark);
  box('main', C, CLUB.dj, 0, 1.0, dark);
  box('main', C, [CLUB.dj[0] + 0.1, CLUB.dj[1] + 0.05, CLUB.dj[2] - 0.1, CLUB.dj[1] + 0.35], 1.0, 1.06, steel);
  if (!low) box('main', C, [CLUB.dj[0], CLUB.dj[1] - 0.012, CLUB.dj[2], CLUB.dj[1] - 0.004], 0.95, 0.965, pink);
  for (const s of [-1, 1]) b.add(place('main', C, new THREE.CylinderGeometry(0.15, 0.15, 0.02, 16), s * 0.5, 1.075, CLUB.dj[1] + 0.2), dark);
  for (const r of CLUB.speakers) {
    box('main', C, r, 0, 1.5, dark);
    for (const h of [0.45, 1.1]) b.add(place('main', C, new THREE.CircleGeometry(0.24, low ? 10 : 18), (r[0] + r[2]) / 2, h, r[1] - 0.006, Math.PI), steel);
  }
  box('main', C, CLUB.bar, 0, 1.05, wood);
  box('main', C, [CLUB.bar[0] - 0.05, CLUB.bar[1], CLUB.bar[2] + 0.05, CLUB.bar[3] + 0.06], 1.05, 1.09, dark);
  if (!low) box('main', C, [CLUB.bar[0], CLUB.bar[3] + 0.004, CLUB.bar[2], CLUB.bar[3] + 0.012], 0.12, 0.135, cyan);
  for (let k = 0; k < 5; k++) {
    const x = CLUB.bar[0] + 0.4 + k * ((CLUB.bar[2] - CLUB.bar[0] - 0.8) / 4);
    b.add(place('main', C, new THREE.CylinderGeometry(0.02, 0.03, 0.7, 6), x, 0.35, CLUB.bar[3] + 0.42), steel);
    b.add(place('main', C, new THREE.CylinderGeometry(0.17, 0.17, 0.06, 12), x, 0.72, CLUB.bar[3] + 0.42), dark);
  }
  // (the dance floor's tiles: instanced, their colours stepped as it plays)
  const [nx, nz] = CLUB.tiles;
  const tw0 = (fx1 - fx0) / nx;
  const td0 = (fz1 - fz0) / nz;
  const tileMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(tw0 - 0.04, 0.012, td0 - 0.04), tileMat, nx * nz);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), skyTurn('main', C));
  const main = tw('main');
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      const lx = fx0 + (i + 0.5) * tw0;
      const lz = fz0 + (j + 0.5) * td0;
      const p = new THREE.Vector3(lx, 0, lz).applyQuaternion(q);
      m4.compose(new THREE.Vector3(main.cx + p.x, skyY('main', C) + 0.026, main.cz + p.z), q, new THREE.Vector3(1, 1, 1));
      tiles.setMatrixAt(i * nz + j, m4);
    }
  // (dim colours: lit by their own colour only, never bright enough to bloom)
  const TILE_COLS = ['#5a1a6a', '#0a4a6a', '#6a2a4a', '#1a3a6a'].map((c) => new THREE.Color(c));
  const col = new THREE.Color();
  const paint = (beat: number) => {
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) tiles.setColorAt(i * nz + j, col.copy(TILE_COLS[(i + j * 3 + beat) % TILE_COLS.length]).multiplyScalar((i + j + beat) % 3 === 0 ? 1.3 : 0.75));
    tiles.instanceColor!.needsUpdate = true;
  };
  paint(0);
  tiles.frustumCulled = false;
  g.add(tiles);

  // ----- The lounges' and the deck's rugs and juice bars
  for (const t of ['main', 'west', 'east'] as const) {
    for (const i of LOUNGE_FLOORS[t]) {
      const E = tw(t).half - 0.18;
      const L = lookOf(t, i);
      // (a rug inside the band of chairs, round the middle; the lifts' doors and stairs on it, open where the flight
      // from the floor below comes up through the floor, as towers.ts opens the slab: else you climb up through it)
      const r = E - 0.9;
      const rug = new THREE.Shape([new THREE.Vector2(-r, r), new THREE.Vector2(r, r), new THREE.Vector2(r, -r), new THREE.Vector2(-r, -r)]);
      const T = tw(t);
      for (const f of CX_FLIGHTS) if (f.upper === `${t}:t${i + 1}` && holed(f)) rug.holes.push(new THREE.Path(holeCorners(f).map(([x, z]) => toLocal(T.cx, T.cz, skyTurn(t, i), x, z)).map(([x, z]) => new THREE.Vector2(x, -z))));
      b.add(place(t, i, new THREE.ShapeGeometry(rug).rotateX(-Math.PI / 2), 0, 0.005, 0), L.rug);
      const jb = juiceBar(t);
      box(t, i, jb, 0, 1.05, wood);
      box(t, i, [jb[0], jb[1] - 0.04, jb[2] + 0.05, jb[3] + 0.04], 1.05, 1.09, dark);
      for (let k = 0; k < 3; k++) b.add(place(t, i, new THREE.SphereGeometry(0.06, 6, 5), jb[2] - 0.2, 1.15, jb[1] + 0.3 + k * 0.12), fruit[k]);
      if (!low) box(t, i, [jb[2] + 0.004, jb[1], jb[2] + 0.012, jb[3]], 0.12, 0.135, cyan);
    }
  }
  // ----- The armchairs, side tables, plants
  for (const c of CHAIRS) {
    const L = c.tower === 'main' && !LOUNGE_FLOORS.main.includes(c.floor) ? lookOf('main', 30) : lookOf(c.tower, c.floor);
    const put = (geo: THREE.BufferGeometry, m: THREE.Material) => b.add(place(c.tower, c.floor, geo, c.x, 0, c.z, c.ry), m);
    put(new THREE.BoxGeometry(CHAIR.w, 0.3, CHAIR.d).translate(0, 0.15, 0), L.cloth);
    put(new THREE.BoxGeometry(CHAIR.w - 0.1, 0.1, CHAIR.d - 0.12).translate(0, 0.35, 0.04), L.cloth);
    put(new THREE.BoxGeometry(CHAIR.w, CHAIR.back - 0.3, 0.14).translate(0, 0.3 + (CHAIR.back - 0.3) / 2, -CHAIR.d / 2 + 0.07), L.cloth);
    for (const s of [-1, 1]) put(new THREE.BoxGeometry(0.1, 0.22, CHAIR.d).translate(s * (CHAIR.w / 2 - 0.05), 0.41, 0), L.cloth);
  }
  for (const k of TABLES) {
    b.add(place(k.tower, k.floor, new THREE.CylinderGeometry(TABLE / 2, TABLE / 2, 0.03, 12), k.x, 0.5, k.z), wood);
    b.add(place(k.tower, k.floor, new THREE.CylinderGeometry(0.03, 0.05, 0.5, 6), k.x, 0.25, k.z), steel);
  }
  PLANTS.forEach((p, k) => {
    b.add(place(p.tower, p.floor, new THREE.CylinderGeometry(PLANT / 2, PLANT / 2 - 0.06, 0.42, 10), p.x, 0.21, p.z), pot);
    b.add(place(p.tower, p.floor, new THREE.IcosahedronGeometry(0.34, 0), p.x, 0.78, p.z), leaves[k % 2]);
    b.add(place(p.tower, p.floor, new THREE.IcosahedronGeometry(0.24, 0), p.x + 0.12, 1.08, p.z - 0.06), leaves[(k + 1) % 2]);
  });

  // ----- The deck: rails round the drop, the glass floor, the photo booth's arch
  for (const v of DECK_VOIDS) {
    const [x0, z0, x1, z1] = v.b;
    const post = 0.05;
    for (const [a, c] of [
      [[x0, z0], [x1, z0]],
      [[x1, z0], [x1, z1]],
      [[x1, z1], [x0, z1]],
      [[x0, z1], [x0, z0]],
    ] as [number, number][][]) {
      const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
      const ry = Math.atan2(c[0] - a[0], c[1] - a[1]);
      b.add(place('main', v.floor, new THREE.BoxGeometry(0.06, 0.05, len), (a[0] + c[0]) / 2, 1.0, (a[1] + c[1]) / 2, ry), steel);
      for (let k = 0; k <= Math.round(len / 1.1); k++) {
        const u = k / Math.round(len / 1.1);
        b.add(place('main', v.floor, new THREE.BoxGeometry(post, 1.0, post), a[0] + (c[0] - a[0]) * u, 0.5, a[1] + (c[1] - a[1]) * u), steel);
      }
    }
  }
  {
    const [x0, z0, x1, z1] = DECK_GLASS.b;
    // (the glass laid in the slab's opening, a frame round its edge)
    b.add(place('main', DECK_GLASS.floor, new THREE.BoxGeometry(x1 - x0, 0.02, z1 - z0), (x0 + x1) / 2, -0.012, (z0 + z1) / 2), glass);
    for (const r of [
      [x0 - 0.04, z0 - 0.04, x1 + 0.04, z0 + 0.02],
      [x0 - 0.04, z1 - 0.02, x1 + 0.04, z1 + 0.04],
      [x0 - 0.04, z0, x0 + 0.02, z1],
      [x1 - 0.02, z0, x1 + 0.04, z1],
    ] as Rect[])
      box('main', DECK_GLASS.floor, r, -0.02, 0.008, steel);
    if (!low) box('main', DECK_GLASS.floor, [x0 + 0.02, z0 + 0.02, x1 - 0.02, z0 + 0.034], 0.004, 0.012, cyan);
  }
  {
    const [ax, az] = PHOTO_BOOTH.at;
    const half = PHOTO_BOOTH.w / 2;
    for (const s of [-1, 1]) box('main', BOOTH_FLOOR, [ax + s * half - PHOTO_BOOTH.post, az - PHOTO_BOOTH.post, ax + s * half + PHOTO_BOOTH.post, az + PHOTO_BOOTH.post], 0, 2.1, dark);
    box('main', BOOTH_FLOOR, [ax - half - PHOTO_BOOTH.post, az - PHOTO_BOOTH.post, ax + half + PHOTO_BOOTH.post, az + PHOTO_BOOTH.post], 2.1, 2.3, dark);
    if (!low) {
      box('main', BOOTH_FLOOR, [ax - half + 0.14, az + PHOTO_BOOTH.post + 0.004, ax + half - 0.14, az + PHOTO_BOOTH.post + 0.012], 2.15, 2.17, pink);
      for (const s of [-1, 1]) box('main', BOOTH_FLOOR, [ax + s * half - 0.01, az + PHOTO_BOOTH.post + 0.004, ax + s * half + 0.01, az + PHOTO_BOOTH.post + 0.012], 0.1, 2.05, cyan);
    }
    b.add(place('main', BOOTH_FLOOR, new THREE.RingGeometry(0.14, 0.2, low ? 12 : 20).rotateX(-Math.PI / 2), ax, 0.01, az + 0.3), pink);
  }

  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let beat = -1;
  return (camY, t) => {
    const on = Math.abs(camY - skyY('main', C) - 1.2) < 1.2;
    tiles.visible = on;
    if (!on) return;
    // (two steps a second; held still under reduced motion)
    const k = reduced ? 0 : Math.floor(t * 2);
    if (k !== beat) paint((beat = k));
  };
}
