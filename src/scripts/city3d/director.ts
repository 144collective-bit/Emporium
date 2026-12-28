/*
 * The director (docs/film-plan.md, docs/guide/film.md): `?film=<id>` in the
 * address plays a film (films.ts, its rules in film.ts) over the 3D city:
 * straight into the City view as the review shots go (CityMap.astro), the
 * city's own buttons, cards and pins hidden, every district loaded and every
 * site built, then the camera on the film's path, its title cards, fades and
 * letterbox bars over it. Its own chunk, loaded only when asked for.
 *
 * While it plays the city runs on the film's clock (index.ts asks `clock()`
 * for the frame's time), so traffic, water and the crowd move at the film's
 * pace (slow motion too) whatever the frame rate. A film with a clock of its
 * own (film.ts `Film.clock`) also stands in for the wall clock, `Date.now()`,
 * while it plays (and gives it back after), so what runs on the wall clock to
 * be the same for everyone (the aircraft, the monorail, the Sky Wheel, the
 * swing bridge) is where its shots want it. Played in a browser it runs
 * in real time, and ✕ or Esc stops it. With `&rec` (scripts/film.mjs) it waits
 * to be told the moment: `window.__film.seek(t)` puts the film there, and
 * `frames` counts the frames drawn since, so a slow headless renderer
 * records it a frame at a time.
 *
 * Director's mode (`?director`, directorui.ts) runs it to edit a film: given
 * the film itself (`setFilm()` with each edit), held at the playhead
 * (`seek()`), played from there (`play()`) and back to the playhead at its
 * end, and let go of the camera (`free`) for the free camera to frame a shot
 * with the city held at the playhead's moment (its traffic, its aircraft
 * where the shot has them). `?film=` plays the owner's films kept in this
 * browser too (filmedit.ts), by their ids.
 *
 * A cut scene in play (Phase 9, cutscenes.ts) is one of its films too (`DirectorOpts.scene`): the game's picture goes
 * down to it, it waits for no more of the city than its own spots, any tap, Esc or a gamepad's A skips it, the game
 * hears nothing meanwhile, and it hands back to the game's own camera; one that isn't in in time is left out.
 */
import * as THREE from 'three';
import { clearings, type Clearing } from './makeway';
import { blackAt, cameraAt, canRide, cardsAt, cityClock, cityPace, filmLength, filmProblems, FILM_FPS, isActor, lookOf, onScreen, propAt, propDistance, rideAt, shotAt, skyAt, standIn, subjectPose, WIDE, type Card, type Film, type Prop, type PropCar, type PropKind, type SkyTime, type Subject, type SubjectPose, type V3 } from './film';
import type { Actor } from './actor';
import { createCar, type Car } from './cars';
import { CARS, CAR_SCALE } from './carspec';
import { bare, moving } from './kit';
import { stoppers } from './life';
import { CAR_PAINTS } from './vehicleids';
import { cleanFilms, FILMS_KEY } from './filmedit';
import { filmById, FILMS } from './films';
import { WATER_Y } from './river';
import { DECK_HALF, DECK_Y, ringS } from './viaduct';
import { heightAt as groundAt } from './terrain';

export interface DirectorDeps {
  root: HTMLElement;
  host: HTMLElement;
  /** Where the film's own things are put */
  scene: THREE.Scene;
  /** Clear day (or night) for the film; gives back the visitor's own */
  conditions(night: boolean): () => void;
  /** The sky cut to (no glide): a shot's own, at its start */
  sky(time: SkyTime, rain: boolean): void;
  /** Whether every site and district is built */
  built(): boolean;
  /** Build what's waiting in the camera's view first (works.wantView) */
  want(camera: THREE.PerspectiveCamera): void;
  /** The near plane for a camera standing here (low among the street's things, it comes in) */
  near(x: number, y: number, z: number): number;
  /** The traffic's cars and the river's boats as they are this frame (life.ts `bodies`: the same objects frame to frame) */
  cars(): readonly { x: number; y: number; z: number; yaw: number }[];
  boats(): readonly { x: number; z: number; yaw: number }[];
}

/** A followed car or boat further than this from where it was a frame ago was put back elsewhere (the traffic's pool) */
const JUMPED = 25;

const DEG = Math.PI / 180;

/** A film's drone, drawn at the drone race's size (drone3d.ts) */
const DRONE_SIZE = 1.4;
/** How far a drone tips into its moves, and banks into a turn (radians at most) */
const DRONE_TIP = 0.4;
const DRONE_BANK = 0.6;

/** How far short of Degen the traffic stops (on foot, riding; the boat's on the water) */
const ACTOR_R: Partial<Record<PropKind, number>> = { degen: 0.45, bike: 0.8, kart: 0.8 };
/**
 * How far the crowd stands off Degen (on foot, riding: makeway.ts); off a stopped car of the film's, past its ends
 * and sides (Phase 4c), and how slow a car is stopped
 */
const CLEAR_R: Partial<Record<PropKind, number>> = { degen: 1.3, bike: 1.7, kart: 1.7 };
const CAR_CLEAR = 0.9;
const CLEAR_STILL = 0.5;
/** How long a car Degen gets into waits for its fitting out (seconds) before the film plays without him in it */
const FIT_WAIT = 10;

/** How long (ms) a recording's frame after a cut waits for what its view asked to be built before it's drawn regardless */
const SETTLE_MS = 3000;

