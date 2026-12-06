/*
 * Laser tag's round, run and shown (docs/emporium-plan.md Phase 9; the rules are lasertag.ts, the arena drawn by
 * lasertag3d.ts). Its own chunk, fetched at the start's prompt on the main tower's T5. A ready card in the arcade kit
 * (how it plays, today's challenge if it's laser tag's day, Start); Start puts him on the pad and hands walk mode a
 * game on foot (walk.ts `play()`): the fire button the blaster's, the gun holstered, the blaster in his hand. The
 * drones (one instanced mesh, their halos another), the beams and the tags' bursts drawn here, the clock and the
 * score in a strip at the top; the round over, its card (the score, a new best, the XP: arcade.ts
 * `finishArcadeRun()`), Again or Done. Leaving the arena's three floors ends a round early.
 */
import * as THREE from 'three';
import type { GameDeps } from './ui';
import type { FootPlay } from './walk';
import { DAILY_XP, STEP, cabinet, dailyFor, finishArcadeRun } from './arcade';
import { dayKey } from './tycoon';
import { KINDS, ROUND, TAG_FLOORS, TAG_TOWER, create, offTag, over, score, step, tagStart, tagTurn, tagY, type TagState } from './lasertag';

export interface TagDeps extends GameDeps {
  scene: THREE.Scene;
  camera: THREE.Camera;
  reduced: boolean;
  /** Walk mode's game on foot on or off (walk.ts `play()`) */
  play(p: FootPlay | null): void;
  /** Put him somewhere (`y` over the slab, as walk.ts `placeAt()`) */
  place(at: { x: number; z: number; y: number; yaw: number }): void;
  /** Where he is (his feet) */
  where(): { x: number; y: number; z: number };
  /** A card opened: the mouse let go, any other card closed */
  opened(): void;
}
export type TagUI = ReturnType<typeof createLaserTag>;

const X_ICON = '<svg class="mk-xi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><use href="#mk-x" /></svg>';

