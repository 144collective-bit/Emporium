/*
 * The rest of Larkhill's campus drawn (docs/campus-plan.md Phase 4; the numbers are larkcampus.ts's), in Larkhill's
 * chunk (larkhill3d.ts `register()`), as sites: Lark Row (ten painted shopfronts, each its own colour, sign, window
 * and awning; the cafés' tables out), the science block (a white frame of glass, the observatory dome) with its
 * glass link and the round lecture theatre, the students' union (brick and glass, its lit name, the café terrace
 * under parasols), the five halls of residence (brick, three rows of windows, slate roofs, a porch and a name each).
 *
 * One sign atlas of fixed made-up copy. Walls, roofs, windows, awnings and parasols at every distance; frames,
 * tables, chairs, sills and lanterns near only, and phones leave out the finest. The helpers are larkquads3d.ts's.
 */
import * as THREE from 'three';
import { Batch, FONT_DISPLAY, canvasTex, lit, neon, siteMat, toon } from './kit';
import { site } from './tilework';
import { STONE as PAVE } from './palette';
import type { Rect } from './larkhill';
import { box, cyl, flat, gable, pane, pitched, windows } from './larkquads3d';
import { HALLS, HALL_KIT, LINK, ROW, S, SCIENCE, SCIENCE_H, TERRACE, TERRACE_WALLS, THEATRE, UNION, porchRect, type Hall } from './larkcampus';
import { SHOPS, shopRect } from './larkrow';

type Pt = [number, number];

/* ---------- Paint ---------- */

const WHITE = toon('#eef0f4');
const FRAME = toon('#dfe3ea');
const ZINC = toon('#8a90a2');
const ZINC_DARK = toon('#6c7284');
const BRICK = toon('#a8553f');
const BRICK_DARK = toon('#8a4332');
const BRICK_HALL = toon('#b8694a');
const STONE_PALE = toon('#e8dfc4');
const SLATE = toon('#565d78');
const RENDER = toon('#e9e2d0');
const WOOD = toon('#4a3324');
const TIMBER = toon('#9a6a40');
const STEEL = toon('#3b3f4a');
const PAVING = toon(PAVE.paving);
const SHOP_PAINT = SHOPS.map((s) => toon(s.paint));
const PARASOL = [toon('#e8574a'), toon('#f2c53d'), toon('#2e9d8f')];
/** The halls' and the row's upper windows: dark by day, warm at night */
const GLASS = siteMat('lark-campus-glass', lit(toon('#2a3550', { emissive: '#ffd9a0' }), 0, 0.85));
/** The science block's curtain wall, the shop windows, the union's front: a little lit by day too */
const CURTAIN = siteMat('lark-campus-curtain', lit(toon('#3f7396', { emissive: '#a9cbe0' }), 0.04, 0.55));
const SHOPGLASS = siteMat('lark-campus-shop', lit(toon('#3a5a78', { emissive: '#ffe2ae' }), 0.05, 0.8));
const LANTERN = neon('#fff1b8', 0.4, 1.3);

/* ---------- The sign atlas: boards of 512 x 64 ---------- */

