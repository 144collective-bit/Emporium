/*
 * Lot 9's cut scene's doings (lot9stage.ts has when): the kids' loop moved on, the fire's people's eyes, the city's
 * lights' power, and the light round the boards of the condemned caravan's window and door. Its own chunk, fetched by
 * the director with the scene; all of it put back at its end.
 */
import * as THREE from 'three';
import { cityPace, propAt, type Film } from './film';
import { FIRE, GROUND_Y, RIDE } from './lot9';
import { LOTS } from './lot9homes';
import { DARK_LOT, kidAhead, litAt, powerAt } from './lot9stage';
import { fx, glowMat, power } from './kit';
import { gaze, quiet } from './makeway';

/** The light in there: nothing else in Lot 9 is this colour */
const COLD = new THREE.Color('#7df0ff');
/** How far out round its boards it shows, and how wide the gaps between the planks are */
const LEAK = 0.03;
const GAP = 0.014;
/** The lanes and the avenue by the gate, kept clear of traffic while it plays */
const EMPTY: [number, number, number, number] = [-130, 470, 6, 545];
/** The crew's own light, over the dusk's, and what's left of it with the power gone */
const FILL = 1.1;
const DARK_FILL = 0.2;

export function makeLot9(scene: THREE.Scene, film: Film) {
  const s = film.lot9!;
  const h = LOTS.find((l) => l.id === DARK_LOT)!.home!;
  const [, z0, x1] = h.body;
  const g = fx(new THREE.Group());
  g.name = 'lot9-lit';
  const mats = { window: new THREE.MeshBasicMaterial({ color: COLD }), door: new THREE.MeshBasicMaterial({ color: COLD }), pool: glowMat(COLD, 0) };
  const box = (m: THREE.Material, out: number, y: number, z: number, t: number, hh: number, w: number) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(t, hh, w), m);
    b.position.set(x1 + out + t / 2, y + hh / 2, z);
    g.add(b);
  };
  // (behind each board and a little bigger, so it shows all round; and two gaps between its planks, just proud of it)
  const pane = (m: THREE.Material, y: number, hh: number, z: number, w: number) => {
    box(m, 0.002, y - LEAK, z, 0.02, hh + LEAK * 2, w + LEAK * 2);
    for (const k of [-0.17, 0.2]) box(m, 0.03, y + 0.02, z + k * w, 0.005, hh - 0.04, GAP);
  };
  // (the window and the door on its yard side: lot9-3d.ts `dress()`)
  pane(mats.window, h.y0 + 0.55, 0.46, z0 + 0.8 + 1.7, 0.62);
  pane(mats.door, h.y0, 1.05, h.door[1], 0.62);
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 4.4).rotateX(-Math.PI / 2), mats.pool);
  pool.position.set(x1 + 1.3, GROUND_Y + 0.05, h.door[1] + 0.4);
  g.add(pool);
  fx(g);
  scene.add(g);
  quiet.rect = EMPTY;
  power.fill = FILL;
  return {
    /** As it is at `t` of the film, the city's clock at `now` */
    pose(t: number, now: number) {
      RIDE.ahead = kidAhead(now, cityPace(film, t) - cityPace(film, s.kid));
      const on = t >= s.watch.from && t < s.watch.to;
      const p = on ? film.props?.find((q) => q.id === s.watch.prop) : undefined;
      gaze.on = !!p;
      if (p) {
        const q = propAt(film, p, t);
        Object.assign(gaze, { x: q.x, z: q.z, cx: FIRE.x, cz: FIRE.z, r: 4 });
      }
      power.k = powerAt(s, t);
      power.fill = DARK_FILL + (FILL - DARK_FILL) * power.k;
      const l = litAt(s, t);
      g.visible = l.window + l.door > 0;
      mats.window.color.copy(COLD).multiplyScalar(l.window * 1.5);
      mats.door.color.copy(COLD).multiplyScalar(l.door * 1.5);
      mats.pool.opacity = 0.2 * (l.window * 0.4 + l.door * 0.6);
    },
    dispose() {
      RIDE.ahead = 0;
      gaze.on = false;
      power.k = 1;
      power.fill = 0;
      quiet.rect = null;
      g.removeFromParent();
      g.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      for (const m of Object.values(mats)) m.dispose();
    },
  };
}
export type Lot9Scene = ReturnType<typeof makeLot9>;
