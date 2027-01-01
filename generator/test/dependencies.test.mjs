import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as h from '../lib/parts.mjs';
import { validateSiteJson } from '../lib/sitejson.mjs';
import { assemble } from '../lib/assemble.mjs';
import { dependencies, siteJson } from './fixtures.mjs';
import { designs, projectInputs } from './project.mjs';

const withCounts = (mutate) => { const s = siteJson(); s.dependencies = dependencies(); mutate?.(s); return s; };
const fails = (mutate, pattern) => assert.throws(() => validateSiteJson(withCounts(mutate)), pattern);
const block = (json) => h.replaces({ replaces: json.replaces, dependencies: json.dependencies })[0].dependencies;

test('the key is optional: absent, null and a full table all validate and come back unchanged', () => {
  assert.equal('dependencies' in siteJson(), false);
  assert.deepEqual(validateSiteJson(siteJson()), siteJson());
  assert.deepEqual(validateSiteJson({ ...siteJson(), dependencies: null }), { ...siteJson(), dependencies: null });
  assert.deepEqual(validateSiteJson(withCounts()), withCounts());
});

test('a count is checked: every key required, none unknown, whole numbers that add up, null only where it has a meaning', () => {
  for (const key of ['registry', 'name', 'version', 'total', 'installed', 'compiled_in']) {
    fails((s) => { Reflect.deleteProperty(s.dependencies.ours, key); }, new RegExp(`dependencies\\.ours\\.${key}: required`));
    fails((s) => { Reflect.deleteProperty(s.dependencies.target, key); }, new RegExp(`dependencies\\.target\\.${key}: required`));
  }
  for (const key of ['target', 'other_targets', 'platform', 'measured_at', 'summary']) {
    fails((s) => { Reflect.deleteProperty(s.dependencies, key); }, new RegExp(`dependencies\\.${key}: required`));
  }
  fails((s) => { s.dependencies.extra = 1; }, /dependencies\.extra: unknown key/);
  fails((s) => { s.dependencies.target.packages = []; }, /dependencies\.target\.packages: unknown key/);
  fails((s) => { s.dependencies.target.total = '2'; }, /dependencies\.target\.total: must be a whole number, or null when it was not counted/);
  fails((s) => { s.dependencies.ours.total = -1; }, /dependencies\.ours\.total: must be a whole number/);
  fails((s) => { s.dependencies.ours.installed = 0.5; }, /dependencies\.ours\.installed: must be a whole number/);
  fails((s) => { s.dependencies.target.installed = 3; }, /dependencies\.target: 3 installed are more than the total of 2/);
  fails((s) => { s.dependencies.target.total = null; }, /dependencies\.target: installed and compiled_in must be null when total is/);
  fails((s) => { s.dependencies.measured_at = '1 January 2027'; }, /dependencies\.measured_at: must be a date, YYYY-MM-DD/);
  fails((s) => { s.dependencies.measured_at = '2027-02-31'; }, /dependencies\.measured_at: must be a date/);
});

test('the counts must be of the published package and cover each replaced project', () => {
  fails((s) => { s.dependencies.ours.version = '0.2.0'; }, /dependencies\.ours: npm:@avarok\/vortex@0\.2\.0 is not one of the packages/);
  fails((s) => { s.dependencies.other_targets = [s.dependencies.target]; }, /dependencies: counts 2 replaced packages, but replaces lists 1/);
  fails((s) => { s.dependencies.target = null; }, /dependencies: counts 0 replaced packages, but replaces lists 1/);
  assert.doesNotThrow(() => validateSiteJson(withCounts((s) => { s.replaces = []; s.dependencies.target = null; })));
});

test('a package version goes into an install command, so it may hold version characters only', () => {
  for (const version of ['0.1.1; rm x', '$(x)', '^1.0.0', '']) fails((s) => { s.packages[0].version = version; }, /packages\[0\]\.version: must be/);
});

test('both numbers are shown with their versions, the platform and the date; a lower bound says so and why', () => {
  const html = block(withCounts());
  assert.match(html, /<div class="ours"><dt>@avarok\/vortex 0\.1\.1<\/dt><dd class="num">0<\/dd><\/div>/);
  assert.match(html, /<div><dt>piscina 5\.3\.2<\/dt><dd class="num">at least 2<\/dd><\/div>/);
  assert.match(html, /x86_64-unknown-linux-gnu, <time datetime="2027-01-01">2027-01-01<\/time>/);
  assert.match(html, /“At least”: what is built into the package is not published in full\./);
});

test('a complete count has no "at least"; an uncounted target says "not counted"; a larger number of ours is shown as it is', () => {
  const exact = withCounts((s) => { s.dependencies.target.compiled_in = 0; s.dependencies.ours.total = 90; });
  assert.match(block(exact), /<dd class="num">90<\/dd>/);
  assert.match(block(exact), /<dd class="num">2<\/dd>/);
  assert.doesNotMatch(block(exact), /at least/i);
  const unknown = block(withCounts((s) => { Object.assign(s.dependencies.target, { total: null, installed: null, compiled_in: null }); }));
  assert.match(unknown, /<dd class="num">not counted<\/dd>/);
  assert.doesNotMatch(unknown, /at least/i);
});

test('each replaced project gets its own count; without counts there is no block', () => {
  const json = withCounts((s) => {
    s.replaces.push({ ...s.replaces[0], name: 'tinypool' });
    s.dependencies.other_targets = [{ ...s.dependencies.target, name: 'tinypool', version: '1.0.0', total: 7, installed: 7, compiled_in: 0 }];
  });
  validateSiteJson(json);
  const [first, second] = h.replaces({ replaces: json.replaces, dependencies: json.dependencies }).map((r) => r.dependencies);
  assert.match(first, /piscina 5\.3\.2[\s\S]*at least 2/);
  assert.match(second, /tinypool 1\.0\.0<\/dt><dd class="num">7</);
  assert.doesNotMatch(second, /piscina/);
  for (const none of [siteJson(), { ...siteJson(), dependencies: null }]) assert.equal(block(none), '');
});

test('the supply-chain reason has a readable label', () => {
  const json = withCounts((s) => { s.replaces[0].reasons_obsoleted.push({ kind: 'supply-chain', text: '0 dependencies on all levels.', source: 'https://example.com/counts.json' }); });
  validateSiteJson(json);
  assert.match(h.replaces(json)[0].reasons, /<span class="kind">Supply chain<\/span><span class="why">0 dependencies/);
});

test('every template shows the counts once, and builds the same page without them when the key is absent', () => {
  for (const [id, design] of Object.entries(designs())) {
    const inputs = projectInputs(design);
    const home = (json) => assemble({ ...inputs, siteJson: json }).pages.find((p) => p.route === '/').html;
    assert.equal(home(inputs.siteJson).match(/<div class="deps">/g).length, 1, id);
    const without = { ...inputs.siteJson };
    Reflect.deleteProperty(without, 'dependencies');
    assert.doesNotMatch(home(without), /class="deps"/, id);
    assert.match(home(without), /<\/html>/, id);
  }
});
