/*
 * The city's recordings (docs/sound-plan.md): short takes, fetched only once sound is on, each let go of if it doesn't
 * arrive: `play()` says whether it had one, and sound.ts makes the sound itself if not. Where they come from is in
 * src/assets/audio/CREDITS.md; scripts/make-gunsounds.mjs cuts them.
 */
import { nextTake } from './gunsound';

const FILES = import.meta.glob<string>('../../assets/audio/*.mp3', { eager: true, query: '?url&no-inline', import: 'default' });
/** At most this many at once, the oldest let go first (a belt-fed's tails run over each other) */
const VOICES = 16;

export function createSoundbank(ctx: AudioContext) {
  /** A clip's takes (`rifle-1.mp3`, `rifle-2.mp3`: `rifle`), with where each starts */
  const takes = new Map<string, { buf: AudioBuffer; from: number }[]>();
  const last = new Map<string, number>();
  const playing: AudioBufferSourceNode[] = [];
  for (const [path, url] of Object.entries(FILES)) {
    const name = path.replace(/^.*\//, '').replace(/(-\d+)?\.mp3$/, '');
    void fetch(url)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((b) => ctx.decodeAudioData(b))
      .then((buf) => {
        // (an MP3 starts with a little silence of the encoder's, which not every browser takes off: a shot can't wait for it)
        const a = buf.getChannelData(0);
        const from = Math.max(0, a.findIndex((v) => Math.abs(v) > 0.02)) / buf.sampleRate;
        takes.set(name, [...(takes.get(name) ?? []), { buf, from }]);
      })
      .catch(() => {});
  }
  return {
    has: (name: string) => takes.has(name),
    /** One of its takes into `to`, never the same twice running, each a little higher or lower, louder or softer than the last */
    play(name: string, to: AudioNode, at: number, gain = 1, rate = 1) {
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
      playing.push(src);
      src.onended = () => {
        const i = playing.indexOf(src);
        if (i >= 0) playing.splice(i, 1);
      };
      if (playing.length > VOICES) playing.shift()!.stop();
      return true;
    },
  };
}
