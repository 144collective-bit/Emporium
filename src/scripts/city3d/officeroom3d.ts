/*
 * The homes' office's inside, drawn (docs/estate-agent-plan.md step 2c; laid out by officeroom.ts, loaded the first time
 * its door's used). Everything solid is one mesh, painted on its corners (roompaint.ts), the pictures and signs one more on
 * one sheet (`npm run homethumbs`; phones get the half-size one), the lamps and their pools one each, the marker over the
 * home looked at on the model or the frame round the picture; and Marnie behind the desk, a crowd of one. The outlines are the city's own (post.ts).
 */
import * as THREE from 'three';
import large from '../../assets/homes-room.webp?url';
import small from '../../assets/homes-room-small.webp?url';
import { createCrowd, type Outfit } from './character';
import type { DeedDoor } from './deeddoors';
import { LOOKS, lookOf } from './deedlooks';
import { OFFICE } from './homeoffice';
import { fx, glowMat, lit } from './kit';
import { FIGURE_SCALE } from './figure';
import { AGENT, agentFaces, DOOR, type lookedAt, MODEL, onModel, PICS, pics, SHOW_DOOR, TABLE, THINGS, type ThingKind } from './officeroom';
import { OFFICE_MID, OFFICE_ROOM as ROOM } from './officerect';
import { frameOf, merged, paint, painter, shade, type Parts } from './roompaint';
import type { SealedRect } from './sealed';
import { BROOK, LAID_STREETS } from './south';

const C = {
  navy: '#1b2c49', blue: '#31548a', cream: '#f1e6cf', wall: '#f3ead6', white: '#fffdf6', ink: '#23222a', gold: '#e2ad3b', wood: '#8a5a34', boards: ['#b98a5a', '#ad7f51'],
  green: '#3f8f4e', leaf: '#57a85f', pot: '#c06a43', field: '#8db36a', lane: '#e9dfc6', water: '#5fa8cf', steel: '#a9b3bb', teal: '#1f8f8c', pink: '#e0508f', lamp: '#ffe2b0',
};
const MARNIE_WEARS: Outfit = { kind: 'suit', top: '#1f6f73', bottom: '#23283a', shoes: '#1b1a22', tie: '#e2ad3b', face: true, skin: '#b07650', hair: '#2b1c17', cut: 'bun' };

/** A line's piece inside a rectangle, or null (Liang and Barsky's) */
function within(a: readonly number[], b: readonly number[], [x0, z0, x1, z1]: SealedRect): [number, number, number, number] | null {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  let [t0, t1] = [0, 1];
  for (const [p, q] of [[-dx, a[0] - x0], [dx, x1 - a[0]], [-dz, a[1] - z0], [dz, z1 - a[1]]]) {
    if (p === 0) {
      if (q < 0) return null;
    } else if (p < 0) t0 = Math.max(t0, q / p);
    else t1 = Math.min(t1, q / p);
  }
  return t0 < t1 ? [a[0] + dx * t0, a[1] + dz * t0, a[0] + dx * t1, a[1] + dz * t1] : null;
}

