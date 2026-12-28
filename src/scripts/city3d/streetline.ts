/*
 * The loading line in his house while the street outside is built (docs/spawn-plan.md Phase 4): a line of text under
 * the header with a bar that fills, `[data-street]` in CityMap.astro. Its rules are streetwait.ts's; index.ts fetches
 * this as he wakes (out of the boot) and tells it how the street's doing each time it asks (`streetUp()`).
 */
import { LINE_READY, createStreetWait } from './streetwait';

export function createStreetLine(root: HTMLElement): (due: number, waiting: number, ready: boolean, ms: number) => void {
  const el = root.querySelector<HTMLElement>('[data-street]')!;
  const say = el.querySelector('b')!;
  const step = createStreetWait();
  return (due, waiting, ready, ms) => {
    const s = step({ due, waiting, ready, ms });
    el.hidden = !s.on;
    el.style.setProperty('--p', s.part.toFixed(3));
    if (s.on && say.textContent !== s.text) say.textContent = s.text;
    if (ready) setTimeout(() => (el.hidden = true), LINE_READY);
  };
}
