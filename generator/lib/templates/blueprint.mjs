// blueprint: a technical drawing. Grid paper, a double-framed sheet, a title block, corner ticks,
// detail callouts, hatched bars, a terminal for the install and numbered sections. The sheet is
// drawn in the accent's hue: a deep ground with pale lines in the dark theme, drafting paper in
// the light one. The seed numbers the drawing.
import * as h from '../parts.mjs';
import * as chrome from '../chrome.mjs';
import { escapeHtml as esc } from '../markdown.mjs';
import { field } from '../field.mjs';
import { mix, rgba, rng } from '../colour.mjs';
import { baseTokens, fieldBackdrops, fieldStrength } from '../tokens.mjs';

export const id = 'blueprint';
const WANTED = { light: 0.5, dark: 0.42 };

export function tune(design, theme) {
  const dark = theme === 'dark', { accent, brand } = design.palette;
  const neutral = baseTokens(design, theme, { surfaces: [] });
  const ground = dark ? [mix('#03060c', accent.light, 0.3), '#f2f6ff'] : [neutral.bg, mix(accent.light, '#05070c', 0.72)];
  const plain = baseTokens(design, theme, { surfaces: [], ground });
  // The field is drawn in line colours, not the palette's: white on the dark sheet, the light hues on paper.
  const lines = { ...plain, brand: dark ? '#ffffff' : accent.light, accent: dark ? '#ffffff' : brand.light };
  const strength = fieldStrength(lines, design, WANTED[theme], () => []);
  const surfaces = fieldBackdrops(lines, design, strength);
  const t = baseTokens(design, theme, { surfaces, ground });
  return {
    surfaces,
    tokens: {
      ...t, field: field(design.texture.field, design.seed, { ...t, brand: lines.brand, accent: lines.accent }, strength),
      rule: rgba(t.ink, dark ? 0.7 : 0.75), line: rgba(t.ink, 0.22), hatch: rgba(t.ink, dark ? 0.5 : 0.45),
    },
  };
}

const tick = ['top left', 'top right', 'bottom left', 'bottom right'].flatMap((pos) => [`linear-gradient(var(--rule),var(--rule)) ${pos}/14px 2px no-repeat`, `linear-gradient(var(--rule),var(--rule)) ${pos}/2px 14px no-repeat`]).join(',');

