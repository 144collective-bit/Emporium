/*
 * The rest of what's sculpted inside the cars made from a model
 * (docs/car-models-plan.md Phase 2e; carcabin.ts's chunk, beside
 * carcockpit.ts): the seats, quilted in cream between dark bolsters' piping;
 * the steering wheel, flat at its foot; and the engine under the glass
 * behind them. The code-built cars keep carcabin.ts's own.
 *
 * In the car's drawn numbers, fitted to the Hyper Comet; the Street GT's in red
 * and black (`sport()`), the Mud Buster's in olive (`field()`).
 */
import * as THREE from 'three';
import type { Interior } from './carinside';
import { BLADE, CREAM, FRAME, HOLE, HOOD, PAD, RED, UNDER, cap, creased, skin, type V3 } from './carcockpit';
import { paintAll } from './carparts';

const BOLSTER = '#e3d2b0';
const PIPE = '#b98247';
const SHELL = '#23212c';
const BRASS = '#d9a441';

/** The Street GT's: red between black bolsters, where the Hyper Comet's is cream */
const SPORT: Record<string, string> = { [CREAM]: '#c4263a', [BOLSTER]: SHELL, [PIPE]: '#e8e6f2' };
/** The Mud Buster's: olive canvas between black bolsters */
const FIELD: Record<string, string> = { [CREAM]: '#5d6148', [BOLSTER]: SHELL, [PIPE]: '#8d9070' };
export const field = (parts: THREE.BufferGeometry[]) => sport(parts, FIELD);
export function sport(parts: THREE.BufferGeometry[], trim = SPORT) {
  const c = new THREE.Color();
  const to = new Map(Object.entries(trim).map(([from, hex]) => [new THREE.Color(from).getHex(), new THREE.Color(hex)]));
  for (const { attributes: { color } } of parts)
    for (let i = 0; i < color.count; i++) {
      const as = to.get(c.fromBufferAttribute(color as THREE.BufferAttribute, i).getHex());
      if (as) color.setXYZ(i, as.r, as.g, as.b);
    }
  return parts;
}

