/*
 * The east tower's hologram theatre, drawn (docs/emporium-plan.md Phase 13; the stages, seats and the show's timing
 * theatre.ts). The stages and seats go into the inside's batch: a dark dais with a lit ring round its edge and the
 * projector's lens in its middle, the seats dark with a thin light along each back's top. The show is its own small
 * group over each stage, moved as it plays and shown only on the floor the camera's on: hologram glass (see-through,
 * never bright enough to bloom) in the city's cyan and pink, a scan ring passing up through each act as it
 * materialises and fades. The acts: a dancer (a made-up figure of boxes), the Emporium's tower built floor by floor
 * and turning, the Sky Wheel turning, a comet's tail spiralling up round the stage. Under reduced motion each stage
 * holds a still of its act.
 */
import * as THREE from 'three';
import { Batch, PAL, toon } from './kit';
import { TOWERS } from './complex';
import { SEAT, SEATS, STAGE, STAGES, STILL, showAt, theatreTurn, theatreY, type Act } from './theatre';

const east = TOWERS.find((t) => t.id === 'east')!;
const COMET = 36;
let built: ((camY: number, t: number) => void) | null = null;

/** The theatre into the inside's batch (`b`) and its show into `g`; returns the show's update (the camera's height, seconds) */
export function theatre(b: Batch, g: THREE.Group, low: boolean, steel: THREE.Material, light: (c: string) => THREE.Material): (camY: number, t: number) => void {
  if (built) return built;
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** A piece on floor `i`'s plate (x, z on it, y over the floor, turned `ry` about its own middle) into the world */
  const put = (geo: THREE.BufferGeometry, i: number, x: number, y: number, z: number, ry = 0) =>
    geo
      .rotateY(ry)
      .translate(x, theatreY(i) + y, z)
      .rotateY(theatreTurn(i))
      .translate(east.cx, 0, east.cz);
  const dais = toon('#15121e');
  const seatMat = toon('#221d2c');
  const cyan = light(PAL.cyan);
  const pink = light(PAL.magenta);

  for (const s of STAGES) {
    const [x, z] = s.at;
    b.add(put(new THREE.CylinderGeometry(STAGE.r, STAGE.r + 0.04, STAGE.h, low ? 18 : 32), s.floor, x, STAGE.h / 2, z), dais);
    b.add(put(new THREE.TorusGeometry(STAGE.r + 0.005, 0.012, 4, low ? 24 : 40).rotateX(Math.PI / 2), s.floor, x, STAGE.h + 0.004, z), cyan);
    b.add(put(new THREE.CylinderGeometry(0.12, 0.14, 0.03, low ? 10 : 16), s.floor, x, STAGE.h + 0.015, z), steel);
    b.add(put(new THREE.TorusGeometry(0.1, 0.008, 4, low ? 10 : 16).rotateX(Math.PI / 2), s.floor, x, STAGE.h + 0.034, z), pink);
  }
  for (const s of SEATS) {
    // (the seat's pan, its back leaning back, a light along the back's top; its frame's foot)
    b.add(put(new THREE.BoxGeometry(SEAT.w, 0.08, SEAT.d - 0.04).translate(0, 0, 0.02), s.floor, s.x, SEAT.hip - 0.06, s.z, s.ry), seatMat);
    b.add(put(new THREE.BoxGeometry(SEAT.w, SEAT.back - SEAT.hip + 0.06, 0.07).rotateX(-0.14).translate(0, 0, -SEAT.d / 2 + 0.03), s.floor, s.x, (SEAT.back + SEAT.hip) / 2 - 0.03, s.z, s.ry), seatMat);
    b.add(put(new THREE.BoxGeometry(0.16, SEAT.hip - 0.1, 0.16), s.floor, s.x, (SEAT.hip - 0.1) / 2, s.z, s.ry), steel);
    if (!low) b.add(put(new THREE.BoxGeometry(SEAT.w - 0.04, 0.012, 0.012).translate(0, 0, -SEAT.d / 2 + 0.005), s.floor, s.x, SEAT.back + 0.018, s.z, s.ry), cyan);
  }

  /* ----- The show: a group a stage, its acts' pieces ----- */
  const holo = (c: string, o = 0.42) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide });
  const hc = holo('#4fdcff');
  const hp = holo('#ff5ab8');
  const hl = holo('#c8f7ff', 0.6);
  type Show = { root: THREE.Group; acts: Record<Act, THREE.Object3D>; scan: THREE.Mesh; limbs: THREE.Object3D[]; body: THREE.Object3D; plates: THREE.Mesh[]; wheel: THREE.Object3D; comet: THREE.InstancedMesh; floor: number; k: number };
  const shows: Show[] = STAGES.map((s, k) => {
    const root = new THREE.Group();
    const [wx, wz] = (() => {
      const [c, sn] = [Math.cos(theatreTurn(s.floor)), Math.sin(theatreTurn(s.floor))];
      return [east.cx + s.at[0] * c + s.at[1] * sn, east.cz - s.at[0] * sn + s.at[1] * c];
    })();
    root.position.set(wx, theatreY(s.floor) + STAGE.h, wz);
    root.rotation.y = theatreTurn(s.floor);
    root.visible = false;
    g.add(root);
    const mesh = (geo: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D) => {
      const o = new THREE.Mesh(geo, m);
      parent.add(o);
      return o;
    };
    // The dancer: a figure of boxes, its limbs hung from pivots
    const dancer = new THREE.Group();
    const body = new THREE.Group();
    dancer.add(body);
    mesh(new THREE.BoxGeometry(0.22, 0.3, 0.12).translate(0, 0.62, 0), hc, body);
    mesh(new THREE.BoxGeometry(0.15, 0.15, 0.15).translate(0, 0.86, 0), hl, body);
    mesh(new THREE.BoxGeometry(0.2, 0.05, 0.05).translate(0, 0.92, 0.06), hp, body);
    const limbs: THREE.Object3D[] = [];
    for (const [px, py, len, w] of [
      [-0.14, 0.75, 0.3, 0.07],
      [0.14, 0.75, 0.3, 0.07],
      [-0.07, 0.47, 0.46, 0.09],
      [0.07, 0.47, 0.46, 0.09],
    ]) {
      const pv = new THREE.Group();
      pv.position.set(px, py, 0);
      mesh(new THREE.BoxGeometry(w, len, w).translate(0, -len / 2, 0), py > 0.6 ? hc : hp, pv);
      body.add(pv);
      limbs.push(pv);
    }
    root.add(dancer);
    // The tower: ten turned plates, built from the bottom up
    const tower = new THREE.Group();
    const plates: THREE.Mesh[] = [];
    for (let f = 0; f < 10; f++) {
      const m = mesh(new THREE.BoxGeometry(0.34 - f * 0.012, 0.075, 0.34 - f * 0.012), f % 3 === 2 ? hp : hc, tower);
      m.position.y = 0.1 + f * 0.1;
      m.rotation.y = (f * Math.PI) / 30;
      plates.push(m);
    }
    mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.22, 4).translate(0, 1.18, 0), hl, tower);
    root.add(tower);
    // The wheel: its rim, spokes and cabins on its stand
    const wheelAct = new THREE.Group();
    const wheel = new THREE.Group();
    wheel.position.y = 0.66;
    mesh(new THREE.TorusGeometry(0.46, 0.014, 4, low ? 24 : 40), hc, wheel);
    for (let n = 0; n < 8; n++) {
      const a = (n * Math.PI) / 4;
      mesh(new THREE.BoxGeometry(0.008, 0.46, 0.008).translate(0, 0.23, 0).rotateZ(a), hl, wheel);
      mesh(new THREE.BoxGeometry(0.07, 0.07, 0.07).translate(Math.sin(a) * 0.46, Math.cos(a) * 0.46, 0), hp, wheel);
    }
    wheelAct.add(wheel);
    for (const sx of [-1, 1]) mesh(new THREE.BoxGeometry(0.02, 0.7, 0.02).translate(sx * 0.17, 0.32, 0).rotateZ(-sx * 0.25), hl, wheelAct);
    root.add(wheelAct);
    // The comet: its tail's sparks, instanced
    const comet = new THREE.InstancedMesh(new THREE.BoxGeometry(0.045, 0.045, 0.045), hc, COMET);
    comet.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    comet.frustumCulled = false;
    root.add(comet);
    // The scan ring that passes up through an act as it comes and goes
    const scan = mesh(new THREE.TorusGeometry(STAGE.r * 0.8, 0.006, 4, low ? 24 : 40).rotateX(Math.PI / 2), hl, root);
    return { root, acts: { dancer, tower, wheel: wheelAct, comet }, scan, limbs, body, plates, wheel, comet, floor: s.floor, k };
  });

  const m4 = new THREE.Matrix4();
  const qq = new THREE.Quaternion();
  const vv = new THREE.Vector3();
  const sv = new THREE.Vector3();
  const play = (sh: Show, t: number) => {
    const { act, at, fade } = showAt(t, sh.k);
    for (const [id, o] of Object.entries(sh.acts)) o.visible = id === act;
    const o = sh.acts[act];
    // (materialising: the act grows up from the stage as the scan ring passes; fading, the other way)
    o.scale.set(1, Math.max(0.02, fade), 1);
    sh.scan.visible = fade < 1;
    sh.scan.position.y = fade * STAGE.top;
    if (act === 'dancer') {
      const beat = at * 4.2;
      o.rotation.y = at * 0.5;
      sh.body.position.y = Math.abs(Math.sin(beat)) * 0.05;
      sh.body.rotation.z = Math.sin(beat) * 0.08;
      sh.limbs[0].rotation.z = -2.2 + Math.sin(beat) * 0.6;
      sh.limbs[1].rotation.z = 2.2 + Math.sin(beat + Math.PI) * 0.6;
      sh.limbs[2].rotation.x = Math.sin(beat) * 0.5;
      sh.limbs[3].rotation.x = -Math.sin(beat) * 0.5;
    } else if (act === 'tower') {
      // (built a floor at a time over the first half, then turning)
      const n = Math.min(sh.plates.length, Math.floor(at / 0.7) + 1);
      sh.plates.forEach((p, f) => (p.visible = f < n));
      o.rotation.y = at * 0.35;
    } else if (act === 'wheel') {
      sh.wheel.rotation.z = -at * 0.45;
      o.rotation.y = Math.sin(at * 0.3) * 0.6;
    } else {
      for (let n = 0; n < COMET; n++) {
        const u = n / COMET;
        const a = at * 1.6 - u * 5;
        const r = 0.18 + u * 0.42;
        vv.set(Math.cos(a) * r, 0.2 + ((at * 0.35 + u) % 1) * 1.0, Math.sin(a) * r);
        const s = 1 - u * 0.75;
        m4.compose(vv, qq, sv.setScalar(s));
        sh.comet.setMatrixAt(n, m4);
      }
      sh.comet.instanceMatrix.needsUpdate = true;
    }
  };
  built = (camY: number, t: number) => {
    for (const sh of shows) {
      const y = theatreY(sh.floor);
      const on = camY > y - 0.2 && camY < y + 1.7;
      sh.root.visible = on;
      if (on) play(sh, reduced ? STILL : t);
    }
  };
  return built;
}
