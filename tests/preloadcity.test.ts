import assert from 'node:assert/strict';
import { test } from 'node:test';
import { importsOf } from '../scripts/preload-city.mjs';

test("the city's files named in the page: all it imports as it loads, each once, and nothing it loads later", () => {
  const code: Record<string, string> = {
    'city3d.a1.js': 'import{a as b}from"./three.b-2.js";import"./kit.c_3.js";const l=()=>import("./garage.d4.js");',
    'three.b-2.js': 'export const a=1;',
    'kit.c_3.js': "import {a} from './three.b-2.js';export{x}from\"./deep.e5.js\";import*as c from\"./city3d.a1.js\";",
    'deep.e5.js': '',
  };
  assert.deepEqual(importsOf('city3d.a1.js', (f: string) => code[f]), ['city3d.a1.js', 'three.b-2.js', 'kit.c_3.js', 'deep.e5.js']);
});
