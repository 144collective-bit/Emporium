// The accessories sit where they're worn (docs/clothing-plan.md Phase 5): every hat seated on the head (the head
// never through its crown, the band close round it), and the crowd's shopping bag held by its cord in the fingers'
// hook. At every detail level, the crowd's too. The costume pieces and the player's things in the hand were retired
// (docs/wardrobe-plan.md Phase 1): no item draws them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { items, PLAYER, type Detail, type Outfit } from '../src/scripts/city3d/wardrobe';
import { bakedHand, headGeometry, headRow, inHead, HEAD_TOP } from '../src/scripts/city3d/body';
import { EYE_IDS, FACE_IDS, coversEyes } from '../src/scripts/net/profile-data';

const LEVELS: Detail[] = [3, 2, 1, 0];
const HATS: [string, Partial<Outfit>][] = [
  ['cap', {}],
  ['capBack', { capBack: true }],
  ['beanie', { beanie: '#3355ff' }],
  ['bucket', { bucket: '#3355ff' }],
  ['fitted', { capFlat: true }],
  ['skully', { beanie: '#3355ff', skully: true }],
  ['hardhat', { hardhat: '#ff8a1e' }],
];

/** The crown of a hat's first piece: of its parts (a brim, a button, the points) the one that reaches furthest up and down */
function crownOf(geo: THREE.BufferGeometry) {
  const g = geo.clone();
  for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k);
  const m = mergeVertices(g, 1e-6);
  const ix = m.index!.array;
  const P = m.attributes.position;
  const up = Array.from({ length: P.count }, (_, i) => i);
  const root = (i: number): number => (up[i] === i ? i : (up[i] = root(up[i])));
  for (let t = 0; t < ix.length; t += 3) {
    up[root(ix[t + 1])] = root(ix[t]);
    up[root(ix[t + 2])] = root(ix[t]);
  }
  const span = new Map<number, [number, number]>();
  for (let t = 0; t < ix.length; t++) {
    const r = root(ix[t]);
    const [lo, hi] = span.get(r) ?? [9, -9];
    span.set(r, [Math.min(lo, P.getY(ix[t])), Math.max(hi, P.getY(ix[t]))]);
  }
  const [best] = [...span.entries()].sort((a, b) => b[1][1] - b[1][0] - (a[1][1] - a[1][0]))[0];
  const keep: number[] = [];
  for (let t = 0; t < ix.length; t += 3) if (root(ix[t]) === best) keep.push(ix[t], ix[t + 1], ix[t + 2]);
  m.setIndex(keep);
  return { geo: m, bottom: span.get(best)![0] };
}

const ray = new THREE.Raycaster();
const side = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
const hit = (m: THREE.Mesh, o: THREE.Vector3, d: THREE.Vector3, last: boolean) => {
  ray.set(o, d);
  const h = ray.intersectObject(m);
  return h.length ? h[last ? h.length - 1 : 0].distance : NaN;
};

for (const q of LEVELS) {
  test(`accessories: every hat sits on the head, the head never through it (detail ${q})`, () => {
    const head = new THREE.Mesh(headGeometry(64, q), side);
    for (const [id, extra] of HATS) {
      const o = { ...PLAYER, ...extra };
      // (far off, the crowd's fitted cap is drawn as a cap and its skully as a beanie: docs/wardrobe-plan.md Phase 8)
      const shown = q === 0 ? ({ fitted: 'cap', skully: 'beanie' } as Record<string, string>)[id] ?? id : id;
      const it = items(q, true).find((i) => i.id === shown && i.when(o))!;
      assert.ok(it, id);
      const { geo, bottom } = crownOf(it.pieces[0].geo);
      const hat = new THREE.Mesh(geo, side);
      let min = 9;
      let band = 0;
      for (let y = bottom + 0.001; y < HEAD_TOP; y += 0.004) {
        const r = headRow(y);
        const o3 = new THREE.Vector3(0, y, r.zc + (r.front - r.back) / 2);
        for (let k = 0; k < 48; k++) {
          const a = (k / 48) * Math.PI * 2;
          const d = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
          const g = hit(hat, o3, d, false) - hit(head, o3, d, true);
          if (!Number.isFinite(g)) continue;
          min = Math.min(min, g);
          if (y < bottom + 0.004) band = Math.max(band, g);
        }
      }
      // (clear of the head everywhere, and at its band no more than a finger's width off it: seated, not perched)
      assert.ok(min > 0, `${id}: the head comes ${(-min * 1000).toFixed(1)} mm through it`);
      assert.ok(band < 0.018, `${id}: its band stands ${(band * 1000).toFixed(1)} mm off the head`);
    }
  });
}

