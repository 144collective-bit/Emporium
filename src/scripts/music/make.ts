/*
 * One of the city's own tracks made on this device, a little at a time so the page never stops for it
 * (docs/editor-plan.md Phase 4). Gives a WAV file and how long its beat is.
 */
import { play, wavOf } from './synth';
import { scoreOf, trackOf } from './tracks';

/** How long it works before letting the page have a turn (ms) */
const TURN = 12;
const breathe = () => new Promise<void>((r) => setTimeout(r));

/** `secs` long; `on` hears how far it's got (0 to 1). Null: called off */
export async function makeTrack(id: string, secs: number, signal: AbortSignal, on: (k: number) => void): Promise<{ blob: Blob; beat: number } | null> {
  const t = trackOf(id);
  if (!t) return null;
  const s = scoreOf(t, secs);
  const g = play(s.notes, s.secs, s.beat);
  let since = performance.now();
  for (;;) {
    const r = g.next();
    if (r.done) return { blob: new Blob([wavOf(r.value)], { type: 'audio/wav' }), beat: s.beat };
    if (performance.now() - since < TURN) continue;
    on(r.value);
    await breathe();
    if (signal.aborted) return null;
    since = performance.now();
  }
}
