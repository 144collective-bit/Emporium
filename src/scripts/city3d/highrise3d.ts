/*
 * Uptown's towers on screen (docs/finance-plan.md Phase 2; the numbers are
 * highrise.ts), part of Uptown's chunk (uptown3d.ts), a site a tower:
 *
 * - **The walls** from Uptown's own curtain-wall atlas (`ATLAS`: blue, gold,
 *   black and silver glass, a floor to a band's row and a bay to its column,
 *   the deco stone with its window strips and gold spandrels, and the
 *   podium's lobby), laid on in world units, stacked so a band never wraps,
 *   in pieces no longer than `SPAN` (nothing fixed much longer than a tile);
 *   their windows lit at night from its light map (offices: about half lit).
 *   Drums in `SIDES` facets, octagons with their corners cut (`OCT_CUT` in highrise.ts).
 * - **Roofs** on every part (the setbacks' terraces too), a parapet round
 *   each.
 * - **Crowns:** a slab's lit band round its shaft's top; a deco tower's gold
 *   edges at each setback, its gold pyramid and finial; a drum's neon ring
 *   and cap; the twins' skybridge with a lit strip under it; the spire's lit
 *   lantern and mast. Every tower a red warning light at its tip (the
 *   neon's own: faint by day, bright at night, never flashing: a draw each).
 * - **Lobbies:** the podium's glazing all round, a canopy over the door and a
 *   revolving door (near only).
 *
 * Walls, roofs and crowns are drawn at every distance (the skyline is seen
 * from across town); parapets' caps, plant and the doors near only.
 */
import * as THREE from 'three';
import { Batch, FONT_DISPLAY, canvasTex, lit, neon, rng, shadeHex, siteMat, toon } from './kit';
import { SLAB, type Tick } from './world';
import { site } from './tilework';
import { GROUND, HIGHRISES, OCT_CUT, PODIUM, ROOF_PAD, type Highrise, type Masonry, type Part, type Skin } from './highrise';
import { CORE, CORE_RECT, DECK, RIBS, SPIRE, VIEWERS } from './skydeck';
import { OFFICE, OFFICE_GLSL, beaconOn, officeShare } from './skyline';
import type { Pt, Rect } from './uptown';
import { ROOF_TERRACES } from './boulevard';
import { FRONTAGES, SHOP_NAMES, UNIT, nameAlong, type ShopCharacter } from './streetlevel';

/* ---------- The atlas ---------- */

const COLS = 8;
const ROWS = 4;
const PX_W = 48;
const PX_H = 64;
const W_PX = COLS * PX_W;
const BAND_PX = ROWS * PX_H;
/** A bay's width and a floor's height (world units) */
const BAY = 0.75;
const FLOOR = 1;
const SKINS: Skin[] = ['blue', 'gold', 'black', 'silver', 'stone'];
const GLASS: Record<Skin, { wall: string; mullion: string }> = {
  blue: { wall: '#2a5aa8', mullion: '#c8d4ee' },
  gold: { wall: '#b08a3a', mullion: '#f3e2b0' },
  black: { wall: '#1c1d2e', mullion: '#6a6c88' },
  silver: { wall: '#7d8fb3', mullion: '#e6ecf8' },
  stone: { wall: '#cdbf9f', mullion: '#a8873a' },
};
/** Lights in the offices at night: warm white and cool white */
const LIGHTS = ['#ffe6b0', '#ffe6b0', '#fff3d6', '#dff0ff'];

export interface Band {
  v0: number;
  vh: number;
  tw: number;
  th: number;
}

/** One skin's band: ROWS floors of COLS bays, `glow` for the light map */
function skinBand(c: CanvasRenderingContext2D, skin: Skin, y0: number, glow: boolean, seed: number) {
  const r = rng(seed);
  const { wall, mullion } = GLASS[skin];
  c.fillStyle = glow ? '#000' : skin === 'stone' ? wall : shadeHex(wall, -0.2);
  c.fillRect(0, y0, W_PX, BAND_PX);
  for (let row = 0; row < ROWS; row++) {
    const y = y0 + row * PX_H;
    if (skin === 'stone') {
      // Stone piers between tall window strips, a gold spandrel under each window
      for (let col = 0; col < COLS; col++) {
        const x = col * PX_W;
        const on = r() < 0.45 ? LIGHTS[Math.floor(r() * LIGHTS.length)] : null;
        if (glow) {
          if (on) {
            c.fillStyle = on;
            c.fillRect(x + 14, y + 6, 20, 44);
          }
          continue;
        }
        // (by day the windows are all the same dark glass: the lights are the light map's, at night)
        c.fillStyle = shadeHex(wall, 0.12);
        c.fillRect(x, y, 6, PX_H);
        c.fillStyle = '#16131f';
        c.fillRect(x + 12, y + 4, 24, 48);
        const g = c.createLinearGradient(0, y + 6, 0, y + 50);
        g.addColorStop(0, '#5a6f9c');
        g.addColorStop(1, '#26304e');
        c.fillStyle = g;
        c.fillRect(x + 14, y + 6, 20, 44);
        c.fillStyle = mullion;
        c.fillRect(x + 12, y + 52, 24, 8);
      }
      continue;
    }
    // A curtain wall: glass from slab to slab, a dark slab edge at each floor, a mullion at every bay; by day one even
    // tint with the sky's reflection down each floor (the lights are the light map's, at night)
    for (let col = 0; col < COLS; col++) {
      const x = col * PX_W;
      const on = r() < 0.45 ? LIGHTS[Math.floor(r() * LIGHTS.length)] : null;
      if (glow) {
        if (on) {
          c.fillStyle = on;
          c.fillRect(x + 3, y + 9, PX_W - 6, PX_H - 11);
        }
        continue;
      }
      const tint = shadeHex(wall, (r() - 0.5) * 0.08);
      const g = c.createLinearGradient(0, y + 7, 0, y + PX_H);
      g.addColorStop(0, shadeHex(tint, 0.3));
      g.addColorStop(0.5, tint);
      g.addColorStop(1, shadeHex(tint, -0.25));
      c.fillStyle = g;
      c.fillRect(x, y + 7, PX_W, PX_H - 7);
      c.fillStyle = mullion;
      c.fillRect(x, y + 7, 2, PX_H - 7);
      c.fillRect(x + PX_W / 2 - 0.5, y + 7, 1, PX_H - 7);
    }
    if (!glow) {
      c.fillStyle = shadeHex(wall, -0.6);
      c.fillRect(0, y, W_PX, 7);
      c.fillStyle = mullion;
      c.fillRect(0, y + 6, W_PX, 1.5);
    }
  }
}

/**
 * The street wall's masonry (Phase 7): a floor to a row and a bay to a column as the skins, punched windows lit at
 * night from the light map (switched with the offices'): pale limestone with sills and coursing, red brick with
 * white frames and soldier courses, dark granite with tall bronze-framed windows
 */
const MASONRY: Masonry[] = ['limestone', 'brick', 'granite'];
function masonryBand(c: CanvasRenderingContext2D, kind: Masonry, y0: number, glow: boolean, seed: number) {
  const r = rng(seed);
  const wall = kind === 'limestone' ? '#d9ccb0' : kind === 'brick' ? '#9a4a3c' : '#4a4658';
  c.fillStyle = glow ? '#000' : wall;
  c.fillRect(0, y0, W_PX, BAND_PX);
  for (let row = 0; row < ROWS; row++) {
    const y = y0 + row * PX_H;
    if (!glow) {
      // The coursing: stone joints, brick's mortar lines, granite's polished panels
      c.fillStyle = kind === 'limestone' ? '#c6b796' : kind === 'brick' ? '#7d3a30' : '#3c3949';
      if (kind === 'brick') for (let yy = y + 4; yy < y + PX_H; yy += 6) c.fillRect(0, yy, W_PX, 1);
      else c.fillRect(0, y + PX_H - 3, W_PX, 2);
      if (kind === 'limestone') for (let x = (row % 2) * 24; x < W_PX; x += 48) c.fillRect(x, y, 1, PX_H);
    }
    // A window to every bay
    for (let col = 0; col < COLS; col++) {
      const x = col * PX_W;
      const [wx, wy, ww, wh] = kind === 'granite' ? [x + 9, y + 6, PX_W - 18, PX_H - 14] : [x + 11, y + 12, PX_W - 22, PX_H - 24];
      const on = r() < 0.5 ? LIGHTS[Math.floor(r() * LIGHTS.length)] : null;
      if (glow) {
        if (on) {
          c.fillStyle = on;
          c.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
        }
        continue;
      }
      // Its frame, the glass with the sky down it, a mullion, the sill (the lintel over a brick one)
      c.fillStyle = kind === 'limestone' ? '#8f8670' : kind === 'brick' ? '#f1ece2' : '#a8873a';
      c.fillRect(wx, wy, ww, wh);
      const g = c.createLinearGradient(0, wy, 0, wy + wh);
      g.addColorStop(0, '#6f86b4');
      g.addColorStop(1, '#2b3556');
      c.fillStyle = g;
      c.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
      c.fillStyle = kind === 'limestone' ? '#8f8670' : kind === 'brick' ? '#f1ece2' : '#a8873a';
      c.fillRect(wx + ww / 2 - 1, wy, 2, wh);
      c.fillStyle = kind === 'brick' ? '#c9b48a' : shadeHex(wall, 0.12);
      c.fillRect(wx - 3, wy + wh, ww + 6, 4);
      if (kind === 'brick') {
        c.fillStyle = '#6e3026';
        c.fillRect(wx - 2, wy - 6, ww + 4, 5);
      }
    }
  }
}

