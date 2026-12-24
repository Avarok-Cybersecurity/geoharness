import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readManifest } from '../lib/manifest.mjs';
import { authorX, makeSite } from '../lib/site.mjs';
import { renderPage } from '../lib/page.mjs';
import { benchData, design, geoharness as config, packageJson, refresh, siteJson } from './fixtures.mjs';
import { NO_ADDON } from '../lib/addon.mjs';

const pkg = readManifest('package.json', packageJson);
const make = (over = {}) => ({ ...makeSite({ config, refresh: refresh(), siteJson: siteJson(), pkg, data: benchData, addon: NO_ADDON, ...over }), docsLinks: [{ label: 'Overview', href: '/docs/' }] });
const site = make();
const html = renderPage(site, { route: '/x/', layout: 'plain', title: 't', description: 'd', body: '<p>b</p>' });

test('nav and the docs-index description come from refresh.toml, placeholders filled from the manifest and site.json', () => {
  assert.deepEqual(site.nav.map((n) => n.href), ['/docs/', 'https://github.com/Avarok-Cybersecurity/vortex', 'https://www.npmjs.com/package/@avarok/vortex']);
  assert.equal(site.docsDescription, 'The vortex documentation: compatibility with piscina 5.3.2.');
  assert.match(html, /<li><a href="https:\/\/www\.npmjs\.com\/package\/@avarok\/vortex">npm<\/a><\/li>/);
});

test('theme-color is each theme\'s ground; the stylesheet leads with the tokens, shape and faces of the design', () => {
  assert.match(html, /<meta name="theme-color" content="#f3f5f9" media="\(prefers-color-scheme: light\)">/);
  assert.match(html, /<meta name="theme-color" content="#0a0d14" media="\(prefers-color-scheme: dark\)">/);
  assert.match(site.style, /^\/\* vortex\.avarok\.net: template aurora, seed 2847561093\.[\s\S]*:root\{--bg:#f3f5f9;[\s\S]*:root\[data-theme="dark"\]\{--bg:#0a0d14;[\s\S]*--grain:url\(\/grain-2847561093\.png\)[\s\S]*@font-face\{font-family:"Bricolage Grotesque"/);
});

test('each design parameter reaches the page: shape, density, grain, motion, template and mode', () => {
  const styled = (change) => { const json = siteJson(); change(json.site_design); const s = make({ siteJson: json }); return { style: s.style, html: renderPage(s, { route: '/x/', layout: 'plain', title: 't', description: 'd', body: '' }) }; };
  assert.match(site.style, /--r1:18px;--r2:28px;--r3:999px;--bw:1px;--d:1;[^}]*--grain-o:0\.28;/);
  assert.match(styled((d) => { d.shape = { radius: 'sharp', border: 'strong' }; }).style, /--r1:0px;--r2:0px;--r3:0px;--bw:2px;/);
  assert.match(styled((d) => { d.density = 'airy'; }).style, /--d:1\.28;/);
  assert.match(styled((d) => { d.texture.grain = 'none'; }).style, /--grain-o:0;/);
  assert.match(styled((d) => { d.glass.blur = 'low'; }).style, /--blur:8px/);
  assert.match(html, /<body class="gh t-aurora m-subtle">/);
  assert.match(styled((d) => { d.motion = 'none'; }).html, /<body class="gh t-aurora m-none">/);
  assert.notEqual(styled((d) => { d.palette.accent.dark = '#7aa2ff'; }).style, site.style);
  assert.notEqual(styled((d) => { d.type = 'sora'; }).style, site.style);
  assert.notEqual(styled((d) => { d.mode = 'dark'; }).html, html);
});

test('the head runs the theme script before the stylesheet and preloads the display and body fonts', () => {
  assert.match(html, /<link rel="preload" href="\/fonts\/bricolage-grotesque-latin-wght-normal\.woff2" as="font" type="font\/woff2" crossorigin>\n<link rel="preload" href="\/fonts\/instrument-sans-latin-wght-normal\.woff2"/);
  assert.ok(html.indexOf('<script>') < html.indexOf('<style>'));
  assert.doesNotMatch(html, /fonts\.googleapis|style="/);
});

test('the footer carries contact, the registry link and the author\'s X profile as rel="me"', () => {
  assert.match(html, /<a href="mailto:contact@avarok\.net">Contact<\/a>/);
  assert.match(html, /<a href="https:\/\/www\.npmjs\.com\/package\/@avarok\/vortex">npm<\/a>/);
  assert.match(html, /<a href="https:\/\/x\.com\/tbraun96" rel="me noopener">X<\/a>/);
  assert.doesNotMatch(html, /docs\.rs/);
});

test('the X profile comes from geoharness.toml [identity] sameAs; a site without one does not build', () => {
  assert.equal(authorX(config.identity), 'https://x.com/tbraun96');
  const identity = { ...config.identity, sameAs: ['https://github.com/tbraun96'] };
  assert.throws(() => make({ config: { ...config, identity } }), /\[identity\] sameAs: must list the author's X profile/);
});

test('a palette that fails contrast stops the build', () => {
  const json = siteJson();
  json.site_design.palette.accent.light = '#eef0f6';
  assert.throws(() => make({ siteJson: json }), /contrast:\n\s+site_design\.palette \(light theme\): the accent against the page/);
});

test('the design is the validated block of site.json, handed on unchanged', () => {
  assert.deepEqual(site.design, design());
});

test('a nav placeholder this registry cannot fill is an error', () => {
  const r = refresh();
  r.nav.push({ label: 'API', href: '{apiDocs}' });
  assert.throws(() => make({ refresh: r }), /nav\[3\]\.href: \{apiDocs\}/);
});

test('a manifest homepage that is not site.origin stops the build', () => {
  assert.throws(() => make({ pkg: { ...pkg, homepage: 'https://github.com/x/y' } }), /is not geoharness\.toml's site\.origin/);
});
