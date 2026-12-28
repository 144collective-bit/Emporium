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
import { createGore, type GoreDeps } from './gore';
import { THROW_TIME, createNadeView, throwArm } from './nadeview';
import { GORE, PVP, ZONE, type Zone } from './pvp-sim';
import { WEAPONS, WEAPON_IDS } from './weapons';
import type { NetEvent } from '../net/protocol';
import type { Look } from '../net/profile-data';
import type { Pose } from './skeleton';

export interface PvpDeps extends Omit<GoreDeps, 'reduced'> {
  root: HTMLElement;
  camera: THREE.PerspectiveCamera;
  sfx(kind: Sfx, gain?: number): void;
  walk: {
    readonly position: THREE.Vector3;
    readonly facing: number;
    die(cam: DeathCam): void;
    rise(at: { x: number; z: number; yaw: number }): void;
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
  /** They threw a grenade */
  toss(id: number): void;
  /** The grenade button, on a touch screen */
  throwIt(): void;
}

/** How it happened, for the feed and the card: by hand, a head taken off, a body torn open, a headshot, or the gun */
function how(zone: number, off: number, w: number) {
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
  const nades = createNadeView({ scene: d.scene, camera: d.camera, low: d.low, reduced, groundAt: d.groundAt, sfx: d.sfx });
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
    '<div class="pvp-warn" role="status" hidden><i aria-hidden="true"></i><b>Grenade!</b></div>' +
    '<button type="button" class="pvp-nade tc" tabindex="-1"><kbd aria-hidden="true">B</kbd><svg class="tc-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 1h4v2h3v5h-1V5h-2v1h1v1h1v1h1v5h-1v1h-1v1H5v-1H4v-1H3V8h1V7h1V6h1z"/></svg><b></b></button>' +
    '<ol class="pvp-feed" aria-label="Kills"></ol>' +
    '<div class="pvp-dead" role="status" hidden><b>You died</b><p></p><small></small></div>';
  d.root.querySelector('.walk-hud')!.append(el);
  const q = <T extends HTMLElement>(s: string) => el.querySelector<T>(s)!;
  const ui = { blood: q('.pvp-blood'), from: q('.pvp-from'), hp: q('.pvp-hp'), num: q('.pvp-hp b'), bar: q('.pvp-hp i'), feed: q<HTMLOListElement>('.pvp-feed'), warn: q('.pvp-warn'), arrow: q('.pvp-warn i'), nade: q<HTMLButtonElement>('.pvp-nade'), left: q('.pvp-nade b'), dead: q('.pvp-dead'), why: q('.pvp-dead p'), wait: q('.pvp-dead small') };

  ui.nade.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    d.throwIt();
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
  let mine: Look | null = null;
  let hp: number = PVP.hp;
  let wait = 0;
  let dead = false;
  /** The red at the edges: a flash as you're hit, on top of how hurt you are */
  let flash = 0;
  let fromT = 0;
  const shooter = new THREE.Vector3();
  const fwd = new THREE.Vector3();
  const score = new Map<number, [number, number]>();
  const shown = { hp: -1, blood: '', wait: -1, nades: -1 };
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

  return {
    /** Into a city: who we are there, and everyone's tally so far */
    join(id: number, look: Look) {
      myId = id;
      mine = look;
      hp = PVP.hp;
      flash = fromT = 0;
      score.clear();
      setDead(false);
      el.hidden = false;
    },
    look(look: Look) {
      mine = look;
    },
    leave() {
      if (!myId) return;
      myId = 0;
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
    me(health: number, back: number, grenades: number) {
      hp = health;
      wait = back;
      // (just thrown: the count's already down here, and the snapshot may not know it yet)
      if (performance.now() - lastThrow > 500) nadesLeft = grenades;
    },
    /** Throw one, if there's one to throw: true to tell the server */
    throwNade() {
      const now = performance.now();
      if (!myId || dead || !throwable || nadesLeft <= 0 || now - lastThrow < NADE.gap + 50) return false;
      lastThrow = now;
      nadesLeft--;
      toss = 0;
      return true;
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
        gore.hit(at, new THREE.Vector3(dx, dy, dz), damage, zone as Zone);
        if (to === myId) {
          hp = left;
          flash = Math.min(1, flash + 0.25 + damage / 70);
          // (a blast: where it went off, not whoever threw it)
          const s = w === -2 ? null : d.other(from)?.at;
          shooter.set(s ? s.x : x - dx * 5, 0, s ? s.z : z - dz * 5);
          fromT = 1.2;
          d.sfx('hurt');
        } else if (from === myId) d.combat.foeHit(at, damage, left <= 0);
        else d.sfx('flesh', near(at, 30) * 0.7);
        return true;
      }
      if (e[0] === 'd') {
        const [, from, to, zone, x, y, z, dx, dy, dz, off, w, streak] = e;
        const at = new THREE.Vector3(x, y, z);
        const dir = new THREE.Vector3(dx, dy, dz);
        const story = how(zone, off, w);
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
        d.sfx(off ? 'gib' : 'thud', to === myId || from === myId ? 1 : near(at, 40));
        if (to === myId) {
          hp = 0;
          wait = PVP.respawn;
          flash = 1;
          fromT = 0;
          d.walk.die(createDeathCam(d.camera, reduced));
          const p = d.walk.position;
          if (mine) void gore.death({ look: mine, x: p.x, y: p.y, z: p.z, face: d.walk.facing, at, dir, zone: zone as Zone, off });
          ui.why.textContent = own ? 'You blew yourself up' : `${killer} ${story.card}`;
          setDead(true);
        } else {
          const o = d.other(to);
          const p = o?.at;
          d.fell(to);
          if (o && p) void gore.death({ look: o.look, x: p.x, y: p.y, z: p.z, face: p.face, at, dir, zone: zone as Zone, off });
          if (from === myId) d.combat.foeKilled(off & GORE.head ? 'Decapitated' : off & GORE.burst ? 'Obliterated' : off ? 'Dismembered' : zone === ZONE.head ? 'Headshot' : 'Killed', streak);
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
      if (!myId) return;
      flash = Math.max(0, flash - dt * 1.6);
      fromT = Math.max(0, fromT - dt);
      wait = Math.max(0, wait - dt);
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
