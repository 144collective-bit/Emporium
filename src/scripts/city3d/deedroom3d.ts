/*
 * The inside of a deed's bungalow, drawn (docs/deeds-plan.md Phase 2; laid out by deedroom.ts, loaded with the first door
 * that opens). Everything solid is one mesh, painted on its corners in the house's flat shades (as Degen's rooms: unlit,
 * a top, a side and an end each in its shade); the windows' daylight, the lamps and their pools are one more each: four
 * draw calls. The black outlines are the city's own (post.ts). Its colours are the home's (deedlooks.ts): one room, painted
 * again when he goes into a home of another scheme.
 *
 * The camera sees no further than the room while he's in it (index.ts), so the city over it isn't drawn.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { fx, glowMat, lit } from './kit';
import { DOOR, OPENINGS, ROOM, SPLIT_X, THINGS, type ThingKind } from './deedroom';
import { LOOKS, type DeedLook, type LookId } from './deedlooks';
import type { SealedRect } from './sealed';

const [TOP, SIDE_Z, SIDE_X, UNDER] = [1, 0.88, 0.78, 0.6];
/** What every home has the same */
const C = {
  skirting: '#f6efe0', ceiling: '#f4ecdc', ink: '#23222a', cream: '#f3e8d2', gold: '#e2ad3b', pink: '#e0508f', blue: '#31548a', teal: '#1f8f8c',
  white: '#f4f3ee', steel: '#a9b3bb', green: '#3f8f4e', pot: '#c06a43', red: '#c9483f', sky: '#bfe6ff',
};
type Box6 = readonly [number, number, number, number, number, number];

