// Larkhill's places (larkplaces.ts, docs/campus-plan.md Phase 7): the hospital, the university, the botanic garden and
// the boathouse, each a place on the map ("coming soon") and in the live settings and the Map tab, with a pin clear
// over its roof, a door's prompt and somewhere clear to arrive, facing its door.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LARK_PLACE_DOORS, LARK_PLACE_IDS, LARK_SPAWNS, LARK_SPOTS } from '../src/scripts/city3d/larkplaces';
import { SOLIDS } from '../src/scripts/city3d/solids';
import { PLACES } from '../src/scripts/city3d/places';
import { LIVE_PLACES } from '../src/scripts/city3d/live';
import { AREAS, AREA_OF } from '../src/scripts/city3d/maptab';
import { LIVE_IDS, liveLine } from '../src/scripts/city3d/livelines';
import { DRESSED } from '../src/scripts/city3d/larkhill';
import { RIVER } from '../src/scripts/city3d/layout';
import { EMPORIUM_ROOF } from '../src/scripts/city3d/projects';

const hit = (x: number, z: number, m: number) => SOLIDS.find((b) => x > b[0] - m && x < b[2] + m && z > b[1] - m && z < b[3] + m);

test('each is a place on the map, in the live settings and in the Map tab under Larkhill', () => {
  assert.deepEqual(AREAS.find((a) => a.id === 'larkhill')?.places, LARK_PLACE_IDS);
  for (const id of LARK_PLACE_IDS) {
    const p = PLACES.find((q) => q.id === id);
    assert.ok(p && p.kind === 'spot' && p.spot === id, id);
    assert.ok(LIVE_PLACES.some((q) => q.id === id), id);
    assert.equal(AREA_OF[id], 'larkhill');
    assert.ok(LARK_SPOTS.some((s) => s.id === id), id);
    assert.equal(LARK_PLACE_DOORS.filter((d) => d.id === id).length, 1, id);
    assert.ok((LIVE_IDS as readonly string[]).includes(id), id);
  }
});

test('each has a live line at every hour: short, made up, no number in it', () => {
  for (const id of LARK_PLACE_IDS)
    for (let h = 0; h < 24; h++) {
      const line = liveLine(id, new Date(2026, 5, 15, h, 30).getTime());
      assert.ok(line && line.length < 60, `${id} at ${h}: ${line}`);
      assert.ok(!/\d/.test(line!), `${id} at ${h}: ${line}`);
    }
});

test("where you arrive and each door's prompt are clear of everything solid, in the quarter, the door in reach", () => {
  for (const id of LARK_PLACE_IDS) {
    const s = LARK_SPAWNS[id];
    const d = LARK_PLACE_DOORS.find((q) => q.id === id)!;
    assert.equal(hit(s.x, s.z, 0.35), undefined, `${id} arrives in ${hit(s.x, s.z, 0.35)}`);
    assert.equal(hit(d.x, d.z, 0.3), undefined, `${id}'s door in ${hit(d.x, d.z, 0.3)}`);
    for (const p of [s, d]) assert.ok(p.x > DRESSED[0] && p.x < DRESSED[1] && p.z > -40 && p.z < RIVER[0] + 12, id);
    // (you arrive a step or two from the door, in reach of its prompt, walk.ts's 1.7, facing it: forward is
    // (-sin yaw, -cos yaw))
    const dist = Math.hypot(d.x - s.x, d.z - s.z);
    assert.ok(dist > 0.5 && dist < 1.6, `${id}: ${dist}`);
    const dot = (-Math.sin(s.yaw) * (d.x - s.x) - Math.cos(s.yaw) * (d.z - s.z)) / dist;
    assert.ok(dot > 0.95, `${id} faces away: ${dot}`);
  }
});

test("each pin stands over its own land and clear over what's built under it; the pick boxes on their land", () => {
  for (const s of LARK_SPOTS) {
    const [x, z] = s.pin;
    assert.ok(x > s.land[0] && x < s.land[2] && z > s.land[1] && z < s.land[3], s.id);
    const under = Math.max(0, ...SOLIDS.filter((b) => x > b[0] && x < b[2] && z > b[1] && z < b[3]).map((b) => b[4]));
    assert.ok(s.pinH > under + 1, `${s.id}: pin at ${s.pinH} over ${under}`);
    for (const b of s.boxes) assert.ok(b.rect[0] < b.rect[2] && b.rect[1] < b.rect[3] && b.h > 0, s.id);
    // (the ward block is the quarter's one exception over the old roof's cap)
    if (s.id !== 'larkgeneral') assert.ok(s.pinH < EMPORIUM_ROOF + 3, s.id);
  }
});
