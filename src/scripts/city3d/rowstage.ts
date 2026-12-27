/*
 * What happens in the way down's two cut scenes (scenefilms.ts, docs/lot9-story-plan.md Phase 2), worked out from the
 * film's time: the caravan's boards swinging out in one piece with the light coming up the stairs behind them, and Tallow
 * Row's lamps catching one after another away down the street. And in the last one (Phase 3): the last lamp catching,
 * the windows coming on back down the whole Row, then up in Lot 9 its lights back on at once, and Wick's lantern lit.
 * DOM-free, tested in tests/scenes.test.ts; drawn and done by rowstage3d.ts.
 */
import { LAMPS, LAST, ROW_LEN, ROW_Y, spot } from './tallowrow';

/** A place on the Row for a camera: along it, across it, over its cobbles */
export const rowAt = (s: number, u: number, y: number): [number, number, number] => {
  const [x, z] = spot(s, u);
  return [x, ROW_Y + y, z];
};

export interface RowStage {
  /** The caravan's: when its boards start to swing */
  open?: number;
  /** The caravan's only in this much of a longer film (from, to: the trailer), else all of it */
  way?: [number, number];
  /** The Row's: when the first lamp past the stairs' own catches, and how long after it each of the others does */
  lamps?: { at: number; each: number };
  /** The last one's: when the last lamp catches; when the windows start to come on, and how long till the furthest is */
  last?: number;
  home?: { at: number; over: number; /** Everybody's about, and Wick's lantern off its hook, from this cut on */ from: number };
  /** And when it's up in Lot 9: its power's off till `back`; Wick's lantern's lit from `wick` */
  up?: { back: number; wick: number };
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
  const caught = (at: number) => {
    const k = Math.min(1, Math.max(0, (t - at) / CATCH));
    return k * k * (3 - 2 * k);
  };
  return LAMPS.map((_, i) => {
    if (i === LAST) return s.last === undefined ? 0 : caught(s.last);
    if (i === 0 || !s.lamps) return 1;
    return caught(s.lamps.at + (i - 1) * s.lamps.each);
  });
}
/** Nobody's window lit, and everybody's: how far along the Row they're lit from (`homeAt()`) */
export const NONE_HOME = ROW_LEN + 2;
export const ALL_HOME = -1;
/** The windows lit at `t`: those further along than this (from the last lamp's end back to the stairs) */
export const homeAt = (s: RowStage, t: number) => (!s.home || t < s.home.at ? NONE_HOME : NONE_HOME + (ALL_HOME - NONE_HOME) * Math.min(1, (t - s.home.at) / s.home.over));
/** Lot 9's power at `t`: off, then back all at once with the least dip after it */
export function backAt(s: RowStage, t: number) {
  if (!s.up) return 1;
  const d = t - s.up.back;
  if (d < 0) return 0;
  return d < 0.08 ? d / 0.08 : d < 0.2 ? 1 - 0.5 * ((d - 0.08) / 0.12) : Math.min(1, 0.5 + (d - 0.2) / 0.25);
}
/** Which way Wick's looking at `t`: down at her lantern as it catches, then up and round to the fire (yaw, and how far down) */
export function wickLook(s: RowStage, t: number): [number, number] {
  if (!s.up) return [0, 0];
  const k = Math.min(1, Math.max(0, (t - s.up.wick - 0.45) / 1.3));
  const e = k * k * (3 - 2 * k);
  return [0.95 - 0.8 * e, 0.45 - 0.45 * e];
}
/** Wick's lantern at `t`: it catches as the lamps do, slower */
export const lanternGlow = (s: RowStage, t: number) => (s.up ? Math.min(1, Math.max(0, (t - s.up.wick) / 0.7)) : 0);
/** When each of them catches (for the sound of it) */
export const catches = (s: RowStage) => (s.lamps ? Array.from({ length: LAST - 1 }, (_, i) => s.lamps!.at + i * s.lamps!.each) : []);
