/*
 * The kill leaderboards in the hub's Online tab (net/boards.ts): Today, This
 * week, All time; ten places and your own. Made here, in the multiplayer's
 * chunk, so a build without a game server carries none of it. Asked for only
 * while it's on screen.
 */
import './boards.css';
import { BOARDS, leftText, type Board, type BoardId, type BoardRow } from '../net/boards';

const LABEL: Record<BoardId, string> = { day: 'Today', week: 'This week', all: 'All time' };
const EVERY = 10_000;

export function createBoardsUi(list: HTMLElement, ask: (b: BoardId) => void) {
  const el = document.createElement('section');
  el.className = 'mp-board';
  el.setAttribute('aria-label', 'Top killers');
  el.hidden = true;
  el.innerHTML = `<p class="walk-skins-head"><span>Top killers</span><span data-left></span></p>
    <div class="set-tabs" role="group" aria-label="Leaderboard">${BOARDS.map((b) => `<button type="button" data-board="${b}">${LABEL[b]}</button>`).join('')}</div>
    <p class="mp-status" data-note></p>
    <table hidden><thead><tr><th scope="col">#</th><th scope="col">Name</th><th scope="col">Kills</th><th scope="col">Deaths</th><th scope="col">Streak</th></tr></thead><tbody></tbody></table>`;
  // (over the list of who is here, which is long in a full city)
  list.before(el);
  const $ = <T extends HTMLElement>(s: string) => el.querySelector<T>(s)!;
  const buttons = [...el.querySelectorAll<HTMLButtonElement>('[data-board]')];
  const got = new Map<BoardId, Board>();
  let at: BoardId = 'day';
  let seen = false;
  let timer = 0;

  function line(r: BoardRow, you: boolean) {
    const tr = document.createElement('tr');
    tr.classList.toggle('is-you', you);
    r.forEach((v, i) => {
      const c = document.createElement(i === 1 ? 'th' : 'td');
      if (i === 1) c.setAttribute('scope', 'row');
      c.textContent = i === 1 && you ? `${v} (you)` : String(v);
      tr.append(c);
    });
    return tr;
  }
  function paint() {
    for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.board === at));
    const d = got.get(at);
    $('[data-left]').textContent = d?.left ? `Resets in ${leftText(d.left)}` : '';
    const note = $('[data-note]');
    note.hidden = !!d?.top.length;
    note.textContent = d ? 'No kills yet. Be the first.' : 'Loading…';
    $('table').hidden = !d?.top.length;
    if (!d) return;
    const rows = d.top.map((r) => line(r, r[0] === d.you?.[0]));
    if (d.you && d.you[0] > d.top.length) rows.push(line(d.you, true));
    $('tbody').replaceChildren(...rows);
  }
  /** Ask now, and again every few seconds while it's looked at */
  function refresh() {
    window.clearInterval(timer);
    if (!seen || el.hidden) return;
    ask(at);
    timer = window.setInterval(() => !document.hidden && ask(at), EVERY);
  }
  for (const b of buttons)
    b.addEventListener('click', () => {
      at = b.dataset.board as BoardId;
      paint();
      refresh();
    });
  new IntersectionObserver((es) => {
    seen = es[es.length - 1].isIntersecting;
    refresh();
  }).observe(el);
  paint();

  return {
    /** From the server */
    got(d: Board) {
      got.set(d.b, d);
      paint();
    },
    online(on: boolean) {
      if (el.hidden === !on) return;
      el.hidden = !on;
      if (!on) got.clear();
      paint();
      refresh();
    },
  };
}