/** World units across one repeat of the ground floors' bands, and their heights in pixels (the podium's whole height, its ground floor, the storey over it) */
const GROUND_W = 4.8;
const PODIUM_PX = 128;
const GROUND_PX = 92;
const RIBBON_PX = 36;
/** A lit interior behind glass (the light map's): pendant lights, a desk, warm light */
function interior(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, glow: boolean, seed: number) {
  const r = rng(seed);
  if (glow) {
    c.fillStyle = 'rgba(255,226,170,0.55)';
    c.fillRect(x, y, w, h);
    c.fillStyle = '#fff3d6';
    for (let k = 0; k < Math.floor(w / 40); k++) c.fillRect(x + 14 + k * 40 + r() * 6, y + 6, 8, 5);
    return;
  }
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#3a3248');
  g.addColorStop(1, '#2a2436');
  c.fillStyle = g;
  c.fillRect(x, y, w, h);
  // A pale stone floor, the desk, a plant, a couple of people, the pendants
  c.fillStyle = '#6e6880';
  c.fillRect(x, y + h - 6, w, 6);
  c.fillStyle = '#b8a07a';
  const dx = x + w * (0.25 + r() * 0.4);
  c.fillRect(dx, y + h - 22, 44, 16);
  c.fillStyle = '#d9c6a0';
  c.fillRect(dx, y + h - 24, 44, 3);
  c.fillStyle = '#2f6a3c';
  c.beginPath();
  c.arc(x + 12 + r() * 10, y + h - 18, 9, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#1a1626';
  for (let k = 0; k < 2; k++) {
    const px = x + 20 + r() * (w - 40);
    c.fillRect(px, y + h - 30, 6, 24);
    c.beginPath();
    c.arc(px + 3, y + h - 33, 4, 0, Math.PI * 2);
    c.fill();
  }
  c.fillStyle = '#f3e2b0';
  for (let k = 0; k < Math.floor(w / 40); k++) c.fillRect(x + 14 + k * 40, y + 6, 8, 4);
}
/** Glass over an interior: a pale reflection down it */
function glaze(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const g = c.createLinearGradient(x, y, x + w * 0.6, y + h);
  g.addColorStop(0, 'rgba(170,200,240,0.62)');
  g.addColorStop(0.5, 'rgba(120,155,215,0.36)');
  g.addColorStop(1, 'rgba(90,115,175,0.48)');
  c.fillStyle = g;
  c.fillRect(x, y, w, h);
}
/** A glass atrium, the podium's whole height: slim silver mullions, a transom at the ground floor's head, the lobby inside */
function atriumBand(c: CanvasRenderingContext2D, y0: number, glow: boolean) {
  c.fillStyle = '#000';
  c.fillRect(0, y0, W_PX, PODIUM_PX);
  interior(c, 0, y0, W_PX, PODIUM_PX, glow, 77);
  if (glow) return;
  glaze(c, 0, y0, W_PX, PODIUM_PX);
  c.fillStyle = '#d8deec';
  for (let x = 0; x < W_PX; x += W_PX / 6) c.fillRect(x, y0, 3, PODIUM_PX);
  c.fillRect(0, y0 + PODIUM_PX - GROUND_PX - 2, W_PX, 3);
  c.fillRect(0, y0, W_PX, 4);
  c.fillStyle = '#4a4660';
  c.fillRect(0, y0 + PODIUM_PX - 3, W_PX, 3);
}
/** Bronze doors and glazing, the ground floor's height (behind a colonnade or an arcade) */
function bronzeBand(c: CanvasRenderingContext2D, y0: number, glow: boolean) {
  c.fillStyle = '#000';
  c.fillRect(0, y0, W_PX, GROUND_PX);
  interior(c, 0, y0, W_PX, GROUND_PX, glow, 91);
  if (glow) return;
  glaze(c, 0, y0, W_PX, GROUND_PX);
  c.fillStyle = '#8a6a3c';
  for (let x = 0; x < W_PX; x += W_PX / 4) {
    c.fillRect(x, y0, 6, GROUND_PX);
    c.fillRect(x + W_PX / 8 - 1, y0 + 24, 3, GROUND_PX - 24);
  }
  c.fillRect(0, y0, W_PX, 6);
  c.fillRect(0, y0 + 22, W_PX, 3);
  c.fillRect(0, y0 + GROUND_PX - 4, W_PX, 4);
}
/**
 * Phase 7's ground floors by street (streetlevel.ts), two shops to a repeat each: boutiques (luxe: stone piers, a
 * dark fascia with a gold line, a tall lit window of things on plinths under spotlights, a glass door), restaurants
 * (dining: a coloured fascia, the room behind the glass, tables, people, pendants, warm light) and everyday shops
 * (local: a bright fascia, shelves of goods under cool light, posters on the door)
 */
const FASCIAS = { luxe: ['#16141f', '#1d1a28', '#232030'], dining: ['#5a1f2e', '#1f4a3a', '#1c2a55', '#5a3a1c'], local: ['#f1ece2', '#2a6fb0', '#2f8a5a', '#e0b54a'] };
function storeBand(c: CanvasRenderingContext2D, kind: 'luxe' | 'dining' | 'local', y0: number, glow: boolean, seed: number) {
  const r = rng(seed);
  const shop = W_PX / 2;
  c.fillStyle = '#000';
  c.fillRect(0, y0, W_PX, GROUND_PX);
  for (let k = 0; k < 2; k++) {
    const x = k * shop;
    const win: [number, number, number, number] = [x + 12, y0 + 22, shop - 52, GROUND_PX - 32];
    const door: [number, number, number, number] = [x + shop - 36, y0 + 22, 26, GROUND_PX - 22];
    if (glow) {
      c.fillStyle = kind === 'local' ? '#e8f4ff' : kind === 'dining' ? '#ffcf8a' : '#fff1d6';
      c.fillRect(...win);
      c.fillStyle = kind === 'dining' ? 'rgba(255,190,120,0.7)' : 'rgba(255,240,215,0.6)';
      c.fillRect(door[0] + 2, door[1] + 2, door[2] - 4, door[3] - 2);
      continue;
    }
    // Piers either side, the fascia (the name is laid over it), a riser under the window
    c.fillStyle = kind === 'luxe' ? '#d8ccb0' : kind === 'dining' ? '#3a2a24' : '#8a8598';
    c.fillRect(x, y0, 8, GROUND_PX);
    const fascia = FASCIAS[kind][(k + Math.floor(r() * 3)) % FASCIAS[kind].length];
    c.fillStyle = fascia;
    c.fillRect(x + 8, y0, shop - 8, 18);
    if (kind === 'luxe') {
      c.fillStyle = '#c9a24a';
      c.fillRect(x + 8, y0 + 16, shop - 8, 2);
    }
    // The window: what's in it by kind
    c.fillStyle = kind === 'luxe' ? '#efe6d6' : kind === 'dining' ? '#4a3026' : '#f4f2ee';
    c.fillRect(...win);
    if (kind === 'luxe') {
      // Spotlights, two plinths with things on them, a figure in a coat
      c.fillStyle = '#fff6dc';
      for (let i = 0; i < 4; i++) c.fillRect(win[0] + 10 + i * 34, win[1] + 2, 6, 3);
      c.fillStyle = '#cfc4ae';
      c.fillRect(win[0] + 14, win[1] + win[3] - 18, 26, 18);
      c.fillRect(win[0] + win[2] - 44, win[1] + win[3] - 14, 30, 14);
      c.fillStyle = ['#b8892e', '#7a1f3a', '#1c2a55', '#2b2a33'][Math.floor(r() * 4)];
      c.fillRect(win[0] + 18, win[1] + win[3] - 30, 18, 12);
      c.fillRect(win[0] + win[2] - 38, win[1] + win[3] - 24, 18, 10);
      c.fillStyle = '#2b2a33';
      const mx = win[0] + win[2] / 2;
      c.fillRect(mx - 7, win[1] + 18, 14, 32);
      c.beginPath();
      c.arc(mx, win[1] + 13, 6, 0, Math.PI * 2);
      c.fill();
    } else if (kind === 'dining') {
      // The room: pendants, a bar along the back, tables and the people at them
      c.fillStyle = '#6a4232';
      c.fillRect(win[0], win[1] + win[3] - 26, win[2], 10);
      c.fillStyle = '#ffd98a';
      for (let i = 0; i < 4; i++) {
        c.fillRect(win[0] + 12 + i * 34, win[1], 1, 10);
        c.fillRect(win[0] + 8 + i * 34, win[1] + 10, 9, 5);
      }
      c.fillStyle = '#c9b48a';
      for (let i = 0; i < 3; i++) c.fillRect(win[0] + 10 + i * 46, win[1] + win[3] - 12, 26, 4);
      c.fillStyle = '#1a1626';
      for (let i = 0; i < 4; i++) {
        const px = win[0] + 8 + i * 34 + r() * 8;
        c.fillRect(px, win[1] + win[3] - 24, 7, 14);
        c.beginPath();
        c.arc(px + 3.5, win[1] + win[3] - 27, 4, 0, Math.PI * 2);
        c.fill();
      }
    } else {
      // Shelves of goods
      for (let row = 0; row < 3; row++) {
        const sy = win[1] + 8 + row * 16;
        c.fillStyle = '#b8b2c4';
        c.fillRect(win[0] + 4, sy + 10, win[2] - 8, 2);
        for (let i = 0; i < 12; i++) {
          c.fillStyle = ['#e85d75', '#f2c94c', '#6fcf97', '#56ccf2', '#bb6bd9', '#f2994a', '#3a6fb0'][Math.floor(r() * 7)];
          c.fillRect(win[0] + 6 + i * 11, sy + 2 + r() * 2, 8, 8);
        }
      }
    }
    glaze(c, ...win);
    c.fillStyle = kind === 'luxe' ? '#cfc4ae' : '#4a4660';
    c.fillRect(x + 8, y0 + GROUND_PX - 10, shop - 44, 10);
    // The door: a frame, its glass, a handle (gold for the boutiques), a poster or a menu on a shop's
    c.fillStyle = kind === 'luxe' ? '#2a2436' : '#3a364c';
    c.fillRect(...door);
    glaze(c, door[0] + 2, door[1] + 2, door[2] - 4, door[3] - 2);
    c.fillStyle = kind === 'luxe' ? '#e0b54a' : '#c8cce0';
    c.fillRect(door[0] + door[2] - 7, door[1] + 30, 3, 16);
    if (kind !== 'luxe') {
      c.fillStyle = kind === 'dining' ? '#f3e2b0' : ['#ff4fd8', '#4fe3ff', '#f2c94c'][Math.floor(r() * 3)];
      c.fillRect(door[0] + 6, door[1] + 10, 12, 16);
    }
  }
}
/** A grand lobby's portal, the podium's height: marble and gold inside, a chandelier, a pair of doors, warm light */
function grandBand(c: CanvasRenderingContext2D, y0: number, glow: boolean) {
  c.fillStyle = '#000';
  c.fillRect(0, y0, W_PX, PODIUM_PX);
  if (glow) {
    c.fillStyle = 'rgba(255,224,160,0.65)';
    c.fillRect(0, y0, W_PX, PODIUM_PX);
    c.fillStyle = '#fff3d0';
    for (const cx of [W_PX * 0.25, W_PX * 0.75]) {
      c.beginPath();
      c.arc(cx, y0 + 34, 16, 0, Math.PI * 2);
      c.fill();
    }
    return;
  }
  // Marble walls with veins, a dark stone floor, gold columns at the back, two chandeliers, the reception's desk
  const g = c.createLinearGradient(0, y0, 0, y0 + PODIUM_PX);
  g.addColorStop(0, '#e9e1d2');
  g.addColorStop(1, '#cbbfa8');
  c.fillStyle = g;
  c.fillRect(0, y0, W_PX, PODIUM_PX);
  c.strokeStyle = 'rgba(140,120,100,0.35)';
  c.lineWidth = 1;
  for (let i = 0; i < 9; i++) {
    c.beginPath();
    c.moveTo(i * 44, y0 + 10);
    c.bezierCurveTo(i * 44 + 30, y0 + 40, i * 44 - 10, y0 + 70, i * 44 + 24, y0 + PODIUM_PX - 20);
    c.stroke();
  }
  c.fillStyle = '#3a3346';
  c.fillRect(0, y0 + PODIUM_PX - 14, W_PX, 14);
  c.fillStyle = '#c9a24a';
  for (const x of [40, 150, 234, 344]) c.fillRect(x, y0 + 20, 8, PODIUM_PX - 34);
  c.fillStyle = '#6a4a2a';
  c.fillRect(W_PX / 2 - 50, y0 + PODIUM_PX - 34, 100, 20);
  c.fillStyle = '#c9a24a';
  c.fillRect(W_PX / 2 - 52, y0 + PODIUM_PX - 36, 104, 3);
  for (const cx of [W_PX * 0.25, W_PX * 0.75]) {
    c.fillStyle = '#c9a24a';
    c.fillRect(cx - 1, y0, 2, 22);
    c.beginPath();
    c.ellipse(cx, y0 + 34, 18, 9, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#fff6dc';
    for (let k = -2; k <= 2; k++) c.fillRect(cx + k * 7 - 1, y0 + 40, 2, 6);
  }
  glaze(c, 0, y0, W_PX, PODIUM_PX);
  // The glazing's bronze frame: a transom and mullions
  c.fillStyle = '#8a6a3c';
  c.fillRect(0, y0, W_PX, 5);
  c.fillRect(0, y0 + 50, W_PX, 4);
  for (let x = 0; x < W_PX; x += W_PX / 6) c.fillRect(x, y0, 4, PODIUM_PX);
}

/** A service wall, the podium's whole height: stone panels, louvres, a steel door with a lamp over it */
function serviceBand(c: CanvasRenderingContext2D, y0: number, glow: boolean) {
  c.fillStyle = glow ? '#000' : '#6e6880';
  c.fillRect(0, y0, W_PX, PODIUM_PX);
  if (glow) {
    c.fillStyle = '#ffe2a8';
    c.fillRect(W_PX * 0.62 + 18, y0 + 34, 14, 5);
    return;
  }
  c.fillStyle = '#5e5874';
  for (let x = 0; x < W_PX; x += 64) c.fillRect(x, y0, 2, PODIUM_PX);
  for (let y = y0 + 32; y < y0 + PODIUM_PX; y += 32) c.fillRect(0, y, W_PX, 2);
  // Louvres high up, a steel door and its lamp
  c.fillStyle = '#3a364c';
  c.fillRect(30, y0 + 10, 110, 30);
  c.fillStyle = '#8f8aa3';
  for (let y = y0 + 13; y < y0 + 38; y += 5) c.fillRect(32, y, 106, 2);
  c.fillStyle = '#4a4e66';
  c.fillRect(W_PX * 0.62, y0 + PODIUM_PX - 70, 50, 70);
  c.fillStyle = '#2a2436';
  c.fillRect(W_PX * 0.62 + 24, y0 + PODIUM_PX - 70, 2, 70);
  c.fillStyle = '#ffe2a8';
  c.fillRect(W_PX * 0.62 + 18, y0 + PODIUM_PX - 80, 14, 5);
}
/** The storey over a ground floor: a dark metal band with a ribbon of windows */
function ribbonBand(c: CanvasRenderingContext2D, y0: number, glow: boolean) {
  const r = rng(515);
  c.fillStyle = glow ? '#000' : '#3a364c';
  c.fillRect(0, y0, W_PX, RIBBON_PX);
  for (let x = 4; x < W_PX; x += 48) {
    if (glow) {
      if (r() < 0.5) {
        c.fillStyle = LIGHTS[Math.floor(r() * LIGHTS.length)];
        c.fillRect(x, y0 + 9, 42, 18);
      }
      continue;
    }
    c.fillStyle = '#3c4f7a';
    c.fillRect(x, y0 + 9, 42, 18);
    c.fillStyle = '#8f93ad';
    c.fillRect(x, y0 + 26, 42, 2);
  }
}

export const ATLAS = (() => {
  const rows: [string, number][] = [...SKINS.map((k): [string, number] => [k, BAND_PX]), ...MASONRY.map((k): [string, number] => [k, BAND_PX]), ['atrium', PODIUM_PX], ['bronze', GROUND_PX], ['service', PODIUM_PX], ['ribbon', RIBBON_PX], ['luxe', GROUND_PX], ['dining', GROUND_PX], ['local', GROUND_PX], ['grand', PODIUM_PX]];
  const tops: Record<string, number> = {};
  let H = 0;
  for (const [k, h] of rows) {
    tops[k] = H;
    H += h;
  }
  const draw = (glow: boolean) => (c: CanvasRenderingContext2D) => {
    SKINS.forEach((k, i) => skinBand(c, k, tops[k], glow, 900 + i));
    MASONRY.forEach((k, i) => masonryBand(c, k, tops[k], glow, 950 + i));
    atriumBand(c, tops.atrium, glow);
    bronzeBand(c, tops.bronze, glow);
    serviceBand(c, tops.service, glow);
    ribbonBand(c, tops.ribbon, glow);
    storeBand(c, 'luxe', tops.luxe, glow, 61);
    storeBand(c, 'dining', tops.dining, glow, 62);
    storeBand(c, 'local', tops.local, glow, 63);
    grandBand(c, tops.grand, glow);
  };
  const map = canvasTex(W_PX, H, draw(false));
  const emissiveMap = canvasTex(W_PX / 2, H / 2, (c) => {
    c.scale(0.5, 0.5);
    draw(true)(c);
  });
  for (const t of [map, emissiveMap]) t.wrapS = THREE.RepeatWrapping;
  // (canvas textures are flipped: the canvas's top row is v = 1; each band keeps a pixel off its edges)
  const band = (top: number, h: number, tw: number, th: number): Band => ({ v0: 1 - (top + h - 1) / H, vh: (h - 2) / H, tw, th });
  const mat = siteMat('uptown-glass', lit(toon('#ffffff', { map, emissiveMap, emissive: '#ffffff' }), 0.12, 1));
  // The offices' lights (skyline.ts): on the skins' and the bases' bands only (the lobbies and shops stay lit), each
  // section of a few bays a floor high on while its own number is under the hour's share
  const skinV = 1 - ((SKINS.length + MASONRY.length) * BAND_PX) / H;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uOffice = OFFICE_U;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOfficeW;').replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      vec4 officeW = vec4(transformed, 1.0);
      #ifdef USE_BATCHING
      officeW = batchingMatrix * officeW;
      #endif
      vOfficeW = (modelMatrix * officeW).xyz;`
    );
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vOfficeW;\nuniform float uOffice;\n${OFFICE_GLSL}`).replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      if (vEmissiveMapUv.y > ${skinV.toFixed(5)}) {
        vec3 cell = floor(vec3(vOfficeW.x / ${OFFICE.w.toFixed(2)}, (vOfficeW.y - ${SLAB.toFixed(3)}) / ${OFFICE.h.toFixed(2)}, vOfficeW.z / ${OFFICE.w.toFixed(2)}));
        totalEmissiveRadiance *= step(officeHash(cell), uOffice);
      }`
    );
  };
  mat.customProgramCacheKey = () => 'uptown-office';
  return {
    mat,
    skin: Object.fromEntries(SKINS.map((k) => [k, band(tops[k], BAND_PX, BAY * COLS, FLOOR * ROWS)])) as Record<Skin, Band>,
    masonry: Object.fromEntries(MASONRY.map((k) => [k, band(tops[k], BAND_PX, BAY * COLS, FLOOR * ROWS)])) as Record<Masonry, Band>,
    atrium: band(tops.atrium, PODIUM_PX, GROUND_W, PODIUM.h),
    bronze: band(tops.bronze, GROUND_PX, GROUND_W, GROUND.h),
    service: band(tops.service, PODIUM_PX, GROUND_W, PODIUM.h),
    ribbon: band(tops.ribbon, RIBBON_PX, GROUND_W, PODIUM.h - GROUND.h),
    store: { luxe: band(tops.luxe, GROUND_PX, GROUND_W, GROUND.h), dining: band(tops.dining, GROUND_PX, GROUND_W, GROUND.h), local: band(tops.local, GROUND_PX, GROUND_W, GROUND.h) },
    grand: band(tops.grand, PODIUM_PX, GROUND_W, PODIUM.h),
  };
})();

/* ---------- Walls, roofs, outlines ---------- */

/** The longest a wall piece runs (nothing fixed much longer than a tile: tilebatch.ts) */
const SPAN = 12;
/** A drum's facets, an octagon's corner cut (a share of its side) */
const SIDES = 20;

/** A part's outline, counter-clockwise from above (+y) */
function outline(p: Part, sides = SIDES): Pt[] {
  if (p.poly) return p.poly;
  const [x0, z0, x1, z1] = p.rect;
  if (p.shape === 'box')
    return [
      [x0, z0],
      [x0, z1],
      [x1, z1],
      [x1, z0],
    ];
  if (p.shape === 'drum') {
    const [cx, cz, r] = [(x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2];
    return Array.from({ length: sides }, (_, k) => {
      const a = (-2 * Math.PI * k) / sides;
      return [cx + Math.cos(a) * r, cz + Math.sin(a) * r] as Pt;
    });
  }
  const c = Math.min(x1 - x0, z1 - z0) * OCT_CUT;
  return [
    [x0 + c, z0],
    [x0, z0 + c],
    [x0, z1 - c],
    [x0 + c, z1],
    [x1 - c, z1],
    [x1, z1 - c],
    [x1, z0 + c],
    [x1 - c, z0],
  ];
}

/** An upright wall from a to c, y0 to y1, facing out of an outline wound counter-clockwise, its band laid on from u0 */
export function wall(b: Batch, band: Band, a: Pt, c: Pt, y0: number, y1: number, u0: number) {
  const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
  // Outward: along an outline wound as the blocks are ((x0, z0), (x0, z1), (x1, z1), ...) the inside is on the right
  const n: Pt = [-(c[1] - a[1]) / len, (c[0] - a[0]) / len];
  const pieces = Math.max(1, Math.ceil(len / SPAN));
  for (let k = 0; k < pieces; k++) {
    const t0 = k / pieces;
    const t1 = (k + 1) / pieces;
    const p: Pt = [a[0] + (c[0] - a[0]) * t0, a[1] + (c[1] - a[1]) * t0];
    const q: Pt = [a[0] + (c[0] - a[0]) * t1, a[1] + (c[1] - a[1]) * t1];
    const ua = u0 + (len * t0) / band.tw;
    const ub = u0 + (len * t1) / band.tw;
    for (let ya = y0; ya < y1 - 0.01; ya += band.th) {
      const yb = Math.min(y1, ya + band.th);
      const vb = band.v0 + ((yb - ya) / band.th) * band.vh;
      const g = new THREE.BufferGeometry();
      // (wound to face n: seen from outside, p is on the left of q)
      g.setAttribute('position', new THREE.Float32BufferAttribute([p[0], ya, p[1], q[0], ya, q[1], q[0], yb, q[1], p[0], yb, p[1]], 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute([n[0], 0, n[1], n[0], 0, n[1], n[0], 0, n[1], n[0], 0, n[1]], 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute([ua, band.v0, ub, band.v0, ub, vb, ua, vb], 2));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      b.add(g, ATLAS.mat);
    }
  }
}
/** Every wall round an outline, the band continuing round the corners */
export function walls(b: Batch, band: Band, line: Pt[], y0: number, y1: number, u0 = 0) {
  let u = u0;
  line.forEach((a, i) => {
    const c = line[(i + 1) % line.length];
    wall(b, band, a, c, y0, y1, u);
    u += Math.hypot(c[0] - a[0], c[1] - a[1]) / band.tw;
  });
}
/** A flat polygon at y facing up (a roof) */
export function flat(b: Batch, line: Pt[], y: number, mat: THREE.Material) {
  const shape = new THREE.Shape(line.map(([x, z]) => new THREE.Vector2(x, -z)));
  b.add(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, y, 0), mat);
}
/** An outline shrunk towards its middle by d */
export function shrink(line: Pt[], d: number): Pt[] {
  const cx = line.reduce((a, p) => a + p[0], 0) / line.length;
  const cz = line.reduce((a, p) => a + p[1], 0) / line.length;
  return line.map(([x, z]) => {
    const l = Math.hypot(x - cx, z - cz) || 1;
    return [x - ((x - cx) / l) * d, z - ((z - cz) / l) * d];
  });
}
/** A thin bar along an outline's edges at y (a parapet's cap, a lit band), `t` thick and `h` high */
export function rim(b: Batch, line: Pt[], y: number, t: number, h: number, mat: THREE.Material) {
  line.forEach((a, i) => {
    const c = line[(i + 1) % line.length];
    const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const g = new THREE.BoxGeometry(len + t, h, t)
      .rotateY(-Math.atan2(c[1] - a[1], c[0] - a[0]))
      .translate((a[0] + c[0]) / 2, y + h / 2, (a[1] + c[1]) / 2);
    b.add(g, mat);
  });
}

/* ---------- The towers ---------- */

const ROOF = toon('#3a3550');
const PARAPET = toon('#5a5478');
const GOLD = toon('#b8892e');
const STEEL = toon('#8f93ad');
const DARK = toon('#1b1830');
const CANOPY = toon('#2a2740');
const SOFFIT = toon('#d9d2c2');
const STONE_COL = toon('#d8ccb0');
const STONE_DARK = toon('#8f8576');
const DOWNLIGHT = neon('#fff1d0', 0.4, 1.4);
const LANTERN = neon('#ffd98a', 0.3, 1.4);
const VESTIBULE = toon('#9ec9e6');
const CANOPY_GLASS = toon('#c6e2f2');
const DOOR_GLASS = toon('#7b8fc4');
const PLANTER = toon('#4a4660');
const SHRUB = toon('#2f6a3c');
const FLAGPOLE = toon('#c8cce0');
const FLAGS = [toon('#1c2a55'), toon('#8000ff'), toon('#f3f2f7'), toon('#00a9c8')];
const FIN = toon('#c8cce0');
const LEDGE = toon('#8f93ad');
const PIER = toon('#3a364c');
const PAD = toon('#2a2740');
const PAD_MARK = toon('#f2c94c');
const PAD_LIGHT = neon('#33ff88', 0.2, 1.6);
/** The bases' string courses and cornices, a shade off their walls */
const CORNICE: Record<Masonry, THREE.Material> = { limestone: toon('#efe6d0'), brick: toon('#d9ccb0'), granite: toon('#8f8aa3') };
/** Lit trims: a slab's band, a deco tower's gold edges, a drum's ring, the spire's lantern; warning lights at the tips */
const TRIM: Record<Skin, THREE.Material> = {
  // (lived-in night, the owner's pick: crowns in white and gold, cool white on blue and silver glass, warm on black)
  blue: neon('#eef4ff', 0.15, 2.0),
  gold: neon('#ffd27a', 0.15, 2.4),
  black: neon('#fff1d6', 0.15, 2.0),
  silver: neon('#f4f1ff', 0.15, 2.0),
  stone: neon('#ffd27a', 0.15, 2.4),
};
/** ...and each tower a neon accent of its own, a thin line under its crown: magenta, cyan or purple, by its name */
const ACCENTS = [neon('#ff4fd8', 0.1, 2.4), neon('#4fe3ff', 0.1, 2.4), neon('#b46bff', 0.1, 2.4)];
const accentOf = (t: Highrise) => ACCENTS[(t.id.charCodeAt(0) + t.id.charCodeAt(1) * 3 + t.id.length) % ACCENTS.length];
/** The warning lights on every tip: one material of their own, flashing together (skyline.ts), on the tick */
const RED = new THREE.Color('#ff2a2a');
const WARNING = siteMat('uptown-beacon', new THREE.MeshBasicMaterial({ color: RED.clone().multiplyScalar(0.3), toneMapped: true }));

/** A tower: its parts' walls and roofs, its crown, its mast and light, its lobby */
function tower(b: Batch, t: Highrise, low: boolean) {
  const trim = TRIM[t.skin];
  b.detail(() => {
    t.parts.forEach((p, i) => {
      const line = outline(p, low ? 14 : SIDES);
      if (p.skin === 'podium') podium(b, t, p);
      else if (i === 0 && (t.design === 'flatiron' || t.design === 'spire')) {
        // A ground floor of its own: the flatiron's shops (a storey over them in its stone), the spire's glazed foot
        const g = t.design === 'flatiron' ? GROUND.h : PODIUM.h;
        walls(b, t.design === 'flatiron' ? ATLAS.store.luxe : ATLAS.atrium, line, SLAB, SLAB + g);
        walls(b, ATLAS.skin[p.skin as Skin], line, SLAB + g, SLAB + p.y1, i * 0.37);
      } else walls(b, ATLAS.skin[p.skin as Skin], line, SLAB + p.y0, SLAB + p.y1, i * 0.37);
      // The roof tucked just under the parapet's cap, the parapet round it
      flat(b, shrink(line, 0.006), SLAB + p.y1 - 0.02, ROOF);
      // (its outer face a centimetre proud of the wall under it: never flush)
      rim(b, shrink(line, 0.07), SLAB + p.y1 - 0.02, 0.16, 0.3, PARAPET);
    });
    const top = t.parts.filter((p) => p.y1 === t.roof).at(-1)!;
    const [x0, z0, x1, z1] = top.rect;
    // (a prism's middle is its outline's, not its bounds')
    const [cx, cz] = top.poly ? [top.poly.reduce((a, p) => a + p[0], 0) / top.poly.length, top.poly.reduce((a, p) => a + p[1], 0) / top.poly.length] : [(x0 + x1) / 2, (z0 + z1) / 2];
    const R = SLAB + t.roof;
    const shafts = t.parts.filter((p) => p.skin !== 'podium');
    if (t.design === 'slab') {
      // A lit band round the shaft's top, under the plant room
      const shaft = shafts[0];
      rim(b, shrink(outline(shaft), -0.03), SLAB + shaft.y1 - 0.5, 0.08, 0.08, trim);
    }
    if (t.design === 'deco') {
      // Gold edges at each setback, a gold pyramid and a finial
      for (const p of shafts) rim(b, shrink(outline(p), -0.03), SLAB + p.y1 - 0.42, 0.08, 0.08, trim);
      const half = Math.min(x1 - x0, z1 - z0) / 2;
      b.add(new THREE.ConeGeometry(half * Math.SQRT2 * 0.92, 4.4, 4, 1).rotateY(Math.PI / 4).scale((x1 - x0) / (2 * half), 1, (z1 - z0) / (2 * half)).translate(cx, R + 2.2 + 0.28, cz), GOLD);
    }
    if (t.design === 'round') {
      // A neon ring round the top and a low cap
      const r = (x1 - x0) / 2;
      b.add(new THREE.TorusGeometry(r + 0.05, 0.06, 4, low ? 14 : SIDES).rotateX(Math.PI / 2).translate(cx, R - 0.5, cz), trim);
      b.add(new THREE.ConeGeometry(r * 0.75, 1.2, low ? 14 : SIDES, 1).translate(cx, R + 0.6 + 0.28, cz), STEEL);
    }
    if (t.design === 'twin' && t.bridge) {
      // The skybridge: dark glass, a lit strip along its underside. (The improvement loop's H12: from across town it read as
      // a plain dark box floating between the shafts; now a floor slab and a roof slab wider than the glass, a lip on the
      // roof and steel collars where it meets each shaft at every distance, and its glazing's mullions and transom near)
      const { rect, y0, y1 } = t.bridge;
      const long = rect[2] - rect[0] > rect[3] - rect[1];
      const [w, d] = [rect[2] - rect[0], rect[3] - rect[1]];
      // (the glass set in a little between the slabs)
      const inset = 0.08;
      b.box(rect[0] + (long ? 0 : inset), SLAB + y0 + 0.2, rect[1] + (long ? inset : 0), w - (long ? 0 : 2 * inset), y1 - y0 - 0.38, d - (long ? 2 * inset : 0), DARK);
      // The floor and roof slabs, a hand wider than the glass, and a lip round the roof
      const [ox, oz] = long ? [0, 0.12] : [0.12, 0];
      b.box(rect[0] - ox, SLAB + y0, rect[1] - oz, w + 2 * ox, 0.2, d + 2 * oz, PARAPET);
      b.box(rect[0] - ox, SLAB + y1 - 0.18, rect[1] - oz, w + 2 * ox, 0.18, d + 2 * oz, PARAPET);
      b.box(rect[0] - ox, SLAB + y1, rect[1] - oz, w + 2 * ox, 0.12, d + 2 * oz, STEEL);
      // The collars where it meets each shaft: a steel frame a little proud of the bridge
      for (const end of [0, 1]) {
        if (long) b.box(end ? rect[2] - 0.22 : rect[0], SLAB + y0 - 0.08, rect[1] - 0.18, 0.22, y1 - y0 + 0.28, d + 0.36, STEEL);
        else b.box(rect[0] - 0.18, SLAB + y0 - 0.08, end ? rect[3] - 0.22 : rect[1], w + 0.36, y1 - y0 + 0.28, 0.22, STEEL);
      }
      b.detail(() => {
        // The glazing's mullions down both long faces and a transom along them
        const len = long ? w : d;
        const n = Math.max(2, Math.round(len / 0.9));
        for (let k = 1; k < n; k++) {
          const u = (len * k) / n;
          for (const side of [0, 1])
            if (long) b.box(rect[0] + u - 0.03, SLAB + y0 + 0.2, side ? rect[3] - inset - 0.02 : rect[1] + inset - 0.04, 0.06, y1 - y0 - 0.38, 0.06, STEEL);
            else b.box(side ? rect[2] - inset - 0.02 : rect[0] + inset - 0.04, SLAB + y0 + 0.2, rect[1] + u - 0.03, 0.06, y1 - y0 - 0.38, 0.06, STEEL);
        }
        for (const side of [0, 1])
          if (long) b.box(rect[0], SLAB + y0 + 0.95, side ? rect[3] - inset - 0.02 : rect[1] + inset - 0.04, w, 0.05, 0.06, STEEL);
          else b.box(side ? rect[2] - inset - 0.02 : rect[0] + inset - 0.04, SLAB + y0 + 0.95, rect[1], 0.06, 0.05, d, STEEL);
      });
      if (long) b.box(rect[0], SLAB + y0 - 0.06, (rect[1] + rect[3]) / 2 - 0.05, rect[2] - rect[0], 0.06, 0.1, trim);
      else b.box((rect[0] + rect[2]) / 2 - 0.05, SLAB + y0 - 0.06, rect[1], 0.1, 0.06, rect[3] - rect[1], trim);
      for (const s of shafts) rim(b, shrink(outline(s), -0.03), SLAB + s.y1 - 0.5, 0.08, 0.08, trim);
    }
    if (t.design === 'spire') {
      // Lit edges up it, and on the roof Sector 7 Tower's sky deck (skydeck.ts), its crown's ribs leaning in to the mast
      rim(b, shrink(outline(top), -0.03), R - 0.45, 0.08, 0.08, trim);
      for (const p of shafts) rim(b, shrink(outline(p), -0.03), SLAB + p.y1 - 0.45, 0.08, 0.08, trim);
      skyDeck(b, outline(top), low);
    }
    if (t.design === 'flatiron') {
      // A gold line under the cornice, and the cornice's heavy lip round the top
      rim(b, shrink(outline(shafts[0]), -0.03), SLAB + shafts[0].y1 - 0.45, 0.08, 0.08, trim);
      rim(b, shrink(outline(shafts[1]), -0.12), SLAB + shafts[1].y1 - 0.3, 0.3, 0.3, PARAPET);
    }
    // The neon accent under the crown: round the top shaft, a little below its lit trim (the flatiron's under its cornice)
    const crown = shafts.filter((p) => p.y1 - p.y0 > 1.5).at(-1)!;
    rim(b, shrink(outline(crown, low ? 14 : SIDES), -0.04), SLAB + crown.y1 - 1.05, 0.05, 0.05, accentOf(t));
    // The mast to the tip, a red light at its top (the helipad's tower has none: red lights at its deck's corners)
    if (t.id === ROOF_PAD.tower) helipad(b, shafts[0]);
    else {
      const mastFrom = t.design === 'deco' ? R + 4.5 : t.design === 'spire' ? SLAB + DECK.y + CORE.h + 0.08 : R + 0.28;
      const tip = SLAB + t.tip;
      b.add(new THREE.CylinderGeometry(0.06, 0.14, tip - mastFrom, 6, 1, true).translate(cx, (mastFrom + tip) / 2, cz), STEEL);
      b.add(new THREE.OctahedronGeometry(0.16, 0).translate(cx, tip + 0.08, cz), WARNING);
    }
    // Each tower its own facade: fins, ledges or piers on its glass
    facade(b, t, low);
  }, 'all');

  // The lobby's door and what stands round it; the plant on the podium's roof
  entrance(b, t, low);
  if (low) return;
  b.detail(() => {
    const pod = t.parts[0];
    if (pod.skin !== 'podium') return;
    const r = rng(t.id.charCodeAt(0) * 31 + t.id.charCodeAt(1));
    const [px0, pz0, px1, pz1] = pod.rect;
    const shaftsR = t.parts.slice(1).map((p) => p.rect);
    for (let k = 0; k < 6; k++) {
      const x = px0 + 0.8 + r() * (px1 - px0 - 1.6);
      const z = pz0 + 0.8 + r() * (pz1 - pz0 - 1.6);
      if (shaftsR.some((q) => x > q[0] - 1.2 && x < q[2] + 1.2 && z > q[1] - 1.2 && z < q[3] + 1.2)) continue;
      // (nor on a restaurant terrace: boulevard.ts)
      if (ROOF_TERRACES.some(({ rect: q }) => x > q[0] - 0.8 && x < q[2] + 0.8 && z > q[1] - 0.8 && z < q[3] + 0.8)) continue;
      b.box(x - 0.5, SLAB + pod.y1, z - 0.4, 1.0, 0.6, 0.8, STEEL);
    }
  });
}

/* ---------- The podiums and their lobbies ---------- */

type Face = Highrise['front'];
const OPPOSITE: Record<Face, Face> = { n: 's', s: 'n', e: 'w', w: 'e' };
/** A box's four sides as walls, wound as the blocks are (west, south, east, north), each with the way it faces */
function sides([x0, z0, x1, z1]: Rect): { f: Face; a: Pt; c: Pt }[] {
  return [
    { f: 'w', a: [x0, z0], c: [x0, z1] },
    { f: 's', a: [x0, z1], c: [x1, z1] },
    { f: 'e', a: [x1, z1], c: [x1, z0] },
    { f: 'n', a: [x1, z0], c: [x0, z0] },
  ];
}
/** Its outward normal (a side wound as the blocks are) */
export const normalOf = (a: Pt, c: Pt): Pt => {
  const l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
  return [-(c[1] - a[1]) / l, (c[0] - a[0]) / l];
};
/** A point a along a wall from a to c, and the wall's direction */
const along = (a: Pt, c: Pt, d: number): Pt => {
  const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
  return [a[0] + ((c[0] - a[0]) / len) * d, a[1] + ((c[1] - a[1]) / len) * d];
};
/** How far along a wall from a to c a point's foot is */
const offsetOn = (a: Pt, c: Pt, p: Pt) => {
  const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
  return ((p[0] - a[0]) * (c[0] - a[0]) + (p[1] - a[1]) * (c[1] - a[1])) / len;
};
/** A ground floor of shops of a character and the dark band of the storey over it */
function shopsWall(b: Batch, char: ShopCharacter, a: Pt, c: Pt, u0 = 0) {
  wall(b, ATLAS.store[char], a, c, SLAB, SLAB + GROUND.h, u0);
  wall(b, ATLAS.ribbon, a, c, SLAB + GROUND.h, SLAB + PODIUM.h, u0);
}

/**
 * What a podium's (or base's) side is, by the street it faces (streetlevel.ts): its lobby's front, its back
 * (service), or a side of shops of its street's character (glass round an atrium where it faces a luxe street; a
 * service wall where it faces no street); an arcaded side's ground floor stands back behind round columns
 */
function podium(b: Batch, t: Highrise, p: Part) {
  const G = SLAB + GROUND.h;
  const H = SLAB + PODIUM.h;
  // The street wall's base (Phase 7): its masonry from the podium's top to its own, a string course over the ground
  // floors and a cornice round its top (the roof and parapet are every part's)
  if (t.base) {
    const top = SLAB + p.y1;
    const line = outline(p);
    walls(b, ATLAS.masonry[t.base.skin], line, H, top - 0.35);
    walls(b, ATLAS.masonry[t.base.skin], shrink(line, -0.03), top - 0.35, top, 0.5);
    rim(b, shrink(line, -0.1), H - 0.06, 0.2, 0.14, CORNICE[t.base.skin]);
    rim(b, shrink(line, -0.16), top - 0.5, 0.32, 0.2, CORNICE[t.base.skin]);
  }
  const set = (f: Face) => f === t.front ? t.lobby === 'colonnade' || t.lobby === 'arcade' : (t.arcades ?? []).includes(f);
  for (const { f, a, c } of sides(p.rect)) {
    if (f === OPPOSITE[t.front] && !set(f)) {
      wall(b, ATLAS.service, a, c, SLAB, H, 0);
      continue;
    }
    const fr = FRONTAGES.find((q) => q.tower === t.id && q.side === f);
    const char = fr?.char ?? 'service';
    if (set(f)) {
      // A colonnade or an arcade: the ground floor set back behind its columns, the storey over it on the side's line
      const foot = sides(p.foot!).find((q) => q.f === f)!;
      if (f === t.front) wall(b, ATLAS.bronze, foot.a, foot.c, SLAB, G, 0);
      else wall(b, ATLAS.store[char === 'service' ? 'local' : char], foot.a, foot.c, SLAB, G, 0);
      wall(b, ATLAS.ribbon, a, c, G, H, 0);
      // The soffit over the walk, lit by downlights
      const [x0, z0, x1, z1] = [Math.min(a[0], c[0], foot.a[0], foot.c[0]), Math.min(a[1], c[1], foot.a[1], foot.c[1]), Math.max(a[0], c[0], foot.a[0], foot.c[0]), Math.max(a[1], c[1], foot.a[1], foot.c[1])];
      b.box(x0, G - 0.06, z0, x1 - x0, 0.06, z1 - z0, SOFFIT);
      b.detail(() => {
        const n = normalOf(a, c);
        const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
        const mid: Pt = [(a[0] + foot.a[0]) / 2, (a[1] + foot.a[1]) / 2];
        for (let d = 0.9; d < len - 0.5; d += 1.7) {
          const u: Pt = [(c[0] - a[0]) / len, (c[1] - a[1]) / len];
          const [x, z] = [mid[0] + u[0] * d - n[0] * 0.05, mid[1] + u[1] * d - n[1] * 0.05];
          b.box(x - 0.12, G - 0.075, z - 0.12, 0.24, 0.015, 0.24, DOWNLIGHT);
        }
      });
      continue;
    }
    if (f !== t.front) {
      if (char === 'service') wall(b, ATLAS.service, a, c, SLAB, H, 0);
      else if (char === 'luxe' && (t.lobby === 'atrium' || t.lobby === 'arcade' || t.lobby === 'grand')) wall(b, ATLAS.atrium, a, c, SLAB, H, 0);
      else shopsWall(b, char, a, c);
      continue;
    }
    if (t.lobby === 'atrium') {
      wall(b, ATLAS.atrium, a, c, SLAB, H, 0);
      continue;
    }
    const front = char === 'service' ? 'luxe' : char;
    if (t.lobby === 'retail') {
      shopsWall(b, front, a, c);
      continue;
    }
    // A grand lobby: its portal (the marble and the chandeliers through the glass, the podium's height) either side
    // of the door, the street's shops beyond it
    const d = offsetOn(a, c, t.door);
    const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const [p1, p2] = [along(a, c, d - PORTAL), along(a, c, d + PORTAL)];
    shopsWall(b, front, a, p1);
    wall(b, ATLAS.grand, p1, p2, SLAB, H, 0);
    shopsWall(b, front, p2, c, (d + PORTAL) / GROUND_W);
    void len;
  }
  // The columns along every set-back side: square stone ones with gold capitals for a colonnade, round ones otherwise
  for (const [x, z] of t.columns) {
    const w = GROUND.col;
    if (t.lobby === 'colonnade') {
      b.box(x - w / 2, SLAB, z - w / 2, w, GROUND.h - 0.06, w, STONE_COL);
      b.box(x - w / 2 - 0.05, SLAB, z - w / 2 - 0.05, w + 0.1, 0.18, w + 0.1, STONE_DARK);
      b.box(x - w / 2 - 0.06, G - 0.24, z - w / 2 - 0.06, w + 0.12, 0.16, w + 0.12, GOLD);
    } else b.add(new THREE.CylinderGeometry(w / 2, w / 2, GROUND.h - 0.06, 12, 1, true).translate(x, SLAB + (GROUND.h - 0.06) / 2, z), STONE_COL);
  }
}
/** Half a grand lobby's portal along its front */
const PORTAL = 2.3;

/** The shops' names: one atlas, a row each, the luxe, then the dining, then the local (fixed made-up copy) */
const CHARS: ShopCharacter[] = ['luxe', 'dining', 'local'];
const NAME_ROWS = CHARS.flatMap((ch) => SHOP_NAMES[ch].map((n) => [ch, n] as const));
const SHOP_SIGNS = (() => {
  const tex = canvasTex(256, 32 * NAME_ROWS.length, (c) => {
    NAME_ROWS.forEach(([ch, n], i) => {
      const y = i * 32;
      c.fillStyle = ch === 'luxe' ? '#14121f' : ch === 'dining' ? FASCIAS.dining[i % FASCIAS.dining.length] : FASCIAS.local[i % FASCIAS.local.length];
      c.fillRect(0, y, 256, 32);
      c.fillStyle = ch === 'luxe' ? '#e8c977' : ch === 'dining' ? ['#fff3d6', '#f3e2b0', '#ffc9e4'][i % 3] : i % FASCIAS.local.length === 0 || i % FASCIAS.local.length === 3 ? '#1c1a28' : '#ffffff';
      c.font = `${ch === 'luxe' ? 600 : 700} ${ch === 'luxe' ? 18 : 20}px ${FONT_DISPLAY}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      if (ch === 'luxe') (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '3px';
      c.fillText(n, 128, y + 17);
      (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px';
    });
  });
  return siteMat('uptown-shops', lit(new THREE.MeshBasicMaterial({ map: tex, color: '#ffffff' }), 0.9, 1.25));
})();
const rowOf = (ch: ShopCharacter, name: number) => CHARS.slice(0, CHARS.indexOf(ch)).reduce((a, k) => a + SHOP_NAMES[k].length, 0) + name;
const AWNINGS = [toon('#1c2a55'), toon('#5a1f2e'), toon('#2b4a3a'), toon('#3a364c'), toon('#8a6a3c')];
const STRIPE = toon('#f1ece2');
const BLADE = toon('#1b1830');
/** The dining street's neon blades: one material a colour, steady */
const BLADE_NEON = [neon('#ff4fd8', 0.2, 2.2), neon('#4fe3ff', 0.2, 2.2), neon('#ffd27a', 0.2, 2.2)];

