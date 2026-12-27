/*
 * Ironside Works' life drawn (docs/industry-plan.md Phase 6b; the data is ironlife.ts), from the quarter's chunk
 * (industry3d.ts `register()`): the floodlight masts as sites, and what moves on the main thread from the clock.
 *
 * All the machines are made of boxes, so they're one instanced mesh between them, a colour a box: the scrapyard's
 * crane (its boom, its rope and grab, the shell it carries), the water works' scraper arms, the two forklifts and the
 * gulls on the wing. The smoke's the only other: puffs, one instanced mesh. Two draws for all of it, on every tier.
 * Placed only while the camera's near; under reduced motion where they are at `STILL`. The workers and the shifts go
 * into the crowd's spare slots (life.ts `addPeople()`; phones leave out half).
 */
import * as THREE from 'three';
import { Batch, neon, toon } from './kit';
import { addPeople } from './life';
import { nearGate } from './nearby';
import { site } from './tilework';
import { SLAB } from './world';
import type { Tick } from './world';
import { FLOOD, FLOODS } from './ironlamps';
import { FORKLIFT, FORKLIFTS, GULLS, SCRAPERS, SHIFT_PEOPLE, SMOKES, STILL, WORKERS, forkliftAt, fromCrane, grabAt, gullAt, puffAt, scraperAt } from './ironlife';
import { CRANE, SHELL } from './ironscrap';
import { TANK, TANKS } from './ironwater';
import { IRONSIDE_RECT } from './industry';

const S = SLAB;
type V3 = [number, number, number];

const STEEL = '#2b2a33';
const GREY = '#6b6878';
const YELLOW = '#d9a52c';
const RUST = '#8a4a32';
const DARK = '#20242e';
const TYRE = '#1e1d22';
const RED = '#a8483a';
const WHITE = '#eceff2';
const WING = '#9c98a6';
const SODIUM = neon('#ffb35a', 0.3, 1.3);

/* ---------- The machines, box by box ---------- */

