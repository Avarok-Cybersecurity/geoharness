// Builds the fixture project in one template into a directory, with fixed dates instead of git's,
// so a template can be looked at before anything is committed:
//   node generator/tools/preview.mjs <template> <out directory>
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { assemble } from '../lib/assemble.mjs';
import { FONT_DIR, licenceFile } from '../lib/fonts.mjs';
import { designs, projectInputs } from '../test/project.mjs';

const [template, outArg] = process.argv.slice(2);
const design = designs()[template];
if (design === undefined || outArg === undefined) throw new Error(`usage: preview.mjs <${Object.keys(designs()).join('|')}> <out directory>`);
const out = resolve(outArg), generator = join(import.meta.dirname, '..');
const built = assemble(projectInputs(design));
rmSync(out, { recursive: true, force: true });
const write = (file, content) => { mkdirSync(dirname(join(out, file)), { recursive: true }); writeFileSync(join(out, file), content); };
for (const p of built.pages) write(p.route.endsWith('/') ? `${p.route}index.html` : p.route, p.html);
write(built.grain.file, built.grain.bytes);
write('_headers', built.headers);
cpSync(join(generator, 'fixtures', 'project', 'assets'), join(out, 'assets'), { recursive: true });
mkdirSync(join(out, FONT_DIR), { recursive: true });
for (const f of built.site.faces) for (const file of [f.file, licenceFile(f.id)]) cpSync(join(generator, 'fonts', file), join(out, FONT_DIR, file));
console.log(`${template}: ${built.pages.length} pages in ${out}`);
