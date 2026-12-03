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
import { CABINETS, DAILY_XP, PLUSHIES, STEP, cabinet, dailyFor, finishArcadeRun, type ArcadeId, type ArcadeInput, type ArcadeRules, type ChipEv, type RunResult } from './arcade';
import { CAB, CLAW, DANCE, HOCKEY, PLAY_CABINETS } from './arcadehall';
import { podY } from './complexplan';
import { GAME_SPOTS } from './gamefloors';
import type { Sfx } from './combat';
import type { GameDeps } from './ui';
import { dayKey } from './tycoon';

type Draw = (c: CanvasRenderingContext2D, s: unknown, t: number) => void;
/** How a game shows: full screen over the city (the cabinets, air hockey), a strip over the 3D view (the dance floor:
 * Degen dancing behind it), or in 3D with only the header and the touch row (the claw machine) */
type Mode = 'screen' | 'overlay' | '3d';
type View = { eye: { x: number; y: number; z: number }; at: { x: number; y: number; z: number } };
interface Game {
  rules: ArcadeRules<unknown>;
  draw: Draw;
  mode: Mode;
  /** In 3D: the game's state shown in the world (null: put back as it rests), at its spot (a table's or a board's,
   * poolhall.ts `TABLE_SPOTS`; −1 the hall's one) */
  show?(s: unknown, spot: number): void;
  /** The camera's view as the game goes (pool's behind the cue; Degen in the shot) */
  view?(s: unknown, spot: number): View | null;
}
const as = (r: { rules: unknown }, v: { draw: unknown }, mode: Mode = 'screen'): Game => ({ rules: r.rules as ArcadeRules<unknown>, draw: v.draw as Draw, mode });
/** Each game's rules and drawing, loaded the first time its cabinet's played */
const GAMES: Partial<Record<ArcadeId, () => Promise<Game>>> = {
  breaker: () => Promise.all([import('./arcade-breaker'), import('./arcade-breaker-view')]).then(([r, v]) => as(r, v)),
  runner: () => Promise.all([import('./arcade-runner'), import('./arcade-runner-view')]).then(([r, v]) => as(r, v)),
  stack: () => Promise.all([import('./arcade-stack'), import('./arcade-stack-view')]).then(([r, v]) => as(r, v)),
  dash: () => Promise.all([import('./arcade-dash'), import('./arcade-dash-view')]).then(([r, v]) => as(r, v)),
  // (the mezzanine's air hockey, full screen as a cabinet is: Phase 6)
  hockey: () => Promise.all([import('./arcade-hockey'), import('./arcade-hockey-view')]).then(([r, v]) => as(r, v)),
  // (the dance floor's steps over Degen dancing; the claw machine in 3D, its case's insides claw3d.ts)
  dance: () => Promise.all([import('./arcade-dance'), import('./arcade-dance-view')]).then(([r, v]) => as(r, v, 'overlay')),
  claw: () => Promise.all([import('./arcade-claw'), import('./claw3d')]).then(([r, v]) => ({ ...as(r, { draw: () => {} }, '3d'), show: v.showClaw })),
  // (the west tower's pool tables and dartboards in 3D, Phase 8: the rules arcade-pool.ts and arcade-darts.ts, shown
  // at their spot by poolhall3d.ts, the camera behind the cue or at the oche with him in the shot)
  pool8: () => Promise.all([import('./arcade-pool'), import('./poolhall3d')]).then(([r, v]) => ({ ...as({ rules: r.rules8 }, { draw: () => {} }, '3d'), show: v.showPool, view: v.poolCam })),
  pool9: () => Promise.all([import('./arcade-pool'), import('./poolhall3d')]).then(([r, v]) => ({ ...as({ rules: r.rules9 }, { draw: () => {} }, '3d'), show: v.showPool, view: v.poolCam })),
  darts: () => Promise.all([import('./arcade-darts'), import('./poolhall3d')]).then(([r, v]) => ({ ...as({ rules: r.rules501 }, { draw: () => {} }, '3d'), show: v.showDarts, view: v.dartsCam })),
  clock: () => Promise.all([import('./arcade-darts'), import('./poolhall3d')]).then(([r, v]) => ({ ...as({ rules: r.rulesClock }, { draw: () => {} }, '3d'), show: v.showDarts, view: v.dartsCam })),
  // (the main tower's lanes in 3D, Phase 10: the rules arcade-bowl.ts, shown on the lanes by gamefloors3d.ts, the
  // camera behind the ball)
  bowl: () => Promise.all([import('./arcade-bowl'), import('./gamefloors3d')]).then(([r, v]) => ({ ...as(r, { draw: () => {} }, '3d'), show: v.showBowl, view: v.bowlCam })),
  // (skill alley's machines and the retro museum's cabinets, full screen as a cabinet is: Phase 10)
  hoops: () => Promise.all([import('./arcade-hoops'), import('./arcade-hoops-view')]).then(([r, v]) => as(r, v)),
  roll: () => Promise.all([import('./arcade-roll'), import('./arcade-roll-view')]).then(([r, v]) => as(r, v)),
  react: () => Promise.all([import('./arcade-react'), import('./arcade-react-view')]).then(([r, v]) => as(r, v)),
  bell: () => Promise.all([import('./arcade-bell'), import('./arcade-bell-view')]).then(([r, v]) => as(r, v)),
  lander: () => Promise.all([import('./arcade-lander'), import('./arcade-lander-view')]).then(([r, v]) => as(r, v)),
  vault: () => Promise.all([import('./arcade-vault'), import('./arcade-vault-view')]).then(([r, v]) => as(r, v)),
  raid: () => Promise.all([import('./arcade-raid'), import('./arcade-raid-view')]).then(([r, v]) => as(r, v)),
  volley: () => Promise.all([import('./arcade-volley'), import('./arcade-volley-view')]).then(([r, v]) => as(r, v)),
  worm: () => Promise.all([import('./arcade-worm'), import('./arcade-worm-view')]).then(([r, v]) => as(r, v)),
  rotor: () => Promise.all([import('./arcade-rotor'), import('./arcade-rotor-view')]).then(([r, v]) => as(r, v)),
};
/** The games' events (arcade.ts `ChipEv`) as sounds: the retro games' and skill alley's chips; the lanes' own */
const CHIPS: Record<ChipEv, Sfx> = { blip: 'chipBlip', hit: 'chipHit', score: 'chipScore', lose: 'chipLose', power: 'chipPower' };
const LANE_SOUNDS: Record<ChipEv, Sfx> = { blip: 'whoosh', hit: 'thud', score: 'golfCup', lose: 'denied', power: 'golfClap' };

