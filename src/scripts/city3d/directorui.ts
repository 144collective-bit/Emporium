/*
 * Director's mode (docs/film-plan.md Phase 3, docs/guide/film.md): `?director`
 * in the address goes straight into the City view with an editor over it, to
 * make films in the city itself rather than by writing their numbers. Its own
 * chunk, loaded only when asked for; the edits are filmedit.ts's rules, the
 * playing director.ts's (in its edit mode).
 *
 * The free camera frames a shot (the city held at the playhead's moment: its
 * traffic still, its aircraft where the film has them); Key here puts down
 * where it stands, in what the shot follows' own frame where it follows
 * something. The timeline scrubs; Play plays from the playhead; Shot cam
 * shows the film's own camera there. Every edit is kept in this browser at
 * once (filmedit.ts `FILMS_KEY`, in the save's backup) and can be stepped
 * back; Copy code gives it as code for films.ts, Save file as a file for the
 * recorder (`npm run film -- <file>.json`). A hidden tool for the owner: no
 * button leads here, and the words typed on its cards show only in this
 * browser until they're copied into films.ts (draft until the owner says).
 */
import type * as THREE from 'three';
import { FLIGHTS } from './airfield';
import { WHEEL } from './wheel';
import { keyDir } from './freecam';
import { filmLength, filmProblems, FILM_FPS, shotAt, type Card, type Ease, type Film, type Follow, type Shot } from './film';
import { FILMS } from './films';
import { addCard, addShot, cleanText, copyFilm, dupShot, filmSource, FILMS_KEY, freeId, keepFilm, keyFrom, moveShot, newFilm, packFilms, putKey, refollow, removeCard, removeKey, removeShot, setCard, setDur, setShot, subjectFor, subjectName, type CamNow } from './filmedit';
import { createDirector, keptFilms, type Director, type DirectorDeps } from './director';

export interface DirectorUIDeps extends DirectorDeps {
  camera: THREE.PerspectiveCamera;
  /** The City view's orbit target (what the camera looks at) */
  target: THREE.Vector3;
  /** The director the frame asks for the camera and the clock (null: none) */
  use(d: Director | null): void;
}

/** A frame (seconds) */
const FRAME = 1 / FILM_FPS;
/** Steps back kept */
const UNDO = 80;
/** Just inside a shot's end (its end itself is the next shot's start) */
const INSIDE = 0.0005;

