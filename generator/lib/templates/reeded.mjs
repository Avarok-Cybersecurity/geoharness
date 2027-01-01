// reeded: one framed wall of fluted glass panes over curtains of light. Mullions divide it, each
// row carries a vertical rail label, the headline number glows through the reeded pane of the
// hero, the benchmark is a vertical bar chart and features are tall slats. The seed sets the flute width.
import * as h from '../parts.mjs';
import * as chrome from '../chrome.mjs';
import { escapeHtml as esc } from '../markdown.mjs';
import { field } from '../field.mjs';
import { mix, over, rgba, rng } from '../colour.mjs';
import { BLUR, baseTokens, fieldBackdrops, fieldStrength, glassOver } from '../tokens.mjs';

export const id = 'reeded';
const TINT = {
  clear: { light: ['#ffffff', 0.3], dark: ['#ffffff', 0.045] },
  milk: { light: ['#ffffff', 0.58], dark: ['#ffffff', 0.1] },
  smoke: { light: ['#14141c', 0.07], dark: ['#000000', 0.36] },
};
const WANTED = { light: 0.9, dark: 1 };
// The plate: a calmer pane that text-heavy cells sit on, the ground at this alpha over the glass.
const PLATE = { light: 0.7, dark: 0.62 };

export function tune(design, theme) {
  const dark = theme === 'dark', tint = TINT[design.glass.tint][theme];
  const plain = baseTokens(design, theme, { surfaces: [] });
  const plateTint = dark ? plain.bg : '#ffffff';
  const panels = (back) => { const glass = glassOver(back, tint); return [...glass, ...glass.map((g) => over(plateTint, PLATE[theme], g))]; };
  const strength = fieldStrength(plain, design, WANTED[theme], panels);
  const back = fieldBackdrops(plain, design, strength), surfaces = [...back, ...panels(back)];
  const t = baseTokens(design, theme, { surfaces });
  return {
    surfaces,
    tokens: {
      ...t, field: field(design.texture.field, design.seed, t, strength),
      glass: rgba(...tint), plate: rgba(plateTint, PLATE[theme]),
      mullion: rgba(dark ? '#ffffff' : t.ink, dark ? 0.2 : 0.16), 'glass-hi': rgba('#ffffff', dark ? 0.16 : 0.8),
      'reed-hi': rgba('#ffffff', dark ? 0.1 : 0.55), 'reed-lo': rgba(dark ? '#000000' : mix(t.brand, '#000000', 0.5), dark ? 0.3 : 0.09),
      phantom: rgba(t.accent, dark ? 0.85 : 0.75),
    },
  };
}

const reeds = (w) => `repeating-linear-gradient(90deg,var(--reed-hi) 0,transparent ${Math.round(w * 0.3)}px,transparent ${Math.round(w * 0.62)}px,var(--reed-lo) ${w}px)`;

