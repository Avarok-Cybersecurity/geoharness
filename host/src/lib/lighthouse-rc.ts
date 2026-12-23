import { parseSitemap } from './sitemap.js';

export const LIGHTHOUSE_RUNS = 3;
export const LIGHTHOUSE_CATEGORIES = ['performance', 'accessibility', 'best-practices', 'seo'] as const;
export type LighthouseCategory = (typeof LIGHTHOUSE_CATEGORIES)[number];

/**
 * The median score each category must reach (0–1). Performance is 0.99, not 1: on GitHub-hosted runners an
 * unchanged page scores 99 in about one run in six (simulated FCP and TBT shift with the runner), so a median of a
 * few runs cannot tell 99 from 100. Accessibility, best practices and SEO did not vary. Measurements: CHANGELOG.
 */
export const LIGHTHOUSE_MIN_SCORES: Readonly<Record<LighthouseCategory, number>> = {
  performance: 0.99, accessibility: 1, 'best-practices': 1, seo: 1,
};

/**
 * More runs for each URL that missed a minimum in any of its first LIGHTHOUSE_RUNS, once, when the gate would fail.
 * The verdict is the median of all LIGHTHOUSE_RUNS + LIGHTHOUSE_REMEASURE_RUNS runs, the first ones included, so a
 * page below its minimum in most runs still fails.
 */
export const LIGHTHOUSE_REMEASURE_RUNS = 6;

const pct = (s: number): number => Math.round(s * 100);
/** How the gate judges a URL, for messages. */
export const LIGHTHOUSE_RULE = `${LIGHTHOUSE_CATEGORIES.map((c) => `${c} ${pct(LIGHTHOUSE_MIN_SCORES[c])}`).join(', ')}; `
  + `median of ${LIGHTHOUSE_RUNS} runs, and of ${LIGHTHOUSE_RUNS + LIGHTHOUSE_REMEASURE_RUNS} for a URL measured `
  + `${LIGHTHOUSE_REMEASURE_RUNS} more times after missing a minimum`;

/**
 * The first `max` sitemap paths that are `pageRoutes` (the pages GeoHarness processed), in sitemap order, on
 * `origin` (the local server before deploy, the live site after). A sitemap may list llms.txt or excluded routes;
 * Lighthouse refuses anything that is not HTML.
 */
export function lighthouseUrls(sitemapXml: string, pageRoutes: readonly string[], origin: string, max: number): string[] {
  const pages = new Set(pageRoutes);
  return parseSitemap(sitemapXml)
    .map((e) => new URL(e.loc).pathname)
    .filter((path) => pages.has(path))
    .slice(0, max)
    .map((path) => `${origin}${path}`);
}

/**
 * lighthouserc for `runs` runs of each of `urls`, served by someone else (wrangler dev locally, Cloudflare live):
 * lhci's own static server ignores _headers, html_handling and not_found handling, so it never audits what
 * production serves.
 *
 * Each run starts from `blankPage`, the first audited page, instead of about:blank. A page sent with
 * Cross-Origin-Opener-Policy cannot share a browsing context group with about:blank, so Chrome commits it in a
 * fresh renderer; on a loaded runner that renderer can emit the page's navigationStart before it joins the
 * trace, and Lighthouse fails the run with NO_NAVSTART. Starting from a same-origin HTML page of the same site
 * (same COOP) keeps the audited navigation in the renderer the trace already covers. It must be HTML: a text
 * document makes Chrome request /favicon.ico, whose 404 lands in the audited console log.
 */
export function lighthouseRc(urls: string[], blankPage: string, runs: number): unknown {
  if (urls.length === 0) throw new Error('lighthouseRc needs at least one URL to audit');
  return {
    ci: {
      collect: { url: urls, numberOfRuns: runs, settings: { blankPage } },
      assert: {
        assertions: Object.fromEntries(LIGHTHOUSE_CATEGORIES.map((c) => [
          `categories:${c}`, ['error', { minScore: LIGHTHOUSE_MIN_SCORES[c], aggregationMethod: 'median-run' }],
        ])),
      },
      upload: { target: 'temporary-public-storage' },
    },
  };
}
