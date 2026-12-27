// The merch (character rebuild Phase 4): the marks, where they go, their inks and the all-over prints are
// ordinary Look values that cleanLook() checks (the game server too) and fills in for looks saved before them;
// every one is free (docs/wardrobe-plan.md Phase 1), and the ink can be any colour.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_LOOK, HAT_MARK_IDS, MARK_IDS, PATTERN_IDS, SLOT_IDS, cleanLook } from '../src/scripts/net/profile-data';
import { PALETTE } from '../src/scripts/net/swatches';

test("the default look is Degen as in the art: his cap's own word on it, no mark anywhere", () => {
  assert.equal(DEFAULT_LOOK.hatMark, null);
  assert.equal(DEFAULT_LOOK.mark, null);
  assert.equal(DEFAULT_LOOK.shoeMark, null);
  assert.equal(DEFAULT_LOOK.pattern, 'plain');
  assert.deepEqual(cleanLook(DEFAULT_LOOK), DEFAULT_LOOK);
});

test('a look saved before the merch gets the defaults; every merch value round-trips', () => {
  const { mark, markAt, ink, hatMark, shoeMark, pattern, ...old } = DEFAULT_LOOK;
  void mark, markAt, ink, hatMark, shoeMark, pattern;
  assert.deepEqual(cleanLook(old), DEFAULT_LOOK);
  for (const m of MARK_IDS)
    for (const at of SLOT_IDS)
      for (const p of PATTERN_IDS) {
        const l = { ...DEFAULT_LOOK, mark: m, markAt: at, hatMark: m === 'diamond' ? null : m, shoeMark: m, pattern: p, ink: PALETTE.ink[3] };
        assert.deepEqual(cleanLook(l), l);
      }
});

test('anything else is turned away: unknown marks, places, inks and prints', () => {
  const l = cleanLook({ ...DEFAULT_LOOK, mark: 'swoosh', markAt: 'forehead', ink: 'teal', hatMark: '<b>', shoeMark: 7, pattern: 'leopard' });
  assert.equal(l.mark, null);
  assert.equal(l.markAt, 'chest');
  assert.equal(l.ink, DEFAULT_LOOK.ink);
  assert.equal(l.hatMark, null);
  assert.equal(l.shoeMark, null);
  assert.equal(l.pattern, 'plain');
  // No hat wears the diamond any longer (docs/hats-plan.md): a look saved with it has no hat's mark, and the diamond
  // isn't one a hat can pick; the top and the sneakers keep it
  assert.equal(cleanLook({ ...DEFAULT_LOOK, hatMark: 'diamond' }).hatMark, null);
  assert.ok(!HAT_MARK_IDS.includes('diamond') && HAT_MARK_IDS.length === MARK_IDS.length - 1);
  assert.equal(cleanLook({ ...DEFAULT_LOOK, mark: 'diamond', shoeMark: 'diamond' }).mark, 'diamond');
  assert.equal(cleanLook({ ...DEFAULT_LOOK, hatMark: 'bolt' }).hatMark, 'bolt');
  // Taking a mark off stays off
  assert.equal(cleanLook({ ...DEFAULT_LOOK, mark: 'bolt', shoeMark: null }).shoeMark, null);
  // Any colour of ink
  assert.equal(cleanLook({ ...DEFAULT_LOOK, ink: '#123456' }).ink, '#123456');
});

test('every mark and print is free: none is sold', async () => {
  const catalog = await import('../src/scripts/city3d/catalog');
  for (const k of ['WARDROBE_CATALOG', 'markItem', 'patternItem', 'wardrobeEntry']) assert.equal(k in catalog, false, k);
  assert.ok(MARK_IDS.length >= 8 && PATTERN_IDS.length >= 5);
});

test('every mark has its art, and the logo atlas has a cell for each', async () => {
  const { MARK_ART, ATLAS_COLS, ATLAS_ROWS, WORD_ROW, BOX_ROW, CAP_WORD } = await import('../src/scripts/city3d/marks');
  // (the marks' cells, then the two strips for the cap's front: its word in a box, and the box alone)
  assert.ok(MARK_IDS.length <= ATLAS_COLS * WORD_ROW);
  assert.ok(WORD_ROW < BOX_ROW && BOX_ROW < ATLAS_ROWS);
  assert.match(CAP_WORD, /^[A-Z]{3,8}$/);
  for (const id of MARK_IDS) {
    const a = MARK_ART[id];
    assert.ok(a && (a.fill || a.stroke), id);
    // SVG path data only: moves, lines, curves, arcs and numbers
    for (const d of [a.fill, a.stroke, a.dark, a.line]) if (d) assert.match(d, /^[MLHVCSQTAZmlhvcsqtaz0-9.,\s-]+$/, id);
  }
});
