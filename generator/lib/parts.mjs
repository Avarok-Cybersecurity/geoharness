// The content blocks every template composes: hero text, the hero's lead object, install snippets
// per registry, the migration diff, stats, the benchmark chart, what the project replaces and why,
// feature tiles, README sections, documentation links and the other projects. Pure, semantic
// markup; each template lays it out and styles it (lib/templates/). No block has a style attribute:
// the CSP admits one stylesheet by hash and nothing inline.
import { clip, escapeHtml } from './markdown.mjs';
import { fillWith } from './config.mjs';
import { icon } from './icons.mjs';
import { dependencyCounts } from './dependencies.mjs';

const esc = escapeHtml;
const KEYWORDS = /\b(import|from|export|const|let|new|await|async|function|return|require|use|fn|def)\b/g;
// How a registry installs exactly the published version; any other registry shows the repository's refresh.toml
// installCommand. Docker has no version in site.json (a tag such as "latest" pins nothing), so it shows the name.
const INSTALL = {
  npm: ['npm', (n, v) => `npm install --save-exact ${n}@${v}`], 'crates.io': ['crates.io', (n, v) => `cargo add ${n}@=${v}`],
  pypi: ['PyPI', (n, v) => `pip install ${n}==${v}`], docker: ['Docker', (n) => `docker pull ${n}`],
};
const KINDS = { license: 'Licence', speed: 'Speed', 'pure-rust': 'Pure Rust', 'no-c-toolchain': 'No C toolchain', wasm: 'WebAssembly', no_std: 'no_std', maintenance: 'Maintenance', 'api-compat': 'Same API', 'supply-chain': 'Supply chain' };

/** The diff blocks (```diff) of a markdown text, as trimmed lines. */
export function diffBlockLines(markdown) {
  const blocks = [...markdown.matchAll(/^```diff\n([\s\S]*?)^```/gm)].map((m) => m[1]);
  return new Set(blocks.flatMap((b) => b.split('\n').map((l) => l.trim())));
}

/** Every removed or added hero line must be a line of one of README.md's diff blocks. */
export function checkMigration(lines, readme) {
  const known = diffBlockLines(readme);
  const missing = lines.filter((l) => (l.startsWith('- ') || l.startsWith('+ ')) && !known.has(l.trim()));
  if (missing.length > 0) {
    throw new Error(`refresh.toml hero.migration: not in a README.md diff block: ${missing.map((l) => JSON.stringify(l)).join(', ')}`);
  }
}

/** The install snippets: one per package in .avarok/site.json, or refresh.toml installCommand when it lists none. */
export function installSnippets(packages, configured) {
  if (packages.length === 0 && configured === undefined) throw new Error('refresh.toml installCommand: required, .avarok/site.json lists no packages');
  if (packages.length > 0 && configured !== undefined) throw new Error('refresh.toml installCommand: remove it; the install commands come from the packages in .avarok/site.json');
  if (packages.length === 0) return [{ label: 'Install', command: configured }];
  return packages.map((p) => { const [label, command] = INSTALL[p.registry]; return { label, command: command(p.name, p.version) }; });
}

