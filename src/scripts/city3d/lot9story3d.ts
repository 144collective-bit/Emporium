/*
 * Lot 9's story on screen (docs/lot9-story-plan.md Phases 1 and 2; lot9story.ts has the rules): Wick in the fire's empty
 * chair with her lantern out, the six clues, and the card F brings up. A chunk of its own, fetched as you walk into
 * Lot 9 (index.ts).
 *
 * - The clues are a group each, drawn near only (`NEAR`); Wick's a figure of her own (character.ts `createDegen()`),
 *   sat still but for her head: she looks round at you when you're close.
 * - The card (`.story-card`) never takes the mouse or stops the walk: F again, its x or Esc closes it, and so does
 *   walking off.
 * - The way down: once it's all noticed, F by the boarded-up caravan. The first time its two cut scenes play and he's
 *   put at the stairs' foot in Tallow Row (tallowrow3d.ts, its chunk fetched then); after that it's a fade each way.
 *   The way back up's always there. Down there: his steps echo, water drips, a slow bell.
 * - The radio: near it, with the sound on, a few steps and a bell faintly under its beat now and then.
 */
import * as THREE from 'three';
import { Batch, FONT_DISPLAY, lit, liveTex, toon } from './kit';
import { createDegen, CROWD_VIEW, HIP_HEIGHT } from './character';
import { FIGURE_SCALE } from './skeleton';
import { sitPose } from './poses';
import { GROUND_Y, RADIO } from './lot9';
import { BOARD_AT, CABLE_POLE, CARAVAN, CLUE_PAYS, DOG, PRINTS, SIGN_AT, WICK, clue, notice, spotOf, storyPlaces, wayDown, wickLine } from './lot9story';
import { keepStory, readStory } from './storysave';
import { arrival, DECK, inRow, OUT, UP_AT } from './tallowrow';
import { addXp, book, count } from './tycoon';
import { UNDER } from './groundheight';
import { DEEP } from './underground';
import type { Row } from './tallowrow3d';
import type { SceneId } from './scenes';
import type { PlayOpts } from './cutscenes';
import { D, esc, type GameDeps } from './ui';
import type { Tick } from './world';

/** How far off the clues are drawn (tiles), and Wick */
const NEAR = 45;
/** She looks at you inside this, her head turned this far at most */
const LOOKS = 5;
const HEAD_MOST = 1.05;
/** The card goes when you're this far from what it's about */
const LEAVE = 2.4;
/** Her size against the crowd's: old and small */
const SMALL = 0.92;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export interface StoryDeps {
  scene: THREE.Scene;
  root: HTMLElement;
  low: boolean;
  reduced: boolean;
  tick(f: Tick): void;
  game: GameDeps;
  /** Shut by the owner, or a cut scene's on */
  off(): boolean;
  /** A fade out, him put there, and back in */
  ride(to: { x: number; z: number; y: number; yaw: number }, arrived: string): void;
  /** Him put there at once */
  put(to: { x: number; z: number; y: number; yaw: number }): boolean;
  /** Play a cut scene: whether it did */
  cut(id: SceneId, o?: PlayOpts): Promise<boolean>;
}

/* ---------- What there is to see ---------- */

function prints() {
  const b = new Batch();
  const mud = toon('#2c2018');
  for (const p of PRINTS) {
    const y = (p.step ? CARAVAN.porchY : GROUND_Y - 0.002) + 0.008;
    const put = (r: number, long: number, fwd: number) =>
      b.add(new THREE.CircleGeometry(r, 10).rotateX(-Math.PI / 2).scale(1, 1, long).translate(0, 0, fwd).rotateY(p.ry).translate(p.x, y, p.z), mud);
    put(0.05, 1.7, 0.05);
    put(0.042, 1.05, -0.085);
  }
  return b;
}

