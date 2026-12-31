/*
 * Director's mode's rules (docs/film-plan.md Phase 3, docs/guide/film.md;
 * DOM-free, tested in tests/film.test.ts): the edits the editor
 * (directorui.ts, `?director`) makes to a film, each giving a new film and
 * leaving the old one as it was, so the editor can step back. A shot is cut
 * from where the camera stands; keys are put down where the camera is at the
 * playhead (in a followed thing's own frame, for a following shot); a shot's
 * length changes with its keys and cards stretched to fit. The films the
 * owner makes are kept in this browser (`FILMS_KEY`, in the save's backup),
 * read back through `cleanFilms()`, and copied out as code for films.ts
 * (`filmSource()`), where the trailer is.
 */
import { ACTS, actorsTwice, isPaired, PAIR_GAP, pairOf, type PairMoment, WHO, CREW_SCENES, type CrewScene, AT_THINGS, CO_STARS, WHO_NAMES, EYE_UP, WITH_LAG, WITH_SIDES, whoOf, withRing, withSpot, type Who, type WithSide, benchNear, BOARD_IN, FILM_MOMENTS, LASTING, MOMENT_IN, MOMENT_OUT, momentProblems, STOPPING, type FilmMoment, type FilmOver, canRide, cityPace, actionClash, ACTION_KINDS, ACTION_NAMES, type ActionKind, DOOR_T, doorSpot, filmLength, filmProblems, fightClash, fromFrame, isActor, PAINTED, propAt, PROP_KINDS, PROP_MODELS, rideAt, RIDES, shotAt, type Act, type Ride, type Cam, type CamKey, type Card, type Ease, type Film, type Follow, type Prop, type PropKey, type PropKind, type PropModel, type Shot, type SkyTime, type Subject, type SubjectPose, type V3 } from './film';
import { layCrew } from './filmcrew';
import { CAR_PAINTS, PLAYER_KARTS, type KartId, type PaintId, type PlaneId } from './vehicleids';
import { GAITS } from './movesim';
import { cleanLook, type CharacterId, type Look } from '../net/profile-data';
import { groundUnder } from './freecam';
import { WALL_INNER } from './wall';
import { inWater, WATER_Y } from './river';
import { benchMark, counterMark, crateMark, doorMark } from './moments';
import { overAhead, overLand, staged } from './vault';
import type { Box } from './solids';
import { BOT_LEVELS, type BotLevel } from './catalog';
import { FIGHT_STYLES, nextSeed, RING_WHO, ringFraming, SEEDS, type FilmFight, type RingWho } from './filmfight';
import type { StyleId } from './fight-moves';
import { RANGE_GUNS, RANGE_MARK, RANGE_WHO, rangeFraming, type FilmRange, type RangeWho } from './filmrange';
import type { WeaponId } from './combat-sim';
import { RACE_COURSES, RACE_MOST, RACE_WHO, raceFraming, raceRun, trackside, type FilmRace, type RaceWho } from './filmrace';
import type { Course2Id } from './kartcircuit2';
import type { RowStage } from './rowstage';
import { inRow, ROW_Y } from './tallowrow';

/** A framing to ride with a thing from (Follow it): where the camera is and what it looks at, in the thing's own frame
 * (forward, up, right) */
export interface Framing {
  pos: V3;
  target: V3;
  /** Where it ends at the shot's end, for a framing that moves (Pass: from ahead of it to behind it as it goes by) */
  to?: { pos: V3; target: V3 };
  /** Leaning with it, its pitch and bank (an aircraft's Cockpit: film.ts `Follow.lean`) */
  lean?: boolean;
}
/** A pass-by: from `ahead` in front of it to as far behind, `side` off to its right, `up` high, looking at `at` */
const pass = (ahead: number, up: number, side: number, at: number): Framing => ({
  pos: [ahead, up, side],
  target: [0, at, 0],
  to: { pos: [-ahead, up, side], target: [0, at, 0] },
});
/**
 * The framings each kind can be followed from (Phase 4c), Chase first: behind and over it, as Follow it always did; the
 * rest beside it, ahead of it looking back, low, through a window, from above, high and wide, low behind it, or a
 * pass-by (from ahead of it to behind it over the shot)
 */
export const FRAMES: Record<PropKind, readonly [string, Framing][]> = {
  car: [
    ['Chase', { pos: [-7, 2.6, 0], target: [4, 0.9, 0] }],
    ['Side', { pos: [0, 1, 4.5], target: [0, 0.6, 0] }],
    ['Front', { pos: [6, 1.2, 0.8], target: [0, 0.6, 0] }],
    ['Low', { pos: [1.2, 0.25, 1.6], target: [4, 0.3, 0] }],
    ['Window', { pos: [0.5, 0.9, -2.2], target: [0.1, 0.7, 0] }],
    ['Over', { pos: [-3, 9, 0], target: [2, 0, 0] }],
    ['High', { pos: [-14, 12, 6], target: [3, 0, 0] }],
    ['Pass', pass(10, 0.8, 2.6, 0.6)],
    ['Rear', { pos: [-3.5, 0.3, 0.8], target: [2, 0.5, 0] }],
  ],
  drone: [
    ['Chase', { pos: [-4, 1.2, 0], target: [3, -0.2, 0] }],
    ['Side', { pos: [0, 0.6, 3.5], target: [0, 0, 0] }],
    ['Front', { pos: [4, 0.5, 0.5], target: [0, 0, 0] }],
    ['High', { pos: [-8, 8, 4], target: [2, 0, 0] }],
    ['Pass', pass(6, 0.3, 2, 0)],
    ['Rear', { pos: [-3, 0.2, 0.6], target: [2, 0, 0] }],
  ],
  degen: [
    ['Chase', { pos: [-2.4, 1.2, 0.7], target: [1.6, 0.65, 0] }],
    ['Close', { pos: [1.2, 0.8, 0.3], target: [0, 0.74, 0] }],
    ['Side', { pos: [0.3, 0.7, 2.4], target: [0.3, 0.55, 0] }],
    ['Front', { pos: [3, 0.9, 0], target: [0, 0.6, 0] }],
    ['Low', { pos: [1.8, 0.15, 0.9], target: [0, 0.6, 0] }],
    ['High', { pos: [-6, 6, 3], target: [1, 0.4, 0] }],
    ['Pass', pass(3, 0.7, 1.6, 0.6)],
    ['Rear', { pos: [-1.6, 0.2, 0.5], target: [1, 0.7, 0] }],
  ],
  bike: [
    ['Chase', { pos: [-4, 1.5, 0], target: [3, 0.6, 0] }],
    ['Side', { pos: [0, 0.8, 3], target: [0, 0.6, 0] }],
    ['Front', { pos: [4, 1, 0.5], target: [0, 0.7, 0] }],
    ['Low', { pos: [1, 0.2, 1.2], target: [4, 0.4, 0] }],
    ['High', { pos: [-9, 8, 4], target: [2, 0.4, 0] }],
    ['Pass', pass(6, 0.7, 2, 0.6)],
    ['Rear', { pos: [-2.5, 0.25, 0.6], target: [2, 0.6, 0] }],
  ],
  kart: [
    ['Chase', { pos: [-4, 1.4, 0], target: [3, 0.4, 0] }],
    ['Side', { pos: [0, 0.6, 3], target: [0, 0.4, 0] }],
    ['Front', { pos: [4, 0.8, 0.5], target: [0, 0.4, 0] }],
    ['Low', { pos: [1, 0.15, 1], target: [4, 0.25, 0] }],
    ['High', { pos: [-9, 7, 4], target: [2, 0.3, 0] }],
    ['Pass', pass(5, 0.5, 1.8, 0.4)],
    ['Rear', { pos: [-2.2, 0.18, 0.5], target: [2, 0.35, 0] }],
  ],
  boat: [
    ['Chase', { pos: [-6.5, 2.4, 0], target: [4, 0.6, 0] }],
    ['Side', { pos: [0, 1.2, 6], target: [0, 0.6, 0] }],
    ['Front', { pos: [7, 1.5, 1], target: [0, 0.8, 0] }],
    ['Over', { pos: [-3, 10, 0], target: [2, 0, 0] }],
    ['High', { pos: [-14, 12, 6], target: [3, 0, 0] }],
    ['Pass', pass(9, 1.1, 3.5, 0.6)],
    ['Rear', { pos: [-4, 0.5, 1], target: [3, 0.6, 0] }],
  ],
  plane: [
    ['Chase', { pos: [-15, 4.5, 0], target: [9, 1, 0] }],
    ['Side', { pos: [0, 1.5, 14], target: [0, 0, 0] }],
    ['Front', { pos: [18, 2, 3], target: [0, 0, 0] }],
    ['Cockpit', { pos: [1.5, 1.3, 0], target: [20, 0.5, 0] }],
    ['Over', { pos: [-6, 12, 0], target: [6, 0, 0] }],
    ['High', { pos: [-30, 25, 12], target: [6, 0, 0] }],
    ['Pass', pass(25, 1, 9, 0)],
    ['Rear', { pos: [-12, 0.3, 2], target: [6, 1, 0] }],
  ],
};
/**
 * Each aircraft's Cockpit (Phase 4c): the eye just over its canopy's roof, behind its nose (forward and up from its
 * middle and its feet, tiles: measured off aircraft.ts's models), and how far it looks down (radians), so the nose and
 * the canopy's front are along the bottom of the picture
 */
export const COCKPITS: Readonly<Record<PlaneId, readonly [number, number, number]>> = {
  prop: [0.4, 2.15, 0.17],
  bizjet: [2.5, 2.25, 0.17],
  heli: [0.5, 2.4, 0.3],
  fighter: [2.4, 2.45, 0.17],
  chopper: [1.7, 2.85, 0.3],
};
/** How far ahead the Cockpit looks (tiles) */
const COCKPIT_LOOK = 12;
/** An aircraft's Cockpit framing, by model */
export function cockpitFraming(model: PlaneId): Framing {
  const [x, y, down] = COCKPITS[model];
  return { pos: [x, y, 0], target: [x + COCKPIT_LOOK, r2(y - COCKPIT_LOOK * Math.tan(down)), 0], lean: true };
}
/** The framing called `name` for a kind (and model: an aircraft's Cockpit is its own), or its chase when there's none by
 * that name */
export function framing(kind: PropKind, name?: string, model?: PropModel): Framing {
  if (kind === 'plane' && name === 'Cockpit') return cockpitFraming((model ?? 'prop') as PlaneId);
  return (FRAMES[kind].find(([n]) => n === name) ?? FRAMES[kind][0])[1];
}

/** Where the owner's films are kept in this browser (in the save's backup: backup.ts) */
export const FILMS_KEY = 'degen-city-films-v1';
/** The most films kept, and shots, keys and cards in one */
export const MAX_FILMS = 40;
export const MAX_SHOTS = 60;
export const MAX_KEYS = 24;
export const MAX_CARDS = 6;
/** The longest a shot can be (seconds) */
export const MAX_DUR = 60;
/** A new shot's length */
export const NEW_DUR = 4;
/** Two keys closer than this (seconds) are the same key */
export const SAME_KEY = 0.05;
/** Words on a card at most */
export const MAX_TEXT = 40;
/** The most things a film has of its own, and keys on one's path */
export const MAX_PROPS = 8;
export const MAX_PROP_KEYS = 60;

/** Where the camera stands: what the editor reads from the free camera */
export interface CamNow {
  pos: V3;
  target: V3;
  fov: number;
  /** Tilt (degrees) */
  roll?: number;
}

const r2 = (v: number) => Math.round(v * 100) / 100;
const r3 = (v: V3): V3 => [r2(v[0]), r2(v[1]), r2(v[2])];
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** A point in the world in a followed thing's frame ([ahead, up, to its right]): the other way from film.ts `fromFrame()` */
export function toFrame(p: SubjectPose, w: V3, lean = false): V3 {
  const fx = Math.cos(p.yaw);
  const fz = -Math.sin(p.yaw);
  const dx = w[0] - p.x;
  const dz = w[2] - p.z;
  const o: V3 = [fx * dx + fz * dz, w[1] - p.y, -fz * dx + fx * dz];
  if (!lean) return o;
  // (its pitch undone, then its bank: film.ts `leanBy()` backwards)
  const q = p.pitch ?? 0;
  const r = p.roll ?? 0;
  const x = o[0] * Math.cos(q) + o[1] * Math.sin(q);
  const y1 = -o[0] * Math.sin(q) + o[1] * Math.cos(q);
  return [x, y1 * Math.cos(r) + o[2] * Math.sin(r), -y1 * Math.sin(r) + o[2] * Math.cos(r)];
}

/**
 * A shot given something else to follow (or nothing, or the same thing ridden or aimed at instead): its keys put in the
 * new thing's frame so the camera stays where it was at the moment the editor is at (`was`: where the old thing is
 * then, `now`: where the new one is)
 */