function codeLine(line) {
  const kind = line.startsWith('- ') ? 'del' : line.startsWith('+ ') ? 'add' : line.startsWith('//') || line.startsWith('#') ? 'cm' : line === '' ? 'gap' : '';
  let html = esc(line).replace(/('|&quot;)(.*?)\1/g, (m) => `<span class="str">${m}</span>`);
  if (kind === '') html = html.replace(KEYWORDS, '<span class="kw">$1</span>');
  return kind === 'gap' ? '<span class="gap"></span>' : `<span class="${kind || 'ctx'}">${html}</span>`;
}
export const diff = (site) => `<pre class="diff" tabindex="0"><code>${site.hero.migration.map(codeLine).join('')}</code></pre>`;

function heroText(site, text, where) {
  const vars = { 'replaces.name': site.replaces[0]?.name, ...Object.fromEntries(site.stats.map((s, i) => [`stat${i + 1}`, s.value])) };
  return fillWith(esc(text), vars, where, (key, value) => (key === 'replaces.name' ? `<em>${esc(value)}</em>` : esc(value)));
}
export const headline = (site) => heroText(site, site.hero.headline, 'hero.headline');
export const lede = (site) => heroText(site, site.hero.lede, 'hero.lede');

export function chips(site) {
  const where = site.publishedOn === undefined ? '' : ` on ${esc(site.publishedOn)}`;
  return `<p class="chips"><span class="chip live">v${esc(site.pkg.version)}${where}</span><span class="chip">${esc(site.pkg.license)}</span></p>`;
}

export function actions(site) {
  const [primary, secondary] = site.hero.actions;
  const second = secondary === undefined ? '' : `<a class="btn ghost" href="${esc(secondary.href)}">${esc(secondary.label)}</a>`;
  return `<p class="actions"><a class="btn primary" href="${esc(primary.href)}">${esc(primary.label)}${icon('arrow', 18)}</a>${second}</p>`;
}

/** Install snippets, one tab per registry. Radios, so the tabs work without script; `uid` keeps two blocks on a page apart. */
export function install(site, uid) {
  const list = site.install, many = list.length > 1;
  const inputs = many ? list.map((k, i) => `<input class="sr tab-i i${i + 1}" type="radio" name="reg-${uid}" id="reg-${uid}-${i}"${i === 0 ? ' checked' : ''}>`).join('') : '';
  const labels = many ? `<div class="tab-l">${list.map((k, i) => `<label class="l${i + 1}" for="reg-${uid}-${i}">${esc(k.label)}</label>`).join('')}</div>` : '';
  const panels = list.map((k, i) => `<div class="cmd c${i + 1}"><code><span class="prompt" aria-hidden="true">$</span> ${esc(k.command)}</code>` +
    `<button class="copy" type="button" data-copy="${esc(k.command)}" aria-label="Copy the ${esc(k.label)} install command" aria-describedby="copy-${uid}">${icon('copy', 18)}</button></div>`).join('');
  return `<div class="install${many ? ' tabs' : ''}">${inputs}${labels}<div class="cmds">${panels}</div><span id="copy-${uid}" class="sr" role="status"></span></div>`;
}

/** Bar sizes as stylesheet rules (no style attributes), one per row: --w is the bar's share of the longest. */
export const chartCss = (chart) => chart.rows.map((r, i) => `.bars li:nth-child(${i + 1}){--w:${Math.max(1.2, r.width)}%}`).join('');
export const bars = (site) => `<ul class="bars">${site.chart.rows.map((r) =>
  `<li class="${r.ours ? 'ours' : 'theirs'}"><span class="name">${esc(r.label)}</span><span class="track"><span class="fill"></span></span><span class="val">${esc(r.value)}</span></li>`).join('')}</ul>`;
export const chartFoot = (site) => `<p class="chart-foot"><span>${esc(site.chart.unit)}</span> <a href="${esc(`${site.repoUrl}/blob/HEAD/${site.chart.file}`)}">${esc(site.chart.file)}</a></p>`;

/** The stats the stats row shows: a `number` hero already leads with the first, so the row drops it. */
export const rowStats = (site) => (site.design.hero === 'number' ? site.stats.slice(1) : site.stats);
/** `classOf(i)` is the class of the i-th item ('' for none): a template marks the one it enlarges. */
export const stats = (list, classOf) => `<ul class="stats n${list.length}" aria-label="Headline numbers">${list.map((s, i) =>
  `<li class="${classOf(i)}"><strong class="num">${esc(s.value)}</strong><span class="lab">${esc(s.label)}</span><span class="sub">${esc(s.sub)}</span></li>`).join('')}</ul>`;

const sourceText = (url) => { const u = new URL(url); return clip(`${u.host}${u.pathname}`.replace(/\/$/, ''), 48); };
/** What the project replaces: one entry per replaced package, each with its sourced reasons and both dependency counts. */
export function replaces(site) {
  return site.replaces.map((r, i) => ({
    dependencies: dependencyCounts(site.dependencies, i),
    name: r.name, version: r.reference_version, license: r.license,
    title: `<a href="${esc(r.url)}">${esc(r.name)}</a> ${esc(r.reference_version)}`,
    benchmark: r.benchmark === null ? '' : `<p class="bench-line">${esc(r.benchmark.headline)} <a class="src" href="${esc(r.benchmark.source)}">${esc(sourceText(r.benchmark.source))}</a></p>`,
    reasons: `<ol class="reasons">${r.reasons_obsoleted.map((x) =>
      `<li><span class="kind">${esc(KINDS[x.kind] ?? x.kind)}</span><span class="why">${esc(x.text)}</span><a class="src" href="${esc(x.source)}">${esc(sourceText(x.source))}</a></li>`).join('')}</ol>`,
  }));
}

export const features = (site) => (site.features === undefined ? '' : `<ul class="features">${site.features.map((f, i) =>
  `<li><span class="idx" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span><h3>${esc(f.title)}</h3><p>${esc(f.text)}</p></li>`).join('')}</ul>`);

/**
 * README.md's body as sections: the prose before the first `##`, then one per `##` section. Those
 * named in refresh.toml homeCards are returned apart, as `cards`; a name that is no README section
 * is an error.
 */
export function readmeSections(html, headings, cardNames) {
  const [intro, ...chunks] = html.split(/(?=<h2 id=")/);
  const byId = new Map(headings.filter((h) => h.depth === 2).map((h) => [h.id, h.text]));
  const sections = chunks.map((chunk) => { const id = /^<h2 id="([^"]*)"/.exec(chunk)[1]; return { id, text: byId.get(id), html: chunk.trim() }; });
  const missing = cardNames.filter((n) => !sections.some((s) => s.text === n));
  if (missing.length > 0) throw new Error(`refresh.toml homeCards: no README.md section named ${missing.map((m) => JSON.stringify(m)).join(', ')}`);
  return { intro: intro.trim(), sections: sections.filter((s) => !cardNames.includes(s.text)), cards: cardNames.map((n) => sections.find((s) => s.text === n)) };
}
/** The README sections as panels with class `cls`, the cards side by side after them. */
export function readme(site, cls) {
  const { intro, sections, cards } = site.readme;
  const panel = (s, extra) => `<section class="${cls} prose${extra}" aria-labelledby="${s.id}">\n${s.html}\n</section>`;
  const out = intro === '' ? [] : [`<section class="${cls} prose" aria-label="Overview">\n${intro}\n</section>`];
  out.push(...sections.map((s) => panel(s, '')));
  out.push(`<div class="cards">\n${cards.map((s) => panel(s, ' card')).join('\n')}\n</div>`);
  return out.join('\n');
}

export const docs = (site) => `<ul class="doclinks">${site.docsLinks.map(({ label, href }) => `<li><a href="${esc(href)}"><span>${esc(label)}</span>${icon('arrow', 16)}</a></li>`).join('')}</ul>`;
export const network = (site) => `<ul class="network">${site.network.map((n) => `<li><a href="${esc(n.site)}"><strong>${esc(n.name)}</strong><span>${esc(n.tagline)}</span></a></li>`).join('')}</ul>`;
export const updated = (site) => `<p class="updated">${esc(site.pkg.name)} ${esc(site.pkg.version)} · README updated <time datetime="${site.updated}">${site.updated}</time></p>`;

/** The hero's lead object, chosen by the design's `hero`. */
export function lead(site) {
  const { hero } = site.design, [first] = site.stats;
  if (hero === 'chart') return `<figure class="lead lead-chart" id="benchmarks"><figcaption>${esc(site.chart.title)}</figcaption>${bars(site)}${chartFoot(site)}</figure>`;
  if (hero === 'code') return `<div class="lead lead-code">${install(site, 'hero')}${diff(site)}</div>`;
  if (hero === 'number') return `<div class="lead lead-number"><strong class="num">${esc(first.value)}</strong><span class="lab">${esc(first.label)}</span><span class="sub">${esc(first.sub)}</span></div>`;
  return `<div class="lead lead-logo"><span class="biglogo"><img class="mark-light" src="/assets/mark.svg" alt="" width="150" height="150"><img class="mark-dark" src="/assets/mark-ondark.svg" alt="" width="150" height="150"></span>` +
    `<span class="lab">${esc(site.identity.category.title)}</span><span class="sub">${esc(site.pkg.description)}</span></div>`;
}
