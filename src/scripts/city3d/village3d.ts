/*
 * Aldwyn's Green's terraces drawn (docs/south-plan.md Phase 3, step 3a; the data is southterraces.ts), a district loaded
 * as you approach (districts.ts `LAZY_DISTRICTS` id `village`), as sites of a few houses each (tilework.ts), as the
 * owner's photo: red brick (some yellow, painted or pebble-dashed), a slate roof, a two-storey white bay, a chimney on
 * every other party wall, a dormer on about one in four, a low front wall with a gate.
 *
 * One house's pieces, made once and copied to every house (`Batch.instances()`), stretched to its frontage and stood
 * level on its base (its plinth down to the ground where the hill falls away): walls, roof, bay, windows (lit at night,
 * by each house's `lit`), door, gables at a row's ends, chimneys, dormers at every distance; sills, the fanlight and the
 * chimney pots near only (the owner's call: full near, simple far), not on phones. The front yards, front walls, rear
 * yards, alleys and ginnels on the rolling ground (their Batch lifted onto it).
 */
import * as THREE from 'three';
import type { Tick } from './world';
import { Batch, neon, toon } from './kit';
import { site } from './tilework';
import { COVER, SOIL, STONE } from './palette';
import { shift } from './streetfaces';
import { GARDEN, GARDENS } from './southgardens';
import { boardFence, sideGate } from './gardenkit3d';
import { drawAlley } from './alley3d';
import { ALLEY_DRESS_OF, ALLEY_SOLIDS } from './alleydress';
import { CURTAINS, DRESS_OF, FRONT_RUNS, YARD as YARD_DRESS, YARD_RUNS, YARD_SOLIDS, backRuns } from './terracedress';
import { tagSegs } from './climbable';
import { addSolids } from './solids';
import { ALLEYS, DOOR_U, GINNELS, HOUSES, TERRACE, WALL_H, frontWalls, houseFoot, plotOf, type House } from './southterraces';
import { CHANCEL, CHURCH_BASE, CHURCH_LOW, CHURCH_PATH, HEIGHTS, LYCHGATE, NAVE, PATH_W, PORCH, PORCH_DOOR, SPIRE_TIP, TOWER } from './aldwyns';
import { BENCH_L, CHURCHYARD_SOLIDS, FLOWER_BED, GRAVE_DRESS, GRAVES, YARD_BENCH, YARD_EDGE, YARD_PATH, YARD_PATH_W, YARD_WALL, YARD_WALL_H, YARD_WALL_RUNS, YEWS } from './churchyard';
import { PLANT } from './palette';
import { registerHighRoad } from './highroad3d';
import { pubPlaces } from './pubgames';
import { pubSpot } from './pubgames3d';
import { PUB_PLACES, PUB_PLAY } from './pubroom';
import { drawRecDress, registerRecDress } from './recdress3d';
import { BENCHES, BOWL, BRIDGE, FOOTPATH, FUNBOX, GOALS, PAVILION, PAVILION_H, PITCH, PLAYGROUND, QUARTER, RAIL, REC_PATH, SKATE, SLIDE, SWINGS, VERANDA, PATH_W as REC_PATH_W, recBridgeY } from './rec';

export const SELF = import.meta.url;

type Pt = [number, number];
type Rect = [number, number, number, number];

/* ---------- Materials ---------- */

const FRONTS = { red: toon('#9b3b2a'), yellow: toon('#c9a85a'), pebbledash: toon('#b9b2a2') } as const;
const PAINTED = new Map<string, THREE.Material>();
const paintOf = (c: string) => PAINTED.get(c) ?? (PAINTED.set(c, toon(c)), PAINTED.get(c)!);
const DOORS = new Map<string, THREE.Material>();
const doorOf = (c: string) => DOORS.get(c) ?? (DOORS.set(c, toon(c)), DOORS.get(c)!);
const RENDER = toon('#efe9dc');
const SLATE = toon('#3e4352');
const LEAD = toon('#2b2e38');
const SILL = toon('#e8e2d4');
const PLINTH_COURSE = toon('#3a2a28');
const RIDGE = toon('#2b2f3a');
const BRASS = toon('#c9a14a');
const CURTAIN_MATS = CURTAINS.map((c) => toon(c));
const NETS = toon('#efece4');
const BLIND = toon('#d9cdb4');
const WOOD = toon('#7a5638');
const FLOWER = toon('#d9608a');
const IRON = toon('#1e2128');
const DISH = toon('#d7d9de');
const SOIL_BED = toon(SOIL.bed);
const YARD_GRAVEL = toon(STONE.gravel);
const HEDGE = toon(PLANT.hedge);
const SHRUB = toon(PLANT.shrub);
const MAT = toon('#5a4636');
const TYRE = toon('#1b1b1f');
const BIKE = toon('#2c9a92');
const BIN = toon('#2f4a3a');
const LIDS = [toon('#2f4a3a'), toon('#2a4f8a'), toon('#6b4a32'), toon('#2b2d3a')];
const LINE_POST = toon('#c8c6cf');
const WASHING = [toon('#f2ecd9'), toon('#7a9ad0'), toon('#d9608a'), toon('#e7dfa6')];
/** Half the front gate's gap */
const GATE_HALF = 0.4;
const POT = toon('#a0522d');
const WIN_DARK = toon('#27324a');
const WIN_LIT = neon('#ffd99a', 0.12, 1.05);
const YARD = toon(COVER.garden);
const PAVING = toon(STONE.paving);
const ALLEY = toon(STONE.path);
const CAP = toon(STONE.cap);
const SHED = toon('#4f6150');
const GARDEN_OF = new Map(GARDENS.map((g) => [g.house, g]));

/* ---------- One house, in its own frame (x along its front, z out of it, y up from its base; 2.8 wide) ---------- */

const W0 = 2.8;
const { depth: D, eaves: E, ridge: R, bayOut: BO } = TERRACE;
const OVER = 0.15;
const BAY_X = 0.5;

