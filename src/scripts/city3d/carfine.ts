/*
 * The cars' fine detail (vehicle plan Phase 1): its own chunk, fetched once
 * the city is up (index.ts), so the boot doesn't carry it. `fitCars()` hands
 * cars.ts two things through its `FINE` hook:
 *
 * - `add()`: what every model takes on, the traffic's and the parked cars'
 *   too (cars.ts builds each model again with it, in place): dark wheel
 *   wells inside the arches (you saw daylight through them), the bonnet's
 *   and the boot's shut lines, a fuel flap, side repeaters, a made-up badge
 *   front and back, highlights on the glass, brake discs and calipers
 *   behind the spokes; on desktops a ring on the tyres' sidewalls, the
 *   headlamps' projectors and fog lamps in the front bumper (phones leave
 *   those out).
 * - `fit()`: your own car fitted out (carcabin.ts): see-through glass, the
 *   inside, and you at the wheel.
 */
import * as THREE from 'three';
import { FINE, sized, build, cabinLine, cache, clip, deck, glassTops, lay, pane, screenFoot, topAt, wheelSpots, type Car, type Parts } from './cars';
import { INTERIORS, type V3 } from './carinside';
import type { CarSpec } from './carspec';
import { fitOut } from './carcabin';
import { brakes, inward } from './carparts';

type V2 = [number, number];
const box = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

// (cars.ts's seams and chrome: kept here so the boot's chunk exports two names fewer)
const SEAM = '#1b1830';
const CHROME = '#dcdaf0';
const WELL = '#121019';
const STREAK = '#c9f2ff';
const LENS = '#f6f9ff';
const FUEL = '#26232f';
const DARK = '#1d1b2b';
/** The models with an aerial fin on the roof (the Cruiser's is a rod, cars.ts) */
const FINS = new Set(['hatch', 'ev', 'suv', 'exec', 'limo']);

/* ---------- The traffic's crew (vehicle plan Phase 8) ---------- */

/** A figure and a seat behind the glass: darker than the glass, the seat's headrest a little lighter than the figure */
const FIGURE = '#24485e';
const REST = '#33657c';
/** Who rides in the traffic: the driver, a passenger in the patrol car */
const PASSENGER = new Set(['police']);

/** A point `up` along a seated back leant back by `recline`, `fwd` ahead of it (carinside.ts's) */
const alongBack = (hip: V3, recline: number, up: number, fwd = 0): V2 => [hip[0] - Math.sin(recline) * up + Math.cos(recline) * fwd, hip[1] + Math.cos(recline) * up + Math.sin(recline) * fwd];
/** An ellipse as a polygon */
const oval = (c: V2, rx: number, ry: number, n = 12): V2[] => Array.from({ length: n }, (_, i) => [c[0] + Math.cos((i / n) * Math.PI * 2) * rx, c[1] + Math.sin((i / n) * Math.PI * 2) * ry]);
/** `poly` cut to what's inside the convex outline `conv` */
function within(poly: V2[], conv: V2[]) {
  let area = 0;
  for (let i = 0; i < conv.length; i++) area += conv[i][0] * conv[(i + 1) % conv.length][1] - conv[(i + 1) % conv.length][0] * conv[i][1];
  const sg = Math.sign(area) || 1;
  let out = poly;
  for (let i = 0; i < conv.length && out.length >= 3; i++) {
    const [ax, ay] = conv[i];
    const [bx, by] = conv[(i + 1) % conv.length];
    out = clip(out, ([x, y]) => sg * ((bx - ax) * (y - ay) - (by - ay) * (x - ax)));
  }
  return out.length >= 3 ? out : [];
}

/** The buses' passengers (the polish plan's Phase 6): which side panes carry one (a row with a gap now and then) */
const BUS_SEATS = [true, true, false, true, true, false];
/** The passengers' seat on the bus: their hips over the floor, sat upright */
const BUS_HIP_Y = 0.62;
const BUS_RECLINE = 0.12;
/** The Party Liner's revellers on its open top deck: where each stands (x along, z across as a share of the deck's half width) */
const DECK_CROWD: [number, number][] = [[-1.7, 0.45], [-1.0, -0.4], [-0.3, 0.5], [0.4, -0.35], [0.9, 0.3]];

