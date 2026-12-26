/*
 * The editor's player (docs/editor-plan.md): the cut shown a frame at a time, or played with its sound. Playing, the
 * sound's clock is the time and the pictures keep up with it (one that can't, skips). Each clip near the playhead has
 * its own reader, a few frames and a second or so of sound ahead.
 */
import type { WrappedAudioBuffer, WrappedCanvas } from 'mediabunny';
import { FPS, frameOf, lengthOf, picturesAt, soundsIn, spanOf, type Clip, type Cut, type Heard } from './cut';
import { drawFrame, output, playLevel, playPiece, type Drawn } from './draw';
import { lettersIn, titlePic } from './letters';
import { framesOf, soundOf, timeOf, type Opened, type Pic } from './media';
import { pieceOf } from './mix';

/** Frames read ahead, how long before its start a clip's made ready, how far ahead sound's laid (s) */
const AHEAD = 4;
const READY = 1.5;
const LAID = 1.2;

/** A video clip's frames, in order from a moment */
class Reel {
  private queue: WrappedCanvas[] = [];
  private it: AsyncGenerator<WrappedCanvas, void, unknown>;
  private busy = false;
  private done = false;
  /** Its first frame's in */
  readonly ready: Promise<void>;
  constructor(o: Opened, frame: number) {
    this.it = framesOf(o, AHEAD + 3).canvases(timeOf(o, frame));
    this.ready = this.fill();
  }
  private async fill() {
    if (this.busy) return;
    this.busy = true;
    try {
      while (!this.done && this.queue.length < AHEAD) {
        const r = await this.it.next();
        if (r.done) this.done = true;
        else this.queue.push(r.value);
      }
    } catch {
      this.done = true;
    }
    this.busy = false;
  }
  at(t: number): Pic | null {
    while (this.queue.length > 1 && this.queue[1].timestamp <= t) this.queue.shift();
    void this.fill();
    return this.queue[0]?.canvas ?? null;
  }
  close() {
    this.done = true;
    void this.it.return();
  }
}

/** A clip's sound, laid on the context's clock a little ahead */
class Feed {
  readonly gain: GainNode;
  /** Its fades and joins, and the drop under other sound: apart from its volume, which can change as it plays */
  private env: GainNode;
  private clip: Clip;
  private it: AsyncGenerator<WrappedAudioBuffer, void, unknown>;
  private next: Promise<IteratorResult<WrappedAudioBuffer, void>>;
  private nodes = new Set<AudioBufferSourceNode>();
  private closed = false;
  readonly ready: Promise<unknown>;
  constructor(private ctx: AudioContext, to: AudioNode, o: Opened, private heard: Heard, private start: number) {
    const clip = (this.clip = heard.clip);
    this.gain = ctx.createGain();
    this.gain.gain.value = heard.gain;
    this.env = ctx.createGain();
    this.env.connect(this.gain).connect(to);
    const from = clip.from / FPS + Math.max(0, start - clip.at / FPS);
    this.it = soundOf(o).buffers(from, (clip.from + clip.len) / FPS);
    this.next = this.it.next();
    this.ready = this.next.catch(() => undefined);
  }
  /** `t0`: the context's time the play began at */
  async run(t0: number) {
    playLevel(this.env.gain, this.heard.points, this.start, t0);
    try {
      while (!this.closed) {
        const r = await this.next;
        if (r.done || this.closed) break;
        this.next = this.it.next();
        const p = pieceOf(this.clip, r.value.timestamp, r.value.duration, this.start);
        if (!p) continue;
        const at = t0 + p.when - this.start;
        const n = playPiece(this.ctx, this.env, r.value.buffer, p, at);
        if (n) {
          this.nodes.add(n);
          n.onended = () => this.nodes.delete(n);
        }
        while (!this.closed && at - this.ctx.currentTime > LAID) await new Promise((ok) => setTimeout(ok, 120));
      }
    } catch {
      // (a damaged stretch: silent from there)
    }
  }
  close() {
    this.closed = true;
    void this.next.catch(() => undefined).then(() => this.it.return());
    for (const n of this.nodes) n.stop();
    this.env.disconnect();
    this.gain.disconnect();
  }
}