/** A geometry from triangles, each wound to face along `n` */
function tris(list: { p: number[][]; n: number[] }[]) {
  const pos: number[] = [];
  const nor: number[] = [];
  const v = new THREE.Vector3();
  for (const { p, n } of list) {
    const [a, b, c] = p.map((q) => new THREE.Vector3(...q));
    const face = v.subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
    const order = face.dot(new THREE.Vector3(...n)) >= 0 ? [a, b, c] : [a, c, b];
    const nn = new THREE.Vector3(...n).normalize();
    for (const q of order) (pos.push(q.x, q.y, q.z), nor.push(nn.x, nn.y, nn.z));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex([...Array(pos.length / 3).keys()]);
  return g;
}
const quad = (a: number[], b: number[], c: number[], d: number[], n: number[]) => [{ p: [a, b, c], n }, { p: [a, c, d], n }];
const box = (w: number, h: number, d: number, x: number, y: number, z: number) => {
  const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  g.deleteAttribute('uv');
  return g;
};
const merge = (gs: THREE.BufferGeometry[]) => {
  const pos: number[] = [];
  const nor: number[] = [];
  for (const g of gs) {
    const ng = g.index ? g.toNonIndexed() : g;
    pos.push(...ng.getAttribute('position').array);
    nor.push(...ng.getAttribute('normal').array);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setIndex([...Array(pos.length / 3).keys()]);
  return out;
};

const PIECES = (() => {
  const h = W0 / 2;
  const body = box(W0, E, D, 0, E / 2, -D / 2);
  const plinth = box(W0, 1, D, 0, -0.5, -D / 2);
  const roof = tris([
    ...quad([-h, E, OVER], [h, E, OVER], [h, E + R, -D / 2], [-h, E + R, -D / 2], [0, D / 2 + OVER, R]),
    ...quad([-h, E, -D - OVER], [h, E, -D - OVER], [h, E + R, -D / 2], [-h, E + R, -D / 2], [0, D / 2 + OVER, -R]),
  ]);
  const gable = (s: number) => tris([{ p: [[s * h, E, 0], [s * h, E, -D], [s * h, E + R, -D / 2]], n: [s, 0, 0] }]);
  // The bay: a canted prism, two storeys, its lid
  const outline: Pt[] = [[BAY_X - 0.75, 0], [BAY_X - 0.45, BO], [BAY_X + 0.45, BO], [BAY_X + 0.75, 0]];
  const bayFaces: { p: number[][]; n: number[] }[] = [];
  for (let i = 0; i < 3; i++) {
    const [a, c] = [outline[i], outline[i + 1]];
    const n = [c[1] - a[1], 0, -(c[0] - a[0])];
    const fix = n[2] < 0 ? -1 : 1;
    bayFaces.push(...quad([a[0], 0.02, a[1]], [c[0], 0.02, c[1]], [c[0], E - 0.12, c[1]], [a[0], E - 0.12, a[1]], [n[0] * fix, 0, n[2] * fix]));
  }
  const bay = tris(bayFaces);
  const bayLid = tris(quad([BAY_X - 0.82, E - 0.1, 0], [BAY_X + 0.82, E - 0.1, 0], [BAY_X + 0.5, E - 0.1, BO + 0.08], [BAY_X - 0.5, E - 0.1, BO + 0.08], [0, 1, 0]));
  const bayLidEdge = box(1.0, 0.1, 0.05, BAY_X, E - 0.15, BO + 0.06);
  // The windows: the bay's front, down and up; over the door
  const win = (x: number, y0: number, y1: number, z: number, w: number) => tris(quad([x - w / 2, y0, z], [x + w / 2, y0, z], [x + w / 2, y1, z], [x - w / 2, y1, z], [0, 0, 1]));
  // (a narrow window on each of the bay's slanted sides too, so they read as glazed, not blank)
  const onSide = (a: Pt, c: Pt, y0: number, y1: number, w: number) => {
    const l = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const t = [(c[0] - a[0]) / l, (c[1] - a[1]) / l];
    let n = [t[1], -t[0]];
    if (n[1] < 0) n = [-n[0], -n[1]];
    const m = [(a[0] + c[0]) / 2 + n[0] * 0.012, (a[1] + c[1]) / 2 + n[1] * 0.012];
    const [p0, p1] = [[m[0] - (t[0] * w) / 2, m[1] - (t[1] * w) / 2], [m[0] + (t[0] * w) / 2, m[1] + (t[1] * w) / 2]];
    return tris(quad([p0[0], y0, p0[1]], [p1[0], y0, p1[1]], [p1[0], y1, p1[1]], [p0[0], y1, p0[1]], [n[0], 0, n[1]]));
  };
  const sides = (y0: number, y1: number) => [onSide(outline[0], outline[1], y0, y1, 0.3), onSide(outline[2], outline[3], y0, y1, 0.3)];
  // (and at the back, docs/village-plan.md Phase 3: a kitchen window and a back door below, two bedrooms' windows above)
  const rear = (x: number, y0: number, y1: number, w: number) => tris(quad([x - w / 2, y0, -D - 0.012], [x + w / 2, y0, -D - 0.012], [x + w / 2, y1, -D - 0.012], [x - w / 2, y1, -D - 0.012], [0, 0, -1]));
  const winDown = merge([win(BAY_X, 0.32, 1.05, BO + 0.012, 0.72), ...sides(0.32, 1.05), rear(BAY_X, 0.45, 1.05, 0.7)]);
  const winUp = merge([win(BAY_X, 1.45, 2.08, BO + 0.012, 0.72), win(-DOOR_U, 1.45, 2.08, 0.012, 0.6), ...sides(1.45, 2.08), rear(BAY_X, 1.45, 2.05, 0.7), rear(-DOOR_U, 1.5, 2.0, 0.5)]);
  // Up close: a white frame round the bay's front windows and the one over the door, a sash bar across each
  // (flat strips just proud of the glass: from the street they read as the frame and its bars)
  const strip = (x0: number, x1: number, y0: number, y1: number, z: number) => tris(quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [0, 0, 1]));
  const frame = (x: number, y0: number, y1: number, z: number, w: number) => [
    strip(x - w / 2 - 0.05, x + w / 2 + 0.05, y1 - 0.01, y1 + 0.05, z),
    strip(x - w / 2 - 0.05, x + w / 2 + 0.05, y0 - 0.05, y0 + 0.01, z),
    strip(x - w / 2 - 0.05, x - w / 2 + 0.01, y0, y1, z),
    strip(x + w / 2 - 0.01, x + w / 2 + 0.05, y0, y1, z),
    strip(x - w / 2, x + w / 2, (y0 + y1) / 2 - 0.018, (y0 + y1) / 2 + 0.018, z),
    strip(x - 0.015, x + 0.015, y0, y1, z + 0.002),
  ];
  const frames = merge([...frame(BAY_X, 0.32, 1.05, BO + 0.02, 0.72), ...frame(BAY_X, 1.45, 2.08, BO + 0.02, 0.72), ...frame(-DOOR_U, 1.45, 2.08, 0.02, 0.6)]);
  // (its four raised panels in the door's own paint: docs/townhouse-plan.md Phase 1)
  const panels = [0.3, 0.72].flatMap((y) => [-0.13, 0.13].map((x) => box(0.2, y === 0.3 ? 0.4 : 0.34, 0.012, -DOOR_U + x, y, 0.018)));
  const door = merge([win(-DOOR_U, 0.04, 1.02, 0.012, 0.6), rear(-DOOR_U, 0.04, 1.02, 0.6), ...panels]);
  // The back's sills; the gutters along the eaves front and back and a downpipe down each party wall (near only)
  const backSills = merge([box(0.8, 0.05, 0.1, BAY_X, 0.42, -D - 0.05), box(0.8, 0.05, 0.1, BAY_X, 1.42, -D - 0.05), box(0.6, 0.05, 0.1, -DOOR_U, 1.47, -D - 0.05)]);
  const gutters = merge([
    // (a hopper at the head of each downpipe)
    box(0.13, 0.11, 0.11, h - 0.06, E - 0.17, 0.06),
    box(0.13, 0.11, 0.11, h - 0.06, E - 0.17, -D - 0.06),
    box(W0, 0.08, 0.09, 0, E - 0.05, OVER + 0.03),
    box(W0, 0.08, 0.09, 0, E - 0.05, -D - OVER - 0.03),
    box(0.06, E - 0.09, 0.06, h - 0.06, (E - 0.09) / 2, 0.04),
    box(0.06, E - 0.09, 0.06, h - 0.06, (E - 0.09) / 2, -D - 0.04),
    box(0.06, 0.06, OVER + 0.06, h - 0.06, E - 0.12, OVER / 2 + 0.03),
    box(0.06, 0.06, OVER + 0.06, h - 0.06, E - 0.12, -D - OVER / 2 - 0.03),
  ]);
  const fan = win(-DOOR_U, 1.06, 1.22, 0.012, 0.6);
  const sills = merge([box(0.8, 0.05, 0.1, BAY_X, 1.42, BO + 0.05), box(0.68, 0.05, 0.1, -DOOR_U, 1.42, 0.05), box(0.8, 0.05, 0.1, BAY_X, 0.3, BO + 0.05)]);
  // The chimney on its +x party wall at the ridge, its pots
  // (its oversailing course at the top, in its own brick)
  const chimney = merge([box(0.5, 0.95, 0.9, h, E + R + 0.15, -D / 2), box(0.6, 0.08, 1.0, h, E + R + 0.585, -D / 2)]);
  /* ---- Phase 1 of docs/townhouse-plan.md: the brick's courses, the stone, the door's surround, the roof's finish ---- */
  // A dark plinth course along the foot of the front and the back (round the door), a stone string course at the
  // first floor, stone lintels over the openings in brick
  const plinthCourse = merge([
    box(h - DOOR_U - 0.34, 0.2, 0.02, (-h + (-DOOR_U - 0.34)) / 2, 0.1, 0.01),
    box(h - (-DOOR_U + 0.34), 0.2, 0.02, (h + (-DOOR_U + 0.34)) / 2, 0.1, 0.01),
    box(h - DOOR_U - 0.34, 0.2, 0.02, (-h + (-DOOR_U - 0.34)) / 2, 0.1, -D - 0.01),
    box(h - (-DOOR_U + 0.34), 0.2, 0.02, (h + (-DOOR_U + 0.34)) / 2, 0.1, -D - 0.01),
  ]);
  const stone = merge([
    box(W0, 0.06, 0.03, 0, 1.31, 0.015),
    box(W0, 0.06, 0.03, 0, 1.31, -D - 0.015),
    // (lintels: over the window above the door; at the back over each window and the back door)
    box(0.74, 0.09, 0.05, -DOOR_U, 2.13, 0.025),
    box(0.84, 0.09, 0.05, BAY_X, 2.1, -D - 0.025),
    box(0.84, 0.09, 0.05, BAY_X, 1.1, -D - 0.025),
    box(0.64, 0.09, 0.05, -DOOR_U, 2.05, -D - 0.025),
    box(0.74, 0.09, 0.05, -DOOR_U, 1.07, -D - 0.025),
    // (the door's surround: a pilaster either side and a head over the fanlight, so the door reads set back; its step)
    box(0.09, 1.24, 0.07, -DOOR_U - 0.355, 0.62, 0.035),
    box(0.09, 1.24, 0.07, -DOOR_U + 0.355, 0.62, 0.035),
    box(0.9, 0.12, 0.09, -DOOR_U, 1.3, 0.045),
    box(0.82, 0.08, 0.3, -DOOR_U, 0.04, 0.15),
  ]);
  // Quoins up the row's end wall (dressed stone, long and short in turn), at the front and the back corners
  const quoins = (s: number) =>
    merge(
      Array.from({ length: 8 }, (_, k) => {
        const [y, l] = [0.12 + k * 0.27, k % 2 ? 0.2 : 0.34];
        return [
          box(l, 0.22, 0.025, s * (h - l / 2), y + 0.11, 0.0125),
          box(0.025, 0.22, l, s * (h + 0.0125), y + 0.11, -l / 2),
          box(l, 0.22, 0.025, s * (h - l / 2), y + 0.11, -D - 0.0125),
          box(0.025, 0.22, l, s * (h + 0.0125), y + 0.11, -D + l / 2),
        ];
      }).flat()
    );
  // The ridge's tiles (a roll along the ridge, a house's width exactly: its neighbours' meet it end to end)
  const ridge = new THREE.BoxGeometry(W0, 0.09, 0.09).rotateX(Math.PI / 4).translate(0, E + R + 0.01, -D / 2);
  ridge.deleteAttribute('uv');
  // The door's brass: a letterbox and a knocker
  const brass = merge([box(0.2, 0.045, 0.012, -DOOR_U, 0.6, 0.03), box(0.05, 0.08, 0.02, -DOOR_U, 0.86, 0.032)]);
  const pots = merge([new THREE.CylinderGeometry(0.07, 0.08, 0.25, 6).translate(h, E + R + 0.75, -D / 2 - 0.2), new THREE.CylinderGeometry(0.07, 0.08, 0.25, 6).translate(h, E + R + 0.75, -D / 2 + 0.2)]);
  // A dormer on the front slope, over the door's side
  const dz0 = -1.7;
  const dz1 = -0.75;
  const dy = E + R * (-dz1 / (D / 2));
  const dormer = merge([box(1.0, 0.75, dz1 - dz0, -0.35, dy + 0.3, (dz0 + dz1) / 2), box(1.12, 0.08, dz1 - dz0 + 0.12, -0.35, dy + 0.72, (dz0 + dz1) / 2)]);
  const dormerWin = win(-0.35, dy + 0.05, dy + 0.55, dz1 + 0.012, 0.66);
  /* ---- Phase 3 of docs/townhouse-plan.md: the windows dressed, and what hangs on the front ---- */
  // (a strip just in front of a window's glass at z, behind its frame: x across, y0 to y1)
  // (between the glass and the frame: 2 mm off the glass, 4 mm behind the frame, and in from the frame's edges)
  const pane = (x: number, w: number, y0: number, y1: number, z: number) => box(w - 0.024, y1 - y0 - 0.024, 0.002, x, (y0 + y1) / 2, z + 0.003);
  const OPEN = [
    { x: BAY_X, w: 0.72, y0: 0.32, y1: 1.05, z: BO + 0.012 },
    { x: BAY_X, w: 0.72, y0: 1.45, y1: 2.08, z: BO + 0.012 },
    { x: -DOOR_U, w: 0.6, y0: 1.45, y1: 2.08, z: 0.012 },
  ];
  // Curtains half drawn: a panel at each side of each window
  const curtains = merge(OPEN.flatMap((o) => [pane(o.x - o.w / 2 + 0.085, 0.17, o.y0, o.y1, o.z), pane(o.x + o.w / 2 - 0.085, 0.17, o.y0, o.y1, o.z)]));
  // Nets: the ground floor's bay and the window over the door, their lower part
  const nets = merge([pane(BAY_X, 0.72, 0.32, 0.78, BO + 0.012), pane(-DOOR_U, 0.6, 1.45, 1.8, 0.012)]);
  // Blinds pulled a third of the way down every window
  const blinds = merge(OPEN.map((o) => pane(o.x, o.w, o.y1 - (o.y1 - o.y0) * 0.36, o.y1, o.z)));
  // A window box under the window over the door, its flowers
  const windowBox = box(0.62, 0.11, 0.13, -DOOR_U, 1.38, 0.09);
  const flowers = merge([-0.22, -0.08, 0.06, 0.2].map((x, k) => box(0.1, 0.09 + (k % 2) * 0.03, 0.08, -DOOR_U + x, 1.48 + (k % 2) * 0.015, 0.09)));
  // A hanging basket on a bracket beside the door (the party wall's side), its flowers spilling
  const basket = merge([box(0.03, 0.03, 0.22, -h + 0.22, 1.24, 0.11), new THREE.SphereGeometry(0.11, 8, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).translate(-h + 0.22, 1.12, 0.2)]);
  const basketFlowers = new THREE.SphereGeometry(0.12, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1).translate(-h + 0.22, 1.12, 0.2);
  basketFlowers.deleteAttribute('uv');
  // A satellite dish high on the front by the party wall, on its arm
  const dish = merge([
    new THREE.CylinderGeometry(0.15, 0.13, 0.03, 12).rotateX(Math.PI / 2 - 0.5).rotateY(0.35).translate(-h + 0.28, 1.98, 0.16),
    box(0.03, 0.03, 0.14, -h + 0.28, 1.95, 0.07),
  ]);
  return { body, plinth, roof, gableL: gable(1), gableR: gable(-1), bay, bayLid, bayLidEdge, winDown, winUp, frames, door, fan, sills, backSills, gutters, chimney, pots, dormer, dormerWin, plinthCourse, stone, quoinL: quoins(1), quoinR: quoins(-1), ridge, brass, curtains, nets, blinds, windowBox, flowers, basket, basketFlowers, dish };
})();

/** A house's frame: x along its front (against t: a right-handed frame), z out of its front, stretched to its frontage */
function frameOf(h: House, sy = 1, y = h.base) {
  const [nx, nz] = h.face;
  const sx = h.w / W0;
  return new THREE.Matrix4().makeBasis(new THREE.Vector3(nz * sx, 0, -nx * sx), new THREE.Vector3(0, sy, 0), new THREE.Vector3(nx, 0, nz)).setPosition(h.at[0], y, h.at[1]);
}

/* ---------- A few houses at a time ---------- */

function drawHouses(b: Batch, list: House[], low: boolean) {
  const by = <K,>(key: (h: House) => K) => {
    const m = new Map<K, House[]>();
    for (const h of list) m.set(key(h), [...(m.get(key(h)) ?? []), h]);
    return m;
  };
  const wallOf = (h: House) => (h.front === 'painted' ? paintOf(h.paint) : FRONTS[h.front]);
  const P = PIECES;
  b.detail(() => {
    for (const [mat, hs] of by(wallOf)) {
      b.instances(P.body, mat, hs.map((h) => frameOf(h)));
      b.instances(P.plinth, mat, hs.map((h) => frameOf(h, h.base - h.low + 0.12)));
      b.instances(P.gableL, mat, hs.filter((h) => h.endL).map((h) => frameOf(h)));
      b.instances(P.gableR, mat, hs.filter((h) => h.endR).map((h) => frameOf(h)));
      b.instances(P.chimney, mat, hs.filter((h) => h.chimney).map((h) => frameOf(h)));
    }
    const all = list.map((h) => frameOf(h));
    b.instances(P.roof, SLATE, all);
    // (Phase 1's: the courses, the stone, the quoins at a row's ends, the ridge)
    b.instances(P.plinthCourse, PLINTH_COURSE, all);
    b.instances(P.stone, SILL, all);
    b.instances(P.quoinL, SILL, list.filter((h) => h.endL).map((h) => frameOf(h)));
    b.instances(P.quoinR, SILL, list.filter((h) => h.endR).map((h) => frameOf(h)));
    b.instances(P.ridge, RIDGE, all);
    b.instances(P.bay, RENDER, all);
    b.instances(P.bayLid, LEAD, all);
    b.instances(P.bayLidEdge, RENDER, all);
    b.instances(P.winDown, WIN_LIT, list.filter((h) => h.lit & 1).map((h) => frameOf(h)));
    b.instances(P.winDown, WIN_DARK, list.filter((h) => !(h.lit & 1)).map((h) => frameOf(h)));
    b.instances(P.winUp, WIN_LIT, list.filter((h) => h.lit & 2).map((h) => frameOf(h)));
    b.instances(P.winUp, WIN_DARK, list.filter((h) => !(h.lit & 2)).map((h) => frameOf(h)));
    for (const [c, hs] of by((h) => h.door)) b.instances(P.door, doorOf(c), hs.map((h) => frameOf(h)));
    const dormers = list.filter((h) => h.dormer);
    b.instances(P.dormer, RENDER, dormers.map((h) => frameOf(h)));
    b.instances(P.dormerWin, WIN_LIT, dormers.filter((h) => h.lit & 4).map((h) => frameOf(h)));
    b.instances(P.dormerWin, WIN_DARK, dormers.filter((h) => !(h.lit & 4)).map((h) => frameOf(h)));
  }, 'all');
  if (low) return;
  b.detail(() => {
    b.instances(P.sills, SILL, list.map((h) => frameOf(h)));
    b.instances(P.backSills, SILL, list.map((h) => frameOf(h)));
    b.instances(P.gutters, LEAD, list.map((h) => frameOf(h)));
    b.instances(P.frames, SILL, list.map((h) => frameOf(h)));
    b.instances(P.fan, WIN_LIT, list.filter((h) => h.lit & 8).map((h) => frameOf(h)));
    b.instances(P.fan, WIN_DARK, list.filter((h) => !(h.lit & 8)).map((h) => frameOf(h)));
    b.instances(P.pots, POT, list.filter((h) => h.chimney).map((h) => frameOf(h)));
    b.instances(P.brass, BRASS, list.map((h) => frameOf(h)));
    // (Phase 3: each house's windows and front as terracedress.ts has it)
    const dress = (h: House) => DRESS_OF.get(h.id)!;
    for (const [k, c] of CURTAIN_MATS.entries()) b.instances(P.curtains, c, list.filter((h) => dress(h).window === 'curtains' && dress(h).curtain === k).map((h) => frameOf(h)));
    b.instances(P.nets, NETS, list.filter((h) => dress(h).window === 'nets').map((h) => frameOf(h)));
    b.instances(P.blinds, BLIND, list.filter((h) => dress(h).window === 'blinds').map((h) => frameOf(h)));
    const boxes = list.filter((h) => dress(h).windowBox).map((h) => frameOf(h));
    b.instances(P.windowBox, WOOD, boxes);
    b.instances(P.flowers, FLOWER, boxes);
    const baskets = list.filter((h) => dress(h).basket).map((h) => frameOf(h));
    b.instances(P.basket, IRON, baskets);
    b.instances(P.basketFlowers, FLOWER, baskets);
    b.instances(P.dish, DISH, list.filter((h) => dress(h).dish).map((h) => frameOf(h)));
  });
}

/** A flat outline at y, facing up (its triangles small: it's lifted onto the rolling ground) */
function flat(b: Batch, ring: Pt[], y: number, m: THREE.Material) {
  const shape = new THREE.Shape(ring.map(([x, z]) => new THREE.Vector2(x, -z)));
  const g = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, y, 0);
  g.deleteAttribute('uv');
  b.add(g, m);
}
/** A box along a to c, `w` across, y0 to y1 (on the ground: lifted with it) */
function along(b: Batch, a: Pt, c: Pt, w: number, y0: number, y1: number, m: THREE.Material) {
  const l = Math.hypot(c[0] - a[0], c[1] - a[1]);
  if (l < 1e-3) return;
  const g = new THREE.BoxGeometry(l, y1 - y0, w).rotateY(-Math.atan2(c[1] - a[1], c[0] - a[0])).translate((a[0] + c[0]) / 2, (y0 + y1) / 2, (a[1] + c[1]) / 2);
  g.deleteAttribute('uv');
  b.add(g, m);
}

