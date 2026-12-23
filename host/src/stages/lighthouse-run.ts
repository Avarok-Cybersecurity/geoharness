import { join } from 'node:path';
import { asObject, asString, parseJson } from '../lib/json.js';
import { LIGHTHOUSE_REMEASURE_RUNS, LIGHTHOUSE_RUNS, lighthouseRc } from '../lib/lighthouse-rc.js';
import { lighthouseFailures, lighthouseMedians, urlsBelowMinimum, type LighthouseFailure, type LighthouseMedian } from '../lib/lighthouse-report.js';
import type { StageContext } from './context.js';
import { runTool, runToolOk } from './tools.js';

const LHCI_TIMEOUT_MS = 45 * 60 * 1000;

export interface LighthouseResult {
  passed: boolean;
  urls: string[];
  /** Report links by audited URL (temporary public storage). */
  links: Record<string, string>;
  failures: LighthouseFailure[];
  medians: LighthouseMedian[];
}

async function readLinks(ctx: StageContext, dir: string): Promise<Record<string, string>> {
  const text = await ctx.io.fs.readTextIfExists(join(dir, '.lighthouseci', 'links.json'));
  const links: Record<string, string> = {};
  if (text === undefined) return links;
  for (const [k, v] of Object.entries(asObject(parseJson(text, 'links.json'), 'links.json'))) links[k] = asString(v, k);
  return links;
}

async function readLhrs(ctx: StageContext, dir: string): Promise<unknown[]> {
  const base = join(dir, '.lighthouseci');
  if (!(await ctx.io.fs.isDirectory(base))) return [];
  const files = (await ctx.io.fs.listFiles(base)).filter((f) => /^lhr-[^/]*\.json$/.test(f));
  const out: unknown[] = [];
  for (const f of files) out.push(parseJson(await ctx.io.fs.readText(join(base, f)), f));
  return out;
}

async function writeRc(ctx: StageContext, path: string, urls: string[], blankPage: string, runs: number): Promise<string> {
  await ctx.io.fs.writeText(path, JSON.stringify(lighthouseRc(urls, blankPage, runs), null, 2));
  return path;
}

/**
 * collect (LIGHTHOUSE_RUNS per URL) → assert (median, LIGHTHOUSE_MIN_SCORES). If that fails, the URLs below a minimum
 * in any run are collected LIGHTHOUSE_REMEASURE_RUNS more times (additive, once) and assert judges every run again.
 * Then upload.
 */
export async function runLighthouse(ctx: StageContext, urls: string[], label: string): Promise<LighthouseResult> {
  const blankPage = urls[0];
  if (blankPage === undefined) throw new Error('runLighthouse needs at least one URL to audit');
  const dir = await ctx.io.fs.makeTempDir(ctx.inputs.stateDir, `lhci-${label}-`);
  const rc = await writeRc(ctx, join(dir, 'lighthouserc.json'), urls, blankPage, LIGHTHOUSE_RUNS);
  // lhci runs in a temp dir that is not a git checkout; upload needs the commit, so it is given explicitly.
  const run = { cwd: dir, env: { LHCI_BUILD_CONTEXT__CURRENT_HASH: ctx.inputs.buildId }, timeoutMs: LHCI_TIMEOUT_MS };
  await runToolOk(ctx, 'lhci', ['collect', `--config=${rc}`], run);
  let assert = await runTool(ctx, 'lhci', ['assert', `--config=${rc}`], run);
  const again = assert.code === 0 ? [] : urlsBelowMinimum(await readLhrs(ctx, dir));
  if (again.length > 0) {
    ctx.io.log.info(`lighthouse: measuring ${again.length} URL(s) below a minimum ${LIGHTHOUSE_REMEASURE_RUNS} more times; the median of all ${LIGHTHOUSE_RUNS + LIGHTHOUSE_REMEASURE_RUNS} runs decides`);
    const more = await writeRc(ctx, join(dir, 'lighthouserc-remeasure.json'), again, blankPage, LIGHTHOUSE_REMEASURE_RUNS);
    await runToolOk(ctx, 'lhci', ['collect', '--additive', `--config=${more}`], run);
    assert = await runTool(ctx, 'lhci', ['assert', `--config=${rc}`], run);
  }
  await runToolOk(ctx, 'lhci', ['upload', `--config=${rc}`], run);
  const lhrs = await readLhrs(ctx, dir);
  return { passed: assert.code === 0, urls, links: await readLinks(ctx, dir), failures: lighthouseFailures(lhrs), medians: lighthouseMedians(lhrs) };
}

/** One line per failing category, with the audits behind it, for error messages. */
export function describeFailures(r: LighthouseResult): string {
  if (r.failures.length === 0) return 'see the report links';
  return r.failures
    .map((f) => `${f.url} ${f.category} ${f.score}${f.audits.length === 0 ? '' : ` — ${f.audits.join('; ')}`}`)
    .join('\n  - ');
}
