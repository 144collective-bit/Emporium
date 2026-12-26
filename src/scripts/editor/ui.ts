/*
 * The video editor's screen (`?editor`, docs/editor-plan.md): its files, the picture, the channels and the clips on
 * them. In the arcade kit. The rules are cut.ts's; each change is a new cut (`commit`), kept in the browser as you go.
 * Its own chunk, loaded with nothing of the city.
 */
import { addChannel, addClip, addMedia, addMusic, addTitle, beatsIn, beatsOn, before, channelName, channelOf, clipOf, clipsOn, clock, closeGaps, copyClip, dropChannel, dropMedia, edgeFrom, end, FADE_MAX, fits, FPS, JOIN, joinAll, joinAs, joinedTo, joinOf, JOINS, lengthOf, lookAll, MAX_CHANNELS, mediaOf, moveClip, nameOf, newCut, picturesEnd, removeClip, setChannel, setClip, SHAPES, SIZES, sizeOf, snap, splitClip, splitSound, trimClip, type Clip, type Cut, type JoinKind, type Shape, type Size } from './cut';
import { cleanLook, LOOK_KEYS, lookOf, LOOKS, NO_LOOK, presetOf, PRESETS, type LookKey, type Preset } from './effects';
import { canFx } from './fx';
import { CantOpen, openFile, readFaces, type Opened } from './media';
import { PEAKS } from './mix';
import { createPlayer } from './player';
import { TITLE_COLOURS, TITLE_LOOKS, TITLE_PLACES, TITLE_SIZE, type Title, type TitleColour } from './title';
import { fileName, openProject, packProject, PROJECT_EXT } from './project';
import { SECS, TRACKS, trackOf } from '../music/tracks';
import { filmsSent, filmTaken, keepCut, keepFile, keptCut, keptFile, onlyFiles } from './store';

const UNDO = 100;
/** How near an edge snaps (px); the timeline's scale (px a second) */
const NEAR = 9;
const ZOOM = { min: 1.5, max: 320, step: 1.5 };
/** A clip's picture is never drawn wider than this (px), however far it's zoomed in */
const FACE_MAX = 4096;
const ACCEPT = 'video/*,audio/*,image/*,.mov,.mkv,.m4a,.flac';

