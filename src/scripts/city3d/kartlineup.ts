/*
 * The kart grid's regulars (moved out of kart.ts for the films' race, docs/film-plan.md Phase 7): DOM-free, so the
 * race view and a film's race both read them.
 */
import type { Outfit } from './character';
import type { KartId } from './mykart';
import type { PaintId } from './mycar';

/** The grid's regulars: made-up names, their karts and paints, what they wear (never the player's) */
export const LINEUP: { name: string; kart: KartId; paint: PaintId; outfit: Outfit }[] = [
  { name: 'Turbo Tess', kart: 'zip', paint: 'yellow', outfit: { kind: 'track', top: '#ffd23f', bottom: '#16141f', shoes: '#f3f2f7', cap: '#16141f', capBack: true, lens: '#00eaff', build: 0.95, height: 0.97 } },
  { name: 'Big Mo', kart: 'bigwheel', paint: 'navy', outfit: { kind: 'track', top: '#2a3b66', bottom: '#2a3b66', shoes: '#16141f', beanie: '#f3f2f7', lens: '#ffd23f', build: 1.1, height: 1.03 } },
  { name: 'Zippy', kart: 'zip', paint: 'cyan', outfit: { kind: 'track', top: '#00c2ff', bottom: '#16141f', shoes: '#f3f2f7', cap: '#00c2ff', lens: '#ff2fb9', build: 0.9, height: 0.95 } },
  { name: 'Lil Nitro', kart: 'rocket', paint: 'pink', outfit: { kind: 'track', top: '#ff6ad5', bottom: '#3a3a48', shoes: '#ff6ad5', beanie: '#16141f', lens: '#00eaff', build: 0.92, height: 0.94 } },
  { name: 'Dozer', kart: 'tank', paint: 'green', outfit: { kind: 'track', top: '#1fbf6b', bottom: '#16141f', shoes: '#16141f', beanie: '#1fbf6b', lens: '#ffd23f', build: 1.08, height: 1.02 } },
  { name: 'Skids', kart: 'rocket', paint: 'orange', outfit: { kind: 'track', top: '#ff8a3d', bottom: '#4a4a5a', shoes: '#f3f2f7', cap: '#ff8a3d', capBack: true, lens: '#00eaff', build: 1, height: 1 } },
  { name: 'Pixel', kart: 'rocket', paint: 'violet', outfit: { kind: 'track', top: '#8000ff', bottom: '#16141f', shoes: '#f3f2f7', beanie: '#e219e5', lens: '#00eaff', build: 0.96, height: 0.98 } },
  { name: 'Gummy Gus', kart: 'bigwheel', paint: 'red', outfit: { kind: 'track', top: '#e23b3b', bottom: '#16141f', shoes: '#16141f', cap: '#f3f2f7', lens: '#1fbf6b', chain: true, build: 1.12, height: 1.01 } },
];
