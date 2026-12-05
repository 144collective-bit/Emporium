// The High Road's shops dressed (highroaddress.ts; docs/highroad-plan.md, the owner's ask, 2026-12-04): every shop on
// the parade and in the rows its trade, its door and windows inside its piers; the late ones open, the rest shuttered;
// the things on the sidewalk on it, clear of the lamps, the doors, the crossings and the footpaths' ends, a way past
// each; the pocket green inside its site, its railings solid but for its gate, the way in to its benches clear.
import '../src/scripts/city3d/golfbake';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AWNING, CLEAR, FRONT, GAP, GREEN, GREEN_PATH, KERB, LATE, SHOP_DRESS, STREET, STREET_SOLIDS, TRADE_OF, at, greenBack, greenRails, local, pathX } from '../src/scripts/city3d/highroaddress';
import { SHOPS, SHOP_SOLIDS, doorOf, shopFoot } from '../src/scripts/city3d/highroad';
import { ENDS_LAMPS } from '../src/scripts/city3d/endswood';
import { ENDS_SPAWNS } from '../src/scripts/city3d/endsplaces';
import { FOOTPATHS, SOUTH_CROSSINGS, type Pt } from '../src/scripts/city3d/south';
import { distTo, inside } from '../src/scripts/city3d/streetfaces';

const SHOP_OF = new Map(SHOPS.map((s) => [s.id, s]));
const R = 0.18;
const hits = (p: Pt, r = R) => STREET_SOLIDS.some((b) => p[0] > b[0] - r && p[0] < b[2] + r && p[1] > b[1] - r && p[1] < b[3] + r);
const along = (a: Pt, c: Pt, step = 0.08): Pt[] => {
  const n = Math.max(1, Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / step));
  return Array.from({ length: n + 1 }, (_, k): Pt => [a[0] + ((c[0] - a[0]) * k) / n, a[1] + ((c[1] - a[1]) * k) / n]);
};

test('every shop on the parade and in the rows its trade (each sign known), some late, some under an awning', () => {
  const dressed = SHOPS.filter((s) => s.kind === 'row' || s.kind === 'parade');
  assert.equal(SHOP_DRESS.length, dressed.length);
  for (const s of dressed) assert.ok(TRADE_OF[s.name], `${s.name} sells nothing`);
  assert.deepEqual(Object.keys(TRADE_OF).sort(), dressed.map((s) => s.name).sort());
  assert.ok(SHOP_DRESS.some((d) => d.late) && SHOP_DRESS.some((d) => !d.late), 'some open after dark, some shuttered');
  for (const d of SHOP_DRESS) {
    assert.equal(d.late, LATE.includes(d.trade));
    assert.equal(d.awning, AWNING.includes(d.trade));
    // (the parade has its canopy: no awnings there)
    if (d.awning) assert.equal(SHOP_OF.get(d.id)!.kind, 'row');
  }
});

test("each shopfront's door and the flat's door inside its piers, apart; Rosa's door in its middle, where its prompt is", () => {
  for (const d of SHOP_DRESS) {
    const s = SHOP_OF.get(d.id)!;
    const w = s.w / 2 - FRONT.pier;
    assert.ok(Math.abs(d.door) + FRONT.door / 2 < w, `${d.id}: its door past its pier`);
    if (d.flat != null) {
      assert.ok(Math.abs(d.flat) + FRONT.flatDoor / 2 <= w + 1e-9, `${d.id}: the flat's door past its pier`);
      assert.ok(Math.abs(d.flat - d.door) > (FRONT.door + FRONT.flatDoor) / 2 + 0.4, `${d.id}: its doors too close`);
    }
    if (s.kind === 'parade') assert.equal(d.flat, null);
  }
  assert.equal(SHOP_DRESS.find((d) => d.id === 'rosas')!.door, 0);
});

