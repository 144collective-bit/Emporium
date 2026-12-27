/*
 * The films (docs/film-plan.md, docs/guide/film.md; DOM-free, tested in
 * tests/film.test.ts): a film is a run of shots, each a camera path through
 * keys (where it stands and what it looks at, seconds into the shot), with
 * its title cards, its fades to and from black, a hand-held shake and the
 * city's clock run slower or faster (slow motion). These are the rules only;
 * director.ts plays them over the 3D city (`?film=<id>`), and
 * scripts/film.mjs records one frame at a time to an MP4.
 *
 * Everything here is worked out from the film's own time, never the clock on
 * the wall, so the same second of a film is the same picture every time
 * (the recording seeks frame by frame however slow the renderer is).
 *
 * A shot can follow something that moves (Phase 2, the tracking shots): its
 * keys are then in that thing's own frame (ahead, up, to its right), riding
 * with it, or the camera stands in the world and only aims at it. What runs
 * on the city's clock (an aircraft, the monorail, a Sky Wheel capsule) is
 * found here from the clock, so it's the same every time; a car of the
 * traffic or a boat is found by the director as the shot starts (the one
 * nearest a spot) and followed from there.
 *
 * A film has things of its own too (Phase 3c, `Film.props`): a car or a drone
 * driven or flown along a path of keys in the film's time, so a chase is the
 * same every take; a shot can follow one as it follows anything else.
 *
 * And Degen, its actor (Phase 4): a prop of his own kind, walked, run or
 * sprinted along his path (the motion capture's, drawn by actor.ts) with an
 * act on a key (a wave, a cheer, a salute, a dance), or riding his bike, his
 * kart or the hire boat along it. He's on screen through the shots his keys
 * are in (`actorSpan()`), so a film cuts from him on foot to him riding
 * without two of him; dressed in the film's own look (`Film.look`).
 *
 * And Degen with a car (Phase 4b): a key of his that gets him into one of the
 * film's cars by its door (`ride: 'in'`, walk mode's getting-in moment), has
 * him at its wheel from that moment (`'wheel'`), or gets him out (`'out'`);
 * seated, he's where the car is (`rideAt()`, `propAt()`), its door swung open
 * and shut on the film's time (`doorAt()`). Or flying one of the aircraft
 * (`'plane'`), pitched into its climbs and banked into its turns.
 *
 * And a fight (Phase 5, `Film.fight`, filmfight.ts): Degen and one of the gym's
 * three in the Fight Club's ring, a bout fought by the Fight Club's own rules
 * from a seed, so it's the same fight every time; the film's time slows by
 * itself round the big hits (`cityPace()`: the city slows with it), and a shot
 * can follow a fighter or both (`Subject` `fight`).
 */
import { FLIGHTS, poseAt } from './airfield';
import { groundUnder } from './freecam';
import { CAR_PAINTS, PLAYER_AIRCRAFT, PLAYER_BIKES, PLAYER_CARS, PLAYER_KARTS, type BikeId, type CarId, type KartId, type PaintId, type PlaneId, type PlayerCar } from './vehicleids';
import { MOMENT, carMark, type Mark } from './moments';
import { BENCHES } from './pedestrians';
import { CARS } from './carspec';
import { inWorld } from './carinside';
import { FIGURE_SCALE } from './skeleton';
import { inWater, WATER_Y } from './river';
import { EMOTES } from '../net/chat';
import { cleanLook, DEFAULT_LOOK, type CharacterId, type Look } from '../net/profile-data';
import { CHARACTER_LOOKS } from '../net/swatches';
import { FLOOR as MONO_FLOOR, MONO, monoAt } from './monorail';
import { WHEEL, capsuleAt } from './wheel';
import { BOT_LEVELS } from './catalog';
import { FIGHT_STYLES, filmSeconds, underShed, fightPose, fightRun, fightSeconds, RING_WHO, type FilmFight, type RingWho } from './filmfight';
import { RANGE_GUNS, RANGE_OVER, RANGE_WHO, rangeFilmSeconds, rangePose, rangeRun, rangeSeconds, type FilmRange, type RangeWho } from './filmrange';
export type { FilmFight } from './filmfight';
export type { FilmRange } from './filmrange';
import { RACE_COURSES, RACE_MOST, RACE_WHO, raceRun, racePose, raceSeconds, raceUnslowed, type FilmRace, type RaceWho } from './filmrace';
export type { FilmRace } from './filmrace';
import type { Lot9Stage } from './lot9stage';
import type { RowStage } from './rowstage';

export type V3 = [number, number, number];
export type Ease = 'linear' | 'in' | 'out' | 'inOut';
/** The sky for a shot: the city's own presets (sky.ts) */
export type SkyTime = 'dawn' | 'day' | 'sunset' | 'dusk' | 'night';

/** Where the camera is at a moment in its shot */
export interface CamKey {
  /** Seconds into the shot */
  at: number;
  pos: V3;
  target: V3;
  /** The lens (vertical degrees); the shot's, else the film's */
  fov?: number;
  /** A tilt (degrees, a dutch angle): turned clockwise round the look */
  roll?: number;
  /**
   * The camera comes to rest on it and sets off again from rest (else it carries its speed on through). Two keys the
   * same that both stop: it holds still between them
   */
  stop?: boolean;
}

/** Something that moves, for a shot to follow */
export type Subject =
  /** An aircraft of the airport's timetable (airfield.ts `FLIGHTS`, by id) */
  | { kind: 'flight'; id: string }
  /** The Neon Mile's monorail train (monorail.ts) */
  | { kind: 'mono' }
  /** A capsule of the Sky Wheel (wheel.ts, 0 to its count less one) */
  | { kind: 'wheel'; capsule: number }
  /** A car of the traffic: the one nearest the spot when the shot starts (up on the raised highway's deck, or down) */
  | { kind: 'car'; near: [number, number]; deck?: boolean }
  /** A boat of the river's traffic, the one nearest the spot when the shot starts */
  | { kind: 'boat'; near: [number, number] }
  /** One of the film's own things (`Film.props`, by id) */
  | { kind: 'prop'; id: string }
  /** The fight's (Phase 5): Degen, his opponent, or the point between them */
  | { kind: 'fight'; who: RingWho }
  /** The range's (Phase 6): Degen, the drone he's after, or the point between them */
  | { kind: 'range'; who: RangeWho }
  /** The race's (Phase 7): Degen's kart, the one he's racing, or the point between them */
  | { kind: 'race'; who: RaceWho };

/** Where a followed thing is: its middle at its floor, and its heading (three's: facing +x at 0, as the cars' yaw) */
export interface SubjectPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** Its nose up (radians) and its bank (an aircraft's: the right wing up, negative), for a camera that leans with it */
  pitch?: number;
  roll?: number;
}

export interface Follow {
  subject: Subject;
  /**
   * 'ride': the keys' places and targets are in the thing's frame ([ahead, up, to its right]); 'aim': the camera's
   * places are in the world, its targets in the thing's frame
   */
  how: 'ride' | 'aim';
  /** Riding, leaning with it too: its pitch and bank turn the keys' places and the camera with it (an aircraft's Cockpit) */
  lean?: boolean;
}

/** Words or the logo over the picture, for a while in a shot */
export interface Card {
  kind: 'logo' | 'title' | 'line';
  /** Fixed made-up copy (never the token, a price or a real brand) */
  text?: string;
  sub?: string;
  /** Seconds into the shot it shows from and to (it fades in and out inside them) */
  from: number;
  to: number;
  /** Where it sits */
  place?: 'centre' | 'low';
}

export interface Shot {
  id: string;
  name: string;
  /** Seconds */
  dur: number;
  /** At least one; the first at 0 and the last at `dur` (one key: a still camera) */
  keys: CamKey[];
  /** The whole shot's pace along its path (default: linear, moving all through, as a trailer's cuts do) */
  ease?: Ease;
  /** Hand-held shake, in metres */
  shake?: number;
  /** The city's clock against the film's (1 real time, 0.3 slow motion) */
  speed?: number;
  cards?: Card[];
  /** Seconds up from black at its start, and down to black at its end */
  fadeIn?: number;
  fadeOut?: number;
  /** Something that moves, followed */
  follow?: Follow;
  /** The wall clock (seconds) at its cut, so what runs on it is where the shot wants it (the film's clock needed) */
  clock?: number;
  /** The race's clock (its seconds from the grid) at its cut, so a film can cut from the start to a pass to the flag */
  race?: number;
  /** Its own sky (else the film's night or day), and rain (else the film's), cut to at its start */
  time?: SkyTime;
  rain?: boolean;
}

/** The film's own things (Phase 3c): a car of a model and paint, or a drone; Degen (Phase 4) on foot, on his bike, in his kart or at the hire boat's wheel */
export type PropKind = 'car' | 'drone' | 'degen' | 'bike' | 'kart' | 'boat' | 'plane';
export const PROP_KINDS: readonly PropKind[] = ['car', 'drone', 'degen', 'bike', 'kart', 'boat', 'plane'];
/** The kinds that are Degen (one of him on screen at a time; flying, Phase 4b, he's in the aircraft) */
export const ACTOR_KINDS: readonly PropKind[] = ['degen', 'bike', 'kart', 'boat', 'plane'];
export const isActor = (p: { kind: PropKind }) => ACTOR_KINDS.includes(p.kind);
/** The cars a film can have (the traffic's and yours; never the patrol car: nothing in the city chases anyone) */
export const PROP_CARS = ['hatch', 'sedan', 'coupe', 'pickup', 'van', 'muscle', 'suv', 'super', 'classic', 'offroad', 'ev', 'exec', 'limo', 'truck'] as const satisfies readonly CarId[];
export type PropCar = (typeof PROP_CARS)[number];
export type PropModel = PropCar | BikeId | KartId | PlaneId;
/** The models each kind comes in (none: it has one), and the kinds a paint is picked for (an aircraft's: its livery) */
export const PROP_MODELS: Record<PropKind, readonly PropModel[]> = { car: PROP_CARS, drone: [], degen: [], bike: PLAYER_BIKES, kart: PLAYER_KARTS, boat: [], plane: PLAYER_AIRCRAFT };
export const PAINTED: readonly PropKind[] = ['car', 'bike', 'kart', 'plane'];
/** What Degen does on a key, on foot (the emotes: a wave, a cheer and a salute over his walk, a dance standing) */
export type Act = (typeof EMOTES)[number]['id'];
export const ACTS: readonly Act[] = EMOTES.map((e) => e.id);
/** Degen and a car on a key (Phase 4b): in by its door, at its wheel from then, or out of it */
export type Ride = 'in' | 'wheel' | 'out';

