/*
 * Lark Row's shops, their names and paint (docs/campus-plan.md Phase 4). DOM-free, and apart from larkcampus.ts because
 * only larkcampus3d.ts draws them: the start-up code needs the row's footprint (`ROW`), not its fronts.
 */
import type { Rect } from './larkhill';
import { S, ROW, SCIENCE_TOP, THEATRE, UNION, HALL_KIT } from './larkcampus';

/* ---------- Lark Row ---------- */

export interface Shop {
  name: string;
  /** What it is (its front: a café has tables out) */
  kind: 'books' | 'cafe' | 'shop';
  /** Its painted front and its sign's letters */
  paint: string;
  ink: string;
  /** Its walls' top over the slab (the roof line steps) */
  h: number;
}

export const SHOPS: Shop[] = [
  { name: 'LARKHILL BOOKS', kind: 'books', paint: '#2f5d50', ink: '#f3e9c8', h: 5.6 },
  { name: 'QUILL & CRUMB', kind: 'cafe', paint: '#b5533c', ink: '#fff4dc', h: 5.2 },
  { name: 'THE DOG-EARED PAGE', kind: 'books', paint: '#27496d', ink: '#f6e7b0', h: 5.9 },
  { name: 'INKWELL STATIONERS', kind: 'shop', paint: '#5b3a6b', ink: '#f1e6ff', h: 5.4 },
  { name: "THE PORTER'S REST", kind: 'cafe', paint: '#c98b2b', ink: '#2b1d10', h: 5.2 },
  { name: 'GOWN & MORTAR', kind: 'shop', paint: '#1f2a44', ink: '#e8c56a', h: 5.8 },
  { name: 'FOLIO', kind: 'books', paint: '#7a2f3a', ink: '#f8ead0', h: 5.4 },
  { name: 'THE LAMP ROOM', kind: 'cafe', paint: '#2e6f7a', ink: '#fff1b8', h: 5.6 },
  { name: 'LARKHILL CYCLES', kind: 'shop', paint: '#3d6b35', ink: '#f2f2e6', h: 5.2 },
  { name: 'MARGIN NOTES', kind: 'books', paint: '#8a5a2b', ink: '#fbf0d4', h: 5.7 },
];

/** A shop's footprint */
export const shopRect = (k: number): Rect => [ROW.rect[0] + k * ROW.shop, ROW.rect[1], ROW.rect[0] + (k + 1) * ROW.shop, ROW.rect[3]];

/** The tallest thing here, over the ground (the test: under the old roof) */
export const CAMPUS_TOP = S + Math.max(SCIENCE_TOP, THEATRE.h + THEATRE.rise, UNION.h + 0.6, HALL_KIT.h + HALL_KIT.rise, ...SHOPS.map((s) => s.h + 0.5));
