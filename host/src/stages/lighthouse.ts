import { join } from 'node:path';
import { LIGHTHOUSE_RULE, lighthouseUrls } from '../lib/lighthouse-rc.js';
import { need, type StageContext } from './context.js';
import { withLocalServer } from './local-server.js';
import { describeFailures, runLighthouse } from './lighthouse-run.js';
import { probeFailures } from './probes-live.js';

/** The sitemap's first `lighthouse-max-urls` processed pages, on `origin`. */
export async function auditedUrls(ctx: StageContext, origin: string): Promise<string[]> {
  const { outputDir } = need(ctx.state, 'build', 'lighthouse');
  const { pages } = need(ctx.state, 'processed', 'lighthouse');
  const sitemap = await ctx.io.fs.readText(join(outputDir, 'sitemap.xml'));
  const max = ctx.inputs.lighthouseMaxUrls;
  if (max === undefined) throw new Error('lighthouse-max-urls is required when lighthouse is true');
  const urls = lighthouseUrls(sitemap, pages.map((p) => p.route), origin, max);
  if (urls.length === 0) throw new Error('sitemap.xml lists none of the processed pages, so Lighthouse has no URL to audit');
  return urls;
}

/**
 * Pre-deploy gate: Lighthouse against the processed output served by wrangler locally, with the deploy's own
 * config, so headers (CSP included), redirects and 404 handling are what production will serve. `probes.served` runs
 * on the same server first.
 */
export async function lighthouseStage(ctx: StageContext): Promise<void> {
  if (!ctx.inputs.lighthouse) {
    ctx.io.log.info('lighthouse: false — Lighthouse gate skipped');
    ctx.state.lighthouse = { skipped: true, urls: [], links: {}, failures: [], medians: [] };
    return;
  }
  const paths = await auditedUrls(ctx, '');
  const { result, probes } = await withLocalServer(ctx, paths[0] ?? '/', async (origin) => ({
    probes: await probeFailures(ctx, origin),
    result: await runLighthouse(ctx, paths.map((p) => `${origin}${p}`), 'local'),
  }));
  if (probes.length > 0) throw new Error(`probe redirects are wrong on the local server:\n  - ${probes.join('\n  - ')}`);
  ctx.state.lighthouse = { skipped: false, urls: result.urls, links: result.links, failures: result.failures, medians: result.medians };
  if (!result.passed) {
    throw new Error(`Lighthouse gate failed: every category must reach its minimum (${LIGHTHOUSE_RULE}):\n  - ${describeFailures(result)}`);
  }
}