/**
 * Moments on foot (Phase 4d): walk mode's own (moments.ts, momentposes.ts, the capture's jumps, vault.ts) played on the
 * film's time. A door pushed, a look at a thing or into the lens, a sit on a bench, a lean on a counter, a crate
 * picked up or put down, a jump, a vault over something low. Two of them together (Phase 4g, filmpair.ts): a fist bump,
 * a high five.
 */
export type FilmMoment = 'door' | 'look' | 'camera' | 'sit' | 'lean' | 'pick' | 'put' | 'jump' | 'vault' | 'bump' | 'five';
export const FILM_MOMENTS: readonly FilmMoment[] = ['door', 'look', 'camera', 'sit', 'lean', 'pick', 'put', 'jump', 'vault', 'bump', 'five'];
/** Those two do together (`PropKey.lookAt`: who with; the other's own key is laid by filmedit.ts `layPairs()`) */
export type PairMoment = 'bump' | 'five';
export const PAIRED: readonly PairMoment[] = ['bump', 'five'];
export const isPaired = (m: FilmMoment | undefined): m is PairMoment => m === 'bump' || m === 'five';
/** How far apart they stand for it (tiles): his arm's a third of one, and their hands meet in the middle */
export const PAIR_GAP: Record<PairMoment, number> = { bump: 0.48, five: 0.42 };
/** When their hands meet, from its key (the city's seconds) */
export const PAIR_HIT: Record<PairMoment, number> = { bump: 0.72, five: 0.7 };
/** Those at a thing (`PropKey.on`) */
export const AT_THINGS: readonly FilmMoment[] = ['door', 'look', 'sit', 'lean', 'pick', 'put'];
/** Those he stands on his key for (a jump and a vault carry him on), and of them those lasting while he stands there */
export const STOPPING: readonly FilmMoment[] = ['door', 'look', 'camera', 'sit', 'lean', 'pick', 'put', 'bump', 'five'];
export const LASTING: readonly FilmMoment[] = ['look', 'camera', 'sit', 'lean'];
/** How long he takes to turn to the thing (and back as he goes: the city's seconds) */
export const MOMENT_TURN = 0.25;
/** Into it and out of it (the city's seconds): he stands on its key at least the two (moments.ts's clips) */
export const MOMENT_IN: Record<FilmMoment, number> = {
  door: MOMENT.door.t,
  look: 0.4,
  camera: 0.4,
  sit: MOMENT_TURN + MOMENT.bench.down,
  lean: MOMENT_TURN + MOMENT.counter.in,
  pick: MOMENT_TURN + MOMENT.crate.t,
  put: MOMENT_TURN + MOMENT.crate.t,
  jump: 0,
  vault: 0,
  bump: 1.4,
  five: 1.4,
};
export const MOMENT_OUT: Record<FilmMoment, number> = { door: 0.3, look: 0.4, camera: 0.4, sit: MOMENT.bench.up, lean: MOMENT.counter.out, pick: 0, put: 0, jump: 0, vault: 0, bump: 0.3, five: 0.3 };
/** walk.ts's take-off speed and gravity (tiles a second, a second squared), and so a jump's time in the air */
export const FILM_JUMP = { v: 3.03, g: 8.92 };
export const JUMP_T = (2 * FILM_JUMP.v) / FILM_JUMP.g;
/** A sit: on a bench this near the point (tiles), else on the point itself if it's this near the ground */
export const BENCH_NEAR = 1.2;
export const SIT_OFF = 0.3;
/** A vault (vault.ts `Over`'s numbers, along the way from its key to the next) */
export interface FilmOver {
  kind: 'vault' | 'climb';
  near: number;
  far: number;
  top: number;
}
export const RIDES: readonly Ride[] = ['in', 'wheel', 'out'];
/** The cars he can get into: yours (fitted out, see-through glass: carcabin.ts), never the traffic's */
export const RIDE_CARS: readonly PropCar[] = PLAYER_CARS;
/** An aircraft this high over the ground (tiles) is flying: banked, its gear up a little higher */
export const PLANE_AIR = 0.3;
/** The most an aircraft banks, and a helicopter (radians) */
const PLANE_BANK = 0.7;
const HOVER_BANK = 0.35;
/** Gravity in tiles a second a second (a tile is 1.8 m) */
const G_TILES = 9.8 / 1.8;
/** The aircraft that hover (Phase 4c): pitched by their speed, not their climb, and banked less into a turn */
export const HOVERS: readonly PlaneId[] = ['heli', 'chopper'];
/** A helicopter's nose down for its speed (radians a tile a second) and its speeding up, the most down and up */
const HOVER_PITCH = 0.006;
const HOVER_PUSH = 0.03;
const HOVER_TIP = 0.25;
const HOVER_FLARE = 0.15;
/** Getting in, from the key till the car has him (the city's seconds: walk mode's clip to its `fireAt`), and getting out */
export const BOARD_IN = MOMENT.board.t.car * MOMENT.board.fireAt.car;
export const BOARD_OUT = MOMENT.board.out;

/** Where a prop is at a moment of the film */
export interface PropKey {
  /** Seconds into the film (not the shot: a chase runs on through the cuts) */
  at: number;
  x: number;
  z: number;
  /** How high over the ground under it (the highway's deck, a bridge; a drone's flight), else on it */
  lift?: number;
  /** It comes to rest on it and sets off again from rest */
  stop?: boolean;
  /** Degen on foot: what he does from this key's moment (Phase 4) */
  act?: Act;
  /** Degen and a car (Phase 4b): in by its door here, at its wheel from here, or out of the one he's in */
  ride?: Ride;
  /** The car (a prop's id) he gets into or is at the wheel of */
  car?: string;
  /** Degen on foot (Phase 4d): a moment of walk mode's from this key's moment (`FILM_MOMENTS`) */
  moment?: FilmMoment;
  /** What it's at (world x, y, z, clicked in the picture): the door, what he looks at, the bench or the seat, the counter's top, the crate */
  on?: V3;
  /** A sit's on a chair, not a bench (a cut scene's, scenefilms.ts: at his desk at home): facing `ry`, his hips `h` over the floor, stood up on the key's place */
  chair?: { ry: number; h: number };
  /** A vault's: what he goes over on his way to the next key (vault.ts `Over`: a vault or a climb, how far along the way its near and far faces are, its top) */
  over?: FilmOver;
  /** A look's (Phase 4e): the co-star (an actor's id) he follows with his eyes, in place of a thing; a fist bump's or a high five's (Phase 4g): who with */
  lookAt?: string;
  /** On foot (Phase 4e): from here to his next key of his own he walks with another actor, beside them or a step behind */
  with?: { id: string; side: WithSide };
  /** A key laid by a walk with, or for the other one of a fist bump or a high five (`relayWith()`), laid again whenever the one he's with moves */
  along?: true;
}

/** The actors who can be in a film besides Degen (Phase 4e), and everyone's names */
export const CO_STARS: readonly CharacterId[] = ['slimewhale', 'smilex'];
export type Who = 'degen' | CharacterId;
export const WHO: readonly Who[] = ['degen', ...CO_STARS];
export const WHO_NAMES: Record<Who, string> = { degen: 'Degen', slimewhale: 'SlimeWhale', smilex: 'Smilex' };
export const whoOf = (p: Prop): Who => (p.who && CO_STARS.includes(p.who) ? p.who : 'degen');
/** Walking with someone: at their left, at their right, a step behind */
export type WithSide = 'left' | 'right' | 'behind';
export const WITH_SIDES: readonly WithSide[] = ['left', 'right', 'behind'];
/** How far to their side (tiles) and how far behind them (the film's seconds) */
export const WITH_GAP = 0.5;
export const WITH_LAG = 0.6;
/** How high a co-star's eyes are over their feet, and a rider's (tiles), for a look at them */
export const EYE_UP = 0.92;
const RIDER_UP = 0.6;

export interface Prop {
  id: string;
  name: string;
  kind: PropKind;
  /** A car's, a bike's or a kart's model, and its paint */
  model?: PropModel;
  paint?: PaintId;
  /** Which way it faces where its path doesn't move it (three's: facing +x at 0) */
  face?: number;
  /** At least one, in order of time; between them it runs the smooth path through them (one: it stands there) */
  keys: PropKey[];
  /** An actor's (Phase 4e): a co-star in their own look, else Degen in the film's */
  who?: CharacterId;
  /** A co-star laid by a scene's Co-stars (Phase 4f, filmcrew.ts `layCrew()`): at ringside or at the range, laid again with it */
  crew?: CrewScene;
  /**
   * An actor seen in these shots only (their ids, one after another), whatever shots his keys are in: his path starts
   * before the cut and runs on after it, so the shot opens and ends on him already moving
   */
  only?: string[];
}
/** The scenes whose co-stars stand by on foot (the race's drive: filmrace.ts `raceCrew()`) */
export type CrewScene = 'fight' | 'range';
export const CREW_SCENES: readonly CrewScene[] = ['fight', 'range'];

/** A prop at a moment: where it is, its pitch over the ground, its speed, how sharply it turns, its rate of speeding up */
export interface PropPose extends SubjectPose {
  pitch: number;
  /** Its bank into a turn (an aircraft in the air's; 0 for the rest) */
  roll: number;
  /** Metres a second (of the film's city: slow motion slows it) */
  speed: number;
  /** Turning: how much its heading changes a metre (1/radius; left positive) */
  turn: number;
  /** Speeding up (metres a second a second; slowing down negative) */
  accel: number;
}

