import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateSiteJson } from '../lib/sitejson.mjs';
import { GLASS_TEMPLATES, PAIRING_IDS, TEMPLATE_IDS } from '../lib/design.mjs';
import { PAIRINGS } from '../lib/fonts.mjs';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DESIGN, GLASS } from '../lib/design.mjs';
import { design, siteJson } from './fixtures.mjs';

const withDesign = (mutate) => { const s = siteJson(); mutate(s.site_design); return s; };
const fails = (raw, pattern) => assert.throws(() => validateSiteJson(raw), pattern);

test('a complete site.json validates and is returned unchanged', () => {
  assert.deepEqual(validateSiteJson(siteJson()), siteJson());
});

test('every design key is required: removing any one fails, naming its dotted path', () => {
  const paths = ['template', 'seed', 'mode', 'palette', 'palette.accent', 'palette.accent.dark', 'palette.brand.light', 'palette.neutral',
    'type', 'hero', 'texture', 'texture.grain', 'texture.field', 'glass.blur', 'glass.tint', 'glass.pattern', 'shape.radius', 'shape.border', 'density', 'motion'];
  for (const path of paths) {
    const keys = path.split('.'), last = keys.pop();
    fails(withDesign((d) => { Reflect.deleteProperty(keys.reduce((o, k) => o[k], d), last); }), new RegExp(`site_design\\.${path.replace(/\./g, '\\.')}: required`));
  }
});

test('nothing is defaulted: the validated design has exactly the keys it was given', () => {
  assert.deepEqual(Object.keys(validateSiteJson(siteJson()).site_design).sort(), Object.keys(design()).sort());
});

test('an unknown key or value fails with its path and the allowed values', () => {
  fails(withDesign((d) => { d.shadow = 'deep'; }), /site_design\.shadow: unknown key/);
  fails(withDesign((d) => { d.texture.sparkle = true; }), /site_design\.texture\.sparkle: unknown key/);
  fails(withDesign((d) => { d.template = 'monolith'; }), /site_design\.template: must be one of "aurora", "reeded", "gazette", "blueprint"/);
  fails(withDesign((d) => { d.palette.neutral = 'tinted'; }), /site_design\.palette\.neutral: must be one of "cool", "warm"/);
  fails(withDesign((d) => { d.type = 'archivo'; }), /site_design\.type: must be one of/);
  fails(withDesign((d) => { d.palette.accent.light = '#abc'; }), /site_design\.palette\.accent\.light: must be a #rrggbb colour/);
  fails(withDesign((d) => { d.seed = 4294967296; }), /site_design\.seed: must be an integer from 0 to 4294967295/);
  fails(withDesign((d) => { d.seed = '7'; }), /site_design\.seed/);
});

test('glass is required by the glass templates and refused by the others', () => {
  for (const template of TEMPLATE_IDS) {
    const isGlass = GLASS_TEMPLATES.includes(template);
    const without = withDesign((d) => { d.template = template; delete d.glass; });
    const withIt = withDesign((d) => { d.template = template; });
    if (isGlass) { fails(without, new RegExp(`site_design\\.glass: required by template "${template}"`)); assert.doesNotThrow(() => validateSiteJson(withIt)); }
    else { fails(withIt, new RegExp(`site_design\\.glass: not allowed for template "${template}"`)); assert.doesNotThrow(() => validateSiteJson(without)); }
  }
});

test('every failure is reported at once', () => {
  fails(withDesign((d) => { d.hero = 'video'; d.motion = 'wild'; delete d.density; }), /hero: must be one of[\s\S]*density: required[\s\S]*motion: must be one of/);
});

test('site.json outside the design: required keys, unknown keys, https sources, nullable benchmark', () => {
  const set = (mutate) => { const s = siteJson(); mutate(s); return s; };
  fails(set((s) => { delete s.network; }), /network: required/);
  fails(set((s) => { s.extra = 1; }), /extra: unknown key/);
  fails(set((s) => { Reflect.deleteProperty(s.replaces[0], 'benchmark'); }), /replaces\[0\]\.benchmark: required \(null when there is none\)/);
  fails(set((s) => { s.replaces[0].reasons_obsoleted[0].source = 'docs/COMPAT.md'; }), /replaces\[0\]\.reasons_obsoleted\[0\]\.source: must be an absolute https URL/);
  fails(set((s) => { s.packages[0].registry = 'gems'; }), /packages\[0\]\.registry: must be one of "crates\.io", "npm", "pypi", "docker"/);
  fails(set((s) => { delete s.network[0].tagline; }), /network\[0\]\.tagline: required/);
  assert.doesNotThrow(() => validateSiteJson(set((s) => { s.replaces[0].benchmark = null; })));
  assert.doesNotThrow(() => validateSiteJson(set((s) => { s.replaces = []; s.packages = []; s.network = []; })));
});

test('a null site_design is a project with no site: the build stops and says so', () => {
  fails({ ...siteJson(), site_design: null }, /site_design is null, so this project has no site to build/);
  const missing = siteJson(); delete missing.site_design;
  fails(missing, /site_design: required/);
});

test('the pairings the schema allows are the pairings the fonts module has', () => {
  assert.deepEqual([...PAIRING_IDS].sort(), Object.keys(PAIRINGS).sort());
});

test('the documentation names every template, pairing and parameter value the schema allows', () => {
  const docs = readFileSync(join(import.meta.dirname, '..', '..', 'docs', 'project-sites.md'), 'utf8');
  const probe = (rule, value) => rule(value) === undefined;
  const words = ['aurora', 'reeded', 'gazette', 'blueprint', 'auto', 'light', 'dark', 'cool', 'warm', 'chart', 'code', 'number', 'logo', 'none', 'fine', 'coarse',
    'mesh', 'contour', 'grid', 'rays', 'low', 'mid', 'high', 'clear', 'milk', 'smoke', 'plain', 'frosted', 'sharp', 'soft', 'round', 'hairline', 'strong',
    'compact', 'regular', 'airy', 'subtle', 'lively', ...PAIRING_IDS];
  const rules = [DESIGN.template, DESIGN.mode, DESIGN.type, DESIGN.hero, DESIGN.density, DESIGN.motion,
    ...['palette', 'texture', 'shape'].flatMap((k) => Object.values(DESIGN[k].table)), ...Object.values(GLASS.table)].filter((r) => typeof r === 'function');
  for (const word of words) {
    assert.ok(rules.some((rule) => probe(rule, word)), `${word} is documented but no rule allows it`);
    assert.match(docs, new RegExp(`\`${word}\``), `${word} is allowed but not documented`);
  }
  assert.doesNotMatch(docs, /monolith|tinted|archivo/);
});