const ON = 0.15 + 0.006;
/** The houses' gardens: front yards, their walls (near only), rear yards and alleys (exported for tests/southnear.test.ts) */
export function drawGround(b: Batch, list: House[], low: boolean) {
  for (const h of list) {
    const [nx, nz] = h.face;
    // The front yard: paving from the house to its wall
    const f = houseFoot({ ...h, at: [h.at[0] + nx * TERRACE.yard, h.at[1] + nz * TERRACE.yard] }, TERRACE.yard);
    flat(b, f, ON, PAVING);
    const d = DRESS_OF.get(h.id)!;
    // A point of its front in its own frame (x along its front as drawn, v out of it), stretched to its frontage
    const sx = h.w / W0;
    const P = (x: number, v: number): Pt => [h.at[0] + nz * x * sx + nx * v, h.at[1] - nx * x * sx + nz * v];
    const wallV = TERRACE.yard - 0.4;
    // Its front yard's floor (Phase 4 of docs/townhouse-plan.md): gravel, a scrap of lawn or a planted border over the
    // paving, a paved path from the gate to the door in each
    if (d.floor !== 'paved') {
      const inner = [P(-W0 / 2 + 0.02, 0.01), P(W0 / 2 - 0.02, 0.01), P(W0 / 2 - 0.02, wallV - 0.08), P(-W0 / 2 + 0.02, wallV - 0.08)];
      flat(b, inner, ON + 0.002, d.floor === 'gravel' ? YARD_GRAVEL : d.floor === 'lawn' ? YARD : SOIL_BED);
      flat(b, [P(-DOOR_U - 0.36, 0.01), P(-DOOR_U + 0.36, 0.01), P(-DOOR_U + 0.36, wallV), P(-DOOR_U - 0.36, wallV)], ON + 0.004, PAVING);
    }
    // Its front wall, capped, a gate's gap by the door (near only: a knee-high wall is lost at a distance); railings on
    // some, a clipped hedge behind it on others; brick piers either side of the gate, the gate swung open
    b.detail(() => {
      for (const [a, c] of frontWalls(h)) {
        along(b, a, c, 0.1, 0.15, 0.15 + WALL_H, FRONTS.red);
        // (its coping stones: not on phones)
        if (low) continue;
        along(b, a, c, 0.14, 0.15 + WALL_H, 0.15 + WALL_H + 0.04, CAP);
        const top = 0.15 + WALL_H + 0.04;
        if (d.front === 'railings') {
          const l = Math.hypot(c[0] - a[0], c[1] - a[1]);
          const n = Math.max(2, Math.round(l / 0.13));
          for (let k = 1; k < n; k++) {
            const q: Pt = [a[0] + ((c[0] - a[0]) * k) / n, a[1] + ((c[1] - a[1]) * k) / n];
            along(b, [q[0] - (c[0] - a[0]) * 0.006, q[1] - (c[1] - a[1]) * 0.006], [q[0] + (c[0] - a[0]) * 0.006, q[1] + (c[1] - a[1]) * 0.006], 0.025, top, top + 0.34, IRON);
          }
          along(b, a, c, 0.04, top + 0.3, top + 0.34, IRON);
        }
        if (d.front === 'hedge') {
          const into = (q: Pt): Pt => [q[0] - nx * 0.2, q[1] - nz * 0.2];
          along(b, into(a), into(c), 0.24, 0.15, top + 0.22, HEDGE);
        }
      }
      if (low) return;
      // (the gate's piers, capped; the gate open into the yard, on its hinge by the bay's side)
      const [g0, g1] = [P(-DOOR_U - GATE_HALF, wallV), P(-DOOR_U + GATE_HALF, wallV)];
      for (const g of [g0, g1]) {
        along(b, [g[0] - nz * 0.08 * sx, g[1] + nx * 0.08 * sx], [g[0] + nz * 0.08 * sx, g[1] - nx * 0.08 * sx], 0.17, 0.15, 0.15 + WALL_H + 0.14, FRONTS.red);
        along(b, [g[0] - nz * 0.1 * sx, g[1] + nx * 0.1 * sx], [g[0] + nz * 0.1 * sx, g[1] - nx * 0.1 * sx], 0.21, 0.15 + WALL_H + 0.14, 0.15 + WALL_H + 0.19, CAP);
      }
      const leafEnd: Pt = [g1[0] - nx * 0.62, g1[1] - nz * 0.62];
      const hinge: Pt = [g1[0] - nz * 0.1 * sx - nx * 0.05, g1[1] + nx * 0.1 * sx - nz * 0.05];
      for (const y of [0.22, 0.15 + WALL_H + 0.08]) along(b, hinge, leafEnd, 0.025, y, y + 0.035, IRON);
      for (let k = 0; k <= 4; k++) {
        const q: Pt = [hinge[0] + (leafEnd[0] - hinge[0]) * (k / 4), hinge[1] + (leafEnd[1] - hinge[1]) * (k / 4)];
        along(b, [q[0] - nx * 0.012, q[1] - nz * 0.012], [q[0] + nx * 0.012, q[1] + nz * 0.012], 0.025, 0.2, 0.15 + WALL_H + 0.13, IRON);
      }
      // What's about out front (Phase 3): a mat at the step, pots by the door, a bike against the wall
      flat(b, [P(-DOOR_U - 0.22, 0.31), P(-DOOR_U + 0.22, 0.31), P(-DOOR_U + 0.22, 0.47), P(-DOOR_U - 0.22, 0.47)], ON + 0.006, MAT);
      const potAt = [P(-W0 / 2 + 0.17, 0.17), P(-DOOR_U + 0.43, 0.14)];
      for (const q of potAt.slice(0, d.pots)) {
        const pot = new THREE.CylinderGeometry(0.075, 0.055, 0.13, 8).translate(q[0], 0.15 + 0.065, q[1]);
        pot.deleteAttribute('uv');
        b.add(pot, POT);
        const leaf = new THREE.IcosahedronGeometry(0.1, 0).scale(1, 1.2, 1).translate(q[0], 0.15 + 0.22, q[1]);
        leaf.deleteAttribute('uv');
        b.add(leaf, SHRUB);
      }
      if (d.bike) {
        // (leaning along the inside of the wall, in front of the bay)
        const [w0, w1] = [P(0.05, wallV - 0.14), P(0.85, wallV - 0.14)];
        const dir = -Math.atan2(w1[1] - w0[1], w1[0] - w0[0]);
        for (const q of [w0, w1]) {
          const wheel = new THREE.TorusGeometry(0.15, 0.018, 4, 12).rotateY(dir).translate(q[0], 0.15 + 0.16, q[1]);
          wheel.deleteAttribute('uv');
          b.add(wheel, TYRE);
        }
        along(b, w0, w1, 0.025, 0.15 + 0.28, 0.15 + 0.31, BIKE);
        along(b, P(0.3, wallV - 0.14), P(0.62, wallV - 0.14), 0.025, 0.15 + 0.43, 0.15 + 0.46, BIKE);
      }
    });
    // The rear yard: grass, to the alley (or the plot's end)
    const alley = ALLEYS.find((q) => q.house === h.id);
    const rear = alley?.rear ?? TERRACE.rear;
    const back = houseFoot({ ...h, at: [h.at[0] - nx * TERRACE.depth, h.at[1] - nz * TERRACE.depth] }, rear);
    flat(b, back, ON, YARD);
    // Its piece of the back alley (alley3d.ts: the setts, joined at bends and across back streets, and what's out
    // there: docs/backalleys-plan.md)
    drawAlley(b, h.id, low);
    // Its garden (southgardens.ts, the loop's J6): the patio at the back wall; the fences, the back wall along the
    // yard's end and the shed near only
    const gd = GARDEN_OF.get(h.id);
    if (!gd) continue;
    flat(b, gd.patio, ON + 0.003, PAVING);
    if (low) continue;
    b.detail(() => {
      // (the back wall coped, a gate in it onto the alley; the party lines old brick walls or timber panels, as the
      // house has it: docs/village-plan.md Phase 2, docs/townhouse-plan.md Phase 2)
      for (const [a, c] of backRuns(h.id)) {
        along(b, a, c, 0.12, 0.15, 0.15 + GARDEN.wallH, FRONTS.red);
        along(b, a, c, 0.17, 0.15 + GARDEN.wallH, 0.15 + GARDEN.wallH + 0.04, CAP);
      }
      for (const [a, c] of gd.fences) {
        if (d.party === 'brick') {
          along(b, a, c, 0.11, 0.15, 0.15 + GARDEN.fenceH + 0.08, FRONTS.red);
          along(b, a, c, 0.15, 0.15 + GARDEN.fenceH + 0.08, 0.15 + GARDEN.fenceH + 0.12, CAP);
        } else boardFence(b, [a, c], GARDEN.fenceH, false);
      }
      if (d.gate) {
        // (open into the yard on its hinge, the end away from the bins)
        const far = (q: Pt) => (d.bins.length ? Math.hypot(q[0] - d.bins[0][0], q[1] - d.bins[0][1]) : 0);
        const hinge = far(d.gate[0]) >= far(d.gate[1]) ? d.gate[0] : d.gate[1];
        // (painted to match its front door: docs/backalleys-plan.md)
        sideGate(b, hinge, [hinge[0] + nx * (YARD_DRESS.gate - 0.05), hinge[1] + nz * (YARD_DRESS.gate - 0.05)], GARDEN.wallH - 0.05, low, doorOf(h.door));
      }
      // Its bins by the gate (unless they're out in the alley), a washing line down the yard with a few things pegged
      // out, a bird feeder
      if (!ALLEY_DRESS_OF.get(h.id)?.binsOut.length) d.bins.forEach((q, k) => {
        const { w, d: dp, h: bh } = YARD_DRESS.bin;
        const [tx, tz] = [-nz, nx];
        along(b, [q[0] - tx * w * 0.5, q[1] - tz * w * 0.5], [q[0] + tx * w * 0.5, q[1] + tz * w * 0.5], dp, 0.15, 0.15 + bh, BIN);
        along(b, [q[0] - tx * w * 0.53, q[1] - tz * w * 0.53], [q[0] + tx * w * 0.53, q[1] + tz * w * 0.53], dp + 0.03, 0.15 + bh, 0.15 + bh + 0.04, LIDS[(k + h.lit) % LIDS.length]);
      });
      if (d.line) {
        const [p0, p1] = d.line;
        for (const q of [p0, p1]) along(b, [q[0] - 0.02, q[1]], [q[0] + 0.02, q[1]], 0.04, 0.15, 1.3, LINE_POST);
        along(b, p0, p1, 0.012, 1.24, 1.252, LINE_POST);
        const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
        const pegged = Math.max(1, Math.floor(L / 0.3));
        for (let k = 0; k < pegged; k++) {
          const f = (k + 0.7) / (pegged + 0.4);
          const [ca, cc]: Pt[] = [[p0[0] + (p1[0] - p0[0]) * f, p0[1] + (p1[1] - p0[1]) * f], [p0[0] + (p1[0] - p0[0]) * (f + 0.18 / L), p0[1] + (p1[1] - p0[1]) * (f + 0.18 / L)]];
          along(b, ca, cc, 0.01, 1.02 + (k % 2) * 0.06, 1.235, WASHING[(k + h.lit) % WASHING.length]);
        }
      }
      if (d.feeder) {
        const q = d.feeder;
        along(b, [q[0] - 0.015, q[1]], [q[0] + 0.015, q[1]], 0.03, 0.15, 1.0, LINE_POST);
        along(b, [q[0] - 0.09, q[1]], [q[0] + 0.09, q[1]], 0.14, 0.92, 0.95, WOOD);
        along(b, [q[0] - 0.11, q[1]], [q[0] + 0.11, q[1]], 0.16, 1.05, 1.08, WOOD);
      }
      if (gd.shed) {
        const s = gd.shed;
        const { d, h: sh } = GARDEN.shed;
        const m0: Pt = [(s[0][0] + s[3][0]) / 2, (s[0][1] + s[3][1]) / 2];
        const m1: Pt = [(s[1][0] + s[2][0]) / 2, (s[1][1] + s[2][1]) / 2];
        along(b, m0, m1, d, 0.15, 0.15 + sh, SHED);
        // (its roof: felt, over the walls by a little all round)
        const ex = 0.08 / Math.hypot(m1[0] - m0[0], m1[1] - m0[1]);
        along(b, [m0[0] - (m1[0] - m0[0]) * ex, m0[1] - (m1[1] - m0[1]) * ex], [m1[0] + (m1[0] - m0[0]) * ex, m1[1] + (m1[1] - m0[1]) * ex], d + 0.16, 0.15 + sh, 0.15 + sh + 0.06, SLATE);
      }
    });
  }
}
function drawGinnels(b: Batch) {
  for (const g of GINNELS) {
    const [nx, nz] = g.face;
    const L = TERRACE.yard + TERRACE.depth + TERRACE.rear + TERRACE.alley;
    const line: Pt[] = [
      [g.at[0] + nx * TERRACE.yard, g.at[1] + nz * TERRACE.yard],
      [g.at[0] + nx * (TERRACE.yard - L), g.at[1] + nz * (TERRACE.yard - L)],
    ];
    const [l, r] = [shift(line, -g.w / 2), shift(line, g.w / 2)];
    flat(b, [l[0], l[1], r[1], r[0]], ON + 0.003, ALLEY);
  }
}

