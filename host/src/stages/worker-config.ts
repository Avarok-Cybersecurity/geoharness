import { isAbsolute, join } from 'node:path';
import { readRepoWranglerConfig } from '../lib/wrangler-config.js';
import { probeRoutes } from '../../../edge/probes.mjs';
import { generateWranglerConfig, workerEntry, type WorkerScript } from '../lib/wrangler-generate.js';
import { need, type StageContext } from './context.js';

/** The wrangler config a workers deploy uses — and, unchanged, the pre-deploy local server. */
export interface WorkerConfig {
  /** Absolute path of the config file. */
  file: string;
  /** The Worker's name; undefined only when a repo-owned config does not state one. */
  workerName: string | undefined;
  repoOwned: boolean;
}

/**
 * The repo's own wrangler config when it has one, else the generated Worker: assets only, or with a script in front
 * for the negotiate fallback (every path, when preflight found no zone access) and probe redirects (probe paths).
 */
export async function workerConfig(ctx: StageContext, stage: string, o: { routes: boolean }): Promise<WorkerConfig> {
  const built = need(ctx.state, 'build', stage);
  const { sitePath, stateDir, projectName, domains } = ctx.inputs;
  if (built.repoWranglerConfig !== undefined) {
    const repo = await readRepoWranglerConfig(ctx.io, sitePath);
    const file = isAbsolute(built.repoWranglerConfig) ? built.repoWranglerConfig : join(sitePath, built.repoWranglerConfig);
    if (ctx.inputs.probeRedirect !== undefined) {
      throw new Error('probe-redirect works only with the Worker GeoHarness generates; this repo owns its wrangler config. ' +
        'Call probeResponse from edge/probes.mjs in your Worker and set probe-redirect to "off".');
    }
    return { file, workerName: repo?.name, repoOwned: true };
  }
  const negotiate = ctx.state.access?.negotiation === 'negotiate-worker';
  const target = ctx.inputs.probeRedirect;
  if (target !== undefined && built.notFoundHandling === 'single-page-application') {
    throw new Error('probe-redirect needs a site whose unknown paths answer 404; a single-page application answers 200 ' +
      'for every path, so no probe would be redirected. Set probe-redirect to "off".');
  }
  let script: WorkerScript | undefined;
  if (negotiate || target !== undefined) {
    const main = join(stateDir, 'worker-entry.mjs');
    await ctx.io.fs.writeText(main, workerEntry({
      negotiateModule: negotiate ? join(ctx.edgeDir, 'negotiate.mjs') : undefined,
      probes: target === undefined ? undefined : { module: join(ctx.edgeDir, 'probes.mjs'), target },
    }));
    script = { main, runWorkerFirst: negotiate ? true : probeRoutes() };
  }
  // Without routes: the upload that precedes a DNS takeover, which binds the domains itself.
  const config = generateWranglerConfig({ name: projectName, outputDir: built.outputDir, domains: o.routes ? domains : [], notFoundHandling: built.notFoundHandling, script });
  const file = join(stateDir, o.routes ? 'wrangler.json' : 'wrangler-upload.json');
  await ctx.io.fs.writeText(file, `${JSON.stringify(config, null, 2)}\n`);
  return { file, workerName: projectName, repoOwned: false };
}
