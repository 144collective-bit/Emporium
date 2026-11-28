/*
 * Driving on the stage (docs/meridian-plan.md, Phase 3): the car made for Port Meridian, the Shrike, drawn and
 * driven in a map city. The rules are mapdrive.ts (Sector 7's own car rules, carstep.ts, on a city with levels);
 * this is the view: the car's model, the keys and the touch buttons, the chase camera and the frame loop, which
 * runs only while you're driving (the stage itself draws only when something changes). Its own chunk, fetched the
 * first time Drive is pressed.
 */
import * as THREE from 'three';
import type { MapControls } from 'three/addons/controls/MapControls.js';
import { moving, neon, toon } from './kit';
import { districtAt, type CityMap } from './citymap';
import type { Roads } from './maproads';
import { placeSolids } from './maplandmarks';
import { SHRIKE, carYaw, newMapCar, pitchOf, shrikeTune, stepMapCar, type MapCar, type MapWorld, type Solid } from './mapdrive';

/** The camera behind the car: how far back and how high, in the open and in a tunnel, and how quickly it comes round */
const CHASE = { back: 6.2, up: 2.5, tunnelBack: 4.2, tunnelUp: 1.25, look: 0.7, turn: 4.5, ease: 7 } as const;
/** A speed in tiles a second as the dial reads it (a tile is about 1.8 m; the dial reads km/h) */
const DIAL = 6.5;

/** The Shrike: a low wedge with a dark canopy, a lit bar across its nose and its tail, and a thin glow along each sill */
function buildShrike() {
  const { L, W, r, h } = SHRIKE;
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  const half = L / 2;
  const side = (pts: [number, number][], width: number, mat: THREE.Material) => {
    const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    const g = new THREE.ExtrudeGeometry(shape, { depth: width - 0.08, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelOffset: -0.04, bevelSegments: 1 });
    g.translate(0, 0, -(width - 0.08) / 2);
    const m = new THREE.Mesh(g, mat);
    body.add(m);
    return m;
  };
  // The lower body: a wedge, low at the nose, a kicked-up tail
  side([[half, 0.14], [half, 0.3], [half - 0.55, 0.4], [-half + 0.5, 0.44], [-half, 0.5], [-half, 0.16], [-half + 0.2, 0.12], [half - 0.2, 0.1]], W, toon('#d9dde8'));
  // The canopy: one dark piece of glass, set back
  side([[0.55, 0.4], [0.1, h], [-0.55, h], [-0.95, 0.44]], W * 0.78, toon('#0c1020'));
  // Lit: the nose's bar, the tail's, a glow along each sill (thin, so the bloom doesn't wash the car out)
  body.add(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.035, W * 0.8).translate(half + 0.005, 0.27, 0), neon('#dff6ff')));
  body.add(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, W * 0.86).translate(-half - 0.005, 0.42, 0), neon('#ff2a3d')));
  for (const z of [-1, 1]) body.add(new THREE.Mesh(new THREE.BoxGeometry(L * 0.62, 0.02, 0.02).translate(0, 0.115, z * (W / 2 - 0.02)), neon('#3fe0ff')));
  // Wheels: a tyre and a lit hub, the front pair on pivots that steer
  const tyre = new THREE.CylinderGeometry(r, r, 0.2, 14).rotateX(Math.PI / 2);
  const hub = new THREE.CylinderGeometry(r * 0.45, r * 0.45, 0.21, 8).rotateX(Math.PI / 2);
  const wheels: THREE.Object3D[] = [];
  const steer: THREE.Object3D[] = [];
  for (const x of [-SHRIKE.wheelbase / 2, SHRIKE.wheelbase / 2])
    for (const z of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(x, r, z * (W / 2 - 0.1));
      const wheel = new THREE.Group();
      wheel.add(new THREE.Mesh(tyre, toon('#101018')), new THREE.Mesh(hub, toon('#7c8296')));
      pivot.add(wheel);
      group.add(pivot);
      wheels.push(wheel);
      if (x > 0) steer.push(pivot);
    }
  moving(group);
  return { group, body, wheels, steer };
}

