// Puts another template's design into the fixture project's .avarok/site.json, so CI can build and
// measure the one fixture in every template:
//   node generator/tools/use-design.mjs <template>
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { TEMPLATE_IDS } from '../lib/design.mjs';

const fixtures = join(import.meta.dirname, '..', 'fixtures');
const [template] = process.argv.slice(2);
if (!TEMPLATE_IDS.includes(template)) throw new Error(`usage: use-design.mjs <${TEMPLATE_IDS.join('|')}>`);
const file = join(fixtures, 'project', '.avarok', 'site.json');
const site = JSON.parse(readFileSync(file, 'utf8'));
if (site.site_design.template !== template) {
  site.site_design = JSON.parse(readFileSync(join(fixtures, 'designs', `${template}.json`), 'utf8'));
  writeFileSync(file, `${JSON.stringify(site, null, 2)}\n`);
}
console.log(`fixture project: template ${site.site_design.template}`);