/** One shop's name on its fascia and what hangs over its window, by its street's character (near) */
function shopfront(b: Batch, ch: ShopCharacter, name: number, at: Pt, n: Pt, k: number) {
  const [x, z] = at;
  const ry = Math.atan2(n[0], n[1]);
  // The name on the fascia
  const g = new THREE.PlaneGeometry(1.7, 0.28);
  const uv = g.attributes.uv;
  const row = rowOf(ch, name);
  for (let v = 0; v < uv.count; v++) uv.setY(v, 1 - (row + 1 - uv.getY(v)) / NAME_ROWS.length);
  b.add(g.rotateY(ry).translate(x + n[0] * 0.012, SLAB + GROUND.h - 0.2, z + n[1] * 0.012), SHOP_SIGNS);
  if (ch === 'luxe') {
    // A flat black canopy with a gold edge
    b.add(new THREE.BoxGeometry(1.9, 0.05, 0.5).rotateY(ry).translate(x + n[0] * 0.26, SLAB + GROUND.h - 0.42, z + n[1] * 0.26), BLADE);
    b.add(new THREE.BoxGeometry(1.92, 0.025, 0.03).rotateY(ry).translate(x + n[0] * 0.5, SLAB + GROUND.h - 0.42, z + n[1] * 0.5), GOLD);
    return;
  }
  // A sloping awning (striped over the restaurants), its colour by the shop
  const awn = AWNINGS[(name + k) % AWNINGS.length];
  b.add(new THREE.BoxGeometry(1.8, 0.035, 0.75).rotateX(0.32).rotateY(ry).translate(x + n[0] * 0.36, SLAB + GROUND.h - 0.48, z + n[1] * 0.36), awn);
  if (ch === 'dining') {
    for (const s of [-0.6, 0, 0.6]) b.add(new THREE.BoxGeometry(0.22, 0.04, 0.76).rotateX(0.32).rotateY(ry).translate(x + Math.cos(ry) * s + n[0] * 0.36, SLAB + GROUND.h - 0.475, z - Math.sin(ry) * s + n[1] * 0.36), STRIPE);
    // Every third a neon blade out from the wall over the awning
    if (k % 3 === 0) {
      const [bx, bz] = [x + Math.cos(ry) * 1.05 + n[0] * 0.32, z - Math.sin(ry) * 1.05 + n[1] * 0.32];
      b.add(new THREE.BoxGeometry(0.06, 0.8, 0.5).rotateY(ry + Math.PI / 2).rotateY(-Math.PI / 2).translate(bx, SLAB + 2.75, bz), BLADE);
      b.add(new THREE.BoxGeometry(0.075, 0.7, 0.04).rotateY(ry).translate(bx + n[0] * 0.24, SLAB + 2.75, bz + n[1] * 0.24), BLADE_NEON[(name + k) % BLADE_NEON.length]);
      b.add(new THREE.BoxGeometry(0.075, 0.04, 0.42).rotateY(ry).translate(bx, SLAB + 3.12, bz), BLADE_NEON[(name + k) % BLADE_NEON.length]);
    }
  }
}

