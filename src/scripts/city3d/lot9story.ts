/*
 * Lot 9's story (docs/lot9-story-plan.md): what there is to notice, where, what Wick says and what's kept. DOM-free,
 * tested in tests/lot9story.test.ts; drawn by lot9story3d.ts, its chunk loaded as you come into Lot 9.
 *
 * - **Six clues**, in any order, day or night: no mission, no marker, never "2 of 6". F by one looks at it.
 * - **Wick**, the old lamplighter in the fire's empty chair: a line at a time, by how much you've noticed.
 * - **The way down** (Phase 2): everything noticed, the boarded-up caravan's door opens on the stairs to Tallow Row
 *   (tallowrow.ts). From outside it never looks any different.
 * - **Kept** in `STORY_KEY` (in the backup): what you've noticed, and whether you've been down. The first look at each
 *   pays a little.
 */
import { FIRE_SEATS, LAUNDRY, RADIO, SCRAP, type Pt } from './lot9';
import { LOTS, POLE_LINES } from './lot9homes';

export type ClueId = 'prints' | 'cable' | 'sign' | 'photo' | 'radio' | 'dog';
export interface Clue {
  id: ClueId;
  name: string;
  /** What F does there */
  act: string;
  /** Where you stand to look (within a tile) */
  at: Pt;
  /** What's there, and what Degen makes of it */
  see: string;
  say: string;
}

/** The caravan over the stairs (lot9stage.ts `DARK_LOT`, the cut scene's; kept condemned) */
export const CARAVAN = LOTS.find((l) => l.id === 'lot9-5-9')!.home!;
/** The far lane's pole with the wire that goes down */
export const CABLE_POLE: Pt = POLE_LINES[2][4];
/** The street's sign, leant on the last of the scrap heaps, facing the lane (+x) */
export const SIGN_AT: Pt = [SCRAP[3][0] + SCRAP[3][2] + 0.28, SCRAP[3][1]];
/** The noticeboard by the laundry's door (its middle, on the wall) */
export const BOARD_AT: Pt = [LAUNDRY.door[0] + 0.78, LAUNDRY.rect[1]];
/** The dog on the gravel by the caravan, and the way he faces (at the caravan) */
export const DOG = { x: -43.7, z: 539.1, ry: -Math.PI / 2 + 0.25 };

/** The footprints: out of the caravan's door, over its step and away to the lane (x, z, the way the toe points, on the step) */
export const PRINTS: { x: number; z: number; ry: number; step: boolean }[] = (() => {
  const [x0, z0] = CARAVAN.door;
  const out: { x: number; z: number; ry: number; step: boolean }[] = [];
  const edge = CARAVAN.porch![2];
  // (straight off the step, then round to the north)
  const at = (u: number): Pt => [x0 + 0.25 + 3.3 * Math.sin(u * 1.35), z0 - 4.6 * u * u];
  let [px, pz] = at(0);
  let side = 1;
  for (let u = 0; u <= 1; u += 0.002) {
    const [x, z] = at(u);
    if (out.length && Math.hypot(x - px, z - pz) < 0.42) continue;
    const [ax, az] = at(u + 0.01);
    const ry = Math.atan2(ax - x, az - z);
    // (left and right of the way they went)
    const p = { x: x + Math.cos(ry) * 0.09 * side, z: z - Math.sin(ry) * 0.09 * side, ry, step: x < edge };
    // (none across the step's edge)
    if (Math.abs(p.x - edge) > 0.13) out.push(p);
    [px, pz, side] = [x, z, -side];
  }
  return out;
})();
const mid = PRINTS[Math.floor(PRINTS.length * 0.6)];

export const CLUES: readonly Clue[] = [
  { id: 'prints', name: 'Footprints', act: 'Look', at: [mid.x, mid.z], see: 'Muddy boots, out of a boarded-up door.', say: 'Someone came out. Nobody went in.' },
  { id: 'cable', name: 'The fat cable', act: 'Look', at: [CABLE_POLE[0] - 0.45, CABLE_POLE[1]], see: 'Down the pole, and into the ground.', say: 'Every other wire goes to a house. This one goes down.' },
  { id: 'sign', name: 'An old street sign', act: 'Look', at: [SIGN_AT[0] + 0.6, SIGN_AT[1]], see: 'Blue enamel, under the scrap: Tallow Row.', say: "Tallow Row. There's no such street." },
  { id: 'photo', name: 'A faded photo', act: 'Look', at: [BOARD_AT[0], BOARD_AT[1] - 0.6], see: 'Neighbours under gas lamps, brick overhead.', say: "Everyone's smiling. There's no sky." },
  { id: 'radio', name: "The fire's radio", act: 'Listen', at: [RADIO[0], RADIO[1] - 0.55], see: 'Under the music: footsteps on stone, and a bell.', say: "That's not on the station." },
  { id: 'dog', name: 'A still dog', act: 'Look', at: [DOG.x + 0.5, DOG.z], see: "Ears up, staring at the ground. He won't look round.", say: "He's listening to something." },
];

