/*
 * The city's recordings (docs/sound-plan.md): short takes, fetched only once sound is on, and the background's loops
 * (`loop-*`), each fetched the first time it's asked for. One that doesn't arrive is let go of: `play()` and `loop()`
 * say whether there was one, and sound.ts makes the sound itself if not. Where they come from is in
 * src/assets/audio/CREDITS.md; scripts/make-gunsounds.mjs, make-blasts.mjs and make-citysounds.mjs cut them.
 */
import { nextTake } from './gunsound';

const FILES = Object.entries(import.meta.glob<string>('../../assets/audio/*.mp3', { eager: true, query: '?url&no-inline', import: 'default' })).map(([path, url]) => ({ name: path.replace(/^.*\/|\.mp3$/g, ''), url }));
/** At most this many of each sort at once, the oldest let go first (a belt-fed's tails run over each other; a crowd running doesn't stop a gun) */
const VOICES = { guns: 16, feet: 12, city: 14 };
export type Pool = keyof typeof VOICES;
/** Fetched and decoded this many at a time */
const AT_ONCE = 24;
/** Fetched last: nobody's hurt by the first of these being made instead */
const LATER = /^(air|bird|bump|car-|casing|clang|clank|fence|grab|horn|house-door|owl|splash|thunder)/;
/** Into a loop before it's let go round (s): clear of the silence an MP3 has at its ends (a loop's file runs on 0.3 s past a whole number of seconds) */
const LOOP_FROM = 0.12;

export interface Loop {
  gain: AudioParam;
  rate: AudioParam;
  stop(at: number): void;
}

export function createSoundbank(ctx: AudioContext) {
  /** A clip's takes (`rifle-1.mp3`, `rifle-2.mp3`: `rifle`), with where each starts */
  const takes = new Map<string, { buf: AudioBuffer; from: number }[]>();
  const last = new Map<string, number>();
  const playing: Record<Pool, AudioBufferSourceNode[]> = { guns: [], feet: [], city: [] };
  const loops = new Map<string, AudioBuffer | null>();
  const beds = new Map<string, Loop>();
  const get = (url: string) =>
    fetch(url)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((b) => ctx.decodeAudioData(b));
  // (feet first, then the fights, then what can wait)
  const order = (n: string) => (n.startsWith('step-') ? 0 : LATER.test(n) ? 2 : 1);
  const queue = FILES.filter((f) => !f.name.startsWith('loop-')).sort((a, b) => order(a.name) - order(b.name));
  const next = (): void => {
    const f = queue.shift();
    if (!f) return;
    void get(f.url)
      .then((buf) => {
        // (an MP3 starts with a little silence of the encoder's, which not every browser takes off: a shot can't wait for it)
        const a = buf.getChannelData(0);
        const from = Math.max(0, a.findIndex((v) => Math.abs(v) > 0.02)) / buf.sampleRate;
        const name = f.name.replace(/-\d+$/, '');
        takes.set(name, [...(takes.get(name) ?? []), { buf, from }]);
      })
      .catch(() => {})
      .then(next);
  };
  for (let i = 0; i < AT_ONCE; i++) next();
  /** A loop of its own going round into `to`, silent to start; null till it's here (asking fetches it) */
  function round(name: string, to: AudioNode): Loop | null {
    const buf = loops.get(name);
    if (!buf) {
      const f = buf === undefined && FILES.find((x) => x.name === `loop-${name}`);
      loops.set(name, null);
      if (f)
        void get(f.url)
          .then((b) => loops.set(name, b))
          .catch(() => {});
      return null;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.loopStart = LOOP_FROM;
    src.loopEnd = LOOP_FROM + Math.floor(buf.duration);
    const g = ctx.createGain();
    g.gain.value = 0;
    src.connect(g).connect(to);
    src.start(0, LOOP_FROM + Math.random() * (src.loopEnd - LOOP_FROM));
    return { gain: g.gain, rate: src.playbackRate, stop: (at) => src.stop(at) };
  }
  return {
    round,
    has: (name: string) => takes.has(name),
    /** One of its takes into `to`, never the same twice running, each a little higher or lower, louder or softer than the last */
    play(name: string, to: AudioNode, at: number, gain = 1, rate = 1, pool: Pool = 'guns') {
      const all = takes.get(name);
      if (!all) return false;
      const n = nextTake(all.length, last.get(name) ?? -1, Math.random());
      last.set(name, n);
      const src = ctx.createBufferSource();
      src.buffer = all[n].buf;
      src.playbackRate.value = rate * (0.96 + Math.random() * 0.08);
      const g = ctx.createGain();
      g.gain.value = gain * 10 ** ((Math.random() * 3 - 2) / 20);
      src.connect(g).connect(to);
      src.start(at, all[n].from);
      const on = playing[pool];
      on.push(src);
      src.onended = () => {
        const i = on.indexOf(src);
        if (i >= 0) on.splice(i, 1);
      };
      if (on.length > VOICES[pool]) on.shift()!.stop();
      return true;
    },
    /** A background loop's level (silent to start) and speed: the one, however often it's asked for; null till it's here */
    loop(name: string, to: AudioNode) {
      const is = beds.get(name) ?? round(name, to);
      if (is) beds.set(name, is);
      return is;
    },
  };
}