/** A box of a machine: where it is in its part (its size in it), its colour */
interface Bit {
  part: number;
  local: THREE.Matrix4;
  color: string;
}
const at = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => new THREE.Matrix4().makeScale(x1 - x0, y1 - y0, z1 - z0).setPosition((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
/** A box along a line, w across it and h deep */
function along(p: V3, q: V3, w: number, h: number) {
  const [a, b] = [new THREE.Vector3(...p), new THREE.Vector3(...q)];
  const up = Math.hypot(q[0] - p[0], q[2] - p[2]) < 1e-6 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  return new THREE.Matrix4().lookAt(b, a, up).scale(new THREE.Vector3(w, h, a.distanceTo(b))).setPosition(a.add(b).multiplyScalar(0.5));
}

/** Every machine's boxes, and how each of its parts is placed at a time (`place`: a matrix a part, in order) */
function machines(low: boolean) {
  const bits: Bit[] = [];
  let parts = 0;
  const part = (boxes: [THREE.Matrix4, string][]) => {
    for (const [local, color] of boxes) bits.push({ part: parts, local, color });
    return parts++;
  };
  // The crane above its footing (ironscrap3d.ts has the footing and turntable): out along +x, up, across +z
  const { deck, boom, grab } = CRANE;
  const [f, e, t] = [boom.foot, boom.elbow, boom.tip];
  const crane = part([
    [at(-1.7, deck.y, -0.95, 1.1, deck.y + 0.25, 0.95), STEEL],
    [at(-1.65, deck.y + 0.25, -0.85, -0.35, deck.y + 1.35, 0.85), YELLOW],
    [at(0.05, deck.y + 0.25, 0.28, 1.0, deck.y + 1.65, 0.92), YELLOW],
    [at(0.12, deck.y + 0.85, 0.34, 1.015, deck.y + 1.5, 0.935), DARK],
    [along([f[0], f[1], 0], [e[0], e[1], 0], 0.34, 0.5), YELLOW],
    [along([e[0], e[1], 0], [t[0], t[1], 0], 0.26, 0.36), YELLOW],
    [along([0.95, deck.y + 0.3, 0], [f[0] + (e[0] - f[0]) * 0.62, f[1] + (e[1] - f[1]) * 0.62, 0], 0.16, 0.16), GREY],
  ]);
  // The grab under the boom's tip (its middle at 0), its rope a tile tall, and the shell it carries
  const tines = Array.from({ length: low ? 4 : 5 }, (_, i, l = low ? 4 : 5): [THREE.Matrix4, string][] => {
    const [c, s] = [Math.cos((i / l) * Math.PI * 2), Math.sin((i / l) * Math.PI * 2)];
    return [
      [along([c * 0.22, -0.1, s * 0.22], [c * grab.r, -0.42, s * grab.r], 0.12, 0.1), RUST],
      [along([c * grab.r, -0.4, s * grab.r], [c * 0.24, -0.95, s * 0.24], 0.12, 0.08), RUST],
    ];
  }).flat();
  const claw = part([[at(-0.24, -0.17, -0.24, 0.24, 0.17, 0.24), GREY], ...tines]);
  const rope = part([[at(-0.035, 0, -0.035, 0.035, 1, 0.035), STEEL]]);
  const { l, w, h } = SHELL;
  const shell = part([
    [at(-l / 2, h * 0.04, -w / 2, l / 2, h * 0.56, w / 2), RED],
    [at(-l * 0.33, h * 0.56, -w * 0.43, l * 0.17, h * 0.96, w * 0.43), RED],
    [at(-l * 0.29, h * 0.64, -w * 0.445, l * 0.13, h * 0.84, w * 0.445), DARK],
  ]);
  // The scrapers' arms, out along +x over the water
  const out = TANK.r - TANK.t - 0.2;
  const arms = Array.from({ length: SCRAPERS }, () =>
    part([
      [along([0, TANK.wall + 0.3, 0], [out, TANK.wall + 0.2, 0], 0.16, 0.16), STEEL],
      [along([0, TANK.water + 0.12, 0], [out, TANK.water + 0.12, 0], 0.1, 0.1), STEEL],
      ...[0.3, 0.6, 0.9].map((k): [THREE.Matrix4, string] => [at(out * k - 0.03, TANK.water + 0.12, -0.03, out * k + 0.03, TANK.wall + 0.25, 0.03), STEEL]),
    ])
  );
  // The forklifts: front along +x, the mast and forks ahead (the forks and what's on them a part of their own)
  const [L, W, H] = [FORKLIFT.l, FORKLIFT.w, FORKLIFT.h];
  const trucks = FORKLIFTS.map((_, i) => ({
    body: part([
      [at(-L / 2, 0.16, -W / 2, L * 0.16, 0.55, W / 2), i ? RED : YELLOW],
      [at(-L / 2, 0.55, -W * 0.42, -L * 0.28, 0.78, W * 0.42), STEEL],
      [at(-L * 0.42, H - 0.06, -W * 0.44, L * 0.12, H, W * 0.44), STEEL],
      ...[-1, 1].flatMap((s): [THREE.Matrix4, string][] => [
        [at(L * 0.16, 0.08, s * W * 0.3 - 0.04, L * 0.21, H + 0.12, s * W * 0.3 + 0.04), STEEL],
        [at(-L * 0.42, 0.5, s * W * 0.4 - 0.025, -L * 0.39, H, s * W * 0.4 + 0.025), STEEL],
        [at(-L * 0.42, 0, s * W * 0.5 - 0.06, -L * 0.26, 0.28, s * W * 0.5 + 0.02), TYRE],
        [at(L * 0.0, 0, s * W * 0.5 - 0.06, L * 0.16, 0.28, s * W * 0.5 + 0.02), TYRE],
      ]),
    ]),
    forks: part([
      [at(L * 0.21, 0, -W * 0.36, L * 0.24, 0.4, W * 0.36), STEEL],
      ...[-1, 1].map((s): [THREE.Matrix4, string] => [at(L * 0.24, 0, s * 0.2 - 0.05, L / 2, 0.04, s * 0.2 + 0.05), STEEL]),
      // (a pallet of planks, or of sacks)
      [at(L * 0.25, 0.04, -W * 0.44, L / 2, 0.4, W * 0.44), i ? '#c9c2b2' : '#b08a56'],
    ]),
  }));
  // The gulls on the wing: a body and a head, a wing either side hinged at it
  const gulls = Array.from({ length: GULLS }, () => ({
    body: part([
      [at(-0.17, -0.05, -0.055, 0.12, 0.05, 0.055), WHITE],
      [at(0.12, -0.02, -0.035, 0.22, 0.05, 0.035), WHITE],
    ]),
    wings: [1, -1].map((s) => part([[at(-0.07, -0.008, Math.min(0, s * 0.4), 0.08, 0.008, Math.max(0, s * 0.4)), WING]])),
  }));

  const m = Array.from({ length: parts }, () => new THREE.Matrix4());
  const [q, e3, v, k] = [new THREE.Quaternion(), new THREE.Euler(), new THREE.Vector3(), new THREE.Vector3(1, 1, 1)];
  const set = (i: number, x: number, y: number, z: number, yaw: number, sy = 1) => m[i].compose(v.set(x, y, z), q.setFromEuler(e3.set(0, yaw, 0)), k.set(1, sy, 1));
  const hinge = new THREE.Matrix4();
  const place = (time: number) => {
    const g = grabAt(time);
    set(crane, CRANE.at[0], S, CRANE.at[1], -g.turn);
    const [gx, gz] = fromCrane(g.turn);
    set(claw, gx, S + g.grab, gz, -g.turn);
    set(rope, gx, S + g.grab, gz, 0, t[1] - g.grab);
    const [sx, sz] = fromCrane(g.shell.turn);
    set(shell, sx, S + g.shell.y, sz, -g.shell.turn);
    arms.forEach((p, i) => set(p, TANKS[i][0], S, TANKS[i][1], -scraperAt(i, time)));
    trucks.forEach((p, i) => {
      const o = forkliftAt(FORKLIFTS[i], time);
      set(p.body, o.x, S, o.z, o.yaw);
      set(p.forks, o.x, S + o.forks, o.z, o.yaw);
    });
    gulls.forEach((p, i) => {
      const o = gullAt(i, time);
      m[p.body].compose(v.set(o.x, o.y, o.z), q.setFromEuler(e3.set(o.bank, o.yaw, 0, 'YXZ')), k.set(1, 1, 1));
      p.wings.forEach((w, n) => m[w].multiplyMatrices(m[p.body], hinge.makeRotationX((n ? 1 : -1) * (0.15 + o.beat * 0.55))));
    });
    return m;
  };
  return { bits, place };
}

/** Puts what moves in the scene and keeps it going */
function life(scene: THREE.Scene, tick: (f: Tick) => void, low: boolean) {
  // (one sphere round the whole quarter for each: culled together when you look away, never by a box of its own)
  const [x0, z0, x1, z1] = IRONSIDE_RECT;
  const round = new THREE.Sphere(new THREE.Vector3((x0 + x1) / 2, 12, (z0 + z1) / 2), Math.hypot(x1 - x0, z1 - z0) / 2 + 26);
  const instanced = (geo: THREE.BufferGeometry, n: number, name: string) => {
    const im = new THREE.InstancedMesh(geo, toon('#ffffff'), n);
    im.name = name;
    im.boundingSphere = round;
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.castShadow = im.receiveShadow = !low;
    scene.add(im);
    return im;
  };
  const { bits, place } = machines(low);
  const boxes = instanced(new THREE.BoxGeometry(1, 1, 1), bits.length, 'ironside machines');
  const c = new THREE.Color();
  bits.forEach((b, i) => boxes.setColorAt(i, c.set(b.color)));
  const puffs = SMOKES.flatMap((s) => Array.from({ length: s.n }, (_, i) => ({ s, i })));
  const smoke = instanced(new THREE.IcosahedronGeometry(1, low ? 0 : 1), puffs.length, 'ironside smoke');
  smoke.castShadow = false;
  puffs.forEach(({ s }, i) => smoke.setColorAt(i, c.set(s.steam ? '#e6e4ee' : '#a9a5b4')));

  const m = new THREE.Matrix4();
  const draw = (t: number) => {
    const at = place(t);
    bits.forEach((b, i) => boxes.setMatrixAt(i, m.multiplyMatrices(at[b.part], b.local)));
    boxes.instanceMatrix.needsUpdate = true;
    puffs.forEach(({ s, i }, n) => {
      const p = puffAt(s, i, t);
      smoke.setMatrixAt(n, m.makeRotationY(i * 1.7 + n).scale(new THREE.Vector3(p.r, p.r * 0.86, p.r)).setPosition(p.x, p.y, p.z));
    });
    smoke.instanceMatrix.needsUpdate = true;
  };
  addPeople(WORKERS.filter((_, i) => !low || i % 2 === 0), SHIFT_PEOPLE.filter((p) => !low || !p.trim));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  draw(reduced ? STILL : Date.now() / 1000);
  if (reduced) return;
  const near = nearGate();
  tick(() => {
    if (near(x0, z0, x1, z1)) draw(Date.now() / 1000);
  });
}

export function registerLife(low: boolean, scene: THREE.Scene | null, tick?: (f: Tick) => void) {
  const [steel, grey] = [toon(STEEL), toon(GREY)];
  FLOODS.forEach(([x, z], i) =>
    site(`ironside floodlight ${i}`, [x - 1, z - 1, x + 1, z + 1], (into) => {
      const b = new Batch();
      const { half, h } = FLOOD;
      b.box(x - half * 1.8, S, z - half * 1.8, half * 3.6, 0.3, half * 3.6, grey);
      b.box(x - half * 0.7, S + 0.3, z - half * 0.7, half * 1.4, h - 0.6, half * 1.4, steel);
      b.box(x - 0.75, S + h - 0.3, z - 0.07, 1.5, 0.14, 0.14, steel);
      for (const d of [-0.5, 0.5]) {
        b.box(x + d - 0.2, S + h - 0.55, z - 0.2, 0.4, 0.24, 0.4, steel);
        b.box(x + d - 0.16, S + h - 0.6, z - 0.16, 0.32, 0.06, 0.32, SODIUM);
      }
      b.build(into, { cast: true, receive: true });
    })
  );
  if (scene && tick) life(scene, tick, low);
}