type Put = (g: THREE.BufferGeometry, hex: string, crease?: number) => void;
const putter = (to: THREE.BufferGeometry[]): Put => (g, hex, crease = 0.6) => {
  g.deleteAttribute('uv');
  to.push(paintAll(creased(g, crease), hex));
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const step = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** A line through `at` read at t (0 to 1), eased between its points */
const along = (at: [t: number, v: number][], t: number) => {
  const i = Math.max(1, at.findIndex((q) => q[0] >= t));
  const [a, b] = [at[i - 1], at[i]];
  return mix(a[1], b[1], step(a[0], b[0], t));
};
/** A round bar along points, `r` thick */
function tube(line: V3[], r: number, sides = 6, closed = false) {
  const curve = new THREE.CatmullRomCurve3(line.map((p) => new THREE.Vector3(...p)), closed);
  return new THREE.TubeGeometry(curve, (line.length - (closed ? 0 : 1)) * 3, r, sides, closed);
}

/* ---------- The seats ---------- */

/** Half of the quilted panel's share of the width; the bolsters stand either side of it */
const PANEL = 0.6;

/** One pad of a seat: `at(u, v, off)` its surface across (-1 to 1) and along (0 to 1), `off` out of it */
function pad(put: Put, at: (u: number, v: number, off: number) => V3, quilts: [across: number, along: number], from: number, to: number, end = 1) {
  // The bolsters: round, up out of the panel's edge and over to the shell
  const M = 14;
  const vs = Array.from({ length: M + 1 }, (_, i) => (i / M) * end);
  for (const s of [-1, 1]) {
    const across: [u: number, off: number][] = [[PANEL, 0], [PANEL + 0.07, 0.018], [0.8, 0.036], [0.92, 0.033], [1, 0.014], [1.02, -0.02]];
    // (lower towards its ends)
    put(skin(across.map(([u, off]) => vs.map((v) => at(s * u, v, off > 0 ? off * (0.25 + 0.75 * step(0, 0.16, v) * (1 - step(0.72 * end, end, v))) : off))), s > 0), BOLSTER, 1.2);
    put(tube(vs.map((v) => at(s * (PANEL + 0.01), v, 0.004)), 0.0036, 5), PIPE, 1.2);
  }
  // The quilting: diamonds, each a pillow up out of its stitches
  const [nu, nv] = quilts;
  const on = (i: number, j: number, off: number) => at(-PANEL + (2 * PANEL * i) / nu, mix(from, to, j / nv), off);
  const pos: number[] = [];
  const pillow = (corners: V3[], mid: V3) => corners.forEach((a, k) => pos.push(...a, ...corners[(k + 1) % corners.length], ...mid));
  for (let i = 0; i <= nu; i++)
    for (let j = 0; j <= nv; j++) {
      if ((i + j) % 2) continue;
      // (its four corners, those past the panel's edge brought back to it)
      const inside = (a: number, b: number): [number, number] => [Math.min(nu, Math.max(0, a)), Math.min(nv, Math.max(0, b))];
      const ring = [[i - 1, j], [i, j + 1], [i + 1, j], [i, j - 1]].map(([a, b]) => inside(a, b));
      const c = ring.reduce((q, [a, b]) => [q[0] + a / 4, q[1] + b / 4], [0, 0]);
      pillow(ring.map(([a, b]) => on(a, b, 0)), on(c[0], c[1], 0.0085));
    }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  put(g, CREAM, 0.05);
}

/** A seat for whoever sits at the interior's hip, `z` across */
function seat(put: Put, n: Interior, z: number) {
  const [hx, hy] = n.hip;
  const W = 0.158;
  // The back: leant as he is, its front against him; in at the waist, out at the shoulders, in to the head
  const [sin, cos] = [Math.sin(n.recline), Math.cos(n.recline)];
  const foot: [number, number] = [hx - 0.068, hy - 0.022];
  const tall = 0.475;
  const wide = (v: number) => W * along([[0, 0.94], [0.2, 0.9], [0.55, 1.04], [0.74, 0.8], [0.84, 0.5], [1, 0.42]], v);
  const back = (u: number, v: number, off: number): V3 => {
    const l = v * tall;
    // (the lumbar forward, the head a little too)
    const o = off + 0.012 * Math.sin(Math.min(1, v / 0.45) * Math.PI) + 0.014 * step(0.76, 0.95, v);
    return [foot[0] - sin * l + cos * o, foot[1] + cos * l + sin * o, z + u * wide(v)];
  };
  pad(put, back, [6, 16], 0.04, 0.7, 0.79);
  // The headrest: a cushion of its own in the shell's top, a dark band under it
  const crown = (u: number, v: number, off: number) => back(u, mix(0.79, 0.985, v), off);
  const puff = Array.from({ length: 7 }, (_, i) => Array.from({ length: 9 }, (_, j): V3 => {
    const [v, u] = [i / 6, (j / 8) * 2 - 1];
    return crown(u * 0.86, v, 0.026 * Math.sqrt(Math.max(0, 1 - u ** 4)) * Math.sqrt(Math.max(0, 1 - (v * 2 - 1) ** 4)));
  }));
  put(skin(puff, true), CREAM, 1.2);
  // The shell round it: its edge, its back
  const vs = Array.from({ length: 19 }, (_, i) => i / 18);
  const rim = (off: number, out: number): V3[] => [...vs.map((v) => back(-out, v, off)), ...[-0.5, 0, 0.5].map((u) => back(u * out, 1.012, off)), ...vs.map((v) => back(out, 1 - v, off))];
  const [front, edge, far] = [rim(-0.004, 1), rim(-0.012, 1.07), rim(-0.05, 0.96)];
  put(skin([front, edge, far], true), SHELL, 1);
  const half = vs.length + 1;
  put(skin([far.slice(0, half), [...far.slice(-half)].reverse()], true), SHELL, 1);
  put(skin([front.slice(0, half), [...front.slice(-half)].reverse()]), SHELL, 1);
  // (the slots for a harness, trimmed in metal)
  for (const s of [-1, 1]) {
    const slot = (k: number, off: number) => [[-1, -1], [-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => back(s * 0.46 + a * (0.2 - k * 0.06), 0.745 + b * (0.022 - k * 0.008), off));
    put(skin([slot(0, 0.007), slot(1, 0.008)], true), BLADE, 0.3);
    put(cap(slot(1, 0.0065), true), HOLE, 0.3);
  }
  // The cushion: flat under him, up under his knees and over its front edge
  const line: [t: number, x: number, y: number][] = [[0, hx - 0.075, hy - 0.024], [0.45, hx + 0.05, hy - 0.026], [0.8, hx + 0.165, hy - 0.006], [0.93, hx + 0.203, hy - 0.012], [1, hx + 0.214, hy - 0.036]];
  const base = (u: number, v: number, off: number): V3 => {
    const x = along(line.map(([t, a]) => [t, a]), v);
    const y = along(line.map(([t, , b]) => [t, b]), v);
    return [x + off * 0.9 * step(0.86, 1, v), y + off * (1 - 0.7 * step(0.86, 1, v)), z + u * W * mix(0.94, 1, v)];
  };
  pad(put, (u, v, off) => base(-u, v, off), [6, 10], 0.06, 0.94);
  const lip = Array.from({ length: 9 }, (_, i) => (i / 8) * 2 - 1);
  put(skin([lip.map((u) => base(u, 0.93, 0)), lip.map((u) => base(u, 1, 0.002)), lip.map((u): V3 => [hx + 0.19, hy - 0.075, z + u * W])]), CREAM, 1);
  // The tub it sits in, and its runners
  const side = (s: number, drop: number): V3[] => Array.from({ length: 9 }, (_, i) => {
    const [x, y] = base(s, i / 8, -0.012);
    return [x, drop ? Math.max(n.floor + 0.03, hy - 0.085) : y, z + s * W * (drop ? 0.92 : 1.05)];
  });
  for (const s of [-1, 1]) put(skin([side(s, 0), side(s, 1)], s > 0), SHELL, 1);
  for (const s of [-1, 1]) put(new THREE.BoxGeometry(0.27, 0.022, 0.022).translate(hx + 0.05, n.floor + 0.02, z + s * W * 0.7), FRAME);
}
export function seats(n: Interior): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const put = putter(parts);
  for (const z of [n.hip[2], -n.hip[2]]) seat(put, n, z);
  return parts;
}

/* ---------- The steering wheel ---------- */

/** About its middle, facing him along -x, turning about x (carride.ts) */
export function steering(R: number): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const put = putter(parts);
  // (drawn as he sees it: right, up, and towards him)
  const at = (right: number, up: number, near: number): V3 => [-near, up, right];
  // The rim: round, flat at its foot; dark where his hands go, cream over and under them
  const N = 72;
  const T = 9;
  const mid = (i: number) => {
    const a = (i / N) * Math.PI * 2;
    const [x, y] = [Math.sin(a) * R, Math.cos(a) * R];
    const foot = -0.8 * R;
    return { a, x, y: y < foot ? mix(y, foot, 0.88) : y };
  };
  const ring = (i: number, fat = 1): V3[] => {
    const { x, y } = mid(i);
    const [p, q] = [mid(i - 1), mid(i + 1)];
    const l = Math.hypot(q.x - p.x, q.y - p.y);
    const [ox, oy] = [-(q.y - p.y) / l, (q.x - p.x) / l];
    return Array.from({ length: T + 1 }, (_, k) => {
      const b = (k / T) * Math.PI * 2;
      return at(x + ox * Math.cos(b) * 0.0125 * fat, y + oy * Math.cos(b) * 0.0125 * fat, Math.sin(b) * 0.0145 * fat);
    });
  };
  const dark = (i: number) => {
    const d = Math.abs((((i + 0.5) / N) * 360) % 180 - 90);
    return d < 30;
  };
  for (let i = 0; i < N; ) {
    let j = i + 1;
    while (j < N && dark(j) === dark(i)) j++;
    put(skin(Array.from({ length: j - i + 1 }, (_, k) => ring(i + k))), dark(i) ? SHELL : CREAM, 1.2);
    i = j;
  }
  // (a metal band where they meet, and the mark at its top, so you see it turn)
  const band = (i: number, w: number, hex: string) => put(skin([ring(i - w, 0.9), ring(i - w, 1.08), ring(i + w, 1.08), ring(i + w, 0.9)]), hex, 0.4);
  for (const deg of [60, 120, 240, 300]) band((deg / 360) * N, 0.35, BLADE);
  band(0, 0.9, RED);
  // The spokes: a pair out to his hands and one down, each a blade with a slot in it
  const plate = (pts: [number, number][], near: number, deep: number, hex: string) => {
    const [a, b] = [pts.map(([x, y]) => at(x, y, near)), pts.map(([x, y]) => at(x, y, near - deep))];
    put(skin([[...a, a[0]], [...b, b[0]]]), hex, 0.4);
    put(cap([...a, a[0]]), hex, 0.4);
    put(cap([...b, b[0]], true), hex, 0.4);
  };
  for (const s of [-1, 1]) {
    const arm: [number, number][] = [[0.026, 0.021], [R - 0.008, 0.013], [R - 0.008, -0.009], [0.03, -0.026]];
    plate(s > 0 ? arm : arm.map(([x, y]): [number, number] => [-x, y]).reverse(), 0.003, 0.009, BLADE);
    const slot: [number, number][] = [[0.052, 0.009], [R - 0.024, 0.0065], [R - 0.024, -0.003], [0.054, -0.012]];
    plate(s > 0 ? slot : slot.map(([x, y]): [number, number] => [-x, y]).reverse(), 0.0045, 0.002, HOOD);
    // (its buttons, and the paddle behind)
    for (const [k, hex] of [RED, BRASS].entries()) put(new THREE.CylinderGeometry(0.0042, 0.0042, 0.004, 10).rotateZ(Math.PI / 2).translate(-0.006, 0.0035 - k * 0.002, s * (0.061 + k * 0.012)), hex);
    const paddle: [number, number][] = [[0.045, 0.036], [R - 0.022, 0.044], [R - 0.018, 0.008], [0.05, 0.004]];
    plate(s > 0 ? paddle : paddle.map(([x, y]): [number, number] => [-x, y]).reverse(), -0.014, 0.004, FRAME);
  }
  plate([[-0.02, -0.022], [0.02, -0.022], [0.028, -0.8 * R + 0.003], [-0.028, -0.8 * R + 0.003]], 0.002, 0.008, BLADE);
  plate([[-0.007, -0.042], [0.007, -0.042], [0.012, -0.8 * R + 0.016], [-0.012, -0.8 * R + 0.016]], 0.0035, 0.002, HOOD);
  // The boss: a cream pad in a dark surround, a star on it (made up: no badge)
  const shield = (k: number, near: number): V3[] => Array.from({ length: 25 }, (_, i) => {
    const a = (i / 24) * Math.PI * 2;
    const [c, q] = [Math.sin(a), Math.cos(a)];
    return at(Math.sign(c) * Math.abs(c) ** 0.72 * 0.037 * k * (1 + 0.16 * q), Math.sign(q) * Math.abs(q) ** 0.72 * 0.033 * k - 0.002, near);
  });
  put(skin([shield(1.05, -0.02), shield(1.08, 0.006), shield(0.96, 0.012)].reverse()), SHELL, 0.5);
  put(skin([shield(0.96, 0.012), shield(0.86, 0.0165)].reverse()), CREAM, 0.9);
  put(cap(shield(0.86, 0.0165)), CREAM, 0.9);
  const star = Array.from({ length: 9 }, (_, i): V3 => {
    const a = (i / 8) * Math.PI * 2;
    const r = i % 2 ? 0.0042 : 0.0125;
    return at(Math.sin(a) * r, Math.cos(a) * r - 0.001, 0.018);
  });
  put(cap(star), BRASS);
  return parts;
}

