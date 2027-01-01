/*
 * The city's cars, at real proportions in Degen's cartoon style: chunky
 * extruded bodies with rounded edges, a painted cabin with blacked-out
 * window frames and glass, light clusters with bezels, grilles, door seams
 * and handles, fat tyres on spoked rims and black bumpers, so the ink
 * outlines pick out every panel. Each model has its own touches (the hatch's
 * roof spoiler, the Cruiser's chrome, the Street GT's stripes, scoop and
 * wing, the Hauler's flares and light bar, the van's ladder and stripe, the
 * bus's doors and roof pods), and so do the three the garage sells: the
 * Street Thunder muscle car (hood scoop, fastback, flared arches, a black
 * stripe), the Big Rover SUV (roof rails and light bar, bull bar, running
 * boards, a spare wheel on the back door) and the Hyper Comet supercar (a
 * wedge with a tall wing on end plates, side intakes, a splitter and four
 * exhausts).
 *
 * 1 tile is about 1.8 m (Degen is about one tile tall): a hatch is about
 * 4 m long, 1.8 m wide and 1.7 m tall, a bus about 10 m long and 3 m tall.
 * Lanes are 1.7 tiles wide (layout.ts).
 *
 * Models point along +x (the front), y up, z across; the origin is on the
 * ground under the middle of the car. Each model is two geometries: `paint`
 * (one colour, set per car) and `detail` (tyres, rims, glass, bumpers,
 * plates, in vertex colours), so a fleet costs two draw calls per model.
 * The bus's windows are a third (`glow`), lit at night. Head- and taillights
 * are spots (`head`, `tail`) for the caller's own light meshes.
 *
 * `wheels: false` leaves the tyres out of `detail` (for a car whose wheels
 * turn: build them from `wheelGeometry()` at `wheelSpots()`).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bare, fx, lit, mergeMeshes, moving, toon } from './kit';
import { addLodSwitch } from './lod';

import { CAR_SCALE, DRAWN as CARS, DRAWN_FIFTH_WHEEL as FIFTH_WHEEL, DRAWN_TRAILER as TRAILER, type CarId, type CarSpec } from './carspec';
import type { Degen } from './character';
import type { CarState, DriveInput } from './drive-sim';
export { CARS, CAR_SCALE, PAINTS } from './carspec';
export type { CarId, CarSpec };
type V2 = [number, number];

/* ---------- Colours ---------- */

const TYRE = '#17151f';
const RIM = '#c9c4e6';
const TRIM = '#2a2838';
export const GLASS = '#5cc8e8';
const PLATE = '#f3f2f7';
const CHROME = '#dcdaf0';
const SEAM = '#1b1830';
/** A shut line: a thin groove in a darker shade of the car's own paint (how dark: its share of the paint's colour) */
export const GROOVE = 'groove';
const GROOVE_SHADE = 0.6;
const HEAD = '#fff4c2';
const TAIL = '#e8233a';
const AMBER = '#ffad33';
export const BLACKOUT = '#1d1b2b';
/** The models with a plain black bumper (the working ones; the rest wear theirs in the body's colour) */
const BUMPERS: Partial<Record<CarId, true>> = { pickup: true, van: true, bus: true, offroad: true, truck: true, rig: true, partybus: true };

/* ---------- Each model's own touches ---------- */