/** The way in: by its lobby's design, and what stands round it */
function entrance(b: Batch, t: Highrise, low: boolean) {
  const [dx, dz] = t.door;
  const across = t.front === 'n' || t.front === 's';
  const out = t.front === 'n' || t.front === 'w' ? -1 : 1;
  const pod = t.parts[0];
  const face = t.front === 'n' ? pod.rect[1] : t.front === 's' ? pod.rect[3] : t.front === 'w' ? pod.rect[0] : pod.rect[2];
  // (a point `o` out from the front's line, `a` along it from the door)
  const at = (o: number, a = 0): Pt => (across ? [dx + a, face + out * o] : [face + out * o, dz + a]);
  const boxAt = (o0: number, o1: number, a0: number, a1: number, y0: number, y1: number, mat: THREE.Material) => {
    const [p, q] = [at(Math.min(o0, o1), Math.min(a0, a1)), at(Math.max(o0, o1), Math.max(a0, a1))];
    b.box(Math.min(p[0], q[0]), y0, Math.min(p[1], q[1]), Math.abs(q[0] - p[0]) || 0.01, y1 - y0, Math.abs(q[1] - p[1]) || 0.01, mat);
  };
  const revolving = (o: number, a = 0) => {
    const [rx, rz] = at(o, a);
    b.add(new THREE.CylinderGeometry(0.62, 0.62, 2.1, 12, 1, true).translate(rx, SLAB + 1.05, rz), DOOR_GLASS);
    b.add(new THREE.CylinderGeometry(0.68, 0.68, 0.12, 12).translate(rx, SLAB + 2.16, rz), GOLD);
  };
  b.detail(() => {
    if (t.lobby === 'atrium') {
      // A glass vestibule out from the atrium under a thin glass canopy on steel
      boxAt(0, 0.7, -1.4, 1.4, SLAB, SLAB + 2.4, VESTIBULE);
      boxAt(0, 0.72, -1.42, 1.42, SLAB + 2.4, SLAB + 2.5, STEEL);
      boxAt(0, 2.2, -2.6, 2.6, SLAB + 2.95, SLAB + 3.0, CANOPY_GLASS);
      boxAt(2.12, 2.2, -2.6, 2.6, SLAB + 2.9, SLAB + 2.95, TRIM[t.skin]);
    } else if (t.lobby === 'retail') {
      // A narrow canopy over the lobby's door between the shops
      boxAt(0, 1.5, -1.4, 1.4, SLAB + 2.38, SLAB + 2.5, CANOPY);
      boxAt(1.44, 1.5, -1.4, 1.4, SLAB + 2.35, SLAB + 2.39, TRIM[t.skin]);
    } else if (t.lobby === 'grand') {
      // The portal: stone pilasters either side, an entablature over them with a gold band, a bronze canopy
      const stone = t.base?.skin === 'granite' ? STONE_DARK : STONE_COL;
      for (const s of [-1, 1]) {
        boxAt(0, 0.22, s * PORTAL - 0.28, s * PORTAL + 0.28, SLAB, SLAB + PODIUM.h + 0.1, stone);
        boxAt(0, 0.28, s * PORTAL - 0.34, s * PORTAL + 0.34, SLAB, SLAB + 0.3, STONE_DARK);
      }
      boxAt(0, 0.3, -PORTAL - 0.4, PORTAL + 0.4, SLAB + PODIUM.h + 0.1, SLAB + PODIUM.h + 0.55, stone);
      boxAt(0.3, 0.32, -PORTAL - 0.4, PORTAL + 0.4, SLAB + PODIUM.h + 0.2, SLAB + PODIUM.h + 0.3, GOLD);
      boxAt(0, 1.3, -1.9, 1.9, SLAB + 2.55, SLAB + 2.67, CANOPY);
      boxAt(1.26, 1.3, -1.9, 1.9, SLAB + 2.52, SLAB + 2.56, TRIM[t.skin]);
    } else if (t.lobby === 'pavilion') {
      // The spire's glass pavilion out from its foot, a flat roof over it lit along its edge
      const line: Pt[] = [at(0, -2.6), at(2.4, -2.6), at(2.4, 2.6), at(0, 2.6)];
      const ccw = line.slice().reverse();
      // (wound as the blocks are: the inside on the right going round, a negative area)
      const area = line.reduce((s, p, i) => s + p[0] * line[(i + 1) % 4][1] - line[(i + 1) % 4][0] * p[1], 0);
      walls(b, ATLAS.atrium, area < 0 ? line : ccw, SLAB, SLAB + 2.8);
      boxAt(-0.1, 2.6, -2.8, 2.8, SLAB + 2.8, SLAB + 2.95, STEEL);
      boxAt(2.54, 2.6, -2.8, 2.8, SLAB + 2.75, SLAB + 2.8, TRIM[t.skin]);
    }
  }, 'all');
  b.detail(() => {
    // The revolving door: in the vestibule's front, the pavilion's or the shops' door; a grand lobby's two (a
    // colonnade's doors are its bronze ones)
    if (t.lobby === 'grand') for (const s of [-1, 1]) revolving(0.62, s * 0.95);
    else if (t.lobby !== 'colonnade' && t.lobby !== 'arcade') revolving(t.lobby === 'atrium' ? 0.7 : t.lobby === 'pavilion' ? 2.4 : 0.62);
    // Bronze lanterns either side of a colonnade's doors, on the wall behind the columns (on a grand portal's pilasters)
    else for (const s of [-1, 1]) boxAt(-GROUND.recess + 0.01, -GROUND.recess + 0.2, s * 1.2 - 0.1, s * 1.2 + 0.1, SLAB + 1.6, SLAB + 1.95, LANTERN);
    if (t.lobby === 'grand') for (const s of [-1, 1]) boxAt(0.22, 0.42, s * PORTAL - 0.1, s * PORTAL + 0.1, SLAB + 1.7, SLAB + 2.1, LANTERN);
    if (low) return;
    // Planters either side of the way in, clipped shrubs in them (a grand lobby has its sculpture: streetlevel.ts)
    const half = t.lobby === 'pavilion' ? 3.4 : 2.2;
    if (t.lobby !== 'grand')
      for (const s of [-1, 1]) {
        const o = t.lobby === 'pavilion' ? 1.2 : 0.9;
        boxAt(o - 0.35, o + 0.35, s * half - 0.45, s * half + 0.45, SLAB, SLAB + 0.5, PLANTER);
        const [px, pz] = at(o, s * half);
        b.add(new THREE.IcosahedronGeometry(0.42, 0).scale(1, 0.8, 1).translate(px, SLAB + 0.78, pz), SHRUB);
      }
    // Flags out front of an atrium tower
    if (t.lobby === 'atrium')
      for (const k of [-1, 0, 1]) {
        const [fx, fz] = at(2.6, 3.6 + k * 0.7);
        b.add(new THREE.CylinderGeometry(0.03, 0.04, 4.2, 6, 1, true).translate(fx, SLAB + 2.1, fz), FLAGPOLE);
        const flag = new THREE.BoxGeometry(0.9, 0.55, 0.02).translate(0.47, 0, 0);
        b.add(flag.rotateY(across ? 0 : Math.PI / 2).translate(fx, SLAB + 3.75, fz), FLAGS[(k + 1 + t.id.length) % FLAGS.length]);
      }
    // The shops along its sides: their names and what hangs over their windows (streetlevel.ts's units)
    for (const fr of FRONTAGES.filter((q) => q.tower === t.id && q.char !== 'service')) {
      const foot = (t.arcades ?? []).includes(fr.side) && t.parts[0].foot;
      fr.units.forEach((un, k) => {
        // (under an arcade the names go on the ground floor set back behind the columns, no awnings)
        if (foot) {
          const [x, z] = [un.at[0] - fr.n[0] * GROUND.recess, un.at[1] - fr.n[1] * GROUND.recess];
          const g = new THREE.PlaneGeometry(1.7, 0.28);
          const uv = g.attributes.uv;
          const row = rowOf(fr.char as ShopCharacter, un.name);
          for (let v = 0; v < uv.count; v++) uv.setY(v, 1 - (row + 1 - uv.getY(v)) / NAME_ROWS.length);
          b.add(g.rotateY(Math.atan2(fr.n[0], fr.n[1])).translate(x + fr.n[0] * 0.012, SLAB + GROUND.h - 0.32, z + fr.n[1] * 0.012), SHOP_SIGNS);
        } else shopfront(b, fr.char as ShopCharacter, un.name, un.at, fr.n, k);
      });
    }
    // The flatiron's shops all round its foot
    if (t.design === 'flatiron') {
      const line = t.parts[0].poly!;
      line.forEach((a, i) => {
        const c = line[(i + 1) % line.length];
        const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
        if (len <= 3) return;
        const n = normalOf(a, c);
        for (let k = 0; (k + 1) * UNIT <= len + 0.01; k++) {
          const p = along(a, c, k * UNIT + UNIT / 2);
          if (Math.hypot(p[0] - t.door[0], p[1] - t.door[1]) < 1.9) continue;
          shopfront(b, 'luxe', nameAlong(`${t.id}:${i}`, k, SHOP_NAMES.luxe.length), p, n, k);
        }
      });
    }
  });
}

