/*
 * The photo studio's and the photo booth's card (docs/emporium-plan.md Phase 14; the floors skyfloors.ts, the picture's
 * rules photo.ts). Its prompt puts him on the mark and eases the camera onto him (the tripod's view, or the booth's with
 * the city behind); the card along the bottom picks a pose and takes the shot: he strikes it, and at its moment the
 * frame drawn is taken (index.ts's `snap()`), given the comic look and framed on a page with a burst and a caption.
 * The page is shown in the card to keep (Save: a PNG downloaded) or take again. Nothing costs; the arcade kit's look.
 */
import type { GameDeps } from './ui';
import { BURSTS, CAPTIONS, PHOTO, POSES, comicPixels, cropFor, photoLayout, starPoints, type PhotoKind, type PoseId } from './photo';
import { boothStand, boothView, studioStand, studioView } from './skyfloors';

type View = { eye: { x: number; y: number; z: number }; at: { x: number; y: number; z: number } };
export interface StudioDeps extends GameDeps {
  frameAt(view: View | null, hero?: boolean): void;
  place(at: { x: number; z: number; y: number; yaw: number }): void;
  emote(id: PoseId): void;
  /** The next frame drawn, as a canvas (taken straight after it's drawn) */
  snap(): Promise<HTMLCanvasElement>;
  opened(): void;
  reduced: boolean;
}
export type StudioUI = ReturnType<typeof createStudio>;