const EXTRAS: Partial<Record<CarId, (p: Parts, s: CarSpec) => void>> = {
  hatch(p, s) {
    // Roof spoiler over the hatch, a rear wiper, roof bars
    if (p.has('spoiler')) p.paint(box(0.16, 0.04, s.W * 0.8, -0.96, 0.878, 0));
    p.detail(box(0.02, 0.02, 0.18, -0.985, 0.7, 0.05), TRIM);
    for (const z of [-1, 1]) p.detail(box(0.75, 0.03, 0.03, -0.4, 0.905, z * s.W * 0.3), TRIM);
  },
  sedan(p, s) {
    // Chrome along the window line and the boot lid, a roof aerial, a boot lip
    for (const z of [-1, 1]) p.detail(box(1.38, 0.022, 0.012, -0.15, 0.58, z * (s.W * 0.43 + 0.006)), CHROME);
    p.detail(box(0.02, 0.03, s.W * 0.5, -1.31, 0.5, 0), CHROME);
    if (p.has('spoiler')) p.paint(box(0.12, 0.03, s.W * 0.86, -1.22, 0.59, 0));
    p.detail(box(0.012, 0.22, 0.012, -0.42, 0.94, 0.15), TRIM);
  },
  coupe(p, s) {
    // Rear wing on two posts, with end plates
    if (p.has('spoiler')) {
      p.paint(box(0.22, 0.035, s.W * 0.9, -1.1, 0.68, 0));
      for (const z of [-1, 1]) p.detail(box(0.24, 0.1, 0.02, -1.1, 0.66, z * s.W * 0.45), TRIM);
      for (const z of [-0.3, 0.3]) p.detail(box(0.05, 0.15, 0.04, -1.08, 0.59, z), TRIM);
    }
    // Side intakes behind the doors, a bonnet scoop, a front splitter and a rear diffuser
    for (const z of [-1, 1]) p.detail(box(0.3, 0.09, 0.02, -0.68, 0.36, z * (s.W / 2 + 0.006)), BLACKOUT);
    p.paint(box(0.3, 0.06, 0.26, 0.72, 0.52, 0));
    p.detail(box(0.02, 0.04, 0.2, 0.88, 0.53, 0), BLACKOUT);
    if (p.has('splitter')) p.detail(box(0.12, 0.025, s.W * 0.96, 1.22, 0.085, 0), BLACKOUT);
    if (p.has('diffuser')) for (const z of [-0.3, -0.1, 0.1, 0.3]) p.detail(box(0.18, 0.06, 0.015, -1.18, 0.13, z * s.W * 0.9), BLACKOUT);
    // Twin racing stripes, nose to tail over the cabin
    for (const z of [-0.09, 0.09]) stripe(p, s, z, 0.09, PLATE);
  },
  pickup(p, s) {
    // The open bed: a dark liner inside raised rails, a toolbox across the front of it
    p.detail(box(1.12, 0.012, s.W - 0.16, -0.86, 0.752, 0), '#3a3550');
    for (const z of [-1, 1]) p.paint(box(1.18, 0.07, 0.07, -0.86, 0.785, z * (s.W / 2 - 0.035)));
    p.paint(box(0.07, 0.07, s.W, -1.44, 0.785, 0));
    p.detail(box(0.22, 0.16, s.W - 0.12, -0.42, 0.83, 0), CHROME);
    for (const z of [-0.2, 0.2]) p.detail(box(0.04, 0.02, 0.1, -0.31, 0.9, z), TRIM);
    // Push bar on the nose, fender flares over every wheel, mud flaps, a light bar on the cab
    for (const y of [0.33, 0.47]) p.detail(box(0.05, 0.045, s.W * 0.7, 1.53, y, 0), TRIM);
    for (const x of [-0.18, 0.18]) p.detail(box(0.06, 0.26, 0.05, 1.5, 0.5, x * s.W), TRIM);
    for (const ax of s.axles) for (const z of [-1, 1]) p.detail(flare(s, ax, z), TRIM);
    for (const z of [-1, 1]) p.detail(box(0.02, 0.2, 0.2, s.axles[0] - s.r - 0.08, 0.16, z * (s.W / 2 - 0.1)), TRIM);
    p.detail(box(0.08, 0.06, s.W * 0.7, 0.05, 1.08, 0), TRIM);
    for (const z of [-0.27, -0.09, 0.09, 0.27]) p.detail(box(0.02, 0.045, 0.1, 0.1, 1.08, z * s.W), HEAD);
  },
  van(p, s) {
    // Sliding-door rail and its seams, a roof rack with a ladder, a cargo stripe, rear doors
    for (const z of [-1, 1]) {
      const zz = z * (s.W * 0.49 + 0.012);
      p.detail(box(1.1, 0.025, 0.02, -0.45, 1.02, zz), TRIM);
      for (const x of [-1.0, 0.1]) p.groove(box(0.007, 0.6, 0.012, x, 0.7, zz));
      p.detail(box(1.45, 0.09, 0.012, -0.575, 0.86, z * (s.W * 0.49 + 0.016)), '#ff2fb9');
      p.detail(box(1.45, 0.04, 0.012, -0.575, 0.78, z * (s.W * 0.49 + 0.016)), '#00c2ff');
    }
    for (const x of [-1.0, -0.4, 0.2]) p.detail(box(0.05, 0.05, s.W * 0.9, x, 1.25, 0), TRIM);
    for (const z of [-1, 1]) p.detail(box(1.3, 0.04, 0.04, -0.4, 1.28, z * s.W * 0.42), TRIM);
    // The ladder on the rack
    for (const z of [-0.12, 0.12]) p.detail(box(1.2, 0.025, 0.025, -0.4, 1.32, z), CHROME);
    for (let k = 0; k < 6; k++) p.detail(box(0.02, 0.02, 0.24, -0.95 + k * 0.22, 1.32, 0), CHROME);
    // Rear: a split in the doors, two handles, a step
    p.groove(box(0.012, 0.55, 0.007, -s.L / 2 - 0.006, 0.95, 0));
    for (const z of [-0.06, 0.06]) p.detail(box(0.03, 0.03, 0.08, -s.L / 2 - 0.015, 0.95, z), CHROME);
    p.detail(box(0.16, 0.05, s.W * 0.5, -s.L / 2 - 0.05, 0.16, 0), TRIM);
  },
  bus(p, s) {
    // Destination sign over the windscreen, stripes along the sides
    p.glow(box(0.02, 0.14, s.W * 0.6, s.L / 2 + 0.012, 1.5, 0));
    for (const z of [-1, 1]) {
      p.detail(box(s.L - 0.4, 0.06, 0.012, 0, 0.8, z * (s.W * 0.495 + 0.008)), '#f3f2f7');
      p.detail(box(s.L - 0.4, 0.03, 0.012, 0, 0.74, z * (s.W * 0.495 + 0.008)), '#ffd23f');
    }
    // Two doors on the kerb side (+z): glass panels in dark frames
    // (the front one ahead of the front wheel's arch: it hung over it)
    for (const x of [2.46, -0.2]) {
      p.detail(box(0.62, 1.0, 0.014, x, 0.68, s.W / 2 + 0.01), BLACKOUT);
      for (const dx of [-0.15, 0.15]) p.detail(box(0.25, 0.85, 0.012, x + dx, 0.7, s.W / 2 + 0.018), GLASS);
    }
    // Roof pods (air conditioning), a ladder at the back, mirrors on long arms
    for (const x of [-1.3, 0.9]) {
      p.paint(box(0.9, 0.14, s.W * 0.6, x, 1.73, 0));
      p.detail(box(0.6, 0.02, s.W * 0.4, x, 1.81, 0), TRIM);
    }
    for (const z of [-1, 1]) {
      p.detail(box(0.25, 0.03, 0.03, s.L / 2 + 0.1, 1.45, z * (s.W / 2 - 0.02)), TRIM);
      p.detail(box(0.05, 0.22, 0.08, s.L / 2 + 0.22, 1.32, z * (s.W / 2 + 0.02)), TRIM);
    }
  },
  muscle(p, s) {
    // A hood scoop on the long bonnet, with a dark mouth facing forward
    p.paint(box(0.36, 0.075, 0.3, 0.92, topAt(s, 0.92) + 0.02, 0));
    p.detail(box(0.02, 0.05, 0.24, 1.105, topAt(s, 0.92) + 0.025, 0), BLACKOUT);
    // Flared arches over the fat tyres, a lip on the boot, a wide black stripe nose to tail
    for (const ax of s.axles) for (const z of [-1, 1]) p.paint(flare(s, ax, z));
    if (p.has('spoiler')) p.paint(box(0.1, 0.05, s.W * 0.8, -1.32, 0.64, 0));
    stripe(p, s, 0, 0.2, BLACKOUT);
    // Side pipes' heat shields under the doors
    if (p.has('skirts')) for (const z of [-1, 1]) p.detail(box(0.9, 0.05, 0.05, -0.05, s.clr + 0.03, z * (s.W / 2 + 0.03)), CHROME);
  },
  suv(p, s) {
    const half = s.L / 2;
    // Roof rails on short feet, and a light bar across the front of the roof
    for (const z of [-1, 1]) {
      const zz = z * s.W * 0.33;
      p.detail(box(1.5, 0.035, 0.035, -0.45, 1.165, zz), TRIM);
      for (const x of [-1.1, 0.2]) p.detail(box(0.06, 0.04, 0.045, x, 1.135, zz), TRIM);
    }
    p.detail(box(0.08, 0.07, s.W * 0.72, 0.38, 1.16, 0), TRIM);
    for (let k = -2; k <= 2; k++) p.detail(box(0.02, 0.045, 0.1, 0.425, 1.16, k * 0.16), HEAD);
    // A bull bar on the nose: two uprights, two rails, mounts to the bumper
    for (const z of [-0.27, 0.27]) {
      p.detail(box(0.05, 0.38, 0.05, half + 0.12, 0.45, z), TRIM);
      p.detail(box(0.1, 0.04, 0.04, half + 0.06, 0.3, z), TRIM);
    }
    for (const y of [0.36, 0.6]) p.detail(box(0.05, 0.05, s.W * 0.74, half + 0.12, y, 0), TRIM);
    // Running boards, mud flaps behind the back wheels
    for (const z of [-1, 1]) {
      if (p.has('skirts')) p.detail(box(1.1, 0.04, 0.1, 0, s.clr - 0.03, z * (s.W / 2 + 0.03)), TRIM);
      p.detail(box(0.02, 0.2, 0.2, s.axles[0] - s.r - 0.08, 0.2, z * (s.W / 2 - 0.1)), TRIM);
    }
    // The spare wheel on the back door, on a bracket, its rim facing out
    p.detail(box(0.06, 0.3, 0.1, -half - 0.03, 0.84, -0.22), TRIM);
    p.details.push(
      wheelGeometry(s)
        .rotateY(-Math.PI / 2)
        .translate(-half - s.tw / 2 - 0.03, 0.86, -0.22)
    );
  },
  super(p, s) {
    const half = s.L / 2;
    // A tall rear wing on two posts, with end plates
    if (p.has('spoiler')) {
      p.paint(box(0.26, 0.035, s.W * 0.98, -1.12, 0.8, 0));
      for (const z of [-1, 1]) p.detail(box(0.3, 0.14, 0.02, -1.12, 0.78, z * s.W * 0.49), TRIM);
      for (const z of [-0.28, 0.28]) p.detail(box(0.05, 0.32, 0.04, -1.1, 0.63, z), TRIM);
    }
    // Louvres over the engine, side intakes behind the doors, scoops on the haunches
    for (const x of [-0.78, -0.86, -0.94, -1.02]) p.detail(box(0.03, 0.012, 0.5, x, topAt(s, x) + 0.006, 0), BLACKOUT);
    for (const z of [-1, 1]) {
      p.detail(box(0.26, 0.09, 0.016, -0.7, 0.33, z * (s.W / 2 + 0.002)), BLACKOUT);
      p.paint(box(0.3, 0.05, 0.14, -0.6, topAt(s, -0.6) + 0.01, z * 0.42));
      p.detail(box(0.02, 0.035, 0.1, -0.44, topAt(s, -0.6) + 0.015, z * 0.42), BLACKOUT);
    }
    // A front splitter wider than the nose, canards, a rear diffuser
    if (p.has('splitter')) p.detail(box(0.16, 0.025, s.W + 0.08, half + 0.04, s.clr + 0.02, 0), BLACKOUT);
    for (const z of [-1, 1]) p.detail(box(0.12, 0.015, 0.1, half - 0.05, 0.22, z * (s.W / 2 + 0.04)), BLACKOUT);
    if (p.has('diffuser')) for (const z of [-0.3, -0.1, 0.1, 0.3]) p.detail(box(0.2, 0.08, 0.015, -half, 0.13, z * s.W * 0.9), BLACKOUT);
  },
  // Vehicle plan Phase 6
  classic(p, s) {
    const half = s.L / 2;
    // Chrome bumpers under the plates with overriders, a chrome spear down each side, a bonnet ornament
    for (const end of [-1, 1]) {
      p.detail(box(0.08, 0.05, s.W + 0.06, end * (half + 0.045), s.clr + 0.022, 0), CHROME);
      for (const z of [-0.3, 0.3]) p.detail(box(0.05, 0.12, 0.05, end * (half + 0.07), s.clr + 0.07, z), CHROME);
    }
    // (between the arches)
    const [ra, fa] = s.axles;
    const arch = s.r + 0.1;
    for (const z of [-1, 1]) p.detail(box(fa - ra - arch * 2, 0.02, 0.012, (ra + fa) / 2, 0.42, z * (s.W / 2 + 0.012)), CHROME);
    p.detail(box(0.1, 0.035, 0.025, half - 0.12, topAt(s, half - 0.12) + 0.02, 0), CHROME);
    // Tail fins over the rear wings, a round lamp in each tip
    for (const z of [-1, 1]) {
      const fin = new THREE.Shape([new THREE.Vector2(-half + 0.02, 0.57), new THREE.Vector2(-half + 0.55, 0.57), new THREE.Vector2(-half + 0.04, 0.75)]);
      p.paint(new THREE.ExtrudeGeometry(fin, { depth: 0.05, bevelEnabled: false }).translate(0, 0, z * (s.W / 2 - 0.04) - 0.025));
      p.detail(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 10).rotateZ(Math.PI / 2).translate(-half + 0.02, 0.69, z * (s.W / 2 - 0.04)), TAIL);
    }
  },
  offroad(p, s) {
    const half = s.L / 2;
    // A light bar on the roof's front edge, four round lamps; a roof rack with a can strapped on
    p.detail(box(0.08, 0.06, s.W * 0.8, 0.3, 1.35, 0), TRIM);
    for (const k of [-1.5, -0.5, 0.5, 1.5]) p.detail(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 10).rotateZ(Math.PI / 2).translate(0.35, 1.35, k * 0.17), HEAD);
    for (const z of [-1, 1]) p.detail(box(1.2, 0.03, 0.03, -0.42, 1.33, z * s.W * 0.38), TRIM);
    for (const x of [-0.95, -0.42, 0.1]) p.detail(box(0.03, 0.03, s.W * 0.8, x, 1.33, 0), TRIM);
    p.detail(box(0.22, 0.14, 0.12, -0.8, 1.42, 0.2), '#c43a2f');
    // The snorkel up the right wing beside the bonnet, its intake facing forward
    p.detail(new THREE.CylinderGeometry(0.03, 0.03, 0.54, 8).translate(0.95, 0.97, s.W / 2 + 0.04), TRIM);
    p.detail(box(0.12, 0.07, 0.07, 0.99, 1.25, s.W / 2 + 0.04), TRIM);
    // A steel bumper with a winch and two uprights, flares over every wheel, mud flaps
    p.detail(box(0.1, 0.12, s.W + 0.04, half + 0.07, s.clr + 0.12, 0), TRIM);
    p.detail(box(0.08, 0.08, 0.26, half + 0.15, s.clr + 0.12, 0), '#3e3a4c');
    for (const z of [-0.22, 0.22]) p.detail(box(0.05, 0.36, 0.05, half + 0.1, s.clr + 0.32, z), TRIM);
    p.detail(box(0.05, 0.05, s.W * 0.66, half + 0.1, s.clr + 0.48, 0), TRIM);
    for (const ax of s.axles) for (const z of [-1, 1]) p.detail(flare(s, ax, z), TRIM);
    for (const z of [-1, 1]) p.detail(box(0.02, 0.2, 0.2, s.axles[0] - s.r - 0.09, s.clr - 0.06, z * (s.W / 2 - 0.1)), TRIM);
    // Rock sliders under the doors (the kit's skirts take their place)
    if (p.has('skirts')) for (const z of [-1, 1]) p.detail(box(1.0, 0.05, 0.08, 0, s.clr - 0.02, z * (s.W / 2 + 0.02)), TRIM);
    // The spare wheel on the tailgate
    p.details.push(
      wheelGeometry(s)
        .rotateY(-Math.PI / 2)
        .translate(-half - s.tw / 2 - 0.03, 0.62, 0)
    );
  },
  ev(p, s) {
    const half = s.L / 2;
    // The grille closed over in the paint, a light strip across the nose and a light bar across the tail
    p.paint(box(0.03, 0.17, s.W * 0.47, half + 0.012, 0.335, 0));
    p.detail(box(0.02, 0.015, s.W * 0.38, half + 0.012, 0.43, 0), '#c8fbff');
    p.detail(box(0.02, 0.02, s.W * 0.86, -half - 0.01, 0.48, 0), '#ff2b4a');
    // A glass roof, and the charging flap on the left front wing
    const [, rr, fr] = s.cabin;
    lay(p, [[rr[0] + 0.08, rr[1] + 0.002], [fr[0] - 0.08, fr[1] - 0.002]], 0, s.W * s.cabinW * 0.7, '#24334a');
    p.detail(box(0.07, 0.06, 0.008, 0.82, topAt(s, 0.82) - 0.09, -(s.W / 2 + 0.004)), TRIM);
    p.detail(box(0.02, 0.02, 0.008, 0.82, topAt(s, 0.82) - 0.09, -(s.W / 2 + 0.009)), '#00eaff');
  },
  exec(p, s) {
    const half = s.L / 2;
    // Chrome along the window line and the sills, a tall chrome grille, a little ornament on the bonnet
    for (const z of [-1, 1]) {
      p.detail(box(1.76, 0.022, 0.012, -0.15, 0.6, z * (s.W * 0.43 + 0.006)), CHROME);
      p.detail(box(2.1, 0.03, 0.012, 0.05, s.clr + 0.12, z * (s.W / 2 + 0.006)), CHROME);
    }
    p.detail(box(0.02, 0.16, s.W * 0.42, half + 0.006, 0.4, 0), CHROME);
    p.detail(box(0.06, 0.06, 0.02, half - 0.08, topAt(s, half - 0.08) + 0.03, 0), CHROME);
  },
  // The Neon Mile's (docs/strip-plan.md Phase 5): the stretch limo and the open-top party bus
  limo(p, s) {
    const half = s.L / 2;
    // Chrome along the window line and the sills, the grille and the ornament, as the town car's; the windows dark
    for (const z of [-1, 1]) {
      p.detail(box(3.2, 0.022, 0.012, -0.2, 0.6, z * (s.W * 0.43 + 0.006)), CHROME);
      p.detail(box(3.8, 0.03, 0.012, 0.0, s.clr + 0.12, z * (s.W / 2 + 0.006)), CHROME);
    }
    p.detail(box(0.02, 0.16, s.W * 0.42, half + 0.006, 0.4, 0), CHROME);
    p.detail(box(0.06, 0.06, 0.02, half - 0.08, topAt(s, half - 0.08) + 0.03, 0), CHROME);
    // A low roof fin of lights along the middle of the roof, a little flag mount on each front wing
    const [, rr, fr] = s.cabin;
    p.detail(box(fr[0] - rr[0] - 0.4, 0.025, 0.1, (rr[0] + fr[0]) / 2, rr[1] + 0.012, 0), '#d6c9ff');
    for (const z of [-1, 1]) p.detail(box(0.03, 0.12, 0.03, half - 0.35, topAt(s, half - 0.35) + 0.06, z * (s.W / 2 - 0.08)), CHROME);
  },
  partybus(p, s) {
    const [, rr, fr] = s.cabin;
    const deck = rr[1];
    const half = s.L / 2;
    const hw = (s.W * s.cabinW) / 2;
    // The top deck's floor, then railings round it: posts, a top rail in chrome, a lit band just under it
    p.paint(box(fr[0] - rr[0] - 0.02, 0.03, hw * 2 - 0.04, (rr[0] + fr[0]) / 2, deck + 0.015, 0));
    const rail = deck + 0.5;
    for (let x = rr[0] + 0.1; x <= fr[0] - 0.05; x += 0.55)
      for (const z of [-1, 1]) p.detail(box(0.035, rail - deck, 0.035, x, (deck + rail) / 2, z * (hw - 0.03)), CHROME);
    for (const z of [-1, 1]) {
      p.detail(box(fr[0] - rr[0], 0.035, 0.04, (rr[0] + fr[0]) / 2, rail, z * (hw - 0.03)), CHROME);
      p.glow(box(fr[0] - rr[0], 0.05, 0.02, (rr[0] + fr[0]) / 2, rail - 0.1, z * (hw - 0.012)));
      // Neon stripes down the body's sides, magenta over cyan
      p.detail(box(s.L - 0.5, 0.05, 0.012, 0, 0.82, z * (s.W * 0.495 + 0.008)), '#ff3fd2');
      p.detail(box(s.L - 0.5, 0.03, 0.012, 0, 0.75, z * (s.W * 0.495 + 0.008)), '#2ef2ff');
    }
    for (const x of [rr[0] + 0.02, fr[0] - 0.02]) p.detail(box(0.035, 0.035, hw * 2 - 0.06, x, rail, 0), CHROME);
    // A canopy over the front third on four posts, its edge lit
    const c0 = fr[0] - 1.6;
    for (const x of [c0, fr[0] - 0.08]) for (const z of [-1, 1]) p.detail(box(0.04, 0.62, 0.04, x, deck + 0.81, z * (hw - 0.06)), TRIM);
    p.paint(box(fr[0] - c0 + 0.1, 0.05, hw * 2, (c0 + fr[0]) / 2, deck + 1.13, 0));
    p.glow(box(0.02, 0.06, hw * 2, fr[0] + 0.03, deck + 1.13, 0));
    // The DJ's booth under it, speaker stacks at the back corners
    p.detail(box(0.5, 0.36, 0.7, fr[0] - 0.5, deck + 0.2, 0), TRIM);
    p.glow(box(0.02, 0.06, 0.6, fr[0] - 0.76, deck + 0.3, 0));
    for (const z of [-1, 1]) {
      p.detail(box(0.32, 0.5, 0.3, rr[0] + 0.3, deck + 0.26, z * (hw - 0.22)), '#1d1b2b');
      p.detail(new THREE.CylinderGeometry(0.09, 0.09, 0.012, 12).rotateZ(Math.PI / 2).translate(rr[0] + 0.46, deck + 0.34, z * (hw - 0.22)), '#5a566e');
    }
    // The destination board says nothing: lit plain
    p.glow(box(0.02, 0.14, s.W * 0.6, half + 0.012, 1.3, 0));
  },
  // Vehicle plan Phase 8: the traffic's own
  police(p, s) {
    const half = s.L / 2;
    const cw = s.W * s.cabinW;
    const [, rr, , fb] = s.cabin;
    // The light bar across the roof: a dark base, a blue lens on the left and a magenta on the right (dark until
    // life.ts lights them: `BAR`), a chrome divider between
    const bx = BAR.x;
    p.detail(box(0.17, 0.035, cw * 0.84, bx, rr[1] + 0.017, 0), TRIM);
    for (const [z, c] of [[-1, '#26306a'], [1, '#5c1f62']] as const) p.detail(box(BAR.w, BAR.h, BAR.d, bx, BAR.y, z * BAR.z), c);
    p.detail(box(0.1, 0.05, 0.03, bx, BAR.y, 0), CHROME);
    // A push bar on the nose, a spotlight by the windscreen on the driver's side, two aerials on the boot
    for (const z of [-0.26, 0.26]) p.detail(box(0.05, 0.3, 0.05, half + 0.09, 0.36, z), TRIM);
    p.detail(box(0.05, 0.05, s.W * 0.6, half + 0.09, 0.47, 0), TRIM);
    p.detail(box(0.05, 0.04, 0.04, half + 0.05, 0.26, 0.24), TRIM);
    p.detail(box(0.05, 0.04, 0.04, half + 0.05, 0.26, -0.24), TRIM);
    p.detail(new THREE.CylinderGeometry(0.035, 0.035, 0.07, 10).rotateZ(Math.PI / 2).translate(fb[0] - 0.08, fb[1] + 0.16, -(cw / 2 + 0.05)), CHROME);
    for (const z of [-0.2, 0.2]) p.detail(box(0.012, 0.3, 0.012, -1.1, 0.72, z), TRIM);
  },
  truck(p, s) {
    const half = s.L / 2;
    const [x0, x1, y1] = s.box!;
    const y0 = topAt(s, x0);
    // The box's rails top and bottom, a band along each side with a made-up mark (the city's diamond), marker lights
    for (const z of [-1, 1]) {
      const zz = z * (s.W / 2 + 0.012);
      p.detail(box(x1 - x0 + 0.02, 0.04, 0.02, (x0 + x1) / 2, y1 - 0.02, zz), TRIM);
      p.detail(box(x1 - x0 + 0.02, 0.06, 0.02, (x0 + x1) / 2, y0 + 0.03, zz), TRIM);
      p.detail(box(x1 - x0 - 0.3, 0.12, 0.012, (x0 + x1) / 2, y0 + 0.36, z * (s.W / 2 + 0.008)), '#ff2fb9');
      p.detail(box(x1 - x0 - 0.3, 0.05, 0.012, (x0 + x1) / 2, y0 + 0.25, z * (s.W / 2 + 0.008)), '#00c2ff');
      p.detail(new THREE.BoxGeometry(0.012, 0.22, 0.22).rotateX(Math.PI / 4).translate(0, (y0 + y1) / 2 + 0.12, 0).rotateY(Math.PI / 2).translate(-0.6, 0, z * (s.W / 2 + 0.01)), '#00c2ff');
      for (const x of [x0 + 0.1, (x0 + x1) / 2, x1 - 0.1]) p.detail(box(0.05, 0.03, 0.012, x, y0 + 0.1, z * (s.W / 2 + 0.024)), AMBER);
      // The side guard between the wheels and the fuel tank under the cab
      p.detail(box(s.axles[1] - s.axles[0] - s.r * 2 - 0.4, 0.04, 0.02, (s.axles[0] + s.axles[1]) / 2 - 0.1, s.clr + 0.02, z * (s.W / 2 - 0.02)), TRIM);
    }
    p.detail(new THREE.CylinderGeometry(0.11, 0.11, 0.5, 12).rotateZ(Math.PI / 2).translate(0.5, s.clr + 0.05, -(s.W / 2 - 0.05)), CHROME);
    // The roller shutter at the back: its frame, its slats, a handle; a step under it, mud flaps
    p.detail(box(0.02, y1 - y0 - 0.08, s.W - 0.08, -half - 0.008, (y0 + y1) / 2, 0), TRIM);
    p.detail(box(0.02, y1 - y0 - 0.16, s.W - 0.2, -half - 0.016, (y0 + y1) / 2 - 0.02, 0), '#d8d6e4');
    for (let k = 1; k < 9; k++) p.detail(box(0.012, 0.012, s.W - 0.2, -half - 0.028, y0 + 0.06 + ((y1 - y0 - 0.16) * k) / 9, 0), SEAM);
    p.detail(box(0.03, 0.03, 0.16, -half - 0.04, y0 + 0.2, 0), CHROME);
    p.detail(box(0.18, 0.04, s.W * 0.6, -half - 0.06, s.clr + 0.06, 0), TRIM);
    for (const z of [-1, 1]) p.detail(box(0.02, 0.22, 0.22, s.axles[0] - s.r - 0.1, s.clr + 0.02, z * (s.W / 2 - 0.12)), TRIM);
    // A wind deflector on the cab's roof, a sun visor over the windscreen, amber cab lights
    const [, rr, fr] = s.cabin;
    p.paint(new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(rr[0] + 0.05, rr[1]), new THREE.Vector2(fr[0] - 0.05, fr[1]), new THREE.Vector2(rr[0] + 0.12, y1 + 0.02)]), { depth: s.W * 0.86, bevelEnabled: false }).translate(0, 0, -s.W * 0.43));
    p.detail(box(0.14, 0.03, s.W * 0.9, fr[0] + 0.05, fr[1] - 0.04, 0), TRIM);
    for (const z of [-0.3, 0, 0.3]) p.detail(box(0.03, 0.025, 0.06, fr[0] + 0.1, fr[1] - 0.02, z), AMBER);
  },
  rig(p, s) {
    const half = s.L / 2;
    const [rb, rr, fr] = s.cabin;
    // A big chrome grille on the long nose, a sun visor, air horns and amber cab lights on the roof
    p.detail(box(0.03, 0.42, s.W * 0.5, half + 0.012, 0.6, 0), CHROME);
    for (let k = 0; k < 5; k++) p.detail(box(0.035, 0.015, s.W * 0.46, half + 0.016, 0.42 + k * 0.08, 0), TRIM);
    p.detail(box(0.16, 0.03, s.W * 0.92, fr[0] + 0.06, fr[1] - 0.03, 0), TRIM);
    for (const z of [-0.3, -0.15, 0, 0.15, 0.3]) p.detail(box(0.03, 0.025, 0.06, fr[0] + 0.12, fr[1] - 0.01, z), AMBER);
    for (const z of [-0.18, 0.18]) p.detail(new THREE.CylinderGeometry(0.025, 0.04, 0.22, 8).rotateZ(Math.PI / 2).translate(0.05, rr[1] + 0.05, z), CHROME);
    // Two exhaust stacks up the back of the cab, fuel tanks and steps under the doors
    for (const z of [-1, 1]) {
      p.detail(new THREE.CylinderGeometry(0.04, 0.04, 1.4, 10).translate(rb[0] - 0.06, 1.42, z * (s.W / 2 - 0.08)), CHROME);
      p.detail(new THREE.CylinderGeometry(0.11, 0.11, 0.4, 12).rotateZ(Math.PI / 2).translate(0.26, s.clr + 0.12, z * (s.W / 2 + 0.01)), '#9a96b8');
      for (const y of [0.32, 0.56]) p.detail(box(0.24, 0.03, 0.12, 0.62, y, z * (s.W / 2 + 0.03)), TRIM);
    }
    // The fifth wheel on the deck over the rear axle, the deck's plate, mudguards over the rear wheels
    p.detail(new THREE.CylinderGeometry(0.3, 0.3, 0.06, 14).translate(FIFTH_WHEEL, topAt(s, FIFTH_WHEEL) + 0.03, 0), '#3e3a4c');
    p.detail(box(1.1, 0.012, s.W - 0.1, -0.92, topAt(s, -0.92) + 0.006, 0), '#3a3550');
    for (const z of [-1, 1]) p.detail(box(s.r * 2.6, 0.04, 0.3, s.axles[0], topAt(s, s.axles[0]) + 0.02, z * (s.W / 2 - 0.15)), TRIM);
  },
};