export function refollow(f: Film, i: number, follow: Follow | undefined, was: SubjectPose | null, now: SubjectPose | null): Film {
  const s = f.shots[i];
  if (!s) return f;
  const old = s.follow;
  const keys = s.keys.map((k) => {
    const was2 = !!old?.lean && old.how === 'ride';
    const now2 = !!follow?.lean && follow.how === 'ride';
    const wp = old?.how === 'ride' && was ? fromFrame(was, k.pos, was2) : k.pos;
    const wt = old && was ? fromFrame(was, k.target, was2) : k.target;
    return { ...k, pos: r3(follow?.how === 'ride' && now ? toFrame(now, wp, now2) : wp), target: r3(follow && now ? toFrame(now, wt, now2) : wt) };
  });
  return setShot(f, i, { follow, keys });
}

/** A key from where the camera is, for a shot (in its followed thing's frame where it follows one, `pose` where that is) */
export function keyFrom(f: Film, shot: Shot, at: number, cam: CamNow, pose: SubjectPose | null): CamKey {
  let pos = cam.pos;
  let target = cam.target;
  if (shot.follow && pose) {
    const lean = shot.follow.how === 'ride' && !!shot.follow.lean;
    if (shot.follow.how === 'ride') pos = toFrame(pose, pos, lean);
    target = toFrame(pose, target, lean);
  }
  const k: CamKey = { at: r2(at), pos: r3(pos), target: r3(target) };
  const fov = r2(clamp(cam.fov, 15, 90));
  if (Math.abs(fov - f.fov) > 0.05) k.fov = fov;
  const roll = r2(clamp(cam.roll ?? 0, -90, 90));
  if (Math.abs(roll) >= 0.05) k.roll = roll;
  return k;
}

const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
/** A copy of a film to edit (as another, with its own id and name) */
export function copyFilm(f: Film, id = f.id, name = f.name): Film {
  return { ...copy(f), id, name };
}

/** An id not yet taken: the base, else the base with a number */
export function freeId(base: string, taken: Iterable<string>) {
  const set = new Set(taken);
  const b = base.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '') || 'shot';
  if (!set.has(b)) return b;
  for (let i = 2; ; i++) if (!set.has(`${b}-${i}`)) return `${b}-${i}`;
}

/** A new film of one still shot from where the camera stands */
export function newFilm(id: string, cam: CamNow): Film {
  const f: Film = { id, name: 'New film', night: true, bars: true, fov: r2(clamp(cam.fov, 15, 90)), shots: [] };
  return addShot(f, -1, cam);
}

/** A new shot after shot `after` (-1: first), a still camera where it stands now */
export function addShot(f: Film, after: number, cam: CamNow): Film {
  if (f.shots.length >= MAX_SHOTS) return f;
  const id = freeId('shot', f.shots.map((s) => s.id));
  const shot: Shot = { id, name: `Shot ${f.shots.length + 1}`, dur: NEW_DUR, keys: [] };
  shot.keys = [keyFrom(f, shot, 0, cam, null)];
  const shots = [...f.shots];
  const at = clamp(after + 1, 0, shots.length);
  shots.splice(at, 0, shot);
  return retimeProps({ ...f, shots }, startOf(f, at), 0, NEW_DUR);
}

/** Where shot `i` starts in the film (seconds) */
const startOf = (f: Film, i: number) => f.shots.slice(0, i).reduce((t, s) => t + s.dur, 0);

/**
 * The film's things kept in step with a change of its shots: the stretch `old` seconds long from `at` is now `now`
 * long (a shot made longer or shorter, put in or taken out), so their keys in it stretch with it and those after it
 * move on or back (keys run together where a shot was taken out: the first of them stays)
 */
function retimeProps(f: Film, at: number, old: number, now: number): Film {
  if (!f.props?.length || old === now) return f;
  const map = (t: number) => (t <= at + 1e-9 ? t : t < at + old ? at + ((t - at) * now) / old : t + now - old);
  const props = f.props.map((p) => {
    const keys: PropKey[] = [];
    for (const k of p.keys) {
      const t = r2(map(k.at));
      if (!keys.length || t - keys[keys.length - 1].at >= SAME_KEY) keys.push({ ...k, at: t });
    }
    return { ...p, keys };
  });
  return { ...f, props };
}

/** The same shot again, after it */
export function dupShot(f: Film, i: number): Film {
  const s = f.shots[i];
  if (!s || f.shots.length >= MAX_SHOTS) return f;
  const shots = [...f.shots];
  shots.splice(i + 1, 0, { ...copy(s), id: freeId(s.id, f.shots.map((x) => x.id)), name: `${s.name} again` });
  return retimeProps({ ...f, shots }, startOf(f, i + 1), 0, s.dur);
}

/** A shot taken out (the last one stays: a film has one at least) */
export function removeShot(f: Film, i: number): Film {
  if (f.shots.length <= 1 || !f.shots[i]) return f;
  return seenSound(retimeProps({ ...f, shots: f.shots.filter((_, j) => j !== i) }, startOf(f, i), f.shots[i].dur, 0));
}

/** A shot moved earlier (-1) or later (+1) */
export function moveShot(f: Film, i: number, by: -1 | 1): Film {
  const j = i + by;
  if (!f.shots[i] || !f.shots[j]) return f;
  const shots = [...f.shots];
  [shots[i], shots[j]] = [shots[j], shots[i]];
  return { ...f, shots };
}

/** A shot changed */
export function setShot(f: Film, i: number, patch: Partial<Shot>): Film {
  if (!f.shots[i]) return f;
  const shots = [...f.shots];
  const s: Shot = { ...shots[i], ...patch };
  // (unset, not left undefined: the code copied out stays clean)
  for (const k of Object.keys(s) as (keyof Shot)[]) if (s[k] === undefined) delete s[k];
  shots[i] = s;
  return { ...f, shots };
}

/** A shot made longer or shorter: its keys and cards stretched to fit */
export function setDur(f: Film, i: number, dur: number): Film {
  const s = f.shots[i];
  if (!s || !(dur > 0)) return f;
  const d = r2(clamp(dur, 0.2, MAX_DUR));
  const k = d / s.dur;
  const keys = s.keys.map((x, j) => ({ ...x, at: j === s.keys.length - 1 && s.keys.length > 1 ? d : r2(x.at * k) }));
  const cards = s.cards?.map((c) => ({ ...c, from: r2(c.from * k), to: Math.min(d, r2(c.to * k)) }));
  const fades = (v: number | undefined) => (v === undefined ? undefined : Math.min(r2(v * k), d / 2));
  return retimeProps(setShot(f, i, { dur: d, keys, cards, fadeIn: fades(s.fadeIn), fadeOut: fades(s.fadeOut) }), startOf(f, i), s.dur, d);
}

/**
 * A key put down `at` seconds into shot `i` (one there already is replaced). A still shot given a key part-way gets it
 * at its end too, so the camera moves there and holds; its first key is always at 0 and its last at its end
 */
export function putKey(f: Film, i: number, key: CamKey): Film {
  const s = f.shots[i];
  if (!s) return f;
  const at = clamp(key.at, 0, s.dur);
  const k = { ...key, at: at < SAME_KEY ? 0 : s.dur - at < SAME_KEY ? s.dur : r2(at) };
  let keys = s.keys.filter((x) => Math.abs(x.at - k.at) >= SAME_KEY);
  if (keys.length >= MAX_KEYS) return f;
  keys.push(k);
  keys.sort((a, b) => a.at - b.at);
  if (keys[0].at !== 0) keys = [{ ...keys[0], at: 0 }, ...keys.slice(1)];
  if (keys.length > 1 && keys[keys.length - 1].at !== s.dur) keys.push({ ...keys[keys.length - 1], at: s.dur });
  return setShot(f, i, { keys });
}

/**
 * A key moved in time (the timeline's drag): kept between its neighbours, a frame or so clear of them; the first
 * stays at 0 and the last at the end
 */
export function moveKey(f: Film, i: number, k: number, at: number): Film {
  const s = f.shots[i];
  if (!s?.keys[k] || k === 0 || k === s.keys.length - 1) return f;
  const lo = s.keys[k - 1].at + SAME_KEY;
  const hi = s.keys[k + 1].at - SAME_KEY;
  if (!(hi > lo)) return f;
  const keys = [...s.keys];
  keys[k] = { ...keys[k], at: r2(clamp(at, lo, hi)) };
  return setShot(f, i, { keys });
}

/** How long a held key holds, unless there's less room before the next */
export const HOLD = 1;
/**
 * The camera held still on a key: a copy of it put down a while later (`HOLD`, or half the way to the next key), and
 * both stopping, so it rests between them and sets off again from rest
 */
export function holdKey(f: Film, i: number, k: number): Film {
  const s = f.shots[i];
  const key = s?.keys[k];
  if (!s || !key || s.keys.length >= MAX_KEYS) return f;
  const keys = [...s.keys];
  // (at the shot's end with no key after: the copy is the new last key, the old moved back to make room)
  if (k === s.keys.length - 1) {
    if (s.keys.length === 1) return setShot(f, i, { keys: [{ ...key, stop: true }, { ...key, at: s.dur, stop: true }] });
    const back = r2(key.at - Math.min(HOLD, (key.at - s.keys[k - 1].at) / 2));
    if (back - s.keys[k - 1].at < SAME_KEY) return f;
    keys[k] = { ...key, at: back, stop: true };
    keys.push({ ...key, stop: true });
    return setShot(f, i, { keys });
  }
  const next = s.keys[k + 1].at;
  const at = r2(Math.min(key.at + HOLD, key.at + (next - key.at) / 2));
  if (at - key.at < SAME_KEY * 2) return f;
  keys[k] = { ...key, stop: true };
  keys.splice(k + 1, 0, { ...key, at, stop: true });
  return setShot(f, i, { keys });
}

/** A key's numbers changed (not its time: `moveKey()`): a lens or tilt of `undefined` goes back to none */
export function setKey(f: Film, i: number, k: number, patch: Partial<Omit<CamKey, 'at'>>): Film {
  const s = f.shots[i];
  if (!s?.keys[k]) return f;
  const keys = [...s.keys];
  const key: CamKey = { ...keys[k], ...patch };
  if (key.fov !== undefined) key.fov = r2(clamp(key.fov, 15, 90));
  if (key.roll !== undefined) key.roll = r2(clamp(key.roll, -90, 90));
  for (const x of Object.keys(key) as (keyof CamKey)[]) if (key[x] === undefined) delete key[x];
  keys[k] = key;
  return setShot(f, i, { keys });
}

/** A key taken out (the first and last stay where they are in time: the next one in takes the place) */
export function removeKey(f: Film, i: number, k: number): Film {
  const s = f.shots[i];
  if (!s || s.keys.length <= 1 || !s.keys[k]) return f;
  const keys = s.keys.filter((_, j) => j !== k);
  if (keys[0].at !== 0) keys[0] = { ...keys[0], at: 0 };
  if (keys.length > 1 && keys[keys.length - 1].at !== s.dur) keys[keys.length - 1] = { ...keys[keys.length - 1], at: s.dur };
  return setShot(f, i, { keys });
}

/** A card added to shot `i` (`at`: where in the shot), a line of draft words until the owner gives some */
export function addCard(f: Film, i: number, at: number): Film {
  const s = f.shots[i];
  if (!s || (s.cards?.length ?? 0) >= MAX_CARDS) return f;
  const from = r2(clamp(at, 0, Math.max(0, s.dur - 0.5)));
  const card: Card = { kind: 'line', text: 'Draft', from, to: r2(Math.min(s.dur, from + 2)), place: 'low' };
  return setShot(f, i, { cards: [...(s.cards ?? []), card] });
}
export function setCard(f: Film, i: number, c: number, patch: Partial<Card>): Film {
  const s = f.shots[i];
  if (!s?.cards?.[c]) return f;
  const cards = [...s.cards];
  const card: Card = { ...cards[c], ...patch };
  if (card.text !== undefined) card.text = cleanText(card.text);
  if (card.sub !== undefined) card.sub = cleanText(card.sub);
  for (const k of Object.keys(card) as (keyof Card)[]) if (card[k] === undefined || card[k] === '') delete card[k];
  cards[c] = card;
  return setShot(f, i, { cards });
}
export function removeCard(f: Film, i: number, c: number): Film {
  const s = f.shots[i];
  if (!s?.cards?.[c]) return f;
  const cards = s.cards.filter((_, j) => j !== c);
  return setShot(f, i, { cards: cards.length ? cards : undefined });
}

/** Words for a card: one line, short */
export const cleanText = (t: string) => t.replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT);

