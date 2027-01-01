// Rules every template shares: reset, accessibility helpers, the header's menu and theme control,
// install tabs, bar sizes, prose from markdown, and the documentation layout. Each template adds
// its own layout and the look of `.panel` (lib/templates/). Pure.

export const BASE = `
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body.gh{margin:0;min-height:100vh;position:relative;isolation:isolate;overflow-x:clip;overflow-wrap:break-word;background:var(--bg);color:var(--ink);font:16px/1.6 var(--fb);--s:calc(var(--d) * 1rem)}
.gh h1,.gh h2,.gh h3,.gh p,.gh figure,.gh pre,.gh dl,.gh dd{margin:0}
.gh nav ul,.gh ul.bars,.gh ul.stats,.gh ul.features,.gh ul.doclinks,.gh ul.network,.gh ol.reasons,.gh .crumbs ol,.gh .side ul,.gh .toc ul{list-style:none;margin:0;padding:0}
.gh a{color:inherit;text-underline-offset:.2em;text-decoration-thickness:1px}
.gh a:focus-visible,.gh button:focus-visible,.gh summary:focus-visible,.gh pre:focus-visible,.gh .table:focus-visible,.gh .tab-i:focus-visible~.tab-l{outline:3px solid var(--accent-ink);outline-offset:3px}
.gh code,.gh pre{font-family:var(--fm)}
.gh h1,.gh h2,.gh h3{font-family:var(--fd);text-wrap:balance}
.gh p{text-wrap:pretty}
.gh main *,.gh header *,.gh footer *{min-width:0}
.gh img{max-width:100%;height:auto}
.gh .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.gh .skip{position:absolute;left:-999px;top:0;z-index:9;background:var(--bg);color:var(--ink);padding:.6rem 1rem}
.gh .skip:focus{left:1rem}
.gh .mark-light{display:var(--show-light)!important}
.gh .mark-dark{display:var(--show-dark)!important}
.gh .num{font-variant-numeric:tabular-nums}
.gh .field,.gh .paper{position:fixed;inset:0;z-index:-1;pointer-events:none}
.gh .field{background:var(--field)}
.gh .grain{position:relative;isolation:isolate}
.gh .grain::after{content:"";position:absolute;inset:0;z-index:-1;border-radius:inherit;pointer-events:none;background:var(--grain) 0 0/var(--grain-s) var(--grain-s);opacity:var(--grain-o);mix-blend-mode:overlay}
.gh .brand{display:inline-flex;align-items:center;gap:11px;text-decoration:none;color:var(--ink)}
.gh .brand img{width:34px;height:34px}
.gh .seg{display:none;padding:3px;gap:2px;border:1px solid var(--line2);border-radius:var(--r1)}
.js .gh .seg{display:inline-flex}
.gh .segbtn{display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;border:0;border-radius:calc(var(--r1) * .7);background:transparent;color:var(--muted);cursor:pointer}
.gh .segbtn:hover{color:var(--ink)}
.gh .segbtn[aria-pressed="true"]{background:var(--ink);color:var(--bg)}
.gh .tools{display:flex;align-items:center;gap:10px}
.gh .menu{display:none;position:relative}
.gh .menu summary{list-style:none;display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;border:1px solid var(--line2);border-radius:var(--r1);cursor:pointer}
.gh .menu summary::-webkit-details-marker{display:none}
.gh .menu-nav{position:absolute;right:0;top:52px;z-index:8;width:min(84vw,300px);padding:10px;background:var(--surface-solid);border:1px solid var(--line2);border-radius:var(--r2);box-shadow:0 20px 50px rgba(0,0,0,.25)}
.gh .menu-nav ul{display:block}
.gh .menu-nav a{display:flex;align-items:center;min-height:44px;padding:0 12px;text-decoration:none;font-weight:600}
.gh .menu-nav .seg{margin-top:8px;justify-content:space-between}
.gh .diff{overflow-x:auto;white-space:pre}
.gh .diff span{display:block}
.gh .diff .str,.gh .diff .kw{display:inline}
.gh .diff .gap{height:.7em}
.gh .diff .del{color:var(--del)}
.gh .diff .add{color:var(--accent-ink)}
.gh .diff .cm{color:var(--faint)}
.gh .diff .str{color:var(--str)}
.gh .diff .kw{color:var(--brand-ink)}
.gh .tabs .cmd{display:none}
.gh .tabs .i1:checked~.cmds .c1,.gh .tabs .i2:checked~.cmds .c2,.gh .tabs .i3:checked~.cmds .c3,.gh .tabs .i4:checked~.cmds .c4{display:flex}
.gh .tab-l{display:flex;gap:4px}
.gh .tab-l label{cursor:pointer;min-height:44px;display:inline-flex;align-items:center;padding:0 14px;font:500 13px var(--fm);color:var(--muted)}
.gh .tabs .i1:checked~.tab-l .l1,.gh .tabs .i2:checked~.tab-l .l2,.gh .tabs .i3:checked~.tab-l .l3,.gh .tabs .i4:checked~.tab-l .l4{color:var(--ink);box-shadow:inset 0 -2px 0 var(--accent-ink)}
.gh .cmd{display:flex;align-items:center;justify-content:space-between;gap:12px;font:500 15px var(--fm)}
.gh .cmd code{overflow-wrap:anywhere;padding:4px 0}
.gh .cmd .prompt{color:var(--accent-ink)}
.gh .copy{display:none;flex:none;align-items:center;justify-content:center;width:44px;height:44px;border:0;border-radius:var(--r1);background:transparent;color:var(--muted);cursor:pointer}
.js .gh .copy{display:inline-flex}
.gh .copy:hover{color:var(--ink)}
.gh .bars .track{display:block;position:relative}
.gh .bars .fill{display:block;width:var(--w);height:100%}
.gh .deps{margin:0 0 20px;padding:14px 0;border:solid var(--line2);border-width:1px 0}
.gh .deps-t{font:600 12px var(--fm);letter-spacing:.1em;text-transform:uppercase;color:var(--muted)}
.gh .deps dl{display:flex;flex-wrap:wrap;gap:8px 36px;margin:10px 0}
.gh .deps dl div{display:flex;flex-direction:column-reverse}
.gh .deps dt{font:500 14px var(--fm);overflow-wrap:anywhere}
.gh .deps dd{font:600 30px/1.15 var(--fd)}
.gh .deps .ours dd{color:var(--accent-ink)}
.gh .deps-n time{white-space:nowrap}
.gh .deps-n{font-size:14px;color:var(--muted)}
.gh .updated{color:var(--faint);font-size:14px}
.gh .src{overflow-wrap:anywhere}
.gh .foot-links{display:flex;flex-wrap:wrap;gap:4px 18px}
.gh .foot-links a,.gh .foot-line a{display:inline-flex;align-items:center;min-height:28px}
@media (max-width:900px){.gh .wide{display:none}.gh .menu{display:block}}
@media (prefers-reduced-motion:reduce){.gh *,.gh *::before,.gh *::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}}
@media (prefers-reduced-transparency:reduce){.gh .field{display:none}.gh .panel,.gh .glass{background:var(--surface-solid);-webkit-backdrop-filter:none;backdrop-filter:none}}
`;

