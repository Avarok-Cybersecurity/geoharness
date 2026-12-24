import type { NotFoundHandling } from '../adapters/types.js';

/**
 * Fixed so deploys are reproducible; bump deliberately. It must not be newer than the workerd bundled with the
 * pinned wrangler (4.156.0 supports up to 2026-10-30): the pre-deploy Lighthouse gate serves the same config
 * with `wrangler dev`, which refuses a newer date.
 */
export const COMPATIBILITY_DATE = '2026-10-30';

export interface GeneratedWorker {
  name: string;
  outputDir: string;
  domains: string[];
  notFoundHandling: NotFoundHandling;
  /** Present when a Worker runs before the assets (negotiate fallback, probe redirects); absent: assets only. */
  script: WorkerScript | undefined;
}

/** The generated Worker entry, and the paths it runs for: every path, or only those matching the patterns. */
export interface WorkerScript { main: string; runWorkerFirst: true | string[] }

/** wrangler.json for an assets-only Worker (or the negotiate fallback) on Custom Domains. */
export function generateWranglerConfig(w: GeneratedWorker): Record<string, unknown> {
  const assets: Record<string, unknown> = {
    directory: w.outputDir,
    html_handling: 'auto-trailing-slash',
    not_found_handling: w.notFoundHandling,
  };
  const config: Record<string, unknown> = {
    name: w.name,
    compatibility_date: COMPATIBILITY_DATE,
    workers_dev: false,
    routes: w.domains.map((pattern) => ({ pattern, custom_domain: true })),
    assets,
  };
  if (w.script !== undefined) {
    config.main = w.script.main;
    assets.binding = 'ASSETS';
    assets.run_worker_first = w.script.runWorkerFirst;
  }
  return config;
}

/** What the generated Worker does before (negotiate) and after (probe redirect) asking the assets. */
export interface EntryParts { negotiateModule: string | undefined; probes: { module: string; target: string } | undefined }

export function workerEntry(parts: EntryParts): string {
  const { negotiateModule, probes } = parts;
  if (negotiateModule === undefined && probes === undefined) throw new Error('a generated Worker needs negotiation or probe redirects');
  const lines: string[] = [];
  if (negotiateModule !== undefined) lines.push(`import { negotiate, varyAccept } from ${JSON.stringify(negotiateModule)};`);
  if (probes !== undefined) lines.push(`import { probeResponse } from ${JSON.stringify(probes.module)};`, '', `const PROBE_TARGET = ${JSON.stringify(probes.target)};`);
  const assets = negotiateModule === undefined ? 'await env.ASSETS.fetch(request)' : 'varyAccept(await env.ASSETS.fetch(request))';
  const served = probes === undefined ? assets : `probeResponse(request, ${assets}, PROBE_TARGET)`;
  lines.push('', 'export default {', '  async fetch(request, env) {');
  if (negotiateModule !== undefined) lines.push('    const twin = await negotiate(request, env);', '    if (twin !== null) return twin;');
  lines.push(`    return ${served};`, '  },', '};', '');
  return lines.join('\n');
}