/** What a shot can follow, by the name the editor gives it */
export function subjectFor(kind: string, near: [number, number]): Subject | undefined {
  if (kind === 'car') return { kind: 'car', near: [r2(near[0]), r2(near[1])] };
  if (kind === 'deck') return { kind: 'car', near: [r2(near[0]), r2(near[1])], deck: true };
  if (kind === 'boat') return { kind: 'boat', near: [r2(near[0]), r2(near[1])] };
  if (kind === 'mono') return { kind: 'mono' };
  if (kind.startsWith('wheel')) return { kind: 'wheel', capsule: Number(kind.slice(5)) || 0 };
  if (kind.startsWith('flight:')) return { kind: 'flight', id: kind.slice(7) };
  if (kind.startsWith('prop:')) return { kind: 'prop', id: kind.slice(5) };
  if (kind.startsWith('fight:') && RING_WHO.includes(kind.slice(6) as RingWho)) return { kind: 'fight', who: kind.slice(6) as RingWho };
  if (kind.startsWith('range:') && RANGE_WHO.includes(kind.slice(6) as RangeWho)) return { kind: 'range', who: kind.slice(6) as RangeWho };
  if (kind.startsWith('race:') && RACE_WHO.includes(kind.slice(5) as RaceWho)) return { kind: 'race', who: kind.slice(5) as RaceWho };
  return undefined;
}
/** The editor's name for what a shot follows */
export function subjectName(s: Subject | undefined) {
  if (!s) return '';
  if (s.kind === 'car') return s.deck ? 'deck' : 'car';
  if (s.kind === 'flight') return `flight:${s.id}`;
  if (s.kind === 'wheel') return `wheel${s.capsule}`;
  if (s.kind === 'prop') return `prop:${s.id}`;
  if (s.kind === 'fight') return `fight:${s.who}`;
  if (s.kind === 'range') return `range:${s.who}`;
  if (s.kind === 'race') return `race:${s.who}`;
  return s.kind;
}

// ----- The film's own things (Phase 3c) -----

/** The highest a prop's key goes over the ground (a drone's flight) */
export const MAX_LIFT = 200;
/** How fast a route is laid (metres a second), by name */
export const PROP_SPEEDS: readonly [string, number][] = [
  ['Walking pace', 1.5],
  ['Town', 5],
  ['Fast', 9],
  ['Flat out', 14],
];

/** An aircraft's (Phase 4b): taxiing, a helicopter's slow pass, cruising, a jet flat out */
export const PLANE_SPEEDS: readonly [string, number][] = [
  ['Taxi', 4],
  ['Slow', 16],
  ['Cruise', 30],
  ['Fast', 50],
];

/** Degen's own paces on foot (walk mode's gaits): a route laid at one of these */
export const ACTOR_SPEEDS: readonly [string, number][] = [
  ['Walk', GAITS.walk],
  ['Run', GAITS.run],
  ['Sprint', GAITS.sprint],
];
/** What each kind is called, and what a new one is (its model and paint) */
export const KIND_NAMES: Record<PropKind, string> = { car: 'Car', drone: 'Drone', degen: 'Degen', bike: 'Degen on bike', kart: 'Degen in kart', boat: 'Degen at the helm', plane: 'Degen flying' };
const NEW_MODEL: Partial<Record<PropKind, PropModel>> = { car: 'muscle', bike: 'streetbike', kart: 'rocket', plane: 'prop' };
const NEW_PAINT: PaintId = 'red';

const propIx = (f: Film, id: string) => f.props?.findIndex((p) => p.id === id) ?? -1;
/** A prop changed (by its id) */
function putProp(f: Film, id: string, fn: (p: Prop) => Prop | null): Film {
  const i = propIx(f, id);
  if (i < 0) return f;
  const next = fn(f.props![i]);
  if (!next) return f;
  const props = [...f.props!];
  props[i] = next;
  return { ...f, props };
}
/** How far down a thing can be there: under the street only down Tallow Row (the trailer's), else on the ground */
const lowest = (x: number, z: number) => (inRow(x, ROW_Y + 1, z) ? ROW_Y : 0);
const keyOf = (at: number, pt: { x: number; z: number; lift?: number; act?: Act; ride?: Ride; car?: string; moment?: FilmMoment; on?: V3; over?: FilmOver; lookAt?: string; with?: PropKey['with']; along?: true }, stop?: boolean): PropKey => {
  const k: PropKey = { at: r2(at), x: r2(pt.x), z: r2(pt.z) };
  const lift = r2(clamp(pt.lift ?? 0, lowest(pt.x, pt.z), MAX_LIFT));
  if (Math.abs(lift) >= 0.05) k.lift = lift;
  if (stop || pt.ride) k.stop = true;
  // (one of a ride, an act or a moment)
  if (pt.ride) k.ride = pt.ride;
  else if (pt.act) k.act = pt.act;
  else if (pt.moment) {
    k.moment = pt.moment;
    if (pt.on && AT_THINGS.includes(pt.moment)) k.on = r3(pt.on);
    if (pt.over && pt.moment === 'vault') k.over = { kind: pt.over.kind, near: r2(pt.over.near), far: r2(pt.over.far), top: r2(pt.over.top) };
    if (pt.lookAt && (pt.moment === 'look' || isPaired(pt.moment))) k.lookAt = pt.lookAt;
    if (pt.along && isPaired(pt.moment)) k.along = true;
  } else if (pt.with) k.with = { id: pt.with.id, side: pt.with.side };
  else if (pt.along) k.along = true;
  if (pt.ride && pt.ride !== 'out' && pt.car) k.car = pt.car;
  return k;
};

/**
 * A thing of the film's own standing at a point from `t` seconds in: a car (a hot red), a drone (over it), or Degen on
 * foot or riding (Phase 4: on his mark through the shot the playhead's in, a second key at its end)
 */
export function addProp(f: Film, kind: PropKind, pt: { x: number; z: number; lift?: number }, t: number, face = 0): Film {
  // (the scenes' co-stars don't count: Phase 4f)
  if ((f.props ?? []).filter((p) => !p.crew).length >= MAX_PROPS) return f;
  const taken = (f.props ?? []).map((p) => p.id);
  const id = freeId(kind, taken);
  const n = (f.props ?? []).filter((p) => p.kind === kind).length + 1;
  const at = clamp(t, 0, filmLength(f));
  const keys = [keyOf(at, pt)];
  if (isActor({ kind })) {
    const { start, shot } = shotAt(f, at);
    const end = start + shot.dur;
    if (end - at >= SAME_KEY) keys.push(keyOf(end, pt));
  }
  const p: Prop = { id, name: `${KIND_NAMES[kind]} ${n}`, kind, keys };
  if (NEW_MODEL[kind]) p.model = NEW_MODEL[kind];
  if (PAINTED.includes(kind)) p.paint = NEW_PAINT;
  if (Math.abs(face) > 1e-3) p.face = r2(face);
  return { ...f, props: [...(f.props ?? []), p] };
}

/** A prop's name, model, paint or facing changed */
export function setProp(f: Film, id: string, patch: Partial<Pick<Prop, 'name' | 'model' | 'paint' | 'face'>>): Film {
  return putProp(f, id, (p) => {
    const q: Prop = { ...p, ...patch };
    if (q.name !== undefined) q.name = cleanText(q.name) || p.name;
    if (!PROP_MODELS[q.kind].includes(q.model as PropModel)) {
      if (PROP_MODELS[q.kind].length) q.model = p.model;
      else delete q.model;
    }
    if (!PAINTED.includes(q.kind)) delete q.paint;
    else if (!CAR_PAINTS.some((c) => c.id === q.paint)) q.paint = p.paint;
    if (q.face !== undefined) q.face = r2(q.face);
    if (!q.face) delete q.face;
    return q;
  });
}

/** An actor seen only in the shot at `i` and the `more` after it (null: through the shots his keys are in) */
export function seenIn(f: Film, id: string, i: number | null, more = 0): Film {
  return putProp(f, id, (p) => {
    if (!isActor(p)) return null;
    const { only: _, ...q } = p;
    const only = i === null ? [] : f.shots.slice(i, i + 1 + more).map((s) => s.id);
    return only.length ? { ...q, only } : q;
  });
}
/** The props with the shots they're only seen in kept to ones there are (a shot taken out: seen as his keys have him) */
function seenSound(f: Film): Film {
  if (!f.props?.some((p) => p.only && !p.only.every((x) => f.shots.some((s) => s.id === x)))) return f;
  const props = f.props.map((p) => {
    if (!p.only) return p;
    const { only, ...q } = p;
    const left = only.filter((x) => f.shots.some((s) => s.id === x));
    return left.length ? { ...q, only: left } : q;
  });
  return { ...f, props };
}

/** A prop taken out; a shot that followed it follows nothing, its camera kept where it was at the shot's start */
export function removeProp(f: Film, id: string): Film {
  const p = f.props?.find((x) => x.id === id);
  if (!p) return f;
  let g = f;
  f.shots.forEach((s, i) => {
    if (s.follow?.subject.kind === 'prop' && s.follow.subject.id === id) g = refollow(g, i, undefined, propAt(f, p, startOf(f, i)), null);
  });
  const props = g.props!.filter((x) => x.id !== id);
  if (props.length) return { ...g, props };
  const { props: _, ...rest } = g;
  return rest;
}

/** A key put on a prop's path (`at` in the film; one there already is replaced) */
export function putPropKey(f: Film, id: string, key: PropKey): Film {
  const at = clamp(key.at, 0, filmLength(f));
  return putProp(f, id, (p) => {
    const keys = p.keys.filter((k) => Math.abs(k.at - at) >= SAME_KEY);
    if (keys.length >= MAX_PROP_KEYS) return null;
    keys.push(keyOf(at, key, key.stop));
    keys.sort((a, b) => a.at - b.at);
    return { ...p, keys };
  });
}

/** A key of a prop's path changed: its time kept between its neighbours, its height over the ground in range */
export function setPropKey(f: Film, id: string, k: number, patch: Partial<PropKey>): Film {
  return putProp(f, id, (p) => {
    const old = p.keys[k];
    if (!old) return null;
    const lo = k > 0 ? p.keys[k - 1].at + SAME_KEY : 0;
    const hi = k < p.keys.length - 1 ? p.keys[k + 1].at - SAME_KEY : filmLength(f);
    if (!(hi >= lo)) return null;
    // (the other one's place in a fist bump or a high five is the first one's to move: Phase 4g)
    if (old.along && isPaired(old.moment)) return null;
    const m = { ...old, ...patch };
    // (an act only on foot, and he stops for it; a ride, Phase 4b, is set with `rideKey()`, and a new act takes its place)
    if (p.kind !== 'degen' || !m.act || !ACTS.includes(m.act)) delete m.act;
    else if (patch.act) (m.stop = true), delete m.ride, delete m.car, delete m.moment, delete m.on, delete m.over, delete m.lookAt, delete m.with, delete m.along;
    if (p.kind !== 'degen' || !m.moment || !FILM_MOMENTS.includes(m.moment)) delete m.moment, delete m.on, delete m.over, delete m.lookAt;
    // (a key moved by hand is his own again)
    if (patch.x !== undefined || patch.z !== undefined) delete m.along;
    if (p.kind !== 'degen' || !m.ride || !RIDES.includes(m.ride)) delete m.ride, delete m.car;
    const keys = [...p.keys];
    keys[k] = keyOf(clamp(m.at, lo, hi), m, m.stop);
    return { ...p, keys };
  });
}

/** A key taken off a prop's path (one stays) */
export function removePropKey(f: Film, id: string, k: number): Film {
  return putProp(f, id, (p) => (p.keys.length <= 1 || !p.keys[k] ? null : { ...p, keys: p.keys.filter((_, j) => j !== k) }));
}

/**
 * A route laid a point at a time (the editor's clicks): the first point (`from`: the playhead) puts a key there and
 * takes off the path any keys after it; each point after goes on from the last key at `speed` metres a second (up to
 * the film's end)
 */
export function routeTo(f: Film, id: string, pt: { x: number; z: number; lift?: number }, speed: number, from?: number): Film {
  const len = filmLength(f);
  return putProp(f, id, (p) => {
    if (from !== undefined) {
      const t = clamp(from, 0, len);
      const keys = p.keys.filter((k) => k.at < t - SAME_KEY);
      return { ...p, keys: [...keys, keyOf(t, pt)] };
    }
    const last = p.keys[p.keys.length - 1];
    if (p.keys.length >= MAX_PROP_KEYS) return null;
    const d = Math.hypot(pt.x - last.x, pt.z - last.z, (pt.lift ?? 0) - (last.lift ?? 0));
    const at = Math.min(len, last.at + d / Math.max(0.1, speed));
    if (at - last.at < SAME_KEY || d < 0.05) return null;
    return { ...p, keys: [...p.keys, keyOf(at, pt)] };
  });
}

/**
 * A prop's path run at one speed (metres a second) from its first key: each stretch takes its length over the speed,
 * a stretch that doesn't move (a hold) the time it had; squeezed to fit if it would run past the film's end
 */
export function retimeProp(f: Film, id: string, speed: number): Film {
  const len = filmLength(f);
  return putProp(f, id, (p) => {
    if (p.keys.length < 2) return null;
    const gaps = p.keys.slice(1).map((k, j) => {
      const a = p.keys[j];
      const d = Math.hypot(k.x - a.x, k.z - a.z, (k.lift ?? 0) - (a.lift ?? 0));
      return d < 0.05 ? k.at - a.at : Math.max(SAME_KEY, d / Math.max(0.1, speed));
    });
    const room = len - p.keys[0].at;
    const total = gaps.reduce((t, g) => t + g, 0);
    const k = total > room ? room / total : 1;
    let t = p.keys[0].at;
    const keys = p.keys.map((x, j) => {
      if (j) t += gaps[j - 1] * k;
      return { ...x, at: r2(Math.min(len, t)) };
    });
    for (let j = 1; j < keys.length; j++) if (keys[j].at - keys[j - 1].at < SAME_KEY * 0.5) return null;
    return { ...p, keys };
  });
}