export function css(design) {
  const flute = 10 + Math.floor(rng(design.seed + 3)() * 12);
  const pattern = { reeded: reeds(flute), frosted: 'var(--grain) 0 0/72px 72px', plain: 'none' }[design.glass.pattern];
  return `
:root{--blur:${BLUR[design.glass.blur]}px;--pattern:${pattern};--mw:max(1px,var(--bw))}
.gh .wall{max-width:1320px;margin:0 auto;padding:0 28px}
.gh .pane,.gh .panel{position:relative;isolation:isolate;background:var(--glass);-webkit-backdrop-filter:blur(var(--blur)) saturate(150%);backdrop-filter:blur(var(--blur)) saturate(150%);box-shadow:inset 0 1px 0 var(--glass-hi)}
.gh .panel{border:var(--mw) solid var(--mullion);border-radius:var(--r2)}
.gh .pane .panel{background:none;-webkit-backdrop-filter:none;backdrop-filter:none;box-shadow:none;border:0;border-radius:0}
.gh .fluted::before{content:"";position:absolute;inset:0;z-index:-1;background:var(--pattern)}
.gh header.top{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:22px 0}
.gh .brand{font:600 24px var(--fd);letter-spacing:-.02em}
.gh nav.wide ul{display:flex;gap:6px}
.gh nav.wide a{display:inline-flex;align-items:center;min-height:44px;padding:0 14px;font:500 13px var(--fm);letter-spacing:.06em;text-transform:uppercase;text-decoration:none;color:var(--muted)}
.gh nav.wide a:hover{color:var(--ink)}
.gh .frame{border:var(--mw) solid var(--mullion);border-radius:var(--r2);overflow:hidden}
.gh .hero{display:grid;grid-template-columns:minmax(0,7fr) minmax(0,5fr);min-height:600px}
.gh .hero-text{background:var(--plate);padding:calc(var(--s) * 4) calc(var(--s) * 3.2);display:flex;flex-direction:column;justify-content:flex-end;border-right:var(--mw) solid var(--mullion)}
.gh .chips{font:500 13px var(--fm);letter-spacing:.14em;text-transform:uppercase;color:var(--muted);margin-bottom:auto;display:flex;gap:18px;flex-wrap:wrap}
.gh .chip.live{color:var(--brand-ink)}
.gh h1{font-size:clamp(36px,4.6vw,68px);line-height:1.03;letter-spacing:-.03em;font-weight:500;margin-top:56px}
.gh h1 em{font-style:italic;color:var(--accent-ink)}
.gh .lede{margin-top:24px;font-size:18px;color:var(--muted);max-width:54ch}
.gh .lede em{font-style:normal;color:var(--ink);font-weight:600}
.gh .actions{display:flex;flex-wrap:wrap;margin-top:34px}
.gh .btn{display:inline-flex;align-items:center;gap:10px;min-height:52px;padding:0 26px;font:600 14px var(--fm);letter-spacing:.04em;text-decoration:none;border:var(--mw) solid var(--ink);border-radius:var(--r1)}
.gh .btn.primary{background:var(--ink);color:var(--bg)}
.gh .btn.ghost{margin-left:-1px}
.gh .hero-glass{position:relative;display:flex;align-items:flex-end;padding:calc(var(--s) * 2.4);overflow:hidden}
.gh .phantom{position:absolute;z-index:-2;left:-6%;top:4%;font:800 clamp(180px,24vw,340px)/.8 var(--fd);letter-spacing:-.06em;color:var(--phantom);white-space:nowrap;filter:blur(${design.glass.blur === 'low' ? 2 : 5}px)}
.gh .lead{position:relative;width:100%;background:var(--plate);border:var(--mw) solid var(--mullion);border-radius:var(--r1);padding:22px}
.gh .lead figcaption,.gh .rail{font:500 12px var(--fm);letter-spacing:.14em;text-transform:uppercase;color:var(--brand-ink)}
.gh .lead figcaption{margin-bottom:16px;line-height:1.5}
.gh .lead-number,.gh .lead-logo{display:grid;gap:6px}
.gh .lead-number .num{font:600 clamp(64px,7vw,104px)/.9 var(--fd);letter-spacing:-.04em;color:var(--accent-ink)}
.gh .lead .lab{font:600 18px/1.3 var(--fd)}
.gh .lead .sub{font-size:13px;color:var(--muted)}
.gh .biglogo img{width:120px;height:120px}
.gh .lead-code{display:grid;gap:10px;padding:12px}
.gh .cmds,.gh .diff{background:var(--code);border:1px solid var(--mullion);border-radius:var(--r1)}
.gh .cmd{padding:5px 6px 5px 15px}
.gh .diff{padding:14px 15px;font-size:13px;line-height:1.7}
.gh .row{display:grid;grid-template-columns:64px minmax(0,1fr);border-top:var(--mw) solid var(--mullion)}
.gh .rail{writing-mode:vertical-rl;transform:rotate(180deg);padding:22px 0;display:flex;justify-content:flex-end;align-items:center;gap:14px;border-left:var(--mw) solid var(--mullion);background:var(--plate)}
.gh .rail b{color:var(--ink);font-weight:600}
.gh .cells{display:grid;grid-template-columns:repeat(12,minmax(0,1fr))}
.gh .cells>*{grid-column:span 12}
.gh .cell{padding:calc(var(--s) * 2);border-left:var(--mw) solid var(--mullion)}
.gh .cells>.c4{grid-column:span 4}.gh .cells>.c8{grid-column:span 8}
.gh .cells>:first-child,.gh .cells>.c12{border-left:0}
.gh .cells>.c12+.c12{border-top:var(--mw) solid var(--mullion)}
.gh .cell>h2{font:500 28px/1.15 var(--fd);letter-spacing:-.02em;margin-bottom:14px}
.gh .cell>h2 a{text-decoration:none}
.gh .stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))}
.gh .stats.n2{grid-template-columns:repeat(2,minmax(0,1fr))}
.gh .stats li{padding:calc(var(--s) * 2.2) calc(var(--s) * 2);border-left:var(--mw) solid var(--mullion);display:grid;gap:8px;align-content:end;min-height:230px;position:relative;isolation:isolate}
.gh .stats li:first-child{border-left:0}
.gh .stats li::before{content:"";position:absolute;inset:0 0 auto 0;height:46%;z-index:-1;background:var(--pattern);-webkit-mask-image:linear-gradient(#000,transparent);mask-image:linear-gradient(#000,transparent)}
.gh .stats .num{font:500 clamp(54px,6vw,88px)/.9 var(--fd);letter-spacing:-.04em}
.gh .stats li:first-child .num{color:var(--accent-ink)}
.gh .stats .lab{font-weight:600;line-height:1.35}
.gh .stats .sub{font-size:13px;color:var(--muted)}
.gh .caption{color:var(--muted);font-size:14.5px;max-width:60ch}
.gh .bars{display:flex;align-items:flex-end;gap:14px;margin-top:26px;height:300px}
.gh .bars li{flex:1;display:flex;flex-direction:column;height:100%}
.gh .bars .track{order:2;flex:1;display:flex;align-items:flex-end;border-bottom:2px solid var(--ink)}
.gh .bars .fill{width:100%;height:var(--w);min-height:6px;background:var(--pattern),var(--other);border-radius:var(--r1) var(--r1) 0 0}
.gh .bars .ours .fill{background:var(--pattern),var(--accent);box-shadow:0 0 40px var(--accent)}
.gh .bars .val{order:1;font:600 22px var(--fd);padding-bottom:8px}
.gh .bars .ours .val{color:var(--accent-ink)}
.gh .bars .name{order:3;font:500 12px/1.35 var(--fm);padding-top:10px;color:var(--muted);min-height:3.2em;overflow-wrap:anywhere}
.gh .bars .ours .name{color:var(--ink)}
.gh .lead .bars{height:230px;margin-top:8px}
.gh .chart-foot{margin-top:14px;font-size:12.5px;color:var(--faint);display:flex;flex-wrap:wrap;gap:4px 14px;justify-content:space-between}
.gh .install{margin-bottom:12px}
.gh .bench-line{margin-bottom:18px}
.gh .reasons{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr))}
.gh .reasons li{display:grid;gap:8px;align-content:start;padding:0 calc(var(--s) * 1.6) 12px;border-left:var(--mw) solid var(--mullion)}
.gh .reasons li:first-child{padding-left:0;border-left:0}
.gh .kind{font:500 12px var(--fm);letter-spacing:.14em;text-transform:uppercase;color:var(--accent-ink)}
.gh .why{font-size:15.5px;line-height:1.5}
.gh .src{font:12.5px var(--fm);color:var(--muted)}
.gh .features{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr))}
.gh .features li{padding:calc(var(--s) * 1.6) calc(var(--s) * 1.3) calc(var(--s) * 2);border-left:var(--mw) solid var(--mullion);position:relative;isolation:isolate;min-height:300px;display:flex;flex-direction:column}
.gh .features li:first-child{border-left:0}
.gh .features li:nth-child(odd)::before{content:"";position:absolute;inset:0;z-index:-1;background:var(--pattern);opacity:.7}
.gh .features .idx{font:500 34px var(--fd);color:var(--accent-ink);margin-bottom:auto}
.gh .features h3{font-size:19px;line-height:1.2;margin:28px 0 8px;font-weight:600}
.gh .features p{font-size:14px;color:var(--muted);line-height:1.5}
.gh .prose.cell{padding:calc(var(--s) * 2)}
.gh .cards{gap:0}
.gh .cards .card+.card{border-left:var(--mw) solid var(--mullion)}
.gh .updated{padding:14px calc(var(--s) * 2)}
.gh .doclinks a{display:flex;justify-content:space-between;align-items:center;min-height:50px;border-bottom:1px solid var(--mullion);text-decoration:none;font-weight:600}
.gh .network{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 28px}
.gh .network a{display:grid;gap:1px;padding:10px 0;text-decoration:none;border-bottom:1px solid var(--mullion)}
.gh .network strong{font:600 16px var(--fd)}
.gh .network span{font-size:12.5px;color:var(--muted)}
.gh .more{margin-top:28px}
.gh footer.bottom{padding:24px 0 44px;display:flex;flex-wrap:wrap;gap:8px 24px;justify-content:space-between;font-size:13.5px;color:var(--muted)}
@keyframes gh-sway{to{transform:translateX(3%)}}
.gh.m-subtle .phantom,.gh.m-lively .phantom{animation:gh-sway 14s ease-in-out infinite alternate}
@media (max-width:900px){
.gh .wall{padding:0 12px}
.gh .hero{grid-template-columns:1fr;min-height:0}
.gh .hero-text{padding:28px 20px;border-right:0}
.gh h1{margin-top:36px}
.gh .hero-glass{padding:150px 14px 14px}
.gh .phantom{font-size:170px;top:8px}
.gh .row{grid-template-columns:1fr}
.gh .rail{writing-mode:horizontal-tb;transform:none;justify-content:flex-start;padding:12px 20px;border-left:0;border-bottom:1px solid var(--mullion)}
.gh .cells>.c4,.gh .cells>.c8{grid-column:span 12}
.gh .cell,.gh .prose.cell{border-left:0;border-top:1px solid var(--mullion);padding:22px 20px}
.gh .cells>:first-child{border-top:0}
.gh .stats,.gh .stats.n2,.gh .features{grid-template-columns:1fr}
.gh .stats li,.gh .features li{border-left:0;border-top:1px solid var(--mullion);min-height:0;padding:22px 20px}
.gh .stats li:first-child,.gh .features li:first-child{border-top:0}
.gh .features h3{margin-top:10px}
.gh .reasons{grid-template-columns:1fr;gap:18px}
.gh .reasons li{padding:0;border-left:0}
.gh .cards .card+.card{border-left:0}
.gh .bars{gap:8px;height:260px}
.gh .bars .val{font-size:17px}
.gh .network{grid-template-columns:1fr}
}`;
}

