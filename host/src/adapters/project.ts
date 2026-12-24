import { join } from 'node:path';
import type { Adapter, AdapterOptions, GeneratorPaths } from './types.js';
import { pagesFromOutput } from './pages.js';
import { assertBuilt, outputDirWithin, requireOutputDir, runStep } from './shared.js';

/** The file whose presence marks a repository as a project site: its entry in the portfolio's source of truth. */
export const SITE_JSON = '.avarok/site.json';
const REFRESH = 'refresh.toml';

/**
 * A project site: GeoHarness's own generator (generator/, shipped as dist/generator.mjs) builds it from the
 * repository's README.md, docs, manifest, refresh.toml and .avarok/site.json, in the template site.json names.
 * The repository carries no copy of the generator and installs nothing.
 */
export function projectAdapter(opts: AdapterOptions & { generator: GeneratorPaths }): Adapter {
  return {
    id: 'project',
    async detect(dir, io) {
      const found = [];
      for (const file of [SITE_JSON, REFRESH]) if (await io.fs.exists(join(dir, file))) found.push(file);
      return found.length === 2 ? { confidence: 0.9, evidence: found.map((f) => `${f} exists`) } : { confidence: 0, evidence: [] };
    },
    async build(ctx) {
      const outputDir = outputDirWithin(ctx.siteDir, requireOutputDir('project', opts.outputDir));
      await runStep(ctx.io, ctx.siteDir, [process.execPath, opts.generator.script, '--root', ctx.siteDir, '--out', outputDir, '--fonts', opts.generator.fonts]);
      await assertBuilt(ctx.io, outputDir);
      return { outputDir, notFoundHandling: '404-page' };
    },
    pages: (outputDir, io) => pagesFromOutput(outputDir, io, { siteDir: opts.siteDir, markdownRoot: undefined }),
  };
}
