/*
 * The first-person tuning panel (?fp in the address: docs/fp-arms-plan.md, the owner's call, 2026-12: "a tuning page
 * with sliders"): every number of the running arms' swing (fpfeel.ts `SWING`, fparm.ts `swingArm()`), the view's step (fpfeel.ts
 * `STEP_FEEL`) the moments (fpfeel.ts `MOMENTS`: jumps, landings, stopping, the sprint), the gun's hands
 * (`GUN_FEEL`) and how it's carried (`GUN_CARRY`: the low ready, the sprint, relaxed, at a wall), standing still (`IDLE`: the breath, the glance at his hands) and the neck (`NECK`: the head turning
 * before the body, the arms with the chest) on a slider, changed live as you run in first person. Copy puts them all on the clipboard as text, to
 * send back so they can be made the city's own; Reset puts them back. Nothing is kept: a reload starts from the
 * city's numbers. Its own chunk, loaded only with ?fp; never in the boot.
 */
import { GUN_CARRY, GUN_FEEL, IDLE, MOMENTS, NECK, STEP_FEEL, SWING } from './fpfeel';

type Obj = Record<string, number | number[]>;
/** A slider: its label (1-3 words), the numbers it moves, which (`i`, of a list), and its range */
interface Row {
  label: string;
  of: Obj;
  key: string;
  i?: number;
  min: number;
  max: number;
}

const arm = (label: string, key: keyof typeof SWING, min: number, max: number, i?: number): Row => ({ label, of: SWING as unknown as Obj, key, i, min, max });
const view = (label: string, key: keyof typeof STEP_FEEL, min: number, max: number, i?: number): Row => ({ label, of: STEP_FEEL as unknown as Obj, key, i, min, max });
const mo = <K extends keyof typeof MOMENTS>(label: string, part: K, key: keyof (typeof MOMENTS)[K], min: number, max: number, i?: number): Row => ({ label, of: MOMENTS[part] as unknown as Obj, key: key as string, i, min, max });
const gun = (label: string, key: keyof typeof GUN_FEEL, min: number, max: number): Row => ({ label, of: GUN_FEEL as unknown as Obj, key, min, max });
const idle = (label: string, of: object, key: string, min: number, max: number, i?: number): Row => ({ label, of: of as Obj, key, i, min, max });
const neck = (label: string, key: keyof typeof NECK, min: number, max: number): Row => ({ label, of: NECK as unknown as Obj, key, min, max });
/** A walk / jog / sprint triple: three sliders */
const gaits = (label: string, key: keyof typeof STEP_FEEL, max: number) => ['Walk', 'Jog', 'Sprint'].map((g, i) => view(`${label} ${g.toLowerCase()}`, key, 0, max, i));

