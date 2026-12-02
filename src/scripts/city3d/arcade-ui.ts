/*
 * Playing a cabinet in the Emporium's arcade (docs/emporium-plan.md Phase 5, the owner's calls, 2026-12-02): its own
 * chunk, loaded when a cabinet's prompt is first used (index.ts). The camera eases onto the cabinet's screen (walk.ts
 * `frameAt()`), then the game fills the screen in the arcade kit (`.arcade`, arcade.css): its name, the score and your
 * best over it, the field drawn crisp at whole-pixel scale, a close button; on a touch screen ◀ ▶ ▲ and the button.
 * Ready: how it plays and Start; over: the score, a new best, the XP (arcade.ts `finishArcadeRun()` on the arcade
 * card, through `GameDeps`), Again or Done. The game's rules and drawing are its own files (arcade-<id>.ts and
 * arcade-<id>-view.ts), loaded with it; run on the city's frame at a fixed step (index.ts calls `frame()`, reduced
 * motion or not: it's the game). Keys while it's open are the game's only.
 */
import { CABINETS, STEP, cabinet, finishArcadeRun, type ArcadeId, type ArcadeInput, type ArcadeRules, type RunResult } from './arcade';
import { CAB, PLAY_CABINETS } from './arcadehall';
import { podY } from './complexplan';
import type { GameDeps } from './ui';

type Draw = (c: CanvasRenderingContext2D, s: unknown, t: number) => void;
interface Game {
  rules: ArcadeRules<unknown>;
  draw: Draw;
}
const as = (r: { rules: unknown }, v: { draw: unknown }): Game => ({ rules: r.rules as ArcadeRules<unknown>, draw: v.draw as Draw });
/** Each game's rules and drawing, loaded the first time its cabinet's played */
const GAMES: Partial<Record<ArcadeId, () => Promise<Game>>> = {
  breaker: () => Promise.all([import('./arcade-breaker'), import('./arcade-breaker-view')]).then(([r, v]) => as(r, v)),
  runner: () => Promise.all([import('./arcade-runner'), import('./arcade-runner-view')]).then(([r, v]) => as(r, v)),
  stack: () => Promise.all([import('./arcade-stack'), import('./arcade-stack-view')]).then(([r, v]) => as(r, v)),
  dash: () => Promise.all([import('./arcade-dash'), import('./arcade-dash-view')]).then(([r, v]) => as(r, v)),
  // (the mezzanine's air hockey, full screen as a cabinet is: Phase 6)
  hockey: () => Promise.all([import('./arcade-hockey'), import('./arcade-hockey-view')]).then(([r, v]) => as(r, v)),
};

export interface ArcadeDeps extends GameDeps {
  /** Ease the camera onto a view and hold it (null: let it go back) */
  frameAt(view: { eye: { x: number; y: number; z: number }; at: { x: number; y: number; z: number } } | null): void;
  /** Opened: the mouse let go, any other card closed, the city covered (drawn seldom behind it) */
  opened(): void;
  closed(): void;
  reduced: boolean;
}

/** How long the camera eases onto the screen before the game fills it (none under reduced motion) */
const EASE_MS = 650;