/** The patrol car's light bar's two lenses (cars.ts draws them dark, life.ts lays the lit ones over them, a touch bigger) */
export const BAR = { x: -0.13, w: 0.12, h: 0.045, d: 0.3, y: 0.91, z: 0.19 };
/** How far in the bar's lenses stand on the built patrol car, as a share of `BAR.z` (the cabin leans in: `warpOf()`) */
export const barLean = () => {
  const v = { x: BAR.x, y: BAR.y, z: BAR.z };
  warpOf(CARS.police)(v);
  return v.z / BAR.z;
};

/* ---------- Building ---------- */

/** A box; one that runs across the car is cut into strips, so it bends round the nose and tail with the body (`warpOf()`) */
function box(w: number, h: number, d: number, x: number, y: number, z: number) {
  return new THREE.BoxGeometry(w, h, d, 1, 1, d > 0.3 ? Math.ceil(d / 0.22) : 1).translate(x, y, z);
}

/**
 * An outline in the side view (x, y), pushed out `depth` across the car, centred. `round`
 * rounds its long edges off (the outline stays the same size seen from the side).
 */
export function extrude(shape: THREE.Shape, depth: number, round = 0, steps = 1, segs = 1) {
  const core = depth - round * 2;
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: core,
    steps,
    bevelEnabled: round > 0,
    bevelThickness: round,
    bevelSize: round,
    bevelOffset: -round,
    bevelSegments: segs,
    curveSegments: 10,
  });
  return g.translate(0, 0, -core / 2);
}

/* ---------- The shape (docs/vehicle-plan.md Phase 10: a more realistic design) ---------- */