/** Wick, in the fire's empty chair (lot9.ts leaves seat 4 free) */
export const WICK = FIRE_SEATS[4];
/** What Wick says, by how much you've noticed, once you've been down, and once the last lamp's lit */
export function wickLine(found: number, been = false, lit = false) {
  if (lit) return 'Quiet tonight. Everyone got home.';
  if (been) return "Leave a light on, won't you.";
  if (found <= 0) return "Evening. Fire's free.";
  if (found <= 2) return 'You look at things. Most folk just look.';
  if (found <= 4) return 'Funny place to be nosy. Go on, though.';
  if (found === 5) return "You've not told anyone. I'd have heard.";
  return "Come back to the caravan when you're ready. Mind the step. There isn't one.";
}

/** The first look at each clue pays this (Dorras and XP, game numbers) */
export const CLUE_PAYS = { dorras: 50, xp: 20 } as const;
/** And lighting the last lamp, once */
export const LAMP_PAYS = { dorras: 500, xp: 150 } as const;

/* ---------- What's kept ---------- */

export const STORY_KEY = 'degen-city-story-v1';
export interface StorySave {
  v: 1;
  /** Noticed, in the order you did */
  found: ClueId[];
  /** Been down to Tallow Row */
  been?: true;
  /** Lit the last lamp */
  lit?: true;
}
/** What's kept, read back: the clues there are, once each, whether you've been down and lit the lamp (anything else dropped) */
export function cleanStory(raw: unknown): StorySave {
  const is = (k: 'been' | 'lit') => !!raw && typeof raw === 'object' && (raw as Record<string, unknown>)[k] === true;
  const lit = is('lit');
  // (nobody's lit it from up here)
  const been = lit || is('been');
  const list = raw && typeof raw === 'object' && Array.isArray((raw as { found?: unknown }).found) ? (raw as { found: unknown[] }).found : [];
  return { v: 1, found: [...new Set(list)].filter((id): id is ClueId => CLUES.some((c) => c.id === id)), ...(been ? { been } : {}), ...(lit ? { lit } : {}) };
}
/** Whether the caravan lets you in: everything noticed (or you've been) */
export const wayDown = (s: StorySave) => !!s.been || CLUES.every((c) => s.found.includes(c.id));
/** Wick's lantern: by her chair and out; left on the hook under the last lamp once she's sent you down; back by her, lit, once you've lit it */
export const lanternAt = (s: StorySave): 'chair' | 'hook' | 'lit' => (s.lit ? 'lit' : wayDown(s) ? 'hook' : 'chair');
/** Notice one: whether it's the first time */
export function notice(s: StorySave, id: ClueId) {
  if (s.found.includes(id)) return false;
  s.found.push(id);
  return true;
}
export const clue = (id: string) => CLUES.find((c) => c.id === id) ?? null;

/** Where one is for someone at (x, z): its spot, or for the footprints the nearest of them (they're looked at anywhere along the way) */
export function spotOf(id: string, x: number, z: number): Pt {
  if (id === 'wick') return [WICK.x, WICK.z];
  if (id !== 'prints') return clue(id)!.at;
  const p = PRINTS.reduce((a, b) => (Math.hypot(b.x - x, b.z - z) < Math.hypot(a.x - x, a.z - z) ? b : a));
  return [p.x, p.z];
}
/** On the caravan's step, by its door: the way down */
export const DOOR_AT: Pt = [CARAVAN.door[0] + 0.5, CARAVAN.door[1]];
/** Where F works for the story, for him at (x, z): each clue and Wick; the one whose card is up says Close; and the
 * caravan's door once it lets you in (the prints on its step then give way to it) */
export function storyPlaces(open: string | null, x: number, z: number, down = false) {
  const label = (id: string, act: string) => (open === id ? 'Close' : act);
  const all = [...CLUES, { id: 'wick', act: 'Talk' }].map((c) => {
    const [px, pz] = spotOf(c.id, x, z);
    return { id: `story:${c.id}`, x: px, z: pz, label: label(c.id, c.act) };
  });
  if (!down) return all;
  const way = { id: 'story:down', x: DOOR_AT[0], z: DOOR_AT[1], label: 'Go down' };
  return [...all.filter((p) => p.id !== 'story:prints' || Math.hypot(p.x - way.x, p.z - way.z) > 1.4), way];
}
