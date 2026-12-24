import type { HttpResponse } from '../io/types.js';
import { describeError } from '../lib/errors.js';
import { need, type StageContext } from './context.js';

/** A path every scanner probes and no static site serves (edge/probes.mjs lists it). */
export const LIVE_PROBE_PATH = '/.env';
/** Attempts, 10 s apart: an edge still serving the previous version (no probe Worker) answers 404 for a moment. */
const ATTEMPTS = 3;
const RETRY_MS = 10_000;

/** A path no site serves, from the build id so that the check needs no randomness. */
export function notFoundPath(buildId: string): string {
  return `/geoharness-not-found-${buildId.slice(0, 12)}`;
}

/** Why the probe answer is wrong; undefined when it is the 302 to `target`, marked noindex. */
export function probeProblem(res: HttpResponse, target: string): string | undefined {
  if (res.status !== 302) return `answered HTTP ${res.status}, expected a 302 to ${target}`;
  if (res.headers.location !== target) return `redirected to ${String(res.headers.location)}, expected ${target}`;
  if (res.headers['x-robots-tag'] !== 'noindex') return `the redirect lacks X-Robots-Tag: noindex (got ${String(res.headers['x-robots-tag'])})`;
  return undefined;
}

/** Why an unknown path's answer is wrong; undefined when it is a real 404 (no redirect: no soft 404). */
export function notFoundProblem(res: HttpResponse): string | undefined {
  return res.status === 404 ? undefined : `answered HTTP ${res.status}${res.headers.location === undefined ? '' : ` to ${res.headers.location}`}, expected 404`;
}

/**
 * The check `probes.served` against `origin`: a probe path answers the 302 to probe-redirect (noindex) and an unknown
 * path still answers 404. It runs before deploy on the local server and after deploy on the live site; nothing to
 * check when the site set probe-redirect to off.
 */
export async function probeFailures(ctx: StageContext, origin: string): Promise<string[]> {
  const target = ctx.inputs.probeRedirect;
  if (target === undefined) return [];
  const get = (path: string) => ctx.io.http.request({ method: 'GET', url: `${origin}${path}`, headers: {}, timeoutMs: 30_000, redirect: 'manual' });
  const checks: [string, (r: HttpResponse) => string | undefined][] = [
    [LIVE_PROBE_PATH, (r) => probeProblem(r, target)],
    [notFoundPath(ctx.inputs.buildId), notFoundProblem],
  ];
  const failures: string[] = [];
  for (const [path, judge] of checks) {
    let problem: string | undefined;
    for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
      try {
        problem = judge(await get(path));
      } catch (e) {
        problem = describeError(e);
      }
      if (problem === undefined) break;
      if (attempt < ATTEMPTS) await ctx.io.clock.sleep(RETRY_MS);
    }
    if (problem !== undefined) failures.push(`probes.served ${origin}${path}: ${problem}`);
  }
  return failures;
}

/** `probes.served` on the live site, after deploy. */
export async function servedProbeFailures(ctx: StageContext): Promise<string[]> {
  return probeFailures(ctx, need(ctx.state, 'config', 'verify').site.origin);
}
