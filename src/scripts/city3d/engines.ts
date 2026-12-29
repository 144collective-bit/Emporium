/*
 * The engines heard (docs/sound-plan.md Phase 3), part of sound.ts's chunk: his own (`own()`) and the few nearest of
 * everybody else's, the traffic's and the cyclists' (`near()`), each on the side it's on. A car's is a recording
 * (enginesound.ts `CAR_BANDS`), its revs climbing and dropping with the gears, duller and quieter off the throttle; so
 * is an aircraft's (airsound.ts `AIR`), his own (`flying()`) and other players', never the city's own (the owner's call);
 * bikes, karts, boats and electric cars, and any car till the recordings are in, are made (`synth()`).
 */
import { AIR, airHeard, airRevs, isAircraft } from './airsound';
import { BIKE_VOICE } from './mybike';
import { VOICE } from './mycar';
import { type Source, CAR_BANDS, CARS_SOUND, CYCLE_CARRIES, SOURCES, bandsAt, engineHeard, nearestEngines, passing, revsAt } from './enginesound';
import { heardFrom } from './finish';
import type { createSoundbank, Loop } from './soundbank';
import type { BikeId, CarId, PlaneId, Voice } from './vehicleids';

/** The recordings' level, his own and the others' beside it */
const OWN = 0.8;
const OTHERS = 1.1;
/** A gear change: off the power this long (s) */
const SHIFT = 0.13;
/** One not seen for this long (s) has gone */
const GONE = 0.6;

const WAVES: Record<Voice, [OscillatorType, OscillatorType, OscillatorType]> = {
  car: ['sawtooth', 'square', 'sine'],
  small: ['sawtooth', 'square', 'sine'],
  race: ['sawtooth', 'square', 'sawtooth'],
  v8: ['sawtooth', 'sawtooth', 'sine'],
  twostroke: ['square', 'sawtooth', 'sine'],
  bike: ['sawtooth', 'square', 'sine'],
  kart: ['sawtooth', 'square', 'sine'],
  boat: ['sawtooth', 'square', 'sine'],
  whine: ['sine', 'triangle', 'sine'],
};

