// The Hyper Comet's drawn trim (scripts/car-model.mjs): its tail and its nose. The mesh's own dark parts there are lumps,
// so they're left out and drawn again, clean, where they stood: the deck and its lip, the grille between the lamps, the
// diffuser and its loops; the splitter, the mouth's pillar, struts and slats, the ducts' vanes.
// In car space: +x the front, y up, +z the right half (the game mirrors it).
import { Kit, edges } from './car-kit.mjs';

const ease = (t) => ((t = Math.max(0, Math.min(1, t))), t * t * (3 - 2 * t));
const mix = (a, b, t) => a + (b - a) * t;
/** A curve through a table [u, v] */
const curve = (table) => (u) => {
  const i = Math.max(0, Math.min(table.length - 2, table.findIndex((q, k) => k && q[0] >= u) - 1));
  const [a, b] = [table[i], table[i + 1]];
  return mix(a[1], b[1], Math.max(0, Math.min(1, (u - a[0]) / (b[0] - a[0]))));
};
/** How far back the tail reaches over z */
const back = (z) => -1.302 + 0.578 * z * z + 0.5 * Math.max(0, z - 0.42);
/** The nose's lip seen from above, out to the car's side and along it to the wheel: [x, z] */
const LIP = [[1.326, 0], [1.325, 0.06], [1.321, 0.12], [1.315, 0.18], [1.306, 0.24], [1.292, 0.3], [1.27, 0.35], [1.24, 0.4], [1.2, 0.45], [1.158, 0.495], [1.116, 0.53], [1.07, 0.549], [1.0, 0.556], [0.938, 0.556]];

/** Rows of points as a skin that faces `out` (from its middle) */
function skin(kit, rows, colour, out, o = {}) {
  const [i, k] = [(rows.length - 1) >> 1, (rows[0].length - 1) >> 1];
  const [a, b, c] = [rows[i][k], rows[i][k + 1], rows[i + 1][k + 1]];
  const [u, v] = [b.map((q, e) => q - a[e]), c.map((q, e) => q - a[e])];
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  return kit.skin(rows, colour, { flip: n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0, ...o });
}
const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
/** A frame: a plate a side between two outlines of as many corners */
const frame = (kit, outer, inner, at, deep, colour) => outer.forEach((q, i) => kit.plate([q, outer[(i + 1) % outer.length], inner[(i + 1) % outer.length], inner[i]], at, deep, colour, { bevel: 0 }));
/** A bar across an opening between two of its sides, a slat's tilt and depth to it */
const slat = (kit, a, b, w, at, deep, colour) => {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const l = Math.hypot(dx, dy);
  const [u, v] = [(-dy / l) * (w / 2), (dx / l) * (w / 2)];
  kit.plate([[a[0] - u, a[1] - v], [b[0] - u, b[1] - v], [b[0] + u, b[1] + v], [a[0] + u, a[1] + v]], at, deep, colour, { bevel: 0.002 });
};

