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
import { filmLength, filmProblems, fromFrame, shotAt, type Cam, type CamKey, type Card, type Ease, type Film, type Follow, type Shot, type SkyTime, type Subject, type SubjectPose, type V3 } from './film';
import { groundUnder } from './freecam';
import { WALL_INNER } from './wall';
import { inWater, WATER_Y } from './river';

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
export function toFrame(p: SubjectPose, w: V3): V3 {
  const fx = Math.cos(p.yaw);
  const fz = -Math.sin(p.yaw);
  const dx = w[0] - p.x;
  const dz = w[2] - p.z;
  return [fx * dx + fz * dz, w[1] - p.y, -fz * dx + fx * dz];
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
    const wp = old?.how === 'ride' && was ? fromFrame(was, k.pos) : k.pos;
    const wt = old && was ? fromFrame(was, k.target) : k.target;
    return { ...k, pos: r3(follow?.how === 'ride' && now ? toFrame(now, wp) : wp), target: r3(follow && now ? toFrame(now, wt) : wt) };
  });
  return setShot(f, i, { follow, keys });
}

/** A key from where the camera is, for a shot (in its followed thing's frame where it follows one, `pose` where that is) */
export function keyFrom(f: Film, shot: Shot, at: number, cam: CamNow, pose: SubjectPose | null): CamKey {
  let pos = cam.pos;
  let target = cam.target;
  if (shot.follow && pose) {
    if (shot.follow.how === 'ride') pos = toFrame(pose, pos);
    target = toFrame(pose, target);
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
  shots.splice(clamp(after + 1, 0, shots.length), 0, shot);
  return { ...f, shots };
}

/** The same shot again, after it */
export function dupShot(f: Film, i: number): Film {
  const s = f.shots[i];
  if (!s || f.shots.length >= MAX_SHOTS) return f;
  const shots = [...f.shots];
  shots.splice(i + 1, 0, { ...copy(s), id: freeId(s.id, f.shots.map((x) => x.id)), name: `${s.name} again` });
  return { ...f, shots };
}

/** A shot taken out (the last one stays: a film has one at least) */
export function removeShot(f: Film, i: number): Film {
  if (f.shots.length <= 1 || !f.shots[i]) return f;
  return { ...f, shots: f.shots.filter((_, j) => j !== i) };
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
  return setShot(f, i, { dur: d, keys, cards, fadeIn: fades(s.fadeIn), fadeOut: fades(s.fadeOut) });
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
  return undefined;
}
/** The editor's name for what a shot follows */
export function subjectName(s: Subject | undefined) {
  if (!s) return '';
  if (s.kind === 'car') return s.deck ? 'deck' : 'car';
  if (s.kind === 'flight') return `flight:${s.id}`;
  if (s.kind === 'wheel') return `wheel${s.capsule}`;
  return s.kind;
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
  return undefined;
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
  if (o.time === 'day' || o.time === 'sunset' || o.time === 'night') shot.time = o.time satisfies SkyTime;
  if (typeof o.rain === 'boolean') shot.rain = o.rain;
  if (o.follow && typeof o.follow === 'object') {
    const fo = o.follow as Record<string, unknown>;
    const subject = cleanSubject(fo.subject);
    if (subject) shot.follow = { subject, how: fo.how === 'aim' ? 'aim' : 'ride' } satisfies Follow;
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
  const id = freeId(str(o.id, 40) || 'film', []);
  const f: Film = { id, name: str(o.name, 40) || 'Film', night: o.night !== false, bars: o.bars !== false, fov: num(o.fov, 15, 90) ?? 42, shots };
  if (o.rain === true) f.rain = true;
  const clock = num(o.clock, 0, 1e11);
  if (clock !== undefined) f.clock = clock;
  // (a shot setting the clock in a film without one: the film is given one)
  else if (shots.some((s) => s.clock !== undefined)) f.clock = shots.find((s) => s.clock !== undefined)!.clock;
  return f;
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
