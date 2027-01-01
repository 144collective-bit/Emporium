// The traffic's, the parked and the far Street GT (docs/car-models-plan.md Phase 3b), from the same run as your own
// (street-gt.mjs): its skin brought down far further, the lamps, the grille, the engine and the rest drawn again in a few
// faces each, and nothing of what's behind the glass. Its parts have the names carstreet.ts reads (the Hyper Comet's).
import * as THREE from 'three';
import { behind, joined, noScraps, normals, reduce, seamed, sub, unit } from './car-tools.mjs';

const mix = (a, b, t) => a + (b - a) * t;
/** The marks on its skin: painted, a shut line in the paint, a stripe, black */
const [PAINT, LINE, CREAM, DARK] = [1, 2, 3, 4];
/** Triangles (about), the half: the skin near and far; the glass */
const SKIN = { near: 2100, far: 396 };
/** Who's drawn in the glass, from the side [x, y] and from the front [z, y] (carinside.ts's seat): the driver's head, shoulders and headrest */
const SEEN = {
  side: { head: [-0.235, 0.62, 0.06, 0.07], rest: [-0.35, 0.605, 0.045, 0.055], torso: [-0.255, 0.465, 0.1, 0.105] },
  screen: { head: [0.185, 0.625, 0.065, 0.06], rest: [0.185, 0.625, 0.06, 0.05], torso: [0.185, 0.475, 0.13, 0.09] },
};