interface Cell {
  text: string;
  bg: string;
  fg: string;
}
const CELLS: Cell[] = [
  ...SHOPS.map((s): Cell => ({ text: s.name, bg: s.paint, fg: s.ink })),
  { text: SCIENCE.name, bg: '#eef0f4', fg: '#1d4f6c' },
  { text: 'LECTURE THEATRE', bg: '#6c7284', fg: '#ffffff' },
  { text: UNION.name, bg: '#1b1830', fg: '#ff6ad5' },
  ...HALLS.map((h): Cell => ({ text: h.name, bg: '#e8dfc4', fg: '#4a3a22' })),
];
const CELL_OF = (text: string) => CELLS.findIndex((c) => c.text === text);
const [AW, AH] = [1024, 1024];
const ATLAS_TEX = canvasTex(AW, AH, (c) => {
  c.fillStyle = '#000';
  c.fillRect(0, 0, AW, AH);
  CELLS.forEach((cell, i) => {
    const [x, y] = [(i % 2) * 512, Math.floor(i / 2) * 64];
    c.fillStyle = cell.bg;
    c.fillRect(x, y, 512, 64);
    c.fillStyle = cell.fg;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    let size = 42;
    c.font = `800 ${size}px ${FONT_DISPLAY}`;
    const w = c.measureText(cell.text).width;
    if (w > 470) {
      size = Math.floor((size * 470) / w);
      c.font = `800 ${size}px ${FONT_DISPLAY}`;
    }
    c.fillText(cell.text, x + 256, y + 34);
  });
});
const PAINTED = siteMat('lark-campus-paint', toon('#ffffff', { map: ATLAS_TEX }));
const LIT_SIGN = siteMat('lark-campus-lit-sign', lit(new THREE.MeshBasicMaterial({ map: ATLAS_TEX }), 0.95, 1.3));
/** A board from the atlas facing n, its middle at (x, y, z), w wide (an eighth as high) */
function board(b: Batch, text: string, x: number, y: number, z: number, n: Pt, w: number, m: THREE.Material = PAINTED, off = 0.02) {
  const i = CELL_OF(text);
  const g = new THREE.PlaneGeometry(w, w / 8);
  const [px, py] = [(i % 2) * 512, Math.floor(i / 2) * 64];
  const [u0, v0, u1, v1] = [px / AW, 1 - (py + 64) / AH, (px + 512) / AW, 1 - py / AH];
  g.setAttribute('uv', new THREE.Float32BufferAttribute([u0, v1, u1, v1, u0, v0, u1, v0], 2));
  b.add(g.rotateY(Math.atan2(n[0], n[1])).translate(x + n[0] * off, y, z + n[1] * off), m);
}
/** A round café table with two chairs (near only) */
function table(b: Batch, x: number, z: number) {
  cyl(b, 0.04, 0.7, x, S, z, STEEL, 6);
  cyl(b, 0.42, 0.04, x, S + 0.7, z, WHITE, 10);
  for (const s of [-1, 1]) {
    box(b, x + s * 0.7 - 0.2, S + 0.4, z - 0.2, x + s * 0.7 + 0.2, S + 0.45, z + 0.2, TIMBER);
    box(b, x + s * 0.88 - 0.02, S + 0.45, z - 0.2, x + s * 0.88 + 0.02, S + 0.85, z + 0.2, TIMBER);
    box(b, x + s * 0.7 - 0.03, S, z - 0.03, x + s * 0.7 + 0.03, S + 0.4, z + 0.03, STEEL);
  }
}

/* ---------- Lark Row ---------- */

function drawRow(b: Batch, low: boolean) {
  const [x0, z0, x1, z1] = ROW.rect;
  // The pavement before the fronts, out to the sidewalk
  flat(b, [x0 - 0.5, z1, x1 + 0.5, z1 + 1.9], S + 0.03, PAVING);
  SHOPS.forEach((shop, k) => {
    const [sx0, , sx1] = shopRect(k);
    const [cx, top] = [(sx0 + sx1) / 2, S + shop.h];
    // Its walls (render over the painted front), a parapet, its roof
    box(b, sx0, S, z0, sx1, top, z1, RENDER);
    box(b, sx0, top, z0, sx1, top + 0.5, z0 + 0.2, RENDER);
    box(b, sx0 - 0.03, top, z1 - 0.2, sx1 + 0.03, top + 0.5, z1 + 0.04, STONE_PALE);
    flat(b, [sx0 + 0.02, z0 + 0.2, sx1 - 0.02, z1 - 0.2], top + 0.02, SLATE);
    // The painted front: pilasters, the fascia with its name, the window and the door, an awning
    box(b, sx0 + 0.1, S, z1, sx1 - 0.1, S + 3.2, z1 + 0.08, SHOP_PAINT[k]);
    pane(b, cx - 0.6, S + 1.45, z1 + 0.08, [0, 1], 2.6, 1.9, SHOPGLASS);
    pane(b, cx + 1.55, S + 1.15, z1 + 0.08, [0, 1], 0.9, 2.1, SHOPGLASS);
    board(b, shop.name, cx, S + 2.85, z1 + 0.08, [0, 1], 4.4, PAINTED, 0.014);
    if (shop.kind !== 'shop') box(b, sx0 + 0.3, S + 2.42, z1 + 0.08, sx1 - 0.3, S + 2.5, z1 + 1.1, SHOP_PAINT[k]);
    // The upper floor's two windows, and the back's
    windows(b, sx0, sx1, z1, [0, 1], S + 4.2, 0.9, 1.2, 2.2, GLASS);
    windows(b, sx0, sx1, z0, [0, -1], S + 1.6, 0.9, 1.3, 2.2, GLASS);
    windows(b, sx0, sx1, z0, [0, -1], S + 4.2, 0.9, 1.2, 2.2, GLASS);
  });
  // The row's two end walls' chimneys
  for (const x of [x0 + 0.5, x1 - 0.5]) box(b, x - 0.3, S + 5, (z0 + z1) / 2 - 0.4, x + 0.3, S + 6.8, (z0 + z1) / 2 + 0.4, BRICK_DARK);
  b.detail(() => {
    SHOPS.forEach((shop, k) => {
      const [sx0, , sx1] = shopRect(k);
      const cx = (sx0 + sx1) / 2;
      // (a lantern over each door; a café's two tables; a bookshop's box of books out front)
      box(b, cx + 1.55 - 0.08, S + 2.3, z1 + 0.1, cx + 1.55 + 0.08, S + 2.55, z1 + 0.28, LANTERN);
      if (shop.kind === 'cafe') for (const dx of [-1.2, 0.9]) table(b, cx + dx, z1 + 1.15);
      if (shop.kind === 'books' && !low) {
        box(b, cx - 1.5, S, z1 + 0.5, cx + 0.1, S + 0.7, z1 + 0.95, TIMBER);
        for (let i = 0; i < 6; i++) box(b, cx - 1.42 + i * 0.25, S + 0.7, z1 + 0.55, cx - 1.24 + i * 0.25, S + 0.95, z1 + 0.9, SHOP_PAINT[(k + i * 3) % SHOPS.length]);
      }
    });
  });
}

