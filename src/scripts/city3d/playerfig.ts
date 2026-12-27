/*
 * The player's own figure (docs/model-plan.md Phase 2): Degen as the Meshy
 * model wherever he's you (on foot, driving, the kart, the boat, the
 * fitting room, his films); other players, the crowd and the ring's
 * fighters stay the code body. The model comes in its own chunk once the
 * city's up (`loadPlayer()`): until then, and for good if it won't load,
 * he's the code figure. So he is as a character with a head of its own
 * (docs/characters-plan.md), as a soldier and with his fists up.
 */
import { createDegen, type Degen, type Detail, type Outfit } from './character';
import { lazy } from './lazy';

let make: ((o: Outfit, q?: Detail) => Degen) | null = null;
let low = false;

const load = lazy(async () => {
  const m = await import('./meshy-degen');
  const src = await m.loadMeshyDegen(low);
  make = (outfit, detail) => m.createMeshyDegen(src, { light: low, outfit, detail });
}, 'Degen');
/** Fetch the model (`light`: a phone's, smaller pictures and no normal map) */
export function loadPlayer(light: boolean) {
  low = light;
  return load();
}
/** Whether an outfit is one the model wears */
export const onModel = (o: Outfit) => !o.character && !o.fists && o.kind !== 'soldier';
/** The player's figure in an outfit */
export const playerDegen = (o: Outfit, q?: Detail): Degen => (make && onModel(o) ? make(o, q) : createDegen(o, q));
/** Whether the model's in (what was made before it is the code figure) */
export const playerIn = () => !!make;