const X_ICON = '<svg class="mk-xi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><use href="#mk-x" /></svg>';
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function createStudio(root: HTMLElement, d: StudioDeps) {
  const el = document.createElement('div');
  el.className = 'photo mk';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Photo');
  el.innerHTML = `<div class="photo-card"><button type="button" class="mk-x photo-x" data-photo-close aria-label="Close">${X_ICON}</button><b data-photo-title>Photo studio</b>
<div data-photo-pick><p class="photo-line">Pick a pose</p><div class="photo-poses">${POSES.map((p, i) => `<button type="button" class="mk-btn photo-pose${i ? '' : ' is-on'}" data-photo-pose="${p.id}">${p.name}</button>`).join('')}</div><button type="button" class="mk-btn photo-go" data-photo-snap>Snap</button></div>
<p class="photo-line" data-photo-wait hidden>Hold it…</p>
<div data-photo-done hidden><img class="photo-img" data-photo-img alt="Your photo"><div class="photo-btns"><button type="button" class="mk-btn photo-go" data-photo-save>Save</button><button type="button" class="mk-btn" data-photo-again>Again</button></div></div></div>`;
  root.append(el);
  const q = <T extends HTMLElement>(s: string) => el.querySelector<T>(`[data-photo-${s}]`)!;
  let kind: PhotoKind | null = null;
  let pose: PoseId = POSES[0].id;
  let shots = 0;
  let url = '';
  let busy = false;
  /** When the camera was sent onto him: it eases in over about a second (walk.ts `frameShowroom()`) */
  let framedAt = 0;
  const show = (which: 'pick' | 'wait' | 'done') => {
    q('pick').hidden = which !== 'pick';
    q('wait').hidden = which !== 'wait';
    q('done').hidden = which !== 'done';
  };
  const where = () => (kind === 'booth' ? { stand: boothStand(), view: boothView() } : { stand: studioStand(), view: studioView() });

  function open(k: PhotoKind) {
    if (kind) return;
    d.opened();
    kind = k;
    q('title').textContent = k === 'booth' ? 'Photo booth' : 'Photo studio';
    const w = where();
    d.place(w.stand);
    d.frameAt(w.view, true);
    framedAt = performance.now();
    show('pick');
    el.hidden = false;
    q<HTMLButtonElement>('snap').focus({ preventScroll: true });
  }
  function close() {
    if (!kind) return;
    kind = null;
    busy = false;
    el.hidden = true;
    d.frameAt(null);
    if (url) URL.revokeObjectURL(url);
    url = '';
  }

  /** The page: the shot with the comic look in its panel, the burst, the caption */
  function compose(shot: HTMLCanvasElement, burst: string, caption: string): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = PHOTO.w;
    c.height = PHOTO.h;
    const g = c.getContext('2d')!;
    const L = photoLayout();
    g.fillStyle = '#fff7e0';
    g.fillRect(0, 0, PHOTO.w, PHOTO.h);
    // (the shot cut to the panel's shape, at a third the size for the look's dots, then up again: chunky, as print)
    const cr = cropFor(shot.width, shot.height, L.img.w, L.img.h);
    const sm = document.createElement('canvas');
    sm.width = Math.round(L.img.w / 2);
    sm.height = Math.round(L.img.h / 2);
    const sg = sm.getContext('2d', { willReadFrequently: true })!;
    sg.drawImage(shot, cr.sx, cr.sy, cr.sw, cr.sh, 0, 0, sm.width, sm.height);
    const px = sg.getImageData(0, 0, sm.width, sm.height);
    comicPixels(px.data, sm.width, sm.height);
    sg.putImageData(px, 0, 0);
    g.imageSmoothingEnabled = false;
    g.drawImage(sm, L.img.x, L.img.y, L.img.w, L.img.h);
    g.lineWidth = PHOTO.border;
    g.strokeStyle = '#05050a';
    g.strokeRect(L.img.x, L.img.y, L.img.w, L.img.h);
    // (the burst: a star, ink edged, the word on it)
    const star = (r: number, fill: string) => {
      g.beginPath();
      starPoints(L.burst.x, L.burst.y, r).forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.closePath();
      g.fillStyle = fill;
      g.fill();
      g.lineWidth = 8;
      g.stroke();
    };
    star(L.burst.r, '#ffd36a');
    star(L.burst.r * 0.72, '#ff3ea5');
    g.save();
    g.translate(L.burst.x, L.burst.y);
    g.rotate(-0.18);
    g.font = '900 64px "Arial Black", Impact, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 10;
    g.strokeText(burst, 0, 0);
    g.fillStyle = '#ffffff';
    g.fillText(burst, 0, 0);
    g.restore();
    // (the caption box)
    g.fillStyle = '#ffd36a';
    g.fillRect(L.caption.x, L.caption.y, L.caption.w, L.caption.h);
    g.lineWidth = PHOTO.border;
    g.strokeRect(L.caption.x, L.caption.y, L.caption.w, L.caption.h);
    g.fillStyle = '#05050a';
    g.font = '900 56px "Arial Black", Impact, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(caption.toUpperCase(), L.caption.x + L.caption.w / 2, L.caption.y + L.caption.h / 2, L.caption.w - 60);
    return c;
  }

  async function snap() {
    if (!kind || busy) return;
    busy = true;
    show('wait');
    // (put back on the mark and framed, in case he's moved; the pose, then the shot at its moment)
    const w = where();
    d.place(w.stand);
    d.frameAt(w.view, true);
    // (a Snap straight after the card opens waits for the camera to arrive: never a shot of the way in)
    await wait(Math.max(250, 1600 - (performance.now() - framedAt)));
    if (!kind) return;
    d.emote(pose);
    const p = POSES.find((o) => o.id === pose)!;
    await wait(d.reduced ? 100 : p.at * 1000);
    if (!kind) return;
    let shot: HTMLCanvasElement;
    try {
      shot = await d.snap();
    } catch {
      busy = false;
      show('pick');
      return d.toast('The camera jammed · try again');
    }
    if (!kind) return;
    d.sfx('unlock');
    const page = compose(shot, BURSTS[shots++ % BURSTS.length], CAPTIONS[kind]);
    if (url) URL.revokeObjectURL(url);
    url = '';
    page.toBlob((b) => {
      if (!b || !kind) return;
      url = URL.createObjectURL(b);
      q<HTMLImageElement>('img').src = url;
      show('done');
      busy = false;
      q<HTMLButtonElement>('save').focus({ preventScroll: true });
    }, 'image/png');
  }
  function save() {
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = `emporium-photo-${Date.now()}.png`;
    a.click();
  }

  el.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (!t) return;
    if (t.dataset.photoPose) {
      pose = t.dataset.photoPose as PoseId;
      for (const b of el.querySelectorAll<HTMLElement>('[data-photo-pose]')) b.classList.toggle('is-on', b === t);
    } else if (t.hasAttribute('data-photo-snap')) void snap();
    else if (t.hasAttribute('data-photo-again')) show('pick');
    else if (t.hasAttribute('data-photo-save')) save();
    else if (t.hasAttribute('data-photo-close')) close();
  });
  // (keys: none reaches walk mode while it's open, so he holds his pose on the mark; Esc closes; Tab and the buttons'
  // own keys still work in the card)
  window.addEventListener(
    'keydown',
    (e) => {
      if (!kind) return;
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        return close();
      }
      if (e.code === 'Tab' || ((e.code === 'Enter' || e.code === 'Space') && el.contains(document.activeElement))) return;
      e.stopPropagation();
    },
    true,
  );
  window.addEventListener('keyup', (e) => kind && e.code !== 'Tab' && e.stopPropagation(), true);
  return {
    open,
    close,
    get active() {
      return kind !== null;
    },
  };
}