function cable() {
  const b = new Batch();
  const black = toon('#15141a');
  const steel = toon('#8f93ad');
  const earth = toon('#3a2a1e');
  const [x, z] = CABLE_POLE;
  // (down the pole's west side, from the crossarm to the ground: seen from the lane and the lots)
  const cx = x - 0.2;
  b.add(new THREE.CylinderGeometry(0.055, 0.055, 3.1, 8).translate(cx, 2.5, z), black);
  b.add(new THREE.CylinderGeometry(0.085, 0.085, 0.95, 8).translate(cx, 0.475, z), steel);
  for (const y of [1.35, 2.2, 3.1]) b.box(cx - 0.075, y, z - 0.075, 0.2, 0.05, 0.15, steel);
  // The earth put back over it: a low mound at its foot and on a little way, towards the caravan
  const to = Math.atan2(CARAVAN.body[1] - z, CARAVAN.body[0] - cx);
  for (let i = 0; i < 9; i++) {
    const d = 0.1 + i * 0.3;
    const r = 0.34 - i * 0.025;
    b.add(new THREE.SphereGeometry(1, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(r, 0.085 - i * 0.007, r * 0.8).rotateY(i * 1.3).translate(cx + Math.cos(to) * d, GROUND_Y - 0.01, z + Math.sin(to) * d), earth);
  }
  return b;
}

/** A picture on a plane, lit as Lot 9's signs are */
const picture = (w: number, h: number, pw: number, ph: number, draw: Parameters<typeof liveTex>[2]) =>
  new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), lit(new THREE.MeshBasicMaterial({ map: liveTex(w, h, draw) }), 0.9, 1));

