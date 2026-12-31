/*
 * The way down's cut scenes' doings (rowstage.ts has when): the caravan's boards swinging out in one piece on the
 * stairs down, the light coming up them; Tallow Row's lamps catching away down the street; its last one, everyone home,
 * and up in Lot 9 the power back and Wick's lantern lit. Its own chunk, fetched by the director with the scene; all of
 * it put back at its end.
 *
 * - The caravan's built whole, with no hole in it, so what's behind its door is **cut in**: the doorway's drawn with
 *   its boards painted out, then the stairs, each point of them drawn only where it's seen through the doorway.
 */
import * as THREE from 'three';
import { isActor, onScreen, propAt, type Film } from './film';
import { FONT_DISPLAY, fx, liveTex, paintVertices, power, toon } from './kit';
import { CARAVAN } from './lot9story';
import { LOT9_SIGNS } from './lot9';
import { quiet } from './makeway';
import { backAt, doorAt, homeAt, lampsAt, lanternGlow, stairLight, wickLook } from './rowstage';
import { tallowRow, type Row } from './tallowrow3d';
import { makeWick, type Wick } from './wick3d';

/** The doorway (lot9-3d.ts `dress()`: the ply panel on its yard side) */
const W = 0.63;
const H = 1.055;
const FILL = 0.7;
/** Lot 9 in the last one: the crew's light with its power on and off, and its lanes kept clear (as lot9stage3d.ts) */
const PARK_FILL = 1.1;
const DARK_FILL = 0.2;
const EMPTY: [number, number, number, number] = [-130, 470, 6, 545];