/** Its four meshes' shapes, painted in a home's colours: everything solid, the day's windows, the lamps, their pools */
function shapes(L: DeedLook) {
  const parts: THREE.BufferGeometry[] = [];
  const day: THREE.BufferGeometry[] = [];
  const lamps: THREE.BufferGeometry[] = [];
  const paint = (g: THREE.BufferGeometry, hex: string, k: number | ((n: THREE.Vector3) => number)) => {
    const [c, n] = [new THREE.Color(hex), g.getAttribute('normal')];
    const out = new Float32Array(n.count * 3);
    const v = new THREE.Vector3();
    for (let i = 0; i < n.count; i++) {
      const s = typeof k === 'number' ? k : k(v.fromBufferAttribute(n, i));
      out.set([c.r * s, c.g * s, c.b * s], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(out, 3));
    g.deleteAttribute('uv');
    return g.index ? g.toNonIndexed() : g;
  };
  const shade = (n: THREE.Vector3) => (n.y > 0.5 ? TOP : n.y < -0.5 ? UNDER : Math.abs(n.z) > Math.abs(n.x) ? SIDE_Z : SIDE_X);
  /** A box x0, y0, z0 to x1, y1, z1 (heights over the floor) */
  const box = ([x0, y0, z0, x1, y1, z1]: Box6, hex: string, into = parts, k: typeof shade | number = shade) =>
    into.push(paint(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), hex, k));
  const tube = (x: number, y0: number, z: number, r0: number, r1: number, h: number, hex: string, into = parts, k: typeof shade | number = shade) =>
    into.push(paint(new THREE.CylinderGeometry(r1, r0, h, 12).translate(x, y0 + h / 2, z), hex, k));
  const { x: X, z: Z, ceil: H } = ROOM;
  const [sx0, sx1] = SPLIT_X;
  const T = 0.1;

  /* The shell: thin boxes round it, their insides facing in */
  box([-X, -0.05, 0.7, sx0, 0, Z], L.bathFloor);
  box([-X, -0.05, -Z, sx0, 0, 0.7], L.carpet);
  const kitchenZ = 1.62;
  for (let i = 0, x = sx0; x < X - 1e-6; i++, x += 0.22) box([x, -0.05, -Z, Math.min(X, x + 0.22), 0, kitchenZ], L.boards[1 - (i % 2)]);
  for (let i = 0, x = sx0; x < X - 1e-6; i++, x += 0.44) for (let j = 0, z = kitchenZ; z < Z - 1e-6; j++, z += 0.44) box([x, -0.05, z, Math.min(X, x + 0.44), 0, Math.min(Z, z + 0.44)], L.lino[1 - ((i + j) % 2)]);
  box([-X - T, H, -Z - T, X + T, H + T, Z + T], C.ceiling, parts, 0.92);
  box([X, 0, -Z - T, X + T, H, Z + T], L.wall);
  box([-X - T, 0, -Z - T, -X, H, 0.65], L.wall);
  box([-X - T, 0, 0.65, -X, H, Z + T], L.tile);
  box([-X, 0, -Z - T, X, H, -Z], L.wall);
  box([-X, 0, Z, sx0, H, Z + T], L.tile);
  box([sx0, 0, Z, X, H, Z + T], L.wall);

  /* What stands in it: a drawing for every kind, `p` its rectangle, `h` its height */
  const draw: Record<ThingKind, (p: SealedRect, h: number, y0: number) => void> = {
    wall: ([x0, z0, x1, z1], h) => {
      box([x0, 0, z0, x1, h, z1], L.wall);
      if (x1 - x0 > 0.5) return box([x0, 0, z1, x1, h, z1 + 0.006], L.tile);
      // (the lounge's side of the partition, a colour of its own; the bathroom's side tiled)
      box([x1, 0, z0, x1 + 0.006, h, z1], z0 < 0 ? L.feature : L.wall);
      if (z0 > 0.7) box([x0 - 0.006, 0, z0, x0, h, z1], L.tile);
    },
    lintel: ([x0, z0, x1, z1], h, y0) => {
      box([x0, y0, z0, x1, h, z1], L.wall);
      for (const z of [z0, z1]) box([x0 - 0.02, 0, z - 0.03, x1 + 0.02, y0, z + 0.03], C.skirting);
      box([x0 - 0.02, y0 - 0.03, z0 - 0.03, x1 + 0.02, y0 + 0.03, z1 + 0.03], C.skirting);
    },
    sofa: ([x0, z0, x1, z1], h) => {
      box([x0 + 0.03, 0.04, z0 + 0.03, x1, 0.16, z1 - 0.03], L.sofaDark);
      const m = (z0 + z1) / 2;
      for (const [a, b] of [[z0 + 0.13, m - 0.01], [m + 0.01, z1 - 0.13]]) box([x0, 0.16, a, x1 - 0.13, 0.24, b], L.sofa);
      box([x1 - 0.14, 0.12, z0 + 0.1, x1, h, z1 - 0.1], L.sofa);
      for (const [a, b] of [[z0, z0 + 0.12], [z1 - 0.12, z1]]) box([x0 + 0.02, 0.04, a, x1, 0.34, b], L.sofa);
      box([x1 - 0.24, 0.24, z0 + 0.16, x1 - 0.13, 0.42, z0 + 0.4], L.cushions[0]);
      box([x1 - 0.24, 0.24, z1 - 0.4, x1 - 0.13, 0.42, z1 - 0.16], L.cushions[1]);
    },
    table: ([x0, z0, x1, z1], h) => {
      // (its rug first)
      box([x0 - 0.45, 0, z0 - 0.35, x1 + 0.35, 0.012, z1 + 0.35], C.cream);
      box([x0 - 0.38, 0.012, z0 - 0.28, x1 + 0.28, 0.018, z1 + 0.28], L.rug);
      box([x0 - 0.3, 0.018, z0 - 0.2, x1 + 0.2, 0.024, z1 + 0.2], C.cream);
      box([x0, h - 0.03, z0, x1, h, z1], L.wood);
      for (const x of [x0 + 0.03, x1 - 0.03]) for (const z of [z0 + 0.03, z1 - 0.03]) box([x - 0.015, 0.024, z - 0.015, x + 0.015, h - 0.03, z + 0.015], C.ink);
      box([x0 + 0.08, h, z0 + 0.12, x0 + 0.22, h + 0.02, z0 + 0.32], C.blue);
      tube(x1 - 0.1, h, z1 - 0.14, 0.03, 0.035, 0.07, C.white);
    },
    tv: ([x0, z0, x1, z1], h) => {
      box([x0, 0.03, z0, x1, h, z1], L.wood);
      box([x1, 0.06, z0 + 0.04, x1 + 0.006, h - 0.03, (z0 + z1) / 2 - 0.01], C.cream);
      box([x1, 0.06, (z0 + z1) / 2 + 0.01, x1 + 0.006, h - 0.03, z1 - 0.04], C.cream);
      box([x0 + 0.04, 0.42, z0 + 0.08, x0 + 0.08, 0.92, z1 - 0.08], C.ink);
      box([x0 + 0.08, 0.45, z0 + 0.11, x0 + 0.084, 0.89, z1 - 0.11], '#2c4260');
    },
    shelf: ([x0, z0, x1, z1], h) => {
      box([x0, 0, z0, x1, h, z0 + 0.03], L.wood);
      for (const x of [x0, x1 - 0.03]) box([x, 0, z0, x + 0.03, h, z1], L.wood);
      const spines = [C.red, C.cream, C.blue, C.gold, C.green, C.pink, C.teal];
      for (let i = 0; i < 5; i++) {
        const y = (i * (h - 0.03)) / 4;
        box([x0, y, z0, x1, y + 0.03, z1], L.wood);
        if (i === 4) continue;
        for (let k = 0, x = x0 + 0.05; x < x1 - 0.1; k++) {
          const w = 0.035 + ((k * 7 + i * 5) % 4) * 0.012;
          if ((k + i * 3) % 6 !== 5) box([x, y + 0.03, z0 + 0.04, x + w, y + 0.15 + ((k * 3 + i) % 3) * 0.022, z1 - 0.03], spines[(k * 3 + i * 2) % spines.length]);
          x += w + 0.006;
        }
      }
    },
    plant: ([x0, z0, x1, z1]) => {
      const [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2];
      tube(x, 0, z, 0.08, 0.11, 0.2, C.pot);
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4;
        const g = new THREE.SphereGeometry(0.1, 6, 4).scale(0.45, 1.5, 0.9).rotateX(0.5).rotateY(a).translate(x + Math.sin(a) * 0.08, 0.32 + (i % 3) * 0.1, z + Math.cos(a) * 0.08);
        parts.push(paint(g, i % 2 ? C.green : '#57a85f', (n) => 0.72 + 0.28 * Math.max(0, n.y)));
      }
    },
    lamp: ([x0, z0, x1, z1], h) => {
      const [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2];
      tube(x, 0, z, 0.09, 0.09, 0.025, C.ink);
      tube(x, 0.02, z, 0.012, 0.012, h - 0.2, C.ink);
      tube(x, h - 0.2, z, 0.12, 0.08, 0.2, '#ffd9a0', lamps, 1);
    },
    counter: ([x0, z0, x1, z1], h) => {
      box([x0, 0.05, z0 + 0.04, x1, h - 0.04, z1], L.units);
      box([x0, 0, z0 + 0.08, x1, 0.05, z1], C.ink);
      box([x0, h - 0.04, z0, x1 + 0.02, h, z1], C.cream);
      for (let i = 0; i < 4; i++) {
        const [a, b] = [x0 + ((x1 - x0) * i) / 4 + 0.015, x0 + ((x1 - x0) * (i + 1)) / 4 - 0.015];
        box([a, 0.08, z0 + 0.034, b, h - 0.07, z0 + 0.04], L.unitDoors);
        box([a + 0.12, h - 0.12, z0 + 0.022, b - 0.12, h - 0.1, z0 + 0.034], C.steel);
      }
      // The sink and its tap, the hob, a kettle; tiles behind and two cupboards over
      box([x0 + 0.2, h, z0 + 0.09, x0 + 0.56, h + 0.008, z1 - 0.08], C.steel);
      box([x0 + 0.23, h + 0.008, z0 + 0.12, x0 + 0.53, h + 0.012, z1 - 0.11], '#7c8890');
      box([x0 + 0.37, h, z1 - 0.07, x0 + 0.39, h + 0.16, z1 - 0.05], C.steel);
      box([x0 + 0.37, h + 0.14, z1 - 0.2, x0 + 0.39, h + 0.16, z1 - 0.05], C.steel);
      box([x0 + 0.85, h, z0 + 0.06, x0 + 1.25, h + 0.01, z1 - 0.06], C.ink);
      for (const [a, c] of [[0.95, 0.14], [1.15, 0.14], [0.95, 0.27], [1.15, 0.27]]) tube(x0 + a, h + 0.01, z0 + c, 0.055, 0.055, 0.004, '#4a4a55');
      tube(x1 - 0.2, h, z1 - 0.16, 0.06, 0.045, 0.12, C.red);
      box([x0, h, z1 - 0.008, x1, 0.95, z1], L.tile);
      box([x0, 0.95, z1 - 0.2, x0 + 0.15, 1.35, z1], L.unitDoors);
      box([x0 + 0.75, 0.95, z1 - 0.2, x1, 1.35, z1], L.unitDoors);
      box([(x0 + 0.75 + x1) / 2 - 0.004, 0.97, z1 - 0.206, (x0 + 0.75 + x1) / 2 + 0.004, 1.33, z1 - 0.2], C.ink);
    },
    fridge: ([x0, z0, x1, z1], h) => {
      box([x0 + 0.01, 0.02, z0 + 0.03, x1 - 0.01, h, z1], C.cream);
      box([x0 + 0.01, h * 0.62, z0 + 0.024, x1 - 0.01, h * 0.62 + 0.012, z0 + 0.03], C.ink);
      for (const [a, b] of [[0.3, 0.55], [0.68, 0.85]]) box([x1 - 0.07, h * a, z0 + 0.01, x1 - 0.05, h * b, z0 + 0.03], C.steel);
      box([x0 + 0.08, 0.75, z0 + 0.024, x0 + 0.15, 0.82, z0 + 0.03], C.pink);
      box([x0 + 0.18, 0.72, z0 + 0.024, x0 + 0.23, 0.77, z0 + 0.03], C.gold);
    },
    bed: ([x0, z0, x1, z1], h) => {
      box([x0, 0, z0, x0 + 0.05, 0.62, z1], L.wood);
      box([x0 + 0.05, 0.05, z0 + 0.02, x1, 0.16, z1 - 0.02], L.wood);
      box([x0 + 0.05, 0.16, z0, x1 - 0.02, h - 0.03, z1], C.white);
      box([x0 + 0.5, 0.14, z0 - 0.01, x1, h, z1 + 0.01], L.bed);
      box([x0 + 0.44, h - 0.02, z0 - 0.01, x0 + 0.56, h + 0.006, z1 + 0.01], L.bedFold);
      for (const [a, b] of [[z0 + 0.08, (z0 + z1) / 2 - 0.04], [(z0 + z1) / 2 + 0.04, z1 - 0.08]]) box([x0 + 0.08, h - 0.03, a, x0 + 0.34, h + 0.05, b], C.white);
    },
    bedside: ([x0, z0, x1, z1], h) => {
      box([x0, 0, z0, x1, h, z1], L.wood);
      box([x1, h * 0.4, z0 + 0.03, x1 + 0.006, h * 0.85, z1 - 0.03], C.cream);
      const [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2];
      tube(x, h, z, 0.03, 0.03, 0.08, C.ink);
      tube(x, h + 0.08, z, 0.075, 0.05, 0.1, '#ffd9a0', lamps, 1);
    },
    wardrobe: ([x0, z0, x1, z1], h) => {
      box([x0, 0, z0, x1, h, z1], L.wood);
      const m = (x0 + x1) / 2;
      for (const [a, b, k] of [[x0 + 0.03, m - 0.01, m - 0.05], [m + 0.01, x1 - 0.03, m + 0.03]]) {
        box([a, 0.05, z0 - 0.012, b, h - 0.04, z0], C.cream);
        box([k, h * 0.45, z0 - 0.03, k + 0.02, h * 0.6, z0 - 0.012], C.ink);
      }
    },
    bath: ([x0, z0, x1, z1], h) => {
      box([x0, 0, z0, x1, h, z1], C.white);
      box([x0 + 0.06, h, z0 + 0.06, x1 - 0.06, h + 0.004, z1 - 0.06], C.sky);
      box([x0 + 0.02, h, z1 - 0.32, x0 + 0.05, h + 0.12, z1 - 0.2], C.steel);
      // The curtain drawn back at its foot
      box([x1 - 0.2, 0.1, z0 - 0.02, x1, 1.3, z0], L.curtains[2]);
      box([x0, 1.3, z0 - 0.02, x1, 1.32, z0], C.steel);
    },
    toilet: ([x0, z0, x1, z1], h) => {
      box([x0, 0.12, z0, x0 + 0.13, 0.52, z1], C.white);
      box([x0 + 0.1, 0, z0 + 0.07, x1 - 0.06, h - 0.05, z1 - 0.07], C.white);
      box([x0 + 0.13, h - 0.05, z0 + 0.02, x1, h, z1 - 0.02], C.cream);
    },
    basin: ([x0, z0, x1, z1], h) => {
      box([x0 + 0.13, 0, z0 + 0.02, x1 - 0.13, h - 0.1, z0 + 0.14], C.white);
      box([x0, h - 0.1, z0, x1, h, z1], C.white);
      box([x0 + 0.05, h, z0 + 0.06, x1 - 0.05, h + 0.004, z1 - 0.04], C.sky);
      box([x0 + 0.03, 0.75, z0 + 0.008, x1 - 0.03, 1.2, z0 + 0.02], C.ink);
      box([x0 + 0.05, 0.77, z0 + 0.02, x1 - 0.05, 1.18, z0 + 0.024], '#d5ecf2');
    },
  };
  for (const t of THINGS) draw[t.kind](t.rect, t.h, t.y0 ?? 0);

  /* Skirting boards where a wall is clear */
  const S = 0.07;
  box([X - 0.015, 0, -Z, X, S, DOOR.z - DOOR.half - 0.05], C.skirting);
  box([X - 0.015, 0, DOOR.z + DOOR.half + 0.05, X, S, Z], C.skirting);
  box([sx1, 0, -Z, X, S, -Z + 0.015], C.skirting);
  box([sx1, 0, OPENINGS[0][1] + 0.03, sx1 + 0.015, S, OPENINGS[1][0] - 0.03], C.skirting);

  /* The front door from inside: its frame, the door, its handle, the light over it; a mat; a row of coat hooks */
  const [d0, d1] = [DOOR.z - DOOR.half, DOOR.z + DOOR.half];
  box([X - 0.03, 0, d0 - 0.05, X, DOOR.h + 0.05, d1 + 0.05], C.skirting);
  box([X - 0.045, 0.01, d0, X - 0.03, DOOR.h, d1], L.door);
  for (const [a, b] of [[0.1, 0.5], [0.6, 0.85]]) box([X - 0.052, a, d0 + 0.1, X - 0.045, b, d1 - 0.1], L.doorPanels);
  box([X - 0.07, 0.56, d0 + 0.05, X - 0.045, 0.6, d0 + 0.09], C.gold);
  box([X - 0.5, 0, d0, X - 0.12, 0.014, d1], C.ink);
  box([X - 0.02, 0.98, 1.72, X, 1.03, 2.3], L.wood);
  for (const z of [1.8, 1.97, 2.14]) box([X - 0.05, 0.97, z, X - 0.02, 0.99, z + 0.02], C.ink);
  box([X - 0.09, 0.55, 1.93, X - 0.03, 0.97, 2.06], C.gold);

  /* The windows: daylight behind a net, a frame and curtains (nothing to see through: the room's under the ground) */
  const pane = (at: number, along: 'x' | 'z', dir: 1 | -1, a0: number, a1: number, y0: number, y1: number, curtain: string | null) => {
    /** A box against the wall: `a` along it, `o` out from it into the room */
    const on = (a: number, b: number, lo: number, hi: number, o0: number, o1: number, hex: string, into = parts, k: typeof shade | number = shade) => {
      const [p, q] = [at + dir * o0, at + dir * o1].sort((m, n) => m - n);
      box(along === 'z' ? [p, lo, a, q, hi, b] : [a, lo, p, b, hi, q], hex, into, k);
    };
    on(a0 - 0.04, a1 + 0.04, y0 - 0.04, y1 + 0.04, 0, 0.012, C.skirting);
    on(a0, a1, y0, y1, 0.012, 0.018, C.sky, day, 1);
    on((a0 + a1) / 2 - 0.012, (a0 + a1) / 2 + 0.012, y0, y1, 0.018, 0.026, C.skirting);
    on(a0 - 0.08, a1 + 0.08, y0 - 0.07, y0 - 0.04, 0, 0.05, C.skirting);
    if (!curtain) return;
    on(a0 - 0.2, a1 + 0.2, y1 + 0.07, y1 + 0.09, 0.03, 0.05, C.ink);
    for (const [p, q] of [[a0 - 0.17, a0 + 0.05], [a1 - 0.05, a1 + 0.17]]) for (let i = 0; i < 4; i++) on(p + ((q - p) * i) / 4, p + ((q - p) * (i + 1)) / 4, y0 - 0.12, y1 + 0.07, 0.03, i % 2 ? 0.07 : 0.05, curtain);
  };
  pane(X, 'z', -1, -1.9, -0.6, 0.62, 1.24, L.curtains[0]);
  pane(-X, 'z', 1, -2.2, -1.5, 0.78, 1.26, L.curtains[1]);
  pane(-X, 'z', 1, 1.35, 1.75, 0.85, 1.25, null);
  pane(Z, 'x', -1, 0.4, 0.8, 0.98, 1.3, null);

  /* A picture on the bedroom's wall: a skyline at dusk, made up */
  const picture = (x0: number, x1: number, y0: number, y1: number, z: number) => {
    box([x0, y0, z, x1, y1, z + 0.015], C.ink);
    box([x0 + 0.03, y0 + 0.03, z + 0.015, x1 - 0.03, y1 - 0.03, z + 0.019], '#f08a5d');
    const w = (x1 - x0 - 0.06) / 5;
    for (let i = 0; i < 5; i++) box([x0 + 0.03 + i * w, y0 + 0.03, z + 0.019, x0 + 0.03 + (i + 1) * w - 0.008, y0 + 0.08 + ((i * 7) % 4) * 0.035, z + 0.023], '#2b2350');
  };
  picture(-1.75, -1.1, 0.72, 1.12, -Z);

  /* The lights: a shade on a flex in each room, its pool on the floor */
  const pools: THREE.BufferGeometry[] = [];
  const pool = (x: number, z: number, r: number, y: number) => {
    const g = new THREE.PlaneGeometry(r * 2, r * 2).rotateX(-Math.PI / 2).translate(x, y, z);
    pools.push(g);
  };
  for (const [x, z, r] of [[1.0, -0.5, 1.3], [-1.35, -0.7, 0.95], [-1.35, 1.55, 0.8]]) {
    box([x - 0.005, H - 0.16, z - 0.005, x + 0.005, H, z + 0.005], C.ink);
    tube(x, H - 0.25, z, 0.14, 0.05, 0.1, C.cream);
    tube(x, H - 0.262, z, 0.1, 0.1, 0.01, '#ffe2b0', lamps, 1);
    pool(x, z, r, 0.03);
  }

  return [parts, day, lamps, pools].map((list) => {
    const merged = mergeGeometries(list)!;
    for (const one of list) one.dispose();
    return merged;
  });
}