/**
 * A prop held still on a key a while (`HOLD`: waiting at a junction): a copy of it a while later, both stopping, the
 * rest of its path put back by as long (as far as the film's end lets it)
 */
export function holdPropKey(f: Film, id: string, k: number): Film {
  const len = filmLength(f);
  return putProp(f, id, (p) => {
    const key = p.keys[k];
    if (!key || p.keys.length >= MAX_PROP_KEYS) return null;
    const room = len - p.keys[p.keys.length - 1].at;
    const by = r2(Math.min(HOLD, room));
    if (by < SAME_KEY * 2) return null;
    const keys = p.keys.map((x, j) => (j < k ? x : j === k ? { ...x, stop: true } : { ...x, at: r2(x.at + by) }));
    keys.splice(k + 1, 0, { ...key, at: r2(key.at + by), stop: true });
    return { ...p, keys };
  });
}

/** Where a prop's path goes somewhere it can't: into a building's box, into the river (a car), past the wall */
export interface PropWarning {
  prop: string;
  from: number;
  to: number;
  /** (a building's box, the river for what can't swim, past the wall, the boat on land, Degen on screen twice, a car moving off or him off its door as he gets in or out) */
  why: 'solid' | 'water' | 'wall' | 'land' | 'twice' | 'ride' | 'moment' | 'ring' | 'scene';
  /** A moment's (Phase 4d): what's wrong with it */
  what?: string;
}
export function propWarnings(f: Film, solid?: (p: V3) => boolean): PropWarning[] {
  const len = filmLength(f);
  const out: PropWarning[] = [];
  for (const p of f.props ?? []) {
    const open = new Map<PropWarning['why'], PropWarning>();
    const a = p.keys[0].at;
    const b = p.keys[p.keys.length - 1].at;
    for (let t = a; t <= b + 1e-9; t += WARN_STEP) {
      const tt = Math.min(t, len);
      const q = propAt(f, p, tt);
      const wet = inWater(q.x, q.z);
      // (seated in a car he's the car: its own warnings say where it goes)
      if (rideAt(f, p, tt)?.phase === 'seated') {
        open.clear();
        continue;
      }
      const low = p.kind !== 'plane' || q.y - groundUnder(q.x, q.z) < 0.5;
      const bad: Record<Exclude<PropWarning['why'], 'twice' | 'ride' | 'moment' | 'ring' | 'scene'>, boolean> = {
        solid: !!solid?.([q.x, q.y + (p.kind === 'drone' ? 0.1 : 0.6), q.z]),
        water: p.kind !== 'drone' && p.kind !== 'boat' && low && wet && q.y < 1,
        wall: q.x < WALL_INNER[0] || q.x > WALL_INNER[2] || q.z < WALL_INNER[1] || q.z > WALL_INNER[3],
        land: p.kind === 'boat' && !wet,
      };
      for (const why of Object.keys(bad) as Exclude<PropWarning['why'], 'twice' | 'ride' | 'moment' | 'ring' | 'scene'>[]) {
        const w = open.get(why);
        if (bad[why] && w) w.to = tt;
        else if (bad[why]) {
          const nw = { prop: p.id, from: tt, to: tt, why };
          out.push(nw);
          open.set(why, nw);
        } else open.delete(why);
      }
    }
  }
  for (const [, b, from, to] of actorsTwice(f)) out.push({ prop: b, from, to, why: 'twice' });
  for (const [id, from, to] of fightClash(f)) out.push({ prop: id, from, to, why: 'ring' });
  // (Degen at the range and in another of the film's scenes at once: Phase 6)
  for (const c of actionClash(f)) {
    if (c.kind === 'fight' && !ACTION_KINDS.includes(c.id as ActionKind)) continue;
    const scene = ACTION_KINDS.includes(c.id as ActionKind);
    out.push({ prop: c.id, from: c.from, to: c.to, why: 'scene', what: scene ? `${ACTION_NAMES[c.id as ActionKind]} and ${ACTION_NAMES[c.kind]} at once` : `in ${ACTION_NAMES[c.kind]} at once` });
  }
  out.push(...rideWarnings(f));
  for (const p of f.props ?? []) for (const w of momentProblems(f, p)) out.push({ prop: p.id, from: w.at, to: w.at, why: 'moment', what: w.why });
  return out;
}

// ----- Degen and a car (Phase 4b) -----

/** How long a car is held still for him (the city's seconds): getting in till he's sat, getting out till its door's shut */
const HOLD_IN = BOARD_IN + 0.2;
const HOLD_OUT = 0.9 + DOOR_T;
/** Further than this from the car's door (metres), he isn't at it */
const OFF_DOOR = 0.5;

/** The film's moment (seconds) the city's clock is `by` seconds on from `t` (slow motion stretches it), up to the film's end */
function paceOn(f: Film, t: number, by: number) {
  const len = filmLength(f);
  const goal = cityPace(f, t) + by;
  let lo = t;
  let hi = len;
  if (cityPace(f, hi) <= goal) return hi;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (cityPace(f, mid) < goal) lo = mid;
    else hi = mid;
  }
  return hi;
}

/** Degen's getting in and out where the car moves off as he does, or he isn't at its door */
function rideWarnings(f: Film): PropWarning[] {
  const out: PropWarning[] = [];
  for (const p of f.props ?? []) {
    if (p.kind !== 'degen') continue;
    for (const k of p.keys) {
      if (k.ride !== 'in' && k.ride !== 'out') continue;
      const r = rideAt(f, p, k.at);
      if (!r) continue;
      const end = paceOn(f, k.at, k.ride === 'in' ? HOLD_IN : HOLD_OUT);
      const a = propAt(f, r.car, k.at);
      const b = propAt(f, r.car, end);
      const spot = doorSpot(f, r.car, k.at, k.x, k.z);
      const moved = Math.hypot(b.x - a.x, b.z - a.z) > 0.1;
      const off = !spot || Math.hypot(spot.x - k.x, spot.z - k.z) > OFF_DOOR;
      if (moved || off) out.push({ prop: p.id, from: k.at, to: end, why: 'ride' });
    }
  }
  return out;
}

/**
 * Degen and a car at `t` (Phase 4b): `in` puts him by the door on the side of it he's nearer (a key there that stops),
 * `wheel` has him at its wheel from then, `out` gets him out of the car he's in by its driver's door. The car is held
 * still while he gets in or out (two keys that stop), and the keys of his he'd never walk (sat in it till he gets out)
 * are taken off. Unchanged if the car can't be got into, or (out) he's in none.
 */
export function rideKey(f: Film, id: string, ride: Ride, t: number, carId?: string): Film {
  const p = f.props?.find((x) => x.id === id);
  if (!p || p.kind !== 'degen') return f;
  const at = clamp(t, 0, filmLength(f));
  let car: Prop | undefined;
  if (ride === 'out') {
    const r = rideAt(f, p, at);
    if (r?.phase !== 'seated') return f;
    car = r.car;
  } else car = f.props?.find((x) => x.id === carId);
  if (!car || !canRide(car)) return f;
  const cq = propAt(f, car, at);
  let pt = { x: cq.x, z: cq.z };
  if (ride !== 'wheel') {
    // (in: the side he's on; out: the driver's, its left)
    const me = propAt(f, p, at);
    const from = ride === 'in' ? me : { x: cq.x - Math.sin(cq.yaw) * 5, z: cq.z - Math.cos(cq.yaw) * 5 };
    const spot = doorSpot(f, car, at, from.x, from.z);
    if (!spot) return f;
    pt = { x: spot.x, z: spot.z };
  }
  // His keys: this one in, any at its moment out, and (getting in) those after it till he next gets out or in
  let keys = p.keys.filter((k) => Math.abs(k.at - at) >= SAME_KEY);
  if (ride !== 'out') {
    const next = keys.find((k) => k.at > at && k.ride);
    keys = keys.filter((k) => k.at < at || (next && k.at >= next.at));
  }
  if (keys.length >= MAX_PROP_KEYS) return f;
  keys.push(keyOf(at, { ...pt, ride, car: car.id }, true));
  keys.sort((a, b) => a.at - b.at);
  let g = putProp(f, id, (x) => ({ ...x, keys }));
  // The car held still while he gets in or out, if it'd be moving
  if (ride !== 'wheel') {
    const end = paceOn(g, at, ride === 'in' ? HOLD_IN : HOLD_OUT);
    const b = propAt(g, car, end);
    if (Math.hypot(b.x - cq.x, b.z - cq.z) > 0.05 && end - at >= SAME_KEY) {
      const hold = { x: cq.x, z: cq.z, lift: cq.y - groundUnder(cq.x, cq.z) };
      g = putProp(g, car.id, (c) => {
        const ks = c.keys.filter((k) => k.at < at - SAME_KEY || k.at > end + SAME_KEY);
        if (ks.length + 2 > MAX_PROP_KEYS) return null;
        ks.push(keyOf(at, hold, true), keyOf(end, hold, true));
        ks.sort((a, b) => a.at - b.at);
        return { ...c, keys: ks };
      });
    }
  }
  return g;
}

/** The look Degen wears in the film (null: as he is in the art) */
export function setLook(f: Film, look: Look | null): Film {
  if (!look) {
    const { look: _, ...rest } = f;
    return rest;
  }
  return { ...f, look: cleanLook(look) };
}

// ----- Camera moves (Phase 3c) -----

/** The moves a shot's keys can be made as, from where the camera stands */
export const MOVES = ['orbitL', 'orbitR', 'craneUp', 'craneDown', 'pushIn', 'pullOut', 'flyOver', 'passL', 'passR'] as const;
export type Move = (typeof MOVES)[number];
export const MOVE_NAMES: Record<Move, string> = {
  orbitL: 'Orbit left',
  orbitR: 'Orbit right',
  craneUp: 'Crane up',
  craneDown: 'Crane down',
  pushIn: 'Push in',
  pullOut: 'Pull out',
  flyOver: 'Fly over',
  passL: 'Pass left',
  passR: 'Pass right',
};

/**
 * A move's keys over `dur` seconds from a camera at `pos` looking at `target` (`size`: half, as is, half as much
 * again). It starts on the framing (an orbit, a crane up, a push in, a pull out, a fly-over), ends on it (a crane
 * down), or passes through it half-way (a pass)
 */
export function moveKeys(move: Move, pos: V3, target: V3, dur: number, size = 1): CamKey[] {
  const dx = pos[0] - target[0];
  const dy = pos[1] - target[1];
  const dz = pos[2] - target[2];
  const r = Math.max(1, Math.hypot(dx, dz));
  const dist = Math.hypot(dx, dy, dz);
  const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const key = (u: number, p: V3, t: V3, stop?: boolean): CamKey => {
    const k: CamKey = { at: r2(u * dur), pos: r3(p), target: r3(t) };
    if (stop) k.stop = true;
    return k;
  };
  // (its left, level: the way an orbit or a pass to the left goes)
  const left: V3 = [-dz / r, 0, dx / r];
  const ahead: V3 = [-dx / r, 0, -dz / r];
  switch (move) {
    case 'orbitL':
    case 'orbitR': {
      const turn = (move === 'orbitL' ? 1 : -1) * (Math.PI / 2) * size;
      // (a key every eleven degrees or so: the smooth path through them stays on the circle)
      const n = Math.max(2, Math.ceil(Math.abs(turn) / (Math.PI / 16)));
      const a0 = Math.atan2(dz, dx);
      return Array.from({ length: n + 1 }, (_, j) => {
        const a = a0 + (turn * j) / n;
        return key(j / n, [target[0] + r * Math.cos(a), pos[1], target[2] + r * Math.sin(a)], target);
      });
    }
    case 'craneUp':
    case 'craneDown': {
      const rise = Math.max(3, dist * 0.5) * size;
      const hi = key(0, add(pos, [0, rise, 0]), add(target, [0, rise * 0.25, 0]), true);
      const lo = key(0, pos, target, true);
      return move === 'craneUp' ? [lo, { ...hi, at: r2(dur) }] : [hi, { ...lo, at: r2(dur) }];
    }
    case 'pushIn':
    case 'pullOut': {
      const toward: V3 = [-dx, -dy, -dz];
      const end = move === 'pushIn' ? add(pos, toward, Math.min(0.75, 0.5 * size)) : add(add(pos, toward, -0.6 * size), [0, dist * 0.15 * size, 0]);
      return [key(0, pos, target, true), key(1, end, target, true)];
    }
    case 'flyOver': {
      const lift: V3 = [0, Math.max(0, target[1] + 6 - pos[1]), 0];
      const go: V3 = [ahead[0] * 2 * r * size, 0, ahead[2] * 2 * r * size];
      const p0 = add(pos, lift);
      return [key(0, p0, target), key(0.5, add(p0, go, 0.5), add(target, go, 0.5)), key(1, add(p0, go), add(target, go))];
    }
    case 'passL':
    case 'passR': {
      const w = r * 0.8 * size * (move === 'passL' ? 1 : -1);
      return [key(0, add(pos, left, -w), target), key(0.5, pos, target), key(1, add(pos, left, w), target)];
    }
  }
}

