/*
 * The deeds experiment's own Worker (docs/deeds-plan.md Phase 0, server/wrangler.estate.jsonc): apart from `emporium`,
 * never on degenemporium.com, deployed only by hand and never from main; everything else in step with wrangler.jsonc.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import ts from 'typescript';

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
  for (const k of ['main', 'compatibility_date', 'define', 'durable_objects']) assert.deepEqual(estate[k], live[k], k);
  // (the site's files served the same, but for the homes' doors, which only this Worker answers: Phase 2)
  assert.deepEqual(estate.assets, { ...live.assets, run_worker_first: [...live.assets.run_worker_first, '/deeds/*'] });
  assert.equal(live.vars.DEEDS_PRETEND, undefined, 'no homes on the other Worker');
  assert.equal(estate.build.command, live.build.command.replaceAll(LIVE_HOST, HOST));
  // The test copy has the homes too, held by the same made-up names, and its own address
  const copy = live.env.test;
  assert.deepEqual(copy.assets, estate.assets);
  assert.equal(copy.vars.DEEDS_PRETEND, estate.vars.DEEDS_PRETEND);
  assert.ok(!JSON.stringify(copy).includes(LIVE_HOST));
});

test('its storage: a class made for every binding, and never the retired plot sales', () => {
  const made = estate.migrations.flatMap((m: { new_sqlite_classes?: string[] }) => m.new_sqlite_classes ?? []);
  assert.deepEqual([...made].sort(), estate.durable_objects.bindings.map((b: { class_name: string }) => b.class_name).sort());
  assert.ok(!made.includes('Land'));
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

test("the owner's wallet and the private words are secrets on the Worker, given no value in any file here", () => {
  // (docs/deeds-plan.md "Screen names"; server/src/index.ts names them)
  for (const f of ['server/wrangler.estate.jsonc', 'server/wrangler.jsonc', '.github/workflows/deploy-server.yml'])
    assert.ok(!/(OWNER_WALLET|NAMES_BLOCKED)["']?\s*[:=]/.test(readFileSync(f, 'utf8')), f);
});
