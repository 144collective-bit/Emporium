/*
 * Driving on the stage (docs/meridian-plan.md, Phase 3 and "The cars"): a car picked from Sector 7's own and the
 * Shrike made for Port Meridian (mapcars.ts), drawn and driven in a map city, with what Sector 7's cars do at the
 * wheel: each model's own handling and drift, its lights (brakes, reversing, indicators), its gears on the readout,
 * three cameras (V), a lean in the turns, the keys, the touch pad and a gamepad. The rules are mapdrive.ts (Sector 7's own car rules, carstep.ts, on a city with levels);
 * this is the view: the car's model, the keys and the touch buttons, the chase camera and the frame loop, which
 * runs only while you're driving (the stage itself draws only when something changes). Its own chunk, fetched the
 * first time Drive is pressed.
 */
import * as THREE from 'three';
import type { MapControls } from 'three/addons/controls/MapControls.js';
import { moving, neon, toon } from './kit';
import { districtAt, type CityMap } from './citymap';
import { guardSolids, type Roads } from './maproads';
import { placeSolids } from './maplandmarks';
import { SHRIKE, blockGrid, carYaw, newMapCar, pitchOf, stepMapCar, type MapCar, type MapWorld, type Solid } from './mapdrive';
import { buildingBlocks, cityOf } from './mapbuildings';
import { monoBlocks } from './mapmono';
import { MAP_CARS, cleanMapCar, leanOf, mapCar, mapTune, nextMapView, type MapCarId, type MapView } from './mapcars';
import { createCar } from './cars';
import { carLights, gearOf, motorOf, newSignal } from './drive-sim';

/** The camera behind the car: how far back and how high, in the open and in a tunnel, and how quickly it comes round */
const CHASE = { back: 6.2, up: 2.5, tunnelBack: 4.2, tunnelUp: 1.25, look: 0.7, turn: 4.5, ease: 7 } as const;
/** The far camera, and the driver's eye (over the bonnet: how far ahead of the car's middle, as a share of its length, and how high) */
const FAR = { back: 11.5, up: 5.2 } as const;
const EYE = { ahead: 0.08, up: 0.78 } as const;
/** At top speed: how much wider the view opens (degrees), and how much lower and nearer the chase camera sits to the road */
const RUSH = { fov: 26, drop: 0.75, pull: 1.4, shake: 0.035 } as const;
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
  let spin = 0;
  const tail = body.children[body.children.length - 3] as THREE.Mesh;
  const [tailMat, brakeMat, backMat] = [neon('#ff2a3d'), neon('#ff5a4d', 1, 3.4), neon('#fff1d6')];
  return {
    group,
    /** Rolls the wheels by a distance travelled, and steers the front ones */
    drive(dist: number, turn: number) {
      spin -= dist / r;
      for (const w of wheels) w.rotation.z = spin;
      for (const p of steer) p.rotation.y = turn;
    },
    lights(brake: boolean, reverse: boolean) {
      tail.material = reverse ? backMat : brake ? brakeMat : tailMat;
    },
    dispose() {
      group.removeFromParent();
    },
  };
}