export function createArcadeUI(root: HTMLElement, d: ArcadeDeps) {
  const el = document.createElement('div');
  el.className = 'arcade mk';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Arcade');
  el.innerHTML = `<div class="arcade-head"><b class="arcade-name" data-arcade-name></b><p class="arcade-scores"><span>Score <b data-arcade-score>0</b></span><span>Best <b data-arcade-best>0</b></span><span data-arcade-extra></span></p><button type="button" class="mk-x arcade-x" data-arcade-close aria-label="Close"><svg class="mk-xi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><use href="#mk-x" /></svg></button></div>
<div class="arcade-bezel" data-arcade-bezel><canvas class="arcade-screen" data-arcade-canvas></canvas>
<div class="arcade-card" data-arcade-ready hidden><b data-arcade-title></b><p data-arcade-line></p><p class="arcade-controls" data-arcade-controls></p><button type="button" class="mk-btn arcade-go" data-arcade-start>Start</button></div>
<div class="arcade-card" data-arcade-over hidden><b>Game over</b><p class="arcade-final"><span>Score</span><b data-arcade-final>0</b></p><p class="arcade-new" data-arcade-new hidden>New best</p><p class="arcade-xp" data-arcade-xp></p><div class="arcade-btns"><button type="button" class="mk-btn arcade-go" data-arcade-again>Again</button><button type="button" class="mk-btn" data-arcade-done>Done</button></div></div></div>
<div class="arcade-touch"><button type="button" class="arcade-tb" data-arcade-key="left" aria-label="Left"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4l-8 8 8 8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="square"/></svg></button><button type="button" class="arcade-tb" data-arcade-key="right" aria-label="Right"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4l8 8-8 8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="square"/></svg></button><button type="button" class="arcade-tb" data-arcade-key="up" aria-label="Up"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 15l8-8 8 8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="square"/></svg></button><button type="button" class="arcade-tb arcade-fire" data-arcade-key="action" aria-label="Button"></button></div>`;
  root.append(el);
  const q = <T extends HTMLElement>(s: string) => el.querySelector<T>(`[data-arcade-${s}]`)!;
  const canvas = q<HTMLCanvasElement>('canvas');
  const ctx = canvas.getContext('2d')!;

  let id: ArcadeId | null = null;
  let game: Game | null = null;
  let state: unknown = null;
  let phase: 'off' | 'easing' | 'ready' | 'play' | 'over' = 'off';
  let acc = 0;
  let clock = 0;
  let wanted = 0;
  const held = { left: false, right: false, up: false, down: false, action: false };
  let pressed = false;

  /** The camera's view of a cabinet's screen: in front of its face, a little above its middle */
  function viewOf(a: ArcadeId) {
    const c = PLAY_CABINETS.find((p) => p.id === a)!;
    const [fx, fz] = [Math.sin(c.ry), Math.cos(c.ry)];
    const y = podY(0) + CAB.h * 0.72;
    const face = { x: c.x + (fx * CAB.d) / 2, z: c.z + (fz * CAB.d) / 2 };
    return { eye: { x: face.x + fx * 0.62, y: y + 0.04, z: face.z + fz * 0.62 }, at: { x: face.x, y, z: face.z } };
  }

  function show(which: 'ready' | 'over' | null) {
    q('ready').hidden = which !== 'ready';
    q('over').hidden = which !== 'over';
  }
  function hud() {
    if (!id) return;
    const s = d.save().arcade;
    q('score').textContent = String(game && state ? game.rules.score(state) : 0);
    q('best').textContent = String(s.best[id] ?? 0);
    const st = state as { lives?: number; level?: number } | null;
    q('extra').textContent = st && typeof st.lives === 'number' ? `Lives ${st.lives}` : '';
  }
  function start() {
    if (!game || !id) return;
    state = game.rules.create((Date.now() ^ (Math.random() * 1e9)) >>> 0);
    acc = 0;
    phase = 'play';
    show(null);
    d.sfx('go');
    canvas.focus({ preventScroll: true });
  }
  function finish() {
    if (!id || !game || !state) return;
    phase = 'over';
    const s = d.save();
    const r: RunResult = finishArcadeRun(s, id, game.rules.score(state));
    d.commit();
    q('final').textContent = String(r.score);
    q('new').hidden = !r.best || r.score === 0;
    q('xp').textContent = r.xp ? `+${r.xp} XP${r.capped ? ' · the day’s arcade XP is used up' : ''}` : r.capped ? 'The day’s arcade XP is used up' : '';
    d.sfx(r.levels ? 'levelup' : 'finish');
    hud();
    show('over');
    q<HTMLButtonElement>('again').focus({ preventScroll: true });
  }

  /** Open a cabinet: the camera onto its screen, then the game */
  function open(a: ArcadeId) {
    if (phase !== 'off') return;
    id = a;
    phase = 'easing';
    d.opened();
    d.frameAt(viewOf(a));
    const c = cabinet(a);
    el.style.setProperty('--arcade-a', c.colours[0]);
    el.style.setProperty('--arcade-b', c.colours[1]);
    q('name').textContent = c.name;
    q('title').textContent = c.name;
    q('line').textContent = c.line;
    q('controls').textContent = c.controls;
    const at = performance.now();
    const ticket = ++wanted;
    const load = GAMES[a];
    if (!load) return;
    void load().then((g) => {
      if (ticket !== wanted || phase !== 'easing') return;
      game = g;
      canvas.width = g.rules.w;
      canvas.height = g.rules.h;
      state = g.rules.create(1);
      window.setTimeout(() => {
        if (ticket !== wanted || phase !== 'easing') return;
        phase = 'ready';
        el.hidden = false;
        root.classList.add('is-arcade');
        hud();
        show('ready');
        g.draw(ctx, state, 0);
        q<HTMLButtonElement>('start').focus({ preventScroll: true });
      }, d.reduced ? 0 : Math.max(0, EASE_MS - (performance.now() - at)));
    });
  }
  function close() {
    if (phase === 'off') return false;
    wanted++;
    phase = 'off';
    el.hidden = true;
    root.classList.remove('is-arcade');
    Object.assign(held, { left: false, right: false, up: false, down: false, action: false });
    state = null;
    id = null;
    d.frameAt(null);
    d.closed();
    return true;
  }

  /** The city's frame: the game stepped at its fixed step, drawn (on its own clock: a still city's holds at 0) */
  let last = 0;
  function frame() {
    const now = performance.now();
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    if (!game || !state || (phase !== 'play' && phase !== 'over' && phase !== 'ready')) return;
    clock += dt;
    if (phase === 'play') {
      acc = Math.min(acc + dt, STEP * 6);
      while (acc >= STEP) {
        acc -= STEP;
        const input: ArcadeInput = { ...held, pressed };
        pressed = false;
        game.rules.step(state, input, STEP);
        if (game.rules.over(state)) {
          finish();
          break;
        }
      }
      hud();
    }
    game.draw(ctx, state, clock);
  }

  // Keys: the game's while it's open (walk mode's held off), Esc closes
  const KEYS: Record<string, keyof typeof held> = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', Space: 'action', Enter: 'action', KeyJ: 'action' };
  const onKey = (e: KeyboardEvent) => {
    if (phase === 'off') return;
    if (e.code === 'Escape') {
      if (e.type === 'keydown') close();
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    // (none reaches walk mode while it's open)
    e.stopPropagation();
    const k = KEYS[e.code];
    // (on the ready and over cards Space and Enter press their focused button)
    if (!k || (phase !== 'play' && (e.code === 'Space' || e.code === 'Enter'))) return;
    e.preventDefault();
    const down = e.type === 'keydown';
    if (down && !e.repeat && (k === 'action' || k === 'up') && phase === 'play') pressed = true;
    held[k] = down;
  };
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('keyup', onKey, true);
  // Touch: the buttons held while pressed
  for (const b of el.querySelectorAll<HTMLButtonElement>('[data-arcade-key]')) {
    const k = b.dataset.arcadeKey as keyof typeof held;
    const set = (on: boolean) => (e: PointerEvent) => {
      e.preventDefault();
      if (on && !held[k] && (k === 'action' || k === 'up') && phase === 'play') pressed = true;
      held[k] = on;
      b.classList.toggle('is-on', on);
    };
    b.addEventListener('pointerdown', set(true));
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave'] as const) b.addEventListener(ev, set(false));
  }
  // (a tap on the screen itself is the button too, while playing)
  canvas.addEventListener('pointerdown', (e) => {
    if (phase !== 'play') return;
    e.preventDefault();
    pressed = true;
    held.action = true;
  });
  canvas.addEventListener('pointerup', () => (held.action = false));
  q('start').addEventListener('click', start);
  q('again').addEventListener('click', start);
  q('done').addEventListener('click', () => close());
  q('close').addEventListener('click', () => close());

  return {
    open,
    close,
    frame,
    get active() {
      return phase !== 'off';
    },
    /** The cabinets' ids in the hall's order (the smoke test's) */
    ids: CABINETS.map((c) => c.id),
  };
}
export type ArcadeUI = ReturnType<typeof createArcadeUI>;
