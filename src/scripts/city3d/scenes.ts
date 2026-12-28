/*
 * The cut scenes in play (docs/film-plan.md Phase 9, the owner's picks of 2026-12-24): Degen waking up at home as the
 * city's first entered, the Emporium the first time he walks in at its front doors, the ring before his first bout,
 * Lot 9 the first time he walks in at its gate (the owner's picks of 2026-12-26), and the way down from it and Tallow
 * Row the first time he's let in, and its last lamp as he lights it (docs/lot9-story-plan.md: played by
 * lot9story3d.ts).
 * Each plays by itself once; after that it's in Settings (Game, Scenes) to watch again. DOM-free, tested in
 * tests/scenes.test.ts. The scenes' films are scenefilms.ts, what plays them cutscenes.ts (on director.ts).
 *
 * - **Seen** once it has played, or been skipped: kept in `SCENES_KEY` (in the backup). One that couldn't load isn't,
 *   so it has its chance another time.
 * - **Never in the way**: one that isn't ready in `READY_IN` is left out for now and the game goes on.
 */
import { CX_DOORWAYS, doorwayRect, EMPORIUM_DOOR } from './complex';
import { GATE } from './lot9';

export type SceneId = 'home' | 'emporium' | 'fight' | 'lot9' | 'caravan' | 'row' | 'lamp';
/** The scenes, in the order you meet them, as Settings lists them (`hush`: only once it's been seen, so the list
 * doesn't give it away) */
export const SCENES: readonly { id: SceneId; name: string; hush?: true }[] = [
  { id: 'home', name: 'Waking up' },
  { id: 'emporium', name: 'The Emporium' },
  { id: 'fight', name: 'First bout' },
  { id: 'lot9', name: 'Lot 9' },
  { id: 'caravan', name: 'The way down', hush: true },
  { id: 'row', name: 'Tallow Row', hush: true },
  { id: 'lamp', name: 'The last lamp', hush: true },
];
export const isScene = (v: unknown): v is SceneId => SCENES.some((s) => s.id === v);

/** The scenes seen in this browser */
export const SCENES_KEY = 'degen-city-scenes-v1';
/** What's kept, read back: the scenes there are, once each, in their order (anything else dropped) */
export function cleanSeen(raw: unknown): SceneId[] {
  const list = raw && typeof raw === 'object' && Array.isArray((raw as { seen?: unknown }).seen) ? (raw as { seen: unknown[] }).seen : [];
  return SCENES.filter((s) => list.includes(s.id)).map((s) => s.id);
}

/** How long a scene is waited for (ms) before it's left out: on its way in as you play, and asked for from Settings */
export const READY_IN = { play: 5000, replay: 12000 } as const;

/** How near the Emporium's front doors (tiles) its scene's parts are fetched, so it's ready as he reaches them */
export const DOORS_NEAR = 26;
export const nearDoors = (x: number, z: number) => Math.hypot(x - EMPORIUM_DOOR.x, z - EMPORIUM_DOOR.z) < DOORS_NEAR;
const FRONT = CX_DOORWAYS.filter((d) => d.face === 's');
/** In at one of the Emporium's front doors this step: from outside its face to inside, through a doorway */
export function throughDoors(from: { x: number; z: number }, to: { x: number; z: number }): boolean {
  return FRONT.some((d) => {
    const [x0, z0, x1, z1] = doorwayRect(d, 0);
    const face = (z0 + z1) / 2;
    return from.z > face && to.z <= face && from.z - to.z < 2 && to.x > x0 - 0.05 && to.x < x1 + 0.05;
  });
}

/** The same for Lot 9's gate on the avenue */
export const GATE_NEAR = 30;
export const nearGate = (x: number, z: number) => Math.hypot(x - GATE.x, z - GATE.z) < GATE_NEAR;
/** In at Lot 9's gate this step, from the avenue */
export const throughGate = (from: { x: number; z: number }, to: { x: number; z: number }) =>
  from.x > GATE.x && to.x <= GATE.x && from.x - to.x < 2 && Math.abs(to.z - GATE.z) < GATE.half;
