/*
 * Northgate Air Base's own aircraft (docs/airbase-aircraft-plan.md): made-up, unarmed military-style airframes in the
 * base's grey, never a real type, maker, air force or insignia, and nothing under their wings. Built with the
 * aircraft's kit (aircraftkit.ts) as the airport's are; their wings, tails and gear are airframe.ts's.
 *
 * - `transport`: a high wing on the body's top, four turboprops, a T-tail, a rear ramp under the upswept tail, the
 *   main gear in sponsons on the body's sides (fixed: it only ever stands on the apron).
 * - `trainer`: a low wing, two seats one behind the other under one long canopy, a turboprop in the nose; its gear
 *   folds away (it flies the base's circuits).
 * - `utility`: a helicopter with a big cabin, a sliding door each side, two engines over the cabin, a four-blade
 *   rotor, a tail rotor on the fin's left, standing on wheels.
 * - `fighter`: one seat under a bubble canopy, an intake each side, a swept wing set low, one fin, one nozzle; its
 *   gear folds away. Nothing hangs under it.
 *
 * Their cockpits glow at night (the kit's `glass()`), their nav lights and beacons are lit, and the base's emblem (the
 * city's diamond, in its colours) is on their fins. The livery (`accent`) is the base's paint on the apron, yours
 * when you fly one (the base's hangar, fly.ts).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FAIRINGS, FIGHTER_BODY, FIGHTER_H, TRAINER_BODY, TRAINER_H, TRANSPORT_BODY, TRANSPORT_H, PANELS, place, type FrameKind } from './airframe';
import { BELLY, C, COCKPIT_GLOW, GREY, INK, METAL, Parts, TYRE, WHITE, clean, greyed, loft, navLights, surface, tint, type AircraftModel, type BaseKind, type Role } from './aircraftkit';

type St = [number, number, number, number?][];
/** The base's paint: the hull, its darker panels, the belly, metal; the glass, ink and tyres stay as they are */
const HULL = greyed(WHITE);
const HULL2 = greyed(GREY);
const UNDER = greyed(BELLY);
const STEEL = greyed(METAL);
const WALK = C('#3a3f4a');
/** The city's diamond (the Emporium's emblem, the base's marking): white round the cyan */
const DIAMOND_OUT = C('#eceaf6');
const DIAMOND_IN = C('#00eaff');

/** A flat pad on a lofted body, `out` off its surface (so pads on pads never lie flush) */
function pad(P: Parts, role: Role, c: THREE.Color | undefined, st: St, x: number, a: number, w: number, h: number, out = 0.02) {
  const p = surface(st, x, a, out);
  const g = new THREE.BoxGeometry(w, h, 0.04);
  g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-a * Math.PI * 2, 0, 0, 'YZX')));
  g.translate(p.x, p.y, p.z);
  if (role === 'neon') P.glass(g);
  else P.add(role, g, c);
}
/** The base's emblem on both sides of a fin: the diamond at (u, v) on a fin standing up from `y`, `t` thick */
function emblem(P: Parts, u: number, v: number, y: number, t: number, s: number) {
  const d = (k: number): [number, number][] => [
    [u, v - k],
    [u + k * 0.75, v],
    [u, v + k],
    [u - k * 0.75, v],
  ];
  for (const side of [1, -1]) {
    P.slab('body', DIAMOND_OUT, d(s), 0.02, (a, b, w) => [a, y + b, side * (t / 2 + 0.012 + w)]);
    P.slab('body', DIAMOND_IN, d(s * 0.5), 0.02, (a, b, w) => [a, y + b, side * (t / 2 + 0.034 + w)]);
  }
}
/** The belly fairing the mains fold into, in the base's belly grey */
function belly(P: Parts, kind: FrameKind) {
  const f = FAIRINGS[kind]!;
  P.add('body', new THREE.SphereGeometry(1, 24, 12).scale(...f.half).translate(...f.at), UNDER);
}
/** A wheel turned across x at (x, y, z), its hub on both faces */
function wheel(P: Parts, x: number, y: number, z: number, r: number, w: number) {
  P.add('body', new THREE.CylinderGeometry(r, r, w, 16).rotateX(Math.PI / 2).translate(x, y, z), TYRE);
  for (const s of [1, -1]) P.add('body', new THREE.CylinderGeometry(r * 0.55, r * 0.55, 0.02, 12).rotateX(Math.PI / 2).translate(x, y, z + s * (w / 2 + 0.006)), STEEL);
}
/** Propeller blades round x (n of them, radius r), made at the origin */
function blades(n: number, r: number, chord: number, twist = 0.3) {
  const gs: THREE.BufferGeometry[] = [];
  for (let k = 0; k < n; k++) gs.push(clean(new THREE.BoxGeometry(0.05, r - 0.12, chord).translate(0, (r - 0.12) / 2 + 0.12, 0).rotateY(twist).rotateX((k * Math.PI * 2) / n)));
  return mergeGeometries(gs)!;
}
const beacon = (P: Parts, x: number, y: number, z: number, r = 0.1) => P.add('strobe', new THREE.SphereGeometry(r, 8, 6).translate(x, y, z), C('#ff2b2b'));