/** Markdown rendered into a panel: README sections on the home page and every docs article. */
export const PROSE = `
.gh .prose>*+*,.gh .art>*+*{margin-top:1em}
.gh .prose h2{font-size:clamp(24px,2.4vw,30px);line-height:1.2;letter-spacing:-.02em}
.gh .prose h3,.gh .art h3{font-size:20px;line-height:1.3;margin-top:1.6em}
.gh .prose li,.gh .art li{margin:.35em 0}
.gh .prose ul,.gh .prose ol,.gh .art ul,.gh .art ol{padding-left:1.3rem}
.gh .prose a,.gh .art a{color:var(--accent-ink)}
.gh .prose code,.gh .art code{font-size:.88em;background:var(--code);padding:2px 6px;border-radius:calc(var(--r1) * .6);overflow-wrap:anywhere}
.gh .prose pre,.gh .art pre{background:var(--code);border:1px solid var(--line);border-radius:var(--r1);padding:16px 18px;overflow-x:auto;font-size:14px;line-height:1.7}
.gh .prose pre code,.gh .art pre code{background:none;padding:0;overflow-wrap:normal;font-size:inherit}
.gh .table{overflow-x:auto;border:1px solid var(--line);border-radius:var(--r1);background:var(--code)}
.gh .table table{border-collapse:collapse;width:100%;font-size:15px}
.gh .table th,.gh .table td{text-align:left;vertical-align:top;padding:.6rem .8rem;border-top:1px solid var(--line)}
.gh .table thead th{border-top:0}
.gh picture{display:block}
.gh .cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px}
.gh .card h2{font:600 13px var(--fm);letter-spacing:.1em;text-transform:uppercase;color:var(--brand-ink)}
@media (max-width:900px){.gh .cards{grid-template-columns:minmax(0,1fr)}}
`;