const GROUPS: { name: string; rows: Row[] }[] = [
  {
    name: 'Arms',
    rows: [
      arm('Drive share', 'drive', 0.2, 0.7),
      arm('Pop', 'snap', 0, 2.5),
      arm('Wrist roll', 'roll', 0, 1),
      arm('Front across', 'fwd', 0, 0.25, 0),
      arm('Front height', 'fwd', -0.5, -0.1, 1),
      arm('Front reach', 'fwd', -0.5, -0.1, 2),
      arm('Sprint across', 'sprintFwd', 0, 0.25, 0),
      arm('Sprint height', 'sprintFwd', -0.45, -0.08, 1),
      arm('Sprint reach', 'sprintFwd', -0.5, -0.1, 2),
      arm('Back height', 'back', -0.5, -0.25, 1),
      arm('Walk height', 'walkFwd', -0.55, -0.15, 1),
      arm('Loop out', 'loop', -0.05, 0.05, 0),
      arm('Loop up', 'loop', -0.05, 0.05, 1),
      arm('Shoulder in', 'shoulder', 0, 0.04, 0),
      arm('Shoulder ahead', 'shoulder', 0, 0.08, 2),
      arm('Left smaller', 'asym', 0, 0.3),
      arm('Left late', 'lag', 0, 0.2),
      arm('Step bounce', 'bounce', 0, 0.8),
      arm('Walk drive', 'walkDrive', 0.2, 0.7),
      arm('Walk pop', 'walkSnap', 0, 1.5),
      arm('Walk loop', 'walkLoop', 0, 1),
      arm('Walk bounce', 'walkBounce', 0, 1),
      arm('Sprint throw', 'boost', 0, 0.08, 1),
      arm('Throw ahead', 'boost', -0.08, 0, 2),
      arm('Phone in', 'tight', 0, 0.8, 0),
      arm('Phone lift', 'tight', 0, 0.3, 1),
    ],
  },
  {
    name: 'Moments',
    rows: [
      mo('Jump height', 'air', 'up', -0.35, -0.1, 1),
      mo('Jump width', 'air', 'up', 0.1, 0.4, 0),
      mo('Fall height', 'air', 'fall', -0.35, -0.08, 1),
      mo('Fall width', 'air', 'fall', 0.1, 0.4, 0),
      mo('Arms up', 'air', 'in', 2, 20),
      mo('Arms down', 'air', 'out', 2, 20),
      mo('Land dip', 'land', 'dip', 0, 1.5),
      mo('Stumble from', 'land', 'hard', 0.2, 1),
      mo('Stumble time', 'land', 'time', 0.2, 1.5),
      mo('Brace out', 'land', 'brace', 0, 0.15, 0),
      mo('Brace ahead', 'land', 'brace', -0.15, 0, 2),
      mo('Lurch down', 'land', 'pitch', 0, 0.15),
      mo('Lurch roll', 'land', 'roll', 0, 0.1),
      mo('Stop time', 'stop', 'time', 0.4, 2),
      mo('Stop swing', 'stop', 'reach', 0.5, 1.5),
      mo('Stop height', 'stop', 'ahead', -0.4, -0.15, 1),
      mo('Sprint lean', 'sprint', 'lean', 0, 0.08),
      mo('Lean back', 'sprint', 'back', 0, 0.04),
      mo('Lean time', 'sprint', 'time', 0.2, 1),
    ],
  },
  {
    name: 'Gun',
    rows: [
      gun('Step drop', 'bounce', 0, 0.4),
      gun('Land drop', 'land', 0, 1),
      gun('Spring', 'spring', 40, 400),
      gun('Damping', 'damp', 4, 40),
      gun('Jump rise', 'up', 0, 0.03),
      gun('Fall rise', 'fall', 0, 0.04),
      gun('Jump tip', 'tip', 0, 0.2),
      gun('Stumble drop', 'drop', 0, 0.06),
      gun('Stumble roll', 'roll', 0, 0.3),
      gun('Stumble tip', 'stumbleTip', 0, 0.25),
      gun('Stop swing', 'ahead', 0, 0.04),
      gun('Stop tip', 'stopTip', 0, 0.15),
      gun('Sprint tip', 'sprintTip', 0, 0.3),
      gun('Aimed calm', 'aimed', 0, 1),
    ],
  },
  {
    name: 'Carry',
    rows: [
      idle('Jog tip', GUN_CARRY.jog, 'pitch', -0.8, 0),
      idle('Jog low', GUN_CARRY.jog, 'y', -0.08, 0),
      idle('Sprint tip', GUN_CARRY.sprint, 'pitch', -1.2, 0),
      idle('Sprint across', GUN_CARRY.sprint, 'yaw', 0, 1.4),
      idle('Sprint low', GUN_CARRY.sprint, 'y', -0.15, 0),
      idle('Sprint roll', GUN_CARRY.sprint, 'roll', -0.8, 0),
      idle('Relax after', GUN_CARRY.idle, 'after', 1, 12),
      idle('Relax tip', GUN_CARRY.idle, 'pitch', -0.5, 0),
      idle('Wall reach', GUN_CARRY.wall, 'reach', 0.5, 1),
      idle('Wall lift', GUN_CARRY.wall, 'pitch', 0, 1.2),
      idle('Back up', GUN_CARRY as unknown as object, 'up', 2, 30),
      idle('Down again', GUN_CARRY as unknown as object, 'down', 1, 12),
    ],
  },
  {
    name: 'Idle',
    rows: [
      idle('Breath time', IDLE.breath, 'period', 2, 8),
      idle('Breath rise', IDLE.breath, 'rise', 0, 0.01),
      idle('Breath nod', IDLE.breath, 'nod', 0, 0.01),
      idle('Glance after', IDLE.glance, 'first', 2, 30),
      idle('Glance time', IDLE.glance, 'time', 1, 5),
      idle('Glance height', IDLE.glance, 'at', -0.3, -0.12, 1),
      idle('Glance across', IDLE.glance, 'at', 0.04, 0.2, 0),
      idle('Turn over', IDLE.glance, 'turn', 0, 1),
    ],
  },
  {
    name: 'Neck',
    rows: [
      neck('Head alone', 'turn', 0, 1.2),
      neck('Head running', 'moving', 0, 0.6),
      neck('Body catches', 'catch', 1, 20),
      neck('Most behind', 'most', 0.3, 2),
      neck('Chest down', 'down', 0, 1.2),
    ],
  },
  {
    name: 'View',
    rows: [
      ...gaits('Sway', 'sway', 0.04),
      ...gaits('Roll', 'roll', 0.04),
      ...gaits('Dip', 'dip', 1),
      ...gaits('Nod', 'nod', 0.4),
      view('Spring', 'spring', 40, 400),
      view('Damping', 'damp', 4, 40),
      view('Sprint punch', 'punch', 0, 10),
      view('Punch in', 'punchIn', 0.02, 0.4),
      view('Punch out', 'punchOut', 0.1, 1.2),
    ],
  },
];

