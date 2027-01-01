import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as h from '../lib/parts.mjs';
import { makeSite } from '../lib/site.mjs';
import { readManifest } from '../lib/manifest.mjs';
import { benchData, design, geoharness as config, packageJson, refresh, siteJson } from './fixtures.mjs';
import { NO_ADDON } from '../lib/addon.mjs';

const pkg = readManifest('package.json', packageJson);
const make = (json) => makeSite({ config, refresh: refresh(), siteJson: json, pkg, data: benchData, addon: NO_ADDON });
const site = make(siteJson());
const README = "## Migrating\n\n```diff\n- import { Piscina } from 'piscina';\n+ import { Piscina } from '@avarok/vortex';\n```\n";

test('the headline emphasises the replaced package, from site.json, and carries the derived stat', () => {
  assert.equal(h.headline(site), 'A drop-in replacement for <em>piscina</em>, up to 5.2× faster.');
  assert.equal(h.lede(site), 'Same API &amp; options.');
  assert.match(h.chips(site), /v0\.1\.1 on npm/);
  assert.match(h.actions(site), /<a class="btn ghost" href="https:\/\/github\.com\/Avarok-Cybersecurity\/vortex">Source<\/a>/);
});

test('a project that replaces nothing cannot use {replaces.name}', () => {
  assert.throws(() => make({ ...siteJson(), replaces: [] }), /docsDescription: \{replaces\.name\} has no value here/);
  assert.throws(() => h.headline({ ...site, replaces: [] }), /hero\.headline: \{replaces\.name\} has no value here/);
  assert.deepEqual(h.replaces({ ...site, replaces: [] }), []);
});

test('install snippets come from the packages in site.json, one tab per registry, each with a labelled copy button', () => {
  assert.deepEqual(site.install, [{ label: 'npm', command: 'npm install --save-exact @avarok/vortex@0.1.1' }]);
  const one = h.install(site, 'a');
  assert.match(one, /<div class="install"><div class="cmds"><div class="cmd c1"><code><span class="prompt" aria-hidden="true">\$<\/span> npm install --save-exact @avarok\/vortex@0\.1\.1<\/code><button class="copy" type="button" data-copy="npm install --save-exact @avarok\/vortex@0\.1\.1" aria-label="Copy the npm install command" aria-describedby="copy-a">/);
  const packages = [...siteJson().packages, { registry: 'crates.io', name: 'vortex', url: 'https://crates.io/crates/vortex', version: '0.1.1' },
    { registry: 'pypi', name: 'vortex', url: 'https://pypi.org/project/vortex/', version: '0.1.1' }, { registry: 'docker', name: 'avarok/vortex', url: 'https://hub.docker.com/r/avarok/vortex', version: '0.1.1' }];
  const many = make({ ...siteJson(), packages });
  assert.deepEqual(many.install.map((i) => i.command), ['npm install --save-exact @avarok/vortex@0.1.1', 'cargo add vortex@=0.1.1', 'pip install vortex==0.1.1', 'docker pull avarok/vortex']);
  const tabs = h.install(many, 'b');
  assert.equal(tabs.match(/<input class="sr tab-i i\d" type="radio" name="reg-b"/g).length, 4);
  assert.match(tabs, /<input class="sr tab-i i1" type="radio" name="reg-b" id="reg-b-0" checked>/);
  assert.match(tabs, /<label class="l2" for="reg-b-1">crates\.io<\/label>/);
});

test('with no packages the repository names its install command; with packages it must not', () => {
  assert.deepEqual(h.installSnippets([], 'make install'), [{ label: 'Install', command: 'make install' }]);
  assert.throws(() => h.installSnippets([], undefined), /installCommand: required, \.avarok\/site\.json lists no packages/);
  assert.throws(() => h.installSnippets(siteJson().packages, 'npm i x'), /installCommand: remove it/);
});

test('the migration diff marks removed, added, comment and context lines', () => {
  const html = h.diff(site);
  assert.match(html, /<span class="del">- import \{ Piscina \} from <span class="str">'piscina'<\/span>;<\/span>/);
  assert.match(html, /<span class="ctx"><span class="kw">const<\/span> pool = <span class="kw">new<\/span> Piscina\(\);<\/span>/);
  assert.match(html, /<span class="gap"><\/span>/);
});

test('hero migration lines must come from a README diff block', () => {
  assert.doesNotThrow(() => h.checkMigration(refresh().hero.migration, README));
  assert.throws(() => h.checkMigration(['- import x', '+ import y'], README), /hero\.migration: not in a README\.md diff block: "- import x", "\+ import y"/);
});