function shapes(homes: readonly DeedDoor[]) {
  const parts: Parts = [];
  const lamps: Parts = [];
  const pools: Parts = [];
  const { box, tube } = painter(parts);
  const { x: X, z: Z, ceil: H } = ROOM;
  const T = 0.1;

  /* The shell: boards, a cream wall over a navy one, a rail between */
  for (let i = 0, x = -X; x < X - 1e-6; i++, x += 0.29) box([x, -0.05, -Z, Math.min(X, x + 0.29), 0, Z], C.boards[i % 2]);
  box([-X - T, H, -Z - T, X + T, H + T, Z + T], '#f4ecdc', parts, 0.92);
  box([X, 0, -Z - T, X + T, H, Z + T], C.wall);
  box([-X - T, 0, -Z - T, -X, H, Z + T], C.wall);
  box([-X, 0, -Z - T, X, H, -Z], C.wall);
  box([-X, 0, Z, X, H, Z + T], C.blue);
  for (const s of [-1, 1]) {
    const [a, b] = [s * X, s * (X - 0.015)].sort((m, n) => m - n);
    box([a, 0, -Z, b, 0.16, Z], C.navy);
    const [d0, d1] = s < 0 ? [-X, -DOOR.half - 0.05] : [DOOR.half + 0.05, X];
    box([d0, 0, -Z, d1, 0.16, -Z + 0.015], C.navy);
  }
  box([-X, 0, Z - 0.015, SHOW_DOOR.x - SHOW_DOOR.half - 0.06, 0.16, Z], C.navy);
  box([SHOW_DOOR.x + SHOW_DOOR.half + 0.06, 0, Z - 0.015, X, 0.16, Z], C.navy);

  /* A cornice round the top; behind the desk and the model, a shelf each of the homes' folders */
  for (const [y, d, hex] of [[H - 0.018, 0.075, C.cream], [H - 0.036, 0.045, C.gold]] as const) {
    for (const s of [-1, 1]) {
      const [a, b] = [s * X, s * (X - d)].sort((m, n) => m - n);
      box([a, y, -Z, b, y + 0.018, Z], hex);
      const [e, f] = [s * Z, s * (Z - d)].sort((m, n) => m - n);
      box([-X + d, y, e, X - d, y + 0.018, f], hex);
    }
  }
  const spines = [C.gold, C.cream, C.teal, C.white, C.pink];
  for (const [x0, x1, seed] of [[-2.5, -0.55, 0], [0.85, 2.55, 3]]) {
    box([x0, 1.0, Z - 0.19, x1, 1.025, Z], C.wood);
    for (const x of [x0 + 0.12, x1 - 0.15]) box([x, 0.92, Z - 0.13, x + 0.03, 1.0, Z], C.wood);
    // (in runs, a gap between, no two beside each other alike)
    for (let i = 0, x = x0 + 0.05; x < x1 - 0.12; i++, x += i % 7 === 6 ? 0.2 : 0.066) {
      const h = 0.2 + ((i * 5 + seed) % 4) * 0.018;
      box([x, 1.025, Z - 0.165, x + 0.056, 1.025 + h, Z - 0.02], spines[(i + seed) % 5]);
      box([x + 0.012, 1.09, Z - 0.168, x + 0.044, 1.14, Z - 0.165], C.ink);
    }
  }

  /* The door from inside, the street's daylight through its glass; a mat */
  const D = DOOR.half;
  box([-D - 0.06, 0, -Z, D + 0.06, DOOR.h + 0.06, -Z + 0.03], C.gold);
  box([-D, 0.01, -Z + 0.03, D, DOOR.h, -Z + 0.045], C.navy);
  box([-D + 0.09, 0.42, -Z + 0.045, D - 0.09, DOOR.h - 0.1, -Z + 0.05], '#bfe6ff', lamps, 1);
  box([D - 0.08, 0.5, -Z + 0.045, D - 0.04, 0.66, -Z + 0.07], C.gold);
  box([-D, 0, -Z + 0.12, D, 0.014, -Z + 0.5], C.ink);
  /* The show home's door in the back wall */
  const [s0, s1] = [SHOW_DOOR.x - SHOW_DOOR.half, SHOW_DOOR.x + SHOW_DOOR.half];
  box([s0 - 0.06, 0, Z - 0.03, s1 + 0.06, SHOW_DOOR.h + 0.06, Z], C.gold);
  box([s0, 0.01, Z - 0.045, s1, SHOW_DOOR.h, Z - 0.03], C.pink);
  for (const [a, b] of [[0.1, 0.46], [0.56, 0.68]]) box([s0 + 0.1, a, Z - 0.052, s1 - 0.1, b, Z - 0.045], '#c43f7b');
  box([s0 + 0.05, 0.52, Z - 0.07, s0 + 0.09, 0.56, Z - 0.045], C.gold);
  // A runner down the middle, from the mat to the desk's end of the room
  box([-0.4, 0, -Z + 0.62, 0.4, 0.012, 1.7], C.blue);
  box([-0.33, 0.012, -Z + 0.69, 0.33, 0.017, 1.63], C.cream);
  box([-0.28, 0.017, -Z + 0.74, 0.28, 0.022, 1.58], C.navy);

  const draw: Record<ThingKind, (p: SealedRect, h: number) => void> = {
    desk: ([x0, z0, x1, z1], h) => {
      box([x0 + 0.04, 0, z0 + 0.04, x1 - 0.04, h - 0.04, z1 - 0.1], C.navy);
      for (let i = 0; i < 4; i++) {
        const w = (x1 - x0 - 0.16) / 4;
        box([x0 + 0.08 + i * w + 0.02, 0.07, z0 + 0.03, x0 + 0.08 + (i + 1) * w - 0.02, h - 0.1, z0 + 0.04], C.blue);
      }
      box([x0, h - 0.04, z0, x1, h, z1], C.cream);
      // A screen, its back to the room; a lamp, a tray of papers, a bell
      box([x0 + 0.24, h, z0 + 0.2, x0 + 0.4, h + 0.02, z0 + 0.3], C.ink);
      box([x0 + 0.31, h, z0 + 0.24, x0 + 0.33, h + 0.1, z0 + 0.26], C.ink);
      box([x0 + 0.12, h + 0.09, z0 + 0.22, x0 + 0.52, h + 0.34, z0 + 0.24], C.ink);
      tube(x1 - 0.18, h, z0 + 0.22, 0.05, 0.05, 0.02, C.gold);
      tube(x1 - 0.18, h + 0.02, z0 + 0.22, 0.01, 0.01, 0.16, C.gold);
      tube(x1 - 0.18, h + 0.17, z0 + 0.22, 0.09, 0.06, 0.1, C.lamp, lamps, 1);
      box([x1 - 0.72, h, z0 + 0.08, x1 - 0.46, h + 0.03, z0 + 0.28], C.white);
      box([x1 - 0.7, h + 0.03, z0 + 0.1, x1 - 0.5, h + 0.04, z0 + 0.26], C.pink);
      tube(x0 + 0.72, h, z0 + 0.12, 0.035, 0.025, 0.03, C.gold);
    },
    agent: () => {},
    model: ([x0, z0, x1, z1], h) => {
      for (const x of [x0 + 0.05, x1 - 0.11]) for (const z of [z0 + 0.05, z1 - 0.11]) box([x, 0, z, x + 0.06, h - 0.12, z + 0.06], C.navy);
      box([x0, h - 0.14, z0, x1, h - 0.004, z1], C.navy);
      box([x0 + 0.02, h - 0.004, z0 + 0.02, x1 - 0.02, h, z1 - 0.02], C.field);
      // The streets and the brook as they lie in the city (south.ts), what of them is on the table
      const line = (pts: readonly (readonly number[])[], half: number, hex: string, y: number) => {
        for (let i = 0; i + 1 < pts.length; i++) {
          const on = within(onModel(pts[i][0], pts[i][1]), onModel(pts[i + 1][0], pts[i + 1][1]), [x0 + 0.045, z0 + 0.045, x1 - 0.045, z1 - 0.045]);
          if (!on) continue;
          const [ax, az, bx, bz] = on;
          const w = half * 2 * MODEL.k;
          parts.push(paint(new THREE.BoxGeometry(Math.hypot(bx - ax, bz - az) + w * 0.6, 0.004, w).rotateY(-Math.atan2(bz - az, bx - ax)).translate((ax + bx) / 2, h + y, (az + bz) / 2), hex, shade));
        }
      };
      line(BROOK, 1.4, C.water, 0.002);
      for (const s of LAID_STREETS) line(s.pts, Math.max(1.3, s.half), C.lane, 0.004);
      // The homes, each roof its scheme's front door's colour; the office in gold
      const house = (x: number, z: number, turn: number, w: number, roof: string, tall: number) => {
        const put = (g: THREE.BufferGeometry, hex: string) => parts.push(paint(g.rotateY(turn).translate(x, h, z), hex, shade));
        put(new THREE.BoxGeometry(w, tall, w * 0.8).translate(0, tall / 2, 0), C.white);
        put(new THREE.ConeGeometry(w * 0.78, tall * 0.8, 4).rotateY(Math.PI / 4).scale(1, 1, 0.8).translate(0, tall * 1.4, 0), roof);
      };
      for (const d of homes) house(...onModel(d.mid[0], d.mid[1]), Math.atan2(d.out[0], d.out[1]), 0.05, LOOKS[lookOf(d.home)].door, 0.035);
      house(...onModel(OFFICE.at[0] - OFFICE.face[0] * 3.5, OFFICE.at[1] - OFFICE.face[1] * 3.5), Math.atan2(OFFICE.face[0], OFFICE.face[1]), 0.06, C.gold, 0.055);
      // Trees about the edges
      for (let i = 0; i < 26; i++) {
        const [u, v] = [(i * 0.618) % 1, (i * 0.377 + 0.13) % 1];
        const [x, z] = [x0 + 0.06 + u * (x1 - x0 - 0.12), z0 + 0.06 + v * (z1 - z0 - 0.12)];
        const clear = LAID_STREETS.every((s) => s.pts.every((p) => Math.hypot(onModel(p[0], p[1])[0] - x, onModel(p[0], p[1])[1] - z) > 0.045)) && homes.every((d) => Math.hypot(onModel(d.mid[0], d.mid[1])[0] - x, onModel(d.mid[0], d.mid[1])[1] - z) > 0.07);
        if (clear) parts.push(paint(new THREE.ConeGeometry(0.016, 0.045, 6).translate(x, h + 0.022, z), i % 2 ? C.green : C.leaf, shade));
      }
    },
    sofa: ([x0, z0, x1, z1], h) => {
      const m = (x0 + x1) / 2;
      box([x0, 0.04, z0, x1, 0.16, z1 - 0.03], '#176e6c');
      for (const [a, b] of [[x0 + 0.13, m - 0.01], [m + 0.01, x1 - 0.13]]) box([a, 0.16, z0 + 0.13, b, 0.24, z1], C.teal);
      box([x0 + 0.1, 0.12, z0, x1 - 0.1, h, z0 + 0.14], C.teal);
      for (const [a, b] of [[x0, x0 + 0.12], [x1 - 0.12, x1]]) box([a, 0.04, z0, b, 0.34, z1 - 0.02], C.teal);
      box([x0 + 0.16, 0.24, z0 + 0.13, x0 + 0.4, 0.42, z0 + 0.22], C.gold);
      box([x1 - 0.4, 0.24, z0 + 0.13, x1 - 0.16, 0.42, z0 + 0.22], C.pink);
    },
    plant: ([x0, z0, x1, z1]) => {
      const [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2];
      tube(x, 0, z, 0.08, 0.11, 0.2, C.pot);
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4;
        const g = new THREE.SphereGeometry(0.1, 6, 4).scale(0.45, 1.5, 0.9).rotateX(0.5).rotateY(a).translate(x + Math.sin(a) * 0.08, 0.32 + (i % 3) * 0.1, z + Math.cos(a) * 0.08);
        parts.push(paint(g, i % 2 ? C.green : C.leaf, (n) => 0.72 + 0.28 * Math.max(0, n.y)));
      }
    },
  };
  for (const t of THINGS) draw[t.kind](t.rect, t.h);

  /* The lights: three shades down the room, their pools under them */
  for (const [x, z, r] of [[0, -1.1, 1.2], [1.6, 0.5, 1.1], [-1.4, 0.5, 1.1]]) {
    box([x - 0.005, H - 0.16, z - 0.005, x + 0.005, H, z + 0.005], C.ink);
    tube(x, H - 0.25, z, 0.14, 0.05, 0.1, C.navy);
    tube(x, H - 0.262, z, 0.1, 0.1, 0.01, C.lamp, lamps, 1);
    pools.push(new THREE.PlaneGeometry(r * 2, r * 2).rotateX(-Math.PI / 2).translate(x, 0.03, z));
  }
  return [parts, lamps, pools].map(merged);
}

