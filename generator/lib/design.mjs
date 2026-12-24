// The site design block (.avarok/site.json `site_design`): which template draws the site and every
// parameter it takes. Pure. Every key is required; an unknown key or value is an error naming its
// dotted path; nothing has a default.
import { oneOf, table } from './config.mjs';

export const TEMPLATE_IDS = ['aurora', 'reeded', 'gazette', 'blueprint'];
/** Templates whose panels are glass: they require the `glass` table, the others refuse it. */
export const GLASS_TEMPLATES = ['aurora', 'reeded'];
export const PAIRING_IDS = ['bricolage', 'fraunces', 'newsreader', 'martian', 'sora', 'unbounded', 'syne'];

const seed = (v) => (Number.isInteger(v) && v >= 0 && v <= 4294967295 ? undefined : 'must be an integer from 0 to 4294967295');
const colour = (v) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? undefined : 'must be a #rrggbb colour');
const pair = table({ light: colour, dark: colour });

export const GLASS = table({
  blur: oneOf('low', 'mid', 'high'),
  tint: oneOf('clear', 'milk', 'smoke'),
  pattern: oneOf('plain', 'reeded', 'frosted'),
});

export const DESIGN = {
  template: oneOf(...TEMPLATE_IDS),
  seed,
  mode: oneOf('auto', 'light', 'dark'),
  palette: table({ accent: pair, brand: pair, neutral: oneOf('cool', 'warm') }),
  type: oneOf(...PAIRING_IDS),
  hero: oneOf('chart', 'code', 'number', 'logo'),
  texture: table({ grain: oneOf('none', 'fine', 'coarse'), field: oneOf('mesh', 'aurora', 'contour', 'grid', 'rays', 'none') }),
  // Checked by glassRule: which templates take it is not a property of the key alone.
  glass: { optional: true, ...GLASS },
  shape: table({ radius: oneOf('sharp', 'soft', 'round'), border: oneOf('none', 'hairline', 'strong') }),
  density: oneOf('compact', 'regular', 'airy'),
  motion: oneOf('none', 'subtle', 'lively'),
};

/** `glass` is required by the glass templates and refused by the others. */
export function glassRule(design, path) {
  if (!TEMPLATE_IDS.includes(design.template)) return [];
  const isGlass = GLASS_TEMPLATES.includes(design.template);
  if (isGlass && design.glass === undefined) return [`${path}.glass: required by template "${design.template}"`];
  if (!isGlass && design.glass !== undefined) return [`${path}.glass: not allowed for template "${design.template}" (only ${GLASS_TEMPLATES.join(', ')} take it)`];
  return [];
}
