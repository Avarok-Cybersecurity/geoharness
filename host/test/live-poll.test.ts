import { describe, expect, it } from 'vitest';
import type { LiveRequest } from '../src/core/types-index.js';
import type { Http, HttpRequest } from '../src/io/types.js';
import { waitForBuild } from '../src/stages/live.js';
import { VERIFY_POLL } from '../src/stages/verify.js';
import { noHttp, testIO } from './helpers/io.js';

const BUILD = 'abcdef0123456789abcdef0123456789abcdef01';
const HOME: LiveRequest = {
  url: 'https://geo.example.com/', userAgent: 'GeoHarness-LiveCheck', accept: 'text/html',
  expect: { status: 200, bodyIncludes: `<meta name="build" content="${BUILD}">` },
};
const page = (build: string) => `<!doctype html><html><head><meta name="build" content="${build}"></head><body></body></html>`;

/** Answers the home page with the builds in `script`, one per request, repeating the last; records each request. */
function scripted(script: readonly string[]): Http & { seen: HttpRequest[] } {
  const seen: HttpRequest[] = [];
  return {
    ...noHttp,
    seen,
    request(req) {
      seen.push(req);
      const build = script[Math.min(seen.length, script.length) - 1] ?? 'previous';
      return Promise.resolve({ status: 200, headers: { 'content-type': 'text/html' }, body: page(build) });
    },
  };
}

const opts = { requests: [HOME], buildId: BUILD, ...VERIFY_POLL };

describe('waitForBuild', () => {
  it('a fresh answer followed by a stale one restarts the count: it returns only once the build is steady', async () => {
    const http = scripted([BUILD, 'previous', BUILD, BUILD, BUILD]);
    const io = testIO({ http, env: {} });
    await waitForBuild(io, opts);
    expect(http.seen).toHaveLength(5);
    expect(io.slept).toEqual([VERIFY_POLL.intervalMs, VERIFY_POLL.intervalMs, VERIFY_POLL.intervalMs, VERIFY_POLL.intervalMs]);
    expect(io.log.lines[1]).toContain('https://geo.example.com/: HTTP 200, build meta previous');
  });

  it('sends the planned request as the live check does: same URL and headers, no query string, no redirects', async () => {
    const http = scripted([BUILD]);
    await waitForBuild(testIO({ http, env: {} }), opts);
    expect(http.seen[0]).toMatchObject({ method: 'GET', url: HOME.url, redirect: 'manual', headers: { 'user-agent': HOME.userAgent, accept: HOME.accept } });
  });

  it('a site that never serves the build fails within the bound', async () => {
    const http = scripted(['previous']);
    const io = testIO({ http, env: {} });
    await expect(waitForBuild(io, opts)).rejects.toThrow(/never served build abcdef0123456789abcdef0123456789abcdef01 steadily .*within 300s \(last: https:\/\/geo\.example\.com\/: HTTP 200, build meta previous\)/);
    expect(http.seen.length).toBe(VERIFY_POLL.timeoutMs / VERIFY_POLL.intervalMs + 1);
  });

  it('a site that keeps flipping between builds is not steady and fails too', async () => {
    const flips = Array.from({ length: 100 }, (_, i) => (i % 2 === 0 ? BUILD : 'previous'));
    await expect(waitForBuild(testIO({ http: scripted(flips), env: {} }), opts)).rejects.toThrow(/never served build .* steadily/);
  });

  it('refuses a plan with no build request and a non-positive round count', async () => {
    const io = testIO({ http: noHttp, env: {} });
    await expect(waitForBuild(io, { ...opts, requests: [] })).rejects.toThrow(/no request that expects the build meta/);
    await expect(waitForBuild(io, { ...opts, steadyRounds: 0 })).rejects.toThrow(/steadyRounds must be a positive integer/);
  });
});