const CSS = `
.city.is-film > :not([data-city3d]), .city.is-film .city-pins, .city.is-film .city-stats, .city.is-film .city-hud { opacity: 0 !important; pointer-events: none !important; visibility: hidden !important; }
.film { position: absolute; inset: 0; z-index: 30; pointer-events: none; overflow: hidden; color: #fff; }
.film-bar { position: absolute; left: 0; right: 0; height: 0; background: #000; }
.film-bar.is-top { top: 0; }
.film-bar.is-bottom { bottom: 0; }
.film-black { position: absolute; inset: 0; background: #000; opacity: 0; }
.film-card { position: absolute; left: 50%; transform: translate(-50%, -50%); width: min(86%, 980px); text-align: center; opacity: 0; display: grid; justify-items: center; gap: 0.4em; }
.film-card.is-centre { top: 50%; }
.film-card.is-low { top: 74%; }
.film-card img { width: min(62vw, 620px); height: auto; filter: drop-shadow(0 0 18px rgb(0 0 0 / 0.7)); }
.film-card b { font: 800 clamp(2rem, 7vw, 5.6rem)/0.95 var(--font-display, sans-serif); letter-spacing: 0.04em; text-transform: uppercase; text-shadow: 0 0 0.35em rgb(0 0 0 / 0.85), 0 0 0.12em var(--p-cyan, #00e5ff); }
.film-card.is-line b { font-size: clamp(1.5rem, 4.6vw, 3.4rem); }
.film-card span { font: 700 clamp(0.8rem, 1.9vw, 1.35rem)/1.2 var(--font-pixel, monospace); letter-spacing: 0.18em; text-transform: uppercase; color: var(--p-cyan, #00e5ff); text-shadow: 0 0 0.6em rgb(0 0 0 / 0.9); }
.film-note { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); font: 700 0.9rem/1.3 var(--font-pixel, monospace); letter-spacing: 0.12em; text-transform: uppercase; color: var(--p-cyan, #00e5ff); }
.film.is-scene { pointer-events: auto; cursor: pointer; touch-action: none; }
.film-btns { position: absolute; top: max(10px, env(safe-area-inset-top)); right: max(10px, env(safe-area-inset-right)); display: flex; gap: 8px; }
.film-skip { display: flex; align-items: center; gap: 8px; min-height: 44px; padding: 0 12px; border: 0; background: rgb(0 0 0 / 0.55); color: #fff; font: 700 0.8rem/1 var(--font-pixel, monospace); letter-spacing: 0.12em; text-transform: uppercase; cursor: pointer; }
.film-skip svg { width: 16px; height: 16px; }
.film-skip kbd { display: none; padding: 3px 5px; background: rgb(255 255 255 / 0.18); font: inherit; letter-spacing: 0; }
.film-skip:focus-visible { outline: 2px solid var(--p-cyan, #00e5ff); outline-offset: 2px; }
.film-skip .is-on, .film-skip[aria-pressed='true'] .is-off { display: none; }
.film-skip[aria-pressed='true'] .is-on { display: inline; }
@media (hover: hover) and (pointer: fine) { .film-skip kbd { display: block; } }
.film .mk-x { position: absolute; top: max(10px, env(safe-area-inset-top)); right: max(10px, env(safe-area-inset-right)); pointer-events: auto; }
`;

export interface DirectorOpts {
  /** Recording (scripts/film.mjs): told the moment, each drawn once */
  rec?: boolean;
  /** Director's mode's: held at the playhead, played from it, and at the end this (it stays) */
  edit?: { onEnd(): void };
  /** A cut scene in play (Phase 9, cutscenes.ts): over the game, skipped at a touch, and handed back at its end */
  scene?: SceneMode;
}
/** How a cut scene plays (scenes.ts, scenefilms.ts) */
export interface SceneMode {
  /** Over: `played` false if it never came in (it's left out), else played or skipped */
  onEnd(played: boolean): void;
  /** It's in, and playing from now */
  onStart?(): void;
  /** How long it's waited for (ms) before it's left out */
  readyIn: number;
  /** Straight to black (the title's still over the city): else the game's picture fades down first */
  cold?: boolean;
  /** The last seconds of it go over to where the game's camera was as it started (no fade between the two) */
  handOver?: number;
  /** Under reduced motion: held still at this moment (film seconds), for this long (seconds) */
  still?: { at: number; secs: number };
  /** The city's sound, turned on and off from the scene (in the tap itself: a phone starts sound only there) */
  sound: { on(): boolean; set(on: boolean): Promise<void> };
}
/** The fades between the game and a scene (ms): down into it (and out of one skipped), up out of it */
const DOWN = 200;
const UP = 380;
/** A tap this soon after it came up (ms) isn't a skip: it's the one that led into it */
const SKIP_AFTER = 350;
/** Waited for this long (ms), it says it's loading */
const NOTE_AFTER = 1200;
/** What the game would hear (its keys, clicks and looks), kept from it while a scene plays */
const HEARD = ['keydown', 'pointerdown', 'mousedown', 'click', 'contextmenu', 'pointermove', 'mousemove', 'touchstart', 'touchmove', 'wheel', 'dblclick'] as const;

/** The owner's films kept in this browser (director's mode) */
export function keptFilms(): Film[] {
  try {
    return cleanFilms(JSON.parse(localStorage.getItem(FILMS_KEY) ?? 'null'));
  } catch {
    return [];
  }
}