export function css() {
  return `
:root{--rw:max(1px,var(--bw))}
body.gh{font-size:15px}
.gh .paper{background:var(--grain) 0 0/var(--grain-s) var(--grain-s);opacity:calc(var(--grain-o) * .6);mix-blend-mode:overlay}
.gh .sheet{max-width:1320px;margin:0 auto;padding:22px}
.gh .frame{border:var(--rw) solid var(--rule);outline:var(--rw) solid var(--rule);outline-offset:5px;border-radius:var(--r1)}
.gh .panel{background:var(--code);border:var(--rw) solid var(--rule);border-radius:var(--r1)}
.gh .strip{display:flex;align-items:stretch;border-bottom:var(--rw) solid var(--rule)}
.gh .brand{padding:10px 20px;font:700 19px var(--fd);border-right:var(--rw) solid var(--rule)}
.gh nav.wide{flex:1}
.gh nav.wide ul{display:flex;height:100%}
.gh nav.wide a{display:flex;align-items:center;height:100%;min-height:48px;padding:0 20px;font:500 12px var(--fm);letter-spacing:.12em;text-transform:uppercase;text-decoration:none;border-right:1px solid var(--line)}
.gh nav.wide a:hover{background:var(--ink);color:var(--bg)}
.gh .tools{margin-left:auto;padding:0 10px;border-left:var(--rw) solid var(--rule)}
.gh .tag{font:500 11.5px var(--fm);letter-spacing:.14em;text-transform:uppercase;color:var(--muted);display:flex;gap:12px;align-items:center}
.gh .tag b{color:var(--bg);background:var(--ink);padding:2px 7px;font-weight:600}
.gh .tag::after{content:"";flex:1;border-top:1px dashed var(--line2)}
.gh .hero{display:grid;grid-template-columns:minmax(0,7fr) minmax(0,5fr);gap:48px;padding:calc(var(--s) * 3) 36px calc(var(--s) * 3.4)}
.gh h1{font-size:clamp(30px,3.7vw,54px);line-height:1.08;letter-spacing:-.03em;font-weight:600;margin-top:34px}
.gh h1 em{font-style:normal;color:var(--onAccent);background:var(--accent);padding:0 .18em;box-decoration-break:clone;-webkit-box-decoration-break:clone}
.gh .lede{margin-top:24px;font-size:16.5px;color:var(--muted);max-width:60ch}
.gh .lede em{font-style:normal;color:var(--ink);font-weight:600}
.gh .actions{display:flex;flex-wrap:wrap;gap:12px;margin-top:30px}
.gh .btn{display:inline-flex;align-items:center;gap:10px;min-height:48px;padding:0 20px;font:600 13px var(--fm);letter-spacing:.06em;text-transform:uppercase;text-decoration:none;border:var(--rw) solid var(--rule);border-radius:var(--r1)}
.gh .btn.primary{background:var(--accent);color:var(--onAccent);border-color:var(--accent)}
.gh .btn.ghost:hover{background:var(--ink);color:var(--bg)}
.gh .detail{position:relative;padding:18px;background:${tick};align-self:center}
.gh .dim{position:absolute;left:18px;right:18px;top:-12px;display:flex;align-items:center;gap:10px;font:500 11px var(--fm);letter-spacing:.12em;color:var(--muted);text-transform:uppercase}
.gh .dim::before,.gh .dim::after{content:"";flex:1;border-top:1px solid var(--rule)}
.gh .lead{background:var(--code);border:var(--rw) solid var(--rule);border-radius:var(--r1)}
.gh .lead figcaption,.gh .lead-code::before{display:block;padding:10px 14px;border-bottom:var(--rw) solid var(--rule);font:500 11.5px/1.5 var(--fm);letter-spacing:.1em;text-transform:uppercase;color:var(--muted)}
.gh .lead-code::before{content:"~/project"}
.gh .lead .bars,.gh .lead .chart-foot{margin:16px 14px}
.gh .box .install,.gh .lead-code .install{border-bottom:1px solid var(--line)}
.gh .cmd{padding:5px 6px 5px 14px}
.gh .diff{padding:14px;font-size:13px;line-height:1.75}
.gh .lead-number,.gh .lead-logo{display:grid;gap:8px;padding:28px 22px}
.gh .lead-number .num{font:700 clamp(64px,7.4vw,108px)/.9 var(--fd);letter-spacing:-.06em;color:var(--accent-ink)}
.gh .lead .lab{font:600 16px/1.35 var(--fd)}
.gh .lead .sub{font:12.5px var(--fm);color:var(--muted)}
.gh .biglogo img{width:130px;height:130px}
.gh .titleblock{display:grid;grid-template-columns:2fr 2fr 2fr 1fr 1.4fr;border-top:var(--rw) solid var(--rule);border-bottom:var(--rw) solid var(--rule)}
.gh .titleblock div{padding:10px 16px 12px;border-left:1px solid var(--rule);display:grid;gap:2px}
.gh .titleblock div:first-child{border-left:0}
.gh .titleblock dt{font:500 10.5px var(--fm);letter-spacing:.16em;text-transform:uppercase;color:var(--muted)}
.gh .titleblock dd{font:600 15px var(--fd);overflow-wrap:anywhere}
.gh .sec{padding:calc(var(--s) * 2.4) 36px;border-bottom:var(--rw) solid var(--rule)}
.gh .sec:last-child{border-bottom:0}
.gh .sec>h2,.gh .two h2{font:600 clamp(22px,2.3vw,30px)/1.15 var(--fd);letter-spacing:-.02em;margin:18px 0 12px}
.gh .sec h2 a{text-decoration:none}
.gh .caption,.gh .bench-line{color:var(--muted);max-width:70ch;margin-bottom:22px}
.gh .two{display:grid;grid-template-columns:minmax(0,7fr) minmax(0,5fr);gap:48px}
.gh .stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:22px;margin-top:20px}
.gh .stats.n2{grid-template-columns:repeat(2,minmax(0,1fr))}
.gh .stats li{padding:22px;display:grid;gap:6px;background:${tick}}
.gh .stats .num{font:700 clamp(40px,4.6vw,64px)/1 var(--fd);letter-spacing:-.05em}
.gh .stats li:first-child .num{color:var(--accent-ink)}
.gh .stats .lab{font-weight:600;line-height:1.4}
.gh .stats .sub{font:12px var(--fm);color:var(--muted)}
.gh .bars{display:grid;gap:14px}
.gh .bars li{display:grid;grid-template-columns:minmax(120px,26%) minmax(0,1fr) 64px;gap:12px;align-items:center}
.gh .bars .name{font:500 12.5px/1.3 var(--fm)}
.gh .bars .ours .name{font-weight:700}
.gh .bars .track{height:26px;border-left:var(--rw) solid var(--rule);background:linear-gradient(90deg,var(--line) 1px,transparent 1px) 0 0/10% 100%}
.gh .bars .fill{background:repeating-linear-gradient(-45deg,var(--hatch) 0 2px,transparent 2px 7px);border:1px solid var(--rule);border-left:0}
.gh .bars .ours .fill{background:var(--accent);border-color:var(--accent)}
.gh .bars .val{font:700 14px var(--fm);text-align:right}
.gh .bars .ours .val{color:var(--accent-ink)}
.gh .lead .bars li{grid-template-columns:minmax(0,1fr) 52px;gap:4px 10px}
.gh .lead .bars .name{grid-column:1/3}
.gh .lead .bars .track{height:16px}
.gh .chart-foot{margin-top:16px;font:12px var(--fm);color:var(--faint);display:flex;flex-wrap:wrap;gap:4px 14px;justify-content:space-between}
.gh .box{background:var(--code);border:var(--rw) solid var(--rule);border-radius:var(--r1)}
.gh .reasons{counter-reset:r;display:grid;border:var(--rw) solid var(--rule);border-radius:var(--r1)}
.gh .reasons li{counter-increment:r;display:grid;grid-template-columns:56px minmax(0,1fr);gap:4px 12px;align-items:baseline;padding:14px 16px;border-top:1px solid var(--line)}
.gh .reasons li:first-child{border-top:0}
.gh .reasons li>*{grid-column:2}
.gh .reasons li::before{content:"R-0" counter(r);grid-row:1/4;font:600 12px var(--fm);color:var(--muted)}
.gh .kind{font:600 12px var(--fm);letter-spacing:.12em;text-transform:uppercase;color:var(--accent-ink)}
.gh .why{line-height:1.5}
.gh .src{font:12px var(--fm);color:var(--muted)}
.gh .features{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));border:var(--rw) solid var(--rule);border-radius:var(--r1);margin-top:20px}
.gh .features li{padding:20px;border-left:1px solid var(--line);border-top:1px solid var(--line)}
.gh .features li:nth-child(3n+1){border-left:0}
.gh .features li:nth-child(-n+3){border-top:0}
.gh .features .idx{font:600 12px var(--fm);color:var(--accent-ink)}
.gh .features .idx::before{content:"F-"}
.gh .features h3{font-size:17px;line-height:1.25;margin:8px 0 6px;font-weight:600}
.gh .features p{font-size:14px;color:var(--muted);line-height:1.5}
.gh .sec.prose h2{font-size:clamp(22px,2.3vw,30px)}
.gh .cards .card h2{font:600 13px/1.4 var(--fm)}
.gh .cards{gap:0;border-bottom:var(--rw) solid var(--rule)}
.gh .cards .sec{border-bottom:0}
.gh .cards .sec+.sec{border-left:var(--rw) solid var(--rule)}
.gh .updated{padding:14px 36px;font-family:var(--fm);font-size:12px}
.gh .doclinks{border:var(--rw) solid var(--rule);border-radius:var(--r1)}
.gh .doclinks a{display:flex;justify-content:space-between;align-items:center;min-height:48px;padding:0 14px;text-decoration:none;font-weight:600;border-top:1px solid var(--line)}
.gh .doclinks li:first-child a{border-top:0}
.gh .doclinks a:hover{background:var(--ink);color:var(--bg)}
.gh .network a{display:flex;align-items:baseline;gap:10px;min-height:40px;padding:8px 0;text-decoration:none;border-bottom:1px dashed var(--line2)}
.gh .network strong{font:700 14.5px var(--fd);white-space:nowrap}
.gh .network span{font-size:13px;color:var(--muted);margin-left:auto;text-align:right}
.gh .index{margin-top:22px}
.gh footer.bottom{padding:18px 6px 20px;display:flex;flex-wrap:wrap;gap:8px 24px;justify-content:space-between;font-size:13px;color:var(--muted)}
.gh .shell.docs,.gh .shell.plain{padding:28px 22px}
@keyframes gh-blink{50%{opacity:0}}
.gh.m-subtle .lead-code .cmd code::after,.gh.m-lively .lead-code .cmd code::after{content:"";display:inline-block;width:.55em;height:1.05em;margin-left:.3em;vertical-align:-.15em;background:var(--accent);animation:gh-blink 1.1s steps(1) infinite}
@media (max-width:900px){
.gh .sheet{padding:12px}
.gh .frame{outline:0}
.gh .brand{border-right:0}
.gh .hero,.gh .two{grid-template-columns:1fr;gap:34px}
.gh .hero,.gh .sec,.gh .updated{padding-left:16px;padding-right:16px}
.gh .titleblock{grid-template-columns:1fr 1fr}
.gh .titleblock div{border-top:1px solid var(--line)}
.gh .titleblock div:nth-child(odd){border-left:0}
.gh .stats,.gh .stats.n2{grid-template-columns:1fr}
.gh .bars li{grid-template-columns:minmax(0,1fr) 56px;gap:4px 10px}
.gh .bars .name{grid-column:1/3}
.gh .reasons li{grid-template-columns:44px minmax(0,1fr)}
.gh .features{grid-template-columns:1fr}
.gh .features li,.gh .features li:nth-child(-n+3){border-left:0;border-top:1px solid var(--line)}
.gh .features li:first-child{border-top:0}
.gh .cards .sec+.sec{border-left:0;border-top:var(--rw) solid var(--rule)}
.gh .network a{flex-direction:column;gap:0}
.gh .network span{margin-left:0;text-align:left}
}`;
}