/**
 * The traffic's crew: the driver behind every window you'd see him through (each side pane, the windscreen, the rear
 * glass), the seats' headrests behind him and in the back. Flat shapes laid just over the glass in the car's detail
 * (no draw of their own), the traffic's only: your cars and the parked ones are built without. The buses carry
 * passengers too: a row of heads and shoulders over the sills of their side panes, and on the Party Liner's open
 * top a crowd standing behind the railings.
 */
function crew(p: Parts, s: CarSpec) {
  const n = INTERIORS[s.id];
  if (!n) return;
  const bus = s.id === 'bus' || s.id === 'partybus';
  const cw = s.W * s.cabinW;
  const round = bus ? 0.05 : 0.055;
  const [rb, rr, fr] = s.cabin;
  const mid: V2 = [(s.cabin[0][0] + s.cabin[3][0] + rr[0] + fr[0]) / 4, (s.cabin[0][1] + s.cabin[3][1] + rr[1] + fr[1]) / 4];
  const head = alongBack(n.hip, n.recline, 0.47);
  const shoulder = alongBack(n.hip, n.recline, 0.31);
  const rest = alongBack(n.hip, n.recline, 0.47, -0.12);
  const rearRest = n.rear ? alongBack([n.rear.x, n.hip[1], 0], n.rear.recline, 0.47, -0.1) : null;
  const twoUp = PASSENGER.has(s.id);
  // Side on: his head, his shoulders and chest, the headrest behind him (and the rear seats'). Where his head would
  // be behind the pillar (a saloon's B pillar), he's drawn a little forward, in the front door's window
  const front = s.panes.reduce((a, b) => (b[1] > a[1] ? b : a));
  const dx = Math.max(0, front[0] + 0.09 - head[0]);
  const fwd = (q: V2): V2 => [q[0] + dx, q[1]];
  const torso: V2[] = [alongBack(n.hip, n.recline, 0.12, -0.09), alongBack(n.hip, n.recline, 0.12, 0.08), alongBack(n.hip, n.recline, 0.33, 0.07), alongBack(n.hip, n.recline, 0.36, 0.0), alongBack(n.hip, n.recline, 0.33, -0.09)].map(fwd);
  const sideShapes: [V2[], string][] = [[oval(fwd(rest), 0.05, 0.065), REST], ...(rearRest ? [[oval(rearRest, 0.05, 0.065), REST] as [V2[], string]] : []), [torso, FIGURE], [oval(fwd(head), 0.07, 0.085), FIGURE]];
  /** A shape laid over a side pane, both sides, a hair further out for each `k` so none is flush with the one under it */
  const onPane = (shape: V2[], pane0: V2[], k: number, col: string) => {
    const cut = within(shape, pane0);
    if (!cut.length) return;
    for (const side of [-1, 1]) {
      const g = new THREE.ShapeGeometry(new THREE.Shape(cut.map(([x, y]) => new THREE.Vector2(side * x, y))));
      if (side < 0) g.rotateY(Math.PI);
      p.detail(g.translate(0, 0, side * (cw / 2 + 0.026 + k * 0.006)), col);
    }
  };
  const inner = cabinLine(s, round + 0.035);
  const paneOf = ([x0, x1]: [number, number]) => {
    let pane0 = clip(clip(inner, ([x]) => x - x0), ([x]) => x1 - x);
    if (s.sill !== undefined) pane0 = clip(pane0, ([, y]) => y - s.sill!);
    return pane0;
  };
  if (!bus) {
    for (const pn of s.panes) {
      const pane0 = paneOf(pn);
      if (pane0.length < 3) continue;
      sideShapes.forEach(([shape, col], k) => onPane(shape, pane0, k, col));
    }
  } else {
    // The passengers: one seated in the middle of most panes, the head and shoulders showing over the sill
    s.panes.forEach((pn, k) => {
      if (!BUS_SEATS[k % BUS_SEATS.length]) return;
      const pane0 = paneOf(pn);
      if (pane0.length < 3) return;
      const hip: V3 = [(pn[0] + pn[1]) / 2 - 0.04, BUS_HIP_Y, 0];
      const body: V2[] = [alongBack(hip, BUS_RECLINE, 0.12, -0.09), alongBack(hip, BUS_RECLINE, 0.12, 0.08), alongBack(hip, BUS_RECLINE, 0.33, 0.07), alongBack(hip, BUS_RECLINE, 0.36, 0.0), alongBack(hip, BUS_RECLINE, 0.33, -0.09)];
      onPane(body, pane0, 0, FIGURE);
      onPane(oval(alongBack(hip, BUS_RECLINE, 0.47), 0.07, 0.085), pane0, 1, FIGURE);
    });
  }
  // The Party Liner's open top: revellers standing on the deck behind its railings (cars.ts EXTRAS partybus), each a
  // flat figure seen from both sides, between the speaker stacks at the back and the canopy's posts at the front
  if (s.id === 'partybus') {
    const deck = s.cabin[1][1];
    const hw = (s.W * s.cabinW) / 2;
    for (const [x, zk] of DECK_CROWD) {
      const legs: V2[] = [[x - 0.05, deck + 0.03], [x + 0.05, deck + 0.03], [x + 0.05, deck + 0.42], [x - 0.05, deck + 0.42]];
      const body: V2[] = [[x - 0.09, deck + 0.42], [x + 0.09, deck + 0.42], [x + 0.11, deck + 0.72], [x + 0.07, deck + 0.78], [x - 0.07, deck + 0.78], [x - 0.11, deck + 0.72]];
      const head = oval([x, deck + 0.88], 0.07, 0.085);
      for (const side of [-1, 1])
        for (const shape of [legs, body, head]) {
          const g = new THREE.ShapeGeometry(new THREE.Shape(shape.map(([px, py]) => new THREE.Vector2(side * px, py))));
          if (side < 0) g.rotateY(Math.PI);
          p.detail(g.translate(0, 0, zk * hw + side * 0.012), FIGURE);
        }
    }
  }
  // Through the windscreen and the rear glass: the parts of him and the seats between the glass's foot and its top
  const through = (a: V2, b: V2, z: number, w: number, y0: number, y1: number, col: string, lift: number) => {
    const lo = Math.max(Math.min(a[1], b[1]) + 0.03, y0);
    const hi = Math.min(Math.max(a[1], b[1]) - 0.03, y1);
    if (hi - lo < 0.03) return;
    const at = (y: number): V2 => {
      const t = (y - a[1]) / (b[1] - a[1]);
      return [a[0] + (b[0] - a[0]) * t, y];
    };
    p.detail(pane(at(hi), at(lo), w, mid, 0, lift).translate(0, 0, z), col);
  };
  const foot = screenFoot(s);
  const z = n.hip[2];
  const tops = glassTops(s);
  // (the headrests first, then him, each a little further out: the streaks on the glass are further out still)
  through(tops.screen, foot, -z, 0.13, rest[1] - 0.065, rest[1] + 0.065, REST, 0.027);
  through(tops.screen, foot, z, 0.3, foot[1], shoulder[1] + 0.03, FIGURE, 0.029);
  through(tops.screen, foot, z, 0.14, head[1] - 0.085, head[1] + 0.085, FIGURE, 0.031);
  if (twoUp) {
    through(tops.screen, foot, -z, 0.3, foot[1], shoulder[1] + 0.03, FIGURE, 0.029);
    through(tops.screen, foot, -z, 0.14, head[1] - 0.085, head[1] + 0.085, FIGURE, 0.031);
  }
  if (s.rearGlass) {
    for (const zz of rearRest ? [z, -z] : [-z]) through(rb, tops.rear, zz, 0.13, (rearRest ?? rest)[1] - 0.065, (rearRest ?? rest)[1] + 0.065, REST, 0.027);
    through(rb, tops.rear, z, 0.14, head[1] - 0.085, head[1] + 0.085, FIGURE, 0.029);
    if (twoUp) through(rb, tops.rear, -z, 0.14, head[1] - 0.085, head[1] + 0.085, FIGURE, 0.029);
  }
}

