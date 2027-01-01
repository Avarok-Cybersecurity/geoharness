import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { assemble } from '../lib/assemble.mjs';
import { TEMPLATE_IDS } from '../lib/design.mjs';
import { designs, projectInputs } from './project.mjs';

const sha = (text) => createHash('sha256').update(text).digest('base64');
const built = Object.fromEntries(Object.entries(designs()).map(([id, design]) => [id, assemble(projectInputs(design))]));
const home = (id) => built[id].pages.find((p) => p.route === '/').html;
const all = (id) => built[id].pages.map((p) => p.html);

test('the fixture has a design for every template, and each one builds every page', () => {
  assert.deepEqual(Object.keys(built), TEMPLATE_IDS);
  for (const id of TEMPLATE_IDS) {
    assert.deepEqual(built[id].pages.map((p) => p.route), ['/', '/docs/', '/docs/compat/', '/docs/guide/', '/404.html'], id);
    assert.equal(built[id].site.design.template, id);
  }
});

test('every home page carries every content block, from the repository and site.json', () => {
  for (const id of TEMPLATE_IDS) {
    const html = home(id);
    assert.match(html, /<h1>A drop-in for <em>inkpool<\/em>, 4\.0× the throughput\.<\/h1>/, `${id}: headline with the derived stat`);
    assert.match(html, /npm install --save-exact quillpool@0\.3\.0/, `${id}: npm install`);
    assert.match(html, /cargo add quillpool@=0\.3\.0/, `${id}: crates.io install`);
    assert.match(html, /<span class="del">- import \{ Pool \} from <span class="str">'inkpool'<\/span>;<\/span>/, `${id}: migration diff`);
    assert.match(html, /<a href="https:\/\/example\.com\/inkpool">inkpool<\/a> 2\.4\.0/, `${id}: what it replaces`);
    assert.match(html, /GPL-3\.0-only/, `${id}: the replaced licence`);
    assert.match(html, /<span class="kind">Licence<\/span><span class="why">inkpool is GPL-3\.0-only; quillpool is MIT OR Apache-2\.0\.<\/span><a class="src" href="https:\/\/example\.com\/inkpool\/LICENSE">/, `${id}: a sourced reason`);
    assert.equal(html.match(/<ul class="bars">/g).length, 1, `${id}: one chart`);
    assert.equal(html.match(/id="benchmarks"/g).length, 1, `${id}: one #benchmarks target`);
    assert.match(html, /<li class="ours"><span class="name">quillpool 0\.3\.0<\/span>/, `${id}: our bar`);
    assert.match(html, /<h3>Work stealing<\/h3>/, `${id}: features`);
    assert.match(html, /<h2 id="quick-start"/, `${id}: README sections`);
    assert.match(html, /<div class="cards">[\s\S]*How it works[\s\S]*What this does not prove/, `${id}: homeCards`);
    assert.match(html, /<ul class="doclinks"><li><a href="\/docs\/"><span>Overview<\/span>[\s\S]*<a href="\/docs\/guide\/"><span>Guide<\/span>/, `${id}: docs links`);
    assert.match(html, /<ul class="network"><li><a href="https:\/\/example\.com\/alpha"><strong>alpha<\/strong><span>HTML to text<\/span>/, `${id}: the other projects`);
    assert.match(html, /is a project of <a href="https:\/\/avarok\.net">Avarok<\/a>/, `${id}: footer`);
  }
});

test('a number hero leads with the first stat, and the stats row does not repeat it', () => {
  const html = home('reeded');
  assert.equal(built.reeded.site.design.hero, 'number');
  assert.match(html, /<div class="lead lead-number"><strong class="num">4\.0×<\/strong>/);
  const row = /<ul class="stats n2"[\s\S]*?<\/ul>/.exec(html)[0];
  assert.doesNotMatch(row, /4\.0×/);
  assert.match(row, /2\.4×[\s\S]*0 fail/);
  assert.match(/<ul class="stats n3"[\s\S]*?<\/ul>/.exec(home('aurora'))[0], /4\.0×[\s\S]*2\.4×[\s\S]*0 fail/);
});