/* ---------- The transport ---------- */

function transport(): AircraftModel {
  const P = new Parts();
  const H = TRANSPORT_H;
  const st = TRANSPORT_BODY;
  P.add('body', loft(st, () => HULL, { seg: 24 }));
  P.add('body', loft(st.slice(3, 7), () => UNDER, { seg: 24, from: 0.62, to: 0.88, out: 0.012 }));
  // The rear ramp under the upswept tail, its hinge line, and the crew door forward on the left
  P.add('body', loft(st.slice(5, 9), () => HULL2, { seg: 24, from: 0.63, to: 0.87, out: 0.016 }));
  pad(P, 'body', INK, st, -4.85, 0.75, 0.06, 1.6, 0.03);
  pad(P, 'body', HULL2, st, 6.2, 0.47, 0.72, 1.3);
  pad(P, 'body', INK, st, 6.2, 0.47, 0.32, 0.26, 0.05);
  // The flight deck's glass all round the nose (glowing at night), a row of small windows down each side
  for (const [x, a, w, h] of [
    [8.0, 0.07, 0.55, 0.36],
    [8.0, 0.43, 0.55, 0.36],
    [8.15, 0.16, 0.42, 0.32],
    [8.15, 0.34, 0.42, 0.32],
    [7.55, 0.03, 0.55, 0.36],
    [7.55, 0.47, 0.55, 0.36],
  ] as const)
    pad(P, 'neon', undefined, st, x, a, w, h);
  for (let x = -3; x <= 5; x += 1.15) for (const a of [0.03, 0.47]) pad(P, 'body', INK, st, x, a, 0.24, 0.24);
  // The sponsons on the body's sides, the main wheels in tandem under them, the nose wheels
  for (const s of [1, -1]) {
    P.add('body', new THREE.SphereGeometry(1, 24, 12).scale(2.9, 0.62, 0.56).translate(-0.4, 0.95, s * 1.38), UNDER);
    for (const x of [-1.4, 0.6]) wheel(P, x, 0.42, s * 1.55, 0.42, 0.3);
  }
  for (const z of [-0.15, 0.15]) wheel(P, 6.5, 0.3, z, 0.3, 0.16);
  P.add('body', new THREE.CylinderGeometry(0.07, 0.07, H - 1.35).translate(6.5, 0.3 + (H - 1.35) / 2, 0), STEEL);
  // The high wing, its root faired into the top of the body
  P.box('body', HULL, 0.85, H + 1.42, 0, 4.2, 0.36, 2.3);
  for (const s of [1, -1] as const) P.panel('body', HULL2, 'transport', 'wing', s);
  // Four turboprops: the cowls in the livery, the nacelles running back under the wing, the props standing still
  const WY = H + 1.45;
  for (const s of [1, -1])
    for (const v of [3.6, 7.0]) {
      const z = s * v;
      const y = WY - 0.42;
      P.tubeX('accent', undefined, 0.3, 3.55, 0.4, 0.5, y, z, 16);
      P.tubeX('body', HULL2, -1.6, 0.3, 0.18, 0.4, y + 0.05, z, 14);
      P.box('body', INK, 3.0, y - 0.48, z, 0.5, 0.12, 0.3);
      P.add('body', new THREE.ConeGeometry(0.26, 0.5, 14).rotateZ(-Math.PI / 2).translate(3.85, y, z), HULL2);
      P.add('body', blades(4, 1.6, 0.26).translate(3.68, y, z), INK);
    }
  // The T-tail: the fin in the livery, the emblem on it, the tailplane on its top and the bullet where they meet
  P.panel('accent', undefined, 'transport', 'fin', 1);
  const FIN = PANELS.transport!.fin;
  emblem(P, -6.6, 1.55, FIN.y, FIN.thick, 0.55);
  for (const s of [1, -1] as const) P.panel('body', HULL2, 'transport', 'tail', s);
  P.tubeX('body', HULL2, -9.3, -7.2, 0.1, 0.22, FIN.y + 3.4 + 0.02, 0, 12);
  // Antennas on the spine and the belly
  P.box('body', INK, 3.4, H + 1.62, 0, 0.45, 0.24, 0.05, 0, 0, 0.5);
  P.box('body', INK, -2.4, H + 1.6, 0, 0.35, 0.2, 0.04, 0, 0, 0.5);
  const tipY = place(PANELS.transport!.wing, 1, 0.4, 11, 0)[1];
  navLights(P, 0.4, tipY, 11.08, [-8.56, H + 1.65, 0]);
  beacon(P, -2.9, H + 1.55, 0, 0.14);
  beacon(P, 2.2, H - 1.55, 0, 0.14);
  return P.model('transport', 17.7, 22.1);
}