export interface StageDrive {
  /** Driving now */
  readonly on: boolean;
  /** Gets in or out; true when now driving */
  toggle(): boolean;
  /** Holds the loop (the page is hidden) or lets it run again */
  pause(held: boolean): void;
  dispose(): void;
}

export function createStageDrive(d: {
  root: HTMLElement;
  canvas: HTMLCanvasElement;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: MapControls;
  map: CityMap;
  roads: Roads;
  /** Draws a frame now */
  render(): void;
  /** Says a line under the city's name (null: the stage's own line again) */
  say(line: string | null): void;
  /** The stage's own view again, on leaving the car */
  home(): void;
  /** Told when the car's left (Esc gets out as well as the bar's button) */
  left(): void;
}): StageDrive {
  const { map, roads } = d;
  const [hx, hz] = [map.size[0] / 2 - 1.5, map.size[1] / 2 - 1.5];
  // What a car can run into: the piers at their own heights, and the landmarks' shafts
  const solids: Solid[] = [
    ...roads.piers.map((p): Solid => [p.x - 0.45, p.z - 0.45, p.x + 0.45, p.z + 0.45, p.foot, p.top]),
    ...map.places.filter((p) => p.kind === 'landmark').flatMap((p) => placeSolids(p.id, p.at)),
  ];
  const world: MapWorld = { roads, solids, bounds: [-hx, -hz, hx, hz] };
  const tune = shrikeTune();
  const model = buildShrike();
  model.group.visible = false;
  model.group.rotation.order = 'YZX';
  d.scene.add(model.group);
  const start = (): MapCar => newMapCar(map.spawn.at[0], roads.ground(...map.spawn.at), map.spawn.at[1], carYaw(map.spawn.yaw));
  let car = start();

  /* ---------- The keys and the touch buttons ---------- */
  const held = { gas: false, brake: false, left: false, right: false, hand: false };
  const KEYS: Record<string, keyof typeof held> = { KeyW: 'gas', ArrowUp: 'gas', KeyS: 'brake', ArrowDown: 'brake', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'hand' };
  let on = false;
  let paused = false;
  const key = (e: KeyboardEvent, down: boolean) => {
    if (!on || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = KEYS[e.code];
    if (k) {
      held[k] = down;
      e.preventDefault();
    } else if (down && e.code === 'KeyR') {
      // Back on the last road it stood on, stopped
      car = newMapCar(car.last.x, car.last.y, car.last.z, car.last.yaw);
      e.preventDefault();
    } else if (down && e.code === 'Escape') leave();
  };
  const onDown = (e: KeyboardEvent) => key(e, true);
  const onUp = (e: KeyboardEvent) => key(e, false);
  document.addEventListener('keydown', onDown);
  document.addEventListener('keyup', onUp);
  const release = () => {
    for (const k of Object.keys(held) as (keyof typeof held)[]) held[k] = false;
  };
  addEventListener('blur', release);

  // The touch pad: steering under the left thumb, the pedals under the right (shown on touch screens while driving)
  const pad = document.createElement('div');
  pad.className = 'stage-pad mk-skin';
  pad.hidden = true;
  const group = (cls: string) => {
    const g = document.createElement('div');
    g.className = cls;
    pad.append(g);
    return g;
  };
  const button = (into: HTMLElement, text: string, label: string, k: keyof typeof held, cls = '') => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `mk-btn stage-pad-btn ${cls}`.trim();
    b.textContent = text;
    b.setAttribute('aria-label', label);
    const set = (v: boolean) => (e: Event) => {
      e.preventDefault();
      held[k] = v;
    };
    b.addEventListener('pointerdown', (e) => {
      b.setPointerCapture(e.pointerId);
      set(true)(e);
    });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, set(false));
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    into.append(b);
  };
  const steerPad = group('stage-pad-side');
  button(steerPad, '◀', 'Steer left', 'left');
  button(steerPad, '▶', 'Steer right', 'right');
  const pedals = group('stage-pad-side');
  button(pedals, 'Brake', 'Brake', 'brake');
  button(pedals, 'Gas', 'Gas', 'gas', 'is-main');
  d.root.append(pad);
  const touch = matchMedia('(pointer: coarse)').matches;

  /* ---------- The loop ---------- */
  const fwd = new THREE.Vector3();
  const want = new THREE.Vector3();
  const look = new THREE.Vector3();
  let camYaw = car.yaw;
  let frame = 0;
  let last = 0;
  let said = '';
  let spin = 0;
  function place(dt: number, snap: boolean) {
    model.group.position.set(car.x, car.y, car.z);
    model.group.rotation.set(0, car.yaw, pitchOf(car) * 0.6);
    spin -= (car.speed * dt) / SHRIKE.r;
    for (const w of model.wheels) w.rotation.z = spin;
    for (const p of model.steer) p.rotation.y = -car.steer;
    // The camera comes round behind the nose, lower and nearer under a roof
    const roofed = car.y < roads.ground(car.x, car.z) - 1.5;
    let turn = car.yaw - camYaw;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    camYaw += snap ? turn : turn * Math.min(1, CHASE.turn * dt);
    fwd.set(Math.cos(camYaw), 0, -Math.sin(camYaw));
    const back = roofed ? CHASE.tunnelBack : CHASE.back;
    const up = roofed ? CHASE.tunnelUp : CHASE.up;
    want.set(car.x - fwd.x * back, car.y + up, car.z - fwd.z * back);
    // (never under the ground it's over, in the open)
    if (!roofed) want.y = Math.max(want.y, roads.ground(want.x, want.z) + 0.8);
    if (snap) d.camera.position.copy(want);
    else d.camera.position.lerp(want, Math.min(1, CHASE.ease * dt));
    look.set(car.x + fwd.x * 2, car.y + CHASE.look, car.z + fwd.z * 2);
    d.camera.lookAt(look);
  }
  function tick(now: number) {
    frame = 0;
    if (!on || paused) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 1 / 60);
    last = now;
    const inp = { throttle: (held.gas ? 1 : 0) - (held.brake ? 1 : 0), steer: (held.right ? 1 : 0) - (held.left ? 1 : 0), handbrake: held.hand };
    // (in steps no longer than a sixtieth: a slow frame mustn't carry the car through a pier)
    const steps = Math.max(1, Math.ceil(dt * 60));
    let splash = false;
    for (let i = 0; i < steps; i++) splash = stepMapCar(car, inp, tune, dt / steps, world).splash || splash;
    place(dt, splash);
    const where = districtAt(map, [car.x, car.z])?.name ?? 'Open ground';
    const line = `${SHRIKE.name} · ${Math.round(Math.abs(car.speed) * DIAL)} · ${where}`;
    if (line !== said) d.say((said = line));
    d.render();
    frame = requestAnimationFrame(tick);
  }
  function enter() {
    on = true;
    d.controls.enabled = false;
    model.group.visible = true;
    pad.hidden = !touch;
    camYaw = car.yaw;
    place(0, true);
    last = performance.now();
    d.canvas.focus({ preventScroll: true });
    if (!frame && !paused) frame = requestAnimationFrame(tick);
  }
  function leave() {
    on = false;
    release();
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    pad.hidden = true;
    d.controls.enabled = true;
    d.say(null);
    said = '';
    // (the car stays where it was left; the view goes back over the level)
    d.home();
    d.left();
  }

  return {
    get on() {
      return on;
    },
    toggle() {
      if (on) leave();
      else enter();
      return on;
    },
    pause(h) {
      paused = h;
      if (h) {
        release();
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
      } else if (on && !frame) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    },
    dispose() {
      on = false;
      if (frame) cancelAnimationFrame(frame);
      document.removeEventListener('keydown', onDown);
      document.removeEventListener('keyup', onUp);
      removeEventListener('blur', release);
      pad.remove();
      d.scene.remove(model.group);
    },
  };
}
