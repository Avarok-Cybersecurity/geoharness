import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { FACES, PAIRINGS, facesFor, fontFaceCss, licenceFile, preloadLinks } from '../lib/fonts.mjs';
import { FONT_DATA } from '../lib/font-data.mjs';

const fontsDir = join(import.meta.dirname, '..', 'fonts');

test('every face of every pairing is vendored with its licence, and the licence is the SIL OFL 1.1', () => {
  for (const [pairing, ids] of Object.entries(PAIRINGS)) {
    assert.equal(ids.length, 3, pairing);
    for (const id of ids) {
      assert.ok(FACES[id] !== undefined, `${pairing}: ${id} is not a face`);
      assert.ok(existsSync(join(fontsDir, FONT_DATA[id].file)), `${id}: woff2 not vendored`);
      assert.match(readFileSync(join(fontsDir, licenceFile(id)), 'utf8'), /SIL Open Font License, Version 1\.1/, id);
    }
  }
});

test('no face is vendored that no pairing uses', () => {
  const used = new Set(Object.values(PAIRINGS).flat());
  assert.deepEqual(Object.keys(FACES).filter((id) => !used.has(id)), []);
});

test('a pairing yields its distinct faces with the roles each plays', () => {
  const faces = facesFor('martian');
  assert.deepEqual(faces.map((f) => [f.id, f.roles]), [['martian-mono', ['fd', 'fm']], ['geist', ['fb']]]);
  assert.throws(() => facesFor('archivo'), /site_design\.type: no pairing "archivo"/);
});

test('each web font swaps in over a local fallback resized to its metrics, and no request leaves the site', () => {
  const css = fontFaceCss(facesFor('fraunces'));
  assert.match(css, /@font-face\{font-family:"Fraunces";font-style:normal;font-display:swap;font-weight:100 900;src:url\(\/fonts\/fraunces-latin-wght-normal\.woff2\) format\("woff2"\);unicode-range:U\+/);
  assert.match(css, /@font-face\{font-family:"Fraunces fallback";font-style:normal;font-weight:400;src:local\("Times New Roman"\),[^}]*size-adjust:[\d.]+%;ascent-override:[\d.]+%;descent-override:[\d.]+%;line-gap-override:0%;\}/);
  assert.match(css, /:root\{--fd:"Fraunces","Fraunces fallback",Georgia[^;]*;--fb:"Source Serif 4","Source Serif 4 fallback",[^;]*;--fm:"Source Code Pro","Source Code Pro fallback",ui-monospace[^;]*;\}/);
  assert.doesNotMatch(css, /https?:/);
});

test('the display and body faces are always preloaded, the mono face only on pages with code', () => {
  const faces = facesFor('bricolage');
  assert.equal(preloadLinks(faces, '<p>text</p>').split('\n').length, 2);
  assert.equal(preloadLinks(faces, '<pre><code>x</code></pre>').split('\n').length, 3);
});