/*
 * No hat wears the diamond (docs/hats-plan.md Phase 1, the owner's call): none is drawn in the patch material (the
 * diamond's own texture), the crowd's hats print nothing, and a single figure's hat prints only the mark picked for it;
 * his cap (the snapback, either way round) carries its word in a box, or the box round that mark.
 */
for (const q of LEVELS) {
  test(`accessories: no hat carries the diamond; the snapback its word in a box (detail ${q})`, () => {
    for (const [id, extra] of HATS) {
      const o = { ...PLAYER, ...extra };
      const shown = q === 0 ? ({ fitted: 'cap', skully: 'beanie' } as Record<string, string>)[id] ?? id : id;
      const it = items(q, true).find((i) => i.id === shown && i.when(o))!;
      assert.ok(!it.pieces.some((p) => p.mat === 'patch'), `${id}: the diamond's patch`);
      const prints = it.pieces.filter((p) => p.logo).map((p) => p.logo).sort();
      if (q < 2) assert.deepEqual(prints, [], `${id}: the crowd's hats are plain`);
      else if (id === 'cap' || id === 'capBack') assert.deepEqual(prints, ['box', 'hat', 'word'], `${id}: its word in a box, or the box round the hat's mark`);
      else assert.ok(prints.every((l) => l === 'hat'), `${id}: only the hat's own mark`);
    }
  });
}

/*
 * The bucket hat on single figures (docs/hats-plan.md Phase 2): pulled low over bare eyes, as in the owner's picture;
 * with anything on the eyes (any shades, either goggles, the gas mask: their frames stand wider than the head) it sits
 * higher, and nothing worn on the face comes up through its brim (straight up from every point of it, the brim is
 * above it).
 */
for (const q of [3, 2] as Detail[]) {
  test(`accessories: the bucket hat low over bare eyes, clear of everything worn on the eyes (detail ${q})`, () => {
    const all = items(q, true);
    const brimOf = (o: Outfit) => {
      const it = all.filter((i) => i.id === 'bucket' && i.when(o));
      assert.equal(it.length, 1, 'one bucket hat');
      return it[0];
    };
    const lowest = (o: Outfit) => {
      const g = brimOf(o).pieces[0].geo.clone();
      g.computeBoundingBox();
      return g.boundingBox!.min.y;
    };
    const base: Outfit = { ...PLAYER, cap: undefined, bucket: '#3355ff' };
    const bare: Outfit = { ...base, face: true, skin: '#c99068' };
    assert.ok(lowest(bare) < lowest(base) - 0.015, 'lower over bare eyes than over the shades');
    // (below the top of where the shades would be: the brim over the brow)
    assert.ok(lowest(bare) < 0.14, `the brim down over the brow (${lowest(bare).toFixed(3)})`);
    const worn: Partial<Outfit>[] = [...EYE_IDS.map((eyewear) => ({ eyewear })), ...FACE_IDS.map((faceGear) => ({ faceGear })), { face: true, shades: true }];
    const up = new THREE.Vector3(0, 1, 0);
    const v = new THREE.Vector3();
    for (const extra of worn) {
      const o: Outfit = { ...base, ...extra };
      const hat = brimOf(o);
      // (its cloth and the underside of its brim)
      const meshes = hat.pieces.slice(0, 2).map((p) => new THREE.Mesh(p.geo, side));
      let worst = 9;
      for (const it of all.filter((i) => /^(shades-|face-)/.test(i.id) && i.when(o)))
        for (const p of it.pieces) {
          const P = p.geo.attributes.position;
          for (let i = 0; i < P.count; i++) {
            v.fromBufferAttribute(P, i);
            ray.set(new THREE.Vector3(v.x, 0.05, v.z), up);
            const h = ray.intersectObjects(meshes);
            if (h.length) worst = Math.min(worst, 0.05 + h[0].distance - v.y);
          }
        }
      assert.ok(worst > 0.0005, `${JSON.stringify(extra)}: ${(-worst * 1000).toFixed(1)} mm up through the brim`);
    }
  });
}

