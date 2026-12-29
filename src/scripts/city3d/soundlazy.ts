/*
 * The city's sound as the boot holds it: nothing plays until the visitor turns it on (sound.ts), so the synth itself
 * is a chunk fetched on that first tap. Until then, and while it comes, every call is silent, as sound.ts's own are
 * while it's off. The audio context is made in the tap itself (iOS starts audio only there) and handed over.
 *
 * In Multiplayer that tap is Play (the owner's call, 2026-12-29: you're to hear somebody running up): `start()` takes
 * the context the page made in it (CityMap.astro).
 */
import type { Sfx } from './combat';
import type { Ambience } from './ambience';
import type { Heard } from './finish';
import type { Voice } from './vehicleids';
import type { StepInput } from './footsteps';
import type { createSound as Real } from './sound';

type Sound = ReturnType<typeof Real>;

export function createSound() {
  let real: Sound | null = null;
  let ctx: AudioContext | null = null;
  let loading: Promise<Sound> | null = null;
  /** Settings > Sound > Volume, held till the synth is in */
  let volume: number | null = null;
  async function toggle() {
    if (!real) {
      // (in the tap, before anything waits)
      ctx ??= new AudioContext();
      void ctx.resume();
      loading ??= import('./sound').then((m) => (real = m.createSound(ctx!)));
      await loading;
      if (volume !== null) real!.setVolume(volume);
    }
    return real!.toggle();
  }
  return {
    get on() {
      return real?.on ?? false;
    },
    toggle,
    /** On, through the context Play's own tap made */
    async start(given: AudioContext) {
      if (loading || ctx) return void given.close();
      ctx = given;
      // (Play pressed on a gamepad is no tap to the browser: it's heard from the first key or touch after)
      if (given.state !== 'running') for (const e of ['pointerdown', 'keydown']) window.addEventListener(e, () => void given.resume(), { once: true, capture: true });
      await toggle();
    },
    setVolume(v: number) {
      volume = v;
      real?.setVolume(v);
    },
    sfx: (kind: Sfx, gain?: number, from?: Heard) => real?.sfx(kind, gain, from),
    engine: (...a: Parameters<Sound['engine']>) => real?.engine(...a),
    engines: (...a: Parameters<Sound['engines']>) => real?.engines(...a),
    tyres: (level: number) => real?.tyres(level),
    feet: (inp: Omit<StepInput, 'rain'>) => real?.feet(inp),
    aero: (kind: 'prop' | 'jet' | 'heli', revs: number) => real?.aero(kind, revs),
    music: (...a: Parameters<Sound['music']>) => real?.music(...a) ?? null,
    update: (rain: number, night: number, a: Ambience, rumble?: number, quake?: number) => real?.update(rain, night, a, rumble, quake),
    suspend: () => real?.suspend(),
    resume: () => real?.resume(),
  };
}
