/*
 * The screen in a room under the ground (docs/homes-polish-plan.md; this branch's experiment only): the homes' office, its
 * show home and a deed's home, where the server has everybody safe. What's for fighting goes away (styles/homes.css, by
 * the class here) and the door prompt comes down out of the middle of the view: over the touch buttons, wherever he's
 * put them, or by the foot of the screen.
 */
const SAFE = 'in-room';
/** What's left of the touch buttons that the prompt keeps over on an upright phone */
const UNDER = ['[data-walk-stick]', '[data-walk-crouch]', '[data-walk-run]', '[data-walk-jump]'];

export function createRoomScreen(root: HTMLElement) {
  const prompt = root.querySelector<HTMLElement>('[data-walk-prompt]');
  const touch = matchMedia('(pointer: coarse)');
  const buttons = UNDER.map((s) => root.querySelector<HTMLElement>(s));
  let was = false;
  let next = 0;
  function place() {
    if (!prompt || !touch.matches) return;
    const [w, h] = [root.clientWidth, root.clientHeight];
    const old = parseFloat(prompt.style.getPropertyValue('--pr-bottom')) || 222;
    const foot = root.getBoundingClientRect().bottom;
    // (on its side the prompt has the gap between the stick and the buttons to itself: touchlayout.ts)
    const tops = w > h ? [] : buttons.map((b) => (b && b.offsetHeight ? foot - b.getBoundingClientRect().top : 0));
    prompt.style.setProperty('--pr-low', `${Math.min(old, Math.max(0, ...tops) + 12)}px`);
  }
  /** Each frame: is he in one? */
  return (inside: boolean) => {
    if (inside !== was) {
      root.classList.toggle(SAFE, (was = inside));
      next = 0;
    }
    if (!inside || performance.now() < next) return;
    // (now and then, for a phone turned round or the buttons moved)
    next = performance.now() + 500;
    place();
  };
}