for (const q of [3, 2, 1, 0] as Detail[]) {
  test(`accessories: the retired pieces are gone from the wardrobe (detail ${q})`, () => {
    const ids = items(q, true).map((i) => i.id);
    for (const gone of ['crown', 'cowboy', 'tophat', 'halo', 'coffee', 'boombox', 'briefcase']) assert.ok(!ids.includes(gone), gone);
    assert.ok(!ids.some((id) => id.startsWith('wings-')), 'the wings');
    // (the crowd keeps its phones and shopping bags; the player's look can't hold either)
    assert.ok(ids.includes('phone') && ids.includes('shopping'));
  });
}

for (const q of [3, 2] as Detail[]) {
  test(`accessories: the crowd's shopping bag is held by its cord, no finger through it (detail ${q})`, () => {
    const hand = bakedHand(1, 0.62, 9);
    const H = hand.attributes.position;
    const all = items(q, true);
    let lowest = 9;
    for (let i = 0; i < H.count; i++) lowest = Math.min(lowest, H.getY(i));
    const v = new THREE.Vector3();
    const w = new THREE.Vector3();
    // (Crestmont's Drive: under the hand, its cord in the fingers' hook)
    const [bag, cord] = all.find((i) => i.id === 'shopping')!.pieces.map((p) => p.geo);
    bag.computeBoundingBox();
    assert.ok(bag.boundingBox!.max.y < lowest, 'the shopping bag under the hand');
    const C = cord.attributes.position;
    let close = 9;
    for (let i = 0; i < C.count; i++) {
      v.fromBufferAttribute(C, i);
      for (let k = 0; k < H.count; k += 3) close = Math.min(close, v.distanceTo(w.fromBufferAttribute(H, k)));
    }
    assert.ok(close < 0.003, `the bag's cord ${(close * 1000).toFixed(1)} mm from the fingers`);
  });
}

/*
 * The hood up (docs/wardrobe-plan.md Phase 3): cloth over the head with the face in its opening. At every detail
 * level: no point of the head, its ears or the shades' frames and arms comes through the hood (looking out from the
 * head's middle, the hood is further out than they are, by a little), the ears and the back of the head are under
 * it, and nothing of the hood is in front of the lenses (the shades show).
 */
for (const q of LEVELS)
  for (const eyewear of EYE_IDS)
  test(`accessories: the hood up covers the head and ears, clear of them, the ${eyewear} shades in its opening (detail ${q})`, () => {
    const all = items(q, true);
    const o: Outfit = { ...PLAYER, kind: 'hoodie', hood: true, cap: undefined, eyewear };
    const hoodIt = all.find((i) => i.id === 'hoodUp' && i.when(o))!;
    assert.ok(hoodIt, 'the hood is worn with the hoodie, hood up');
    const hood = new THREE.Mesh(hoodIt.pieces[0].geo, side);
    const head = all.find((i) => i.id === 'head')!;
    const shades = all.find((i) => i.id === `shades-${eyewear}` && i.when(o))!;
    assert.ok(shades && !all.some((i) => i.id.startsWith('shades-') && i !== shades && i.when(o)), 'one pair of shades');
    // (the skull and ears, the frames and their arms: everything on the head but the lenses)
    const parts = [...head.pieces.map((p) => p.geo), shades.pieces[0].geo];
    const lenses = shades.pieces[1].geo;
    const v = new THREE.Vector3();
    const o3 = new THREE.Vector3();
    const d = new THREE.Vector3();
    let worst = 9;
    let worstAt = '';
    for (const g of parts) {
      const P = g.attributes.position;
      for (let i = 0; i < P.count; i++) {
        v.fromBufferAttribute(P, i);
        if (v.y < 0.06 || v.y > HEAD_TOP) continue;
        const r = headRow(v.y);
        o3.set(0, v.y, r.zc);
        d.subVectors(v, o3).setY(0);
        const dv = d.length();
        if (dv < 1e-4) continue;
        d.normalize();
        const dh = hit(hood, o3, d, false);
        // (none: that way is the opening)
        if (!Number.isFinite(dh)) continue;
        if (dh - dv < worst) {
          worst = dh - dv;
          worstAt = `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`;
        }
      }
    }
    assert.ok(worst > 0.001, `something on the head comes within ${(worst * 1000).toFixed(1)} thousandths of the hood's cloth (at ${worstAt})`);
    // The ears, the back and the top of the head are under it
    for (const [y, dx, dy, dz] of [
      [0.125, 1, 0, 0],
      [0.125, -1, 0, 0],
      [0.15, 0, 0, -1],
      [0.2, 0, 1, 0],
    ]) {
      o3.set(0, y, headRow(y).zc);
      assert.ok(Number.isFinite(hit(hood, o3, d.set(dx, dy, dz), false)), `the hood covers the head from ${y} along ${dx},${dy},${dz}`);
    }
    // Nothing of the hood in front of the lenses
    const L = lenses.attributes.position;
    const fwd = new THREE.Vector3(0, 0, 1);
    for (let i = 0; i < L.count; i += 3) {
      v.fromBufferAttribute(L, i);
      assert.ok(!Number.isFinite(hit(hood, v, fwd, false)), `the hood is in front of a lens at ${v.x.toFixed(3)},${v.y.toFixed(3)}`);
    }
  });

