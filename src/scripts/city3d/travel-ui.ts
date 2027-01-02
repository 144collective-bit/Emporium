/*
 * Getting about (docs/growth-plan.md Phase 8), the city's side of it: the
 * world map (worldmap.ts, a chunk of its own loaded the first time it
 * opens) and its keys (M opens and closes it, Esc closes it), your waypoint (a magenta beam, beacons.ts, and the compass in the walk
 * HUD: which way, how far, its name; cleared when you get there; with none set, the
 * compass shows the way to Getting started's step instead, edged in cyan, with a taxi
 * there (its button, or Y) when it's far: guide.ts `guideWay()`), the places
 * you've walked to (`seen()` in places.ts, kept in the save's `visited`, a
 * toast the first time), fast travel to them (a quick fade, then you're
 * standing there), Walk here from the City view, and handing taxis and the
 * metro their rides.
 */
import * as THREE from 'three';
import { PLACES, placeName, seen, type Place } from './places';
import { visit } from './tycoon';
import { guideWay } from './guide';
import type { WorldMap, WorldMapDeps } from './worldmap';
import type { createWalk } from './walk';
import type { GameDeps } from './ui';
import { live } from './live-client';

type Walk = ReturnType<typeof createWalk>;
/** Closer than this (tiles) and you've reached your waypoint */
const ARRIVE = 6;
/** A tile is about 1.8 m (layout.ts) */
const METRES = 1.8;

export interface TravelDeps {
  root: HTMLElement;
  camera: THREE.Camera;
  walk: Walk;
  game: GameDeps;
  reduced: boolean;
  walking(): boolean;
  /** Where the City view looks */
  target(): { x: number; z: number };
  beam(at: { x: number; z: number } | null): void;
  open(id: string): void;
  startWalking(at: { x: number; z: number; yaw: number }): void;
  /** Build what's waiting round a spot before arriving there (works.want) */
  want(x: number, z: number, r: number): void;
  taxi(p: Place): void;
  /** Busy with a ride (a taxi or the metro): no map travel meanwhile */
  riding(): boolean;
}

