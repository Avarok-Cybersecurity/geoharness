// The HTML document every page shares: head, then the template's frame around the page. Pure.
import { escapeHtml } from './markdown.mjs';
import { preloadLinks } from './fonts.mjs';
import { themeScript } from './themescript.mjs';
import { templateFor } from './templates/index.mjs';

/**
 * A complete page. `page` has route, title, description and `main`: either a whole <main> (the
 * home page) or a body laid out in the shell (`layout` "docs" or "plain", with `aside` / `after`
 * beside <main>). `jsonLd` is the page's own structured data (only the home page has one;
 * GeoHarness fills the rest).
 */
export function renderPage(site, page) {
  const { design } = site;
  const canonical = `${site.config.site.origin}${page.route}`;
  const ld = page.jsonLd === undefined ? '' : `\n<script type="application/ld+json">${page.jsonLd}</script>`;
  const robots = page.noindex === true ? '\n<meta name="robots" content="noindex">' : '';
  const inner = page.main ?? `<div class="shell ${page.layout}">\n${page.aside ?? ''}<main id="content">\n${page.body}\n</main>${page.after ?? ''}\n</div>`;
  const content = templateFor(design).frame(site, inner);
  return `<!doctype html>
<html lang="${escapeHtml(site.config.site.language)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${preloadLinks(site.faces, content)}
<title>${escapeHtml(page.title)}</title>
<meta name="description" content="${escapeHtml(page.description)}">
<link rel="canonical" href="${escapeHtml(canonical)}">${robots}
<meta name="theme-color" content="${escapeHtml(site.themeColor.light)}" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="${escapeHtml(site.themeColor.dark)}" media="(prefers-color-scheme: dark)">
<link rel="icon" href="/assets/mark.svg" type="image/svg+xml">
<meta property="og:image" content="${escapeHtml(site.config.site.origin)}/assets/og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${escapeHtml(site.ogAlt)}">
<meta name="twitter:card" content="summary_large_image">
<script>${themeScript(design.mode)}</script>
<style>${site.style}</style>${ld}
</head>
<body class="gh t-${design.template} m-${design.motion}">
<a class="skip" href="#content">Skip to content</a>
${content}
${page.script === undefined || page.script === '' ? '' : `<script type="module">${page.script}</script>\n`}</body>
</html>
`;
}
