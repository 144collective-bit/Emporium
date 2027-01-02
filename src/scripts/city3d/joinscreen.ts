/*
 * The loading screen while Multiplayer waits for the game server (the owner's call, 2026-12-26): the title screen with
 * its menu put away (`.is-joining`, start.css), its status line and its bar carrying on from the city's own loading.
 * What it says and how full the bar is are joining.ts's. In multiplayer's chunk: only a build with a game server has it.
 *
 * Back (or Esc) is always there; Try again when it couldn't get in. Joined before he's walking, so nothing happens
 * behind the screen.
 */
import { joinView } from '../net/joining';
import type { NetClient } from '../net/client';

/** How often the screen's painted, and how long before a server that didn't answer is asked again (ms) */
const TICK = 250;
const AGAIN = 2000;

/** Resolves true once in a city, false if the visitor goes back. `logIn`: asks for a log-in if there's none any more (account-ui.ts) */
export function joinScreen(start: HTMLElement, server: string, net: NetClient, connect: () => void, logIn: () => Promise<boolean>): Promise<boolean> {
  const health = `${server.replace(/\/$/, '').replace(/^ws/, 'http')}/health`;
  const status = start.querySelector<HTMLElement>('[data-start-status]')!;
  const bar = start.querySelector<HTMLElement>('[data-start-bar]')!;
  const row = document.createElement('div');
  row.className = 'city-start-join';
  const button = (text: string, main: boolean) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = main ? 'mk-btn is-main' : 'mk-btn';
    b.textContent = text;
    row.append(b);
    return b;
  };
  const retry = button('Try again', true);
  const back = button('Back', false);
  bar.after(row);

  return new Promise((resolve) => {
    let began = 0;
    let awakeAt: number | null = null;
    let detail: string | undefined;
    let timer = 0;
    // (a try given up on: its late answers are nothing to the next)
    let run = 0;
    let over = false;
    net.onState((s, d) => {
      detail = d;
      // (in: at once, not at the next tick)
      if (s === 'online' && !over && began) paint();
    });

    async function wake(mine: number) {
      while (mine === run) {
        // (asked already as the page opened, CityMap.astro: that answer first)
        const asked = (window as { __cityUp?: Promise<boolean> }).__cityUp;
        delete (window as { __cityUp?: Promise<boolean> }).__cityUp;
        const ok = await (asked ??
          fetch(health, { cache: 'no-store', signal: AbortSignal.timeout(30_000) }).then(
            (r) => r.ok,
            () => false
          ));
        if (mine !== run) return;
        if (ok) {
          awakeAt = performance.now();
          paint();
          return;
        }
        await new Promise((r) => setTimeout(r, AGAIN));
      }
    }
    function paint() {
      const now = performance.now();
      const v = joinView({ waited: now - began, awake: awakeAt === null ? null : now - awakeAt, state: net.state, detail });
      if (status.textContent !== v.text) status.textContent = v.text;
      bar.style.setProperty('--j', v.p.toFixed(3));
      if (v.done) return end(true);
      if (v.failed) {
        stop();
        retry.hidden = false;
        retry.focus({ preventScroll: true });
      } else if (awakeAt !== null && net.state === 'off') connect();
    }
    function stop() {
      run++;
      clearInterval(timer);
      net.disconnect();
    }
    function begin() {
      retry.hidden = true;
      detail = undefined;
      awakeAt = null;
      began = performance.now();
      timer = window.setInterval(paint, TICK);
      void wake(++run);
      paint();
    }
    function end(joined: boolean) {
      if (over) return;
      over = true;
      if (joined) clearInterval(timer);
      else stop();
      row.remove();
      window.removeEventListener('keydown', esc, true);
      if (!joined) {
        start.classList.remove('is-joining');
        status.textContent = 'The city is ready.';
        bar.style.removeProperty('--j');
        start.querySelector<HTMLElement>('[data-start-multi]')!.focus({ preventScroll: true });
      }
      resolve(joined);
    }
    const esc = (e: KeyboardEvent) => {
      // (the log-in card is up over this: Esc is its own)
      if (e.key !== 'Escape' || !document.querySelector<HTMLElement>('[data-account]')!.hidden) return;
      e.stopPropagation();
      end(false);
    };
    window.addEventListener('keydown', esc, true);
    back.addEventListener('click', () => end(false));
    retry.addEventListener('click', async () => {
      if (!(await logIn()) || over) return;
      begin();
      back.focus({ preventScroll: true });
    });
    begin();
    back.focus({ preventScroll: true });
  });
}