/** What every model takes on (the traffic's and the parked cars' too) */
function add(p: Parts, s: CarSpec, wheels: boolean, low: boolean, withCrew = false) {
  if (withCrew) crew(p, s);
  const half = s.L / 2;
  const [rb, , fr, fb] = s.cabin;
  const cw = s.W * s.cabinW;
  const bus = s.id === 'bus' || s.id === 'partybus';

  // The wheel wells: a dark liner round the inside of each arch and a dark wall behind the tyre, so the arch
  // is dark inside instead of open to the other side
  const arch = s.r + 0.04;
  const deep = Math.min(0.32, s.W / 2 - 0.02);
  for (const ax of s.axles)
    for (const side of [-1, 1]) {
      const z = side * (s.W / 2 - deep / 2 - 0.01);
      p.detail(inward(new THREE.CylinderGeometry(arch - 0.006, arch - 0.006, deep, 8, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(ax, s.r, z)), WELL);
      p.detail(box(arch * 2 - 0.01, arch + s.r - s.clr, 0.01, ax, (s.clr + s.r + arch) / 2 - 0.004, side * (s.W / 2 - deep - 0.012)), WELL);
    }

  if (!bus) {
    // The bonnet: its shut line across in front of the windscreen and down both sides to the nose
    const bx0 = fb[0] + 0.07;
    const bonnet = deck(s).filter(([x]) => x > bx0 && x < half - 0.04);
    if (half - bx0 > 0.25) {
      const pts: V2[] = [[half - 0.05, topAt(s, half - 0.05)], ...bonnet, [bx0, topAt(s, bx0)]];
      for (const side of [-1, 1]) lay(p, pts, side * (s.W / 2 - 0.075), 0.012, SEAM, 0.004);
      p.detail(box(0.012, 0.012, s.W - 0.15, bx0, topAt(s, bx0) + 0.004, 0), SEAM);
    }
    // The boot lid's, behind the rear window (a saloon's), or the tailgate's across the back over the bumper
    const tx0 = rb[0] - 0.05;
    // (none behind an upright cab: the truck's box, the rig's deck)
    if (tx0 + half > 0.25 && rb[0] !== s.cabin[1][0]) {
      const pts: V2[] = [[tx0, topAt(s, tx0)], ...deck(s).filter(([x]) => x < tx0 && x > -half + 0.04), [-half + 0.05, topAt(s, -half + 0.05)]];
      for (const side of [-1, 1]) lay(p, pts, side * (s.W / 2 - 0.075), 0.012, SEAM, 0.004);
      p.detail(box(0.012, 0.012, s.W - 0.15, tx0, topAt(s, tx0) + 0.004, 0), SEAM);
    }
    p.detail(box(0.012, 0.012, s.W * 0.8, -half - 0.003, s.clr + 0.2, 0), SEAM);
    // The fuel flap on the left rear quarter: a painted square in a seam
    const fx = s.axles[0] + Math.min(0.3, (fb[0] - s.axles[0]) * 0.4);
    const fy = topAt(s, fx) - 0.1;
    p.detail(box(0.08, 0.08, 0.008, fx, fy, -s.W / 2 - 0.002), FUEL);
    p.paint(box(0.064, 0.064, 0.008, fx, fy, -s.W / 2 - 0.008));
    // A shoulder crease down each side under the window line, and a lip round each wheel arch (a thin dark arc
    // just proud of the side)
    const crease = s.top.filter(([x]) => x < half - 0.12 && x > -half + 0.12).map(([x, y]): V2 => [x, y - 0.11]);
    for (const side of [-1, 1]) {
      for (let i = 1; i < crease.length; i++) {
        const [ax, ay] = crease[i - 1];
        const [bx, by] = crease[i];
        const len = Math.hypot(bx - ax, by - ay);
        if (len > 0.05) p.detail(new THREE.BoxGeometry(len, 0.012, 0.006).rotateZ(Math.atan2(by - ay, bx - ax)).translate((ax + bx) / 2, (ay + by) / 2, side * (s.W / 2 + 0.004)), SEAM);
      }
      for (const ax of s.axles) {
        // (the left's drawn at -x and turned round, so it faces out of its side too)
        const cx = side * ax;
        const lip = new THREE.Shape();
        lip.absarc(cx, s.r, arch + 0.022, Math.PI, 0, true);
        lip.lineTo(cx + arch, s.r);
        lip.absarc(cx, s.r, arch, 0, Math.PI, false);
        const g = new THREE.ShapeGeometry(lip, 6);
        if (side < 0) g.rotateY(Math.PI);
        p.detail(g.translate(0, 0, side * (s.W / 2 + 0.006)), SEAM);
      }
    }
    // Side repeaters on the front wings, behind the arches
    const rx = s.axles[1] - arch - 0.07;
    for (const side of [-1, 1]) p.detail(box(0.05, 0.02, 0.01, rx, s.r * 2 + 0.07, side * (s.W / 2 + 0.006)), '#ffad33');
  }

  if (!bus) {
    const tops = glassTops(s);
    const foot = screenFoot(s);
    const roofMid: V2 = [(rb[0] + fb[0] + s.cabin[1][0] + fr[0]) / 4, (rb[1] + fb[1] + s.cabin[1][1] + fr[1]) / 4];
    // The wipers at rest along the windscreen's foot (your own car's sweep, carcabin.ts: these come away with its glass)
    const len = Math.hypot(tops.screen[0] - foot[0], tops.screen[1] - foot[1]) || 1;
    const up = new THREE.Vector3((tops.screen[0] - foot[0]) / len, (tops.screen[1] - foot[1]) / len, 0);
    const out = new THREE.Vector3(up.y, -up.x, 0);
    if ((roofMid[0] - foot[0]) * out.x + (roofMid[1] - foot[1]) * out.y > 0) out.negate();
    const onScreen = new THREE.Matrix4().makeBasis(up, out, new THREE.Vector3().crossVectors(up, out));
    for (const [z0, l] of [[-cw * 0.36, cw * 0.36], [0.03, cw * 0.33]]) {
      const blade = new THREE.BoxGeometry(0.016, 0.01, l).translate(0, 0, l / 2).rotateY(0.09).applyMatrix4(onScreen);
      p.detail(blade.translate(foot[0] + up.x * 0.05 + out.x * 0.036, foot[1] + up.y * 0.05 + out.y * 0.036, onScreen.elements[10] * z0), DARK);
    }
    // The brake lamp across the top of the rear window
    if (s.rearGlass) {
      const at = (t: number): V2 => [rb[0] + (tops.rear[0] - rb[0]) * t, rb[1] + (tops.rear[1] - rb[1]) * t];
      p.detail(pane(at(0.84), at(0.9), 0.17, roofMid, 0, 0.034), '#c8203a');
    }
    // The doors' bottom edges, between the arches (the upright seams are cars.ts's)
    const seams = s.livery ? [] : (s.seams ?? []);
    if (seams.length > 1) {
      const a = Math.max(seams[0], s.axles[0] + arch + 0.02);
      const b = Math.min(seams[seams.length - 1], s.axles[1] - arch - 0.02);
      if (b - a > 0.2) for (const side of [-1, 1]) p.detail(box(b - a, 0.012, 0.012, (a + b) / 2, s.clr + 0.064, side * (s.W / 2 + 0.002)), SEAM);
    }
    // Reflectors low in the back bumper's corners, and the reversing lamps in the tall clusters
    const lz0 = s.W / 2 - Math.min(0.17, s.W * 0.16);
    const tall = (s.lamp ?? 'wide') !== 'slim';
    for (const side of [-1, 1]) {
      p.detail(box(0.02, 0.024, 0.09, -half - 0.054, s.clr + 0.1, side * s.W * 0.4), '#a8172b');
      if (tall) p.detail(box(0.02, 0.03, 0.08, -half - 0.011, s.lightY - 0.03, side * lz0 - side * 0.05), '#efe9da');
    }
    // An aerial fin at the back of the roof
    if (FINS.has(s.id)) {
      const [, rr] = s.cabin;
      const x = rr[0] + 0.14;
      const y = rr[1] + ((x - rr[0]) / (fr[0] - rr[0])) * (fr[1] - rr[1]) - 0.004;
      p.paint(new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(x - 0.08, y), new THREE.Vector2(x + 0.05, y), new THREE.Vector2(x - 0.07, y + 0.045)]), { depth: 0.022, bevelEnabled: false }).translate(0, 0, -0.011));
    }
  }

  // A made-up badge (the city's diamond) on the nose and the tail
  const badgeY = Math.max(s.lightY, s.clr + 0.28);
  for (const end of [-1, 1])
    p.detail(new THREE.BoxGeometry(0.012, 0.04, 0.04).rotateX(Math.PI / 4).translate(end * (half + (end > 0 ? 0.03 : 0.012)), badgeY + (end > 0 ? -0.04 : 0.05), 0), CHROME);

  // Highlights on the glass: two pale bars up the windscreen
  const [, rr] = s.cabin;
  const mid: V2 = [(rb[0] + fb[0] + rr[0] + fr[0]) / 4, (rb[1] + fb[1] + rr[1] + fr[1]) / 4];
  if (!bus) for (const [z, w] of [[cw * 0.16, 0.07], [cw * 0.29, 0.03]] as const) p.detail(pane(glassTops(s).screen, screenFoot(s), w, mid, 0.1, 0.035).translate(0, 0, z), STREAK);

  // The headlamps' projectors and fog lamps low in the front bumper (desktops)
  const lz = s.W / 2 - Math.min(0.17, s.W * 0.16);
  if (!low) {
    for (const z of [lz, -lz]) {
      p.detail(new THREE.CircleGeometry(0.026, 8).rotateY(Math.PI / 2).translate(half + 0.024, s.lightY, z + Math.sign(z) * 0.03), LENS);
      // (a running light under a slim lamp; a divider between a wide one's two lenses)
      const lamp = s.lamp ?? 'wide';
      if (lamp === 'slim') p.detail(box(0.02, 0.012, 0.22, half + 0.008, s.lightY - 0.045, z), LENS);
      else if (lamp === 'wide') p.detail(box(0.024, 0.1, 0.012, half + 0.008, s.lightY, z - Math.sign(z) * 0.045), DARK);
      if (!bus) p.detail(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 8).rotateZ(Math.PI / 2).translate(half + 0.07, s.clr + 0.06, Math.sign(z) * s.W * 0.34), '#fff1c4');
    }
  }

  // Brake discs and calipers behind the spokes, and a ring on each tyre's sidewall (your own car's wheels turn:
  // theirs are fitted to the wheels themselves, carcabin.ts)
  if (wheels) for (const [x, y, z] of wheelSpots(s)) p.details.push(...brakes(s, low).map((g) => g.clone().applyMatrix4(spin(x, y, z))));
}
const spin = (x: number, y: number, z: number) => new THREE.Matrix4().makeRotationY(z < 0 ? Math.PI : 0).setPosition(x, y, z);

