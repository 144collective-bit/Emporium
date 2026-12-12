/*
 * Riverside Raceway's place at the boot (docs/kart-harbour-plan.md Phase 8; it was the kart park's until the move): the
 * `karts` spot (its pin over the clubhouse, its ring at the clubhouse's door, the camera's focus the site), the LED
 * screens' one live picture (the race's order, or the raceway's name), the trophy cabinet's cups painted from the save,
 * and where the picked kart stands on show. Light: its numbers are kartswitch.ts's `KART2_PLACE`; everything drawn
 * is the district's (kartgrounds2-3d.ts, kartvenue2-3d.ts), loaded as you approach. `KART_VIEW` is how the race
 * reaches the grounds (the way round, the marshals' flags, the light show).
 */
import * as THREE from 'three';
import type { SpotId } from '../../lib/city';
import { FONT_DISPLAY, FONT_MONO, PAL, fx, glowMat, lit, liveTex, toon } from './kit';
import { CUP_IDS, type CupId } from './kart-cups';
import type { Flag } from './kartcrowd';
import { chequerBands, glowText, spacing } from './kartsigns';
import { KART2_PLACE } from './kartswitch';
import type { KartBoard, KartPark } from './kart-types';
import type { Spot } from './landmarks';

/** The place's id (city.ts adds it to SpotId) */
const ID = 'karts' as unknown as SpotId;

/**
 * What the race tells the grounds (kartgrounds2-3d.ts): the flag at each marshal post (kartcrowd.ts `marshalFlags()`,
 * null between races), the way round being raced (its boards), and a night race's light show (0 to 1 over the
 * countdown, null otherwise: kartside2.ts `lightShow()`)
 */
export const KART_VIEW: { flags2: Flag[] | null; course2: 'riverside' | 'riverside-reverse'; show2: number | null } = { flags2: null, course2: 'riverside', show2: null };

/** What the boot shares with the venue's drawing: the screens' live material */
export const KART_PARK_LIVE: { screenMat: THREE.Material | null } = { screenMat: null };

const SCREEN_TITLE = 'RIVERSIDE';
const SCREEN_SUB = 'RACEWAY · SECTOR 7';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** The LED screens between races: the park's name over the circuit's */
function idleScreen(c: CanvasRenderingContext2D, w: number, h: number) {
  c.fillStyle = '#0b0a18';
  c.fillRect(0, 0, w, h);
  c.fillStyle = '#ffffff08';
  for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 1.5);
  chequerBands(c, w, h, 18);
  c.strokeStyle = PAL.cyan;
  c.lineWidth = 3;
  c.strokeRect(7, 17, w - 14, h - 34);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `900 105px ${FONT_DISPLAY}`;
  spacing(c, 6);
  glowText(c, SCREEN_TITLE, w / 2, 110, PAL.pink, 18);
  c.font = `700 30px ${FONT_MONO}`;
  spacing(c, 5);
  c.fillStyle = PAL.cyan;
  c.fillText(SCREEN_SUB, w / 2, 195);
}
/** The LED screens in a race: the lap and the order, each kart in its colour, yours lit */
function raceScreen(c: CanvasRenderingContext2D, w: number, h: number, b: KartBoard) {
  c.fillStyle = '#0b0a18';
  c.fillRect(0, 0, w, h);
  c.fillStyle = '#ffffff08';
  for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 1.5);
  chequerBands(c, w, h, 14);
  c.textBaseline = 'middle';
  c.textAlign = 'left';
  c.font = `900 34px ${FONT_DISPLAY}`;
  spacing(c, 2);
  glowText(c, b.title, 16, 36, PAL.cyan, 10);
  c.textAlign = 'right';
  glowText(c, b.done ? 'FINISH' : `LAP ${Math.min(b.lap, b.laps)}/${b.laps}`, w - 16, 36, b.done ? PAL.gold : PAL.pink, 10);
  c.font = `700 22px ${FONT_MONO}`;
  spacing(c, 1);
  const rows = b.rows.slice(0, 8);
  rows.forEach((r, k) => {
    const col = k < 4 ? 0 : 1;
    const x = 16 + col * (w / 2);
    const y = 82 + (k % 4) * 40;
    c.fillStyle = r.you ? '#ffffff' : '#ffffff22';
    c.fillRect(x - 6, y - 16, w / 2 - 22, 32);
    c.fillStyle = r.you ? '#0b0a18' : '#ffffff';
    c.textAlign = 'left';
    c.fillText(`P${k + 1}`, x, y);
    c.fillStyle = r.colour;
    c.fillRect(x + 46, y - 9, 14, 18);
    c.fillStyle = r.you ? '#0b0a18' : '#ffffff';
    c.fillText(r.name.slice(0, 10).toUpperCase(), x + 68, y);
  });
}