test('the things out on the sidewalk: on it, a way past each, clear of the lamps, the doors, the crossings, each other', () => {
  assert.ok(STREET.length >= 10, 'too few');
  for (const k of ['bin', 'postbox', 'bikes', 'aboard', 'crates', 'buckets', 'bistro', 'bench']) assert.ok(STREET.some((t) => t.kind === k), `no ${k}`);
  const lamps: Pt[] = ENDS_LAMPS.map((l) => [l[0], l[1]]);
  const prompts: Pt[] = [...Object.values(ENDS_SPAWNS).map((p): Pt => [p.x, p.z]), ...SHOPS.map((s) => doorOf(s))];
  for (const t of STREET) {
    const s = SHOP_OF.get(t.shop)!;
    const [lo, hi] = [t.v - t.size[1] / 2, t.v + t.size[1] / 2];
    assert.ok(lo > 0, `${t.kind} by ${t.shop} in the shop`);
    assert.ok(hi < KERB - 0.05, `${t.kind} by ${t.shop} over the kerb`);
    // (a way past it: between it and the front, or it and the kerb, wider than Degen)
    assert.ok(lo > 0.42 || KERB - hi > 0.42, `${t.kind} by ${t.shop} blocks the sidewalk`);
    const mid = at(s, t.x, t.v);
    const r = Math.hypot(t.size[0], t.size[1]) / 2;
    for (const l of lamps) assert.ok(Math.hypot(l[0] - mid[0], l[1] - mid[1]) > CLEAR.lamp + r - 1e-9, `${t.kind} by ${t.shop} at a lamp`);
    for (const p of prompts) assert.ok(Math.hypot(p[0] - mid[0], p[1] - mid[1]) > CLEAR.door, `${t.kind} by ${t.shop} at a door`);
    for (const f of FOOTPATHS) assert.ok(distTo(f.pts, mid) > 0.6 + r, `${t.kind} by ${t.shop} on the footpath ${f.id}`);
    for (const c of SOUTH_CROSSINGS) assert.ok(Math.hypot(c.at[0] - mid[0], c.at[1] - mid[1]) > CLEAR.crossing, `${t.kind} by ${t.shop} at a crossing`);
    for (const o of STREET) if (o !== t) {
      const q = at(SHOP_OF.get(o.shop)!, o.x, o.v);
      assert.ok(Math.hypot(q[0] - mid[0], q[1] - mid[1]) > 0.5, `${t.kind} and ${o.kind} by ${t.shop} on top of each other`);
    }
    // (in front of a shop of its own, not past its end)
    assert.ok(Math.abs(t.x) + t.size[0] / 2 < s.w / 2 + 0.6, `${t.kind} by ${t.shop} past its frontage`);
  }
  // (every place's door and spawn, every shop's door, open)
  for (const p of prompts) assert.ok(!hits(p, 0.3), `a door blocked at ${p}`);
});

test('the pocket green: inside its site, its railings solid but its gate open, the way in to its benches clear', () => {
  assert.ok(GAP, 'there is a gap site');
  const s = GAP!;
  const foot = shopFoot(s);
  const pull = (p: Pt): Pt => [p[0] - s.face[0] * 0.01, p[1] - s.face[1] * 0.01];
  for (const [a, c] of greenRails(s)) for (const p of [a, c]) assert.ok(inside(foot, pull(at(s, p[0], p[1]))), 'a railing out of its site');
  for (const [a, c] of greenBack(s)) for (const p of [a, c]) assert.ok(inside(foot, pull(at(s, p[0], p[1]))), 'the back wall out of its site');
  for (const [x, v] of [...GREEN.benches, ...GREEN.trees, ...GREEN.planters, GREEN.bin]) assert.ok(inside(foot, at(s, x, v)), `${x},${v} out of the site`);
  // (from the sidewalk in through the gate to the paved strip, then along it to each bench's front)
  const padV = (GREEN.pad[0] + GREEN.pad[1]) / 2 + 0.05;
  // (the footpath from the close behind, which the hoarding shut, walked through it end to end)
  assert.ok(GREEN_PATH.through, 'the footpath through the gap site found');
  const fp = FOOTPATHS.find((f) => f.id === 'south-c5-path')!;
  for (const p of along(fp.pts[0], fp.pts[fp.pts.length - 1])) assert.ok(!hits(p), `the footpath shut at ${local(s, p)}`);
  const mid = pathX((GREEN.pad[0] + GREEN.pad[1]) / 2);
  for (const p of along(at(s, pathX(0), 0.6), at(s, mid, GREEN.pad[1] + 0.05))) assert.ok(!hits(p), `the gate shut at ${local(s, p)}`);
  for (const [bx, bv] of GREEN.benches) {
    for (const p of along(at(s, mid, GREEN.pad[1] + 0.05), at(s, bx, GREEN.pad[1] + 0.05))) assert.ok(!hits(p, 0.12), `the way to a bench blocked at ${local(s, p)}`);
    assert.ok(bv < padV + 0.5 && bv > GREEN.pad[0] - 0.5, 'a bench off its paved strip');
  }
  // (and the railings stop you elsewhere along the front)
  for (const x of [-3, -2.2, 1.5, 2.5]) assert.ok(hits(at(s, x, -0.06), 0.05), `no railing at ${x}`);
  // (nothing of the green's in a shop)
  for (const o of SHOPS) if (o !== s) for (const b of STREET_SOLIDS) assert.ok(!inside(shopFoot(o), [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]) || o.kind === 'petrol' || o.kind === 'carwash', `a solid in ${o.id}`);
  // (the gap site's hoarding gone from the High Road's own solids)
  assert.ok(!SHOP_SOLIDS.some((b) => inside(foot, [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2])), 'the hoarding still there');
});