/** The tail. `paint` is the body's painted skin: its edges are turned in, so it has a thickness */
export function tail(paint, { trim, black }) {
  const kit = new Kit();
  const at = (off) => (z, y, o) => [back(z) + off - o, y, z];
  const top = (z) => 0.481 - 0.034 * ease((z - 0.3) / 0.17);
  /** (the lip runs out to an edge where it meets the haunch) */
  const thin = (z) => 1 - 0.96 * ease((z - 0.38) / 0.1);
  const Z = [0, 0.05, 0.1, 0.15, 0.2, 0.224, 0.236, 0.25, 0.264, 0.3, 0.34, 0.38, 0.41, 0.44, 0.46, 0.482];
  // The deck: from the engine's cover back to the lip; lower where it runs in under the haunches
  skin(kit, Z.map((z) => {
    const out = ease((z - 0.224) / 0.04);
    const [x0, y0] = [mix(-1.0, -1.0, out), mix(0.503, 0.448, out)];
    const x1 = back(z) + 0.055;
    return [...steps(0, 1, 6).map((t) => [mix(x0, x1, t), mix(y0, mix(0.47, top(z) - 0.014, out), t) - 0.006 * Math.sin(t * Math.PI), z]), [back(z) + 0.02, top(z) - 0.002, z]];
  }), trim, [0, 1, 0], { crease: 0.9 });
  // (under the haunches' ends, down to it)
  skin(kit, steps(0.27, 0.455, 5).map((z) => [0.492 - 1.2 * Math.max(0, z - 0.43), 0.44].map((y) => [-1.018 - 0.11 * (z - 0.3), y, z])), trim, [-1, 0, 0]);
  // Its lip: one blade from side to side
  skin(kit, Z.map((z) => [[0.02, -0.002], [0.008, 0], [0.0015, -0.0025], [0, -0.008], [0.004, -0.026], [0.012, -0.032], [0.05, -0.036]].map(([o, h]) => [back(z) + o, top(z) + h * thin(z), z])), trim, [-1, 0, 0], { crease: 0.7 });
  // The dark behind the grille and the lamps
  skin(kit, Z.map((z) => [0.455, 0.335].map((y) => [back(z) + 0.042, Math.min(y, top(z) - 0.03), z])), black, [-1, 0, 0]);
  for (const y of [0.426, 0.406, 0.386]) skin(kit, steps(0, 0.214, 6).map((z) => [[0.042, 0.004], [0.014, 0.0035], [0.011, 0], [0.014, -0.0035], [0.042, -0.004]].map(([o, h]) => [back(z) + o, y + h, z])), trim, [-1, 0, 0]);
  // The bar under it, running out into the paint
  skin(kit, steps(0, 0.25, 8).map((z) => [[0.044, 0.366], [0.005, 0.364], [-0.001, 0.358], [0.001, 0.339], [0.007, 0.334], [0.044, 0.33]].map(([o, y]) => [back(z) + o, y, z])), trim, [-1, 0, 0], { crease: 0.6 });
  // What's seen through the openings: one dark wall, before the wheel
  skin(kit, [0, 0.2, 0.4, 0.526].map((z) => [0.45, 0.3, 0.085].map((y) => [-1.07, y, z])), black, [-1, 0, 0]);
  // The diffuser: its arch and middle, the panel on it, its foot, the fins
  kit.plate([[-0.05, 0.301], [0.15, 0.301], [0.226, 0.291], [0.318, 0.215], [0.372, 0.118], [0.342, 0.118], [0.297, 0.199], [0.212, 0.262], [0.163, 0.268], [0.13, 0.192], [0.13, 0.17], [-0.05, 0.17]], at(0), 0.06, trim, { bevel: 0.005 });
  kit.plate([[-0.05, 0.287], [0.098, 0.287], [0.082, 0.2], [-0.05, 0.2]], at(-0.007), 0.01, trim, { bevel: 0.004 });
  skin(kit, steps(0, 0.345, 6).map((z) => [[back(z) + 0.006, 0.172, z], [-1.18, 0.14, z], [-1.06, 0.098, z]]), black, [0, -1, 0]);
  for (const z of [0.045, 0.1, 0.155]) kit.box([-1.19, 0.136, z], [0.2, 0.09, 0.008], trim, { rz: -0.1, bevel: 0.003 });
  // The loop each side of it
  const R = [[0.172, 0.186], [0.352, 0.182], [0.366, 0.108], [0.345, 0.092], [0.196, 0.083], [0.176, 0.1]];
  const r = [[0.19, 0.17], [0.337, 0.167], [0.349, 0.114], [0.339, 0.108], [0.204, 0.1], [0.193, 0.109]];
  frame(kit, R, r, at(-0.006), 0.07, trim);
  // The blades in the vent beside each lamp's foot
  for (const [a, b] of [[[0.302, 0.302], [0.446, 0.286]], [[0.345, 0.257], [0.462, 0.243]], [[0.39, 0.212], [0.474, 0.2]]]) slat(kit, a, b, 0.011, at(0.03), 0.05, trim);
  edges(paint, (x, y, z) => (x < -1.06 && y < 0.5 && y > 0.1 && z > 0.16 && y < 0.43 ? [x + 0.045, y, z] : null), trim, kit);
  return kit.one();
}