/**
 * Shot `i`'s keys made a move from where the camera stands (`pose`: where the thing it follows is at the playhead, so
 * a ride circles the thing itself in its own frame), keeping the lens and the tilt
 */
export function applyMove(f: Film, i: number, move: Move, cam: CamNow, pose: SubjectPose | null, size = 1): Film {
  const s = f.shots[i];
  if (!s) return f;
  const keys = moveKeys(move, cam.pos, cam.target, s.dur, size).map((k) => ({ ...keyFrom(f, s, k.at, { ...cam, pos: k.pos, target: k.target }, pose), ...(k.stop ? { stop: true } : {}) }));
  keys[keys.length - 1].at = s.dur;
  return setShot(f, i, { keys });
}

// ----- What's wrong along the path -----

/** Where the camera's path is somewhere it shouldn't be: a stretch of the film (seconds) and why */
export interface PathWarning {
  from: number;
  to: number;
  shot: number;
  why: 'ground' | 'wall' | 'solid';
}
/** How often the path is looked at (seconds) */
export const WARN_STEP = 1 / 15;
/** How far over the ground the camera keeps (a lens's near plane, about) */
const OVER_GROUND = 0.25;

/**
 * Where the camera goes under the ground, past the wall, or inside a building's box (`solid`, where the city knows
 * them), all the way through the film (`camAt`: the director's camera, followed things found as it finds them)
 */
export function pathWarnings(f: Film, camAt: (t: number) => Cam, solid?: (p: V3) => boolean): PathWarning[] {
  const len = filmLength(f);
  const out: PathWarning[] = [];
  const open = new Map<PathWarning['why'], PathWarning>();
  for (let t = 0; t <= len + 1e-9; t += WARN_STEP) {
    const tt = Math.min(t, len);
    const shot = shotAt(f, tt).index;
    const p = camAt(tt).pos;
    const bad: Record<PathWarning['why'], boolean> = {
      // (over the river: its water, well under the streets, is the ground)
      ground: p[1] < (inWater(p[0], p[2]) ? WATER_Y : groundUnder(p[0], p[2])) + OVER_GROUND,
      wall: p[0] < WALL_INNER[0] || p[0] > WALL_INNER[2] || p[2] < WALL_INNER[1] || p[2] > WALL_INNER[3],
      solid: !!solid?.(p),
    };
    for (const why of Object.keys(bad) as PathWarning['why'][]) {
      const w = open.get(why);
      if (bad[why] && w && w.shot === shot) w.to = tt;
      else if (bad[why]) {
        const nw = { from: tt, to: tt, shot, why };
        out.push(nw);
        open.set(why, nw);
      } else open.delete(why);
    }
  }
  return out;
}

// ----- Kept in the browser -----

const num = (v: unknown, a: number, b: number): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? clamp(v, a, b) : undefined);
const str = (v: unknown, max: number): string | undefined => (typeof v === 'string' ? v.slice(0, max) : undefined);
const v3 = (v: unknown): V3 | null => (Array.isArray(v) && v.length === 3 && v.every((x) => typeof x === 'number' && Number.isFinite(x)) ? [v[0], v[1], v[2]] : null);
const EASES: Ease[] = ['linear', 'in', 'out', 'inOut'];

function cleanSubject(v: unknown): Subject | undefined {
  if (!v || typeof v !== 'object') return undefined;
  const o = v as Record<string, unknown>;
  const near = Array.isArray(o.near) && o.near.length === 2 && o.near.every((x) => typeof x === 'number' && Number.isFinite(x)) ? ([o.near[0], o.near[1]] as [number, number]) : null;
  if (o.kind === 'flight' && typeof o.id === 'string') return { kind: 'flight', id: o.id.slice(0, 24) };
  if (o.kind === 'mono') return { kind: 'mono' };
  if (o.kind === 'wheel') return { kind: 'wheel', capsule: Math.round(num(o.capsule, 0, 99) ?? 0) };
  if (o.kind === 'car' && near) return o.deck ? { kind: 'car', near, deck: true } : { kind: 'car', near };
  if (o.kind === 'boat' && near) return { kind: 'boat', near };
  if (o.kind === 'prop' && typeof o.id === 'string') return { kind: 'prop', id: o.id.slice(0, 40) };
  if (o.kind === 'fight' && RING_WHO.includes(o.who as RingWho)) return { kind: 'fight', who: o.who as RingWho };
  if (o.kind === 'range' && RANGE_WHO.includes(o.who as RangeWho)) return { kind: 'range', who: o.who as RangeWho };
  if (o.kind === 'race' && RACE_WHO.includes(o.who as RaceWho)) return { kind: 'race', who: o.who as RaceWho };
  return undefined;
}

/** A film's race as stored (Phase 7): a way round, a kart of the garage's in a paint of its, a whole seed, in the
 * film; anything wrong, none */
function cleanRace(v: unknown, len: number): FilmRace | undefined {
  if (!v || typeof v !== 'object') return undefined;
  const o = v as Record<string, unknown>;
  if (!RACE_COURSES.includes(o.course as Course2Id)) return undefined;
  const seed = num(o.seed, 0, SEEDS - 1);
  const at = num(o.at, 0, Math.max(0, len - 0.05));
  if (seed === undefined || at === undefined) return undefined;
  const kart = PLAYER_KARTS.includes(o.kart as KartId) ? (o.kart as KartId) : 'rocket';
  const paint = CAR_PAINTS.some((c) => c.id === o.paint) ? (o.paint as PaintId) : RACE_PAINT;
  const g: FilmRace = { at: r2(at), course: o.course as Course2Id, kart, paint, seed: Math.round(seed) };
  if (o.slow === false) g.slow = false;
  if (o.costars === true) g.costars = true;
  return g;
}

/** The way down's as stored (the trailer's: the caravan's boards, Tallow Row's lamps), in the film; anything wrong, none */
function cleanRow(v: unknown, len: number): RowStage | undefined {
  if (!v || typeof v !== 'object') return undefined;
  const o = v as Record<string, unknown>;
  const r: RowStage = {};
  const open = num(o.open, 0, len);
  if (open !== undefined) r.open = open;
  if (Array.isArray(o.way)) {
    const [a, b] = [num(o.way[0], 0, len), num(o.way[1], 0, len)];
    if (a !== undefined && b !== undefined && b > a) r.way = [a, b];
  }
  if (o.lamps && typeof o.lamps === 'object') {
    const l = o.lamps as Record<string, unknown>;
    const [at, each] = [num(l.at, 0, len), num(l.each, 0.05, 10)];
    if (at !== undefined && each !== undefined) r.lamps = { at, each };
  }
  return r.open === undefined && !r.lamps ? undefined : r;
}

/** A film's range scene as stored (Phase 6): a gun of the Armoury's, a mark in the world, a whole seed, in the film;
 * anything wrong, none */
function cleanRange(v: unknown, len: number): FilmRange | undefined {
  if (!v || typeof v !== 'object') return undefined;
  const o = v as Record<string, unknown>;
  if (!RANGE_GUNS.includes(o.gun as WeaponId)) return undefined;
  const seed = num(o.seed, 0, SEEDS - 1);
  const at = num(o.at, 0, Math.max(0, len - 0.05));
  const x = num(o.x, -1e4, 1e4);
  const z = num(o.z, -1e4, 1e4);
  const clock = num(o.clock, 0, 1e6);
  if (seed === undefined || at === undefined || x === undefined || z === undefined || clock === undefined) return undefined;
  const g: FilmRange = { at: r2(at), x: r2(x), z: r2(z), gun: o.gun as WeaponId, clock: r2(clock), seed: Math.round(seed) };
  if (o.slow === false) g.slow = false;
  if (o.fx === false) g.fx = false;
  if (o.costars === true) g.costars = true;
  return g;
}

/** A film's fight as stored (Phase 5): the gym's opponent, a whole seed, in the film; anything wrong, no fight */
function cleanFight(v: unknown, len: number): FilmFight | undefined {
  if (!v || typeof v !== 'object') return undefined;
  const o = v as Record<string, unknown>;
  if (!BOT_LEVELS.includes(o.foe as BotLevel)) return undefined;
  const seed = num(o.seed, 0, SEEDS - 1);
  const at = num(o.at, 0, Math.max(0, len - 0.05));
  if (seed === undefined || at === undefined) return undefined;
  const g: FilmFight = { foe: o.foe as BotLevel, seed: Math.round(seed), at: r2(at) };
  if (FIGHT_STYLES.includes(o.style as StyleId) && o.style !== 'brawler') g.style = o.style as StyleId;
  if (o.slow === false) g.slow = false;
  if (o.crowd === true) g.crowd = true;
  if (o.fx === false) g.fx = false;
  if (o.costars === true) g.costars = true;
  return g;
}

function cleanProp(v: unknown, len: number): Prop | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  const kind: PropKind = PROP_KINDS.includes(o.kind as PropKind) ? (o.kind as PropKind) : 'car';
  if (!Array.isArray(o.keys)) return null;
  const keys: PropKey[] = [];
  for (const k of o.keys.slice(0, MAX_PROP_KEYS)) {
    if (!k || typeof k !== 'object') continue;
    const kk = k as Record<string, unknown>;
    const at = num(kk.at, 0, len);
    const x = num(kk.x, -1e4, 1e4);
    const z = num(kk.z, -1e4, 1e4);
    if (at === undefined || x === undefined || z === undefined) continue;
    if (keys.length && at - keys[keys.length - 1].at < SAME_KEY) continue;
    const key: PropKey = { at, x, z };
    const lift = num(kk.lift, lowest(key.x, key.z), MAX_LIFT);
    if (lift) key.lift = lift;
    if (kk.stop === true) key.stop = true;
    if (kind === 'degen' && RIDES.includes(kk.ride as Ride)) {
      key.ride = kk.ride as Ride;
      const car = str(kk.car, 40);
      if (key.ride !== 'out' && car) key.car = car;
    } else if (kind === 'degen' && ACTS.includes(kk.act as Act)) key.act = kk.act as Act;
    else if (kind === 'degen' && FILM_MOMENTS.includes(kk.moment as FilmMoment)) {
      key.moment = kk.moment as FilmMoment;
      const on = Array.isArray(kk.on) && kk.on.length === 3 ? kk.on.map((v) => num(v, -1e4, 1e4)) : [];
      if (AT_THINGS.includes(key.moment) && on.every((v) => v !== undefined) && on.length === 3) key.on = on as V3;
      const ov = kk.over && typeof kk.over === 'object' ? (kk.over as Record<string, unknown>) : null;
      if (key.moment === 'vault' && ov && (ov.kind === 'vault' || ov.kind === 'climb')) {
        const near = num(ov.near, 0, 5);
        const far = num(ov.far, 0, 6);
        const top = num(ov.top, -50, 400);
        if (near !== undefined && far !== undefined && top !== undefined && far >= near) key.over = { kind: ov.kind, near, far, top };
      }
      const la = str(kk.lookAt, 40);
      if ((key.moment === 'look' || isPaired(key.moment)) && la) key.lookAt = la;
      if (isPaired(key.moment) && kk.along === true) key.along = true;
    } else if (kind === 'degen' && kk.with && typeof kk.with === 'object') {
      const w = kk.with as Record<string, unknown>;
      const id = str(w.id, 40);
      if (id && WITH_SIDES.includes(w.side as WithSide)) key.with = { id, side: w.side as WithSide };
    } else if (kind === 'degen' && kk.along === true) key.along = true;
    keys.push(key);
  }
  if (!keys.length) return null;
  const p: Prop = { id: str(o.id, 40) || kind, name: str(o.name, 40) || KIND_NAMES[kind], kind, keys };
  const models = PROP_MODELS[kind];
  if (models.length) p.model = models.includes(o.model as PropModel) ? (o.model as PropModel) : (NEW_MODEL[kind] ?? models[0]);
  if (PAINTED.includes(kind)) p.paint = CAR_PAINTS.some((c) => c.id === o.paint) ? (o.paint as PaintId) : NEW_PAINT;
  const face = num(o.face, -10, 10);
  if (face) p.face = face;
  if (isActor(p) && Array.isArray(o.only)) {
    const only = o.only.slice(0, MAX_SHOTS).map((x) => str(x, 40)).filter((x): x is string => !!x);
    if (only.length) p.only = only;
  }
  if (isActor(p) && CO_STARS.includes(o.who as CharacterId)) p.who = o.who as CharacterId;
  // (a scene's co-star: laid again from the scene as the film's read, `layCrew()`)
  if (p.who && kind === 'degen' && CREW_SCENES.includes(o.crew as CrewScene)) p.crew = o.crew as CrewScene;
  return p;
}