/* ---------- The trainer ---------- */

function trainer(): AircraftModel {
  const P = new Parts();
  const H = TRAINER_H;
  const st = TRAINER_BODY;
  P.add('body', loft(st, () => HULL, { seg: 18 }));
  P.add('body', loft(st.slice(2, 7), () => UNDER, { seg: 18, from: 0.62, to: 0.88, out: 0.01 }));
  // The cowling and a stripe down each side in the livery
  P.add('accent', loft(st.slice(0, 3), () => WHITE, { seg: 18, out: 0.01 }));
  for (const [from, to] of [
    [0.965, 1.025],
    [0.475, 0.535],
  ])
    P.add('accent', loft(st.slice(2, 7), () => WHITE, { seg: 30, from, to, out: 0.012 }));
  // Two seats under one long canopy (glowing at night), its bows inked; the exhaust stubs either side of the nose
  P.glass(new THREE.SphereGeometry(1, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.3, 0.44, 0.37).translate(0.35, H + 0.42, 0));
  for (const x of [1.25, 0.35, -0.5]) P.add('body', new THREE.TorusGeometry(0.36, 0.022, 6, 14, Math.PI).rotateY(Math.PI / 2).scale(1, 1.2, 1).translate(x, H + 0.42, 0), INK);
  for (const s of [1, -1]) P.tubeX('body', INK, 2.15, 2.45, 0.05, 0.07, H - 0.05, s * 0.44, 8);
  // The low wing, the tail
  belly(P, 'trainer');
  for (const s of [1, -1] as const) P.panel('body', HULL2, 'trainer', 'wing', s);
  P.panel('accent', undefined, 'trainer', 'fin', 1);
  const FIN = PANELS.trainer!.fin;
  emblem(P, -2.45, 0.55, FIN.y, FIN.thick, 0.22);
  for (const s of [1, -1] as const) P.panel('body', HULL2, 'trainer', 'tail', s);
  // The propeller: a spinner and four blades turning about x
  P.add('body', new THREE.ConeGeometry(0.17, 0.36, 12).rotateZ(-Math.PI / 2).translate(3.2, H, 0), HULL2);
  P.spin(tint(blades(4, 0.9, 0.14), INK), new THREE.CircleGeometry(0.9, 24).rotateY(Math.PI / 2), new THREE.Vector3(3.12, H, 0), new THREE.Vector3(1, 0, 0), 18);
  const tipY = place(PANELS.trainer!.wing, 1, 0.1, 3.2, 0)[1];
  navLights(P, 0.1, tipY, 3.26, [-3.06, H + 0.21, 0]);
  beacon(P, -2.8, FIN.y + 1.14, 0, 0.08);
  beacon(P, -0.6, H - 0.58, 0, 0.08);
  return P.model('trainer', 6.4, 6.5);
}

/* ---------- The utility helicopter ---------- */