/*
 * What's worn round the head with the hood up (the wardrobe plan's Phase 3): the shades' chain runs inside the hood and
 * out through its opening and down over the hoodie; it isn't in the cloth (between just inside it and the chain's
 * thickness outside, looking out from the head's middle). The headphones go under the hood: none are drawn with it up.
 */
for (const q of LEVELS)
  test(`accessories: the chain clear of the hood's cloth, the headphones under it (detail ${q})`, () => {
    const all = items(q, true);
    const o: Outfit = { ...PLAYER, kind: 'hoodie', hood: true, cap: undefined, chain: true, headphones: '#3355ff' };
    const hood = new THREE.Mesh(all.find((i) => i.id === 'hoodUp' && i.when(o))!.pieces[0].geo, side);
    const chain = all.find((i) => i.id === 'chain-hood')!;
    assert.ok(chain.when(o) && !all.some((i) => i.id === 'chain-hoodie' && i.when(o)), "the hood's own chain");
    // (the headphones go under the hood, as under the puffer's collar)
    assert.ok(!all.some((i) => i.id.startsWith('headphones') && i.when(o)), 'no headphones over the hood up');
    const worn: [string, THREE.BufferGeometry, number][] = [['the chain', chain.pieces[0].geo, 0]];
    const v = new THREE.Vector3();
    const o3 = new THREE.Vector3();
    const d = new THREE.Vector3();
    for (const [what, g, dy] of worn) {
      const P = g.attributes.position;
      for (let i = 0; i < P.count; i++) {
        v.fromBufferAttribute(P, i);
        v.y += dy;
        if (v.y < -0.08 || v.y > HEAD_TOP) continue;
        o3.set(0, v.y, headRow(Math.max(v.y, -0.08)).zc);
        d.subVectors(v, o3).setY(0);
        const dv = d.length();
        if (dv < 1e-4) continue;
        const dh = hit(hood, o3, d.normalize(), false);
        if (!Number.isFinite(dh)) continue;
        // (the chain's own thickness out from the cloth: resting on it, as on the sweater)
        assert.ok(dv < dh - 0.002 || dv > dh + 0.0034, `${what} is in the hood's cloth at ${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)} (${((dv - dh) * 1000).toFixed(1)} thousandths)`);
      }
    }
  });

/*
 * The shades (docs/wardrobe-plan.md Phase 4): every style at every level sits on the face, not in it: no point of the
 * frames, the lenses or the arms inside the head (the crowd's far-off bar aside, a plain box over the eyes).
 */