export interface Film {
  id: string;
  name: string;
  night: boolean;
  /** Letterbox bars (wide-screen 2.39:1 inside the picture) */
  bars: boolean;
  /** The lens when a key gives none */
  fov: number;
  /** Rain all through (a shot can say otherwise) */
  rain?: boolean;
  /**
   * The wall clock (seconds, as `Date.now() / 1000`) when it starts. What runs on the wall clock so it's the same for
   * everyone (the aircraft, the monorail, the Sky Wheel, the swing bridge...) is then the same every time: the
   * director stands in for `Date.now()` while it plays. Without it the film takes the clock as it finds it (and no
   * shot may set one)
   */
  clock?: number;
  shots: Shot[];
  /** Its own things, driven or flown along their paths (Phase 3c), and Degen (Phase 4) */
  props?: Prop[];
  /** What Degen wears in it (else as he is in the art) */
  look?: Look;
  /** A bout in the Fight Club's ring (Phase 5) */
  fight?: FilmFight;
  /** Degen taking the patrol drones out of the sky (Phase 6) */
  range?: FilmRange;
  /** A race at Riverside Raceway, Degen in it (Phase 7) */
  race?: FilmRace;
  /** Lot 9's own doings (its cut scene's: lot9stage.ts) */
  lot9?: Lot9Stage;
  /** The way down's: the caravan's boards, Tallow Row's lamps (their cut scenes': rowstage.ts) */
  row?: RowStage;
}

const CO_LOOKS = new Map<CharacterId, Look>();
/** What an actor wears (Phase 4e): a co-star their own look, Degen the film's (else as he is in the art) */
export function lookOf(f: Film, p: Prop): Look | undefined {
  const w = whoOf(p);
  if (w === 'degen') return f.look;
  let l = CO_LOOKS.get(w);
  if (!l) CO_LOOKS.set(w, (l = cleanLook({ ...DEFAULT_LOOK, ...CHARACTER_LOOKS[w] })));
  return l;
}

/** How long cards take to fade in and out */
export const CARD_FADE = 0.4;
/** The frames a second a recording is made at, unless asked otherwise */
export const FILM_FPS = 30;
/** Wide-screen: the picture inside the letterbox bars, width to height */
export const WIDE = 2.39;

export const filmLength = (f: Film) => f.shots.reduce((s, x) => s + x.dur, 0);

/** The shot playing at `t` seconds into the film (the last at or past its end) */
export function shotAt(f: Film, t: number) {
  let start = 0;
  const tt = Math.max(0, t);
  for (let i = 0; i < f.shots.length; i++) {
    const shot = f.shots[i];
    if (tt < start + shot.dur || i === f.shots.length - 1) return { index: i, shot, start, local: Math.min(shot.dur, tt - start) };
    start += shot.dur;
  }
  throw new Error(`film ${f.id} has no shots`);
}

export function easeK(e: Ease | undefined, k: number) {
  const x = Math.min(1, Math.max(0, k));
  switch (e) {
    case 'in':
      return x * x;
    case 'out':
      return 1 - (1 - x) * (1 - x);
    case 'inOut':
      return x * x * (3 - 2 * x);
    default:
      return x;
  }
}

/**
 * A smooth path through values at times (a cubic Hermite with Catmull-Rom's slopes, for keys unevenly spaced in time):
 * it passes through every key, and its speed carries on through each one with no jolt
 */
function spline(times: number[], vals: number[], t: number, stops?: readonly (boolean | undefined)[]) {
  const n = times.length;
  if (n === 1 || t <= times[0]) return vals[0];
  if (t >= times[n - 1]) return vals[n - 1];
  let i = 0;
  while (i < n - 2 && t > times[i + 1]) i++;
  const slope = (j: number) => {
    // (at rest on a key that stops)
    if (stops?.[j]) return 0;
    const a = Math.max(0, j - 1);
    const b = Math.min(n - 1, j + 1);
    return (vals[b] - vals[a]) / (times[b] - times[a]);
  };
  const h = times[i + 1] - times[i];
  const s = (t - times[i]) / h;
  const s2 = s * s;
  const s3 = s2 * s;
  return (2 * s3 - 3 * s2 + 1) * vals[i] + (s3 - 2 * s2 + s) * h * slope(i) + (-2 * s3 + 3 * s2) * vals[i + 1] + (s3 - s2) * h * slope(i + 1);
}

/** A hand-held wobble: smooth, the same every time for the same shot and second, about ±1 at its biggest */
function wobble(seed: number, t: number) {
  return 0.5 * Math.sin(t * 7.3 + seed * 1.7) + 0.3 * Math.sin(t * 13.1 + seed * 4.1) + 0.2 * Math.sin(t * 3.1 + seed * 2.9);
}

export interface Cam {
  pos: V3;
  target: V3;
  fov: number;
  /** Tilt (degrees) */
  roll: number;
  index: number;
}

/** What runs on the city's clock, where it is at `clock` (null: a car or a boat, which only the director can find) */
export function scheduledPose(s: Subject, clock: number): SubjectPose | null {
  switch (s.kind) {
    case 'flight': {
      const flight = FLIGHTS.find((x) => x.id === s.id);
      if (!flight) return null;
      const p = poseAt(flight, clock);
      return { x: p.x, y: p.y, z: p.z, yaw: p.yaw };
    }
    case 'mono': {
      const m = monoAt(clock);
      return { x: m.x, y: MONO_FLOOR, z: MONO.z, yaw: m.dir > 0 ? 0 : Math.PI };
    }
    case 'wheel': {
      const [x, y] = capsuleAt(s.capsule, clock);
      return { x, y, z: WHEEL.z, yaw: 0 };
    }
    default:
      return null;
  }
}

/** Where something followed is `t` seconds into the film, if the film itself knows (null: a car or a boat of the traffic) */
export function subjectPose(f: Film, s: Subject, t: number): SubjectPose | null {
  if (s.kind === 'prop') {
    const p = f.props?.find((x) => x.id === s.id);
    return p ? propAt(f, p, t) : null;
  }
  if (s.kind === 'fight') return f.fight ? fightPose(fightRun(f.fight), s.who, fightTime(f, t)) : null;
  if (s.kind === 'range') return f.range ? rangePose(rangeRun(f.range), f.range, s.who, actionTime(f, 'range', t)) : null;
  if (s.kind === 'race') return f.race ? racePose(raceRun(f.race), s.who, raceClock(f, t)) : null;
  return scheduledPose(s, cityClock(f, t));
}

/** Where a car or a boat stands in for itself when the director hasn't one (and in the tests): its spot, facing east */
export function standIn(s: Subject): SubjectPose | null {
  if (s.kind === 'car') return { x: s.near[0], y: s.deck ? DECK_STAND_IN : 0, z: s.near[1], yaw: 0 };
  if (s.kind === 'boat') return { x: s.near[0], y: 0, z: s.near[1], yaw: 0 };
  return null;
}
/** The raised highway's deck (viaduct.ts DECK_Y), for a car's stand-in */
const DECK_STAND_IN = 3.8;

/** An offset in a thing's frame turned by its bank, then its pitch (aircraft.ts's order: `poseMatrix()`, 'YZX') */
export function leanBy(p: SubjectPose, o: V3): V3 {
  const r = p.roll ?? 0;
  const q = p.pitch ?? 0;
  const y1 = o[1] * Math.cos(r) - o[2] * Math.sin(r);
  const z1 = o[1] * Math.sin(r) + o[2] * Math.cos(r);
  return [o[0] * Math.cos(q) - y1 * Math.sin(q), o[0] * Math.sin(q) + y1 * Math.cos(q), z1];
}

/** A point in a followed thing's frame ([ahead, up, to its right]) in the world (`lean`: turned by its pitch and bank too) */
export function fromFrame(p: SubjectPose, o: V3, lean = false): V3 {
  if (lean) o = leanBy(p, o);
  const fx = Math.cos(p.yaw);
  const fz = -Math.sin(p.yaw);
  return [p.x + fx * o[0] - fz * o[2], p.y + o[1], p.z + fz * o[0] + fx * o[2]];
}

/** Finds a car or a boat (the director's: the traffic's), for a shot by its index */
export type LivePose = (s: Subject, shot: number) => SubjectPose | null;

/** Where the camera is and what it looks at, `t` seconds into the film (`live`: where a followed car or boat is) */
export function cameraAt(f: Film, t: number, live?: LivePose): Cam {
  const { index, shot, local } = shotAt(f, t);
  const u = shot.dur > 0 ? easeK(shot.ease, local / shot.dur) * shot.dur : 0;
  const times = shot.keys.map((k) => k.at);
  const stops = shot.keys.some((k) => k.stop) ? shot.keys.map((k) => k.stop) : undefined;
  const along = (pick: (k: CamKey) => number) => spline(times, shot.keys.map(pick), u, stops);
  let pos: V3 = [along((k) => k.pos[0]), along((k) => k.pos[1]), along((k) => k.pos[2])];
  let target: V3 = [along((k) => k.target[0]), along((k) => k.target[1]), along((k) => k.target[2])];
  const fov = along((k) => k.fov ?? f.fov);
  let roll = along((k) => k.roll ?? 0);
  if (shot.follow) {
    const s = shot.follow.subject;
    const p = subjectPose(f, s, t) ?? live?.(s, index) ?? standIn(s);
    if (p) {
      // (leaning with it: its pitch and bank turn the camera's place, its aim and its tilt, as a cockpit's view)
      const lean = shot.follow.how === 'ride' && !!shot.follow.lean;
      if (shot.follow.how === 'ride') pos = fromFrame(p, pos, lean);
      // (riding with the fight: kept under the Fight Club's roof and inside its walls)
      if (shot.follow.how === 'ride' && s.kind === 'fight') pos = underShed(pos);
      // (riding with the range: kept over the ground, a fallen drone's camera too)
      if (shot.follow.how === 'ride' && s.kind === 'range') pos = [pos[0], Math.max(pos[1], groundUnder(pos[0], pos[2]) + RANGE_OVER), pos[2]];
      target = fromFrame(p, target, lean);
      if (lean) roll += ((p.roll ?? 0) * 180) / Math.PI;
    }
  }
  if (shot.shake) {
    for (let a = 0; a < 3; a++) {
      const w = shot.shake * wobble(index * 3 + a, local);
      pos[a] += w;
      target[a] += w * 0.6;
    }
  }
  return { pos, target, fov, roll, index };
}