/* ---------- The science block, the link, the lecture theatre ---------- */

function drawScience(b: Batch, low: boolean) {
  const [x0, z0, x1, z1] = SCIENCE.rect;
  const top = S + SCIENCE_H;
  // A dark core, a band of glass a floor all round, the white frame's slabs between
  box(b, x0 + 0.1, S, z0 + 0.1, x1 - 0.1, top - 0.4, z1 - 0.1, CURTAIN);
  for (let f = 0; f <= SCIENCE.floors; f++) {
    const y = S + f * SCIENCE.floor;
    box(b, x0, y - (f ? 0.25 : 0), z0, x1, y + 0.4, z1, f === SCIENCE.floors ? WHITE : FRAME);
  }
  for (const x of [x0, x1 - 0.5]) box(b, x, S, z0, x + 0.5, top, z1, WHITE);
  flat(b, [x0 + 0.2, z0 + 0.2, x1 - 0.2, z1 - 0.2], top + 0.02, ZINC);
  // The observatory: a drum and a white dome with its slit
  const D = SCIENCE.dome;
  cyl(b, D.r, 0.8, D.x, top, D.z, WHITE, low ? 12 : 18);
  b.add(new THREE.SphereGeometry(D.r, low ? 12 : 18, low ? 5 : 7, 0, Math.PI * 2, 0, Math.PI / 2).translate(D.x, top + 0.8, D.z), WHITE);
  box(b, D.x - 0.2, top + 0.8, D.z, D.x + 0.2, top + 0.8 + D.r + 0.03, D.z + D.r + 0.03, ZINC_DARK);
  // Roof plant; the way in on the south side under a thin canopy, its name over it
  box(b, x1 - 12, top, z0 + 2, x1 - 6, top + 1.1, z0 + 6, ZINC);
  const dx = (x0 + x1) / 2 + 6;
  box(b, dx - 3, S + 2.9, z1, dx + 3, S + 3.05, z1 + 1.8, WHITE);
  board(b, SCIENCE.name, dx, S + 3.5, z1, [0, 1], 3.6, PAINTED, 0.05);
  // The link: glass under a zinc roof. The theatre: a zinc drum, a band of glass under its eaves, a low cone
  const [lx0, lz0, lx1, lz1] = LINK.rect;
  box(b, lx0, S, lz0, lx1, S + LINK.h - 0.3, lz1, CURTAIN);
  box(b, lx0, S + LINK.h - 0.3, lz0 - 0.15, lx1, S + LINK.h, lz1 + 0.15, ZINC);
  const T = THEATRE;
  const seg = low ? 20 : 32;
  cyl(b, T.r, T.h - 1.3, T.x, S, T.z, ZINC, seg);
  cyl(b, T.r - 0.12, 1.0, T.x, S + T.h - 1.3, T.z, CURTAIN, seg);
  cyl(b, T.r + 0.15, 0.3, T.x, S + T.h - 0.3, T.z, ZINC_DARK, seg);
  b.add(new THREE.ConeGeometry(T.r + 0.15, T.rise, seg).translate(T.x, S + T.h + T.rise / 2, T.z), ZINC);
  board(b, 'LECTURE THEATRE', T.x, S + 3.2, T.z + T.r, [0, 1], 4.2, PAINTED, 0.06);
  b.detail(() => {
    // (the frame's mullions on the long faces; the doors' frames; the canopy's posts)
    const step = low ? 5.5 : 2.75;
    for (let x = x0 + step; x < x1 - 1; x += step)
      for (const [z, d] of [
        [z1, 0.06],
        [z0, -0.06],
      ])
        box(b, x - 0.07, S + 0.4, z, x + 0.07, top - 0.65, z + d, WHITE);
    // (and the link's, so its glass isn't one bare sheet)
    for (let x = lx0 + step / 2; x < lx1 - 1; x += step)
      for (const [z, d] of [
        [lz1, 0.06],
        [lz0, -0.06],
      ])
        box(b, x - 0.06, S, z, x + 0.06, S + LINK.h - 0.3, z + d, WHITE);
    for (const s of [-1, 1]) box(b, dx + s * 2.8 - 0.06, S, z1 + 1.6, dx + s * 2.8 + 0.06, S + 2.9, z1 + 1.72, WHITE);
  });
}

