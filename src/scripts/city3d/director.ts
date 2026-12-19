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
 * pace (slow motion too) whatever the frame rate. Played in a browser it runs
 * in real time, and ✕ or Esc stops it. With `&rec` (scripts/film.mjs) it waits
 * to be told the moment: `window.__film.seek(t)` puts the film there, and
 * `frames` counts the frames drawn since, so a slow headless renderer
 * records it a frame at a time.
 */
import type * as THREE from 'three';
import { blackAt, cameraAt, cardsAt, cityClock, filmLength, filmProblems, FILM_FPS, shotAt, WIDE, type Card } from './film';
import { filmById, FILMS } from './films';

export interface DirectorDeps {
  root: HTMLElement;
  host: HTMLElement;
  /** Clear day (or night) for the film; gives back the visitor's own */
  conditions(night: boolean): () => void;
  /** Whether every site and district is built */
  built(): boolean;
  /** Build what's waiting in the camera's view first (works.wantView) */
  want(camera: THREE.PerspectiveCamera): void;
  /** The near plane for a camera standing here (low among the street's things, it comes in) */
  near(x: number, y: number, z: number): number;
}

/** How long (ms) a recording's frame after a cut waits for what its view asked to be built before it's drawn regardless */
const SETTLE_MS = 3000;

const CSS = `
.city.is-film > :not([data-city3d]), .city.is-film .city-pins, .city.is-film .city-stats { opacity: 0 !important; pointer-events: none !important; }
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
.film .mk-x { position: absolute; top: max(10px, env(safe-area-inset-top)); right: max(10px, env(safe-area-inset-right)); pointer-events: auto; }
`;

export function createDirector(d: DirectorDeps, id: string, rec: boolean) {
  const film = filmById(id) ?? FILMS[0];
  const problems = filmProblems(film);
  if (problems.length) console.warn('[film]', problems.join('; '));
  const length = filmLength(film);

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
  if (rec) note.hidden = true;
  else {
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
  if (!rec) addEventListener('keydown', onKey, true);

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
  /** When the recording last sought a moment */
  let soughtAt = -Infinity;
  /** Whether that moment waits for its view to be built (a cut or a jump) */
  let settle = false;
  let cam: THREE.PerspectiveCamera | null = null;
  let ownFov = 0;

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
      // (only a cut or a jump waits for its view to be built: the next frame of a shot is a step from the last)
      settle = !seeking || Math.abs(to - ft) > 0.25 || shotAt(film, to).index !== shotAt(film, ft).index;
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
    black.style.opacity = String(ready ? blackAt(film, ft) : 1);
    const showing = new Set<Card>();
    if (ready)
      for (const { card, alpha } of cardsAt(film, ft)) {
        showing.add(card);
        cardEl(card).style.opacity = String(alpha);
      }
    for (const [c, e] of made) if (!showing.has(c)) e.style.opacity = '0';
  }

  function stop() {
    if (!active) return;
    active = false;
    removeEventListener('keydown', onKey, true);
    el.remove();
    style.remove();
    d.root.classList.remove('is-film');
    restore();
    // (the city's own lens back)
    if (cam && ownFov) {
      cam.fov = ownFov;
      cam.updateProjectionMatrix();
    }
  }

  return {
    get active() {
      return active;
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
      return active && (!ready || (seeking && settle && performance.now() - soughtAt < SETTLE_MS));
    },
    /** The frame's time for the city: the film's clock while it plays, else the timer's own */
    clock(real: number) {
      if (!active || !ready) return real;
      if (base < 0) base = real;
      if (!seeking) {
        if (startReal < 0) startReal = real;
        ft = Math.min(length, real - startReal);
      }
      return base + cityClock(film, ft);
    },
    /** The camera on the film's path (true: it wants drawing) */
    place(camera: THREE.PerspectiveCamera, target: THREE.Vector3) {
      if (!active) return false;
      if (!cam) {
        cam = camera;
        ownFov = camera.fov;
      }
      if (!ready && d.built()) {
        ready = api.ready = true;
        note.hidden = true;
      }
      const c = cameraAt(film, ready ? ft : 0);
      camera.position.set(...c.pos);
      target.set(...c.target);
      const near = d.near(...c.pos);
      if (camera.fov !== c.fov || camera.near !== near) {
        camera.fov = c.fov;
        camera.near = near;
        camera.updateProjectionMatrix();
      }
      camera.lookAt(target);
      camera.updateMatrixWorld();
      if (fresh || !rec) d.want(camera);
      fresh = false;
      paint();
      // (played to its end: the last frame held a moment, then the city's own again)
      if (ready && !seeking && !rec && ft >= length && !ending) {
        ending = true;
        setTimeout(stop, 600);
      }
      return true;
    },
    /** A frame drawn */
    drawn() {
      api.frames++;
    },
  };
}
export type Director = ReturnType<typeof createDirector>;