/**
 * Each model's shape past its side outline: how far its nose and its tail bow round in plan (the corners pulled
 * back and in, as far as the overhang past the wheels lets them), how much narrower the cabin is at the roof than at
 * the window line (the tumblehome), and how round the corners of its outline are seen from the side (the body's,
 * the roof's)
 */
const SHAPE: Record<CarId, [nose: number, tail: number, tumble: number, corner: number, roof: number]> = {
  hatch: [0.13, 0.08, 0.13, 0.06, 0.08],
  sedan: [0.13, 0.1, 0.14, 0.06, 0.09],
  coupe: [0.16, 0.11, 0.17, 0.07, 0.1],
  pickup: [0.08, 0.02, 0.08, 0.04, 0.05],
  van: [0.08, 0.03, 0.05, 0.05, 0.06],
  bus: [0.05, 0.04, 0.03, 0.04, 0.06],
  muscle: [0.12, 0.09, 0.16, 0.05, 0.09],
  suv: [0.1, 0.05, 0.09, 0.05, 0.06],
  super: [0.2, 0.1, 0.2, 0.08, 0.1],
  exec: [0.13, 0.1, 0.14, 0.06, 0.09],
  classic: [0.12, 0.1, 0.15, 0.07, 0.1],
  offroad: [0.05, 0.03, 0.06, 0.03, 0.04],
  ev: [0.16, 0.09, 0.15, 0.08, 0.1],
  police: [0.13, 0.1, 0.14, 0.06, 0.09],
  truck: [0.06, 0, 0, 0.04, 0.05],
  rig: [0.08, 0, 0, 0.05, 0.05],
  limo: [0.13, 0.1, 0.14, 0.06, 0.09],
  partybus: [0.05, 0.04, 0, 0.04, 0.06],
};
/** How round the body's long edges are (the shoulders and the sills), and in how many steps */
export const BODY_ROUND = 0.055;
/** Phones (the low tier's trim, `initFarCars()`): the rounding in two steps for three, the body cut across in two strips for four */
let trim = false;
export const roundSegs = () => (trim ? 2 : 3);
/** The buses' edges, and every cabin's */
export const roundOf = (s: CarSpec) => (s.id === 'bus' || s.id === 'partybus' ? 0.05 : BODY_ROUND);
export const CABIN_ROUND = 0.055;
export const cabinRoundOf = (s: CarSpec) => (s.id === 'bus' || s.id === 'partybus' ? 0.05 : CABIN_ROUND);

/** How far a corner of an outline is cut back along each of its edges for a rounding of `r` */
function setback(a: V2, b: V2, c: V2, r: number) {
  return Math.min(r, Math.hypot(a[0] - b[0], a[1] - b[1]) * 0.45, Math.hypot(c[0] - b[0], c[1] - b[1]) * 0.45);
}
/** An outline with its corners rounded off (`r(i)` each one's rounding, 0 to leave it sharp); `closed`: the last joins the first */
function rounded(pts: V2[], r: (i: number) => number, closed = false, n = 3): V2[] {
  const out: V2[] = [];
  const m = pts.length;
  for (let i = 0; i < m; i++) {
    const b = pts[i];
    const a = pts[(i + m - 1) % m];
    const c = pts[(i + 1) % m];
    const d = (closed || (i > 0 && i < m - 1)) && r(i) > 0 ? setback(a, b, c, r(i)) : 0;
    const la = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
    const lc = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1;
    // (a corner that barely turns stays as it is)
    const turn = Math.abs((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) / (la * lc);
    if (d < 0.008 || turn < 0.06) {
      out.push(b);
      continue;
    }
    const p0: V2 = [b[0] + ((a[0] - b[0]) / la) * d, b[1] + ((a[1] - b[1]) / la) * d];
    const p1: V2 = [b[0] + ((c[0] - b[0]) / lc) * d, b[1] + ((c[1] - b[1]) / lc) * d];
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      const u = 1 - t;
      out.push([u * u * p0[0] + 2 * u * t * b[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * b[1] + t * t * p1[1]]);
    }
  }
  return out;
}

const decks = new Map<CarSpec, V2[]>();
/**
 * The lower body's outline over the wheels, front to rear, its corners rounded: up the nose from the chin, along the
 * bonnet, the window line and the boot, down the tail (`s.top` is its corners; `topAt()` reads this)
 */
export function profile(s: CarSpec): V2[] {
  let line = decks.get(s);
  if (!line) {
    const half = s.L / 2;
    const chin = 0.05;
    const r = SHAPE[s.id][3];
    const pts: V2[] = [[half - chin, s.clr], [half, s.clr + chin], ...s.top.filter(([x, y], i) => !(i === 0 && x === half && y <= s.clr + chin)), [-half, s.clr + chin], [-half + chin, s.clr]];
    decks.set(s, (line = rounded(pts, (i) => (i === 1 || i === pts.length - 2 ? 0.02 : r))));
  }
  return line;
}
/** The part of the outline you'd lay a stripe along: from the top of the nose to the top of the tail */
export function deck(s: CarSpec): V2[] {
  const y0 = s.top[0][1] - 0.015;
  const y1 = s.top[s.top.length - 1][1] - 0.015;
  const line = profile(s);
  const a = line.findIndex(([, y]) => y >= y0);
  let b = line.length - 1;
  while (b > a && line[b][1] < y1) b--;
  return line.slice(a, b + 1);
}
/** The cabin's outline with the roof's corners rounded (`s.cabin` is its four corners), or that outline brought in by `d` */
export function cabinLine(s: CarSpec, d: number | number[] = 0): V2[] {
  const r = Math.max(0.015, SHAPE[s.id][4] - (typeof d === 'number' ? d : Math.max(...d)));
  return rounded(d ? inset(s.cabin, d) : s.cabin, (i) => (i === 1 || i === 2 ? r : 0), true, 4);
}
/**
 * Where the windscreen's and the rear window's surrounds stop short of the roof: the roof's corner is rounded, so a
 * pane laid along the cabin's front or back from the corner itself would stand proud of it
 */
export function glassTops(s: CarSpec): { screen: V2; rear: V2 } {
  const [rb, rr, fr, fb] = s.cabin;
  const r = SHAPE[s.id][4];
  const along = (from: V2, to: V2, d: number): V2 => {
    const len = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
    return [from[0] + ((to[0] - from[0]) / len) * d, from[1] + ((to[1] - from[1]) / len) * d];
  };
  return { screen: along(fr, fb, Math.max(0, setback(rr, fr, fb, r) * 0.8 - 0.03)), rear: along(rr, rb, Math.max(0, setback(rb, rr, fr, r) * 0.8 - 0.03)) };
}

const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
/**
 * A model's shape in plan and from the front, as a bend of the space it's drawn in (everything built square on the
 * side outline, then bent: the body, the glass, the lamps and every detail keep their places on one another): the
 * nose and the tail bow round past the wheels (their corners pulled back and in; nothing moves between the arches,
 * so the wheels, the doors and the inside stay where they're measured), and the cabin leans in from the window line
 * to the roof
 */
export function warpOf(s: CarSpec) {
  const [nb, tb, tum] = SHAPE[s.id];
  const half = s.L / 2;
  const hw = s.W / 2;
  const arch = s.r + 0.04;
  const x1 = s.axles[1] + arch;
  const x0 = s.axles[0] - arch;
  const nose = Math.min(nb, (half - x1) * 0.4);
  const tail = Math.min(tb, (half + x0) * 0.4);
  const [rb, rr, fr, fb] = s.cabin;
  const roof = Math.max(rr[1], fr[1]);
  // (the faces of the nose and the tail lean back over the bumpers, which stand furthest out)
  const yb = s.clr + 0.17;
  const lean = (y: number, top: number) => Math.min(1.2, Math.max(0, (y - yb) / Math.max(0.05, top - yb)));
  const [noseY, tailY] = [s.top[0][1], s.top[s.top.length - 1][1]];
  return (v: { x: number; y: number; z: number }) => {
    const u = Math.min(1.2, Math.abs(v.z) / hw);
    const e = u * u * Math.sqrt(u);
    if (v.x > x1 && nose > 0) {
      const f = ease((v.x - x1) / (half - x1));
      v.x -= nose * f * (e + 0.45 * lean(v.y, noseY));
      v.z *= 1 - nose * 1.1 * f;
    } else if (v.x < x0 && tail > 0) {
      const f = ease((x0 - v.x) / (half + x0));
      v.x += tail * f * (e + 0.3 * lean(v.y, tailY));
      v.z *= 1 - tail * 1.1 * f;
    }
    if (tum > 0) {
      const k = Math.min(1, Math.max(0, (v.x - rb[0]) / (fb[0] - rb[0])));
      const belt = rb[1] + (fb[1] - rb[1]) * k;
      const t = Math.min(1.5, (v.y - belt) / (roof - belt));
      if (t > 0) v.z *= 1 - tum * t * ease((v.x - rb[0] + 0.2) / 0.2) * ease((fb[0] + 0.2 - v.x) / 0.2);
    }
  };
}
/** How close two faces' normals must be for the edge between them to shade as one curve (about 40 degrees) */
const CREASE = 0.76;
/**
 * Bend a model's geometry into its shape (`warpOf()`), in place. `soften` shades it as curves after: the normals
 * across every soft edge run together (the rounded shoulders, the bowed nose), the flat of the sides kept flat
 */
export function sculpt(s: CarSpec, g: THREE.BufferGeometry, soften = false) {
  const pos = g.attributes.position as THREE.BufferAttribute;
  const a = pos.array as Float32Array;
  const before = soften ? a.slice() : null;
  const warp = warpOf(s);
  const v = { x: 0, y: 0, z: 0 };
  for (let i = 0; i < a.length; i += 3) {
    v.x = a[i];
    v.y = a[i + 1];
    v.z = a[i + 2];
    warp(v);
    a[i] = v.x;
    a[i + 1] = v.y;
    a[i + 2] = v.z;
  }
  pos.needsUpdate = true;
  if (before && !g.index) {
    const faces = a.length / 9;
    // Each face's normal (as long as its area, so the big faces weigh more), before and after the bend
    const fn = new Float32Array(faces * 3);
    const flat = new Uint8Array(faces);
    const cross = (p: Float32Array, f: number, out: Float32Array | number[], o: number) => {
      const i = f * 9;
      const ax = p[i + 3] - p[i];
      const ay = p[i + 4] - p[i + 1];
      const az = p[i + 5] - p[i + 2];
      const bx = p[i + 6] - p[i];
      const by = p[i + 7] - p[i + 1];
      const bz = p[i + 8] - p[i + 2];
      out[o] = ay * bz - az * by;
      out[o + 1] = az * bx - ax * bz;
      out[o + 2] = ax * by - ay * bx;
    };
    const t = [0, 0, 0];
    const corners = new Map<number, number[]>();
    for (let f = 0; f < faces; f++) {
      cross(a, f, fn, f * 3);
      // (a face that looked straight out of the side as it was drawn: the flat of a door, a wing, a window's wall)
      cross(before, f, t, 0);
      flat[f] = Math.abs(t[2]) > 0.9995 * Math.hypot(t[0], t[1], t[2]) ? 1 : 0;
      for (let k = 0; k < 3; k++) {
        const i = f * 9 + k * 3;
        const key = (Math.round(before[i] * 2000) * 73856093) ^ (Math.round(before[i + 1] * 2000) * 19349663) ^ (Math.round(before[i + 2] * 2000) * 83492791);
        const list = corners.get(key);
        if (list) list.push(f * 3 + k);
        else corners.set(key, [f * 3 + k]);
      }
    }
    const len = new Float32Array(faces);
    for (let f = 0; f < faces; f++) len[f] = Math.hypot(fn[f * 3], fn[f * 3 + 1], fn[f * 3 + 2]) || 1;
    const nrm = (g.attributes.normal as THREE.BufferAttribute).array as Float32Array;
    for (const list of corners.values())
      for (const c of list) {
        const f = (c / 3) | 0;
        let x = 0;
        let y = 0;
        let z = 0;
        // (the flat of a side runs together with the flat beside it only: where the nose bends it, it's a curve;
        // where nothing does, it stays flat right up to the rounded shoulder)
        {
          for (const d of list) {
            const h = (d / 3) | 0;
            if (flat[f] && !flat[h]) continue;
            if (fn[f * 3] * fn[h * 3] + fn[f * 3 + 1] * fn[h * 3 + 1] + fn[f * 3 + 2] * fn[h * 3 + 2] < CREASE * len[f] * len[h]) continue;
            x += fn[h * 3];
            y += fn[h * 3 + 1];
            z += fn[h * 3 + 2];
          }
        }
        const l = Math.hypot(x, y, z) || 1;
        nrm[c * 3] = x / l;
        nrm[c * 3 + 1] = y / l;
        nrm[c * 3 + 2] = z / l;
      }
    (g.attributes.normal as THREE.BufferAttribute).needsUpdate = true;
  }
  return g;
}
/** The body's and the cabin's solids (a model's first two painted pieces: carcabin.ts cuts them out of your own car by their size) */
export function solids(s: CarSpec): [THREE.BufferGeometry, THREE.BufferGeometry] {
  return [extrude(bodyShape(s), s.W, roundOf(s), trim ? 2 : 4, roundSegs()), extrude(new THREE.Shape(cabinLine(s).map(([x, y]) => new THREE.Vector2(x, y))), s.W * s.cabinW, cabinRoundOf(s), 1, roundSegs())];
}
/** The height of the lower body's top line at x */
export function topAt(s: CarSpec, x: number) {
  const t = profile(s);
  let y = -1;
  for (let i = 1; i < t.length; i++) {
    const [x0, y0] = t[i - 1];
    const [x1, y1] = t[i];
    if (x > Math.max(x0, x1) || x < Math.min(x0, x1)) continue;
    y = Math.max(y, Math.abs(x1 - x0) < 1e-6 ? Math.max(y0, y1) : y0 + ((y1 - y0) * (x - x0)) / (x1 - x0));
  }
  return y >= 0 ? y : x > 0 ? s.top[0][1] : s.top[s.top.length - 1][1];
}
/** A thin plate lying along a side-view polyline (on top of the body and cabin), at z across, `w` wide */
export function lay(p: Parts, pts: V2[], z: number, w: number, color: string, lift = 0.006) {
  // (one ribbon the length of the line, not a plate a stretch: plates met in a step at every bend of a rounded outline)
  const line = pts.filter((q, i) => i === 0 || Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1]) > 1e-4);
  if (line.length < 2) return;
  const sh = new THREE.Shape([...line.map(([x, y]) => new THREE.Vector2(x, y + lift + 0.006)), ...line.map(([x, y]) => new THREE.Vector2(x, y + lift - 0.006)).reverse()]);
  const g = new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false, steps: w > 0.3 ? 2 : 1 }).translate(0, 0, z - w / 2);
  if (color === GROOVE) p.groove(g);
  else p.detail(g, color);
}
/** A racing stripe from the nose over the cabin to the tail */
function stripe(p: Parts, s: CarSpec, z: number, w: number, color: string) {
  const [rb, , , fb] = s.cabin;
  const line = deck(s);
  // (over the cabin along its own rounded outline, front base to rear base)
  const roof = cabinLine(s);
  lay(p, [...line.filter(([x]) => x > fb[0]), ...roof.reverse(), ...line.filter(([x]) => x < rb[0])], z, w, color);
}
/** A fender flare: a dark band round a wheel arch, on one side */
function flare(s: CarSpec, ax: number, side: number) {
  const a = s.r + 0.04;
  const sh = new THREE.Shape();
  sh.absarc(ax, s.r, a + 0.07, Math.PI, 0, true);
  sh.lineTo(ax + a, s.r);
  sh.absarc(ax, s.r, a, 0, Math.PI, false);
  sh.lineTo(ax - a - 0.07, s.r);
  return new THREE.ExtrudeGeometry(sh, { depth: 0.06, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, side > 0 ? s.W / 2 - 0.03 : -s.W / 2 - 0.03);
}

/** The lower body: its top line, then underneath with an arch over each wheel */
export function bodyShape(s: CarSpec) {
  const sh = new THREE.Shape();
  const line = profile(s);
  sh.moveTo(line[0][0], line[0][1]);
  for (const [x, y] of line.slice(1)) sh.lineTo(x, y);
  const arch = s.r + 0.04;
  for (const ax of s.axles) {
    sh.lineTo(ax - arch, s.clr);
    sh.lineTo(ax - arch, s.r);
    sh.absarc(ax, s.r, arch, Math.PI, 0, true);
    sh.lineTo(ax + arch, s.clr);
  }
  sh.lineTo(line[0][0], line[0][1]);
  return sh;
}

/** Shrink a convex outline by d (offset every edge inwards, meet at the corners) */
export function inset(poly: V2[], d: number | number[]): V2[] {
  const n = poly.length;
  // Winding sign, so "inwards" is the same side for every edge
  let area = 0;
  for (let i = 0; i < n; i++) area += poly[i][0] * poly[(i + 1) % n][1] - poly[(i + 1) % n][0] * poly[i][1];
  const sgn = area > 0 ? 1 : -1;
  const lines = poly.map((a, i) => {
    const b = poly[(i + 1) % n];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * sgn;
    const ny = (dx / len) * sgn;
    const by = typeof d === 'number' ? d : d[i];
    return { p: [a[0] + nx * by, a[1] + ny * by] as V2, v: [dx, dy] as V2 };
  });
  return lines.map((l, i) => {
    const m = lines[(i + n - 1) % n];
    // Where line m meets line l
    const den = m.v[0] * l.v[1] - m.v[1] * l.v[0];
    if (Math.abs(den) < 1e-9) return l.p;
    const t = ((l.p[0] - m.p[0]) * l.v[1] - (l.p[1] - m.p[1]) * l.v[0]) / den;
    return [m.p[0] + m.v[0] * t, m.p[1] + m.v[1] * t] as V2;
  });
}

/** Keep the part of an outline where f(point) >= 0 (f linear) */
export function clip(poly: V2[], f: (p: V2) => number): V2[] {
  const out: V2[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const fa = f(a);
    const fb = f(b);
    if (fa >= 0) out.push(a);
    if (fa >= 0 !== fb >= 0) {
      const t = fa / (fa - fb);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

/** A thin pane along a side-view segment a-b (glass on a sloped face), pushed `lift` out from the cabin */
export function pane(a: V2, b: V2, width: number, centre: V2, ends: number, lift = 0.012) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy);
  let nx = -dy / len;
  let ny = dx / len;
  const mx = (a[0] + b[0]) / 2;
  const my = (a[1] + b[1]) / 2;
  if ((mx - centre[0]) * nx + (my - centre[1]) * ny < 0) [nx, ny] = [-nx, -ny];
  return new THREE.BoxGeometry(len - ends * 2, 0.014, width, 1, 1, width > 0.3 ? 3 : 1)
    .rotateZ(Math.atan2(dy, dx))
    .translate(mx + nx * lift, my + ny * lift, 0);
}

export class Parts {
  /** The model's own parts left out (your car's kit takes their place: carlook.ts `bareOf()`) */
  constructor(readonly bare = '') {}
  has(part: string) {
    return !this.bare.includes(part);
  }
  readonly paints: THREE.BufferGeometry[] = [];
  readonly details: THREE.BufferGeometry[] = [];
  readonly glows: THREE.BufferGeometry[] = [];
  paint(g: THREE.BufferGeometry) {
    this.paints.push(g);
  }
  /** A piece in a darker shade of the car's paint: the shut lines round the doors, the bonnet and the boot, the arches' lips */
  groove(g0: THREE.BufferGeometry) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(GROOVE_SHADE), 3));
    this.paints.push(g);
  }
  detail(g: THREE.BufferGeometry, color: string) {
    const c = new THREE.Color(color);
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.details.push(g);
  }
  glow(g: THREE.BufferGeometry) {
    this.glows.push(g);
  }
}