/** The documentation layout: sidebar, article, "On this page"; and the plain layout of the 404 page. */
export const DOCS = `
.gh .shell{max-width:1240px;margin:0 auto;padding:0 24px}
.gh .shell.docs{max-width:1340px;padding-top:32px;padding-bottom:48px;display:grid;grid-template-columns:250px minmax(0,1fr) 210px;gap:28px;align-items:start}
.gh .shell.docs.no-toc{grid-template-columns:250px minmax(0,1fr)}
.gh .shell.plain{max-width:820px;padding-top:48px;padding-bottom:64px}
.gh .side{padding:10px;position:sticky;top:20px}
.gh .grp{font:600 12px var(--fm);letter-spacing:.1em;text-transform:uppercase;color:var(--faint);padding:14px 14px 6px}
.gh .side a{display:flex;align-items:center;min-height:40px;padding:4px 14px;border-radius:var(--r1);color:var(--muted);text-decoration:none;font-size:15px;line-height:1.35}
.gh .side a:hover{color:var(--ink)}
.gh .side a[aria-current="page"]{background:var(--ink);color:var(--bg);font-weight:600}
.gh .art{padding:44px 52px;line-height:1.7}
.gh .art h1{font-size:clamp(2.1rem,4vw,3rem);line-height:1.08;letter-spacing:-.03em}
.gh .art h2{font-size:27px;line-height:1.25;margin-top:1.6em;letter-spacing:-.015em}
.gh .art .lede{font-size:19px;color:var(--muted)}
.gh .meta{display:flex;gap:10px;flex-wrap:wrap;align-items:center;color:var(--faint);font-size:14px}
.gh .meta .chip{font:500 13px var(--fm);padding:3px 10px;border:1px solid var(--line2);border-radius:var(--r3);color:var(--ink)}
.gh .art .crumbs ol{padding:0;display:flex;flex-wrap:wrap;gap:6px;color:var(--faint);font-size:14px}
.gh .crumbs li+li::before{content:"/";margin-right:6px}
.gh .steps{padding-left:1.25rem}
.gh .toc{position:sticky;top:20px}
.gh .toc .grp{padding:6px 0 10px}
.gh .toc a{display:block;color:var(--muted);text-decoration:none;font-size:14px;line-height:1.4;padding:6px 0 6px 14px;border-left:2px solid var(--line2)}
.gh .toc a:hover{color:var(--ink);border-left-color:var(--accent-ink)}
@media (max-width:1180px){.gh .shell.docs{grid-template-columns:230px minmax(0,1fr)}.gh .toc{display:none}}
@media (max-width:900px){
.gh .shell{padding:0 16px}
.gh .shell.docs,.gh .shell.docs.no-toc{grid-template-columns:minmax(0,1fr)}
.gh .side{position:static;order:2}
.gh .art{padding:22px 20px}
.gh .meta{flex-direction:column;align-items:flex-start;gap:4px}
.gh .meta>[aria-hidden="true"]{display:none}
}
`;
