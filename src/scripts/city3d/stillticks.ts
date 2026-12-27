/*
 * When a still city's ticks run again (DOM-free, tested in tests/stillticks.test.ts; read by index.ts). Under
 * prefers-reduced-motion the city stands still: its ticks run on the first frame only, with the time held at 0. But
 * some ticks move nothing and follow the sky instead (the murk past the wall darkening at night, wall3d.ts; the
 * districts' night lights, which read `night`). When the sky's conditions change after the first frame (the menu's
 * time or weather, the live hour going on, the review shots' night), they kept the first frame's: the murk a pale
 * day grey under a night sky. So a still city runs its ticks once more when the sky has settled somewhere that's
 * moved on by a step since they last ran: once a change, not on every step of the sky's glide to it. The time stays
 * at 0, so nothing moves: only the lights and colours catch up.
 *
 * Two more things a still city's ticks missed (2026-12-27). A district's chunk adds its ticks after the first frame,
 * so what's placed only in a tick (the river's boats, riverlife3d.ts) never was: ticks added since the last look run
 * once, on their own, the rest left alone. And many ticks hide what's far from the camera: run once from far off, it
 * stayed hidden when you got there, so they all run again once the camera's `EYE_STEP` from where they last ran.
 *
 * A tick that only shows what's so now, moving nothing over time (Degen's clothes drawn while the camera's upstairs in
 * his house, its curtains open or shut), can't wait for a step of the camera's: marked `always`, it runs every frame.
 */

/** A tick of the city's (world.ts `Tick`); `always`: every frame in a still city too, so it must be cheap and move nothing over time */
export interface StillTick<E> {
  (env: E): void;
  always?: boolean;
}

/** Run the ticks from the `from`th on, and before it those marked `always`; whether any from there on ran (so the city wants drawing) */
export function runTicks<E>(ticks: readonly StillTick<E>[], env: E, from: number): boolean {
  for (let i = 0; i < ticks.length; i++) if (i >= from || ticks[i].always) ticks[i](env);
  return from < ticks.length;
}

/** What the ticks read of the sky (world.ts `Env`'s share of it) */
export type SkyState = { night: number; day: number; rain: number; hour: number };

/** How far night, day or rain (each 0 to 1) moves on before the ticks run again */
export const SKY_STEP = 0.02;
/** ... and the hour (0 to 24, round the clock) */
export const HOUR_STEP = 0.25;

/** How far (units, over the ground) the camera moves before the ticks run again: well inside the reach they show things at (80 to 260) */
export const EYE_STEP = 40;

/** How little the sky may move in a frame and still count as settled (done gliding to a new time or weather; the hour ten times this, so the live clock's own minutes count as settled) */
export const SETTLED = 1e-4;

/** Whether the sky has moved on by a step since `last` (NaN in `last`: never ran) */
export function skyMoved(last: SkyState, now: SkyState): boolean {
  const off = (a: number, b: number) => !(Math.abs(a - b) < SKY_STEP);
  const h = Math.abs(last.hour - now.hour) % 24;
  return off(last.night, now.night) || off(last.day, now.day) || off(last.rain, now.rain) || !(Math.min(h, 24 - h) < HOUR_STEP);
}

const copy = (to: SkyState, from: SkyState) => {
  to.night = from.night;
  to.day = from.day;
  to.rain = from.rain;
  to.hour = from.hour;
};
const nothing = (): SkyState => ({ night: NaN, day: NaN, rain: NaN, hour: NaN });

/**
 * A still city's ticks: `due(sky, count, x, z)` once a frame, with how many ticks there are (they're only ever added
 * to) and where the camera is, gives the first one to run, the rest after it: 0 for all of them, `count` for none.
 * All on the first frame, and then once the sky has settled somewhere that's moved on by a step from where they last
 * ran, or the camera has; only the new ones when some have been added. Not on every step of the sky's glide between
 * times: that ran them (and drew the city) dozens of times on the way, which held a slow renderer's building back
 * for good.
 */
export function createStillTicks() {
  const ran = nothing();
  const prev = nothing();
  let known = 0;
  let ranX = NaN;
  let ranZ = NaN;
  return {
    due(now: SkyState, count: number, x: number, z: number): number {
      const dh = Math.abs(prev.hour - now.hour) % 24;
      const settled = Math.abs(prev.night - now.night) < SETTLED && Math.abs(prev.day - now.day) < SETTLED && Math.abs(prev.rain - now.rain) < SETTLED && Math.min(dh, 24 - dh) < SETTLED * 10;
      copy(prev, now);
      const from = known;
      known = count;
      // (the first frame: nowhere yet, so never within a step of it)
      const near = Math.hypot(x - ranX, z - ranZ) < EYE_STEP;
      if (near && !(settled && skyMoved(ran, now))) return from;
      copy(ran, now);
      ranX = x;
      ranZ = z;
      return 0;
    },
  };
}
