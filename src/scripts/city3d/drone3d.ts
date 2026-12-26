/*
 * The drone hangar and its race, drawn (docs/emporium-plan.md Phase 12; the rules and where everything stands drone.ts).
 *
 * - **The hangar** (into the inside's batch, complexinside3d.ts): on T17 the launch pad (a ring of light round a
 *   landing mark), the doors' frame in the glass's opening with the hazard-lit sill and a rail across it at the floor,
 *   the pad's rail where you stand; racks along the side walls on all three floors, drones parked on them.
 * - **The drones** are aircraft: on kit.ts's `BARE` layer (no ink, the owner's rule for every vehicle that flies),
 *   the parked ones in their own small batch.
 * - **The race** (`showRace()`, run by arcade-ui.ts): your drone, its rotors spinning, flown where the rules have it,
 *   tilted into its moves; the rings round the towers (the next one lit magenta, the rest cyan, the passed ones gone).
 *   They hang in the city's own group, not the inside's (they're out round the towers); put away after the race.
 */
import * as THREE from 'three';
import { Batch, PAL, bare, toon } from './kit';
import { DRONE, HANGAR_FLOORS, LAUNCH, PAD, PAD_RAIL, RINGS, RING_R, DOOR, droneView, hangarTurn, hangarY, onHangar, rackFeet } from './drone';
import { TOWERS } from './complex';

const main = TOWERS.find((t) => t.id === 'main')!;
const H = main.half;

interface Built {
  root: THREE.Object3D;
  race: THREE.Group;
  drone: THREE.Group;
  rotors: THREE.Mesh[];
  rings: THREE.InstancedMesh;
}
let built: Built | null = null;

/** A drone's model (a quad: body, arms, four rotors), `s` its scale; its rotors back for spinning (a film's drones too: director.ts) */
let blades: THREE.Material | null = null;
export function droneModel(s = 1): { g: THREE.Group; rotors: THREE.Mesh[] } {
  const g = new THREE.Group();
  const body = toon('#1b1f2e');
  const trim = toon(PAL.magenta);
  const arm = toon('#3a4058');
  // (one see-through blade material for every drone: the parked ones batch into a call a material)
  const blade = (blades ??= toon('#c8d2e8', { transparent: true, opacity: 0.55 }));
  g.add(new THREE.Mesh(new THREE.BoxGeometry(0.26 * s, 0.09 * s, 0.32 * s), body));
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.12 * s, 0.03 * s, 0.03 * s), trim);
  nose.position.set(0, 0.02 * s, 0.17 * s);
  g.add(nose);
  const rotors: THREE.Mesh[] = [];
  for (const [ax, az] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const a = new THREE.Mesh(new THREE.BoxGeometry(0.03 * s, 0.025 * s, 0.3 * s), arm);
    a.position.set(ax * 0.12 * s, 0, az * 0.12 * s);
    a.rotation.y = (ax * az * Math.PI) / 4;
    g.add(a);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.025 * s, 0.03 * s, 0.05 * s, 8), arm);
    hub.position.set(ax * 0.22 * s, 0.03 * s, az * 0.22 * s);
    g.add(hub);
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.22 * s, 0.006 * s, 0.03 * s), blade);
    r.position.set(ax * 0.22 * s, 0.06 * s, az * 0.22 * s);
    g.add(r);
    rotors.push(r);
  }
  return { g, rotors };
}