const CSS = `
.mk.dir { top: 12px; left: 12px; right: auto; bottom: 12px; z-index: 40; width: min(400px, calc(100% - 24px)); font-size: 13px; }
.dir .mk-bar { padding: 12px 12px 6px 16px; gap: 8px; }
.dir .mk-title { font-size: 22px; }
.dir .mk-btn { min-height: 34px; padding: 7px 10px 10px; font-size: 12px; }
.dir .mk-btn.is-on { --fill: var(--m-coin); --base: var(--m-coin-low); color: #0c0d10; }
.dir-transport { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 0 12px 8px 16px; }
.dir-time { margin-right: auto; font: 700 13px/1 var(--font-mono); color: var(--m-coin); white-space: nowrap; }
.dir-tl { position: relative; height: 46px; margin: 0 12px 8px 16px; background: #000; touch-action: none; cursor: ew-resize; clip-path: var(--notch-2); }
.dir-seg { position: absolute; top: 3px; bottom: 3px; overflow: hidden; padding: 3px 5px; background: var(--m-bezel); border-left: 2px solid var(--m-edge); color: var(--m-dim); font: 700 10px/1.1 var(--font-mono); text-transform: uppercase; white-space: nowrap; text-overflow: ellipsis; pointer-events: none; }
.dir-seg.is-cur { background: #262931; color: var(--m-text); }
.dir-seg.is-bad { box-shadow: inset 0 -3px var(--m-hot); }
.dir-seg i { position: absolute; bottom: 2px; width: 2px; height: 9px; margin-left: -1px; background: var(--m-coin); }
.dir-seg u { position: absolute; top: 16px; height: 3px; background: var(--m-go); text-decoration: none; }
.dir-head { position: absolute; top: 0; bottom: 0; width: 2px; margin-left: -1px; background: var(--m-hot); pointer-events: none; }
.dir-tabs { display: flex; gap: 4px; padding: 0 12px 0 16px; }
.dir-tabs button { flex: 1; min-height: 30px; border: 0; background: var(--m-bezel); color: var(--m-dim); font: 700 11px/1 var(--font-mono); letter-spacing: 0.1em; text-transform: uppercase; cursor: pointer; clip-path: var(--notch-2); }
.dir-tabs button[aria-selected="true"] { background: var(--m-edge); color: var(--m-text); }
.dir .mk-body { padding: 10px 12px 12px 16px; }
.dir.is-folded .mk-body, .dir.is-folded .dir-tabs { display: none; }
.dir-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 10px; }
.dir-grid .is-wide { grid-column: 1 / -1; }
.dir label { display: grid; gap: 4px; color: var(--m-dim); font: 700 10.5px/1 var(--font-mono); letter-spacing: 0.1em; text-transform: uppercase; }
.dir label.is-check { display: flex; align-items: center; gap: 8px; }
.dir input:not([type="checkbox"]):not([type="range"]), .dir select, .dir textarea { width: 100%; min-width: 0; min-height: 32px; padding: 5px 7px; border: 2px solid var(--m-edge); background: #000; color: var(--m-text); font: 13px/1.2 var(--font-mono); letter-spacing: 0; text-transform: none; }
.dir input:focus-visible, .dir select:focus-visible, .dir textarea:focus-visible { outline: 2px solid var(--m-coin); outline-offset: 0; }
.dir input[type="range"] { width: 100%; accent-color: var(--m-coin); }
.dir-row { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
.dir-list { display: grid; gap: 4px; margin: 10px 0 0; padding: 0; list-style: none; }
.dir-list li { display: flex; align-items: center; gap: 6px; padding: 4px 4px 4px 8px; background: var(--m-bezel); font: 12px/1 var(--font-mono); }
.dir-list li span { margin-right: auto; }
.dir-list li.is-here { box-shadow: inset 3px 0 var(--m-coin); }
.dir-list .mk-btn { min-height: 28px; padding: 5px 8px 8px; }
.dir-card { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 8px; margin: 0 0 8px; padding: 8px; border: 2px solid var(--m-edge); }
.dir-card .is-wide { grid-column: 1 / -1; }
.dir .dir-code { min-height: 160px; font-size: 11px !important; white-space: pre; }
.dir-bad { margin: 10px 0 0; padding-left: 18px; color: var(--m-hot); font: 12px/1.35 var(--font-mono); }
.dir .mk-hint { font-size: 12px; }
@media (max-width: 899px) {
  .mk.dir { top: auto; left: 0; right: 0; bottom: 0; width: auto; max-height: 56%; }
}
@media (max-height: 500px) and (min-width: 641px) {
  .mk.dir { top: 8px; bottom: 8px; left: 8px; right: auto; width: min(380px, 46%); max-height: none; }
}
`;

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
const n2 = (v: number) => (Math.round(v * 100) / 100).toString();
const fmt = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;
const X = '<svg class="mk-xi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><use href="#mk-x" /></svg>';

type Tab = 'shot' | 'keys' | 'cards' | 'film';