/** Same attributes everywhere (position, normal, uv, and colour where asked), indexed, so they merge */
export function merge(geos: THREE.BufferGeometry[], color: boolean) {
  if (!geos.length) return null;
  const clean = geos.map((g0) => {
    const g = g0.index ? g0.toNonIndexed() : g0;
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', ...(color ? ['color'] : [])].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    // (the paint's pieces are white where they carry no shade of their own: the car's colour as it is)
    if (color && !g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
    return g;
  });
  return mergeGeometries(clean, false);
}

/** A wing mirror's housing from the side: blunt at the back, drawn to an edge at the front */
const MIRROR = new THREE.Shape([[-0.042, -0.032], [0.012, -0.032], [0.046, -0.004], [0.046, 0.008], [0.012, 0.032], [-0.042, 0.032]].map(([x, y]) => new THREE.Vector2(x, y)));

/** Wheel centres: x, y, z (left then right, rear then front) */
export function wheelSpots(s: CarSpec): [number, number, number][] {
  // (the tyres' faces a touch inside the arches, as a real car's: they stood proud of the bodywork)
  const z = s.W / 2 - s.tw / 2 - 0.012;
  return s.axles.flatMap((x) => [
    [x, s.r, z],
    [x, s.r, -z],
  ]);
}

/** One wheel (tyre and rim), axle along z, centred; the rim faces +z */
export function wheelGeometry(s: CarSpec) {
  const p = new Parts();
  const r = s.r;
  const h = s.tw / 2;
  // The tyre: a rounded shoulder and a deep sidewall, turned round its axle
  const prof: THREE.Vector2[] = [
    [r * 0.62, -h],
    [r * 0.86, -h],
    [r * 0.97, -h * 0.8],
    [r, -h * 0.45],
    [r, h * 0.45],
    [r * 0.97, h * 0.8],
    [r * 0.86, h],
    [r * 0.62, h],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  p.detail(new THREE.LatheGeometry(prof, 14).rotateX(Math.PI / 2), TYRE);
  // The rim: a lip, a dished face, spokes and a hub with a cap
  const rim = s.rim ?? RIM;
  p.detail(new THREE.CylinderGeometry(r * 0.64, r * 0.64, 0.012, 14, 1, true).rotateX(Math.PI / 2).translate(0, 0, h - 0.004), rim);
  p.detail(new THREE.CircleGeometry(r * 0.6, 14).translate(0, 0, h - 0.015), s.spokes === 0 ? rim : TRIM);
  const n = s.spokes ?? 5;
  for (let k = 0; k < n; k++)
    p.detail(
      new THREE.BoxGeometry(r * 0.5, r * 0.13, 0.016)
        .translate(r * 0.3, 0, 0)
        .rotateZ((k / n) * Math.PI * 2)
        .translate(0, 0, h - 0.008),
      rim
    );
  p.detail(new THREE.CylinderGeometry(r * 0.2, r * 0.2, 0.03, 8).rotateX(Math.PI / 2).translate(0, 0, h), rim);
  p.detail(new THREE.CylinderGeometry(r * 0.09, r * 0.09, 0.03, 6).rotateX(Math.PI / 2).translate(0, 0, h + 0.012), TRIM);
  return merge(p.details, true)!;
}

/** A lamp's spot: x, y, z, and how far it's turned about y to face out of a bowed nose or tail (radians) */
export type Spot = [x: number, y: number, z: number, yaw?: number, /** Its lit lens's own placing on the car, at its size in the world, where it isn't upright (carstreet.ts) */ lens?: THREE.Matrix4];
export interface CarGeometry {
  spec: CarSpec;
  paint: THREE.BufferGeometry;
  detail: THREE.BufferGeometry;
  /** Lit windows (the bus), or null */
  glow: THREE.BufferGeometry | null;
  /** Head- and taillight spots (on the front / rear faces) */
  head: Spot[];
  tail: Spot[];
  /**
   * Where the traffic's lit indicator lenses go (life.ts): under each lamp on the flat of the body, clear of the
   * bezels (the ink outlines of the model's own small amber lenses would cover a lit lens laid over them):
   * front right (+z), front left, rear right, rear left
   */
  turn: Spot[];
  /** Brought to its size in the world (`sized()`) */
  sized?: boolean;
}

const cache = new Map<string, CarGeometry>();

/**
 * A model's geometry; `crew` puts a driver (and a seat or two) behind its glass: the traffic's (vehicle plan Phase 8).
 * At its size in the world (`CAR_SCALE`, the scale plan), but `own`: your cars', in the numbers it's drawn in, their
 * group scaled instead (createCar), so the inside, the doors and the springs fitted into it keep the drawing's numbers
 */
export function carGeometry(id: CarId, { wheels = true, crew = false, own = false } = {}): CarGeometry {
  const key = `${id}:${wheels}:${crew}:${own}`;
  let g = cache.get(key);
  if (!g) cache.set(key, (g = build(id, wheels, '', crew)));
  if (!own && !g.sized) sized(g);
  return g;
}
/** A built model brought to its size in the world, in place (its geometry and its lamps' spots) */
export function sized(g: CarGeometry) {
  for (const k of ['paint', 'detail', 'glow'] as const) g[k]?.scale(CAR_SCALE, CAR_SCALE, CAR_SCALE);
  for (const list of [g.head, g.tail, g.turn]) for (const p of list) for (const i of [0, 1, 2] as const) p[i] *= CAR_SCALE;
  g.sized = true;
  return g;
}

/**
 * The cars' fine detail (vehicle plan Phase 1: carfine.ts, its own chunk, fetched after the boot): what it lays on
 * every model (`add`), and how it fits out your own car (`fit`: the inside, see-through glass, you at the wheel);
 * carstreet.ts, how another player's wears the street's model (`street`: remoteveh.ts).
 * carfine.ts sets it and builds every model in `cache` again with it, in place, so the traffic and the parked
 * cars take it on as they are; your cars carry themselves on their group (`userData.car`) for it to find.
 */
export const FINE: { add?(p: Parts, s: CarSpec, wheels: boolean, crew: boolean): void; fit?(car: Car): void; street?(car: Car, crew: boolean): void } = {};
export { cache };

/** (`raw`: square on its side outline, not yet bent into its shape: carcabin.ts cuts your own car out of it, then bends it) */
export function build(id: CarId, wheels: boolean, bare = '', crew = false, raw = false): CarGeometry {
  const s = CARS[id];
  const p = new Parts(bare);
  const half = s.L / 2;
  const cw = s.W * s.cabinW;
  const lit = s.id === 'bus' || s.id === 'partybus';
  const addGlass = (g: THREE.BufferGeometry) => (lit ? p.glow(g) : p.detail(g, GLASS));

  // Body and cabin, their long edges rounded off (the first two paint pieces, always: carcabin.ts cuts them out of
  // your own car by their size to hollow it)
  const bus = s.id === 'bus' || s.id === 'partybus';
  for (const g of solids(s)) p.paint(g);
  const cabinRound = cabinRoundOf(s);

  // Glass: the side panes on a blacked-out frame (dark pillars between them), the windscreen and
  // the rear window, each on a slightly bigger dark surround
  const [rb, rr, fr, fb] = s.cabin;
  const sideFace = (poly: V2[], z: number, out: number, color: string | null) => {
    if (poly.length < 3) return;
    const g = extrude(new THREE.Shape(poly.map(([x, y]) => new THREE.Vector2(x, y))), 0.012).translate(0, 0, z * (cw / 2 + out));
    if (color) p.detail(g, color);
    else addGlass(g);
  };
  const frame = cabinLine(s, cabinRound + 0.012);
  const inner = cabinLine(s, cabinRound + 0.035);
  const x0s = Math.min(...s.panes.map(([a]) => a)) - 0.03;
  const x1s = Math.max(...s.panes.map(([, b]) => b)) + 0.03;
  let band = clip(clip(frame, ([x]) => x - x0s), ([x]) => x1s - x);
  if (s.sill !== undefined) band = clip(band, ([, y]) => y - (s.sill! - 0.03));
  for (const side of [-1, 1]) sideFace(band, side, 0.006, BLACKOUT);
  for (const [x0, x1] of s.panes) {
    let poly = clip(inner, ([x]) => x - x0);
    poly = clip(poly, ([x]) => x1 - x);
    if (s.sill !== undefined) poly = clip(poly, ([, y]) => y - s.sill!);
    for (const side of [-1, 1]) sideFace(poly, side, 0.014, null);
  }
  const mid: V2 = [(rb[0] + fb[0] + rr[0] + fr[0]) / 4, (rb[1] + fb[1] + rr[1] + fr[1]) / 4];
  const screenFrom = screenFoot(s);
  const tops = glassTops(s);
  p.detail(pane(tops.screen, screenFrom, cw - cabinRound * 2 + 0.02, mid, 0.03), BLACKOUT);
  // The glass sits a little proud of its surround: level with it, the two flicker against each other
  addGlass(pane(tops.screen, screenFrom, cw - cabinRound * 2 - 0.06, mid, 0.07, 0.02));
  if (s.rearGlass) {
    p.detail(pane(rb, tops.rear, cw - cabinRound * 2 + 0.02, mid, 0.03), BLACKOUT);
    addGlass(pane(rb, tops.rear, cw - cabinRound * 2 - 0.06, mid, 0.07, 0.02));
  }

  // Bumpers (with a lower lip), plates, the grille with chrome slats
  const bumperY = s.clr + 0.08;
  const bumper = BUMPERS[s.id];
  for (const end of [-1, 1]) {
    // The bumper: in the body's colour, a dark intake across the front one and a dark valance under the back one
    // (the working models' are plain black)
    if (bumper) p.detail(box(0.1, 0.14, s.W + 0.02, end * (half + 0.01), bumperY, 0), TRIM);
    else {
      p.paint(box(0.1, 0.15, s.W + 0.016, end * (half + 0.008), bumperY + 0.005, 0));
      p.detail(box(0.02, end > 0 ? 0.062 : 0.04, s.W * (end > 0 ? 0.6 : 0.74), end * (half + 0.052), bumperY - (end > 0 ? 0.03 : 0.045), 0), BLACKOUT);
    }
    // The lip set back a touch from the bumper's face (flush, they flicker)
    p.detail(box(0.06, 0.03, s.W * 0.9, end * (half + 0.025), bumperY - 0.08, 0), BLACKOUT);
    p.detail(box(0.02, 0.08, 0.26, end * (half + 0.065), bumperY + 0.01, 0), PLATE);
    p.detail(box(0.022, 0.012, 0.2, end * (half + 0.066), bumperY + 0.02, 0), SEAM);
  }
  const noseTop = s.top[0][1];
  const grilleH = Math.max(0.06, noseTop - bumperY - 0.12);
  const grilleY = (noseTop + bumperY + 0.07) / 2 - 0.01;
  const grilleW = s.W * (bus ? 0.5 : 0.42);
  p.detail(box(0.02, grilleH, grilleW, half + 0.008, grilleY, 0), BLACKOUT);
  for (let k = 0; k < 3; k++) p.detail(box(0.025, 0.012, grilleW - 0.04, half + 0.012, grilleY - grilleH / 2 + (grilleH * (k + 1)) / 4, 0), CHROME);
  p.detail(box(0.03, grilleH + 0.03, 0.02, half + 0.01, grilleY, grilleW / 2), CHROME);
  p.detail(box(0.03, grilleH + 0.03, 0.02, half + 0.01, grilleY, -grilleW / 2), CHROME);

  // Lights: a bezel and a lens at each corner, front and back, with indicators beside them
  const lz = s.W / 2 - Math.min(0.17, s.W * 0.16);
  const lamp = s.lamp ?? 'wide';
  const lh = lamp === 'slim' ? 0.055 : 0.1;
  const lw = lamp === 'slim' ? 0.24 : 0.2;
  // (the front indicators under the lamps, clear of the bumper on a low nose)
  const indY = Math.max(s.lightY - lh / 2 - 0.04, bumperY + 0.11);
  for (const z of [lz, -lz]) {
    if (lamp === 'round') {
      p.detail(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 14).rotateZ(Math.PI / 2).translate(half + 0.004, s.lightY, z), TRIM);
      p.detail(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 14).rotateZ(Math.PI / 2).translate(half + 0.008, s.lightY, z), HEAD);
    } else {
      p.detail(box(0.02, lh + 0.03, lw + 0.03, half + 0.003, s.lightY, z), TRIM);
      p.detail(box(0.02, lh, lw, half + 0.007, s.lightY, z), HEAD);
    }
    p.detail(box(0.02, 0.035, 0.06, half + 0.006, indY, z + Math.sign(z) * 0.06), AMBER);
    p.detail(box(0.02, lh + 0.04, lw + 0.03, -half - 0.003, s.lightY, z), TRIM);
    p.detail(box(0.02, lh + 0.01, lw, -half - 0.007, s.lightY, z), TAIL);
    p.detail(box(0.02, 0.03, lw * 0.4, -half - 0.009, s.lightY + 0.01, z - Math.sign(z) * lw * 0.25), AMBER);
  }

  // The cargo box behind the cab (the box truck's)
  if (s.box) {
    const [x0, x1, y1] = s.box;
    p.paint(extrude(new THREE.Shape([new THREE.Vector2(x0, topAt(s, x0) - 0.01), new THREE.Vector2(x1, topAt(s, x1) - 0.01), new THREE.Vector2(x1, y1), new THREE.Vector2(x0, y1)]), s.W, 0.03));
  }
  // Door seams and handles down the sides (a livery panel covers them on the patrol car), a dark sill between the wheels
  for (const side of [-1, 1]) {
    const z = side * (s.W / 2 + 0.002);
    for (const x of s.livery ? [] : (s.seams ?? [])) {
      const top = topAt(s, x) - 0.03;
      const bottom = s.clr + 0.04;
      if (top - bottom > 0.05) p.groove(box(0.007, top - bottom, 0.012, x, (top + bottom) / 2, z));
    }
    for (const x of s.livery ? [] : (s.handles ?? [])) p.detail(box(0.08, 0.022, 0.016, x, topAt(s, x) - 0.08, z + side * 0.004), CHROME);
    const [ra, fa] = s.axles;
    const span = fa - ra - (s.r + 0.08) * 2;
    if (span > 0.1 && !bus) p.detail(box(span, 0.05, 0.02, (ra + fa) / 2, s.clr + 0.025, side * (s.W / 2 + 0.004)), BLACKOUT);
  }
  // Exhausts under the back
  for (const z of s.exhaust ?? []) p.detail(new THREE.CylinderGeometry(0.03, 0.03, 0.1, 10).rotateZ(Math.PI / 2).translate(-half - 0.02, s.clr + 0.02, z * s.W), CHROME);
  // Wing mirrors on short arms
  for (const side of [-1, 1]) {
    if (bus) continue;
    p.detail(box(0.05, 0.02, 0.06, fb[0] - 0.06, fb[1] + 0.06, side * (cw / 2 + 0.03)), TRIM);
    // (the housing a wedge into the wind, its glass on the back)
    p.paint(extrude(MIRROR, 0.1, 0.014, 1, 1).translate(fb[0] - 0.08, fb[1] + 0.09, side * (cw / 2 + 0.085)));
    p.detail(box(0.012, 0.042, 0.07, fb[0] - 0.126, fb[1] + 0.09, side * (cw / 2 + 0.085)), GLASS);
  }

  // Wheels
  if (wheels) {
    const w = wheelGeometry(s);
    for (const [x, y, z] of wheelSpots(s)) {
      const g = w.clone();
      if (z < 0) g.rotateY(Math.PI);
      p.details.push(g.translate(x, y, z));
    }
  }
  EXTRAS[s.id]?.(p, s);
  FINE.add?.(p, s, wheels, crew);

  const out = made(s, p, lz, lh, indY);
  if (!raw) {
    sculpt(s, out.paint, true);
    sculpt(s, out.detail);
    if (out.glow) sculpt(s, out.glow);
    // (the lamps' spots go with it, each turned to face out of the corner it's now on)
    const warp = warpOf(s);
    const at = (x: number, y: number, z: number) => {
      const v = { x, y, z };
      warp(v);
      return v;
    };
    for (const list of [out.head, out.tail, out.turn])
      for (const q of list) {
        const [a, b] = [at(q[0], q[1], q[2] - 0.04), at(q[0], q[1], q[2] + 0.04)];
        const v = at(q[0], q[1], q[2]);
        q[0] = v.x;
        q[1] = v.y;
        q[2] = v.z;
        q[3] = Math.atan2(b.x - a.x, b.z - a.z);
      }
  }
  return out;
}
function made(s: CarSpec, p: Parts, lz: number, lh: number, indY: number): CarGeometry {
  const half = s.L / 2;
  return {
    spec: s,
    paint: merge(p.paints, true)!,
    detail: merge(p.details, true)!,
    glow: merge(p.glows, false),
    head: [
      [half + 0.005, s.lightY, lz],
      [half + 0.005, s.lightY, -lz],
    ],
    tail: [
      [-half - 0.005, s.lightY, lz],
      [-half - 0.005, s.lightY, -lz],
    ],
    turn: [
      [half + 0.016, indY - 0.025, lz],
      [half + 0.016, indY - 0.025, -lz],
      [-half - 0.016, s.lightY - lh / 2 - 0.07, lz],
      [-half - 0.016, s.lightY - lh / 2 - 0.07, -lz],
    ],
  };
}

