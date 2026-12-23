import type { LiveObservation, LiveRequest } from '../core/types-index.js';
import type { HostIO, HttpResponse } from '../io/types.js';
import { describeError } from '../lib/errors.js';
import { buildMetaContent } from '../lib/gate.js';
import { BODY_PREFIX_CHARS } from '../core/types.js';

export const LIVE_TIMEOUT_MS = 20_000;
/**
 * How much of each body's start and end the core sees: enough for frontmatter, head metadata and the first
 * window of text, and for scripts the edge injects before </body>. The core owns the number (its static audit
 * checks that every page's build meta falls inside it); this is the generated copy.
 */
export { BODY_PREFIX_CHARS } from '../core/types.js';
/**
 * A live request that throws (a reset or refused connection, a timeout; not an HTTP status) is tried this many
 * times in all, LIVE_RETRY_DELAY_MS apart. A runner's network blips: one reset on one of the plan's requests
 * killed a deploy's verification (run 44603425106) while the same plan, re-run, answered 200 throughout. Three
 * tries ride out a blip; a site that is really unreachable still fails within seconds of its timeouts.
 */
export const LIVE_ATTEMPTS = 3;
export const LIVE_RETRY_DELAY_MS = 2_000;

/** Fetches one planned request without following redirects, so the observed status is the real one. */
export async function observe(io: HostIO, req: LiveRequest): Promise<LiveObservation> {
  const res = await requestWithRetry(io, req);
  const headers: Record<string, string> = {};
  for (const [k, v] of Object.entries(res.headers)) headers[k.toLowerCase()] = v;
  return { url: req.url, userAgent: req.userAgent, accept: req.accept, status: res.status, headers,
    bodyPrefix: res.body.slice(0, BODY_PREFIX_CHARS), bodySuffix: res.body.slice(-BODY_PREFIX_CHARS) };
}

function requestWithRetry(io: HostIO, req: LiveRequest): Promise<HttpResponse> {
  return getWithRetry(io, req.url, { 'user-agent': req.userAgent, accept: req.accept }, `${req.userAgent}, Accept: ${req.accept}`);
}

/** GET without following redirects; a thrown request is retried LIVE_ATTEMPTS times in all. */
export async function getWithRetry(io: HostIO, url: string, headers: Record<string, string>, label: string): Promise<HttpResponse> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await io.http.request({ method: 'GET', url, headers, timeoutMs: LIVE_TIMEOUT_MS, redirect: 'manual' });
    } catch (e) {
      const what = `GET ${url} (${label}): ${describeError(e)}`;
      if (attempt >= LIVE_ATTEMPTS) throw new Error(`${what} (${attempt} attempts)`, { cause: e });
      io.log.warn(`attempt ${attempt} of ${LIVE_ATTEMPTS} failed, retrying in ${LIVE_RETRY_DELAY_MS / 1000}s: ${what}`);
      await io.clock.sleep(LIVE_RETRY_DELAY_MS);
    }
  }
}

export interface PollOptions {
  requests: readonly LiveRequest[];
  buildId: string;
  intervalMs: number;
  timeoutMs: number;
  /** Consecutive rounds, `intervalMs` apart, in which every request must serve the build. */
  steadyRounds: number;
}

/**
 * Waits until every planned request that expects the build meta serves the deployed build in `steadyRounds`
 * consecutive rounds, within a bounded time. It sends those requests exactly as `observe` will (same URL, user agent
 * and Accept, redirects not followed), so it waits on the copy the check reads. One fresh answer is not enough:
 * while a new version propagates, the edge answers the same request with the new build and then the previous one
 * (heapdex run 51402146040: the poll saw the new build at once, and the audit's identical request for `/` two
 * seconds later got the previous one, so the deploy rolled back).
 */
export async function waitForBuild(io: HostIO, o: PollOptions): Promise<void> {
  if (o.requests.length === 0) throw new Error('the live check plan has no request that expects the build meta');
  if (!Number.isInteger(o.steadyRounds) || o.steadyRounds < 1) throw new Error(`steadyRounds must be a positive integer, got ${o.steadyRounds}`);
  const deadline = io.clock.nowMs() + o.timeoutMs;
  let steady = 0;
  for (;;) {
    const pending = await staleRequests(io, o);
    steady = pending.length === 0 ? steady + 1 : 0;
    if (steady >= o.steadyRounds) return;
    const state = pending.length === 0 ? `served in ${steady} of ${o.steadyRounds} consecutive rounds` : pending.join('; ');
    if (io.clock.nowMs() + o.intervalMs > deadline) {
      throw new Error(`live site never served build ${o.buildId} steadily (${o.steadyRounds} consecutive rounds ${o.intervalMs / 1000}s apart) within ${o.timeoutMs / 1000}s (last: ${state})`);
    }
    io.log.info(`waiting for build ${o.buildId.slice(0, 12)} (${state})`);
    await io.clock.sleep(o.intervalMs);
  }
}

/** One round: each build request that did not serve the build, with what it served instead. */
async function staleRequests(io: HostIO, o: PollOptions): Promise<string[]> {
  const pending: string[] = [];
  for (const req of o.requests) {
    try {
      const r = await io.http.request({
        method: 'GET', url: req.url, headers: { 'user-agent': req.userAgent, accept: req.accept },
        timeoutMs: LIVE_TIMEOUT_MS, redirect: 'manual',
      });
      const seen = buildMetaContent(r.body);
      if (r.status !== 200 || seen !== o.buildId) pending.push(`${req.url}: HTTP ${r.status}, build meta ${seen ?? 'absent'}`);
    } catch (e) {
      pending.push(`${req.url}: ${describeError(e)}`);
    }
  }
  return pending;
}