export function createTravelUI(d: TravelDeps) {
  const { root, camera, walk, game } = d;
  const dir = new THREE.Vector3();
  /** The camera's heading on the ground in walk.ts's yaw (forward is (-sin yaw, -cos yaw)) */
  const heading = () => {
    camera.getWorldDirection(dir);
    return Math.atan2(-dir.x, -dir.z);
  };
  let waypoint: { x: number; z: number; name: string } | null = null;
  const compass = root.querySelector<HTMLElement>('[data-compass]')!;
  const arrow = compass.querySelector<HTMLElement>('[data-compass-arrow]')!;
  const dist = compass.querySelector<HTMLElement>('[data-compass-dist]')!;
  const label = compass.querySelector<HTMLElement>('[data-compass-name]')!;
  const clearBtn = compass.querySelector<HTMLElement>('[data-compass-clear]')!;
  const taxiBtn = compass.querySelector<HTMLElement>('[data-compass-taxi]')!;
  const taxiBar = root.querySelector<HTMLElement>('[data-taxi]');
  function setWaypoint(at: { x: number; z: number } | null, name = 'Waypoint') {
    waypoint = at ? { x: at.x, z: at.z, name } : null;
    d.beam(waypoint);
    shown = '';
    compass.hidden = !waypoint;
  }
  /** The place the guide's step is at, while its taxi's on offer: far off, on foot, none called already */
  let guideTaxi: string | null = null;
  function callGuideTaxi() {
    const p = guideTaxi && PLACES.find((o) => o.id === guideTaxi);
    if (!p) return false;
    mapDeps.taxi(p);
    return true;
  }
  taxiBtn.addEventListener('click', callGuideTaxi);
  clearBtn.addEventListener('click', () => setWaypoint(null));

  const state = () => (!d.walking() ? 'city' : walk.onFoot && !d.riding() ? 'foot' : 'busy');
  const visited = () => game.save().visited;
  /** Fast travel: a quick fade, then you're standing there */
  let fading = false;
  function travel(p: Place) {
    if (state() !== 'foot' || fading || !visited().includes(p.id)) return;
    // (unless the owner has closed it for now: live settings)
    const shut = live.closed('travel');
    if (shut) return game.toast(shut);
    d.want(p.at.x, p.at.z, 70);
    fading = true;
    root.classList.add('is-fading');
    setTimeout(
      () => {
        walk.placeAt(p.at);
        fading = false;
        requestAnimationFrame(() => root.classList.remove('is-fading'));
        game.toast(`Fast travel: ${placeName(root, p).name}`);
      },
      d.reduced ? 0 : 260
    );
  }

  const mapDeps: WorldMapDeps = {
    you() {
      if (d.walking()) return { x: walk.position.x, z: walk.position.z, yaw: heading(), walking: true };
      const t = d.target();
      return { x: t.x, z: t.z, yaw: heading(), walking: false };
    },
    car: () => walk.car,
    plane() {
      const p = walk.plane;
      return p.away ? p : null;
    },
    waypoint: () => waypoint,
    setWaypoint,
    visited,
    state,
    openSpot: (id) => d.open(id),
    walkHere(p) {
      if (!visited().includes(p.id)) return;
      d.want(p.at.x, p.at.z, 70);
      d.startWalking(p.at);
    },
    travel,
    taxi(p) {
      const shut = live.closed('taxi');
      if (shut) game.toast(shut);
      else d.taxi(p);
    },
    bringCar: () => walk.bringCar(),
    toast: (text) => game.toast(text),
  };
  let map: WorldMap | null = null;
  let mapLoad: Promise<WorldMap> | null = null;
  const loadMap = () => (mapLoad ??= import('./worldmap').then(({ createWorldMap }) => (map = createWorldMap(root, mapDeps))));
  const show = () => {
    if (d.walking()) {
      if (walk.karting || walk.fighting) return;
      walk.releaseMouse();
    }
    void loadMap().then((m) => m.show());
  };
  root.querySelectorAll<HTMLButtonElement>('[data-worldmap-open]').forEach((b) =>
    b.addEventListener('click', () => {
      b.closest('details')?.removeAttribute('open');
      if (map?.isOpen) map.close();
      else show();
    })
  );

  /* ---------- Every frame while walking: places reached, the compass ---------- */
  let check = 0;
  let shown = '';
  /** Places just reached, for the toast: held while a menu, a panel or the metro's card is open (it'd sit on their header) */
  let reached: string[] = [];
  const sheetOpen = () => root.classList.contains('is-shopping') || root.classList.contains('has-panel') || root.querySelector<HTMLElement>('[data-metro]')?.hidden === false || root.querySelector<HTMLElement>('[data-riverbus]')?.hidden === false;
  function update(dt: number) {
    if (!d.walking()) return;
    const p = walk.position;
    if (reached.length && !sheetOpen()) {
      game.toast(`Fast travel open · ${reached.join(', ')}`);
      reached = [];
    }
    // The places you've reached (on foot or at the wheel; not from the air, nor driving past in a taxi or on the metro)
    check -= dt;
    if (check <= 0 && !walk.airborne && !walk.riding) {
      check = 0.5;
      const ids = seen(p.x, p.z);
      if (ids.length) {
        const fresh = visit(game.save(), ids);
        if (fresh.length) {
          game.commit();
          reached.push(...fresh.map((id) => placeName(root, PLACES.find((o) => o.id === id)!).name));
        }
      }
    }
    if (waypoint && Math.hypot(waypoint.x - p.x, waypoint.z - p.z) < ARRIVE) {
      game.toast(`Arrived · ${waypoint.name}`);
      setWaypoint(null);
    }
    // Your own waypoint first; with none, the way to Getting started's step
    const step = waypoint ? null : guideWay(game.save(), p);
    guideTaxi = step?.taxi && state() === 'foot' && taxiBar?.hidden !== false && !live.closed('taxi') ? step.taxi : null;
    const to = waypoint ?? step;
    if (compass.hidden === !!to) compass.hidden = !to;
    if (!to) return;
    const dx = to.x - p.x;
    const dz = to.z - p.z;
    const far = Math.hypot(dx, dz);
    // The arrow turns from straight up (the way the camera looks) towards the waypoint, clockwise
    const want = Math.atan2(-dx, -dz);
    const turn = Math.round(((heading() - want) * 180) / Math.PI);
    const m = far * METRES;
    const text = m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`;
    const key = `${turn}|${text}|${to.name}|${!!step}|${guideTaxi}`;
    if (key === shown) return;
    shown = key;
    arrow.style.transform = `rotate(${turn}deg)`;
    dist.textContent = text;
    label.textContent = to.name;
    compass.classList.toggle('is-guide', !!step);
    clearBtn.hidden = !!step;
    taxiBtn.hidden = !guideTaxi;
  }

  return {
    update,
    setWaypoint,
    /** The world map's own actions (state, places walked to, open, walk here, fast travel, a taxi): the hub's Map tab uses them too */
    deps: mapDeps,
    /** Open or close the map (the gamepad's View at the wheel, docs/views-plan.md) */
    toggle() {
      if (map?.isOpen) map.close();
      else show();
    },
    get isOpen() {
      return !!map?.isOpen;
    },
    /** Keys: M opens and closes the map (walking with no panel open, or the City view), Esc closes it, Y calls the guide's taxi; true if handled */
    key(e: KeyboardEvent, free: boolean) {
      if ((e.target as HTMLElement).matches?.('input, select, textarea')) return false;
      if (map?.isOpen) {
        if (e.type === 'keydown' && (e.key === 'Escape' || e.code === 'KeyM')) map.close();
        e.preventDefault();
        return true;
      }
      if (e.type === 'keydown' && e.code === 'KeyM' && !e.repeat && free && !e.ctrlKey && !e.metaKey && !e.altKey) {
        show();
        e.preventDefault();
        return true;
      }
      if (e.type === 'keydown' && e.code === 'KeyY' && !e.repeat && free && d.walking() && !e.ctrlKey && !e.metaKey && !e.altKey && callGuideTaxi()) {
        e.preventDefault();
        return true;
      }
      return false;
    },
  };
}
export type TravelUI = ReturnType<typeof createTravelUI>;
