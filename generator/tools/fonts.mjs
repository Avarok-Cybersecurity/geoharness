// Vendors the font files and measures their fallback metrics.
//   node generator/tools/fonts.mjs --chrome <path>   copy each pinned package's latin woff2 and LICENSE into
//                                                    generator/fonts, measure in that Chrome, write lib/font-data.mjs
//   node generator/tools/fonts.mjs --check           fail unless generator/fonts holds exactly the pinned packages'
//                                                    bytes and lib/font-data.mjs names every face at its version
// Metrics: size-adjust is the width of a text sample in the web font over its width in the local
// stand-in (Arial, Times New Roman, Courier New; regular and bold); ascent and descent are the
// web font's own, divided by that ratio, so a fallback line is as wide and as tall as the real one.
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { FACES, licenceFile } from '../lib/fonts.mjs';

const root = join(import.meta.dirname, '..', '..');
const fontsDir = join(root, 'generator', 'fonts');
const dataFile = join(root, 'generator', 'lib', 'font-data.mjs');
const pkgDir = (id) => join(root, 'node_modules', '@fontsource-variable', id);
const sha = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');
const LOCAL = { 'system-ui': ['Arial', 'Arial'], Georgia: ['Times New Roman', 'Times New Roman'], 'ui-monospace': ['Courier New', 'Courier New'] };
const SAMPLE = 'The quick brown fox jumps over the lazy dog, 0123456789 times: a drop-in replacement, measured (median of 5 runs).';

function latinFace(id) {
  const css = readFileSync(join(pkgDir(id), 'wght.css'), 'utf8');
  const block = /\/\*\s*([a-z0-9-]+-latin-wght-normal)\s*\*\/\s*@font-face\s*\{([^}]*)\}/.exec(css);
  if (block === null) throw new Error(`${id}: no latin-wght-normal @font-face in wght.css`);
  const field = (name) => new RegExp(`${name}:\\s*([^;]+);`).exec(block[2])[1].trim();
  return { file: /url\(\.\/files\/([a-z0-9-]+\.woff2)\)/.exec(field('src'))[1], weight: field('font-weight'), unicodeRange: field('unicode-range') };
}
const version = (id) => JSON.parse(readFileSync(join(pkgDir(id), 'package.json'), 'utf8')).version;

if (process.argv.includes('--check')) {
  const { FONT_DATA } = await import('../lib/font-data.mjs');
  const problems = [];
  const expected = new Set();
  for (const id of Object.keys(FACES)) {
    const face = latinFace(id);
    expected.add(face.file).add(licenceFile(id));
    for (const [from, to] of [[join(pkgDir(id), 'files', face.file), face.file], [join(pkgDir(id), 'LICENSE'), licenceFile(id)]]) {
      if (!existsSync(join(fontsDir, to)) || sha(from) !== sha(join(fontsDir, to))) problems.push(`${to}: differs from the pinned package`);
    }
    if (!/SIL Open Font License, Version 1\.1/.test(readFileSync(join(pkgDir(id), 'LICENSE'), 'utf8'))) problems.push(`${id}: LICENSE is not the SIL OFL 1.1`);
    if (FONT_DATA[id]?.version !== version(id) || FONT_DATA[id]?.file !== face.file) problems.push(`${id}: lib/font-data.mjs is for another version`);
  }
  for (const f of readdirSync(fontsDir)) if (!expected.has(f)) problems.push(`${f}: not a face in lib/fonts.mjs`);
  if (problems.length > 0) { console.error(`generator/fonts is stale (run tools/fonts.mjs --chrome <path>):\n  ${problems.join('\n  ')}`); process.exit(1); }
  console.log(`generator/fonts: ${expected.size} files match the pinned packages`);
} else {
  const at = process.argv.indexOf('--chrome');
  if (at < 0 || process.argv[at + 1] === undefined) throw new Error('usage: fonts.mjs --chrome <path to a Chrome or Chromium binary> | --check');
  const { chromium } = await import('playwright-core');
  mkdirSync(fontsDir, { recursive: true });
  const browser = await chromium.launch({ executablePath: process.argv[at + 1] });
  const page = await browser.newPage();
  const data = {};
  for (const [id, face] of Object.entries(FACES)) {
    const latin = latinFace(id);
    copyFileSync(join(pkgDir(id), 'files', latin.file), join(fontsDir, latin.file));
    copyFileSync(join(pkgDir(id), 'LICENSE'), join(fontsDir, licenceFile(id)));
    const b64 = readFileSync(join(fontsDir, latin.file)).toString('base64');
    const [local] = LOCAL[face.like.generic.split(',')[0]];
    const fallback = await page.evaluate(async ({ b64, weight, local, sample }) => {
      const font = new FontFace('web', `url(data:font/woff2;base64,${b64})`, { weight });
      document.fonts.add(await font.load());
      const ctx = document.createElement('canvas').getContext('2d');
      const measure = (css) => { ctx.font = css; return ctx.measureText(sample); };
      const [lo, hi] = weight.split(' ').map(Number);
      const out = {};
      for (const [cut, want, localWeight] of [['regular', 400, 400], ['bold', 650, 700]]) {
        const w = Math.min(hi, Math.max(lo, want));
        const web = measure(`${w} 100px web`), std = measure(`${localWeight} 100px "${local}"`);
        const size = web.width / std.width;
        out[cut] = { size: +(size * 100).toFixed(2), ascent: +(web.fontBoundingBoxAscent / size).toFixed(2), descent: +(web.fontBoundingBoxDescent / size).toFixed(2) };
      }
      document.fonts.delete(font);
      return out;
    }, { b64, weight: latin.weight, local, sample: SAMPLE });
    data[id] = { version: version(id), ...latin, fallback };
  }
  await browser.close();
  writeFileSync(dataFile, `// Generated by generator/tools/fonts.mjs from the pinned @fontsource-variable packages: each face's\n// latin file, weight range, unicode-range and the metrics of its local fallbacks. Do not edit.\nexport const FONT_DATA = ${JSON.stringify(data, null, 2)};\n`);
  console.log(`vendored ${Object.keys(data).length} faces into generator/fonts and wrote lib/font-data.mjs`);
}
