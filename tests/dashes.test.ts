/*
 * roads3d.ts `dashes()`: a dash every `gap` along a line however finely the line is stepped (a step shorter than
 * what was left to the next dash went uncounted, so a smoothed street's centre line came and went).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { dashes } from '../src/scripts/city3d/roads3d';
import type { Pt } from '../src/scripts/city3d/streetplan';

const laid = (pts: Pt[], gap: number) => {
  const list: THREE.Matrix4[] = [];
  dashes(list, pts, 0, gap, 1.2, 0.09, () => 0, () => false);
  return list.map((m) => new THREE.Vector3().setFromMatrixPosition(m).x);
};

test('a dash every gap along a line, the same however finely it is stepped', () => {
  const coarse = laid([[0, 0], [99, 0]], 1.6);
  for (const step of [0.3, 0.7, 1.5, 2.3]) {
    const pts: Pt[] = [];
    for (let x = 0; x < 99; x += step) pts.push([x, 0]);
    pts.push([99, 0]);
    const fine = laid(pts, 1.6);
    assert.equal(fine.length, coarse.length, `stepped every ${step}`);
    fine.forEach((x, i) => assert.ok(Math.abs(x - coarse[i]) < 1e-6, `dash ${i} stepped every ${step}`));
  }
  assert.equal(coarse.length, 62);
  for (let i = 1; i < coarse.length; i++) assert.ok(Math.abs(coarse[i] - coarse[i - 1] - 1.6) < 1e-9);
});