for (const q of [3, 2, 1] as Detail[])
  for (const eyewear of EYE_IDS)
    test(`accessories: the ${eyewear} shades sit on the face, none of them in it (detail ${q})`, () => {
      const o: Outfit = { ...PLAYER, eyewear };
      const shades = items(q, true).find((i) => i.id === `shades-${eyewear}` && i.when(o))!;
      assert.ok(shades);
      const v = new THREE.Vector3();
      for (const p of shades.pieces) {
        const P = p.geo.attributes.position;
        for (let i = 0; i < P.count; i++) {
          v.fromBufferAttribute(P, i);
          assert.ok(!inHead(v.x, v.y, v.z), `${eyewear}: a point at ${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)} is in the head`);
        }
      }
      // (all of it close round the head: the frames and arms within the head's own reach, nothing off to one side)
      const F = shades.pieces[0].geo;
      F.computeBoundingBox();
      const b = F.boundingBox!;
      assert.ok(b.max.x < 0.11 && b.min.x > -0.11 && b.min.z > -0.06 && b.max.z < 0.14 && b.min.y > 0.08 && b.max.y < 0.17, `${eyewear}: the frames reach ${JSON.stringify(b)}`);
      // (in front of the eyes: the lenses' middles are ahead of the face)
      const L = shades.pieces[1].geo;
      L.computeBoundingBox();
      assert.ok(L.boundingBox!.max.z > 0.1, 'the lenses are in front of the eyes');
      // (each lens its own uv, inside the lenses' picture: smoked at the top, docs/likeness-plan.md Phase 1)
      const uv = L.attributes.uv;
      assert.ok(uv, 'the lenses carry a uv');
      let lo = 1;
      let hi = 0;
      for (let i = 0; i < uv.count; i++) {
        for (const t of [uv.getX(i), uv.getY(i)]) assert.ok(t > 0.02 && t < 0.98, `${eyewear}: a lens's uv at ${t}`);
        lo = Math.min(lo, uv.getY(i));
        hi = Math.max(hi, uv.getY(i));
      }
      assert.ok(lo < 0.06 && hi > 0.94, 'bottom to top of the picture');
    });

// (the goggles' lens has no uv of its own: it reads the picture's plain corner, and draws as it did)
test("accessories: the goggles' lenses carry no uv", () => {
  for (const q of [3, 2] as Detail[])
    for (const faceGear of FACE_IDS) {
      const o: Outfit = { ...PLAYER, faceGear };
      for (const it of items(q, true).filter((i) => i.id === `face-${faceGear}` && i.when(o)))
        for (const p of it.pieces.filter((p) => p.mat === 'lens')) assert.ok(!p.geo.attributes.uv, faceGear);
    }
});

/*
 * Face gear (docs/wardrobe-plan.md Phase 4): on the face it's worn on, under every hat, clear of the hood's cloth, and
 * the half respirator clear of every pair of shades. The gas mask and the goggles take the shades' place (and their
 * chain's); the respirator goes with any.
 */
