/*
 * The street art outside Degen's gates (docs/gates-plan.md): one canvas of painted walls, drawn once (baked into the
 * build with the rest, kit.ts `canvasTex()`), each wall a part of it (`ART`). Every word is the city's own made-up copy.
 */
import * as THREE from 'three';
import { FONT_DISPLAY, canvasTex, lit, siteMat } from './kit';
import { rng } from './recipes';

type C = CanvasRenderingContext2D;
type R = [number, number, number, number];
const W = 1024;
const H = 1024;
/** Where each wall's picture is on the canvas: x, y, w, h */
export const ART: Record<'north' | 'south' | 'gable' | 'shop' | 'wash' | 'free' | 'coffee' | 'cup', R> = {
  north: [0, 0, 1024, 164],
  south: [0, 164, 1024, 164],
  gable: [0, 328, 420, 322],
  shop: [420, 328, 604, 200],
  wash: [420, 528, 604, 210],
  free: [0, 740, 1024, 222],
  coffee: [0, 964, 300, 60],
  cup: [300, 964, 60, 60],
};
const INK = '#0b0914';
const HOT = ['#ff3fa4', '#00d9ff', '#ffd23f', '#8a4dff', '#39e08a', '#ff7a2f'];

/** A ragged-edged cloud of paint */
function blob(c: C, x: number, y: number, r: number, fill: string, r0: () => number) {
  c.fillStyle = fill;
  c.beginPath();
  for (let i = 0; i <= 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    const k = r * (0.82 + r0() * 0.34);
    c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * k, y + Math.sin(a) * k);
  }
  c.fill();
}
function spray(c: C, x: number, y: number, r: number, n: number, fill: string, r0: () => number) {
  c.fillStyle = fill;
  for (let i = 0; i < n; i++) {
    const [a, d] = [r0() * Math.PI * 2, Math.sqrt(r0()) * r];
    c.beginPath();
    c.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 0.8 + r0() * 2.2, 0, Math.PI * 2);
    c.fill();
  }
}
function star(c: C, x: number, y: number, r: number, fill: string) {
  c.fillStyle = fill;
  c.beginPath();
  for (let i = 0; i < 8; i++) c.lineTo(x + Math.cos((i / 8) * Math.PI * 2) * (i % 2 ? r * 0.24 : r), y + Math.sin((i / 8) * Math.PI * 2) * (i % 2 ? r * 0.24 : r));
  c.closePath();
  c.fill();
}
function bubble(c: C, x: number, y: number, r: number, line = '#ffffff') {
  c.strokeStyle = line;
  c.lineWidth = Math.max(2, r * 0.13);
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.stroke();
  c.beginPath();
  c.arc(x, y, r * 0.62, Math.PI * 1.1, Math.PI * 1.45);
  c.stroke();
}
/** A painted ground: a wash of colour, clouds of paint and slanting bands */
function ground(c: C, [x, y, w, h]: R, a: string, b: string, seed: number, clouds: string[]) {
  const r0 = rng(seed);
  const g = c.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  c.fillStyle = g;
  c.fillRect(x, y, w, h);
  for (let i = 0; i < Math.round((w / h) * 3.2); i++) blob(c, x + r0() * w, y + r0() * h, h * (0.16 + r0() * 0.24), clouds[i % clouds.length], r0);
  c.globalAlpha = 0.5;
  for (let i = 0; i < 7; i++) {
    const s = x + r0() * w;
    c.fillStyle = HOT[(i + seed) % HOT.length];
    c.beginPath();
    c.moveTo(s, y + h);
    c.lineTo(s + h * 0.7, y);
    c.lineTo(s + h * 0.7 + 10 + r0() * 16, y);
    c.lineTo(s + 10 + r0() * 16, y + h);
    c.fill();
  }
  c.globalAlpha = 1;
}
/** A word in fat overlapping letters: a dropped shadow, an ink line, a white line, two-tone fills, shines and drips */
function piece(c: C, text: string, cx: number, cy: number, size: number, width: number, fills: [string, string], shade: string, seed: number) {
  const r0 = rng(seed);
  c.save();
  c.font = `900 ${size}px ${FONT_DISPLAY}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  const chars = [...text];
  const adv = chars.map((ch) => (ch === ' ' ? size * 0.34 : c.measureText(ch).width * 0.93));
  const k = Math.min(1.5, width / adv.reduce((p, q) => p + q, 0));
  let x = cx - (adv.reduce((p, q) => p + q, 0) * k) / 2;
  const at = chars.map((ch, i) => {
    const p = { ch, x: x + (adv[i] * k) / 2, y: cy + (i % 2 ? 1 : -1) * size * 0.045, turn: (r0() - 0.5) * 0.2, s: 1 + (r0() - 0.5) * 0.16 };
    x += adv[i] * k;
    return p;
  });
  const each = (draw: (ch: string) => void, dx = 0, dy = 0) => {
    for (const p of at) {
      c.save();
      c.translate(p.x + dx, p.y + dy);
      c.rotate(p.turn);
      c.scale(k * p.s, p.s);
      draw(p.ch);
      c.restore();
    }
  };
  c.strokeStyle = c.fillStyle = shade;
  c.lineWidth = size * 0.26;
  each((ch) => c.strokeText(ch, 0, 0), size * 0.07, size * 0.09);
  c.strokeStyle = '#ffffff';
  c.lineWidth = size * 0.26;
  each((ch) => c.strokeText(ch, 0, 0));
  c.strokeStyle = INK;
  c.lineWidth = size * 0.17;
  each((ch) => c.strokeText(ch, 0, 0));
  const g = c.createLinearGradient(0, -size * 0.4, 0, size * 0.4);
  g.addColorStop(0, fills[0]);
  g.addColorStop(0.52, fills[0]);
  g.addColorStop(0.56, fills[1]);
  g.addColorStop(1, fills[1]);
  c.fillStyle = g;
  each((ch) => c.fillText(ch, 0, 0));
  // (a shine at each letter's top left, and paint run down from under it)
  for (const p of at) {
    if (p.ch === ' ') continue;
    star(c, p.x - size * 0.16 * k, p.y - size * 0.26, size * 0.09, '#ffffff');
    const [dx, l] = [(r0() - 0.5) * size * 0.4, size * (0.08 + r0() * 0.2)];
    c.fillStyle = INK;
    c.fillRect(p.x + dx, p.y + size * 0.38, size * 0.045, l);
    c.beginPath();
    c.arc(p.x + dx + size * 0.022, p.y + size * 0.38 + l, size * 0.034, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}
/** Degen, four storeys tall as far as the street's concerned: the red cap, the balaclava, the shades with the city in them */
function portrait(c: C, [x, y, w, h]: R) {
  const r0 = rng(41);
  ground(c, [x, y, w, h], '#1b0f3a', '#5a1a78', 7, ['#2a1660', '#7a1f8e', '#23104c']);
  const [cx, cy] = [x + w * 0.5, y + h * 0.6];
  // (rays behind his head, a ring of light round it)
  for (let i = 0; i < 18; i++) {
    c.fillStyle = HOT[i % 3];
    c.beginPath();
    c.moveTo(cx, cy - 20);
    const a = (i / 18) * Math.PI * 2;
    c.lineTo(cx + Math.cos(a) * 340, cy - 20 + Math.sin(a) * 340);
    c.lineTo(cx + Math.cos(a + 0.15) * 340, cy - 20 + Math.sin(a + 0.15) * 340);
    c.fill();
  }
  c.fillStyle = '#2a1257';
  c.beginPath();
  c.arc(cx, cy - 24, 128, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#ffd23f';
  c.lineWidth = 9;
  c.stroke();
  const shape = (fill: string, path: () => void, line = 7) => {
    c.beginPath();
    path();
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = line;
    c.lineJoin = 'round';
    c.stroke();
  };
  // His shoulders (the dark suit, the shirt and the gold chain), the balaclava
  shape('#2c2a38', () => (c.moveTo(cx - 170, y + h + 8), c.quadraticCurveTo(cx - 150, cy + 66, cx - 52, cy + 56), c.lineTo(cx + 52, cy + 56), c.quadraticCurveTo(cx + 150, cy + 66, cx + 170, y + h + 8)));
  shape('#f3f2f7', () => (c.moveTo(cx - 36, cy + 58), c.lineTo(cx, y + h + 6), c.lineTo(cx + 36, cy + 58)), 5);
  shape('#23212e', () => (c.moveTo(cx - 74, cy - 40), c.quadraticCurveTo(cx - 82, cy + 40, cx - 44, cy + 72), c.quadraticCurveTo(cx, cy + 88, cx + 44, cy + 72), c.quadraticCurveTo(cx + 82, cy + 40, cx + 74, cy - 40)));
  c.strokeStyle = '#ffd23f';
  c.lineWidth = 9;
  c.setLineDash([11, 5]);
  c.beginPath();
  c.arc(cx, cy + 46, 62, 0.35, Math.PI - 0.35);
  c.stroke();
  c.setLineDash([]);
  // (folds in the knit)
  c.strokeStyle = '#4a4760';
  c.lineWidth = 4;
  for (const dy of [34, 48, 62]) {
    c.beginPath();
    c.arc(cx, cy + dy - 40, 52, 0.5, Math.PI - 0.5);
    c.stroke();
  }
  // The shades: the skyline in them
  for (const s of [-1, 1]) {
    shape('#0f1c3f', () => (c.moveTo(cx + s * 6, cy - 20), c.lineTo(cx + s * 74, cy - 26), c.quadraticCurveTo(cx + s * 72, cy + 18, cx + s * 40, cy + 20), c.quadraticCurveTo(cx + s * 12, cy + 18, cx + s * 6, cy - 20)));
    for (let i = 0; i < 5; i++) {
      const bh = 10 + r0() * 20;
      c.fillStyle = [HOT[0], HOT[1]][i % 2];
      c.fillRect(cx + s * 38 - 26 + i * 11, cy + 8 - bh, 8, bh);
    }
  }
  c.fillStyle = INK;
  c.fillRect(cx - 12, cy - 22, 24, 9);
  // The red cap, its peak to one side
  shape('#e2322f', () => (c.moveTo(cx - 82, cy - 34), c.quadraticCurveTo(cx - 86, cy - 118, cx, cy - 122), c.quadraticCurveTo(cx + 86, cy - 118, cx + 82, cy - 34), c.quadraticCurveTo(cx, cy - 58, cx - 82, cy - 34)));
  shape('#b3201f', () => (c.moveTo(cx - 86, cy - 40), c.quadraticCurveTo(cx, cy - 66, cx + 84, cy - 40), c.quadraticCurveTo(cx + 128, cy - 34, cx + 122, cy - 22), c.quadraticCurveTo(cx + 10, cy - 46, cx - 86, cy - 28)));
  c.strokeStyle = '#ff7a6a';
  c.lineWidth = 5;
  c.beginPath();
  c.arc(cx - 6, cy - 44, 64, Math.PI * 1.12, Math.PI * 1.42);
  c.stroke();
  for (let i = 0; i < 9; i++) star(c, x + 20 + r0() * (w - 40), y + 16 + r0() * h * 0.42, 6 + r0() * 9, i % 2 ? '#ffffff' : '#00d9ff');
  spray(c, x + 60, y + h - 30, 60, 70, HOT[0], r0);
  spray(c, x + w - 60, y + h - 34, 60, 70, HOT[1], r0);
}

const TEX = canvasTex(W, H, (c) => {
  const clip = (r: R, draw: () => void) => {
    c.save();
    c.beginPath();
    c.rect(...r);
    c.clip();
    draw();
    c.restore();
  };
  // The compound's north run: the skyline at night, the city's towers and the name of where he's from
  clip(ART.north, () => {
    const r0 = rng(3);
    ground(c, ART.north, '#2a0f5e', '#0d3a78', 11, ['#3b1a86', '#14539a', '#5a1a8e']);
    for (let i = 0; i < 58; i++) {
      const [bw, bh] = [14 + r0() * 20, 34 + r0() * 88];
      c.fillStyle = i % 3 ? '#130b2c' : '#1d1240';
      c.fillRect(i * 18, 164 - bh, bw, bh);
      c.fillStyle = HOT[i % 3];
      for (let k = 0; k < 4; k++) c.fillRect(i * 18 + 3 + r0() * (bw - 8), 164 - bh + 6 + r0() * (bh - 12), 3, 4);
    }
    c.fillStyle = '#ffd23f';
    c.beginPath();
    c.arc(118, 60, 42, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#ff9a3f';
    for (const y of [58, 70, 82, 92]) c.fillRect(76, y, 84, 4);
    piece(c, 'TRENCHES', 540, 84, 104, 740, ['#ff5fb0', '#ff2f8e'], '#00d9ff', 5);
  });
  // The south run: paint thrown the length of it, and the city's name
  clip(ART.south, () => {
    ground(c, ART.south, '#ff7a2f', '#ff3fa4', 23, ['#ffb03f', '#ff5f6a', '#ffd23f', '#e02f9a']);
    piece(c, 'SECTOR 7', 512, 248, 106, 720, ['#00e5ff', '#0f7dff'], '#3a0f7a', 9);
    const r0 = rng(14);
    for (const [x, col] of [[62, '#8a4dff'], [950, '#39e08a']] as const) {
      spray(c, x, 246, 78, 130, col, r0);
      star(c, x, 246, 44, '#ffffff');
      star(c, x, 246, 28, col);
    }
  });
  clip(ART.gable, () => portrait(c, ART.gable));
  // The shops' end wall: good morning
  clip(ART.shop, () => {
    ground(c, ART.shop, '#0fb8a8', '#1f6bff', 31, ['#39e08a', '#12c9d9', '#3f8cff']);
    const r0 = rng(8);
    c.fillStyle = '#ffd23f';
    c.beginPath();
    c.arc(722, 528, 120, Math.PI, 0);
    c.fill();
    for (let i = 0; i < 9; i++) {
      c.save();
      c.translate(722, 528);
      c.rotate(-Math.PI + (i / 8) * Math.PI);
      c.fillRect(134, -7, 60 + (i % 2) * 26, 14);
      c.restore();
    }
    piece(c, 'GM', 722, 428, 150, 330, ['#ffffff', '#ff9ad0'], '#3a0f7a', 17);
    for (let i = 0; i < 8; i++) star(c, 440 + r0() * 560, 344 + r0() * 80, 8 + r0() * 10, '#ffffff');
  });
  // The wash's back wall: bubbles
  clip(ART.wash, () => {
    ground(c, ART.wash, '#0a5bd9', '#00c8f0', 47, ['#1f7dff', '#12d3ff', '#0a48b8']);
    const r0 = rng(21);
    for (let i = 0; i < 40; i++) bubble(c, 430 + r0() * 584, 536 + r0() * 196, 6 + r0() * 24, i % 5 ? '#ffffff' : '#ffd6f0');
    piece(c, 'SPARKLE', 722, 632, 118, 520, ['#fff36a', '#ffb21f'], '#c2167e', 13);
  });
  // The free wall: whoever's, layer over layer
  clip(ART.free, () => {
    ground(c, ART.free, '#e9e6ef', '#cfd6e6', 59, ['#39e08a', '#ff5fb0', '#ffd23f', '#6ad5ff', '#b48aff']);
    const r0 = rng(77);
    for (let i = 0; i < 16; i++) spray(c, r0() * 1024, 740 + r0() * 222, 46, 60, HOT[i % HOT.length], r0);
    piece(c, 'TRENCH LIFE', 470, 852, 112, 800, ['#39e08a', '#0fa35c'], '#ff3fa4', 27);
    // (a grinning ghost at its end, half finished: the painter's still on it)
    const [gx, gy] = [952, 862];
    c.fillStyle = '#ffffff';
    c.strokeStyle = INK;
    c.lineWidth = 7;
    c.beginPath();
    c.moveTo(gx - 48, gy + 70);
    c.lineTo(gx - 48, gy - 24);
    c.quadraticCurveTo(gx, gy - 104, gx + 48, gy - 24);
    c.lineTo(gx + 48, gy + 70);
    for (let i = 0; i < 4; i++) c.quadraticCurveTo(gx + 36 - i * 24, gy + (i % 2 ? 76 : 44), gx + 24 - i * 24, gy + 70);
    c.fill();
    c.stroke();
    c.fillStyle = INK;
    for (const s of [-1, 1]) {
      c.beginPath();
      c.ellipse(gx + s * 18, gy - 16, 9, 14, 0, 0, Math.PI * 2);
      c.fill();
    }
    c.beginPath();
    c.arc(gx, gy + 8, 20, 0.1, Math.PI - 0.1);
    c.stroke();
  });
  clip(ART.coffee, () => {
    c.fillStyle = '#1b1230';
    c.fillRect(...ART.coffee);
    piece(c, 'COFFEE', 150, 994, 44, 230, ['#ffd23f', '#ff8a3f'], '#ff3fa4', 4);
  });
  clip(ART.cup, () => {
    c.fillStyle = '#1b1230';
    c.fillRect(...ART.cup);
    c.fillStyle = '#ffffff';
    c.fillRect(316, 990, 22, 20);
    c.strokeStyle = '#ffffff';
    c.lineWidth = 4;
    c.beginPath();
    c.arc(340, 999, 6, -Math.PI / 2, Math.PI / 2);
    c.stroke();
    c.strokeStyle = '#ff5fb0';
    c.lineWidth = 3;
    for (const x of [321, 328, 335]) {
      c.beginPath();
      c.moveTo(x, 986);
      c.quadraticCurveTo(x + 5, 981, x, 976);
      c.stroke();
    }
  });
});
/** Lit a little at night, as if by the lights strung over it (under the bloom's threshold) */
export const ART_MAT = siteMat('gates-art', lit(new THREE.MeshBasicMaterial({ map: TEX, toneMapped: true }), 0.92, 0.66));

/** Give a shape its part of the canvas: its own uv (0 to 1 each way) onto the wall's rect, a hair in from the edges */
export function artUv(g: THREE.BufferGeometry, part: keyof typeof ART, u0 = 0, u1 = 1) {
  const [x, y, w, h] = ART[part];
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (x + 1.5 + (u0 + (u1 - u0) * uv.getX(i)) * (w - 3)) / W, 1 - (y + h - 1.5 - uv.getY(i) * (h - 3)) / H);
  return g;
}