export function street({ car, marks, C, Kit, at, lay, nose, quarter, sheet, edges, by, ARCHES, MOUTH, INTAKE, TAIL, BAY, SCREEN, BACK, WINDOW, REAR, FRONT, R, WHEEL_Z, HALF_W, S0, S1 }) {
  const CREAMY = [255, 250, 240];
  const half = (poly) => poly.map(([a, b]) => [Math.max(0, a), b]).filter((q, i, l) => q[0] > 0 || l[(i + l.length - 1) % l.length][0] > 0 || l[(i + 1) % l.length][0] > 0);
  /** An outline with the points that hardly turn it left out */
  const plain = (poly, off) => {
    let q = poly.slice();
    for (let again = true; again && q.length > 4; ) {
      const d = q.map((b, i) => {
        const [a, c] = [q[(i + q.length - 1) % q.length], q[(i + 1) % q.length]];
        return Math.abs((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / (Math.hypot(c[0] - a[0], c[1] - a[1]) || 1);
      });
      const k = d.indexOf(Math.min(...d));
      if ((again = d[k] < off)) q = q.filter((_, i) => i !== k);
    }
    return q;
  };
  /** A face cut to an outline, with sides `deep` (0: none) */
  const tile = (kit, poly, on, deep, colour, o) => {
    const n = poly.length;
    const top = poly.map((q) => on(...q, 0));
    const tri = THREE.ShapeUtils.triangulateShape(poly.map((q) => new THREE.Vector2(...q)), []);
    const f = tri.flat();
    if (deep) for (let i = 0; i < n; i++) f.push(i + n, ((i + 1) % n) + n, (i + 1) % n, i + n, (i + 1) % n, i);
    const [a, b, c] = tri[0].map((v) => top[v]);
    const [u, w] = [b.map((v, k) => v - a[k]), c.map((v, k) => v - a[k])];
    const out = on(...poly[0], 1).map((v, k) => v - top[0][k]);
    const side = (u[1] * w[2] - u[2] * w[1]) * out[0] + (u[2] * w[0] - u[0] * w[2]) * out[1] + (u[0] * w[1] - u[1] * w[0]) * out[2];
    if (side < 0) for (let i = 0; i < f.length; i += 3) [f[i], f[i + 1]] = [f[i + 1], f[i]];
    return kit.add(Float32Array.from([...top, ...(deep ? poly.map((q) => on(...q, -deep)) : [])].flat()), Uint32Array.from(f), colour, { crease: 0.4, ...o });
  };
  /** A plain box, leant over by `rx` */
  const block = (kit, [x, y, z], [w, h, d], colour, rx = 0) => kit.geo(new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z), colour, { crease: 0.3 });
  const painted = (m) => Uint8Array.from({ length: m.tag.length * 4 }, (_, i) => (i % 4 < 3 && m.tag[i >> 2] === LINE ? 153 : 255));
  const out = [];
  const emit = (name, m, c) => m.f.length && out.push({ name, p: m.p, n: m.n, c: c ?? m.c, f: m.f });

  /** The parts drawn: `far` in fewer faces still */
  const drawn = (far) => {
    const [trim, tail, wing] = [new Kit(), new Kit(), new Kit()];
    const n = (a, b) => (far ? b : a);
    const face = (z) => 1.142 - 0.36 * z * z;
    const onFace = (o1) => (z, y, o) => [face(z) + o1 + o, y, z];
    // The nose
    tile(trim, plain(half(MOUTH), n(0.004, 0.01)), onFace(0), 0, C.black);
    // (each a little wider than its opening, set back in it: nothing's seen past its edge)
    const wider = (poly, k) => plain(half(poly), 0.004).map(([z, y], _, l) => [z * (1 + k), y + (y - l.reduce((q, e) => q + e[1] / l.length, 0)) * k * 2]);
    tile(trim, wider(INTAKE, 0.3), (z, y, o) => [nose(z, y) - 0.035 + o, y, z], 0, C.black);
    if (!far) tile(trim, wider(MOUTH, 0.05).map(([z, y]) => [Math.min(z, 0.42), y]), onFace(-0.03), 0, C.black);
    const zs = Array.from({ length: n(4, 2) + 1 }, (_, i) => (i / n(4, 2)) * 0.262);
    for (const y of far ? [0.335, 0.365] : [0.322, 0.349, 0.376]) trim.skin(zs.map((z) => [[0.033, -0.0045], [0.033, 0.0045]].map(([o, u]) => [face(z) + o, y + u - z * 0.012, z])), C.chrome);
    tile(trim, [[0, 0.314], [0.013, 0.314], [0.013, 0.384], [0, 0.384]], onFace(0.04), 0, C.engine);
    tile(trim, [[0.262, 0.312], [0.272, 0.372], [0.29, 0.38], [0.425, 0.39], [0.436, 0.38], [0.434, 0.33], [0.415, 0.31]], onFace(0.026), n(0.02, 0), C.chrome);
    for (const q of [[[0.277, 0.322], [0.285, 0.364], [0.341, 0.37], [0.337, 0.322]], [[0.353, 0.322], [0.358, 0.371], [0.421, 0.376], [0.42, 0.335], [0.409, 0.322]]]) tile(trim, q, onFace(0.031), 0, C.lamp);
    if (!far) for (const y of [0.195, 0.232]) trim.skin([0, 0.1, 0.19].map((z) => [-0.004, 0.004].map((u) => [nose(z, y) - 0.008, y + u, z])), C.steel);
    {
      const [z, y] = [0.315, 0.208];
      const x = at.nose(z, y) + 0.006;
      const disc = (r, o, c, sides) => trim.turned([[r, o], [0, o]], [x, y, z], 'x', c, { sides });
      if (!far) disc(0.031, 0, C.chrome, 10);
      if (far) tile(trim, [[0, -1], [0.87, -0.5], [0.87, 0.5], [0, 1], [-0.87, 0.5], [-0.87, -0.5]].map(([a, b]) => [z + a * 0.026, y + b * 0.026]), (a, b, o) => [x + 0.004 + o, b, a], 0, C.lamp);
      else disc(0.022, 0.004, C.lamp, 10);
    }
    tile(trim, [[0.98, 0], [1.243, 0], [1.236, 0.2], [1.22, 0.43], [0.98, 0.43]], (x, z, o) => [x, 0.066 + o, z], 0.014, C.black);

    // The tail: the dark panel, two blades of light, the plate, the ramp and its pipes
    const tailX = (z) => mix(at.tail(0.05, 0.352), at.tail(0.4, 0.352), Math.min(1, (z / 0.4) ** 2));
    const onTail = (o1) => (z, y, o) => [tailX(z) + 0.034 - (y - 0.37) * 0.02 - o1 - o, y, z];
    const strip = (kit, z0, z1, y0, y1, o1, colour, slant) =>
      kit.skin(Array.from({ length: n(5, 3) }, (_, i) => i / n(4, 2)).map((t) => [y0, y1].map((y, k) => onTail(o1)(mix(z0 - (k ? slant : 0), z1, t), y, 0))), colour, { flip: true });
    strip(trim, 0, 0.42, n(0.368, 0.345), 0.492, n(0, -0.02), C.black, 0);
    for (const [y0, y1, z0] of [[0.388, 0.419, 0.13], [0.438, 0.469, 0.105]]) {
      if (!far) strip(trim, z0 - 0.008, 0.404, y0 - 0.005, y1 + 0.005, 0.012, C.steel, 0.014);
      strip(tail, z0, 0.396, y0, y1, 0.018, C.red, 0.014);
    }
    {
      const x = Math.min(at.tail(0.02, 0.285), at.tail(0.11, 0.285), at.tail(0.11, 0.26)) - 0.012;
      const on = (o1) => (z, y, o) => [x - o1 - o + (0.31 - y) * 0.25, y, z];
      tile(trim, [[0, 0.246], [0.108, 0.246], [0.108, 0.31], [0, 0.31]], on(0), n(0.02, 0), C.trim);
      if (!far) tile(trim, [[0, 0.253], [0.099, 0.253], [0.099, 0.303], [0, 0.303]], on(0.003), 0, C.white);
    }
    trim.skin([[-1.14, 0.206], [-0.94, 0.1]].map(([a, b]) => [[a, b, 0], [a, b, 0.4]]), C.black, { flip: true });
    if (!far)
      for (const z of [0.213, 0.281]) {
        trim.turned([[0.0225, 0], [0.0275, 0], [0.024, 0.1]], [-1.175, 0.168, z], 'x', C.chrome, { sides: 8 });
        trim.turned([[0, 0.01], [0.0225, 0.01]], [-1.175, 0.168, z], 'x', C.black, { sides: 8 });
      }

    // The skirt, the dark floor, the arches' insides
    const xs = Array.from({ length: n(5, 3) }, (_, i) => mix(-0.5, 0.54, i / n(4, 2)));
    trim.skin([[0.004, 0.124], [0.006, 0.092], [-0.06, 0.09]].map(([o, y]) => xs.map((x) => [x, y, at.side(x, 0.126) + o])), C.black, { crease: 0.5 });
    tile(trim, [[-0.95, 0], [0.99, 0], [0.99, 0.4], [-0.95, 0.4]], (x, z, o) => [x, 0.098 - o, z], 0, C.black);
    for (const a of ARCHES) {
      const line = plain(a.filter((q) => q[1] > -0.05), n(0.004, 0.02));
      const mid = [(line[0][0] + line.at(-1)[0]) / 2, 0.2, 0.3];
      if (!far) trim.skin([line.map(([x, y]) => [x, y, 0.46]), line.map(([x, y]) => [x, y, 0.3])], C.black, { crease: 1 });
      trim.skin([line.map(([x, y]) => [x, y, n(0.3, 0.4)]), line.map(() => [mid[0], mid[1], n(0.3, 0.4)])], C.black, { crease: 1 });
    }

    // Its side: the gills, the pull, the mirror
    if (!far) {
      for (const x of [0.33, 0.366, 0.402]) {
        const mid = at.side(x + 0.02, 0.375);
        const lean = (at.side(x + 0.02, 0.42) - at.side(x + 0.02, 0.33)) / 0.09;
        tile(trim, [[x, 0.325], [x + 0.022, 0.425], [x + 0.042, 0.425], [x + 0.02, 0.325]], (a, y, o) => [a, y, mid + (y - 0.375) * lean + 0.006 + o], 0, C.black);
      }
      block(trim, [-0.332, 0.47, at.side(-0.33, 0.47) + 0.006], [0.085, 0.013, 0.012], C.chrome);
    }
    {
      const m = [0.165, 0.563, at.side(0.165, 0.505) + 0.04];
      trim.turned(far ? [[0, -0.012], [0.0335, -0.011], [0, 0.05]] : [[0, -0.012], [0.0335, -0.011], [0.031, 0.022], [0.018, 0.047], [0, 0.056]], m, 'x', C.chrome, { sides: n(8, 5), crease: 0.9 });
      if (!far) trim.tube([[0.2, 0.507, m[2] - 0.052], [0.172, 0.55, m[2] - 0.01]], 0.0065, C.chrome, { sides: 4, steps: 1 });
    }
    // The slats over the back window
    for (let i = 0; i < n(6, 4); i++) {
      const x = -0.585 - i * n(0.055, 0.085);
      const line = (far ? [0, 1] : [0, 0.5, 1]).map((k) => k * mix(0.283, 0.248, i / 5));
      trim.skin([[0.018, 0.006], [n(-0.03, -0.034), 0.024]].map(([o, u]) => line.map((z) => [x + o, lay.back(z, x + o) + u, z])), C.trim, { flip: true });
    }

    // The wing: painted, its two stripes, on two struts
    {
      const foil = far ? [[-1.04, 0.655], [-1.15, 0.679], [-1.196, 0.689], [-1.09, 0.656], [-1.04, 0.655]] : [[-1.04, 0.655], [-1.09, 0.671], [-1.15, 0.679], [-1.196, 0.69], [-1.15, 0.667], [-1.09, 0.656], [-1.04, 0.655]];
      const span = (...z) => z.map((q) => foil.map(([x, y]) => [x + q * q * 0.12, y, q]));
      wing.skin(span(0, S0), C.white, { flip: true, crease: 0.5 }).skin(span(S1, 0.26, 0.392), C.white, { flip: true, crease: 0.5 });
      trim.skin(span(S0, S1), CREAMY, { flip: true, crease: 0.5 });
      const end = [[-1.215, 0.7], [-1.2, 0.625], [-1.06, 0.62], [-1.005, 0.655], [-1.05, 0.69]];
      tile(trim, end, (x, y, o) => [x + 0.018, y, 0.404 + o], n(0.012, 0), C.black);
      tile(trim, end, (x, y, o) => [x + 0.018, y, 0.392 - o], 0, C.black);
      if (far) tile(wing, [[-1.12, 0.2], [-0.88, 0.2], [-0.88, 0.4], [-1.12, 0.4]], (x, z, o) => [x, 0.505 - (z - 0.2) * 0.1 + o, z], 0, C.white);
      block(trim, [-1.085, 0.587, 0.21], [0.07, 0.125, 0.014], C.trim);
    }

    // The engine: its block, the red covers, the blower, the hat with its mouth
    {
      const [X0, X1] = [0.48, 0.755];
      const mid = (X0 + X1) / 2;
      tile(trim, plain(half(BAY), 0.01), (z, x, o) => [x, 0.33 + o, z], 0, C.black);
      const lean = 0.5;
      const on = (u, w) => [mid, 0.42 + Math.cos(lean) * u - Math.sin(lean) * w, 0.138 + Math.sin(lean) * u + Math.cos(lean) * w];
      block(trim, [mid, 0.385, 0], [X1 - X0, 0.15, 0.2], C.trim);
      block(trim, on(0.018, 0), [X1 - X0, 0.05, 0.085], C.engine, lean);
      if (!far) {
        for (const w of [-0.018, 0.018]) block(trim, on(0.045, w), [X1 - X0 - 0.045, 0.005, 0.007], C.chrome, lean);
        block(trim, [0.84, 0.43, 0], [0.032, 0.13, 0.5], C.steel);
        for (const [y, r] of [[0.493, 0.036], [0.375, 0.044]]) trim.turned([[r, -0.03], [r, 0.03], [0, 0.034]], [0.765, y, 0], 'x', C.chrome, { sides: 10, crease: 0.4 });
      }
      // (a tube's half round, squared off: [along, half its width, foot, top])
      const ring = ([x, w, y0, y1]) => [[y0, 0], [y0, w * 0.75], [mix(y0, y1, 0.25), w], [mix(y0, y1, 0.75), w], [y1, w * 0.75], [y1, 0]].map(([y, z]) => [x, y, z]);
      const shut = (q) => [ring(q), ring([q[0], 0.0001, (q[2] + q[3]) / 2, (q[2] + q[3]) / 2 + 1e-4])];
      trim.skin([ring([0.49, 0.068, 0.45, 0.525]), ring([0.726, 0.068, 0.45, 0.525])], C.steel, { crease: 0.4 });
      trim.skin(shut([0.726, 0.068, 0.45, 0.525]), C.steel, { crease: 0.3 });
      trim.skin(shut([0.49, 0.068, 0.45, 0.525]), C.steel, { flip: true, crease: 0.3 });
      const hat = [[0.478, 0.05, 0.53, 0.556], [0.5, 0.07, 0.524, 0.572], [0.738, 0.086, 0.521, 0.592]];
      trim.skin(hat.map(ring), C.chrome, { crease: 0.6 });
      trim.skin(shut(hat[0]), C.chrome, { flip: true, crease: 0.3 });
      trim.skin(shut([0.738, 0.086, 0.521, 0.592]), C.chrome, { crease: 0.3 });
      trim.skin(shut([0.74, 0.077, 0.53, 0.584]), C.black, { crease: 0.3 });
      if (!far) for (const z of [0, 0.049]) trim.turned([[0.021, 0], [0, 0]], [0.743, 0.5565, z], 'x', C.engine, { sides: 10 });
    }
    return { trim, tail, wing };
  };

  /** The skin brought down, in what's painted and what isn't */
  const skin = (far) => {
    // (from far off its shut lines and the thin black round the glass would only cost)
    const kind = marks.map((k) => (far && k === LINE ? PAINT : k));
    const m = reduce(noScraps(seamed(car, kind, () => true), 4), far ? SKIN.far : SKIN.near, far ? 0.05 : 0.02, 0.3, true);
    unit(m.n);
    const pick = (test) => sub(m, (_, a) => test(m.tag[a]));
    return { all: m, paint: pick((k) => k === PAINT || k === LINE), cream: pick((k) => k === CREAM), dark: pick((k) => k === DARK) };
  };
  const panes = { screen: [SCREEN, ['z', 'x', 'y'], lay.screen], deck: [BACK, ['z', 'x', 'y'], lay.back], side: [WINDOW, ['x', 'y', 'z'], lay.side] };
  /** A pane, solid, a little wider than its opening */
  const pane = (k) => {
    const [poly, ax, h] = panes[k];
    const q = sheet(poly, ax.map((a) => 'xyz'.indexOf(a)), h, 0.004, 0.01, -0.006);
    q.n = normals(q);
    return q;
  };

  /** The openings' edges turned in: the arches', the mouth's, the intake's, the tail's, the engine's bay's */
  const lips = (m, kit, far) => {
    const near = (poly, a, b) => by(poly, a, b, 0.008);
    edges(
      m,
      (x, y, z) => {
        if (z > 0.27 && ARCHES.some((q) => near(q, x, y))) return far ? null : [x, y, Math.min(z, 0.4)];
        if (x > 0.9 && (near(MOUTH, z, y) || near(INTAKE, z, y))) return [x - 0.08, y, z];
        if (!far && x < -1 && near(TAIL, z, y)) return [x + 0.05, y, z];
        return x > 0.35 && y > 0.4 && near(BAY, z, x) ? [x, 0.325, z] : null;
      },
      C.black,
      kit,
    );
  };

  // Near
  {
    const s = skin(false);
    const { trim, tail, wing } = drawn(false);
    const w = wing.one();
    const paint = joined([s.paint, { ...w, tag: new Float32Array(w.p.length / 3).fill(PAINT) }]);
    emit('paint', paint, painted(paint));
    lips(s.all, trim);
    emit('trim', trim.mesh(s.cream, CREAMY).mesh(s.dark, C.black).one());
    emit('tail', tail.one());
    for (const [k, tris] of [['screen', 110], ['deck', 24], ['side', 110]]) {
      const [g, mark] = SEEN[k] ? behind(pane(k), k === 'side', SEEN[k], k === 'screen' ? (x, y, z) => 0.02 - Math.abs(z - 0.045 - (y - 0.55) * 0.12) : null) : [pane(k), null];
      const m = reduce(seamed(g, mark ?? new Uint8Array(g.f.length / 3), () => true), tris, 0.05, 0.1, k !== 'side');
      unit(m.n);
      emit(`glass-${k}`, m, Uint8Array.from({ length: m.tag.length * 4 }, (_, i) => (i % 4 ? 255 : m.tag[i >> 2])));
    }
    // A wheel: the tyre and its red line, the rim's lip, five flat spokes over the dark
    const wheel = new Kit();
    const h = HALF_W;
    const turn = (rows, colour, o) => wheel.turned(rows, [0, 0, 0], 'z', colour, { sides: 18, crease: 0.5, half: false, ...o });
    turn([[0.15, -h], [0.186, -h + 0.006], [R, -h + 0.028], [R, h - 0.028], [0.186, h - 0.008], [0.165, h]], C.tyre, { crease: 0.7 });
    turn([[0.165, h], [0.158, h]], C.red);
    turn([[0.158, h], [0.141, h - 0.003]], C.tyre);
    turn([[0.141, h - 0.003], [0.13, h - 0.003], [0.12, h - 0.024]], C.white, { a: 0 });
    turn([[0.12, h - 0.024], [0.119, 0.02], [0, 0.02]], C.black);
    for (let i = 0; i < 5; i++) {
      const a = Math.PI / 2 + (i * Math.PI * 2) / 5;
      const put = (r, e, z) => [Math.cos(a) * r - Math.sin(a) * e, Math.sin(a) * r + Math.cos(a) * e, z];
      wheel.skin([[0.024, 0.02, 0.066], [0.075, 0.015, 0.063], [0.126, 0.024, 0.052]].map(([r, w2, z]) => [[-w2, z - 0.03], [-w2, z], [w2, z], [w2, z - 0.03]].map(([e, q]) => put(r, e, q))), C.white, { a: 0, crease: 0.4, flip: true, half: false });
    }
    turn([[0.04, 0.04], [0.038, 0.066], [0.018, 0.068]], C.white, { a: 0, sides: 10 });
    turn([[0.018, 0.068], [0.016, 0.078], [0, 0.08]], C.trim, { sides: 8 });
    emit('wheel', wheel.one());
  }

  // Far: the same in fewer faces, its glass and wheels with it, in what takes the car's paint and what doesn't
  {
    const s = skin(true);
    const { trim, tail, wing } = drawn(true);
    const w = wing.one();
    // (brought down this far, the skin's own patch behind the window parts from what's round it: paint under the crack)
    const under = sheet(quarter[0], [0, 1, 2], quarter[1], 0.03, 0.07, 0);
    under.n = normals(under);
    const paint = joined([s.paint, { ...w, tag: new Float32Array(w.p.length / 3).fill(PAINT) }, { ...under, tag: new Float32Array(under.p.length / 3).fill(PAINT) }]);
    emit('far-paint', paint, painted(paint));
    lips(s.all, trim, true);
    trim.mesh(s.cream, CREAMY).mesh(s.dark, C.black);
    const t = tail.one();
    trim.list.push(t);
    for (const k of ['screen', 'deck', 'side']) {
      const m = reduce(pane(k), 14, 0.1, 0.1, k !== 'side');
      unit(m.n);
      trim.mesh(m, C.glass);
    }
    for (const x of [REAR, FRONT]) {
      const z = WHEEL_Z;
      const turn = (rows, colour) => trim.turned(rows, [x, R, z], 'z', colour, { sides: 10, crease: 0.5, half: false });
      turn([[R, -HALF_W], [R, HALF_W], [0.14, HALF_W]], C.tyre);
      turn([[0.14, HALF_W], [0.12, HALF_W - 0.01]], C.rim);
      turn([[0.12, HALF_W - 0.01], [0, HALF_W - 0.02]], C.black);
      for (let i = 0; i < 5; i++) {
        const a = Math.PI / 2 + (i * Math.PI * 2) / 5;
        const put = (r, e) => [x + Math.cos(a) * r - Math.sin(a) * e, R + Math.sin(a) * r + Math.cos(a) * e, z + HALF_W - 0.004];
        trim.skin([[put(0, -0.022), put(0, 0.022)], [put(0.124, -0.024), put(0.124, 0.024)]], C.rim, { flip: true, half: false });
      }
    }
    emit('far-trim', trim.one());
  }
  return out;
}