/** An engine made of three oscillators through a low-pass, a slow one lumping or chopping its level; silent to start */
function synth(ctx: AudioContext, to: AudioNode) {
  const g = ctx.createGain();
  g.gain.value = 0;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 2;
  const a = ctx.createOscillator();
  const b = ctx.createOscillator();
  const c = ctx.createOscillator();
  a.type = 'sawtooth';
  b.type = 'square';
  c.type = 'sine';
  const gC = ctx.createGain();
  gC.gain.value = 0;
  a.connect(lp);
  b.connect(lp);
  c.connect(gC).connect(lp);
  // The lump or chop: the level swung by a slow oscillator (depth 0 is steady)
  const am = ctx.createGain();
  am.gain.value = 1;
  const lfo = ctx.createOscillator();
  const depth = ctx.createGain();
  depth.gain.value = 0;
  lfo.connect(depth).connect(am.gain);
  lp.connect(am).connect(g).connect(to);
  const all = [a, b, c, lfo];
  for (const o of all) o.start();
  let is: Voice | null = null;
  return {
    /** `revs` 0..1, negative for off; `bend` its pitch as it passes */
    set(revs: number, v: Voice, bend = 1) {
      const t = ctx.currentTime;
      if (revs >= 0 && is !== v) [a.type, b.type, c.type] = WAVES[(is = v)];
      const r = Math.max(0, Math.min(1, revs));
      // Each voice: the two main pitches, the third's pitch and share, the filter, the level, the lump's rate and depth, how fast it revs
      let fa: number, fb: number, fc: number, gc: number, top: number, gain: number, rate = 0, lump = 0, rise = 0.08;
      switch (v) {
        case 'small':
          [fa, fb, fc, gc, top, gain] = [70 + r * 190, 35 + r * 95, 140 + r * 380, 0.15, 600 + r * 1900, 0.038 + r * 0.05];
          break;
        case 'race':
          [fa, fb, fc, gc, top, gain] = [60 + r * 230, 30 + r * 115, 61 + r * 233, 0.5, 700 + r * 2600, 0.045 + r * 0.06];
          break;
        case 'v8':
          [fa, fb, fc, gc, top, gain, rate, lump, rise] = [30 + r * 72, 30.7 + r * 73.5, 15 + r * 36, 0.9, 260 + r * 820, 0.06 + r * 0.06, 7 + r * 32, 0.3, 0.18];
          break;
        case 'twostroke':
          [fa, fb, fc, gc, top, gain, rise] = [95 + r * 240, 190 + r * 480, 48 + r * 120, 0.2, 1200 + r * 2500, 0.03 + r * 0.04, 0.05];
          break;
        case 'bike':
          [fa, fb, fc, gc, top, gain] = [55 + r * 175, 110 + r * 350, 27.5 + r * 87.5, 0.5, 500 + r * 2200, 0.042 + r * 0.05];
          break;
        case 'kart':
          [fa, fb, fc, gc, top, gain, rate, lump, rise] = [80 + r * 210, 81 + r * 212, 40 + r * 105, 0.3, 900 + r * 2200, 0.042 + r * 0.05, 14 + r * 36, 0.22, 0.06];
          break;
        case 'boat':
          [fa, fb, fc, gc, top, gain, rate, lump, rise] = [36 + r * 92, 18 + r * 46, 36.5 + r * 93, 0.6, 300 + r * 900, 0.05 + r * 0.05, 1.4 + r * 1.8, 0.35, 0.14];
          break;
        case 'whine':
          [fa, fb, fc, gc, top, gain] = [180 + r * 760, 360 + r * 1520, 90 + r * 380, 0, 1800 + r * 2400, 0.022 + r * 0.03];
          break;
        default:
          [fa, fb, fc, gc, top, gain] = [42 + r * 120, 21 + r * 60, 21 + r * 60, 0.3, 380 + r * 1300, 0.05 + r * 0.06];
      }
      a.frequency.setTargetAtTime(fa * bend, t, rise);
      b.frequency.setTargetAtTime(fb * bend, t, rise);
      c.frequency.setTargetAtTime(fc * bend, t, rise);
      gC.gain.setTargetAtTime(gc, t, 0.1);
      lp.frequency.setTargetAtTime(top, t, rise + 0.02);
      lfo.frequency.setTargetAtTime(Math.max(0.1, rate), t, rise);
      depth.gain.setTargetAtTime(lump, t, 0.1);
      am.gain.setTargetAtTime(1 - lump, t, 0.1);
      g.gain.setTargetAtTime(revs >= 0 ? gain : 0, t, revs >= 0 ? 0.15 : 0.25);
    },
    stop: (at: number) => all.forEach((o) => o.stop(at)),
  };
}

/** An aircraft's engine made: a buzz, a hiss and a whine, beaten by a throb (the prop's blades, the rotor's thump); silent to start */
function madeAircraft(ctx: AudioContext, to: AudioNode, white: AudioBuffer) {
  const out = ctx.createGain();
  out.gain.value = 0;
  // The throb: a gain swung by a slow oscillator
  const am = ctx.createGain();
  am.gain.value = 0.7;
  const lfo = ctx.createOscillator();
  const depth = ctx.createGain();
  depth.gain.value = 0.3;
  lfo.connect(depth).connect(am.gain);
  am.connect(out).connect(to);
  const buzz = ctx.createOscillator();
  buzz.type = 'sawtooth';
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 1.5;
  const gBuzz = ctx.createGain();
  buzz.connect(lp).connect(gBuzz).connect(am);
  const hiss = ctx.createBufferSource();
  hiss.buffer = white;
  hiss.loop = true;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 0.8;
  const gHiss = ctx.createGain();
  hiss.connect(bp).connect(gHiss).connect(am);
  const whine = ctx.createOscillator();
  whine.type = 'sine';
  const gWhine = ctx.createGain();
  whine.connect(gWhine).connect(am);
  for (const o of [lfo, buzz, hiss, whine]) o.start();
  return {
    /** `share` how much of it (some goes under a recording) */
    set(kind: 'prop' | 'jet' | 'heli', revs: number, share: number, bend: number) {
      const t = ctx.currentTime;
      const r = Math.max(0, Math.min(1, revs));
      const set = (p: AudioParam, v: number, k = 0.12) => p.setTargetAtTime(v, t, k);
      if (kind === 'prop') {
        set(buzz.frequency, (52 + r * 120) * bend);
        set(lp.frequency, 420 + r * 1500);
        set(gBuzz.gain, 0.5 + r * 0.4);
        set(bp.frequency, 900 + r * 700);
        set(gHiss.gain, 0.08 + r * 0.12);
        set(gWhine.gain, 0);
        set(lfo.frequency, (12 + r * 34) * bend);
        set(depth.gain, 0.32);
      } else if (kind === 'jet') {
        set(buzz.frequency, (34 + r * 36) * bend);
        set(lp.frequency, 220 + r * 300);
        set(gBuzz.gain, 0.3);
        set(bp.frequency, 500 + r * 2600);
        set(gHiss.gain, 0.35 + r * 0.55);
        set(whine.frequency, (900 + r * 1900) * bend);
        set(gWhine.gain, 0.04 + r * 0.05);
        set(lfo.frequency, 0.6 * bend);
        set(depth.gain, 0.04);
      } else {
        set(buzz.frequency, (38 + r * 22) * bend);
        set(lp.frequency, 260 + r * 220);
        set(gBuzz.gain, 0.45);
        set(bp.frequency, 260 + r * 260);
        set(gHiss.gain, 0.4 + r * 0.4);
        set(gWhine.gain, 0.015 * r);
        set(whine.frequency, (1300 + r * 500) * bend);
        set(lfo.frequency, (3 + r * 13) * bend);
        set(depth.gain, 0.62);
      }
      set(out.gain, revs >= 0 ? (0.04 + r * 0.07) * share : 0, revs >= 0 ? 0.2 : 0.3);
    },
    stop: (at: number) => [lfo, buzz, hiss, whine].forEach((o) => o.stop(at)),
  };
}

