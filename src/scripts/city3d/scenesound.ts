/*
 * A cut scene heard (docs/editor-plan.md Phase 5): its track and its sounds (scenescore.ts), only where the visitor has
 * turned the sound on. The track's made as the scene comes in, on a thread of its own (music/worker.ts); one that's late
 * joins where it should be by then, and one that can't be made is left out. Loaded with the first scene heard.
 */
import type { Played } from '../music/synth';
import type { Film } from './film';
import { sceneScore } from './scenescore';
import type { SceneId } from './scenes';
import type { createSound } from './soundlazy';

/** A skipped one's fade (s), and one that joins late's */
const OUT = 0.3;
const IN = 0.25;

export function sceneSound(id: SceneId, film: Film, still: number, sound: Pick<ReturnType<typeof createSound>, 'music' | 'sfx'>) {
  const s = sceneScore(id, film, still);
  let made: Played | null = null;
  let from = 0;
  let over = false;
  let tune: ReturnType<typeof sound.music> = null;
  let timers: number[] = [];
  let worker: Worker | null = null;
  const letGo = () => {
    worker?.terminate();
    worker = null;
  };
  function join() {
    if (!made || !from || over || tune) return;
    const late = (performance.now() - from) / 1000;
    // (all but over: not worth coming in for)
    if (s.skip + late > s.end - 0.5) return;
    tune = sound.music(made, s.skip + late, late > 0.1 ? IN : 0.02);
  }
  try {
    worker = new Worker(new URL('../music/worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<Played>) => {
      made = e.data;
      letGo();
      join();
    };
    worker.onerror = letGo;
    worker.postMessage({ track: s.track, secs: s.secs, without: s.without });
  } catch {
    /* no module workers: the scene goes on without its music */
  }
  return {
    /** The scene's up: `t` when it was (performance.now()) */
    start(t: number) {
      from = t;
      join();
      // (turned on part way through: only what's still to come)
      const at = (performance.now() - t) / 1000;
      timers = s.cues.filter((c) => c.at > at).map((c) => window.setTimeout(() => sound.sfx(c.sfx, c.gain), (c.at - at) * 1000));
    },
    /** The sound turned on again: joined, if it was off as the track came in (one that's in plays on unheard, in step) */
    again: join,
    /** It's over: the last chord left to ring out over the game, or, skipped before it, the music faded away */
    end() {
      over = true;
      letGo();
      timers.forEach((x) => clearTimeout(x));
      if (!tune) return;
      if (tune.at() < s.end - 0.3) tune.stop(OUT);
      else tune.ring();
    },
  };
}
