// The generative background of a page: CSS gradients on one fixed, viewport-sized layer, their
// geometry drawn from the seed. Pure. FIELD_PEAK is the strongest alpha a kind paints at strength 1,
// which lib/tokens.mjs uses to find the worst backdrop text can sit on.
import { between, rgba, rng, rotate } from './colour.mjs';

export const FIELD_PEAK = { mesh: 0.85, aurora: 0.64, rays: 0.2, contour: 0.22, grid: 0.3, none: 0 };

export function field(kind, seed, t, strength) {
  const r = rng(seed), a = (h, v) => rgba(h, Math.min(1, v * strength));
  const hues = [t.brand, t.accent, rotate(t.brand, -between(r, 14, 30)), rotate(t.accent, between(r, 14, 30))];
  if (kind === 'none') return 'none';
  if (kind === 'mesh') {
    return Array.from({ length: 5 }, (_, i) => {
      const x = between(r, 0, 100), y = between(r, 0, 100), sx = between(r, 26, 44), sy = between(r, 16, 24);
      const at = (yy) => `radial-gradient(${sx}% ${sy}% at ${x}% ${yy}%, ${a(hues[i % 4], 0.62 - i * 0.06)} 0, transparent 100%) 0 0/100% 100%`;
      return [at(y), ...(y < sy ? [at(y + 100)] : y > 100 - sy ? [at(y - 100)] : [])].join(',');
    }).join(',');
  }
  if (kind === 'aurora') {
    // Vertical curtains of light.
    const n = between(r, 5, 8);
    const stops = Array.from({ length: n + 1 }, (_, i) => `${a(hues[(i + between(r, 0, 3)) % 4], i % 2 ? 0.08 : 0.3 + r() * 0.34)} ${Math.round((i / n) * 100)}%`);
    return `linear-gradient(90deg, ${stops.join(',')})`;
  }
  if (kind === 'rays') {
    const x = between(r, 8, 92), step = between(r, 5, 11);
    return `repeating-conic-gradient(from ${between(r, 0, 90)}deg at ${x}% -8%, ${a(t.brand, 0.2)} 0deg, transparent ${step}deg, ${a(t.accent, 0.12)} ${step * 2}deg, transparent ${step * 3}deg)`;
  }
  if (kind === 'contour') {
    return Array.from({ length: 3 }, (_, i) => {
      const gap = between(r, 22, 46);
      return `repeating-radial-gradient(circle at ${between(r, 0, 100)}% ${between(r, 0, 100)}%, transparent 0 ${gap}px, ${a(i ? t.brand : t.accent, 0.22)} ${gap}px ${gap + 1}px)`;
    }).join(',');
  }
  if (kind === 'grid') {
    const g = between(r, 24, 44);
    return `linear-gradient(${a(t.brand, 0.2)} 1px, transparent 1px) 0 0/${g}px ${g}px,linear-gradient(90deg, ${a(t.brand, 0.2)} 1px, transparent 1px) 0 0/${g}px ${g}px,` +
      `linear-gradient(${a(t.brand, 0.3)} 1px, transparent 1px) 0 0/${g * 5}px ${g * 5}px,linear-gradient(90deg, ${a(t.brand, 0.3)} 1px, transparent 1px) 0 0/${g * 5}px ${g * 5}px`;
  }
  throw new Error(`texture.field: unknown value ${JSON.stringify(kind)}`);
}
