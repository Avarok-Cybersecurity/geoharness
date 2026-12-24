// The colours of a site in one theme, derived from the design's palette, and the contrast they
// must hold. Pure. A project brings an accent and a brand hue for each theme and a neutral
// family; everything text is drawn in is derived from those against the worst surface it can sit
// on, and assertContrast measures the result so a palette that cannot work stops the build.
import { contrast, mix, onColor, over, rgba, rotate } from './colour.mjs';
import { FIELD_PEAK } from './field.mjs';

export const THEMES = ['light', 'dark'];
const NEUTRAL = {
  cool: { light: ['#f3f5f9', '#0e1420'], dark: ['#0a0d14', '#eef1f7'] },
  warm: { light: ['#f6f1e7', '#1c1710'], dark: ['#12100c', '#f3ede0'] },
};
// WCAG ratios: body text on a plain ground, and any text on any surface.
export const BODY = 7, TEXT = 4.5, SHAPE = 3;
const HUE_SWING = [0, 14, 30];

export const RADIUS = { sharp: [0, 0, 0], soft: [8, 14, 6], round: [18, 28, 999] };
export const BORDER = { none: '0px', hairline: '1px', strong: '2px' };
export const DENSITY = { compact: 0.78, regular: 1, airy: 1.28 };
export const GRAIN = { none: [0, 128], fine: [0.28, 128], coarse: [0.42, 168] };
export const BLUR = { low: 8, mid: 20, high: 38 };

/** The colours the field can put behind text at `strength`: the ground under each hue at its peak. */
export function fieldBackdrops(t, design, strength) {
  const peak = Math.min(1, FIELD_PEAK[design.texture.field] * strength);
  if (peak === 0) return [t.bg];
  const hues = HUE_SWING.flatMap((d) => [rotate(t.brand, -d), rotate(t.accent, d)]);
  return [t.bg, ...hues.map((h) => over(h, peak, t.bg))];
}

/** `colour` moved toward `ink` just far enough to reach `target` on every surface. */
export function legible(colour, ink, surfaces, target) {
  for (let step = 0; step <= 1.0001; step += 0.04) {
    const c = mix(colour, ink, Math.min(1, step));
    if (surfaces.every((s) => contrast(c, s) >= target)) return c;
  }
  return ink;
}

/** The ink moved toward the ground as far as `onGround` on the ground and `onAny` on every surface allow. */
function tone(ink, bg, surfaces, onGround, onAny) {
  for (let step = 0.6; step > 0; step -= 0.02) {
    const c = mix(ink, bg, step);
    if (contrast(c, bg) >= onGround && surfaces.every((s) => contrast(c, s) >= onAny)) return c;
  }
  return ink;
}

/**
 * The tokens every template starts from. `surfaces` are the opaque colours text can sit on
 * besides the ground (a template passes its panels over its field); `ground` overrides the
 * neutral family's ground and ink (blueprint's drawing sheet).
 */
export function baseTokens(design, theme, { surfaces, ground }) {
  const [bg, ink] = ground ?? NEUTRAL[design.palette.neutral][theme];
  const accent = design.palette.accent[theme], brand = design.palette.brand[theme], dark = theme === 'dark';
  const code = dark ? mix(bg, '#000000', 0.35) : mix(bg, '#ffffff', 0.55);
  const all = [bg, code, ...surfaces];
  return {
    bg, ink, accent, brand, onAccent: onColor(accent),
    'accent-ink': legible(accent, ink, all, TEXT), 'brand-ink': legible(brand, ink, all, TEXT),
    muted: tone(ink, bg, all, BODY + 0.2, TEXT + 0.1), faint: tone(ink, bg, all, TEXT + 0.3, TEXT),
    line: rgba(ink, dark ? 0.16 : 0.14), line2: rgba(ink, dark ? 0.3 : 0.28),
    surface: dark ? mix(bg, '#ffffff', 0.06) : mix(bg, '#ffffff', 0.7), 'surface-solid': dark ? mix(bg, '#ffffff', 0.08) : '#ffffff', code,
    del: legible(dark ? '#ff9db0' : '#a8123e', ink, all, TEXT), str: legible(dark ? '#f6cf8a' : '#7a4d00', ink, all, TEXT),
    track: rgba(ink, dark ? 0.12 : 0.1), other: rgba(ink, dark ? 0.42 : 0.4),
  };
}

/**
 * Every pair that must hold, measured. `where` names the design input to change. Throws one error
 * listing each failing pair with its ratio.
 */
export function assertContrast(t, surfaces, where) {
  const failures = [];
  const need = (fg, bg, min, what) => {
    const ratio = contrast(t[fg] ?? fg, bg);
    if (ratio < min) failures.push(`${where}: ${what} is ${ratio.toFixed(2)}:1, needs ${min}:1`);
  };
  need('ink', t.bg, BODY, 'text on the page');
  need('onAccent', t.accent, TEXT, 'text on the accent (palette.accent is too mid-toned for black or white text)');
  need('accent', t.bg, SHAPE, 'the accent against the page (palette.accent is too close to the ground)');
  for (const s of [t.bg, t.code, ...surfaces]) {
    for (const fg of ['ink', 'muted', 'faint', 'accent-ink', 'brand-ink', 'del', 'str']) need(fg, s, TEXT, `${fg} on ${s}`);
  }
  if (failures.length > 0) throw new Error(`contrast:\n  ${failures.join('\n  ')}`);
}

const decls = (t) => Object.entries(t).map(([k, v]) => `--${k}:${v};`).join('');

/**
 * Both themes as custom properties. `mode` auto follows the OS until the visitor chooses; light
 * or dark is the theme a first visit gets (the head script applies it; without script the OS decides).
 */
export function paletteCss(tokens) {
  const dark = `${decls(tokens.dark)}color-scheme:dark;--show-light:none;--show-dark:inline;`;
  return [
    `:root{${decls(tokens.light)}color-scheme:light;--show-light:inline;--show-dark:none;}`,
    `@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){${dark}}}`,
    `:root[data-theme="dark"]{${dark}}`,
  ].join('\n');
}

/** Shape, density and grain as custom properties, shared by every template. */
export function shapeCss(design, grainUrl) {
  const [r1, r2, r3] = RADIUS[design.shape.radius], [go, gs] = GRAIN[design.texture.grain];
  return `:root{--r1:${r1}px;--r2:${r2}px;--r3:${r3}px;--bw:${BORDER[design.shape.border]};--d:${DENSITY[design.density]};--grain:url(${grainUrl});--grain-o:${go};--grain-s:${gs}px;}`;
}

/** A glass tint over each backdrop: the opaque colours text on a glass panel can sit on. */
export const glassOver = (backdrops, [tint, alpha]) => backdrops.map((b) => over(tint, alpha, b));

/**
 * The strongest field, at or below `wanted`, on which `ink` still reads on every backdrop and
 * every panel over it (`panels(backdrops)` gives the template's surfaces).
 */
export function fieldStrength(t, design, wanted, panels) {
  for (let s = wanted; s > 0.05; s *= 0.9) {
    const back = fieldBackdrops(t, design, s);
    if ([...back, ...panels(back)].every((c) => contrast(t.ink, c) >= TEXT + 0.6)) return s;
  }
  return 0;
}
