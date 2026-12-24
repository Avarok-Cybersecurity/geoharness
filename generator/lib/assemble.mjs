// The whole site from the contents of its inputs: every page's HTML, the _headers file and the
// grain tile. Pure: build.mjs reads the repository (files, git dates, add-on) and writes what
// this returns, so a test builds a site without touching a disk.
import { createHash } from 'node:crypto';
import { validateRefresh } from './config.mjs';
import { validateSiteJson } from './sitejson.mjs';
import { makeResolver, routeForSource } from './links.mjs';
import { makeSite } from './site.mjs';
import { docPage, docsIndex, docsLinks, docsPages, homePage, makeRender, notFoundPage } from './pages.mjs';
import { renderPage } from './page.mjs';
import { headersFile } from './headers.mjs';
import { FONT_DIR } from './fonts.mjs';
import { grainPng } from './grain.mjs';
import { grainFile } from './theme.mjs';
import { themeScript } from './themescript.mjs';

export const ASSETS = 'assets';
const DOCS_INDEX = '/docs/';
const sha256 = (text) => createHash('sha256').update(text).digest('base64');

/**
 * What git must date: one entry per route, with the globs geoharness.toml [content.sources] lists
 * for it. A markdown source its route does not list is an error, so the sitemap dates every page.
 */
export function datedRoutes(config, sources) {
  const globsFor = (route, source) => {
    const globs = config.content.sources?.[route];
    if (globs === undefined || (source !== undefined && !globs.includes(source))) {
      throw new Error(`geoharness.toml [content] sources: "${route}" must list ${source ?? 'its sources'}, so the sitemap dates it`);
    }
    return globs;
  };
  return [...sources.map((source) => ({ route: routeForSource(source), globs: globsFor(routeForSource(source), source) })), { route: DOCS_INDEX, globs: globsFor(DOCS_INDEX) }];
}

/**
 * `sources` are the markdown files, README.md first, as { source, markdown }; `dates` maps each
 * route of datedRoutes to its newest commit date; `svgSizes` maps a served SVG path to its size.
 */
export function assemble({ config, refresh, siteJson, pkg, data, addon, sources, dates, svgSizes }) {
  validateRefresh(refresh);
  validateSiteJson(siteJson);
  const routes = new Map(sources.map((s) => [s.source, routeForSource(s.source)]));
  const base = makeSite({ config, refresh, siteJson, pkg, data, addon });
  const render = makeRender({ resolve: makeResolver({ routes, repoUrl: base.repoUrl, assetDir: ASSETS }), imageSize: (src) => svgSizes.get(src) });
  const dated = (route) => {
    const date = dates.get(route);
    if (date === undefined) throw new Error(`no commit date for ${route}`);
    return date;
  };
  const page = ({ source, markdown }) => ({ source, route: routes.get(source), markdown, updated: dated(routes.get(source)), render });
  const [readme, ...docSources] = sources;
  const docs = docSources.map((s) => docPage(base, page(s)));
  const site = { ...base, docsLinks: docsLinks(docs) };
  const index = docsIndex(site, docs, dated(DOCS_INDEX));
  const pages = [homePage(site, page(readme)), ...docsPages(site, index, docs), notFoundPage(site)];
  const scripts = [themeScript(site.design.mode), ...(addon.script === '' ? [] : [addon.script])];
  return {
    site,
    pages: pages.map((p) => ({ route: p.route, html: renderPage(site, p) })),
    headers: headersFile({ styleHash: sha256(site.style), scriptHashes: scripts.map(sha256), csp: addon.csp, cached: [`/${ASSETS}/*`, `/${FONT_DIR}/*`, `/${grainFile(site.design)}`] }),
    grain: { file: grainFile(site.design), bytes: grainPng(site.design.seed, 128) },
  };
}