/* ---------- Sector 7 Tower's sky deck ---------- */

const DECKING = toon('#9a8f7c');
/** The sky deck's planks' width and the joint between them (R1) */
const PLANK = 0.3;
const PLANK_JOINT = toon('#6f6656');
const RAIL_GLASS = toon('#a9dcef');
const VIEWER = toon('#3a3f5c');
const LIFT_DOOR = toon('#c8cce0');
/** A thin bar from a to c (x, y, z), w thick */
function strut(b: Batch, a: THREE.Vector3, c: THREE.Vector3, w: number, mat: THREE.Material) {
  const len = a.distanceTo(c);
  const g = new THREE.BoxGeometry(w, len, w);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), c.clone().sub(a).normalize());
  g.applyQuaternion(q).translate((a.x + c.x) / 2, (a.y + c.y) / 2, (a.z + c.z) / 2);
  b.add(g, mat);
}
/**
 * The deck on the spire's top tier (`line`, its octagon): decking inside the parapet, a glass rail over the parapet
 * with a steel top rail, the glazed lift house in the middle (the lobby's lit interior from the atlas, its doors on
 * the west), the crown's steel ribs from the rail's corners leaning in to a lit ring round the mast, and near, the
 * rail's posts and the four viewers
 */
function skyDeck(b: Batch, line: Pt[], low: boolean) {
  const F = SLAB + DECK.y;
  flat(b, shrink(line, 0.16), F, DECKING);
  // (the glass from the parapet's cap up, its steel top rail)
  rim(b, shrink(line, 0.08), SLAB + SPIRE.roof + 0.29, 0.04, F + DECK.rail - (SLAB + SPIRE.roof + 0.29), RAIL_GLASS);
  rim(b, shrink(line, 0.08), F + DECK.rail, 0.07, 0.05, STEEL);
  // The lift house
  const [cx0, cz0, cx1, cz1] = CORE_RECT;
  const core: Pt[] = [
    [cx0, cz0],
    [cx0, cz1],
    [cx1, cz1],
    [cx1, cz0],
  ];
  walls(b, ATLAS.atrium, core, F, F + CORE.h);
  flat(b, shrink(core, 0.006), F + CORE.h, ROOF);
  rim(b, shrink(core, -0.02), F + CORE.h - 0.02, 0.1, 0.1, STEEL);
  // (the improvement loop's R1 sweep, Uptown: the deck laid in planks, a joint between each, near only; a dark skirting
  // where the floor meets the lift house, 5 mm off its walls)
  b.detail(() => {
    const [x0, z0, x1, z1] = DECK.rect;
    const [a0, a1] = [x0 + 0.18, x1 - 0.18];
    for (let z = z0 + 0.16 + PLANK; z < z1 - 0.16 - 0.05; z += PLANK) b.box(a0, F, z - 0.012, a1 - a0, 0.004, 0.024, PLANK_JOINT);
  });
  rim(b, shrink(core, -0.005), F, 0.04, 0.09, DARK);
  // (its doors: brushed steel leaves a hand's breadth proud of the glass, a lit strip over them)
  b.box(cx0 - 0.03, F, DECK.z - 0.5, 0.03, 2.05, 1.0, LIFT_DOOR);
  b.box(cx0 - 0.05, F + 2.12, DECK.z - 0.55, 0.05, 0.06, 1.1, TRIM.silver);
  // The crown: a rib from each of the rail's corners to a lit ring round the mast
  const top = new THREE.Vector3(DECK.x, F + RIBS.top, DECK.z);
  for (const [x, z] of shrink(line, 0.08)) {
    const a = new THREE.Vector3(x, F + DECK.rail + 0.05, z);
    const d = new THREE.Vector3(top.x - x, 0, top.z - z).normalize().multiplyScalar(RIBS.r);
    strut(b, a, top.clone().sub(d), 0.09, STEEL);
  }
  b.add(new THREE.TorusGeometry(RIBS.r + 0.04, 0.05, 4, 16).rotateX(Math.PI / 2).translate(top.x, top.y, top.z), TRIM.silver);
  b.detail(() => {
    // The rail's posts at the corners
    for (const [x, z] of shrink(line, 0.08)) b.box(x - 0.04, F, z - 0.04, 0.08, DECK.rail + 0.04, 0.08, STEEL);
    // The viewers: a post, a yoke and the binocular head looking out (walk.ts's yaw: it looks along -sin, -cos)
    for (const [x, z, yaw] of VIEWERS) {
      b.add(new THREE.CylinderGeometry(0.05, 0.09, 0.84, low ? 5 : 8, 1, true).translate(x, F + 0.42, z), VIEWER);
      const head = new THREE.BoxGeometry(0.22, 0.2, 0.36).rotateX(-0.18).rotateY(yaw).translate(x - Math.sin(yaw) * 0.05, F + 0.96, z - Math.cos(yaw) * 0.05);
      b.add(head, VIEWER);
      for (const s of [-1, 1]) {
        const [ex, ez] = [x - Math.sin(yaw) * 0.22 + Math.cos(yaw) * 0.06 * s, z - Math.cos(yaw) * 0.22 - Math.sin(yaw) * 0.06 * s];
        b.add(new THREE.CylinderGeometry(0.045, 0.045, 0.08, 8).rotateX(Math.PI / 2).rotateY(yaw).translate(ex, F + 0.98, ez), STEEL);
      }
    }
  });
}