/**
 * The big rig's trailer (vehicle plan Phase 8, `TRAILER`): a box in the rig's paint on an underframe, two axles at
 * the back under mudguards, landing legs at the front, doors with locking bars at the back over the under-ride
 * guard, the lamps on the guard, a band along each side. Built as the cars are; `tail` and `turn` as theirs (the
 * rear lamps only: its front is under the tractor)
 */
export interface TrailerGeometry {
  paint: THREE.BufferGeometry;
  detail: THREE.BufferGeometry;
  tail: [number, number, number][];
  turn: [number, number, number][];
}
let trailerGeo: TrailerGeometry | null = null;
export function trailerGeometry(): TrailerGeometry {
  if (trailerGeo) return trailerGeo;
  const t = TRAILER;
  const half = t.L / 2;
  const p = new Parts();
  const rect = (x0: number, y0: number, x1: number, y1: number) => new THREE.Shape([new THREE.Vector2(x0, y0), new THREE.Vector2(x1, y0), new THREE.Vector2(x1, y1), new THREE.Vector2(x0, y1)]);
  p.paint(extrude(rect(-half, t.floor, half, t.h), t.W, 0.035));
  // The underframe, the kingpin's plate, the landing legs
  p.detail(box(t.L - 0.2, 0.1, t.W * 0.72, 0, t.floor - 0.05, 0), TRIM);
  p.detail(box(0.5, 0.03, t.W * 0.6, t.pin, t.floor - 0.1, 0), '#3e3a4c');
  for (const z of [-1, 1]) {
    p.detail(box(0.07, t.floor - 0.08, 0.07, half - 1.1, (t.floor - 0.08) / 2 + 0.04, z * t.W * 0.34), TRIM);
    p.detail(box(0.16, 0.03, 0.12, half - 1.1, 0.03, z * t.W * 0.34), TRIM);
  }
  // The axles' bogie, the wheels, mudguards over them
  const [a0, a1] = t.axles;
  p.detail(box(a1 - a0 + 0.4, 0.14, t.W * 0.6, (a0 + a1) / 2, t.r + 0.16, 0), TRIM);
  const w = wheelGeometry({ r: t.r, tw: t.tw, rim: '#dcdaf0', spokes: 0 } as CarSpec);
  for (const ax of t.axles)
    for (const z of [-1, 1]) {
      const g = w.clone();
      if (z < 0) g.rotateY(Math.PI);
      p.details.push(g.translate(ax, t.r, z * (t.W / 2 - t.tw / 2 + 0.02)));
    }
  for (const z of [-1, 1]) p.detail(box(a1 - a0 + t.r * 2 + 0.16, 0.03, t.tw + 0.08, (a0 + a1) / 2, t.r * 2 + 0.06, z * (t.W / 2 - t.tw / 2 + 0.02)), TRIM);
  // The sides: a band in the city's colours, amber markers along the bottom rail, a rail top and bottom
  for (const z of [-1, 1]) {
    const zz = z * (t.W / 2 + 0.008);
    p.detail(box(t.L - 0.4, 0.14, 0.012, 0, t.floor + 0.5, zz), '#ff2fb9');
    p.detail(box(t.L - 0.4, 0.06, 0.012, 0, t.floor + 0.38, zz), '#00c2ff');
    p.detail(box(t.L + 0.01, 0.05, 0.02, 0, t.floor + 0.02, z * (t.W / 2 + 0.012)), TRIM);
    p.detail(box(t.L + 0.01, 0.04, 0.02, 0, t.h - 0.02, z * (t.W / 2 + 0.012)), TRIM);
    for (let k = 0; k < 5; k++) p.detail(box(0.05, 0.03, 0.012, -half + 0.3 + (k * (t.L - 0.6)) / 4, t.floor + 0.08, z * (t.W / 2 + 0.028)), AMBER);
    // A side guard between the legs and the bogie
    p.detail(box(half - 1.2 - (a1 + t.r + 0.1), 0.04, 0.02, (half - 1.2 + a1 + t.r + 0.1) / 2, 0.38, z * (t.W / 2 - 0.02)), TRIM);
  }
  // The doors: a frame, the split, hinges and four locking bars with their handles
  p.detail(box(0.02, t.h - t.floor - 0.06, t.W - 0.04, -half - 0.01, (t.floor + t.h) / 2, 0), TRIM);
  p.detail(box(0.02, t.h - t.floor - 0.14, t.W - 0.16, -half - 0.02, (t.floor + t.h) / 2, 0), '#d8d6e4');
  p.detail(box(0.012, t.h - t.floor - 0.14, 0.014, -half - 0.032, (t.floor + t.h) / 2, 0), SEAM);
  for (const z of [-0.42, -0.14, 0.14, 0.42]) {
    p.detail(box(0.02, t.h - t.floor - 0.2, 0.02, -half - 0.04, (t.floor + t.h) / 2, z * t.W), CHROME);
    p.detail(box(0.03, 0.02, 0.08, -half - 0.05, t.floor + 0.5, z * t.W + 0.03), CHROME);
  }
  for (const z of [-1, 1]) for (const y of [t.floor + 0.25, t.h - 0.25]) p.detail(box(0.03, 0.06, 0.06, -half - 0.04, y, z * (t.W / 2 - 0.06)), TRIM);
  // The under-ride guard, its lamps and the plate
  p.detail(box(0.06, 0.1, t.W - 0.1, -half - 0.03, 0.42, 0), TRIM);
  for (const z of [-0.3, 0.3]) p.detail(box(0.05, t.floor - 0.42, 0.05, -half + 0.04, (t.floor + 0.42) / 2, z), TRIM);
  for (const z of [-1, 1]) {
    p.detail(box(0.02, 0.07, 0.17, -half - 0.065, 0.42, z * (t.W / 2 - 0.16)), TAIL);
    p.detail(box(0.02, 0.05, 0.08, -half - 0.065, 0.42, z * (t.W / 2 - 0.32)), AMBER);
  }
  p.detail(box(0.02, 0.08, 0.26, -half - 0.065, 0.42, 0), PLATE);
  trailerGeo = {
    paint: merge(p.paints, true)!,
    detail: merge(p.details, true)!,
    tail: [
      [-half - 0.075, 0.42, t.W / 2 - 0.16],
      [-half - 0.075, 0.42, -(t.W / 2 - 0.16)],
    ],
    turn: [
      [-half - 0.08, 0.42, t.W / 2 - 0.32],
      [-half - 0.08, 0.42, -(t.W / 2 - 0.32)],
    ],
  };
  for (const k of ['paint', 'detail'] as const) trailerGeo[k].scale(CAR_SCALE, CAR_SCALE, CAR_SCALE);
  for (const list of [trailerGeo.tail, trailerGeo.turn]) for (const p of list) for (let i = 0; i < 3; i++) p[i] *= CAR_SCALE;
  return trailerGeo;
}
/** The trailer far away: its box and four block wheels */
function farTrailerGeometry() {
  const t = TRAILER;
  const col = (g: THREE.BufferGeometry, hex: string) => {
    const c = new THREE.Color(hex);
    const n = g.attributes.position.count;
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => (i % 3 === 0 ? c.r : i % 3 === 1 ? c.g : c.b)), 3));
    return g.index ? g.toNonIndexed() : g;
  };
  const parts = [col(new THREE.BoxGeometry(t.L, t.h - t.floor, t.W).translate(0, (t.h + t.floor) / 2, 0), '#ffffff')];
  for (const ax of t.axles) for (const side of [-1, 1]) parts.push(col(new THREE.BoxGeometry(t.r * 2, t.r * 2, t.tw).translate(ax, t.r, side * (t.W / 2 - t.tw / 2 + 0.02)), TYRE));
  parts.push(col(new THREE.BoxGeometry(t.L - 0.2, t.floor - 0.1, t.W * 0.7).translate(0, (t.floor + 0.1) / 2 + 0.05, 0), TRIM));
  for (const g of parts) g.deleteAttribute('uv');
  return mergeGeometries(parts)!;
}