/** The sky `t` seconds into the film: the shot's own, else the film's */
export function skyAt(f: Film, t: number): { time: SkyTime; rain: boolean } {
  const { shot } = shotAt(f, t);
  return { time: shot.time ?? (f.night ? 'night' : 'day'), rain: shot.rain ?? f.rain ?? false };
}

/** The frame's time (seconds) `t` seconds into the film, from 0, before a fight's slow motion: each shot's time at its own speed, added up */
export function basePace(f: Film, t: number) {
  const { index, local } = shotAt(f, t);
  let c = 0;
  for (let i = 0; i < index; i++) c += f.shots[i].dur * (f.shots[i].speed ?? 1);
  return c + local * (f.shots[index].speed ?? 1);
}
/** The film's action scenes, each with a clock of its own (Phase 5 on): the fight, the range, the race */
export type ActionKind = 'fight' | 'range' | 'race';
export const ACTION_KINDS: readonly ActionKind[] = ['fight', 'range', 'race'];
/** What each is, for a warning */
export const ACTION_NAMES: Record<ActionKind, string> = { fight: 'the fight', range: 'the range', race: 'the race' };
interface Action {
  kind: ActionKind;
  at: number;
  /** Its own seconds for the film's (unslowed) since it began, and back: its slow motion */
  seconds(b: number): number;
  film(s: number): number;
}
/** The film's action scenes, in the order they start */
function actions(f: Film): Action[] {
  const out: Action[] = [];
  const g = f.fight;
  if (g) out.push({ kind: 'fight', at: g.at, seconds: (b) => fightSeconds(g, b), film: (x) => filmSeconds(g, x) });
  const r = f.range;
  if (r) out.push({ kind: 'range', at: r.at, seconds: (b) => rangeSeconds(r, b), film: (x) => rangeFilmSeconds(r, x) });
  const g3 = f.race;
  if (g3) {
    // (the race's clock goes on where a shot puts it: its slow motion slows the city, its jumps don't move it)
    const segs = () => raceSegs(f, out, out.findIndex((a) => a.kind === 'race'));
    out.push({
      kind: 'race',
      at: g3.at,
      seconds: (b) => {
        let acc = 0;
        for (const g of segs()) {
          if (b <= g.b0) break;
          acc += raceSeconds(g3, g.un + Math.min(b, g.b1) - g.b0) - g.r;
        }
        return acc;
      },
      film: (x) => {
        let acc = 0;
        for (const g of segs()) {
          const all = raceSeconds(g3, g.un + g.b1 - g.b0) - g.r;
          if (x <= acc + all || g.b1 === Infinity) return g.b0 + raceUnslowed(g3, g.r + (x - acc)) - g.un;
          acc += all;
        }
        return x;
      },
    });
  }
  return out.sort((a, b) => a.at - b.at);
}
/** The race's stretches: from each cut that sets its clock (its unslowed pace from the race's start, `b0` to `b1`), the
 * clock there (`r`) and its unslowed seconds (`un`) */
function raceSegs(f: Film, list: readonly Action[], i: number) {
  const g = f.race!;
  const p0 = paceWith(f, list, i, g.at);
  const out: { b0: number; b1: number; r: number; un: number }[] = [{ b0: 0, b1: Infinity, r: 0, un: 0 }];
  let t = 0;
  for (const s of f.shots) {
    if (s.race !== undefined && t >= g.at - 1e-9) {
      const b0 = Math.max(0, paceWith(f, list, i, t) - p0);
      const r = Math.max(0, s.race);
      const last = out[out.length - 1];
      if (b0 <= last.b0 + 1e-9) out[out.length - 1] = { b0: last.b0, b1: Infinity, r, un: raceUnslowed(g, r) };
      else {
        last.b1 = b0;
        out.push({ b0, b1: Infinity, r, un: raceUnslowed(g, r) });
      }
    }
    t += s.dur;
  }
  return out;
}
/** The race's clock (its seconds from the grid, the countdown first) `t` seconds into the film: on from where the last
 * cut put it (negative before the race; 0 with none) */
export function raceClock(f: Film, t: number) {
  const g3 = f.race;
  if (!g3) return 0;
  const list = actions(f);
  const i = list.findIndex((a) => a.kind === 'race');
  const b = paceWith(f, list, i, t) - paceWith(f, list, i, g3.at);
  if (b < 0) return b;
  const segs = raceSegs(f, list, i);
  const g = segs.findLast((x) => b >= x.b0) ?? segs[0];
  return raceSeconds(g3, g.un + b - g.b0);
}
/** When in the film (seconds) the race's clock first reads `s` (null: the film never shows it) */
export function raceAtFilm(f: Film, s: number): number | null {
  const g3 = f.race;
  if (!g3) return null;
  const list = actions(f);
  const i = list.findIndex((a) => a.kind === 'race');
  let acc = 0;
  for (const g of raceSegs(f, list, i)) {
    const end = g.b1 === Infinity ? Infinity : raceSeconds(g3, g.un + g.b1 - g.b0);
    if (s >= g.r && s <= end) {
      const at = actionAtFilm(f, 'race', acc + s - g.r);
      return at < filmLength(f) ? at : null;
    }
    acc += end - g.r;
  }
  return null;
}
/** The film's pace at `t` with the first `n` scenes' slow motion in (each slows the pace from its own start on, until
 * it's off screen: a scene's slow motion after its last shot doesn't slow the next scene's) */
function paceWith(f: Film, list: readonly Action[], n: number, t: number): number {
  let p = basePace(f, t);
  for (let i = 0; i < n; i++) {
    const a = list[i];
    const p0 = paceWith(f, list, i, a.at);
    if (p <= p0) continue;
    const e = offAt(f, list, i) - p0;
    p = p0 + (p - p0 <= e ? a.seconds(p - p0) : a.seconds(e) + (p - p0 - e));
  }
  return p;
}
/** The pace (the earlier scenes' slow motion in, not its own) where scene `i` goes off screen */
function offAt(f: Film, list: readonly Action[], i: number) {
  const span = actionSpan(f, list[i].kind);
  return paceWith(f, list, i, span ? span[1] : filmLength(f));
}
/** Scene `i`'s own unslowed seconds from its start for `s` of its own: off screen, as the film's */
function backFrom(f: Film, list: readonly Action[], i: number, p0: number, s: number) {
  const e = offAt(f, list, i) - p0;
  const se = list[i].seconds(e);
  return s <= se ? list[i].film(s) : e + (s - se);
}
/**
 * The frame's time (seconds) `t` seconds into the film, from 0: each shot's time at its own speed, added up, and slowed
 * round each action scene's big moments (Phase 5: filmfight.ts `fightSeconds()`; Phase 6, the range's takedowns), so
 * everything slows with it
 */
export function cityPace(f: Film, t: number) {
  const list = actions(f);
  return paceWith(f, list, list.length, t);
}
/** An action scene's own seconds (its sim's, from its start) `t` seconds into the film (negative before; 0 with none) */
export function actionTime(f: Film, kind: ActionKind, t: number) {
  const list = actions(f);
  const i = list.findIndex((a) => a.kind === kind);
  if (i < 0) return 0;
  const p0 = paceWith(f, list, i, list[i].at);
  return paceWith(f, list, i + 1, t) - p0;
}
/** The fight's own seconds (the sim's, from the bout's start: the bell `BELL` later) `t` seconds into the film (negative before) */
export function fightTime(f: Film, t: number) {
  return actionTime(f, 'fight', t);
}
/** The film's time (seconds) its unslowed pace (`basePace()`) reaches `b` at */
export function paceAt(f: Film, b: number) {
  let t = 0;
  let c = 0;
  for (const s of f.shots) {
    const sp = s.speed ?? 1;
    if (b <= c + s.dur * sp) return t + (b - c) / sp;
    c += s.dur * sp;
    t += s.dur;
  }
  return t;
}
/** When in the film (seconds) an action scene's own clock reads `s` (its sim's seconds from its start), at most its end */
export function actionAtFilm(f: Film, kind: ActionKind, s: number) {
  const list = actions(f);
  const i = list.findIndex((a) => a.kind === kind);
  if (i < 0) return 0;
  // (back through its slow motion, then each earlier scene's)
  const pi = paceWith(f, list, i, list[i].at);
  let v = pi + backFrom(f, list, i, pi, s);
  for (let j = i - 1; j >= 0; j--) {
    const p0 = paceWith(f, list, j, list[j].at);
    if (v > p0) v = p0 + backFrom(f, list, j, p0, v - p0);
  }
  return Math.min(filmLength(f), paceAt(f, v));
}
/** When in the film (seconds) the fight's own clock reads `s` (the sim's seconds from the bout's start), at most its end */
export function fightAtFilm(f: Film, s: number) {
  return f.fight ? actionAtFilm(f, 'fight', s) : 0;
}
/**
 * When an action scene's on screen (Degen in it): from the start of the shot it starts in to the end of the last shot
 * that follows it (at least the shot it starts in); null: none
 */