export interface PlayerOpts {
  canvas: HTMLCanvasElement;
  cut(): Cut;
  opened(media: string): Opened | undefined;
  /** The game's title logo, for a title that's it */
  logo: string;
  /** The playhead's moved (whole frames), or playing began or stopped */
  moved(frame: number, playing: boolean): void;
}

export function createPlayer(o: PlayerOpts) {
  const g = o.canvas.getContext('2d', { alpha: false })!;
  let frame = 0;
  let playing = false;
  /** Each play's own number: what a stopped one was still waiting for is dropped */
  let run = 0;
  let raf = 0;
  let ctx: AudioContext | null = null;
  let out: GainNode | null = null;
  let from = 0;
  let t0 = 0;
  const reels = new Map<string, Reel>();
  const feeds = new Map<string, Feed>();
  /** Stills: a sink for each video, and the last frame shown of each clip (kept up while the next comes in) */
  const stills = new Map<Opened, ReturnType<typeof framesOf>>();
  const last = new Map<string, { frame: number; media: string; pic: Pic }>();

  /** What's on at a frame, each clip's picture got by `get` (one that isn't in yet is left out) */
  const drawnAt = (f: number, get: (clip: Clip, frame: number) => Pic | null | undefined): Drawn[] =>
    picturesAt(o.cut(), f).map(({ parts, wash }) => ({
      wash,
      parts: parts.flatMap(({ clip, frame, k, move }) => {
        const pic = clip.title ? titlePic(clip.title, o.canvas.width, o.canvas.height) : get(clip, frame);
        return pic ? [{ pic, fit: clip.fit, k, move, look: clip.look }] : [];
      }),
    }));

  // ----- A still -----
  let drawing = false;
  let again = false;
  async function still() {
    if (playing) return;
    if (drawing) {
      again = true;
      return;
    }
    drawing = true;
    do {
      again = false;
      const f = frame;
      for (const p of picturesAt(o.cut(), f).flatMap((l) => l.parts)) {
        const src = o.opened(p.clip.media);
        const was = last.get(p.clip.id);
        if (!src || src.image || (was?.frame === p.frame && was.media === p.clip.media)) continue;
        let sink = stills.get(src);
        if (!sink) stills.set(src, (sink = framesOf(src)));
        const c = await sink.getCanvas(timeOf(src, p.frame)).catch(() => null);
        if (c) last.set(p.clip.id, { frame: p.frame, media: p.clip.media, pic: c.canvas });
      }
      if (!playing) drawFrame(g, drawnAt(f, (c) => o.opened(c.media)?.image ?? last.get(c.id)?.pic), f);
    } while (again && !playing);
    drawing = false;
  }

  // ----- Playing -----
  function drop() {
    for (const r of reels.values()) r.close();
    for (const f of feeds.values()) f.close();
    reels.clear();
    feeds.clear();
  }
  /** Readers for what's on now or soon, and none for what's gone by */
  function ready(sec: number) {
    const cut = o.cut();
    const waits: Promise<unknown>[] = [];
    const near = ([from, to]: readonly [number, number]) => from / FPS < sec + READY && to / FPS > sec;
    for (const c of cut.clips) {
      const ch = cut.channels.find((x) => x.id === c.ch);
      const src = o.opened(c.media);
      if (ch?.kind !== 'video' || ch.hide || !src?.video || reels.has(c.id)) continue;
      const span = spanOf(cut, c);
      if (!near(span)) continue;
      const r = new Reel(src, frameOf(cut, c, Math.max(span[0], sec * FPS)));
      reels.set(c.id, r);
      waits.push(r.ready);
    }
    for (const heard of soundsIn(cut)) {
      const { clip } = heard;
      const src = o.opened(clip.media);
      if (!src?.audio || !near([clip.at, clip.at + clip.len]) || feeds.has(clip.id)) continue;
      const f = new Feed(ctx!, out!, src, heard, from);
      feeds.set(clip.id, f);
      waits.push(f.ready);
      if (t0) void f.run(t0);
    }
    for (const [id, r] of reels) {
      const c = cut.clips.find((x) => x.id === id);
      if (c && spanOf(cut, c)[1] / FPS > sec) continue;
      r.close();
      reels.delete(id);
    }
    return waits;
  }

  async function play() {
    if (playing) return;
    const len = lengthOf(o.cut());
    if (!len) return;
    if (frame >= len - 1) frame = 0;
    ctx ??= new AudioContext({ latencyHint: 'interactive' });
    out ??= output(ctx);
    playing = true;
    const me = ++run;
    o.moved(frame, true);
    from = frame / FPS;
    t0 = 0;
    const waits = ready(from);
    // (what's on first is in before the clock starts, but never waited on for long)
    await Promise.race([Promise.all([ctx.resume(), ...waits]), new Promise((ok) => setTimeout(ok, 2500))]);
    if (me !== run) return;
    t0 = ctx.currentTime + 0.06;
    for (const f of feeds.values()) void f.run(t0);
    const tick = () => {
      if (me !== run) return;
      const cut = o.cut();
      const sec = from + Math.max(0, ctx!.currentTime - t0 - (ctx!.outputLatency || 0));
      const f = Math.floor(sec * FPS + 1e-6);
      const len = lengthOf(cut);
      if (f >= len) {
        frame = len;
        return pause();
      }
      ready(sec);
      drawFrame(
        g,
        drawnAt(f, (c, at) => {
          const src = o.opened(c.media);
          return src && (src.image ?? reels.get(c.id)?.at(timeOf(src, at)));
        }),
        f,
      );
      if (f !== frame) {
        frame = f;
        o.moved(frame, true);
      }
      raf = requestAnimationFrame(tick);
    };
    tick();
  }
  function pause() {
    if (!playing) return;
    playing = false;
    run++;
    cancelAnimationFrame(raf);
    drop();
    o.moved(frame, false);
    void still();
  }
  function seek(f: number) {
    const was = playing;
    if (was) pause();
    frame = Math.max(0, Math.min(Math.round(f), lengthOf(o.cut())));
    o.moved(frame, false);
    if (was) void play();
    else void still();
  }

  /** What matters to what's being read: the clips' places, and which are seen and heard */
  const key = (cut: Cut) => JSON.stringify([cut.clips.map((c) => [c.id, c.ch, c.media, c.at, c.from, c.len, ...spanOf(cut, c)]), cut.channels.map((c) => [c.id, c.hide]), soundsIn(cut).map((s) => [s.clip.id, s.points])]);
  let keyed = '';
  /** A title's letters fetched, and it's drawn again in them */
  const letters = (cut: Cut) => void lettersIn(cut.clips.flatMap((c) => c.title ?? []), o.logo).then((fresh) => void (fresh && still()));
  return {
    get frame() {
      return frame;
    },
    get playing() {
      return playing;
    },
    play: () => void play(),
    pause,
    seek,
    /** The cut's changed: a level as it plays, anything else read again from where it is */
    changed() {
      const cut = o.cut();
      letters(cut);
      const k = key(cut);
      const same = k === keyed;
      keyed = k;
      const len = lengthOf(cut);
      if (!playing) {
        if (frame > len) seek(len);
        else void still();
        return;
      }
      if (same) for (const { clip, gain } of soundsIn(cut)) feeds.get(clip.id)?.gain.gain.setTargetAtTime(gain, ctx!.currentTime, 0.02);
      else seek(Math.min(frame, len));
    },
    /** The picture's own size changed */
    size(w: number, h: number) {
      if (o.canvas.width === w && o.canvas.height === h) return;
      o.canvas.width = w;
      o.canvas.height = h;
      void still();
    },
    /** A file's gone, or all of them: nothing kept of it */
    forget() {
      last.clear();
      stills.clear();
    },
  };
}
export type Player = ReturnType<typeof createPlayer>;