/* ---------- The students' union ---------- */

function drawUnion(b: Batch, low: boolean) {
  const [x0, z0, x1, z1] = UNION.rect;
  const top = S + UNION.h;
  // Brick, a glass ground floor to the terrace, a timber band over it, a flat roof behind a parapet
  box(b, x0, S, z0, x1, top, z1, BRICK);
  box(b, x0 - 0.04, top - 0.3, z0 - 0.04, x1 + 0.04, top + 0.3, z1 + 0.04, BRICK_DARK);
  flat(b, [x0 + 0.2, z0 + 0.2, x1 - 0.2, z1 - 0.2], top + 0.32, ZINC);
  pane(b, (x0 + x1) / 2, S + 1.5, z1, [0, 1], x1 - x0 - 2, 2.6, SHOPGLASS);
  box(b, x0 + 0.6, S + 2.9, z1, x1 - 0.6, S + 3.3, z1 + 0.07, TIMBER);
  windows(b, x0, x1, z1, [0, 1], S + 4.7, 1.6, 1.5, 3.1, GLASS);
  windows(b, x0, x1, z0, [0, -1], S + 1.8, 1.2, 1.6, 3.1, GLASS);
  windows(b, x0, x1, z0, [0, -1], S + 4.7, 1.2, 1.5, 3.1, GLASS);
  windows(b, z0, z1, x0, [-1, 0], S + 4.7, 1.2, 1.5, 3.1, GLASS);
  windows(b, z0, z1, x1, [1, 0], S + 4.7, 1.2, 1.5, 3.1, GLASS);
  board(b, UNION.name, (x0 + x1) / 2, top - 0.75, z1, [0, 1], 7.2, LIT_SIGN, 0.05);
  // The terrace: paving, a low brick wall with a gap, parasols over the tables
  const R = TERRACE;
  flat(b, [R.rect[0], R.rect[1], R.rect[2], R.rect[3] + 0.8], S + 0.03, PAVING);
  for (const [wx0, wz0, wx1, wz1] of TERRACE_WALLS) {
    box(b, wx0, S, wz0, wx1, S + R.wall.h - 0.06, wz1, BRICK_DARK);
    box(b, wx0 - 0.03, S + R.wall.h - 0.06, wz0 - 0.03, wx1 + 0.03, S + R.wall.h, wz1 + 0.03, STONE_PALE);
  }
  R.tables.forEach(([x, z], k) => {
    cyl(b, 0.035, 2.3, x, S, z, STEEL, 6);
    b.add(new THREE.ConeGeometry(1.25, 0.45, 8).translate(x, S + 2.3, z), PARASOL[k % PARASOL.length]);
  });
  b.detail(() => {
    for (const [x, z] of R.tables) table(b, x, z);
    for (const s of [-1, 1]) box(b, (x0 + x1) / 2 + s * 1.2 - 0.04, S, z1 + 0.01, (x0 + x1) / 2 + s * 1.2 + 0.04, S + 2.8, z1 + 0.07, low ? TIMBER : WHITE);
  });
}

/* ---------- A hall of residence ---------- */

