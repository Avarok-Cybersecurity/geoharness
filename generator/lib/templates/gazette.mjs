// gazette: a broadsheet. Dateline, masthead, a lead story beside its figure, a drop cap, ruled
// columns, numbered reasons with their sources. No glass and no shadows; the seed picks which of
// the two columns of the case is the wide one.
import * as h from '../parts.mjs';
import * as chrome from '../chrome.mjs';
import { escapeHtml as esc } from '../markdown.mjs';
import { field } from '../field.mjs';
import { rng } from '../colour.mjs';
import { baseTokens, fieldBackdrops, fieldStrength } from '../tokens.mjs';

export const id = 'gazette';
const WANTED = 0.5;
const PAPER = { light: ['multiply', 0.55], dark: ['screen', 0.2] };

export function tune(design, theme) {
  const plain = baseTokens(design, theme, { surfaces: [] });
  const strength = fieldStrength(plain, design, WANTED, () => []);
  const surfaces = [...fieldBackdrops(plain, design, strength), plain.surface];
  const t = baseTokens(design, theme, { surfaces });
  const [blend, opacity] = PAPER[theme];
  return { surfaces, tokens: { ...t, field: field(design.texture.field, design.seed, t, strength), rule: t.ink, 'paper-blend': blend, 'paper-o': opacity } };
}