test('stats and chart render the derived numbers; bar sizes are stylesheet rules, not style attributes', () => {
  assert.match(h.stats(site.stats, () => ''), /<ul class="stats n3" aria-label="Headline numbers"><li class=""><strong class="num">5\.2×<\/strong><span class="lab">throughput<\/span><span class="sub">686k vs 131k tasks\/s<\/span>/);
  assert.match(h.stats(site.stats, (i) => (i === 0 ? 'big' : '')), /<li class="big">/);
  const chart = h.bars(site) + h.chartFoot(site);
  assert.doesNotMatch(chart, /style=/);
  assert.match(chart, /<li class="ours"><span class="name">vortex<\/span>/);
  assert.match(chart, /href="https:\/\/github\.com\/Avarok-Cybersecurity\/vortex\/blob\/HEAD\/bench\/results\/cores-t4\.jsonl"/);
  assert.equal(h.chartCss(site.chart), '.bars li:nth-child(1){--w:100%}.bars li:nth-child(2){--w:19.1%}');
  assert.ok(site.style.endsWith('.bars li:nth-child(2){--w:19.1%}'));
});

test('a number hero drops the first stat from the row; the other heroes keep all three', () => {
  const number = make({ ...siteJson(), site_design: { ...design(), hero: 'number' } });
  assert.deepEqual(h.rowStats(number).map((s) => s.value), ['2.7×', '0 fail']);
  assert.deepEqual(h.rowStats(site).map((s) => s.value), ['5.2×', '2.7×', '0 fail']);
  assert.match(h.lead(number), /<div class="lead lead-number"><strong class="num">5\.2×<\/strong><span class="lab">throughput<\/span>/);
});

test('each hero leads with its own object', () => {
  const lead = (hero) => h.lead(make({ ...siteJson(), site_design: { ...design(), hero } }));
  assert.match(lead('chart'), /^<figure class="lead lead-chart" id="benchmarks"><figcaption>Throughput, echo<\/figcaption><ul class="bars">/);
  assert.match(lead('code'), /^<div class="lead lead-code"><div class="install">[\s\S]*<pre class="diff" tabindex="0">/);
  assert.match(lead('logo'), /^<div class="lead lead-logo"><span class="biglogo"><img class="mark-light" src="\/assets\/mark\.svg" alt="" width="150" height="150">[\s\S]*<span class="lab">Performance and systems<\/span>/);
});

test('what it replaces: one entry per package, reasons labelled by kind with a link to each source; no benchmark line when there is none', () => {
  const [r] = h.replaces(site);
  assert.equal(r.title, '<a href="https://github.com/piscinajs/piscina">piscina</a> 5.3.2');
  assert.match(r.benchmark, /^<p class="bench-line">up to 5\.2× faster than piscina <a class="src" href="https:\/\/github\.com\/Avarok-Cybersecurity\/vortex\/blob\/HEAD\/bench\/results\/cores-t4\.jsonl">/);
  assert.match(r.reasons, /<li><span class="kind">Speed<\/span><span class="why">686k against 131k tasks per second\.<\/span><a class="src" href="https:/);
  const json = siteJson(); json.replaces[0].benchmark = null; json.replaces.push({ ...json.replaces[0], name: 'tinypool' });
  const two = h.replaces(make(json));
  assert.deepEqual(two.map((x) => [x.name, x.benchmark]), [['piscina', ''], ['tinypool', '']]);
});

test('features are optional: absent means no block', () => {
  assert.equal(h.features(site), '');
  const withFeatures = { ...site, features: [{ title: 'A & B', text: 'One.' }, { title: 'C', text: 'Two.' }] };
  assert.match(h.features(withFeatures), /<ul class="features"><li><span class="idx" aria-hidden="true">01<\/span><h3>A &amp; B<\/h3><p>One\.<\/p><\/li>/);
});

test('README sections become panels; homeCards are set side by side at the end; a missing card is an error', () => {
  const html = '<p>intro</p>\n<h2 id="a">A</h2>\n<p>a</p>\n<h2 id="how-it-works">How it works</h2>\n<p>h</p>\n';
  const heads = [{ depth: 2, text: 'A', id: 'a' }, { depth: 2, text: 'How it works', id: 'how-it-works' }];
  const out = h.readme({ readme: h.readmeSections(html, heads, ['How it works']) }, 'panel');
  assert.match(out, /^<section class="panel prose" aria-label="Overview">\n<p>intro<\/p>/);
  assert.match(out, /<section class="panel prose" aria-labelledby="a">\n<h2 id="a">A<\/h2>/);
  assert.match(out, /<div class="cards">\n<section class="panel prose card" aria-labelledby="how-it-works">/);
  assert.throws(() => h.readmeSections(html, heads, ['FAQ']), /homeCards: no README\.md section named "FAQ"/);
});

test('the footer network links each other project by name and tagline', () => {
  assert.equal(h.network(site), '<ul class="network"><li><a href="https://tinto.avarok.net"><strong>tinto</strong><span>Terminal colours</span></a></li></ul>');
});