export function actionSpan(f: Film, kind: ActionKind): [number, number] | null {
  const at = kind === 'fight' ? f.fight?.at : kind === 'range' ? f.range?.at : f.race?.at;
  if (at === undefined) return null;
  const { index, start } = shotAt(f, at);
  let t = 0;
  let end = 0;
  f.shots.forEach((s, i) => {
    t += s.dur;
    if (i === index || (i > index && s.follow?.subject.kind === kind)) end = t;
  });
  // (in the ring from earlier, before the bell: a cut scene's, `FilmFight.from`)
  const from = kind === 'fight' ? f.fight?.from : undefined;
  return [from === undefined ? start : Math.min(start, from), end];
}
/** When the fight's on screen: from the start of the shot it starts in to the end of the last shot on it (null: no fight) */
export function fightSpan(f: Film): [number, number] | null {
  return actionSpan(f, 'fight');
}
/** Degen's actors on screen while he's in an action scene, and two scenes at once: which, from when to when */
export function actionClash(f: Film): { id: string; kind: ActionKind; from: number; to: number }[] {
  const out: { id: string; kind: ActionKind; from: number; to: number }[] = [];
  const spans = ACTION_KINDS.map((k) => [k, actionSpan(f, k)] as const).filter((x): x is readonly [ActionKind, [number, number]] => !!x[1]);
  const over = (a: number, b: number, c: number, d: number) => Math.min(b, d) - Math.max(a, c);
  for (const [kind, [a, b]] of spans) {
    for (const p of (f.props ?? []).filter(isActor)) {
      if (whoOf(p) !== 'degen') continue;
      const [c, d] = actorSpan(f, p);
      if (over(a, b, c, d) > 1e-6) out.push({ id: p.id, kind, from: Math.max(a, c), to: Math.min(b, d) });
    }
  }
  for (let i = 0; i < spans.length; i++)
    for (let j = i + 1; j < spans.length; j++) {
      const [ka, [a, b]] = spans[i];
      const [kb, [c, d]] = spans[j];
      if (over(a, b, c, d) > 1e-6) out.push({ id: ka, kind: kb, from: Math.max(a, c), to: Math.min(b, d) });
    }
  return out;
}

/** Degen's actors on screen while he's in the ring: which, from when to when */
export function fightClash(f: Film): [string, number, number][] {
  return actionClash(f)
    .filter((c) => c.kind === 'fight' && !ACTION_KINDS.includes(c.id as ActionKind))
    .map((c) => [c.id, c.from, c.to]);
}

/**
 * The wall clock (seconds) `t` seconds into the film: the film's clock to start with (else 0), each shot's time at its
 * own speed added on, and set again at a shot's cut where it says
 */
export function cityClock(f: Film, t: number) {
  const { index, local } = shotAt(f, t);
  let c = f.clock ?? 0;
  for (let i = 0; i <= index; i++) {
    const s = f.shots[i];
    if (s.clock !== undefined) c = s.clock;
    c += (i < index ? s.dur : local) * (s.speed ?? 1);
  }
  // (and slowed with the action scenes' slow motion)
  return c - (basePace(f, t) - cityPace(f, t));
}

/** The cards showing `t` seconds into the film, each with how far it has faded in (0-1) */
export function cardsAt(f: Film, t: number) {
  const { shot, local } = shotAt(f, t);
  const out: { card: Card; alpha: number }[] = [];
  for (const card of shot.cards ?? []) {
    if (local < card.from || local > card.to) continue;
    const fade = Math.min(CARD_FADE, (card.to - card.from) / 2);
    out.push({ card, alpha: Math.min(1, (local - card.from) / fade, (card.to - local) / fade) });
  }
  return out;
}

/** How black the picture is `t` seconds into the film (its shots' fades) */
export function blackAt(f: Film, t: number) {
  const { shot, local } = shotAt(f, t);
  let b = 0;
  if (shot.fadeIn) b = Math.max(b, 1 - local / shot.fadeIn);
  if (shot.fadeOut) b = Math.max(b, 1 - (shot.dur - local) / shot.fadeOut);
  return Math.min(1, Math.max(0, b));
}

/** The frames a recording of the film at `fps` has */
export const frameCount = (f: Film, fps = FILM_FPS) => Math.ceil(filmLength(f) * fps - 1e-6);

/** What's wrong with a film (empty: nothing), for the tests and the director before it plays */
export function filmProblems(f: Film): string[] {
  const p: string[] = [];
  if (!f.shots.length) p.push(`${f.id}: no shots`);
  if (f.fov < 15 || f.fov > 90) p.push(`${f.id}: its lens ${f.fov}`);
  const ids = new Set<string>();
  for (const s of f.shots) {
    const at = `${f.id}/${s.id}`;
    if (ids.has(s.id)) p.push(`${at}: the id twice`);
    ids.add(s.id);
    if (!(s.dur > 0)) p.push(`${at}: no length`);
    if (!s.keys.length) p.push(`${at}: no keys`);
    else {
      if (s.keys[0].at !== 0) p.push(`${at}: the first key isn't at 0`);
      if (s.keys.length > 1 && s.keys[s.keys.length - 1].at !== s.dur) p.push(`${at}: the last key isn't at its end`);
      for (let i = 1; i < s.keys.length; i++) if (!(s.keys[i].at > s.keys[i - 1].at)) p.push(`${at}: keys out of order at ${i}`);
      for (const k of s.keys) {
        if ([...k.pos, ...k.target].some((v) => !Number.isFinite(v))) p.push(`${at}: a key not a number`);
        if (k.fov !== undefined && (k.fov < 15 || k.fov > 90)) p.push(`${at}: a lens of ${k.fov}`);
        if (k.roll !== undefined && !(Math.abs(k.roll) <= 90)) p.push(`${at}: a tilt of ${k.roll}`);
        if (Math.hypot(k.pos[0] - k.target[0], k.pos[1] - k.target[1], k.pos[2] - k.target[2]) < 0.5) p.push(`${at}: looking at itself`);
      }
    }
    if (s.speed !== undefined && !(s.speed > 0 && s.speed <= 2)) p.push(`${at}: a speed of ${s.speed}`);
    if (s.clock !== undefined && f.clock === undefined) p.push(`${at}: sets the clock in a film without one`);
    if (s.follow?.subject.kind === 'flight' && !FLIGHTS.some((x) => s.follow?.subject.kind === 'flight' && x.id === s.follow.subject.id)) p.push(`${at}: no such flight`);
    if (s.follow?.subject.kind === 'wheel' && !(s.follow.subject.capsule >= 0 && s.follow.subject.capsule < WHEEL.capsules)) p.push(`${at}: no such capsule`);
    if (s.follow?.subject.kind === 'prop' && !f.props?.some((x) => s.follow?.subject.kind === 'prop' && x.id === s.follow.subject.id)) p.push(`${at}: no such prop`);
    if (s.follow?.subject.kind === 'fight' && (!f.fight || !RING_WHO.includes(s.follow.subject.who))) p.push(`${at}: no such fighter`);
    if (s.follow?.subject.kind === 'range' && (!f.range || !RANGE_WHO.includes(s.follow.subject.who))) p.push(`${at}: no such one at the range`);
    if (s.follow?.subject.kind === 'race' && (!f.race || !RACE_WHO.includes(s.follow.subject.who))) p.push(`${at}: no such one in the race`);
    if (s.race !== undefined && (!f.race || !(s.race >= 0 && s.race <= RACE_MOST))) p.push(`${at}: puts on a race there isn't`);
    if ((s.fadeIn ?? 0) + (s.fadeOut ?? 0) > s.dur) p.push(`${at}: fades longer than it`);
    for (const c of s.cards ?? []) {
      if (!(c.from >= 0 && c.to <= s.dur && c.to > c.from)) p.push(`${at}: a card outside it`);
      if (c.kind !== 'logo' && !c.text) p.push(`${at}: a card with no words`);
    }
  }
  const len = filmLength(f);
  const pids = new Set<string>();
  for (const pr of f.props ?? []) {
    const at = `${f.id}/${pr.id}`;
    if (pids.has(pr.id)) p.push(`${at}: the id twice`);
    pids.add(pr.id);
    if (!PROP_KINDS.includes(pr.kind)) p.push(`${at}: no such kind of thing`);
    else if (PROP_MODELS[pr.kind].length && !PROP_MODELS[pr.kind].includes(pr.model as PropModel)) p.push(`${at}: no such ${pr.kind === 'car' ? 'car' : 'model'}`);
    if (PAINTED.includes(pr.kind) && !CAR_PAINTS.some((c) => c.id === pr.paint)) p.push(`${at}: no such paint`);
    if (!pr.keys.length) p.push(`${at}: no keys`);
    for (let i = 0; i < pr.keys.length; i++) {
      const k = pr.keys[i];
      if (![k.at, k.x, k.z, k.lift ?? 0].every(Number.isFinite)) p.push(`${at}: a key not a number`);
      if (k.at < 0 || k.at > len + 1e-6) p.push(`${at}: a key outside the film`);
      if (i && !(k.at > pr.keys[i - 1].at)) p.push(`${at}: keys out of order at ${i}`);
      if (k.act !== undefined && (pr.kind !== 'degen' || !ACTS.includes(k.act))) p.push(`${at}: an act it can't do`);
      if (k.ride !== undefined) {
        if (pr.kind !== 'degen' || !RIDES.includes(k.ride)) p.push(`${at}: a ride it can't take`);
        else if (k.ride === 'out') {
          if (!rideCar(f, pr, i)) p.push(`${at}: out of no car`);
        } else {
          const c = f.props?.find((x) => x.id === k.car);
          if (!c || c.kind !== 'car') p.push(`${at}: no such car to get in`);
          else if (!canRide(c)) p.push(`${at}: a car he can't get in`);
        }
        if (k.act) p.push(`${at}: an act and a ride at once`);
      }
      if (k.moment !== undefined) {
        if (pr.kind !== 'degen' || !FILM_MOMENTS.includes(k.moment)) p.push(`${at}: a moment it can't do`);
        if (k.act || k.ride) p.push(`${at}: a moment and ${k.act ? 'an act' : 'a ride'} at once`);
      }
      if (k.lookAt !== undefined) {
        const o = f.props?.find((x) => x.id === k.lookAt);
        if (k.moment !== 'look' && !isPaired(k.moment)) p.push(`${at}: a co-star looked at with no look`);
        else if (isPaired(k.moment)) void 0; // (who with: `momentProblems()`)
        else if (!o || o === pr || !isActor(o)) p.push(`${at}: a look at no co-star`);
      }
      if (k.with) {
        const o = f.props?.find((x) => x.id === k.with?.id);
        if (pr.kind !== 'degen' || !WITH_SIDES.includes(k.with.side)) p.push(`${at}: a walk with it can't take`);
        else if (!o || o === pr || !isActor(o)) p.push(`${at}: a walk with no co-star`);
        else if (withRing(f, pr.id, o.id)) p.push(`${at}: a walk with one walking with it`);
        if (k.act || k.ride || k.moment) p.push(`${at}: a walk with and ${k.act ? 'an act' : k.ride ? 'a ride' : 'a moment'} at once`);
      }
    }
    if (pr.only && (!isActor(pr) || !pr.only.length || pr.only.some((x) => !f.shots.some((q) => q.id === x)))) p.push(`${at}: seen only in no such shot`);
    if (pr.who !== undefined && (!isActor(pr) || !CO_STARS.includes(pr.who))) p.push(`${at}: no such co-star`);
    for (const w of momentProblems(f, pr)) p.push(`${at}: ${w.why} (${w.at})`);
  }
  if (f.fight) {
    const g = f.fight;
    if (!BOT_LEVELS.includes(g.foe)) p.push(`${f.id}: the fight's no such opponent`);
    if (!(Number.isInteger(g.seed) && g.seed >= 0)) p.push(`${f.id}: the fight's seed ${g.seed}`);
    if (!(g.at >= 0 && g.at < len)) p.push(`${f.id}: the fight outside the film`);
    if (g.style !== undefined && !FIGHT_STYLES.includes(g.style)) p.push(`${f.id}: the fight's no such style`);
    for (const [id, from, to] of fightClash(f)) p.push(`${f.id}: Degen in the ring and out of it at once (${id}, ${from.toFixed(1)} to ${to.toFixed(1)})`);
  }
  if (f.range) {
    const g = f.range;
    if (!RANGE_GUNS.includes(g.gun)) p.push(`${f.id}: the range's no such gun`);
    if (!(Number.isInteger(g.seed) && g.seed >= 0)) p.push(`${f.id}: the range's seed ${g.seed}`);
    if (!(g.at >= 0 && g.at < len)) p.push(`${f.id}: the range outside the film`);
    if (!(Number.isFinite(g.x) && Number.isFinite(g.z) && Number.isFinite(g.clock))) p.push(`${f.id}: the range's mark`);
    for (const c of actionClash(f))
      if (c.kind === 'range' && !ACTION_KINDS.includes(c.id as ActionKind))
        p.push(`${f.id}: Degen at the range and elsewhere at once (${c.id}, ${c.from.toFixed(1)} to ${c.to.toFixed(1)})`);
  }
  if (f.race) {
    const g = f.race;
    if (!RACE_COURSES.includes(g.course)) p.push(`${f.id}: the race's no such course`);
    if (!PLAYER_KARTS.includes(g.kart)) p.push(`${f.id}: the race's no such kart`);
    if (!CAR_PAINTS.some((c) => c.id === g.paint)) p.push(`${f.id}: the race's no such paint`);
    if (!(Number.isInteger(g.seed) && g.seed >= 0)) p.push(`${f.id}: the race's seed ${g.seed}`);
    if (!(g.at >= 0 && g.at < len)) p.push(`${f.id}: the race outside the film`);
    for (const c of actionClash(f))
      if (c.kind === 'race' && !ACTION_KINDS.includes(c.id as ActionKind))
        p.push(`${f.id}: Degen in the race and elsewhere at once (${c.id}, ${c.from.toFixed(1)} to ${c.to.toFixed(1)})`);
    // (the co-stars at the wheel: Phase 4f)
    const span = actionSpan(f, 'race');
    if (g.costars && span)
      for (const q of (f.props ?? []).filter(isActor)) {
        if (whoOf(q) === 'degen') continue;
        const [c, d] = actorSpan(f, q);
        if (Math.min(span[1], d) - Math.max(span[0], c) > 1e-6) p.push(`${f.id}: ${WHO_NAMES[whoOf(q)]} in the race and elsewhere at once (${q.id})`);
      }
  }
  // (two scenes on screen at once: Degen can't be in both)
  for (const c of actionClash(f))
    if (ACTION_KINDS.includes(c.id as ActionKind))
      p.push(`${f.id}: Degen in ${ACTION_NAMES[c.id as ActionKind]} and ${ACTION_NAMES[c.kind]} at once (${c.from.toFixed(1)} to ${c.to.toFixed(1)})`);
  for (const [a, b, from, to] of actorsTwice(f)) p.push(`${f.id}: ${WHO_NAMES[whoOf(f.props!.find((x) => x.id === a)!)]} twice at once (${a} and ${b}, ${from.toFixed(1)} to ${to.toFixed(1)})`);
  return p;
}

