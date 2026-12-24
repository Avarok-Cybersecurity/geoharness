import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contrast } from '../lib/colour.mjs';
import { field } from '../lib/field.mjs';
import { grainPng } from '../lib/grain.mjs';
import { BODY, TEXT, THEMES, assertContrast, legible } from '../lib/tokens.mjs';
import { themeCss } from '../lib/theme.mjs';
import { facesFor } from '../lib/fonts.mjs';
import { templateFor } from '../lib/templates/index.mjs';
import { TEMPLATE_IDS, GLASS_TEMPLATES } from '../lib/design.mjs';
import { design } from './fixtures.mjs';

// Palettes as projects bring them: an accent and a brand hue per theme, across the hue circle.
const PALETTES = {
  green: { accent: { light: '#08745a', dark: '#3fd6a8' }, brand: { light: '#5b47a0', dark: '#a998f7' } },
  lime: { accent: { light: '#3f6212', dark: '#a3e635' }, brand: { light: '#047857', dark: '#34d399' } },
  blue: { accent: { light: '#1d4ed8', dark: '#7aa2ff' }, brand: { light: '#be185d', dark: '#f472b6' } },
  cyan: { accent: { light: '#0e7490', dark: '#22d3ee' }, brand: { light: '#c2410c', dark: '#fb923c' } },
  amber: { accent: { light: '#b45309', dark: '#fbbf24' }, brand: { light: '#6d28d9', dark: '#a78bfa' } },
  red: { accent: { light: '#b91c1c', dark: '#fca5a5' }, brand: { light: '#1e40af', dark: '#93c5fd' } },
};
const FIELDS = ['mesh', 'aurora', 'contour', 'grid', 'rays', 'none'];
const TINTS = ['clear', 'milk', 'smoke'];

function designFor(template, palette, neutral, fieldKind, tint) {
  const d = { ...design(), template, palette: { ...palette, neutral }, texture: { grain: 'fine', field: fieldKind } };
  if (GLASS_TEMPLATES.includes(template)) d.glass = { ...d.glass, tint }; else delete d.glass;
  return d;
}

test('every template holds its contrast for every palette, neutral, field and glass tint, in both themes', () => {
  let measured = 0;
  for (const template of TEMPLATE_IDS) for (const palette of Object.values(PALETTES)) for (const neutral of ['cool', 'warm']) for (const fieldKind of FIELDS) {
    for (const tint of GLASS_TEMPLATES.includes(template) ? TINTS : ['clear']) {
      const d = designFor(template, palette, neutral, fieldKind, tint);
      for (const theme of THEMES) {
        const { tokens, surfaces } = templateFor(d).tune(d, theme);
        assert.doesNotThrow(() => assertContrast(tokens, surfaces, `${template} ${theme}`));
        assert.ok(contrast(tokens.ink, tokens.bg) >= BODY);
        for (const s of surfaces) for (const fg of ['ink', 'muted', 'faint', 'accent-ink', 'brand-ink']) assert.ok(contrast(tokens[fg], s) >= TEXT, `${template} ${theme} ${fg} on ${s}`);
        measured += 1;
      }
    }
  }
  assert.equal(measured, 2 * 6 * 2 * 6 * (2 * 3 + 2));
});

test('negative control: a palette that cannot work stops the build, naming the input and the ratio', () => {
  const grey = { ...design(), palette: { accent: { light: '#8a8a8a', dark: '#777777' }, brand: design().palette.brand, neutral: 'cool' } };
  assert.throws(() => themeCss({ host: 'x.example', design: grey, faces: facesFor(grey.type) }),
    /contrast:\n\s+site_design\.palette \(dark theme\): text on the accent \(palette\.accent is too mid-toned for black or white text\) is \d\.\d\d:1, needs 4\.5:1/);
  const pale = { ...design(), palette: { accent: { light: '#f1f3f8', dark: '#3fd6a8' }, brand: design().palette.brand, neutral: 'cool' } };
  assert.throws(() => themeCss({ host: 'x.example', design: pale, faces: facesFor(pale.type) }), /the accent against the page \(palette\.accent is too close to the ground\) is 1\.\d\d:1, needs 3:1/);
});

test('negative control: the gate itself fails a pair below its ratio', () => {
  const d = design(), { tokens, surfaces } = templateFor(d).tune(d, 'light');
  assert.throws(() => assertContrast({ ...tokens, muted: '#c9ccd4' }, surfaces, 'here'), /here: muted on #[0-9a-f]{6} is [12]\.\d\d:1, needs 4\.5:1/);
});

test('legible moves a colour toward the ink only as far as the target needs', () => {
  assert.equal(legible('#08745a', '#0e1420', ['#ffffff'], TEXT), '#08745a');
  const moved = legible('#3fd6a8', '#0e1420', ['#ffffff'], TEXT);
  assert.notEqual(moved, '#3fd6a8');
  assert.ok(contrast(moved, '#ffffff') >= TEXT);
});

test('the seed fixes the field and the grain: the same seed repeats, another seed differs', () => {
  const d = design(), { tokens } = templateFor(d).tune(d, 'dark');
  for (const kind of FIELDS.filter((k) => k !== 'none')) {
    assert.equal(field(kind, 7, tokens, 1), field(kind, 7, tokens, 1), kind);
    assert.notEqual(field(kind, 7, tokens, 1), field(kind, 8, tokens, 1), kind);
  }
  assert.equal(field('none', 7, tokens, 1), 'none');
  assert.throws(() => field('plasma', 7, tokens, 1), /texture\.field: unknown value "plasma"/);
  assert.deepEqual(grainPng(7, 64), grainPng(7, 64));
  assert.notDeepEqual(grainPng(7, 64), grainPng(8, 64));
  assert.deepEqual([...grainPng(7, 64).subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
});
