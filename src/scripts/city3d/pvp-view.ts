/*
 * PvP on screen (online only: multiplayer.ts makes one): your health, who
 * shot whom, dying and coming back, and the blood (gore.ts). The rules are
 * pvp-sim.ts's and the server's; nothing here decides a hit.
 *
 * - `event()` takes the room's wound, death and back events; `me()` your
 *   health and wait from each snapshot; `spawn()` stands you somewhere new.
 * - The markup is made here, with its styles in pvp.css, so a build without a
 *   game server carries none of it.
 * - Names come from the server's word lists, everything else is the fixed
 *   copy below: nothing a player typed ever shows.
 */
import * as THREE from 'three';
import './pvp.css';
import type { Sfx } from './combat';
import { createDeathCam, type DeathCam } from './deathcam';
import { BLAST, NADE } from './grenade';
import { FINISH, behind, graspAt, heardAt, type Heard } from './finish';
import { createFinishCam, createFinishView } from './finishview';
import { createGore, type GoreDeps } from './gore';
import { THROW_TIME, createNadeView, throwArm } from './nadeview';
import { GORE, PVP, ZONE, createArrival, safeLeft, type Stood, type Zone } from './pvp-sim';
import { WEAPONS, WEAPON_IDS } from './weapons';
import { SLAB } from './groundheight';
import type { Left } from './cover';
import type { NetEvent } from '../net/protocol';
import type { Look } from '../net/profile-data';
import type { Pose } from './skeleton';

export interface PvpDeps extends Omit<GoreDeps, 'reduced'> {
  root: HTMLElement;
  camera: THREE.PerspectiveCamera;
  sfx(kind: Sfx, gain?: number, from?: Heard): void;
  walk: {
    readonly position: THREE.Vector3;
    readonly facing: number;
    die(cam: DeathCam): void;
    rise(at: { x: number; z: number; yaw: number; y?: number }): void;
    layer: (P: Pose, dt: number) => boolean;
  };
  combat: {
    foeHit(at: THREE.Vector3, damage: number, kill: boolean): void;
    foeKilled(label: string, streak: number): void;
  };
  /** Another player: their name and look, and where they're drawn now (null: out of sight) */
  other(id: number): { name: string; look: Look; at: { x: number; y: number; z: number; face: number } | null } | null;
  fell(id: number): void;
  back(id: number): void;
  /** They're in a finishing move: their own figure out of sight, or in it again */
  hold(id: number, on: boolean): void;
  /** Whoever a finishing move could be done on now, on foot, out of a game and with nobody at them already */
  near(ok: (at: Stood) => boolean): number | null;
  /** The finishing move's button, on a touch screen */
  finishIt(): void;
  /** They threw a grenade */
  toss(id: number): void;
  /** Every car left parked (cover.ts) */
  parked(): Left[];
  /** The grenade button, on a touch screen */
  throwIt(): void;
}

/** How it happened, for the feed and the card: by hand, a head taken off, a body torn open, a headshot, or the gun */
function how(zone: number, off: number, w: number) {
  if (w === -3) return { feed: 'snapped', card: 'broke your neck' };
  if (w === -2) return { feed: 'blew up', card: off & GORE.burst ? 'blew you to pieces' : 'blew you up' };
  const gun = WEAPON_IDS[w] ? WEAPONS[WEAPON_IDS[w]].name : null;
  if (!gun) return { feed: 'beat', card: 'beat you to death' };
  if (off & GORE.burst) return { feed: 'blew apart', card: 'blew you apart' };
  if (off & GORE.head) return { feed: 'took the head off', card: 'took your head off' };
  if (zone === ZONE.head) return { feed: 'headshot', card: 'shot you in the head' };
  if (off) return { feed: 'dismembered', card: 'shot you to pieces' };
  return { feed: 'killed', card: `killed you · ${gun}` };
}

