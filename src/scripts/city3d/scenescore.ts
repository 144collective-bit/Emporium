/*
 * What each cut scene sounds like (docs/editor-plan.md Phase 5): one of the city's own tracks (music/tracks.ts), laid
 * so a bar lands on the scene's telling cut and the last chord on its end, ringing on into the game; and the sounds of
 * what's seen. DOM-free, tested in tests/scenes.test.ts; played by scenesound.ts.
 */
import { filmLength, isPaired, onScreen, PAIR_HIT, type Film } from './film';
import type { Sfx } from './combat';
import type { SceneId } from './scenes';
import { catches } from './rowstage';
import { RING, trackOf } from '../music/tracks';
import type { Voice } from '../music/synth';

/** Its track, and the shot a bar lands on. `without`: a sound left out (the ring's bell is the game's own, as the bout starts) */
export const SCENE_TRACKS: Record<SceneId, { track: string; on: string; without?: Voice }> = {
  home: { track: 'dawn', on: 'desk' },
  emporium: { track: 'rise', on: 'bump' },
  fight: { track: 'bell', on: 'degen', without: 'ring' },
  lot9: { track: 'night', on: 'lit' },
  caravan: { track: 'night', on: 'boards' },
  row: { track: 'lamplight', on: 'lamps' },
  lamp: { track: 'lamplight', on: 'wick' },
};
/** The most it's held back to land there (bars); past that it starts part way in */
const LATE = 0.1;

export interface SceneScore {
  track: string;
  without?: Voice;
  /** Its whole length, where in it the scene starts (below 0: that long after), and where in it the last chord lands (s) */
  secs: number;
  skip: number;
  end: number;
  cues: { at: number; sfx: Sfx; gain: number }[];
}
/** `still`: held still under reduced motion, for this long (s) */
export function sceneScore(id: SceneId, f: Film, still = 0): SceneScore {
  const { track, on, without } = SCENE_TRACKS[id];
  const bar = 240 / trackOf(track)!.bpm;
  const len = still || filmLength(f);
  const mark = still ? 0 : f.shots.slice(0, f.shots.findIndex((s) => s.id === on)).reduce((t, s) => t + s.dur, 0);
  const before = mark ? Math.max(1, Math.ceil(mark / bar - LATE)) : 0;
  const after = Math.max(1, Math.round((len - mark) / bar));
  const end = (before + after) * bar;
  const cues: SceneScore['cues'] = [];
  // (two fists or two palms meeting, where it's seen)
  if (!still)
    for (const p of f.props ?? [])
      for (const k of p.keys)
        if (isPaired(k.moment) && !p.who && onScreen(f, p, k.at + PAIR_HIT[k.moment])) cues.push({ at: k.at + PAIR_HIT[k.moment], sfx: 'climbGrab', gain: 0.8 });
  // (Lot 9's power going: a clunk down the lane)
  if (!still && f.lot9) cues.push({ at: f.lot9.out, sfx: 'gear', gain: 0.9 });
  // (the caravan's boards let go; each of the Row's lamps catching, further off each time)
  if (!still && f.row?.open !== undefined) cues.push({ at: f.row.open, sfx: 'houseDoor', gain: 0.8 });
  if (!still && f.row) catches(f.row).forEach((at, i) => cues.push({ at, sfx: 'lampOn', gain: 0.75 / (1 + i * 0.4) }));
  // (the last lamp; Lot 9's power back, a clunk again; and Wick's lantern)
  if (!still && f.row?.last !== undefined) cues.push({ at: f.row.last, sfx: 'lampOn', gain: 0.9 });
  if (!still && f.row?.up) cues.push({ at: f.row.up.back, sfx: 'gear', gain: 0.8 }, { at: f.row.up.wick, sfx: 'lampOn', gain: 0.5 });
  return { track, without, secs: end + RING, skip: before * bar - mark, end, cues };
}