/* ---------- The engine ---------- */

/** Under its glass behind the seats, in the bay the model leaves (scripts/car-model.mjs `bay()`: its floor at 0.24) */
export function engine(): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const put = putter(parts);
  const box = (x0: number, x1: number, y0: number, y1: number, w: number, z: number, hex: string, lean = 0, cut = 0.006) => {
    // (its top edges bevelled)
    const s = new THREE.Shape();
    const [h, b] = [y1 - y0, w / 2];
    s.moveTo(-b, 0).lineTo(b, 0).lineTo(b, h - cut).lineTo(b - cut, h).lineTo(-b + cut, h).lineTo(-b, h - cut).closePath();
    put(new THREE.ExtrudeGeometry(s, { depth: x1 - x0, bevelEnabled: false }).rotateY(Math.PI / 2).rotateX(lean).translate(x0, y0, z), hex, 0.3);
  };
  const [X0, X1] = [-0.88, -0.52];
  const xs = [0, 1, 2, 3].map((i) => X0 + 0.048 + i * 0.088);
  box(X0 - 0.01, X1 + 0.01, 0.245, 0.33, 0.2, 0, HOOD);
  for (const s of [-1, 1]) {
    // The cam covers, leant out, ribbed, bolted down
    const lean = s * 0.62;
    box(X0, X1, 0.325, 0.372, 0.088, s * 0.085, '#c9263a', lean, 0.014);
    const onto = (g: THREE.BufferGeometry) => g.rotateX(lean).translate(0, 0.325, s * 0.085);
    for (const e of [-0.02, 0, 0.02]) put(onto(new THREE.BoxGeometry(X1 - X0 - 0.05, 0.006, 0.006).translate((X0 + X1) / 2, 0.049, e)), BLADE);
    for (const x of xs) put(onto(new THREE.CylinderGeometry(0.005, 0.005, 0.012, 6).translate(x, 0.043, s * 0.036)), BRASS);
    // The headers: out of the heads, back into one
    for (const [i, x] of xs.entries()) put(tube([[x, 0.32, s * 0.13], [x - 0.008, 0.318, s * 0.165], [x - 0.04, 0.292, s * 0.183], [x - 0.09 - i * 0.012, 0.272, s * 0.18]], 0.0105, 7), BRASS, 1.2);
    put(tube([[X1 - 0.05, 0.268, s * 0.18], [-0.75, 0.266, s * 0.18], [-0.9, 0.268, s * 0.165], [-0.955, 0.275, s * 0.12]], 0.0165, 8), FRAME, 1.2);
    // The trumpets: a row a bank, bright inside their lips
    for (const x of xs) {
      const lathe = (pts: [number, number][]) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 14).rotateX(s * 0.2).translate(x, 0.365, s * 0.036);
      put(lathe([[0.0125, 0], [0.013, 0.03], [0.0165, 0.046], [0.0235, 0.055], [0.0215, 0.0575]]), BLADE, 1.2);
      put(lathe([[0.0215, 0.0575], [0.015, 0.049], [0.0115, 0.034], [0.0001, 0.032]]), HOLE, 1.2);
    }
  }
  box(X0 + 0.01, X1 - 0.01, 0.335, 0.37, 0.115, 0, PAD, 0, 0.012);
  // The belts at its front
  for (const [y, z, r] of [[0.292, 0, 0.034], [0.335, 0.07, 0.022], [0.335, -0.07, 0.022]]) {
    put(new THREE.CylinderGeometry(r, r, 0.016, 18).rotateZ(Math.PI / 2).translate(X1 + 0.022, y, z), FRAME, 0.4);
    put(new THREE.CylinderGeometry(r * 0.5, r * 0.5, 0.004, 14).rotateZ(Math.PI / 2).translate(X1 + 0.032, y, z), HOOD, 0.4);
  }
  // The firewall between it and the seats: a dark panel, stitched in cream
  put(new THREE.BoxGeometry(0.012, 0.2, 0.36).translate(-0.455, 0.37, 0), UNDER);
  for (const y of [0.33, 0.37, 0.41]) put(new THREE.BoxGeometry(0.004, 0.005, 0.31).translate(-0.4625, y, 0), CREAM);
  return parts;
}