// ----- The film's own things (Phase 3c) -----

/** A small step of the city's time (seconds), for a prop's speed and heading */
const PH = 0.02;
/** Slower than this (metres a second) it's standing: it keeps the heading it had */
const STILL = 0.05;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * A prop's path in the city's time (`cityPace()`: slow motion slows it, as it slows the traffic): its keys' times put
 * on that clock, so it's at each key at the key's moment of the film and between them runs the smooth path through
 * them, at rest on a key that stops
 */
/** Two keys this close (tiles, and in height) are at the same spot: one waits on them (Phase 4c) */
export const SAME_SPOT = 0.05;
const samePlace = (a: PropKey | undefined, b: PropKey | undefined) =>
  !!a && !!b && Math.hypot(a.x - b.x, a.z - b.z) < SAME_SPOT && Math.abs((a.lift ?? 0) - (b.lift ?? 0)) < SAME_SPOT;

function track(f: Film, p: Prop) {
  const ks = p.keys;
  const times = ks.map((k) => cityPace(f, k.at));
  // (Degen sets off from rest and comes to rest at the end of his path, as a walker does)
  const actor = isActor(p);
  // (getting in or out he's still on his key; out, he stands there till he's out)
  const pts: { u: number; x: number; z: number; l: number; stop: boolean }[] = [];
  ks.forEach((k, i) => {
    const u = times[i];
    // (and on a key at the same spot as the one before or after it, it waits there: no walking past and back)
    // (and on a moment's that stops him: Phase 4d, a door, a look, a sit, a lean, a crate)
    const stopping = !!k.moment && STOPPING.includes(k.moment);
    const stop = !!k.stop || !!k.ride || stopping || (actor && (i === 0 || i === ks.length - 1)) || samePlace(ks[i - 1], k) || samePlace(k, ks[i + 1]);
    pts.push({ u, x: k.x, z: k.z, l: k.lift ?? 0, stop });
    const next = i + 1 < ks.length ? times[i + 1] : Infinity;
    if (k.ride === 'out' && next > u + BOARD_OUT + 1e-3) pts.push({ u: u + BOARD_OUT, x: k.x, z: k.z, l: k.lift ?? 0, stop: true });
    // (stood there at least as long as the moment takes)
    const least = stopping ? MOMENT_IN[k.moment!] + MOMENT_OUT[k.moment!] : 0;
    if (least && next > u + least + 1e-3 && !samePlace(k, ks[i + 1])) pts.push({ u: u + least, x: k.x, z: k.z, l: k.lift ?? 0, stop: true });
  });
  const us = pts.map((q) => q.u);
  const stops = pts.some((q) => q.stop) ? pts.map((q) => q.stop) : undefined;
  const xs = pts.map((q) => q.x);
  const zs = pts.map((q) => q.z);
  const ls = pts.map((q) => q.l);
  const at = (u: number): [number, number] => [spline(us, xs, u, stops), spline(us, zs, u, stops)];
  const lift = (u: number) => spline(us, ls, u, stops);
  /** Its heading at `u`: along its way, else the way it went last (or goes next), else the way it faces */
  const heading = (u: number) => {
    for (const span of [PH, 0.25]) {
      const a = at(u - span);
      const b = at(u + span);
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) > STILL * 2 * span) return Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
    }
    // (stopped: the way it came, looking back only, so it turns as it sets off again and not seconds before)
    for (const span of [1, 3]) {
      const a = at(u - span);
      const b = at(u);
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) > STILL * span) return Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
    }
    // (standing a while: the way its last stretch before here went, else the way its next goes, else the way it faces)
    let i = 0;
    while (i + 1 < ks.length && times[i + 1] <= u) i++;
    const dirOf = (j: number) => {
      const a = ks[j - 1];
      const b = ks[j];
      return Math.hypot(b.x - a.x, b.z - a.z) > 0.01 ? Math.atan2(-(b.z - a.z), b.x - a.x) : null;
    };
    for (let j = i; j >= 1; j--) {
      const d = dirOf(j);
      if (d !== null) return d;
    }
    for (let j = i + 1; j < ks.length; j++) {
      const d = dirOf(j);
      if (d !== null) return d;
    }
    return p.face ?? 0;
  };
  const speed = (u: number) => {
    const a = at(u - PH);
    const b = at(u + PH);
    return Math.hypot(b[0] - a[0], b[1] - a[1]) / (2 * PH);
  };
  return { times, at, lift, heading, speed };
}

