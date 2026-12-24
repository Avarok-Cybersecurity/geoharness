// The parts of the header and footer every template shares: the brand, the primary links, the
// theme control and the phone menu, the footer's line and links. Pure. A template arranges them.
import { escapeHtml as esc } from './markdown.mjs';
import { icon } from './icons.mjs';

export const brand = (site) => `<a class="brand" href="/"><img class="mark-light" src="/assets/mark.svg" alt="" width="34" height="34">` +
  `<img class="mark-dark" src="/assets/mark-ondark.svg" alt="" width="34" height="34"><span>${esc(site.name)}</span></a>`;

const navList = (site) => `<ul>${site.nav.map(({ label, href }) => `<li><a href="${esc(href)}">${esc(label)}</a></li>`).join('')}</ul>`;

/** The three-way theme control: real buttons; the head script keeps aria-pressed and shows it only where it works. */
function themeControl() {
  const labels = { light: 'Light theme', system: 'Match system theme', dark: 'Dark theme' };
  const buttons = Object.entries(labels).map(([t, label]) =>
    `<button class="segbtn" type="button" data-set-theme="${t}" aria-pressed="false" aria-label="${label}">${icon(t, 18)}</button>`);
  return `<div class="seg" role="group" aria-label="Colour theme">${buttons.join('')}</div>`;
}

/** Wide screens: the links inline. */
export const nav = (site) => `<nav class="wide" aria-label="Primary">${navList(site)}</nav>`;
/** The theme control (wide screens) and, on phones, a menu holding the same links and control. */
export const tools = (site) => `<div class="tools"><div class="wide">${themeControl()}</div>` +
  `<details class="menu"><summary aria-label="Menu">${icon('menu', 20)}</summary><nav class="menu-nav" aria-label="Primary">${navList(site)}${themeControl()}</nav></details></div>`;

/** The registry page and, on crates.io, the docs.rs API docs; none for registry "other". */
export function registryAnchors(site) {
  const { registry, pkg } = site;
  if (registry === undefined) return [];
  const anchors = [[`${pkg.name} on ${registry.label}`, registry.url]];
  if (registry.apiDocs !== undefined) anchors.push(['API docs on docs.rs', registry.apiDocs]);
  return anchors;
}

export function footLine(site) {
  const { identity } = site.config, org = identity.organization;
  return `<p class="foot-line">${esc(site.name)} is a project of <a href="${esc(org.url)}">${esc(org.name)}</a>, written by <a href="${esc(identity.url)}" rel="author">${esc(identity.name)}</a>. Licensed ${esc(site.pkg.license)}.</p>`;
}

export function footLinks(site) {
  const org = site.config.identity.organization;
  const a = ([text, href, rel]) => `<a href="${esc(href)}"${rel === undefined ? '' : ` rel="${rel}"`}>${esc(text)}</a>`;
  const links = [
    ['GitHub', site.repoUrl],
    ...registryAnchors(site).map(([, href], i) => [i === 0 ? site.registry.label : 'docs.rs', href]),
    ['llms.txt', '/llms.txt'],
    ['X', site.authorX, 'me noopener'],
    [`About ${org.name}`, `${org.url}/about/`],
    ['Privacy', `${org.url}/privacy/`],
    ['Contact', `mailto:${site.contact}`],
  ];
  return `<p class="foot-links">${links.map(a).join('')}</p>`;
}
