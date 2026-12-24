// The self-hosted typefaces. A site picks one pairing (design `type`): a display, a body and a mono
// face chosen together. Every face is the latin-subset variable woff2 of an @fontsource-variable
// package pinned in package.json, SIL OFL 1.1, vendored into generator/fonts with its licence by
// tools/fonts.mjs, which also measures the fallback metrics in lib/font-data.mjs. Pure.
import { FONT_DATA } from './font-data.mjs';

const SANS = { regular: ['Arial', 'ArialMT', 'Liberation Sans', 'Arimo'], bold: ['Arial Bold', 'Arial-BoldMT', 'Liberation Sans Bold', 'Arimo Bold'], generic: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' };
const SERIF = { regular: ['Times New Roman', 'TimesNewRomanPSMT', 'Liberation Serif', 'Tinos'], bold: ['Times New Roman Bold', 'TimesNewRomanPS-BoldMT', 'Liberation Serif Bold', 'Tinos Bold'], generic: 'Georgia, "Times New Roman", serif' };
const MONO = { regular: ['Courier New', 'CourierNewPSMT', 'Liberation Mono', 'Cousine'], bold: ['Courier New Bold', 'CourierNewPS-BoldMT', 'Liberation Mono Bold', 'Cousine Bold'], generic: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace' };

/** Every face a pairing can name: its package, CSS family and the local faces that stand in for it. */
export const FACES = {
  'bricolage-grotesque': { family: 'Bricolage Grotesque', like: SANS },
  'instrument-sans': { family: 'Instrument Sans', like: SANS },
  'jetbrains-mono': { family: 'JetBrains Mono', like: MONO },
  fraunces: { family: 'Fraunces', like: SERIF },
  'source-serif-4': { family: 'Source Serif 4', like: SERIF },
  'source-code-pro': { family: 'Source Code Pro', like: MONO },
  newsreader: { family: 'Newsreader', like: SERIF },
  'hanken-grotesk': { family: 'Hanken Grotesk', like: SANS },
  'martian-mono': { family: 'Martian Mono', like: MONO },
  geist: { family: 'Geist', like: SANS },
  'geist-mono': { family: 'Geist Mono', like: MONO },
  sora: { family: 'Sora', like: SANS },
  manrope: { family: 'Manrope', like: SANS },
  unbounded: { family: 'Unbounded', like: SANS },
  figtree: { family: 'Figtree', like: SANS },
  'red-hat-mono': { family: 'Red Hat Mono', like: MONO },
  syne: { family: 'Syne', like: SANS },
};

/** design `type` → [display, body, mono]. */
export const PAIRINGS = {
  bricolage: ['bricolage-grotesque', 'instrument-sans', 'jetbrains-mono'],
  fraunces: ['fraunces', 'source-serif-4', 'source-code-pro'],
  newsreader: ['newsreader', 'hanken-grotesk', 'source-code-pro'],
  martian: ['martian-mono', 'geist', 'martian-mono'],
  sora: ['sora', 'manrope', 'geist-mono'],
  unbounded: ['unbounded', 'figtree', 'red-hat-mono'],
  syne: ['syne', 'instrument-sans', 'jetbrains-mono'],
};

export const FONT_DIR = 'fonts';
const ROLES = ['fd', 'fb', 'fm'];
const fallbackName = (family) => `${family} fallback`;

/** The distinct faces of a pairing, each with its roles, file, weight range and fallback metrics. */
export function facesFor(pairing) {
  const ids = PAIRINGS[pairing];
  if (ids === undefined) throw new Error(`site_design.type: no pairing "${pairing}"`);
  return [...new Set(ids)].map((id) => {
    const data = FONT_DATA[id];
    if (data === undefined) throw new Error(`lib/font-data.mjs has no entry for ${id}: run node generator/tools/fonts.mjs`);
    return { id, ...FACES[id], ...data, roles: ROLES.filter((_, i) => ids[i] === id) };
  });
}

/**
 * @font-face rules for the faces: each web font with font-display: swap, two local fallbacks
 * resized to occupy its space (so the swap moves no text), and the --fd / --fb / --fm stacks.
 */
export function fontFaceCss(faces) {
  const web = faces.map((f) => `@font-face{font-family:"${f.family}";font-style:normal;font-display:swap;` +
    `font-weight:${f.weight};src:url(/${FONT_DIR}/${f.file}) format("woff2");unicode-range:${f.unicodeRange};}`);
  const local = faces.flatMap((f) => [['regular', 400], ['bold', 700]].map(([cut, weight]) => {
    const m = f.fallback[cut];
    return `@font-face{font-family:"${fallbackName(f.family)}";font-style:normal;font-weight:${weight};` +
      `src:${f.like[cut].map((n) => `local("${n}")`).join(',')};size-adjust:${m.size}%;ascent-override:${m.ascent}%;descent-override:${m.descent}%;line-gap-override:0%;}`;
  }));
  const stacks = faces.flatMap((f) => f.roles.map((role) => `--${role}:"${f.family}","${fallbackName(f.family)}",${f.like.generic};`));
  return [...web, ...local, `:root{${stacks.join('')}}`].join('\n');
}

/** <link rel="preload"> for the faces a page shows first: display and body always, mono with code. */
export function preloadLinks(faces, content) {
  const wanted = (f) => f.roles.includes('fd') || f.roles.includes('fb') || /<code[\s>]/.test(content);
  return faces.filter(wanted)
    .map((f) => `<link rel="preload" href="/${FONT_DIR}/${f.file}" as="font" type="font/woff2" crossorigin>`)
    .join('\n');
}

/** The licence file shipped beside the fonts for one face: "sora-OFL.txt". */
export const licenceFile = (id) => `${id}-OFL.txt`;