const get = (r: Row) => {
  const v = r.of[r.key];
  return Array.isArray(v) ? v[r.i ?? 0] : v;
};
const set = (r: Row, n: number) => {
  const v = r.of[r.key];
  if (Array.isArray(v)) v[r.i ?? 0] = n;
  else r.of[r.key] = n;
};
const digits = (r: Row) => (r.max - r.min >= 50 ? 0 : r.max - r.min >= 2 ? 2 : 3);
const clone = <T>(o: T): T => JSON.parse(JSON.stringify(o)) as T;
/** Back to `from`, in place (the swing and the view read these very objects) */
function restore(into: Obj, from: Obj) {
  for (const k of Object.keys(from)) {
    const v = from[k];
    const was = into[k];
    if (Array.isArray(v) && Array.isArray(was)) v.forEach((n, i) => (was[i] = n));
    else into[k] = v;
  }
}

const X_ICON = '<svg class="mk-xi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><use href="#mk-x" /></svg>';

export function createFpTune(root: HTMLElement) {
  const startArms = clone(SWING) as unknown as Obj;
  const startView = clone(STEP_FEEL) as unknown as Obj;
  const startMoments = clone(MOMENTS);
  const startGun = clone(GUN_FEEL) as unknown as Obj;
  const startIdle = clone(IDLE);
  const startNeck = clone(NECK) as unknown as Obj;
  const startCarry = clone(GUN_CARRY);
  const el = document.createElement('section');
  el.className = 'mk fp-tune';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'First person tuning');
  let html = `<header class="mk-bar"><div class="mk-heading"><h2 class="mk-title">FP tuning</h2></div><button type="button" class="mk-x" data-fpt-x aria-label="Close">${X_ICON}</button></header><div class="fp-tune-body">`;
  let n = 0;
  for (const g of GROUPS) {
    html += `<details${g.name === 'Arms' ? ' open' : ''}><summary>${g.name}</summary>`;
    for (const r of g.rows) {
      const step = (r.max - r.min) / 200;
      html += `<label class="fp-tune-row"><span>${r.label}</span><input type="range" min="${r.min}" max="${r.max}" step="${step}" value="${get(r)}" data-fpt="${n}"><output data-fpt-v="${n}">${get(r).toFixed(digits(r))}</output></label>`;
      n++;
    }
    html += '</details>';
  }
  html += `</div><div class="fp-tune-btns"><button type="button" class="mk-btn" data-fpt-copy>Copy</button><button type="button" class="mk-btn" data-fpt-reset>Reset</button></div><textarea class="fp-tune-out" readonly hidden data-fpt-out></textarea>`;
  el.innerHTML = html;
  root.append(el);
  const rows = GROUPS.flatMap((g) => g.rows);
  const show = (i: number) => (el.querySelector<HTMLOutputElement>(`[data-fpt-v="${i}"]`)!.value = get(rows[i]).toFixed(digits(rows[i])));
  el.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.dataset.fpt === undefined) return;
    const i = Number(t.dataset.fpt);
    set(rows[i], Number(t.value));
    show(i);
  });
  // (the panel's own keys and clicks stay its own: walk mode's keys aren't pressed by moving a slider)
  el.addEventListener('keydown', (e) => e.stopPropagation());
  el.querySelector('[data-fpt-x]')!.addEventListener('click', () => el.remove());
  el.querySelector('[data-fpt-reset]')!.addEventListener('click', () => {
    restore(SWING as unknown as Obj, startArms);
    restore(STEP_FEEL as unknown as Obj, startView);
    for (const k of Object.keys(MOMENTS) as (keyof typeof MOMENTS)[]) restore(MOMENTS[k] as unknown as Obj, startMoments[k] as unknown as Obj);
    restore(GUN_FEEL as unknown as Obj, startGun);
    restore(IDLE.breath as unknown as Obj, startIdle.breath as unknown as Obj);
    restore(IDLE.glance as unknown as Obj, startIdle.glance as unknown as Obj);
    restore(NECK as unknown as Obj, startNeck);
    for (const k of ['jog', 'sprint', 'idle', 'wall'] as const) restore(GUN_CARRY[k] as unknown as Obj, startCarry[k] as unknown as Obj);
    restore(GUN_CARRY as unknown as Obj, { up: startCarry.up, down: startCarry.down, hold: startCarry.hold });
    rows.forEach((r, i) => {
      el.querySelector<HTMLInputElement>(`[data-fpt="${i}"]`)!.value = String(get(r));
      show(i);
    });
  });
  const copyBtn = el.querySelector<HTMLButtonElement>('[data-fpt-copy]')!;
  copyBtn.addEventListener('click', () => {
    const text = JSON.stringify({ SWING, STEP_FEEL, MOMENTS, GUN_FEEL, GUN_CARRY, IDLE, NECK }, (_k, v: unknown) => (typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v));
    const out = el.querySelector<HTMLTextAreaElement>('[data-fpt-out]')!;
    const said = () => {
      copyBtn.textContent = 'Copied';
      setTimeout(() => (copyBtn.textContent = 'Copy'), 1500);
    };
    // (no clipboard: the text shown, selected, to copy by hand)
    const byHand = () => {
      out.hidden = false;
      out.value = text;
      out.select();
    };
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(said, byHand);
    else byHand();
  });
  return el;
}
