/*
 * The deeds experiment's own Worker (docs/deeds-plan.md Phase 0, server/wrangler.estate.jsonc): apart from `emporium`,
 * never on degenemporium.com, deployed only by hand and never from main; everything else in step with wrangler.jsonc.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import ts from 'typescript';
import { deskLink } from '../server/src/desk-rules';
import { LIVE_URL } from '../src/scripts/city3d/live';

const jsonc = (path: string) => {
  const r = ts.parseConfigFileTextToJson(path, readFileSync(path, 'utf8'));
  assert.equal(r.error, undefined, `${path} reads as JSON with comments`);
  return r.config;
};
const live = jsonc('server/wrangler.jsonc');
const estate = jsonc('server/wrangler.estate.jsonc');
const HOST = 'https://emporium-estate.144collective.workers.dev';
const LIVE_HOST = 'https://emporium.144collective.workers.dev';

test("the experiment's Worker is its own: another name, another address, its own pages only", () => {
  assert.equal(live.name, 'emporium');
  assert.equal(estate.name, 'emporium-estate');
  assert.deepEqual(estate.vars.ALLOWED_ORIGINS.split(','), [HOST, 'http://localhost:4321']);
  const said = JSON.stringify(estate);
  assert.ok(!said.includes(LIVE_HOST), "it never names the other Worker's address");
  assert.ok(!said.includes('degenemporium.com'), "nor the live site's");
  assert.ok(!('routes' in estate) && !('route' in estate), 'no domain of its own');
});

test("the rest is the other Worker's: the code, free play, the site's files, the bindings, the build but for the address", () => {
  for (const k of ['main', 'compatibility_date', 'define']) assert.deepEqual(estate[k], live[k], k);
  // (and who holds the homes' NFTs, Phase 3)
  assert.deepEqual(estate.durable_objects.bindings, [...live.durable_objects.bindings, { name: 'DEEDS', class_name: 'Deeds' }]);
  // (the site's files served the same, but for the homes' doors, which only this Worker answers: Phase 2)
  assert.deepEqual(estate.assets, { ...live.assets, run_worker_first: [...live.assets.run_worker_first, '/deeds/*'] });
  assert.equal(live.vars.DEEDS_PRETEND, undefined, 'no homes on the other Worker');
  assert.equal(estate.build.command, live.build.command.replaceAll(LIVE_HOST, HOST));
  // The test copy has the homes too, every one held by made-up names (it never asks PulseChain), and its own address
  const copy = live.env.test;
  assert.deepEqual(copy.assets, estate.assets);
  const held = (s: string) => s.split(',').filter((h) => !h.startsWith('bungalow-14=')).sort();
  assert.deepEqual(held(copy.vars.DEEDS_PRETEND), held(estate.vars.DEEDS_PRETEND));
  assert.ok(copy.vars.DEEDS_PRETEND.includes('bungalow-14=tester') && copy.vars.DEEDS_NODES === undefined);
  assert.deepEqual(copy.durable_objects.bindings, live.durable_objects.bindings);
  assert.ok(!JSON.stringify(copy).includes(LIVE_HOST));
});

test('its storage: a class made for every binding, and never the retired plot sales', () => {
  const made = estate.migrations.flatMap((m: { new_sqlite_classes?: string[] }) => m.new_sqlite_classes ?? []);
  assert.deepEqual([...made].sort(), estate.durable_objects.bindings.map((b: { class_name: string }) => b.class_name).sort());
  assert.ok(!made.includes('Land'));
  const deployed = [{ tag: 'v1', new_sqlite_classes: ['Lobby', 'Room', 'Profile', 'Accounts'] }, { tag: 'v2', new_sqlite_classes: ['Deeds'] }];
  assert.deepEqual(estate.migrations.slice(0, 2), deployed, "what's deployed already isn't rewritten");
});

test("the Action, on this branch: by hand only, the test copy or this Worker, never the official one, never from main", () => {
  const yml = readFileSync('.github/workflows/deploy-server.yml', 'utf8');
  const code = yml.split('\n').filter((l) => !/^\s*#/.test(l)).join('\n');
  assert.match(code, /^on:\n {2}workflow_dispatch:\n/m);
  assert.ok(!/^ {2}(push|schedule|pull_request)/m.test(code), 'nothing starts it by itself');
  assert.match(code, /if: github\.ref != 'refs\/heads\/main'/);
  assert.match(code, /runs-on: ubuntu-24\.04/, "the image the textures' browser runs on");
  assert.deepEqual(code.match(/wrangler deploy.*/g), ["wrangler deploy ${{ inputs.target == 'estate' && '--config wrangler.estate.jsonc' || '--env test' }}"]);
  assert.match(code, /options: \[test, estate\]/);
});

