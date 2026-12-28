/*
 * The fitting room's quick swatches, what it calls things, and the characters' whole looks (profile-data.ts has what a
 * look may hold): only the fitting room and the films read them, so they load with those and stay out of the boot. No
 * DOM, no scene code.
 */
import { HAIRS, TONES, type CharacterId, type FaceGear, type HeadShape, type Look, type MarkId, type MarkSlot, type PatternId, type Range } from './profile-data';

// (their ids are profile-data.ts's, in the same order: tests/wardrobe.test.ts)
export const RANGES: { id: Range; name: string }[] = [
  { id: 'street', name: 'Streetwear' },
  { id: 'business', name: 'Business' },
  { id: 'work', name: 'Work' },
];
export const FACE_GEAR: { id: FaceGear; name: string }[] = [
  { id: 'gasmask', name: 'Gas Mask' },
  { id: 'respirator', name: 'Respirator' },
  { id: 'safety', name: 'Safety Goggles' },
  { id: 'ski', name: 'Ski Goggles' },
];
export const MARKS: { id: MarkId; name: string }[] = [
  { id: 'diamond', name: 'Emporium Diamond' },
  { id: 'seven', name: 'Sector 7' },
  { id: 'bolt', name: 'Bolt' },
  { id: 'star', name: 'Star' },
  { id: 'heart', name: 'Heart' },
  { id: 'wave', name: 'Wave' },
  { id: 'eye', name: 'Eye' },
  { id: 'mask', name: 'Degen Mask' },
];
export const MARK_SLOTS: { id: MarkSlot; name: string }[] = [
  { id: 'chest', name: 'Chest' },
  { id: 'centre', name: 'Front' },
  { id: 'back', name: 'Back' },
  { id: 'sleeve', name: 'Sleeve' },
];
export const PATTERNS: { id: PatternId; name: string }[] = [
  { id: 'plain', name: 'Plain' },
  { id: 'stripes', name: 'Stripes' },
  { id: 'checks', name: 'Checks' },
  { id: 'fade', name: 'Fade' },
  { id: 'camo', name: 'Camo' },
];
export const HEAD_SHAPES: { id: HeadShape; name: string }[] = [
  { id: 'standard', name: 'Standard' },
  { id: 'round', name: 'Round' },
  { id: 'long', name: 'Long' },
  { id: 'wide', name: 'Wide' },
  { id: 'narrow', name: 'Narrow' },
  { id: 'big', name: 'Big' },
];

/** A character's whole look, put on in one tap (the head, the clothes and colours from the owner's art) */
export const CHARACTER_LOOKS: Record<CharacterId, Partial<Look>> = {
  slimewhale: { character: 'slimewhale', kind: 'hoodie', top: '#1f2436', hood: false, bottoms: 'joggers', bottom: '#16141f', shoeStyle: 'sneaker', shoes: '#1b1830', tone: '#efc4ae', hair: '#8c7b6b' },
  smilex: { character: 'smilex', kind: 'bomber', top: '#6b4428', bottoms: 'denim', bottom: '#3f5f8f', shoeStyle: 'sneaker', shoes: '#c9c7cf', necklace: true, mark: 'seven', markAt: 'chest', ink: '#1f9d6a' },
};

/** Any `#rrggbb` can be worn (profile-data.ts `safeColour()`): these are only the ones to tap */
export const PALETTE = {
  // (the last two the work wear's hi-vis yellow and orange, docs/wardrobe-plan.md Phase 6)
  top: ['#454449', '#16141f', '#2a2350', '#1d2550', '#3b2a6a', '#e219e5', '#00a8d8', '#f3f2f7', '#ff6a3d', '#1f9d6a', '#8f3dff', '#4a4a5a', '#d8312f', '#d4ec3a', '#ff8a1e'],
  bottom: ['#454449', '#16141f', '#2a2350', '#1d2550', '#4a4a5a', '#f3f2f7', '#3a2418'],
  cap: ['#d8312f', '#16141f', '#f3f2f7', '#00a8d8', '#e219e5', '#1f9d6a', '#ffd23f', '#a0652f', '#3a2418', '#ff8a1e'],
  tie: ['#1f9d55', '#e219e5', '#00b8d8', '#d8312f', '#c99a4a', '#16141f'],
  shirt: ['#e4e3ea', '#16141f', '#9fb4d8', '#e4dcc4', '#d8a0b8', '#4a4a5a'],
  extra: ['#14121f', '#f3f2f7', '#ff6ad5', '#00b8d8', '#d8312f', '#1f9d6a', '#8f3dff'],
  shoes: ['#1b1830', '#f3f2f7', '#d8312f', '#00a8d8', '#e219e5', '#ffd23f', '#1f9d6a'],
  lens: ['#22d07a', '#ff3dbb', '#00d8ff', '#ffc23a', '#9b5cff', '#ff4a3a'],
  gear: ['#2b2a33', '#16141f', '#4a5a3a', '#c8b58a', '#ff6a3d', '#f3f2f7', '#1d2550'],
  frame: ['#0d0c14', '#f3f2f7', '#c99a4a', '#8b889c', '#3a2418', '#d8312f', '#1d2550'],
  /** A mark's ink (the whites a shade under white, so they don't bloom) */
  ink: ['#16c7b5', '#dedce8', '#16141f', '#e219e5', '#00b8d8', '#ffd23f', '#d8312f', '#e2b04a'],
  tone: TONES,
  hair: HAIRS,
};