const rectOf = (pts: Pt[], pad: number): Rect => [Math.min(...pts.map((p) => p[0])) - pad, Math.min(...pts.map((p) => p[1])) - pad, Math.max(...pts.map((p) => p[0])) + pad, Math.max(...pts.map((p) => p[1])) + pad];

/* ---------- St Aldwyn's (aldwyns.ts, 3b) ---------- */

const KIRK = toon('#8e8a85');
const DRESSING = toon('#b9b3a8');
/** The churchyard wall's plinth and its courses (J7) */
const PLINTH = toon('#6f6b66');
const COURSE = toon('#76726c');
const SPIRE = toon('#4a4f5c');
const GLASS_LIT = neon('#ffc46b', 0.1, 1.15);
const GLASS_DARK = toon('#2a2f45');
const OAK = toon('#4a2e1f');
const GRAVE = toon('#a7a39b');
const YEW = toon(PLANT.shrubDark);
const BENCH_IRON = toon('#3b3d40');
const BLOOM_WHITE = toon(COVER.flowerWhite);
const BLOOM_YELLOW = toon(COVER.flowerYellow);
const BLOOM_PURPLE = toon(COVER.flowerPurple);
const BED_LEAF = toon(PLANT.wisteriaLeaf);
const GRAVEL = toon(STONE.gravel);