/** Where a prop is `t` seconds into the film */
export function propAt(f: Film, p: Prop, t: number): PropPose {
  // (at the wheel he's where his car is)
  const r = rideAt(f, p, t);
  if (r?.phase === 'seated') return propAt(f, r.car, t);
  const tr = track(f, p);
  const u = cityPace(f, t);
  const [x, z] = tr.at(u);
  // (the boat on the water; anything else on the ground, or as high over it as its keys say)
  const y = p.kind === 'boat' && inWater(x, z) ? WATER_Y : groundUnder(x, z) + tr.lift(u);
  const yaw = tr.heading(u);
  const speed = tr.speed(u);
  const turn = speed > STILL ? wrap(tr.heading(u + PH) - tr.heading(u - PH)) / (2 * PH) / speed : 0;
  const accel = (tr.speed(u + PH) - tr.speed(u - PH)) / (2 * PH);
  // (its pitch over the ground: the ground a metre ahead against a metre behind; a drone's flight level)
  const fx = Math.cos(yaw);
  const fz = -Math.sin(yaw);
  let pitch = p.kind === 'car' || p.kind === 'bike' || p.kind === 'kart' ? Math.atan2(groundUnder(x + fx, z + fz) - groundUnder(x - fx, z - fz), 2) : 0;
  // (an aircraft's nose up into its climb, down into its dive; a helicopter's down as it goes and speeds up, up as
  // it slows, Phase 4c, whatever it climbs)
  if (p.kind === 'plane' && HOVERS.includes(p.model as PlaneId)) pitch = Math.max(-HOVER_TIP, Math.min(HOVER_FLARE, -(speed * HOVER_PITCH + accel * HOVER_PUSH)));
  else if (p.kind === 'plane') {
    const ya = tr.at(u - PH);
    const yb = tr.at(u + PH);
    const climb = (groundUnder(yb[0], yb[1]) + tr.lift(u + PH) - groundUnder(ya[0], ya[1]) - tr.lift(u - PH)) / (2 * PH);
    pitch = Math.max(-0.4, Math.min(0.4, Math.atan2(climb, Math.max(speed, 4))));
  }
  // (an aircraft in the air banks into its turns, as a bike leans; a helicopter half as far, and no more than
  // `HOVER_BANK`: Phase 4c)
  let roll = 0;
  if (p.kind === 'plane' && tr.lift(u) > PLANE_AIR) {
    const hover = HOVERS.includes(p.model as PlaneId);
    const most = hover ? HOVER_BANK : PLANE_BANK;
    roll = Math.max(-most, Math.min(most, -Math.atan((speed * speed * turn) / G_TILES) * (hover ? 0.5 : 1)));
  }
  return { x, y, z, yaw, pitch, roll, speed, turn, accel };
}

/** How far (metres) a prop has gone along its path `t` seconds into the film (for its wheels' turning) */
export function propDistance(f: Film, p: Prop, t: number) {
  const tr = track(f, p);
  const u = cityPace(f, t);
  const u0 = tr.times[0];
  if (u <= u0) return 0;
  const n = Math.min(4000, Math.ceil((u - u0) / 0.05));
  let d = 0;
  let prev = tr.at(u0);
  for (let i = 1; i <= n; i++) {
    const q = tr.at(u0 + ((u - u0) * i) / n);
    d += Math.hypot(q[0] - prev[0], q[1] - prev[1]);
    prev = q;
  }
  return d;
}

// ----- Degen on screen (Phase 4) -----

/**
 * When Degen (a prop of an actor's kind) is on screen: from the start of the shot his first key is in to the end of
 * the shot his last key is in (a key on a cut is the later shot's first moment, or the earlier's last), so he's on his
 * mark as a shot opens and stays to its end. Seen in some shots only (`Prop.only`), in those and no others, his path
 * running on before and after them. Anything else is there all through.
 */
export function actorSpan(f: Film, p: Prop): [number, number] {
  const len = filmLength(f);
  if (!isActor(p) || !p.keys.length) return [0, len];
  if (p.only) {
    let from = -1;
    let to = 0;
    let t = 0;
    for (const s of f.shots) {
      if (p.only.includes(s.id)) {
        if (from < 0) from = t;
        to = t + s.dur;
      } else if (from >= 0) break;
      t += s.dur;
    }
    if (from >= 0) return [from, to];
  }
  const a = shotAt(f, p.keys[0].at);
  const lk = p.keys[p.keys.length - 1];
  // (at a car's wheel at the end of his path, he's in it to the end of the film)
  if (p.kind === 'degen' && (lk.ride === 'in' || lk.ride === 'wheel')) return [a.start, len];
  const b = shotAt(f, Math.max(0, lk.at - 1e-4));
  return [a.start, Math.max(b.start + b.shot.dur, a.start)];
}

/** Whether a prop is on screen `t` seconds into the film (the film's very end counts as its last shot's) */
export function onScreen(f: Film, p: Prop, t: number) {
  const [a, b] = actorSpan(f, p);
  // (cut in and out with the camera, to the frame: the shot on screen says)
  if (isActor(p) && p.only && t > a - 1e-6 && t < b + 1e-6) return p.only.includes(shotAt(f, t).shot.id);
  return t >= a - 1e-9 && (t < b - 1e-9 || (t >= b - 1e-9 && b >= filmLength(f) - 1e-9 && t <= b + 1e-9));
}

/** Two of Degen (or of a co-star: Phase 4e) on screen at once: which two, from when to when */
export function actorsTwice(f: Film): [string, string, number, number][] {
  const out: [string, string, number, number][] = [];
  const as = (f.props ?? []).filter(isActor);
  for (let i = 0; i < as.length; i++)
    for (let j = i + 1; j < as.length; j++) {
      if (whoOf(as[i]) !== whoOf(as[j])) continue;
      const [a0, a1] = actorSpan(f, as[i]);
      const [b0, b1] = actorSpan(f, as[j]);
      const from = Math.max(a0, b0);
      const to = Math.min(a1, b1);
      if (to - from > 1e-6) out.push([as[i].id, as[j].id, from, to]);
    }
  return out;
}

/** The act Degen is doing at `t` (the last key with one at or before it), and for how long of the city's time since its key */
export function actAt(f: Film, p: Prop, t: number): { act: Act; since: number } | null {
  if (p.kind !== 'degen') return null;
  for (let i = p.keys.length - 1; i >= 0; i--) {
    const k = p.keys[i];
    if (k.at > t + 1e-9) continue;
    if (k.act) return { act: k.act, since: cityPace(f, t) - cityPace(f, k.at) };
  }
  return null;
}

/** A prop's pose on the city's own clock (`cityPace()`), for what steps along with it (the actor's motion capture) */
export function propPace(f: Film, p: Prop) {
  const tr = track(f, p);
  return (u: number) => {
    const [x, z] = tr.at(u);
    return { x, y: groundUnder(x, z) + tr.lift(u), z, yaw: tr.heading(u), speed: tr.speed(u) };
  };
}

// ----- Degen and a car, Degen flying (Phase 4b) -----

/** Whether he can get into a car of the film's: one of yours, with a door to get in by */
export const canRide = (c: Prop) => c.kind === 'car' && RIDE_CARS.includes(c.model as PropCar) && !!inWorld(c.model as PlayerCar).door;

/** The car his `i`th key gets him out of (the one he got into or was at the wheel of last), else null */
function rideCar(f: Film, p: Prop, i: number): Prop | null {
  for (let j = i - 1; j >= 0; j--) {
    const k = p.keys[j];
    if (k.ride === 'out') return null;
    if (k.ride === 'in' || k.ride === 'wheel') {
      const c = f.props?.find((x) => x.id === k.car);
      return c && canRide(c) ? c : null;
    }
  }
  return null;
}

/** Degen with a car at a moment: getting in, at its wheel, or getting out; the city's seconds since that key; which door (0 the driver's, 1 the passenger's) */
export interface RideNow {
  car: Prop;
  phase: 'in' | 'seated' | 'out';
  since: number;
  side: 0 | 1;
  /** The key it's from */
  key: number;
}

/** Degen with a car `t` seconds into the film (his last key with a ride at or before it), else null: he's on foot */
export function rideAt(f: Film, p: Prop, t: number): RideNow | null {
  if (p.kind !== 'degen') return null;
  for (let i = p.keys.length - 1; i >= 0; i--) {
    const k = p.keys[i];
    if (k.at > t + 1e-9 || !k.ride) continue;
    const since = cityPace(f, t) - cityPace(f, k.at);
    if (k.ride === 'out') {
      const car = rideCar(f, p, i);
      if (!car || since >= BOARD_OUT) return null;
      return { car, phase: 'out', since, side: sideOf(f, car, k), key: i };
    }
    const car = f.props?.find((x) => x.id === k.car);
    if (!car || !canRide(car)) return null;
    if (k.ride === 'wheel') return { car, phase: 'seated', since, side: 0, key: i };
    return { car, phase: since < BOARD_IN ? 'in' : 'seated', since, side: sideOf(f, car, k), key: i };
  }
  return null;
}

/** The car's way in at `t` from a point (`fx`, `fz`): by the door on that side (moments.ts `carMark()`: where he stands, facing, his hand to the handle, the seat) */
export function doorSpot(f: Film, car: Prop, t: number, fx: number, fz: number): Mark | null {
  if (!canRide(car)) return null;
  const q = propAt(f, car, t);
  const model = car.model as PlayerCar;
  const n = inWorld(model);
  if (!n.door) return null;
  return carMark({ x: q.x, z: q.z, yaw: q.yaw, W: CARS[model].W }, { hip: n.hip, door: n.door }, fx, fz, q.y, FIGURE_SCALE);
}

/** Which side of the car a key of his is (0 its left, the driver's door) */
function sideOf(f: Film, car: Prop, k: PropKey): 0 | 1 {
  const q = propAt(f, car, k.at);
  return (k.x - q.x) * Math.sin(q.yaw) + (k.z - q.z) * Math.cos(q.yaw) >= 0 ? 1 : 0;
}

/** A door opening or shutting (the city's seconds, carride.ts `DOOR_T`); how long after he's in it shuts; open getting out */
export const DOOR_T = 0.35;
const DOOR_SHUT = 0.3;
const DOOR_OUT = 0.9;
/** Getting in, the door swings as his hand comes to its handle (walk.ts `HAND_ON` of the way to the seat) */
const DOOR_HAND = 0.35 * BOARD_IN;

