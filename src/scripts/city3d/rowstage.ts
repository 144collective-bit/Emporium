/*
 * What happens in the way down's two cut scenes (scenefilms.ts, docs/lot9-story-plan.md Phase 2), worked out from the
 * film's time: the caravan's boards swinging out in one piece with the light coming up the stairs behind them, and Tallow
 * Row's lamps catching one after another away down the street. DOM-free, tested in tests/scenes.test.ts; drawn and done
 * by rowstage3d.ts.
 */
import { LAMPS, LAST } from './tallowrow';

export interface RowStage {
  /** The caravan's: when its boards start to swing */
  open?: number;
  /** The Row's: when the first lamp past the stairs' own catches, and how long after it each of the others does */
  lamps?: { at: number; each: number };
}
/** How far the boards swing out (radians), and how long they take */
export const SWING = 1.95;
export const SWING_T = 1.15;
/** How far open they are at `t`: they start slow, and settle back a little off their stop */
export function doorAt(s: RowStage, t: number) {
  if (s.open === undefined) return 0;
  const k = Math.min(1, Math.max(0, (t - s.open) / SWING_T));
  const settle = t > s.open + SWING_T ? Math.exp(-(t - s.open - SWING_T) * 4) * Math.sin((t - s.open - SWING_T) * 7) * 0.05 : 0;
  return SWING * (k * k * (3 - 2 * k)) - settle;
}
/** The light up the stairs: a line of it round the boards first, then all of it as they swing */
export function stairLight(s: RowStage, t: number) {
  if (s.open === undefined) return 0;
  const k = Math.min(1, Math.max(0, (t - s.open + 0.5) / 2.1));
  return k * k * (3 - 2 * k);
}
/** How long a gas lamp takes to catch and come up */
const CATCH = 0.4;
/** Each lamp's light at `t`: the stairs' own is lit, the last stays out, the rest come up in turn */
export function lampsAt(s: RowStage, t: number): number[] {
  return LAMPS.map((_, i) => {
    if (i === LAST) return 0;
    if (i === 0 || !s.lamps) return 1;
    const k = Math.min(1, Math.max(0, (t - s.lamps.at - (i - 1) * s.lamps.each) / CATCH));
    return k * k * (3 - 2 * k);
  });
}
/** When each of them catches (for the sound of it) */
export const catches = (s: RowStage) => (s.lamps ? Array.from({ length: LAST - 1 }, (_, i) => s.lamps!.at + i * s.lamps!.each) : []);