test('the homes are asked about on PulseChain, over https with no key, and the home with the deed is never made up', () => {
  const { DEEDS_CHAIN_ID, DEEDS_NODES, DEEDS_PRETEND, AUTH_CHAIN_ID } = estate.vars;
  assert.deepEqual([DEEDS_CHAIN_ID, AUTH_CHAIN_ID], ['369', '369']);
  for (const n of DEEDS_NODES.split(',')) assert.match(n, /^https:\/\/[a-z0-9.-]+$/);
  for (const g of estate.vars.DEEDS_PAGES.split(',')) assert.match(g, /^https:\/\/[a-z0-9.-]+$/);
  assert.ok(!DEEDS_PRETEND.includes('bungalow-14'));
  assert.equal(live.vars.DEEDS_NODES, undefined);
});

test("the owner's wallet, the private words, the homes' collection, the test deed and the records' key are secrets on the Worker, given no value in any file here", () => {
  // (docs/deeds-plan.md "Screen names"; server/src/index.ts names them)
  for (const f of ['server/wrangler.estate.jsonc', 'server/wrangler.jsonc', '.github/workflows/deploy-server.yml'])
    assert.ok(!/(OWNER_WALLET|NAMES_BLOCKED|DEEDS_TEST|DEEDS_HOMES|RECORDS_KEY)["']?\s*[:=]/.test(readFileSync(f, 'utf8')), f);
});

test('the Desk on every Worker here: a new tag each, and the old ones as they were', () => {
  assert.deepEqual(live.migrations, [
    { tag: 'v1', new_sqlite_classes: ['Lobby', 'Room', 'Profile'] },
    { tag: 'v2', new_sqlite_classes: ['Land'] },
    { tag: 'v3', new_sqlite_classes: ['Accounts'] },
    { tag: 'v4', deleted_classes: ['Land'] },
    { tag: 'v5', new_sqlite_classes: ['Boards'] },
    { tag: 'v6', new_sqlite_classes: ['Desk'] },
  ]);
  assert.deepEqual(estate.migrations.slice(2), [{ tag: 'v3', new_sqlite_classes: ['Boards'] }, { tag: 'v4', new_sqlite_classes: ['Desk'] }]);
  // (the test copy takes the migrations from above)
  assert.equal(live.env.test.migrations, undefined);
  for (const w of [live, live.env.test, estate]) {
    assert.ok(w.durable_objects.bindings.some((b: { name: string; class_name: string }) => b.name === 'DESK' && b.class_name === 'Desk'));
  }
});

test('the records: the two settings anyone may see on the test copy alone, and off there too without the secret', () => {
  for (const w of [live, estate]) assert.deepEqual([w.vars.RECORDS_URL, w.vars.RECORDS_PUBLIC_KEY], ['', '']);
  const { vars } = live.env.test;
  // (the project the owner's settings come from)
  assert.equal(vars.RECORDS_URL, new URL(LIVE_URL).origin);
  assert.match(vars.RECORDS_PUBLIC_KEY, /^sb_publishable_\w+$/);
  for (const w of [live, live.env.test, estate]) {
    assert.ok(!('RECORDS_KEY' in w.vars));
    assert.equal(deskLink(w.vars), null);
  }
  // Only the secret is missing (a made-up one here, and nothing is asked)
  assert.equal(deskLink({ ...vars, RECORDS_KEY: 'made-up' })?.url, `${vars.RECORDS_URL}/rest/v1/rpc/game_sync`);
});
