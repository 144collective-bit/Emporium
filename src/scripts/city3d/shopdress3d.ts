/*
 * The village's corner shops done up, drawn (docs/shops-plan.md; the data in shopdress.ts): each front at a person's
 * height (the riser, the lit window and its frame, the glazed door, the awning, the lamp over the door; the fascia and
 * sign themselves are council3d.ts's, raised), the fruit stand and the papers' rack, the ice-cream board, the bin and a
 * bike leant on a side wall. In the village's lazy chunk only, drawn into the corner shops' site (council3d.ts
 * `drawCornerShops()`, not lifted: the shops' floors are level with the land); the fine pieces near only.
 */
import * as THREE from 'three';
import { Batch, neon, toon } from './kit';
import { addSolids } from './solids';
import { addPeople } from './life';
import { AWNING, BIKE, BIN, BOARD, DOOR_W, FRONT, FRUIT, RACK, SHOP_DRESS, SHOP_DRESS_SOLIDS, SHOP_IDLE, SHOP_MOVERS, STAND, type ShopDress } from './shopdress';

const GLASS = neon('#ffe7b8', 0.22, 1.2);
const RISER = toon('#6e3f33');
const CREAM = toon('#f4efe2');
const IRON = toon('#1e2128');
const CRATE = toon('#9a7448');
const SHELF = toon('#5b5f6b');
const BIN_MAT = toon('#2f4a3a');
const BIN_LID = toon('#26392e');
const CONE = toon('#d9a35b');
const SCOOPS = [toon('#f6b6c8'), toon('#8a5a3c')];
const PAPERS = ['#e9e4d6', '#d6dbe4', '#f0d9c8'].map((c) => toon(c));
const BULB = neon('#fff1c9', 0.15, 1.9);
const MATS = new Map<string, THREE.Material>();
const mat = (c: string) => MATS.get(c) ?? (MATS.set(c, toon(c)), MATS.get(c)!);

/* ---------- Helpers (in a shop's frame) ---------- */

function frameOf(d: ShopDress) {
  const [nx, nz] = d.shop.face;
  const s = d.shop;
  return new THREE.Matrix4().makeBasis(new THREE.Vector3(nz, 0, -nx), new THREE.Vector3(0, 1, 0), new THREE.Vector3(nx, 0, nz)).setPosition(s.at[0], s.base, s.at[1]);
}
const bare = (g: THREE.BufferGeometry) => (g.deleteAttribute('uv'), g);
const box = (w: number, h: number, d: number, x: number, y: number, z: number) => bare(new THREE.BoxGeometry(w, h, d).translate(x, y, z));
const pane = (x0: number, x1: number, y0: number, y1: number, z: number) => bare(new THREE.PlaneGeometry(x1 - x0, y1 - y0).translate((x0 + x1) / 2, (y0 + y1) / 2, z));
/** A rod `t` thick from a to b */
function rod(a: THREE.Vector3, b: THREE.Vector3, t: number) {
  const d = new THREE.Vector3().subVectors(b, a);
  const g = bare(new THREE.BoxGeometry(t, t, d.length()));
  g.lookAt(d);
  return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}

/**
 * A parked bike, its wheels along z (the front at `z0`, the back `BIKE.len` behind it), standing at x 0 on y 0: the
 * pieces and their paint. Shared with the community centre's rack (centredress3d.ts).
 */
const BIKE_PAINT = toon('#2c9a92');
const TYRE = toon('#1b1b1f');
export function parkedBike(z0 = 0): [THREE.BufferGeometry, THREE.Material][] {
  const y = 0.34;
  const [fz, rz] = [z0, z0 - BIKE.len];
  const mid = (fz + rz) / 2;
  const out: [THREE.BufferGeometry, THREE.Material][] = [];
  for (const wz of [rz, fz]) out.push([bare(new THREE.TorusGeometry(0.31, 0.025, 6, 18).rotateY(Math.PI / 2).translate(0, y, wz)), TYRE]);
  const V = (a: number, c: number) => new THREE.Vector3(0, a, c);
  const seat = V(y + 0.48, mid - 0.22);
  const head = V(y + 0.5, mid + 0.34);
  const crank = V(y + 0.02, mid - 0.04);
  for (const [a, c] of [
    [V(y, rz), crank],
    [V(y, rz), seat],
    [seat, crank],
    [seat, head],
    [head, crank],
    [head, V(y, fz)],
  ])
    out.push([rod(a, c, 0.035), BIKE_PAINT]);
  out.push([box(0.06, 0.04, 0.22, 0, seat.y + 0.05, seat.z), IRON], [box(0.46, 0.03, 0.03, 0, head.y + 0.12, head.z - 0.04), IRON]);
  return out;
}