function caravan(scene: THREE.Scene) {
  const x = CARAVAN.body[2];
  const z = CARAVAN.door[1];
  const y0 = CARAVAN.y0;
  const g = new THREE.Group();
  g.name = 'way-down';
  // (just out from the notice nailed to it: lot9-3d.ts `sign()`)
  g.position.set(x + 0.05, y0, z);

  // The doorway: dark, over the boards that are really there (the stairs then drawn on it)
  const gap = new THREE.Mesh(new THREE.PlaneGeometry(W, H).rotateY(Math.PI / 2).translate(0, H / 2, 0), new THREE.MeshBasicMaterial({ color: '#0b0809', fog: false, depthWrite: false }));
  gap.renderOrder = 5;
  g.add(gap);

  // The stairs down behind it: brick walls, the steps, the light from below strongest at the bottom
  const parts: THREE.BufferGeometry[] = [];
  const stairs = new THREE.ShaderMaterial({
    vertexColors: true,
    uniforms: { k: { value: 0 }, at: { value: g.position }, door: { value: new THREE.Vector2(W / 2, H) } },
    vertexShader: `
      varying vec3 vP; varying vec3 vC; varying vec2 vZ;
      void main() {
        vC = color;
        vP = (modelMatrix * vec4(position, 1.0)).xyz;
        vZ = vec2(projectionMatrix[2][2], projectionMatrix[3][2]);
        gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
      }`,
    // (where the line of sight goes through the doorway's plane: in the doorway, or not drawn; as near as that, then
    // each as far behind it as its own distance squeezed in between the doorway and the boards)
    fragmentShader: `
      uniform float k; uniform vec3 at; uniform vec2 door;
      varying vec3 vP; varying vec3 vC; varying vec2 vZ;
      void main() {
        vec3 ray = vP - cameraPosition;
        float u = (at.x - cameraPosition.x) / ray.x;
        vec3 q = cameraPosition + ray * u;
        vec2 d = vec2(abs(q.z - at.z), q.y - at.y);
        if (u <= 0.0 || u > 1.0 || d.x > door.x || d.y < 0.0 || d.y > door.y) discard;
        float z = (viewMatrix * vec4(q, 1.0)).z;
        gl_FragDepth = 0.5 + 0.5 * (vZ.x * z + vZ.y) / -z - 0.0006 * vZ.y * length(ray) / (z * z);
        gl_FragColor = vec4(vC * k, 1.0);
      }`,
  });
  const N = 13;
  const [run, rise] = [0.26, 0.19];
  const add = (geo: THREE.BufferGeometry, hex: string) => {
    const c = new THREE.Color(hex);
    const p = geo.attributes.position;
    paintVertices(geo, c);
    const col = geo.attributes.color as THREE.BufferAttribute;
    // (each corner by how far down it is)
    for (let i = 0; i < p.count; i++) {
      const d = Math.min(1, Math.max(0, -p.getX(i) / (N * run)));
      const k = 0.1 + 1.1 * d * d;
      col.setXYZ(i, c.r * k, c.g * k * (0.72 + 0.2 * d), c.b * k * (0.5 + 0.18 * d));
    }
    parts.push(geo);
  };
  const box = (x0: number, x1: number, y0: number, y1: number, zz0: number, zz1: number, hex: string) => add(new THREE.BoxGeometry(x1 - x0, y1 - y0, zz1 - zz0).translate((x0 + x1) / 2, (y0 + y1) / 2, (zz0 + zz1) / 2), hex);
  for (let i = 0; i < N; i++) {
    box(-(i + 1) * run, -i * run - 0.02, -(i + 1) * rise - 0.4, -(i + 1) * rise, -0.42, 0.42, i % 2 ? '#e2cdb0' : '#d6bf9f');
    // (each side in courses, stepping down with it)
    for (const s of [-1, 1])
      for (let j = 0; j < 7; j++) {
        const y = -(i + 1) * rise + j * 0.17;
        box(-(i + 1) * run + 0.008, -i * run - 0.008, y + 0.008, y + 0.162, s > 0 ? 0.42 : -0.5, s > 0 ? 0.5 : -0.42, (i + j) % 3 ? '#c07a58' : '#a9654a');
      }
    box(-(i + 1) * run, -i * run, 1.02 - i * rise, 1.12 - i * rise, -0.5, 0.5, '#8a5a44');
  }
  // (the foot of them: only light)
  box(-N * run - 0.02, -N * run, -N * rise - 0.5, 1.2 - N * rise, -0.5, 0.5, '#fff0c8');
  const inside = new THREE.Group();
  for (const p of parts) {
    const m = new THREE.Mesh(p, stairs);
    m.renderOrder = 6;
    inside.add(m);
  }
  // (behind the caravan's own wall: only through the doorway)
  inside.position.x = -0.07;
  g.add(inside);

  // The boards, one piece, on a hinge down one side: planks, two battens, the notice still nailed to it
  const leaf = new THREE.Group();
  leaf.position.set(0.006, 0, -W / 2);
  const ply = toon('#a5855a');
  const plank = (y: number, w: number, h: number, t: number, zz: number, xx: number, m: THREE.Material) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(t, h, w), m);
    b.position.set(xx, y, zz);
    leaf.add(b);
  };
  for (let i = 0; i < 3; i++) plank(H / 2, W / 3 - 0.012, H, 0.024, (W * (i + 0.5)) / 3, 0.012, ply);
  for (const y of [0.24, 0.98]) plank(y, W - 0.02, 0.07, 0.014, W / 2, 0.031, toon('#8f7148'));
  const note = new THREE.Mesh(
    new THREE.PlaneGeometry(0.5, 0.1).rotateY(Math.PI / 2),
    new THREE.MeshToonMaterial({
      map: liveTex(512, 104, (c) => {
        c.fillStyle = '#f2e14a';
        c.fillRect(0, 0, 512, 104);
        c.fillStyle = '#17161c';
        c.font = `800 74px ${FONT_DISPLAY}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(LOT9_SIGNS.condemned, 256, 56);
      }),
    })
  );
  note.position.set(0.03, 0.7, W / 2);
  leaf.add(note);
  // (its back, seen as it swings: a bolt and a handle, so somebody's had it for a door all along)
  plank(0.52, 0.05, 0.16, 0.05, W - 0.08, -0.028, toon('#2c2a33'));
  g.add(leaf);

  // The light out on the deck, and on him: a warm patch, wider as it opens
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0.5, 0, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main() { vUv = vec2(position.x, position.z * 2.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform float k; varying vec2 vUv; void main() { float w = 0.45 + 0.55 * vUv.x; float a = (1.0 - smoothstep(0.55, 1.0, abs(vUv.y) / w)) * (1.0 - vUv.x) * k; gl_FragColor = vec4(vec3(1.0, 0.66, 0.3) * a, a); }' }));
  spill.scale.set(1.45, 1, 1.5);
  spill.position.y = 0.012;
  g.add(spill);
  // (the stairs, the doorway and the light aren't inked: the caravan's own lines would show through them)
  fx(gap);
  fx(inside);
  fx(spill);
  scene.add(g);
  return {
    g,
    set(open: number, light: number) {
      leaf.rotation.y = open;
      gap.visible = inside.visible = open > 0.001 || light > 0;
      stairs.uniforms.k.value = 0.12 + light;
      (spill.material as THREE.ShaderMaterial).uniforms.k.value = 0.55 * light * Math.min(1, open / 0.9);
    },
  };
}

export function makeRow(scene: THREE.Scene, film: Film) {
  const s = film.row!;
  const way = s.open === undefined ? null : caravan(scene);
  // (the caravan's own scene never goes down there; the trailer has them both)
  const row: Row | null = way && !s.lamps ? null : tallowRow(scene);
  const by = (t: number) => !s.way || (t >= s.way[0] && t < s.way[1]);
  const wick: Wick | null = s.up ? makeWick(false) : null;
  if (way && by(0)) power.fill = FILL;
  if (wick) {
    scene.add(wick.g);
    quiet.rect = EMPTY;
  }
  return {
    pose(t: number) {
      if (way) {
        way.set(doorAt(s, t), stairLight(s, t));
        way.g.visible = by(t);
        power.fill = by(t) ? FILL : 0;
      }
      if (!row) return;
      row.light(lampsAt(s, t));
      row.home(homeAt(s, t));
      row.hook(!s.home || t < s.home.from);
      const him = (film.props ?? []).filter((p) => isActor(p) && onScreen(film, p, t)).map((p) => propAt(film, p, t));
      row.at(him);
      // (his first time down it he's on his own)
      row.folk.show(!!s.home, !!s.home && t >= s.home.from);
      row.folk.pose(t, him[0] ?? null);
      if (!wick) return;
      power.k = backAt(s, t);
      power.fill = DARK_FILL + (PARK_FILL - DARK_FILL) * power.k;
      wick.lantern.light(lanternGlow(s, t));
      const [yaw, down] = wickLook(s, t);
      wick.sit(t, () => yaw, -down);
    },
    dispose() {
      if (way) {
        power.fill = 0;
        way.g.removeFromParent();
        way.g.traverse((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh) return;
          m.geometry.dispose();
          const mat = m.material as THREE.MeshToonMaterial;
          // (the shared paints stay)
          if (!mat.userData.paint) {
            mat.map?.dispose();
            mat.dispose();
          }
        });
      }
      if (wick) {
        wick.dispose();
        power.k = 1;
        power.fill = 0;
        quiet.rect = null;
      }
      row?.rest();
      row?.at([]);
    },
  };
}
