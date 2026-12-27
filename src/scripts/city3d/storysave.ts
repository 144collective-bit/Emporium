/* What you've noticed in Lot 9 (lot9story.ts), read from and kept in the browser: the story's chunk and the hub's Noticed list share it. */
import { STORY_KEY, cleanStory, type StorySave } from './lot9story';

export function readStory(): StorySave {
  try {
    return cleanStory(JSON.parse(localStorage.getItem(STORY_KEY) ?? 'null'));
  } catch {
    return cleanStory(null);
  }
}
export function keepStory(s: StorySave) {
  try {
    localStorage.setItem(STORY_KEY, JSON.stringify(s));
  } catch {
    /* not kept: noticed for this visit */
  }
}