/**
 * Hand the cars their fine detail (index.ts, once the city is up): every model built again with it, in place; your
 * cars in the scene fitted out. `compile` readies a fitted car's shaders, `sky` draws the fixed shadows again (the
 * parked cars')
 */
export function fitCars(low: boolean, compile: (o: THREE.Object3D) => unknown, sky: { invalidateShadows(): void }, scene: THREE.Object3D) {
  const o = { low, ready: (obj: THREE.Object3D) => void compile(obj) };
  FINE.add = (p, s, wheels, withCrew) => add(p, s, wheels, low, withCrew);
  FINE.fit = (car) => fitOut(car, o);
  for (const [key, g] of cache) {
    const [, wheels, withCrew, own] = key.split(':');
    const n = build(g.spec.id, wheels === 'true', '', withCrew === 'true');
    if (own !== 'true') sized(n);
    for (const k of ['paint', 'detail', 'glow'] as const) {
      // (disposed first: the renderer lets the old buffers go, then uploads the new ones on the next draw)
      g[k]?.dispose();
      g[k]?.copy(n[k]!);
    }
  }
  // Your cars already made (the garage's turntable's)
  scene.traverse((g) => void (g.userData.car && fitOut(g.userData.car as Car, o)));
  sky.invalidateShadows();
}
