/*
 * The free-run's cards and strip (docs/emporium-plan.md Phase 12; the course and its rules freerun.ts, drawn by
 * freerun3d.ts in the inside's chunk). The start's prompt on the main tower's T20 opens the ready card; Start puts him
 * at the start and the clock runs while he runs the course in walk mode, the strip along the top its clock and the next
 * checkpoint. A fall into the drop puts him back at the last checkpoint; leaving the course ends the run. Laser tag's
 * cards and strip (lasertag-ui.ts, arcade.css's `.ltag`).
 */
import type { GameDeps } from './ui';
import { DAILY_XP, STEP, cabinet, dailyFor, finishArcadeRun } from './arcade';
import { dayKey } from './tycoon';
import { checkPose, createRun, inCourse, runOver, runPoints, stepRun, type RunState } from './freerun';

export interface RunDeps extends GameDeps {
  /** Put him somewhere (`y` over the slab, as walk.ts `placeAt()`) */
  place(at: { x: number; z: number; y: number; yaw: number }): void;
  /** Where he is (his feet) */
  where(): { x: number; y: number; z: number };
  /** A card opened: the mouse let go, any other card closed */
  opened(): void;
}
export type RunUI = ReturnType<typeof createFreeRun>;

const X_ICON = '<svg class="mk-xi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><use href="#mk-x" /></svg>';

export function createFreeRun(root: HTMLElement, d: RunDeps) {
  const g = cabinet('run');
  const el = document.createElement('div');
  el.className = 'ltag mk';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', g.name);
  el.innerHTML = `<div class="ltag-card" data-run-ready><button type="button" class="mk-x ltag-x" data-run-close aria-label="Close">${X_ICON}</button><b>${g.name}</b><p>${g.line}</p><p class="ltag-controls">${g.controls}</p><p class="ltag-daily" data-run-daily hidden></p><button type="button" class="mk-btn ltag-go" data-run-start>Start</button></div>
<div class="ltag-card" data-run-over hidden><button type="button" class="mk-x ltag-x" data-run-done-x aria-label="Close">${X_ICON}</button><b data-run-head>Finished</b><p class="ltag-final"><span>Score</span><b data-run-final>0</b></p><p class="ltag-new" data-run-new hidden>New best</p><p class="ltag-xp" data-run-xp></p><p class="ltag-new" data-run-prize hidden></p><div class="ltag-btns"><button type="button" class="mk-btn ltag-go" data-run-again>Again</button><button type="button" class="mk-btn" data-run-done>Done</button></div></div>`;
  const strip = document.createElement('div');
  strip.className = 'ltag-strip mk';
  strip.hidden = true;
  strip.innerHTML = `<b class="ltag-name">${g.name}</b><span data-run-hud></span><button type="button" class="mk-x ltag-x" data-run-quit aria-label="End the run">${X_ICON}</button>`;
  root.append(el, strip);
  const q = <T extends HTMLElement>(s: string, from: HTMLElement = el) => from.querySelector<T>(`[data-run-${s}]`)!;
  for (const e of [el, strip]) {
    e.style.setProperty('--arcade-a', g.colours[0]);
    e.style.setProperty('--arcade-b', g.colours[1]);
  }

  let phase: 'off' | 'ready' | 'play' | 'over' = 'off';
  let state: RunState | null = null;
  let acc = 0;
  /** A moment after a fall before the drop counts again (he's put back; the ground under him settles) */
  let grace = 0;
  const show = (which: 'ready' | 'over' | null) => {
    el.hidden = which === null;
    q('ready').hidden = which !== 'ready';
    q('over').hidden = which !== 'over';
  };

  function open() {
    if (phase !== 'off') return;
    d.opened();
    phase = 'ready';
    const today = dayKey(Date.now());
    const dc = dailyFor(today);
    const dl = d.save().arcade.daily;
    const bestToday = dl.day === today && dl.id === dc.id ? dl.best : 0;
    q('daily').hidden = dc.id !== 'run';
    if (dc.id === 'run') q('daily').textContent = dl.day === today && dl.id === dc.id && dl.done ? `Today's challenge: beaten · best today ${bestToday}` : `Today's challenge: beat ${dc.target} for ${DAILY_XP} XP · best today ${bestToday}`;
    show('ready');
    q<HTMLButtonElement>('start').focus({ preventScroll: true });
  }
  function start() {
    state = createRun();
    acc = 0;
    grace = 0.3;
    phase = 'play';
    show(null);
    d.place(checkPose(0));
    strip.hidden = false;
    paint();
    d.sfx('go');
  }
  function finish() {
    if (!state) return;
    phase = 'over';
    strip.hidden = true;
    const s = d.save();
    const r = finishArcadeRun(s, 'run', runPoints(state));
    d.commit();
    q('head').textContent = state.time > 0 ? 'Finished' : 'Run over';
    q('final').textContent = String(r.score);
    q('new').hidden = !r.best || r.score === 0;
    q('prize').hidden = !r.daily;
    if (r.daily) q('prize').textContent = `Today's challenge beaten`;
    q('xp').textContent = r.xp ? `+${r.xp} XP${r.capped ? ' · the day’s arcade XP is used up' : ''}` : r.capped ? 'The day’s arcade XP is used up' : '';
    d.sfx(r.levels ? 'levelup' : 'finish');
    d.opened();
    show('over');
    q<HTMLButtonElement>('again').focus({ preventScroll: true });
  }
  function close() {
    phase = 'off';
    state = null;
    show(null);
    strip.hidden = true;
  }
  q('start').addEventListener('click', start);
  q('close').addEventListener('click', close);
  q('again').addEventListener('click', start);
  for (const k of ['done', 'done-x']) q(k).addEventListener('click', close);
  q('quit', strip).addEventListener('click', () => phase === 'play' && finish());
  // (Esc shuts the card, wherever the focus is, and stops there: on to the page, the same press opened the pause
  // hub behind it; caught before the page's own keys, as the arcade's cards are, arcade-ui.ts)
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || el.hidden) return;
    e.stopImmediatePropagation();
    close();
  }, true);

  let lastHud = '';
  function paint() {
    if (state && state.hud !== lastHud) q('hud', strip).textContent = lastHud = state.hud;
  }
  const SOUNDS = { blip: 'chipBlip', score: 'chipScore', hit: 'denied', lose: 'denied', power: 'chipPower' } as const;

  /** Each frame while a run's on (index.ts's loop) */
  function frame(dt: number) {
    if (phase !== 'play' || !state) return;
    const p = d.where();
    if (!inCourse(p.x, p.y, p.z)) return finish();
    grace = Math.max(0, grace - dt);
    acc = Math.min(acc + dt, STEP * 8);
    while (acc >= STEP) {
      acc -= STEP;
      const fell = stepRun(state, p.x, grace > 0 ? p.y + 1 : p.y, p.z, STEP);
      for (const e of state.ev) d.sfx(SOUNDS[e]);
      if (fell) {
        d.place(checkPose(state.back));
        grace = 0.3;
        break;
      }
      if (runOver(state)) return finish();
    }
    paint();
  }

  return {
    open,
    close,
    frame,
    get active() {
      return phase !== 'off';
    },
    get playing() {
      return phase === 'play';
    },
    /** The run's clock and checkpoint, for the smoke test */
    get state() {
      return state ? { t: state.t, next: state.next, falls: state.falls } : null;
    },
  };
}