function cleanShot(v: unknown, n: number): Shot | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  const dur = num(o.dur, 0.2, MAX_DUR);
  if (dur === undefined || !Array.isArray(o.keys)) return null;
  const keys: CamKey[] = [];
  for (const k of o.keys.slice(0, MAX_KEYS)) {
    if (!k || typeof k !== 'object') continue;
    const kk = k as Record<string, unknown>;
    const pos = v3(kk.pos);
    const target = v3(kk.target);
    const at = num(kk.at, 0, dur);
    if (!pos || !target || at === undefined) continue;
    const key: CamKey = { at, pos, target };
    const fov = num(kk.fov, 15, 90);
    if (fov !== undefined) key.fov = fov;
    const roll = num(kk.roll, -90, 90);
    if (roll) key.roll = roll;
    if (kk.stop === true) key.stop = true;
    keys.push(key);
  }
  if (!keys.length) return null;
  const shot: Shot = { id: str(o.id, 40) || `shot-${n + 1}`, name: str(o.name, 40) || `Shot ${n + 1}`, dur, keys };
  if (typeof o.ease === 'string' && (EASES as string[]).includes(o.ease)) shot.ease = o.ease as Ease;
  const shake = num(o.shake, 0, 2);
  if (shake) shot.shake = shake;
  const speed = num(o.speed, 0.05, 2);
  if (speed !== undefined && speed !== 1) shot.speed = speed;
  const fadeIn = num(o.fadeIn, 0, dur);
  if (fadeIn) shot.fadeIn = fadeIn;
  const fadeOut = num(o.fadeOut, 0, dur);
  if (fadeOut) shot.fadeOut = fadeOut;
  const clock = num(o.clock, 0, 1e11);
  if (clock !== undefined) shot.clock = clock;
  const race = num(o.race, 0, RACE_MOST);
  if (race !== undefined) shot.race = r2(race);
  if (o.time === 'dawn' || o.time === 'day' || o.time === 'sunset' || o.time === 'dusk' || o.time === 'night') shot.time = o.time satisfies SkyTime;
  if (typeof o.rain === 'boolean') shot.rain = o.rain;
  if (o.follow && typeof o.follow === 'object') {
    const fo = o.follow as Record<string, unknown>;
    const subject = cleanSubject(fo.subject);
    if (subject) shot.follow = { subject, how: fo.how === 'aim' ? 'aim' : 'ride', ...(fo.lean === true && fo.how !== 'aim' ? { lean: true } : {}) } satisfies Follow;
  }
  if (Array.isArray(o.cards)) {
    const cards: Card[] = [];
    for (const c of o.cards.slice(0, MAX_CARDS)) {
      if (!c || typeof c !== 'object') continue;
      const cc = c as Record<string, unknown>;
      const kind = cc.kind === 'logo' || cc.kind === 'title' ? cc.kind : 'line';
      const from = num(cc.from, 0, dur);
      const to = num(cc.to, 0, dur);
      if (from === undefined || to === undefined) continue;
      const card: Card = { kind, from, to };
      const text = typeof cc.text === 'string' ? cleanText(cc.text) : '';
      const sub = typeof cc.sub === 'string' ? cleanText(cc.sub) : '';
      if (text) card.text = text;
      if (sub) card.sub = sub;
      if (cc.place === 'low' || cc.place === 'centre') card.place = cc.place;
      cards.push(card);
    }
    if (cards.length) shot.cards = cards;
  }
  return shot;
}

/** A film read back from the browser (or a file), made sound: null if there's nothing of one in it */
export function cleanFilm(v: unknown): Film | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  if (!Array.isArray(o.shots)) return null;
  const shots: Shot[] = [];
  for (const s of o.shots.slice(0, MAX_SHOTS)) {
    const shot = cleanShot(s, shots.length);
    if (shot) shots.push({ ...shot, id: freeId(shot.id, shots.map((x) => x.id)) });
  }
  if (!shots.length) return null;
  const len = shots.reduce((t, x) => t + x.dur, 0);
  const props: Prop[] = [];
  if (Array.isArray(o.props))
    for (const v of o.props.slice(0, MAX_PROPS + CREW_SCENES.length * CO_STARS.length)) {
      const p = cleanProp(v, len);
      if (p && (p.crew || props.filter((x) => !x.crew).length < MAX_PROPS)) props.push({ ...p, id: freeId(p.id, props.map((x) => x.id)) });
    }
  // (a shot following a thing the film hasn't: it follows nothing)
  for (const sh of shots) if (sh.follow?.subject.kind === 'prop' && !props.some((p) => sh.follow?.subject.kind === 'prop' && p.id === sh.follow.subject.id)) delete sh.follow;
  const fight = cleanFight(o.fight, len);
  // (a shot on a fight the film hasn't: it follows nothing)
  if (!fight) for (const sh of shots) if (sh.follow?.subject.kind === 'fight') delete sh.follow;
  const range = cleanRange(o.range, len);
  if (!range) for (const sh of shots) if (sh.follow?.subject.kind === 'range') delete sh.follow;
  const race = cleanRace(o.race, len);
  if (!race)
    for (const sh of shots) {
      if (sh.follow?.subject.kind === 'race') delete sh.follow;
      delete sh.race;
    }
  const id = freeId(str(o.id, 40) || 'film', []);
  const f: Film = { id, name: str(o.name, 40) || 'Film', night: o.night !== false, bars: o.bars !== false, fov: num(o.fov, 15, 90) ?? 42, shots };
  if (o.rain === true) f.rain = true;
  if (props.length) f.props = props;
  if (o.look && typeof o.look === 'object') f.look = cleanLook(o.look);
  if (fight) f.fight = fight;
  if (range) f.range = range;
  if (race) f.race = race;
  const row = cleanRow(o.row, len);
  if (row) f.row = row;
  const clock = num(o.clock, 0, 1e11);
  if (clock !== undefined) f.clock = clock;
  // (a shot setting the clock in a film without one: the film is given one)
  else if (shots.some((s) => s.clock !== undefined)) f.clock = shots.find((s) => s.clock !== undefined)!.clock;
  // (its walks with laid along their leaders: Phase 4e)
  return relayWith(seenSound(f));
}

/** The films kept in the browser, from what was stored (anything broken left out, each id once) */
export function cleanFilms(raw: unknown): Film[] {
  const list = raw && typeof raw === 'object' && Array.isArray((raw as { films?: unknown }).films) ? (raw as { films: unknown[] }).films : [];
  const out: Film[] = [];
  for (const v of list.slice(0, MAX_FILMS)) {
    const f = cleanFilm(v);
    if (f && !out.some((x) => x.id === f.id)) out.push(f);
  }
  return out;
}
/** What's stored */
export const packFilms = (films: Film[]) => ({ v: 1, films: films.slice(0, MAX_FILMS) });

/** A film kept (by its id: one there already is replaced), the newest first */
export function keepFilm(films: Film[], f: Film): Film[] {
  return [f, ...films.filter((x) => x.id !== f.id)].slice(0, MAX_FILMS);
}

// ----- Copied out -----

/** A value as code (keys bare where they can be, strings in single quotes, small arrays on one line) */
function code(v: unknown, pad: string): string {
  if (typeof v === 'string') return `'${v.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  if (Array.isArray(v)) {
    if (v.every((x) => typeof x !== 'object')) return `[${v.map((x) => code(x, pad)).join(', ')}]`;
    const inner = pad + '  ';
    return `[\n${v.map((x) => inner + code(x, inner)).join(',\n')},\n${pad}]`;
  }
  if (v && typeof v === 'object') {
    const entries = Object.entries(v).filter(([, x]) => x !== undefined);
    const flat = entries.map(([k, x]) => `${/^[A-Za-z_$][\w$]*$/.test(k) ? k : code(k, pad)}: ${code(x, pad + '  ')}`);
    const one = `{ ${flat.join(', ')} }`;
    if (one.length <= 110 && !one.includes('\n')) return one;
    const inner = pad + '  ';
    return `{\n${entries.map(([k, x]) => `${inner}${/^[A-Za-z_$][\w$]*$/.test(k) ? k : code(k, inner)}: ${code(x, inner)}`).join(',\n')},\n${pad}}`;
  }
  return 'undefined';
}

/** A film as code for films.ts (a const named for its id), its problems as comments over it */
export function filmSource(f: Film): string {
  const name = f.id.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^(\d)/, '_$1') || 'FILM';
  const problems = filmProblems(f).map((p) => `// (to fix) ${p}\n`).join('');
  return `${problems}// (made in director's mode: the words on its cards are draft until the owner says)\nexport const ${name}: Film = ${code(f, '')};\n`;
}

// ----- Moments on foot (Phase 4d) -----

/** How long the editor holds him for a moment that lasts while he stands there (a look, a sit, a lean: the film's seconds, past its way in and out) */
export const MOMENT_HOLD = 1.5;
/** walk.ts's radius for him (what a vault needs clear either side) */
const RADIUS = 0.17;

/**
 * A moment on Degen's key `k` (Phase 4d), at the thing `on` (a point in the city, clicked): his key moved to where he
 * stands for it (short of the door, the counter or the crate facing it, in front of the bench with his back to it, on
 * the point facing back the way he came for a seat that isn't a bench), and, for a look, a sit or a lean, a hold there
 * after it, the rest of his path put back by as long (as far as the film's end lets it). A vault goes over the low
 * thing straight ahead of him (`boxes`: the solids round him), its landing a key of its own. `null` takes it off.
 * Unchanged where it can't be (not on foot, at nothing, nothing low ahead).
 */
export function momentKey(f: Film, id: string, k: number, moment: FilmMoment | null, on?: V3, boxes: Box[] = []): Film {
  const p = f.props?.find((x) => x.id === id);
  const key = p?.keys[k];
  if (!p || !key || p.kind !== 'degen' || key.ride) return f;
  if (!moment) {
    return putProp(f, id, (x) => {
      const keys = [...x.keys];
      const { moment: _m, on: _o, over: _v, lookAt: _l, ...rest } = keys[k];
      keys[k] = rest;
      return { ...x, keys };
    });
  }
  if (!FILM_MOMENTS.includes(moment)) return f;
  if (AT_THINGS.includes(moment) && !on) return f;
  // (with someone: `pairKey()`)
  if (isPaired(moment)) return f;
  const len = filmLength(f);
  // (the way he comes at it: from his key before this one, else where he stands)
  const prev = p.keys[k - 1];
  const pose = propAt(f, p, key.at);
  const fx = prev && Math.hypot(prev.x - key.x, prev.z - key.z) > 0.05 ? prev.x : key.x - Math.cos(pose.yaw);
  const fz = prev && Math.hypot(prev.x - key.x, prev.z - key.z) > 0.05 ? prev.z : key.z + Math.sin(pose.yaw);
  const y = groundUnder(key.x, key.z);
  let at: { x: number; z: number } = { x: key.x, z: key.z };
  let over: FilmOver | undefined;
  let land: { x: number; z: number; dur: number } | null = null;
  if (on) {
    const o = { x: on[0], z: on[2] };
    if (moment === 'door') at = doorMark(o, fx, fz, y);
    else if (moment === 'lean') at = counterMark(o, on[1], y, fx, fz);
    else if (moment === 'pick' || moment === 'put') at = crateMark(moment, o, fx, fz, y);
    else if (moment === 'sit') {
      // (the bench by the point, else the point itself, his back to it facing the way he came from)
      const b = benchNear(o.x, o.z);
      at = benchMark(b ?? { x: o.x, z: o.z, ry: Math.atan2(fx - o.x, fz - o.z) }, y);
    }
  }
  if (moment === 'vault') {
    // (straight ahead of him the way he's going: his heading at the key, the vault's way as walk mode's yaw)
    const dir = pose.yaw + Math.PI / 2;
    const ov = overAhead(key.x, key.z, dir, y, boxes, RADIUS);
    if (!ov || staged(ov) || !overLand(ov, groundUnder(ov.x1, ov.z1))) return f;
    over = { kind: ov.kind as FilmOver['kind'], near: ov.near, far: ov.far, top: ov.top };
    land = { x: ov.x1, z: ov.z1, dur: ov.dur };
  }
  return putProp(f, id, (x) => {
    let keys = [...x.keys];
    const { act: _a, lookAt: _l, with: _w, along: _g, ...rest } = keys[k];
    keys[k] = keyOf(rest.at, { ...rest, ...at, moment, on, over }, STOPPING.includes(moment) || rest.stop);
    if (land) {
      // (the landing: a key of its own, as long on as the vault takes; any of his in between taken off)
      const end = r2(paceOn(f, key.at, land.dur));
      if (end - key.at < SAME_KEY) return null;
      keys = keys.filter((q, j) => j <= k || q.at > end + SAME_KEY);
      keys.splice(k + 1, 0, keyOf(end, { x: land.x, z: land.z }));
    } else if (LASTING.includes(moment) && !(k + 1 < keys.length && Math.hypot(keys[k + 1].x - keys[k].x, keys[k + 1].z - keys[k].z) < 0.05)) {
      // (a look, a sit or a lean held: a copy of the key a while on, the rest of his path put back by as long)
      const room = len - keys[keys.length - 1].at;
      const by = r2(Math.min(MOMENT_IN[moment] + MOMENT_OUT[moment] + MOMENT_HOLD, k === keys.length - 1 ? len - key.at : room));
      if (by >= SAME_KEY * 2 && keys.length < MAX_PROP_KEYS) {
        keys = keys.map((q, j) => (j <= k ? q : { ...q, at: r2(q.at + by) }));
        const { moment: _m, on: _o, over: _v, ...plain } = keys[k];
        keys.splice(k + 1, 0, { ...plain, at: r2(key.at + by), stop: true });
      }
    }
    return { ...x, keys };
  });
}

