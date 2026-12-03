/*
 * The claw machine's insides in 3D (docs/emporium-plan.md Phase 6; the rules are arcade-claw.ts, the machine where
 * arcadehall.ts `CLAW` stands): the plushies in a pile on its floor (each a made-up character: a round body, a head,
 * two ears, in its colours, arcade.ts `PLUSHIES`) and the claw on its cable over them, three prongs closing. Built with
 * the inside's detail (complexinside3d.ts `clawCase()`), shown as the game goes (arcade-ui.ts `showClaw()`); between
 * plays a pile at rest. A few draw calls, only near.
 */
import * as THREE from 'three';
import { toon } from './kit';
import { PLUSHIES } from './arcade';
import { CLAW } from './arcadehall';
import { CHUTE, rules as clawRules, type State } from './arcade-claw';
import { podY } from './complexplan';

/** The case's floor and top over the mezzanine, and its half-width inside (the rules' −1..1 across) */
export const CASE = { floor: 0.56, top: 1.28, half: CLAW.w / 2 - 0.1 } as const;
const MAX = 16;

interface Built {
  bodies: THREE.InstancedMesh;
  heads: THREE.InstancedMesh;
  ears: THREE.InstancedMesh;
  claw: THREE.Group;
  cable: THREE.Mesh;
  prongs: THREE.Mesh[];
}
let built: Built | null = null;
const rest = clawRules.create(7);

/** The case's contents, into `g` (once) */
export function clawCase(g: THREE.Group, low: boolean) {
  if (built) return;
  const seg = low ? 8 : 12;
  const make = (geo: THREE.BufferGeometry, n: number) => {
    const m = new THREE.InstancedMesh(geo, toon('#ffffff', { vertexColors: false }), n);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false;
    g.add(m);
    return m;
  };
  const bodies = make(new THREE.SphereGeometry(0.05, seg, seg / 2).scale(1, 0.85, 1), MAX);
  const heads = make(new THREE.SphereGeometry(0.036, seg, seg / 2), MAX);
  const ears = make(new THREE.SphereGeometry(0.013, 6, 4).scale(1, 1.4, 0.7), MAX * 2);
  const steel = toon('#c9d2e0');
  const claw = new THREE.Group();
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1, 5).translate(0, -0.5, 0), toon('#2a2f40'));
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.026, 0.04, 10), steel);
  claw.add(hub);
  const prongs = [0, 1, 2].map((k) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.07, 0.008).translate(0, -0.035, 0), steel);
    const arm = new THREE.Group();
    arm.rotation.y = (k * Math.PI * 2) / 3;
    p.position.set(0.026, -0.015, 0);
    arm.add(p);
    claw.add(arm);
    return p;
  });
  g.add(cable, claw);
  built = { bodies, heads, ears, claw, cable, prongs };
  showClaw(rest);
}

const m4 = new THREE.Matrix4();
const col = new THREE.Color();
/** The case as a game state shows it (the pile at rest between plays) */
export function showClaw(s: State | null) {
  if (!built) return;
  const st = s ?? rest;
  const fy = podY(1);
  const [cx, cz] = [CLAW.x, CLAW.z];
  const at = (x: number, z: number) => [cx + x * CASE.half, cz + z * CASE.half] as const;
  const clawY = fy + CASE.top - st.y * (CASE.top - CASE.floor - 0.11);
  const [hx, hz] = at(st.x, st.z);
  const { bodies, heads, ears } = built;
  let n = 0;
  st.toys.forEach((t, i) => {
    let [x, z] = at(t.x, t.z);
    let y = fy + CASE.floor + 0.04;
    if (i === st.held) [x, z, y] = [hx, hz, clawY - 0.1];
    else if (st.falling && st.falling.i === i) y = clawY - 0.1 + (fy + CASE.floor + 0.04 - (clawY - 0.1)) * st.falling.f;
    const pl = PLUSHIES[t.kind];
    m4.makeRotationY(t.turn).setPosition(x, y, z);
    bodies.setMatrixAt(n, m4);
    bodies.setColorAt(n, col.set(pl.body));
    m4.makeRotationY(t.turn).setPosition(x + Math.sin(t.turn) * 0.012, y + 0.06, z + Math.cos(t.turn) * 0.012);
    heads.setMatrixAt(n, m4);
    heads.setColorAt(n, col.set(pl.body));
    for (const s2 of [-1, 1]) {
      m4.makeRotationY(t.turn).setPosition(x + Math.cos(t.turn) * s2 * 0.024, y + 0.094, z - Math.sin(t.turn) * s2 * 0.024);
      ears.setMatrixAt(n * 2 + (s2 > 0 ? 1 : 0), m4);
      ears.setColorAt(n * 2 + (s2 > 0 ? 1 : 0), col.set(pl.trim));
    }
    n++;
  });
  bodies.count = heads.count = n;
  ears.count = n * 2;
  for (const m of [bodies, heads, ears]) {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }
  // The claw: its hub at the cable's end, the prongs closing in by how shut it is
  built.claw.position.set(hx, clawY, hz);
  built.cable.position.set(hx, fy + CASE.top + 0.02, hz);
  built.cable.scale.y = Math.max(0.01, fy + CASE.top + 0.02 - clawY);
  for (const p of built.prongs) p.rotation.z = 0.5 - st.shut * 0.75;
}
/** Where the chute is in the world (the drawing's) */
export const chuteAt = () => [CLAW.x + CHUTE.x * CASE.half, CLAW.z + CHUTE.z * CASE.half] as const;