export const UTILITY_H = 1.6;
function utility(): AircraftModel {
  const P = new Parts();
  const H = UTILITY_H;
  const st: St = [
    [2.95, 0.05, H - 0.3],
    [2.8, 0.55, H - 0.22, 1.0],
    [2.35, 0.95, H - 0.06, 1.05],
    [1.5, 1.08, H, 1.1],
    [-0.9, 1.08, H, 1.1],
    [-1.6, 0.8, H + 0.25, 1.0],
    [-2.2, 0.45, H + 0.5],
    [-2.35, 0.32, H + 0.55],
  ];
  P.add('body', loft(st, () => HULL, { seg: 22 }));
  P.add('body', loft(st.slice(2, 6), () => UNDER, { seg: 22, from: 0.64, to: 0.86, out: 0.012 }));
  // The flight deck's glass over the nose (glowing at night), its middle post inked; chin windows under it
  P.glass(loft(st.slice(1, 4), () => COCKPIT_GLOW, { seg: 40, from: -0.06, to: 0.56, out: 0.016 }));
  P.add('body', loft(st.slice(1, 4), () => INK, { seg: 40, from: 0.245, to: 0.255, out: 0.03 }));
  for (const a of [0.86, 0.64]) pad(P, 'neon', undefined, st, 2.45, a, 0.4, 0.3);
  // The sliding doors, a window in each, their rails; small windows aft
  for (const a of [0.005, 0.495]) {
    pad(P, 'body', HULL2, st, 0.1, a, 1.8, 1.3);
    pad(P, 'body', INK, st, 0.25, a, 0.75, 0.5, 0.05);
    pad(P, 'body', INK, st, 0.1, a + (a < 0.25 ? 0.1 : -0.1), 2.1, 0.05, 0.05);
    pad(P, 'body', INK, st, -1.2, a, 0.4, 0.4);
  }
  // The engine deck, two engines over the cabin in the livery (their intakes and exhausts), the mast and hub
  P.box('body', HULL2, -0.2, H + 1.05, 0, 2.6, 0.32, 1.5);
  for (const s of [1, -1]) {
    P.tubeX('accent', undefined, -1.3, 0.8, 0.3, 0.34, H + 1.3, s * 0.42, 14);
    P.add('body', new THREE.CircleGeometry(0.26, 14).rotateY(Math.PI / 2).translate(0.812, H + 1.3, s * 0.42), INK);
    P.tubeX('body', INK, -1.62, -1.3, 0.18, 0.22, H + 1.32, s * 0.5, 10);
  }
  P.add('body', new THREE.CylinderGeometry(0.1, 0.13, 0.5, 10).translate(0, H + 1.6, 0), STEEL);
  // The tail boom and fin in the livery, the emblem on the fin, the stabiliser
  P.tubeX('accent', undefined, -6.05, -2.2, 0.16, 0.42, H + 0.62, 0, 14);
  P.slab(
    'accent',
    undefined,
    [
      [-5.5, 0],
      [-6.3, 0],
      [-6.65, 1.55],
      [-6.1, 1.55],
    ],
    0.12,
    (u, v, t) => [u, H + 0.55 + v, t]
  );
  emblem(P, -6.05, 0.75, H + 0.55, 0.12, 0.22);
  P.box('body', HULL2, -5.2, H + 0.66, 0, 0.65, 0.07, 2.1);
  // On wheels: the mains on stubs from the cabin's sides, a tail wheel under the boom
  for (const s of [1, -1]) {
    P.box('body', HULL2, 0.9, 0.62, s * 1.05, 0.5, 0.16, 0.7);
    P.add('body', new THREE.CylinderGeometry(0.06, 0.06, 0.45).translate(0.9, 0.42, s * 1.32), STEEL);
    wheel(P, 0.9, 0.3, s * 1.38, 0.3, 0.2);
  }
  P.add('body', new THREE.CylinderGeometry(0.04, 0.04, H + 0.5 - 0.2).rotateZ(0.2).translate(-5.15, (H + 0.5) / 2 + 0.05, 0), STEEL);
  wheel(P, -5.0, 0.17, 0, 0.17, 0.1);
  // The main rotor about y (four blades), the tail rotor on the fin's left about z
  const mainB: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 4; k++) mainB.push(clean(new THREE.BoxGeometry(4.0, 0.05, 0.32).translate(2.15, 0, 0).rotateY((k * Math.PI) / 2)));
  mainB.push(clean(new THREE.CylinderGeometry(0.26, 0.26, 0.16, 12)));
  P.spin(tint(mergeGeometries(mainB)!, INK), new THREE.CircleGeometry(4.2, 36).rotateX(-Math.PI / 2), new THREE.Vector3(0, H + 1.86, 0), new THREE.Vector3(0, 1, 0), 5);
  const tail = mergeGeometries([new THREE.BoxGeometry(0.11, 1.45, 0.04), new THREE.BoxGeometry(1.45, 0.11, 0.04)].map((g) => clean(g)))!;
  P.spin(tint(tail, INK), new THREE.CircleGeometry(0.74, 18), new THREE.Vector3(-6.3, H + 1.6, -0.16), new THREE.Vector3(0, 0, 1), 18);
  navLights(P, 0.9, 0.72, 1.42, [-6.7, H + 2.1, 0]);
  beacon(P, -0.9, H + 1.25, 0);
  beacon(P, 0.4, H - 1.22, 0);
  return P.model('utility', 10.9, 8.4);
}

