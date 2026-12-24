// Probe redirects on the host side: the generated Worker and wrangler config, and the live check `probes.served`.
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { probeRoutes } from '../../edge/probes.mjs';
import type { Http, HttpRequest, HttpResponse } from '../src/io/types.js';
import { workerEntry } from '../src/lib/wrangler-generate.js';
import type { StageContext } from '../src/stages/context.js';
import { LIVE_PROBE_PATH, notFoundPath, servedProbeFailures } from '../src/stages/probes-live.js';
import { workerConfig } from '../src/stages/worker-config.js';
import { makeContext, makeInputs, SHA } from './helpers/context.js';
import { fakeCore, sampleConfig } from './helpers/fake-core.js';
import { testIO } from './helpers/io.js';

const TARGET = 'https://example.com/projects.json';
const ORIGIN = 'https://geo.example.com';

function context(http: Http, over: Parameters<typeof makeInputs>[0], stateDir = '/tmp/unused'): StageContext & { io: ReturnType<typeof testIO> } {
  const io = testIO({ http, env: {} });
  const ctx = makeContext({
    io, core: fakeCore({ score: 90, blockingFails: false }), inputs: makeInputs({ stateDir, ...over }), cfBaseUrl: 'http://unused',
    state: { config: sampleConfig(ORIGIN), build: { outputDir: '/out', notFoundHandling: '404-page' } },
  });
  return Object.assign(ctx, { io });
}

describe('the generated Worker', () => {
  it('runs only for probe paths when the zone negotiates, and for every path in the negotiate fallback', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'gh-probes-'));
    const ctx = context({ request: () => Promise.reject(new Error('no http')), download: () => Promise.reject(new Error('no http')) }, { probeRedirect: TARGET }, dir);
    const own = await workerConfig(ctx, 'deploy', { routes: true });
    const config = JSON.parse(await readFile(own.file, 'utf8')) as { main: string; assets: Record<string, unknown> };
    expect(config.assets).toMatchObject({ binding: 'ASSETS', run_worker_first: probeRoutes(), not_found_handling: '404-page' });
    const entry = await readFile(config.main, 'utf8');
    expect(entry).toContain('import { probeResponse } from "/action/edge/probes.mjs";');
    expect(entry).toContain(`const PROBE_TARGET = "${TARGET}";`);
    expect(entry).not.toContain('negotiate');

    ctx.state.access = { zone: undefined, negotiation: 'negotiate-worker', optimizations: [], takeover: [] };
    const both = JSON.parse(await readFile((await workerConfig(ctx, 'deploy', { routes: true })).file, 'utf8')) as { main: string; assets: Record<string, unknown> };
    expect(both.assets.run_worker_first).toBe(true);
    expect(await readFile(both.main, 'utf8')).toMatch(/negotiate\(request, env\)[\s\S]*probeResponse\(request, varyAccept\(await env\.ASSETS\.fetch\(request\)\), PROBE_TARGET\)/);
  });

  it('refuses a single-page application, whose unknown paths never answer 404', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'gh-probes-'));
    const ctx = context({ request: () => Promise.reject(new Error('no http')), download: () => Promise.reject(new Error('no http')) }, { probeRedirect: TARGET }, dir);
    ctx.state.build = { outputDir: '/out', notFoundHandling: 'single-page-application' };
    await expect(workerConfig(ctx, 'deploy', { routes: true })).rejects.toThrow(/single-page application .* Set probe-redirect to "off"/);
  });

  it('is assets only when probe-redirect is off and the zone negotiates', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'gh-probes-'));
    const ctx = context({ request: () => Promise.reject(new Error('no http')), download: () => Promise.reject(new Error('no http')) }, { probeRedirect: undefined }, dir);
    const config = JSON.parse(await readFile((await workerConfig(ctx, 'deploy', { routes: true })).file, 'utf8')) as Record<string, unknown>;
    expect(config).not.toHaveProperty('main');
    expect(() => workerEntry({ negotiateModule: undefined, probes: undefined })).toThrow(/needs negotiation or probe redirects/);
  });
});

/** A live site answering each path with `answers[path]`, else 200. */
function site(answers: Record<string, HttpResponse[]>): Http & { seen: HttpRequest[] } {
  const seen: HttpRequest[] = [];
  return {
    seen,
    request: (req) => {
      seen.push(req);
      const queue = answers[new URL(req.url).pathname];
      return Promise.resolve(queue === undefined ? { status: 200, headers: {}, body: '' } : (queue.length > 1 ? queue.shift() : queue[0]) as HttpResponse);
    },
    download: () => Promise.reject(new Error('no downloads')),
  };
}
const redirect: HttpResponse = { status: 302, headers: { location: TARGET, 'x-robots-tag': 'noindex' }, body: '' };
const notFound: HttpResponse = { status: 404, headers: {}, body: 'not found' };

describe('probes.served', () => {
  it('passes when the probe redirects (noindex) and an unknown path is a real 404, without following redirects', async () => {
    const http = site({ [LIVE_PROBE_PATH]: [redirect], [notFoundPath(SHA)]: [notFound] });
    expect(await servedProbeFailures(context(http, { probeRedirect: TARGET }))).toEqual([]);
    expect(http.seen.map((r) => [r.url, r.redirect])).toEqual([[`${ORIGIN}/.env`, 'manual'], [`${ORIGIN}${notFoundPath(SHA)}`, 'manual']]);
  });

  it('waits out an edge still on the previous version', async () => {
    const ctx = context(site({ [LIVE_PROBE_PATH]: [notFound, redirect], [notFoundPath(SHA)]: [notFound] }), { probeRedirect: TARGET });
    expect(await servedProbeFailures(ctx)).toEqual([]);
    expect(ctx.io.slept).toEqual([10_000]);
  });

  it('fails a missing redirect, a wrong target, a missing noindex, and a soft 404', async () => {
    const cases: [HttpResponse, HttpResponse, RegExp][] = [
      [notFound, notFound, /\/\.env: answered HTTP 404, expected a 302/],
      [{ ...redirect, headers: { ...redirect.headers, location: 'https://elsewhere.example/' } }, notFound, /redirected to https:\/\/elsewhere\.example\//],
      [{ ...redirect, headers: { location: TARGET } }, notFound, /lacks X-Robots-Tag: noindex/],
      [redirect, redirect, /geoharness-not-found-\w+: answered HTTP 302 to https:\/\/example\.com\/projects\.json, expected 404/],
    ];
    for (const [probe, unknown, re] of cases) {
      const failures = await servedProbeFailures(context(site({ [LIVE_PROBE_PATH]: [probe], [notFoundPath(SHA)]: [unknown] }), { probeRedirect: TARGET }));
      expect(failures.join('\n')).toMatch(re);
    }
  });

  it('checks nothing when probe-redirect is off', async () => {
    const http = site({});
    expect(await servedProbeFailures(context(http, { probeRedirect: undefined }))).toEqual([]);
    expect(http.seen).toEqual([]);
  });
});