export function createDirectorUI(d: DirectorUIDeps) {
  let kept = keptFilms();
  /** The film being made: the last one worked on, else a copy of the first made one (kept once it's edited) */
  let film: Film = kept[0] ?? copyOf(FILMS[0]);
  const undo: Film[] = [];
  let tab: Tab = 'shot';
  let playing = false;
  /** Whether the free camera had the view before it played */
  let wasFree = true;
  let shownShot = -1;
  let shownFilm: Film | null = null;
  let codeShown = false;

  function copyOf(f: Film) {
    const taken = [...FILMS, ...kept].map((x) => x.id);
    return copyFilm(f, freeId(`${f.id}-cut`, taken), `${f.name} cut`);
  }

  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.append(style);

  const dir = createDirector(d, film, { edit: { onEnd: () => pause() } });
  dir.free = true;
  dir.seek(0);
  d.use(dir);

  // ----- The panel -----
  const el = document.createElement('section');
  el.className = 'mk dir';
  el.setAttribute('aria-label', "Director's mode");
  el.innerHTML = `
    <header class="mk-bar">
      <div class="mk-heading"><p class="mk-kind">Director</p><h2 class="mk-title" data-d="title"></h2></div>
      <button type="button" class="mk-btn" data-a="undo" title="Undo (Ctrl+Z)">Undo</button>
      <button type="button" class="mk-btn" data-a="fold" aria-expanded="true" title="Fold the panel">Fold</button>
      <button type="button" class="mk-x" data-a="close" aria-label="Close director's mode">${X}</button>
    </header>
    <div class="dir-transport">
      <span class="dir-time" data-d="time"></span>
      <button type="button" class="mk-btn" data-a="prev" title="Previous cut ([)" aria-label="Previous cut">◀◀</button>
      <button type="button" class="mk-btn is-main" data-a="play" title="Play (P)">Play</button>
      <button type="button" class="mk-btn" data-a="next" title="Next cut (])" aria-label="Next cut">▶▶</button>
      <button type="button" class="mk-btn" data-a="cam" title="Free cam or the shot's (F)"></button>
      <button type="button" class="mk-btn is-main" data-a="key" title="Key here (K)">Key here</button>
    </div>
    <div class="dir-tl" data-d="tl" role="slider" tabindex="0" aria-label="Playhead" aria-valuemin="0"></div>
    <div class="dir-tabs" role="tablist">
      <button type="button" role="tab" data-tab="shot">Shot</button>
      <button type="button" role="tab" data-tab="keys">Keys</button>
      <button type="button" role="tab" data-tab="cards">Cards</button>
      <button type="button" role="tab" data-tab="film">Film</button>
    </div>
    <div class="mk-body" data-d="body"></div>`;
  d.host.append(el);
  const q = <T extends HTMLElement>(k: string) => el.querySelector<T>(`[data-d="${k}"]`)!;
  const titleEl = q('title');
  const timeEl = q('time');
  const tl = q('tl');
  const body = q('body');
  const playBtn = el.querySelector<HTMLButtonElement>('[data-a="play"]')!;
  const camBtn = el.querySelector<HTMLButtonElement>('[data-a="cam"]')!;
  const head = document.createElement('b');
  head.className = 'dir-head';
  // (folded to start with on a phone, where it'd hide the picture)
  if (innerWidth < 640) fold(true);

  // ----- Where things are -----
  const now = () => dir.time;
  const cur = () => shotAt(film, now());
  const cam = (): CamNow => ({ pos: [d.camera.position.x, d.camera.position.y, d.camera.position.z], target: [d.target.x, d.target.y, d.target.z], fov: d.camera.fov });

  // ----- Edits -----
  function save() {
    kept = keepFilm(kept, film);
    try {
      localStorage.setItem(FILMS_KEY, JSON.stringify(packFilms(kept)));
    } catch {
      /* (a full store: kept for this visit only) */
    }
  }
  function commit(f: Film) {
    if (f === film) return;
    undo.push(film);
    if (undo.length > UNDO) undo.shift();
    film = f;
    dir.setFilm(f);
    save();
    render();
  }
  function open(f: Film) {
    pause();
    undo.length = 0;
    film = f;
    dir.setFilm(f);
    dir.seek(0);
    codeShown = false;
    render();
  }
  function stepBack() {
    const f = undo.pop();
    if (!f) return;
    film = f;
    dir.setFilm(f);
    save();
    render();
  }

  // ----- The playhead -----
  function seek(t: number) {
    if (playing) pause();
    dir.seek(Math.max(0, Math.min(filmLength(film), t)));
    tick();
  }
  function play() {
    if (playing) return pause();
    wasFree = dir.free;
    dir.free = false;
    const t = now() >= filmLength(film) - FRAME ? 0 : now();
    dir.play(t);
    playing = true;
    tick();
  }
  function pause() {
    if (!playing) return;
    playing = false;
    dir.seek(now());
    dir.free = wasFree;
    tick();
  }
  const cuts = () => {
    const c = [0];
    for (const s of film.shots) c.push(c[c.length - 1] + s.dur);
    return c;
  };
  const prevCut = () => seek([...cuts()].reverse().find((c) => c < now() - 0.01) ?? 0);
  const nextCut = () => seek(cuts().find((c) => c > now() + 0.01) ?? filmLength(film));
  function toggleCam() {
    if (playing) return;
    dir.free = !dir.free;
    tick();
  }
  /** The free camera put where the film's is at `t` */
  function camTo(t: number) {
    const c = dir.camAt(t);
    d.camera.position.set(...c.pos);
    d.target.set(...c.target);
    d.camera.fov = c.fov;
    d.camera.updateProjectionMatrix();
    d.camera.lookAt(d.target);
  }
  function keyHere() {
    const { index, shot, local } = cur();
    commit(putKey(film, index, keyFrom(film, shot, local, cam(), dir.poseAt(now()))));
  }

  /** A shot given something to follow (or another way to), its keys kept where they were at the playhead */
  function follow(i: number, f: Follow | undefined) {
    const t = now();
    const was = dir.poseAt(t);
    dir.setFilm(setShot(film, i, { follow: f }));
    const then = dir.poseAt(t);
    dir.setFilm(film);
    commit(refollow(film, i, f, was, then));
  }

  // ----- Drawing it -----
  function drawTimeline() {
    const len = filmLength(film) || 1;
    const bad = new Set(filmProblems(film).map((p) => p.split(':')[0].split('/')[1]));
    let start = 0;
    let html = '';
    film.shots.forEach((s, i) => {
      const keys = s.keys.map((k) => `<i style="left:${(k.at / s.dur) * 100}%"></i>`).join('');
      const cards = (s.cards ?? []).map((c) => `<u style="left:${(c.from / s.dur) * 100}%;width:${((c.to - c.from) / s.dur) * 100}%"></u>`).join('');
      html += `<span class="dir-seg${bad.has(s.id) ? ' is-bad' : ''}" data-seg="${i}" style="left:${(start / len) * 100}%;width:${(s.dur / len) * 100}%">${esc(s.name)}${keys}${cards}</span>`;
      start += s.dur;
    });
    tl.innerHTML = html;
    tl.append(head);
    tl.setAttribute('aria-valuemax', String(len));
  }

  function tick() {
    const len = filmLength(film);
    const t = now();
    timeEl.textContent = `${fmt(t)} / ${fmt(len)}`;
    head.style.left = `${len ? (t / len) * 100 : 0}%`;
    tl.setAttribute('aria-valuenow', n2(t));
    playBtn.textContent = playing ? 'Pause' : 'Play';
    camBtn.textContent = dir.free ? 'Free cam' : 'Shot cam';
    camBtn.classList.toggle('is-on', !dir.free);
    camBtn.disabled = playing;
    const i = cur().index;
    for (const s of tl.querySelectorAll('.dir-seg')) s.classList.toggle('is-cur', Number((s as HTMLElement).dataset.seg) === i);
    // (the panel follows the shot the playhead's in, but not out from under someone typing)
    if (i !== shownShot && !(el.contains(document.activeElement) && typing(document.activeElement))) return renderBody();
    for (const li of body.querySelectorAll<HTMLElement>('[data-at]')) li.classList.toggle('is-here', Math.abs(Number(li.dataset.at) - cur().local) < 0.03);
  }

  function render() {
    titleEl.textContent = film.name;
    drawTimeline();
    shownFilm = film;
    renderBody();
  }

  const num = (f: string, v: number | undefined, step: number, min: number, max: number, label: string, ph = '') => `<label>${label}<input type="number" inputmode="decimal" data-f="${f}" step="${step}" min="${min}" max="${max}" value="${v ?? ''}" placeholder="${ph}"></label>`;
  const sel = (f: string, v: string, opts: [string, string][], label: string, cls = '') => `<label class="${cls}">${label}<select data-f="${f}">${opts.map(([k, t]) => `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
  const btn = (a: string, t: string, extra = '', main = false) => `<button type="button" class="mk-btn${main ? ' is-main' : ''}" data-a="${a}" ${extra}>${t}</button>`;

  function renderBody() {
    for (const b of el.querySelectorAll<HTMLElement>('[data-tab]')) b.setAttribute('aria-selected', String(b.dataset.tab === tab));
    const { index, shot } = cur();
    shownShot = index;
    let html = '';
    if (tab === 'shot') html = shotTab(shot, index);
    else if (tab === 'keys') html = keysTab(shot);
    else if (tab === 'cards') html = cardsTab(shot);
    else html = filmTab();
    body.innerHTML = html;
    if (tab === 'film' && codeShown) {
      const code = body.querySelector<HTMLTextAreaElement>('[data-d="code"]')!;
      code.hidden = false;
      code.value = filmSource(film);
    }
    tick();
  }

  function shotTab(s: Shot, i: number) {
    const fol = subjectName(s.follow?.subject);
    const follows: [string, string][] = [['', 'Nothing'], ['car', 'A car'], ['deck', 'A car on the highway'], ['boat', 'A boat'], ['mono', 'The monorail'], ...FLIGHTS.map((f): [string, string] => [`flight:${f.id}`, `Aircraft ${f.id}`]), ...Array.from({ length: WHEEL.capsules }, (_, c): [string, string] => [`wheel${c}`, `Wheel capsule ${c + 1}`])];
    const eases: [Ease, string][] = [['linear', 'Steady'], ['in', 'Speed up'], ['out', 'Slow down'], ['inOut', 'Both']];
    const spot = s.follow && (s.follow.subject.kind === 'car' || s.follow.subject.kind === 'boat');
    return `
      <div class="dir-grid">
        <label class="is-wide">Name<input data-f="name" maxlength="40" value="${esc(s.name)}"></label>
        ${num('dur', s.dur, 0.1, 0.2, 60, 'Length (s)')}
        ${sel('ease', s.ease ?? 'linear', eases, 'Pace')}
        ${num('fadeIn', s.fadeIn, 0.1, 0, s.dur, 'Fade in')}
        ${num('fadeOut', s.fadeOut, 0.1, 0, s.dur, 'Fade out')}
        ${num('shake', s.shake, 0.05, 0, 2, 'Shake (m)', '0')}
        ${num('speed', s.speed, 0.05, 0.05, 2, 'Speed', '1')}
        ${sel('follow', fol, follows, 'Follow', 'is-wide')}
        ${s.follow ? sel('how', s.follow.how, [['ride', 'Ride with it'], ['aim', 'Aim at it']], 'Camera') : ''}
        ${film.clock !== undefined || s.clock !== undefined ? num('clock', s.clock, 1, 0, 1e11, 'Clock at cut', 'runs on') : ''}
      </div>
      ${spot ? `<div class="dir-row">${btn('spot', 'Spot here')}</div><p class="mk-hint">Follows the one nearest where the camera looks.</p>` : ''}
      <div class="dir-row">
        ${btn('add', 'New shot', '', true)}${btn('dup', 'Copy')}${btn('left', '◀', 'aria-label="Move earlier"' + (i === 0 ? ' disabled' : ''))}${btn('right', '▶', 'aria-label="Move later"' + (i === film.shots.length - 1 ? ' disabled' : ''))}${btn('cut', 'Delete', film.shots.length <= 1 ? 'disabled' : '')}
      </div>
      <p class="mk-hint">New shot starts where the camera is.</p>`;
  }

  function keysTab(s: Shot) {
    const keys = s.keys
      .map(
        (k, j) => `<li data-at="${k.at}"><span>${n2(k.at)} s${k.fov ? ` · lens ${n2(k.fov)}` : ''}</span>${btn('go', 'Go', `data-k="${j}"`)}${btn('set', 'Set', `data-k="${j}"`)}${btn('unkey', '✕', `data-k="${j}" aria-label="Delete key"${s.keys.length <= 1 ? ' disabled' : ''}`)}</li>`
      )
      .join('');
    return `
      <div class="dir-row" style="margin-top:0">${btn('key', 'Key here', '', true)}${btn('start', 'Start')}${btn('end', 'End')}</div>
      <label style="margin-top:12px">Lens ${n2(d.camera.fov)}°<input type="range" data-a="lens" min="15" max="90" step="1" value="${Math.round(d.camera.fov)}"></label>
      <ol class="dir-list">${keys}</ol>
      <p class="mk-hint">Fly the free cam (drag, WASD), then Key here. Set: the key from the camera now.</p>`;
  }

  function cardsTab(s: Shot) {
    const kinds: [Card['kind'], string][] = [['logo', 'Logo'], ['title', 'Title'], ['line', 'Line']];
    const cards = (s.cards ?? [])
      .map(
        (c, j) => `<fieldset class="dir-card" data-c="${j}">
          ${sel('ckind', c.kind, kinds, 'Kind')}${sel('cplace', c.place ?? 'centre', [['centre', 'Middle'], ['low', 'Low']], 'Place')}
          <label class="is-wide">Words<input data-f="ctext" maxlength="40" value="${esc(c.text ?? '')}"></label>
          <label class="is-wide">Under<input data-f="csub" maxlength="40" value="${esc(c.sub ?? '')}"></label>
          ${num('cfrom', c.from, 0.1, 0, s.dur, 'From')}${num('cto', c.to, 0.1, 0, s.dur, 'To')}
          <div class="is-wide">${btn('uncard', 'Delete card', `data-c="${j}"`)}</div>
        </fieldset>`
      )
      .join('');
    return `${cards}<div class="dir-row" style="margin-top:0">${btn('card', 'Card here', '', true)}</div>
      <p class="mk-hint">Draft words: shown only in this browser until copied into films.ts. Made-up names only.</p>`;
  }

  function filmTab() {
    const opts = [`<optgroup label="Mine">${kept.map((f) => `<option value="k:${esc(f.id)}"${f.id === film.id ? ' selected' : ''}>${esc(f.name)}</option>`).join('')}${kept.some((f) => f.id === film.id) ? '' : `<option value="" selected>${esc(film.name)} (not kept yet)</option>`}</optgroup>`, `<optgroup label="Copy of">${FILMS.map((f) => `<option value="f:${esc(f.id)}">${esc(f.name)}</option>`).join('')}</optgroup>`].join('');
    const problems = filmProblems(film);
    return `
      <div class="dir-grid">
        <label class="is-wide">Film<select data-a="open">${opts}</select></label>
        <label class="is-wide">Name<input data-ff="name" maxlength="40" value="${esc(film.name)}"></label>
        ${num('fov', film.fov, 1, 15, 90, 'Lens')}
        <label>Id<input value="${esc(film.id)}" readonly></label>
        <label class="is-check"><input type="checkbox" data-ff="night"${film.night ? ' checked' : ''}>Night</label>
        <label class="is-check"><input type="checkbox" data-ff="bars"${film.bars ? ' checked' : ''}>Wide bars</label>
        <label class="is-check is-wide"><input type="checkbox" data-ff="clock"${film.clock !== undefined ? ' checked' : ''}>Fixed clock</label>
      </div>
      <div class="dir-row">${btn('new', 'New film')}${btn('drop', 'Delete', kept.some((f) => f.id === film.id) ? '' : 'disabled')}</div>
      <div class="dir-row">${btn('code', 'Copy code', '', true)}${btn('file', 'Save file')}</div>
      <textarea class="dir-code" data-d="code" readonly hidden aria-label="The film as code"></textarea>
      ${problems.length ? `<ul class="dir-bad">${problems.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
      <p class="mk-hint">Kept in this browser as you go. Fixed clock: aircraft and monorail the same every take. Record: npm run film -- ${esc(film.id)}.json</p>`;
  }

  // ----- Input -----
  function fold(v = !el.classList.contains('is-folded')) {
    el.classList.toggle('is-folded', v);
    el.querySelector('[data-a="fold"]')?.setAttribute('aria-expanded', String(!v));
    const b = el.querySelector<HTMLElement>('[data-a="fold"]');
    if (b) b.textContent = v ? 'Open' : 'Fold';
  }

  el.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-a], [data-tab]');
    if (!b || (b as HTMLButtonElement).disabled) return;
    if (b.dataset.tab) {
      tab = b.dataset.tab as Tab;
      renderBody();
      return;
    }
    const { index, shot, start, local } = cur();
    const k = Number(b.dataset.k);
    const c = Number(b.closest<HTMLElement>('[data-c]')?.dataset.c);
    switch (b.dataset.a) {
      case 'close':
        return close();
      case 'undo':
        return stepBack();
      case 'fold':
        return fold();
      case 'play':
        return play();
      case 'prev':
        return prevCut();
      case 'next':
        return nextCut();
      case 'cam':
        return toggleCam();
      case 'key':
        return keyHere();
      case 'start':
        return seek(start);
      case 'end':
        return seek(start + shot.dur - INSIDE);
      case 'go':
        seek(start + Math.min(shot.keys[k].at, shot.dur - INSIDE));
        if (dir.free) camTo(now());
        return;
      case 'set':
        return commit(putKey(film, index, keyFrom(film, shot, shot.keys[k].at, cam(), dir.poseAt(start + Math.min(shot.keys[k].at, shot.dur - INSIDE)))));
      case 'unkey':
        return commit(removeKey(film, index, k));
      case 'add': {
        const f = addShot(film, index, cam());
        commit(f);
        return seek(cuts()[index + 1] + 0.001);
      }
      case 'dup':
        return commit(dupShot(film, index));
      case 'left':
        commit(moveShot(film, index, -1));
        return seek(cuts()[index - 1] + local);
      case 'right':
        commit(moveShot(film, index, 1));
        return seek(cuts()[index + 1] + local);
      case 'cut':
        commit(removeShot(film, index));
        return seek(Math.min(start, filmLength(film) - INSIDE));
      case 'spot':
        if (shot.follow && (shot.follow.subject.kind === 'car' || shot.follow.subject.kind === 'boat')) follow(index, { ...shot.follow, subject: subjectFor(subjectName(shot.follow.subject), [d.target.x, d.target.z])! });
        return;
      case 'card':
        return commit(addCard(film, index, local));
      case 'uncard':
        return commit(removeCard(film, index, c));
      case 'new': {
        const taken = [...FILMS, ...kept].map((f) => f.id);
        const f = newFilm(freeId('film', taken), cam());
        open(f);
        save();
        return renderBody();
      }
      case 'drop':
        if (!confirm(`Delete "${film.name}" from this browser?`)) return;
        kept = kept.filter((f) => f.id !== film.id);
        try {
          localStorage.setItem(FILMS_KEY, JSON.stringify(packFilms(kept)));
        } catch {
          /* (kept for this visit only) */
        }
        return open(kept[0] ?? copyOf(FILMS[0]));
      case 'code': {
        codeShown = true;
        renderBody();
        const code = body.querySelector<HTMLTextAreaElement>('[data-d="code"]')!;
        code.select();
        void navigator.clipboard?.writeText(code.value).then(
          () => (b.textContent = 'Copied'),
          () => undefined
        );
        return;
      }
      case 'file': {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([JSON.stringify(film, null, 2)], { type: 'application/json' }));
        a.download = `${film.id}.json`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        return;
      }
    }
  });

  el.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.dataset.a === 'lens') {
      d.camera.fov = Number(t.value);
      d.camera.updateProjectionMatrix();
      const l = t.closest('label');
      if (l?.firstChild) l.firstChild.textContent = `Lens ${t.value}° `;
    }
  });

  el.addEventListener('change', (e) => {
    const t = e.target as HTMLInputElement & HTMLSelectElement;
    const { index, shot } = cur();
    const v = t.value;
    const n = Number(v);
    const has = v.trim() !== '' && Number.isFinite(n);
    if (t.dataset.a === 'open') {
      const id = v.slice(2);
      const f = v.startsWith('k:') ? kept.find((x) => x.id === id) : FILMS.find((x) => x.id === id);
      if (f) open(v.startsWith('k:') ? f : copyOf(f));
      return;
    }
    if (t.dataset.ff) {
      const f = t.dataset.ff;
      if (f === 'name') return commit({ ...film, name: cleanText(v) || film.name });
      if (f === 'night') return commit({ ...film, night: t.checked });
      if (f === 'bars') return commit({ ...film, bars: t.checked });
      if (f === 'clock') {
        if (t.checked) return commit({ ...film, clock: Math.round(Date.now() / 1000) });
        const { clock: _, ...rest } = film;
        return commit({ ...rest, shots: film.shots.map(({ clock: __, ...s }) => s) });
      }
      return;
    }
    const f = t.dataset.f;
    if (!f) return;
    const c = Number(t.closest<HTMLElement>('[data-c]')?.dataset.c);
    switch (f) {
      case 'fov':
        return has && commit({ ...film, fov: Math.min(90, Math.max(15, n)) });
      case 'name':
        return commit(setShot(film, index, { name: cleanText(v) || shot.name }));
      case 'dur':
        return has && commit(setDur(film, index, n));
      case 'ease':
        return commit(setShot(film, index, { ease: v === 'linear' ? undefined : (v as Ease) }));
      case 'fadeIn':
      case 'fadeOut':
        return commit(setShot(film, index, { [f]: has && n > 0 ? Math.min(n, shot.dur) : undefined }));
      case 'shake':
        return commit(setShot(film, index, { shake: has && n > 0 ? Math.min(2, n) : undefined }));
      case 'speed':
        return commit(setShot(film, index, { speed: has && n !== 1 ? Math.min(2, Math.max(0.05, n)) : undefined }));
      case 'clock': {
        const g = setShot(film, index, { clock: has ? Math.max(0, Math.round(n)) : undefined });
        return commit(has && film.clock === undefined ? { ...g, clock: Math.round(n) } : g);
      }
      case 'follow': {
        const near: [number, number] = shot.follow?.subject.kind === 'car' || shot.follow?.subject.kind === 'boat' ? shot.follow.subject.near : [d.target.x, d.target.z];
        const subject = subjectFor(v, near);
        return follow(index, subject ? { subject, how: shot.follow?.how ?? 'ride' } : undefined);
      }
      case 'how':
        return shot.follow && follow(index, { ...shot.follow, how: v === 'aim' ? 'aim' : 'ride' });
      case 'ckind':
        return commit(setCard(film, index, c, { kind: v as Card['kind'] }));
      case 'cplace':
        return commit(setCard(film, index, c, { place: v === 'low' ? 'low' : undefined }));
      case 'ctext':
        return commit(setCard(film, index, c, { text: v }));
      case 'csub':
        return commit(setCard(film, index, c, { sub: v }));
      case 'cfrom':
      case 'cto':
        return has && commit(setCard(film, index, c, { [f === 'cfrom' ? 'from' : 'to']: Math.min(shot.dur, Math.max(0, n)) }));
    }
  });

  // The timeline: a press or a drag puts the playhead there; the arrow keys step a frame
  const atX = (x: number) => {
    const r = tl.getBoundingClientRect();
    return ((x - r.left) / r.width) * filmLength(film);
  };
  tl.addEventListener('pointerdown', (e) => {
    tl.setPointerCapture(e.pointerId);
    seek(atX(e.clientX));
  });
  tl.addEventListener('pointermove', (e) => {
    if (tl.hasPointerCapture(e.pointerId)) seek(atX(e.clientX));
  });
  tl.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      e.stopPropagation();
      seek(now() + (e.key === 'ArrowLeft' ? -FRAME : FRAME) * (e.shiftKey ? FILM_FPS : 1));
    }
  });

  // The keys (first: the city's own would open its menus, hidden behind the editor)
  const onKey = (e: KeyboardEvent) => {
    if (typing(e.target)) return;
    if (e.ctrlKey || e.metaKey) {
      if (e.code === 'KeyZ' && !e.shiftKey) {
        e.preventDefault();
        stepBack();
      }
      return;
    }
    if (e.altKey) return;
    const act: Record<string, () => void> = {
      KeyK: keyHere,
      KeyP: play,
      KeyF: toggleCam,
      Comma: () => seek(now() - FRAME),
      Period: () => seek(now() + FRAME),
      BracketLeft: prevCut,
      BracketRight: nextCut,
      Escape: pause,
    };
    const a = act[e.code];
    if (a) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat || e.code === 'Comma' || e.code === 'Period') a();
      return;
    }
    // (flying's keys go through; the rest of the city's are held back)
    if (!keyDir(e.code) && /^(Key|Digit)/.test(e.code) && !el.contains(e.target as Node)) e.stopImmediatePropagation();
  };
  addEventListener('keydown', onKey, true);

  let raf = 0;
  const loop = () => {
    raf = requestAnimationFrame(loop);
    if (playing || shownFilm !== film) tick();
  };
  raf = requestAnimationFrame(loop);

  function close() {
    cancelAnimationFrame(raf);
    removeEventListener('keydown', onKey, true);
    dir.stop();
    d.use(null);
    el.remove();
    style.remove();
  }

  render();
  return { close };
}