/** The moments' names in the editor */
export const MOMENT_NAMES: Record<FilmMoment, string> = { door: 'Door', look: 'Look', camera: 'To camera', sit: 'Sit', lean: 'Lean', pick: 'Pick up', put: 'Put down', jump: 'Jump', vault: 'Vault', bump: 'Fist bump', five: 'High five' };

// ----- Co-stars (Phase 4e) -----

/** Who an actor is: Degen, or a co-star in their own look (a name as the editor gave it follows: "Degen 2" to "Smilex 1") */
export function setWho(f: Film, id: string, who: Who): Film {
  return putProp(f, id, (p) => {
    if (!isActor(p) || whoOf(p) === who) return null;
    const q: Prop = { ...p };
    if (who === 'degen') delete q.who;
    else if (CO_STARS.includes(who)) q.who = who;
    else return null;
    // (a name as the editor gave it, "Degen on bike 2", follows, numbered after the film's others of them)
    const was = WHO_NAMES[whoOf(p)];
    const m = /^(.*) \d+$/.exec(p.name);
    if (m && m[1].startsWith(was)) {
      const n = (f.props ?? []).filter((x) => x !== p && x.kind === p.kind && whoOf(x) === who).length + 1;
      q.name = `${WHO_NAMES[who]}${m[1].slice(was.length)} ${n}`;
    }
    return q;
  });
}

/** A walk with's gaps longer than this (the film's seconds) are split in halves while there's room */
const WITH_SPLIT = 1.5;

/** A walk with laid along its leader's path, from its key to the walker's next key of his own (else the leader's last) */
function relayOne(f: Film, p: Prop): Prop {
  const own = p.keys.filter((k) => !k.along);
  const out: PropKey[] = [];
  const len = filmLength(f);
  own.forEach((k, i) => {
    const lead = k.with ? f.props?.find((x) => x.id === k.with!.id) : undefined;
    if (!k.with || !lead || lead === p || !isActor(lead) || !lead.keys.length) return void out.push(k);
    const side = k.with.side;
    const next = own[i + 1];
    const t0 = k.at;
    const lag = side === 'behind' ? WITH_LAG : 0;
    const t1 = next ? next.at : Math.min(len, lead.keys[lead.keys.length - 1].at + lag);
    const s0 = withSpot(f, lead, side, t0);
    out.push(keyOf(t0, { ...k, x: s0.x, z: s0.z }, k.stop));
    // (the leader's own keys between, and the end if he has no key of his own after, the gaps halved while long and
    // there's room for them)
    const budget = () => MAX_PROP_KEYS - own.length - out.filter((q) => q.along).length;
    const tidy = (xs: number[]) => [...new Set(xs.map(r2))].sort((x, y) => x - y).filter((t, j, all) => t > t0 + SAME_KEY && t < t1 - SAME_KEY && (!j || t - all[j - 1] >= SAME_KEY));
    // (and where the leader sets off again from a moment that stops them)
    const off = lead.keys.filter((q) => q.moment && STOPPING.includes(q.moment)).map((q) => paceOn(f, q.at, MOMENT_IN[q.moment!] + MOMENT_OUT[q.moment!]));
    let ts = tidy([...lead.keys.map((q) => q.at), ...off].map((t) => t + lag));
    const end = !next && t1 - t0 >= SAME_KEY ? [r2(t1)] : [];
    for (let pass = 0; pass < 3; pass++) {
      const all = [t0, ...ts, t1];
      const add: number[] = [];
      for (let j = 1; j < all.length; j++) if (all[j] - all[j - 1] > WITH_SPLIT) add.push((all[j] + all[j - 1]) / 2);
      if (!add.length || ts.length + add.length + end.length > budget()) break;
      ts = tidy([...ts, ...add]);
    }
    ts = [...ts.slice(0, Math.max(0, budget() - end.length)), ...end];
    for (const t of ts) {
      const s = withSpot(f, lead, side, t);
      out.push(keyOf(t, { x: s.x, z: s.z, along: true }, s.still));
    }
  });
  return { ...p, keys: out };
}

/**
 * Every walk with laid again along its leader's path as it is now (Phase 4e: the editor's every change goes through it),
 * a walker walking with one who walks with another after them. The same film when nothing moves.
 */
export function relayWith(f0: Film): Film {
  // (the scenes' co-stars laid first: Phase 4f; a shot following one who's gone keeps its camera, following nothing)
  const laid = layCrew(f0);
  let f = laid;
  if (laid !== f0) {
    const gone = (f0.props ?? []).filter((p) => p.crew && !laid.props?.some((q) => q.id === p.id));
    if (gone.length) f = layCrew(gone.reduce((g, p) => removeProp(g, p.id), f0));
  }
  if (!f.props?.some((p) => p.keys.some((k) => k.with || k.along || isPaired(k.moment)))) return f;
  const g = layPairs(relayWalks(unlayPairs(f)));
  return JSON.stringify(g.props) === JSON.stringify(f.props) ? f : g;
}

/** The walks with alone */
function relayWalks(f: Film): Film {
  let g = f;
  for (let pass = 0; pass < (f.props?.length ?? 0); pass++) {
    let moved = false;
    for (const p of g.props ?? []) {
      if (!p.keys.some((k) => k.with || k.along)) continue;
      const q = relayOne(g, p);
      if (JSON.stringify(q.keys) === JSON.stringify(p.keys)) continue;
      g = putProp(g, p.id, () => q);
      moved = true;
    }
    if (!moved) break;
  }
  return g;
}

// ----- Two together (Phase 4g) -----

const pairLaid = (k: PropKey) => !!k.along && isPaired(k.moment);
/** The other one's keys for the film's fist bumps and high fives taken off again (their only key stays, a plain one of their own) */
function unlayPairs(f: Film): Film {
  if (!f.props?.some((p) => p.keys.some(pairLaid))) return f;
  const props = f.props.map((p) => {
    if (!p.keys.some(pairLaid)) return p;
    const keys = p.keys.filter((k) => !pairLaid(k));
    if (keys.some((k) => !k.along)) return { ...p, keys };
    const k = p.keys.find(pairLaid)!;
    return { ...p, keys: [keyOf(k.at, { x: k.x, z: k.z }, true)] };
  });
  return { ...f, props };
}
/** How long after it one who walks with someone takes to fall in beside them again (seconds) */
const FALL_IN = 0.5;
/** How long the two stand there for it (the film's seconds, from `at`) */
const pairEnd = (f: Film, m: PairMoment, at: number) => paceOn(f, at, MOMENT_IN[m] + MOMENT_OUT[m]);

/**
 * The other one's key for every fist bump and high five, in the film's order: at its moment, `PAIR_GAP` from the first
 * on the side they'd be on then, doing it back. Not laid over a key of their own that does something else (the film's
 * problems say no one's there).
 */
function layPairs(f: Film): Film {
  const all = (f.props ?? []).flatMap((p) => (p.kind === 'degen' && !p.crew ? p.keys.filter((k) => !k.along && isPaired(k.moment)).map((k) => ({ id: p.id, k })) : []));
  let g = f;
  for (const { id, k } of all.sort((a, b) => a.k.at - b.k.at)) {
    const m = k.moment as PairMoment;
    const o = g.props?.find((x) => x.id === k.lookAt);
    if (!o || o.id === id || o.kind !== 'degen' || o.crew) continue;
    const mine = o.keys.find((q) => !q.along && Math.abs(q.at - k.at) < SAME_KEY);
    if (mine && (mine.act || mine.moment || mine.ride || mine.with)) continue;
    const q = propAt(g, o, k.at);
    let dx = q.x - k.x;
    let dz = q.z - k.z;
    const d = Math.hypot(dx, dz);
    // (on the same spot: at the first one's left)
    if (d < 0.05) {
      const yaw = propAt(g, g.props!.find((x) => x.id === id)!, k.at).yaw;
      (dx = -Math.sin(yaw)), (dz = -Math.cos(yaw));
    } else (dx /= d), (dz /= d);
    // (there already, to the centimetre: left where they are, so laying it again never moves them)
    const spot = Math.abs(d - PAIR_GAP[m]) < 0.011 ? { x: q.x, z: q.z } : { x: k.x + dx * PAIR_GAP[m], z: k.z + dz * PAIR_GAP[m] };
    const end = pairEnd(g, m, k.at);
    g = putProp(g, o.id, (x) => {
      const keys = x.keys.filter((y) => Math.abs(y.at - k.at) >= SAME_KEY && !(y.along && y.at > k.at && y.at < end + SAME_KEY));
      if (keys.length >= MAX_PROP_KEYS) return null;
      keys.push(keyOf(k.at, { ...spot, moment: m, lookAt: id, along: true }, true));
      return { ...x, keys: keys.sort((a, b) => a.at - b.at) };
    });
  }
  return g;
}

/** The actors on foot he could do it with, the nearest at `at` first */
export function pairWith(f: Film, id: string, at: number): Prop[] {
  const p = f.props?.find((x) => x.id === id);
  if (!p) return [];
  const a = propAt(f, p, at);
  const far = (o: Prop) => {
    const b = propAt(f, o, at);
    return Math.hypot(b.x - a.x, b.z - a.z);
  };
  return (f.props ?? []).filter((o) => o !== p && o.kind === 'degen' && !o.crew && rideAt(f, o, at)?.phase !== 'seated').sort((x, y) => far(x) - far(y));
}

/**
 * A fist bump or a high five on key `k`, with the actor `other` (else whoever's nearest): they come to him for it and
 * go on after as they were (what they'd have done meanwhile taken off, a walk with taken up again after). Unchanged
 * where there's no one.
 */
export function pairKey(f: Film, id: string, k: number, moment: PairMoment, other?: string): Film {
  const p = f.props?.find((x) => x.id === id);
  const key = p?.keys[k];
  if (!p || !key || p.kind !== 'degen' || p.crew || key.ride || key.along) return f;
  const could = pairWith(f, id, key.at);
  const o = other === undefined ? could[0] : could.find((x) => x.id === other);
  if (!o) return f;
  const { act: _a, moment: _m, on: _o, over: _v, lookAt: _l, with: _w, ...rest } = key;
  let g = putProp(unlayPairs(f), id, (x) => ({ ...x, keys: x.keys.map((q) => (Math.abs(q.at - key.at) < 1e-9 ? { ...rest, moment, lookAt: o.id, stop: true } : q)) }));
  const end = r2(pairEnd(g, moment, key.at));
  const again = r2(end + FALL_IN);
  g = putProp(g, o.id, (x) => {
    const busy = (q: PropKey) => !q.along && q.at > key.at - SAME_KEY && q.at < end;
    if (!x.keys.some(busy)) return null;
    const walk = x.keys.find((q) => busy(q) && q.with);
    const keys = x.keys.filter((q) => !busy(q));
    // (walking with someone from about then: from after it instead)
    if (walk && again <= filmLength(g) && !keys.some((q) => q.at > end && q.at < again + SAME_KEY)) keys.push({ ...walk, at: again });
    if (!keys.some((q) => !q.along)) keys.push(keyOf(key.at, propAt(g, x, key.at), true));
    return { ...x, keys: keys.sort((a, b) => a.at - b.at) };
  });
  return relayWith(g);
}

/** The camera on a fist bump or a high five: across from the two of them on the side it's on now, a slow push in through the shot */
export function pairShot(f: Film, id: string, k: number, cam: CamNow): Film {
  const p = f.props?.find((x) => x.id === id);
  const key = p?.keys[k];
  const o = p && key && pairOf(f, p, key);
  if (!p || !key || !o) return f;
  const { index, shot } = shotAt(f, key.at);
  const b = propAt(f, o, key.at);
  const y = groundUnder(key.x, key.z);
  const mx = (key.x + b.x) / 2;
  const mz = (key.z + b.z) / 2;
  let nx = -(b.z - key.z);
  let nz = b.x - key.x;
  const n = Math.hypot(nx, nz) || 1;
  const side = (cam.pos[0] - mx) * nx + (cam.pos[2] - mz) * nz < 0 ? -1 : 1;
  (nx = (nx / n) * side), (nz = (nz / n) * side);
  const at = (d: number, up: number): V3 => r3([mx + nx * d, y + up, mz + nz * d]);
  const target: V3 = r3([mx, y + 0.62, mz]);
  const keys: CamKey[] = [
    { at: 0, pos: at(1.75, 0.72), target },
    { at: shot.dur, pos: at(1.35, 0.66), target },
  ];
  return setShot(f, index, { follow: undefined, keys });
}