type R4 = [number, number, number, number];
/** A box over a rect, y0 to y1 */
const rbox = (b: Batch, r: R4, y0: number, y1: number, m: THREE.Material) => b.add(box(r[2] - r[0], y1 - y0, r[3] - r[1], (r[0] + r[2]) / 2, (y0 + y1) / 2, (r[1] + r[3]) / 2), m);
/** A gabled roof over a rect from its eaves (`y`), rising `rise`, its ridge along x (or along z); its gables in stone */
function gabled(b: Batch, r: R4, y: number, rise: number, alongX: boolean, roof: THREE.Material, gable: THREE.Material, o = 0.2) {
  const [x0, z0, x1, z1] = r;
  if (alongX) {
    const zm = (z0 + z1) / 2;
    b.add(tris([...quad([x0 - o, y, z0 - o], [x1 + o, y, z0 - o], [x1 + o, y + rise, zm], [x0 - o, y + rise, zm], [0, 1, -1]), ...quad([x0 - o, y, z1 + o], [x1 + o, y, z1 + o], [x1 + o, y + rise, zm], [x0 - o, y + rise, zm], [0, 1, 1])]), roof);
    b.add(tris([{ p: [[x0, y, z0], [x0, y, z1], [x0, y + rise, zm]], n: [-1, 0, 0] }, { p: [[x1, y, z0], [x1, y, z1], [x1, y + rise, zm]], n: [1, 0, 0] }]), gable);
  } else {
    const xm = (x0 + x1) / 2;
    b.add(tris([...quad([x0 - o, y, z0 - o], [x0 - o, y, z1 + o], [xm, y + rise, z1 + o], [xm, y + rise, z0 - o], [-1, 1, 0]), ...quad([x1 + o, y, z0 - o], [x1 + o, y, z1 + o], [xm, y + rise, z1 + o], [xm, y + rise, z0 - o], [1, 1, 0])]), roof);
    b.add(tris([{ p: [[x0, y, z0], [x1, y, z0], [xm, y + rise, z0]], n: [0, 0, -1] }, { p: [[x0, y, z1], [x1, y, z1], [xm, y + rise, z1]], n: [0, 0, 1] }]), gable);
  }
}
/** A lancet: a pointed-arch window on a wall facing n (x, z), its middle at (u along the wall: x or z), y0 to y1 */
function lancet(x: number, z: number, n: Pt, w: number, y0: number, y1: number) {
  const t: Pt = [-n[1], n[0]];
  const p = (u: number, y: number) => [x + t[0] * u + n[0] * 0.02, y, z + t[1] * u + n[1] * 0.02];
  const spring = y1 - w * 0.8;
  return tris([...quad(p(-w / 2, y0), p(w / 2, y0), p(w / 2, spring), p(-w / 2, spring), [n[0], 0, n[1]]), { p: [p(-w / 2, spring), p(w / 2, spring), p(0, y1)], n: [n[0], 0, n[1]] }]);
}
function drawChurch(b: Batch, low: boolean) {
  const B = CHURCH_BASE;
  const H = HEIGHTS;
  const top = B + H.tower;
  b.detail(() => {
    // The walls, from the plinth up (where the hill falls), the roofs and gables
    for (const [r, h] of [[NAVE, H.nave], [CHANCEL, H.chancel], [TOWER, H.tower], [PORCH, H.porch]] as [R4, number][]) rbox(b, r, CHURCH_LOW - 0.1, B + h, KIRK);
    gabled(b, NAVE, B + H.nave, H.naveRoof, true, SPIRE, KIRK);
    gabled(b, CHANCEL, B + H.chancel, H.chancelRoof, true, SPIRE, KIRK);
    gabled(b, PORCH, B + H.porch, H.porchRoof, false, SPIRE, KIRK, 0.15);
    // The tower's parapet and its broach spire, octagonal, to the owner's 22.5
    const [tx, tz] = [(TOWER[0] + TOWER[2]) / 2, (TOWER[1] + TOWER[3]) / 2];
    rbox(b, [TOWER[0] - 0.12, TOWER[1] - 0.12, TOWER[2] + 0.12, TOWER[3] + 0.12], top, top + 0.45, DRESSING);
    const spire = new THREE.CylinderGeometry(0.05, (TOWER[2] - TOWER[0]) / 2 - 0.15, B + SPIRE_TIP - top - 0.2, 8).rotateY(Math.PI / 8).translate(tx, (top + 0.2 + B + SPIRE_TIP) / 2, tz);
    spire.deleteAttribute('uv');
    b.add(spire, SPIRE);
    // The windows: lancets along the nave and the chancel, three tall ones in the east end, the tower's belfry
    const lit = (m: THREE.BufferGeometry, on: boolean) => b.add(m, on ? GLASS_LIT : GLASS_DARK);
    let k = 0;
    for (const z of [NAVE[1], NAVE[3]]) {
      const n: Pt = [0, z === NAVE[1] ? -1 : 1];
      for (let x = NAVE[0] + 2; x < NAVE[2] - 1; x += 3.1) if (!(z === NAVE[1] && x > PORCH[0] - 0.8 && x < PORCH[2] + 0.8)) lit(lancet(x, z, n, 0.8, B + 1.0, B + 3.4), k++ % 3 !== 1);
    }
    for (const z of [CHANCEL[1], CHANCEL[3]]) lit(lancet((CHANCEL[0] + CHANCEL[2]) / 2, z, [0, z === CHANCEL[1] ? -1 : 1], 0.7, B + 0.9, B + 2.7), true);
    for (const dz of [-1.1, 0, 1.1]) lit(lancet(CHANCEL[2], (CHANCEL[1] + CHANCEL[3]) / 2 + dz, [1, 0], 0.7, B + 0.8, B + (dz === 0 ? 3.0 : 2.5)), true);
    for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as Pt[]) {
      const [x, z] = [tx + nx * ((TOWER[2] - TOWER[0]) / 2), tz + nz * ((TOWER[3] - TOWER[1]) / 2)];
      b.add(lancet(x, z, [nx, nz], 0.9, top - 2.6, top - 0.8), GLASS_DARK);
    }
    // The porch's door (pointed, oak) and the west door under the tower
    b.add(lancet(PORCH_DOOR[0], PORCH_DOOR[1], [0, -1], 1.1, B, B + 1.9), OAK);
    b.add(lancet(TOWER[0], tz, [-1, 0], 1.0, B, B + 1.8), OAK);
  }, 'all');
  if (low) return;
  // Up close: buttresses between the nave's windows, the dressed stone at the corners
  b.detail(() => {
    for (const z of [NAVE[1], NAVE[3]]) {
      const s = z === NAVE[1] ? -1 : 1;
      for (let x = NAVE[0] + 0.45; x < NAVE[2]; x += 3.1) {
        if (z === NAVE[1] && x > PORCH[0] - 0.4 && x < PORCH[2] + 0.4) continue;
        rbox(b, [x - 0.2, Math.min(z, z + s * 0.45), x + 0.2, Math.max(z, z + s * 0.45)], CHURCH_LOW, B + H.nave - 0.6, DRESSING);
      }
    }
    for (const [x, z] of [[TOWER[0], TOWER[1]], [TOWER[2], TOWER[1]], [TOWER[0], TOWER[3]], [TOWER[2], TOWER[3]]] as Pt[]) rbox(b, [x - 0.18, z - 0.18, x + 0.18, z + 0.18], CHURCH_LOW, top, DRESSING);
  });
}
function drawChurchyard(b: Batch, low: boolean) {
  // The path (gravel) from Church Road through the lychgate to the porch
  const [l, r] = [shift(CHURCH_PATH, -PATH_W / 2), shift(CHURCH_PATH, PATH_W / 2)];
  flat(b, [l[0], l[1], r[1], r[0]], ON + 0.004, GRAVEL);
  // The low stone wall round the churchyard, and the lychgate (posts, a small gabled roof)
  // (the improvement loop's J7, R1 for stone: a darker plinth a little proud of the wall, the wall itself, a dressed coping
  // overhanging it a little; near only, not on phones, its courses as thin dark lines on both faces)
  for (const [p, q] of YARD_WALL) {
    along(b, p, q, 0.3, 0.15, 0.27, PLINTH);
    along(b, p, q, 0.24, 0.27, 0.15 + YARD_WALL_H - 0.07, KIRK);
    along(b, p, q, 0.32, 0.15 + YARD_WALL_H - 0.07, 0.15 + YARD_WALL_H, DRESSING);
  }
  if (!low)
    b.detail(() => {
      for (const [p, q] of YARD_WALL) for (let y = 0.27 + 0.11; y < 0.15 + YARD_WALL_H - 0.1; y += 0.11) along(b, p, q, 0.25, y, y + 0.012, COURSE);
    });
  const g = LYCHGATE;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) along(b, [g.at[0] + sx * (g.w / 2 - 0.15), g.at[1] + sz * (g.d / 2 - 0.15) - 0.01], [g.at[0] + sx * (g.w / 2 - 0.15), g.at[1] + sz * (g.d / 2 - 0.15) + 0.01], 0.22, 0.15, 0.15 + g.h - 0.6, OAK);
  gabled(b, [g.at[0] - g.w / 2, g.at[1] - g.d / 2, g.at[0] + g.w / 2, g.at[1] + g.d / 2], 0.15 + g.h - 0.6, 0.7, true, SPIRE, OAK, 0.25);
  // The graves: headstones, crosses, a few chest tombs
  const m = new THREE.Matrix4();
  // (an old one leans, about its foot: GRAVE_DRESS)
  const at = (x: number, z: number, ry: number, lean = 0) => m.clone().makeRotationY(ry).multiply(new THREE.Matrix4().makeRotationX(lean)).setPosition(x, 0.15, z);
  const HEAD = box(0.5, 0.72, 0.12, 0, 0.36, 0);
  const CROSS = merge([box(0.12, 0.95, 0.1, 0, 0.475, 0), box(0.5, 0.11, 0.1, 0, 0.66, 0)]);
  const TOMB = box(1.0, 0.5, 0.55, 0, 0.25, 0);
  const kind = (k: number) => GRAVES.flatMap(([x, z, ry, q], i) => (q === k ? [at(x, z, ry, GRAVE_DRESS[i].lean)] : []));
  b.instances(HEAD, GRAVE, kind(0));
  b.instances(CROSS, GRAVE, kind(1));
  b.instances(TOMB, GRAVE, kind(2));
  // Flowers left at the foot of some (near only, not on phones): a little bunch, pink or yellow, on the side to the south
  if (!low)
    b.detail(() => {
      const BUNCH = merge([box(0.1, 0.1, 0.08, -0.07, 0.05, 0), box(0.09, 0.13, 0.08, 0.05, 0.065, 0.02), box(0.08, 0.08, 0.07, 0, 0.04, 0.07)]);
      const foot = (i: number) => {
        const [x, z, ry, k] = GRAVES[i];
        const off = k === 2 ? 0.42 : 0.24;
        return at(x + Math.sin(ry) * off, z + Math.cos(ry) * off, ry);
      };
      const dressed = GRAVE_DRESS.flatMap((d, i) => (d.flowers ? [i] : []));
      b.instances(BUNCH, FLOWER, dressed.filter((_, j) => j % 3 !== 2).map(foot));
      b.instances(BUNCH, BLOOM_YELLOW, dressed.filter((_, j) => j % 3 === 2).map(foot));
    });
  // The bench by the yew in the south-east corner: oak seat and back on stone-grey iron ends, its back to the wall
  {
    const { at: c, yaw, face } = YARD_BENCH;
    const t: Pt = [Math.cos(yaw), -Math.sin(yaw)];
    const p = (u: number, v: number): Pt => [c[0] + t[0] * u + face[0] * v, c[1] + t[1] * u + face[1] * v];
    const h = BENCH_L / 2;
    along(b, p(-h, 0.02), p(h, 0.02), 0.42, 0.15 + 0.4, 0.15 + 0.46, OAK);
    along(b, p(-h, -0.2), p(h, -0.2), 0.05, 0.15 + 0.56, 0.15 + 0.86, OAK);
    for (const u of [-h + 0.12, h - 0.12]) {
      along(b, p(u - 0.03, -0.2), p(u + 0.03, -0.2), 0.06, 0.15, 0.15 + 0.88, BENCH_IRON);
      along(b, p(u - 0.03, 0.18), p(u + 0.03, 0.18), 0.06, 0.15, 0.15 + 0.42, BENCH_IRON);
      along(b, p(u, -0.22), p(u, 0.2), 0.06, 0.15 + 0.36, 0.15 + 0.41, BENCH_IRON);
    }
  }
  // The gravel path round the church to the bench (5 mm over the churchyard's grass, south3d.ts's OVER; a disc at each
  // bend so the turns stay whole)
  {
    const Y = 0.15 + 0.012 + 0.005;
    const [l, r] = [shift(YARD_PATH, -YARD_PATH_W / 2), shift(YARD_PATH, YARD_PATH_W / 2)];
    for (let i = 1; i < YARD_PATH.length; i++) flat(b, [l[i - 1], l[i], r[i], r[i - 1]], Y, GRAVEL);
    for (const [x, z] of YARD_PATH.slice(1, -1)) {
      const g = new THREE.CircleGeometry(YARD_PATH_W / 2, 12).rotateX(-Math.PI / 2).translate(x, Y - 0.0005, z);
      g.deleteAttribute('uv');
      b.add(g, GRAVEL);
    }
  }
  // The flower bed on the yew's other side: dark earth, a low stone edge, clumps of flowers in it
  flat(b, FLOWER_BED.ring, ON + 0.012, SOIL_BED);
  for (let k = 0; k < FLOWER_BED.ring.length; k++) along(b, FLOWER_BED.ring[k], FLOWER_BED.ring[(k + 1) % FLOWER_BED.ring.length], 0.08, 0.15, 0.15 + 0.07, DRESSING);
  {
    const CLUMP = merge([box(0.2, 0.18, 0.2, 0, 0.09, 0), box(0.14, 0.12, 0.14, 0.09, 0.2, 0.04)]);
    const LEAVES = box(0.26, 0.1, 0.26, 0, 0.05, 0);
    const put = (x: number, z: number, ry: number) => m.clone().makeRotationY(ry).setPosition(x, 0.15, z);
    const cols = [FLOWER, BLOOM_WHITE, BLOOM_YELLOW, BLOOM_PURPLE];
    b.instances(LEAVES, BED_LEAF, FLOWER_BED.plants.map(([x, z], i) => put(x, z, i)));
    cols.forEach((mat, c) => b.instances(CLUMP, mat, FLOWER_BED.plants.flatMap(([x, z, q], i) => (q === c ? [put(x, z, i * 0.7).multiply(new THREE.Matrix4().makeTranslation(0, 0.06, 0))] : []))));
  }
  // The yews: dark, old and rounded (J7): a broad bell of a body, a smaller crown over it, a short trunk under
  for (const [x, z, sc] of YEWS) {
    const d = low ? 0 : 1;
    const body = new THREE.IcosahedronGeometry(1.05 * sc, d).scale(1, 1.15, 1).translate(x, 0.15 + 0.35 + 1.15 * sc, z);
    const crown = new THREE.IcosahedronGeometry(0.7 * sc, d).scale(1, 1.1, 1).translate(x + 0.12 * sc, 0.15 + 0.35 + 2.3 * sc, z - 0.08 * sc);
    for (const g of [body, crown]) {
      g.deleteAttribute('uv');
      b.add(g, YEW);
    }
    b.add(new THREE.CylinderGeometry(0.12 * sc, 0.16 * sc, 0.5, 6).translate(x, 0.15 + 0.25, z), OAK);
  }
}