export function createLaserTag(root: HTMLElement, d: TagDeps) {
  const g = cabinet('tag');
  /* ----- The cards and the strip ----- */
  const el = document.createElement('div');
  el.className = 'ltag mk';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', g.name);
  el.innerHTML = `<div class="ltag-card" data-ltag-ready><button type="button" class="mk-x ltag-x" data-ltag-close aria-label="Close">${X_ICON}</button><b>${g.name}</b><p>${g.line}</p><p class="ltag-controls">${g.controls}</p><p class="ltag-daily" data-ltag-daily hidden></p><button type="button" class="mk-btn ltag-go" data-ltag-start>Start</button></div>
<div class="ltag-card" data-ltag-over hidden><button type="button" class="mk-x ltag-x" data-ltag-done-x aria-label="Close">${X_ICON}</button><b>Time</b><p class="ltag-final"><span>Score</span><b data-ltag-final>0</b></p><p class="ltag-new" data-ltag-new hidden>New best</p><p class="ltag-xp" data-ltag-xp></p><p class="ltag-new" data-ltag-prize hidden></p><div class="ltag-btns"><button type="button" class="mk-btn ltag-go" data-ltag-again>Again</button><button type="button" class="mk-btn" data-ltag-done>Done</button></div></div>`;
  const strip = document.createElement('div');
  strip.className = 'ltag-strip mk';
  strip.hidden = true;
  strip.innerHTML = `<b class="ltag-name">${g.name}</b><span>Score <b data-ltag-score>0</b></span><span data-ltag-hud></span><button type="button" class="mk-x ltag-x" data-ltag-quit aria-label="End the round">${X_ICON}</button>`;
  root.append(el, strip);
  const q = <T extends HTMLElement>(s: string, from: HTMLElement = el) => from.querySelector<T>(`[data-ltag-${s}]`)!;
  el.style.setProperty('--arcade-a', g.colours[0]);
  el.style.setProperty('--arcade-b', g.colours[1]);
  strip.style.setProperty('--arcade-a', g.colours[0]);

  /* ----- What's drawn ----- */
  const group = new THREE.Group();
  group.name = 'laser-tag';
  group.visible = false;
  d.scene.add(group);
  const MAX = 8;
  const body = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.13, 0), new THREE.MeshBasicMaterial({ color: '#ffffff' }), MAX);
  const halo = new THREE.InstancedMesh(new THREE.TorusGeometry(0.2, 0.018, 4, 18).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff' }), MAX);
  for (const m of [body, halo]) {
    m.frustumCulled = false;
    m.count = 0;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(m);
  }
  // (the beams: a few thin rods from the blaster to where each shot stopped, a moment each)
  const BEAMS = 4;
  const beamGeo = new THREE.CylinderGeometry(0.018, 0.018, 1, 5, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  const beams = Array.from({ length: BEAMS }, () => {
    const m = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: '#ff2bd6', transparent: true, depthWrite: false }));
    m.visible = false;
    group.add(m);
    return { m, t: 0 };
  });
  // (the tags' bursts: a ring opening where a drone was tagged)
  const burstGeo = new THREE.RingGeometry(0.16, 0.22, 20);
  const bursts = Array.from({ length: 4 }, () => {
    const m = new THREE.Mesh(burstGeo, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    m.visible = false;
    group.add(m);
    return { m, t: 0 };
  });
  // (the blaster in his hand: a dark body, a neon stripe and its emitter; on his chest, held out as a gun is)
  const held = new THREE.Group();
  {
    const dark = new THREE.MeshBasicMaterial({ color: '#15131c' });
    const glow = new THREE.MeshBasicMaterial({ color: g.colours[0] });
    const tip = new THREE.MeshBasicMaterial({ color: g.colours[1] });
    const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.set(x, y, z);
      held.add(mesh);
    };
    add(new THREE.BoxGeometry(0.05, 0.07, 0.22), dark, 0, 0, 0);
    add(new THREE.BoxGeometry(0.052, 0.012, 0.18), glow, 0, 0.03, 0.01);
    add(new THREE.BoxGeometry(0.035, 0.08, 0.04), dark, 0, -0.06, -0.05);
    add(new THREE.CylinderGeometry(0.018, 0.022, 0.05, 8).rotateX(Math.PI / 2), tip, 0, 0, 0.13);
    held.position.set(-0.17, 0.12, 0.34);
  }
  const m4 = new THREE.Matrix4();
  const qn = new THREE.Quaternion();
  const v = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  const col = new THREE.Color();
  const fwd = new THREE.Vector3();
  const muzzle = new THREE.Vector3();

  /* ----- The round ----- */
  let phase: 'off' | 'ready' | 'play' | 'over' = 'off';
  let state: TagState | null = null;
  let acc = 0;
  let firing = false;
  let assist = false;
  const show = (which: 'ready' | 'over' | null) => {
    el.hidden = which === null;
    q('ready').hidden = which !== 'ready';
    q('over').hidden = which !== 'over';
  };
  const game: FootPlay = {
    held,
    trigger(on, touch) {
      firing = on;
      assist = on && touch;
    },
    frame,
  };

  function open() {
    if (phase !== 'off') return;
    d.opened();
    phase = 'ready';
    const today = dayKey(Date.now());
    const dc = dailyFor(today);
    const dl = d.save().arcade.daily;
    const bestToday = dl.day === today && dl.id === dc.id ? dl.best : 0;
    q('daily').hidden = dc.id !== 'tag';
    if (dc.id === 'tag') q('daily').textContent = dl.day === today && dl.id === dc.id && dl.done ? `Today's challenge: beaten · best today ${bestToday}` : `Today's challenge: beat ${dc.target} for ${DAILY_XP} XP · best today ${bestToday}`;
    show('ready');
    q<HTMLButtonElement>('start').focus({ preventScroll: true });
  }
  function start() {
    state = create((Date.now() ^ (Math.random() * 1e9)) >>> 0);
    acc = 0;
    firing = assist = false;
    phase = 'play';
    show(null);
    // (on the pad, facing along the side: the arena's longest view)
    const at = tagStart();
    d.place({ x: at.x, z: at.z, y: at.y, yaw: Math.atan2(-(at.x - TAG_TOWER.cx), -(at.z - TAG_TOWER.cz)) + Math.PI / 2 });
    d.play(game);
    group.visible = true;
    strip.hidden = false;
    paint();
    d.sfx('go');
  }
  function finish() {
    if (!state) return;
    phase = 'over';
    d.play(null);
    firing = false;
    strip.hidden = true;
    const s = d.save();
    const r = finishArcadeRun(s, 'tag', score(state));
    d.commit();
    q('final').textContent = String(r.score);
    q('new').hidden = !r.best || r.score === 0;
    q('prize').hidden = !r.daily;
    if (r.daily) q('prize').textContent = `Today's challenge beaten`;
    q('xp').textContent = r.xp ? `+${r.xp} XP${r.capped ? ' · the day’s arcade XP is used up' : ''}` : r.capped ? 'The day’s arcade XP is used up' : '';
    d.sfx(r.levels ? 'levelup' : 'finish');
    show('over');
    q<HTMLButtonElement>('again').focus({ preventScroll: true });
  }
  function close() {
    if (phase === 'play') d.play(null);
    phase = 'off';
    state = null;
    firing = false;
    show(null);
    strip.hidden = true;
    group.visible = false;
  }
  q('start').addEventListener('click', start);
  q('close').addEventListener('click', close);
  q('again').addEventListener('click', () => {
    phase = 'ready';
    start();
  });
  for (const k of ['done', 'done-x']) q(k).addEventListener('click', close);
  q('quit', strip).addEventListener('click', () => phase === 'play' && finish());
  // (Esc shuts the card, wherever the focus is, and stops there: on to the page, the same press opened the pause
  // hub behind it; caught before the page's own keys, as the arcade's cards are, arcade-ui.ts)
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || el.hidden) return;
    e.stopImmediatePropagation();
    close();
  }, true);

  /** Still in the arena: on one of its three floors, inside the glass */
  function inArena(): boolean {
    const p = d.where();
    const lo = tagY(TAG_FLOORS[0]) - 0.4;
    const hi = tagY(TAG_FLOORS[TAG_FLOORS.length - 1] + 1) - 0.2;
    if (p.y < lo || p.y > hi) return false;
    const [lx, lz] = offTag(TAG_FLOORS[0], p.x, p.z);
    return Math.max(Math.abs(lx), Math.abs(lz)) < TAG_TOWER.half;
  }
  let lastScore = -1;
  let lastHud = '';
  function paint() {
    if (!state) return;
    if (state.score !== lastScore) q('score', strip).textContent = String((lastScore = state.score));
    if (state.hud !== lastHud) q('hud', strip).textContent = lastHud = state.hud;
  }

  /** Each frame while the round's on (walk.ts, the camera placed) */
  function frame(dt: number) {
    if (phase !== 'play' || !state) return;
    if (!inArena()) {
      finish();
      return;
    }
    // (the beams and bursts counted down first, so one fired this frame is drawn at least once, however slow the frame)
    for (const b of beams) b.t -= dt;
    for (const bu of bursts) bu.t -= dt;
    d.camera.getWorldDirection(fwd);
    const origin = d.camera.position;
    // (the rules on their fixed step, catching up on a slow frame but no more than a few)
    acc = Math.min(acc + dt, STEP * 8);
    while (acc >= STEP) {
      acc -= STEP;
      step(state, STEP, { origin, dir: fwd, fire: firing, assist });
      for (const e of state.ev) {
        if (e.k === 'shot') {
          held.getWorldPosition(muzzle);
          muzzle.addScaledVector(fwd, 0.12);
          const b = beams.find((x) => x.t <= 0) ?? beams[0];
          v.set(e.to.x, e.to.y, e.to.z);
          b.m.position.copy(muzzle);
          b.m.lookAt(v);
          b.m.scale.set(1, 1, Math.max(0.05, muzzle.distanceTo(v)));
          b.t = 0.09;
          d.sfx('kartUse', 0.5);
        } else if (e.k === 'tag') {
          const dr = state.drones.find((x) => x.id === e.id);
          const bu = bursts.find((x) => x.t <= 0) ?? bursts[0];
          if (dr) bu.m.position.set(dr.x, dr.y, dr.z);
          (bu.m.material as THREE.MeshBasicMaterial).color.set(dr ? KINDS[dr.kind].colour : '#ffffff');
          bu.t = 0.4;
          d.sfx('hitMetal', 0.8);
        } else if (e.k === 'dodge') d.sfx('kartDrift', 0.35);
      }
      if (over(state)) {
        finish();
        return;
      }
    }
    // (the drones: tagged ones gone, the rest spinning a little, their halos level)
    let n = 0;
    for (const dr of state.drones) {
      if (dr.mode === 'down') continue;
      const spin = d.reduced ? 0 : state.t * 2.4 + dr.id;
      qn.setFromAxisAngle(v.set(0, 1, 0), spin);
      m4.compose(v.set(dr.x, dr.y, dr.z), qn, one);
      body.setMatrixAt(n, m4);
      m4.compose(v.set(dr.x, dr.y, dr.z), qn.identity(), one);
      halo.setMatrixAt(n, m4);
      col.set(KINDS[dr.kind].colour);
      body.setColorAt(n, col);
      halo.setColorAt(n, col);
      n++;
    }
    body.count = halo.count = n;
    body.instanceMatrix.needsUpdate = halo.instanceMatrix.needsUpdate = true;
    if (body.instanceColor) body.instanceColor.needsUpdate = true;
    if (halo.instanceColor) halo.instanceColor.needsUpdate = true;
    for (const b of beams) {
      b.m.visible = b.t > 0;
      if (b.m.visible) (b.m.material as THREE.MeshBasicMaterial).opacity = Math.min(1, b.t / 0.06);
    }
    for (const bu of bursts) {
      bu.m.visible = bu.t > 0;
      if (bu.m.visible) {
        const k = 1 + (0.4 - bu.t) * 6;
        bu.m.scale.set(k, k, k);
        bu.m.lookAt(d.camera.position);
        (bu.m.material as THREE.MeshBasicMaterial).opacity = bu.t / 0.4;
      }
    }
    paint();
  }

  return {
    open,
    close,
    /** A round on (or its card up) */
    get active() {
      return phase !== 'off';
    },
    get playing() {
      return phase === 'play';
    },
    /** The round's clock and score, for the smoke test */
    get state() {
      return state ? { t: state.t, score: state.score, tags: state.tags, shots: state.shots, left: Math.max(0, ROUND - state.t) } : null;
    },
    /** The floor's turn (lasertag.ts), re-exported for the view's checks */
    turn: tagTurn,
  };
}