/** The nose; `slit(x, z)` is whether that's on the edge of one of the bonnet's slits */
export function nose(paint, { trim, black }, slit) {
  const kit = new Kit();
  // The splitter: one blade round the front and back to the wheels, its ends a step lower than its middle
  const N = LIP.length;
  const line = [];
  for (let i = 0; i < N - 1; i++) for (const t of i === N - 2 ? [0, 0.5, 1] : [0, 0.5]) line.push([mix(LIP[i][0], LIP[i + 1][0], t), mix(LIP[i][1], LIP[i + 1][1], t)]);
  const rows = line.map(([x, z], i) => {
    const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [nx, nz] = i ? [(b[1] - a[1]) / l, (a[0] - b[0]) / l] : [1, 0];
    const low = mix(0.074, 0.058, ease((z - 0.2) / 0.06));
    return [[0.1, 0.106], [0.014, 0.105], [0.004, 0.101], [0, 0.095], [0.001, low + 0.009], [0.008, low], [0.1, low]].map(([o, y]) => [x - nx * o, y, Math.max(0, z - nz * o)]);
  });
  skin(kit, rows, trim, [1, 0, 0], { crease: 0.6 });
  // The dark behind the mouth and the ducts
  skin(kit, [0, 0.2, 0.4, 0.505].map((z) => [0.36 - 0.5 * Math.max(0, z - 0.4), 0.22, 0.08].map((y) => [z > 0.5 ? 0.95 : 1.0 - Math.max(0, z - 0.2) * 0.15, y, z])), black, [1, 0, 0]);
  skin(kit, [0, 0.2, 0.4, 0.535].map((z) => [0.95, 1.1, 1.3 - Math.max(0, z - 0.2) * 0.5].map((x) => [x, 0.083, z])), black, [0, 1, 0]);
  const reach = curve(LIP.slice(0, 11).map(([x, z]) => [z, x]));
  const at = (off) => (z, y, o) => [reach(Math.abs(z)) - off + o, y, z];
  // The mouth: its slats, the pillar in its middle and the strut each side
  for (const y of [0.132, 0.16, 0.188, 0.214]) slat(kit, [-0.05, y], [0.268 - (0.214 - y) * 0.9, y], 0.0075, at(0.085), 0.05, trim);
  kit.plate([[-0.05, 0.232], [0.09, 0.232], [0.058, 0.128], [0.046, 0.118], [-0.05, 0.118]], at(0.04), 0.06, trim, { bevel: 0.005 });
  kit.plate([[-0.05, 0.215], [0.066, 0.215], [0.043, 0.138], [-0.05, 0.138]], at(0.034), 0.02, black, { bevel: 0.003 });
  kit.plate([[0.244, 0.246], [0.232, 0.214], [0.122, 0.17], [0.094, 0.1], [0.066, 0.1], [0.102, 0.187], [0.2, 0.232]], at(0.038), 0.05, trim, { bevel: 0.004 });
  // The ducts' vanes
  for (const [a, b] of [[[0.262, 0.142], [0.41, 0.142]], [[0.285, 0.176], [0.38, 0.176]], [[0.29, 0.208], [0.35, 0.208]]]) slat(kit, a, b, 0.009, at(0.065), 0.05, trim);
  slat(kit, [0.487, 0.15], [0.436, 0.292], 0.011, at(0.09), 0.05, trim);
  // (behind the paint's lower edge by the wheel; and the sides of the bonnet's slits)
  skin(kit, LIP.slice(10).map(([x, z]) => [0.17, 0.1].map((y) => [x - 0.02, y, z - 0.05])), trim, [0, 0, 1]);
  edges(paint, (x, y, z) => (y > 0.3 && slit(x, z) ? [x, y - 0.018, z] : null), trim, kit);
  edges(paint, (x, y, z) => (x > 0.96 && y < 0.34 && z < 0.53 ? [x - 0.045, y, z] : null), trim, kit);
  return kit.one();
}