/** The pictures and the signs: planes on the sheet (scripts/homethumbs.mjs: the cards four by four over a strip) */
function pictures() {
  const [X, Z] = [ROOM.x, ROOM.z];
  const list: Parts = [];
  /** A plane w by h, showing u0..u1, v0..v1 of the sheet (from its top left) */
  const sheet = (w: number, h: number, [u0, v0, u1, v1]: readonly number[]) => {
    const g = new THREE.PlaneGeometry(w, h);
    const uv = g.getAttribute('uv') as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, u0 + uv.getX(k) * (u1 - u0), 1 - (v1 - uv.getY(k) * (v1 - v0)));
    list.push(g);
    return g;
  };
  const [CW, CH] = [1 / 4, 432 / 2048];
  for (const p of pics()) {
    const [c, r] = [p.i % 4, Math.floor(p.i / 4)];
    sheet(PICS.w, PICS.h, [c * CW, r * CH, (c + 1) * CW, (r + 1) * CH]).rotateY((-p.side * Math.PI) / 2).translate(p.side * (X - 0.012), p.y, p.z);
  }
  const S = 1728 / 2048;
  sheet(1.9, 1.9 * (320 / 1024), [0, S, 0.5, 1]).translate(1.6, 0.86, -Z + 0.012);
  sheet(1.25, 1.25 * (160 / 1024), [0.5, S, 1, S + 80 / 1024]).rotateY(Math.PI).translate(SHOW_DOOR.x, 1.36, Z - 0.012);
  // (on the show home's door)
  sheet(0.5, 0.5 * (160 / 384), [0.5 + 640 / 2048, S + 80 / 1024, 1, 1]).rotateY(Math.PI).translate(SHOW_DOOR.x, 0.86, Z - 0.051);
  // (along the table's front)
  sheet(0.52, 0.52 / 4, [0.5, S + 80 / 1024, 0.5 + 640 / 2048, 1]).rotateY(Math.PI).translate((TABLE.rect[0] + TABLE.rect[2]) / 2, TABLE.h - 0.072, TABLE.rect[1] - 0.006);
  return merged(list);
}