/* ---------- Aldwyn's Green Rec (rec.ts, 3e) ---------- */

const LINE = toon('#f2f0e8');
const SKATE_CONC = toon('#b8b3ab');
const BARK = toon('#7a5a3c');
const PAINT_RED = toon('#c43c2c');
const PAINT_BLUE = toon('#2aabee');
type R4b = [number, number, number, number];
const rb = (b: Batch, r: R4b, y0: number, y1: number, m: THREE.Material) => b.add(box(r[2] - r[0], y1 - y0, r[3] - r[1], (r[0] + r[2]) / 2, (y0 + y1) / 2, (r[1] + r[3]) / 2), m);
const ringOf = (r: R4b): Pt[] => [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]];
function drawRec(b: Batch, low: boolean) {
  const G = 0.15;
  // The pitch's lines (touchlines, goal lines, halfway, the centre circle in eight, the boxes) and its goals
  const [x0, z0, x1, z1] = PITCH;
  const zm = (z0 + z1) / 2;
  const xm = (x0 + x1) / 2;
  const strip = (a: Pt, c: Pt) => along(b, a, c, 0.12, G + 0.004, G + 0.012, LINE);
  for (const [a, c] of [[[x0, z0], [x1, z0]], [[x0, z1], [x1, z1]], [[x0, z0], [x0, z1]], [[x1, z0], [x1, z1]], [[xm, z0], [xm, z1]]] as [Pt, Pt][]) strip(a, c);
  for (let k = 0; k < 12; k++) {
    const [a0, a1] = [(k / 12) * Math.PI * 2, ((k + 1) / 12) * Math.PI * 2];
    strip([xm + Math.cos(a0) * 2.6, zm + Math.sin(a0) * 2.6], [xm + Math.cos(a1) * 2.6, zm + Math.sin(a1) * 2.6]);
  }
  for (const s of [1, -1]) {
    const gx = s > 0 ? x0 : x1;
    strip([gx, zm - 4.5], [gx + s * 4, zm - 4.5]);
    strip([gx + s * 4, zm - 4.5], [gx + s * 4, zm + 4.5]);
    strip([gx + s * 4, zm + 4.5], [gx, zm + 4.5]);
  }
  for (const g of GOALS) {
    for (const e of [-1, 1]) along(b, [g.at[0], g.at[1] + (e * g.w) / 2], [g.at[0] + 0.01, g.at[1] + (e * g.w) / 2], 0.12, G, G + g.h, LINE);
    along(b, [g.at[0], g.at[1] - g.w / 2], [g.at[0], g.at[1] + g.w / 2], 0.12, G + g.h - 0.12, G + g.h, LINE);
    // (its net: recdress3d.ts's)
  }
  // The pavilion: brick, a pitched roof, its veranda on posts facing the pitch, its windows and door
  rb(b, PAVILION as R4b, G - 0.3, G + PAVILION_H.eaves, FRONTS.red);
  gabled(b, [VERANDA[0], PAVILION[1], PAVILION[2], PAVILION[3]], G + PAVILION_H.eaves, PAVILION_H.ridge, false, SPIRE, FRONTS.red, 0.2);
  for (const z of [VERANDA[1] + 0.3, (VERANDA[1] + VERANDA[3]) / 2 - 1.4, (VERANDA[1] + VERANDA[3]) / 2 + 1.4, VERANDA[3] - 0.3]) along(b, [VERANDA[0] + 0.2, z], [VERANDA[0] + 0.21, z], 0.14, G, G + PAVILION_H.eaves, OAK);
  rb(b, [VERANDA[0], VERANDA[1], VERANDA[2], VERANDA[3]] as R4b, G, G + 0.12, CAP);
  b.add(lancet(PAVILION[0], (PAVILION[1] + PAVILION[3]) / 2, [-1, 0], 0.9, G + 0.12, G + 1.5).applyMatrix4(new THREE.Matrix4()), OAK);
  for (const dz of [-1.8, 1.8]) b.add(tris(quad([PAVILION[0] - 0.012, G + 0.7, (PAVILION[1] + PAVILION[3]) / 2 + dz - 0.6], [PAVILION[0] - 0.012, G + 0.7, (PAVILION[1] + PAVILION[3]) / 2 + dz + 0.6], [PAVILION[0] - 0.012, G + 1.6, (PAVILION[1] + PAVILION[3]) / 2 + dz + 0.6], [PAVILION[0] - 0.012, G + 1.6, (PAVILION[1] + PAVILION[3]) / 2 + dz - 0.6], [-1, 0, 0])), WIN_LIT);
  // The skate park: its concrete, the bowl's rim, a quarter pipe, a funbox, a rail
  flat(b, ringOf(SKATE as R4b), G + 0.006, SKATE_CONC);
  flat(b, ringOf(BOWL as R4b), G + 0.01, toon(STONE.edge));
  for (const [a, c] of [[[BOWL[0], BOWL[1]], [BOWL[2], BOWL[1]]], [[BOWL[2], BOWL[1]], [BOWL[2], BOWL[3]]], [[BOWL[2], BOWL[3]], [BOWL[0], BOWL[3]]], [[BOWL[0], BOWL[3]], [BOWL[0], BOWL[1]]]] as [Pt, Pt][]) along(b, a, c, 0.3, G, G + 0.35, SKATE_CONC);
  {
    const [qx0, qz0, qx1, qz1] = QUARTER;
    b.add(tris([...quad([qx0, G, qz1], [qx1, G, qz1], [qx1, G + 1.1, qz0], [qx0, G + 1.1, qz0], [0, 1, 1]), ...quad([qx0, G, qz0], [qx1, G, qz0], [qx1, G + 1.1, qz0], [qx0, G + 1.1, qz0], [0, 0, -1])]), SKATE_CONC);
    b.add(tris([{ p: [[qx0, G, qz0], [qx0, G, qz1], [qx0, G + 1.1, qz0]], n: [-1, 0, 0] }, { p: [[qx1, G, qz0], [qx1, G, qz1], [qx1, G + 1.1, qz0]], n: [1, 0, 0] }]), SKATE_CONC);
  }
  rb(b, FUNBOX as R4b, G, G + 0.5, SKATE_CONC);
  along(b, RAIL[0], RAIL[1], 0.06, G + 0.45, G + 0.52, PAINT_RED);
  for (const p of RAIL) along(b, p, [p[0] + 0.01, p[1]], 0.06, G, G + 0.5, PAINT_RED);
  // The playground: bark under it, the swings' frame, a slide
  flat(b, ringOf(PLAYGROUND as R4b), G + 0.006, BARK);
  // (the swings' A-frame ends: recdress3d.ts's)
  along(b, [SWINGS[0], (SWINGS[1] + SWINGS[3]) / 2], [SWINGS[2], (SWINGS[1] + SWINGS[3]) / 2], 0.1, G + 1.5, G + 1.6, PAINT_BLUE);
  rb(b, [SLIDE[0], SLIDE[1], SLIDE[0] + 0.6, SLIDE[3]], G, G + 1.3, PAINT_RED);
  b.add(tris(quad([SLIDE[0] + 0.6, G + 1.3, SLIDE[1]], [SLIDE[0] + 0.6, G + 1.3, SLIDE[3]], [SLIDE[2], G + 0.1, SLIDE[3]], [SLIDE[2], G + 0.1, SLIDE[1]], [0.4, 1, 0])), PAINT_BLUE);
  // The benches
  for (const { at, yaw } of BENCHES) {
    const t: Pt = [Math.cos(yaw), -Math.sin(yaw)];
    along(b, [at[0] - t[0] * 0.7, at[1] - t[1] * 0.7], [at[0] + t[0] * 0.7, at[1] + t[1] * 0.7], 0.45, G + 0.38, G + 0.45, OAK);
  }
  // The paths: from Brookside to the bridge and on from the gate to the pavilion
  for (const line of [FOOTPATH, REC_PATH]) for (let i = 1; i < line.length; i++) along(b, line[i - 1], line[i], REC_PATH_W, G - 0.02, G + 0.008, GRAVEL);
  // Done up (docs/rec-plan.md): the pavilion's windows, hatch and veranda things, the pitch's spots, flags, wear and
  // nets, the skate park's coping, ledge, wall and sprayed shapes, the playground's seats, roundabout, rider and railing
  drawRecDress(b, low);
}
/** The footbridge (level on its own: its deck humped over the brook's valley, its rails) */
function drawRecBridge(b: Batch) {
  const n = 10;
  for (let k = 0; k < n; k++) {
    const [za, zc] = [BRIDGE.z0 + ((BRIDGE.z1 - BRIDGE.z0) * k) / n, BRIDGE.z0 + ((BRIDGE.z1 - BRIDGE.z0) * (k + 1)) / n];
    const [ya, yc] = [recBridgeY(BRIDGE.x, za)!, recBridgeY(BRIDGE.x, zc)!];
    const mid = (ya + yc) / 2;
    b.add(box(BRIDGE.half * 2, 0.12, zc - za + 0.02, BRIDGE.x, mid - 0.06, (za + zc) / 2).applyMatrix4(new THREE.Matrix4().makeRotationX(0)), OAK);
    for (const s of [-1, 1]) b.add(box(0.06, 0.06, zc - za + 0.02, BRIDGE.x + s * (BRIDGE.half - 0.05), mid + 0.9, (za + zc) / 2), OAK);
    for (const s of [-1, 1]) b.add(box(0.07, 0.95, 0.07, BRIDGE.x + s * (BRIDGE.half - 0.05), ya + 0.45, za), OAK);
  }
}