export function css() {
  return `
:root{--rw:max(1px,var(--bw))}
.gh .paper{background:var(--grain) 0 0/var(--grain-s) var(--grain-s);opacity:calc(var(--grain-o) * var(--paper-o));mix-blend-mode:var(--paper-blend)}
.gh .sheet{max-width:1200px;margin:0 auto;padding:0 32px}
.gh .panel{background:var(--surface);border:var(--rw) solid var(--rule);border-radius:var(--r1)}
.gh .dateline{display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;padding:8px 0;font:500 12px var(--fm);letter-spacing:.12em;text-transform:uppercase;color:var(--muted);border-bottom:var(--rw) solid var(--rule)}
.gh .masthead{text-align:center;padding:26px 0 18px;border-bottom:calc(var(--rw) * 3) double var(--rule)}
.gh .brand{gap:18px;font:600 clamp(54px,8vw,104px)/1 var(--fd);letter-spacing:-.04em}
.gh .brand img{width:.62em;height:.62em}
.gh .motto{font:italic 400 17px var(--fd);color:var(--muted);margin-top:6px}
.gh nav.wide{border-bottom:var(--rw) solid var(--rule)}
.gh nav.wide ul{display:flex;justify-content:center;gap:8px;flex-wrap:wrap}
.gh nav.wide a{display:inline-flex;align-items:center;min-height:44px;padding:0 16px;font:600 12px var(--fm);letter-spacing:.16em;text-transform:uppercase;text-decoration:none}
.gh nav.wide a:hover{color:var(--accent-ink)}
.gh .lead-story{display:grid;grid-template-columns:minmax(0,8fr) minmax(0,5fr);padding:calc(var(--s) * 2.6) 0;border-bottom:var(--rw) solid var(--rule)}
.gh .story{padding-right:44px;border-right:var(--rw) solid var(--line2)}
.gh .slug,.gh .kick{font:600 12px var(--fm);letter-spacing:.16em;text-transform:uppercase;color:var(--accent-ink)}
.gh .slug{margin-bottom:18px}
.gh .kick{margin-bottom:10px}
.gh h1{font-size:clamp(38px,5.4vw,80px);line-height:.98;letter-spacing:-.035em;font-weight:500}
.gh h1 em{font-style:italic;color:var(--accent-ink)}
.gh .lede{margin-top:26px;font:400 21px/1.5 var(--fd);max-width:60ch}
.gh .lede em{font-style:italic}
.gh .lede::first-letter{font:600 3.3em/.8 var(--fd);float:left;padding:.08em .1em 0 0;color:var(--accent-ink)}
.gh .actions{display:flex;flex-wrap:wrap;gap:10px 26px;margin-top:30px;clear:both}
.gh .btn{display:inline-flex;align-items:center;gap:8px;min-height:48px;font:600 13px var(--fm);letter-spacing:.1em;text-transform:uppercase;text-decoration:none}
.gh .btn.primary{padding:0 22px;background:var(--ink);color:var(--bg);border-radius:var(--r1)}
.gh .btn.ghost{border-bottom:2px solid var(--accent)}
.gh .figure{padding-left:44px;display:flex;flex-direction:column;justify-content:center}
.gh .fig-no{font:600 12px var(--fm);letter-spacing:.16em;text-transform:uppercase;margin-bottom:12px;padding-bottom:8px;border-bottom:var(--rw) solid var(--rule)}
.gh .lead figcaption{font:italic 400 17px/1.4 var(--fd);margin-bottom:18px}
.gh .bars{display:grid;gap:12px}
.gh .bars li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 12px;align-items:baseline}
.gh .bars .name{font-size:14px}
.gh .bars .ours .name{font-weight:700}
.gh .bars .val{font:600 14px var(--fm)}
.gh .bars .track{grid-column:1/3;height:9px;border-bottom:1px solid var(--line2)}
.gh .bars .fill{background:var(--other);height:8px}
.gh .bars .ours .fill{background:var(--accent)}
.gh .chart-foot{margin-top:14px;font:italic 13px var(--fd);color:var(--muted);display:flex;flex-wrap:wrap;gap:4px 14px;justify-content:space-between}
.gh .lead-number .num{display:block;font:500 clamp(84px,10vw,150px)/.84 var(--fd);letter-spacing:-.05em;color:var(--accent-ink)}
.gh .lead .lab{display:block;font:italic 400 22px/1.25 var(--fd);margin-top:14px}
.gh .lead .sub{display:block;font:13px var(--fm);color:var(--muted);margin-top:10px}
.gh .biglogo img{width:140px;height:140px}
.gh .lead-code{display:grid;gap:12px}
.gh .cmds,.gh .diff{background:var(--surface);border:var(--rw) solid var(--rule);border-radius:var(--r1)}
.gh .cmd{padding:5px 6px 5px 15px}
.gh .diff{padding:14px 15px;font-size:13px;line-height:1.7}
.gh .stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));border-bottom:var(--rw) solid var(--rule)}
.gh .stats.n2{grid-template-columns:repeat(2,minmax(0,1fr))}
.gh .stats li{padding:calc(var(--s) * 1.8) 30px;border-left:var(--rw) solid var(--line2);display:grid;gap:6px}
.gh .stats li:first-child{border-left:0;padding-left:0}
.gh .stats .num{font:500 60px/1 var(--fd);letter-spacing:-.04em}
.gh .stats li:first-child .num{color:var(--accent-ink)}
.gh .stats .lab{font:italic 400 18px/1.3 var(--fd)}
.gh .stats .sub{font:12.5px var(--fm);color:var(--muted)}
.gh .cols{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:0 44px;padding:calc(var(--s) * 2.6) 0;border-bottom:var(--rw) solid var(--rule)}
.gh .cols>*{grid-column:span 12}
.gh .cols>.w7{grid-column:span 7}.gh .cols>.w5{grid-column:span 5}.gh .cols>.w8{grid-column:span 8}.gh .cols>.w4{grid-column:span 4}
.gh .cols h2{font:500 clamp(28px,3vw,40px)/1.08 var(--fd);letter-spacing:-.025em;margin-bottom:18px}
.gh .cols h2 a{text-decoration:none}
.gh .caption,.gh .bench-line{font:italic 400 17px/1.5 var(--fd);color:var(--muted);margin-bottom:22px;max-width:64ch}
.gh .reasons{counter-reset:r;display:grid}
.gh .reasons li{counter-increment:r;display:grid;grid-template-columns:46px minmax(0,1fr);gap:2px 0;padding:16px 0;border-top:1px solid var(--line2)}
.gh .reasons li::before{content:counter(r);grid-row:1/4;font:500 38px/1 var(--fd);color:var(--accent-ink)}
.gh .kind{font:600 12px var(--fm);letter-spacing:.14em;text-transform:uppercase}
.gh .why{font:17px/1.5 var(--fd)}
.gh .src{font:12.5px var(--fm);color:var(--muted)}
.gh .install{margin-bottom:12px}
.gh .cap-after{margin:14px 0 0;font-size:14px}
.gh .bigchart .bars{gap:18px}
.gh .bigchart .bars .name{font:500 19px var(--fd)}
.gh .bigchart .bars .val{font-size:18px}
.gh .bigchart .bars .track{height:19px}
.gh .bigchart .bars .fill{height:18px}
.gh .features{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0 44px}
.gh .features li{padding:18px 0 22px;border-top:var(--rw) solid var(--rule)}
.gh .features .idx{font:600 12px var(--fm);color:var(--accent-ink);letter-spacing:.1em}
.gh .features h3{font:600 23px/1.15 var(--fd);letter-spacing:-.015em;margin:6px 0 8px}
.gh .features p{font-size:15.5px;line-height:1.55;color:var(--muted)}
.gh .article{padding:calc(var(--s) * 2.2) 0;border-bottom:var(--rw) solid var(--rule);font-size:17px}
.gh .article.prose h2{font:500 clamp(28px,3vw,40px)/1.08 var(--fd)}
.gh .cards .card h2{font:600 13px/1.4 var(--fm)}
.gh .cards{gap:0 44px}
.gh .cards .card{border-bottom:0}
.gh .updated{padding:14px 0;font-family:var(--fm);font-size:12.5px}
.gh .doclinks a{display:flex;justify-content:space-between;align-items:center;min-height:48px;border-top:1px solid var(--line2);text-decoration:none;font:500 19px var(--fd)}
.gh .network{columns:3;column-gap:44px;column-rule:1px solid var(--line2)}
.gh .network li{break-inside:avoid;padding:0 0 14px}
.gh .network a{display:grid;gap:1px;text-decoration:none}
.gh .network strong{font:600 19px var(--fd)}
.gh .network span{font-size:13.5px;line-height:1.4;color:var(--muted)}
.gh footer.bottom{padding:22px 0 44px;display:flex;flex-wrap:wrap;gap:8px 24px;justify-content:space-between;font-size:13.5px;color:var(--muted)}
@media (max-width:900px){
.gh .sheet{padding:0 18px}
.gh .lead-story{grid-template-columns:1fr}
.gh .story{padding-right:0;border-right:0}
.gh .figure{padding:28px 0 0;margin-top:28px;border-top:var(--rw) solid var(--line2)}
.gh .lede{font-size:18px}
.gh .stats,.gh .stats.n2{grid-template-columns:1fr}
.gh .stats li{border-left:0;padding:18px 0;border-top:1px solid var(--line2)}
.gh .stats li:first-child{border-top:0}
.gh .cols{display:block}
.gh .cols>*+*{margin-top:34px}
.gh .features{grid-template-columns:1fr}
.gh .network{columns:1}
}`;
}

