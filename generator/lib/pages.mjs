// What each page says, assembled from the rendered sources. Pure.
import { clip, escapeHtml, renderMarkdown, splitReadme } from './markdown.mjs';
import { homeJsonLd, scriptJson } from './jsonld.mjs';
import { checkMigration, readmeSections } from './parts.mjs';
import { templateFor } from './templates/index.mjs';
import { docsLayout } from './docs.mjs';
import { readingMinutes, tocFrom } from './toc.mjs';
import { splitFrontMatter } from './frontmatter.mjs';

const DESCRIPTION_MAX = 160;

/** The home page, drawn by the design's template from the hero, stats, chart and README.md's sections. */
export function homePage(site, { markdown, updated, render }) {
  const readme = splitReadme(markdown);
  checkMigration(site.hero.migration, markdown);
  const { html, headings } = render(readme.body, 'README.md');
  const title = `${readme.name}: ${readme.tagline.split(':')[0].replace(/^A /, 'a ')}`;
  const description = clip(site.pkg.description, DESCRIPTION_MAX);
  const jsonLd = scriptJson(homeJsonLd({
    config: site.config, pkg: site.pkg, software: site.software, repoUrl: site.repoUrl,
    downloadUrl: site.registry?.url ?? site.repoUrl, description, dateModified: updated,
  }));
  const main = templateFor(site.design).home({ ...site, updated, readme: readmeSections(html, headings, site.homeCards) });
  return { route: '/', title, description, main, jsonLd, script: site.addon.script };
}

/**
 * A page per markdown file under docs/, titled by its first heading (front matter `title` and
 * `description` override the <title> and meta description); laid out by docsPages.
 */
export function docPage(site, { source, route, markdown, updated, render }) {
  const { data, body } = splitFrontMatter(markdown, source);
  const { html, title, lede, headings } = render(body, source);
  if (title === undefined || lede === undefined) throw new Error(`${source}: needs a # heading and a paragraph`);
  return {
    route, title: `${data.title ?? title} · ${site.name}`, heading: title, description: clip(data.description ?? lede, DESCRIPTION_MAX), lede,
    html, updated, minutes: readingMinutes(body), toc: tocFrom(headings), dir: source.slice(0, source.lastIndexOf('/')),
  };
}

/** The footer's documentation links: the index, then every document in file order. */
export const docsLinks = (docs) => [{ label: 'Overview', href: '/docs/' }, ...docs.map((d) => ({ label: d.heading, href: d.route }))];

/** /docs/: every document, in file order, with its opening sentence. */
export function docsIndex(site, docs, updated) {
  const items = docs
    .map((d) => `<li><a href="${d.route}">${escapeHtml(d.heading)}</a>: ${escapeHtml(clip(d.lede, 200))}</li>`)
    .join('\n');
  const html = `<h1>${escapeHtml(site.name)} documentation</h1>
<p class="lede">Every page here is generated from the markdown in the repository's docs/ directory, so it says what the source says.</p>
<ul class="steps">
${items}
</ul>`;
  return {
    route: '/docs/', title: `Documentation · ${site.name}`, heading: 'Overview', description: clip(site.docsDescription, DESCRIPTION_MAX),
    html, updated, minutes: undefined, toc: [], dir: undefined,
  };
}

/** Every docs page (the index first) in the docs layout: sidebar, article, "On this page". */
export function docsPages(site, index, docs) {
  return [index, ...docs].map((d) => ({ ...d, ...docsLayout(site, docs, d) }));
}

export function notFoundPage(site) {
  return {
    route: '/404.html',
    layout: 'plain',
    title: `Page not found · ${site.name}`,
    description: `This ${site.name} page does not exist. Go to the home page or the documentation.`,
    noindex: true,
    body: `<article class="panel art">
<h1>Page not found</h1>
<p>There is no page at this address. Try the <a href="/">home page</a> or the <a href="/docs/">documentation</a>, or see <a href="https://avarok.net/projects.json">every Avarok project</a>.</p>
</article>`,
  };
}

/** One renderer per site: resolves links against the page routes and knows the assets' sizes. */
export function makeRender({ resolve, imageSize }) {
  return (markdown, from) => renderMarkdown(markdown, { from, resolve, imageSize });
}