/** Where the windscreen's glass starts (the bus's, the box truck's and the rig's well up the cab's front; the rest from its foot) */
export function screenFoot(s: CarSpec): V2 {
  const [, , fr, fb] = s.cabin;
  const k = s.screen ?? 0;
  return [fb[0] + (fr[0] - fb[0]) * k, fb[1] + (fr[1] - fb[1]) * k];
}

/** The materials the fleet shares: paint takes each car's own colour, detail its vertex colours */
let mats: { paint: THREE.Material; detail: THREE.Material } | null = null;
export function carMaterials() {
  mats ??= {
    // (the paint's own shades, its shut lines, over each car's colour)
    paint: toon('#ffffff', { vertexColors: true, name: 'car' }),
    detail: toon('#ffffff', { vertexColors: true, name: 'car-detail' }),
  };
  return mats;
}

/* ---------- Far away (growth plan Phase 2) ---------- */

const farCache = new Map<CarId, THREE.BufferGeometry>();
let farMat: THREE.MeshToonMaterial | null = null;
/**
 * A car seen from far away: its own body and cabin outlines extruded flat
 * and four block wheels, about a hundred triangles (the model is a couple of
 * thousand). White where the paint goes (each car's colour comes from its
 * instance), a dark cabin and tyres. Built like the models: facing +x, the
 * origin on the ground under its middle.
 */
export function farCarGeometry(id: CarId) {
  const hit = farCache.get(id);
  if (hit) return hit;
  const s = CARS[id];
  const half = s.L / 2;
  const body = new THREE.Shape();
  body.moveTo(half, s.clr);
  for (const [x, y] of s.top) body.lineTo(x, y);
  body.lineTo(-half, s.clr);
  const flat = (shape: THREE.Shape, depth: number) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2);
  const paint = (g: THREE.BufferGeometry, hex: string) => {
    const c = new THREE.Color(hex);
    const n = g.attributes.position.count;
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => (i % 3 === 0 ? c.r : i % 3 === 1 ? c.g : c.b)), 3));
    return g.index ? g.toNonIndexed() : g;
  };
  const parts = [paint(flat(body, s.W), '#ffffff'), paint(flat(new THREE.Shape(s.cabin.map(([x, y]) => new THREE.Vector2(x, y))), s.W * s.cabinW), s.id === 'bus' || s.id === 'partybus' ? '#ffffff' : '#46506e')];
  if (s.box) {
    const [x0, x1, y1] = s.box;
    parts.push(paint(flat(new THREE.Shape([new THREE.Vector2(x0, topAt(s, x0) - 0.01), new THREE.Vector2(x1, topAt(s, x1) - 0.01), new THREE.Vector2(x1, y1), new THREE.Vector2(x0, y1)]), s.W), '#ffffff'));
  }
  for (const ax of s.axles) for (const side of [-1, 1]) parts.push(paint(new THREE.BoxGeometry(s.r * 2, s.r * 2, s.tw).translate(ax, s.r, side * (s.W / 2 - s.tw / 2 + 0.02)), TYRE));
  for (const g of parts) g.deleteAttribute('uv');
  const g = mergeGeometries(parts)!;
  for (const p of parts) p.dispose();
  g.scale(CAR_SCALE, CAR_SCALE, CAR_SCALE);
  farCache.set(id, g);
  return g;
}
/** The far cars' material: toon, coloured per vertex and per car */
export function farCarMaterial() {
  return (farMat ??= toon('#ffffff', { vertexColors: true, name: 'car-far' }));
}