export function createPvpView(d: PvpDeps) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const gore = createGore({ scene: d.scene, low: d.low, reduced, groundAt: d.groundAt, rayWorld: d.rayWorld });
  const nades = createNadeView({ scene: d.scene, camera: d.camera, low: d.low, reduced, groundAt: d.groundAt, sfx: d.sfx, parked: d.parked });
  /** The finishing move we're in, ours or somebody's on us: where the two stand, to be stood up there again */
  let hold: { by: number; to: number; them: Stood } | null = null;
  const finishes = createFinishView({
    scene: d.scene,
    reduced,
    free(id) {
      if (id !== myId) return d.hold(id, false);
      if (!hold) return;
      const s = hold.by === myId ? graspAt(hold.them) : hold.them;
      hold = null;
      d.root.classList.remove('is-held');
      if (!dead) d.walk.rise({ x: s.x, z: s.z, yaw: s.face - Math.PI, y: s.y - SLAB });
    },
  });
  /** Seconds into our own throw, or -1 */
  let toss = -1;
  d.walk.layer = (P, dt) => {
    if (toss < 0) return false;
    toss += dt;
    if (toss >= THROW_TIME) toss = -1;
    else throwArm(P, toss);
    return toss >= 0;
  };
  const el = document.createElement('div');
  el.className = 'pvp mk-skin';
  el.hidden = true;
  el.innerHTML =
    '<div class="pvp-blood" aria-hidden="true"></div>' +
    '<div class="pvp-from" aria-hidden="true"><i></i></div>' +
    '<div class="pvp-hp" role="meter" aria-label="Health" aria-valuemin="0" aria-valuemax="100"><b>100</b><span><i></i></span></div>' +
    '<div class="pvp-safe" role="timer" hidden><b></b><small>Attacking ends it</small><span aria-hidden="true"><i></i></span></div>' +
    '<div class="pvp-warn" role="status" hidden><i aria-hidden="true"></i><b>Grenade!</b></div>' +
    '<button type="button" class="pvp-nade tc" tabindex="-1"><kbd aria-hidden="true">B</kbd><svg class="tc-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 1h4v2h3v5h-1V5h-2v1h1v1h1v1h1v5h-1v1h-1v1H5v-1H4v-1H3V8h1V7h1V6h1z"/></svg><b></b></button>' +
    '<button type="button" class="pvp-snap" tabindex="-1" hidden><kbd aria-hidden="true">F</kbd>Snap neck</button>' +
    '<ol class="pvp-feed" aria-label="Kills"></ol>' +
    '<div class="pvp-dead" role="status" hidden><b>You died</b><p></p><small></small></div>';
  d.root.querySelector('.walk-hud')!.append(el);
  const q = <T extends HTMLElement>(s: string) => el.querySelector<T>(s)!;
  const ui = { blood: q('.pvp-blood'), from: q('.pvp-from'), hp: q('.pvp-hp'), num: q('.pvp-hp b'), bar: q('.pvp-hp i'), feed: q<HTMLOListElement>('.pvp-feed'), warn: q('.pvp-warn'), safe: q('.pvp-safe'), safeNum: q('.pvp-safe b'), safeBar: q('.pvp-safe i'), arrow: q('.pvp-warn i'), nade: q<HTMLButtonElement>('.pvp-nade'), snap: q<HTMLButtonElement>('.pvp-snap'), left: q('.pvp-nade b'), dead: q('.pvp-dead'), why: q('.pvp-dead p'), wait: q('.pvp-dead small') };

  ui.nade.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    d.throwIt();
  });
  ui.snap.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    d.finishIt();
  });
  // On a touch screen it stands by Crouch, wherever that is: over it, or beside it on a phone on its side
  const crouch = d.root.querySelector<HTMLElement>('[data-walk-crouch]');
  let placed = '';
  let placeIn = 0;
  function place() {
    const at = crouch && ['--tc-x', '--tc-y', '--tc-d'].map((k) => parseFloat(crouch.style.getPropertyValue(k)));
    if (!at?.every(Number.isFinite)) return;
    const side = innerWidth > innerHeight;
    const key = [...at, side, crouch!.dataset.tc].join();
    if (key === placed) return;
    placed = key;
    const [x, y, size] = at;
    ui.nade.dataset.tc = crouch!.dataset.tc;
    ui.nade.style.cssText = `--tc-x:${side ? x + size + 12 : x}px;--tc-y:${side ? y : y + size + 12}px;--tc-d:${size}px`;
  }
  // (a turn of the phone: at once, after controls.ts has moved the rest)
  addEventListener('resize', () => window.setTimeout(place, 50));

  let myId = 0;
  let nadesLeft: number = PVP.nades;
  let throwable = false;
  let lastThrow = 0;
  /** Who we're close behind, if anybody, and when we last tried it */
  let prey: number | null = null;
  let lastTry = 0;
  let mine: Look | null = null;
  let hp: number = PVP.hp;
  let wait = 0;
  /** Seconds nobody can hurt us, as the server counts them */
  let safe = 0;
  let arrival: ReturnType<typeof createArrival> | null = null;
  let dead = false;
  /** The red at the edges: a flash as you're hit, on top of how hurt you are */
  let flash = 0;
  let fromT = 0;
  const shooter = new THREE.Vector3();
  const fwd = new THREE.Vector3();
  const score = new Map<number, [number, number]>();
  const shown = { hp: -1, blood: '', wait: -1, nades: -1, safe: 0 };
  const near = (p: THREE.Vector3, reach: number) => Math.max(0, 1 - p.distanceTo(d.camera.position) / reach);

  function feed(killer: string, victim: string, verb: string, own: boolean) {
    const li = document.createElement('li');
    li.innerHTML = '<b></b><span></span><b></b>';
    const [a, how, b] = li.children;
    a.textContent = killer;
    how.textContent = verb;
    b.textContent = victim;
    li.classList.toggle('is-mine', own);
    ui.feed.prepend(li);
    while (ui.feed.children.length > 4) ui.feed.lastElementChild!.remove();
    window.setTimeout(() => li.remove(), 7000);
  }
  function setDead(on: boolean) {
    dead = on;
    ui.dead.hidden = !on;
    d.root.classList.toggle('is-dead', on);
  }

  function showSafe() {
    const left = dead ? 0 : Math.ceil(safe);
    if (left !== shown.safe) {
      ui.safe.hidden = !left;
      if (left) ui.safeNum.textContent = `Safe ${left}`;
      shown.safe = left;
    }
    if (left) ui.safeBar.style.transform = `scaleX(${Math.min(1, safe / PVP.safe).toFixed(3)})`;
  }

  return {
    /** Into a city: who we are there, and everyone's tally so far */
    join(id: number, look: Look) {
      myId = id;
      mine = look;
      hp = PVP.hp;
      flash = fromT = safe = 0;
      arrival = null;
      score.clear();
      setDead(false);
      el.hidden = false;
    },
    look(look: Look) {
      mine = look;
    },
    /** He's just told the server where he is, the first time in this city: his safe seconds start (pvp-sim.ts `createArrival()`) */
    arrived() {
      const now = performance.now();
      arrival = createArrival(now);
      safe = arrival.left(now);
      showSafe();
    },
    leave() {
      if (!myId) return;
      finishes.clear();
      myId = 0;
      // (put out of his city as he lay dead: there's nobody to bring him back, so he's stood up where he fell)
      const p = d.walk.position;
      if (dead) d.walk.rise({ x: p.x, z: p.z, yaw: d.walk.facing - Math.PI, y: p.y - SLAB });
      setDead(false);
      el.hidden = true;
      ui.feed.replaceChildren();
      gore.clear();
      nades.clear();
    },
    tally(id: number, kd?: [number, number]) {
      if (kd) score.set(id, [...kd]);
      return score.get(id) ?? ([0, 0] as [number, number]);
    },
    get dead() {
      return dead;
    },
    /** Bodies lying about (for the headless checks) */
    get bodies() {
      return gore.bodies;
    },
    get health() {
      return hp;
    },
    /** Your own row of a snapshot */
    me(health: number, back: number, grenades: number, unhurt = 0) {
      hp = health;
      wait = back;
      const now = performance.now();
      if (arrival?.over(now, unhurt)) arrival = null;
      safe = arrival ? arrival.told(now, unhurt) : safeLeft(safe, unhurt);
      // (just thrown: the count's already down here, and the snapshot may not know it yet)
      if (performance.now() - lastThrow > 500) nadesLeft = grenades;
    },
    /** Seconds the screen says nobody can hurt us (for the headless checks) */
    get safe() {
      return shown.safe;
    },
    /** Throw one, if there's one to throw: true to tell the server */
    throwNade() {
      const now = performance.now();
      if (!myId || dead || hold || !throwable || nadesLeft <= 0 || now - lastThrow < NADE.gap + 50) return false;
      lastThrow = now;
      nadesLeft--;
      toss = 0;
      return true;
    },
    /** In a finishing move: nothing to press till it's over */
    get held() {
      return !!hold;
    },
    /** Finishing moves being played, and who we could do one on (for the headless checks) */
    get finish() {
      return { playing: finishes.count, prey };
    },
    /** The neck of whoever we're right behind: who, to tell the server, or null with nobody there */
    snapNeck() {
      const now = performance.now();
      if (prey === null || now - lastTry < FINISH.every + 50) return null;
      lastTry = now;
      return prey;
    },
    /** On foot, so a grenade can be thrown */
    set onFoot(on: boolean) {
      if (on === throwable) return;
      throwable = on;
      ui.nade.hidden = !on;
    },
    /** Grenades left, and in the air (for the headless checks) */
    get nades() {
      return { left: nadesLeft, flying: nades.flying };
    },
    /** True if it was one of ours */
    event(e: NetEvent) {
      if (e[0] === 'w') {
        const [, from, to, damage, zone, x, y, z, dx, dy, dz, left, w] = e;
        const at = new THREE.Vector3(x, y, z);
        if (w !== -3) gore.hit(at, new THREE.Vector3(dx, dy, dz), damage, zone as Zone);
        if (to === myId) {
          hp = left;
          flash = Math.min(1, flash + 0.25 + damage / 70);
          // (a blast: where it went off, not whoever threw it)
          const s = w === -2 ? null : d.other(from)?.at;
          shooter.set(s ? s.x : x - dx * 5, 0, s ? s.z : z - dz * 5);
          fromT = w === -3 ? 0 : 1.2;
          if (w !== -3) d.sfx('hurt');
          if (w !== -3 && left > 0) d.sfx('grunt');
        } else if (from === myId) d.combat.foeHit(at, damage, left <= 0);
        else if (w !== -3) {
          const h = heardAt(d.camera, at);
          d.sfx('flesh', 1, h);
          if (left > 0) d.sfx('grunt', 1, h);
        }
        return true;
      }
      if (e[0] === 'd') {
        const [, from, to, zone, x, y, z, dx, dy, dz, off, w, streak] = e;
        const at = new THREE.Vector3(x, y, z);
        const dir = new THREE.Vector3(dx, dy, dz);
        const story = how(zone, off, w);
        const neck = w === -3;
        const stood = neck ? finishes.snap(from, to) : null;
        const k = score.get(from) ?? [0, 0];
        const v = score.get(to) ?? [0, 0];
        // (their own grenade: a death, nobody's kill)
        const own = from === to;
        if (!own) score.set(from, [k[0] + 1, k[1]]);
        score.set(to, [v[0], v[1] + 1]);
        const killer = from === myId ? 'You' : (d.other(from)?.name ?? 'Someone');
        const victim = to === myId ? 'you' : (d.other(to)?.name ?? 'Someone');
        if (own) feed(killer, '', from === myId ? 'blew yourself up' : 'blew themselves up', from === myId);
        else feed(killer, victim, story.feed, from === myId || to === myId);
        // (nobody cries out who's lost their head, or been shot in it: they just go down)
        const h = to === myId ? undefined : heardAt(d.camera, at);
        const silent = neck || zone === ZONE.head || off & (GORE.head | GORE.burst);
        if (neck || off) d.sfx(neck ? 'neck' : 'gib', 1, h);
        if (!silent) d.sfx('death', 1, h);
        else if (!off) d.sfx('thud', 0.7, h);
        if (to === myId) {
          hp = 0;
          wait = PVP.respawn;
          flash = 1;
          fromT = 0;
          if (hold) d.root.classList.remove('is-held');
          hold = null;
          d.walk.die(createDeathCam(d.camera, reduced));
          const p = stood ?? { x: d.walk.position.x, y: d.walk.position.y, z: d.walk.position.z, face: d.walk.facing };
          if (mine) void gore.death({ look: mine, x: p.x, y: p.y, z: p.z, face: p.face, at, dir, zone: zone as Zone, off, neck });
          ui.why.textContent = own ? 'You blew yourself up' : `${killer} ${story.card}`;
          setDead(true);
        } else {
          const o = d.other(to);
          const p = stood ?? o?.at;
          d.fell(to);
          d.hold(to, false);
          if (o && p) void gore.death({ look: o.look, x: p.x, y: p.y, z: p.z, face: p.face, at, dir, zone: zone as Zone, off, neck });
          if (from === myId) d.combat.foeKilled(neck ? 'Neck snapped' : off & GORE.head ? 'Decapitated' : off & GORE.burst ? 'Obliterated' : off ? 'Dismembered' : zone === ZONE.head ? 'Headshot' : 'Killed', streak);
        }
        return true;
      }
      if (e[0] === 'g') {
        const [, id, from, x, y, z, vx, vy, vz] = e;
        nades.thrown(id, from === myId, [x, y, z], [vx, vy, vz]);
        if (from !== myId) d.toss(from);
        return true;
      }
      if (e[0] === 'x') {
        nades.blast(e[1], e[3], e[4], e[5]);
        return true;
      }
      if (e[0] === 'n') {
        const [, by, to, x, y, z, face] = e;
        const them: Stood = { x, y, z, face };
        const looks = [by, to].map((id) => (id === myId ? mine : d.other(id)?.look)) as [Look | null, Look | null];
        if (!looks[0] || !looks[1]) return true;
        const was = by === myId ? d.walk.position : d.other(by)?.at;
        const from = was ? { x: was.x, z: was.z } : null;
        for (const id of [by, to]) if (id !== myId) d.hold(id, true);
        if (by === myId || to === myId) {
          hold = { by, to, them };
          d.root.classList.add('is-held');
          d.walk.die(createFinishCam(d.camera, them, reduced));
          const s = by === myId ? graspAt(them) : them;
          d.walk.position.set(s.x, s.y, s.z);
        }
        finishes.start(by, to, them, [looks[0], looks[1]], from);
        d.sfx('climbGrab', by === myId || to === myId ? 1 : near(new THREE.Vector3(x, y, z), 20));
        return true;
      }
      if (e[0] === 'u') {
        finishes.stop(e[1]);
        return true;
      }
      if (e[0] === 'b') {
        if (e[1] !== myId) d.back(e[1]);
        return true;
      }
      return false;
    },
    /** The server has you back on your feet */
    spawn(at: { x: number; z: number; yaw: number }) {
      hp = PVP.hp;
      wait = flash = fromT = 0;
      setDead(false);
      d.walk.rise(at);
    },
    update(dt: number) {
      gore.update(dt);
      nades.update(dt);
      finishes.update(dt);
      if (!myId) return;
      const w = d.walk;
      const was = prey;
      prey = dead || hold || !throwable ? null : d.near((s) => behind({ x: w.position.x, y: w.position.y, z: w.position.z, face: w.facing }, s));
      if (prey !== was) ui.snap.hidden = prey === null;
      flash = Math.max(0, flash - dt * 1.6);
      fromT = Math.max(0, fromT - dt);
      wait = Math.max(0, wait - dt);
      safe = Math.max(0, safe - dt);
      if (arrival) safe = Math.min(safe, arrival.left(performance.now()));
      showSafe();
      if (hp !== shown.hp) {
        ui.num.textContent = String(hp);
        ui.bar.style.width = `${hp}%`;
        ui.hp.setAttribute('aria-valuenow', String(hp));
        ui.hp.classList.toggle('is-low', hp <= 35);
        shown.hp = hp;
      }
      const hurt = dead ? 0.75 : Math.max(0, (60 - hp) / 60) * 0.75;
      const blood = Math.min(1, hurt + flash * 0.6).toFixed(2);
      if (blood !== shown.blood) ui.blood.style.opacity = shown.blood = blood;
      ui.from.style.opacity = String(Math.min(1, fromT * 1.5));
      if (fromT > 0) {
        d.camera.getWorldDirection(fwd);
        const to = Math.atan2(shooter.x - d.walk.position.x, shooter.z - d.walk.position.z);
        ui.from.style.transform = `translate(-50%, -50%) rotate(${(Math.atan2(fwd.x, fwd.z) - to).toFixed(2)}rad)`;
      }
      if (nadesLeft !== shown.nades) {
        ui.left.textContent = String(nadesLeft);
        ui.nade.setAttribute('aria-label', `Throw a grenade: ${nadesLeft} left`);
        ui.nade.disabled = nadesLeft <= 0;
        shown.nades = nadesLeft;
      }
      if ((placeIn -= dt) <= 0) {
        placeIn = 0.5;
        place();
      }
      const me = d.walk.position;
      const live = dead ? null : nades.close(me.x, me.y, me.z, BLAST.far);
      if (ui.warn.hidden !== !live) ui.warn.hidden = !live;
      if (live) {
        d.camera.getWorldDirection(fwd);
        ui.arrow.style.transform = `rotate(${(Math.atan2(fwd.x, fwd.z) - Math.atan2(live.x - me.x, live.z - me.z)).toFixed(2)}rad)`;
      }
      const s = Math.ceil(wait);
      if (dead && s !== shown.wait) {
        ui.wait.textContent = s > 0 ? `Back in ${s}` : 'Coming back';
        shown.wait = s;
      }
    },
  };
}
export type PvpView = ReturnType<typeof createPvpView>;
