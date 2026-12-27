/*
 * Tallow Row's own music (docs/lot9-story-plan.md Phase 3; music/tracks.ts `lamplight`), quiet, while he's down there
 * with the sound on: made on a thread of its own (music/worker.ts), played through, a while of only the Row, and again.
 * With the story's chunk (lot9story3d.ts).
 */
import type { Played } from '../music/synth';
import type { createSound } from './soundlazy';

/** How much of it's made (s), how quiet against a scene's, how long it takes to come up and to go */
const SECS = 72;
const QUIET = 0.4;
const IN = 4;
const OUT = 1.5;
/** How long after he's down it comes in, and how long the Row's left to itself between (s) */
const FIRST = 2;
const REST = 24;

export function rowMusic(sound: Pick<ReturnType<typeof createSound>, 'on' | 'music'>) {
  let made: Played | null = null;
  let worker: Worker | null = null;
  let failed = false;
  let tune: ReturnType<typeof sound.music> = null;
  let wait = FIRST;
  function ask() {
    if (worker || failed) return;
    const quit = () => {
      worker?.terminate();
      worker = null;
    };
    try {
      worker = new Worker(new URL('../music/worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (e: MessageEvent<Played>) => {
        made = e.data;
        quit();
      };
      worker.onerror = () => {
        failed = true;
        quit();
      };
      worker.postMessage({ track: 'lamplight', secs: SECS });
    } catch {
      // (no module workers: the Row's quiet)
      failed = true;
    }
  }
  return {
    /** Each frame walking: `here`, he's down there and nothing else is on */
    step(here: boolean, dt: number) {
      if (!here) {
        if (!tune && !made && !worker) return;
        tune?.stop(OUT);
        tune = made = null;
        worker?.terminate();
        worker = null;
        wait = FIRST;
        return;
      }
      if (tune) {
        if (tune.at() < SECS) return;
        tune = null;
        wait = REST;
      }
      if (!sound.on) return;
      if (!made) ask();
      wait -= dt;
      if (made && wait < 0) tune = sound.music(made, 0, IN, QUIET);
    },
  };
}
