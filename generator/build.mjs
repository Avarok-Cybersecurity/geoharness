// Builds a project site from the repository it runs in: README.md, the markdown under
// refresh.toml's docsDirs, the package manifest (package.json, Cargo.toml or pyproject.toml),
// geoharness.toml, refresh.toml and .avarok/site.json, so the site cannot say anything the
// repository does not. GeoHarness runs it (adapter "project") and then adds markdown twins,
// llms.txt, the sitemap and robots.txt. This file does the I/O; everything it decides is in lib/.
//
//   node build.mjs --root <repository> --out <directory> --fonts <directory of the vendored fonts>
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parse as parseToml } from 'smol-toml';
import { validateRefresh } from './lib/config.mjs';
import { SITE_JSON } from './lib/sitejson.mjs';
import { MANIFESTS, chooseManifest, readManifest } from './lib/manifest.mjs';
import { ASSETS, assemble, datedRoutes } from './lib/assemble.mjs';
import { FONT_DIR, licenceFile } from './lib/fonts.mjs';
import { benchFiles } from './lib/bench.mjs';
import { servedAssets } from './lib/assets.mjs';
import { NO_ADDON, validateAddon } from './lib/addon.mjs';

// Every page links these: the header mark (light and dark) and the social card.
const REQUIRED_ASSETS = ['mark.svg', 'mark-ondark.svg', 'og-image.png'];

function arg(name) {
  const at = process.argv.indexOf(`--${name}`);
  const value = at < 0 ? undefined : process.argv[at + 1];
  if (value === undefined) throw new Error(`usage: build.mjs --root <repository> --out <directory> --fonts <directory> (missing --${name})`);
  return resolve(value);
}
const root = arg('root'), dist = arg('out'), fontsDir = arg('fonts');

const read = (path) => {
  if (!existsSync(join(root, path))) throw new Error(`${path}: missing in the repository`);
  return readFileSync(join(root, path), 'utf8');
};

function markdownSources(docsDirs) {
  const inDir = (dir) => readdirSync(join(root, dir)).filter((f) => f.endsWith('.md')).sort().map((f) => `${dir}/${f}`);
  return ['README.md', ...docsDirs.flatMap(inDir)];
}

/** The newest commit date (YYYY-MM-DD) of the files a route is built from. */
function commitDate(globs) {
  const pathspecs = globs.map((g) => `:(glob)${g}`);
  const date = execFileSync('git', ['log', '-1', '--format=%cs', '--', ...pathspecs], { cwd: root, encoding: 'utf8' }).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`git has no commit for ${globs.join(', ')} (a shallow clone?)`);
  return date;
}

function svgSizes() {
  const sizes = new Map();
  for (const f of readdirSync(join(root, ASSETS)).filter((n) => n.endsWith('.svg'))) {
    const head = read(`${ASSETS}/${f}`).slice(0, 400);
    const width = /\bwidth="(\d+)"/.exec(head)?.[1];
    const height = /\bheight="(\d+)"/.exec(head)?.[1];
    if (width === undefined || height === undefined) throw new Error(`${ASSETS}/${f}: no width and height on <svg>`);
    sizes.set(`/${ASSETS}/${f}`, { width: Number(width), height: Number(height) });
  }
  return sizes;
}

function loadPackage(configured) {
  const present = [...MANIFESTS, ...(configured === undefined ? [] : [configured])].filter((m) => existsSync(join(root, m)));
  const manifest = chooseManifest(present, configured);
  const rootCargo = manifest !== 'Cargo.toml' && existsSync(join(root, 'Cargo.toml')) ? read('Cargo.toml') : undefined;
  return readManifest(manifest, read(manifest), rootCargo);
}

function write(file, content) {
  mkdirSync(dirname(join(dist, file)), { recursive: true });
  writeFileSync(join(dist, file), content);
}

const config = parseToml(read('geoharness.toml'));
const refresh = validateRefresh(parseToml(read('refresh.toml')));
const siteJson = JSON.parse(read(SITE_JSON));
for (const f of REQUIRED_ASSETS) read(`${ASSETS}/${f}`);
const data = Object.fromEntries(benchFiles(refresh).map((f) => [f, read(f)]));
const pkg = loadPackage(refresh.manifest);
// The project's add-on (refresh.toml addon): its own module, run with the repository root.
const addon = refresh.addon === undefined ? NO_ADDON : validateAddon(
  await (await import(pathToFileURL(join(root, refresh.addon)).href)).default({ root, config, refresh, pkg }), refresh.addon);
const sources = markdownSources(refresh.docsDirs);
const dates = new Map(datedRoutes(config, sources).map(({ route, globs }) => [route, commitDate(globs)]));

const built = assemble({ config, refresh, siteJson, pkg, data, addon, dates, svgSizes: svgSizes(), sources: sources.map((source) => ({ source, markdown: read(source) })) });

rmSync(dist, { recursive: true, force: true });
for (const p of built.pages) write(p.route.endsWith('/') ? `${p.route}index.html` : p.route, p.html);
const assetFiles = readdirSync(join(root, ASSETS), { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile()).map((e) => relative(join(root, ASSETS), join(e.parentPath, e.name)).split(sep).join('/'));
for (const f of servedAssets(assetFiles)) {
  mkdirSync(dirname(join(dist, ASSETS, f)), { recursive: true });
  cpSync(join(root, ASSETS, f), join(dist, ASSETS, f));
}
mkdirSync(join(dist, FONT_DIR), { recursive: true });
for (const f of built.site.faces) {
  for (const file of [f.file, licenceFile(f.id)]) {
    if (!existsSync(join(fontsDir, file))) throw new Error(`--fonts ${fontsDir}: no ${file}`);
    cpSync(join(fontsDir, file), join(dist, FONT_DIR, file));
  }
}
for (const [to, from] of Object.entries(addon.files)) {
  if (!existsSync(join(root, from))) throw new Error(`${refresh.addon}: files["${to}"]: ${from} does not exist`);
  mkdirSync(dirname(join(dist, to)), { recursive: true });
  cpSync(join(root, from), join(dist, to));
}
write(built.grain.file, built.grain.bytes);
write('_headers', built.headers);
console.log(`site: ${built.pages.length} pages from ${sources.length} markdown files into ${dist} (template ${built.site.design.template})`);