function drawHall(b: Batch, h: Hall, low: boolean) {
  const [x0, z0, x1, z1] = h.rect;
  const top = S + HALL_KIT.h;
  box(b, x0, S, z0, x1, top, z1, BRICK_HALL);
  box(b, x0 - 0.04, S, z0 - 0.04, x1 + 0.04, S + 0.4, z1 + 0.04, BRICK_DARK);
  box(b, x0 - 0.05, top - 0.2, z0 - 0.05, x1 + 0.05, top, z1 + 0.05, STONE_PALE);
  pitched(b, h.rect, top, HALL_KIT.rise, 'x', SLATE);
  for (const end of [0, 1] as const) gable(b, h.rect, top, HALL_KIT.rise, 'x', end, BRICK_HALL);
  // Three rows of windows on the long sides, a stair window up each end
  for (const y of [S + 1.6, S + 4.2, S + 6.8])
    for (const [at, n] of [
      [z0, [0, -1]],
      [z1, [0, 1]],
    ] as [number, Pt][]) {
      if (at === z1 && y < S + 2) {
        const [px0, , px1] = porchRect(h);
        windows(b, x0, px0 - 0.4, at, n, y, 0.9, 1.3, 2.2, GLASS);
        windows(b, px1 + 0.4, x1, at, n, y, 0.9, 1.3, 2.2, GLASS);
      } else windows(b, x0, x1, at, n, y, 0.9, 1.3, 2.2, GLASS);
    }
  for (const [at, n] of [
    [x0, [-1, 0]],
    [x1, [1, 0]],
  ] as [number, Pt][])
    pane(b, at, S + 4.6, (z0 + z1) / 2, n, 1.1, 5.4, GLASS);
  // The porch: a stone slab on two posts, the door, the hall's name over it
  const [px0, pz0, px1, pz1] = porchRect(h);
  const P = HALL_KIT.porch;
  box(b, px0 - 0.1, S + P.h - 0.2, pz0, px1 + 0.1, S + P.h, pz1 + 0.1, STONE_PALE);
  for (const x of [px0 + 0.1, px1 - 0.1]) box(b, x - 0.08, S, pz1 - 0.18, x + 0.08, S + P.h - 0.2, pz1 - 0.02, STONE_PALE);
  pane(b, (px0 + px1) / 2, S + 1.2, z1, [0, 1], 1.3, 2.3, WOOD, 0.012);
  board(b, h.name, (px0 + px1) / 2, S + P.h + 0.3, z1, [0, 1], 2.9, PAINTED, 0.03);
  for (const x of [x0 + 5, x1 - 5]) box(b, x - 0.35, top + HALL_KIT.rise - 0.7, (z0 + z1) / 2 - 0.3, x + 0.35, top + HALL_KIT.rise + 0.6, (z0 + z1) / 2 + 0.3, BRICK_DARK);
  flat(b, [px0 - 0.3, pz0, px1 + 0.3, pz1 + 2.2], S + 0.03, PAVING);
  b.detail(() => {
    if (!low) for (const s of [-1, 1]) box(b, (px0 + px1) / 2 + s * 0.9 - 0.08, S + 2.0, z1 + 0.02, (px0 + px1) / 2 + s * 0.9 + 0.08, S + 2.3, z1 + 0.2, LANTERN);
  });
}

/* ---------- Sites ---------- */

const pad = (r: Rect, m: number): Rect => [r[0] - m, r[1] - m, r[2] + m, r[3] + m];
const each = (id: string, rect: Rect, draw: (b: Batch) => void) =>
  site(id, rect, (into) => {
    const b = new Batch();
    draw(b);
    b.build(into, { cast: true, receive: true });
  });

export function registerCampus(low: boolean) {
  each('larkhill lark row', [ROW.rect[0] - 1, ROW.rect[1] - 0.5, ROW.rect[2] + 1, ROW.rect[3] + 2.2], (b) => drawRow(b, low));
  each('larkhill science', [SCIENCE.rect[0] - 0.5, SCIENCE.rect[1] - 0.5, THEATRE.x + THEATRE.r + 0.5, THEATRE.z + THEATRE.r + 0.5], (b) => drawScience(b, low));
  each('larkhill union', [UNION.rect[0] - 0.5, UNION.rect[1] - 0.5, UNION.rect[2] + 0.5, TERRACE.rect[3] + 1.2], (b) => drawUnion(b, low));
  for (const h of HALLS) each(`larkhill hall ${h.name}`, pad([h.rect[0], h.rect[1], h.rect[2], h.rect[3] + 3.6], 0.5), (b) => drawHall(b, h, low));
}
