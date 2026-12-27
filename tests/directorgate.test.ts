// Director's mode and the video editor are shut on the public site and open everywhere else (directorgate.ts; docs/film-plan.md, docs/editor-plan.md)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { directorOpen, PUBLIC_SITE } from '../src/scripts/city3d/directorgate';

test("shut on the owner's own domain, however it's written", () => {
  for (const h of ['degenemporium.com', 'www.degenemporium.com', 'DegenEmporium.com', 'degenemporium.com.']) assert.ok(!directorOpen(h), h);
});

test('open on a preview, a local build, and a name that only looks like it', () => {
  for (const h of ['localhost', '127.0.0.1', 'a-preview.hostingersite.com', 'notdegenemporium.com', 'degenemporium.com.example.org', '']) assert.ok(directorOpen(h), h);
});

test("it's the site the build is for", () => {
  assert.ok(readFileSync('astro.config.mjs', 'utf8').includes(`site: 'https://${PUBLIC_SITE}'`));
});

test('both ways in ask first: the page, and the city (before anything else there reads it)', () => {
  for (const f of ['src/scripts/city3d/index.ts', 'src/components/CityMap.astro']) {
    const first = readFileSync(f, 'utf8').split('\n').find((l) => /has\('director'\)/.test(l));
    assert.ok(first?.includes('directorOpen(location.hostname)'), f);
  }
});

test('the video editor asks too', () => {
  const line = readFileSync('src/components/CityMap.astro', 'utf8').split('\n').filter((l) => /has\('editor'\)/.test(l));
  assert.equal(line.length, 1);
  assert.ok(line[0].includes('directorOpen(location.hostname)'));
});