export function frame(site, inner) {
  const where = site.publishedOn === undefined ? '' : ` · ${esc(site.publishedOn)}`;
  return `<div class="field" aria-hidden="true"></div><div class="paper" aria-hidden="true"></div>
<div class="sheet">
<div class="dateline"><span>Version ${esc(site.pkg.version)}${where}</span><span>${esc(site.pkg.license)}</span>${chrome.tools(site)}</div>
<header class="masthead">${chrome.brand(site)}<p class="motto">${esc(site.identity.category.title)}</p></header>
${chrome.nav(site)}
${inner}
<section class="cols"><div class="w4"><p class="kick">Further reading</p><h2>Documentation</h2>${h.docs(site)}</div>
<div class="w8"><p class="kick">From the same desk</p><h2>More software from ${esc(site.config.identity.organization.name)}</h2>${h.network(site)}</div></section>
<footer class="bottom">${chrome.footLine(site)}${chrome.footLinks(site)}</footer>
</div>`;
}

export function home(site) {
  const wide = rng(site.design.seed + 11)() > 0.5, { hero } = site.design, replaced = h.replaces(site);
  const slug = replaced.length === 0 ? esc(site.identity.category.title) : `Replaces ${replaced.map((r) => `${esc(r.name)} ${esc(r.version)}`).join(', ')}`;
  const switching = `<div class="${wide ? 'w5' : 'w7'}" id="install"><p class="kick">How to switch</p><h2>Install and migrate</h2>${hero === 'code' ? '' : h.install(site, 'col')}${h.diff(site)}</div>`;
  const cases = replaced.map((r) => `<div class="${wide ? 'w7' : 'w5'}"><p class="kick">The case</p><h2>Why it replaces ${r.title}, ${esc(r.license)}</h2>${r.benchmark}${r.dependencies}${r.reasons}</div>`);
  const first = cases.length === 0 ? switching.replace(/class="w[57]"/, 'class="w12"') : `${cases[0]}${switching}`;
  const chart = hero === 'chart' ? '' : `<section class="cols" id="benchmarks"><figure class="bigchart"><p class="kick">Fig. 2 · Benchmarks</p><h2>${esc(site.chart.title)}</h2><p class="caption">${esc(site.chart.caption)}</p>${h.bars(site)}${h.chartFoot(site)}</figure></section>`;
  return `<main id="content">
<section class="lead-story"><div class="story"><p class="slug">${slug}</p><h1>${h.headline(site)}</h1><p class="lede">${h.lede(site)}</p>${h.actions(site)}</div>
<div class="figure"><p class="fig-no">Fig. 1</p>${h.lead(site)}${hero === 'chart' ? `<p class="caption cap-after">${esc(site.chart.caption)}</p>` : ''}</div></section>
${h.stats(h.rowStats(site), () => '')}
${site.addon.home.afterStats}
<section class="cols">${first}</section>
${cases.slice(1).map((c) => `<section class="cols">${c.replace(/class="w[57]"/, 'class="w12"')}</section>`).join('\n')}
${chart}
${site.features === undefined ? '' : `<section class="cols"><div><p class="kick">In detail</p><h2>What is inside</h2>${h.features(site)}</div></section>`}
${h.readme(site, 'article')}
${h.updated(site)}${site.addon.home.endOfMain}
</main>`;
}
