/*
 * Ambient sound, synthesised (no audio files): a low city hum, rain when it
 * rains, a neon buzz at night and a beat that gets louder near the Emporium;
 * since growth plan Phase 8 the mix follows the district you're in
 * (ambience.ts): the hum in town, the river by the water, traffic's rush by
 * the highway and the avenues, wind over the open land. In The Trenches
 * (the grit step) the el rumbles and screeches overhead as the train goes
 * by, a siren wails somewhere far off now and then, a dog barks, and a
 * boombox plays by a walk-up's stoop (its own slow beat, through a small
 * speaker); by Club PULSE's door its four-on-the-floor thumps through the
 * walls (the grit's step 3). In Westlake Park birds sing by day and an owl
 * hoots at night and the lake laps at its rim (step 3). The polish pass's
 * sound phase (docs/polish-plan.md theme 3): gulls and a foghorn along the
 * waterfront, the Docks' crane and a ship's horn, the airport's jets as they
 * take off and land, the mall's indoor hum (the outdoors damped inside), the
 * kart park's idling engines and tannoy, each graph made the first time its
 * layer is heard; and your engine's voice by what you're in (`Voice`).
 * Nothing plays until the visitor turns it on.
 */

import { SHIFT_EVERY } from './ironlamps';
import { showAt } from './stripmarks';
import { BAND_NOW } from './parkcrowd';
import { bellDue } from './sunbell';
import type { Sfx } from './combat';
import { BLAST_CARRIES, shotHeard } from './gunsound';
import { createFootsteps, stepOf, type Step, type StepInput, type Surface } from './footsteps';
import { createSoundbank } from './soundbank';
import type { Heard } from './finish';
import type { Ambience } from './ambience';
import type { Voice } from './vehicleids';

/** How loud a scene's music is, and how far the city's own sounds drop under it */
const MUSIC = 0.9;
const UNDER = 0.35;

/**
 * The shots that are recorded (soundbank.ts), and what's made here to go with each: the punch in the chest a recording
 * through small speakers loses (from, to in Hz, how hard, how long), its pitch, and the action working after it.
 */
const SHOTS: Partial<Record<Sfx, { clip: string; punch: [number, number, number, number]; rate?: number; after?: [string, number, number] }>> = {
  shot: { clip: 'rifle', punch: [150, 42, 0.5, 0.14] },
  shotSmg: { clip: 'smg', punch: [210, 70, 0.32, 0.08] },
  shotShotgun: { clip: 'shotgun', punch: [110, 30, 0.75, 0.3], rate: 0.92, after: ['pump', 0.34, 0.5] },
  shotDmr: { clip: 'dmr', punch: [130, 34, 0.7, 0.24], after: ['bolt', 0.3, 0.3] },
  shotRevolver: { clip: 'revolver', punch: [120, 32, 0.75, 0.26], rate: 0.88 },
  shotBurst: { clip: 'burst', punch: [180, 52, 0.4, 0.1] },
  shotLmg: { clip: 'lmg', punch: [135, 40, 0.48, 0.13] },
  // (a grenade: its bits come down after it, in the same place)
  boom: { clip: 'blast', punch: [85, 26, 0.9, 0.6] },
};
/** The recorded handling, and how loud */
const HANDLING: Partial<Record<Sfx, number>> = { empty: 0.4, magout: 0.5, magin: 0.6, bolt: 0.6, shell: 0.5, pump: 0.6, cylout: 0.4, cylempty: 0.4, cylin: 0.35, cylshut: 0.5 };
/**
 * Everything else that's recorded: its clips (soundbank.ts), how loud, how fast and how late each. The first has to be
 * there, or it's made below instead
 */
const RECORDED: Partial<Record<Sfx, [clip: string, gain: number, rate?: number, late?: number][]>> = {
  flesh: [['flesh', 0.43]],
  hurt: [['flesh', 0.6, 0.85], ['punch', 0.4, 0.8]],
  grunt: [['grunt', 0.45]],
  death: [['death', 0.78], ['fall', 0.7, 1, 0.55]],
  gib: [['gib', 0.75], ['fall', 0.6, 0.9, 0.35]],
  neck: [['neck', 0.45]],
  thud: [['fall', 1]],
  whoosh: [['air', 0.22]],
  punch: [['punch', 0.8]],
  kick: [['kick', 0.6]],
  climbGrab: [['grab', 0.45]],
  climbMesh: [['fence', 0.25]],
  climbScuff: [['step-dirt', 0.09, 0.8]],
  climbLand: [['step-stone', 0.3, 0.9], ['fall', 0.4]],
  hitMetal: [['clang', 0.55]],
  bump: [['bump', 0.6]],
  door: [['car-door', 0.4]],
  houseDoor: [['house-door', 0.37]],
  horn: [['horn', 0.42]],
  thunder: [['thunder', 0.6]],
  golfSplash: [['splash', 0.55]],
};
/** How far off what isn't a gun is heard, by `shotHeard()`'s rule (tiles) */
const CARRIES: Partial<Record<Sfx, number>> = { boom: BLAST_CARRIES, flesh: 30, grunt: 45, death: 80, gib: 50, neck: 30, thud: 35, climbGrab: 20 };
/** A foot on each surface: whose recording, how fast (a harder sole on tile, a duller one on the road), how loud */
const TREAD: Record<Surface, [clip: string, rate: number, gain: number]> = {
  asphalt: ['step-stone', 0.88, 1],
  paving: ['step-stone', 1, 1],
  concrete: ['step-stone', 0.94, 1],
  tile: ['step-stone', 1.16, 1],
  gravel: ['step-gravel', 1, 1],
  dirt: ['step-dirt', 0.92, 1],
  grass: ['step-grass', 1, 1],
  wood: ['step-wood', 1, 1],
  metal: ['step-metal', 1, 1],
};
/** The background's recordings against the layers they stand in for (`bed()`) */
const BEDS = { rain: 2, traffic: 0.5, water: 2.2, fountain: 4, road: 4, generator: 3.2, crickets: 0.25 };
/** No closer together than this, one person's cries (s) */
const GRUNT_GAP = 0.3;