test('every page has the theme control, twice (inline and in the phone menu), and one skip link', () => {
  for (const id of TEMPLATE_IDS) for (const html of all(id)) {
    for (const label of ['Light theme', 'Match system theme', 'Dark theme']) {
      assert.equal(html.match(new RegExp(`data-set-theme="[a-z]+" aria-pressed="false" aria-label="${label}"`, 'g')).length, 2, `${id}: ${label}`);
    }
    assert.match(html, /<details class="menu"><summary aria-label="Menu">/);
    assert.equal(html.match(/<a class="skip" href="#content">/g).length, 1);
    assert.equal(html.match(/<main id="content"/g).length, 1, `${id}: one main`);
    assert.equal(html.match(/<h1[\s>]/g).length, 1, `${id}: one h1`);
  }
});

test('no page has a style attribute, an inline handler or a request off the site; the CSP admits its style and script by hash', () => {
  for (const id of TEMPLATE_IDS) {
    const { site, headers } = built[id];
    for (const html of all(id)) {
      assert.doesNotMatch(html, /\sstyle="|\son[a-z]+="/, id);
      assert.doesNotMatch(html.replace(/<a [^>]*>/g, ''), /(src|href)="https?:\/\/(?!quillpool\.example)/, id);
      assert.ok(html.includes(`<style>${site.style}</style>`), id);
      const [, script] = /<script>([\s\S]*?)<\/script>/.exec(html);
      assert.ok(headers.includes(`'sha256-${sha(script)}'`), `${id}: script hash`);
    }
    assert.ok(headers.includes(`style-src 'sha256-${sha(site.style)}'`), `${id}: style hash`);
    assert.doesNotMatch(headers, /unsafe-inline|unsafe-eval/);
    assert.doesNotMatch(site.style, /url\((?!\/)/, `${id}: every url() is on the site`);
    assert.match(headers, new RegExp(`/grain-${site.design.seed}\\.png\\n {2}Cache-Control`));
  }
});

test('glass templates blur, the others do not, and every template stops moving when asked', () => {
  for (const id of TEMPLATE_IDS) {
    const { style } = built[id].site;
    assert.equal(/backdrop-filter:blur/.test(style.replace(/@media \(prefers-reduced-transparency[^}]*\}[^}]*\}[^}]*\}/, '')), ['aurora', 'reeded'].includes(id), id);
    assert.match(style, /@media \(prefers-reduced-motion:reduce\)\{\.gh \*,\.gh \*::before,\.gh \*::after\{animation:none!important/);
    assert.match(style, /@media \(prefers-reduced-transparency:reduce\)/);
  }
});

test('the same design builds the same bytes; another seed moves the field, the grain and the layout', () => {
  const again = assemble(projectInputs(designs().aurora));
  assert.equal(again.pages[0].html, home('aurora'));
  assert.deepEqual(again.grain.bytes, built.aurora.grain.bytes);
  const other = assemble(projectInputs({ ...designs().aurora, seed: 555 }));
  assert.notEqual(other.site.style, built.aurora.site.style);
  assert.notDeepEqual(other.grain.bytes, built.aurora.grain.bytes);
  assert.equal(other.grain.file, 'grain-555.png');
});

test('a design the schema refuses never reaches a template', () => {
  assert.throws(() => assemble(projectInputs({ ...designs().gazette, glass: designs().aurora.glass })), /site_design\.glass: not allowed for template "gazette"/);
  assert.throws(() => assemble(projectInputs({ ...designs().aurora, template: 'monolith' })), /site_design\.template: must be one of/);
});

test('each template is its own layout: no two share their rules or their home page structure', () => {
  const skeleton = (html) => (/<main[\s\S]*<\/main>/.exec(html)[0].match(/<(section|div|ul|ol|figure|dl) class="[^"]*"/g) ?? []).join('');
  const seen = new Set(TEMPLATE_IDS.map((id) => skeleton(home(id))));
  assert.equal(seen.size, TEMPLATE_IDS.length);
});

test('on every page of every template a word longer than the line breaks', () => {
  for (const id of TEMPLATE_IDS) for (const html of all(id)) assert.match(html, /body\.gh\{[^}]*overflow-wrap:break-word/, id);
});