export function createDirector(d: DirectorDeps, which: Film | string, opts: DirectorOpts = {}) {
  /** Recording: each moment drawn once when it's put (`&rec`, or director's mode exporting: Phase 3d) */
  let rec = !!opts.rec;
  /** Told once the moment just put is drawn (an export's: the picture's still there to take) */
  let onFrame: (() => void) | null = null;
  const edit = opts.edit;
  const scene = opts.scene;
  let film = typeof which === 'string' ? (filmById(which) ?? keptFilms().find((f) => f.id === which) ?? FILMS[0]) : which;
  const problems = filmProblems(film);
  if (problems.length && !edit) console.warn('[film]', problems.join('; '));
  let length = filmLength(film);

  d.root.classList.add('is-film');
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.append(style);
  const restore = d.conditions(film.night);

  // The overlay: the bars, the cards, the black, and (played, not recorded) a close button
  const el = document.createElement('div');
  el.className = 'film';
  el.innerHTML = `<div class="film-black" data-film-black></div><div data-film-cards></div><div class="film-bar is-top" data-film-bar></div><div class="film-bar is-bottom" data-film-bar></div><p class="film-note" data-film-note>Loading the city</p>`;
  const black = el.querySelector<HTMLElement>('[data-film-black]')!;
  const cardsEl = el.querySelector<HTMLElement>('[data-film-cards]')!;
  const bars = [...el.querySelectorAll<HTMLElement>('[data-film-bar]')];
  const note = el.querySelector<HTMLElement>('[data-film-note]')!;
  /** A scene's: when it was asked for, when it's skipped (its fade down under way), and whether the picture's gone down to it */
  const askedAt = performance.now();
  let skipAt = 0;
  const down = () => !scene || !!scene.cold || performance.now() - askedAt >= DOWN;
  const skip = () => {
    // (the tap that led into it isn't a skip)
    if (!skipAt && down() && performance.now() - askedAt > SKIP_AFTER && (!ready || playedMs() > SKIP_AFTER)) skipAt = performance.now();
  };
  /** The Sound button: shown as it'll be at once; pressed again while that's under way (the synth's a fetch the first time), the last press is what it comes to */
  let soundBtn: HTMLButtonElement | null = null;
  let want: boolean | null = null;
  const paintSound = (on: boolean) => soundBtn?.setAttribute('aria-pressed', String(on));
  const turnSound = async () => {
    if (!scene) return;
    const under = want !== null;
    want = !(want ?? scene.sound.on());
    paintSound(want);
    if (under) return;
    try {
      // (the first of it in the press itself: a phone starts sound only there)
      while (scene.sound.on() !== want) await scene.sound.set(want);
    } catch {
      /* it couldn't be: shown as it is */
    }
    want = null;
    paintSound(scene.sound.on());
  };
  const onHeard = (e: Event) => {
    e.stopImmediatePropagation();
    // (its own press, and never a skip)
    const onSound = !!soundBtn && e.target instanceof Node && soundBtn.contains(e.target);
    if (e.type === 'keydown') {
      const k = e as KeyboardEvent;
      if (k.key === 'Tab' || k.ctrlKey || k.metaKey || k.altKey) return;
      e.preventDefault();
      if (k.repeat) return;
      // (M too: walking, the mouse is the game's and there's no pointer to press it with)
      if (k.code === 'KeyM' || (onSound && (k.key === 'Enter' || k.key === ' '))) void turnSound();
      else if (k.key === 'Escape' || k.key === 'Enter' || k.key === ' ') skip();
    } else if (onSound) {
      if (e.type === 'click') void turnSound();
    } else if (e.type === 'pointerdown' || e.type === 'click') skip();
  };
  // (Esc lets go of a captured mouse before the key's heard: that's a skip too)
  const onLock = () => !document.pointerLockElement && skip();
  if (rec || scene) note.hidden = true;
  if (scene) {
    note.textContent = 'Loading';
    el.classList.add('is-scene');
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'film-skip';
    b.innerHTML = 'Skip <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><use href="#mk-x" /></svg>';
    soundBtn = document.createElement('button');
    soundBtn.type = 'button';
    soundBtn.className = 'film-skip';
    soundBtn.dataset.filmSound = '';
    soundBtn.innerHTML = 'Sound <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9v6h4l5 4V5L7 9z" /><path class="is-on" d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" /><path class="is-off" d="M16.5 9.5l5 5M21.5 9.5l-5 5" /></svg><kbd aria-hidden="true">M</kbd>';
    paintSound(scene.sound.on());
    const btns = document.createElement('div');
    btns.className = 'film-btns';
    btns.append(soundBtn, b);
    el.append(btns);
    for (const h of HEARD) addEventListener(h, onHeard, true);
    document.addEventListener('pointerlockchange', onLock);
  } else if (!rec && !edit) {
    const x = document.createElement('button');
    x.type = 'button';
    x.className = 'mk-x';
    x.setAttribute('aria-label', 'Stop the film');
    x.innerHTML = '<svg class="mk-xi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><use href="#mk-x" /></svg>';
    x.addEventListener('click', () => stop());
    el.append(x);
  }
  d.host.append(el);
  // (first, and kept: the same Esc would open the hub's menu too)
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    stop();
  };
  if (!rec && !edit && !scene) addEventListener('keydown', onKey, true);

  // The title screen's own logo (the owner's art), for the logo cards
  const logoImg = d.root.querySelector<HTMLImageElement>('.city-start-brand img, img.city-start-brand');
  const logoSrc = () => logoImg?.currentSrc || logoImg?.src || d.root.dataset.logo || '';

  /** The card elements by card, made the first time each shows */
  const made = new Map<Card, HTMLElement>();
  const cardEl = (c: Card) => {
    let e = made.get(c);
    if (e) return e;
    e = document.createElement('div');
    e.className = `film-card is-${c.place ?? 'centre'} is-${c.kind}`;
    if (c.kind === 'logo') {
      const img = document.createElement('img');
      img.alt = c.text ?? 'The Trenches';
      img.src = logoSrc();
      e.append(img);
    } else if (c.text) {
      const b = document.createElement('b');
      b.textContent = c.text;
      e.append(b);
    }
    if (c.sub) {
      const s = document.createElement('span');
      s.textContent = c.sub;
      e.append(s);
    }
    cardsEl.append(e);
    made.set(c, e);
    return e;
  };

  let active = true;
  let ready = false;
  /** The film's time (seconds) */
  let ft = 0;
  /** The timer's time when it began playing (played in real time), and the city's clock then */
  let startReal = -1;
  let base = -1;
  /** Seeking (recording): the film's time is only what it's told */
  let seeking = false;
  let fresh = true;
  let barPx = -1;
  let ending = false;
  /** Where it played from (director's mode) */
  let from = 0;
  /** Letting go of the camera (director's mode: the free camera frames a shot) */
  let free = false;
  /** Director's mode's free camera: its tilt (degrees), a point it's kept aimed at, and how fast it flies */
  let freeRoll = 0;
  let aim: V3 | null = null;
  let flySpeed = 1;
  /** The sky last cut to */
  let skyKey = '';
  /** When the recording last sought a moment */
  let soughtAt = -Infinity;
  /** Whether that moment waits for its view to be built (a cut or a jump) */
  let settle = false;
  let cam: THREE.PerspectiveCamera | null = null;
  let ownFov = 0;
  /** Where the game's camera was as a scene started: where it's handed back to */
  const own = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), aim: new THREE.Vector3(), near: 0 };
  let aimed: THREE.Vector3 | null = null;
  const playedMs = () => (startReal < 0 ? 0 : (lastReal - startReal) * 1000);
  let lastReal = 0;

  /**
   * The car or boat each following shot has (by the shot's index): picked as the shot starts, the nearest to its spot
   * (a car on the deck or off it, as it asks), kept to the end of the shot unless the traffic puts it back elsewhere
   */
  const locked = new Map<number, { o: { x: number; z: number; yaw: number; y?: number }; x: number; z: number }>();
  const live = (s: Subject, shot: number): SubjectPose | null => {
    if (s.kind !== 'car' && s.kind !== 'boat') return null;
    let l = locked.get(shot);
    if (l && Math.hypot(l.o.x - l.x, l.o.z - l.z) > JUMPED) l = undefined;
    if (!l) {
      // (the nearest to its spot, wherever it is: just after a cut the traffic may not have come round the spot yet)
      // (on the deck: up on the ring highway's line, not just high, which a car in the hills is too)
      const onDeck = (c: { x: number; y: number; z: number }) => c.y > DECK_Y - 1 && Math.abs(ringS(c.x, c.z).o) < DECK_HALF + 0.5 && Math.abs(c.y - DECK_Y - groundAt(c.x, c.z)) < 1.5;
      const list: readonly { x: number; z: number; yaw: number; y?: number }[] = s.kind === 'car' ? d.cars().filter((c) => (s.deck ? onDeck(c) : !onDeck(c))) : d.boats();
      let best: (typeof list)[number] | null = null;
      let bd = Infinity;
      for (const o of list) {
        const dd = Math.hypot(o.x - s.near[0], o.z - s.near[1]);
        if (dd < bd) {
          bd = dd;
          best = o;
        }
      }
      if (!best) return null;
      l = { o: best, x: best.x, z: best.z };
      locked.set(shot, l);
    }
    l.x = l.o.x;
    l.z = l.o.z;
    return { x: l.o.x, y: s.kind === 'car' ? (l.o.y ?? 0) : WATER_Y, z: l.o.z, yaw: l.o.yaw };
  };

  // ----- The film's own things (Phase 3c): a car or a drone each, on its path at the film's moment -----
  interface Shown {
    key: string;
    obj: THREE.Object3D;
    car?: ReturnType<typeof createCar>;
    wheelbase: number;
    rotors?: THREE.Mesh[];
    stop?: (typeof stoppers)[number];
    clear?: Clearing;
    dist: number;
  }
  const shown = new Map<string, Shown>();
  let droneModel: ((s?: number) => { g: THREE.Group; rotors: THREE.Mesh[] }) | null = null;
  let droneAsked = false;
  /** The cars Degen gets into or drives (Phase 4b): made as your own is, to be fitted out (see-through glass, a seat for him) */
  const ridden = () => new Set((film.props ?? []).flatMap((p) => (p.kind === 'degen' ? p.keys.filter((k) => k.ride && k.ride !== 'out' && k.car).map((k) => k.car!) : [])));
  const propKey = (p: Prop, rides = ridden()) => `${p.kind}/${p.model ?? ''}/${p.paint ?? ''}${rides.has(p.id) && p.kind === 'car' && canRide(p) ? '/fitted' : ''}`;
  const carOf = (id: string) => shown.get(id)?.car ?? null;
  /** Fitted cars still waiting on the cars' fine-detail chunk (carfine.ts, fetched as the city idles): not ready till they're fitted */
  let fitting = 0;

  // Degen (Phase 4, actor.ts: its own chunk, fetched when a film has him), made as each comes in
  interface Cast {
    key: string;
    actor: Actor | null;
    stop?: (typeof stoppers)[number];
    clear?: Clearing;
  }
  /** A spot the crowd keeps clear (makeway.ts), and one taken away */
  const keepClear = (r: number | undefined) => {
    if (!r) return undefined;
    const c: Clearing = { x: 0, z: 0, r, on: false };
    clearings.push(c);
    return c;
  };
  const unclear = (c: Clearing | undefined) => {
    const k = c ? clearings.indexOf(c) : -1;
    if (k >= 0) clearings.splice(k, 1);
  };
  const cast = new Map<string, Cast>();
  let actorMod: typeof import('./actor') | null = null;
  let actorAsked = false;
  /** Actors still being made (the film isn't ready to play until they're in) */
  let making = 0;
  function dropActor(id: string) {
    const c = cast.get(id);
    if (!c) return;
    cast.delete(id);
    c.actor?.dispose();
    unclear(c.clear);
    const k = c.stop ? stoppers.indexOf(c.stop) : -1;
    if (k >= 0) stoppers.splice(k, 1);
  }
  function syncActors() {
    const want = new Map((active ? (film.props ?? []) : []).filter(isActor).map((p) => [p.id, p]));
    if (want.size && !actorMod) {
      if (!actorAsked) {
        actorAsked = true;
        making++;
        void import('./actor').then(
          (m) => {
            making--;
            actorMod = m;
            syncActors();
          },
          () => making--,
        );
      }
      return;
    }
    const m = actorMod;
    for (const [id, c] of cast) {
      const p = want.get(id);
      if (!p || !m || m.actorKey(p, lookOf(film, p)) !== c.key) dropActor(id);
    }
    if (!m) return;
    for (const p of want.values()) {
      if (cast.has(p.id)) continue;
      const r = ACTOR_R[p.kind];
      const stop = r ? { x: 0, z: 0, y: 0, r, on: false } : undefined;
      if (stop) stoppers.push(stop);
      const c: Cast = { key: m.actorKey(p, lookOf(film, p)), actor: null, stop, clear: keepClear(CLEAR_R[p.kind]) };
      cast.set(p.id, c);
      making++;
      void m.makeActor(d.scene, film, p).then(
        (a) => {
          making--;
          // (taken away or changed while it was made)
          if (cast.get(p.id) !== c) return a.dispose();
          c.actor = a;
        },
        (err) => {
          making--;
          console.warn('[film] Degen could not be made', err);
        },
      );
    }
  }
  function poseActors(t: number) {
    // (where the camera is, for a look into the lens: the free camera's own in director's mode, else the film's)
    let eye: { x: number; y: number; z: number } | undefined;
    const eyeAt = () => {
      if (eye) return eye;
      if (free && cam) return (eye = { x: cam.position.x, y: cam.position.y, z: cam.position.z });
      const c = cameraAt(film, t, live).pos;
      return (eye = { x: c[0], y: c[1], z: c[2] });
    };
    for (const p of film.props ?? []) {
      const c = cast.get(p.id);
      if (!c) continue;
      c.actor?.pose(film, p, t, carOf, p.keys.some((k) => k.moment === 'camera') ? eyeAt() : undefined);
      if (c.stop || c.clear) {
        const q = propAt(film, p, t);
        const on = onScreen(film, p, t);
        if (c.stop) {
          c.stop.x = q.x;
          c.stop.z = q.z;
          c.stop.y = q.y;
          c.stop.on = on;
        }
        // (the crowd makes way for him on foot or riding; sat in a car, the car's spot does)
        if (c.clear) {
          c.clear.x = q.x;
          c.clear.z = q.z;
          c.clear.on = on && rideAt(film, p, t)?.phase !== 'seated';
        }
      }
    }
  }

  function dropProp(id: string) {
    const s = shown.get(id);
    if (!s) return;
    shown.delete(id);
    unclear(s.clear);
    if (s.car) s.car.dispose();
    else {
      s.obj.removeFromParent();
      s.obj.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) m.geometry.dispose();
      });
    }
    const k = s.stop ? stoppers.indexOf(s.stop) : -1;
    if (k >= 0) stoppers.splice(k, 1);
  }
  // The fight (Phase 5, filmring.ts: its own chunk, fetched when a film has one), made again for a new opponent or look
  let ringMod: typeof import('./filmring') | null = null;
  let ringAsked = false;
  let ring: { key: string; ring: import('./filmring').Ring | null } | null = null;
  function syncRing() {
    const want = active && film.fight ? film : null;
    if (want && !ringMod) {
      if (!ringAsked) {
        ringAsked = true;
        making++;
        void import('./filmring').then(
          (m) => {
            making--;
            ringMod = m;
            syncRing();
          },
          () => making--,
        );
      }
      return;
    }
    const key = want && ringMod ? ringMod.ringKey(want) : '';
    if (ring && ring.key !== key) {
      ring.ring?.dispose();
      ring = null;
    }
    if (!want || !ringMod || ring) return;
    const r: { key: string; ring: import('./filmring').Ring | null } = { key, ring: null };
    ring = r;
    making++;
    void ringMod.makeRing(d.scene, want).then(
      (x) => {
        making--;
        // (taken away or changed while it was made)
        if (ring !== r) return x.dispose();
        r.ring = x;
      },
      (err) => {
        making--;
        console.warn('[film] the fight could not be made', err);
      },
    );
  }

  // The range scene (Phase 6, filmrange3d.ts: its own chunk, fetched when a film has one), made again for a new gun or look
  let rangeMod: typeof import('./filmrange3d') | null = null;
  let rangeAsked = false;
  let range: { key: string; scene: import('./filmrange3d').RangeScene | null } | null = null;
  function syncRange() {
    const want = active && film.range ? film : null;
    if (want && !rangeMod) {
      if (!rangeAsked) {
        rangeAsked = true;
        making++;
        void import('./filmrange3d').then(
          (m) => {
            making--;
            rangeMod = m;
            syncRange();
          },
          () => making--,
        );
      }
      return;
    }
    const key = want && rangeMod ? rangeMod.rangeKey(want) : '';
    if (range && range.key !== key) {
      range.scene?.dispose();
      range = null;
    }
    if (!want || !rangeMod || range) return;
    const r: { key: string; scene: import('./filmrange3d').RangeScene | null } = { key, scene: null };
    range = r;
    making++;
    void rangeMod.makeRange(d.scene, want).then(
      (x) => {
        making--;
        // (taken away or changed while it was made)
        if (range !== r) return x.dispose();
        r.scene = x;
      },
      (err) => {
        making--;
        console.warn('[film] the range could not be made', err);
      },
    );
  }

  // The race (Phase 7, filmrace3d.ts: its own chunk, fetched when a film has one), made again for a new kart or look
  let raceMod: typeof import('./filmrace3d') | null = null;
  let raceAsked = false;
  let race: { key: string; scene: import('./filmrace3d').RaceScene | null } | null = null;
  function syncRace() {
    const want = active && film.race ? film : null;
    if (want && !raceMod) {
      if (!raceAsked) {
        raceAsked = true;
        making++;
        void import('./filmrace3d').then(
          (m) => {
            making--;
            raceMod = m;
            syncRace();
          },
          () => making--,
        );
      }
      return;
    }
    const key = want && raceMod ? raceMod.raceKey(want) : '';
    if (race && race.key !== key) {
      race.scene?.dispose();
      race = null;
    }
    if (!want || !raceMod || race) return;
    const r: { key: string; scene: import('./filmrace3d').RaceScene | null } = { key, scene: null };
    race = r;
    making++;
    void raceMod.makeRace(d.scene, want).then(
      (x) => {
        making--;
        // (taken away or changed while it was made)
        if (race !== r) return x.dispose();
        r.scene = x;
      },
      (err) => {
        making--;
        console.warn('[film] the race could not be made', err);
      },
    );
  }

  // Lot 9's doings (its cut scene's, lot9stage3d.ts: its own chunk, fetched when a film has them)
  // (and the way down's: rowstage3d.ts)
  let lot9: { pose(t: number, now: number): void; dispose(): void } | null = null;
  let lot9Asked = false;
  function syncLot9() {
    if (!active || !(film.lot9 || film.row)) {
      lot9?.dispose();
      lot9 = null;
      return;
    }
    if (lot9 || lot9Asked) return;
    lot9Asked = true;
    making++;
    void (film.row ? import('./rowstage3d').then((m) => () => m.makeRow(d.scene, film)) : import('./lot9stage3d').then((m) => () => m.makeLot9(d.scene, film))).then(
      (make) => {
        making--;
        lot9Asked = false;
        if (active && (film.lot9 || film.row)) lot9 = make();
      },
      () => making--,
    );
  }

  /** The props' models made, changed or taken away as the film has them */
  function syncProps() {
    syncLot9();
    syncActors();
    syncRing();
    syncRange();
    syncRace();
    const want = new Map((active ? (film.props ?? []) : []).filter((p) => !isActor(p)).map((p) => [p.id, p]));
    const rides = ridden();
    for (const [id, s] of shown) if (want.get(id) === undefined || propKey(want.get(id)!, rides) !== s.key) dropProp(id);
    for (const p of want.values()) {
      if (shown.has(p.id)) continue;
      if (p.kind === 'car') {
        const hex = CAR_PAINTS.find((c) => c.id === p.paint)?.hex ?? CAR_PAINTS[0].hex;
        const model = (p.model ?? 'muscle') as PropCar;
        const fitted = rides.has(p.id) && canRide(p);
        const car: Car = createCar(model, hex, fitted);
        if (fitted && !car.seat) waitFit(car);
        car.group.rotation.order = 'YZX';
        d.scene.add(car.group);
        // (the traffic stops short of it, as it does behind your car: life.ts)
        const stop = { x: 0, z: 0, y: 0, r: Math.min(1.2, CARS[model].L / 2), on: true };
        stoppers.push(stop);
        // (and the crowd stands off it while it's stopped: nobody in its doorway or in front of it at the kerb)
        const clear = keepClear(Math.max(CARS[model].L, CARS[model].W) / 2 + CAR_CLEAR);
        shown.set(p.id, { key: propKey(p, rides), obj: car.group, car, wheelbase: car.spec.L * 0.6 * CAR_SCALE, stop, clear, dist: -1 });
      } else if (droneModel) {
        const { g, rotors } = droneModel(DRONE_SIZE);
        // (its nose is +z; a prop faces +x at no heading)
        g.rotation.y = Math.PI / 2;
        const holder = moving(new THREE.Group());
        holder.rotation.order = 'YZX';
        holder.add(bare(g));
        d.scene.add(holder);
        shown.set(p.id, { key: propKey(p, rides), obj: holder, rotors, wheelbase: 0, dist: 0 });
      } else if (!droneAsked) {
        droneAsked = true;
        void import('./drone3d').then((m) => {
          droneModel = m.droneModel;
          syncProps();
        });
      }
    }
  }
  /** A fitted car waited for: fitted as the cars' detail comes in (carfine.ts fits your cars in the scene), else given up after `FIT_WAIT` */
  function waitFit(car: Car) {
    fitting++;
    const t0 = performance.now();
    const check = () => {
      if (car.seat || performance.now() - t0 > FIT_WAIT * 1000 || !car.group.parent) fitting--;
      else setTimeout(check, 100);
    };
    setTimeout(check, 0);
  }
  /** The props where the film has them at `t` */
  function poseProps(t: number) {
    poseActors(t);
    ring?.ring?.pose(film, t);
    range?.scene?.pose(film, t);
    race?.scene?.pose(film, t);
    lot9?.pose(t, ready ? Math.max(0, base) + cityPace(film, t) : 0);
    for (const p of film.props ?? []) {
      const s = shown.get(p.id);
      if (!s) continue;
      const q = propAt(film, p, t);
      s.obj.position.set(q.x, q.y, q.z);
      if (s.car) {
        s.obj.rotation.set(0, q.yaw, q.pitch);
        const dist = propDistance(film, p, t);
        s.car.drive(s.dist < 0 ? 0 : dist - s.dist, Math.max(-0.55, Math.min(0.55, Math.atan(s.wheelbase * q.turn))));
        s.dist = dist;
        const going = t > p.keys[0].at && t < p.keys[p.keys.length - 1].at;
        s.car.lights((q.accel < -1.2 && q.speed > 0.3) || (going && q.speed < 0.1), false, null);
        if (s.stop) {
          s.stop.x = q.x;
          s.stop.z = q.z;
          s.stop.y = q.y;
        }
        if (s.clear) {
          s.clear.x = q.x;
          s.clear.z = q.z;
          s.clear.on = q.speed < CLEAR_STILL;
        }
      } else {
        // (a drone tips forward as it goes and speeds up, back as it slows, and banks into a turn)
        const tip = Math.max(-DRONE_TIP, Math.min(DRONE_TIP, q.speed * 0.025 + q.accel * 0.04));
        const bank = Math.max(-DRONE_BANK, Math.min(DRONE_BANK, Math.atan((q.speed * q.speed * q.turn) / 9.8)));
        s.obj.rotation.set(-bank, q.yaw, -tip);
        const spin = cityPace(film, t) * 60;
        for (const r of s.rotors ?? []) r.rotation.y = spin;
      }
    }
  }
  syncProps();

  const api = {
    id: film.id,
    name: film.name,
    length,
    fps: FILM_FPS,
    ready: false,
    frames: 0,
    /** The film at `t` seconds (recording) */
    seek(t: number) {
      const to = Math.max(0, Math.min(length, t));
      // (only a cut or a jump waits for its view to be built: the next frame of a shot is a step from the last; never
      // in director's mode, which moves about at a touch)
      settle = (!edit || rec) && (!seeking || Math.abs(to - ft) > 0.25 || shotAt(film, to).index !== shotAt(film, ft).index);
      seeking = true;
      soughtAt = performance.now();
      ft = to;
      api.frames = 0;
      fresh = true;
    },
  };
  (window as unknown as { __film: typeof api }).__film = api;

  function paint() {
    const w = d.host.clientWidth;
    const h = d.host.clientHeight;
    // (wide-screen inside a landscape picture; none on a phone held upright, where they'd take half of it)
    const bar = film.bars && h > 0 && w / h > 1.2 ? Math.max(0, Math.round((h - w / WIDE) / 2)) : 0;
    if (bar !== barPx) {
      barPx = bar;
      for (const b of bars) b.style.height = `${bar}px`;
    }
    let dark = ready ? (free ? 0 : blackAt(film, ft)) : 1;
    // (a scene: down to it from the game's picture, and down out of one skipped)
    if (scene && !down()) dark = (performance.now() - askedAt) / DOWN;
    if (skipAt) dark = Math.max(dark, (performance.now() - skipAt) / DOWN);
    if (scene?.still && ready) dark = 0;
    black.style.opacity = String(Math.min(1, dark));
    const showing = new Set<Card>();
    if (ready)
      for (const { card, alpha } of cardsAt(film, ft)) {
        showing.add(card);
        cardEl(card).style.opacity = String(alpha);
      }
    for (const [c, e] of made) if (!showing.has(c)) e.style.opacity = '0';
  }

  // The wall clock the film's while it plays (Date.now(): what runs on it for everyone), the real one before and after
  const realNow = Date.now;
  Date.now = () => (active && ready && film.clock !== undefined ? Math.round(cityClock(film, ft) * 1000) : realNow.call(Date));

  function stop() {
    if (!active) return;
    active = false;
    syncProps();
    Date.now = realNow;
    removeEventListener('keydown', onKey, true);
    for (const h of HEARD) removeEventListener(h, onHeard, true);
    document.removeEventListener('pointerlockchange', onLock);
    // (a scene's black fades up off the game; one that went over to the game's camera has none)
    if (scene && !(scene.handOver && !scene.still && !skipAt && ready)) {
      black.style.opacity = '1';
      cardsEl.remove();
      for (const b of bars) b.remove();
      el.querySelector('.film-btns')?.remove();
      el.classList.remove('is-scene');
      black.style.transition = `opacity ${UP}ms`;
      requestAnimationFrame(() => requestAnimationFrame(() => (black.style.opacity = '0')));
      setTimeout(() => {
        el.remove();
        style.remove();
      }, UP + 60);
    } else {
      el.remove();
      style.remove();
    }
    d.root.classList.remove('is-film');
    restore();
    // (the city's own lens back)
    if (cam && ownFov) {
      // (a scene's: where it was too, for the City view, which stands where it's left)
      if (scene) {
        cam.position.copy(own.pos);
        cam.quaternion.copy(own.quat);
        aimed?.copy(own.aim);
        cam.updateMatrixWorld();
      }
      cam.fov = ownFov;
      if (own.near) cam.near = own.near;
      cam.updateProjectionMatrix();
    }
    scene?.onEnd(ready);
  }
  /** A scene's gamepad: A, B or Start skips it (pressed since it came up) */
  let padWas = true;
  function padSkip() {
    const on = [...(navigator.getGamepads?.() ?? [])].some((g) => g && [0, 1, 9].some((i) => g.buttons[i]?.pressed));
    if (on && !padWas) skip();
    padWas = on;
  }

  return {
    get active() {
      return active;
    },
    stop,
    /** A cut scene in play has the camera and the keys (Phase 9) */
    get scene() {
      return active && !!scene;
    },
    /** The film's time (seconds) and length */
    get time() {
      return ft;
    },
    get length() {
      return length;
    },
    get ready() {
      return ready;
    },
    get playing() {
      return active && ready && !seeking;
    },
    /** Letting go of the camera, for the free camera (director's mode) */
    get free() {
      return free;
    },
    set free(v: boolean) {
      free = v;
    },
    /** The film edited (director's mode): played from where it was */
    setFilm(f: Film) {
      film = f;
      skyKey = '';
      length = filmLength(f);
      ft = Math.min(ft, length);
      locked.clear();
      syncProps();
      for (const e of made.values()) e.remove();
      made.clear();
      barPx = -1;
    },
    /** Director's mode's free camera: its tilt (degrees), the point it's kept aimed at (null: none), its flying speed */
    get roll() {
      return freeRoll;
    },
    set roll(v: number) {
      freeRoll = v;
    },
    get aim() {
      return aim;
    },
    set aim(v: V3 | null) {
      aim = v;
    },
    get flySpeed() {
      return active && free ? flySpeed : 1;
    },
    set flySpeed(v: number) {
      flySpeed = v;
    },
    /** After the city's own camera (director's mode, the free camera): kept on its aim, and tilted */
    after(camera: THREE.PerspectiveCamera, target: THREE.Vector3) {
      if (!active || !free || !seeking) return;
      if (aim) target.set(...aim);
      if (!aim && !freeRoll) return;
      camera.lookAt(target);
      if (freeRoll) camera.rotateZ(-freeRoll * DEG);
      camera.updateMatrixWorld();
    },
    /** Held at `t` (director's mode's playhead) */
    seek: (t: number) => api.seek(t),
    /** Played in real time from `t` (director's mode), held again at its end */
    play(t: number) {
      from = Math.max(0, Math.min(length, t));
      ft = from;
      seeking = false;
      startReal = -1;
      ending = false;
    },
    /** Where the film's camera is at `t` (director's mode: the free camera put there) */
    camAt: (t: number) => cameraAt(film, t, live),
    /** Where the thing the shot at `t` follows is (null: it follows nothing), for a key put down there */
    poseAt(t: number): SubjectPose | null {
      const { index, shot } = shotAt(film, t);
      const s = shot.follow?.subject;
      if (!s) return null;
      return subjectPose(film, s, t) ?? live(s, index) ?? standIn(s);
    },
    /** Recording, and this moment drawn: nothing more is drawn until the next (so the capture isn't kept waiting) */
    get held() {
      return active && rec && seeking && api.frames >= 1;
    },
    /**
     * Waiting for every site and district before it plays, and (recording) for what a new moment's view asked for, a
     * while at most: the frame's time goes on building, as the benchmark's, rather than drawing the same frame again
     */
    get waiting() {
      return active && !scene && (!ready || (seeking && settle && performance.now() - soughtAt < SETTLE_MS));
    },
    /** The frame's time for the city: the film's clock while it plays, else the timer's own */
    clock(real: number) {
      if (!active || !ready) return real;
      if (base < 0) base = real;
      if (!seeking) {
        if (startReal < 0) startReal = real;
        lastReal = real;
        ft = scene?.still ? scene.still.at : Math.min(length, from + real - startReal);
      }
      return base + cityPace(film, ft);
    },
    /** The camera on the film's path (true: it wants drawing) */
    place(camera: THREE.PerspectiveCamera, target: THREE.Vector3) {
      if (!active) return false;
      if (scene) {
        padSkip();
        // (a while coming in: it says so)
        if (!ready && note.hidden && !scene.cold && performance.now() - askedAt > NOTE_AFTER) note.hidden = false;
        // (the game's picture going down to it: its camera still)
        if (!down()) {
          paint();
          return false;
        }
        // (never holds you up: not in by then, it's left out)
        const over = ready && (scene.still ? playedMs() >= scene.still.secs * 1000 : ft >= length);
        if (over || (skipAt && performance.now() - skipAt >= DOWN) || (!ready && performance.now() - askedAt > scene.readyIn)) {
          stop();
          return false;
        }
      }
      if (!cam) {
        cam = camera;
        ownFov = camera.fov;
        own.pos.copy(camera.position);
        own.quat.copy(camera.quaternion);
        own.near = camera.near;
        aimed = target;
        own.aim.copy(target);
      }
      if (!ready && d.built() && !making && !fitting) {
        ready = api.ready = true;
        note.hidden = true;
        scene?.onStart?.();
      }
      // (director's mode, played to the end: held there)
      if (edit && ready && !seeking && ft >= length) {
        seeking = true;
        edit.onEnd();
      }
      // (the shot's sky, cut to as it starts)
      const sk = skyAt(film, ready ? ft : 0);
      const key = `${sk.time}/${sk.rain}`;
      if (key !== skyKey) {
        skyKey = key;
        d.sky(sk.time, sk.rain);
      }
      poseProps(ready ? ft : 0);
      if (free) {
        paint();
        return false;
      }
      const c = cameraAt(film, ready ? ft : 0, live);
      camera.position.set(...c.pos);
      target.set(...c.target);
      const near = d.near(...c.pos);
      if (camera.fov !== c.fov || camera.near !== near) {
        camera.fov = c.fov;
        camera.near = near;
        camera.updateProjectionMatrix();
      }
      camera.lookAt(target);
      if (c.roll) camera.rotateZ(-c.roll * DEG);
      // (its last moments over to the game's own camera)
      const k = scene?.handOver && !scene.still && ready ? (ft - (length - scene.handOver)) / scene.handOver : 0;
      if (k > 0) {
        const e = k * k * (3 - 2 * k);
        camera.position.lerp(own.pos, e);
        camera.quaternion.slerp(own.quat, e);
        camera.fov += (ownFov - camera.fov) * e;
        camera.near = Math.min(camera.near, own.near);
        camera.updateProjectionMatrix();
      }
      camera.updateMatrixWorld();
      if (!scene && (fresh || !rec)) d.want(camera);
      fresh = false;
      paint();
      // (played to its end: the last frame held a moment, then the city's own again)
      if (ready && !seeking && !rec && !edit && !scene && ft >= length && !ending) {
        ending = true;
        setTimeout(stop, 600);
      }
      return true;
    },
    /** A frame drawn */
    drawn() {
      api.frames++;
      if (rec && seeking && onFrame) {
        const f = onFrame;
        onFrame = null;
        f();
      }
    },
    /**
     * Recording from director's mode (Phase 3d's export): each moment put drawn once, a cut waiting a while for its view;
     * `frameDrawn()` tells when the moment's drawn (straight after the drawing, the picture still in the canvas)
     */
    get recording() {
      return rec;
    },
    set recording(v: boolean) {
      rec = v;
      if (!v) onFrame = null;
    },
    frameDrawn(f: (() => void) | null) {
      onFrame = f;
    },
    /** The overlay's element (its fonts and colour) and the logo's picture, for an export's cards */
    look: () => ({ el, logo: logoSrc() }),
  };
}
export type Director = ReturnType<typeof createDirector>;