/**
 * Every car far from the camera, parked or driving, in one BatchedMesh: one
 * draw call for all of them (three.js culls each car against the view and
 * the shadow box). Each car takes an instance of its model's far form, in
 * its own paint, shown while it's far away.
 */
/** What has a far form: every model, and the rig's trailer */
export type FarModel = CarId | 'trailer';
export interface FarCars {
  add(model: FarModel, paint: THREE.ColorRepresentation, at?: THREE.Matrix4): number;
  place(id: number, at: THREE.Matrix4): void;
  show(id: number, on: boolean): void;
}
let farCars: FarCars | null = null;
/** Make the far cars' mesh (index.ts, before anything adds a car) */
/** Phones (the trim): parked cars are always their far form, close up too (`initFarCars()` sets it) */
let parkedFar = false;
export function initFarCars(scene: THREE.Scene, max = 400, parkedAlwaysFar = false) {
  parkedFar = parkedAlwaysFar;
  trim = parkedAlwaysFar;
  const models: FarModel[] = [...(Object.keys(CARS) as CarId[]), 'trailer'];
  const geos = models.map((m) => (m === 'trailer' ? farTrailerGeometry() : farCarGeometry(m)));
  const bm = new THREE.BatchedMesh(max, geos.reduce((n, g) => n + g.attributes.position.count, 0), 0, farCarMaterial());
  const ids = new Map(models.map((m, i) => [m, bm.addGeometry(geos[i])]));
  bm.sortObjects = false;
  bm.perObjectFrustumCulled = true;
  // (its cars move all over the map: culled one by one, never as a whole)
  bm.frustumCulled = false;
  bm.castShadow = true;
  bm.receiveShadow = true;
  bm.name = 'far-cars';
  bare(bm);
  moving(bm);
  scene.add(bm);
  const c = new THREE.Color();
  farCars = {
    add(model, paint, at) {
      // (a district loaded as you approach brings its parked cars: the mesh grows when it's full)
      if (bm.instanceCount >= bm.maxInstanceCount) bm.setInstanceCount(bm.maxInstanceCount + 64);
      const id = bm.addInstance(ids.get(model)!);
      bm.setColorAt(id, c.set(paint));
      if (at) bm.setMatrixAt(id, at);
      bm.setVisibleAt(id, false);
      return id;
    },
    place: (id, at) => void bm.setMatrixAt(id, at),
    show: (id, on) => void bm.setVisibleAt(id, on),
  };
  return farCars;
}
/** The far cars' mesh (`initFarCars()` made it) */
export const theFarCars = () => farCars!;

/**
 * Parked cars (static, instanced: two draw calls a model near the camera,
 * one far away: `farCarGeometry()`, swapped by the camera's distance from
 * the whole lot, `addLod()` in lod.ts; on phones always far). Each is [model, x, z, turn, colour];
 * x, z on the ground at `y`.
 */
export function parkedCars(parent: THREE.Object3D, y: number, list: [CarId, number, number, number, string][]) {
  const { paint, detail } = carMaterials();
  const M = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  const near: THREE.Object3D[] = [];
  const far: number[] = [];
  const fleet = theFarCars();
  parent.updateMatrixWorld(true);
  if (parkedFar) {
    for (const [id, x, z, ry, color] of list) fleet.show(fleet.add(id, color, M.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), one).premultiply(parent.matrixWorld)), true);
    return;
  }
  for (const id of new Set(list.map((c) => c[0]))) {
    const cars = list.filter((c) => c[0] === id);
    const g = carGeometry(id);
    const meshes = [new THREE.InstancedMesh(g.paint, paint, cars.length), new THREE.InstancedMesh(g.detail, detail, cars.length)];
    cars.forEach(([, x, z, ry, color], i) => {
      M.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), one);
      for (const m of meshes) m.setMatrixAt(i, M);
      meshes[0].setColorAt(i, new THREE.Color(color));
      far.push(fleet.add(id, color, M.clone().premultiply(parent.matrixWorld)));
    });
    for (const m of meshes) {
      bare(m);
      m.castShadow = true;
      m.receiveShadow = true;
      m.computeBoundingSphere();
      parent.add(m);
    }
    near.push(...meshes);
  }
  // The whole lot swaps at once (world numbers)
  const box = new THREE.Box3();
  for (const [, x, z] of list) box.expandByPoint(new THREE.Vector3(x, y, z));
  box.expandByScalar(3).applyMatrix4(parent.matrixWorld);
  addLodSwitch((on) => {
    for (const o of near) o.visible = on;
    for (const id of far) fleet.show(id, !on);
  }, box);
}

/**
 * One car of your own (the garage's turntable, and the car you'll drive):
 * its own paint, wheels that can turn and steer, and lights. Built facing +x
 * with the origin on the ground under its middle, like the models.
 */
export function createCar(id: CarId, paint: string, mine = false, look?: object) {
  const g = carGeometry(id, { wheels: false, own: true });
  const s = g.spec;
  const { detail } = carMaterials();
  const group = moving(new THREE.Group());
  // (drawn in the model's own numbers, brought to its size in the world here: the scale plan's cars)
  group.scale.setScalar(CAR_SCALE);
  const paintMat = toon(paint, { vertexColors: true, name: 'car-own' });
  const body = new THREE.Mesh(g.paint, paintMat);
  const trim = new THREE.Mesh(g.detail, detail);
  const wheelGeo = wheelGeometry(s);
  const wheels = wheelSpots(s).map(([x, y, z]) => {
    // A pivot per wheel: it steers (y) and rolls (z); the rim faces out
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    const w = new THREE.Mesh(wheelGeo, detail);
    if (z < 0) w.rotation.y = Math.PI;
    pivot.add(w);
    group.add(pivot);
    return { pivot, mesh: w, front: x > 0 };
  });
  group.add(body, trim);
  // (never inked: the owner's call, kit.ts BARE; the lamps after are FX)
  bare(group);
  for (const m of [body, trim, ...wheels.map((w) => w.mesh)]) {
    m.castShadow = true;
    m.receiveShadow = true;
  }
  // A touch deeper than the lamps they light up (level with them, the two flicker). The lights follow the
  // time of day (`lit`: headlights faint by day, on at dusk) and the driving (city life plan, Phase 2: the
  // tail lenses swap material for the brakes and reverse; amber indicator lenses under the lamps, one merged
  // mesh a side, shown while that side flashes)
  const lightGeo = new THREE.BoxGeometry(0.04, 0.08, 0.17);
  const headMat = lit(new THREE.MeshBasicMaterial({ color: '#fff6c8' }), 0.3, 1.2);
  const tailMat = lit(new THREE.MeshBasicMaterial({ color: '#ff2b2b' }), 0.7, 1.6);
  const brakeMat = lit(new THREE.MeshBasicMaterial({ color: '#ff2b2b' }), 1.5, 3.2);
  const reverseMat = lit(new THREE.MeshBasicMaterial({ color: '#fff1d6' }), 1.1, 2.2);
  const turnMat = lit(new THREE.MeshBasicMaterial({ color: '#ffb020' }), 1.3, 2.6);
  const heads: THREE.Mesh[] = [];
  const tails: THREE.Mesh[] = [];
  for (const [list, mat] of [
    [g.head, headMat],
    [g.tail, tailMat],
  ] as const)
    for (const [x, y, z, yaw] of list) {
      const l = new THREE.Mesh(lightGeo, mat);
      l.position.set(x, y, z);
      l.rotation.y = yaw ?? 0;
      group.add(fx(l));
      (mat === tailMat ? tails : heads).push(l);
    }
  const lensGeo = new THREE.BoxGeometry(0.03, 0.04, 0.1);
  const lensOf = (ix: number[]) =>
    fx(
      mergeMeshes(
        ix.map((i) => {
          const m = new THREE.Mesh(lensGeo, turnMat);
          const [x, y, z, yaw] = g.turn[i];
          m.position.set(x, y, z);
          m.rotation.y = yaw ?? 0;
          return m;
        }),
        { cast: false, receive: false }
      )
    );
  // (right is +z, left -z: CarGeometry.turn's order)
  const turnR = lensOf([0, 2]);
  const turnL = lensOf([1, 3]);
  turnR.visible = turnL.visible = false;
  group.add(turnR, turnL);
  let roll = 0;
  const car = {
    group,
    spec: s,
    /** What it's drawn with (carstreet.ts puts another player's in the street's shapes) */
    parts: { body, trim, wheels, heads, tails },
    /** Roll the wheels by a distance travelled, and steer the front ones (radians) */
    drive(dist: number, steer = 0) {
      roll -= dist / s.r;
      for (const w of wheels) {
        w.mesh.rotation.z = w.mesh.rotation.y ? -roll : roll;
        w.pivot.rotation.y = w.front ? steer : 0;
      }
    },
    /** What the lights show: the brakes, reversing, and which indicator is lit this frame (if any) */
    lights(brake: boolean, reverse: boolean, turn: 'L' | 'R' | null) {
      const mat = reverse ? reverseMat : brake ? brakeMat : tailMat;
      for (const t of tails) t.material = mat;
      turnL.visible = turn === 'L';
      turnR.visible = turn === 'R';
    },
    dispose() {
      group.removeFromParent();
      wheelGeo.dispose();
      lightGeo.dispose();
      lensGeo.dispose();
      for (const m of [headMat, tailMat, brakeMat, reverseMat, turnMat, paintMat]) m.dispose();
    },
  };
  // (your own: fitted out once the fine detail has come)
  // (and dressed as the garage left it: mycar.ts `CarLook`, carstyle.ts)
  if (mine) (group.userData.car = car), (group.userData.look = look), FINE.fit?.(car);
  return car;
}
/**
 * The lit lens materials a vehicle's lamps swap between (the polish plan's Phase 6: your bike's and your kart's
 * tail lamp for the brakes and reverse, the bike's amber indicators; bikes.ts, karts.ts), made once and shared;
 * your car's are its own (createCar, above), so they go when it does
 */
let lampMats: { tail: THREE.Material; brake: THREE.Material; reverse: THREE.Material; turn: THREE.Material } | null = null;
export function lampMaterials() {
  lampMats ??= {
    tail: lit(new THREE.MeshBasicMaterial({ color: '#ff2b2b' }), 0.7, 1.6),
    brake: lit(new THREE.MeshBasicMaterial({ color: '#ff2b2b' }), 1.5, 3.2),
    reverse: lit(new THREE.MeshBasicMaterial({ color: '#fff1d6' }), 1.1, 2.2),
    turn: lit(new THREE.MeshBasicMaterial({ color: '#ffb020' }), 1.3, 2.6),
  };
  return lampMats;
}
/**
 * One car of your own; carfine.ts gives it its hooks when it fits it out (carcabin.ts, carride.ts): `seat` (sit a
 * Degen at the wheel, or null to take him out; `from` 1: in by the passenger's door), `door` (open a front door, 0 the
 * driver's, 1 the passenger's, and shut it after `hold` seconds), `doorAt` (a door put this far open, a film's), `ride` (a frame of driving: the springs, the wheel, the needles, the
 * marks; `revs` 0..1, `top` the top speed, `y` the car's height; true when it leaned the body itself) and `eye` (the
 * driver's-seat camera: where it is and what it looks at, turned by `yaw` and `pitch`) and `feel` (what you ask of the
 * wheel and pedals, eased before the driving's rules get it: drivefeel.ts)
 */
export type Car = ReturnType<typeof createCar> & {
  seat?(degen: Degen | null, from?: number): void;
  door?(side: number, hold: number): void;
  feel?(inp: DriveInput, s: CarState, top: number, dt: number): DriveInput;
  doorAt?(side: number, k: number): void;
  ride?(s: CarState, dt: number, slip: number, accel: number, revs: number, top: number, y: number, ground: (x: number, z: number, y?: number) => number): boolean;
  eye?(pos: THREE.Vector3, at: THREE.Vector3, yaw: number, pitch: number): void;
};
