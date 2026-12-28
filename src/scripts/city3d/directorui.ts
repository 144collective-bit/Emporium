/*
 * Director's mode (docs/film-plan.md Phases 3 and 3b, docs/guide/film.md):
 * `?director` in the address goes straight into the City view with an editor
 * over it, to make films in the city itself rather than by writing their
 * numbers. Its own chunk, loaded only when asked for; the edits are
 * filmedit.ts's rules, the playing director.ts's (in its edit mode).
 *
 * The free camera frames a shot (the city held at the playhead's moment: its
 * traffic still, its aircraft where the film has them), with the film
 * camera's own tools on the Camera tab: the lens, a tilt, a slow or fast fly,
 * its aim locked on a point (picked on the picture), a jump to any place, and
 * frame guides. Key here puts down where it stands, in what the shot follows'
 * own frame where it follows something. The camera's path is drawn in the
 * city (the shot the playhead's in lit, the selected key's view as a little
 * frustum), and where it goes under the ground, past the wall or into a
 * building is marked red on the timeline. The timeline scrubs; its keys drag
 * to retime them and a shot's end drags to make it longer or shorter; Play
 * plays from the playhead; Shot cam shows the film's own camera there. Every
 * edit is kept in this browser at once (filmedit.ts `FILMS_KEY`, in the
 * save's backup) and can be undone and redone; Copy code gives it as code for
 * films.ts, Save file as a file for the recorder (`npm run film -- <file>`).
 * A hidden tool for the owner: no button leads here, and the words typed on
 * its cards show only in this browser until they're copied into films.ts
 * (draft until the owner says).
 */
import * as THREE from 'three';
import { FLIGHTS } from './airfield';
import { WHEEL } from './wheel';
import { FX } from './kit';
import { keyDir } from './freecam';
import { PLACES, placeName } from './places';
import { ACTS, isPaired, actionAtFilm, raceAtFilm, raceClock, AT_THINGS, canRide, fightAtFilm, FILM_MOMENTS, type FilmMoment, type PairMoment, filmLength, filmProblems, FILM_FPS, isActor, PAINTED, WHO, WHO_NAMES, WITH_SIDES, whoOf, type Who, type WithSide, propAt, PROP_MODELS, shotAt, WIDE, type Act, type Ride, type CamKey, type Card, type Ease, type Film, type Follow, type Prop, type PropKind, type PropModel, type Shot, type SkyTime, type V3 } from './film';
import { CARS } from './carspec';
import { BIKES } from './mybike';
import { KART_SPECS } from './mykart';
import { FLY } from './myplane';
import { cleanLook, DEFAULT_LOOK, type CharacterId, type Look } from '../net/profile-data';
import { CHARACTER_LOOKS } from '../net/swatches';
import { EMOTES } from '../net/chat';
import { CAR_PAINTS, PLAYER_KARTS, type KartId, type PaintId } from './vehicleids';
import { FILMS } from './films';
import {
  addCard,
  ACTOR_SPEEDS,
  PLANE_SPEEDS,
  rideKey,
  momentKey,
  MOMENT_NAMES,
  lookAtKey,
  lineUp,
  pairKey,
  pairShot,
  pairWith,
  seenIn,
  relayWith,
  setWho,
  walkWith,
  addProp,
  setLook,
  addShot,
  applyMove,
  holdPropKey,
  MOVES,
  MOVE_NAMES,
  PROP_SPEEDS,
  propWarnings,
  putPropKey,
  removeProp,
  removePropKey,
  retimeProp,
  routeTo,
  setProp,
  setPropKey,
  type Move,
  type PropWarning,
  cleanText,
  copyFilm,
  dupShot,
  filmSource,
  FILMS_KEY,
  freeId,
  holdKey,
  keepFilm,
  keyFrom,
  moveKey,
  moveShot,
  newFilm,
  packFilms,
  pathWarnings,
  putKey,
  refollow,
  removeCard,
  removeKey,
  removeShot,
  setCard,
  setDur,
  setKey,
  setShot,
  subjectFor,
  subjectName,
  WARN_STEP,
  type CamNow,
  type PathWarning,
  FRAMES,
  framing,
  addFight,
  dropFight,
  reseedFight,
  ringShot,
  setFight,
  addRange,
  dropRange,
  rangeShot,
  setRange,
  addRace,
  dropRace,
  raceAt,
  raceShot,
  setRace,
} from './filmedit';
import type { Course2Id } from './kartcircuit2';
import { FIGHT_STYLES, fightMoments, fightRun, foeName, FOES, RING_FRAMES, STYLE_NAMES } from './filmfight';
import type { BotLevel } from './catalog';
import type { StyleId } from './fight-moves';
import { RANGE_FRAMES, RANGE_GUNS, rangeMoments, rangeRun } from './filmrange';
import { RACE_COURSES, RACE_FRAMES, raceMoments, raceRun } from './filmrace';
import { WEAPONS, type WeaponId } from './combat-sim';
import { EXPORT_SIZES, exportName, type ExportSize } from './filmframe';
import { SOLID_GRID } from './solids';
import { createDirector, keptFilms, type Director, type DirectorDeps } from './director';

export interface DirectorUIDeps extends DirectorDeps {
  camera: THREE.PerspectiveCamera;
  /** The City view's orbit target (what the camera looks at) */
  target: THREE.Vector3;
  canvas: HTMLCanvasElement;
  /** The ground's height under a point (freecam.ts), and whether a point is inside a building's box (freecollide.ts) */
  ground(x: number, z: number): number;
  solid(p: V3): boolean;
  /** The director the frame asks for the camera and the clock (null: none) */
  use(d: Director | null): void;
  /** The picture drawn at its own size (an export: Phase 3d), or the page's again (null) */
  frameSize(size: { w: number; h: number } | null): void;
}

/** A frame (seconds) */
const FRAME = 1 / FILM_FPS;
/** Steps back (and forward again) kept */
const UNDO = 80;
/** Just inside a shot's end (its end itself is the next shot's start) */
const INSIDE = 0.0005;
/** The free camera's flying speeds (keys 1 to 4) */
const SPEEDS = [0.25, 0.5, 1, 2];
/** The frame guides */
const GUIDES = ['off', 'thirds', '16:9', '9:16', '1:1'] as const;
type Guide = (typeof GUIDES)[number];
/** How far a picked aim looks along the picture's ray (metres) */
const PICK_FAR = 900;
const WHY: Record<PathWarning['why'], string> = { ground: 'under the ground', wall: 'past the wall', solid: 'inside a building' };
const PWHY: Record<PropWarning['why'], string> = { solid: 'into a building', water: 'into the river', wall: 'past the wall', land: 'on land', twice: 'on screen twice', ride: 'the car moves or he\'s off its door', moment: 'a moment', ring: 'he\'s in the ring then', scene: 'two scenes at once' };
/** Each model's name, by kind */
const MODEL_NAME = (kind: PropKind, m: string) =>
  (kind === 'car' ? CARS[m as keyof typeof CARS]?.name : kind === 'bike' ? BIKES[m as keyof typeof BIKES]?.name : kind === 'plane' ? FLY[m as keyof typeof FLY]?.name : KART_SPECS[m as keyof typeof KART_SPECS]?.name) ?? m;
/** Getting into a car and out (Phase 4b): what each key says, and its button */
const RIDE_NAME: Record<Ride, string> = { in: 'gets in', wheel: 'at the wheel', out: 'gets out' };
/** How high over the ground an aircraft's route is laid where it's clicked (metres) */
const FLY_AT: [number, string][] = [
  [0, 'On the ground'],
  [15, 'Low'],
  [40, 'Up'],
  [90, 'High'],
];
/** Where the player's own look is kept (profile-ui.ts) */
const LOOK_KEY = 'degen-city-look-v1';
/** The looks Degen can wear in a film: as in the art, the player's own, a character's */
const LOOKS: [string, string][] = [['art', 'As in the art'], ['mine', 'My look'], ['slimewhale', 'SlimeWhale'], ['smilex', 'Smilex']];
function lookFor(v: string): Look | null {
  if (v === 'mine') {
    try {
      return cleanLook(JSON.parse(localStorage.getItem(LOOK_KEY) || 'null'));
    } catch {
      return null;
    }
  }
  if (v === 'slimewhale' || v === 'smilex') return cleanLook({ ...DEFAULT_LOOK, ...CHARACTER_LOOKS[v as CharacterId] });
  return null;
}
/** Which of `LOOKS` the film's look is ('kept': one picked before, the player's look since changed) */
function lookName(f: Film) {
  if (!f.look) return 'art';
  const j = JSON.stringify(f.look);
  return LOOKS.find(([v]) => v !== 'art' && JSON.stringify(lookFor(v)) === j)?.[0] ?? 'kept';
}
/** A drone laid on a route flies this far over what's clicked (metres) */
const DRONE_OVER = 3;
/** The sizes a move comes in */
const SIZES: [number, string][] = [
  [0.5, 'Small'],
  [1, 'As is'],
  [1.6, 'Big'],
];
const SKIES: [string, string][] = [
  ['', "The film's"],
  ['dawn', 'Dawn'],
  ['day', 'Day'],
  ['sunset', 'Sunset'],
  ['dusk', 'Dusk'],
  ['night', 'Night'],
];

