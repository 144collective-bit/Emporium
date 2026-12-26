/* One of the city's own tracks played off the page's own thread, so nothing in the game stutters for it (scenesound.ts) */
import { play, type Voice } from './synth';
import { scoreOf, trackOf } from './tracks';

/** `without`: a sound of it left out */
export interface Ask {
  track: string;
  secs: number;
  without?: Voice;
}
/** Samples a second: a quarter fewer than a file's, so it's in sooner on a phone, and no duller to hear */
const RATE = 32000;
const post = postMessage as (m: unknown, give: Transferable[]) => void;
addEventListener('message', (e: MessageEvent<Ask>) => {
  const { track, secs, without } = e.data;
  const s = scoreOf(trackOf(track)!, secs);
  const g = play(s.notes.filter((n) => n.on !== without), s.secs, s.beat, RATE);
  let r = g.next();
  while (!r.done) r = g.next();
  post(r.value, [r.value.l.buffer, r.value.r.buffer]);
});