/* ---------- Each tower its own facade ---------- */

/** Fins, ledges or piers on a tower's glass: which, by its name (the deco's stone and the flatiron keep their own) */
function facade(b: Batch, t: Highrise, low: boolean) {
  const kind = (t.id.charCodeAt(1) * 7 + t.id.charCodeAt(2) * 3) % 3;
  for (const p of t.parts) {
    if (p.skin === 'podium' || p.skin === 'stone' || p.y1 - p.y0 < 6) continue;
    const line = outline(p, low ? 14 : SIDES);
    if (p.shape === 'drum' || p.shape === 'oct') {
      // Ledges round it every four floors
      if (kind === 2) continue;
      for (let y = p.y0 + 4; y < p.y1 - 1; y += 4) rim(b, shrink(line, -0.05), SLAB + y - 0.06, 0.12, 0.06, LEDGE);
      continue;
    }
    if (kind === 0) {
      // Vertical fins down every face, a bay and a half apart
      line.forEach((a, i) => {
        const c = line[(i + 1) % line.length];
        const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
        const n = normalOf(a, c);
        const k = Math.max(1, Math.round(len / 1.5));
        for (let j = 1; j < k; j++) {
          const f = j / k;
          const [x, z] = [a[0] + (c[0] - a[0]) * f + n[0] * 0.13, a[1] + (c[1] - a[1]) * f + n[1] * 0.13];
          b.add(new THREE.BoxGeometry(0.06, p.y1 - p.y0 - 0.4, 0.24).rotateY(Math.atan2(n[0], n[1])).translate(x, SLAB + (p.y0 + p.y1) / 2 - 0.1, z), FIN);
        }
      });
    } else if (kind === 1) {
      // Ledges every four floors
      for (let y = p.y0 + 4; y < p.y1 - 1; y += 4) rim(b, shrink(line, -0.05), SLAB + y - 0.06, 0.12, 0.06, LEDGE);
    } else {
      // Piers up the corners, a band at the top
      for (const [x, z] of line) b.box(x - 0.22, SLAB + p.y0, z - 0.22, 0.44, p.y1 - p.y0 - 0.1, 0.44, PIER);
    }
  }
}
/** A helipad on a slab's plant room: a marked square, its lit edge */
/**
 * The helipad (highrise.ts `ROOF_PAD`, the executive helicopter's): a steel deck on legs from the shaft's roof, over
 * its plant room, the H and the ring in yellow, green lights round its edge and the warning lights at its corners
 */