export function createDeedRoom(look: LookId) {
  const g = new THREE.Group();
  g.name = 'deed room';
  const solid = lit(new THREE.MeshBasicMaterial({ vertexColors: true }), 0.95, 0.7);
  const glow = lit(new THREE.MeshBasicMaterial({ vertexColors: true }), 0.85, 0.16);
  const bulbs = lit(new THREE.MeshBasicMaterial({ vertexColors: true }), 0.95, 1.05);
  let painted = look;
  const [parts, day, lamps, pools] = shapes(LOOKS[look]);
  // (the day's windows and the lamps told apart: one goes dark at night, the other doesn't)
  const meshes = [new THREE.Mesh(parts, solid), new THREE.Mesh(day, glow), new THREE.Mesh(lamps, bulbs), fx(new THREE.Mesh(pools, glowMat('#ffcf8a', 0.16)))];
  g.add(...meshes);
  g.position.y = ROOM.floor;
  g.visible = false;
  // (it moves only when he goes into another home; nothing under the ground throws a shadow)
  g.traverse((o) => (o.castShadow = o.receiveShadow = false));
  return {
    g,
    /** Painted for another home: the same meshes and materials, the old shapes let go of */
    wear(next: LookId) {
      if (next === painted) return;
      painted = next;
      shapes(LOOKS[next]).forEach((geo, i) => {
        meshes[i].geometry.dispose();
        meshes[i].geometry = geo;
      });
    },
  };
}
