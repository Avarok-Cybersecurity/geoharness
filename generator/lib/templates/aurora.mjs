// aurora: frosted glass tiles floating over a seeded field of colour, laid out as a bento grid.
// The hero's lead card tilts with the install card overlapping it; the seed picks its side, its
// tilt and the order of the stat tiles.
import * as h from '../parts.mjs';
import * as chrome from '../chrome.mjs';
import { escapeHtml as esc } from '../markdown.mjs';
import { field } from '../field.mjs';
import { mix, rgba, rng } from '../colour.mjs';
import { BLUR, baseTokens, fieldBackdrops, fieldStrength, glassOver } from '../tokens.mjs';

export const id = 'aurora';
const TINT = {
  clear: { light: ['#ffffff', 0.34], dark: ['#ffffff', 0.055] },
  milk: { light: ['#ffffff', 0.62], dark: ['#ffffff', 0.11] },
  smoke: { light: ['#101018', 0.06], dark: ['#000000', 0.34] },
};
const WANTED = { light: 0.85, dark: 0.9 };

export function tune(design, theme) {
  const dark = theme === 'dark', tint = TINT[design.glass.tint][theme], panels = (back) => glassOver(back, tint);
  const plain = baseTokens(design, theme, { surfaces: [] });
  const strength = fieldStrength(plain, design, WANTED[theme], panels);
  const back = fieldBackdrops(plain, design, strength), surfaces = [...back, ...panels(back)];
  const t = baseTokens(design, theme, { surfaces });
  return {
    surfaces,
    tokens: {
      ...t, field: field(design.texture.field, design.seed, t, strength),
      glass: rgba(...tint), 'glass-line': rgba(dark ? '#ffffff' : t.ink, dark ? 0.16 : 0.1), 'glass-hi': rgba('#ffffff', dark ? 0.2 : 0.85),
      shadow: rgba(dark ? '#000000' : mix(t.brand, '#000000', 0.4), dark ? 0.6 : 0.22), halo: rgba(t.accent, 0.16),
      'reed-hi': rgba('#ffffff', dark ? 0.07 : 0.5), 'reed-lo': rgba('#000000', dark ? 0.22 : 0.05),
    },
  };
}

// Frosted glass carries its own texture, so the grain over it is thinned: the two together read as static.
const PATTERN = {
  plain: '',
  reeded: '.gh .glass::before{content:"";position:absolute;inset:0;z-index:-1;border-radius:inherit;background:repeating-linear-gradient(90deg,var(--reed-hi) 0,transparent 4px,transparent 9px,var(--reed-lo) 14px)}',
  frosted: '.gh .glass::before{content:"";position:absolute;inset:0;z-index:-1;border-radius:inherit;background:var(--grain) 0 0/72px 72px;opacity:.22;mix-blend-mode:soft-light}\n.gh .glass.grain::after{opacity:calc(var(--grain-o) * .4)}',
};

const layoutOf = (design) => { const r = rng(design.seed + 7); return { flip: r() > 0.5, tilt: (r() * 2.4 - 1.2).toFixed(2) }; };

