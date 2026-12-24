// The one inline stylesheet of a site: both themes' tokens (measured for contrast), shape, the
// font faces, the shared rules, then the template's own. Pure.
import { fontFaceCss } from './fonts.mjs';
import { THEMES, assertContrast, paletteCss, shapeCss } from './tokens.mjs';
import { BASE, DOCS, PROSE } from './css.mjs';
import { templateFor } from './templates/index.mjs';

export const grainFile = (design) => `grain-${design.seed}.png`;

/** `host` names the site in the leading comment. Throws when a palette pair misses its contrast. */
export function themeCss({ host, design, faces }) {
  const template = templateFor(design);
  const tuned = Object.fromEntries(THEMES.map((theme) => {
    const { tokens, surfaces } = template.tune(design, theme);
    assertContrast(tokens, surfaces, `site_design.palette (${theme} theme)`);
    return [theme, tokens];
  }));
  return {
    themeColor: { light: tuned.light.bg, dark: tuned.dark.bg },
    css: `/* ${host}: template ${design.template}, seed ${design.seed}. Inlined into every page; the CSP allows only its hash. */
${paletteCss(tuned)}
${shapeCss(design, `/${grainFile(design)}`)}
${fontFaceCss(faces)}
${BASE}${PROSE}${DOCS}${template.css(design)}`,
  };
}