const CSS = `
.mk.ved { position: fixed; inset: 0; z-index: 200; width: auto; clip-path: none; animation: none; transform: none; font-size: 13px; --head: 74px; }
.mk.ved::before { inset: 0; clip-path: none; }
.ved .mk-bar { padding: 10px 14px 8px; gap: 8px; }
.ved .mk-title { font-size: 21px; }
.ved .mk-btn { min-height: 36px; padding: 7px 11px 10px; font-size: 12px; }
.ved .mk-btn.is-on { --fill: var(--m-coin); --base: var(--m-coin-low); color: #0c0d10; }
.ved-main { display: grid; grid-template-columns: 320px minmax(0, 1fr); flex: 1 1 0; min-height: 0; border-top: 2px solid var(--m-edge); }
.ved-side { display: flex; flex-direction: column; min-height: 0; border-right: 2px solid var(--m-edge); }
.ved-side .mk-tabs { margin: 0; padding: 0 6px; }
.ved-side .mk-tabs::after { display: none; }
.ved-side .mk-tabs button { flex: 1; padding: 10px 6px 11px; }
.ved-side .mk-tabs button[aria-selected="true"] { box-shadow: inset 0 -4px var(--m-coin); }
.ved-side .mk-body { padding: 12px; }
.ved-view { display: flex; flex-direction: column; min-width: 0; min-height: 0; background: #000; }
.ved-pic { position: relative; flex: 1; min-height: 0; }
.ved-pic canvas { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; }
.ved-empty { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; gap: 10px; padding: 12px; margin: 0; color: var(--m-dim); text-align: center; }
.ved-empty[hidden] { display: none; }
.ved-play { display: flex; align-items: center; justify-content: center; gap: 6px; padding: 7px 10px; background: var(--m-cab); }
.ved-play .mk-btn { min-width: 44px; }
.ved-clock { min-width: 15ch; margin: 0; color: var(--m-coin); font: 700 13px/1 var(--font-mono); text-align: center; white-space: nowrap; }
.ved-clock span { color: var(--m-dim); }
.ved-time { display: flex; flex-direction: column; flex: 0 1 auto; min-height: 0; max-height: 46%; border-top: 2px solid var(--m-edge); }
.ved-tools { display: flex; flex-wrap: wrap; gap: 5px; padding: 7px 10px; }
.ved-tools i { flex: 1; }
.ved-scroll { position: relative; overflow: auto; overscroll-behavior: contain; min-height: 0; background: #000; scrollbar-color: var(--m-edge) #0000; }
.ved-in { position: relative; min-width: 100%; }
.ved-ruler { position: sticky; top: 0; z-index: 4; height: 24px; padding-left: var(--head); background: var(--m-bezel); cursor: ew-resize; touch-action: none; }
.ved-ruler b { position: absolute; top: 0; bottom: 0; padding: 7px 0 0 5px; border-left: 1px solid var(--m-dim); color: var(--m-dim); font: 700 10px/1 var(--font-mono); pointer-events: none; white-space: nowrap; }
.ved-corner { position: absolute; inset: 0 auto 0 0; }
.ved-corner u { position: sticky; left: 0; display: block; width: var(--head); height: 24px; background: var(--m-bezel); }
.ved-row { position: relative; height: 56px; border-top: 1px solid var(--m-edge); }
.ved-row[data-kind="audio"] { height: 44px; }
.ved-row.is-off .ved-clip { opacity: 0.35; }
.ved-row.is-over { background: #ffc53114; }
.ved-head { position: sticky; left: 0; z-index: 3; display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 4px; width: var(--head); height: 100%; padding: 0 4px 0 0; background: var(--m-cab); border-right: 2px solid var(--m-edge); }
.ved-head button { min-width: 0; height: 100%; padding: 0 0 0 9px; border: 0; background: none; color: var(--m-text); font: 700 13px/1 var(--font-mono); text-align: left; cursor: pointer; }
.ved-head button.is-sel { color: var(--m-coin); box-shadow: inset 4px 0 var(--m-coin); }
.ved-head button + button { display: grid; place-items: center; width: 32px; height: 36px; padding: 0; color: var(--m-go); }
.ved-head button + button[aria-pressed="true"] { color: var(--m-hot); }
.ved-head svg { width: 18px; height: 18px; }
.ved-clip { position: absolute; top: 3px; bottom: 3px; overflow: hidden; background: #26314a; box-shadow: inset 0 0 0 1px #6d86bd; cursor: grab; touch-action: pan-x pan-y; }
.ved-row[data-kind="audio"] .ved-clip { background: #1d3a29; box-shadow: inset 0 0 0 1px var(--m-go); }
.ved-clip.is-title { background: #3d2a57; box-shadow: inset 0 0 0 1px #b58cff; }
.ved-clip canvas { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
.ved-clip span { position: absolute; left: 0; top: 0; max-width: 100%; padding: 3px 6px; overflow: hidden; background: #000a; color: #fff; font: 700 10px/1.1 var(--font-mono); text-overflow: ellipsis; white-space: nowrap; pointer-events: none; }
.ved-clip.is-sel { z-index: 1; box-shadow: inset 0 0 0 3px var(--m-coin) !important; touch-action: none; }
.ved-clip.is-sel::after { content: ""; position: absolute; inset: 0; box-shadow: inset 0 0 0 3px var(--m-coin); pointer-events: none; }
.ved-clip.is-lost { background: repeating-linear-gradient(45deg, #4a1c12 0 8px, #2a120c 8px 16px) !important; }
.ved-clip em { position: absolute; top: 0; bottom: 0; z-index: 1; width: 9px; max-width: 34%; cursor: ew-resize; }
.ved-clip em:first-of-type { left: 0; }
.ved-clip em:last-of-type { right: 0; }
.ved-clip.is-sel em { background: var(--m-coin); }
.ved-clip.is-sel span { left: 9px; }
@media (pointer: coarse) { .ved-clip em { display: none; } .ved-clip.is-sel em { display: block; width: 18px; } .ved-clip.is-sel span { left: 18px; }
  .ved-side input:not([type="range"]), .ved-side textarea { font-size: 16px; } }
.ved-now { position: absolute; top: 0; bottom: 0; z-index: 2; width: 2px; margin-left: -1px; background: var(--m-hot); pointer-events: none; }
.ved-snap { position: absolute; top: 24px; bottom: 0; z-index: 2; width: 1px; background: #fff; pointer-events: none; }
.ved-files { display: grid; gap: 6px; margin: 10px 0 0; padding: 0; list-style: none; }
.ved-files li { display: grid; grid-template-columns: 64px minmax(0, 1fr) auto auto; align-items: center; gap: 8px; padding: 5px; background: var(--m-bezel); }
.ved-files canvas { width: 64px; height: 40px; background: #000; }
.ved-files li[data-drag] { cursor: grab; }
.ved-files p { margin: 0; overflow: hidden; font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
.ved-files small { display: block; margin-top: 3px; color: var(--m-dim); font: 700 10.5px/1.3 var(--font-mono); }
.ved .ved-files .mk-btn { min-height: 34px; padding: 5px 9px 8px; }
.ved .ved-tunes li { grid-template-columns: 42px minmax(0, 1fr) auto; }
.ved .ved-tunes [data-a='hear'] { display: grid; place-items: center; }
.ved-files .mk-x { width: 34px; height: 34px; }
.ved-h { margin: 16px 0 7px; color: var(--m-coin); font: 700 11px/1 var(--font-mono); letter-spacing: 0.14em; text-transform: uppercase; }
.ved-h:first-child { margin-top: 0; }
.ved-name { margin: 0 0 4px; overflow: hidden; font-weight: 700; font-size: 14px; text-overflow: ellipsis; white-space: nowrap; }
.ved-r { display: flex; flex-wrap: wrap; gap: 6px; }
.ved-r > label { flex: 1; }
.ved-side label { display: grid; gap: 5px; min-width: 0; color: var(--m-dim); font: 700 10.5px/1 var(--font-mono); letter-spacing: 0.1em; text-transform: uppercase; }
.ved-side input:not([type="range"]), .ved-side textarea { width: 100%; min-width: 0; min-height: 38px; padding: 6px 8px; border: 2px solid var(--m-edge); border-radius: 0; background: #000; color: var(--m-text); font: 14px/1.2 var(--font-mono); letter-spacing: 0; text-transform: none; }
.ved-side :disabled { opacity: 0.45; }
.ved-fine { margin-top: 10px; }
.ved-fine summary { min-height: 32px; padding: 9px 0; color: var(--m-dim); font: 700 11px/1.2 var(--font-mono); letter-spacing: 0.1em; text-transform: uppercase; cursor: pointer; }
.ved-side textarea { display: block; min-height: 58px; resize: vertical; }
.ved-side label + label, .ved-side .ved-r + label, .ved-side label + .ved-r { margin-top: 10px; }
.ved-r > label + label { margin-top: 0; }
.ved .mk-btn.ved-ink { flex: 1; min-width: 40px; padding: 0; --fill: var(--ink); --base: var(--ink); }
.ved .mk-btn.ved-ink.is-on { outline: 3px solid var(--m-text); outline-offset: 2px; }
.ved-side input[type="range"] { width: 100%; min-height: 28px; accent-color: var(--m-coin); }
.ved-side input:focus-visible, .ved-side textarea:focus-visible, .ved-scroll :focus-visible { outline: 2px solid var(--m-coin); outline-offset: 0; }
.ved-note { position: absolute; left: 50%; bottom: 12px; z-index: 6; max-width: calc(100% - 24px); margin: 0; padding: 9px 13px; transform: translateX(-50%); background: #000e; box-shadow: inset 0 0 0 2px var(--m-coin); color: var(--m-text); font: 700 12px/1.35 var(--font-mono); text-align: center; pointer-events: none; }
.ved-ghost { position: fixed; z-index: 210; padding: 6px 9px; background: var(--m-coin); color: #0c0d10; font: 700 11px/1 var(--font-mono); pointer-events: none; }
.ved-back { position: fixed; inset: 0; z-index: 205; display: grid; place-items: center; padding: 12px; background: #07080be6; }
.mk.ved-x { position: relative; inset: auto; width: min(460px, 100%); max-height: 100%; animation: none; }
.ved-x canvas { display: block; width: 100%; height: min(259px, 40vh); object-fit: contain; background: #000; }
.ved-meter { height: 8px; margin: 10px 0 8px; background: #000; }
.ved-meter i { display: block; width: 0; height: 100%; background: var(--m-coin); }
.ved-x .mk-hint { margin-bottom: 12px; }
.ved.is-drop::after { content: "Drop files here"; position: absolute; inset: 10px; z-index: 20; display: grid; place-items: center; background: #000c; box-shadow: inset 0 0 0 4px var(--m-coin); color: var(--m-coin); font: 700 28px/1 var(--font-pixel); pointer-events: none; }
@media (max-width: 899px) {
  .ved-main { grid-template-columns: 270px minmax(0, 1fr); }
}
@media (max-width: 699px) and (orientation: portrait), (max-width: 480px) {
  .mk.ved { --head: 64px; }
  .ved .mk-bar { padding: 8px 10px 6px; gap: 5px; }
  .ved .mk-kind { display: none; }
  .ved-main { display: contents; }
  .ved-view { order: 1; flex: 0 0 34%; border-top: 2px solid var(--m-edge); }
  .ved-time { order: 2; flex: 0 1 auto; max-height: 36%; }
  .ved-side { order: 3; flex: 1 1 0; border: 0; border-top: 2px solid var(--m-edge); }
  .ved-side .mk-tabs button { padding: 8px 6px 9px; }
  .ved-play { padding: 5px 6px; gap: 4px; }
  .ved-tools { padding: 6px; gap: 4px; }
  .ved-tools .mk-btn { padding-left: 8px; padding-right: 8px; }
}
/* (a title's added from Files there) */
@media (max-width: 480px) { .ved-tools [data-a="title"] { display: none; } }
/* (the narrowest: channels are added from a channel's own panel) */
@media (max-width: 359px) { .ved-tools [data-a^="add"] { display: none; } }
@media (max-height: 500px) and (orientation: landscape) {
  .ved .mk-bar { padding: 4px 10px; }
  .ved .mk-kind { display: none; }
  .ved .mk-btn { min-height: 32px; padding: 5px 9px 8px; }
  .ved-play, .ved-tools { padding: 4px 8px; }
  .ved-side .mk-body { padding: 8px; }
  .ved-row { height: 42px; }
  .ved-row[data-kind="audio"] { height: 34px; }
}
`;

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const X = '<svg class="mk-xi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><use href="#mk-x" /></svg>';
/** Hear one of our tracks, and stop it */
const PLAY_I = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M6 3v18l15-9z" /></svg>';
const STOP_I = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M4 4h16v16H4z" /></svg>';
const icon = (d: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square" aria-hidden="true">${d}</svg>`;
const EYE = icon('<path d="M2 12c4-7 16-7 20 0-4 7-16 7-20 0z"/><path d="M12 10v4"/>');
const EYE_OFF = icon('<path d="M2 12c4-7 16-7 20 0-4 7-16 7-20 0zM4 4l16 16"/>');
const EAR = icon('<path d="M3 9v6h4l5 4V5L7 9zM16 9v6M20 7v10"/>');
const EAR_OFF = icon('<path d="M3 9v6h4l5 4V5L7 9zM16 9l5 6M21 9l-5 6"/>');
const btn = (a: string, label: string, more = '', cls = '') => `<button type="button" class="mk-btn ${cls}" data-a="${a}" ${more}>${label}</button>`;
const typing = (t: EventTarget | null) => t instanceof HTMLElement && ((t instanceof HTMLInputElement && t.type !== 'range') || t.tagName === 'TEXTAREA');
const secs = (f: number) => (f / FPS).toFixed(2);

type Tab = 'files' | 'music' | 'edit' | 'setup';
type Sel = { clip: string } | { ch: string } | null;

export async function createEditor(page: HTMLElement) {
  page.inert = true;
  document.title = 'Video editor';
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.append(style);
  const el = document.createElement('section');
  el.className = 'mk ved';
  el.setAttribute('aria-label', 'Video editor');
  el.innerHTML = `
    <header class="mk-bar">
      <div class="mk-heading"><p class="mk-kind">Video editor</p><h1 class="mk-title" data-d="title"></h1></div>
      ${btn('undo', 'Undo')}${btn('redo', 'Redo')}${btn('export', 'Export', '', 'is-main')}
      <button type="button" class="mk-x" data-a="leave" aria-label="Close the editor">${X}</button>
    </header>
    <div class="ved-main">
      <div class="ved-side">
        <div class="mk-tabs" role="tablist">${(['files', 'music', 'edit', 'setup'] as const).map((t) => `<button type="button" role="tab" data-tab="${t}">${t}</button>`).join('')}</div>
        <div class="mk-body" data-d="side" role="tabpanel"></div>
      </div>
      <div class="ved-view">
        <div class="ved-pic"><canvas data-d="pic" role="img" aria-label="The picture"></canvas><div class="ved-empty" data-d="empty"><p>Add a video, a picture or music to start.</p>${btn('pick', 'Add files', '', 'is-main')}</div></div>
        <div class="ved-play">${btn('prev', '&#8676;', 'aria-label="To the cut before"')}${btn('play', 'Play', 'data-d="play"', 'is-main')}${btn('next', '&#8677;', 'aria-label="To the next cut"')}<p class="ved-clock" data-d="clock"></p></div>
      </div>
    </div>
    <div class="ved-time">
      <div class="ved-tools">${btn('split', 'Split')}${btn('remove', 'Remove')}${btn('title', 'Title', 'aria-label="Add a title"')}${btn('snap', 'Snap', 'aria-pressed="true"', 'is-on')}<i></i>${btn('addv', '+V', 'aria-label="Add a video channel"')}${btn('adda', '+A', 'aria-label="Add a sound channel"')}${btn('out', '&minus;', 'aria-label="Zoom out"')}${btn('in', '+', 'aria-label="Zoom in"')}${btn('fit', 'Fit', 'aria-label="Show the whole cut"')}</div>
      <div class="ved-scroll" data-d="scroll"><div class="ved-in" data-d="in"><div class="ved-ruler" data-d="ruler"></div><div data-d="rows"></div><i class="ved-now" data-d="now"></i><i class="ved-snap" data-d="snap" hidden></i></div></div>
    </div>
    <p class="ved-note" data-d="note" role="status" hidden></p>
    <input type="file" data-d="pick" accept="${ACCEPT}" multiple hidden><input type="file" data-d="open" accept="${PROJECT_EXT}" hidden>`;
  document.body.append(el);
  const $ = <T extends HTMLElement>(d: string) => el.querySelector<T>(`[data-d="${d}"]`)!;
  const [side, scroll, inner, ruler, rows, nowEl, snapEl, note, clockEl, pic] = [$('side'), $('scroll'), $('in'), $('ruler'), $('rows'), $('now'), $('snap'), $('note'), $('clock'), $<HTMLCanvasElement>('pic')];

  let cut: Cut = newCut();
  let undo: Cut[] = [];
  let redo: Cut[] = [];
  let tab: Tab = 'files';
  let sel: Sel = null;
  let snapping = true;
  let size: Size = '1080p';
  /** The timeline's scale (px a second) */
  let zoom = 40;
  /** The files, opened, by their ids; the files themselves (for a project's file); the next id's number */
  const opened = new Map<string, Opened>();
  const blobs = new Map<string, Blob>();
  let nextId = 1;
  let life = new AbortController();
  let loading = 0;
  let exporting: AbortController | null = null;
  // (the title screen's own logo, the sharpest of its sizes)
  const logoEl = page.querySelector<HTMLImageElement>('img.city-start-brand, .city-start-brand img');
  const logo = logoEl?.srcset.split(',').pop()?.trim().split(' ')[0] || logoEl?.src || '';

  const player = createPlayer({
    logo,
    canvas: pic,
    cut: () => cut,
    opened: (id) => opened.get(id),
    moved(_f, on) {
      const b = $('play');
      if ((b.textContent === 'Pause') !== on) b.textContent = on ? 'Pause' : 'Play';
      paintNow(on);
    },
  });

  // ----- Saying so -----
  let noteT = 0;
  function say(text: string, ms = 3200) {
    note.textContent = text;
    note.hidden = false;
    clearTimeout(noteT);
    noteT = window.setTimeout(() => (note.hidden = true), ms);
  }

  // ----- Changes -----
  let keepT = 0;
  let cantKeep = false;
  function keep() {
    clearTimeout(keepT);
    keepT = window.setTimeout(() => void keepCut(cut).catch(lost), 300);
  }
  function lost() {
    if (cantKeep) return;
    cantKeep = true;
    say("This browser can't keep the project: use Save project in Setup", 7000);
  }
  let lastTag = '';
  let lastAt = 0;
  /** A change made: kept, and undone in one step (`tag`: a run of the same small change is one) */
  function commit(next: Cut, tag = '') {
    if (next === cut) return;
    if (!tag || tag !== lastTag || performance.now() - lastAt > 900) undo = [...undo, cut].slice(-UNDO);
    lastTag = tag;
    lastAt = performance.now();
    redo = [];
    show(next);
    keep();
  }
  function step(from: Cut[], to: Cut[]) {
    const c = from.pop();
    if (!c) return;
    to.push(cut);
    lastTag = '';
    show(c);
    keep();
  }
  function show(next: Cut, all = true) {
    cut = next;
    if (sel && ('clip' in sel ? !clipOf(cut, sel.clip) : !channelOf(cut, sel.ch))) sel = null;
    player.size(...sizeOf(cut.shape, '720p'));
    player.changed();
    paintTime();
    paintBar();
    if (all) paintSide();
  }
  function select(s: Sel) {
    sel = s;
    if (s) tab = 'edit';
    paintSide();
    paintTime();
    paintBar();
  }
  const theClip = () => (sel && 'clip' in sel ? clipOf(cut, sel.clip) : undefined);

  // ----- Painting -----
  const X_ = (f: number) => (f / FPS) * zoom;
  const F_ = (px: number) => (px / zoom) * FPS;
  const head = () => parseFloat(getComputedStyle(el).getPropertyValue('--head')) || 74;

  function paintBar() {
    $('title').textContent = cut.name;
    const on = (a: string, ok: boolean) => el.querySelectorAll<HTMLButtonElement>(`.mk-bar [data-a="${a}"], .ved-tools [data-a="${a}"]`).forEach((b) => (b.disabled = !ok));
    on('undo', undo.length > 0);
    on('redo', redo.length > 0);
    on('export', cut.clips.length > 0);
    on('remove', !!theClip());
    on('split', cut.clips.length > 0);
    for (const [a, k] of [['addv', 'video'], ['adda', 'audio']]) on(a, cut.channels.filter((c) => c.kind === k).length < MAX_CHANNELS);
    $('empty').hidden = cut.media.length > 0 || cut.clips.length > 0 || loading > 0;
  }
  let shownNow = '';
  function paintNow(follow = false) {
    const f = player.frame;
    const x = head() + X_(f);
    nowEl.style.left = `${x}px`;
    const text = `${clock(f)}<span> / ${clock(lengthOf(cut))}</span>`;
    if (text !== shownNow) clockEl.innerHTML = shownNow = text;
    if (follow && !drag && (x > scroll.scrollLeft + scroll.clientWidth - 40 || x < scroll.scrollLeft + head())) scroll.scrollLeft = x - head() - 20;
  }

  const faces = new Map<string, { el: HTMLElement; key: string }>();
  /** How much of a file's faces are in, so a clip's drawn again as more come */
  const grown = new Map<string, number>();
  function paintFace(c: Clip, canvas: HTMLCanvasElement, w: number, h: number) {
    const m = mediaOf(cut, c.media);
    const o = opened.get(c.media);
    canvas.width = Math.max(1, Math.min(FACE_MAX, Math.round(w)));
    canvas.height = Math.max(1, Math.round(h));
    const g = canvas.getContext('2d')!;
    const k = canvas.width / c.len;
    if (o && m) paintFilm(c, o, m.w / Math.max(1, m.h), g, k);
    // (its fades: what's lost at each end; its joins: a slope up into it, and out)
    const a = joinOf(cut, c);
    const b = joinedTo(cut, c);
    const H = canvas.height;
    const slope = (from: number, to: number, colour: string) => {
      g.fillStyle = colour;
      g.beginPath();
      g.moveTo(from, 0);
      g.lineTo(to, 0);
      g.lineTo(from, H);
      g.fill();
    };
    const JOIN_INK: Record<JoinKind, string> = { cross: '#00e5ffb0', black: '#000d', white: '#fffd', slide: '#ffc531b0', whip: '#ffc531b0', zoom: '#ff5a36b0', flash: '#fffd', glitch: '#ff4fd8b0' };
    if (a) slope(0, a.half * k, JOIN_INK[a.kind]);
    else if (c.fadeIn) slope(0, c.fadeIn * k, '#000a');
    if (b) slope(canvas.width, canvas.width - b.half * k, JOIN_INK[b.kind]);
    else if (c.fadeOut) slope(canvas.width, canvas.width - c.fadeOut * k, '#000a');
    // (its beats, while they're far enough apart to see)
    const beats = c.beats ? beatsOf(c.media) : [];
    if (beats.length > 1 && (beats[1] - beats[0]) * FPS * k > 3) {
      g.fillStyle = '#ffc531';
      for (const s of beats) g.fillRect(Math.round((s * FPS - c.from) * k), 0, Math.max(1, Math.min(2, k)), H);
    }
  }
  const beatsOf = (id: string): readonly number[] => beatsIn(mediaOf(cut, id)) ?? opened.get(id)?.beats ?? [];
  function paintFilm(c: Clip, o: Opened, shape: number, g: CanvasRenderingContext2D, k: number) {
    const { canvas } = g;
    const kind = channelOf(cut, c.ch)?.kind;
    if (kind === 'video' && o.thumbs.length) {
      const tw = canvas.height * shape || canvas.height;
      for (let x = 0; x < canvas.width; x += tw) {
        const t = (c.from + x / k) / FPS;
        let best = o.thumbs[0];
        for (const th of o.thumbs) if (th.at <= t + 0.05) best = th;
        g.drawImage(best.pic, x, 0, tw, canvas.height);
      }
    }
    if (o.peaks && !c.mute) {
      const H = kind === 'video' ? canvas.height * 0.36 : canvas.height;
      if (kind === 'video') {
        g.fillStyle = '#000a';
        g.fillRect(0, canvas.height - H, canvas.width, H);
      }
      g.fillStyle = '#7bd88f';
      for (let x = 0; x < canvas.width; x++) {
        const a = Math.floor(((c.from + x / k) / FPS) * PEAKS);
        const b = Math.max(a + 1, Math.floor(((c.from + (x + 1) / k) / FPS) * PEAKS));
        let v = 0;
        for (let i = a; i < b && i < o.peaks.length; i++) v = Math.max(v, o.peaks[i]);
        const p = Math.max(1, (v / 255) * H * 0.92 * Math.min(1, c.vol));
        g.fillRect(x, kind === 'video' ? canvas.height - p : (H - p) / 2, 1, p);
      }
    }
  }
  let rowsKey = '';
  function paintTime() {
    const len = lengthOf(cut);
    const h = head();
    const wide = Math.max(scroll.clientWidth - h, X_(len) + 160);
    inner.style.width = `${h + wide}px`;
    // (a mark at least 64 px apart, on a round number)
    const gap = [1, 2, 5, 10, 15, 30, 60, 120].find((s) => s * zoom >= 64) ?? 300;
    let marks = '<span class="ved-corner"><u></u></span>';
    for (let s = 0; s * zoom < wide; s += gap) marks += `<b style="left:${h + s * zoom}px">${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}</b>`;
    ruler.innerHTML = marks;
    const key = JSON.stringify([cut.channels, sel && 'ch' in sel ? sel.ch : '']);
    if (key !== rowsKey) {
      rowsKey = key;
      faces.clear();
      rows.innerHTML = cut.channels
        .map((c) => {
          const name = channelName(cut, c.id);
          const off = c.kind === 'video' ? c.hide : c.mute;
          return `<div class="ved-row${off ? ' is-off' : ''}" data-row="${c.id}" data-kind="${c.kind}"><div class="ved-head"><button type="button" data-ch="${c.id}" class="${sel && 'ch' in sel && sel.ch === c.id ? 'is-sel' : ''}" aria-label="Channel ${name}">${name}</button><button type="button" data-off="${c.id}" aria-pressed="${off}" aria-label="${c.kind === 'video' ? 'Hide' : 'Mute'} ${name}">${c.kind === 'video' ? (off ? EYE_OFF : EYE) : off ? EAR_OFF : EAR}</button></div></div>`;
        })
        .join('');
    }
    const live = new Set<string>();
    for (const c of cut.clips) {
      const name = nameOf(cut, c);
      const row = rows.querySelector<HTMLElement>(`[data-row="${c.ch}"]`);
      if (!row) continue;
      live.add(c.id);
      let f = faces.get(c.id);
      if (!f) {
        const d = document.createElement('div');
        d.className = `ved-clip${c.title ? ' is-title' : ''}`;
        d.dataset.clip = c.id;
        d.tabIndex = 0;
        d.setAttribute('role', 'button');
        d.innerHTML = '<canvas></canvas><span></span><em data-edge="start"></em><em data-edge="end"></em>';
        faces.set(c.id, (f = { el: d, key: '' }));
      }
      if (f.el.parentElement !== row) row.append(f.el);
      const w = Math.max(3, X_(c.len));
      f.el.style.left = `${h + X_(c.at)}px`;
      f.el.style.width = `${w}px`;
      const chosen = !!sel && 'clip' in sel && sel.clip === c.id;
      f.el.classList.toggle('is-sel', chosen);
      f.el.classList.toggle('is-lost', !c.title && !opened.has(c.media) && !loading);
      f.el.setAttribute('aria-pressed', String(chosen));
      f.el.setAttribute('aria-label', `${name}, ${channelName(cut, c.ch)}, ${clock(c.at)} to ${clock(end(c))}`);
      const k = JSON.stringify([c.media, c.from, c.len, c.mute, c.vol, Math.round(w), row.dataset.kind, grown.get(c.media) ?? 0, name, c.fadeIn, c.fadeOut, [joinOf(cut, c), joinedTo(cut, c)].map((j) => j && [j.kind, j.half]), c.beats && beatsOf(c.media).length]);
      if (k === f.key) continue;
      f.key = k;
      f.el.querySelector('span')!.textContent = name;
      paintFace(c, f.el.querySelector('canvas')!, w, row.clientHeight - 6);
    }
    for (const [id, f] of faces)
      if (!live.has(id)) {
        f.el.remove();
        faces.delete(id);
      }
    paintNow();
  }

  const vol = (a: string, v: number) => `<label><span>Volume <span data-d="volN">${Math.round(v * 100)}%</span></span><input type="range" min="0" max="200" step="5" value="${Math.round(v * 100)}" data-f="${a}" aria-label="Volume"></label>`;
  const pick = <K extends string>(a: string, of: Record<K, string>, on: K | '') => `<div class="ved-r">${(Object.keys(of) as K[]).map((k) => btn(a, of[k], `data-v="${k}" aria-pressed="${on === k}"`, on === k ? 'is-on' : '')).join('')}</div>`;
  const num = (f: string, label: string, frames: number, max: number, min = 0, off = false) => `<label>${label} (s)<input type="number" inputmode="decimal" min="${min}" max="${secs(max)}" step="0.1" value="${secs(frames)}" data-f="${f}"${off ? ' disabled' : ''}></label>`;
  const JOIN_NAMES: Record<JoinKind | 'none', string> = { none: 'None', ...(Object.fromEntries(Object.entries(JOINS).map(([k, j]) => [k, j.name])) as Record<JoinKind, string>) };
  const PRESET_NAMES = Object.fromEntries(Object.entries(PRESETS).map(([k, p]) => [k, p.name])) as Record<Preset, string>;
  /** The look's own sliders, left open or shut */
  let fine = false;
  const lookPanel = (c: Clip) => `
          <h2 class="ved-h">Effects</h2>${pick('preset', PRESET_NAMES, presetOf(c.look))}
          <details class="ved-fine"${fine ? ' open' : ''}><summary>Fine tune</summary>${LOOK_KEYS.map((k) => {
            const v = Math.round((c.look ?? NO_LOOK)[k] * 100);
            return `<label><span>${LOOKS[k].name} <span data-n="${k}">${v}</span></span><input type="range" min="${LOOKS[k].both ? -100 : 0}" max="100" step="1" value="${v}" data-look="${k}" aria-label="${LOOKS[k].name}"></label>`;
          }).join('')}</details>
          <div class="ved-r" style="margin-top:10px">${btn('lookall', 'Use on whole channel')}</div>`;
  const titlePanel = (t: Title) => `
          <h2 class="ved-h">Title</h2>
          <label>Words<textarea rows="2" maxlength="120" data-f="text"${t.look === 'logo' ? ' disabled' : ''}>${esc(t.text)}</textarea></label>
          <label>Small line<input maxlength="120" value="${esc(t.sub)}" data-f="sub"></label>
          <h2 class="ved-h">Look</h2>${pick('look', TITLE_LOOKS, t.look)}
          <h2 class="ved-h">Colour</h2><div class="ved-r">${(Object.keys(TITLE_COLOURS) as TitleColour[]).map((k) => btn('colour', '', `data-v="${k}" aria-label="${k}" aria-pressed="${t.colour === k}" style="--ink:${TITLE_COLOURS[k]}"`, `ved-ink${t.colour === k ? ' is-on' : ''}`)).join('')}</div>
          <h2 class="ved-h">Place</h2>${pick('place', TITLE_PLACES, t.place)}
          <label style="margin-top:12px"><span>Size <span data-d="volN">${Math.round(t.size * 100)}%</span></span><input type="range" min="${TITLE_SIZE.min * 100}" max="${TITLE_SIZE.max * 100}" step="5" value="${Math.round(t.size * 100)}" data-f="size" aria-label="Size"></label>`;
  /** Pressed in the panel: what's under the finger isn't swapped before it's let go, so the press lands */
  let pressing = false;
  let paintLater = false;
  side.addEventListener('pointerdown', () => (pressing = true), true);
  for (const t of ['pointerup', 'pointercancel'])
    addEventListener(t, () => {
      if (!pressing) return;
      setTimeout(() => {
        pressing = false;
        if (paintLater) paintSide();
      });
    }, true);
  function paintSide() {
    paintLater = pressing;
    if (pressing) return;
    for (const b of el.querySelectorAll<HTMLElement>('[data-tab]')) b.setAttribute('aria-selected', String(b.dataset.tab === tab));
    if (tab === 'files') {
      side.innerHTML = `
        <div class="ved-r">${btn('pick', 'Add files', '', 'is-main')}${btn('title', 'Add title')}</div>
        ${cut.media.length ? `<ul class="ved-files">${cut.media.map((m) => `<li data-media="${m.id}"${opened.has(m.id) ? ' data-drag' : ''}><canvas width="128" height="80"></canvas><p title="${esc(m.name)}">${esc(m.name)}<small>${m.kind === 'image' ? 'Picture' : `${m.kind === 'video' ? 'Video' : 'Sound'} · ${clock(m.len)}`}</small></p>${btn('put', 'Add', `data-m="${m.id}" aria-label="Add ${esc(m.name)} to the timeline"${opened.has(m.id) ? '' : ' disabled'}`)}<button type="button" class="mk-x" data-a="drop" data-m="${m.id}" aria-label="Take ${esc(m.name)} out">${X}</button></li>`).join('')}</ul>` : ''}
        <p class="mk-hint">${loading ? 'Opening files…' : 'MP4, MOV, WebM, MP3, WAV, M4A and pictures. Nothing is uploaded: it all stays on this device. Use music you have the rights to.'}</p>`;
      for (const li of side.querySelectorAll<HTMLElement>('[data-media]')) {
        const o = opened.get(li.dataset.media!);
        const m = mediaOf(cut, li.dataset.media!)!;
        const cv = li.querySelector('canvas')!;
        const g = cv.getContext('2d')!;
        const t = o?.thumbs[Math.floor(o.thumbs.length / 3)];
        if (t) {
          const k = Math.min(cv.width / t.pic.width, cv.height / t.pic.height);
          g.drawImage(t.pic, (cv.width - t.pic.width * k) / 2, (cv.height - t.pic.height * k) / 2, t.pic.width * k, t.pic.height * k);
        } else if (m.kind === 'audio' && o?.peaks) {
          g.fillStyle = '#7bd88f';
          for (let x = 0; x < cv.width; x += 3) {
            const p = (o.peaks[Math.floor((x / cv.width) * o.peaks.length)] / 255) * cv.height * 0.9;
            g.fillRect(x, (cv.height - p) / 2, 2, Math.max(1, p));
          }
        }
      }
    } else if (tab === 'music') {
      const cutLong = picturesEnd(cut);
      const long = musicSecs();
      side.innerHTML = `
        <h2 class="ved-h">Length</h2><div class="ved-r">${([0, 15, 30, 60] as const).map((n) => btn('mlen', n ? `${n}s` : 'Video', `data-v="${n}" aria-pressed="${tuneLen === n}"`, tuneLen === n ? 'is-on' : '')).join('')}</div>
        <p class="mk-hint">${tuneLen ? '' : cutLong ? `As long as your video: ${clock(Math.round(long * FPS))}. ` : 'No video yet, so 0:30. '}Each one starts, builds and ends in the time it has.</p>
        <ul class="ved-files ved-tunes">${TRACKS.map((t) => {
          const busy = tuneWork?.id === t.id;
          const on = tunePlaying === t.id;
          return `<li data-tune="${t.id}">${btn('hear', on ? STOP_I : PLAY_I, `data-t="${t.id}" aria-pressed="${on}" aria-label="${on ? 'Stop' : 'Hear'} ${t.name}"`, on ? 'is-on' : '')}<p>${t.name}<small>${busy ? `Making it ${tuneWork!.k}%` : t.mood}</small></p>${btn('madd', 'Add', `data-t="${t.id}" aria-label="Add ${t.name} to the timeline"`)}</li>`;
        }).join('')}</ul>
        <p class="mk-hint">The city's own music, made on this device. It goes under your video from the start, with its beats marked to cut on.</p>`;
    } else if (tab === 'edit') {
      const c = theClip();
      const ch = sel && 'ch' in sel ? channelOf(cut, sel.ch) : undefined;
      if (c) {
        const m = mediaOf(cut, c.media);
        const touching = before(cut, c);
        const onVideo = channelOf(cut, c.ch)?.kind === 'video';
        side.innerHTML = `
          <h2 class="ved-h">Clip on ${channelName(cut, c.ch)}</h2><p class="ved-name" data-d="cname">${esc(nameOf(cut, c))}</p>
          <div class="ved-r"><label>Start (s)<input type="number" inputmode="decimal" min="0" step="0.1" value="${secs(c.at)}" data-f="at"></label><label>Length (s)<input type="number" inputmode="decimal" min="0.04" step="0.1" value="${secs(c.len)}" data-f="len"></label></div>
          <div class="ved-r" style="margin-top:10px">${btn('copy', 'Copy')}${btn('close', 'Remove and close up')}</div>
          ${c.title ? titlePanel(c.title) : ''}
          <h2 class="ved-h">Fades</h2><div class="ved-r">${num('fadeIn', 'In', c.fadeIn, FADE_MAX, 0, !!joinOf(cut, c))}${num('fadeOut', 'Out', c.fadeOut, FADE_MAX, 0, !!joinedTo(cut, c))}</div>
          <h2 class="ved-h">Join to the clip before</h2>${touching ? `${pick('join', JOIN_NAMES, c.join?.kind ?? 'none')}${c.join ? `<div class="ved-r" style="margin-top:10px">${num('joinLen', 'Join length', c.join.len, JOIN.max, 0.27)}</div>` : ''}` : '<p class="mk-hint">Drag it up against another clip to join them.</p>'}
          ${onVideo && !c.title ? `<h2 class="ved-h">Picture</h2><div class="ved-r">${btn('whole', 'Whole', `aria-pressed="${c.fit === 'whole'}"`, c.fit === 'whole' ? 'is-on' : '')}${btn('fill', 'Fill frame', `aria-pressed="${c.fit === 'fill'}"`, c.fit === 'fill' ? 'is-on' : '')}</div>` : ''}
          ${onVideo ? lookPanel(c) : ''}
          ${m?.sound ? `<h2 class="ved-h">Sound</h2>${vol('vol', c.vol)}<div class="ved-r" style="margin-top:8px">${btn('mute', c.mute ? 'Sound off' : 'Sound on', `aria-pressed="${!c.mute}"`, c.mute ? '' : 'is-on')}${onVideo && !c.mute ? btn('off', 'Split sound off') : ''}</div>
          <h2 class="ved-h">Beats</h2><div class="ved-r">${btn('beats', c.beats ? 'Beats marked' : 'Mark the beats', `aria-pressed="${c.beats}"`, c.beats ? 'is-on' : '')}</div>${c.beats ? '<p class="mk-hint">With Snap on, clips and the playhead stick to them.</p>' : ''}` : ''}`;
      } else if (ch) {
        const last = cut.channels.filter((x) => x.kind === ch.kind).length < 2;
        const row = clipsOn(cut, ch.id);
        const many = row.length;
        const joins = row.filter((x) => before(cut, x));
        const all = joins.length && joins.every((x) => x.join?.kind === joins[0].join?.kind) ? (joins[0].join?.kind ?? 'none') : '';
        side.innerHTML = `
          <h2 class="ved-h">Channel ${channelName(cut, ch.id)}</h2>${vol('chvol', ch.vol)}
          <div class="ved-r" style="margin-top:10px">${btn('chmute', ch.mute ? 'Muted' : 'Sound on', `aria-pressed="${!ch.mute}"`, ch.mute ? '' : 'is-on')}${ch.kind === 'video' ? btn('chhide', ch.hide ? 'Hidden' : 'Shown', `aria-pressed="${!ch.hide}"`, ch.hide ? '' : 'is-on') : ''}${btn('gaps', 'Close gaps', many ? '' : 'disabled')}${btn(ch.kind === 'video' ? 'addv' : 'adda', 'Add another')}${btn('chdrop', 'Remove channel', last ? 'disabled' : '')}</div>
          <div class="ved-r" style="margin-top:6px">${btn('duck', 'Drop under other sound', `aria-pressed="${ch.duck}"`, ch.duck ? 'is-on' : '')}</div>
          ${joins.length ? `<h2 class="ved-h">Every join on it</h2>${pick('joins', JOIN_NAMES, all)}` : ''}
          <p class="mk-hint">${ch.duck ? 'It goes quiet while any other channel is heard. ' : ''}${many ? `${many} clip${many > 1 ? 's' : ''} on it.` : 'Nothing on it yet.'} ${ch.kind === 'video' ? 'Higher video channels sit in front.' : ''}</p>`;
      } else side.innerHTML = '<p class="mk-hint">Pick a clip or a channel on the timeline to change it.</p>';
    } else {
      side.innerHTML = `
        <h2 class="ved-h">Video</h2><label>Name<input value="${esc(cut.name)}" maxlength="80" data-f="name"></label>
        <h2 class="ved-h">Shape</h2><div class="ved-r">${(Object.keys(SHAPES) as Shape[]).map((s) => btn('shape', s, `data-v="${s}" aria-pressed="${cut.shape === s}"`, cut.shape === s ? 'is-on' : '')).join('')}</div>
        <h2 class="ved-h">Export size</h2><div class="ved-r">${(Object.keys(SIZES) as Size[]).map((s) => btn('size', s, `data-v="${s}" aria-pressed="${size === s}"`, size === s ? 'is-on' : '')).join('')}${btn('export', 'Export', cut.clips.length ? '' : 'disabled', 'is-main')}</div>
        <h2 class="ved-h">Project</h2><div class="ved-r">${btn('save', 'Save project')}${btn('open', 'Open project')}${btn('new', 'New')}</div>
        <p class="mk-hint">Kept in this browser as you go. Save project makes one file with your clips and music in it, to open anywhere.</p>`;
    }
  }

  // ----- Files -----
  function hold(id: string, o: Opened, blob: Blob) {
    opened.set(id, o);
    blobs.set(id, blob);
    nextId = Math.max(nextId, Number(id.slice(1)) + 1);
    const { signal } = life;
    void readFaces(o, () => {
      if (signal.aborted) return;
      grown.set(id, (grown.get(id) ?? 0) + 1);
      paintTime();
      if (tab === 'files') paintSide();
    }, signal).catch(() => undefined);
  }
  function playIt() {
    quiet();
    if (player.playing) player.pause();
    else player.play();
  }
  /** One of our own tracks: how long (s; 0: as long as the video), the one being made, the one being heard, and the last few made */
  let tuneLen: 0 | 15 | 30 | 60 = 0;
  let tuneWork: { id: string; k: number; ac: AbortController } | null = null;
  let tunePlaying = '';
  const tune = new Audio();
  const tunes = new Map<string, { blob: Blob; beat: number }>();
  const musicSecs = () => tuneLen || Math.min(SECS.max, Math.max(SECS.min, picturesEnd(cut) / FPS || 30));
  const repaintMusic = () => tab === 'music' && paintSide();
  /** Both let go: what's being made and what's heard */
  function hush() {
    tuneWork?.ac.abort();
    tuneWork = null;
    quiet();
  }
  function quiet() {
    if (!tunePlaying) return;
    tunePlaying = '';
    tune.pause();
    URL.revokeObjectURL(tune.src);
    tune.removeAttribute('src');
    repaintMusic();
  }
  tune.addEventListener('ended', quiet);
  async function made(id: string) {
    hush();
    const secs = musicSecs();
    const key = `${id} ${secs}`;
    const was = tunes.get(key);
    if (was) return was;
    const work = (tuneWork = { id, k: 0, ac: new AbortController() });
    repaintMusic();
    const { makeTrack } = await import('../music/make');
    const r = await makeTrack(id, secs, work.ac.signal, (k) => {
      work.k = Math.round(k * 100);
      const small = side.querySelector(`[data-tune="${id}"] small`);
      if (small && tuneWork === work) small.textContent = `Making it ${work.k}%`;
    });
    if (!r || tuneWork !== work) return null;
    tuneWork = null;
    // (the last three kept, so hearing one and then adding it makes it once)
    if (tunes.size > 2) tunes.delete(tunes.keys().next().value!);
    tunes.set(key, r);
    return r;
  }
  async function hear(id: string) {
    if (tunePlaying === id) return quiet();
    player.pause();
    const r = await made(id);
    if (!r || tab !== 'music') return;
    tune.src = URL.createObjectURL(r.blob);
    tunePlaying = id;
    repaintMusic();
    // (a browser that won't start it so long after the press: the next press does, it's made by then)
    await tune.play().catch(() => {
      if (tunePlaying !== id) return;
      quiet();
      say('Ready: press it again to hear it');
    });
  }
  async function addTune(id: string) {
    const { signal } = life;
    const r = await made(id);
    repaintMusic();
    if (!r || signal.aborted) return;
    const name = `${trackOf(id)!.name}.wav`;
    const m = await bring(name, r.blob, r.beat);
    if (!m) return;
    const first = !cut.clips.length;
    const on = addMusic(cut, m);
    if (!on.id) return say('No more room: ten minutes at most');
    commit(on.cut);
    if (first) fitAll();
    // (picked, but the tracks stay up: another may be wanted)
    sel = { clip: on.id };
    paintTime();
    paintBar();
    seeIt(clipOf(cut, on.id)!);
    say(`${trackOf(id)!.name} is on ${channelName(cut, clipOf(cut, on.id)!.ch)}`);
  }
  async function bring(name: string, blob: Blob, beat = 0): Promise<string> {
    loading++;
    paintBar();
    if (tab === 'files') paintSide();
    const { signal } = life;
    try {
      const o = await openFile(blob, name);
      if (signal.aborted) {
        o.close();
        return '';
      }
      const r = addMedia(cut, { ...o.info, name, ...(beat ? { beat } : {}) }, `m${nextId}`);
      hold(r.id, o, blob);
      commit(r.cut);
      await keepFile(r.id, blob).catch(lost);
      return r.id;
    } catch (e) {
      say(e instanceof CantOpen ? e.message : `${name}: this file can't be read`, 6000);
      return '';
    } finally {
      loading--;
      paintBar();
      if (tab === 'files') paintSide();
    }
  }
  async function bringAll(files: Iterable<File>) {
    tab = 'files';
    for (const f of files) {
      if (f.name.endsWith(PROJECT_EXT)) return void openFrom(f);
      await bring(f.name, f);
    }
  }
  /** Everything let go: another project's coming in */
  function clear(next: Cut) {
    hush();
    player.pause();
    life.abort();
    life = new AbortController();
    for (const o of opened.values()) o.close();
    opened.clear();
    blobs.clear();
    grown.clear();
    player.forget();
    undo = [];
    redo = [];
    sel = null;
    faces.forEach((f) => (f.key = ''));
    show(next);
    player.seek(0);
  }
  /** A cut's files opened, from the browser's store or a project's file */
  async function fill(get: (id: string) => Promise<Blob | null> | Blob | null) {
    loading++;
    const { signal } = life;
    let gone = 0;
    await Promise.all(
      cut.media.map(async (m) => {
        try {
          const b = await get(m.id);
          if (!b) throw new Error('gone');
          const o = await openFile(b, m.name);
          if (signal.aborted) return o.close();
          hold(m.id, o, b);
        } catch {
          gone++;
        }
      }),
    );
    loading--;
    if (signal.aborted) return;
    show(cut);
    if (gone) say(`${gone} file${gone > 1 ? 's' : ''} couldn't be opened`, 6000);
  }
  async function openFrom(b: Blob) {
    const p = await openProject(b);
    if (!p) return say("That isn't a project file");
    clear(p.cut);
    await fill((id) => p.files.get(id) ?? null);
    keep();
    try {
      await onlyFiles(new Set());
      for (const [id, f] of blobs) await keepFile(id, f);
    } catch {
      lost();
    }
    say(`Opened ${cut.name}`);
  }
  function download(b: Blob, name: string) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(b);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    say(`Saved ${name}`);
  }

  // ----- Export -----
  async function exportIt() {
    if (exporting || !cut.clips.length) return;
    if (loading) return say('Still opening files');
    quiet();
    player.pause();
    const ac = (exporting = new AbortController());
    const back = document.createElement('div');
    back.className = 'ved-back';
    const [w, h] = sizeOf(cut.shape, size);
    back.innerHTML = `<section class="mk ved-x" role="dialog" aria-modal="true" aria-label="Exporting the video">
      <header class="mk-bar"><div class="mk-heading"><p class="mk-kind">Export ${size}</p><h2 class="mk-title">${esc(cut.name)}</h2></div><button type="button" class="mk-x" aria-label="Cancel the export">${X}</button></header>
      <div class="mk-body"><canvas width="${Math.round((w / Math.max(w, h)) * 480)}" height="${Math.round((h / Math.max(w, h)) * 480)}"></canvas><div class="ved-meter"><i></i></div><p class="mk-label" aria-live="polite">Mixing the sound</p><p class="mk-hint">Made on this device. Keep this tab open.</p><button type="button" class="mk-btn">Cancel</button></div></section>`;
    el.append(back);
    const g = back.querySelector('canvas')!.getContext('2d')!;
    const bar = back.querySelector<HTMLElement>('.ved-meter i')!;
    const n = back.querySelector<HTMLElement>('.mk-label')!;
    back.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => ac.abort()));
    back.querySelector<HTMLElement>('.mk-btn')!.focus();
    const t0 = performance.now();
    let told = 0;
    try {
      const { exportCut, ExportUnsupported } = await import('./export');
      try {
        const b = await exportCut({
          cut,
          size,
          logo,
          opened: (id) => opened.get(id),
          signal: ac.signal,
          progress(done, all, frame) {
            const now = performance.now();
            if (now - told < 150 && done < all) return;
            told = now;
            const left = ((now - t0) / done) * (all - done);
            bar.style.width = `${(done / all) * 100}%`;
            n.textContent = done === all ? 'Finishing' : `${Math.floor((done / all) * 100)}% · ${left > 90e3 ? `${Math.round(left / 60e3)} min` : `${Math.max(1, Math.round(left / 1e3))} s`} left`;
            g.drawImage(frame, 0, 0, g.canvas.width, g.canvas.height);
          },
        });
        download(b, fileName(cut.name, `-${size}.mp4`));
      } catch (e) {
        if (ac.signal.aborted) say('Export cancelled');
        else if (e instanceof ExportUnsupported) say("This browser can't make MP4s: try Chrome, Edge or Safari", 6000);
        else {
          console.error('[editor] export', e);
          say('The export failed: try 720p, or a shorter cut', 6000);
        }
      }
    } catch {
      say("The export didn't load: check your connection", 6000);
    }
    back.remove();
    exporting = null;
    el.querySelector<HTMLElement>('.mk-bar [data-a="export"]')!.focus();
  }

  // ----- The buttons -----
  function setZoom(z: number, at = player.frame) {
    const was = head() + X_(at) - scroll.scrollLeft;
    zoom = Math.max(ZOOM.min, Math.min(ZOOM.max, z));
    paintTime();
    scroll.scrollLeft = head() + X_(at) - was;
  }
  const fitAll = () => {
    const len = lengthOf(cut);
    if (len) setZoom((scroll.clientWidth - head() - 24) / (len / FPS));
    scroll.scrollLeft = 0;
  };
  /** A title changed: shown at once, the panel left as it is (its box is being typed in) unless `all` */
  function setTitle(p: Partial<Title>, tag = '', all = true) {
    const c = theClip();
    if (!c?.title) return;
    const next = setClip(cut, c.id, { title: { ...c.title, ...p } });
    if (all) commit(next);
    else quietly(next, tag);
    const n = side.querySelector('[data-d="cname"]');
    if (n) n.textContent = nameOf(cut, clipOf(cut, c.id)!);
    seeIt(c);
  }
  /** The playhead put where a clip's all the way in, if it isn't on it */
  function seeIt(c: Clip) {
    const f = player.frame;
    if (!player.playing && (f < c.at + c.fadeIn || f >= end(c) - c.fadeOut)) player.seek(Math.min(c.at + c.fadeIn, c.at + Math.floor(c.len / 2)));
  }
  /** A small change of many, as a slider's dragged or a box is typed in: one step to undo, the panel not painted again */
  function quietly(next: Cut, tag: string) {
    if (next === cut) return;
    if (performance.now() - lastAt > 900 || lastTag !== tag) undo = [...undo, cut].slice(-UNDO);
    lastTag = tag;
    lastAt = performance.now();
    redo = [];
    show(next, false);
    keep();
  }
  const kindOf = (v?: string) => (v && v !== 'none' ? (v as JoinKind) : null);
  let sure = -Infinity;
  function act(a: string, b: HTMLElement) {
    const c = theClip();
    const ch = sel && 'ch' in sel ? channelOf(cut, sel.ch) : undefined;
    const f = player.frame;
    switch (a) {
      case 'undo': return step(undo, redo);
      case 'redo': return step(redo, undo);
      case 'export': return void exportIt();
      case 'leave': return void (location.href = location.pathname);
      case 'pick': return $('pick').click();
      case 'play': return playIt();
      case 'prev': return player.seek(edgeFrom(cut, f, -1));
      case 'next': return player.seek(edgeFrom(cut, f, 1));
      case 'in': return setZoom(zoom * ZOOM.step);
      case 'out': return setZoom(zoom / ZOOM.step);
      case 'fit': return fitAll();
      case 'snap':
        snapping = !snapping;
        b.classList.toggle('is-on', snapping);
        return b.setAttribute('aria-pressed', String(snapping));
      case 'addv': return commit(addChannel(cut, 'video'));
      case 'adda': return commit(addChannel(cut, 'audio'));
      case 'mlen':
        hush();
        tuneLen = Number(b.dataset.v) as typeof tuneLen;
        return paintSide();
      case 'hear': return void hear(b.dataset.t!);
      case 'madd': return void addTune(b.dataset.t!);
      case 'put': {
        const m = mediaOf(cut, b.dataset.m!);
        if (!m) return;
        // (after the last clip on the channel it goes on)
        const on = cut.channels.filter((x) => x.kind === (m.kind === 'audio' ? 'audio' : 'video'));
        const to = m.kind === 'audio' ? on[0] : on[on.length - 1];
        const row = clipsOn(cut, to.id);
        const first = !cut.clips.length;
        const r = addClip(cut, m.id, row.length ? end(row[row.length - 1]) : 0, to.id);
        if (!r.id) return say('No more room: ten minutes at most');
        commit(r.cut);
        if (first) fitAll();
        return;
      }
      case 'title': {
        const r = addTitle(cut, player.frame);
        if (!r.id) return say('No more room: ten minutes at most');
        const first = !cut.clips.length;
        commit(r.cut);
        if (first) fitAll();
        select({ clip: r.id });
        seeIt(clipOf(cut, r.id)!);
        return side.querySelector<HTMLTextAreaElement>('textarea')?.select();
      }
      case 'look': return setTitle({ look: b.dataset.v as Title['look'] });
      case 'colour': return setTitle({ colour: b.dataset.v as TitleColour });
      case 'place': return setTitle({ place: b.dataset.v as Title['place'] });
      case 'join': {
        const kind = kindOf(b.dataset.v);
        if (!c) return;
        commit(setClip(cut, c.id, { join: joinAs(c, kind) }));
        if (kind && !joinOf(cut, clipOf(cut, c.id)!)) say('Too soon after another flash: a straight cut here');
        return;
      }
      case 'preset': {
        if (!c) return;
        const look = lookOf(b.dataset.v as Preset);
        if (look && !canFx()) return say("This browser can't draw effects");
        commit(setClip(cut, c.id, { look }));
        return seeIt(c);
      }
      case 'lookall':
        if (!c) return;
        commit(lookAll(cut, c.ch, c.look));
        return say(`${c.look ? 'On' : 'Off'} every clip on ${channelName(cut, c.ch)}`);
      case 'beats': {
        if (!c) return;
        const found = beatsIn(mediaOf(cut, c.media)) ?? opened.get(c.media)?.beats;
        if (!c.beats && !found) return say('Still listening to it: try again in a moment');
        if (!c.beats && !found!.length) return say('No steady beat found in this one');
        return commit(setClip(cut, c.id, { beats: !c.beats }));
      }
      case 'joins': return ch && commit(joinAll(cut, ch.id, kindOf(b.dataset.v)));
      case 'duck': return ch && commit(setChannel(cut, ch.id, { duck: !ch.duck }));
      case 'drop': return commit(dropMedia(cut, b.dataset.m!));
      case 'split': {
        // (the clip picked if the playhead's on it, else the front one under it)
        const on = c && f > c.at && f < end(c) ? c : cut.channels.flatMap((x) => clipsOn(cut, x.id)).find((x) => f > x.at && f < end(x));
        const r = on ? splitClip(cut, on.id, f) : { id: '', cut };
        if (!r.id) return say('Put the playhead over a clip to split it');
        commit(r.cut);
        return select({ clip: r.id });
      }
      case 'copy': {
        const r = c ? copyClip(cut, c.id) : { id: '', cut };
        if (!r.id) return;
        commit(r.cut);
        return select({ clip: r.id });
      }
      case 'remove': return c && commit(removeClip(cut, c.id));
      case 'close': return c && commit(removeClip(cut, c.id, true));
      case 'whole': return c && commit(setClip(cut, c.id, { fit: 'whole' }));
      case 'fill': return c && commit(setClip(cut, c.id, { fit: 'fill' }));
      case 'mute': return c && commit(setClip(cut, c.id, { mute: !c.mute }));
      case 'off': {
        const r = c ? splitSound(cut, c.id) : { id: '', cut };
        if (!r.id) return say('No sound channel free there');
        commit(r.cut);
        return select({ clip: r.id });
      }
      case 'chmute': return ch && commit(setChannel(cut, ch.id, { mute: !ch.mute }));
      case 'chhide': return ch && commit(setChannel(cut, ch.id, { hide: !ch.hide }));
      case 'gaps': return ch && commit(closeGaps(cut, ch.id));
      case 'chdrop': return ch && commit(dropChannel(cut, ch.id));
      case 'shape':
        commit({ ...cut, shape: b.dataset.v as Shape });
        return player.seek(player.frame);
      case 'size':
        size = b.dataset.v as Size;
        return paintSide();
      case 'save': return loading ? say('Still opening files') : download(packProject(cut, blobs), fileName(cut.name, PROJECT_EXT));
      case 'open': return $('open').click();
      case 'new':
        // (asked twice: it clears what's here)
        if (cut.media.length && performance.now() - sure > 4000) {
          sure = performance.now();
          b.textContent = 'Clear it all?';
          return;
        }
        clear(newCut());
        keep();
        void onlyFiles(new Set()).catch(() => undefined);
        tab = 'files';
        return paintSide();
    }
  }
  el.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-a], [data-tab], [data-ch], [data-off]');
    if (!b || back(b)) return;
    if (b.dataset.a) act(b.dataset.a, b);
    else if (b.dataset.tab) {
      quiet();
      tab = b.dataset.tab as Tab;
      paintSide();
    } else if (b.dataset.ch) select({ ch: b.dataset.ch });
    else if (b.dataset.off) {
      const c = channelOf(cut, b.dataset.off)!;
      commit(setChannel(cut, c.id, c.kind === 'video' ? { hide: !c.hide } : { mute: !c.mute }));
    }
  });
  const back = (n: HTMLElement) => !!n.closest('.ved-back');
  $<HTMLInputElement>('pick').addEventListener('change', (e) => {
    const i = e.target as HTMLInputElement;
    void bringAll([...(i.files ?? [])]);
    i.value = '';
  });
  $<HTMLInputElement>('open').addEventListener('change', (e) => {
    const i = e.target as HTMLInputElement;
    if (i.files?.[0]) void openFrom(i.files[0]);
    i.value = '';
  });
  // (a slider's level is heard as it moves; the panel itself isn't painted again under the finger)
  side.addEventListener('input', (e) => {
    const i = e.target as HTMLInputElement;
    if (i.dataset.f === 'text' || i.dataset.f === 'sub') return setTitle({ [i.dataset.f]: i.value }, i.dataset.f, false);
    if (i.type !== 'range') return;
    const v = Number(i.value) / 100;
    const part = i.dataset.look as LookKey | undefined;
    if (part) {
      const c = theClip();
      if (!c) return;
      side.querySelector(`[data-n="${part}"]`)!.textContent = i.value;
      quietly(setClip(cut, c.id, { look: cleanLook({ ...(c.look ?? NO_LOOK), [part]: v }) }), part);
      // (which of the ready-made ones it is now, if any)
      const is = presetOf(clipOf(cut, c.id)!.look);
      for (const b of side.querySelectorAll<HTMLElement>('[data-a="preset"]')) {
        b.classList.toggle('is-on', b.dataset.v === is);
        b.setAttribute('aria-pressed', String(b.dataset.v === is));
      }
      return seeIt(c);
    }
    const n = side.querySelector('[data-d="volN"]');
    if (n) n.textContent = `${i.value}%`;
    if (i.dataset.f === 'size') return setTitle({ size: v }, 'size', false);
    const next = i.dataset.f === 'vol' && sel && 'clip' in sel ? setClip(cut, sel.clip, { vol: v }) : sel && 'ch' in sel ? setChannel(cut, sel.ch, { vol: v }) : cut;
    quietly(next, 'vol');
  });
  side.addEventListener('toggle', (e) => (fine = (e.target as HTMLDetailsElement).open), true);
  side.addEventListener('change', (e) => {
    const i = e.target as HTMLInputElement;
    const c = theClip();
    const v = Number(i.value) * FPS;
    if (i.dataset.f === 'name') commit({ ...cut, name: i.value.trim().slice(0, 80) || 'My cut' });
    else if (c && Number.isFinite(v) && i.dataset.f === 'at') commit(moveClip(cut, c.id, v));
    else if (c && Number.isFinite(v) && i.dataset.f === 'len') commit(trimClip(cut, c.id, 'end', c.at + v));
    else if (c && Number.isFinite(v) && (i.dataset.f === 'fadeIn' || i.dataset.f === 'fadeOut')) commit(setClip(cut, c.id, { [i.dataset.f]: v }));
    else if (c?.join && Number.isFinite(v) && i.dataset.f === 'joinLen') commit(setClip(cut, c.id, { join: { ...c.join, len: v } }));
    if (i.type !== 'range' && i.dataset.f !== 'text' && i.dataset.f !== 'sub') paintSide();
  });

  // ----- The timeline by hand -----
  /** What's being dragged: a clip or its end, the playhead, a file from the list */
  let drag: { kind: 'move' | 'start' | 'end'; id: string; was: Cut; dx: number; x: number; y: number; going: boolean } | { kind: 'now' } | { kind: 'file'; id: string; x: number; y: number; ghost: HTMLElement | null } | null = null;
  const frameAt = (x: number) => F_(x - scroll.getBoundingClientRect().left + scroll.scrollLeft - head());
  const rowAt = (y: number) => [...rows.children].find((r) => {
    const b = r.getBoundingClientRect();
    return y >= b.top && y < b.bottom;
  }) as HTMLElement | undefined;
  const over = (r?: Element) => {
    for (const o of rows.children) o.classList.toggle('is-over', o === r);
  };
  function snapped(at: number, o: { not?: string; len?: number } = {}): number {
    const s = snapping ? snap(cut, at, F_(NEAR), { ...o, also: [player.frame, ...beatsOn(cut, beatsOf)] }) : Math.max(0, Math.round(at));
    const on = snapping && Math.abs(s - at) > 0 && s !== Math.round(at);
    snapEl.hidden = !on;
    if (on) snapEl.style.left = `${head() + X_(s)}px`;
    return s;
  }
  let lastE: PointerEvent | null = null;
  let edgeT = 0;
  /** Held near the timeline's side, it scrolls that way */
  function edging() {
    cancelAnimationFrame(edgeT);
    if (!drag || !lastE) return;
    const b = scroll.getBoundingClientRect();
    const by = lastE.clientX > b.right - 36 ? 9 : lastE.clientX < b.left + head() + 20 && lastE.clientX > b.left ? -9 : 0;
    const was = scroll.scrollLeft;
    if (by) scroll.scrollLeft += by;
    if (scroll.scrollLeft !== was) dragged(lastE);
    edgeT = requestAnimationFrame(edging);
  }
  function dragged(e: PointerEvent) {
    if (!drag) return;
    if (drag.kind === 'now') return player.seek(snapping ? snapped(frameAt(e.clientX)) : frameAt(e.clientX));
    if (drag.kind === 'file') {
      if (!drag.ghost) {
        if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
        drag.ghost = document.createElement('div');
        drag.ghost.className = 'ved-ghost';
        drag.ghost.textContent = mediaOf(cut, drag.id)!.name;
        el.append(drag.ghost);
      }
      drag.ghost.style.left = `${e.clientX + 12}px`;
      drag.ghost.style.top = `${e.clientY + 12}px`;
      const r = rowAt(e.clientY);
      const m = mediaOf(cut, drag.id)!;
      return over(r && fits(m, r.dataset.kind as 'video' | 'audio') ? r : undefined);
    }
    if (!drag.going) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 4) return;
      drag.going = true;
      player.pause();
    }
    const d = drag;
    const c = clipOf(d.was, d.id)!;
    // (always from where it was picked up, so what was pushed comes back)
    cut = d.was;
    if (d.kind === 'move') show(moveClip(d.was, d.id, snapped(frameAt(e.clientX) - d.dx, { not: d.id, len: c.len }), rowAt(e.clientY)?.dataset.row), false);
    else show(trimClip(d.was, d.id, d.kind, snapped(frameAt(e.clientX), { not: d.id })), false);
  }
  function dropped(e: PointerEvent, keepIt: boolean) {
    const d = drag;
    drag = null;
    lastE = null;
    cancelAnimationFrame(edgeT);
    snapEl.hidden = true;
    over();
    if (!d) return;
    if (d.kind === 'file') {
      d.ghost?.remove();
      const r = rowAt(e.clientY);
      const m = mediaOf(cut, d.id);
      if (!keepIt || !d.ghost || !r || !m || !fits(m, r.dataset.kind as 'video' | 'audio')) return;
      const a = addClip(cut, d.id, Math.max(0, frameAt(e.clientX)), r.dataset.row);
      if (a.id) {
        commit(a.cut);
        select({ clip: a.id });
      } else say('No more room: ten minutes at most');
    } else if (d.kind !== 'now' && d.going) {
      const to = cut;
      cut = d.was;
      if (keepIt) commit(to);
      else show(d.was);
      paintSide();
    }
  }
  scroll.addEventListener('pointerdown', (e) => {
    const t = e.target as HTMLElement;
    if (e.button || drag || t.closest('.ved-head')) return;
    const clip = t.closest<HTMLElement>('.ved-clip');
    // (the scroll bars' own)
    const b = scroll.getBoundingClientRect();
    if (e.clientX - b.left > scroll.clientWidth || e.clientY - b.top > scroll.clientHeight) return;
    if (clip) {
      const id = clip.dataset.clip!;
      const chosen = sel && 'clip' in sel && sel.clip === id;
      // (a finger on a clip not picked yet scrolls; a tap picks it: 'click')
      if (e.pointerType === 'touch' && !chosen) return;
      if (!chosen) select({ clip: id });
      drag = { kind: (t.dataset.edge as 'start' | 'end') ?? 'move', id, was: cut, dx: frameAt(e.clientX) - clipOf(cut, id)!.at, x: e.clientX, y: e.clientY, going: false };
    } else if (t.closest('.ved-ruler')) {
      drag = { kind: 'now' };
      player.pause();
      player.seek(frameAt(e.clientX));
    } else return;
    lastE = e;
    scroll.setPointerCapture(e.pointerId);
    edging();
  });
  scroll.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const clip = t.closest<HTMLElement>('.ved-clip');
    if (clip) {
      if (!(sel && 'clip' in sel && sel.clip === clip.dataset.clip)) select({ clip: clip.dataset.clip! });
    } else if (t.closest('.ved-row') && !t.closest('.ved-head')) {
      if (sel) {
        sel = null;
        paintSide();
        paintTime();
        paintBar();
      }
      player.seek(frameAt(e.clientX));
    }
  });
  side.addEventListener('pointerdown', (e) => {
    const li = (e.target as HTMLElement).closest<HTMLElement>('[data-drag]');
    if (!li || e.button || e.pointerType === 'touch' || (e.target as HTMLElement).closest('button')) return;
    e.preventDefault();
    drag = { kind: 'file', id: li.dataset.media!, x: e.clientX, y: e.clientY, ghost: null };
  });
  addEventListener('pointermove', (e) => {
    if (!drag) return;
    lastE = e;
    dragged(e);
  });
  addEventListener('pointerup', (e) => dropped(e, true));
  addEventListener('pointercancel', (e) => dropped(e, false));
  scroll.addEventListener(
    'wheel',
    (e) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      setZoom(zoom * Math.exp(-e.deltaY / 300), Math.max(0, frameAt(e.clientX)));
    },
    { passive: false },
  );

  // ----- Files dropped in, the keys -----
  addEventListener('dragover', (e) => {
    if (!e.dataTransfer?.types.includes('Files')) return;
    e.preventDefault();
    el.classList.add('is-drop');
  });
  addEventListener('dragleave', (e) => !e.relatedTarget && el.classList.remove('is-drop'));
  addEventListener('drop', (e) => {
    e.preventDefault();
    el.classList.remove('is-drop');
    if (e.dataTransfer?.files.length && !exporting) void bringAll([...e.dataTransfer.files]);
  });
  addEventListener(
    'keydown',
    (e) => {
      // (nothing behind it hears the keys: the page's own menus are there)
      e.stopPropagation();
      if (exporting) {
        if (e.key === 'Escape') exporting.abort();
        return;
      }
      if (e.key === 'Escape' && drag) return dropped(new PointerEvent('pointercancel'), false);
      if (typing(e.target)) return;
      const mod = e.ctrlKey || e.metaKey;
      const onButton = (e.target as HTMLElement).closest?.('button, a, input');
      const k = e.key.toLowerCase();
      const clip = (e.target as HTMLElement).closest?.<HTMLElement>('.ved-clip');
      const go = (f: () => void) => {
        e.preventDefault();
        f();
      };
      if (clip && (k === 'enter' || k === ' ')) go(() => select({ clip: clip.dataset.clip! }));
      else if (k === ' ' && !onButton) go(playIt);
      else if (mod && k === 'z') go(() => (e.shiftKey ? step(redo, undo) : step(undo, redo)));
      else if (mod && k === 'y') go(() => step(redo, undo));
      else if (mod && k === 'd') go(() => act('copy', el));
      else if (mod) return;
      else if ((k === 'arrowleft' || k === 'arrowright') && !onButton) go(() => player.seek(player.frame + (k === 'arrowleft' ? -1 : 1) * (e.shiftKey ? FPS : 1)));
      else if (k === 'home') go(() => player.seek(0));
      else if (k === 'end') go(() => player.seek(lengthOf(cut)));
      else if (k === 's') go(() => act('split', el));
      else if (k === 'delete' || k === 'backspace') go(() => act('remove', el));
      else if (k === '=' || k === '+') go(() => act('in', el));
      else if (k === '-') go(() => act('out', el));
    },
    true,
  );
  document.addEventListener('visibilitychange', () => document.hidden && player.pause());
  let wasW = 0;
  new ResizeObserver(() => {
    if (scroll.clientWidth === wasW) return;
    wasW = scroll.clientWidth;
    faces.forEach((f) => (f.key = ''));
    paintTime();
  }).observe(scroll);

  // ----- Starting: what was kept, then any films sent over -----
  show(cut);
  try {
    const was = await keptCut();
    if (was) {
      cut = was;
      show(cut);
      await fill(keptFile);
      fitAll();
    }
    await onlyFiles(new Set(cut.media.map((m) => m.id)));
    const films = await filmsSent();
    for (const f of films) if (await bring(f.name, f.blob)) await filmTaken(f.key);
    if (films.length) say(films.length > 1 ? `${films.length} films from director's mode` : "Your film from director's mode is in Files", 5000);
  } catch {
    lost();
  }
}