const row = (tag, label, cells) => `<section class="row"><p class="rail"><b>${tag}</b>${label}</p><div class="cells">${cells}</div></section>`;

export function frame(site, inner) {
  const org = esc(site.config.identity.organization.name);
  return `<div class="field" aria-hidden="true"></div>
<div class="wall">
<header class="top">${chrome.brand(site)}${chrome.nav(site)}${chrome.tools(site)}</header>
${inner}
<div class="frame pane more">${row('', 'More', `<div class="cell c4"><h2>Documentation</h2>${h.docs(site)}</div><div class="cell c8"><h2>More software from ${org}</h2>${h.network(site)}</div>`)}</div>
<footer class="bottom">${chrome.footLine(site)}${chrome.footLinks(site)}</footer>
</div>`;
}

export function home(site) {
  const { hero } = site.design, [first] = site.stats;
  const install = `<div class="cell ${hero === 'chart' ? 'c12' : 'c4'}" id="install"><h2>Install</h2>${hero === 'code' ? '' : h.install(site, 'row')}${h.diff(site)}</div>`;
  const chart = hero === 'chart' ? '' : `<div class="cell c8" id="benchmarks"><h2>${esc(site.chart.title)}</h2><p class="caption">${esc(site.chart.caption)}</p>${h.bars(site)}${h.chartFoot(site)}</div>`;
  const rows = [
    ['Numbers', h.stats(h.rowStats(site), () => '')],
    ...(site.addon.home.afterStats === '' ? [] : [['Live', `<div class="cell c12">${site.addon.home.afterStats}</div>`]]),
    [hero === 'chart' ? 'Switch' : 'Benchmarks', chart + install],
    ...h.replaces(site).map((r) => [`Replaces ${esc(r.name)}`, `<div class="cell c12"><h2>${r.title}, ${esc(r.license)}</h2>${r.benchmark}${r.dependencies}${r.reasons}</div>`]),
    ...(site.features === undefined ? [] : [['Features', h.features(site)]]),
    ['Read me', h.readme(site, 'cell c12 panel')],
  ];
  return `<main id="content" class="frame">
<section class="hero"><div class="hero-text pane">${h.chips(site)}<h1>${h.headline(site)}</h1><p class="lede">${h.lede(site)}</p>${h.actions(site)}</div>
<div class="hero-glass pane fluted grain"><span class="phantom" aria-hidden="true">${esc(first.value)}</span>${h.lead(site)}</div></section>
<div class="pane">
${rows.map(([label, cells], i) => row(String(i + 1).padStart(2, '0'), label, cells)).join('\n')}
${h.updated(site)}
</div>${site.addon.home.endOfMain}
</main>`;
}
