// The templates a design can name (site_design.template). Each one is its own layout grammar and
// exports the same four things:
//   tune(design, theme) → { tokens, surfaces }  the theme's custom properties, and every opaque colour its text can sit on
//   css(design) → string                        its layout and the look of `.panel`
//   frame(site, inner) → string                 the page around `inner`: header, footer, background layers
//   home(site) → string                         the home page's <main>
import * as aurora from './aurora.mjs';
import * as reeded from './reeded.mjs';
import * as gazette from './gazette.mjs';
import * as blueprint from './blueprint.mjs';
import { TEMPLATE_IDS } from '../design.mjs';

const TEMPLATES = { aurora, reeded, gazette, blueprint };

export function templateFor(design) {
  const template = TEMPLATES[design.template];
  if (template === undefined) throw new Error(`site_design.template: no template "${design.template}" (known: ${TEMPLATE_IDS.join(', ')})`);
  return template;
}