/** `given`: the context made in the visitor's tap (soundlazy.ts: this module loads after it, and iOS starts audio only in the tap) */
export function createSound(given?: AudioContext) {
  let ctx: AudioContext | null = null;
  /** The volume, and all the city's own sounds into it (they drop under a scene's music) */
  let out: GainNode;
  let master: GainNode;
  /** Two seconds of white noise, made once and reused by every short sound */
  let white: AudioBuffer;
  let sfxBus: GainNode;
  /** The recorded shots, held under clipping however many run over each other */
  let shotBus: GainNode;
  let bank: ReturnType<typeof createSoundbank>;
  /** His own footsteps (docs/sound-plan.md Phase 1: footsteps.ts says when and on what), quieter than anybody else's (`STEP_LEVEL`) */
  let stepBus: GainNode;
  const STEP_LEVEL = 1.4;
  const steps = createFootsteps();
  /** Where he stood when last asked, and when: a jump, or a spell in a car, and they start again */
  let feetAt = { x: 0, z: 0, t: -1 };
  let raining = 0;
  /** When each footstep playing now ends: no more than `STEP_VOICES` at once */
  const stepEnds: number[] = [];
  const STEP_VOICES = 4;
  /** Each take's pitch (footsteps.ts `STEPS.takes` of them) */
  const STEP_TAKES = [1, 0.93, 1.06, 0.97];
  /** How loud a recorded footfall is: as the ones made here were tuned (the owner's call, 2026-12-29), nobody hidden on any ground */
  const TREADS = 0.16;
  /** The recordings' levels in a step: the wet, a landing's thump, a scuff, a puddle */
  const [WET, FALL, DRAG, SPLASH] = [1, 0.1, 0.08, 0.08];
  let gruntAt = 0;
  let brassAt = 0;
  const BRASS = 0.13;
  const SKID = 0.5;
  const [BIRD, OWL, CLANK] = [0.4, 0.3, 0.2];
  let echoIn: GainNode;
  let rainGain: GainNode;
  let buzzGain: GainNode;
  let beatGain: GainNode;
  let humGain: GainNode;
  let waterGain: GainNode;
  let fountainGain: GainNode;
  let roadGain: GainNode;
  /** (only a stand-in for the town's traffic: nothing's made for it till the recording's here) */
  let cityGain: GainNode;
  let windGain: GainNode;
  /** The Trenches: the el's rumble and screech, the boombox, the hood's own (sirens, dogs) */
  let elGain: GainNode;
  let screechGain: GainNode;
  /** The Neon Mile's volcano erupting (stripmarks.ts `volcanoRumble()`): a deep roar, lower than the el's */
  let quakeGain: GainNode;
  let boomGain: GainNode;
  let hoodGain: GainNode;
  let nextBoom = 0;
  /** Club PULSE: its beat through the walls (a four-on-the-floor kick and bass, everything over a low hum cut off) */
  let clubGain: GainNode;
  let nextClub = 0;
  let clubStep = 0;
  let boomStep = 0;
  let nextSiren = 0;
  let nextDog = 0;
  /** Westlake Park: birds by day and an owl at night through one, the games' balls through the other */
  let parkGain: GainNode;
  let nextBird = 0;
  let nextOwl = 0;
  /** Crestmont (Phase 8) and Sunridge (docs/suburb-plan.md Phase 5): the sprinklers' hiss and tick by day, the crickets at night through their own */
  let sprinklerGain: GainNode;
  let cricketGain: GainNode;
  /** Sunridge: a lawnmower now and then by day, a few gardens off */
  let mowerGain: GainNode;
  /** The Neon Mile (docs/strip-plan.md Phase 5): its crowd's babble, the casinos' chimes, the fountain show's music */
  let stripGain: GainNode;
  let casinoGain: GainNode;
  let showGain: GainNode;
  let nextChime = 0;
  let nextNote = 0;
  let noteK = 0;
  let nextMower = 0;
  let nextCricket = 0;
  /** The polish pass's layers (docs/polish-plan.md theme 3), each made the first time it's heard (null until then) */
  /** The waterfront and the Docks: the gulls' chirps and the horns through one gain (the waterfront's foghorn, the Docks' ship) */
  let shoreGain: GainNode | null = null;
  let nextGull = 0;
  let nextFog = 0;
  let nextShip = 0;
  /** The Docks' crane: a hoist's whine, a slow filtered saw wavering as it winds */
  let crane: { g: GainNode; o: OscillatorNode; lfo: OscillatorNode } | null = null;
  /** The airport: a jet's roar, a swell of noise */
  let jetGain: GainNode | null = null;
  /** Inside the mall: a low hum and a murmur of people */
  let indoorGain: GainNode | null = null;
  let murmurGain: GainNode | null = null;
  /** The Night Market after dusk: its crowd's murmur */
  let marketGain: GainNode | null = null;
  /** The kart park: engines idling in the pits, a tannoy's murmur */
  let kartIdle: { g: GainNode; tannoy: GainNode } | null = null;
  let baseEngines: GainNode | null = null;
  /** Southfield Yards: a compressor running behind the sheds (a low chug through a low-pass) and a reversing beep now and then */
  let yardGain: GainNode | null = null;
  /** By the wall: a low hum off its face (docs/wall-plan.md Phase 6) */
  let wallHum: GainNode | null = null;
  let compressor: GainNode | null = null;
  let nextBeep = 0;
  /** Ironside Works (docs/industry-plan.md Phase 6d): the power station's hum, a clank far off, the shift's whistle */
  let worksGain: GainNode | null = null;
  let worksHum: GainNode | null = null;
  let nextClank = 0;
  let lastShift = -1;
  /** Endswood (docs/estate-plan.md Phase 7): the estate's own (pigeons, mopeds, the two-tone siren far off, the
   * ice-cream van), Bunker Sound's beat out of its garage door, St Aldwyn's bell on the hour */
  let endsGain: GainNode;
  let studioGain: GainNode;
  let bellGain: GainNode;
  let nextPigeon = 0;
  let nextMoped = 0;
  let nextTwoTone = 0;
  let nextVan = 0;
  let nextStudio = 0;
  let studioStep = 0;
  /** The hour the bell last tolled (the visitor's clock), so it tolls once */
  let tolled = -1;
  /** The civic square (docs/civic-plan.md Phase 4): its footsteps and murmur, the flags fluttering (each made the first
   * time it's heard), and City Hall's bell */
  let civicMurmur: GainNode | null = null;
  /** Westlake Park's band and the Lakehouse Café's murmur (docs/westlake-plan.md Phase 7), each made the first time it's heard */
  let bandGain: GainNode | null = null;
  let cafeMurmur: GainNode | null = null;
  let nextBand = 0;
  let bandK = 0;
  let nextCup = 0;
  const BAND_BPM = 112;
  let civicFlags: GainNode | null = null;
  let hallBellGain: GainNode;
  let clockGain: GainNode;
  /** Sunridge's school bell (sunbell.ts): the minute it last rang, so it rings once */
  let rung = -1;
  const BOOM_BPM = 88;
  const CLUB_BPM = 124;
  const STUDIO_BPM = 140;
  let on = false;
  /**
   * Your engine (one graph for every voice): two oscillators and a third (a sub or a detuned second) through a
   * low-pass, a slow LFO lumping or chopping its level (a V8's firing, an outboard's chop), its voice setting
   * the waves, the pitches and the filter
   */
  let engine: { g: GainNode; am: GainNode; depth: GainNode; lfo: OscillatorNode; lp: BiquadFilterNode; a: OscillatorNode; b: OscillatorNode; c: OscillatorNode; gC: GainNode; voice: Voice } | null = null;
  /** Your car's tyres sliding (city life plan, Phase 2): a squeal and a hiss, by how hard they slide */
  let tyres: { g: GainNode; bp: BiquadFilterNode; sq: OscillatorNode; gSq: GainNode } | null = null;
  /** Your aircraft's engine: a buzz, a hiss and a whine, beaten by a throb (the prop's blades, the rotor's thump) */
  let aero: { out: GainNode; buzz: OscillatorNode; lp: BiquadFilterNode; gBuzz: GainNode; bp: BiquadFilterNode; gHiss: GainNode; whine: OscillatorNode; gWhine: GainNode; lfo: OscillatorNode; depth: GainNode; am: GainNode } | null = null;
  let nextBeat = 0;
  let step = 0;
  let timer = 0;
  const BPM = 104;

  function noise(seconds: number, brown = false) {
    const len = ctx!.sampleRate * seconds;
    const buf = ctx!.createBuffer(1, len, ctx!.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (brown) {
        last = (last + 0.02 * w) / 1.02;
        d[i] = last * 3.5;
      } else d[i] = w;
    }
    const src = ctx!.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    return src;
  }

  /** A layer of noise through a filter, its level swayed slowly by an LFO (waves, gusts, passing cars); its gain, 0 to start */
  function layer(type: BiquadFilterType, f: number, q: number, sway: number, rate: number, brown = false) {
    const src = noise(4, brown);
    const filt = ctx!.createBiquadFilter();
    filt.type = type;
    filt.frequency.value = f;
    filt.Q.value = q;
    const g = ctx!.createGain();
    g.gain.value = 0;
    const swayG = ctx!.createGain();
    swayG.gain.value = 1;
    const lfo = ctx!.createOscillator();
    lfo.frequency.value = rate;
    const depth = ctx!.createGain();
    depth.gain.value = sway;
    lfo.connect(depth).connect(swayG.gain);
    src.connect(filt).connect(swayG).connect(g).connect(master);
    src.start();
    lfo.start();
    return g;
  }

  /**
   * A layer of the background at `v`: its recording once that's here (`k` how loud it is for the same `v`), and `made`,
   * the one made here, until then
   */
  function bed(name: string, made: GainNode, v: number, k: number, over: number) {
    const t = ctx!.currentTime;
    const real = v > 0.0005 ? bank.loop(name, master) : (beds.get(name) ?? null);
    if (real) beds.set(name, real);
    real?.gain.setTargetAtTime(v * k, t, over);
    made.gain.setTargetAtTime(real ? 0 : v, t, over);
  }
  const beds = new Map<string, NonNullable<ReturnType<typeof bank.loop>>>();

  /** The master level while it's on (Settings > Sound > Volume) */
  let level = 0.55;

  /** An electric school bell: a hammer on a gong, a bright tone and its partial chopped quickly, three seconds, from across the estate */
  function schoolBell(t: number, level: number) {
    const g = ctx!.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.035 * level, t + 0.05);
    g.gain.setValueAtTime(0.035 * level, t + 2.8);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 3.3);
    // (the clapper: a square LFO through a gain swinging the tone on and off)
    const chop = ctx!.createGain();
    chop.gain.value = 0.5;
    const lfo = ctx!.createOscillator();
    lfo.type = 'square';
    lfo.frequency.value = 24;
    const depth = ctx!.createGain();
    depth.gain.value = 0.5;
    lfo.connect(depth).connect(chop.gain);
    const bp = ctx!.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1800;
    bp.Q.value = 0.6;
    chop.connect(bp).connect(g).connect(master);
    for (const [f, k] of [
      [1250, 1],
      [2930, 0.4],
    ]) {
      const o = ctx!.createOscillator();
      o.type = 'triangle';
      o.frequency.value = f;
      const og = ctx!.createGain();
      og.gain.value = k;
      o.connect(og).connect(chop);
      o.start(t);
      o.stop(t + 3.4);
    }
    lfo.start(t);
    lfo.stop(t + 3.4);
  }

  function init() {
    ctx = given ?? new AudioContext();
    out = ctx.createGain();
    out.gain.value = 0;
    out.connect(ctx.destination);
    master = ctx.createGain();
    master.connect(out);

    white = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const w = white.getChannelData(0);
    for (let i = 0; i < w.length; i++) w[i] = Math.random() * 2 - 1;
    // Gun sounds, and a short slapback echo off the buildings
    sfxBus = ctx.createGain();
    sfxBus.gain.value = 0.9;
    sfxBus.connect(master);
    stepBus = ctx.createGain();
    stepBus.gain.value = STEP_LEVEL;
    stepBus.connect(master);
    shotBus = ctx.createGain();
    const hold = ctx.createDynamicsCompressor();
    hold.threshold.value = -8;
    hold.knee.value = 4;
    hold.ratio.value = 12;
    hold.attack.value = 0.002;
    hold.release.value = 0.12;
    // (so one shot hits as hard as the synth's did, and a belt-fed's string stays under clipping)
    const trim = ctx.createGain();
    trim.gain.value = 1.1;
    shotBus.connect(hold).connect(trim).connect(master);
    bank = createSoundbank(ctx);
    echoIn = ctx.createGain();
    echoIn.gain.value = 0.35;
    const delay = ctx.createDelay(0.5);
    delay.delayTime.value = 0.11;
    const fb = ctx.createGain();
    fb.gain.value = 0.28;
    const dark = ctx.createBiquadFilter();
    dark.type = 'lowpass';
    dark.frequency.value = 2000;
    echoIn.connect(delay).connect(dark).connect(fb).connect(delay);
    dark.connect(master);

    const hum = noise(4, true);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 380;
    humGain = ctx.createGain();
    humGain.gain.value = 0.5;
    hum.connect(lp).connect(humGain).connect(master);
    hum.start();

    waterGain = layer('lowpass', 520, 0.7, 0.45, 0.17, true);
    // Uptown's plaza: the pool's jets and the water wall, a bright splash swaying quickly
    fountainGain = layer('bandpass', 2300, 0.7, 0.25, 0.8);
    roadGain = layer('bandpass', 700, 0.6, 0.35, 0.09);
    cityGain = ctx.createGain();
    windGain = layer('bandpass', 380, 1.4, 0.6, 0.06, true);

    const rain = noise(3);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2600;
    bp.Q.value = 0.5;
    rainGain = ctx.createGain();
    rainGain.gain.value = 0;
    rain.connect(bp).connect(rainGain).connect(master);
    rain.start();

    const buzz = ctx.createOscillator();
    buzz.type = 'sawtooth';
    buzz.frequency.value = 120;
    const bbp = ctx.createBiquadFilter();
    bbp.type = 'bandpass';
    bbp.frequency.value = 240;
    bbp.Q.value = 3;
    buzzGain = ctx.createGain();
    buzzGain.gain.value = 0;
    buzz.connect(bbp).connect(buzzGain).connect(master);
    buzz.start();

    beatGain = ctx.createGain();
    beatGain.gain.value = 0;
    beatGain.connect(master);
    nextBeat = ctx.currentTime + 0.1;

    // The el overhead: a deep rumble, and the wheels' screech on the rails swaying in and out
    elGain = layer('lowpass', 150, 0.8, 0.3, 0.7, true);
    screechGain = layer('bandpass', 3100, 9, 0.8, 0.45);
    quakeGain = layer('lowpass', 85, 0.9, 0.45, 1.3, true);
    // The boombox: its own beat through a small speaker (a band, a bit of crunch)
    boomGain = ctx.createGain();
    boomGain.gain.value = 0;
    const speaker = ctx.createBiquadFilter();
    speaker.type = 'bandpass';
    speaker.frequency.value = 900;
    speaker.Q.value = 0.45;
    boomGain.connect(speaker).connect(master);
    nextBoom = ctx.currentTime + 0.1;
    // Club PULSE: through its walls only the low end gets out
    clubGain = ctx.createGain();
    clubGain.gain.value = 0;
    const wall = ctx.createBiquadFilter();
    wall.type = 'lowpass';
    wall.frequency.value = 180;
    wall.Q.value = 0.7;
    clubGain.connect(wall).connect(master);
    nextClub = ctx.currentTime + 0.1;
    // The hood's far-off sounds (sirens, dogs) go through this, its level the district's
    hoodGain = ctx.createGain();
    hoodGain.gain.value = 0;
    hoodGain.connect(master);
    nextSiren = ctx.currentTime + 8 + Math.random() * 20;
    nextDog = ctx.currentTime + 4 + Math.random() * 10;
    parkGain = ctx.createGain();
    parkGain.gain.value = 0;
    parkGain.connect(master);
    // (a sprinkler: a high hiss chattering quickly as it ticks round)
    sprinklerGain = layer('highpass', 5200, 0.8, 0.85, 7);
    cricketGain = ctx.createGain();
    cricketGain.gain.value = 0;
    cricketGain.connect(master);
    mowerGain = ctx.createGain();
    mowerGain.gain.value = 0;
    mowerGain.connect(master);
    // The Neon Mile: a crowd's babble (noise in the voices' band, swaying), the chimes and the show's music through gains of their own
    stripGain = layer('bandpass', 650, 0.9, 0.5, 0.35);
    casinoGain = ctx.createGain();
    casinoGain.gain.value = 0;
    casinoGain.connect(master);
    showGain = ctx.createGain();
    showGain.gain.value = 0;
    showGain.connect(master);
    nextMower = ctx.currentTime + 20 + Math.random() * 40;
    // Endswood: the estate's sounds through one gain, the studio's beat out of a garage door (the top end dulled), the bell
    endsGain = ctx.createGain();
    endsGain.gain.value = 0;
    endsGain.connect(master);
    studioGain = ctx.createGain();
    studioGain.gain.value = 0;
    const door = ctx.createBiquadFilter();
    door.type = 'lowpass';
    door.frequency.value = 1400;
    door.Q.value = 0.6;
    studioGain.connect(door).connect(master);
    nextStudio = ctx.currentTime + 0.1;
    bellGain = ctx.createGain();
    bellGain.gain.value = 0;
    bellGain.connect(master);
    hallBellGain = ctx.createGain();
    hallBellGain.gain.value = 0;
    hallBellGain.connect(master);
    clockGain = ctx.createGain();
    clockGain.gain.value = 0;
    clockGain.connect(master);
    nextPigeon = ctx.currentTime + 3 + Math.random() * 6;
    nextMoped = ctx.currentTime + 15 + Math.random() * 25;
    nextTwoTone = ctx.currentTime + 25 + Math.random() * 40;
    nextVan = ctx.currentTime + 60 + Math.random() * 90;
  }

  /** A pigeon on a ledge: two or three soft coos, each a falling hum with a flutter in it */
  function pigeon(t: number) {
    const n = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < n; i++) {
      const at = t + i * (0.55 + Math.random() * 0.2);
      const o = ctx!.createOscillator();
      o.type = 'sine';
      const f = 360 + Math.random() * 40;
      o.frequency.setValueAtTime(f, at);
      o.frequency.linearRampToValueAtTime(f * 1.08, at + 0.12);
      o.frequency.exponentialRampToValueAtTime(f * 0.82, at + 0.42);
      const lfo = ctx!.createOscillator();
      lfo.frequency.value = 26;
      const depth = ctx!.createGain();
      depth.gain.value = 14;
      lfo.connect(depth).connect(o.frequency);
      const g = ctx!.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.035, at + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.45);
      o.connect(g).connect(endsGain);
      for (const x of [o, lfo]) {
        x.start(at);
        x.stop(at + 0.5);
      }
    }
  }
  /** A moped going by a street or two away: a buzzing two-stroke rising as it comes and dropping as it goes */
  function mopedBy(t: number) {
    const len = 5 + Math.random() * 3;
    const f = 120 + Math.random() * 40;
    const bp = ctx!.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 900;
    bp.Q.value = 0.8;
    const g = ctx!.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.03, t + len * 0.5);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    bp.connect(g).connect(endsGain);
    for (const [mul, level] of [
      [1, 1],
      [2, 0.5],
    ]) {
      const o = ctx!.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f * mul * 1.06, t);
      o.frequency.linearRampToValueAtTime(f * mul * 1.1, t + len * 0.45);
      o.frequency.linearRampToValueAtTime(f * mul * 0.9, t + len * 0.6);
      o.frequency.linearRampToValueAtTime(f * mul * 0.86, t + len);
      const og = ctx!.createGain();
      og.gain.value = level;
      o.connect(og).connect(bp);
      o.start(t);
      o.stop(t + len + 0.1);
    }
  }
  /** The two-tone siren far off: a high note and a low one in turn, muffled by the blocks between */
  function twoTone(t: number) {
    const o = ctx!.createOscillator();
    o.type = 'square';
    const len = 6 + Math.random() * 3;
    for (let k = 0; k * 0.62 < len; k++) o.frequency.setValueAtTime(k % 2 ? 460 : 610, t + k * 0.62);
    const lp = ctx!.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1100;
    const g = ctx!.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.018, t + len * 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(lp).connect(g).connect(endsGain);
    o.start(t);
    o.stop(t + len + 0.1);
  }
  /** The ice-cream van's jingle a few streets over (a made-up tune), a little out of tune */
  const VAN = [0, 4, 7, 12, 11, 7, 9, 7, 4, 5, 4, 2, 0];
  function van(t: number) {
    VAN.forEach((semi, k) => {
      const at = t + k * 0.28;
      const o = ctx!.createOscillator();
      o.type = 'triangle';
      o.frequency.value = 784 * Math.pow(2, semi / 12) * (1 + (Math.random() - 0.5) * 0.012);
      const g = ctx!.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.022, at + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.26);
      o.connect(g).connect(endsGain);
      o.start(at);
      o.stop(at + 0.3);
    });
  }
  /** A bell: `n` strikes, each a deep hum and its partials ringing a long time (St Aldwyn's at G, City Hall's lower,
   * slower, through its own gain) */
  function toll(t: number, n: number, into = bellGain, base = 196, gap = 2.6) {
    const PARTIALS: [number, number, number][] = [
      [0.5, 0.5, 5],
      [1, 1, 3.6],
      [1.19, 0.6, 2.4],
      [1.5, 0.35, 2],
      [2, 0.3, 1.6],
      [2.74, 0.18, 1],
    ];
    for (let i = 0; i < n; i++) {
      const at = t + i * gap;
      for (const [mul, level, dec] of PARTIALS) {
        const o = ctx!.createOscillator();
        o.type = 'sine';
        o.frequency.value = base * mul;
        const g = ctx!.createGain();
        g.gain.setValueAtTime(0.0001, at);
        g.gain.exponentialRampToValueAtTime(0.05 * level, at + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, at + dec);
        o.connect(g).connect(into);
        o.start(at);
        o.stop(at + dec + 0.05);
      }
    }
  }

  /** A lawnmower a few gardens off: a low two-stroke drone through a low-pass, wavering as it's pushed, up and back down over a quarter minute */
  function mower(t: number) {
    const dur = 14 + Math.random() * 10;
    const f = 78 + Math.random() * 14;
    const lp = ctx!.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 520;
    lp.Q.value = 0.7;
    const g = ctx!.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.028, t + 1.5);
    g.gain.setValueAtTime(0.028, t + dur - 2);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    lp.connect(g).connect(mowerGain);
    // (the engine and its second, and a slow waver on both as the mower's pushed out and back)
    const lfo = ctx!.createOscillator();
    lfo.frequency.value = 0.23;
    const depth = ctx!.createGain();
    depth.gain.value = 3.5;
    lfo.connect(depth);
    for (const [mul, level] of [
      [1, 1],
      [2, 0.45],
      [3, 0.2],
    ]) {
      const o = ctx!.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f * mul;
      depth.connect(o.frequency);
      const og = ctx!.createGain();
      og.gain.value = level;
      o.connect(og).connect(lp);
      o.start(t);
      o.stop(t + dur + 0.1);
    }
    lfo.start(t);
    lfo.stop(t + dur + 0.1);
  }

  /** A cricket: a few quick high pulses, then a rest (a chorus of them comes from calling often, at different pitches) */
  function cricket(t: number) {
    const f = 4200 + Math.random() * 900;
    const n = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      const at = t + i * 0.05;
      const o = ctx!.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const g = ctx!.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.02, at + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.035);
      o.connect(g).connect(cricketGain);
      o.start(at);
      o.stop(at + 0.04);
    }
  }

  /** A bird in the trees: a few quick whistles sweeping up and down */
  function bird(t: number) {
    if (bank.play('bird', parkGain, t, BIRD, 1, 'city')) return;
    const n = 2 + Math.floor(Math.random() * 5);
    const base = 2400 + Math.random() * 2200;
    let at = t;
    for (let i = 0; i < n; i++) {
      const len = 0.06 + Math.random() * 0.1;
      const o = ctx!.createOscillator();
      o.type = 'sine';
      const f = base * (0.85 + Math.random() * 0.4);
      o.frequency.setValueAtTime(f, at);
      o.frequency.exponentialRampToValueAtTime(f * (Math.random() < 0.5 ? 1.35 : 0.7), at + len);
      const g = ctx!.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.035, at + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, at + len);
      o.connect(g).connect(parkGain);
      o.start(at);
      o.stop(at + len + 0.02);
      at += len + 0.03 + Math.random() * 0.08;
    }
  }
  /** An owl at night: hoo, hoo-hoo, low and soft */
  function owl(t: number) {
    if (bank.play('owl', parkGain, t, OWL, 1, 'city')) return;
    for (const [d, len] of [[0, 0.45], [0.75, 0.22], [1.05, 0.5]]) {
      const o = ctx!.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(390, t + d);
      o.frequency.linearRampToValueAtTime(350, t + d + len);
      const g = ctx!.createGain();
      g.gain.setValueAtTime(0.0001, t + d);
      g.gain.exponentialRampToValueAtTime(0.05, t + d + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d + len);
      o.connect(g).connect(parkGain);
      o.start(t + d);
      o.stop(t + d + len + 0.05);
    }
  }
  /** A gull over the water: two or three short cries, each a bright tone falling off through a band, a touch of noise in it */
  function gull(t: number) {
    const n = 1 + Math.floor(Math.random() * 3);
    const base = 1100 + Math.random() * 500;
    let at = t;
    for (let i = 0; i < n; i++) {
      const len = 0.16 + Math.random() * 0.14;
      const o = ctx!.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(base * 1.15, at);
      o.frequency.exponentialRampToValueAtTime(base * 0.8, at + len);
      const bp = ctx!.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = base * 1.6;
      bp.Q.value = 1.6;
      const g = ctx!.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.03, at + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, at + len);
      o.connect(bp).connect(g).connect(shoreGain!);
      o.start(at);
      o.stop(at + len + 0.02);
      at += len + 0.12 + Math.random() * 0.2;
    }
  }
  /** A foghorn far down the river: one low swell, a sine and its fifth under a low-pass, three seconds long */
  function foghorn(t: number) {
    const len = 2.6 + Math.random() * 0.8;
    const lp = ctx!.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 260;
    const g = ctx!.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.06, t + 0.6);
    g.gain.setValueAtTime(0.06, t + len - 0.8);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    lp.connect(g).connect(shoreGain!);
    for (const [f, level] of [
      [66, 1],
      [99, 0.35],
    ]) {
      const o = ctx!.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const og = ctx!.createGain();
      og.gain.value = level;
      o.connect(og).connect(lp);
      o.start(t);
      o.stop(t + len + 0.05);
    }
  }
  /** A ship's horn in the basin: two blasts, a brassy saw pair a tone apart through a band, shorter and higher than the foghorn */
  /** A clank far off: iron on iron, two short rings a little out of tune through a band, no two at one pitch */
  function clank(t: number) {
    if (bank.play('clank', worksGain!, t, CLANK, 1, 'city')) return;
    const bp = ctx!.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 900;
    bp.Q.value = 0.8;
    bp.connect(worksGain!);
    const f0 = 380 + Math.random() * 160;
    for (const [d, v] of [
      [0, 0.03],
      [0.16 + Math.random() * 0.1, 0.018],
    ])
      for (const k of [1, 2.76, 5.4]) {
        const o = ctx!.createOscillator();
        o.type = 'sine';
        o.frequency.value = f0 * k;
        const g = ctx!.createGain();
        g.gain.setValueAtTime(0.0001, t + d);
        g.gain.exponentialRampToValueAtTime(v / k, t + d + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.9 / Math.sqrt(k));
        o.connect(g).connect(bp);
        o.start(t + d);
        o.stop(t + d + 1);
      }
  }
  /** The shift's whistle: two reeds of steam rising to their note, held, and falling away */
  function shiftWhistle(t: number) {
    const lp = ctx!.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1500;
    const g = ctx!.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.03, t + 0.35);
    g.gain.setValueAtTime(0.03, t + 1.9);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.7);
    lp.connect(g).connect(worksGain!);
    for (const f of [466, 587]) {
      const o = ctx!.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f * 0.86, t);
      o.frequency.exponentialRampToValueAtTime(f, t + 0.4);
      o.frequency.setValueAtTime(f, t + 1.9);
      o.frequency.exponentialRampToValueAtTime(f * 0.8, t + 2.7);
      o.connect(lp);
      o.start(t);
      o.stop(t + 2.75);
    }
  }
  function shipHorn(t: number) {
    for (const [d, len] of [
      [0, 1.1],
      [1.5, 1.6],
    ]) {
      const bp = ctx!.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 220;
      bp.Q.value = 0.9;
      const g = ctx!.createGain();
      g.gain.setValueAtTime(0.0001, t + d);
      g.gain.exponentialRampToValueAtTime(0.05, t + d + 0.15);
      g.gain.setValueAtTime(0.05, t + d + len - 0.3);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d + len);
      bp.connect(g).connect(shoreGain!);
      for (const f of [110, 123.5]) {
        const o = ctx!.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = f;
        o.connect(bp);
        o.start(t + d);
        o.stop(t + d + len + 0.05);
      }
    }
  }
  /** A truck reversing somewhere in the yards: a string of short square beeps, a few streets off */
  function reverseBeep(t: number) {
    const n = 5 + Math.floor(Math.random() * 6);
    for (let i = 0; i < n; i++) {
      const at = t + i * 0.9;
      const o = ctx!.createOscillator();
      o.type = 'square';
      o.frequency.value = 1050;
      const lp = ctx!.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2400;
      const g = ctx!.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.014, at + 0.015);
      g.gain.setValueAtTime(0.014, at + 0.32);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.4);
      o.connect(lp).connect(g).connect(yardGain!);
      o.start(at);
      o.stop(at + 0.45);
    }
  }
  /** A siren far off: a wail rising and falling, muffled by the blocks between */
  function siren(t: number) {
    const o = ctx!.createOscillator();
    o.type = 'sawtooth';
    const len = 6 + Math.random() * 4;
    const rate = 0.35 + Math.random() * 0.2;
    o.frequency.setValueAtTime(700, t);
    for (let k = 0; k < len * rate; k++) {
      o.frequency.linearRampToValueAtTime(1250, t + (k + 0.5) / rate);
      o.frequency.linearRampToValueAtTime(700, t + (k + 1) / rate);
    }
    const lp = ctx!.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1500;
    const g = ctx!.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.03, t + len * 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(lp).connect(g).connect(hoodGain);
    o.start(t);
    o.stop(t + len + 0.1);
  }
  /** Slot machines through a casino's doors: a quick run of bright bell notes, up a pentatonic scale */
  function chime(t: number) {
    const scale = [1568, 1760, 2093, 2349, 2637, 3136];
    const n = 3 + Math.floor(Math.random() * 4);
    const start = Math.floor(Math.random() * 3);
    for (let k = 0; k < n; k++) {
      const at = t + k * 0.07;
      const o = ctx!.createOscillator();
      o.type = 'sine';
      o.frequency.value = scale[(start + k) % scale.length];
      const g = ctx!.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.05, at + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.35);
      o.connect(g).connect(casinoGain);
      o.start(at);
      o.stop(at + 0.4);
    }
  }
  /** The fountain show's music: a soft pad chord and a melody note over it, a step of a made-up tune each beat */
  const TUNE = [0, 4, 7, 9, 7, 4, 2, 4, 5, 9, 12, 9, 7, 5, 4, 2];
  const CHORDS = [[0, 4, 7], [5, 9, 12], [7, 11, 14], [4, 7, 11]];
  const note = (semi: number) => 261.63 * Math.pow(2, semi / 12);
  function showNote(t: number, k: number) {
    const play = (f: number, len: number, peak: number, type: OscillatorType) => {
      const o = ctx!.createOscillator();
      o.type = type;
      o.frequency.value = f;
      const g = ctx!.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + Math.min(0.12, len * 0.2));
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g).connect(showGain);
      o.start(t);
      o.stop(t + len + 0.05);
    };
    play(note(TUNE[k % TUNE.length] + 12), 0.9, 0.05, 'triangle');
    // (a chord every four beats, under it)
    if (k % 4 === 0) for (const s of CHORDS[Math.floor(k / 4) % CHORDS.length]) play(note(s - 12), 2.6, 0.022, 'sine');
  }
  /**
   * The park's band, a beat of its march (a made-up tune): the cornets' melody on bright brass (a sawtooth through a
   * low-pass), the tuba's bass on the bar's first and third beats, the snare on the second and fourth, the bass drum
   * on the first
   */
  const MARCH = [7, 7, 9, 7, 12, 11, 9, 7, 5, 5, 7, 5, 9, 7, 5, 4, 7, 7, 9, 7, 12, 14, 12, 11, 9, 11, 12, 9, 7, 5, 4, 0];
  const ROOTS = [0, 7, 5, 0, 0, 7, 5, 0];
  function bandBeat(t: number, k: number) {
    const out = bandGain!;
    const brass = (f: number, len: number, peak: number, cut: number) => {
      const o = ctx!.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      const lp = ctx!.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = cut;
      const g = ctx!.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + 0.035);
      g.gain.setValueAtTime(peak * 0.8, t + len * 0.6);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(lp).connect(g).connect(out);
      o.start(t);
      o.stop(t + len + 0.05);
    };
    const beat = 60 / BAND_BPM;
    const inBar = k % 4;
    brass(note(MARCH[k % MARCH.length]), beat * 0.85, 0.05, 1500);
    // (a second cornet a third under it, softer)
    brass(note(MARCH[k % MARCH.length] - 4), beat * 0.85, 0.025, 1300);
    const root = ROOTS[Math.floor(k / 4) % ROOTS.length];
    if (inBar === 0 || inBar === 2) brass(note(root + (inBar === 2 ? 7 : 0) - 24), beat * 0.7, 0.07, 420);
    if (inBar === 1 || inBar === 3) snare(t, out);
    if (inBar === 0) kick(t, out);
  }
  /** A cup set down on a saucer at the café: a short high ping */
  function cup(t: number) {
    const o = ctx!.createOscillator();
    o.frequency.value = 2400 + Math.random() * 900;
    const g = ctx!.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.012, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(g).connect(cafeMurmur!);
    o.start(t);
    o.stop(t + 0.15);
  }
  /** A dog a few yards over: two or three barks */
  function dog(t: number) {
    const n = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < n; i++) {
      const at = t + i * (0.32 + Math.random() * 0.15);
      const o = ctx!.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(520, at);
      o.frequency.exponentialRampToValueAtTime(260, at + 0.12);
      const bp = ctx!.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 900;
      bp.Q.value = 2.5;
      const g = ctx!.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.09, at + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
      o.connect(bp).connect(g).connect(hoodGain);
      o.start(at);
      o.stop(at + 0.2);
    }
  }
  /** A snare: a crack of noise over a short tone */
  function snare(t: number, out: AudioNode) {
    const src = burst();
    const bp = ctx!.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1900;
    bp.Q.value = 0.8;
    const g = ctx!.createGain();
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    src.connect(bp).connect(g).connect(out);
    src.start(t, Math.random() * 1.5);
    src.stop(t + 0.2);
  }

  function kick(t: number, out: AudioNode = beatGain) {
    const o = ctx!.createOscillator();
    const g = ctx!.createGain();
    o.frequency.setValueAtTime(130, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.18);
    g.gain.setValueAtTime(0.9, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + 0.4);
  }

  /** A one-shot from the shared noise (start it at a random offset) */
  function burst() {
    const src = ctx!.createBufferSource();
    src.buffer = white;
    return src;
  }

  /**
   * A grain of the shared noise through a filter, rising over `attack` and dying over `decay` (seconds) at `at`: the
   * footsteps' heel, toe, crunch, swish and splash are all made of these
   */
  function grain(at: number, type: BiquadFilterType, freq: number, q: number, peak: number, attack: number, decay: number, out: AudioNode) {
    if (peak <= 0.0002) return;
    const src = burst();
    const f = ctx!.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx!.createGain();
    // (shut until `at`: a sound can start a sample before it, and at full gain that's a click)
    g.gain.value = 0.0001;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(peak, at + Math.max(0.001, attack));
    g.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
    src.connect(f).connect(g).connect(out);
    src.start(at, Math.random() * 1.5);
    src.stop(at + attack + decay + 0.03);
  }
  /** A short tone sliding from `f0` to `f1` (a board's hollow knock, a plate's ring, the heel's thump) */
  function ping(at: number, wave: OscillatorType, f0: number, f1: number, peak: number, decay: number, out: AudioNode) {
    if (peak <= 0.0002) return;
    const o = ctx!.createOscillator();
    o.type = wave;
    o.frequency.setValueAtTime(f0, at);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), at + decay);
    const g = ctx!.createGain();
    g.gain.value = 0.0001;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(peak, at + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, at + decay);
    o.connect(g).connect(out);
    o.start(at);
    o.stop(at + decay + 0.02);
  }

  /**
   * One footfall on a surface at `at`: `k` how hard (its level), `p` the take's pitch. A rubber sole's dull thud on
   * the hard ground with a little grit; boards knock hollow, metal rings, tile clicks; gravel crunches in a scatter of
   * grains, dirt thuds dully, grass swishes. `wet`: a slap and a hiss on top
   */
  function footfall(at: number, sf: Surface, k: number, p: number, wet: number, out: AudioNode) {
    switch (sf) {
      case 'asphalt':
        grain(at, 'lowpass', 520 * p, 0.8, 0.7 * k, 0.002, 0.05, out);
        grain(at, 'bandpass', 1900 * p, 1.1, 0.22 * k, 0.001, 0.03, out);
        grain(at + 0.004, 'highpass', 4800 * p, 0.7, 0.07 * k, 0.001, 0.025, out);
        break;
      case 'paving':
        grain(at, 'lowpass', 640 * p, 0.9, 0.46 * k, 0.002, 0.045, out);
        grain(at, 'bandpass', 2400 * p, 1.6, 0.2 * k, 0.001, 0.028, out);
        grain(at + 0.003, 'highpass', 5600 * p, 0.7, 0.04 * k, 0.001, 0.02, out);
        break;
      case 'concrete':
        grain(at, 'lowpass', 560 * p, 1, 0.5 * k, 0.002, 0.055, out);
        grain(at, 'bandpass', 2100 * p, 1.4, 0.18 * k, 0.001, 0.03, out);
        break;
      case 'tile':
        grain(at, 'lowpass', 700 * p, 1, 0.5 * k, 0.002, 0.04, out);
        grain(at, 'bandpass', 3200 * p, 3, 0.32 * k, 0.001, 0.022, out);
        ping(at, 'triangle', 1150 * p, 950 * p, 0.03 * k, 0.03, out);
        break;
      case 'wood':
        ping(at, 'sine', 150 * p, 92 * p, 0.1 * k, 0.11, out);
        grain(at, 'bandpass', 480 * p, 2.2, 0.2 * k, 0.002, 0.07, out);
        grain(at, 'bandpass', 1800 * p, 1.4, 0.1 * k, 0.001, 0.03, out);
        break;
      case 'metal':
        grain(at, 'bandpass', 2600 * p, 2, 0.22 * k, 0.001, 0.03, out);
        ping(at, 'sine', 410 * p, 404 * p, 0.035 * k, 0.32, out);
        ping(at, 'sine', 1130 * p, 1118 * p, 0.022 * k, 0.24, out);
        ping(at, 'sine', 2270 * p, 2250 * p, 0.01 * k, 0.16, out);
        grain(at, 'lowpass', 380 * p, 1, 0.3 * k, 0.002, 0.05, out);
        break;
      case 'gravel': {
        grain(at, 'lowpass', 340 * p, 0.8, 0.5 * k, 0.003, 0.06, out);
        const n = 7 + Math.floor(Math.random() * 5);
        for (let i = 0; i < n; i++) grain(at + Math.random() * (0.05 + 0.06 * k), 'bandpass', (1800 + Math.random() * 3400) * p, 2.5, (0.12 + Math.random() * 0.16) * k, 0.001, 0.012 + Math.random() * 0.02, out);
        break;
      }
      case 'dirt': {
        grain(at, 'lowpass', 300 * p, 0.8, 0.75 * k, 0.003, 0.07, out);
        for (let i = 0; i < 3; i++) grain(at + Math.random() * 0.05, 'bandpass', (900 + Math.random() * 900) * p, 2, 0.1 * k, 0.002, 0.03, out);
        break;
      }
      default:
        // (grass: a soft thud under the blades' swish, drawn out a little as the foot presses in)
        grain(at, 'lowpass', 240 * p, 0.8, 0.45 * k, 0.004, 0.06, out);
        grain(at, 'bandpass', 3600 * p, 0.6, 0.17 * k, 0.018, 0.11, out);
        grain(at + 0.01, 'highpass', 6000 * p, 0.6, 0.06 * k, 0.02, 0.08, out);
    }
    if (wet > 0) {
      // (a wet sole's slap, and the hiss of water pushed off; on grass a squelch)
      if (sf === 'grass' || sf === 'dirt') grain(at + 0.01, 'bandpass', 900 * p, 3, 0.1 * k * wet, 0.008, 0.06, out);
      else {
        grain(at, 'bandpass', 1400 * p, 1.8, 0.16 * k * wet, 0.001, 0.035, out);
        grain(at + 0.008, 'highpass', 3800 * p, 0.7, 0.07 * k * wet, 0.006, 0.09, out);
      }
    }
  }

  /** A recorded footfall, and the wet under it; false if there isn't one (`footfall()` makes it then) */
  function tread(at: number, sf: Surface, k: number, p: number, wet: number, out: AudioNode) {
    const [clip, rate, gain] = TREAD[sf];
    k *= TREADS;
    if (!bank.play(clip, out, at, gain * k, rate * p, 'feet')) return false;
    if (wet > 0) bank.play('step-wet', out, at, (sf === 'grass' || sf === 'dirt' ? 0.4 : 0.8) * WET * k * wet, p, 'feet');
    return true;
  }

  /** The weight in a step (the owner's call, 2026-12-29: heavier): a low thump, and a knock over it for speakers that have no lows */
  function thud(at: number, k: number, p: number, out: AudioNode) {
    ping(at, 'sine', 92 * p, 44, 0.06 * k, 0.12, out);
    ping(at, 'triangle', 185 * p, 95, 0.025 * k, 0.06, out);
  }

  /**
   * One of his own footsteps: the heel and then the ball of the foot, closer together and the ball harder the faster he
   * goes, the clothes' rustle at a run; a landing's two feet and its thump; a scuff's drag; a slide's scrape; a splash
   * in a puddle. Each take pitched its own way and detuned a touch, so no two steps in a row sound the same.
   */
  function playStep(e: Step) {
    const t = ctx!.currentTime;
    for (let i = stepEnds.length - 1; i >= 0; i--) if (stepEnds[i] <= t) stepEnds.splice(i, 1);
    if (stepEnds.length >= STEP_VOICES) return;
    const p = STEP_TAKES[e.take % STEP_TAKES.length] * (1 + e.detune * 0.035);
    const k = 0.35 + 0.65 * e.weight;
    const out = stepBus;
    const sf = e.surface;
    // (the drag's colour: the hard ground's scrape, grass's swish, dirt's and gravel's lower)
    const drag = sf === 'grass' ? 3400 : sf === 'dirt' ? 850 : sf === 'gravel' ? 1500 : sf === 'wood' ? 1100 : 1700;
    const crunch = (from: number, over: number, n: number, peak: number) => {
      for (let i = 0; i < n; i++) grain(from + Math.random() * over, 'bandpass', (1700 + Math.random() * 3200) * p, 2.5, peak * (0.6 + Math.random() * 0.6), 0.001, 0.014 + Math.random() * 0.02, out);
    };
    let end = t + 0.3;
    switch (e.kind) {
      case 'step': {
        const gap = e.gait === 'sprint' ? 0.034 : e.gait === 'jog' ? 0.05 : e.gait === 'creep' ? 0.1 : 0.072;
        const heel = e.gait === 'sprint' ? 0.75 : e.gait === 'creep' ? 0.55 : 1;
        const ball = e.gait === 'sprint' ? 0.9 : e.gait === 'creep' ? 0.45 : 0.55;
        thud(t, k * heel, p, out);
        // (a recording has the heel and the ball of the foot both in it)
        if (!tread(t, sf, k, p, e.wet, out)) {
          footfall(t, sf, k * heel, p, e.wet, out);
          footfall(t + gap * (0.85 + 0.3 * Math.random()), sf, k * ball, p * 1.08, e.wet * 0.5, out);
        }
        if (e.gait === 'jog' || e.gait === 'sprint') grain(t + 0.01, 'highpass', 5200, 0.6, 0.03 * k, 0.025, 0.08, out);
        break;
      }
      case 'land':
        ping(t, 'sine', 105 * p, 40, 0.1 * k, 0.17, out);
        grain(t + 0.01, 'highpass', 4800, 0.6, 0.05 * k, 0.03, 0.12, out);
        end = t + 0.45;
        if (tread(t, sf, k * 1.4, p * 0.92, e.wet, out)) {
          tread(t + 0.016 + Math.random() * 0.012, sf, k * 1.1, p, 0, out);
          bank.play('fall', out, t, FALL * k, 1, 'feet');
          break;
        }
        footfall(t, sf, k * 1.2, p * 0.95, e.wet, out);
        footfall(t + 0.016 + Math.random() * 0.01, sf, k * 1.0, p * 1.03, e.wet, out);
        if (sf === 'gravel') crunch(t, 0.12, 12, 0.14 * k);
        break;
      case 'scuff':
        // (a sole dragged: a step on grit, slowed)
        if (bank.play(sf === 'grass' || sf === 'gravel' ? TREAD[sf][0] : 'step-dirt', out, t, DRAG * k, 0.75 * p, 'feet')) break;
        grain(t, 'bandpass', drag * p, 0.9, 0.2 * k, 0.03, 0.13, out);
        grain(t, 'lowpass', 400 * p, 0.8, 0.14 * k, 0.01, 0.08, out);
        if (sf === 'gravel' || sf === 'dirt') crunch(t, 0.14, 8, 0.1 * k);
        break;
      case 'slide':
        end = t + 0.6;
        if (bank.play(sf === 'grass' || sf === 'gravel' ? TREAD[sf][0] : 'step-dirt', out, t, DRAG * 1.4 * k, 0.5 * p, 'feet')) break;
        grain(t, 'bandpass', drag * p, 0.8, 0.24 * k, 0.04, 0.5, out);
        grain(t, 'lowpass', 320 * p, 0.8, 0.18 * k, 0.03, 0.42, out);
        if (sf === 'gravel' || sf === 'dirt') crunch(t, 0.45, 18, 0.1 * k);
        break;
    }
    if (e.splash && !bank.play('splash', out, t, SPLASH * k, 1.15 * p, 'feet')) {
      grain(t + 0.004, 'bandpass', 1700 * p, 1.2, 0.22 * k, 0.002, 0.15, out);
      grain(t + 0.01, 'highpass', 3200, 0.7, 0.1 * k, 0.01, 0.2, out);
      for (let i = 0; i < 3; i++) ping(t + 0.03 + Math.random() * 0.12, 'sine', 2300 + Math.random() * 1800, 1500, 0.025 * k, 0.03, out);
    }
    stepEnds.push(end);
  }

  function hat(t: number, open = false, out: AudioNode = beatGain) {
    const src = burst();
    const hp = ctx!.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7000;
    const g = ctx!.createGain();
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (open ? 0.22 : 0.05));
    src.connect(hp).connect(g).connect(out);
    src.start(t, Math.random() * 1.5);
    src.stop(t + 0.3);
  }

  function bass(t: number, f: number, out: AudioNode = beatGain) {
    const o = ctx!.createOscillator();
    o.type = 'square';
    o.frequency.value = f;
    const lp = ctx!.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 420;
    const g = ctx!.createGain();
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    o.connect(lp).connect(g).connect(out);
    o.start(t);
    o.stop(t + 0.3);
  }

  const notes = [55, 55, 65.4, 49];

  function schedule() {
    if (!ctx || !on) return;
    const sixteenth = 60 / BPM / 4;
    while (nextBeat < ctx.currentTime + 0.2) {
      const s = step % 16;
      if (s % 4 === 0) kick(nextBeat);
      if (s % 4 === 2) hat(nextBeat, s === 14);
      if (s % 2 === 1) hat(nextBeat);
      if (s === 0 || s === 6 || s === 10) bass(nextBeat, notes[Math.floor(step / 16) % 4]);
      nextBeat += sixteenth;
      step++;
    }
    // The boombox: a slow head-nod beat (kick, snare on two and four, hats, a bass line)
    const boomSixteenth = 60 / BOOM_BPM / 4;
    while (nextBoom < ctx.currentTime + 0.2) {
      const k = boomStep % 16;
      if (k === 0 || k === 7 || k === 10) kick(nextBoom, boomGain);
      if (k === 4 || k === 12) snare(nextBoom, boomGain);
      if (k % 2 === 0) hat(nextBoom, false, boomGain);
      if (k === 0 || k === 10) bass(nextBoom, [49, 49, 58.3, 43.7][Math.floor(boomStep / 16) % 4], boomGain);
      nextBoom += boomSixteenth;
      boomStep++;
    }
    // Bunker Sound: a half-time grime beat (the kick, the snare on the third beat, quick hats with a roll, a sub sliding)
    const studioSixteenth = 60 / STUDIO_BPM / 4;
    while (nextStudio < ctx.currentTime + 0.2) {
      const k = studioStep % 16;
      if (k === 0 || k === 3 || k === 10) kick(nextStudio, studioGain);
      if (k === 8) snare(nextStudio, studioGain);
      if (k % 2 === 0 || k >= 13) hat(nextStudio, false, studioGain);
      if (k === 0 || k === 10) bass(nextStudio, [41.2, 41.2, 36.7, 43.7][Math.floor(studioStep / 16) % 4], studioGain);
      nextStudio += studioSixteenth;
      studioStep++;
    }
    // The club: a kick on every beat, the bass on the off-beats
    const clubSixteenth = 60 / CLUB_BPM / 4;
    while (nextClub < ctx.currentTime + 0.2) {
      const k = clubStep % 16;
      if (k % 4 === 0) kick(nextClub, clubGain);
      if (k % 4 === 2) bass(nextClub, [41.2, 41.2, 49, 36.7][Math.floor(clubStep / 16) % 4], clubGain);
      nextClub += clubSixteenth;
      clubStep++;
    }
  }

  return {
    get on() {
      return on;
    },
    /** Settings > Sound > Volume: the master level while it's on (settings.ts `masterGain()`) */
    setVolume(v: number) {
      level = v;
      if (on && ctx) out.gain.setTargetAtTime(level, ctx.currentTime, 0.1);
    },
    async toggle() {
      if (!ctx) init();
      on = !on;
      if (on) {
        await ctx!.resume();
        // Turned off again while waking up: no beat timer left running
        if (!on) return on;
        window.clearInterval(timer);
        nextBeat = ctx!.currentTime + 0.1;
        nextBoom = ctx!.currentTime + 0.1;
        nextClub = ctx!.currentTime + 0.1;
        nextStudio = ctx!.currentTime + 0.1;
        timer = window.setInterval(schedule, 50);
        out.gain.setTargetAtTime(level, ctx!.currentTime, 0.4);
      } else {
        window.clearInterval(timer);
        out.gain.setTargetAtTime(0, ctx!.currentTime, 0.15);
      }
      return on;
    },
    /**
     * Gun sounds for walk mode: recorded (SHOTS, HANDLING), or until the recordings are in, made here in layers: each shot is a low punch, a crack, a
     * mechanical click, an echo off the buildings and now and then a casing tink;
     * reloads click out and clack in; cardboard thuds, drones ring. Silent unless
     * sound is on. `from`: which side of him it's on, and duller the more it's behind him (finish.ts `heardFrom()`).
     */
    sfx(kind: Sfx, gain = 1, from?: Heard) {
      if (!ctx || !on || gain <= 0) return;
      // A shot from further off: quieter, duller and late (gunsound.ts)
      const off = from?.dist === undefined ? null : shotHeard(from.dist, CARRIES[kind]);
      const t = ctx.currentTime + (off?.late ?? 0);
      if (off) gain *= off.gain;
      const shot = SHOTS[kind];
      const near = !!shot && bank.has(shot.clip);
      const into = near ? shotBus : sfxBus;
      // Quieter for things further away (other players' shots)
      const bus = gain < 1 || from ? ctx.createGain() : into;
      if (bus !== into && from) {
        // (√2: a sound panned to the middle loses 3 dB, and it's to be as loud all told as one that isn't panned)
        bus.gain.value = gain * Math.SQRT2;
        const dull = ctx.createBiquadFilter();
        dull.type = 'lowpass';
        dull.frequency.value = Math.min(off?.top ?? Infinity, off ? 18000 * (3000 / 18000) ** from.back : 9000 * (700 / 9000) ** from.back);
        const side = ctx.createStereoPanner();
        side.pan.value = from.pan;
        bus.connect(dull).connect(side).connect(into);
      } else if (bus !== into) {
        bus.gain.value = gain;
        bus.connect(into);
      }
      // (what goes down the street is as quiet as the sound itself)
      const echoes = gain < 1 ? ctx.createGain() : echoIn;
      if (echoes !== echoIn) {
        echoes.gain.value = gain;
        echoes.connect(echoIn);
      }
      const env = (g: GainNode, at: number, peak: number, decay: number) => {
        // (shut until `at`: a sound can start a sample before it, and at full gain that's a click)
        g.gain.value = 0.0001;
        g.gain.setValueAtTime(0.0001, at);
        g.gain.exponentialRampToValueAtTime(peak, at + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, at + decay);
      };
      /** Filtered noise; `echo` also sends it down the street */
      const crack = (at: number, type: BiquadFilterType, freq: number, q: number, peak: number, decay: number, echo = false) => {
        const src = burst();
        const f = ctx!.createBiquadFilter();
        f.type = type;
        f.frequency.value = freq;
        f.Q.value = q;
        const g = ctx!.createGain();
        env(g, at, peak, decay);
        src.connect(f).connect(g).connect(bus);
        if (echo) g.connect(echoes);
        src.start(at, Math.random() * 1.5);
        src.stop(at + decay + 0.05);
      };
      const tone = (at: number, type: OscillatorType, f0: number, f1: number, peak: number, decay: number, echo = false) => {
        const o = ctx!.createOscillator();
        o.type = type;
        o.frequency.setValueAtTime(f0, at);
        o.frequency.exponentialRampToValueAtTime(f1, at + decay);
        const g = ctx!.createGain();
        env(g, at, peak, decay);
        o.connect(g).connect(bus);
        if (echo) g.connect(echoes);
        o.start(at);
        o.stop(at + decay + 0.02);
      };
      if (shot && near) {
        const far = off && bank.has(`${shot.clip}-far`) ? off.far : 0;
        // (a mix of two by their power, so it's as loud halfway as at either end)
        if (far < 1) bank.play(shot.clip, bus, t, 0.85 * Math.sqrt(1 - far), shot.rate);
        if (far > 0) bank.play(`${shot.clip}-far`, bus, t, Math.sqrt(far), shot.rate);
        const [f0, f1, peak, decay] = shot.punch;
        tone(t, 'sine', f0, f1, peak * (1 - far * 0.6), decay, true);
        if (kind === 'boom' && far < 0.5)
          for (let i = 0; i < 12; i++) crack(t + 0.35 + Math.random() ** 1.5 * 1.3, 'bandpass', 900 + Math.random() * 2600, 4, 0.05 + Math.random() * 0.07, 0.03);
        // His own brass on the ground (the shotgun's shell and the revolver's rounds stay in till they're let out)
        if (!from && kind !== 'boom' && kind !== 'shotShotgun' && kind !== 'shotRevolver' && t > brassAt) {
          brassAt = t + 0.12;
          bank.play('casing', bus, t + 0.4 + Math.random() * 0.15, BRASS, 1, 'city');
        }
        if (shot.after && far < 0.3) bank.play(shot.after[0], bus, t + shot.after[1], shot.after[2]);
        return;
      }
      const handled = HANDLING[kind];
      if (handled && bank.play(kind, bus, t, handled)) return;
      if (kind === 'grunt') {
        if (t < gruntAt) return;
        gruntAt = t + GRUNT_GAP;
      }
      const real = RECORDED[kind];
      if (real && bank.has(real[0][0])) {
        for (const [clip, g, rate, late] of real) bank.play(clip, bus, t + (late ?? 0), g, rate, 'city');
        return;
      }
      const tick = (at: number, f: number, peak: number) => tone(at, 'square', f, f * 0.8, peak, 0.025);
      switch (kind) {
        case 'shot':
          tone(t, 'sine', 150, 42, 0.7, 0.14, true);
          crack(t, 'bandpass', 1800, 0.7, 0.5, 0.09, true);
          crack(t, 'highpass', 5200, 0.7, 0.22, 0.03);
          tick(t + 0.012, 2400, 0.05);
          if (Math.random() < 0.55) tone(t + 0.26 + Math.random() * 0.08, 'sine', 5000 + Math.random() * 800, 4400, 0.04, 0.08);
          break;
        case 'shotSmg':
          // Higher, snappier, quieter: it fires fifteen times a second
          tone(t, 'sine', 210, 70, 0.45, 0.08, true);
          crack(t, 'bandpass', 2600, 0.8, 0.38, 0.06, true);
          crack(t, 'highpass', 6200, 0.7, 0.16, 0.025);
          if (Math.random() < 0.35) tone(t + 0.2 + Math.random() * 0.08, 'sine', 5600, 5000, 0.03, 0.06);
          break;
        case 'shotShotgun':
          // A deep boom, a long street echo, then the pump racking back
          tone(t, 'sine', 110, 30, 0.95, 0.3, true);
          crack(t, 'lowpass', 900, 0.7, 0.75, 0.22, true);
          crack(t, 'bandpass', 1500, 0.6, 0.4, 0.12);
          crack(t + 0.34, 'bandpass', 1300, 4, 0.32, 0.06);
          crack(t + 0.46, 'bandpass', 2100, 5, 0.38, 0.05);
          tone(t + 0.62, 'sine', 4800, 4300, 0.04, 0.08);
          break;
        case 'shotDmr':
          // A sharp, heavy crack that rolls down the street, and the bolt cycling
          tone(t, 'sine', 130, 34, 0.9, 0.24, true);
          crack(t, 'bandpass', 1900, 0.5, 0.65, 0.16, true);
          crack(t, 'highpass', 5800, 0.7, 0.3, 0.04);
          crack(t + 0.28, 'bandpass', 3000, 6, 0.26, 0.04);
          tone(t + 0.4, 'sine', 5200, 4600, 0.035, 0.08);
          break;
        case 'empty':
          crack(t, 'bandpass', 3800, 9, 0.2, 0.03);
          tick(t, 3000, 0.04);
          break;
        case 'magout':
        case 'cylout':
        case 'cylempty':
          crack(t, 'bandpass', 2600, 6, 0.3, 0.04);
          crack(t + 0.03, 'bandpass', 900, 2, 0.15, 0.12);
          break;
        case 'magin':
        case 'shell':
        case 'cylin':
          tone(t, 'sine', 220, 110, 0.35, 0.08);
          crack(t, 'bandpass', 2000, 5, 0.4, 0.05);
          break;
        case 'bolt':
        case 'pump':
        case 'cylshut':
          crack(t, 'bandpass', 3200, 7, 0.35, 0.04);
          crack(t + 0.09, 'bandpass', 2200, 6, 0.42, 0.06);
          break;
        case 'hit':
          crack(t, 'bandpass', 500, 1, 0.4, 0.08);
          tone(t, 'triangle', 1500, 1400, 0.12, 0.06);
          break;
        case 'hitMetal':
          tone(t, 'sine', 1250, 1210, 0.12, 0.25);
          tone(t, 'sine', 1890, 1850, 0.09, 0.2);
          tone(t, 'triangle', 1500, 1400, 0.1, 0.05);
          break;
        case 'down':
          tone(t, 'square', 520, 160, 0.12, 0.25);
          crack(t, 'bandpass', 900, 0.8, 0.35, 0.2);
          tone(t + 0.03, 'sine', 1320, 1300, 0.12, 0.3);
          break;
        case 'boom':
          tone(t, 'sine', 90, 35, 0.8, 0.5, true);
          crack(t, 'bandpass', 300, 0.5, 0.6, 0.45, true);
          break;
        case 'gear':
          crack(t, 'bandpass', 2400, 6, 0.3, 0.05);
          crack(t + 0.18, 'bandpass', 1600, 5, 0.35, 0.06);
          crack(t + 0.34, 'bandpass', 3200, 7, 0.35, 0.04);
          crack(t + 0.43, 'bandpass', 2200, 6, 0.42, 0.06);
          break;
        case 'draw':
          crack(t, 'bandpass', 1200, 1.5, 0.12, 0.12);
          tick(t + 0.12, 3000, 0.05);
          break;
        case 'holster':
          crack(t, 'bandpass', 1000, 1.5, 0.12, 0.14);
          break;
        case 'unlock':
          [660, 880, 1320].forEach((f, i) => tone(t + i * 0.08, 'triangle', f, f, 0.15, 0.18));
          break;
        // Your car: a soft rubbery bump, and its door
        case 'bump':
          tone(t, 'sine', 95, 38, 0.6, 0.2);
          crack(t, 'lowpass', 420, 0.8, 0.35, 0.12);
          break;
        case 'door':
        case 'houseDoor':
          crack(t, 'bandpass', 900, 1.2, 0.25, 0.05);
          tone(t + 0.03, 'square', 140, 90, 0.18, 0.08);
          break;
        // A car's horn: two reeds a third apart, a short toot (quieter the further off)
        case 'horn':
          tone(t, 'sawtooth', 370, 362, 0.1, 0.42);
          tone(t, 'sawtooth', 466, 455, 0.08, 0.42);
          tone(t, 'square', 185, 181, 0.04, 0.4);
          break;
        // A bus's doors (city life plan, Phase 4): a hiss of air, then the fold
        case 'doors':
          crack(t, 'bandpass', 2400, 0.9, 0.2, 0.4);
          crack(t + 0.05, 'highpass', 1500, 0.7, 0.1, 0.55);
          tone(t + 0.42, 'square', 160, 120, 0.04, 0.08);
          break;
        // A boat's horn before a bridge: two low reeds held a moment, sent down the river
        case 'boatHorn': {
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, t);
          g.gain.exponentialRampToValueAtTime(0.14, t + 0.18);
          g.gain.setValueAtTime(0.14, t + 0.9);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.value = 900;
          for (const [f, type] of [[98, 'sawtooth'], [131, 'sawtooth'], [49, 'square']] as const) {
            const o = ctx.createOscillator();
            o.type = type;
            o.frequency.value = f;
            o.connect(lp);
            o.start(t);
            o.stop(t + 1.5);
          }
          lp.connect(g).connect(bus);
          g.connect(echoIn);
          break;
        }
        // Thunder: a long roll of low noise swelling and dying away, a second roll behind it
        case 'thunder':
        case 'rumble': {
          const src = noise(3, true);
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(90, t);
          lp.frequency.linearRampToValueAtTime(170, t + 0.4);
          lp.frequency.exponentialRampToValueAtTime(60, t + 3.2);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, t);
          g.gain.exponentialRampToValueAtTime(0.55, t + 0.35);
          g.gain.exponentialRampToValueAtTime(0.2, t + 1.1);
          g.gain.exponentialRampToValueAtTime(0.45, t + 1.5);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 3.4);
          src.connect(lp).connect(g).connect(bus);
          src.start(t);
          src.stop(t + 3.5);
          break;
        }
        // The premium guns: a heavy revolver boom and its hammer, the carbine's crisp burst, the belt-fed thump
        case 'shotRevolver':
          tone(t, 'sine', 120, 32, 0.95, 0.26, true);
          crack(t, 'bandpass', 1500, 0.5, 0.7, 0.18, true);
          crack(t, 'highpass', 5200, 0.7, 0.3, 0.04);
          crack(t + 0.3, 'bandpass', 3400, 7, 0.22, 0.03);
          break;
        case 'shotBurst':
          tone(t, 'sine', 180, 52, 0.55, 0.1, true);
          crack(t, 'bandpass', 2200, 0.8, 0.45, 0.07, true);
          crack(t, 'highpass', 6000, 0.7, 0.2, 0.025);
          break;
        case 'shotLmg':
          tone(t, 'sine', 135, 40, 0.65, 0.13, true);
          crack(t, 'lowpass', 1200, 0.6, 0.5, 0.1, true);
          crack(t, 'bandpass', 2000, 0.8, 0.3, 0.07);
          if (Math.random() < 0.5) tone(t + 0.22 + Math.random() * 0.1, 'sine', 4600 + Math.random() * 900, 4100, 0.035, 0.07);
          break;
        // The city's game: a till for a purchase, a buzz when it can't be afforded, an upgrade's wrench, a level-up fanfare
        case 'buy':
          tick(t, 2400, 0.08);
          [1046, 1318, 1568].forEach((f, i) => tone(t + 0.04 + i * 0.06, 'triangle', f, f, 0.16, 0.16));
          crack(t + 0.02, 'bandpass', 3000, 6, 0.2, 0.04);
          break;
        case 'denied':
          tone(t, 'square', 220, 180, 0.12, 0.12);
          tone(t + 0.14, 'square', 180, 150, 0.12, 0.16);
          break;
        case 'upgrade':
          crack(t, 'bandpass', 2800, 7, 0.3, 0.04);
          crack(t + 0.1, 'bandpass', 2300, 6, 0.3, 0.05);
          [784, 988, 1175].forEach((f, i) => tone(t + 0.2 + i * 0.07, 'triangle', f, f, 0.14, 0.18));
          break;
        case 'levelup':
          [523, 659, 784, 1046, 1318].forEach((f, i) => tone(t + i * 0.09, 'triangle', f, f, 0.2, 0.3));
          tone(t + 0.45, 'sine', 1568, 1568, 0.18, 0.6);
          break;
        case 'mission':
          [660, 990].forEach((f, i) => tone(t + i * 0.12, 'triangle', f, f, 0.18, 0.22));
          tone(t + 0.26, 'triangle', 1320, 1320, 0.2, 0.4);
          break;
        // Kart races: the countdown beeps, the GO, the finish
        case 'countdown':
          tone(t, 'square', 440, 440, 0.18, 0.18);
          break;
        case 'go':
          tone(t, 'square', 880, 880, 0.22, 0.42);
          break;
        // The retro museum's and skill alley's chips (Phase 10): plain square waves, short, as an old cabinet's
        case 'chipBlip':
          tone(t, 'square', 990, 990, 0.05, 0.16);
          break;
        case 'chipHit':
          tone(t, 'square', 330, 160, 0.08, 0.2);
          break;
        case 'chipScore':
          [660, 990].forEach((f, i) => tone(t + i * 0.06, 'square', f, f, 0.07, 0.17));
          break;
        case 'chipLose':
          tone(t, 'square', 440, 70, 0.42, 0.2);
          break;
        case 'chipPower':
          [523, 659, 784, 1046].forEach((f, i) => tone(t + i * 0.05, 'square', f, f, 0.06, 0.16));
          break;
        case 'finish':
          [784, 1046, 1318, 1568, 2093].forEach((f, i) => tone(t + i * 0.08, 'triangle', f, f, 0.18, 0.28));
          crack(t, 'bandpass', 1200, 0.6, 0.3, 0.3, true);
          break;
        // The kart park: a boost's whoosh, a cartoon boing when you're spun, a ding when you land one
        case 'kartBoost':
          tone(t, 'sawtooth', 180, 720, 0.16, 0.3);
          crack(t, 'bandpass', 1400, 1, 0.3, 0.28);
          crack(t + 0.05, 'highpass', 3500, 0.7, 0.12, 0.2);
          break;
        case 'kartHit':
          tone(t, 'square', 330, 70, 0.22, 0.3);
          tone(t + 0.02, 'sine', 620, 540, 0.14, 0.2);
          crack(t, 'lowpass', 900, 0.8, 0.35, 0.16);
          break;
        case 'kartHitLanded':
          tick(t, 2600, 0.08);
          tone(t + 0.02, 'triangle', 880, 1320, 0.2, 0.14);
          tone(t + 0.1, 'triangle', 1760, 1760, 0.12, 0.12);
          break;
        // The shield's glassy chime, the roulette stopping on an item, a throw's whoosh
        case 'kartShield':
          tone(t, 'sine', 1200, 1180, 0.14, 0.3);
          tone(t + 0.03, 'sine', 1800, 1760, 0.1, 0.26);
          crack(t, 'highpass', 4200, 0.7, 0.12, 0.08);
          break;
        case 'kartItem':
          tick(t, 1800, 0.1);
          tone(t + 0.03, 'triangle', 1046, 1046, 0.14, 0.1);
          tone(t + 0.1, 'triangle', 1568, 1568, 0.16, 0.16);
          break;
        case 'kartUse':
          tone(t, 'sine', 420, 140, 0.18, 0.16);
          crack(t, 'bandpass', 1600, 0.9, 0.28, 0.14);
          break;
        // Drifting: the tyres' squeal, and a rising tick for each stage of the boost
        case 'kartDrift':
          tone(t, 'sawtooth', 1500, 1150, 0.06, 0.3);
          crack(t, 'bandpass', 3200, 3, 0.2, 0.24);
          break;
        case 'kartSpark':
          tone(t, 'square', 1200, 2100, 0.1, 0.07);
          tick(t + 0.05, 2600, 0.06);
          break;
        // The hump: up, and the landing's thud
        case 'kartJump':
          tone(t, 'sine', 300, 760, 0.16, 0.16);
          crack(t, 'highpass', 2500, 0.7, 0.1, 0.1);
          break;
        case 'kartLand':
          tone(t, 'sine', 130, 48, 0.45, 0.16);
          crack(t, 'lowpass', 500, 0.8, 0.3, 0.1);
          break;
        // Onto the dirt shortcut: a short gravel skid, stones pinging off the floor pan
        case 'kartShortcut':
          crack(t, 'lowpass', 900, 0.6, 0.35, 0.32);
          crack(t + 0.05, 'bandpass', 2200, 1.2, 0.2, 0.26);
          tone(t, 'sawtooth', 220, 90, 0.08, 0.3);
          [0.03, 0.11, 0.19, 0.26].forEach((dt, i) => tick(t + dt, 2700 + ((i * 731) % 900), 0.045));
          break;
        // Across the line faster than your ghost: a soft three-note chime
        case 'kartGhost':
          tone(t, 'sine', 1318, 1318, 0.14, 0.4);
          tone(t + 0.12, 'sine', 1760, 1760, 0.12, 0.5);
          tone(t + 0.24, 'sine', 2093, 2093, 0.1, 0.65);
          break;
        // The Fight Club: cartoon fisticuffs
        // The golf game: the club's crisp click through the ball with the air's swish behind it; the putter's soft
        // tap; a dull thump on the turf; a hollow knock off a tree; a splash; the cup's rattle and drop
        case 'golfHit':
          crack(t, 'bandpass', 3200, 2.2, 0.5, 0.05);
          tone(t, 'sine', 1900, 1200, 0.16, 0.06);
          crack(t + 0.01, 'bandpass', 1100, 0.8, 0.14, 0.22, true);
          break;
        case 'golfPutt':
          crack(t, 'bandpass', 2400, 2.5, 0.22, 0.035);
          tone(t, 'sine', 900, 700, 0.08, 0.05);
          break;
        case 'golfLand':
          tone(t, 'sine', 120, 70, 0.22, 0.1);
          crack(t, 'lowpass', 600, 0.8, 0.14, 0.07);
          break;
        case 'golfTree':
          tone(t, 'triangle', 520, 380, 0.22, 0.09);
          crack(t, 'bandpass', 1600, 1.5, 0.2, 0.06);
          crack(t + 0.05, 'highpass', 4000, 0.6, 0.06, 0.25);
          break;
        case 'golfSplash':
          crack(t, 'lowpass', 1400, 0.7, 0.45, 0.35);
          crack(t + 0.04, 'bandpass', 3000, 0.8, 0.22, 0.4);
          tone(t, 'sine', 160, 60, 0.18, 0.18);
          break;
        case 'golfDrive':
          // (a full drive: a sharper crack, the shaft's whip, a long swish after)
          crack(t, 'bandpass', 3600, 2.6, 0.62, 0.05);
          tone(t, 'sine', 2300, 1100, 0.2, 0.07);
          crack(t + 0.005, 'highpass', 5200, 0.9, 0.12, 0.04);
          crack(t + 0.02, 'bandpass', 900, 0.7, 0.18, 0.35, true);
          break;
        case 'golfClap':
          // (the gallery by the green: a patter of claps swelling and dying away, a cheer's hum under it)
          for (let i = 0; i < 26; i++) {
            const at = t + Math.pow(Math.random(), 0.7) * 1.5;
            crack(at, 'bandpass', 1500 + Math.random() * 1800, 1.4, 0.05 + Math.random() * 0.06, 0.025);
          }
          tone(t + 0.05, 'sawtooth', 220, 260, 0.025, 1.1);
          break;
        case 'golfCup':
          [0, 0.07, 0.12].forEach((dt, i) => tone(t + dt, 'triangle', 1500 - i * 220, 1300 - i * 220, 0.12, 0.06));
          tone(t + 0.18, 'sine', 300, 140, 0.3, 0.16);
          crack(t + 0.18, 'lowpass', 800, 0.9, 0.2, 0.08);
          break;
        case 'whoosh':
          crack(t, 'bandpass', 1400, 0.7, 0.16, 0.1);
          break;
        case 'punch':
          tone(t, 'sine', 140, 50, 0.6, 0.14);
          crack(t, 'lowpass', 900, 0.9, 0.5, 0.09);
          break;
        case 'kick':
          tone(t, 'sine', 110, 40, 0.7, 0.18);
          crack(t, 'lowpass', 600, 0.9, 0.55, 0.12);
          break;
        case 'fightBlock':
          crack(t, 'bandpass', 2200, 3, 0.35, 0.06);
          tone(t, 'triangle', 520, 420, 0.18, 0.08);
          break;
        case 'parry':
          tone(t, 'square', 880, 1320, 0.16, 0.08);
          crack(t, 'bandpass', 3000, 4, 0.3, 0.05);
          break;
        // Online PvP: a wet slap, the same with your own breath knocked out of you, and a body coming apart
        case 'flesh':
          crack(t, 'lowpass', 1300, 1.4, 0.45, 0.07);
          tone(t, 'sine', 190, 60, 0.35, 0.09);
          crack(t + 0.03, 'bandpass', 700, 2.5, 0.2, 0.12);
          break;
        case 'neck':
          crack(t, 'bandpass', 1900, 3, 0.8, 0.03);
          crack(t + 0.04, 'bandpass', 1100, 2, 0.6, 0.06);
          break;
        // Another player's: a thump and a scuff whatever it's on, so no ground hides anybody, and the ground's own over them
        case 'step':
          if (from?.foot) {
            const e = stepOf(from.foot, raining);
            const theirs = ctx.createGain();
            theirs.gain.value = 3;
            theirs.connect(bus);
            const p = STEP_TAKES[e.take] * (1 + e.detune * 0.035);
            if (!tread(t, e.surface, 0.35 + 0.65 * e.weight, p, e.wet, theirs)) footfall(t, e.surface, 0.35 + 0.65 * e.weight, p, e.wet, theirs);
            thud(t, 0.6 * (0.35 + 0.65 * e.weight), 1, theirs);
          }
          tone(t, 'sine', 100, 50, 0.4, 0.08);
          crack(t, 'lowpass', 900, 0.8, 0.3, 0.05);
          // (the sole's scuff: what tells a side, and in front from behind; the thump's too low for either)
          crack(t + 0.01, 'bandpass', 2600, 0.9, 0.16, 0.045);
          break;
        case 'hurt':
          tone(t, 'sine', 120, 45, 0.7, 0.16);
          crack(t, 'lowpass', 800, 1, 0.5, 0.1);
          tone(t + 0.03, 'sawtooth', 210, 120, 0.09, 0.16);
          break;
        case 'gib':
          tone(t, 'sine', 95, 28, 0.9, 0.35);
          crack(t, 'lowpass', 1600, 1.2, 0.7, 0.14);
          for (let i = 0; i < 6; i++) crack(t + 0.06 + i * 0.05 + Math.random() * 0.03, 'bandpass', 380 + Math.random() * 900, 3, 0.26, 0.09);
          break;
        case 'thud':
        case 'death':
          tone(t, 'sine', 70, 30, 0.8, 0.3);
          crack(t, 'lowpass', 300, 0.7, 0.5, 0.2);
          break;
        // Over a wall or a fence: a palm slapped on the top, the mesh's rattle, a sole's scuff, both feet down
        case 'climbGrab':
          crack(t, 'lowpass', 700, 0.8, 0.26, 0.06);
          tone(t, 'sine', 130, 70, 0.16, 0.08);
          break;
        case 'climbMesh':
          crack(t, 'bandpass', 3400, 4, 0.16, 0.09);
          crack(t + 0.035, 'bandpass', 5200, 5, 0.09, 0.12);
          break;
        case 'climbScuff':
          crack(t, 'bandpass', 950, 0.8, 0.14, 0.07);
          break;
        case 'climbLand':
          tone(t, 'sine', 95, 45, 0.4, 0.16);
          crack(t, 'lowpass', 520, 0.8, 0.3, 0.1);
          break;
        case 'fightKo':
          tone(t, 'sine', 80, 30, 0.9, 0.5, true);
          crack(t, 'lowpass', 400, 0.6, 0.6, 0.3, true);
          [660, 550, 440, 330].forEach((f, i) => tone(t + 0.2 + i * 0.12, 'triangle', f, f * 0.9, 0.12, 0.16));
          break;
        case 'bell':
          tone(t, 'triangle', 1760, 1700, 0.3, 0.6, true);
          tone(t, 'sine', 2640, 2600, 0.18, 0.5);
          tone(t + 0.35, 'triangle', 1760, 1700, 0.26, 0.6, true);
          break;
        case 'count':
          tone(t, 'square', 330, 330, 0.14, 0.1);
          break;
        // Tallow Row (tallowrow.ts): a gas lamp's soft pop and breath, a drip into a barrel, a slow bell a long way off
        case 'lampOn':
          crack(t, 'lowpass', 420, 0.7, 0.42, 0.12, true);
          crack(t + 0.03, 'bandpass', 1500, 0.6, 0.09, 0.5);
          tone(t, 'sine', 180, 95, 0.12, 0.14);
          break;
        case 'drip':
          tone(t, 'sine', 780, 1350, 0.16, 0.05, true);
          tone(t + 0.07, 'sine', 1150, 1500, 0.07, 0.04, true);
          break;
        case 'rowBell':
          tone(t, 'sine', 262, 261, 0.3, 3.2, true);
          tone(t, 'sine', 523, 522, 0.14, 2.2, true);
          tone(t, 'triangle', 629, 628, 0.07, 1.3);
          break;
      }
    },
    /**
     * Your engine, a soft cartoon voice: `revs` 0..1 sets its pitch, a negative value switches it off;
     * `voice` is what you're in (the polish pass, the owner's call: a voice per kind; `VOICE` in mycar.ts,
     * `BIKE_VOICE` in mybike.ts): `car` the saloons' hum, `small` a hatch's thinner one, `race` the
     * supercar's, higher, `v8` the muscle car's and the classic's (two saws a hair apart over a sub, lumping
     * at its firing rate, slow to rev), `twostroke` the scooter's buzz (a fast idle), `bike` a four-stroke's
     * fuller note, `kart` a single cylinder's bark (a high idle), `boat` an outboard's low thrum chopped by the
     * water, `whine` an electric motor (the Glow Pod: two soft tones an octave apart climbing high with the
     * speed). One graph for them all, made the first time it's needed; silent unless sound is on.
     */
    engine(revs: number, voice: Voice = 'car') {
      if (!ctx || !on) return;
      const t = ctx.currentTime;
      if (!engine) {
        if (revs < 0) return;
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
        lp.connect(am).connect(g).connect(sfxBus);
        a.start();
        b.start();
        c.start();
        lfo.start();
        engine = { g, am, depth, lfo, lp, a, b, c, gC, voice: 'car' };
      }
      const e = engine;
      if (revs >= 0 && e.voice !== voice) {
        e.voice = voice;
        const waves: Record<Voice, [OscillatorType, OscillatorType, OscillatorType]> = {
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
        [e.a.type, e.b.type, e.c.type] = waves[voice];
      }
      const on2 = revs >= 0;
      const r = Math.max(0, Math.min(1, revs));
      const v = e.voice;
      // Each voice: the two main pitches, the third's pitch and share, the filter, the level, the lump's rate and depth, how fast it revs
      let fa: number, fb: number, fc: number, gc: number, lp: number, gain: number, rate = 0, lump = 0, rise = 0.08;
      switch (v) {
        case 'small':
          [fa, fb, fc, gc, lp, gain] = [70 + r * 190, 35 + r * 95, 140 + r * 380, 0.15, 600 + r * 1900, 0.038 + r * 0.05];
          break;
        case 'race':
          [fa, fb, fc, gc, lp, gain] = [60 + r * 230, 30 + r * 115, 61 + r * 233, 0.5, 700 + r * 2600, 0.045 + r * 0.06];
          break;
        case 'v8':
          [fa, fb, fc, gc, lp, gain, rate, lump, rise] = [30 + r * 72, 30.7 + r * 73.5, 15 + r * 36, 0.9, 260 + r * 820, 0.06 + r * 0.06, 7 + r * 32, 0.3, 0.18];
          break;
        case 'twostroke':
          [fa, fb, fc, gc, lp, gain, rise] = [95 + r * 240, 190 + r * 480, 48 + r * 120, 0.2, 1200 + r * 2500, 0.03 + r * 0.04, 0.05];
          break;
        case 'bike':
          [fa, fb, fc, gc, lp, gain] = [55 + r * 175, 110 + r * 350, 27.5 + r * 87.5, 0.5, 500 + r * 2200, 0.042 + r * 0.05];
          break;
        case 'kart':
          [fa, fb, fc, gc, lp, gain, rate, lump, rise] = [80 + r * 210, 81 + r * 212, 40 + r * 105, 0.3, 900 + r * 2200, 0.042 + r * 0.05, 14 + r * 36, 0.22, 0.06];
          break;
        case 'boat':
          [fa, fb, fc, gc, lp, gain, rate, lump, rise] = [36 + r * 92, 18 + r * 46, 36.5 + r * 93, 0.6, 300 + r * 900, 0.05 + r * 0.05, 1.4 + r * 1.8, 0.35, 0.14];
          break;
        case 'whine':
          [fa, fb, fc, gc, lp, gain] = [180 + r * 760, 360 + r * 1520, 90 + r * 380, 0, 1800 + r * 2400, 0.022 + r * 0.03];
          break;
        default:
          [fa, fb, fc, gc, lp, gain] = [42 + r * 120, 21 + r * 60, 21 + r * 60, 0.3, 380 + r * 1300, 0.05 + r * 0.06];
      }
      e.a.frequency.setTargetAtTime(fa, t, rise);
      e.b.frequency.setTargetAtTime(fb, t, rise);
      e.c.frequency.setTargetAtTime(fc, t, rise);
      e.gC.gain.setTargetAtTime(gc, t, 0.1);
      e.lp.frequency.setTargetAtTime(lp, t, rise + 0.02);
      e.lfo.frequency.setTargetAtTime(Math.max(0.1, rate), t, rise);
      e.depth.gain.setTargetAtTime(lump, t, 0.1);
      e.am.gain.setTargetAtTime(1 - lump, t, 0.1);
      e.g.gain.setTargetAtTime(on2 ? gain : 0, t, on2 ? 0.15 : 0.25);
    },
    /** His feet this frame, on foot (walk.ts): whatever steps they make */
    feet(inp: Omit<StepInput, 'rain'>) {
      if (!ctx || !on) return;
      const t = ctx.currentTime;
      if (t - feetAt.t > 0.5 || Math.hypot(inp.x - feetAt.x, inp.z - feetAt.z) > 2) steps.reset();
      feetAt = { x: inp.x, z: inp.z, t };
      for (const e of steps.update({ ...inp, rain: raining })) playStep(e);
    },
    /**
     * Your car's tyres sliding: `level` 0..1 how hard (0 or a negative value is silent). A hiss of
     * filtered noise under a thin squeal that climbs a little with the slide. Made the first time it's
     * needed; silent unless sound is on.
     */
    tyres(level: number) {
      if (!ctx || !on) return;
      const t = ctx.currentTime;
      if (!tyres) {
        if (level <= 0) return;
        const g = ctx.createGain();
        g.gain.value = 0;
        const src = noise(4, false);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1900;
        bp.Q.value = 2.2;
        src.connect(bp).connect(g);
        src.start();
        const sq = ctx.createOscillator();
        sq.type = 'sawtooth';
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 2400;
        const gSq = ctx.createGain();
        gSq.gain.value = 0;
        sq.connect(lp).connect(gSq).connect(g);
        sq.start();
        g.connect(sfxBus);
        tyres = { g, bp, sq, gSq };
      }
      const l = Math.max(0, Math.min(1, level));
      const skid = bank.loop('skid', sfxBus);
      if (skid) {
        skid.gain.setTargetAtTime(l > 0 ? SKID * (0.4 + l * 0.6) : 0, t, l > 0 ? 0.05 : 0.12);
        skid.rate.setTargetAtTime(0.85 + l * 0.3, t, 0.06);
        tyres.g.gain.setTargetAtTime(0, t, 0.05);
        return;
      }
      tyres.sq.frequency.setTargetAtTime(560 + l * 260, t, 0.06);
      tyres.bp.frequency.setTargetAtTime(1600 + l * 900, t, 0.06);
      tyres.gSq.gain.setTargetAtTime(l * 0.05, t, 0.05);
      tyres.g.gain.setTargetAtTime(l > 0 ? 0.08 + l * 0.14 : 0, t, l > 0 ? 0.05 : 0.12);
    },
    /**
     * Your aircraft's engine: `kind` picks the voice (a prop's buzz, a jet's whine and roar, a
     * rotor's thump), `revs` 0..1 how hard it's working, a negative value switches it off. Made
     * the first time it's needed; silent unless sound is on.
     */
    aero(kind: 'prop' | 'jet' | 'heli', revs: number) {
      if (!ctx || !on) return;
      const t = ctx.currentTime;
      if (!aero) {
        if (revs < 0) return;
        const out = ctx.createGain();
        out.gain.value = 0;
        // The throb: a gain swung by a slow oscillator
        const am = ctx.createGain();
        am.gain.value = 0.7;
        const lfo = ctx.createOscillator();
        const depth = ctx.createGain();
        depth.gain.value = 0.3;
        lfo.connect(depth).connect(am.gain);
        am.connect(out).connect(sfxBus);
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
        aero = { out, buzz, lp, gBuzz, bp, gHiss, whine, gWhine, lfo, depth, am };
      }
      const a = aero;
      const r = Math.max(0, Math.min(1, revs));
      const set = (p: AudioParam, v: number, k = 0.12) => p.setTargetAtTime(v, t, k);
      if (kind === 'prop') {
        set(a.buzz.frequency, 52 + r * 120);
        set(a.lp.frequency, 420 + r * 1500);
        set(a.gBuzz.gain, 0.5 + r * 0.4);
        set(a.bp.frequency, 900 + r * 700);
        set(a.gHiss.gain, 0.08 + r * 0.12);
        set(a.gWhine.gain, 0);
        set(a.lfo.frequency, 12 + r * 34);
        set(a.depth.gain, 0.32);
      } else if (kind === 'jet') {
        set(a.buzz.frequency, 34 + r * 36);
        set(a.lp.frequency, 220 + r * 300);
        set(a.gBuzz.gain, 0.3);
        set(a.bp.frequency, 500 + r * 2600);
        set(a.gHiss.gain, 0.35 + r * 0.55);
        set(a.whine.frequency, 900 + r * 1900);
        set(a.gWhine.gain, 0.04 + r * 0.05);
        set(a.lfo.frequency, 0.6);
        set(a.depth.gain, 0.04);
      } else {
        set(a.buzz.frequency, 38 + r * 22);
        set(a.lp.frequency, 260 + r * 220);
        set(a.gBuzz.gain, 0.45);
        set(a.bp.frequency, 260 + r * 260);
        set(a.gHiss.gain, 0.4 + r * 0.4);
        set(a.gWhine.gain, 0.015 * r);
        set(a.whine.frequency, 1300 + r * 500);
        set(a.lfo.frequency, 3 + r * 13);
        set(a.depth.gain, 0.62);
      }
      set(a.out.gain, revs >= 0 ? 0.04 + r * 0.07 : 0, revs >= 0 ? 0.2 : 0.3);
    },
    /** Called every frame with the scene's state and the district's layers where you are (ambience.ts) */
    update(rain: number, night: number, a0: Ambience, rumble = 0, quake = 0) {
      raining = rain;
      if (!ctx || !on) return;
      const t = ctx.currentTime;
      // Indoors (the mall's hall) the outdoor layers come through the walls damped, the rain too
      // (and in Degen's house, home.ts, more so: a small room with its door shut)
      const outdoors = 1 - Math.max(a0.indoor * 0.7, a0.home * 0.85);
      const a: Ambience = { ...a0 };
      for (const key of Object.keys(a) as (keyof Ambience)[]) if (key !== 'indoor' && key !== 'home') a[key] = a0[key] * outdoors;
      rain *= outdoors;
      rumble *= outdoors;
      // The Trenches: the el as the train goes over, the boombox, sirens and dogs now and then
      elGain.gain.setTargetAtTime(rumble * 0.5, t, 0.3);
      screechGain.gain.setTargetAtTime(rumble * rumble * 0.035, t, 0.3);
      quakeGain.gain.setTargetAtTime(quake * 0.75, t, 0.5);
      boomGain.gain.setTargetAtTime(a.boombox * 0.32, t, 0.4);
      clubGain.gain.setTargetAtTime(a.club * 0.55, t, 0.4);
      hoodGain.gain.setTargetAtTime(a.hood, t, 1);
      if (a.hood > 0.15 && t > nextSiren) {
        siren(t);
        nextSiren = t + 40 + Math.random() * 60;
      }
      if (a.hood > 0.15 && t > nextDog) {
        dog(t);
        nextDog = t + 14 + Math.random() * 30;
      }
      // Westlake Park: birds by day (fewer in the rain), an owl now and then at night
      // (and Crestmont's and Sunridge's: their gardens' birds and their owl as the park's)
      const birds = Math.max(a.park, a.crest, a.suburb * 0.7);
      parkGain.gain.setTargetAtTime(birds, t, 1);
      if (birds > 0.15 && night < 0.5 && t > nextBird) {
        bird(t);
        nextBird = t + (1.2 + Math.random() * 4) * (1 + rain * 3);
      }
      if (birds > 0.15 && night > 0.6 && t > nextOwl) {
        owl(t);
        nextOwl = t + 12 + Math.random() * 20;
      }
      // Crestmont and Sunridge: the lawns' sprinklers by day (off in the rain), the crickets at night
      const lawns = Math.max(a.crest, a.suburb);
      sprinklerGain.gain.setTargetAtTime(lawns * (1 - night) * (1 - rain) * 0.025, t, 1.5);
      bed('crickets', cricketGain, lawns * night * (1 - rain), BEDS.crickets, 1.5);
      if (!beds.has('crickets') && lawns > 0.15 && night > 0.5 && rain < 0.5 && t > nextCricket) {
        cricket(t);
        nextCricket = t + 0.15 + Math.random() * 0.5;
      }
      // ...and in Sunridge a lawnmower now and then by day
      mowerGain.gain.setTargetAtTime(a.suburb * (1 - night) * (1 - rain), t, 1.5);
      if (a.suburb > 0.15 && night < 0.5 && rain < 0.5 && t > nextMower) {
        mower(t);
        nextMower = t + 70 + Math.random() * 90;
      }
      // The Neon Mile: its crowd's babble, slot machines' chimes by the casino doors, the fountain show's music while a
      // show is on (stripmarks.ts: the same show for everyone)
      stripGain.gain.setTargetAtTime(a.strip * 0.09, t, 1);
      casinoGain.gain.setTargetAtTime(a.casino, t, 0.4);
      if (a.casino > 0.15 && t > nextChime) {
        chime(t);
        nextChime = t + 0.5 + Math.random() * 1.6;
      }
      const showOn = showAt(Date.now() / 1000) >= 0;
      showGain.gain.setTargetAtTime(showOn ? a.show : 0, t, 0.8);
      if (showOn && a.show > 0.05 && t > nextNote) {
        showNote(t, noteK++);
        nextNote = t + 0.5;
      }
      // Endswood: pigeons by day, a moped now and then, the two-tone siren far off, the ice-cream van on a dry day; the
      // studio's beat by its door; the bell on the hour by the visitor's clock (as the Pier House's clock keeps it)
      endsGain.gain.setTargetAtTime(a.ends, t, 1);
      studioGain.gain.setTargetAtTime(a.studio * 0.4, t, 0.4);
      bellGain.gain.setTargetAtTime(a.bell, t, 0.5);
      if (a.ends > 0.15 && night < 0.5 && t > nextPigeon) {
        pigeon(t);
        nextPigeon = t + (4 + Math.random() * 9) * (1 + rain * 2);
      }
      if (a.ends > 0.15 && t > nextMoped) {
        mopedBy(t);
        nextMoped = t + 30 + Math.random() * 50;
      }
      if (a.ends > 0.15 && t > nextTwoTone) {
        twoTone(t);
        nextTwoTone = t + 60 + Math.random() * 80;
      }
      if (a.ends > 0.15 && night < 0.3 && rain < 0.2 && t > nextVan) {
        van(t);
        nextVan = t + 150 + Math.random() * 150;
      }
      const now = new Date();
      if (now.getMinutes() === 0 && now.getHours() !== tolled) {
        tolled = now.getHours();
        if (a.bell > 0.05) toll(t, now.getHours() % 12 || 12);
        // (City Hall's from its tower, a fourth under St Aldwyn's, its strikes slower: a second after it)
        if (a.hallBell > 0.05) toll(t + 1, now.getHours() % 12 || 12, hallBellGain, 147, 3.2);
        // (Larkhill University's clock: a lighter chime, quicker, half a second after)
        if (a.clock > 0.05) toll(t + 0.5, now.getHours() % 12 || 12, clockGain, 294, 1.9);
      }
      // Sunridge's school bell on weekdays (sunbell.ts: school, break, lunch, home time), heard across the estate
      const minute = now.getHours() * 60 + now.getMinutes();
      if (minute !== rung && bellDue(now.getDay(), now.getHours(), now.getMinutes())) {
        rung = minute;
        if (a.suburb > 0.05) schoolBell(t, a.suburb);
      }
      hallBellGain.gain.setTargetAtTime(a.hallBell, t, 0.5);
      clockGain.gain.setTargetAtTime(a.clock * 0.6, t, 0.5);
      // The civic square: footsteps and a murmur by day (a crowd's voices, softer than the Strip's), the flags fluttering
      // in the wind (high, quick), more of it in the rain's gusts
      if (a.civic > 0.01 || civicMurmur) {
        civicMurmur ??= layer('bandpass', 560, 1, 0.45, 0.28);
        civicFlags ??= layer('highpass', 1500, 0.7, 0.85, 7.5);
        civicMurmur.gain.setTargetAtTime(a.civic * (1 - night * 0.8) * 0.045, t, 1.2);
        civicFlags.gain.setTargetAtTime(a.civic * (0.012 + 0.02 * rain), t, 1);
      }
      // Westlake Park's band while it plays (parkcrowd.ts `BAND_NOW`, kept by the park's chunk), carrying across the
      // lawn; the café's murmur and its cups by day
      if ((a.band > 0.01 && BAND_NOW.on) || bandGain) {
        if (!bandGain) {
          bandGain = ctx!.createGain();
          bandGain.gain.value = 0;
          bandGain.connect(master);
        }
        bandGain.gain.setTargetAtTime(BAND_NOW.on ? a.band * 0.6 : 0, t, 1);
        if (BAND_NOW.on && a.band > 0.05 && t > nextBand) {
          bandBeat(t, bandK++);
          nextBand = t + 60 / BAND_BPM;
        }
      }
      if (a.cafe > 0.01 || cafeMurmur) {
        cafeMurmur ??= layer('bandpass', 640, 1, 0.5, 0.35);
        cafeMurmur.gain.setTargetAtTime(a.cafe * (1 - night) * 0.05, t, 1.2);
        if (a.cafe > 0.2 && night < 0.5 && t > nextCup) {
          cup(t);
          nextCup = t + 2 + Math.random() * 5;
        }
      }
      bed('rain', rainGain, rain * 0.5, BEDS.rain, 0.5);
      // The neon buzz is the town's; the beat carries a little everywhere in town, more near the Emporium
      buzzGain.gain.setTargetAtTime(night * 0.012 * a.city, t, 0.5);
      // (Crestmont's and Sunridge's hum is their own: none of the arcade's beat out there)
      beatGain.gain.setTargetAtTime(0.06 * a.city * (1 - lawns) + a.beat * 0.5, t, 0.3);
      // (streets away: the town's traffic, thinner at night, with only a little of the hum left under it)
      humGain.gain.setTargetAtTime(0.15 + (beds.has('traffic') ? 0.08 : 0.35) * a.city, t, 1);
      bed('traffic', cityGain, a.city * (1 - night * 0.45), BEDS.traffic, 1);
      bed('water', waterGain, a.water * 0.22, BEDS.water, 1);
      // (and the Gondolier's jets while the show's on)
      bed('fountain', fountainGain, Math.max(a.fountain, showAt(Date.now() / 1000) >= 0 ? a.show * 0.8 : 0) * 0.07, BEDS.fountain, 0.6);
      bed('road', roadGain, a.road * 0.09, BEDS.road, 1);
      // (the wind stronger along the wall's face, docs/wall-plan.md Phase 6)
      windGain.gain.setTargetAtTime(Math.max(a.open, a.wall * 0.9) * 0.16 * (1 + rain * 0.5) * (1 + a.wall * 0.6), t, 1.5);
      // By the wall: a low hum off its concrete, made the first time it's heard
      if (a.wall > 0.02 || wallHum) {
        wallHum ??= layer('lowpass', 70, 1.2, 0.25, 0.04, true);
        wallHum.gain.setTargetAtTime(a.wall * 0.12, t, 2);
      }

      // The polish pass's layers, each graph made the first time it's heard
      // The waterfront and the Docks: gulls by day (fewer in the rain); the foghorn now and then along the river, oftener at night; the ship's horn in the basin
      const shore = Math.max(a.waterfront, a.docks);
      if (shore > 0.02 || shoreGain) {
        if (!shoreGain) {
          shoreGain = ctx.createGain();
          shoreGain.gain.value = 0;
          shoreGain.connect(master);
          nextGull = t + 1 + Math.random() * 3;
          nextFog = t + 20 + Math.random() * 40;
          nextShip = t + 15 + Math.random() * 30;
        }
        shoreGain.gain.setTargetAtTime(shore, t, 1);
        if (shore > 0.15 && night < 0.6 && t > nextGull) {
          gull(t);
          nextGull = t + (2 + Math.random() * 6) * (1 + rain * 2);
        }
        if (a.waterfront > 0.15 && t > nextFog) {
          foghorn(t);
          nextFog = t + (50 + Math.random() * 70) * (night > 0.5 || rain > 0.5 ? 0.6 : 1);
        }
        if (a.docks > 0.15 && t > nextShip) {
          shipHorn(t);
          nextShip = t + 45 + Math.random() * 75;
        }
      }
      // The Docks' crane: a hoist's whine, a slow saw through a low-pass, its pitch wavering as it winds
      if (a.docks > 0.02 || crane) {
        if (!crane) {
          const o = ctx.createOscillator();
          o.type = 'sawtooth';
          o.frequency.value = 95;
          const lfo = ctx.createOscillator();
          lfo.frequency.value = 0.11;
          const depth = ctx.createGain();
          depth.gain.value = 22;
          lfo.connect(depth).connect(o.frequency);
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.value = 700;
          lp.Q.value = 3;
          const g = ctx.createGain();
          g.gain.value = 0;
          o.connect(lp).connect(g).connect(master);
          o.start();
          lfo.start();
          crane = { g, o, lfo };
        }
        crane.g.gain.setTargetAtTime(a.docks * 0.012, t, 1.5);
      }
      // The airport: a jet's roar, a swell of noise (the ambience's level rises and fades with each take-off and landing)
      if (a.jets > 0.01 || jetGain) {
        jetGain ??= layer('bandpass', 700, 0.45, 0.12, 0.35);
        jetGain.gain.setTargetAtTime(a.jets * 0.2, t, 0.6);
      }
      // Inside the mall: a low hum (the air handling) and a murmur of people under the vault
      if (a0.indoor > 0.01 || a0.home > 0.01 || indoorGain) {
        indoorGain ??= layer('lowpass', 210, 0.9, 0.12, 0.08, true);
        murmurGain ??= layer('bandpass', 620, 1.4, 0.5, 1.7);
        // (the same low hum, quieter, for Degen's room: the fridge; no murmur there)
        indoorGain.gain.setTargetAtTime(a0.indoor * 0.14 + a0.home * 0.05, t, 1);
        murmurGain!.gain.setTargetAtTime(a0.indoor * 0.045, t, 1);
      }
      // The Night Market after dusk: its diners' murmur over the water
      if (a.market * night > 0.01 || marketGain) {
        marketGain ??= layer('bandpass', 540, 1.2, 0.5, 2.1);
        marketGain.gain.setTargetAtTime(a.market * night * 0.04, t, 1.5);
      }
      // The kart park: engines idling in the pits (two saws a hair apart, low), a tannoy's murmur now and then (a race's own karts are kart.ts's)
      if (a.karts > 0.02 || kartIdle) {
        if (!kartIdle) {
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.value = 520;
          lp.Q.value = 1.2;
          const g = ctx.createGain();
          g.gain.value = 0;
          lp.connect(g).connect(master);
          const lfo = ctx.createOscillator();
          lfo.frequency.value = 0.37;
          const depth = ctx.createGain();
          depth.gain.value = 6;
          lfo.connect(depth);
          for (const f of [108, 113.5]) {
            const o = ctx.createOscillator();
            o.type = 'sawtooth';
            o.frequency.value = f;
            depth.connect(o.frequency);
            o.connect(lp);
            o.start();
          }
          lfo.start();
          const tannoy = layer('bandpass', 1500, 3, 0.9, 0.9);
          kartIdle = { g, tannoy };
        }
        kartIdle.g.gain.setTargetAtTime(a.karts * 0.016, t, 1.5);
        kartIdle.tannoy.gain.setTargetAtTime(a.karts * 0.012, t, 1.5);
      }
      // Northgate Air Base: far engines across the field (two low saws a little apart, through a low-pass, swelling slowly)
      if (a.airbase > 0.02 || baseEngines) {
        if (!baseEngines) {
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.value = 240;
          lp.Q.value = 0.8;
          const g = ctx.createGain();
          g.gain.value = 0;
          const swell = ctx.createGain();
          swell.gain.value = 0.7;
          const lfo = ctx.createOscillator();
          lfo.frequency.value = 0.07;
          const depth = ctx.createGain();
          depth.gain.value = 0.3;
          lfo.connect(depth).connect(swell.gain);
          lp.connect(swell).connect(g).connect(master);
          for (const f of [61, 63.7]) {
            const o = ctx.createOscillator();
            o.type = 'sawtooth';
            o.frequency.value = f;
            o.connect(lp);
            o.start();
          }
          lfo.start();
          baseEngines = g;
        }
        baseEngines.gain.setTargetAtTime(a.airbase * 0.009, t, 2);
      }
      // Southfield Yards: a compressor chugging behind the sheds (brown noise through a low-pass, chopped by a fast LFO), a truck reversing now and then
      if (a.yards > 0.02 || yardGain) {
        if (!yardGain) {
          yardGain = ctx.createGain();
          yardGain.gain.value = 0;
          yardGain.connect(master);
          compressor = layer('lowpass', 240, 1.1, 0.7, 6.5, true);
          nextBeep = t + 8 + Math.random() * 20;
        }
        yardGain.gain.setTargetAtTime(a.yards, t, 1);
        bed('generator', compressor!, a.yards * 0.09, BEDS.generator, 1.5);
        if (a.yards > 0.15 && t > nextBeep) {
          reverseBeep(t);
          nextBeep = t + 30 + Math.random() * 50;
        }
      }
      // Ironside Works: the power station's low hum, a clank somewhere now and then, and the whistle as the shifts change (ironlife.ts)
      if (a.industry > 0.02 || worksGain) {
        if (!worksGain) {
          worksGain = ctx.createGain();
          worksGain.gain.value = 0;
          worksGain.connect(master);
          worksHum = layer('lowpass', 95, 2, 0.2, 0.05, true);
          nextClank = t + 4 + Math.random() * 8;
        }
        worksGain.gain.setTargetAtTime(a.industry, t, 1);
        worksHum!.gain.setTargetAtTime(a.industry * 0.13, t, 2);
        if (a.industry > 0.15 && t > nextClank) {
          clank(t);
          nextClank = t + 7 + Math.random() * 16;
        }
        // (on the change itself only: come upon part way through a shift, it waits for the next)
        const shift = Math.floor(Date.now() / 1000 / SHIFT_EVERY);
        if (lastShift >= 0 && shift !== lastShift && a.industry > 0.05) shiftWhistle(t);
        lastShift = shift;
      }
    },
    /**
     * A tune over the city (a cut scene's: scenesound.ts), its own sounds dropped under it. `skip`: where in it to
     * start (below 0: that long from now); `rise`: how long it takes to come up (s); `quiet`: this loud against a
     * scene's, along with the city's sounds instead of over them (Tallow Row's: rowmusic.ts). Null with the sound off
     */
    music(p: { rate: number; l: Float32Array; r: Float32Array }, skip: number, rise: number, quiet?: number) {
      if (!ctx || !on) return null;
      const buf = ctx.createBuffer(2, p.l.length, p.rate);
      buf.getChannelData(0).set(p.l);
      buf.getChannelData(1).set(p.r);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const g = ctx.createGain();
      const t = ctx.currentTime;
      const from = t + Math.max(0, -skip);
      g.gain.setValueAtTime(0.0001, from);
      g.gain.linearRampToValueAtTime(MUSIC * (quiet ?? 1), from + rise);
      src.connect(g).connect(out);
      src.start(from, Math.max(0, skip));
      const under = (k: number, over: number) => quiet === undefined && master.gain.setTargetAtTime(k, ctx!.currentTime, over);
      under(UNDER, 0.15);
      src.onended = () => {
        g.disconnect();
        under(1, 0.3);
      };
      const c = ctx;
      return {
        /** Where in it it's got to (s) */
        at: () => c.currentTime - t + skip,
        /** The city back up, and it left to ring out */
        ring: () => under(1, 0.5),
        stop(fade: number) {
          under(1, fade);
          g.gain.cancelScheduledValues(c.currentTime);
          g.gain.setTargetAtTime(0, c.currentTime, fade / 4);
          src.stop(c.currentTime + fade * 1.5);
        },
      };
    },
    suspend() {
      if (ctx && on) ctx.suspend();
    },
    resume() {
      if (ctx && on) ctx.resume();
    },
  };
}
