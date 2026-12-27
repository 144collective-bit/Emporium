/*
 * A film's range scene drawn (docs/film-plan.md Phase 6; its rules in filmrange.ts): Degen on his mark with a gun
 * from the Armoury, turning onto the patrol drones and taking them down, the drones as target practice draws them
 * (combat.ts), falling in smoke and bursting where they come down. Its own chunk, fetched by the director when a film
 * has a range scene.
 *
 * Degen's figure stands by locomotion.ts and holds his gun by stance.ts, as another player's does (remote.ts); its
 * springs depend on the frames before, so, as the fight's figures do (filmring.ts), played on it steps on from the
 * last frame and sought anywhere else it runs on afresh from a moment before (`WARM`).
 *
 * The effects (the muzzle flash, the tracers, the brass, the hits' sparks, a drone's smoke and its burst) are worked
 * out afresh each frame from the scene's own clock (filmrange.ts), so slow motion draws them out and a scrub or an
 * export shows them the same. Nothing here is a target but the drones.
 */
import * as THREE from 'three';
import { loadHeads, lookOutfit, type Degen } from './character';
import { playerDegen } from './playerfig';
import { copyPose, createLocomotion, placeRoot, type Locomotion } from './locomotion';
import { buildGun, gunSpec, type Gun } from './guns';
import { holdGun, newStance, type Stance } from './stance';
import { DRONES, TICK } from './combat-sim';
import { actionSpan, actionTime, cameraAt, type Film } from './film';
import { degenAt, droneAt, EYE, hitSparks, rangeRun, recentShots, recoilAt, RANGE_FX, type FilmRange, type RangeRun } from './filmrange';
import { fx, glowTex, mergeMeshes, neon, PAL, toon } from './kit';
import { FIGURE_SCALE } from './figure';
import { clearings, setPatrolAway, type Clearing } from './makeway';
import { stoppers } from './life';
import { DEFAULT_LOOK } from '../net/profile-data';

/** A jump further than this (ticks) is a seek: Degen's springs run on afresh from `WARM` ticks before it */
const JUMP = 15;
const WARM = 30;
/** The crowd and the traffic keep this far off his mark while he's on screen */
const BERTH = 3;
/** The walk's kick (walk.ts: at most this much a shot) */
const KICK = 0.04;
/** Effects nearer the camera than this are hidden (a spark filling the frame) */
const NEAR = 0.6;
/** How many of each effect at once */
const POOL = { tracer: 6, shell: 10, spark: 6, smoke: 12, boom: 3 };

/** What the scene's drawing is made from: the gun and what Degen wears (a new one, a new figure) */
export const rangeKey = (f: Film) => (f.range ? `${f.range.gun}/${JSON.stringify(f.look ?? null)}` : '');

export interface RangeScene {
  /** The scene at `t` seconds into the film */
  pose(film: Film, t: number): void;
  dispose(): void;
}

/** A patrol drone as target practice draws it (combat.ts): its body, pod, arms, rotor hubs, blurred discs, light */
function droneModel(geo: ReturnType<typeof droneGeo>, blur: THREE.Material) {
  const g = new THREE.Group();
  const parts = [new THREE.Mesh(geo.body, toon('#4f5d31')), new THREE.Mesh(geo.pod, toon(PAL.ink))];
  const discs: THREE.Mesh[] = [];
  for (const [ax, az] of [
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
  ]) {
    const arm = new THREE.Mesh(geo.arm, toon('#2b2a33'));
    arm.position.set(ax * 0.22, 0.02, az * 0.22);
    arm.rotation.y = -Math.atan2(az, ax);
    const hub = new THREE.Mesh(geo.rotor, toon('#14121f'));
    hub.position.set(ax * 0.36, 0.07, az * 0.36);
    hub.scale.set(0.2, 1, 1);
    const disc = new THREE.Mesh(geo.disc, blur);
    disc.position.set(ax * 0.36, 0.075, az * 0.36);
    parts.push(arm, hub);
    discs.push(disc);
  }
  const discsMesh = fx(mergeMeshes(discs, { cast: false, receive: false }));
  g.add(mergeMeshes(parts, { cast: true, receive: false }), discsMesh);
  const light = new THREE.Mesh(geo.light, neon('#ff2a2a', 0.6, 2.2));
  light.position.set(0, 0.09, -0.18);
  g.add(fx(light));
  return { g, discs: discsMesh, light };
}
const droneGeo = () => ({
  body: new THREE.BoxGeometry(0.42, 0.14, 0.42),
  pod: new THREE.SphereGeometry(0.08, 10, 8).translate(0, -0.09, 0.12),
  arm: new THREE.BoxGeometry(0.34, 0.04, 0.05),
  rotor: new THREE.BoxGeometry(0.34, 0.01, 0.04),
  disc: new THREE.CircleGeometry(0.17, 16).rotateX(-Math.PI / 2),
  light: new THREE.SphereGeometry(0.035, 8, 6),
});