/** A car to drive, whichever it is: the Shrike, or one of Sector 7's models (cars.ts `createCar()`) */
interface Wheels {
  group: THREE.Object3D;
  drive(dist: number, turn: number): void;
  lights(brake: boolean, reverse: boolean, turn: 'L' | 'R' | null): void;
  dispose(): void;
}
const buildCar = (id: MapCarId): Wheels => (id === 'shrike' ? buildShrike() : createCar(id, mapCar(id).paint));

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
  /** How far over the land a road's top is drawn (the car stands on that, not in it) */
  lift: number;
  /** The car picked last time, and somewhere to keep the pick */
  car: unknown;
  keep(car: MapCarId): void;
  /** Where the car's button goes: the stage's bar */
  acts: HTMLElement | null;
}): StageDrive {
  const { map, roads } = d;
  const [hx, hz] = [map.size[0] / 2 - 1.5, map.size[1] / 2 - 1.5];
  // What a car can run into: the piers at their own heights, and the landmarks' shafts
  const solids: Solid[] = [
    ...roads.piers.map((p): Solid => [p.x - 0.45, p.z - 0.45, p.x + 0.45, p.z + 0.45, p.foot, p.top]),
    ...map.places.filter((p) => p.kind === 'landmark').flatMap((p) => placeSolids(p.id, p.at)),
    // (the crash barriers on the decks' tight bends)
    ...guardSolids(roads),
  ];
  // (and what stands turned to any angle: the buildings, the bridges over the streets, the monorail's pylons and cores)
  const { mono, city } = cityOf(map, roads);
  const world: MapWorld = { roads, solids, bounds: [-hx, -hz, hx, hz], blocks: blockGrid([...buildingBlocks(city), ...monoBlocks(mono, roads)]) };
  let id = cleanMapCar(d.car);
  let card = mapCar(id);
  let tune = mapTune(id);
  // The car stands in a rig that carries it and turns it; inside, it leans
  const rig = new THREE.Group();
  rig.visible = false;
  rig.rotation.order = 'YZX';
  d.scene.add(rig);
  let model = buildCar(id);
  rig.add(model.group);
  const signal = newSignal();
  let view: MapView = 'near';
  const start = (): MapCar => newMapCar(map.spawn.at[0], roads.ground(...map.spawn.at), map.spawn.at[1], carYaw(map.spawn.yaw));
  let car = start();

  /* ---------- The keys and the touch buttons ---------- */
  const held = { gas: false, brake: false, left: false, right: false, hand: false };
  /** A gamepad's sticks and triggers this frame (0 when there's none) */
  const stick = { steer: 0, gas: 0, brake: 0, hand: false };
  const padWas = { view: false, out: false };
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
    } else if (down && e.code === 'KeyV') {
      view = nextMapView(view);
      e.preventDefault();
    } else if (down && e.code === 'KeyC') {
      garage.hidden = !garage.hidden;
      e.preventDefault();
    } else if (down && e.code === 'Escape') {
      if (!garage.hidden) garage.hidden = true;
      else leave();
    }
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
  button(steerPad, 'Drift', 'Handbrake', 'hand');
  button(pedals, 'Brake', 'Brake', 'brake');
  button(pedals, 'Gas', 'Gas', 'gas', 'is-main');
  d.root.append(pad);
  const touch = matchMedia('(pointer: coarse)').matches;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- The cars: a button on the bar, and a card to pick from ---------- */
  const garage = document.createElement('div');
  garage.className = 'stage-cars mk-skin';
  garage.hidden = true;
  garage.setAttribute('role', 'dialog');
  garage.setAttribute('aria-label', 'Cars');
  const head = document.createElement('div');
  head.className = 'stage-cars-head';
  const title = document.createElement('h2');
  title.textContent = 'Cars';
  const shut = document.createElement('button');
  shut.type = 'button';
  shut.className = 'stage-hint-x';
  shut.setAttribute('aria-label', 'Close');
  shut.textContent = '×';
  shut.addEventListener('click', () => (garage.hidden = true));
  head.append(title, shut);
  const list = document.createElement('div');
  list.className = 'stage-cars-list';
  const rows = new Map<MapCarId, HTMLButtonElement>();
  for (const c of MAP_CARS) {
    const m = mapCar(c);
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'stage-car';
    const name = document.createElement('strong');
    name.textContent = m.name;
    const kind = document.createElement('span');
    kind.textContent = m.kind;
    const bars = document.createElement('span');
    bars.className = 'stage-car-bars';
    for (const [label, v] of [['Speed', m.speed], ['Pick-up', m.accel], ['Grip', m.grip]] as const) {
      const bar = document.createElement('i');
      bar.title = label;
      bar.style.setProperty('--v', String(Math.min(1, v)));
      bars.append(bar);
    }
    row.append(name, kind, bars);
    row.addEventListener('click', () => pick(c));
    rows.set(c, row);
    list.append(row);
  }
  garage.append(head, list);
  d.root.append(garage);
  const carBtn = document.createElement('button');
  carBtn.type = 'button';
  carBtn.className = 'mk-btn is-small';
  carBtn.textContent = 'Car';
  carBtn.addEventListener('click', () => (garage.hidden = !garage.hidden));
  // (after Drive, the bar's first button)
  d.acts?.insertBefore(carBtn, d.acts.children[1] ?? null);
  const mark = () => {
    for (const [c, row] of rows) row.classList.toggle('is-on', c === id);
  };
  mark();
  /** Takes another car: the same place, the same speed, its own handling */
  function pick(next: MapCarId) {
    if (next !== id) {
      id = next;
      card = mapCar(id);
      tune = mapTune(id);
      model.dispose();
      model = buildCar(id);
      rig.add(model.group);
      car.speed = Math.min(car.speed, tune.top);
      d.keep(id);
      mark();
      said = '';
      if (on) place(0, false);
      d.render();
    }
    garage.hidden = true;
    if (on) d.canvas.focus({ preventScroll: true });
  }

  /* ---------- The loop ---------- */
  const fwd = new THREE.Vector3();
  const want = new THREE.Vector3();
  const look = new THREE.Vector3();
  let camYaw = car.yaw;
  let frame = 0;
  let last = 0;
  let said = '';
  let lift = 0;
  let was = 0;
  let shownY = car.y;
  let tilt = 0;
  const fov0 = d.camera.fov;
  const lean = { roll: 0, pitch: 0 };
  function place(dt: number, snap: boolean) {
    // On a road it stands on the road's top, which is drawn a little over the land (never sunk in it)
    const up = car.on || car.air ? d.lift : 0;
    lift = snap ? up : lift + (up - lift) * Math.min(1, 12 * dt);
    // (on the ground the body rides the road's small steps on its springs: a junction on a hill or a kerb is a
    // soft rise, never a hop; in the air it's where it is)
    shownY = snap || car.air ? car.y : shownY + (car.y - shownY) * Math.min(1, 16 * dt);
    tilt = snap ? 0 : tilt + (pitchOf(car) * (car.air ? 0.6 : 0.35) - tilt) * Math.min(1, 7 * dt);
    rig.position.set(car.x, shownY + lift, car.z);
    rig.rotation.set(0, car.yaw, tilt);
    // The body leans out of a turn and tips under the pedals, as Sector 7's cars do
    const to = dt ? leanOf(car, (car.speed - was) / dt) : { roll: 0, pitch: 0 };
    was = car.speed;
    const k = snap ? 1 : Math.min(1, 6 * dt);
    lean.roll += (to.roll - lean.roll) * k;
    lean.pitch += (to.pitch - lean.pitch) * k;
    model.group.rotation.set(lean.roll, 0, lean.pitch);
    model.drive(car.speed * dt, -car.steer);
    // The camera comes round behind the nose, lower and nearer under a roof
    const roofed = car.y < roads.ground(car.x, car.z) - 1.5;
    let turn = car.yaw - camYaw;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    camYaw += snap ? turn : turn * Math.min(1, CHASE.turn * dt);
    fwd.set(Math.cos(camYaw), 0, -Math.sin(camYaw));
    // The faster it goes the wider the view opens: the road rushes at you (never under reduced motion)
    const rush = still ? 0 : Math.min(1, Math.abs(car.speed) / tune.top) ** 1.6;
    const fov = fov0 + RUSH.fov * rush;
    if (Math.abs(d.camera.fov - fov) > 0.05) {
      d.camera.fov += (fov - d.camera.fov) * (snap ? 1 : Math.min(1, 4 * dt));
      d.camera.updateProjectionMatrix();
    }
    if (view === 'first') {
      // The driver's eye: over the bonnet, turning with the car itself
      camYaw = car.yaw;
      fwd.set(Math.cos(camYaw), 0, -Math.sin(camYaw));
      d.camera.position.set(car.x + fwd.x * card.L * EYE.ahead, car.y + lift + EYE.up, car.z + fwd.z * card.L * EYE.ahead);
      look.set(car.x + fwd.x * 12, car.y + lift + EYE.up - 0.5 + Math.sin(pitchOf(car)) * 12, car.z + fwd.z * 12);
      d.camera.lookAt(look);
      return;
    }
    const far = view === 'far' && !roofed;
    // (a little further back the faster it goes)
    const back = (roofed ? CHASE.tunnelBack : far ? FAR.back : CHASE.back) - RUSH.pull * rush;
    const high = (roofed ? CHASE.tunnelUp : far ? FAR.up : CHASE.up) - (roofed ? 0 : RUSH.drop * rush);
    want.set(car.x - fwd.x * back, car.y + high, car.z - fwd.z * back);
    // (never under the ground it's over, in the open)
    if (!roofed) want.y = Math.max(want.y, roads.ground(want.x, want.z) + 0.8);
    if (snap) d.camera.position.copy(want);
    else d.camera.position.lerp(want, Math.min(1, CHASE.ease * dt));
    // (and a fine tremble in the picture near top speed)
    const shake = RUSH.shake * rush * rush;
    look.set(car.x + fwd.x * 2 + (Math.random() - 0.5) * shake, car.y + CHASE.look + (Math.random() - 0.5) * shake, car.z + fwd.z * 2 + (Math.random() - 0.5) * shake);
    d.camera.lookAt(look);
  }
  function tick(now: number) {
    frame = 0;
    if (!on || paused) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 1 / 60);
    last = now;
    readPad();
    if (!on) return;
    const clamp = (v: number) => Math.max(-1, Math.min(1, v));
    const inp = { throttle: clamp((held.gas ? 1 : 0) - (held.brake ? 1 : 0) + stick.gas - stick.brake), steer: clamp((held.right ? 1 : 0) - (held.left ? 1 : 0) + stick.steer), handbrake: held.hand || stick.hand };
    // (in steps no longer than a sixtieth: a slow frame mustn't carry the car through a pier)
    const steps = Math.max(1, Math.ceil(dt * 120));
    let splash = false;
    for (let i = 0; i < steps; i++) splash = stepMapCar(car, inp, tune, dt / steps, world).splash || splash;
    place(dt, splash);
    const lamps = carLights(car, inp, signal, dt);
    model.lights(lamps.brake, lamps.reverse, lamps.turn && Math.floor(now / 350) % 2 ? lamps.turn : null);
    const where = districtAt(map, [car.x, car.z])?.name ?? 'Open ground';
    const { gear } = card.electric ? motorOf(car.speed, tune.top, inp.throttle) : gearOf(car.speed, tune.top, inp.throttle);
    const line = `${card.name} · ${Math.round(Math.abs(car.speed) * DIAL)} km/h · ${gear} · ${where}`;
    if (line !== said) d.say((said = line));
    d.render();
    frame = requestAnimationFrame(tick);
  }
  /** A gamepad, as Sector 7's: the left stick steers, RT gas, LT brake, A the handbrake, the right stick pressed the camera, Y gets out */
  function readPad() {
    const gp = navigator.getGamepads?.().find((g) => g && g.connected);
    stick.steer = stick.gas = stick.brake = 0;
    stick.hand = false;
    if (!gp) return;
    const x = gp.axes[0] ?? 0;
    stick.steer = Math.abs(x) > 0.12 ? x : 0;
    stick.gas = gp.buttons[7]?.value ?? 0;
    stick.brake = gp.buttons[6]?.value ?? 0;
    stick.hand = !!gp.buttons[0]?.pressed;
    const [v, out] = [!!gp.buttons[11]?.pressed, !!gp.buttons[3]?.pressed];
    if (v && !padWas.view) view = nextMapView(view);
    if (out && !padWas.out) leave();
    padWas.view = v;
    padWas.out = out;
  }
  function enter() {
    on = true;
    d.controls.enabled = false;
    rig.visible = true;
    view = 'near';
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
    garage.hidden = true;
    d.camera.fov = fov0;
    d.camera.updateProjectionMatrix();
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
      garage.remove();
      carBtn.remove();
      model.dispose();
      d.scene.remove(rig);
    },
  };
}