/* ---------- The drawing ---------- */

function drawShop(b: Batch, d: ShopDress, low: boolean) {
  const M = frameOf(d);
  const add = (g: THREE.BufferGeometry, m: THREE.Material) => b.add(g.applyMatrix4(M), m);
  const s = d.shop;
  const PAINT = mat(s.colour);
  const ground = s.low - s.base;
  const [w0, w1] = d.window;
  const wc = (w0 + w1) / 2;
  const wl = w1 - w0;

  // Phase 1: the front at a person's height: the riser, the window (lit at night) in the shop's colour, the door
  add(box(wl, FRONT.riser, 0.06, wc, FRONT.riser / 2, 0.03), RISER);
  add(box(wl + 0.04, 0.04, 0.1, wc, FRONT.riser + 0.02, 0.05), PAINT);
  add(pane(w0, w1, FRONT.riser + 0.04, FRONT.glass, 0.012), GLASS);
  const posts = Math.max(1, Math.round(wl / 1.2));
  for (let i = 0; i <= posts; i++) add(box(i === 0 || i === posts ? 0.07 : 0.045, FRONT.glass - FRONT.riser, 0.05, w0 + (wl * i) / posts, (FRONT.glass + FRONT.riser) / 2, 0.03), PAINT);
  add(box(wl + 0.07, 0.06, 0.05, wc, FRONT.glass + 0.03, 0.03), PAINT);
  const [d0, d1] = [d.door - DOOR_W / 2, d.door + DOOR_W / 2];
  add(pane(d0, d1, 0.36, FRONT.door, 0.012), GLASS);
  add(box(DOOR_W, 0.32, 0.04, d.door, 0.2, 0.025), PAINT);
  for (const x of [d0, d1]) add(box(0.07, FRONT.door, 0.05, x, FRONT.door / 2, 0.03), PAINT);
  add(box(DOOR_W + 0.07, 0.06, 0.05, d.door, FRONT.door + 0.03, 0.03), PAINT);
  if (!low) b.detail(() => add(box(0.04, 0.42, 0.05, d.door - d.side * (DOOR_W / 2 - 0.12), 1.0, 0.07), IRON));
  // The lamp over the door, on the brick over the fascia
  add(box(0.2, 0.06, 0.16, d.door, FRONT.fascia[1] + 0.09, 0.13), IRON);
  add(box(0.03, 0.03, 0.12, d.door, FRONT.fascia[1] + 0.12, 0.05), IRON);
  add(box(0.15, 0.015, 0.11, d.door, FRONT.fascia[1] + 0.055, 0.13), BULB);
  // The awning over the window, striped in the shop's colour and cream, its edge over heads
  {
    const len = Math.hypot(AWNING.out, AWNING.drop);
    const tilt = Math.atan2(AWNING.drop, AWNING.out);
    const n = Math.max(3, Math.round(wl / 0.3));
    for (let i = 0; i < n; i++) {
      const x = w0 + ((i + 0.5) * wl) / n;
      const g = bare(new THREE.BoxGeometry(wl / n, 0.025, len).rotateX(tilt).translate(x, AWNING.y - AWNING.drop / 2, AWNING.out / 2 + 0.01));
      add(g, i % 2 ? CREAM : PAINT);
      add(box(wl / n, 0.09, 0.02, x, AWNING.y - AWNING.drop - 0.035, AWNING.out + 0.01), i % 2 ? CREAM : PAINT);
    }
  }

  // Phase 2: the bin by the window's far end
  add(bare(new THREE.CylinderGeometry(BIN.r, BIN.r * 0.9, BIN.h - ground - 0.05, 10).translate(d.bin[0], (BIN.h + ground - 0.05) / 2, d.bin[1])), BIN_MAT);
  add(bare(new THREE.CylinderGeometry(BIN.r + 0.02, BIN.r + 0.02, 0.05, 10).translate(d.bin[0], BIN.h - 0.025, d.bin[1])), BIN_LID);
  // The fruit and veg: a trestle, a row of crates tilted to the street, fruit heaped in each (a lower row near only)
  {
    const [x, z] = d.stand;
    for (const ex of [-1, 1]) for (const ez of [-1, 1]) add(box(0.04, 0.62 - ground, 0.04, x + ex * (STAND.w / 2 - 0.06), (0.62 + ground) / 2, z + ez * (STAND.d / 2 - 0.05)), IRON);
    const row = (y: number, tilt: number, k0: number) => {
      for (let i = 0; i < 3; i++) {
        const cx = x - STAND.w / 2 + (STAND.w / 3) * (i + 0.5);
        const crate = bare(new THREE.BoxGeometry(STAND.w / 3 - 0.04, 0.11, STAND.d - 0.02).rotateX(tilt).translate(cx, y, z));
        add(crate, CRATE);
        const heap = bare(new THREE.IcosahedronGeometry(1, 1).scale(STAND.w / 6 - 0.05, 0.07, STAND.d / 2 - 0.05).rotateX(tilt).translate(cx, y + 0.06, z));
        add(heap, mat(FRUIT[(i + k0) % FRUIT.length]));
      }
    };
    row(0.68, 0.28, s.id.length);
    if (!low) b.detail(() => row(0.32, 0.12, s.id.length + 2));
  }
  // The papers: a rack of three slanted shelves, papers on them near only (no words)
  {
    const [x, z] = d.rack;
    for (const ex of [-1, 1]) add(box(0.035, RACK.h - ground, RACK.d, x + ex * (RACK.w / 2 - 0.02), (RACK.h + ground) / 2, z), SHELF);
    for (const [k, y] of [0.32, 0.58, 0.84].entries()) {
      add(bare(new THREE.BoxGeometry(RACK.w - 0.06, 0.02, RACK.d - 0.04).rotateX(0.35).translate(x, y, z)), SHELF);
      if (!low)
        b.detail(() => {
          for (let i = 0; i < 2; i++) add(bare(new THREE.BoxGeometry(0.22, 0.025, RACK.d - 0.08).rotateX(0.35).translate(x + (i - 0.5) * 0.25, y + 0.025, z)), PAPERS[(i + k) % PAPERS.length]);
        });
    }
  }
  // The ice-cream board: an A-frame, a cone and two scoops on each face (no words); along the pavement at a pavement
  {
    const [x, z] = d.board;
    const turn = d.apron ? 0 : Math.PI / 2;
    const T = new THREE.Matrix4().makeRotationY(turn).setPosition(x, 0, z);
    const put = (g: THREE.BufferGeometry, m: THREE.Material) => add(g.applyMatrix4(T), m);
    const lean = Math.atan2(BOARD.d / 2 - 0.02, BOARD.h);
    for (const e of [-1, 1]) {
      const R = new THREE.Matrix4().makeRotationX(-e * lean).setPosition(0, ground, e * (BOARD.d / 2 - 0.02));
      const face = (g: THREE.BufferGeometry, m: THREE.Material) => put(g.applyMatrix4(R), m);
      face(box(BOARD.w, BOARD.h, 0.025, 0, BOARD.h / 2, 0), PAINT);
      const out = e * 0.0135;
      const flip = (g: THREE.BufferGeometry) => (e < 0 ? g.rotateY(Math.PI) : g);
      face(flip(bare(new THREE.PlaneGeometry(BOARD.w - 0.08, BOARD.h - 0.1))).translate(0, BOARD.h / 2 + 0.01, out), CREAM);
      const cone = new THREE.Shape();
      cone.moveTo(-0.07, 0.46);
      cone.lineTo(0.07, 0.46);
      cone.lineTo(0, 0.18);
      face(flip(bare(new THREE.ShapeGeometry(cone))).translate(0, 0, out * 1.4), CONE);
      face(flip(bare(new THREE.CircleGeometry(0.075, 12))).translate(0, 0.52, out * 1.4), SCOOPS[0]);
      face(flip(bare(new THREE.CircleGeometry(0.065, 12))).translate(0, 0.63, out * 1.8), SCOOPS[1]);
    }
  }
  // A bike leant on the side wall, its top towards the wall
  if (!low)
    b.detail(() => {
      const [[bx, fz]] = d.bike;
      const T = new THREE.Matrix4().makeRotationZ(d.side * BIKE.lean).setPosition(bx, ground, 0);
      for (const [g, m] of parkedBike(fz)) add(g.applyMatrix4(T), m);
    });
}

export function drawShopDress(b: Batch, low: boolean) {
  for (const d of SHOP_DRESS) drawShop(b, d, low);
}

/** On the main thread: the stands, boards, bins and bikes join the grids, and its people come and go */
export function registerShopDress(low: boolean) {
  addSolids(SHOP_DRESS_SOLIDS, false);
  addPeople(
    SHOP_IDLE.filter((_, i) => !low || i % 2 === 0),
    SHOP_MOVERS.filter((p) => !(low && p.trim)),
  );
}