/**
 * Walking in a line (Phase 4g): from key `k` the film's other two (Degen and the co-stars: `WHO`) at his left and his
 * right, abreast to the end of his path; one on foot in the film already joins him from there, one who isn't is put in
 */
export function lineUp(f: Film, id: string, k: number): Film {
  const p = f.props?.find((x) => x.id === id);
  const key = p?.keys[k];
  if (!p || !key || p.kind !== 'degen' || p.crew || key.ride || key.along) return f;
  let g = f;
  const others = WHO.filter((w) => w !== whoOf(p));
  for (const [i, who] of others.entries()) {
    const side: WithSide = i === 0 ? 'left' : 'right';
    let o = g.props!.find((x) => x.id !== id && x.kind === 'degen' && !x.crew && whoOf(x) === who);
    if (o && withRing(g, o.id, id)) return f;
    if (!o) {
      const s = withSpot(g, g.props!.find((x) => x.id === id)!, side, key.at);
      const had = g.props!.length;
      g = addProp(g, 'degen', s, key.at);
      if (g.props!.length === had) return f;
      o = g.props![had];
      g = setWho(g, o.id, who);
      // (seen when he is)
      if (p.only) g = putProp(g, o.id, (x) => ({ ...x, only: [...p.only!] }));
    }
    const oid = o.id;
    g = putProp(g, oid, (x) => ({ ...x, keys: [...x.keys.filter((q) => q.at < key.at - SAME_KEY), keyOf(key.at, withSpot(g, p, side, key.at))] }));
    g = walkWith(g, oid, g.props!.find((x) => x.id === oid)!.keys.length - 1, id, side);
  }
  return relayWith(g);
}

/** On foot, from key `k`, walking with the actor `lead` (at its `side`), or with no one (`null`), and laid at once */
export function walkWith(f: Film, id: string, k: number, lead: string | null, side: WithSide = 'left'): Film {
  const p = f.props?.find((x) => x.id === id);
  const key = p?.keys[k];
  if (!p || !key || p.kind !== 'degen' || key.ride || key.along) return f;
  const { act: _a, moment: _m, on: _o, over: _v, lookAt: _l, with: _w, ...rest } = key;
  if (lead !== null) {
    const o = f.props?.find((x) => x.id === lead);
    if (!o || o === p || !isActor(o) || !WITH_SIDES.includes(side) || withRing(f, id, lead)) return f;
  }
  const g = putProp(f, id, (x) => {
    const keys = [...x.keys];
    keys[k] = lead === null ? rest : { ...rest, with: { id: lead, side } };
    return { ...x, keys };
  });
  return relayWith(g);
}

/** A look on key `k` at the co-star `target` (Phase 4e), held as a look at a thing is, his eyes on them as they go */
export function lookAtKey(f: Film, id: string, k: number, target: string): Film {
  const p = f.props?.find((x) => x.id === id);
  const o = f.props?.find((x) => x.id === target);
  const key = p?.keys[k];
  if (!p || !key || !o || o === p || !isActor(o)) return f;
  const q = propAt(f, o, key.at);
  const g = momentKey(f, id, k, 'look', [q.x, q.y + EYE_UP, q.z]);
  if (g === f) return f;
  return putProp(g, id, (x) => {
    const keys = [...x.keys];
    const { on: _o, ...rest } = keys[k];
    keys[k] = { ...rest, lookAt: target };
    return { ...x, keys };
  });
}

// ----- A fight (Phase 5) -----

/** A fight put in at `at` (film seconds): the gym's first opponent, on a seed Degen wins */
export function addFight(f: Film, at: number): Film {
  const len = filmLength(f);
  const g: FilmFight = { foe: 'easy', seed: 0, at: r2(clamp(at, 0, Math.max(0, len - 0.05))) };
  return { ...f, fight: { ...g, seed: nextSeed(g, true) } };
}
/** The fight changed (its opponent, seed, start, style, slow motion, crowd) */
export function setFight(f: Film, patch: { foe?: BotLevel; seed?: number; at?: number; style?: StyleId; slow?: boolean; crowd?: boolean; fx?: boolean; costars?: boolean }): Film {
  if (!f.fight) return f;
  const g: FilmFight = { ...f.fight };
  if (patch.foe && BOT_LEVELS.includes(patch.foe)) g.foe = patch.foe;
  if (patch.seed !== undefined && Number.isFinite(patch.seed)) g.seed = Math.round(clamp(patch.seed, 0, SEEDS - 1));
  if (patch.at !== undefined && Number.isFinite(patch.at)) g.at = r2(clamp(patch.at, 0, Math.max(0, filmLength(f) - 0.05)));
  if (patch.style && FIGHT_STYLES.includes(patch.style)) {
    if (patch.style === 'brawler') delete g.style;
    else g.style = patch.style;
  }
  if (patch.slow === false) g.slow = false;
  else if (patch.slow === true) delete g.slow;
  if (patch.crowd === true) g.crowd = true;
  else if (patch.crowd === false) delete g.crowd;
  if (patch.fx === false) g.fx = false;
  else if (patch.fx === true) delete g.fx;
  if (patch.costars === true) g.costars = true;
  else if (patch.costars === false) delete g.costars;
  return { ...f, fight: g };
}
/** Another fight from the same corner: the next seed (one Degen wins, if asked) */
export function reseedFight(f: Film, wins: boolean): Film {
  return f.fight ? setFight(f, { seed: nextSeed(f.fight, wins) }) : f;
}
/** The fight taken out, and the shots on it following nothing */
export function dropFight(f: Film): Film {
  if (!f.fight) return f;
  const out: Film = { ...f, shots: f.shots.map((s) => (s.follow?.subject.kind === 'fight' ? { ...s, follow: undefined } : s)) };
  delete out.fight;
  for (const s of out.shots) if (!s.follow) delete s.follow;
  return out;
}
/** Shot `i` on one of the ring's cameras (filmfight.ts `RING_FRAMES`): following the fight, its keys started again */
export function ringShot(f: Film, i: number, name: string): Film {
  const s = f.shots[i];
  if (!f.fight || !s) return f;
  const fr = ringFraming(name);
  const keys: CamKey[] = [{ at: 0, pos: [...fr.pos], target: [...fr.target] }];
  if (fr.to) keys.push({ at: s.dur, pos: [...fr.to.pos], target: [...fr.to.target] });
  return setShot(f, i, { follow: { subject: { kind: 'fight', who: fr.who }, how: fr.how }, keys });
}

// ----- A range scene (Phase 6) -----

/** A range scene put in at `at` (film seconds): the rifle, on the mark by the Emporium's block */
export function addRange(f: Film, at: number): Film {
  const len = filmLength(f);
  return { ...f, range: { at: r2(clamp(at, 0, Math.max(0, len - 0.05))), ...RANGE_MARK, gun: 'rifle', clock: 0, seed: 1 } };
}
/** The range scene changed (its start, mark, gun, the drones' clock, seed, slow motion, effects) */
export function setRange(f: Film, patch: { at?: number; x?: number; z?: number; gun?: WeaponId; clock?: number; seed?: number; slow?: boolean; fx?: boolean; costars?: boolean }): Film {
  if (!f.range) return f;
  const g: FilmRange = { ...f.range };
  const fin = (v: number | undefined): v is number => v !== undefined && Number.isFinite(v);
  if (fin(patch.at)) g.at = r2(clamp(patch.at, 0, Math.max(0, filmLength(f) - 0.05)));
  if (fin(patch.x)) g.x = r2(clamp(patch.x, -1e4, 1e4));
  if (fin(patch.z)) g.z = r2(clamp(patch.z, -1e4, 1e4));
  if (patch.gun && RANGE_GUNS.includes(patch.gun)) g.gun = patch.gun;
  if (fin(patch.clock)) g.clock = r2(clamp(patch.clock, 0, 1e6));
  if (fin(patch.seed)) g.seed = Math.round(clamp(patch.seed, 0, SEEDS - 1));
  if (patch.slow === false) g.slow = false;
  else if (patch.slow === true) delete g.slow;
  if (patch.fx === false) g.fx = false;
  else if (patch.fx === true) delete g.fx;
  if (patch.costars === true) g.costars = true;
  else if (patch.costars === false) delete g.costars;
  return { ...f, range: g };
}
/** The range scene taken out, and the shots on it following nothing */
export function dropRange(f: Film): Film {
  if (!f.range) return f;
  const out: Film = { ...f, shots: f.shots.map((s) => (s.follow?.subject.kind === 'range' ? { ...s, follow: undefined } : s)) };
  delete out.range;
  for (const s of out.shots) if (!s.follow) delete s.follow;
  return out;
}
/** Shot `i` on one of the range's cameras (filmrange.ts `RANGE_FRAMES`): following it, its keys started again */
export function rangeShot(f: Film, i: number, name: string): Film {
  const s = f.shots[i];
  if (!f.range || !s) return f;
  const fr = rangeFraming(name);
  const keys: CamKey[] = [{ at: 0, pos: [...fr.pos], target: [...fr.target] }];
  if (fr.to) keys.push({ at: s.dur, pos: [...fr.to.pos], target: [...fr.to.target] });
  return setShot(f, i, { follow: { subject: { kind: 'range', who: fr.who }, how: fr.how }, keys });
}

// ----- A race (Phase 7) -----

/** The paint a race starts in */
export const RACE_PAINT: PaintId = 'red';
/** A race put in at `at` (film seconds): Riverside Raceway, the Rocket, the first seed */
export function addRace(f: Film, at: number): Film {
  const len = filmLength(f);
  return { ...f, race: { at: r2(clamp(at, 0, Math.max(0, len - 0.05))), course: 'riverside', kart: 'rocket', paint: RACE_PAINT, seed: 1 } };
}
/** The race changed (its start, way round, kart, paint, seed, slow motion) */
export function setRace(f: Film, patch: { at?: number; course?: Course2Id; kart?: KartId; paint?: PaintId; seed?: number; slow?: boolean; costars?: boolean }): Film {
  if (!f.race) return f;
  const g: FilmRace = { ...f.race };
  if (patch.at !== undefined && Number.isFinite(patch.at)) g.at = r2(clamp(patch.at, 0, Math.max(0, filmLength(f) - 0.05)));
  if (patch.course && RACE_COURSES.includes(patch.course)) g.course = patch.course;
  if (patch.kart && PLAYER_KARTS.includes(patch.kart)) g.kart = patch.kart;
  if (patch.paint && CAR_PAINTS.some((c) => c.id === patch.paint)) g.paint = patch.paint;
  if (patch.seed !== undefined && Number.isFinite(patch.seed)) g.seed = Math.round(clamp(patch.seed, 0, SEEDS - 1));
  if (patch.slow === false) g.slow = false;
  else if (patch.slow === true) delete g.slow;
  if (patch.costars === true) g.costars = true;
  else if (patch.costars === false) delete g.costars;
  return { ...f, race: g };
}
/** The race taken out: the shots on it following nothing, none putting it on */
export function dropRace(f: Film): Film {
  if (!f.race) return f;
  const out: Film = {
    ...f,
    shots: f.shots.map((s) => {
      const n: Shot = { ...s };
      if (n.follow?.subject.kind === 'race') delete n.follow;
      delete n.race;
      return n;
    }),
  };
  delete out.race;
  return out;
}
/** Shot `i` putting the race on to `s` of its seconds at its cut (undefined: running on) */
export function raceAt(f: Film, i: number, s: number | undefined): Film {
  const sh = f.shots[i];
  if (!f.race || !sh) return f;
  const n: Shot = { ...sh };
  if (s === undefined || !Number.isFinite(s)) delete n.race;
  else n.race = r2(clamp(s, 0, RACE_MOST));
  return { ...f, shots: f.shots.map((x, j) => (j === i ? n : x)) };
}
/** Shot `i` on one of the race's cameras (filmrace.ts `RACE_FRAMES`): following it, its keys started again; Trackside
 * stands beside the next bend Degen comes to after the shot's cut */
export function raceShot(f: Film, i: number, name: string, clockAtCut: number): Film {
  const s = f.shots[i];
  if (!f.race || !s) return f;
  const fr = raceFraming(name);
  const pos: V3 = fr.how === 'aim' ? trackside(f.race, Math.max(0, clockAtCut)) : [...fr.pos];
  const keys: CamKey[] = [{ at: 0, pos, target: [...fr.target] }];
  if (fr.to) keys.push({ at: s.dur, pos: [...fr.to.pos], target: [...fr.to.target] });
  return setShot(f, i, { follow: { subject: { kind: 'race', who: fr.who }, how: fr.how }, keys });
}
/** Is the race worked out yet (for the editor's moments) */
export const raceOf = (f: Film) => (f.race ? raceRun(f.race) : null);