export function createOfficeRoom(homes: readonly DeedDoor[], low: boolean, still: boolean) {
  const g = new THREE.Group();
  g.name = 'homes office';
  const solid = lit(new THREE.MeshBasicMaterial({ vertexColors: true }), 0.95, 0.85);
  const bulbs = lit(new THREE.MeshBasicMaterial({ vertexColors: true }), 0.95, 1);
  const map = new THREE.TextureLoader().load(low ? small : large);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const [parts, lamps, pools] = shapes(homes);
  const marker = new THREE.Mesh(paint(new THREE.ConeGeometry(0.03, 0.07, 6).rotateX(Math.PI), C.pink, shade), bulbs);
  marker.visible = false;
  // (round the picture he's looking at: standing out from the wall a little, so the same from both)
  const frame = new THREE.Mesh(frameOf(PICS.w, PICS.h, 0.028, C.gold), bulbs);
  frame.visible = false;
  g.add(new THREE.Mesh(parts, solid), new THREE.Mesh(lamps, bulbs), new THREE.Mesh(pictures(), lit(new THREE.MeshBasicMaterial({ map }), 0.96, 0.9)), fx(new THREE.Mesh(pools, glowMat('#ffcf8a', 0.14))), marker, frame);
  g.position.set(OFFICE_MID[0], ROOM.floor, OFFICE_MID[1]);
  g.visible = false;
  g.traverse((o) => (o.castShadow = o.receiveShadow = false));
  // (the crowd's own group: its people are set where they stand in the world)
  const people = new THREE.Group();
  people.position.copy(g.position).negate();
  g.add(people);
  const marnie = createCrowd(people, [MARNIE_WEARS], { light: low, still });
  let t = 0;
  /** The way Marnie's turned, and how long there's left of a nod */
  let faces = Math.PI;
  let nods = 0;
  const all = pics();
  return {
    g,
    /** Marnie nods to him */
    nod: () => void (nods = 3),
    /** Each frame he's in there, at `p`: Marnie, turned to him, and the marker over the home he's looking at on the model or the frame round its picture */
    frame(dt: number, p: { x: number; z: number }, seen: ReturnType<typeof lookedAt>) {
      if (!still) {
        t += dt;
        nods -= dt;
        faces += (agentFaces(p) - faces) * Math.min(1, dt * 4);
      }
      marnie.set(0, g.position.x + AGENT.x, ROOM.floor, g.position.z + AGENT.z, faces, FIGURE_SCALE, nods > 0 ? 'nod' : 'idle2', t / 5);
      marnie.commit();
      if ((frame.visible = seen?.on === 'wall')) {
        const q = all[seen!.i];
        frame.position.set(q.side * (ROOM.x - 0.014), q.y, q.z);
      }
      if ((marker.visible = seen?.on === 'model')) {
        const [x, z] = onModel(homes[seen!.i].mid[0], homes[seen!.i].mid[1]);
        marker.position.set(x, TABLE.h + 0.14 + Math.sin(t * 4) * 0.012, z);
      }
    },
  };
}
