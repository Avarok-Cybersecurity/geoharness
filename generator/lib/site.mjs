// Everything a page needs to know about the site, derived from geoharness.toml, refresh.toml,
// .avarok/site.json, the manifest and the benchmark data. Pure: build.mjs reads the files and
// hands their contents here.
import { fillTemplate } from './config.mjs';
import { checkHomepage, publishedPackage, registryLinks } from './manifest.mjs';
import { repoWebUrl } from './links.mjs';
import { themeCss } from './theme.mjs';
import { facesFor } from './fonts.mjs';
import { deriveChart, deriveStat } from './bench.mjs';
import { chartCss, installSnippets } from './parts.mjs';

/** The author's X profile, from geoharness.toml [identity] sameAs (the one list of the author's links). */
export function authorX(identity) {
  const x = (identity.sameAs ?? []).find((u) => /^https:\/\/x\.com\/[A-Za-z0-9_]+$/.test(u));
  if (x === undefined) throw new Error('geoharness.toml [identity] sameAs: must list the author\'s X profile (https://x.com/<handle>)');
  return x;
}

/**
 * `config` is geoharness.toml, `refresh` the validated refresh.toml, `siteJson` the validated
 * .avarok/site.json, `pkg` the manifest facts (readManifest) and `data` the text of every
 * benchmark file refresh.toml names, by path. `addon` is the add-on's checked result
 * (lib/addon.mjs), NO_ADDON when refresh.toml names none.
 */
export function makeSite({ config, refresh, siteJson, pkg, data, addon }) {
  checkHomepage(pkg, config.site.origin);
  const design = siteJson.site_design, [first] = siteJson.replaces;
  const repoUrl = repoWebUrl(pkg.repository);
  const registry = registryLinks(pkg), published = publishedPackage(pkg, siteJson.packages);
  const urls = { repo: repoUrl, registry: registry?.url, apiDocs: registry?.apiDocs };
  const links = (list, where) => list.map(({ label, href }, i) => ({ label, href: fillTemplate(href, urls, `${where}[${i}].href`) }));
  const text = { name: config.site.name, 'replaces.name': first?.name, 'replaces.version': first?.reference_version, 'replaces.license': first?.license };
  const faces = facesFor(design.type);
  const chart = deriveChart(refresh.bench, data, 'refresh.toml bench');
  const theme = themeCss({ host: new URL(config.site.origin).host, design, faces });
  return {
    config, repoUrl, registry,
    // The version a visitor can install: the registry's, and the manifest's only before a first release.
    pkg: published === undefined ? pkg : { ...pkg, version: published.version },
    publishedOn: published === undefined ? undefined : registry?.label,
    design, faces, addon, chart,
    name: config.site.name,
    identity: siteJson.identity,
    replaces: siteJson.replaces,
    dependencies: siteJson.dependencies,
    network: siteJson.network,
    install: installSnippets(siteJson.packages, refresh.installCommand),
    contact: refresh.contact,
    docsDirs: refresh.docsDirs,
    software: refresh.software,
    authorX: authorX(config.identity),
    nav: links(refresh.nav, 'nav'),
    docsDescription: fillTemplate(refresh.docsDescription, text, 'docsDescription'),
    hero: { ...refresh.hero, actions: links(refresh.hero.actions, 'hero.actions') },
    stats: refresh.stats.map((s, i) => deriveStat(s, data, `refresh.toml stats[${i}]`)),
    features: refresh.features,
    homeCards: refresh.homeCards,
    themeColor: theme.themeColor,
    style: `${theme.css}\n${chartCss(chart)}${addon.css === '' ? '' : `\n${addon.css}`}`,
    ogAlt: `${config.site.name}: ${pkg.description}`,
  };
}
