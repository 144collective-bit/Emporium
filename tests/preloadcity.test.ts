import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { JOIN_STREETS, importsOf } from '../scripts/preload-city.mjs';
import { LAZY_DISTRICTS } from '../src/scripts/city3d/districts';
import { dueDistricts } from '../src/scripts/city3d/spawn';
import { TRENCH_STARTS } from '../src/scripts/city3d/trenchstart';

test("the city's files named in the page: all it imports as it loads, each once, and nothing it loads later", () => {
  const code: Record<string, string> = {
    'city3d.a1.js': 'import{a as b}from"./three.b-2.js";import"./kit.c_3.js";const l=()=>import("./garage.d4.js");',
    'three.b-2.js': 'export const a=1;',
    'kit.c_3.js': "import {a} from './three.b-2.js';export{x}from\"./deep.e5.js\";import*as c from\"./city3d.a1.js\";",
    'deep.e5.js': '',
  };
  assert.deepEqual(importsOf('city3d.a1.js', (f: string) => code[f]), ['city3d.a1.js', 'three.b-2.js', 'kit.c_3.js', 'deep.e5.js']);
});

test("the streets fetched early for Multiplayer: those at least half The Trenches' starts stand among", () => {
  const src = readFileSync('src/scripts/city3d/districts.ts', 'utf8');
  const near = new Map<string, number>();
  for (const s of TRENCH_STARTS) for (const id of dueDistricts(LAZY_DISTRICTS, [], [s.x, s.z], 40)) near.set(id, (near.get(id) ?? 0) + 1);
  const files = [...near].filter(([, n]) => n >= TRENCH_STARTS.length / 2).map(([id]) => new RegExp(`\\{ id: '${id}',.*import\\('\\./([\\w-]+)'\\)`).exec(src)?.[1]);
  assert.deepEqual(files.sort(), [...JOIN_STREETS].sort());
});