/* ---------- The fighter ---------- */

function fighter(): AircraftModel {
  const P = new Parts();
  const H = FIGHTER_H;
  const st = FIGHTER_BODY;
  P.add('body', loft(st, () => HULL, { seg: 22 }));
  P.add('body', loft(st.slice(3, 9), () => UNDER, { seg: 22, from: 0.62, to: 0.88, out: 0.01 }));
  // The radome darker, a probe off its tip
  P.add('body', loft(st.slice(0, 3), () => HULL2, { seg: 22, out: 0.008 }));
  P.tubeX('body', INK, 4.74, 5.2, 0.035, 0.012, H + 0.05, 0, 6);
  // The bubble canopy (glowing at night), its bow inked; the spine behind it to the fin
  P.glass(new THREE.SphereGeometry(1, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.3, 0.5, 0.42).translate(2.35, H + 0.45, 0));
  P.add('body', new THREE.TorusGeometry(0.4, 0.024, 6, 14, Math.PI).rotateY(Math.PI / 2).scale(1, 1.15, 1).translate(3.2, H + 0.45, 0), INK);
  P.box('body', HULL, -0.6, H + 0.6, 0, 3.6, 0.26, 0.55);
  // An intake each side: its lip, the dark mouth just inside it
  for (const s of [1, -1]) {
    P.box('body', HULL2, 0.9, H - 0.15, s * 0.78, 2.2, 0.64, 0.46);
    P.box('body', INK, 2.012, H - 0.15, s * 0.78, 0.02, 0.52, 0.34);
  }
  // The wing, the tailplanes, the fin in the livery and the emblem on it; the belly the mains fold into
  belly(P, 'fighter');
  for (const s of [1, -1] as const) P.panel('body', HULL2, 'fighter', 'wing', s);
  for (const s of [1, -1] as const) P.panel('body', HULL2, 'fighter', 'tail', s);
  P.panel('accent', undefined, 'fighter', 'fin', 1);
  const FIN = PANELS.fighter!.fin;
  emblem(P, -3.55, 0.75, FIN.y, FIN.thick, 0.28);
  // The nozzle and its dark middle
  P.tubeX('body', STEEL, -5.05, -4.6, 0.4, 0.46, H + 0.02, 0, 16);
  P.add('body', new THREE.CircleGeometry(0.34, 16).rotateY(-Math.PI / 2).translate(-5.062, H + 0.02, 0), WALK);
  const tipY = place(PANELS.fighter!.wing, 1, -2.85, 3.3, 0)[1];
  navLights(P, -2.85, tipY, 3.36, [-4.86, FIN.y + 1.78, 0]);
  beacon(P, -1.4, H + 0.75, 0, 0.08);
  beacon(P, -0.2, H - 0.72, 0, 0.08);
  return P.model('fighter', 10.3, 6.8);
}

/** A base model, made once (aircraft.ts caches it) */
export function baseModel(kind: BaseKind): AircraftModel {
  return kind === 'transport' ? transport() : kind === 'trainer' ? trainer() : kind === 'utility' ? utility() : fighter();
}