export function createEngines(ctx: AudioContext, bank: ReturnType<typeof createSoundbank>, out: AudioNode, white: AudioBuffer) {
  /** One engine into `to`: recorded if it's a car's and the recordings are in, made if not */
  function motor(to: AudioNode) {
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    const am = ctx.createGain();
    const g = ctx.createGain();
    g.gain.value = 0;
    const lfo = ctx.createOscillator();
    const depth = ctx.createGain();
    depth.gain.value = 0;
    lfo.connect(depth).connect(am.gain);
    lp.connect(am).connect(g).connect(to);
    lfo.start();
    const bands = new Map<string, Loop>();
    let made: ReturnType<typeof synth> | null = null;
    let before = 0;
    let shift = 0;
    return {
      /** `revs` as drive.ts gives them (0.12 idling, the throttle in them), negative for off; `load` the throttle, 0..1 */
      set(revs: number, voice: Voice, load: number, bend = 1) {
        const t = ctx.currentTime;
        const s = CARS_SOUND[voice];
        if (s)
          for (const b of CAR_BANDS) {
            const l = bands.get(b.clip) ?? bank.round(b.clip, lp);
            if (l) bands.set(b.clip, l);
          }
        const real = !!s && bands.size === CAR_BANDS.length;
        if (!real && revs >= 0) made ??= synth(ctx, to);
        made?.set(real ? -1 : revs, voice, bend);
        if (!s || !real || revs < 0) return void g.gain.setTargetAtTime(0, t, 0.12);
        const on = Math.max(0, Math.min(1, load));
        const r = Math.max(0, Math.min(1, (revs - 0.12 - on * 0.13) / 0.72));
        if (r < before - 0.2 && on > 0) shift = t + SHIFT;
        before = r;
        const hz = (s.from + (s.to - s.from) * r) * bend;
        const plays = bandsAt(CAR_BANDS, hz);
        for (const [clip, l] of bands) {
          const p = plays.find((x) => x.clip === clip);
          l.gain.setTargetAtTime(p?.gain ?? 0, t, 0.06);
          if (p) l.rate.setTargetAtTime(p.rate, t, 0.07);
        }
        const power = t < shift ? 0.15 : on;
        lp.frequency.setTargetAtTime(s.top * (0.3 + 0.25 * r + 0.45 * power), t, 0.08);
        lfo.frequency.setTargetAtTime(hz / 4, t, 0.1);
        depth.gain.setTargetAtTime(s.lump * (1 - r * 0.6), t, 0.1);
        am.gain.setTargetAtTime(1 - s.lump * 0.5, t, 0.1);
        g.gain.setTargetAtTime((0.42 + 0.58 * r) * (0.55 + 0.45 * power), t, 0.07);
      },
      stop(at: number) {
        lfo.stop(at);
        made?.stop(at);
        for (const l of bands.values()) l.stop(at);
      },
    };
  }

  /** One aircraft's engine into `to`: recorded, with a little made under it, or all made till the recording's in */
  function aircraft(to: AudioNode) {
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    const g = ctx.createGain();
    g.gain.value = 0;
    lp.connect(g).connect(to);
    let clip = '';
    let loop: Loop | null = null;
    let made: ReturnType<typeof madeAircraft> | null = null;
    return {
      set(id: PlaneId, revs: number, bend = 1) {
        const t = ctx.currentTime;
        const s = AIR[id];
        // (his own can change under him, from one to another)
        if (clip !== s.clip) {
          loop?.stop(t + 0.1);
          loop = null;
          clip = s.clip;
        }
        if (revs >= 0) {
          loop ??= bank.round(clip, lp);
          if (!loop || s.under) made ??= madeAircraft(ctx, to, white);
        }
        made?.set(s.made, revs, loop ? s.under : 1, bend);
        const r = Math.max(0, Math.min(1, revs));
        loop?.gain.setTargetAtTime(1, t, 0.05);
        loop?.rate.setTargetAtTime((s.slow + (s.fast - s.slow) * r) * bend, t, 0.12);
        lp.frequency.setTargetAtTime(s.top * (0.35 + 0.65 * r), t, 0.12);
        g.gain.setTargetAtTime(loop && revs >= 0 ? s.loud * (0.3 + 0.7 * r) : 0, t, 0.2);
      },
      stop(at: number) {
        loop?.stop(at);
        made?.stop(at);
      },
    };
  }

  const mine = ctx.createGain();
  mine.gain.value = OWN;
  mine.connect(out);
  let own: ReturnType<typeof motor> | null = null;
  let running: Voice | null = null;
  let craft: ReturnType<typeof aircraft> | null = null;

  interface Playing {
    set(speed: number, voice: Source['voice'], easy: boolean, bend: number, dt: number, air: boolean): number;
    stop(at: number): void;
    g: GainNode;
    dull: BiquadFilterNode;
    side: StereoPannerNode;
    dist: number;
    closing: number;
  }
  const playing = new Map<string, Playing>();
  let last = 0;

  function vehicle(to: AudioNode): Pick<Playing, 'set' | 'stop'> {
    const m = motor(to);
    let was = -1;
    let load = 0;
    return {
      set(speed, v, easy, bend, dt) {
        const voice = v as Voice;
        if (was < 0) was = speed;
        // (all there is to go by is how fast it's going: on the throttle if that's climbing, or holding)
        const push = (speed - was) / Math.max(dt, 0.01);
        was = speed;
        load += (Math.max(0, Math.min(1, push > -0.6 && speed > 0.3 ? 0.35 + push * 0.25 : 0)) - load) * Math.min(1, dt * 6);
        const revs = revsAt(speed, voice) * (easy ? 0.65 : 1);
        m.set(0.12 + revs * 0.72 + load * 0.13, voice, load, bend);
        return revs;
      },
      stop: m.stop,
    };
  }
  /** Another player's aircraft: winding up and down as it takes off and lands */
  function flown(to: AudioNode): Pick<Playing, 'set' | 'stop'> {
    const a = aircraft(to);
    let revs = -1;
    return {
      set(speed, v, _easy, bend, dt, air) {
        const want = airRevs(v as PlaneId, speed, air);
        revs = revs < 0 ? want : revs + (want - revs) * Math.min(1, dt * 1.5);
        a.set(v as PlaneId, revs, bend);
        return revs;
      },
      stop: a.stop,
    };
  }
  /** A bicycle: its wheel ticking round */
  function cycle(to: AudioNode): Pick<Playing, 'set' | 'stop'> {
    let l: Loop | null = null;
    return {
      set(speed) {
        l ??= bank.round('cycle', to);
        l?.rate.setTargetAtTime(Math.max(0.5, Math.min(1.7, speed / 3.5)), ctx.currentTime, 0.15);
        l?.gain.setTargetAtTime(speed > 0.3 ? 1 : 0, ctx.currentTime, 0.15);
        return 0;
      },
      stop: (at) => l?.stop(at),
    };
  }

  return {
    /** His own: `revs` negative for off */
    own(revs: number, voice: Voice, load: number) {
      const now = revs >= 0 ? voice : null;
      if (!own && !now) return;
      if (now !== running) {
        const clip = now && !running && CARS_SOUND[now] ? 'car-start' : !now && running && CARS_SOUND[running] ? 'car-stop' : null;
        if (clip) bank.play(clip, mine, ctx.currentTime, 0.7, 1, 'city');
        running = now;
      }
      (own ??= motor(mine)).set(revs, voice, load);
    },
    /** His own aircraft: `revs` negative for off */
    flying(id: PlaneId, revs: number) {
      if (craft || revs >= 0) (craft ??= aircraft(out)).set(id, revs);
    },
    /**
     * Everybody else's, each frame, heard from `ear` facing as the camera does: `level` 0..1 how much of it he hears
     * (indoors, high over the city), `cars` the traffic (life.ts), the rest what's called in (`SOURCES`)
     */
    near(look: ArrayLike<number>, ear: { x: number; y: number; z: number }, level: number, cars: readonly { x: number; y: number; z: number; v: number; model: string; bike: boolean }[]) {
      const t = ctx.currentTime;
      const dt = Math.min(0.1, t - last);
      if (dt <= 0) return;
      last = t;
      type Near = { id: string; dist: number; first: boolean; x: number; z: number; speed: number; voice: Source['voice']; air: boolean };
      const motors: Near[] = [];
      const cycles: Near[] = [];
      const planes: Near[] = [];
      const add = (id: string, first: boolean, voice: Near['voice'], s: { x: number; y: number; z: number; air?: boolean }, speed: number) => {
        const dist = Math.hypot(s.x - ear.x, s.y - ear.y, s.z - ear.z);
        if (level > 0.02) (voice === 'cycle' ? cycles : isAircraft(voice) ? planes : motors).push({ id, dist, first, x: s.x, z: s.z, speed, voice, air: !!s.air });
      };
      cars.forEach((c, i) => add(`t${i}`, false, c.bike ? BIKE_VOICE[c.model as BikeId] : VOICE[c.model as CarId], c, c.v));
      const seen = performance.now() / 1000 - GONE;
      for (const [id, s] of SOURCES)
        if (s.at < seen) SOURCES.delete(id);
        else add(id, true, s.voice, s, s.speed);
      const had = new Set(playing.keys());
      const heard = [...nearestEngines(motors, had), ...nearestEngines(cycles.filter((c) => c.dist < CYCLE_CARRIES), had, 2), ...nearestEngines(planes.filter((p) => p.dist < AIR[p.voice as PlaneId].carries), had, 3, Infinity)];
      for (const e of heard) {
        let p = playing.get(e.id);
        if (!p) {
          const g = ctx.createGain();
          g.gain.value = 0;
          const dull = ctx.createBiquadFilter();
          dull.type = 'lowpass';
          const side = ctx.createStereoPanner();
          g.connect(dull).connect(side).connect(out);
          playing.set(e.id, (p = { ...(e.voice === 'cycle' ? cycle(g) : isAircraft(e.voice) ? flown(g) : vehicle(g)), g, dull, side, dist: e.dist, closing: 0 }));
        }
        // (how fast it's coming, smoothed: a late packet jumps it)
        const closing = (p.dist - e.dist) / dt;
        p.dist = e.dist;
        p.closing += ((Math.abs(closing) < 80 ? closing : 0) - p.closing) * Math.min(1, dt * 5);
        const revs = p.set(e.speed, e.voice, !e.first, passing(p.closing), dt, e.air);
        const h = e.voice === 'cycle' ? { gain: 0.35 * (1 - e.dist / CYCLE_CARRIES) ** 2, top: 9000 } : isAircraft(e.voice) ? airHeard(e.dist, AIR[e.voice].carries, revs) : engineHeard(e.dist, revs);
        const from = heardFrom(e.x - ear.x, e.z - ear.z, look[0], look[2]);
        p.g.gain.setTargetAtTime(h.gain * level * OTHERS * Math.SQRT2, t, 0.08);
        p.dull.frequency.setTargetAtTime(Math.min(h.top, 18000 * (3000 / 18000) ** from.back), t, 0.08);
        // (right beside him it's all round him)
        p.side.pan.setTargetAtTime(from.pan * Math.min(1, e.dist / (isAircraft(e.voice) ? 12 : 3)), t, 0.08);
      }
      const keep = new Set(heard.map((e) => e.id));
      for (const [id, p] of playing)
        if (!keep.has(id)) {
          p.g.gain.setTargetAtTime(0, t, 0.12);
          p.stop(t + 0.8);
          playing.delete(id);
        }
    },
  };
}