export function buildKartPark(scene: THREE.Scene): KartPark {
  const P = KART2_PLACE;
  const group = new THREE.Group();
  group.name = 'kartpark';
  scene.add(group);
  /** The spot's own group (the cabinet's cups) */
  const places = new THREE.Group();
  places.name = ID;
  group.add(places);

  /* ----- The LED screens' face: one live picture for them all (the race's order, or the raceway's name) ----- */

  const SCREEN_W = 512;
  const SCREEN_H = 256;
  const screenTexture = liveTex(SCREEN_W, SCREEN_H, (c, w, h) => idleScreen(c, w, h));
  const screenMat = lit(new THREE.MeshBasicMaterial({ map: screenTexture }), 0.9, 1.25);
  const repaint = (draw: (c: CanvasRenderingContext2D, w: number, h: number) => void) => {
    const cv = screenTexture.image as HTMLCanvasElement | undefined;
    const ctx = typeof HTMLCanvasElement !== 'undefined' && cv instanceof HTMLCanvasElement ? cv.getContext('2d') : null;
    if (!ctx) return;
    ctx.setTransform(cv!.width / SCREEN_W, 0, 0, cv!.height / SCREEN_H, 0, 0);
    draw(ctx, SCREEN_W, SCREEN_H);
    screenTexture.needsUpdate = true;
  };
  KART_PARK_LIVE.screenMat = screenMat;

  /* ----- The trophy cabinet's trophies: the cups you've won, painted from the save (trophies()) ----- */

  const cabinet = new THREE.Group();
  cabinet.name = 'kart-trophies';
  cabinet.userData.keep = true;
  places.add(cabinet);
  const trophyGeo = (() => {
    const pts = [
      [0, 0],
      [0.09, 0],
      [0.09, 0.03],
      [0.03, 0.05],
      [0.025, 0.14],
      [0.08, 0.2],
      [0.1, 0.3],
      [0.0, 0.3],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    return new THREE.LatheGeometry(pts, 12);
  })();
  const metals = [toon(PAL.gold), toon('#c9cbd8'), toon('#cd7f32')];
  const showTrophies = (won: Partial<Record<CupId, number>>) => {
    cabinet.clear();
    CUP_IDS.forEach((id, k) => {
      const place = won[id];
      if (!place || place > 3) return;
      const x = P.cabinet.x0 + ((P.cabinet.x1 - P.cabinet.x0) * (k + 0.5)) / CUP_IDS.length;
      const m = new THREE.Mesh(trophyGeo, metals[place - 1]);
      m.position.set(x, P.cabinet.y + 0.02, P.cabinet.z);
      m.scale.setScalar(1.6);
      cabinet.add(m);
    });
  };

  /* ----- The spot ----- */

  const focus = V((P.site[0] + P.site[2]) / 2, 0, (P.site[1] + P.site[3]) / 2);
  const pin = V((P.club[0] + P.club[2]) / 2, P.clubH + 2.6, (P.club[1] + P.club[3]) / 2);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.64, 48), glowMat(PAL.cyan, 0, null));
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(P.door.x, 0.045, P.door.z);
  group.add(fx(ring));
  const spot: Spot = { id: ID, group: places, focus, size: 170, pin, ring };
  // The show kart waits on the plaza beside the clubhouse's door
  const showSpot = { x: P.show.x, y: 0.035, z: P.show.z, yaw: P.show.yaw };

  return {
    group,
    spot,
    setCourse(id) {
      KART_VIEW.course2 = id;
    },
    showSpot,
    board(b) {
      repaint((c, w, h) => (b ? raceScreen(c, w, h, b) : idleScreen(c, w, h)));
    },
    trophies(won) {
      showTrophies(won);
    },
  };
}