/** The houses in sites of about ten (in the order they were laid: along a street) */
export const CHUNK = 10;
export function register({ low, scene }: { low: boolean; scene: THREE.Scene | null; tick?: (f: Tick) => void }) {
  // (the Brook & Lantern's prompts, its bar's and its games', and the games' opener: pubgames.ts, pubgames3d.ts; in this
  // chunk, so the pub's games add next to nothing to the boot: docs/pub-games-plan.md)
  if (!PUB_PLACES.length) PUB_PLACES.push(...pubPlaces());
  PUB_PLAY.spot = scene && ((g) => pubSpot(g, scene, low));
  // (on the main thread: the yards' walls and fences solid, their gates open: docs/townhouse-plan.md Phase 2)
  if (scene) addSolids(YARD_SOLIDS), tagSegs(YARD_RUNS);
  // (the houses' front walls are in the boot's solids, southterraces.ts: gone over, docs/climb-plan.md Phase 3)
  if (scene) tagSegs(FRONT_RUNS);
  // (the alleys' bins out and their bollards: docs/backalleys-plan.md)
  if (scene) addSolids(ALLEY_SOLIDS);
  // (St Aldwyn's churchyard: its wall, lychgate posts and graves, on the ground and lifted with it)
  if (scene) addSolids(CHURCHYARD_SOLIDS), tagSegs(YARD_WALL_RUNS);
  for (let i = 0; i < HOUSES.length; i += CHUNK) {
    const list = HOUSES.slice(i, i + CHUNK);
    site(`village houses ${i}`, rectOf(list.flatMap((h) => plotOf(h)), 1.5), (into) => {
      const b = new Batch();
      drawHouses(b, list, low);
      b.build(into, { cast: true, receive: true, lift: false });
      const g = new Batch();
      drawGround(g, list, low);
      g.build(into, { cast: true, receive: true });
    });
  }
  // The High Road's places (highroad3d.ts, 3c)
  registerHighRoad(low, scene);
  // Aldwyn's Green Rec (rec.ts, 3e): its ground on the rolling ground, its footbridge level on its own; done up
  // (recdress3d.ts): its solids and its people on the main thread
  if (scene) registerRecDress(low);
  site('village rec', [PITCH[0] - 16, PITCH[1] - 4, SKATE[2] + 4, PITCH[3] + 6], (into) => {
    const b = new Batch();
    drawRec(b, low);
    b.build(into, { cast: true, receive: true });
  });
  site('village rec bridge', [BRIDGE.x - 3, FOOTPATH[0][1] - 1, BRIDGE.x + 3, BRIDGE.z1 + 1], (into) => {
    const b = new Batch();
    drawRecBridge(b);
    b.build(into, { cast: true, receive: true, lift: false });
  });
  // St Aldwyn's: the church level on its plinth, its churchyard on the hill
  site('village st aldwyns', [YARD_EDGE.reduce((v, p) => Math.min(v, p[0]), Infinity) - 2, YARD_EDGE.reduce((v, p) => Math.min(v, p[1]), Infinity) - 10, YARD_EDGE.reduce((v, p) => Math.max(v, p[0]), -Infinity) + 2, YARD_EDGE.reduce((v, p) => Math.max(v, p[1]), -Infinity) + 2], (into) => {
    const b = new Batch();
    drawChurch(b, low);
    b.build(into, { cast: true, receive: true, lift: false });
    const g = new Batch();
    drawChurchyard(g, low);
    g.build(into, { cast: true, receive: true });
  });
  if (GINNELS.length)
    site('village ginnels', rectOf(GINNELS.map((g) => g.at), 10), (into) => {
      const b = new Batch();
      drawGinnels(b);
      b.build(into, { cast: false, receive: true });
    });
}
