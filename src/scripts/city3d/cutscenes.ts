/*
 * The cut scenes in play (docs/film-plan.md Phase 9, docs/guide/film.md): when each comes up (scenes.ts has the
 * rules), playing it (a film of scenefilms.ts on the director, both loaded when one's wanted), the list of those seen,
 * and playing one again from Settings. In the boot, so it's kept small.
 *
 * - Each plays by itself once: seen once it's played or skipped, never held up for (`READY_IN`), and one that couldn't
 *   come in isn't asked for again until the next visit.
 * - While it plays Degen's out of the picture and the walk stands still (`stage()`): after it he's just where he was.
 * - Off through the owner's live switch, online, and in the pages that show the city off (`?film`, `?bench`...).
 */
import type { Director, DirectorDeps } from './director';
import type { BotLevel } from './catalog';
import type { StyleId } from './fight-moves';
import type { Look } from '../net/profile-data';
import { lazy } from './lazy';
import { cleanSeen, nearDoors, nearGate, READY_IN, SCENES_KEY, throughDoors, throughGate, type SceneId } from './scenes';
import type { Spot } from './scenefilms';
import type { createSound } from './soundlazy';

export interface CutscenesDeps {
  reduced: boolean;
  /** The picture is taller than it's wide (a phone upright) */
  tall(): boolean;
  /** Scenes are off for now (the live switch, online, a page showing the city off) */
  off(): boolean;
  /** What you're wearing */
  look(): Look | undefined;
  /** The director's way into the city, told what a scene waits for */
  deps(spots: readonly Spot[]): DirectorDeps;
  /** Build round a spot now, and whether it is */
  want(s: Spot): void;
  built(s: Spot): boolean;
  /** The film running the city's frame (index.ts) */
  use(d: Director): void;
  /** Degen out of the picture, the walk still (and back) */
  stage(on: boolean): void;
  /** The city's sound: a scene's heard only while it's on (scenesound.ts) */
  sound: ReturnType<typeof createSound>;
  /** Turned on or off (its Settings row kept right) */
  setSound(on: boolean): Promise<void>;
  /** The list of those seen changed (Settings) */
  changed(): void;
}
export interface PlayOpts {
  /** The first bout's: who he's up against, and his style */
  foe?: BotLevel;
  style?: StyleId;
  /** Asked for from Settings: seen already, waited for longer */
  replay?: boolean;
  /** The title's still over the city: straight to black, and at its end over to the game's camera */
  waking?: boolean;
  /** It's in, and playing */
  started?(): void;
}
/** How long his house's outside is waited for as he wakes (ms), past the den's: else the scene goes without it */
const HOUSE_IN = 4000;
/** The end of waking up goes over to the game's camera (seconds) */
const HAND_OVER = 1.3;

export function createCutscenes(d: CutscenesDeps) {
  const read = () => {
    try {
      return cleanSeen(JSON.parse(localStorage.getItem(SCENES_KEY) ?? 'null'));
    } catch {
      return [];
    }
  };
  let seen = read();
  function mark(id: SceneId) {
    if (seen.includes(id)) return;
    seen = cleanSeen({ seen: [...seen, id] });
    try {
      localStorage.setItem(SCENES_KEY, JSON.stringify({ v: 1, seen }));
    } catch {
      /* not kept: it's seen for this visit */
    }
    d.changed();
  }
  const load = lazy(async () => {
    const [director, films] = await Promise.all([import('./director'), import('./scenefilms')]);
    return { ...director, ...films };
  }, 'the scene');
  /** Asked for this visit (one that couldn't come in isn't again) */
  const asked = new Set<SceneId>();
  let busy = false;
  const due = (id: SceneId) => !busy && !asked.has(id) && !seen.includes(id) && !d.off();

  /** Play one; true once it has played (or been skipped), false if it couldn't come in */
  async function play(id: SceneId, o: PlayOpts = {}): Promise<boolean> {
    if (busy || d.off()) return false;
    busy = true;
    asked.add(id);
    try {
      const wait = o.replay ? READY_IN.replay : READY_IN.play;
      const m = await Promise.race([load().catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), wait))]);
      if (!m) return false;
      // (asked for from Settings, his house's outside is waited for with the den, the screen down)
      const spots = o.replay && id === 'home' ? [...m.SCENE_SPOTS[id], m.HOUSE_SPOT] : m.SCENE_SPOTS[id];
      for (const s of spots) d.want(s);
      let house = true;
      if (id === 'home' && !o.replay) {
        // (his house's outside, a while at most: without it the scene goes from the city to the den)
        for (const t0 = performance.now(); !(house = d.built(m.HOUSE_SPOT)) && performance.now() - t0 < HOUSE_IN; ) await new Promise((r) => setTimeout(r, 100));
      }
      const film = m.sceneFilm(id, { look: d.look(), tall: d.tall(), foe: o.foe, style: o.style, house });
      let from = 0;
      let over = false;
      let heard: Promise<Pick<ReturnType<typeof import('./scenesound').sceneSound>, 'start' | 'again' | 'end'> | null> | null = null;
      // (made if the sound's on as it comes in, or from the press of its own button, while the sound itself is coming)
      const make = () => {
        if (heard || over) return;
        heard = import('./scenesound').then((s) => s.sceneSound(id, film, d.reduced ? m.STILL_SECS : 0, d.sound), () => null);
        if (from) void heard.then((h) => h?.start(from));
      };
      if (d.sound.on) make();
      const turn = async (on: boolean) => {
        const turned = d.setSound(on);
        if (on) make();
        await turned;
        void heard?.then((h) => h?.again());
      };
      return await new Promise<boolean>((done) => {
        const dir = m.createDirector(d.deps(spots), film, {
          scene: {
            readyIn: wait,
            onStart() {
              from = performance.now();
              void heard?.then((h) => h?.start(from));
              o.started?.();
            },
            cold: o.waking,
            handOver: o.waking ? HAND_OVER : undefined,
            still: d.reduced ? { at: m.stillAt(id, film), secs: m.STILL_SECS } : undefined,
            sound: { on: () => d.sound.on, set: turn },
            onEnd(played) {
              over = true;
              void heard?.then((h) => h?.end());
              d.stage(false);
              if (played) mark(id);
              done(played);
            },
          },
        });
        d.stage(true);
        d.use(dir);
      });
    } catch (err) {
      console.warn('[scene]', id, err);
      return false;
    } finally {
      busy = false;
    }
  }

  let warmed = false;
  /** The scene's parts fetched ahead, so it comes in at once */
  function warm() {
    if (warmed) return;
    warmed = true;
    void load().catch(() => {});
    void import('./actor').then((m) => m.warmActors(), () => {});
  }

  const was = { x: NaN, z: NaN };
  return {
    seen: (id: SceneId) => seen.includes(id),
    get busy() {
      return busy;
    },
    due,
    warm,
    play,
    /** Each frame on foot: in at the Emporium's front doors, or Lot 9's gate, for the first time, its scene */
    step(x: number, z: number, onFoot: boolean) {
      if (onFoot && due('emporium') && nearDoors(x, z)) {
        warm();
        if (throughDoors(was, { x, z })) void play('emporium');
      } else if (onFoot && nearGate(x, z) && due('lot9')) {
        warm();
        if (throughGate(was, { x, z })) void play('lot9');
      }
      was.x = onFoot ? x : NaN;
      was.z = z;
    },
  };
}
export type Cutscenes = ReturnType<typeof createCutscenes>;