const CSS = `
.mk.dir { top: 12px; left: 12px; right: auto; bottom: 12px; z-index: 40; width: min(410px, calc(100% - 24px)); font-size: 13px; }
.dir-x-back { position: absolute; inset: 0; z-index: 44; background: #07080b; }
.mk.dir.dir-x { top: 50%; left: 50%; bottom: auto; z-index: 45; width: min(460px, calc(100% - 24px)); max-height: calc(100% - 24px); transform: translate(-50%, -50%); }
.dir-x-pic { display: block; width: 100%; height: auto; aspect-ratio: 16 / 9; background: #000; }
.dir-x-meter { height: 8px; margin-top: 10px; background: #000; }
.dir-x-meter i { display: block; width: 0; height: 100%; background: var(--m-coin); }
.dir-x-n { margin: 8px 0 0; font: 700 12px/1.3 var(--font-mono); color: var(--m-text); }
.dir .mk-bar { padding: 12px 12px 6px 16px; gap: 6px; }
.dir .mk-title { font-size: 21px; }
.dir .mk-btn { min-height: 34px; padding: 7px 10px 10px; font-size: 12px; }
.dir .mk-btn.is-on { --fill: var(--m-coin); --base: var(--m-coin-low); color: #0c0d10; }
.dir-transport { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 0 12px 8px 16px; }
.dir-time { margin-right: auto; font: 700 13px/1 var(--font-mono); color: var(--m-coin); white-space: nowrap; }
.dir-tl { position: relative; height: 52px; margin: 0 12px 8px 16px; background: #000; touch-action: none; cursor: ew-resize; clip-path: var(--notch-2); }
.dir-seg { position: absolute; top: 3px; bottom: 9px; overflow: hidden; padding: 3px 5px; background: var(--m-bezel); border-left: 2px solid var(--m-edge); color: var(--m-dim); font: 700 10px/1.1 var(--font-mono); text-transform: uppercase; white-space: nowrap; text-overflow: ellipsis; pointer-events: none; }
.dir-seg.is-cur { background: #262931; color: var(--m-text); }
.dir-seg.is-bad { box-shadow: inset 0 -3px var(--m-hot); }
.dir-seg u { position: absolute; top: 16px; height: 3px; background: var(--m-go); text-decoration: none; }
.dir-key { position: absolute; bottom: 0; width: 12px; height: 16px; margin-left: -6px; pointer-events: auto; cursor: grab; }
.dir-key::after { content: ""; position: absolute; left: 5px; bottom: 1px; width: 2px; height: 10px; background: var(--m-coin); }
.dir-key.is-stop::after { left: 3px; width: 6px; height: 6px; bottom: 3px; }
.dir-key.is-fixed { cursor: pointer; }
.dir-key.is-sel::after { background: #fff; box-shadow: 0 0 0 2px var(--m-hot); }
.dir-edge { position: absolute; top: 3px; bottom: 9px; width: 10px; margin-left: -5px; pointer-events: auto; cursor: col-resize; z-index: 1; }
.dir-edge:hover { background: #ffffff22; }
.dir-warn { position: absolute; bottom: 2px; height: 4px; min-width: 2px; background: var(--m-hot); pointer-events: none; text-decoration: none; }
.dir-head { position: absolute; top: 0; bottom: 0; width: 2px; margin-left: -1px; background: var(--m-hot); pointer-events: none; z-index: 2; }
.dir-tabs { display: flex; gap: 4px; padding: 0 12px 0 16px; }
.dir-tabs button { flex: 1; min-width: 0; min-height: 30px; padding: 0 2px; border: 0; background: var(--m-bezel); color: var(--m-dim); font: 700 10.5px/1 var(--font-mono); letter-spacing: 0.06em; text-transform: uppercase; cursor: pointer; clip-path: var(--notch-2); }
.dir-tabs button[aria-selected="true"] { background: var(--m-edge); color: var(--m-text); }
@media (max-width: 359px) { .dir-tabs { gap: 3px; padding: 0 8px 0 12px; } .dir-tabs button { letter-spacing: 0; font-size: 10px; } }
.dir .mk-body { padding: 10px 12px 12px 16px; }
.dir.is-folded .mk-body, .dir.is-folded .dir-tabs { display: none; }
.dir-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 10px; }
.dir-grid.is-3 { grid-template-columns: 1fr 1fr 1fr; }
.dir-grid .is-wide { grid-column: 1 / -1; }
.dir label { display: grid; gap: 4px; color: var(--m-dim); font: 700 10.5px/1 var(--font-mono); letter-spacing: 0.1em; text-transform: uppercase; }
.dir label.is-check { display: flex; align-items: center; gap: 8px; }
.dir input:not([type="checkbox"]):not([type="range"]), .dir select, .dir textarea { width: 100%; min-width: 0; min-height: 32px; padding: 5px 7px; border: 2px solid var(--m-edge); background: #000; color: var(--m-text); font: 13px/1.2 var(--font-mono); letter-spacing: 0; text-transform: none; }
.dir input:disabled { opacity: 0.5; }
.dir input:focus-visible, .dir select:focus-visible, .dir textarea:focus-visible, .dir summary:focus-visible { outline: 2px solid var(--m-coin); outline-offset: 0; }
.dir input[type="range"] { width: 100%; accent-color: var(--m-coin); }
.dir-row { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
.dir-row.is-tight { margin-top: 0; }
.dir-h { margin: 14px 0 6px; color: var(--m-coin); font: 700 11px/1 var(--font-mono); letter-spacing: 0.14em; text-transform: uppercase; }
.dir-h:first-child { margin-top: 0; }
.dir-list { display: grid; gap: 4px; margin: 10px 0 0; padding: 0; list-style: none; }
.dir-list li { padding: 4px 4px 4px 8px; background: var(--m-bezel); font: 12px/1 var(--font-mono); }
.dir-krow { display: flex; align-items: center; gap: 6px; }
.dir-krow span { margin-right: auto; line-height: 1.3; }
.dir-act { display: flex; align-items: center; gap: 6px; margin-top: 4px; }
.dir-act select { flex: 1; min-width: 0; }
.dir-list li.is-here { box-shadow: inset 3px 0 var(--m-coin); }
.dir-list li.is-sel { background: #262931; }
.dir-list .mk-btn { min-height: 28px; padding: 5px 7px 8px; }
.dir-list details { margin: 6px 4px 4px 0; }
.dir-list summary { cursor: pointer; color: var(--m-dim); font: 700 10.5px/1.4 var(--font-mono); letter-spacing: 0.1em; text-transform: uppercase; }
.dir-list details .dir-grid { margin-top: 6px; }
.dir-card { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 8px; margin: 0 0 8px; padding: 8px; border: 2px solid var(--m-edge); }
.dir-card .is-wide { grid-column: 1 / -1; }
.dir .dir-code { min-height: 160px; font-size: 11px !important; white-space: pre; }
.dir-bad { margin: 10px 0 0; padding-left: 18px; color: var(--m-hot); font: 12px/1.35 var(--font-mono); }
.dir-bad li + li { margin-top: 4px; }
.dir-bad button { margin-left: 6px; padding: 0 6px; border: 1px solid currentColor; background: none; color: inherit; font: inherit; cursor: pointer; }
.dir .mk-hint { font-size: 12px; }
.dir-seg-btns { display: flex; gap: 4px; }
.dir-seg-btns .mk-btn { flex: 1; min-width: 0; padding-left: 4px; padding-right: 4px; }
.dir-guides { position: absolute; inset: 0; z-index: 35; pointer-events: none; }
.dir-guides i { position: absolute; border: 1px solid #ffffff66; box-shadow: 0 0 0 1px #0006; }
.dir-guides b { position: absolute; background: #ffffff44; }
.dir-picking canvas { cursor: crosshair !important; }
.dir-pkey { position: absolute; top: 0; width: 2px; height: 5px; margin-left: -1px; background: #3ee6ff; pointer-events: none; }
.dir-pick-note { position: absolute; left: 50%; top: 14px; z-index: 41; margin: 0; transform: translateX(-50%); padding: 6px 10px; background: #000c; color: #ffc531; font: 700 12px/1 var(--font-mono, monospace); letter-spacing: 0.1em; text-transform: uppercase; pointer-events: none; }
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

type Tab = 'camera' | 'shot' | 'keys' | 'props' | 'fight' | 'cards' | 'film';
/** What a press on the picture does: aims the camera, lays a prop's route, or puts its key at the playhead there */
type Pick = 'aim' | 'route' | 'put' | 'on';

export function createDirectorUI(d: DirectorUIDeps) {
  let kept = keptFilms();
  /** The film being made: the last one worked on, else a copy of the first made one (kept once it's edited) */
  let film: Film = kept[0] ?? copyOf(FILMS[0]);
  const undo: Film[] = [];
  const redo: Film[] = [];
  let tab: Tab = 'camera';
  let playing = false;
  /** Whether the free camera had the view before it played */
  let wasFree = true;
  let shownShot = -1;
  let shownFilm: Film | null = null;
  let codeShown = false;
  let guide: Guide = 'thirds';
  let showPath = true;
  let picking: Pick | null = null;
  /** The key of Degen's whose moment's thing is being clicked (Phase 4d) */
  let momentK = -1;
  /** Laying a route: whether the next point is its first (at the playhead) */
  let routeFirst = true;
  /** The prop chosen on the Props tab, the speed a route is laid at, and a move's kind and size */
  let propSel: string | null = film.props?.[0]?.id ?? null;
  let routeSpeed = 1;
  /** An aircraft's route laid this high, and the car Degen gets into */
  let flyAt = 40;
  let rideSel: string | null = null;
  /** The framing Follow it rides from, by name (Phase 4c: Chase when the kind has none by that name) */
  let frameSel = 'Chase';
  let moveKind: Move = 'orbitL';
  let moveSize = 1;
  let propWarns: PropWarning[] = [];
  /** The key chosen (on the timeline, Go, its numbers): the path draws its view */
  let sel: { shot: number; k: number } | null = null;
  /** The keys whose numbers are open in the Keys tab (shot:key) */
  const openNums = new Set<string>();
  let warnings: PathWarning[] = [];
  let wasReady = false;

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
      <button type="button" class="mk-btn" data-a="redo" title="Redo (Ctrl+Shift+Z)">Redo</button>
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
      <button type="button" role="tab" data-tab="camera">Camera</button>
      <button type="button" role="tab" data-tab="shot">Shot</button>
      <button type="button" role="tab" data-tab="keys">Keys</button>
      <button type="button" role="tab" data-tab="props">Props</button>
      <button type="button" role="tab" data-tab="fight">Action</button>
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
  const undoBtn = el.querySelector<HTMLButtonElement>('[data-a="undo"]')!;
  const redoBtn = el.querySelector<HTMLButtonElement>('[data-a="redo"]')!;
  const head = document.createElement('b');
  head.className = 'dir-head';
  // The frame guides, over the picture (under the panel)
  const guides = document.createElement('div');
  guides.className = 'dir-guides';
  guides.setAttribute('aria-hidden', 'true');
  d.host.append(guides);
  const pickNote = document.createElement('p');
  pickNote.className = 'dir-pick-note';
  pickNote.textContent = 'Click to aim · Esc';
  pickNote.hidden = true;
  d.host.append(pickNote);
  // (folded to start with on a phone, where it'd hide the picture)
  if (innerWidth < 640) fold(true);

  // ----- The path, drawn in the city (FX: no ink outlines; over everything; only while the free camera frames) -----
  const lineMat = (color: string, opacity: number) => new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false });
  const pathCur = new THREE.LineSegments(new THREE.BufferGeometry(), lineMat('#ffc531', 0.95));
  const pathRest = new THREE.LineSegments(new THREE.BufferGeometry(), lineMat('#9a9ca4', 0.55));
  const keyDots = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ size: 7, sizeAttenuation: false, vertexColors: true, transparent: true, depthTest: false, depthWrite: false }));
  const frustum = new THREE.LineSegments(new THREE.BufferGeometry(), lineMat('#ff5a36', 1));
  // (the props' paths: the chosen one bright, the rest dim)
  const propCur = new THREE.LineSegments(new THREE.BufferGeometry(), lineMat('#3ee6ff', 0.95));
  const propRest = new THREE.LineSegments(new THREE.BufferGeometry(), lineMat('#3a8fa0', 0.6));
  const propDots = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ size: 7, sizeAttenuation: false, vertexColors: true, transparent: true, depthTest: false, depthWrite: false }));
  const overlay = new THREE.Group();
  overlay.name = 'director-path';
  for (const o of [pathRest, pathCur, keyDots, frustum, propRest, propCur, propDots]) {
    o.layers.set(FX);
    o.frustumCulled = false;
    o.renderOrder = 9999;
    overlay.add(o);
  }
  overlay.layers.set(FX);
  d.scene.add(overlay);
  const setPts = (o: THREE.LineSegments | THREE.Points, pts: number[], colors?: number[]) => {
    o.geometry.dispose();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    if (colors) g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    o.geometry = g;
  };

  function drawPath() {
    const curShot = cur().index;
    const a: number[] = [];
    const b: number[] = [];
    const dots: number[] = [];
    const cols: number[] = [];
    let start = 0;
    film.shots.forEach((s, i) => {
      const out = i === curShot ? a : b;
      const steps = Math.max(2, Math.ceil(s.dur / WARN_STEP));
      let prev: V3 | null = null;
      for (let j = 0; j <= steps; j++) {
        const t = start + Math.min(s.dur - INSIDE, (j / steps) * s.dur);
        const p = dir.camAt(t).pos;
        if (prev) out.push(...prev, ...p);
        prev = p;
      }
      s.keys.forEach((k, j) => {
        dots.push(...dir.camAt(start + Math.min(k.at, s.dur - INSIDE)).pos);
        const on = sel && sel.shot === i && sel.k === j;
        cols.push(...(on ? [1, 0.35, 0.21] : i === curShot ? [1, 0.77, 0.19] : [0.6, 0.61, 0.64]));
      });
      start += s.dur;
    });
    setPts(pathCur, a);
    setPts(pathRest, b);
    setPts(keyDots, dots, cols);
    drawFrustum();
    drawProps();
  }
  /** The props' paths, a little over the ground they run on, a dot at each key */
  function drawProps() {
    const a: number[] = [];
    const b: number[] = [];
    const dots: number[] = [];
    const cols: number[] = [];
    const len = filmLength(film);
    for (const p of film.props ?? []) {
      const out = p.id === propSel ? a : b;
      const t0 = p.keys[0].at;
      const t1 = p.keys[p.keys.length - 1].at;
      const steps = Math.max(1, Math.ceil((t1 - t0) / (WARN_STEP * 2)));
      let prev: number[] | null = null;
      for (let j = 0; j <= steps && t1 > t0; j++) {
        const q = propAt(film, p, Math.min(len, t0 + ((t1 - t0) * j) / steps));
        const pt = [q.x, q.y + 0.3, q.z];
        if (prev) out.push(...prev, ...pt);
        prev = pt;
      }
      for (const k of p.keys) {
        const q = propAt(film, p, k.at);
        dots.push(q.x, q.y + 0.3, q.z);
        cols.push(...(p.id === propSel ? [0.24, 0.9, 1] : [0.23, 0.56, 0.63]));
      }
    }
    setPts(propCur, a);
    setPts(propRest, b);
    setPts(propDots, dots, cols);
  }
  /** The selected key's view: a little pyramid from where it stands to its picture */
  function drawFrustum() {
    const s = sel ? film.shots[sel.shot] : undefined;
    const k = sel && s ? s.keys[sel.k] : undefined;
    if (!sel || !s || !k) return setPts(frustum, []);
    const c = dir.camAt(startOf(sel.shot) + Math.min(k.at, s.dur - INSIDE));
    const cam = new THREE.PerspectiveCamera(c.fov, film.bars ? WIDE : 16 / 9, 0.1, 10);
    cam.position.set(...c.pos);
    cam.lookAt(new THREE.Vector3(...c.target));
    if (c.roll) cam.rotateZ((-c.roll * Math.PI) / 180);
    cam.updateMatrixWorld();
    const dd = 4;
    const hh = dd * Math.tan((c.fov * Math.PI) / 360);
    const ww = hh * cam.aspect;
    const w = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyMatrix4(cam.matrixWorld).toArray();
    const o = w(0, 0, 0);
    const corners = [w(-ww, -hh, -dd), w(ww, -hh, -dd), w(ww, hh, -dd), w(-ww, hh, -dd)];
    const up = w(0, hh * 1.4, -dd);
    const pts: number[] = [];
    for (let j = 0; j < 4; j++) pts.push(...o, ...corners[j], ...corners[j], ...corners[(j + 1) % 4]);
    pts.push(...corners[2], ...up, ...up, ...corners[3]);
    setPts(frustum, pts);
  }

  // ----- Where things are -----
  const now = () => dir.time;
  const cur = () => shotAt(film, now());
  const startOf = (i: number) => film.shots.slice(0, i).reduce((s, x) => s + x.dur, 0);
  const cam = (): CamNow => ({
    pos: [d.camera.position.x, d.camera.position.y, d.camera.position.z],
    target: [d.target.x, d.target.y, d.target.z],
    fov: d.camera.fov,
    roll: dir.free ? dir.roll : dir.camAt(now()).roll,
  });

  // ----- Edits -----
  function save() {
    kept = keepFilm(kept, film);
    try {
      localStorage.setItem(FILMS_KEY, JSON.stringify(packFilms(kept)));
    } catch {
      /* (a full store: kept for this visit only) */
    }
  }
  /** An edit done: the film before it kept to step back to */
  function commit(f: Film, before = film) {
    // (every walk with laid again along its leader as it is now: Phase 4e)
    f = relayWith(f);
    if (f === before) {
      if (film !== before) show(before);
      return;
    }
    undo.push(before);
    if (undo.length > UNDO) undo.shift();
    redo.length = 0;
    show(f);
    save();
  }
  /** A film shown and played, not kept (a drag's in-between) */
  function preview(f: Film) {
    f = relayWith(f);
    film = f;
    dir.setFilm(f);
    drawTimeline();
    drawPath();
    tick();
  }
  function show(f: Film) {
    film = f;
    dir.setFilm(f);
    if (sel && !f.shots[sel.shot]?.keys[sel.k]) sel = null;
    if (!f.props?.some((p) => p.id === propSel)) propSel = f.props?.[0]?.id ?? null;
    render();
  }
  function open(f: Film) {
    pause();
    undo.length = redo.length = 0;
    sel = null;
    film = f;
    dir.setFilm(f);
    dir.seek(0);
    codeShown = false;
    render();
  }
  function stepBack() {
    const f = undo.pop();
    if (!f) return;
    redo.push(film);
    show(f);
    save();
  }
  function stepOn() {
    const f = redo.pop();
    if (!f) return;
    undo.push(film);
    show(f);
    save();
  }

  // ----- Export (Phase 3d) -----
  let xsize: ExportSize = '1080p';
  let exporting: AbortController | null = null;
  /** The panel over everything while it's made: the frame just made, how far, Cancel (✕ and Esc too) */
  function exportPanel(ac: AbortController) {
    const back = document.createElement('div');
    back.className = 'dir-x-back';
    const p = document.createElement('section');
    p.className = 'mk dir dir-x';
    p.setAttribute('role', 'dialog');
    p.setAttribute('aria-label', 'Exporting the film');
    p.innerHTML = `
      <header class="mk-bar">
        <div class="mk-heading"><p class="mk-kind">Export</p><h2 class="mk-title">${esc(film.name)}</h2></div>
        <button type="button" class="mk-x" data-x="cancel" aria-label="Cancel the export">${X}</button>
      </header>
      <div class="mk-body">
        <canvas class="dir-x-pic" width="432" height="243"></canvas>
        <div class="dir-x-meter"><i></i></div>
        <p class="dir-x-n" aria-live="polite">Building the city</p>
        <p class="mk-hint">Keep this tab open and in front. Every frame is drawn in full, so it's slower than the film plays.</p>
        <div class="dir-row">${btn('', 'Cancel', 'data-x="cancel"')}</div>
      </div>`;
    d.host.append(back, p);
    const pic = p.querySelector<HTMLCanvasElement>('canvas')!.getContext('2d')!;
    const bar = p.querySelector<HTMLElement>('.dir-x-meter i')!;
    const n = p.querySelector<HTMLElement>('.dir-x-n')!;
    for (const b of p.querySelectorAll('[data-x="cancel"]')) b.addEventListener('click', () => ac.abort());
    const esc_ = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      ac.abort();
    };
    addEventListener('keydown', esc_, true);
    const started = performance.now();
    return {
      progress(done: number, all: number, frame: HTMLCanvasElement) {
        bar.style.width = `${(done / all) * 100}%`;
        const left = ((performance.now() - started) / done) * (all - done);
        n.textContent = `Frame ${done} of ${all} · ${left > 90e3 ? `${Math.round(left / 60e3)} min` : `${Math.max(1, Math.round(left / 1e3))} s`} left`;
        if (done % 3 === 1 || done === all) pic.drawImage(frame, 0, 0, pic.canvas.width, pic.canvas.height);
      },
      remove() {
        removeEventListener('keydown', esc_, true);
        back.remove();
        p.remove();
      },
    };
  }
  /** The film made into an MP4 here (filmexport.ts, its own chunk) and saved, or sent to the video editor (`?editor`, docs/editor-plan.md) */
  async function exportMp4(send = false) {
    if (exporting) return;
    if (picking) endPick();
    if (playing) pause();
    const at = now();
    const wasF = dir.free;
    dir.free = false;
    const ac = (exporting = new AbortController());
    const panel = exportPanel(ac);
    const size = xsize;
    try {
      const m = await import('./filmexport');
      try {
        const look = dir.look();
        const blob = await m.exportFilm({ dir, film, size, canvas: d.canvas, frameSize: d.frameSize, styleFrom: look.el, logo: look.logo, progress: panel.progress, signal: ac.signal });
        const name = exportName(film.name, size);
        // (the editor's own store: where it can't be kept there, it's saved as a file)
        const sent = send && (await import('../editor/store').then((s) => s.sendFilm(name, blob)).then(() => true, () => false));
        if (!sent) {
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = name;
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 10000);
        }
        panel.remove();
        toast(sent ? 'Sent: press Open editor' : `Saved ${name}`);
      } catch (e) {
        panel.remove();
        if ((e as DOMException)?.name === 'AbortError') toast('Export cancelled');
        else if (e instanceof m.ExportUnsupported) toast("This browser can't make MP4s: try Chrome, Edge or Safari");
        else {
          console.error('[film] export', e);
          toast('Export failed');
        }
      }
    } catch {
      panel.remove();
      toast('Export failed to load');
    } finally {
      exporting = null;
      dir.free = wasF;
      dir.seek(at);
      tick();
      syncCamTools();
    }
  }

  // ----- The playhead -----
  function seek(t: number) {
    if (playing) pause();
    dir.seek(Math.max(0, Math.min(filmLength(film), t)));
    tick();
  }
  function play() {
    if (playing) return pause();
    if (picking) endPick();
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
    // (from the film's camera to the free one: it stays where the film's was, tilt and all)
    if (!dir.free) {
      dir.roll = dir.camAt(now()).roll;
      dir.aim = null;
    }
    dir.free = !dir.free;
    tick();
    syncCamTools();
  }
  /** The free camera put where the film's is at `t` */
  function camTo(t: number) {
    const c = dir.camAt(t);
    d.camera.position.set(...c.pos);
    d.target.set(...c.target);
    d.camera.fov = c.fov;
    d.camera.updateProjectionMatrix();
    d.camera.lookAt(d.target);
    dir.roll = c.roll;
    dir.aim = null;
    syncCamTools();
  }
  function keyHere() {
    const { index, shot, local } = cur();
    const f = putKey(film, index, keyFrom(film, shot, local, cam(), dir.poseAt(now())));
    const k = f.shots[index]?.keys.findIndex((x) => Math.abs(x.at - local) < 0.06) ?? -1;
    if (k >= 0) sel = { shot: index, k };
    commit(f);
  }
  function goKey(i: number, k: number) {
    const s = film.shots[i];
    if (!s?.keys[k]) return;
    sel = { shot: i, k };
    seek(startOf(i) + Math.min(s.keys[k].at, s.dur - INSIDE));
    if (dir.free) camTo(now());
    drawTimeline();
    drawPath();
    renderBody();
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

  // ----- The film camera's tools -----
  function lens(v: number) {
    d.camera.fov = Math.round(Math.min(90, Math.max(15, v)));
    d.camera.updateProjectionMatrix();
    syncCamTools();
  }
  function setSpeed(i: number) {
    dir.flySpeed = SPEEDS[Math.max(0, Math.min(SPEEDS.length - 1, i))];
    syncCamTools();
  }
  function lockAim(on: boolean) {
    dir.aim = on ? [d.target.x, d.target.y, d.target.z] : null;
    syncCamTools();
  }
  function startPick(mode: Pick = 'aim') {
    if (playing) return;
    if (!dir.free) toggleCam();
    picking = mode;
    routeFirst = true;
    d.root.classList.add('dir-picking');
    pickNote.textContent = mode === 'aim' ? 'Click to aim · Esc' : mode === 'route' ? 'Click the route, point by point · Esc ends' : mode === 'on' ? 'Click what it\'s at · Esc' : 'Click where it is now · Esc';
    pickNote.hidden = false;
    if (tab === 'props') renderBody();
  }
  /** A word on the picture a moment (a moment that couldn't be put there) */
  let flashT = 0;
  function toast(text: string) {
    if (picking) return;
    pickNote.textContent = text;
    pickNote.hidden = false;
    clearTimeout(flashT);
    flashT = window.setTimeout(() => {
      if (!picking) pickNote.hidden = true;
    }, 2200);
  }
  function endPick() {
    const was = picking;
    picking = null;
    d.root.classList.remove('dir-picking');
    pickNote.hidden = true;
    if (was === 'route' && tab === 'props') renderBody();
  }
  /** What the picture shows under a point on it: along its ray to the ground or a building (none within reach: null) */
  function pickAt(cx: number, cy: number): V3 | null {
    const r = d.canvas.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), d.camera);
    const o = ray.ray.origin;
    const v = ray.ray.direction;
    for (let s = 0.5; s < PICK_FAR; s += 0.25 + s * 0.006) {
      const p: V3 = [o.x + v.x * s, o.y + v.y * s, o.z + v.z * s];
      if (p[1] <= d.ground(p[0], p[2]) || d.solid(p)) return p.map((x) => Math.round(x * 100) / 100) as V3;
    }
    return null;
  }
  /** The speed a route is laid at for a prop (Degen's own paces on foot) */
  const speedOf = (p: Prop) => {
    const list = p.kind === 'degen' ? ACTOR_SPEEDS : p.kind === 'plane' ? PLANE_SPEEDS : PROP_SPEEDS;
    return list[Math.min(routeSpeed, list.length - 1)][1];
  };
  /** The prop chosen on the Props tab */
  const curProp = (): Prop | undefined => film.props?.find((p) => p.id === propSel) ?? film.props?.[0];
  /** A picked point as a prop's: its height over the ground (the highway's deck, a bridge), a drone over it */
  const propPt = (p: V3, kind: Prop['kind']) => {
    const over = p[1] - d.ground(p[0], p[2]);
    return { x: p[0], z: p[2], lift: kind === 'drone' ? Math.max(0, over) + DRONE_OVER : kind === 'plane' ? Math.max(flyAt, over > 0.3 ? over : 0) : over > 0.3 ? over : 0 };
  };
  /** What the picture's middle shows (the free camera's aim, else along its ray) */
  const middle = (): V3 | null => {
    const r = d.canvas.getBoundingClientRect();
    return pickAt(r.left + r.width / 2, r.top + r.height / 2);
  };
  /** The camera's heading, for a prop that stands facing the way it looks */
  const camYaw = () => Math.atan2(-(d.target.z - d.camera.position.z), d.target.x - d.camera.position.x);
  function newProp(kind: Prop['kind']) {
    const p = middle() ?? [d.target.x, d.ground(d.target.x, d.target.z), d.target.z];
    const f = addProp(film, kind, propPt(p, kind), now(), camYaw());
    if (f === film) return;
    propSel = f.props![f.props!.length - 1].id;
    commit(f);
  }

  /** The free camera off to a place: behind where you'd arrive, looking at it */
  function goPlace(id: string) {
    const p = PLACES.find((x) => x.id === id);
    if (!p) return;
    const fx = -Math.sin(p.at.yaw);
    const fz = -Math.cos(p.at.yaw);
    const g = d.ground(p.at.x, p.at.z) + (p.at.y ?? 0);
    const bx = p.at.x - fx * 22;
    const bz = p.at.z - fz * 22;
    if (!dir.free) toggleCam();
    d.camera.position.set(bx, Math.max(d.ground(bx, bz), g) + 9, bz);
    d.target.set(p.at.x + fx * 6, g + 3, p.at.z + fz * 6);
    d.camera.lookAt(d.target);
    dir.aim = null;
    syncCamTools();
  }
  /** The camera tab's readouts, without drawing it again (it's being used) */
  function syncCamTools() {
    if (tab !== 'camera') return;
    const set = (k: string, v: string) => {
      const e = body.querySelector<HTMLElement>(`[data-o="${k}"]`);
      if (e) e.textContent = v;
    };
    set('lens', `${Math.round(d.camera.fov)}°`);
    set('roll', `${n2(dir.roll)}°`);
    const lr = body.querySelector<HTMLInputElement>('[data-a="lens"]');
    if (lr && document.activeElement !== lr) lr.value = String(Math.round(d.camera.fov));
    const rr = body.querySelector<HTMLInputElement>('[data-a="roll"]');
    if (rr && document.activeElement !== rr) rr.value = String(dir.roll);
    for (const b of body.querySelectorAll<HTMLElement>('[data-speed]')) b.classList.toggle('is-on', SPEEDS[Number(b.dataset.speed)] === dir.flySpeed);
    set('aim', dir.aim ? `Locked on ${dir.aim.map((v) => Math.round(v)).join(', ')}` : 'Free: right-drag looks round');
    body.querySelector('[data-a="lock"]')?.classList.toggle('is-on', !!dir.aim);
  }

  // ----- The frame guides -----
  function drawGuides() {
    guides.innerHTML = '';
    if (guide === 'off') return;
    const W = d.host.clientWidth;
    const H = d.host.clientHeight;
    // (the picture inside the film's bars, as director.ts draws them)
    const bar = film.bars && H > 0 && W / H > 1.2 ? Math.max(0, Math.round((H - W / WIDE) / 2)) : 0;
    let x = 0;
    let y = bar;
    let w = W;
    let h = H - bar * 2;
    if (guide !== 'thirds') {
      const ar = guide === '16:9' ? 16 / 9 : guide === '9:16' ? 9 / 16 : 1;
      if (w / h > ar) {
        const nw = h * ar;
        x += (w - nw) / 2;
        w = nw;
      } else {
        const nh = w / ar;
        y += (h - nh) / 2;
        h = nh;
      }
      const frame = document.createElement('i');
      Object.assign(frame.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
      guides.append(frame);
    }
    for (const k of [1, 2]) {
      const v = document.createElement('b');
      Object.assign(v.style, { left: `${x + (w * k) / 3}px`, top: `${y}px`, width: '1px', height: `${h}px` });
      const hz = document.createElement('b');
      Object.assign(hz.style, { left: `${x}px`, top: `${y + (h * k) / 3}px`, width: `${w}px`, height: '1px' });
      guides.append(v, hz);
    }
  }

  // ----- Drawing it -----
  function drawTimeline() {
    const len = filmLength(film) || 1;
    const bad = new Set(filmProblems(film).map((p) => p.split(':')[0].split('/')[1]));
    for (const w of warnings) bad.add(film.shots[w.shot]?.id ?? '');
    let start = 0;
    let html = '';
    film.shots.forEach((s, i) => {
      const cards = (s.cards ?? []).map((c) => `<u style="left:${(c.from / s.dur) * 100}%;width:${((c.to - c.from) / s.dur) * 100}%"></u>`).join('');
      html += `<span class="dir-seg${bad.has(s.id) ? ' is-bad' : ''}" data-seg="${i}" style="left:${(start / len) * 100}%;width:${(s.dur / len) * 100}%">${esc(s.name)}${cards}</span>`;
      s.keys.forEach((k, j) => {
        const fixed = j === 0 || j === s.keys.length - 1;
        const on = sel && sel.shot === i && sel.k === j;
        html += `<span class="dir-key${fixed ? ' is-fixed' : ''}${k.stop ? ' is-stop' : ''}${on ? ' is-sel' : ''}" data-key="${i}:${j}" style="left:${((start + Math.min(k.at, s.dur - 0.02)) / len) * 100}%" title="${esc(s.name)} ${n2(k.at)} s${fixed ? '' : ' (drag)'}"></span>`;
      });
      html += `<span class="dir-edge" data-edge="${i}" style="left:${((start + s.dur) / len) * 100}%" title="${esc(s.name)}: drag its length"></span>`;
      start += s.dur;
    });
    for (const w of warnings) html += `<s class="dir-warn" style="left:${(w.from / len) * 100}%;width:${((w.to - w.from + WARN_STEP) / len) * 100}%"></s>`;
    // (the chosen prop's keys along the top, on the Props tab)
    if (tab === 'props') for (const k of curProp()?.keys ?? []) if (!k.along) html += `<i class="dir-pkey" style="left:${(k.at / len) * 100}%"></i>`;
    // (the fight's bell, knockdowns and end along the top, on the Fight tab)
    if (tab === 'fight' && film.fight) {
      html += `<i class="dir-pkey" style="left:${(film.fight.at / len) * 100}%"></i>`;
      for (const m of fightMoments(fightRun(film.fight), film.fight.foe)) html += `<i class="dir-pkey" style="left:${(fightAtFilm(film, m.at) / len) * 100}%"></i>`;
    }
    if (tab === 'fight' && film.range) for (const m of rangeMoments(rangeRun(film.range))) html += `<i class="dir-pkey" style="left:${(actionAtFilm(film, 'range', m.at) / len) * 100}%"></i>`;
    if (tab === 'fight' && film.race)
      for (const m of raceMoments(raceRun(film.race))) {
        const at = raceAtFilm(film, m.at);
        if (at !== null) html += `<i class="dir-pkey" style="left:${(at / len) * 100}%"></i>`;
      }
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
    undoBtn.disabled = !undo.length;
    redoBtn.disabled = !redo.length;
    overlay.visible = showPath && dir.free && !playing;
    guides.hidden = playing;
    // (the city built: followed things found, and the path and its warnings worked out again with them)
    if (dir.ready && !wasReady) {
      wasReady = true;
      return render();
    }
    const i = cur().index;
    for (const s of tl.querySelectorAll('.dir-seg')) s.classList.toggle('is-cur', Number((s as HTMLElement).dataset.seg) === i);
    // (the panel follows the shot the playhead's in, but not out from under someone typing)
    if (i !== shownShot && !(el.contains(document.activeElement) && typing(document.activeElement))) {
      if (!playing) drawPath();
      return renderBody();
    }
    for (const li of body.querySelectorAll<HTMLElement>('[data-at]')) li.classList.toggle('is-here', Math.abs(Number(li.dataset.at) - cur().local) < 0.03);
    for (const li of body.querySelectorAll<HTMLElement>('[data-pat]')) li.classList.toggle('is-here', Math.abs(Number(li.dataset.pat) - t) < 0.03);
  }

  function render() {
    titleEl.textContent = film.name;
    warnings = dir.ready ? pathWarnings(film, dir.camAt, d.solid) : [];
    propWarns = dir.ready ? propWarnings(film, d.solid) : [];
    drawTimeline();
    drawPath();
    drawGuides();
    shownFilm = film;
    renderBody();
  }

  const num = (f: string, v: number | undefined, step: number, min: number, max: number, label: string, ph = '') => `<label>${label}<input type="number" inputmode="decimal" data-f="${f}" step="${step}" min="${min}" max="${max}" value="${v ?? ''}" placeholder="${ph}"></label>`;
  /** The framing Follow it would use for a kind: the one picked, or its chase */
  /** The shots an actor's only seen in, as the select has it: this one, this and the next, others (`set`), or his keys' */
  const seenHow = (p: Prop) => {
    if (!p.only) return '';
    const { index } = shotAt(film, now());
    const same = (n: number) => p.only!.length === n + 1 && p.only!.every((x, j) => film.shots[index + j]?.id === x);
    return same(0) ? '0' : same(1) ? '1' : 'set';
  };
  const frameName = (kind: PropKind) => (FRAMES[kind].some(([n]) => n === frameSel) ? frameSel : FRAMES[kind][0][0]);
  const pick = (f: string, v: string, opts: [string, string][], label: string, cls = '') => `<label class="${cls}">${label}<select data-f="${f}">${opts.map(([k, t]) => `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
  const btn = (a: string, t: string, extra = '', cls = '') => `<button type="button" class="mk-btn${cls ? ` ${cls}` : ''}" data-a="${a}" ${extra}>${t}</button>`;

  function renderBody() {
    for (const b of el.querySelectorAll<HTMLElement>('[data-tab]')) b.setAttribute('aria-selected', String(b.dataset.tab === tab));
    const { index, shot } = cur();
    shownShot = index;
    let html = '';
    if (tab === 'camera') html = cameraTab();
    else if (tab === 'shot') html = shotTab(shot, index);
    else if (tab === 'keys') html = keysTab(shot, index);
    else if (tab === 'props') html = propsTab();
    else if (tab === 'fight') html = actionTab();
    else if (tab === 'cards') html = cardsTab(shot);
    else html = filmTab();
    body.innerHTML = html;
    if (tab === 'film' && codeShown) {
      const code = body.querySelector<HTMLTextAreaElement>('[data-d="code"]')!;
      code.hidden = false;
      code.value = filmSource(film);
    }
    syncCamTools();
    tick();
  }

  let placeOpts = '';
  function cameraTab() {
    if (!placeOpts)
      placeOpts = PLACES.map((p) => [p.id, placeName(document, p).name] as const)
        .sort((a, b) => a[1].localeCompare(b[1]))
        .map(([id, name]) => `<option value="${esc(id)}">${esc(name)}</option>`)
        .join('');
    return `
      <h3 class="dir-h">Lens and tilt</h3>
      <label>Lens <span data-o="lens"></span><input type="range" data-a="lens" min="15" max="90" step="1" value="${Math.round(d.camera.fov)}"></label>
      <label style="margin-top:8px">Tilt <span data-o="roll"></span><input type="range" data-a="roll" min="-45" max="45" step="0.5" value="${dir.roll}"></label>
      <div class="dir-row">${btn('level', 'Level')}</div>
      <h3 class="dir-h">Flying</h3>
      <div class="dir-seg-btns">${SPEEDS.map((v, i) => btn('speed', v === 0.25 ? '¼×' : v === 0.5 ? '½×' : `${v}×`, `data-speed="${i}" title="Key ${i + 1}"`)).join('')}</div>
      <p class="mk-hint">WASD flies, E and Q up and down, Shift faster; right-drag looks round; Alt + wheel: the lens.</p>
      <h3 class="dir-h">Aim</h3>
      <p class="mk-hint" data-o="aim" style="margin-top:0"></p>
      <div class="dir-row">${btn('lock', 'Lock aim', 'title="Keep looking at what it looks at now (L)"')}${btn('pick', 'Pick aim', 'title="Click the picture to aim at what is there"')}</div>
      <h3 class="dir-h">Go to</h3>
      <label>Place<select data-a="place"><option value="">Pick a place</option>${placeOpts}</select></label>
      <h3 class="dir-h">Guides</h3>
      <div class="dir-seg-btns">${GUIDES.map((g) => btn('guide', g === 'off' ? 'Off' : g === 'thirds' ? 'Thirds' : g, `data-g="${g}" title="G cycles them"`, guide === g ? 'is-on' : '')).join('')}</div>
      <label class="is-check" style="margin-top:10px"><input type="checkbox" data-a="path"${showPath ? ' checked' : ''}>Show the path</label>`;
  }

  function shotTab(s: Shot, i: number) {
    const fol = subjectName(s.follow?.subject);
    const fights: [string, string][] = [
      ...(film.fight ? [['fight:degen', 'Fight: Degen'], ['fight:foe', `Fight: ${foeName(film.fight.foe)}`], ['fight:both', 'Fight: both']] as [string, string][] : []),
      ...(film.range ? [['range:degen', 'Range: Degen'], ['range:drone', 'Range: the drone'], ['range:both', 'Range: both']] as [string, string][] : []),
      ...(film.race ? [['race:degen', 'Race: Degen'], ['race:rival', 'Race: his rival'], ['race:both', 'Race: both']] as [string, string][] : []),
    ];
    const follows: [string, string][] = [['', 'Nothing'], ...(film.props ?? []).map((p): [string, string] => [`prop:${p.id}`, `Prop: ${p.name}`]), ...fights, ['car', 'A car'], ['deck', 'A car on the highway'], ['boat', 'A boat'], ['mono', 'The monorail'], ...FLIGHTS.map((f): [string, string] => [`flight:${f.id}`, `Aircraft ${f.id}`]), ...Array.from({ length: WHEEL.capsules }, (_, c): [string, string] => [`wheel${c}`, `Wheel capsule ${c + 1}`])];
    const eases: [Ease, string][] = [['linear', 'Steady'], ['in', 'Speed up'], ['out', 'Slow down'], ['inOut', 'Both']];
    const spot = s.follow && (s.follow.subject.kind === 'car' || s.follow.subject.kind === 'boat');
    return `
      <div class="dir-grid">
        <label class="is-wide">Name<input data-f="name" maxlength="40" value="${esc(s.name)}"></label>
        ${num('dur', s.dur, 0.1, 0.2, 60, 'Length (s)')}
        ${pick('ease', s.ease ?? 'linear', eases, 'Pace')}
        ${num('fadeIn', s.fadeIn, 0.1, 0, s.dur, 'Fade in')}
        ${num('fadeOut', s.fadeOut, 0.1, 0, s.dur, 'Fade out')}
        ${num('shake', s.shake, 0.05, 0, 2, 'Shake (m)', '0')}
        ${num('speed', s.speed, 0.05, 0.05, 2, 'Speed', '1')}
        ${pick('time', s.time ?? '', SKIES, 'Sky')}
        ${pick('rain', s.rain === undefined ? '' : s.rain ? 'rain' : 'dry', [['', "The film's"], ['dry', 'Dry'], ['rain', 'Rain']], 'Rain')}
        ${pick('follow', fol, follows, 'Follow', 'is-wide')}
        ${s.follow ? pick('how', s.follow.how === 'ride' && s.follow.lean ? 'lean' : s.follow.how, [['ride', 'Ride with it'], ['lean', 'Ride, leaning'], ['aim', 'Aim at it']], 'Camera') : ''}
        ${film.clock !== undefined || s.clock !== undefined ? num('clock', s.clock, 1, 0, 1e11, 'Clock at cut', 'runs on') : ''}
      </div>
      ${spot ? `<div class="dir-row">${btn('spot', 'Spot here')}</div><p class="mk-hint">Follows the one nearest where the camera looks.</p>` : ''}
      <div class="dir-row">
        ${btn('add', 'New shot', '', 'is-main')}${btn('dup', 'Copy')}${btn('left', '◀', 'aria-label="Move earlier"' + (i === 0 ? ' disabled' : ''))}${btn('right', '▶', 'aria-label="Move later"' + (i === film.shots.length - 1 ? ' disabled' : ''))}${btn('cut', 'Delete', film.shots.length <= 1 ? 'disabled' : '')}
      </div>
      <p class="mk-hint">New shot starts where the camera is. Drag a shot's end on the timeline to change its length.</p>`;
  }

  function keysTab(s: Shot, i: number) {
    const inFrame = s.follow ? ` (${s.follow.how === 'ride' ? 'in its frame' : 'aim in its frame'})` : '';
    const keys = s.keys
      .map((k, j) => {
        const fixed = j === 0 || j === s.keys.length - 1;
        const on = sel && sel.shot === i && sel.k === j;
        const bits = [`${n2(k.at)} s`, k.fov ? `lens ${n2(k.fov)}` : '', k.roll ? `tilt ${n2(k.roll)}` : '', k.stop ? 'stops' : ''].filter(Boolean).join(' · ');
        const kn = (f: string, v: number | undefined, label: string, step = 0.1, extra = '') => `<label>${label}<input type="number" inputmode="decimal" step="${step}" data-kf="${f}" data-k="${j}" value="${v ?? ''}" ${extra}></label>`;
        return `<li data-at="${k.at}" class="${on ? 'is-sel' : ''}">
          <div class="dir-krow"><span>${bits}</span>${btn('go', 'Go', `data-k="${j}"`)}${btn('set', 'Set', `data-k="${j}" title="This key from where the camera is now"`)}${btn('hold', 'Hold', `data-k="${j}" title="Hold the camera still here a while"`)}${btn('unkey', '✕', `data-k="${j}" aria-label="Delete key"${s.keys.length <= 1 ? ' disabled' : ''}`)}</div>
          <details data-nums="${i}:${j}"${openNums.has(`${i}:${j}`) ? ' open' : ''}><summary>Numbers${inFrame}</summary>
            <div class="dir-grid is-3">
              ${kn('at', k.at, 'At (s)', 0.05, fixed ? 'disabled' : '')}${kn('fov', k.fov, 'Lens', 1, `placeholder="${film.fov}"`)}${kn('roll', k.roll, 'Tilt', 0.5, 'placeholder="0"')}
              ${kn('px', k.pos[0], 'Cam x')}${kn('py', k.pos[1], 'Cam y')}${kn('pz', k.pos[2], 'Cam z')}
              ${kn('tx', k.target[0], 'Aim x')}${kn('ty', k.target[1], 'Aim y')}${kn('tz', k.target[2], 'Aim z')}
              <label class="is-check is-wide"><input type="checkbox" data-kf="stop" data-k="${j}"${k.stop ? ' checked' : ''}>Stops here</label>
            </div>
          </details></li>`;
      })
      .join('');
    return `
      <div class="dir-row is-tight">${btn('key', 'Key here', '', 'is-main')}${btn('start', 'Start')}${btn('end', 'End')}</div>
      <h3 class="dir-h">Move</h3>
      <div class="dir-grid">
        <label>Kind<select data-a="movekind">${MOVES.map((m) => `<option value="${m}"${m === moveKind ? ' selected' : ''}>${MOVE_NAMES[m]}</option>`).join('')}</select></label>
        <label>Size<select data-a="movesize">${SIZES.map(([v, t]) => `<option value="${v}"${v === moveSize ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
      </div>
      <div class="dir-row">${btn('move', 'Make move', 'title="The shot\'s keys made this move from where the camera is now"')}</div>
      <h3 class="dir-h">Keys</h3>
      <ol class="dir-list">${keys}</ol>
      <p class="mk-hint">Fly the free cam, then Key here, or Make move from where it stands. Drag a key on the timeline to retime it. Stops here: the camera comes to rest on it. Hold: it rests there a while.</p>`;
  }

  function propsTab() {
    const p = curProp();
    const add = `<div class="dir-row is-tight">${btn('padd', 'Add car', 'data-kind="car" title="A car where the picture\'s middle is"', 'is-main')}${btn('padd', 'Add drone', 'data-kind="drone" title="A drone over where the picture\'s middle is"')}</div>
      <div class="dir-row">${btn('padd', 'Add Degen', 'data-kind="degen" title="Degen on foot, on his mark through this shot"', 'is-main')}${btn('padd', 'On bike', 'data-kind="bike" title="Degen on his bike"')}${btn('padd', 'In kart', 'data-kind="kart" title="Degen in his kart"')}${btn('padd', 'At helm', 'data-kind="boat" title="Degen at the hire boat\'s wheel (on the water)"')}${btn('padd', 'Flying', 'data-kind="plane" title="Degen flying one of the aircraft"')}</div>`;
    if (!p) return `${add}<p class="mk-hint">The film's own cars and drones, and Degen on foot or riding, along a route you lay, the same every take. Point the camera where one goes, then Add.</p>`;
    // (a scene's co-star: laid by the scene, so only followed from here: Phase 4f)
    if (p.crew)
      return `${add}
      <div class="dir-grid" style="margin-top:10px">
        <label class="is-wide">Prop<select data-a="psel">${(film.props ?? []).map((x) => `<option value="${esc(x.id)}"${x.id === p.id ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
      </div>
      <div class="dir-row"><label>From<select data-a="frame">${FRAMES[p.kind].map(([n]) => `<option value="${esc(n)}"${n === frameName(p.kind) ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>${btn('pfollow', 'Follow it', 'title="The shot rides with it, from the framing beside (its keys start again)"')}</div>
      <p class="mk-hint">Laid by ${p.crew === 'fight' ? 'the fight' : 'the range'}: they stand by and cheer at its moments. Turn Co-stars off in the Action tab to take them out.</p>`;
    const routing = picking === 'route';
    const actor = isActor(p);
    const models: [string, string][] = PROP_MODELS[p.kind].map((m) => [m, MODEL_NAME(p.kind, m)]);
    const paints: [string, string][] = CAR_PAINTS.map((c) => [c.id, c.name]);
    const speeds = p.kind === 'degen' ? ACTOR_SPEEDS : p.kind === 'plane' ? PLANE_SPEEDS : PROP_SPEEDS;
    // (the cars of the film's he can get into: yours; the one picked, else the first)
    const rideCars = (film.props ?? []).filter(canRide);
    const rc = rideCars.find((c) => c.id === rideSel) ?? rideCars[0];
    const carName = (id: string | undefined) => esc(film.props?.find((c) => c.id === id)?.name ?? '');
    const sp = Math.min(routeSpeed, speeds.length - 1);
    const acts: [string, string][] = [['', 'No act'], ...EMOTES.map((e): [string, string] => [e.id, e.label])];
    const moments: [string, string][] = [['', 'No moment'], ...FILM_MOMENTS.map((m): [string, string] => [m, MOMENT_NAMES[m]])];
    const looks: [string, string][] = lookName(film) === 'kept' ? [...LOOKS, ['kept', 'Kept look']] : LOOKS;
    // (the film's other actors, for a look at one or a walk with one: Phase 4e)
    const others = (film.props ?? []).filter((x) => x !== p && isActor(x));
    const opts = (cur: string | undefined, none: string) => [['', none], ...others.map((x): [string, string] => [x.id, x.name])].map(([v, t]) => `<option value="${esc(v)}"${(cur ?? '') === v ? ' selected' : ''}>${esc(t)}</option>`).join('');
    const sides: [WithSide, string][] = [['left', 'Left'], ['right', 'Right'], ['behind', 'Behind']];
    const keys = p.keys
      .map((k, j) => {
        // (the keys a walk with lays are its own: shown as the one that starts it)
        if (k.along) return '';
        const actName = k.ride ? `${RIDE_NAME[k.ride]}${k.car ? ` ${carName(k.car)}` : ''}` : k.act ? EMOTES.find((e) => e.id === k.act)?.label : k.moment ? `${MOMENT_NAMES[k.moment]}${k.lookAt ? ` ${isPaired(k.moment) ? 'with' : 'at'} ${carName(k.lookAt)}` : ''}` : k.with ? `with ${carName(k.with.id)}` : '';
        const bits = [`${n2(k.at)} s`, k.lift ? `up ${n2(k.lift)}` : '', k.stop ? 'stops' : '', actName ?? ''].filter(Boolean).join(' · ');
        const kn = (f: string, v: number | undefined, label: string, step = 0.1) => `<label>${label}<input type="number" inputmode="decimal" step="${step}" data-pk="${f}" data-k="${j}" value="${v ?? ''}"></label>`;
        return `<li data-pat="${k.at}">
          <div class="dir-krow"><span>${bits}</span>${btn('pgo', 'Go', `data-k="${j}"`)}${btn('phold', 'Hold', `data-k="${j}" title="It waits here a while"`)}${btn('punkey', '✕', `data-k="${j}" aria-label="Delete key"${p.keys.length <= 1 ? ' disabled' : ''}`)}</div>
          ${p.kind === 'degen' && !k.ride ? `<label class="dir-act">Act<select data-pk="act" data-k="${j}">${acts.map(([v, t]) => `<option value="${v}"${(k.act ?? '') === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>` : ''}
          ${p.kind === 'degen' && !k.ride ? `<label class="dir-act">Moment<select data-pk="moment" data-k="${j}">${moments.map(([v, t]) => `<option value="${v}"${(k.moment ?? '') === v ? ' selected' : ''}>${t}</option>`).join('')}</select>${k.moment && AT_THINGS.includes(k.moment) ? btn('mon', 'At click', `data-k="${j}" title="What it's at: click the picture"`) : ''}</label>` : ''}
          ${p.kind === 'degen' && k.moment === 'look' && others.length ? `<label class="dir-act">At<select data-pk="lookat" data-k="${j}">${opts(k.lookAt, 'A thing')}</select></label>` : ''}
          ${p.kind === 'degen' && isPaired(k.moment) ? `<label class="dir-act">With<select data-pk="pair" data-k="${j}">${pairWith(film, p.id, k.at).map((x) => `<option value="${esc(x.id)}"${k.lookAt === x.id ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select>${btn('ptwo', 'Frame it', `data-k="${j}" title="This shot's camera across from the two of them, from the side it's on now"`)}</label>` : ''}
          ${p.kind === 'degen' && !k.ride && !k.act && !k.moment && others.length ? `<label class="dir-act">Walk with<select data-pk="with" data-k="${j}">${opts(k.with?.id, 'No one')}</select>${k.with ? `<select data-pk="side" data-k="${j}" aria-label="Where">${sides.map(([v, t]) => `<option value="${v}"${k.with?.side === v ? ' selected' : ''}>${t}</option>`).join('')}</select>` : ''}</label>` : ''}
          <details data-nums="p:${esc(p.id)}:${j}"${openNums.has(`p:${p.id}:${j}`) ? ' open' : ''}><summary>Numbers</summary>
            <div class="dir-grid is-3">
              ${kn('at', k.at, 'At (s)', 0.05)}${kn('lift', k.lift, 'Up (m)')}<span></span>
              ${kn('x', k.x, 'x')}${kn('z', k.z, 'z')}<span></span>
              <label class="is-check is-wide"><input type="checkbox" data-pk="stop" data-k="${j}"${k.stop ? ' checked' : ''}>Stops here</label>
            </div>
          </details></li>`;
      })
      .join('');
    const warns = propWarns.filter((w) => w.prop === p.id).map((w) => `<li>${n2(w.from)}–${n2(w.to)} s: ${esc(w.what ?? PWHY[w.why])}<button type="button" data-a="pwarn" data-t="${w.from}">Go</button></li>`);
    return `${add}
      <div class="dir-grid" style="margin-top:10px">
        <label class="is-wide">Prop<select data-a="psel">${(film.props ?? []).map((x) => `<option value="${esc(x.id)}"${x.id === p.id ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
        <label class="is-wide">Name<input data-pf="name" maxlength="40" value="${esc(p.name)}"></label>
        ${models.length ? pick('pmodel', p.model ?? models[0][0], models, 'Model') : ''}${PAINTED.includes(p.kind) ? pick('ppaint', p.paint ?? 'red', paints, 'Paint') : ''}
        ${p.kind === 'plane' ? pick('flyat', String(flyAt), FLY_AT.map(([v, t]): [string, string] => [String(v), t]), 'Route at') : ''}
        ${actor ? pick('who', whoOf(p), WHO.map((w): [string, string] => [w, WHO_NAMES[w]]), 'Who') : ''}
        ${actor ? pick('seen', seenHow(p), [['', 'Where his keys are'], ['0', 'This shot only'], ['1', 'This and next'], ...(seenHow(p) === 'set' ? [['set', 'Other shots'] as [string, string]] : [])], 'On screen') : ''}
        ${actor && whoOf(p) === 'degen' ? `<label class="is-wide">Degen wears<select data-a="look">${looks.map(([v, t]) => `<option value="${v}"${lookName(film) === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>` : ''}
      </div>
      <h3 class="dir-h">Route</h3>
      <div class="dir-seg-btns">${speeds.map(([t], i) => btn('pspeed', t, `data-i="${i}"`, i === sp ? 'is-on' : '')).join('')}</div>
      <div class="dir-row">${btn('route', routing ? 'Done' : 'Lay route', 'title="From the playhead: click the picture point by point, at the speed above"', routing ? 'is-on' : 'is-main')}${btn('retime', 'Retime', 'title="The whole route at the speed above"')}</div>
      <div class="dir-row">${btn('pput', 'Key at click', 'title="Where it is at the playhead: click the picture"')}${p.kind === 'drone' ? btn('pcam', 'Key at camera', 'title="Where it is at the playhead: where the camera is"') : btn('pface', 'Face my way', 'title="Standing, it faces the way the camera looks"')}${btn('pdrop', 'Delete')}</div>
      <div class="dir-row"><label>From<select data-a="frame">${FRAMES[p.kind].map(([n]) => `<option value="${esc(n)}"${n === frameName(p.kind) ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>${btn('pfollow', 'Follow it', 'title="The shot rides with it, from the framing beside (its keys start again)"')}</div>
      ${
        p.kind === 'degen'
          ? `<h3 class="dir-h">Car</h3>${
              rideCars.length
                ? `<div class="dir-grid"><label class="is-wide">Car<select data-a="rcar">${rideCars.map((c) => `<option value="${esc(c.id)}"${c.id === rc?.id ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label></div>
                  <div class="dir-row">${btn('ride', 'Get in', 'data-ride="in" title="Here at the playhead he gets in by its nearer door (it waits for him)"', 'is-main')}${btn('ride', 'At wheel', 'data-ride="wheel" title="At its wheel from the playhead"')}${btn('ride', 'Get out', 'data-ride="out" title="Here at the playhead he gets out by the driver\'s door (if he\'s in it)"')}</div>`
                : '<p class="mk-hint">Add a car (one of the garage\'s) to get him into it.</p>'
            }`
          : ''
      }
      ${p.kind === 'degen' ? `<div class="dir-row">${btn('pline', 'Walk in line', 'title="From the playhead the other two walk beside them, one at each side"')}</div>` : ''}
      <ol class="dir-list">${keys}</ol>
      ${warns.length ? `<ul class="dir-bad">${warns.join('')}</ul>` : ''}
      <p class="mk-hint">${actor ? 'Degen is on screen through the shots his keys are in. ' : ''}Lay route: the first click is where it is at the playhead, each after it further on at the speed. Hold: it waits there.${p.kind === 'degen' ? ' An act plays from its key; in a car he goes where it goes.' : p.kind === 'plane' ? ' Up on a key is its height: it climbs and banks on its own.' : ' The traffic stops short of it.'}</p>`;
  }

  /** The ring camera Use it puts the shot on */
  let ringSel = RING_FRAMES[0][0];
  /** The range camera Use it puts the shot on */
  let rangeSel = RANGE_FRAMES[0][0];
  /** The race camera Use it puts the shot on */
  let raceSel = RACE_FRAMES[0][0];
  /** The Action tab: the fight, the range (Phase 6), the race (Phase 7) */
  function actionTab() {
    return `<h3 class="dir-h">The fight</h3>${fightTab()}<h3 class="dir-h">The range</h3>${rangeTab()}<h3 class="dir-h">The race</h3>${raceTab()}`;
  }
  /** Where shot `i` starts in the film (seconds) */
  const shotStart = (i: number) => film.shots.slice(0, i).reduce((t, x) => t + x.dur, 0);
  function raceTab() {
    const g = film.race;
    if (!g)
      return `<div class="dir-row">${btn('kadd', 'Add race', 'title="Degen and seven of the regulars on the grid at Riverside Raceway, from the playhead"', 'is-main')}</div>
        <p class="mk-hint">A lap of Riverside Raceway by the karts' own rules, from a seed: the same race every take. On the grid from the playhead; a shot can put the race on to a moment at its cut. The film slows by itself over the crest and at the flag.</p>`;
    const sh = film.shots[cur().index];
    const moments = raceMoments(raceRun(g))
      .map((m) => {
        const at = raceAtFilm(film, m.at);
        const go = at === null ? '' : `<button type="button" class="mk-btn" data-a="fgo" data-t="${at}">Go</button>`;
        return `<li class="dir-krow"><span>${n2(m.at)} s: ${esc(m.what)}</span>${go}<button type="button" class="mk-btn" data-a="kput" data-t="${m.at}" title="This shot puts the race on to a second before it">Cut to</button></li>`;
      })
      .join('');
    const karts: [string, string][] = PLAYER_KARTS.map((k) => [k, KART_SPECS[k].name]);
    const paints: [string, string][] = CAR_PAINTS.map((c) => [c.id, c.name]);
    const ways: [string, string][] = RACE_COURSES.map((c) => [c, c === 'riverside' ? 'Riverside' : 'Reverse']);
    return `
      <div class="dir-grid">
        ${pick('kcourse', g.course, ways, 'Way round')}
        ${pick('kkart', g.kart, karts, 'Kart')}
        ${pick('kpaint', g.paint, paints, 'Paint')}
        ${num('kat', g.at, 0.1, 0, filmLength(film), 'On grid at (s)')}
        <label>Seed<input value="${g.seed}" readonly></label>
        <label class="is-check"><input type="checkbox" data-kg="slow"${g.slow === false ? '' : ' checked'}>Slow motion</label>
        <label class="is-check" title="SlimeWhale and Smilex drive the two karts he races most"><input type="checkbox" data-kg="costars"${g.costars ? ' checked' : ''}>Co-stars</label>
        ${num('kcut', sh?.race, 0.1, 0, 110, 'Race at cut (s)')}
      </div>
      <div class="dir-row">${btn('khere', 'At playhead', 'title="On the grid from the playhead"')}${btn('kreroll', 'Reroll', 'title="Another race: the next seed"', 'is-main')}${btn('kcutoff', 'Runs on', 'title="This shot doesn\'t put the race on: it runs on from the last"')}${btn('kdrop', 'Delete')}</div>
      <h3 class="dir-h">Race cameras</h3>
      <div class="dir-row"><label>Camera<select data-a="racecam">${RACE_FRAMES.map(([n]) => `<option value="${esc(n)}"${n === raceSel ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>${btn('kcam', 'Use for shot', 'title="This shot follows the race from that camera (its keys start again)"', 'is-main')}</div>
      <h3 class="dir-h">The race</h3>
      <ol class="dir-list">${moments}</ol>
      <p class="mk-hint">Times are the race's own. Cut to puts this shot on to a moment. Chase, Low chase, Front, Wheel and Above ride with Degen; Rival with the one he's racing; Side by side with both; Trackside stands at the next bend.</p>`;
  }
  function rangeTab() {
    const g = film.range;
    if (!g)
      return `<div class="dir-row">${btn('radd', 'Add range', 'title="Degen on a mark by the Emporium\'s block, taking the patrol drones down, from the playhead"', 'is-main')}</div>
        <p class="mk-hint">Target practice's own rules, from a seed: the same shots every take. Degen on his mark from the playhead, taking the patrol drones down; the film slows by itself as each falls.</p>`;
    const moments = rangeMoments(rangeRun(g))
      .map((m) => {
        const at = actionAtFilm(film, 'range', m.at);
        return `<li class="dir-krow"><span>${n2(at)} s: ${esc(m.what)}</span><button type="button" class="mk-btn" data-a="fgo" data-t="${at}">Go</button></li>`;
      })
      .join('');
    const guns: [string, string][] = RANGE_GUNS.map((w) => [w, WEAPONS[w].name]);
    return `
      <div class="dir-grid">
        ${pick('rgun', g.gun, guns, 'Gun')}
        ${num('rat', g.at, 0.1, 0, filmLength(film), 'On mark at (s)')}
        ${num('rclock', g.clock, 1, 0, 1e6, 'Drones at (s)')}
        <label>Seed<input value="${g.seed}" readonly></label>
        <label class="is-check"><input type="checkbox" data-rg="slow"${g.slow === false ? '' : ' checked'}>Slow motion</label>
        <label class="is-check"><input type="checkbox" data-rg="fx"${g.fx === false ? '' : ' checked'}>Gun effects</label>
        <label class="is-check" title="SlimeWhale and Smilex behind him, cheering each drone down"><input type="checkbox" data-rg="costars"${g.costars ? ' checked' : ''}>Co-stars</label>
      </div>
      <div class="dir-row">${btn('rhere', 'At playhead', 'title="On his mark from the playhead"')}${btn('rmark', 'Mark here', 'title="His mark where the picture\'s middle is"')}${btn('rreroll', 'Reroll', 'title="Other shots: the next seed"', 'is-main')}${btn('rdrop', 'Delete')}</div>
      <h3 class="dir-h">Range cameras</h3>
      <div class="dir-row"><label>Camera<select data-a="rangecam">${RANGE_FRAMES.map(([n]) => `<option value="${esc(n)}"${n === rangeSel ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>${btn('rcam', 'Use for shot', 'title="This shot follows the range from that camera (its keys start again)"', 'is-main')}</div>
      <h3 class="dir-h">The takedowns</h3>
      <ol class="dir-list">${moments}</ol>
      <p class="mk-hint">Drones at moves the patrols on: where they are when he starts. Shoulder, Low front and Side ride with Degen; Drone and Under with the drone he's after; Wide with both.</p>`;
  }
  function fightTab() {
    const g = film.fight;
    if (!g)
      return `<div class="dir-row">${btn('fadd', 'Add fight', 'title="Degen and one of the gym\'s three in the Fight Club\'s ring, in their corners from the playhead"', 'is-main')}</div>
        <p class="mk-hint">A bout by the Fight Club's own rules, from a seed: the same fight every take. They're in their corners from the playhead, the bell two seconds on; the film slows by itself on the big hits.</p>`;
    const moments = fightMoments(fightRun(g), g.foe)
      .map((m) => {
        const at = fightAtFilm(film, m.at);
        return `<li class="dir-krow"><span>${n2(at)} s: ${esc(m.what)}</span><button type="button" class="mk-btn" data-a="fgo" data-t="${at}">Go</button></li>`;
      })
      .join('');
    return `
      <div class="dir-grid">
        ${pick('ffoe', g.foe, FOES.map((b): [string, string] => [b, foeName(b)]), 'Opponent')}
        ${pick('fstyle', g.style ?? 'brawler', FIGHT_STYLES.map((x): [string, string] => [x, STYLE_NAMES[x]]), 'Degen fights')}
        ${num('fat', g.at, 0.1, 0, filmLength(film), 'In ring at (s)')}
        <label>Seed<input value="${g.seed}" readonly></label>
        <label class="is-check"><input type="checkbox" data-fg="slow"${g.slow === false ? '' : ' checked'}>Slow motion</label>
        <label class="is-check"><input type="checkbox" data-fg="crowd"${g.crowd ? ' checked' : ''}>Crowd</label>
        <label class="is-check"><input type="checkbox" data-fg="fx"${g.fx === false ? '' : ' checked'}>Hit effects</label>
        <label class="is-check" title="SlimeWhale and Smilex at ringside by his corner, cheering him on"><input type="checkbox" data-fg="costars"${g.costars ? ' checked' : ''}>Co-stars</label>
      </div>
      <div class="dir-row">${btn('fhere', 'At playhead', 'title="In their corners from the playhead"')}${btn('freroll', 'Reroll', 'title="Another fight: the next seed"', 'is-main')}${btn('fwin', 'Degen wins', 'title="The next fight Degen wins"')}${btn('fdrop', 'Delete')}</div>
      <h3 class="dir-h">Ring cameras</h3>
      <div class="dir-row"><label>Camera<select data-a="ringcam">${RING_FRAMES.map(([n]) => `<option value="${esc(n)}"${n === ringSel ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>${btn('fcam', 'Use for shot', 'title="This shot follows the fight from that camera (its keys start again)"', 'is-main')}</div>
      <h3 class="dir-h">The bout</h3>
      <ol class="dir-list">${moments}</ol>
      <p class="mk-hint">Reroll till you like it: the same seed is the same fight every take. Shoulder and Reverse ride with a fighter; Ropes, Wide, Above and Dolly with both, kept under the shed; Corner from high in its corner.</p>`;
  }

  function cardsTab(s: Shot) {
    const kinds: [Card['kind'], string][] = [['logo', 'Logo'], ['title', 'Title'], ['line', 'Line']];
    const cards = (s.cards ?? [])
      .map(
        (c, j) => `<fieldset class="dir-card" data-c="${j}">
          ${pick('ckind', c.kind, kinds, 'Kind')}${pick('cplace', c.place ?? 'centre', [['centre', 'Middle'], ['low', 'Low']], 'Place')}
          <label class="is-wide">Words<input data-f="ctext" maxlength="40" value="${esc(c.text ?? '')}"></label>
          <label class="is-wide">Under<input data-f="csub" maxlength="40" value="${esc(c.sub ?? '')}"></label>
          ${num('cfrom', c.from, 0.1, 0, s.dur, 'From')}${num('cto', c.to, 0.1, 0, s.dur, 'To')}
          <div class="is-wide">${btn('uncard', 'Delete card', `data-c="${j}"`)}</div>
        </fieldset>`
      )
      .join('');
    return `${cards}<div class="dir-row is-tight">${btn('card', 'Card here', '', 'is-main')}</div>
      <p class="mk-hint">Draft words: shown only in this browser until copied into films.ts. Made-up names only.</p>`;
  }

  function filmTab() {
    const opts = [`<optgroup label="Mine">${kept.map((f) => `<option value="k:${esc(f.id)}"${f.id === film.id ? ' selected' : ''}>${esc(f.name)}</option>`).join('')}${kept.some((f) => f.id === film.id) ? '' : `<option value="" selected>${esc(film.name)} (not kept yet)</option>`}</optgroup>`, `<optgroup label="Copy of">${FILMS.map((f) => `<option value="f:${esc(f.id)}">${esc(f.name)}</option>`).join('')}</optgroup>`].join('');
    const problems = filmProblems(film);
    const warns = [
      ...warnings.map((w, j) => `<li>${esc(film.shots[w.shot]?.name ?? '')}, ${n2(w.from)}–${n2(w.to)} s: ${WHY[w.why]}<button type="button" data-a="warn" data-w="${j}">Go</button></li>`),
      ...propWarns.map((w) => `<li>${esc(film.props?.find((p) => p.id === w.prop)?.name ?? '')}, ${n2(w.from)}–${n2(w.to)} s: ${PWHY[w.why]}<button type="button" data-a="pwarn" data-t="${w.from}">Go</button></li>`),
    ];
    return `
      <div class="dir-grid">
        <label class="is-wide">Film<select data-a="open">${opts}</select></label>
        <label class="is-wide">Name<input data-ff="name" maxlength="40" value="${esc(film.name)}"></label>
        ${num('fov', film.fov, 1, 15, 90, 'Lens')}
        <label>Id<input value="${esc(film.id)}" readonly></label>
        <label class="is-check"><input type="checkbox" data-ff="night"${film.night ? ' checked' : ''}>Night</label>
        <label class="is-check"><input type="checkbox" data-ff="rain"${film.rain ? ' checked' : ''}>Rain</label>
        <label class="is-check"><input type="checkbox" data-ff="bars"${film.bars ? ' checked' : ''}>Wide bars</label>
        <label class="is-check"><input type="checkbox" data-ff="clock"${film.clock !== undefined ? ' checked' : ''}>Fixed clock</label>
      </div>
      <div class="dir-row">${btn('new', 'New film')}${btn('drop', 'Delete', kept.some((f) => f.id === film.id) ? '' : 'disabled')}</div>
      <h3 class="dir-h">Export</h3>
      <div class="dir-row"><label>Size<select data-a="xsize">${(Object.keys(EXPORT_SIZES) as ExportSize[]).map((k) => `<option value="${k}"${k === xsize ? ' selected' : ''}>${k}</option>`).join('')}</select></label>${btn('export', 'Export MP4', 'title="The film made into a video file here, frame by frame (16:9, 30 a second)"', 'is-main')}</div>
      <div class="dir-row">${btn('send', 'Send to editor', 'title="The film made into a video and put in the video editor\'s files"')}<a class="mk-btn" href="?editor" target="_blank" rel="noopener">Open editor</a></div>
      <div class="dir-row">${btn('code', 'Copy code')}${btn('file', 'Save file')}</div>
      <textarea class="dir-code" data-d="code" readonly hidden aria-label="The film as code"></textarea>
      ${problems.length || warns.length ? `<ul class="dir-bad">${problems.map((p) => `<li>${esc(p)}</li>`).join('')}${warns.join('')}</ul>` : '<p class="mk-hint">No problems: the path stays over the ground, inside the wall and out of the buildings.</p>'}
      <p class="mk-hint">Kept in this browser as you go. Fixed clock: aircraft and monorail the same every take. Export MP4: made here, the timing exact however long it takes. Save file: for the recorder (npm run film -- ${esc(film.id)}.json).</p>`;
  }

  // ----- Input -----
  function fold(v = !el.classList.contains('is-folded')) {
    el.classList.toggle('is-folded', v);
    const b = el.querySelector<HTMLElement>('[data-a="fold"]');
    b?.setAttribute('aria-expanded', String(!v));
    if (b) b.textContent = v ? 'Open' : 'Fold';
  }

  el.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button[data-a], [data-tab]');
    if (!b || (b as HTMLButtonElement).disabled) return;
    if (b.dataset.tab) {
      tab = b.dataset.tab as Tab;
      drawTimeline();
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
      case 'redo':
        return stepOn();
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
        return goKey(index, k);
      case 'set': {
        sel = { shot: index, k };
        const t = start + Math.min(shot.keys[k].at, shot.dur - INSIDE);
        return commit(putKey(film, index, keyFrom(film, shot, shot.keys[k].at, cam(), dir.poseAt(t))));
      }
      case 'hold':
        return commit(holdKey(film, index, k));
      case 'unkey':
        sel = null;
        return commit(removeKey(film, index, k));
      case 'add': {
        commit(addShot(film, index, cam()));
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
      case 'level':
        dir.roll = 0;
        return syncCamTools();
      case 'speed':
        return setSpeed(Number(b.dataset.speed));
      case 'lock':
        return lockAim(!dir.aim);
      case 'pick':
        return startPick('aim');
      case 'move':
        return commit(applyMove(film, index, moveKind, cam(), dir.poseAt(now()), moveSize));
      case 'padd':
        return newProp((['car', 'drone', 'degen', 'bike', 'kart', 'boat', 'plane'] as const).find((k) => k === b.dataset.kind) ?? 'car');
      case 'ride': {
        const p = curProp();
        const cars = (film.props ?? []).filter(canRide);
        const car = cars.find((c) => c.id === rideSel) ?? cars[0];
        const how = (['in', 'wheel', 'out'] as const).find((r) => r === b.dataset.ride);
        return p && how && commit(rideKey(film, p.id, how, now(), car?.id));
      }
      case 'pline': {
        // (from his key at the playhead, one put there if there's none)
        const p = curProp();
        if (!p) return;
        const at = (g: Film) => g.props!.find((x) => x.id === p.id)!.keys.findIndex((q) => !q.along && Math.abs(q.at - now()) < 0.06);
        const w = propAt(film, p, now());
        const g = at(film) >= 0 ? film : putPropKey(film, p.id, { at: now(), x: w.x, z: w.z });
        const out = at(g) >= 0 ? lineUp(g, p.id, at(g)) : g;
        if (out === g) toast('No room for a line here');
        return out !== g && commit(out);
      }
      case 'ptwo': {
        const p = curProp();
        return p && commit(pairShot(film, p.id, Number(b.dataset.k), cam()));
      }
      case 'pspeed':
        routeSpeed = Number(b.dataset.i);
        return renderBody();
      case 'route':
        return picking === 'route' ? endPick() : startPick('route');
      case 'retime': {
        const p = curProp();
        return p && commit(retimeProp(film, p.id, speedOf(p)));
      }
      case 'pput':
        return startPick('put');
      case 'mon':
        momentK = Number(b.dataset.k);
        return startPick('on');
      case 'pcam': {
        const p = curProp();
        if (!p) return;
        const c = d.camera.position;
        return commit(putPropKey(film, p.id, { at: now(), x: c.x, z: c.z, lift: Math.max(0, c.y - d.ground(c.x, c.z)) }));
      }
      case 'pface': {
        const p = curProp();
        return p && commit(setProp(film, p.id, { face: camYaw() }));
      }
      case 'fadd':
        return commit(addFight(film, now()));
      case 'fhere':
        return commit(setFight(film, { at: now() }));
      case 'freroll':
        return commit(reseedFight(film, false));
      case 'fwin':
        return commit(reseedFight(film, true));
      case 'fdrop':
        return commit(dropFight(film));
      case 'fcam':
        return commit(ringShot(film, index, ringSel));
      case 'fgo':
        return seek(Number(b.dataset.t));
      case 'radd':
        return commit(addRange(film, now()));
      case 'rhere':
        return commit(setRange(film, { at: now() }));
      case 'rmark': {
        const p = middle();
        return p && commit(setRange(film, { x: p[0], z: p[2] }));
      }
      case 'rreroll':
        return film.range && commit(setRange(film, { seed: film.range.seed + 1 }));
      case 'rdrop':
        return commit(dropRange(film));
      case 'rcam':
        return commit(rangeShot(film, index, rangeSel));
      case 'kadd':
        return commit(addRace(film, now()));
      case 'khere':
        return commit(setRace(film, { at: now() }));
      case 'kreroll':
        return film.race && commit(setRace(film, { seed: film.race.seed + 1 }));
      case 'kdrop':
        return commit(dropRace(film));
      case 'kcutoff':
        return commit(raceAt(film, index, undefined));
      case 'kput':
        return commit(raceAt(film, index, Math.max(0, Number(b.dataset.t) - 1)));
      case 'kcam':
        return commit(raceShot(film, index, raceSel, raceClock(film, shotStart(index) + 0.01)));
      case 'pfollow': {
        // (riding with it from a chase framing, behind it and over it, to key or make a move from)
        const p = curProp();
        if (!p) return;
        const fr = framing(p.kind, frameName(p.kind), p.model);
        const keys: CamKey[] = [{ at: 0, pos: [...fr.pos], target: [...fr.target] }];
        // (a pass-by: its second key at the shot's end)
        if (fr.to) keys.push({ at: shot.dur, pos: [...fr.to.pos], target: [...fr.to.target] });
        // (an aircraft's Cockpit leans with it)
        return commit(setShot(film, index, { follow: { subject: { kind: 'prop', id: p.id }, how: 'ride', ...(fr.lean ? { lean: true } : {}) }, keys }));
      }
      case 'pdrop': {
        const p = curProp();
        if (!p) return;
        const f = removeProp(film, p.id);
        propSel = f.props?.[0]?.id ?? null;
        return commit(f);
      }
      case 'pgo': {
        const p = curProp();
        return p?.keys[k] && seek(p.keys[k].at);
      }
      case 'phold': {
        const p = curProp();
        return p && commit(holdPropKey(film, p.id, k));
      }
      case 'punkey': {
        const p = curProp();
        return p && commit(removePropKey(film, p.id, k));
      }
      case 'pwarn':
        seek(Number(b.dataset.t));
        return;
      case 'guide':
        guide = b.dataset.g as Guide;
        drawGuides();
        return renderBody();
      case 'warn': {
        const w = warnings[Number(b.dataset.w)];
        if (w) {
          seek(w.from);
          if (dir.free) camTo(now());
        }
        return;
      }
      case 'new': {
        const taken = [...FILMS, ...kept].map((f) => f.id);
        open(newFilm(freeId('film', taken), cam()));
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
          () => {
            const nb = body.querySelector<HTMLElement>('[data-a="code"]');
            if (nb) nb.textContent = 'Copied';
          },
          () => undefined
        );
        return;
      }
      case 'send':
        void exportMp4(true);
        break;
      case 'export':
        void exportMp4();
        return;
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

  // (which keys' numbers are open, kept as the tab's drawn again)
  el.addEventListener(
    'toggle',
    (e) => {
      const det = e.target as HTMLElement;
      const id = det.dataset?.nums;
      if (!id) return;
      if ((det as HTMLDetailsElement).open) openNums.add(id);
      else openNums.delete(id);
    },
    true
  );

  el.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.dataset.a === 'lens') lens(Number(t.value));
    else if (t.dataset.a === 'roll') {
      dir.roll = Number(t.value);
      syncCamTools();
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
    if (t.dataset.a === 'place') {
      goPlace(v);
      t.value = '';
      return;
    }
    if (t.dataset.a === 'path') {
      showPath = t.checked;
      return tick();
    }
    if (t.dataset.a === 'movekind') {
      moveKind = v as Move;
      return;
    }
    if (t.dataset.a === 'movesize') {
      moveSize = n || 1;
      return;
    }
    if (t.dataset.a === 'psel') {
      propSel = v;
      drawTimeline();
      drawProps();
      return renderBody();
    }
    const prop = curProp();
    if (prop && t.dataset.pf === 'name') return commit(setProp(film, prop.id, { name: v }));
    if (t.dataset.a === 'frame') {
      frameSel = v;
      return;
    }
    if (t.dataset.a === 'rcar') {
      rideSel = v;
      return;
    }
    if (t.dataset.a === 'ringcam') {
      ringSel = v;
      return;
    }
    if (t.dataset.a === 'rangecam') {
      rangeSel = v;
      return;
    }
    if (t.dataset.a === 'racecam') {
      raceSel = v;
      return;
    }
    if (t.dataset.f === 'kcourse') return commit(setRace(film, { course: v as Course2Id }));
    if (t.dataset.f === 'kkart') return commit(setRace(film, { kart: v as KartId }));
    if (t.dataset.f === 'kpaint') return commit(setRace(film, { paint: v as PaintId }));
    if (t.dataset.f === 'kat') return has && commit(setRace(film, { at: n }));
    if (t.dataset.f === 'kcut') return commit(raceAt(film, index, v.trim() === '' ? undefined : n));
    if (t.dataset.kg === 'slow') return commit(setRace(film, { slow: t.checked }));
    if (t.dataset.kg === 'costars') return commit(setRace(film, { costars: t.checked }));
    if (t.dataset.f === 'rgun') return commit(setRange(film, { gun: v as WeaponId }));
    if (t.dataset.f === 'rat') return has && commit(setRange(film, { at: n }));
    if (t.dataset.f === 'rclock') return has && commit(setRange(film, { clock: n }));
    if (t.dataset.rg === 'slow') return commit(setRange(film, { slow: t.checked }));
    if (t.dataset.rg === 'fx') return commit(setRange(film, { fx: t.checked }));
    if (t.dataset.rg === 'costars') return commit(setRange(film, { costars: t.checked }));
    if (t.dataset.f === 'ffoe') return commit(setFight(film, { foe: v as BotLevel }));
    if (t.dataset.f === 'fstyle') return commit(setFight(film, { style: v as StyleId }));
    if (t.dataset.f === 'fat') return has && commit(setFight(film, { at: n }));
    if (t.dataset.fg === 'slow') return commit(setFight(film, { slow: t.checked }));
    if (t.dataset.fg === 'crowd') return commit(setFight(film, { crowd: t.checked }));
    if (t.dataset.fg === 'fx') return commit(setFight(film, { fx: t.checked }));
    if (t.dataset.fg === 'costars') return commit(setFight(film, { costars: t.checked }));
    if (t.dataset.a === 'xsize') {
      if (v in EXPORT_SIZES) xsize = v as ExportSize;
      return;
    }
    if (t.dataset.f === 'flyat') {
      flyAt = n;
      return;
    }
    if (t.dataset.a === 'look') return commit(setLook(film, v === 'kept' ? (film.look ?? null) : lookFor(v)));
    if (prop && t.dataset.f === 'seen') return v !== 'set' && commit(seenIn(film, prop.id, v === '' ? null : index, Number(v) || 0));
    if (prop && t.dataset.f === 'who') return commit(setWho(film, prop.id, (WHO.includes(v as Who) ? v : 'degen') as Who));
    if (prop && t.dataset.f === 'pmodel') return commit(setProp(film, prop.id, { model: v as PropModel }));
    if (prop && t.dataset.f === 'ppaint') return commit(setProp(film, prop.id, { paint: v as PaintId }));
    if (prop && t.dataset.pk) {
      const k = Number(t.dataset.k);
      const f = t.dataset.pk;
      if (f === 'stop') return commit(setPropKey(film, prop.id, k, { stop: t.checked || undefined }));
      if (f === 'act') return commit(setPropKey(film, prop.id, k, { act: ACTS.includes(v as Act) ? (v as Act) : undefined }));
      if (f === 'moment') {
        const m = FILM_MOMENTS.includes(v as FilmMoment) ? (v as FilmMoment) : null;
        const key = prop.keys[k];
        // (two together: with whoever's nearest, to change after)
        if (isPaired(m ?? undefined)) {
          const g = pairKey(film, prop.id, k, m as PairMoment);
          if (g === film) toast('Add someone on foot first');
          return commit(g);
        }
        // (one at a thing: the thing it was at, else the picture's middle; a vault: the solids round him)
        const on = m && AT_THINGS.includes(m) ? (key?.on ?? middle() ?? undefined) : undefined;
        const near = key ? SOLID_GRID.near(key.x, key.z, 2, []) : [];
        const g = momentKey(film, prop.id, k, m, on, near);
        if (g === film) toast(m === 'vault' ? 'Nothing low ahead to vault' : 'No moment there');
        return commit(g);
      }
      if (f === 'lookat') return commit(v ? lookAtKey(film, prop.id, k, v) : momentKey(film, prop.id, k, 'look', middle() ?? undefined));
      if (f === 'pair' && isPaired(prop.keys[k]?.moment)) return commit(pairKey(film, prop.id, k, prop.keys[k].moment as PairMoment, v));
      if (f === 'with') return commit(walkWith(film, prop.id, k, v || null, prop.keys[k]?.with?.side ?? 'left'));
      if (f === 'side' && prop.keys[k]?.with) return commit(walkWith(film, prop.id, k, prop.keys[k].with!.id, (WITH_SIDES.includes(v as WithSide) ? v : 'left') as WithSide));
      if (f === 'lift') return commit(setPropKey(film, prop.id, k, { lift: has ? n : 0 }));
      if (!has) return;
      return commit(setPropKey(film, prop.id, k, { [f]: n }));
    }
    if (t.dataset.kf) {
      const k = Number(t.dataset.k);
      const key = shot.keys[k];
      if (!key) return;
      sel = { shot: index, k };
      const f = t.dataset.kf;
      if (f === 'at') return has && commit(moveKey(film, index, k, n));
      if (f === 'stop') return commit(setKey(film, index, k, { stop: t.checked || undefined }));
      if (f === 'fov' || f === 'roll') return commit(setKey(film, index, k, { [f]: has && (f === 'fov' || n !== 0) ? n : undefined }));
      if (!has) return;
      const xyz = (a: V3, axis: string): V3 => a.map((x, j) => (j === 'xyz'.indexOf(axis) ? Math.round(n * 100) / 100 : x)) as V3;
      return commit(setKey(film, index, k, f[0] === 'p' ? { pos: xyz(key.pos, f[1]) } : { target: xyz(key.target, f[1]) }));
    }
    if (t.dataset.ff) {
      const f = t.dataset.ff;
      if (f === 'name') return commit({ ...film, name: cleanText(v) || film.name });
      if (f === 'night') return commit({ ...film, night: t.checked });
      if (f === 'rain') {
        const { rain: _, ...rest } = film;
        return commit(t.checked ? { ...film, rain: true } : rest);
      }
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
      case 'time':
        return commit(setShot(film, index, { time: v ? (v as SkyTime) : undefined }));
      case 'rain':
        return commit(setShot(film, index, { rain: v === 'rain' ? true : v === 'dry' ? false : undefined }));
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
        // (leaning: riding with its pitch and bank too, an aircraft's cockpit)
        return shot.follow && follow(index, { subject: shot.follow.subject, how: v === 'aim' ? 'aim' : 'ride', ...(v === 'lean' ? { lean: true } : {}) });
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

  // The timeline: a press or a drag puts the playhead there; a key drags in time, a shot's end drags its length; the
  // arrow keys step a frame (Shift: a second)
  type Drag = { kind: 'scrub' } | { kind: 'key'; i: number; k: number; base: Film; len: number; moved: boolean } | { kind: 'edge'; i: number; base: Film; len: number };
  let drag: Drag | null = null;
  const atX = (x: number, len = filmLength(film)) => {
    const r = tl.getBoundingClientRect();
    return ((x - r.left) / r.width) * len;
  };
  tl.addEventListener('pointerdown', (e) => {
    tl.setPointerCapture(e.pointerId);
    const t = e.target as HTMLElement;
    if (t.dataset.key) {
      const [i, k] = t.dataset.key.split(':').map(Number);
      sel = { shot: i, k };
      drag = { kind: 'key', i, k, base: film, len: filmLength(film), moved: false };
      drawTimeline();
      drawPath();
      return;
    }
    if (t.dataset.edge) {
      drag = { kind: 'edge', i: Number(t.dataset.edge), base: film, len: filmLength(film) };
      return;
    }
    drag = { kind: 'scrub' };
    seek(atX(e.clientX));
  });
  tl.addEventListener('pointermove', (e) => {
    if (!drag || !tl.hasPointerCapture(e.pointerId)) return;
    if (drag.kind === 'scrub') return seek(atX(e.clientX));
    const startI = drag.base.shots.slice(0, drag.i).reduce((s, x) => s + x.dur, 0);
    const at = atX(e.clientX, drag.len) - startI;
    if (drag.kind === 'key') {
      const s = drag.base.shots[drag.i];
      if (drag.k === 0 || drag.k === s.keys.length - 1) return;
      drag.moved = true;
      preview(moveKey(drag.base, drag.i, drag.k, at));
    } else preview(setDur(drag.base, drag.i, at));
  });
  const endDrag = (e: PointerEvent) => {
    if (!drag) return;
    if (tl.hasPointerCapture(e.pointerId)) tl.releasePointerCapture(e.pointerId);
    const was = drag;
    drag = null;
    if (was.kind === 'key' && !was.moved) return goKey(was.i, was.k);
    if (was.kind !== 'scrub') commit(film, was.base);
  };
  tl.addEventListener('pointerup', endDrag);
  tl.addEventListener('pointercancel', endDrag);
  tl.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      e.stopPropagation();
      seek(now() + (e.key === 'ArrowLeft' ? -FRAME : FRAME) * (e.shiftKey ? FILM_FPS : 1));
    }
  });

  // Picking the aim: the next press on the picture (first, before the City view's own drag takes it)
  const onPick = (e: PointerEvent) => {
    if (!picking || e.button !== 0) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const p = pickAt(e.clientX, e.clientY);
    const mode = picking;
    const prop = curProp();
    if (mode !== 'route') endPick();
    if (mode === 'aim' && p) {
      dir.aim = p;
      d.target.set(...p);
    } else if (mode === 'route' && p && prop) {
      // (the first point at the playhead; then each on from the last at the route's speed)
      commit(routeTo(film, prop.id, propPt(p, prop.kind), speedOf(prop), routeFirst ? now() : undefined));
      routeFirst = false;
    } else if (mode === 'put' && p && prop) commit(putPropKey(film, prop.id, { at: now(), ...propPt(p, prop.kind) }));
    else if (mode === 'on' && p && prop) {
      const m = prop.keys[momentK]?.moment;
      if (m) commit(momentKey(film, prop.id, momentK, m, p));
    }
    syncCamTools();
  };
  d.canvas.addEventListener('pointerdown', onPick, true);
  // Alt and the wheel: the lens (first, before the City view's zoom)
  const onWheel = (e: WheelEvent) => {
    if (!e.altKey || !dir.free || playing) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    lens(d.camera.fov + Math.sign(e.deltaY) * 2);
  };
  d.host.addEventListener('wheel', onWheel, { capture: true, passive: false });
  const onResize = () => drawGuides();
  addEventListener('resize', onResize);

  // The keys (first: the city's own would open its menus, hidden behind the editor)
  const onKey = (e: KeyboardEvent) => {
    // (nothing while a film's being exported but its Cancel: Esc)
    if (exporting) {
      if (e.key !== 'Escape') e.stopImmediatePropagation(), e.preventDefault();
      return;
    }
    if (typing(e.target)) return;
    if (e.ctrlKey || e.metaKey) {
      if (e.code === 'KeyZ' || e.code === 'KeyY') {
        e.preventDefault();
        if (e.code === 'KeyY' || e.shiftKey) stepOn();
        else stepBack();
      }
      return;
    }
    if (e.altKey) return;
    const act: Record<string, () => void> = {
      KeyK: keyHere,
      KeyP: play,
      KeyF: toggleCam,
      KeyL: () => lockAim(!dir.aim),
      KeyG: () => {
        guide = GUIDES[(GUIDES.indexOf(guide) + 1) % GUIDES.length];
        drawGuides();
        if (tab === 'camera') renderBody();
      },
      Minus: () => lens(d.camera.fov - 2),
      Equal: () => lens(d.camera.fov + 2),
      Digit1: () => setSpeed(0),
      Digit2: () => setSpeed(1),
      Digit3: () => setSpeed(2),
      Digit4: () => setSpeed(3),
      Comma: () => seek(now() - FRAME),
      Period: () => seek(now() + FRAME),
      BracketLeft: prevCut,
      BracketRight: nextCut,
      Escape: () => {
        if (picking) {
          endPick();
          syncCamTools();
        } else pause();
      },
    };
    const a = act[e.code];
    if (a) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat || /^(Comma|Period|Minus|Equal)$/.test(e.code)) a();
      return;
    }
    // (flying's keys go through; the rest of the city's are held back)
    if (!keyDir(e.code) && /^(Key|Digit)/.test(e.code) && !el.contains(e.target as Node)) e.stopImmediatePropagation();
  };
  addEventListener('keydown', onKey, true);

  let raf = 0;
  let lastFov = 0;
  const loop = () => {
    raf = requestAnimationFrame(loop);
    if (playing || shownFilm !== film || (dir.ready && !wasReady)) tick();
    // (the lens changed by the wheel or a key: the readout with it)
    if (d.camera.fov !== lastFov) {
      lastFov = d.camera.fov;
      syncCamTools();
    }
  };
  raf = requestAnimationFrame(loop);

  function close() {
    cancelAnimationFrame(raf);
    removeEventListener('keydown', onKey, true);
    removeEventListener('resize', onResize);
    d.canvas.removeEventListener('pointerdown', onPick, true);
    d.host.removeEventListener('wheel', onWheel, { capture: true });
    endPick();
    d.scene.remove(overlay);
    for (const o of [pathCur, pathRest, keyDots, frustum, propCur, propRest, propDots]) {
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    }
    dir.stop();
    d.use(null);
    el.remove();
    guides.remove();
    pickNote.remove();
    style.remove();
  }

  render();
  return { close };
}