const tag = (n, label) => `<p class="tag"><b>${String(n).padStart(2, '0')}</b>${label}</p>`;

export function frame(site, inner) {
  return `<div class="field" aria-hidden="true"></div><div class="paper" aria-hidden="true"></div>
<div class="sheet"><div class="frame">
<header class="strip">${chrome.brand(site)}${chrome.nav(site)}${chrome.tools(site)}</header>
${inner}
</div>
<div class="two index"><div><p class="tag">Index of sheets</p>${h.network(site)}</div><div><p class="tag">Reference</p>${h.docs(site)}</div></div>
<footer class="bottom">${chrome.footLine(site)}${chrome.footLinks(site)}</footer></div>`;
}

export function home(site) {
  const { hero } = site.design, dwg = 100 + Math.floor(rng(site.design.seed + 5)() * 899), replaced = h.replaces(site);
  const cell = (k, v) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`;
  const box = `<div class="box">${hero === 'code' ? '' : h.install(site, 'sec')}${h.diff(site)}</div>`;
  let n = 1;
  const sections = [
    `<section class="sec">${tag(++n, 'Measurements')}${h.stats(h.rowStats(site), () => '')}</section>`,
    site.addon.home.afterStats,
    hero === 'chart' ? '' : `<section class="sec" id="benchmarks">${tag(++n, 'Benchmark')}<h2>${esc(site.chart.title)}</h2><p class="caption">${esc(site.chart.caption)}</p>${h.bars(site)}${h.chartFoot(site)}</section>`,
    ...(replaced.length === 0
      ? [`<section class="sec" id="install">${tag(++n, 'Install')}<h2>Install and migrate</h2>${box}</section>`]
      : replaced.map((r, i) => `<section class="sec"${i === 0 ? ' id="install"' : ''}>${tag(++n, `Replaces ${esc(r.name)}`)}<h2>${r.title} · ${esc(r.license)}</h2>${r.benchmark}${r.dependencies}<div class="two"><div>${r.reasons}</div>${i === 0 ? box : ''}</div></section>`)),
    site.features === undefined ? '' : `<section class="sec">${tag(++n, 'Parts list')}${h.features(site)}</section>`,
  ];
  return `<main id="content">
<section class="hero"><div>${tag(1, 'Overview')}<h1>${h.headline(site)}</h1><p class="lede">${h.lede(site)}</p>${h.actions(site)}</div>
<div class="detail"><p class="dim" aria-hidden="true">Detail A · DWG ${dwg}</p>${h.lead(site)}</div></section>
<dl class="titleblock">${cell('Project', site.name)}${cell('Category', site.identity.category.title)}${cell('Licence', site.pkg.license)}${cell('Rev', site.pkg.version)}${cell('Updated', site.updated)}</dl>
${sections.filter((s) => s !== '').join('\n')}
${h.readme(site, 'sec')}
${h.updated(site)}${site.addon.home.endOfMain}
</main>`;
}
