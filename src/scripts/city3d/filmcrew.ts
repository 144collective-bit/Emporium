/*
 * The co-stars in the action (docs/film-plan.md Phase 4f): a scene's Co-stars switch puts SlimeWhale and Smilex in
 * it. In the race they drive (filmrace.ts `raceCrew()`, drawn by filmrace3d.ts); at the fight and the range they stand
 * by on foot, as two of the film's own actors laid here (`layCrew()`): on their spots (ringside by Degen's corner,
 * filmfight.ts `RINGSIDE_CREW`; behind his mark, filmrange.ts `rangeCrew()`), facing what they watch, on screen
 * through the scene's shots, cheering at its moments (`fightCheers()`, `rangeCheers()`) and dancing when he's won.
 *
 * They're laid again from the scene on every change (the editor's, and as a film is read), so they follow it wherever
 * it moves, and taken out when the scene is or its switch goes off. Rules only: no DOM, no scene objects.
 */
import { actionAtFilm, actionSpan, CO_STARS, WHO_NAMES, type Act, type CrewScene, type Film, type Prop, type PropKey } from './film';
import { fightCheers, fightRun, RING_MIDDLE, RINGSIDE_CREW } from './filmfight';
import { rangeCheers, rangeCrew, rangeRun } from './filmrange';

export { CREW_SCENES, type CrewScene } from './film';

/** The film's seconds between two of their cheers at least (an emote's length, about): one too soon after is let go */
export const CREW_GAP = 2.2;
/** Smilex goes up this much after SlimeWhale (the film's seconds): not as one */
export const CREW_LAG = 0.25;
/** No cheer starts this near the scene's end (it would be cut off at once) */
const CREW_TAIL = 0.4;
/** The id a crew member has (the editor's own are never this) */
export const crewId = (scene: CrewScene, who: string) => `crew-${scene}-${who}`;
const CREW_NAMES: Record<CrewScene, string> = { fight: 'ringside', range: 'at the range' };
const r2 = (v: number) => Math.round(v * 100) / 100;

export interface CrewPlan {
  /** The scene's shots (film seconds) */
  span: [number, number];
  /** Each co-star's spot, SlimeWhale's first */
  spots: { x: number; z: number }[];
  /** What they face */
  look: { x: number; z: number };
  /** When they cheer (film seconds), spaced out */
  cheers: { at: number; act: Act }[];
}

/** The co-stars' places and cheers in a scene with its Co-stars on (null: no scene, or off) */
export function crewPlan(f: Film, scene: CrewScene): CrewPlan | null {
  const span = actionSpan(f, scene);
  if (!span) return null;
  let spots: { x: number; z: number }[];
  let look: { x: number; z: number };
  let raw: { s: number; act: Act }[];
  if (scene === 'fight') {
    if (!f.fight?.costars) return null;
    spots = RINGSIDE_CREW.map((s) => ({ ...s }));
    look = RING_MIDDLE;
    raw = fightCheers(fightRun(f.fight));
  } else {
    const g = f.range;
    if (!g?.costars) return null;
    const run = rangeRun(g);
    ({ spots, look } = rangeCrew(run, g));
    raw = rangeCheers(run);
  }
  const cheers: { at: number; act: Act }[] = [];
  for (const c of raw) {
    const at = r2(actionAtFilm(f, scene, c.s));
    if (at <= span[0] + 0.05 || at > span[1] - CREW_TAIL - CREW_LAG) continue;
    const last = cheers[cheers.length - 1];
    if (last && at - last.at < CREW_GAP) {
      // (the win's dance is never let go: the cheer just before it is, and it starts when he's won)
      if (c.act !== 'dance') continue;
      cheers.pop();
    }
    cheers.push({ at, act: c.act });
  }
  return { span, spots, look, cheers };
}

/** A co-star of a scene's crew as laid now */
function crewProp(f: Film, scene: CrewScene, plan: CrewPlan, i: number): Prop {
  const who = CO_STARS[i];
  const { x, z } = plan.spots[i];
  const at = (t: number, act?: Act): PropKey => ({ at: r2(t), x: r2(x), z: r2(z), ...(act ? { act } : {}) });
  const keys = [at(plan.span[0]), ...plan.cheers.map((c) => at(c.at + i * CREW_LAG, c.act)), at(plan.span[1])];
  return { id: crewId(scene, who), name: `${WHO_NAMES[who]} ${CREW_NAMES[scene]}`, kind: 'degen', who, face: r2(Math.atan2(-(plan.look.z - z), plan.look.x - x)), keys, crew: scene };
}

/**
 * Every scene's co-stars laid again as the scene is now (the editor's every change goes through it, and a film as it's
 * read): put in for a scene with its Co-stars on, taken out for one without. The same film when nothing moves.
 */
export function layCrew(f: Film): Film {
  const props = f.props ?? [];
  const want: Prop[] = [];
  for (const scene of ['fight', 'range'] as const) {
    const plan = crewPlan(f, scene);
    if (plan) CO_STARS.forEach((_, i) => want.push(crewProp(f, scene, plan, i)));
  }
  const had = props.filter((p) => p.crew);
  if (!had.length && !want.length) return f;
  const ids = new Set(want.map((p) => p.id));
  const next: Prop[] = props.filter((p) => !p.crew || ids.has(p.id)).map((p) => (p.crew ? want.find((w) => w.id === p.id)! : p));
  for (const w of want) if (!next.some((p) => p.id === w.id)) next.push(w);
  if (JSON.stringify(next) === JSON.stringify(props)) return f;
  const out: Film = { ...f, props: next };
  if (!next.length) delete out.props;
  return out;
}