function helipad(b: Batch, shaft: Part) {
  const { x: cx, z: cz, half: s, y } = ROOF_PAD;
  const R = SLAB + shaft.y1;
  b.box(cx - s, y - 0.12, cz - s, s * 2, 0.12, s * 2, PAD);
  for (const [lx, lz] of [[-1, -1], [-1, 1], [1, -1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]] as Pt[]) b.box(cx + lx * (s - 0.3) - 0.07, R, cz + lz * (s - 0.3) - 0.07, 0.14, y - 0.12 - R, 0.14, STEEL);
  b.add(new THREE.RingGeometry(s * 0.62, s * 0.72, 24).rotateX(-Math.PI / 2).translate(cx, y + 0.006, cz), PAD_MARK);
  for (const [w, d, ox] of [[0.16, s * 0.7, -s * 0.22], [0.16, s * 0.7, s * 0.22], [s * 0.44, 0.16, 0]] as [number, number, number][]) b.box(cx + ox - w / 2, y, cz - d / 2, w, 0.007, d, PAD_MARK);
  rim(b, [[cx - s, cz - s], [cx - s, cz + s], [cx + s, cz + s], [cx + s, cz - s]], y - 0.04, 0.06, 0.06, PAD_LIGHT);
  for (const [lx, lz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as Pt[]) b.add(new THREE.OctahedronGeometry(0.13, 0).translate(cx + lx * (s - 0.05), y + 0.16, cz + lz * (s - 0.05)), WARNING);
}

/** Each tower a site (its lot) */
/** The share of the offices' lights on now (skyline.ts), the hour's; and the warning lights' flash */
const OFFICE_U = { value: officeShare(new Date().getHours() + new Date().getMinutes() / 60) };
export function registerHighrises(low: boolean, tick?: (f: Tick) => void) {
  tick?.((env) => {
    OFFICE_U.value = officeShare(env.hour);
    WARNING.color.copy(RED).multiplyScalar((0.3 + 2.1 * env.night) * (beaconOn(env.t) ? 1 : 0.06));
  });
  for (const t of HIGHRISES) {
    const [x0, z0, x1, z1]: Rect = t.lot;
    site(`uptown tower ${t.id}`, [x0 - 1, z0 - 1, x1 + 1, z1 + 1], (into) => {
      const b = new Batch();
      tower(b, t, low);
      b.build(into, { cast: true, receive: true });
    });
  }
}