/** The range scene's figure, drones and effects for a film (ready once the heads are in, if he wears one) */
export async function makeRange(scene: THREE.Scene, film: Film): Promise<RangeScene> {
  const g0 = film.range!;
  const look = lookOutfit(film.look ?? DEFAULT_LOOK);
  if (look.character) await loadHeads().catch(() => null);
  const group = new THREE.Group();
  scene.add(group);

  // Degen and his gun
  const fig: Degen = playerDegen(look);
  fig.g.scale.setScalar(FIGURE_SCALE);
  if (fig.held) fig.held.visible = false;
  const pivot = new THREE.Group();
  const gun: Gun = buildGun(g0.gun, 'olive', { shadows: true });
  pivot.add(gun.group);
  fig.torso.add(pivot);
  group.add(fig.g);
  let loco: Locomotion = createLocomotion();
  let stance: Stance = newStance();

  // The drones
  const geo = droneGeo();
  const blur = new THREE.MeshBasicMaterial({ color: '#14121f', transparent: true, opacity: 0.5, depthWrite: false });
  const drones = DRONES.map(() => {
    const d = droneModel(geo, blur);
    group.add(d.g);
    return d;
  });

  // The effects
  const sprite = (colour: string, additive: boolean) => {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: colour, transparent: true, depthWrite: false, fog: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
    m.visible = false;
    group.add(fx(m));
    return m;
  };
  const flash = sprite('#ffd36b', true);
  const sparks = Array.from({ length: POOL.spark }, () => sprite('#ffe9a8', true));
  const smoke = Array.from({ length: POOL.smoke }, () => sprite('#3a3a48', false));
  const booms = Array.from({ length: POOL.boom }, () => sprite('#ff8a3a', true));
  const tracerGeo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0, 0.5);
  const tracerMat = new THREE.MeshBasicMaterial({ color: '#ffe9a8', transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
  const tracers = Array.from({ length: POOL.tracer }, () => {
    const m = fx(new THREE.Mesh(tracerGeo, tracerMat));
    m.visible = false;
    group.add(m);
    return m;
  });
  const shellGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.03, 6).rotateZ(Math.PI / 2);
  const shellMat = toon('#d9a441');
  const shells = Array.from({ length: POOL.shell }, () => {
    const m = new THREE.Mesh(shellGeo, shellMat);
    m.visible = false;
    group.add(m);
    return m;
  });

  const clear: Clearing = { x: g0.x, z: g0.z, r: BERTH, on: false };
  clearings.push(clear);
  const stop: (typeof stoppers)[number] = { x: g0.x, z: g0.z, r: BERTH, on: false };
  stoppers.push(stop);

  let run: RangeRun | null = null;
  /** The ticks into the scene last drawn (null: start afresh) */
  let last: number | null = null;
  const muzzle = new THREE.Vector3();
  const tv = new THREE.Vector3();
  const tq = new THREE.Quaternion();
  const zAxis = new THREE.Vector3(0, 0, 1);

  /** Degen posed `u` ticks in, his springs stepped `dt` seconds on */
  const step = (r: RangeRun, g: FilmRange, u: number, dt: number) => {
    const s = degenAt(r, u);
    const x = g.x;
    const z = g.z;
    const y = r.ground;
    loco.update({ dt, t: u * TICK, x, y, z, vx: 0, vz: 0, face: s.yaw, grounded: true, vy: 0, scale: FIGURE_SCALE, ground: () => y, armed: true });
    const P = fig.pose;
    copyPose(loco.pose, P);
    // (the aim's pitch: up positive here, down positive in the hold)
    holdGun(P, stance, pivot, gun, { aim: Math.max(s.ads, s.target >= 0 ? 0.4 : 0), ready: 1, draw: 1, pitch: -s.pitch, recoil: recoilAt(r, u * TICK) * KICK, reload: s.reload, dt });
    const free = 1 - stance.cheek;
    P.headPitch = THREE.MathUtils.lerp(P.headPitch, THREE.MathUtils.clamp(-s.pitch * 0.6, -0.45, 0.55), free);
    P.headYaw *= 1 - free;
    fig.update();
    placeRoot(fig.g, x, y, z, s.yaw, FIGURE_SCALE, loco.root);
  };

  const hideAll = (list: THREE.Object3D[]) => {
    for (const m of list) m.visible = false;
  };

  const drawFx = (r: RangeRun, f: Film, g: FilmRange, t: number, s: number, u: number) => {
    const [cx, cy, cz] = cameraAt(f, t).pos;
    const far = (x: number, y: number, z: number) => Math.hypot(x - cx, y - cy, z - cz) > NEAR;
    const on = g.fx !== false;
    // The muzzle: where the gun's muzzle is now
    fig.g.updateMatrixWorld(true);
    gun.group.localToWorld(muzzle.copy(gunSpec(gun.id).muzzle));
    const shots = on ? recentShots(r, s, RANGE_FX.shell) : [];
    const fresh = shots.filter((k) => k.age < RANGE_FX.flash);
    flash.visible = fresh.length > 0 && far(muzzle.x, muzzle.y, muzzle.z);
    if (flash.visible) {
      const k = 1 - fresh[fresh.length - 1].age / RANGE_FX.flash;
      flash.position.copy(muzzle);
      flash.scale.setScalar(0.1 + 0.12 * k);
      (flash.material as THREE.SpriteMaterial).opacity = 0.5 + 0.4 * k;
      (flash.material as THREE.SpriteMaterial).rotation = (fresh[fresh.length - 1].shot.tick * 2.39) % 6.28;
    }
    gun.setGlow(flash.visible ? 1 : 0);
    // The tracers: a streak from the muzzle out along the shot's line
    const tr = shots.filter((k) => k.age < RANGE_FX.tracer).slice(-POOL.tracer);
    tracers.forEach((m, i) => {
      const k = tr[i];
      m.visible = !!k;
      if (!k) return;
      const [tx, ty, tz] = k.shot.to;
      tv.set(tx, ty, tz).sub(muzzle);
      const len = tv.length();
      const p = k.age / RANGE_FX.tracer;
      const head = Math.min(len, len * (p + 0.35));
      const tail = Math.min(len, len * p);
      tv.normalize();
      m.position.copy(muzzle).addScaledVector(tv, tail);
      m.quaternion.copy(tq.setFromUnitVectors(zAxis, tv));
      m.scale.set(0.012, 0.012, Math.max(0.05, head - tail));
    });
    tracerMat.opacity = 0.9;
    // The brass: thrown out to his right and up, falling to the ground
    const sh = shots.slice(-POOL.shell);
    shells.forEach((m, i) => {
      const k = sh[i];
      m.visible = !!k;
      if (!k) return;
      const a = degenAt(r, k.shot.tick).yaw;
      // (right, up and ahead, metres a second)
      const [rt, up, ah] = RANGE_FX.throw;
      // (forward (sin, cos); his right is (-cos, sin))
      const rx = -Math.cos(a);
      const rz = Math.sin(a);
      const fx0 = Math.sin(a);
      const fz0 = Math.cos(a);
      // (the gun's port: just ahead of him and to his right, at his chest: figure.ts's size)
      const x0 = g.x + fx0 * 0.16 + rx * 0.07;
      const z0 = g.z + fz0 * 0.16 + rz * 0.07;
      const y0 = r.ground + EYE - 0.08;
      const ta = k.age;
      const yy = Math.max(r.ground + 0.01, y0 + up * ta - 4.9 * ta * ta);
      m.position.set(x0 + (rx * rt + fx0 * ah) * ta, yy, z0 + (rz * rt + fz0 * ah) * ta);
      m.rotation.set(ta * 21, a + ta * 13, 0);
    });
    // The hits' sparks
    const hs = hitSparks(r, s, g).slice(-POOL.spark);
    sparks.forEach((m, i) => {
      const k = hs[i];
      m.visible = !!k && far(...k.at);
      if (!m.visible) return;
      m.position.set(...k.at);
      m.scale.setScalar(0.25 + 0.6 * k.age);
      (m.material as THREE.SpriteMaterial).opacity = 1 - k.age;
    });
    // The drones going down: smoke behind them as they fall, a burst where they're hit and where they land
    const puffs: { x: number; y: number; z: number; size: number; a: number }[] = [];
    const bursts: { x: number; y: number; z: number; k: number }[] = [];
    if (on)
      for (const dn of r.downs) {
        const since = s - dn.tick * TICK;
        if (since < 0 || since > 3) continue;
        if (since < RANGE_FX.boom * 0.6) bursts.push({ x: dn.at[0], y: dn.at[1], z: dn.at[2], k: since / (RANGE_FX.boom * 0.6) });
        const now = droneAt(r, dn.drone, u);
        if (now.crash >= 0 && now.crash < RANGE_FX.boom) bursts.push({ x: now.x, y: now.y + 0.3, z: now.z, k: now.crash / RANGE_FX.boom });
        // (a trail of puffs back along its fall, each rising and spreading as it ages)
        for (let j = 0; j < 4; j++) {
          const back = j * 0.12;
          if (since - back < 0) break;
          const was = droneAt(r, dn.drone, u - back / TICK);
          const age = back + Math.max(0, now.crash);
          if (age > 1.6) continue;
          puffs.push({ x: was.x, y: was.y + age * 0.6, z: was.z, size: 0.35 + age * 0.9, a: 0.65 * (1 - age / 1.6) });
        }
      }
    const bs = bursts.slice(-POOL.boom);
    booms.forEach((m, i) => {
      const k = bs[i];
      m.visible = !!k && far(k.x, k.y, k.z);
      if (!m.visible) return;
      m.position.set(k.x, k.y, k.z);
      m.scale.setScalar(0.8 + 2.2 * Math.sqrt(k.k));
      (m.material as THREE.SpriteMaterial).opacity = (1 - k.k) * 0.95;
    });
    const ps = puffs.slice(-POOL.smoke);
    smoke.forEach((m, i) => {
      const k = ps[i];
      m.visible = !!k && far(k.x, k.y, k.z);
      if (!m.visible) return;
      m.position.set(k.x, k.y, k.z);
      m.scale.setScalar(k.size);
      (m.material as THREE.SpriteMaterial).opacity = k.a;
    });
  };

  return {
    pose(f: Film, t: number) {
      const span = actionSpan(f, 'range');
      const g = f.range;
      const on = !!span && !!g && t >= span[0] - 1e-9 && t <= span[1] + 1e-9;
      group.visible = on;
      clear.on = stop.on = on;
      setPatrolAway(on);
      if (!on || !g) {
        last = null;
        return;
      }
      clear.x = stop.x = g.x;
      clear.z = stop.z = g.z;
      const r = rangeRun(g);
      if (r !== run) {
        run = r;
        last = null;
      }
      const s = Math.max(0, actionTime(f, 'range', t));
      const u = s / TICK;
      if (last === null || u < last - 1e-6 || u - last > JUMP) {
        loco = createLocomotion();
        stance = newStance();
        last = Math.max(0, u - WARM);
        step(r, g, last, 0);
      }
      // (on a tick at a time)
      while (u - last > 1e-6) {
        const next = Math.min(u, Math.floor(last + 1e-6) + 1);
        step(r, g, next, (next - last) * TICK);
        last = next;
      }
      if (u <= 1e-6 && last === u) step(r, g, u, 0);
      // The drones: where the scene has them, the discs and light out once one's down
      drones.forEach((d, i) => {
        const at = droneAt(r, i, u);
        d.g.visible = at.up || at.falling || at.crash < 2.5;
        d.g.position.set(at.x, at.y, at.z);
        // (combat-sim's heading: its forward (sin, cos), as the figure's)
        d.g.rotation.set(at.up ? 0 : at.tilt, at.heading, at.up ? 0 : at.tilt * 0.6, 'YXZ');
        d.discs.visible = at.up;
        d.light.visible = at.up;
      });
      if (g.fx === false) {
        hideAll([flash, ...sparks, ...smoke, ...booms, ...tracers, ...shells]);
        gun.setGlow(0);
      } else drawFx(r, f, g, t, s, u);
    },
    dispose() {
      setPatrolAway(false);
      for (const [list, x] of [
        [clearings, clear],
        [stoppers, stop],
      ] as [unknown[], unknown][]) {
        const k = list.indexOf(x);
        if (k >= 0) list.splice(k, 1);
      }
      fig.dispose();
      gun.dispose();
      for (const d of drones)
        d.g.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh && m.geometry !== geo.light) m.geometry.dispose();
        });
      for (const x of Object.values(geo)) x.dispose();
      blur.dispose();
      for (const m of [flash, ...sparks, ...smoke, ...booms]) (m.material as THREE.Material).dispose();
      tracerGeo.dispose();
      tracerMat.dispose();
      shellGeo.dispose();
      group.removeFromParent();
    },
  };
}