export function css(design) {
  return `
:root{--blur:${BLUR[design.glass.blur]}px;--tilt:${layoutOf(design).tilt}deg}
.gh .wrap{max-width:1240px;margin:0 auto;padding:0 28px}
.gh .glass,.gh .panel{position:relative;isolation:isolate;background:var(--glass);border:max(1px,var(--bw)) solid var(--glass-line);border-radius:var(--r2);-webkit-backdrop-filter:blur(var(--blur)) saturate(165%);backdrop-filter:blur(var(--blur)) saturate(165%);box-shadow:inset 0 1px 0 var(--glass-hi),0 30px 70px -28px var(--shadow)}
${PATTERN[design.glass.pattern]}
.gh header.top{padding:22px 0 0;position:relative;z-index:2}
.gh .bar{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:8px 10px 8px 18px;border-radius:calc(var(--r2) + 4px)}
.gh .brand{font:700 21px var(--fd);letter-spacing:-.02em}
.gh nav.wide ul{display:flex;gap:2px}
.gh nav.wide a{display:inline-flex;align-items:center;min-height:44px;padding:0 14px;border-radius:var(--r1);font-weight:500;font-size:15px;color:var(--muted);text-decoration:none}
.gh nav.wide a:hover{color:var(--ink);background:var(--glass)}
.gh .hero{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:28px 56px;align-items:center;padding:calc(var(--s) * 5.2) 0 calc(var(--s) * 4.4)}
.gh .hero-text{grid-column:1/8}
.gh .hero-lead{grid-column:8/13;position:relative}
.gh .flip .hero-text{grid-column:6/13;order:2}
.gh .flip .hero-lead{grid-column:1/6;order:1}
.gh .chips{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:26px}
.gh .chip{display:inline-flex;align-items:center;gap:8px;padding:5px 13px;border-radius:var(--r3);border:1px solid var(--glass-line);background:var(--glass);font:500 13px var(--fm)}
.gh .chip.live::before{content:"";width:8px;height:8px;border-radius:50%;background:var(--accent);box-shadow:0 0 0 4px var(--halo)}
.gh h1{font-size:clamp(38px,5.3vw,78px);line-height:1;letter-spacing:-.035em;font-weight:600}
.gh h1 em{font-style:normal;color:var(--accent-ink)}
.gh .lede{margin-top:26px;font-size:19px;line-height:1.55;color:var(--muted);max-width:56ch}
.gh .lede em{font-style:normal;color:var(--ink);font-weight:600}
.gh .actions{display:flex;flex-wrap:wrap;gap:12px;margin-top:34px}
.gh .btn{display:inline-flex;align-items:center;gap:8px;min-height:50px;padding:0 24px;border-radius:var(--r3);font-weight:600;text-decoration:none}
.gh .btn.primary{background:var(--accent);color:var(--onAccent);box-shadow:0 12px 34px -10px var(--accent)}
.gh .btn.ghost{border:1px solid var(--glass-line);background:var(--glass);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
.gh .lead-shell{transform:rotate(var(--tilt));border-radius:calc(var(--r2) + 6px)}
.gh .lead{padding:26px}
.gh .under{position:absolute;left:-26px;right:38px;bottom:-58px;padding:10px 12px 10px 20px;transform:rotate(calc(var(--tilt) * -1.6));z-index:2}
.gh .flip .under{left:38px;right:-26px}
.gh .lead figcaption,.gh .tile>h2,.gh .eyebrow{font:600 12px var(--fm);letter-spacing:.1em;text-transform:uppercase;color:var(--brand-ink)}
.gh .lead figcaption{margin-bottom:20px;line-height:1.5}
.gh .bars{display:grid;gap:14px}
.gh .bars li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 12px;align-items:end}
.gh .bars .name{font-size:14px;color:var(--muted)}
.gh .bars .ours .name{color:var(--ink);font-weight:600}
.gh .bars .val{font:600 15px var(--fm);text-align:right}
.gh .bars .track{grid-column:1/3;height:12px;border-radius:var(--r3);background:var(--track);overflow:hidden}
.gh .bars .fill{border-radius:var(--r3);background:var(--other)}
.gh .bars .ours .fill{background:linear-gradient(90deg,var(--accent),var(--brand));box-shadow:0 0 22px var(--accent)}
.gh .chart-foot{margin-top:18px;font-size:12.5px;color:var(--faint);display:flex;flex-wrap:wrap;gap:4px 14px;justify-content:space-between}
.gh .lead-number,.gh .lead-logo{display:grid;gap:8px;padding:44px 34px}
.gh .lead-number .num{font:700 clamp(84px,10vw,150px)/.9 var(--fd);letter-spacing:-.05em;color:var(--accent-ink)}
.gh .lead .lab{font:600 19px/1.3 var(--fd)}
.gh .lead .sub{font-size:13.5px;color:var(--muted)}
.gh .biglogo img{width:150px;height:150px}
.gh .lead-code{padding:14px;display:grid;gap:12px}
.gh .cmds,.gh .diff{background:var(--code);border:1px solid var(--glass-line);border-radius:var(--r1)}
.gh .cmd{padding:6px 8px 6px 16px}
.gh .diff{padding:16px;font-size:13.5px;line-height:1.75}
.gh .under .cmds{background:none;border:0}
.gh .under .cmd{padding:0}
.gh .bento{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:20px;padding-bottom:calc(var(--s) * 2)}
.gh .bento>*{grid-column:span 12}
.gh .tile{padding:calc(var(--s) * 1.9)}
.gh .tile>h2{margin-bottom:8px}
.gh .tile .title{font:600 27px/1.15 var(--fd);letter-spacing:-.02em;margin-bottom:18px}
.gh .tile .title a{text-decoration:none}
.gh .bento>.s3{grid-column:span 3}.gh .bento>.s5{grid-column:span 5}.gh .bento>.s6{grid-column:span 6}.gh .bento>.s7{grid-column:span 7}
.gh .stats{display:contents}
.gh .stats li{grid-column:span 3;display:flex;flex-direction:column;justify-content:flex-end;gap:6px;min-height:200px;padding:calc(var(--s) * 1.9);position:relative;isolation:isolate;background:var(--glass);border:max(1px,var(--bw)) solid var(--glass-line);border-radius:var(--r2);-webkit-backdrop-filter:blur(var(--blur)) saturate(165%);backdrop-filter:blur(var(--blur)) saturate(165%);box-shadow:inset 0 1px 0 var(--glass-hi),0 30px 70px -28px var(--shadow)}
.gh .stats li.big,.gh .stats.n2 li{grid-column:span 6}
.gh .stats .num{font:700 58px/1 var(--fd);letter-spacing:-.04em}
.gh .stats li.big .num{font-size:clamp(72px,9vw,128px);color:var(--accent-ink)}
.gh .stats .lab{font-weight:600;line-height:1.35}
.gh .stats .sub{font-size:13px;color:var(--muted)}
.gh .caption{color:var(--muted);font-size:14.5px;margin-bottom:22px;max-width:62ch}
.gh .cap-after{margin:16px 0 0}
.gh .tile .install{margin-bottom:12px}
.gh .lic{color:var(--muted);font-weight:500;font-size:.7em}
.gh .bench-line{font-size:15px;margin-bottom:16px}
.gh .reasons{display:grid;gap:16px}
.gh .reasons li{display:grid;gap:3px;padding-left:16px;border-left:2px solid var(--accent)}
.gh .kind{font:600 12px var(--fm);letter-spacing:.08em;text-transform:uppercase;color:var(--accent-ink)}
.gh .why{font-size:15px;line-height:1.5}
.gh .src{font:13px var(--fm);color:var(--muted)}
.gh .features{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px}
.gh .features li{padding:calc(var(--s) * 1.5);border-radius:var(--r2);background:var(--glass);border:1px solid var(--glass-line);-webkit-backdrop-filter:blur(var(--blur));backdrop-filter:blur(var(--blur))}
.gh .features .idx{font:600 12px var(--fm);color:var(--accent-ink)}
.gh .features h3{font-size:19px;line-height:1.2;margin:10px 0 6px;letter-spacing:-.01em}
.gh .features p{font-size:14.5px;color:var(--muted);line-height:1.5}
.gh .prose.panel{padding:calc(var(--s) * 1.9)}
.gh .updated{padding:8px 4px 0}
.gh .doclinks{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:10px 0 30px}
.gh .doclinks a{display:flex;justify-content:space-between;align-items:center;gap:8px;min-height:48px;padding:0 16px;border-radius:var(--r1);background:var(--code);border:1px solid var(--glass-line);text-decoration:none;font-weight:600}
.gh footer.bottom{padding:calc(var(--s) * 2) 0 44px}
.gh .network{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-top:16px}
.gh .network a{display:grid;gap:2px;padding:12px 14px;border-radius:var(--r1);text-decoration:none;border:1px solid transparent}
.gh .network a:hover{background:var(--code);border-color:var(--glass-line)}
.gh .network strong{font:600 16px var(--fd)}
.gh .network span{font-size:12.5px;line-height:1.35;color:var(--muted)}
.gh .foot{display:flex;flex-wrap:wrap;gap:8px 24px;justify-content:space-between;margin-top:22px;padding-top:18px;border-top:1px solid var(--glass-line);font-size:13.5px;color:var(--muted)}
@keyframes gh-float{50%{transform:translateY(-10px) rotate(var(--tilt))}}
.gh.m-subtle .lead-shell,.gh.m-lively .lead-shell{animation:gh-float 9s ease-in-out infinite}
@keyframes gh-drift{to{transform:translate3d(-3%,2%,0) scale(1.06)}}
.gh.m-lively .field{animation:gh-drift 28s ease-in-out infinite alternate}
@media (max-width:900px){
.gh .wrap{padding:0 16px}
.gh .hero{display:block;padding:44px 0 36px}
.gh .hero-lead{margin-top:40px}
.gh .lead{padding:20px}
.gh .lead-shell{transform:none;animation:none}
.gh .under,.gh .flip .under{position:relative;left:auto;right:auto;bottom:auto;margin:-14px 10px 0;transform:none}
.gh .lede{font-size:17px}
.gh .bento{gap:14px}
.gh .bento>.s3,.gh .bento>.s5,.gh .bento>.s6,.gh .bento>.s7,.gh .stats li,.gh .stats li.big,.gh .stats.n2 li{grid-column:span 12}
.gh .stats li{min-height:0}
.gh .features{grid-template-columns:1fr;gap:14px}
.gh .network{grid-template-columns:1fr 1fr}
.gh .doclinks{grid-template-columns:1fr}
}`;
}