export interface ArcadeDeps extends GameDeps {
  /** Ease the camera onto a view and hold it (null: let it go back) */
  frameAt(view: View | null, hero?: boolean): void;
  /** Opened: the mouse let go, any other card closed, the city covered (drawn seldom behind it) */
  opened(): void;
  closed(): void;
  reduced: boolean;
  /** Put him somewhere (the dance floor's middle: `y` over the slab, as walk.ts `placeAt()`), and play an emote */
  place(at: { x: number; z: number; y: number; yaw: number }): void;
  emote(id: 'dance' | 'cheer'): void;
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
<div class="arcade-card" data-arcade-ready hidden><b data-arcade-title></b><p data-arcade-line></p><p class="arcade-controls" data-arcade-controls></p><p class="arcade-plaque" data-arcade-plaque hidden></p><p class="arcade-daily" data-arcade-daily hidden></p><button type="button" class="mk-btn arcade-go" data-arcade-start>Start</button></div>
<div class="arcade-card" data-arcade-over hidden><b>Game over</b><p class="arcade-final"><span>Score</span><b data-arcade-final>0</b></p><p class="arcade-new" data-arcade-new hidden>New best</p><p class="arcade-xp" data-arcade-xp></p><p class="arcade-new" data-arcade-prize hidden></p><div class="arcade-btns"><button type="button" class="mk-btn arcade-go" data-arcade-again>Again</button><button type="button" class="mk-btn" data-arcade-done>Done</button></div></div></div>
<div class="arcade-touch"><button type="button" class="arcade-tb" data-arcade-key="left" aria-label="Left"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4l-8 8 8 8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="square"/></svg></button><button type="button" class="arcade-tb" data-arcade-key="right" aria-label="Right"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4l8 8-8 8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="square"/></svg></button><button type="button" class="arcade-tb" data-arcade-key="up" aria-label="Up"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 15l8-8 8 8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="square"/></svg></button><button type="button" class="arcade-tb" data-arcade-key="down" aria-label="Down"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9l8 8 8-8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="square"/></svg></button><button type="button" class="arcade-tb arcade-fire" data-arcade-key="action" aria-label="Button"></button></div>`;
  root.append(el);
  const q = <T extends HTMLElement>(s: string) => el.querySelector<T>(`[data-arcade-${s}]`)!;
  const canvas = q<HTMLCanvasElement>('canvas');
  const ctx = canvas.getContext('2d')!;

  let id: ArcadeId | null = null;
  /** The spot played (gamefloors.ts `GAME_SPOTS`: a table, a board, a lane, a machine, a museum cabinet); −1 a
   * cabinet's in the grand hall or the hall's one */
  let spot = -1;
  let game: Game | null = null;
  let state: unknown = null;
  let phase: 'off' | 'easing' | 'ready' | 'play' | 'over' = 'off';
  let acc = 0;
  let clock = 0;
  let wanted = 0;
  const held = { left: false, right: false, up: false, down: false, action: false };
  let pressed = false;

  /** The camera's view of a cabinet's screen (in front of its face, a little above its middle), or of a floor game */
  function viewOf(a: ArcadeId) {
    // (a pool table from over its side, the oche over his shoulder, behind the ball on a lane, onto a machine or a
    // museum cabinet: gamefloors.ts)
    const gs = GAME_SPOTS[spot];
    if (gs) return gs.view;
    const fy = podY(1);
    if (a === 'hockey') return { eye: { x: HOCKEY.x, y: fy + 1.15, z: HOCKEY.z + 0.95 }, at: { x: HOCKEY.x, y: fy + HOCKEY.h, z: HOCKEY.z } };
    if (a === 'dance') return { eye: { x: DANCE.x, y: fy + 1.2, z: DANCE.z + 2.1 }, at: { x: DANCE.x, y: fy + 0.55, z: DANCE.z } };
    if (a === 'claw') return { eye: { x: CLAW.x, y: fy + 1.24, z: CLAW.z + 0.82 }, at: { x: CLAW.x, y: fy + 0.62, z: CLAW.z } };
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
    const st = state as { lives?: number; you?: number; cpu?: number; left?: number; phase?: string; combo?: number; hud?: string } | null;
    q('extra').textContent = !st
      ? ''
      : typeof st.hud === 'string'
        ? // (a game's own line, and its lives with it if it has them and doesn't say: Vault Run's)
          typeof st.lives === 'number' && !/Lives/.test(st.hud)
          ? `${st.hud} · Lives ${st.lives}`
          : st.hud
      : typeof st.lives === 'number'
        ? `Lives ${st.lives}`
        : typeof st.you === 'number'
          ? `You ${st.you} · ${st.cpu}`
          : id === 'claw' && typeof st.left === 'number'
            ? st.phase === 'aim'
              ? `Time ${Math.ceil(st.left)}`
              : ''
            : typeof st.combo === 'number' && st.combo > 1
              ? `Combo ${st.combo}`
              : '';
  }
  function start() {
    if (!game || !id) return;
    state = game.rules.create((Date.now() ^ (Math.random() * 1e9)) >>> 0);
    acc = 0;
    phase = 'play';
    show(null);
    if (id === 'dance') d.place({ x: DANCE.x, z: DANCE.z, y: podY(1) - 0.15, yaw: Math.PI }), d.emote('dance');
    // (at a table, the oche, a lane, a machine or a cabinet: he stands there to play, gamefloors.ts)
    const gs = GAME_SPOTS[spot];
    if (gs) d.place(gs.stand);
    d.sfx('go');
    canvas.focus({ preventScroll: true });
  }
  function finish() {
    if (!id || !game || !state) return;
    phase = 'over';
    const s = d.save();
    // (a plushie won goes home: counted on the card, on the trophy wall's top in his lounge)
    const won = id === 'claw' ? (state as { won: number }).won : -1;
    if (won >= 0) s.arcade.plushies[won] = (s.arcade.plushies[won] ?? 0) + 1;
    q('prize').hidden = won < 0;
    if (won >= 0) q('prize').textContent = `You won ${PLUSHIES[won].name}: it's on the shelf at home`;
    const r: RunResult = finishArcadeRun(s, id, game.rules.score(state));
    d.commit();
    q('final').textContent = String(r.score);
    q('new').hidden = !r.best || r.score === 0;
    if (r.daily) q('prize').hidden = false;
    if (r.daily) q('prize').textContent = won >= 0 ? `${q('prize').textContent} · today's challenge beaten` : `Today's challenge beaten`;
    q('xp').textContent = r.xp ? `+${r.xp} XP${r.capped ? ' · the day’s arcade XP is used up' : ''}` : r.capped ? 'The day’s arcade XP is used up' : '';
    d.sfx(r.levels ? 'levelup' : 'finish');
    hud();
    show('over');
    q<HTMLButtonElement>('again').focus({ preventScroll: true });
  }

  /** Open a cabinet: the camera onto its screen, then the game */
  function open(a: ArcadeId, where?: number) {
    if (phase !== 'off') return;
    id = a;
    spot = where !== undefined && GAME_SPOTS[where]?.game === a ? where : -1;
    phase = 'easing';
    d.opened();
    // (him in the shot at the 3D games: the tables, the oche, the lanes)
    d.frameAt(viewOf(a), spot >= 0 && ['pool', 'darts', 'lane'].includes(GAME_SPOTS[spot].kind));
    el.classList.remove('is-overlay', 'is-3d');
    const c = cabinet(a);
    el.style.setProperty('--arcade-a', c.colours[0]);
    el.style.setProperty('--arcade-b', c.colours[1]);
    q('name').textContent = c.name;
    q('title').textContent = c.name;
    q('line').textContent = c.line;
    q('controls').textContent = c.controls;
    // (a museum cabinet's plaque: its made-up history)
    const plaque = 'plaque' in c && typeof c.plaque === 'string' ? c.plaque : '';
    q('plaque').hidden = !plaque;
    q('plaque').textContent = plaque;
    // (today's challenge, if it's this game: its target and your best at it today; Phase 7)
    const today = dayKey(Date.now());
    const dc = dailyFor(today);
    const dl = d.save().arcade.daily;
    const bestToday = dl.day === today && dl.id === dc.id ? dl.best : 0;
    q('daily').hidden = dc.id !== a;
    if (dc.id === a) q('daily').textContent = dl.day === today && dl.id === dc.id && dl.done ? `Today's challenge: beaten · best today ${bestToday}` : `Today's challenge: beat ${dc.target} for ${DAILY_XP} XP · best today ${bestToday}`;
    const at = performance.now();
    const ticket = ++wanted;
    const load = GAMES[a];
    if (!load) return;
    void load().then((g) => {
      if (ticket !== wanted || phase !== 'easing') return;
      game = g;
      el.classList.toggle('is-overlay', g.mode === 'overlay');
      el.classList.toggle('is-3d', g.mode === '3d');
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
    game?.show?.(null, spot);
    state = null;
    id = null;
    spot = -1;
    d.frameAt(null);
    d.closed();
    return true;
  }

  /** The city's frame: the game stepped at its fixed step, drawn (on its own clock: a still city's holds at 0) */
  let last = 0;
  let danced = -9;
  const heard = new Set<ChipEv>();
  function frame() {
    const now = performance.now();
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    if (!game || !state || (phase !== 'play' && phase !== 'over' && phase !== 'ready')) return;
    clock += dt;
    if (phase === 'play') {
      heard.clear();
      acc = Math.min(acc + dt, STEP * 6);
      while (acc >= STEP) {
        acc -= STEP;
        const input: ArcadeInput = { ...held, pressed };
        pressed = false;
        game.rules.step(state, input, STEP);
        // (its sounds: each kind once a frame)
        const ev = (state as { ev?: ChipEv[] }).ev;
        if (ev) for (const e of ev) heard.add(e);
        if (game.rules.over(state)) {
          finish();
          break;
        }
      }
      for (const e of heard) d.sfx((id === 'bowl' ? LANE_SOUNDS : CHIPS)[e]);
      hud();
    }
    game.draw(ctx, state, clock);
    game.show?.(state, spot);
    // (the camera with the game: behind the cue as it turns, Degen in the shot)
    const v = game.view?.(state, spot);
    if (v) d.frameAt(v, true);
    // (the dance: he keeps dancing while the steps land, cheers at each tens of combo)
    if (id === 'dance' && phase === 'play') {
      const st = state as { lastStep: { judge: string; at: number } | null; combo: number; t: number };
      if (st.lastStep && st.lastStep.judge !== 'miss' && st.t - danced > 1.6) (danced = st.t), d.emote(st.combo && st.combo % 25 === 0 ? 'cheer' : 'dance');
    }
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
    /** It covers the city (drawn seldom behind): a full-screen game; the dance and the claw need it drawn every frame */
    get covers() {
      return phase !== 'off' && (!game || game.mode === 'screen');
    },
    /** The cabinets' ids in the hall's order (the smoke test's) */
    ids: CABINETS.map((c) => c.id),
  };
}
export type ArcadeUI = ReturnType<typeof createArcadeUI>;