for (const q of [3, 2] as Detail[])
  for (const face of FACE_IDS)
    test(`accessories: the ${face} on the face, under every hat, clear of the hood and the shades (detail ${q})`, () => {
      const all = items(q, true);
      const o: Outfit = { ...PLAYER, faceGear: face, chain: true };
      const gear = all.find((i) => i.id === `face-${face}` && i.when(o))!;
      assert.ok(gear, `the ${face} is worn`);
      const shadesOn = all.filter((i) => (i.id.startsWith('shades-') || i.id.startsWith('chain-')) && i.when(o));
      assert.equal(shadesOn.length > 0, !coversEyes(face), coversEyes(face) ? 'the shades and their chain come off' : 'the shades stay on');
      const pts: THREE.Vector3[] = [];
      for (const p of gear.pieces) {
        const P = p.geo.attributes.position;
        for (let i = 0; i < P.count; i++) pts.push(new THREE.Vector3().fromBufferAttribute(P, i));
      }
      // On the face, not in it
      for (const v of pts) assert.ok(!inHead(v.x, v.y, v.z), `${face}: a point at ${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)} is in the head`);
      // Under every hat: looking down from above, nothing of the gear at or over the hat's lowest surface there
      const down = new THREE.Vector3(0, -1, 0);
      for (const [id, extra] of HATS) {
        const ho = { ...o, ...extra };
        const hat = all.find((i) => i.id === id && i.when(ho))!;
        const mesh = new THREE.Mesh(hat.pieces.length > 1 ? hat.pieces[0].geo : hat.pieces[0].geo, side);
        for (const v of pts) {
          if (v.y < 0.12) continue;
          ray.set(new THREE.Vector3(v.x, 1, v.z), down);
          const h = ray.intersectObject(mesh);
          if (!h.length) continue;
          const lowest = Math.min(...h.map((x) => x.point.y));
          assert.ok(v.y < lowest - 0.0015, `${face} under the ${id}: a point at ${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)} meets it (${lowest.toFixed(3)})`);
        }
      }
      // Clear of the hood's cloth, the hood up
      const hoodO: Outfit = { ...o, kind: 'hoodie', hood: true, cap: undefined };
      const hood = new THREE.Mesh(all.find((i) => i.id === 'hoodUp' && i.when(hoodO))!.pieces[0].geo, side);
      const o3 = new THREE.Vector3();
      const d = new THREE.Vector3();
      for (const v of pts) {
        if (v.y < -0.08 || v.y > HEAD_TOP) continue;
        o3.set(0, v.y, headRow(v.y).zc);
        d.subVectors(v, o3).setY(0);
        const dv = d.length();
        if (dv < 1e-4) continue;
        const dh = hit(hood, o3, d.normalize(), false);
        if (!Number.isFinite(dh)) continue;
        assert.ok(dv < dh - 0.002 || dv > dh + 0.003, `${face} is in the hood's cloth at ${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)} (${((dv - dh) * 1000).toFixed(1)} thousandths)`);
      }
      // The respirator under every pair of shades, never touching them
      if (face === 'respirator')
        for (const eyewear of EYE_IDS) {
          const sh = all.find((i) => i.id === `shades-${eyewear}`)!;
          const sp: THREE.Vector3[] = [];
          for (const p of sh.pieces) {
            const P = p.geo.attributes.position;
            for (let i = 0; i < P.count; i++) {
              const v = new THREE.Vector3().fromBufferAttribute(P, i);
              if (v.z > 0.05) sp.push(v);
            }
          }
          let near = 9;
          for (const v of pts) if (v.y > 0.07) for (const w of sp) near = Math.min(near, v.distanceTo(w));
          assert.ok(near > 0.002, `the respirator comes within ${(near * 1000).toFixed(1)} thousandths of the ${eyewear} shades`);
        }
    });

/*
 * The shades' chain as the art's (docs/likeness-plan.md Phase 2): thin, from the arms down the side of the face and
 * round the back of the neck, never down the chest; out of the head all the way; one chain whatever the top.
 */
for (const q of [3, 2] as Detail[])
  test(`accessories: the chain hangs from the shades round the back of the neck, clear of the head (detail ${q})`, () => {
    const all = items(q, true);
    const worn = (kind: Outfit['kind']) => all.find((i) => i.id.startsWith('chain-') && i.when({ ...PLAYER, kind, chain: true }))!;
    // (no ink round it: a few steps off, the lines either side met and the gold came out black)
    assert.equal(worn('suit').pieces[0].mat, 'bare');
    const P = worn('suit').pieces[0].geo.attributes.position;
    const box = new THREE.Box3().setFromBufferAttribute(P as THREE.BufferAttribute);
    assert.ok(box.min.y > -0.08, `not down the chest: its lowest point at ${box.min.y.toFixed(3)}`);
    assert.ok(box.min.z < -0.04, `round the back of the neck: back to ${box.min.z.toFixed(3)}`);
    assert.ok(box.max.y > 0.1, 'up to the shades');
    for (let i = 0; i < P.count; i++) assert.ok(!inHead(P.getX(i), P.getY(i), P.getZ(i)), `a point at ${P.getX(i).toFixed(3)},${P.getY(i).toFixed(3)},${P.getZ(i).toFixed(3)} is in the head`);
    for (const kind of ['tee', 'puffer', 'hoodie'] as const) assert.equal(worn(kind).pieces[0].geo, worn('suit').pieces[0].geo, `${kind}: the same chain`);
  });
