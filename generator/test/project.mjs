// The fixture project (generator/fixtures/project) as assemble() takes it, read from disk, with
// fixed dates instead of git's. `design` swaps the site design: the fixture's own is aurora, and
// fixtures/designs holds one for each other template.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parse as parseToml } from 'smol-toml';
import { readManifest } from '../lib/manifest.mjs';
import { NO_ADDON } from '../lib/addon.mjs';
import { datedRoutes } from '../lib/assemble.mjs';
import { TEMPLATE_IDS } from '../lib/design.mjs';

const fixtures = join(import.meta.dirname, '..', 'fixtures');
const root = join(fixtures, 'project');
const read = (path) => readFileSync(join(root, path), 'utf8');
const DATE = '2026-12-24';

export const siteJson = () => JSON.parse(read('.avarok/site.json'));
/** One design per template: the fixture's own, and fixtures/designs/<template>.json for the rest. */
export const designs = () => Object.fromEntries(TEMPLATE_IDS.map((id) => {
  const own = siteJson().site_design;
  return [id, own.template === id ? own : JSON.parse(readFileSync(join(fixtures, 'designs', `${id}.json`), 'utf8'))];
}));

export function projectInputs(design) {
  const config = parseToml(read('geoharness.toml')), refresh = parseToml(read('refresh.toml'));
  const sources = ['README.md', ...readdirSync(join(root, 'docs')).sort().map((f) => `docs/${f}`)];
  return {
    config, refresh, addon: NO_ADDON,
    siteJson: { ...siteJson(), site_design: design },
    pkg: readManifest('package.json', read('package.json'), undefined),
    data: { 'bench/results.jsonl': read('bench/results.jsonl') },
    sources: sources.map((source) => ({ source, markdown: read(source) })),
    dates: new Map(datedRoutes(config, sources).map(({ route }) => [route, DATE])),
    svgSizes: new Map([['/assets/mark.svg', { width: 64, height: 64 }], ['/assets/mark-ondark.svg', { width: 64, height: 64 }]]),
  };
}