export function droneHangar(b: Batch, g: THREE.Group, low: boolean, steel: THREE.Material, light: (c: string) => THREE.Material) {
  if (built) return;
  /** A piece on hangar floor `i`'s plate at lx, y (over the floor), lz, turned `ry` on it */
  const put = (geo: THREE.BufferGeometry, i: number, lx: number, y: number, lz: number, ry = 0) => {
    const [x, z] = onHangar(i, lx, lz);
    return geo.rotateY(ry + hangarTurn(i)).translate(x, hangarY(i) + y, z);
  };
  const deck = toon('#232838');
  const mark = toon('#e8ecf4');
  const hazard = toon('#ffd36a');
  const rack = toon('#2a2f40');
  // The pad: a deck, its mark, a ring of light; the doors' frame, sill and rail
  b.add(put(new THREE.CylinderGeometry(0.75, 0.8, 0.04, low ? 14 : 28), LAUNCH, PAD[0], 0.02, PAD[1]), deck);
  b.add(put(new THREE.BoxGeometry(0.5, 0.006, 0.07), LAUNCH, PAD[0], 0.043, PAD[1]), mark);
  b.add(put(new THREE.BoxGeometry(0.07, 0.006, 0.5), LAUNCH, PAD[0], 0.043, PAD[1]), mark);
  b.add(put(new THREE.TorusGeometry(0.72, 0.014, 4, low ? 18 : 36).rotateX(Math.PI / 2), LAUNCH, PAD[0], 0.05, PAD[1]), light(PAL.cyan));
  const fz = -H + 0.16;
  for (const sx of [-1, 1]) b.add(put(new THREE.BoxGeometry(0.12, DOOR.h + 0.05, 0.14), LAUNCH, (sx * (DOOR.w + 0.12)) / 2, (DOOR.h + 0.05) / 2, fz), steel);
  b.add(put(new THREE.BoxGeometry(DOOR.w + 0.24, 0.1, 0.14), LAUNCH, 0, DOOR.h + 0.05, fz), steel);
  b.add(put(new THREE.BoxGeometry(DOOR.w, 0.03, 0.12), LAUNCH, 0, 0.015, fz), hazard);
  if (!low) b.add(put(new THREE.BoxGeometry(DOOR.w - 0.1, 0.012, 0.012), LAUNCH, 0, DOOR.h - 0.02, fz + 0.08), light(PAL.magenta));
  // (the rail across the doors at the floor, the drone flies over it; the pad's rail where you stand)
  for (const sx of [-1, 0, 1]) b.add(put(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 6), LAUNCH, sx * (DOOR.w / 2 - 0.15), 0.21, fz + 0.3), steel);
  b.add(put(new THREE.BoxGeometry(DOOR.w - 0.2, 0.04, 0.04), LAUNCH, 0, 0.42, fz + 0.3), steel);
  for (const [x0, z0, x1, z1] of [PAD_RAIL]) {
    b.add(put(new THREE.BoxGeometry(x1 - x0, 0.04, z1 - z0), LAUNCH, (x0 + x1) / 2, 0.45, (z0 + z1) / 2), steel);
    for (const x of [x0, x1]) b.add(put(new THREE.CylinderGeometry(0.02, 0.02, 0.45, 6), LAUNCH, x, 0.225, (z0 + z1) / 2), steel);
  }
  // The racks along the side walls, three shelves, the drones parked on them (their own bare batch)
  const parked = new Batch();
  for (const r of rackFeet()) {
    const [x0, z0, x1, z1] = r.b;
    const [mx, mz] = [(x0 + x1) / 2, (z0 + z1) / 2];
    for (const y of [0.05, 0.5, 0.95]) b.add(put(new THREE.BoxGeometry(x1 - x0, 0.03, z1 - z0), r.floor, mx, y, mz), rack);
    for (const x of [x0 + 0.03, x1 - 0.03]) for (const z of [z0 + 0.03, z1 - 0.03]) b.add(put(new THREE.BoxGeometry(0.04, 1.2, 0.04), r.floor, x, 0.6, z), rack);
    if (!low) b.add(put(new THREE.BoxGeometry(0.012, 0.012, z1 - z0 - 0.1), r.floor, x0 < 0 ? x1 : x0, 1.2, mz), light(PAL.cyan));
    if (low) continue;
    for (const y of [0.5, 0.95]) {
      for (let k = 0; k < 4; k++) {
        const z = z0 + ((k + 0.5) / 4) * (z1 - z0);
        const { g: m } = droneModel(0.85);
        m.updateMatrixWorld(true);
        m.traverse((o) => {
          if (!(o instanceof THREE.Mesh)) return;
          const geo = (o.geometry as THREE.BufferGeometry).clone().applyMatrix4(o.matrixWorld);
          parked.add(put(geo, r.floor, mx, y + 0.075, z, Math.PI / 2), o.material as THREE.Material);
        });
      }
    }
  }
  const pg = new THREE.Group();
  parked.build(pg, { cast: false, receive: false });
  g.add(bare(pg));

  /* ----- The race's pieces (in the city's group once a race is shown) ----- */
  const race = new THREE.Group();
  race.name = 'drone-race';
  race.visible = false;
  const { g: drone, rotors } = droneModel(1.4);
  race.add(drone);
  const rings = new THREE.InstancedMesh(new THREE.TorusGeometry(RING_R, 0.09, 6, low ? 24 : 40), toon('#ffffff'), RINGS.length);
  rings.frustumCulled = false;
  rings.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  race.add(rings);
  bare(race);
  built = { root: g, race, drone, rotors, rings };
}

const m4 = new THREE.Matrix4();
const q = new THREE.Quaternion();
const v = new THREE.Vector3();
const one = new THREE.Vector3(1, 1, 1);
const none = new THREE.Vector3(0, 0, 0);
const col = new THREE.Color();
const up = new THREE.Vector3(0, 1, 0);
let shownNext = -2;

interface RaceS {
  pos: { x: number; y: number; z: number };
  yaw: number;
  pitch: number;
  roll: number;
  next: number;
  t: number;
}
/** A race shown: the drone where it is, its rotors turning; the rings (the next lit). Null puts it all away */
export function showRace(s: unknown) {
  const B = built;
  if (!B) return;
  const st = s as RaceS | null;
  if (!st) {
    B.race.visible = false;
    shownNext = -2;
    return;
  }
  // (into the city's group, out of the inside's: it's flown round the towers)
  const top = B.root.parent;
  if (top && B.race.parent !== top) top.add(B.race);
  B.race.visible = true;
  B.drone.position.set(st.pos.x, st.pos.y, st.pos.z);
  B.drone.rotation.set(st.pitch, st.yaw, st.roll, 'YXZ');
  B.rotors.forEach((r, k) => (r.rotation.y = st.t * 40 * (k % 2 ? 1 : -1)));
  if (shownNext !== st.next) {
    shownNext = st.next;
    RINGS.forEach((g, k) => {
      const on = k >= st.next;
      q.setFromAxisAngle(up, Math.atan2(g.dir[0], g.dir[1]));
      m4.compose(on ? v.set(g.at.x, g.at.y, g.at.z) : v.set(0, -999, 0), q, on ? one : none);
      B.rings.setMatrixAt(k, m4);
      B.rings.setColorAt(k, col.set(k === st.next ? PAL.magenta : k < st.next + 4 ? PAL.cyan : '#3a6f8a'));
    });
    B.rings.instanceMatrix.needsUpdate = true;
    if (B.rings.instanceColor) B.rings.instanceColor.needsUpdate = true;
  }
}
/** The chase camera on the race */
export function raceCam(s: unknown) {
  const st = s as RaceS | null;
  return st ? droneView(st.pos, st.yaw) : null;
}
export { HANGAR_FLOORS, DRONE };