function streetSign(g: THREE.Group) {
  const b = new Batch();
  const [x, z] = SIGN_AT;
  const plate = new THREE.Group();
  const face = picture(512, 128, 1.16, 0.29, (c) => {
    c.fillStyle = '#e9e2cb';
    c.fillRect(0, 0, 512, 128);
    c.fillStyle = '#1d3a6e';
    c.fillRect(8, 8, 496, 112);
    c.fillStyle = '#e9e2cb';
    c.font = `800 66px ${FONT_DISPLAY}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('TALLOW ROW', 256, 68);
    // (chipped to the iron at its corners and bolts)
    c.fillStyle = '#5a3420';
    for (const [px, py, r] of [[20, 18, 15], [496, 112, 20], [470, 14, 9], [60, 116, 12], [250, 8, 8]] as const) {
      c.beginPath();
      c.ellipse(px, py, r, r * 0.7, px, 0, Math.PI * 2);
      c.fill();
    }
  });
  face.position.z = 0.02;
  plate.add(face, new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.33, 0.028), toon('#3a2a24')));
  // (its face to the lane, leant back on the heap, one end sunk)
  plate.rotation.set(0, Math.PI / 2, 0.07);
  const lean = new THREE.Group();
  lean.add(plate);
  lean.rotation.z = 0.32;
  lean.position.set(x, 0.24, z);
  g.add(lean);
  // The scrap over its far end
  b.add(new THREE.BoxGeometry(0.5, 0.03, 0.42).rotateZ(-0.7).rotateY(0.2).translate(x + 0.02, 0.36, z + 0.76), toon('#7a4a30'));
  b.add(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 6).rotateX(1.2).translate(x + 0.08, 0.16, z + 0.66), toon('#6b6872'));
  return b;
}

/** The photo, about its middle: brown with age, a white edge (268 x 224) */
function drawPhoto(c: CanvasRenderingContext2D) {
  c.save();
  c.fillStyle = '#efe8d6';
  c.fillRect(-134, -112, 268, 224);
  c.beginPath();
  c.rect(-122, -100, 244, 200);
  c.clip();
  c.fillStyle = '#6e4e34';
  c.fillRect(-122, -100, 244, 200);
  // (the brick vault over the street, course by course, where the sky should be)
  c.strokeStyle = '#4c3422';
  c.lineWidth = 3;
  for (let r = 40; r < 240; r += 17) {
    c.beginPath();
    c.arc(0, 40, r, Math.PI, 0);
    c.stroke();
    for (let k = 0; k <= 14; k++) {
      const a = Math.PI + ((k + (r % 2) * 0.5) / 14) * Math.PI;
      c.beginPath();
      c.moveTo(Math.cos(a) * r, 40 + Math.sin(a) * r);
      c.lineTo(Math.cos(a) * (r + 17), 40 + Math.sin(a) * (r + 17));
      c.stroke();
    }
  }
  // (the far end, the house fronts either side, the cobbles)
  c.fillStyle = '#caa676';
  c.beginPath();
  c.arc(0, 40, 40, Math.PI, 0);
  c.fill();
  c.fillStyle = '#4a3222';
  c.beginPath();
  c.moveTo(-122, -40);
  c.lineTo(-44, 10);
  c.lineTo(-44, 44);
  c.lineTo(-122, 80);
  c.moveTo(122, -40);
  c.lineTo(44, 10);
  c.lineTo(44, 44);
  c.lineTo(122, 80);
  c.fill();
  c.fillStyle = '#a07c54';
  c.beginPath();
  c.moveTo(-44, 42);
  c.lineTo(44, 42);
  c.lineTo(140, 100);
  c.lineTo(-140, 100);
  c.fill();
  c.fillStyle = '#f6dfa8';
  for (const [wx, wy, s] of [[-104, 8, 13], [-80, 14, 10], [-60, 20, 7], [104, 8, 13], [80, 14, 10], [60, 20, 7]] as const) c.fillRect(wx - s / 2, wy, s, s * 1.4);
  // (the gas lamps)
  for (const s of [-1, 1]) {
    c.fillStyle = '#2a1c12';
    c.fillRect(s * 50 - 2, -34, 4, 86);
    c.fillStyle = '#fff2c4';
    c.beginPath();
    c.arc(s * 50, -40, 9, 0, Math.PI * 2);
    c.fill();
  }
  // (the neighbours, stood in a row, smiling)
  [-84, -56, -28, 0, 28, 56, 84].forEach((px, i) => {
    const h = [54, 66, 46, 70, 62, 42, 64][i];
    c.fillStyle = ['#3a281c', '#5a4230', '#8a6a48', '#2e2018', '#6a4c34', '#94744e', '#402c1e'][i];
    c.beginPath();
    c.roundRect(px - 13, 96 - h, 26, h + 10, 9);
    c.fill();
    c.fillStyle = '#e2c394';
    c.beginPath();
    c.arc(px, 88 - h, 11, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#3a281c';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(px, 89 - h, 5.5, 0.25, Math.PI - 0.25);
    c.stroke();
  });
  c.restore();
}

function board(g: THREE.Group) {
  const b = new Batch();
  const [x, z] = BOARD_AT;
  const y = 0.98;
  b.box(x - 0.36, y - 0.29, z - 0.05, 0.72, 0.58, 0.045, toon('#6b4a30'));
  const face = picture(512, 400, 0.64, 0.5, (c) => {
    c.fillStyle = '#b48a5a';
    c.fillRect(0, 0, 512, 400);
    // (notices nobody's taken down, at its edges)
    for (const [px, py, w, h, col, a] of [[16, 20, 92, 120, '#ece6d4', -0.05], [398, 30, 96, 84, '#d8e2d0', 0.06], [20, 262, 100, 112, '#e6d2b4', 0.04], [404, 236, 88, 130, '#ece6d4', -0.04]] as const) {
      c.save();
      c.translate(px + w / 2, py + h / 2);
      c.rotate(a);
      c.fillStyle = col;
      c.fillRect(-w / 2, -h / 2, w, h);
      c.fillStyle = '#7a7468';
      for (let l = 0; l < 4; l++) c.fillRect(-w / 2 + 12, -h / 2 + 18 + l * 18, w - 24 - (l % 2) * 18, 5);
      c.restore();
    }
    // The photo, and its pin
    c.save();
    c.translate(254, 200);
    c.rotate(0.025);
    drawPhoto(c);
    c.restore();
    c.fillStyle = '#c23a32';
    c.beginPath();
    c.arc(254, 96, 7, 0, Math.PI * 2);
    c.fill();
  });
  face.position.set(x, y, z - 0.056);
  face.rotation.y = Math.PI;
  g.add(face);
  return b;
}

/** The dog, sat: his chest up, ears pricked, nose to the ground in front of him (+z his front, turned by `DOG.ry`) */
function dog(g: THREE.Group) {
  const b = new Batch();
  const coat = toon('#c8a06a');
  const dark = toon('#5b4636');
  const ink = toon('#16121f');
  b.add(new THREE.SphereGeometry(0.13, 10, 8).scale(1, 0.95, 1.1).translate(0, 0.13, -0.1), coat);
  b.add(new THREE.CapsuleGeometry(0.095, 0.2, 4, 10).rotateX(0.5).translate(0, 0.27, 0), coat);
  for (const s of [-1, 1]) {
    b.add(new THREE.CylinderGeometry(0.026, 0.024, 0.26, 6).translate(s * 0.055, 0.13, 0.1), coat);
    b.add(new THREE.SphereGeometry(0.034, 6, 4).scale(1, 0.6, 1.4).translate(s * 0.055, 0.02, 0.12), coat);
    b.add(new THREE.SphereGeometry(0.06, 7, 5).scale(0.7, 0.6, 1.5).translate(s * 0.11, 0.045, -0.02), coat);
    // (the ears up)
    b.add(new THREE.ConeGeometry(0.036, 0.11, 5).translate(s * 0.052, 0.565, 0.05), dark);
  }
  b.add(new THREE.SphereGeometry(0.095, 10, 8).translate(0, 0.46, 0.08), coat);
  b.add(new THREE.CapsuleGeometry(0.042, 0.08, 3, 8).rotateX(Math.PI / 2 + 0.75).translate(0, 0.405, 0.17), dark);
  b.add(new THREE.SphereGeometry(0.02, 6, 5).translate(0, 0.372, 0.222), ink);
  for (const s of [-1, 1]) b.add(new THREE.SphereGeometry(0.014, 6, 5).translate(s * 0.045, 0.468, 0.163), ink);
  b.add(new THREE.CylinderGeometry(0.014, 0.024, 0.24, 5).rotateX(-1.35).translate(0, 0.035, -0.31), coat);
  g.position.set(DOG.x, GROUND_Y - 0.004, DOG.z);
  g.rotation.y = DOG.ry;
  return b;
}

/** Wick's lantern by her chair, out (in the chair's own frame, its front +z) */
function lantern() {
  const b = new Batch();
  const iron = toon('#2b2a33');
  const [x, z] = [0.4, 0.12];
  b.add(new THREE.CylinderGeometry(0.075, 0.09, 0.05, 8).translate(x, 0.025, z), iron);
  b.add(new THREE.CylinderGeometry(0.06, 0.06, 0.15, 8).translate(x, 0.125, z), toon('#8d99a6'));
  for (let k = 0; k < 4; k++) b.add(new THREE.CylinderGeometry(0.007, 0.007, 0.16, 4).translate(x + Math.cos((k * Math.PI) / 2) * 0.068, 0.125, z + Math.sin((k * Math.PI) / 2) * 0.068), iron);
  b.add(new THREE.ConeGeometry(0.09, 0.07, 8).translate(x, 0.235, z), iron);
  b.add(new THREE.TorusGeometry(0.05, 0.008, 5, 12).translate(x, 0.3, z), iron);
  return b;
}

function wick(low: boolean) {
  const g = new THREE.Group();
  const d = createDegen(
    { kind: 'overcoat', top: '#4a4038', bottom: '#2b2730', shoes: '#241c18', shirt: '#8a4038', tie: '#8a4038', face: true, skin: '#c99a78', hair: '#d6d3dc', cut: 'long', headShape: 'round', build: 0.96, height: 0.95 },
    low ? 1 : undefined
  );
  const s = FIGURE_SCALE * SMALL;
  d.g.scale.setScalar(s);
  // (her hips on the lawn chair's seat, its top 0.31 over the ground)
  d.g.position.y = 0.33 - (HIP_HEIGHT - 0.03) * s;
  g.add(d.g);
  // Her flat cap, on the head bone
  const cap = new Batch();
  const tweed = toon('#5d5a4e');
  cap.add(new THREE.SphereGeometry(0.15, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.05, 0.6, 1.12).rotateX(-0.04).translate(0, 0.208, -0.005), tweed);
  cap.add(new THREE.CylinderGeometry(0.115, 0.12, 0.018, 16).scale(1, 1, 0.75).rotateX(0.06).translate(0, 0.212, 0.105), toon('#4a473d'));
  const capG = new THREE.Group();
  cap.build(capG, { cast: true });
  d.rig.bones.head.add(capG);
  // A blanket over her knees, hanging down in front
  const rug = new Batch();
  const wool = toon('#6d3a3f');
  const band = toon('#c9a86a');
  rug.add(new THREE.CapsuleGeometry(0.11, 0.16, 4, 12).rotateZ(Math.PI / 2).scale(1, 0.42, 1.55).translate(0, 0.395, 0.18), wool);
  rug.add(new THREE.BoxGeometry(0.34, 0.24, 0.04).rotateX(-0.1).translate(0, 0.275, 0.335), wool);
  for (const y of [0.2, 0.25]) rug.add(new THREE.BoxGeometry(0.35, 0.02, 0.05).rotateX(-0.1).translate(0, y, 0.335 + (0.275 - y) * 0.1), band);
  rug.build(g, { cast: true, receive: true });
  lantern().build(g, { cast: true, receive: true });
  g.position.set(WICK.x, 0.02, WICK.z);
  g.rotation.y = WICK.ry;
  return { g, d };
}

/* ---------- The card ---------- */

function makeCard(root: HTMLElement, close: () => void) {
  const el = document.createElement('section');
  el.className = 'metro-card story-card mk-skin';
  el.dataset.story = '';
  el.hidden = true;
  el.setAttribute('aria-live', 'polite');
  el.innerHTML = `<div class="pop-head"><p class="pop-title" data-story-title></p>
    <button type="button" class="pop-close" aria-label="Close"><svg class="mk-xi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><use href="#mk-x" /></svg></button></div>
    <div data-story-body></div>`;
  el.querySelector('button')!.addEventListener('click', close);
  root.append(el);
  const [title, body] = [el.querySelector<HTMLElement>('[data-story-title]')!, el.querySelector<HTMLElement>('[data-story-body]')!];
  return {
    el,
    show(name: string, html: string) {
      title.textContent = name;
      body.innerHTML = html;
      el.hidden = false;
    },
    hide: () => void (el.hidden = true),
  };
}

export function createLot9Story(o: StoryDeps) {
  const save = readStory();
  const group = new THREE.Group();
  group.name = 'lot9-story';
  o.scene.add(group);
  const near: { g: THREE.Object3D; x: number; z: number }[] = [];
  const add = (x: number, z: number, make: (g: THREE.Group) => Batch) => {
    const g = new THREE.Group();
    make(g).build(g, { cast: true, receive: true });
    group.add(g);
    near.push({ g, x, z });
  };
  add(PRINTS[4].x, PRINTS[4].z, prints);
  add(CABLE_POLE[0], CABLE_POLE[1], cable);
  add(SIGN_AT[0], SIGN_AT[1], streetSign);
  add(BOARD_AT[0], BOARD_AT[1], board);
  add(DOG.x, DOG.z, dog);
  const w = wick(o.low);
  group.add(w.g);
  near.push({ g: w.g, x: WICK.x, z: WICK.z });

  /* ---------- The way down ---------- */
  UNDER.dig([DECK]);
  let row: Row | null = null;
  let going = false;
  async function goDown() {
    if (going) return;
    going = true;
    close();
    // (fetched before anything's seen to open)
    const m = await import('./tallowrow3d').catch(() => null);
    try {
      if (!m) return o.game.toast('Stuck fast · try again', 2500);
      if (o.off()) return;
      row = m.tallowRow(o.scene);
      const first = !save.been;
      const to = arrival();
      if (!first || !(await o.cut('caravan'))) {
        o.ride(to, 'Tallow Row');
      } else {
        // (from one scene to the next in the dark)
        o.root.classList.add('is-black');
        const lift = () => o.root.classList.remove('is-black');
        try {
          if (!o.put(to)) return;
          DEEP.on = true;
          await o.cut('row', { started: lift });
        } finally {
          lift();
        }
      }
      if (first) {
        save.been = true;
        keepStory(save);
      }
    } finally {
      going = false;
    }
  }
  /** Down there: his steps and their echo, a drip, the bell a long way off */
  const way = { x: 0, z: 0, gone: 0, drip: 3, bell: 9 };
  function below(x: number, z: number, dt: number) {
    // (a scene has its own people down here)
    if (o.off()) return;
    row?.at([{ x, z }]);
    const d = Math.hypot(x - way.x, z - way.z);
    [way.x, way.z] = [x, z];
    if (d < 1) way.gone += d;
    if (way.gone > 0.5) {
      way.gone = 0;
      o.game.sfx('climbScuff', 0.5);
      setTimeout(() => o.game.sfx('climbScuff', 0.16), 170);
    }
    if ((way.drip -= dt) < 0) {
      way.drip = 2.5 + Math.random() * 6;
      o.game.sfx('drip', 0.25 + Math.random() * 0.3);
    }
    if ((way.bell -= dt) < 0) {
      way.bell = 24 + Math.random() * 14;
      o.game.sfx('rowBell', 0.4);
    }
  }

  let open: string | null = null;
  const card = makeCard(o.root, () => void close());
  function close() {
    if (!open) return false;
    open = null;
    card.hide();
    return true;
  }

  /** Where Degen is, on foot (Wick looks at him) */
  const him = { x: 0, z: 0, on: false };
  let yaw = 0;
  let last = 0;
  o.tick(({ t }) => {
    group.visible = !o.off();
    if (!group.visible) return;
    const { x, z } = CROWD_VIEW.eye;
    for (const n of near) n.g.visible = Math.hypot(n.x - x, n.z - z) < NEAR;
    if (!w.g.visible) return;
    const dt = Math.min(0.1, Math.max(0, t - last));
    last = t;
    const p = w.d.pose;
    sitPose(p, o.reduced ? 0 : t * 0.6);
    // (bent a little to the fire, her hands together; the crowd's glance about is slower on her)
    p.lean = 0.04;
    for (const a of p.arms) [a.fwd, a.bend] = [0.42, 0.95];
    let want = p.headYaw * 0.5;
    if (him.on && Math.hypot(him.x - WICK.x, him.z - WICK.z) < LOOKS) {
      const to = wrap(Math.atan2(him.x - WICK.x, him.z - WICK.z) - WICK.ry);
      // (someone right behind her she waits for)
      if (Math.abs(to) < 2.2) want = Math.max(-HEAD_MOST, Math.min(HEAD_MOST, to));
    }
    yaw += (want - yaw) * (o.reduced ? 1 : 1 - Math.exp(-dt * 3));
    p.headYaw = yaw;
    p.headPitch = 0.02;
    w.d.update();
  });

  /** The radio's other sound: the next of its steps, and when */
  let beat = 0;
  let at = 4;
  return {
    places: () => {
      // (the way back up's there whatever's been shut)
      if (DEEP.on) return [{ id: 'story:up', x: UP_AT[0], z: UP_AT[1], label: 'Go up' }];
      return o.off() ? [] : storyPlaces(open, him.x, him.z, wayDown(save));
    },
    /** F at one of them */
    look(id: string) {
      if (id === 'down') return void goDown();
      if (id === 'up') return o.ride(OUT, 'Lot 9');
      if (open === id) return void close();
      if (id === 'wick') {
        open = id;
        return card.show('Wick', `<p class="story-say">“${esc(wickLine(save.found.length, !!save.been))}”</p>`);
      }
      const c = clue(id);
      if (!c) return;
      const first = notice(save, c.id);
      if (first) {
        keepStory(save);
        const s = o.game.save();
        s.dorras += CLUE_PAYS.dorras;
        book(s, 'missions', CLUE_PAYS.dorras);
        count(s, 'earned', CLUE_PAYS.dorras);
        addXp(s, CLUE_PAYS.xp);
        o.game.commit();
        o.game.sfx('unlock', 0.5);
      }
      if (c.id === 'radio') [beat, at] = [0, 0.15];
      open = id;
      card.show(c.name, `${c.id === 'photo' ? '<canvas class="story-photo" width="536" height="448" aria-hidden="true"></canvas>' : ''}<p class="metro-note">${esc(c.see)}</p><p class="story-say">${esc(c.say)}</p>${first ? `<p class="metro-note story-pay">+${D(CLUE_PAYS.dorras)} <span>+${CLUE_PAYS.xp} XP</span></p>` : ''}`);
      const pic = card.el.querySelector('canvas')?.getContext('2d');
      if (pic) {
        pic.scale(2, 2);
        pic.translate(134, 112);
        drawPhoto(pic);
      }
    },
    close,
    /** Each frame walking */
    step(x: number, y: number, z: number, onFoot: boolean, dt: number) {
      DEEP.on = !!row && inRow(x, y, z);
      if (DEEP.on) return below(x, z, dt);
      him.x = x;
      him.z = z;
      him.on = onFoot;
      if (open) {
        const [px, pz] = spotOf(open, x, z);
        if (!onFoot || o.off() || Math.hypot(px - x, pz - z) > LEAVE) close();
      }
      const d = Math.hypot(RADIO[0] - x, RADIO[1] - z);
      if (d > 5 || o.off()) return;
      at -= dt;
      if (at > 0) return;
      // (six steps on stone, then the bell; a while before they come again)
      const g = (open === 'radio' ? 0.5 : 0.16) * (1 - d / 7);
      if (beat < 6) {
        o.game.sfx('climbScuff', g);
        at = 0.52;
      } else {
        o.game.sfx('bell', g * 0.35);
        at = 11;
      }
      beat = (beat + 1) % 7;
    },
  };
}
export type Lot9Story = ReturnType<typeof createLot9Story>;