export function frame(site, inner) {
  return `<div class="field" aria-hidden="true"></div>
<header class="top"><div class="wrap"><div class="glass bar">${chrome.brand(site)}${chrome.nav(site)}${chrome.tools(site)}</div></div></header>
${inner}
<footer class="bottom"><div class="wrap"><div class="glass grain tile"><h2>Documentation</h2>${h.docs(site)}<h2>More software from ${esc(site.config.identity.organization.name)}</h2>${h.network(site)}<div class="foot">${chrome.footLine(site)}${chrome.footLinks(site)}</div></div></div></footer>`;
}

export function home(site) {
  const { flip } = layoutOf(site.design), { hero } = site.design;
  const under = hero === 'code' ? '' : `<div class="glass grain under">${h.install(site, 'under')}</div>`;
  const row = h.rowStats(site), big = flip ? row.length - 1 : 0;
  const stats = h.stats(row, (i) => (i === big && row.length === 3 ? 'big grain' : 'grain'));
  const bench = hero === 'chart' ? '' : `<section class="glass grain tile s7" id="benchmarks"><h2>Benchmarks</h2><p class="title">${esc(site.chart.title)}</p><p class="caption">${esc(site.chart.caption)}</p>${h.bars(site)}${h.chartFoot(site)}</section>`;
  const migrate = `<section class="glass grain tile ${hero === 'chart' ? 's7' : 's5'}" id="install"><h2>Switch</h2><p class="title">Install and migrate</p>${hero === 'code' ? '' : h.install(site, 'tile')}${h.diff(site)}${hero === 'chart' ? `<p class="caption cap-after">${esc(site.chart.caption)}</p>` : ''}</section>`;
  const replaced = h.replaces(site).map((r) => `<section class="glass grain tile${hero === 'chart' ? ' s5' : ''}"><h2>Replaces</h2><p class="title">${r.title} <span class="lic">· ${esc(r.license)}</span></p>${r.benchmark}${r.dependencies}${r.reasons}</section>`).join('\n');
  return `<main id="content" class="wrap${flip ? ' flip' : ''}">
<section class="hero"><div class="hero-text">${h.chips(site)}<h1>${h.headline(site)}</h1><p class="lede">${h.lede(site)}</p>${h.actions(site)}</div>
<div class="hero-lead"><div class="glass grain lead-shell">${h.lead(site)}</div>${under}</div></section>
<div class="bento">
${stats}
${site.addon.home.afterStats}
${bench}${migrate}
${replaced}
${h.features(site)}
${h.readme(site, 'panel grain')}
${h.updated(site)}
</div>${site.addon.home.endOfMain}
</main>`;
}