/** How far open (0 shut, 1 open: before its easing) the door he uses is `t` seconds into the film, else null (none of his) */
export function doorAt(f: Film, p: Prop, t: number): { car: Prop; side: 0 | 1; k: number } | null {
  if (p.kind !== 'degen') return null;
  const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
  for (let i = p.keys.length - 1; i >= 0; i--) {
    const k = p.keys[i];
    if (k.at > t + 1e-9 || !k.ride) continue;
    if (k.ride === 'wheel') return null;
    const car = k.ride === 'out' ? rideCar(f, p, i) : f.props?.find((x) => x.id === k.car);
    if (!car || !canRide(car)) return null;
    const since = cityPace(f, t) - cityPace(f, k.at);
    const side = sideOf(f, car, k);
    // (in: open as the hand lands, shut a beat after he's sat; out: open at once, shut once he's clear)
    const open = k.ride === 'in' ? clamp01((since - DOOR_HAND) / DOOR_T) : clamp01(since / DOOR_T);
    const shutFrom = k.ride === 'in' ? Math.max(BOARD_IN, DOOR_HAND + DOOR_T) + DOOR_SHUT : DOOR_OUT;
    const shut = clamp01((since - shutFrom) / DOOR_T);
    return { car, side, k: Math.min(open, 1 - shut) };
  }
  return null;
}

// ----- Moments on foot (Phase 4d) -----

/**
 * How long of the city's time (from, to) Degen's moment on key `i` lasts: a door, a pick and a put as long as they
 * take; a look, a sit and a lean as long as he stands there (to the end if he never moves on); a jump its time in the
 * air; a vault till his next key (its landing)
 */
export function momentSpan(f: Film, p: Prop, i: number): [number, number] {
  const ks = p.keys;
  const k = ks[i];
  const m = k.moment!;
  const u0 = cityPace(f, k.at);
  if (m === 'jump') return [u0, u0 + JUMP_T];
  if (m === 'vault') return [u0, i + 1 < ks.length ? cityPace(f, ks[i + 1].at) : u0];
  let j = i;
  while (j + 1 < ks.length && samePlace(ks[j], ks[j + 1])) j++;
  const next = j + 1 < ks.length ? cityPace(f, ks[j + 1].at) : Infinity;
  const least = u0 + MOMENT_IN[m] + MOMENT_OUT[m];
  if (!LASTING.includes(m)) return [u0, Math.min(least, next)];
  if (next === Infinity) return [u0, Infinity];
  return [u0, Math.max(cityPace(f, ks[j].at), Math.min(least, next))];
}

/** Degen's moment at `t`: on which key, how far into it and how long it lasts (the city's seconds), else null */
export interface MomentNow {
  i: number;
  moment: FilmMoment;
  key: PropKey;
  since: number;
  len: number;
}
export function momentAt(f: Film, p: Prop, t: number): MomentNow | null {
  if (p.kind !== 'degen') return null;
  const u = cityPace(f, t);
  for (let i = p.keys.length - 1; i >= 0; i--) {
    const k = p.keys[i];
    if (k.at > t + 1e-9 || !k.moment) continue;
    const [a, b] = momentSpan(f, p, i);
    return u <= b + 1e-9 ? { i, moment: k.moment, key: k, since: u - a, len: b - a } : null;
  }
  return null;
}

/** His crates (Phase 4d): each picked up on one key and put down on another (null: he keeps it), in order */
export function crates(p: Prop): [number, number | null][] {
  const out: [number, number | null][] = [];
  let held: number | null = null;
  p.keys.forEach((k, i) => {
    if (k.moment === 'pick' && held === null && k.on) held = i;
    else if (k.moment === 'put' && held !== null && k.on) {
      out.push([held, i]);
      held = null;
    }
  });
  if (held !== null) out.push([held, null]);
  return out;
}

/** Whether he has a crate in his hands at `t`, walking with it (between a pick's clip and the next put's) */
export function carryingAt(f: Film, p: Prop, t: number): boolean {
  const u = cityPace(f, t);
  for (const [a, b] of crates(p)) {
    if (u < momentSpan(f, p, a)[1] - 1e-9) continue;
    if (b === null || u < cityPace(f, p.keys[b].at)) return true;
  }
  return false;
}

/** The bench a sit at (x, z) is on: the nearest within `BENCH_NEAR`, else none */
export function benchNear(x: number, z: number): { x: number; z: number; ry: number } | null {
  let best: { x: number; z: number; ry: number } | null = null;
  let bd = BENCH_NEAR;
  for (const b of BENCHES) {
    const d = Math.hypot(b.x - x, b.z - z);
    if (d < bd) (bd = d), (best = b);
  }
  return best;
}

/**
 * Who a fist bump or a high five (Phase 4g) on key `k` is with, if they're there for it: the other actor on foot, a key
 * of theirs the same moment on, doing it back, `PAIR_GAP` off (null: no one)
 */
export function pairOf(f: Film, p: Prop, k: PropKey): Prop | null {
  const m = k.moment;
  if (!isPaired(m)) return null;
  const o = f.props?.find((x) => x.id === k.lookAt);
  if (!o || o === p || o.kind !== 'degen') return null;
  const b = o.keys.find((q) => Math.abs(q.at - k.at) < 0.02 && q.moment === m && q.lookAt === p.id);
  return b && Math.abs(Math.hypot(b.x - k.x, b.z - k.z) - PAIR_GAP[m]) < 0.04 ? o : null;
}

/** What's wrong with his moments: at nothing, a crate put with none in his hands or picked with one, a sit with no bench off the ground, a vault over nothing */
export function momentProblems(f: Film, p: Prop): { at: number; why: string }[] {
  if (p.kind !== 'degen') return [];
  const out: { at: number; why: string }[] = [];
  let held = false;
  p.keys.forEach((k, i) => {
    const m = k.moment;
    if (!m) return;
    if (AT_THINGS.includes(m) && !k.on && !(m === 'look' && k.lookAt)) out.push({ at: k.at, why: 'a moment at nothing' });
    // (the other's laid key is the first one's to answer for)
    if (isPaired(m) && !k.along) {
      const o = pairOf(f, p, k);
      const done = cityPace(f, k.at) + MOMENT_IN[m];
      const leaves = (q: Prop) => q.keys.some((x, j) => x.at > k.at + 0.02 && cityPace(f, x.at) < done && !samePlace(x, q.keys[j - 1]));
      if (!o) out.push({ at: k.at, why: m === 'bump' ? 'no one there to fist bump' : 'no one there to high five' });
      else if (leaves(p) || leaves(o)) out.push({ at: k.at, why: 'one of them walks off too soon' });
    }
    if (m === 'pick' && k.on) {
      if (held) out.push({ at: k.at, why: 'a crate picked up with one in his hands' });
      held = true;
    }
    if (m === 'put' && k.on) {
      if (!held) out.push({ at: k.at, why: 'a crate put down with none in his hands' });
      held = false;
    }
    if (m === 'sit' && k.on && !benchNear(k.on[0], k.on[2]) && k.on[1] - groundUnder(k.on[0], k.on[2]) > SIT_OFF) out.push({ at: k.at, why: 'no bench to sit on' });
    if (m === 'vault' && (!k.over || i + 1 >= p.keys.length)) out.push({ at: k.at, why: 'nothing low ahead to vault' });
  });
  return out;
}

/** His jumps' take-offs (the city's time) */
export const jumpsOf = (f: Film, p: Prop) => (p.kind !== 'degen' ? [] : p.keys.filter((k) => k.moment === 'jump').map((k) => cityPace(f, k.at)));
/** How high off his path he is `a` of the city's seconds after a take-off, and his speed up (null: on the ground) */
export function jumpArc(a: number): { y: number; vy: number } | null {
  if (!(a >= 0 && a < JUMP_T)) return null;
  return { y: FILM_JUMP.v * a - (FILM_JUMP.g * a * a) / 2, vy: FILM_JUMP.v - FILM_JUMP.g * a };
}
/** Off the ground at `u` (the city's time), from any of `jumps` */
export function airAt(jumps: number[], u: number) {
  for (const s of jumps) {
    const j = jumpArc(u - s);
    if (j) return j;
  }
  return null;
}

/** What a look on key `k` is at `t` (Phase 4e: a co-star where they are then, at their eyes; else the thing clicked) */
export function lookTarget(f: Film, k: PropKey, t: number): { x: number; y: number; z: number } | null {
  if (k.lookAt) {
    const o = f.props?.find((x) => x.id === k.lookAt);
    if (o && isActor(o)) {
      const q = propAt(f, o, t);
      return { x: q.x, y: q.y + (o.kind === 'degen' && rideAt(f, o, t)?.phase !== 'seated' ? EYE_UP : RIDER_UP), z: q.z };
    }
  }
  return k.on ? { x: k.on[0], y: k.on[1], z: k.on[2] } : null;
}

/** Where someone walking with `lead` (Phase 4e) is `t` seconds into the film: at its side (its left: three's -z facing +x), or where it was a moment before */
export function withSpot(f: Film, lead: Prop, side: WithSide, t: number): { x: number; z: number; still: boolean } {
  if (side === 'behind') {
    const t0 = lead.keys[0]?.at ?? 0;
    const q = propAt(f, lead, Math.max(t0, t - WITH_LAG));
    return { x: q.x, z: q.z, still: propAt(f, lead, t).speed < STILL };
  }
  const q = propAt(f, lead, t);
  const s = side === 'left' ? WITH_GAP : -WITH_GAP;
  return { x: q.x - Math.sin(q.yaw) * s, z: q.z - Math.cos(q.yaw) * s, still: q.speed < STILL };
}

/** Whether `lead`, or whoever they walk with, and whoever that one walks with..., walks with `id` (a ring of walks with) */
export function withRing(f: Film, id: string, lead: string): boolean {
  const seen = new Set<string>();
  const todo = [lead];
  while (todo.length) {
    const x = todo.pop()!;
    if (x === id) return true;
    if (seen.has(x)) continue;
    seen.add(x);
    for (const k of f.props?.find((q) => q.id === x)?.keys ?? []) if (k.with) todo.push(k.with.id);
  }
  return false;
}
