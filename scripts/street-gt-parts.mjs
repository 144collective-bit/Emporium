// The Street GT's own parts (street-gt.mjs puts them on its body): the nose's grille and lamps, the tail's, the wing,
// the gills, the engine and the wheels. All made up: no make's lamps, grille or badge. Car space, the right half.
const mix = (a, b, t) => a + (b - a) * t;

export function parts({ nose, C, Kit, body, door, lay, at, MOUTH, INTAKE, TAIL, BACK, R, HALF_W, S0, S1 }) {
  const kits = { head: new Kit(), tail: new Kit(), 'wing-paint': new Kit(), 'wing-stripe': new Kit(), 'wing-trim': new Kit(), panels: new Kit(), wheel: new Kit() };
  const { head, tail, panels, wheel } = kits;
  const half = (poly) => poly.map(([a, b]) => [Math.max(0, a), b]).filter((q, i, l) => q[0] > 0 || l[(i + l.length - 1) % l.length][0] > 0 || l[(i + 1) % l.length][0] > 0);

  /* ---------- The nose ---------- */

  // Dark behind it, set back in the mouth
  const face = (z) => 1.142 - 0.36 * z * z;
  const onFace = (out) => (z, y, o) => [face(z) + out + o, y, z];
  body.plate(half(MOUTH), onFace(0), 0.01, C.black, { bevel: 0.0001 });
  // (and further back, wider: nothing's seen past it under the bonnet's lip)
  body.plate(half(MOUTH.map(([z, y]) => [Math.min(z, 0.42), y + (y > 0.35 ? 0.03 : -0.02)])), onFace(-0.04), 0.01, C.black, { bevel: 0.0001 });
  body.plate(half(INTAKE), (z, y, o) => [nose(z, y) - 0.04 + o, y, z], 0.01, C.black, { bevel: 0.0001 });
  // Bars from lamp to lamp, and a plain red one down their middle (no badge: a shape there is soon some make's)
  for (const y of [0.322, 0.349, 0.376]) body.skin(Array.from({ length: 9 }, (_, i) => (i / 8) * 0.262).map((z) => [[0.018, -0.0045], [0.034, -0.003], [0.034, 0.003], [0.018, 0.0045]].map(([o, u]) => [face(z) + o, y + u - z * 0.012, z])), C.chrome, { crease: 0.4 });
  body.plate([[0, 0.312], [0.013, 0.312], [0.019, 0.322], [0.019, 0.376], [0.013, 0.386], [0, 0.386]], onFace(0.043), 0.03, C.black, { bevel: 0.003 });
  body.plate([[0, 0.32], [0.009, 0.32], [0.009, 0.378], [0, 0.378]], onFace(0.047), 0.01, C.engine, { bevel: 0.003 });
  // Two lamps a side, cut on a slant, in one bright surround
  body.plate([[0.262, 0.312], [0.272, 0.368], [0.29, 0.38], [0.425, 0.39], [0.436, 0.38], [0.434, 0.33], [0.415, 0.31]], onFace(0.026), 0.03, C.chrome, { bevel: 0.004 });
  for (const q of [[[0.275, 0.32], [0.283, 0.366], [0.345, 0.372], [0.34, 0.32]], [[0.35, 0.32], [0.355, 0.373], [0.425, 0.379], [0.424, 0.334], [0.411, 0.32]]]) {
    body.plate(q, onFace(0.0275), 0.004, C.black, { bevel: 0.0005 });
    const [cz, cy] = q.reduce(([a, b], [c, d]) => [a + c / q.length, b + d / q.length], [0, 0]);
    head.plate(q.map(([z, y]) => [mix(cz, z, 0.86), mix(cy, y, 0.82)]), onFace(0.034), 0.008, C.white, { bevel: 0.004 });
  }
  // The intake's bars, and a round lamp each side of it
  for (const y of [0.195, 0.232]) body.skin(Array.from({ length: 6 }, (_, i) => (i / 5) * 0.19).map((z) => [[-0.03, -0.004], [-0.006, -0.003], [-0.006, 0.003], [-0.03, 0.004]].map(([o, u]) => [nose(z, y) + o, y + u, z])), C.steel, { crease: 0.4 });
  {
    const [z, y] = [0.315, 0.208];
    const x = at.nose(z, y);
    body.turned([[0.031, -0.02], [0.031, 0.004], [0.027, 0.008], [0.0235, 0.005]], [x, y, z], 'x', C.chrome, { crease: 0.5 });
    body.turned([[0.0235, 0.004], [0, 0.004]], [x, y, z], 'x', C.black);
    head.turned([[0.021, 0.004], [0.019, 0.0085], [0.01, 0.0115], [0, 0.0125]], [x, y, z], 'x', C.white, { crease: 1.2 });
  }
  // The blade under its chin
  {
    const line = Array.from({ length: 12 }, (_, i) => (i / 11) * 0.43);
    const edge = line.map((z) => [Math.min(1.235, 1.225 - 0.28 * z ** 3) + 0.018, z]);
    body.plate([[0.98, 0], ...edge, [0.98, 0.43]], (x, z, o) => [x, 0.066 + o, z], 0.014, C.black, { bevel: 0.004, back: true });
  }

  /* ---------- The tail ---------- */

  const tailX = (z) => mix(at.tail(0.05, 0.352), at.tail(0.4, 0.352), Math.min(1, (z / 0.4) ** 2));
  const onTail = (out) => (z, y, o) => [tailX(z) + 0.034 - (y - 0.37) * 0.02 - out - o, y, z];
  body.plate(half(TAIL), onTail(0), 0.01, C.black, { bevel: 0.0001 });
  // (a bright line round it)
  {
    const pts = half(TAIL);
    const a = pts.findIndex((q, i) => q[0] > 0 && pts[(i + pts.length - 1) % pts.length][0] === 0);
    const line = [...pts.slice(a), ...pts.slice(0, a)].filter((q) => q[0] > 0);
    const full = [[0, line[0][1]], ...line, [0, line.at(-1)[1]]];
    const even = [full[0]];
    for (let i = 1; i < full.length; i++) {
      const n = Math.max(1, Math.round(Math.hypot(full[i][0] - full[i - 1][0], full[i][1] - full[i - 1][1]) / 0.03));
      for (let k = 1; k <= n; k++) even.push([0, 1].map((c) => mix(full[i - 1][c], full[i][c], k / n)));
    }
    body.tube(even.map(([z, y]) => [at.tail(z + 0.012, y < 0.42 ? 0.355 : 0.497) + 0.004, y, z]), 0.0045, C.chrome, { sides: 6, steps: 90, half: false });
  }
  // Two blades of light a side, one over the other, slanted at their inner ends
  for (const [y0, y1, z0] of [[0.388, 0.419, 0.13], [0.438, 0.469, 0.105]]) {
    const q = [[z0, y0], [z0 - 0.014, y1], [0.392, y1], [0.399, (y0 + y1) / 2 + 0.004], [0.39, y0]];
    const wide = q.map(([z, y], i) => [z + (i < 2 ? -0.008 : 0.006), y + (y > (y0 + y1) / 2 + 0.005 ? 0.005 : y < (y0 + y1) / 2 - 0.005 ? -0.005 : 0)]);
    const cut = (poly) => {
      // (its long sides in steps, to lie round the car's corner)
      const out = [];
      poly.forEach((a, i) => {
        const b = poly[(i + 1) % poly.length];
        const n = Math.max(1, Math.round(Math.abs(b[0] - a[0]) / 0.05));
        for (let k = 0; k < n; k++) out.push([mix(a[0], b[0], k / n), mix(a[1], b[1], k / n)]);
      });
      return out;
    };
    body.plate(cut(wide), onTail(0.01), 0.012, C.steel, { bevel: 0.003 });
    tail.plate(cut(q), onTail(0.017), 0.01, C.red, { bevel: 0.005 });
  }
  // The plate, blank but for a bar
  {
    const x = Math.min(at.tail(0.02, 0.285), at.tail(0.11, 0.285), at.tail(0.11, 0.26)) - 0.002;
    body.plate([[0, 0.246], [0.108, 0.246], [0.108, 0.31], [0, 0.31]], (z, y, o) => [x - o + (0.31 - y) * 0.25, y, z], 0.03, C.trim, { bevel: 0.003 });
    body.plate([[0, 0.252], [0.1, 0.252], [0.1, 0.304], [0, 0.304]], (z, y, o) => [x - 0.003 - o + (0.31 - y) * 0.25, y, z], 0.004, C.white, { bevel: 0.002 });
    body.plate([[0, 0.27], [0.075, 0.27], [0.075, 0.286], [0, 0.286]], (z, y, o) => [x - 0.0045 - o + (0.31 - y) * 0.25, y, z], 0.003, C.trim, { bevel: 0.0005 });
  }
  // Under it: a dark ramp with fins, and two pipes a side
  body.skin([[-1.14, 0.206], [-1.1, 0.165], [-0.94, 0.1]].map(([x, y]) => [[x, y, 0], [x, y, 0.4]]), C.black, { flip: true });
  body.skin([[-1.14, 0.206], [-1.1, 0.165], [-0.94, 0.1]].map(([x, y]) => [[x, y, 0], [x, y, 0.4]]), C.black);
  for (const z of [0.05, 0.15, 0.345]) body.box([-1.06, 0.155, z], [0.17, 0.07, 0.01], C.trim, { rz: -0.32 });
  for (const z of [0.213, 0.281]) {
    const p = [-1.175, 0.168, z];
    body.turned([[0.0225, 0.05], [0.0225, 0], [0.0275, 0], [0.0275, 0.03], [0.021, 0.036], [0.021, 0.2]], p, 'x', C.chrome, { crease: 0.5 });
    body.turned([[0.0225, 0.03], [0, 0.03]].reverse(), p, 'x', C.black);
  }
  // The skirt under the side
  {
    const xs = Array.from({ length: 15 }, (_, i) => mix(-0.5, 0.54, i / 14));
    body.skin([[-0.02, 0.121], [0.006, 0.119], [0.008, 0.108], [-0.004, 0.092], [-0.06, 0.09]].map(([o, y]) => xs.map((x) => [x, y, at.side(x, 0.126) + o])), C.black, { crease: 0.5 });
  }
  panels.box([0.02, 0.098, 0], [1.95, 0.012, 0.8], C.black, { bevel: 0.001 });

  /* ---------- Its sides ---------- */

  // Gills behind the front wheel
  for (const x of [0.33, 0.366, 0.402]) {
    const q = [[x, 0.325], [x + 0.022, 0.425], [x + 0.042, 0.425], [x + 0.02, 0.325]];
    const mid = at.side(x + 0.02, 0.375);
    const lean = (at.side(x + 0.02, 0.42) - at.side(x + 0.02, 0.33)) / 0.09;
    const on = (out) => (a, y, o) => [a, y, mid + (y - 0.375) * lean + out + o];
    body.plate(q, on(0.0015), 0.01, C.black, { bevel: 0.0015 });
    body.plate([q[0], q[1], [q[1][0] + 0.005, 0.425], [q[0][0] + 0.005, 0.325]], on(0.007), 0.016, C.chrome, { bevel: 0.0015 });
  }
  // The door's pull, and a round mirror on a stalk
  {
    const z = at.side(-0.33, 0.47);
    door.box([-0.332, 0.47, z + 0.008], [0.085, 0.013, 0.01], C.chrome, { bevel: 0.004 });
    for (const x of [-0.366, -0.298]) door.box([x, 0.47, z + 0.002], [0.012, 0.011, 0.016], C.chrome);
    const m = [0.165, 0.563, at.side(0.165, 0.505) + 0.04];
    door.tube([[0.2, 0.507, m[2] - 0.052], [0.19, 0.53, m[2] - 0.034], [0.172, 0.55, m[2] - 0.01]], 0.0065, C.chrome, { sides: 7 });
    door.turned([[0.0325, -0.012], [0.034, 0], [0.031, 0.022], [0.022, 0.042], [0.008, 0.054], [0, 0.056]], m, 'x', C.chrome, { crease: 0.9 });
    door.turned([[0, -0.0095], [0.0325, -0.012]], m, 'x', C.steel, { crease: 0.3 });
  }
  // Slats over the back window
  for (let i = 0; i < 6; i++) {
    const x = -0.585 - i * 0.055;
    const w = mix(0.283, 0.248, i / 5);
    const line = Array.from({ length: 7 }, (_, k) => (k / 6) * w);
    body.skin([[0.02, 0.004], [0.016, 0.0135], [-0.03, 0.024], [-0.031, 0.02], [0.02, 0.004]].map(([o, u]) => line.map((z) => [x + o, lay.back(z, x + o) + u, z])), C.trim, { crease: 0.4 });
    body.add(Float32Array.from([[0.02, 0.004], [0.016, 0.0135], [-0.03, 0.024], [-0.031, 0.02]].flatMap(([o, u]) => [x + o, lay.back(w, x + o) + u, w])), Uint32Array.from([0, 1, 2, 0, 2, 3]), C.trim);
  }
  for (const z of [0.05, 0.215]) body.skin([-0.562, -0.7, -0.88].map((x) => [[z - 0.006, 0.0225], [z + 0.006, 0.0225]].map(([q, u]) => [x, lay.back(q, x) + u, q])), C.trim, { flip: true });
  // Bonnet pins, and the filler on its deck
  for (const [x, z] of [[1.06, 0.2]]) body.turned([[0.012, -0.004], [0.012, 0.004], [0.008, 0.006], [0, 0.006]], [x, at.top(x, z), z], 'y', C.chrome, { sides: 14 });

  /* ---------- The wing ---------- */

  {
    const foil = [[-1.04, 0.655], [-1.05, 0.664], [-1.09, 0.671], [-1.15, 0.679], [-1.195, 0.691], [-1.196, 0.686], [-1.15, 0.667], [-1.09, 0.656], [-1.05, 0.651], [-1.04, 0.655]];
    const span = (z0, z1, n) => Array.from({ length: n + 1 }, (_, i) => mix(z0, z1, i / n)).map((z) => foil.map(([x, y]) => [x + z * z * 0.12, y, z]));
    kits['wing-paint'].skin(span(0, S0, 1), C.white, { flip: true, crease: 0.5 }).skin(span(S1, 0.385, 6), C.white, { flip: true, crease: 0.5 });
    kits['wing-stripe'].skin(span(S0, S1, 2), C.white, { flip: true, crease: 0.5 });
    const t = kits['wing-trim'];
    t.plate([[-1.215, 0.7], [-1.2, 0.625], [-1.06, 0.62], [-1.005, 0.655], [-1.05, 0.69]], (x, y, o) => [x + 0.018, y, 0.394 + o], 0.012, C.black, { bevel: 0.003, back: true });
    for (const z of [0.21]) t.plate([[-1.13, 0.53], [-1.045, 0.53], [-1.065, 0.6], [-1.075, 0.65], [-1.14, 0.659], [-1.125, 0.6]], (x, y, o) => [x, y, z + 0.007 + o], 0.014, C.trim, { bevel: 0.003, back: true });
  }

  /* ---------- The engine, standing up out of the bonnet ---------- */

  {
    const [X0, X1] = [0.48, 0.755];
    const xs = [0, 1, 2, 3].map((i) => X0 + 0.036 + i * 0.066);
    body.box([(X0 + X1) / 2, 0.355, 0], [X1 - X0 + 0.02, 0.12, 0.24], C.trim, { bevel: 0.01 });
    // The covers, ribbed, leant out; bolted down; the leads to them
    const lean = 0.5;
    const on = (x, u, w) => [x, 0.42 + Math.cos(lean) * u - Math.sin(lean) * w, 0.138 + Math.sin(lean) * u + Math.cos(lean) * w];
    body.box(on((X0 + X1) / 2, 0.018, 0), [X1 - X0, 0.05, 0.085], C.engine, { bevel: 0.012, rx: lean });
    for (const w of [-0.018, 0, 0.018]) body.box(on((X0 + X1) / 2, 0.0445, w), [X1 - X0 - 0.045, 0.005, 0.006], C.chrome, { bevel: 0.0015, rx: lean });
    for (const x of [X0 + 0.012, X1 - 0.012]) for (const w of [-0.028, 0.028]) body.turned([[0.005, -0.004], [0.005, 0.004], [0, 0.005]], on(x, 0.043, w), 'y', C.brass, { sides: 8 });
    for (const [i, x] of xs.entries()) {
      body.tube([[x, 0.375, 0.178], [x - 0.006, 0.368, 0.213], [x - 0.026, 0.338, 0.23], [x - 0.05 - i * 0.004, 0.318, 0.226]], 0.0125, C.chrome, { sides: 8, half: false });
      body.tube([[x + 0.012, 0.398, 0.186], [x + 0.02, 0.44, 0.2], [x + 0.008, 0.476, 0.16], [mix(x, 0.46, 0.5), 0.47, 0.09]], 0.0035, C.brass, { sides: 5, half: false });
    }
    body.tube([[X1 - 0.02, 0.322, 0.222], [0.6, 0.32, 0.226], [X0 - 0.03, 0.318, 0.22]], 0.017, C.steel, { sides: 8, half: false });
    // The blower's case, ribbed, on its manifold
    body.box([0.605, 0.44, 0], [0.235, 0.05, 0.12], C.steel, { bevel: 0.01 });
    const ring = (x, w, y0, y1, k = 0.35) => Array.from({ length: 13 }, (_, i) => {
      const a = -Math.PI / 2 + (i / 12) * Math.PI;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      return [x, (y0 + y1) / 2 + Math.sign(s) * Math.abs(s) ** k * ((y1 - y0) / 2), Math.abs(c) ** k * w];
    });
    const tube = (list, colour, o) => body.skin(list, colour, { crease: 0.6, ...o });
    tube([[0.488, 0.06], [0.494, 0.068], [0.722, 0.068], [0.728, 0.06]].map(([x, w]) => ring(x, w, 0.463, 0.524)), C.chrome);
    for (const x of [0.488, 0.728]) body.skin([ring(x, 0.06, 0.463, 0.524), ring(x, 0.0001, 0.49, 0.4902)], C.chrome, { flip: x < 0.6, crease: 0.3 });
    for (let i = 0; i < 7; i++) tube([[0, 0.0705], [0.003, 0.0725], [0.009, 0.0725], [0.012, 0.0705]].map(([o, w]) => ring(0.513 + i * 0.031 + o, w, 0.461, 0.5265)), C.steel);
    // The hat: a wide mouth forward, three red flaps in it
    const hat = [[0.478, 0.05, 0.53, 0.556], [0.492, 0.068, 0.524, 0.57], [0.56, 0.078, 0.523, 0.584], [0.69, 0.083, 0.523, 0.589], [0.735, 0.086, 0.521, 0.592]];
    tube(hat.map(([x, w, a, b]) => ring(x, w, a, b, 0.5)), C.chrome);
    body.skin([ring(0.478, 0.05, 0.53, 0.556, 0.5), ring(0.478, 0.0001, 0.543, 0.5431, 0.5)], C.chrome, { flip: true, crease: 0.3 });
    tube([ring(0.735, 0.086, 0.521, 0.592, 0.5), ring(0.739, 0.083, 0.524, 0.589, 0.5), ring(0.735, 0.079, 0.528, 0.585, 0.5)], C.chrome, { crease: 1 });
    tube([ring(0.735, 0.079, 0.528, 0.585, 0.5), ring(0.69, 0.077, 0.529, 0.583, 0.5)], C.black);
    body.skin([ring(0.69, 0.077, 0.529, 0.583, 0.5), ring(0.69, 0.0001, 0.556, 0.5561, 0.5)], C.black);
    for (const z of [0, 0.049]) {
      body.turned([[0.0225, 0], [0.0225, 0.014], [0.019, 0.016], [0.018, 0.012]], [0.695, 0.5565, z], 'x', C.steel, { sides: 18 });
      body.turned([[0.0185, 0.009], [0, 0.009]], [0.695, 0.5565, z], 'x', C.engine, { sides: 18 });
      body.box([0.706, 0.5565, z], [0.004, 0.003, 0.036], C.brass, { bevel: 0.001 });
    }
    // Its belt, round two wheels
    for (const [y, r] of [[0.493, 0.036], [0.362, 0.044]]) {
      body.turned([[r, -0.002], [r + 0.003, -0.002], [r + 0.003, 0.03], [r, 0.03]], [0.765, y, 0], 'x', C.steel);
      body.turned([[r, 0.03], [r * 0.7, 0.026], [r * 0.45, 0.026], [r * 0.4, 0.036], [0, 0.037]], [0.765, y, 0], 'x', C.chrome, { crease: 0.4 });
    }
    {
      const [a, b] = [[0.493, 0.0405], [0.362, 0.0485]];
      const t = Math.asin((b[1] - a[1]) / (a[0] - b[0]));
      const line = [...Array.from({ length: 9 }, (_, i) => mix(Math.PI / 2, -t, i / 8)).map((q) => [a[0] + Math.sin(q) * a[1], Math.cos(q) * a[1]]), ...Array.from({ length: 11 }, (_, i) => mix(-t, -Math.PI / 2, i / 10)).map((q) => [b[0] + Math.sin(q) * b[1], Math.cos(q) * b[1]])];
      const strip = (o) => line.map(([y, z]) => [0.768 + o, y, z]);
      const inn = line.map(([y, z], i) => [0.768 + 0.024, mix(y, i < 9 ? a[0] : b[0], 0.1), z * 0.9]);
      body.skin([strip(0), strip(0.024), inn], C.tyre, { crease: 0.4 });
    }
    // The bulkhead behind it, under the windscreen (leant: dead upright, it's edge on from over the car, and dots of it come through the bonnet)
    {
      const zs = Array.from({ length: 12 }, (_, i) => (i / 11) * 0.4);
      body.skin([zs.map((z) => [0.37, at.top(0.37, z) - 0.018, z]), zs.map((z) => [0.47, 0.3, z])], C.trim, { flip: true });
    }
    // The radiator's top across the front of the bay, and its hoses
    body.box([0.84, 0.42, 0], [0.03, 0.14, 0.5], C.steel, { bevel: 0.006 });
    body.box([0.84, 0.488, 0], [0.036, 0.018, 0.52], C.trim, { bevel: 0.005 });
    body.tube([[0.77, 0.43, 0.11], [0.8, 0.45, 0.13], [0.825, 0.45, 0.14]], 0.013, C.tyre, { half: false });
  }

  /* ---------- A wheel: a fat tyre with a red line, a deep dish, five broad spokes ---------- */

  {
    const [h, o] = [HALF_W, { half: false }];
    const turn = (rows, colour, more) => wheel.turned(rows, [0, 0, 0], 'z', colour, { sides: 40, crease: 0.5, ...o, ...more });
    turn([[0.12, -h], [0.172, -h], [0.186, -h + 0.01], [R, -h + 0.028], [R, -0.036]], C.tyre, { crease: 0.9 });
    // (its tread: three grooves round it)
    for (const g of [-0.036, -0.004, 0.028]) turn([[R, g], [R - 0.004, g + 0.001], [R - 0.004, g + 0.007], [R, g + 0.008]], C.black), turn([[R, g + 0.008], [R, g > 0.02 ? h - 0.028 : g + 0.032]], C.tyre);
    turn([[R, h - 0.028], [0.186, h - 0.01], [0.174, h], [0.165, h]], C.tyre, { crease: 0.9 });
    turn([[0.165, h], [0.1645, h + 0.0012], [0.1605, h + 0.0012], [0.16, h]], C.red);
    turn([[0.16, h], [0.142, h - 0.003], [0.138, h - 0.008]], C.tyre, { crease: 0.9 });
    turn([[0.141, h - 0.012], [0.141, h - 0.001], [0.137, h + 0.002], [0.131, h - 0.002], [0.129, h - 0.012], [0.121, h - 0.018], [0.118, 0.012]], C.white, { a: 0, crease: 0.8 });
    turn([[0.119, 0.012], [0, 0.012]], C.black);
    turn([[0.098, 0.014], [0.098, 0.022], [0.05, 0.022]], C.steel);
    turn([[0.05, 0.022], [0.048, 0.034], [0, 0.034]], C.trim);
    // A spoke: broad at the hub, waisted, broad again where it meets the rim; its face hollowed
    const line = [[0.026, 0.02, 0.066], [0.05, 0.0165, 0.067], [0.08, 0.0145, 0.062], [0.105, 0.0165, 0.055], [0.1235, 0.0245, 0.05]];
    for (let i = 0; i < 5; i++) {
      const a = Math.PI / 2 + (i * Math.PI * 2) / 5;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const put = (r, e, z) => [c * r - s * e, s * r + c * e, z];
      const rows = line.map(([r, w, z]) => [[-w, z - 0.03], [-w, z - 0.004], [-w + 0.003, z], [-w * 0.55, z], [-w * 0.42, z - 0.005], [w * 0.42, z - 0.005], [w * 0.55, z], [w - 0.003, z], [w, z - 0.004], [w, z - 0.03]].map(([e, q]) => put(r, e, q)));
      wheel.skin(rows, C.white, { a: 0, crease: 0.4, flip: true, ...o });
      const b = a + Math.PI / 5;
      wheel.turned([[0.0062, 0.05], [0.0062, 0.066], [0.0045, 0.069], [0, 0.069]], [Math.cos(b) * 0.029, Math.sin(b) * 0.029, 0], 'z', C.steel, { sides: 6, crease: 0.3, ...o });
    }
    turn([[0.041, 0.03], [0.041, 0.058], [0.037, 0.063], [0.019, 0.0665]], C.white, { a: 0, sides: 30 });
    turn([[0.019, 0.066], [0.018, 0.077], [0.014, 0.081], [0, 0.082]], C.trim, { sides: 20 });
    turn([[0.0085, 0.0822], [0.008, 0.084], [0, 0.0842]], C.red, { sides: 14 });
    // Its back, dark
    turn([[0, -0.02], [0.12, -0.02], [0.12, -h]], C.black);
  }
  return kits;
}
