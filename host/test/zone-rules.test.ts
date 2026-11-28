// The zone's shared URL Rewrite rules written through the recording Cloudflare API: per-rule writes, the re-read
// that catches a concurrent deploy, and avarok.net's migration, with the real core rendering vortex.avarok.net's rules.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { unwrap } from '../src/core/core.js';
import type { RewriteRule } from '../src/core/types-index.js';
import type { CfRule } from '../src/io/cloudflare/rulesets.js';
import { nodeHttp } from '../src/io/node/http.js';
import { coverage } from '../src/lib/shared-rules.js';
import { writeZoneRules } from '../src/stages/zone-rules.js';
import { mutations, startFakeCf, type FakeCf } from './helpers/cf-server.js';
import { makeContext, makeInputs } from './helpers/context.js';
import { fakeCore } from './helpers/fake-core.js';
import { testIO } from './helpers/io.js';
import { fixtureSiteInput, realCore, REPO } from './helpers/real-core.js';

const ZONE = { id: 'zone1', name: 'avarok.net', plan: 'free' };
const CF_ZONE = { id: ZONE.id, name: ZONE.name, plan: { legacy_id: 'free' } };
const KEY = 'zone1:http_request_transform';
const AVAROK = JSON.parse(readFileSync(join(REPO, 'fixtures', 'zone', 'avarok-net-transform-2026-11-28.json'), 'utf8')) as CfRule[];
const FOREIGN: CfRule = { id: 'site-1', description: 'site owner rule', expression: '(http.request.uri.path eq "/old")', action: 'rewrite', action_parameters: { uri: { path: { value: '/new' } } }, enabled: true };

function coreRules(hosts: string[]): RewriteRule[] {
  const core = realCore();
  const input = fixtureSiteInput(core);
  const config = { ...input.config, site: { ...input.config.site, origin: `https://${hosts[0] ?? ''}` } };
  return unwrap('processSite', core.processSite({ ...input, config, hosts })).rewriteRules;
}

let cf: FakeCf | undefined;
afterEach(async () => { await cf?.close(); cf = undefined; });

async function write(fake: FakeCf, hosts: string[], remove: string[] = []) {
  const io = testIO({ http: nodeHttp, env: {} });
  const ctx = makeContext({ io, core: fakeCore({ score: 90, blockingFails: false }), inputs: makeInputs({ domains: hosts, zoneRemoveHosts: remove }), cfBaseUrl: fake.baseUrl, state: {} });
  const changes = await writeZoneRules(ctx, ZONE, coreRules(hosts));
  return { changes, io };
}
const hostsServed = (rules: CfRule[] | undefined): string[] => [...new Set([...coverage(rules ?? []).values()].flatMap((s) => [...s]))].sort();

describe('writing the shared rules', () => {
  it('migrates avarok.net: three in-place patches, six deletes, never a whole-ruleset PUT', async () => {
    cf = await startFakeCf({ zones: [CF_ZONE], rulesets: { [KEY]: AVAROK } });
    const { io } = await write(cf, ['vortex.avarok.net']);
    expect(mutations(cf.requests).map((r) => r.method)).toEqual(['PATCH', 'PATCH', 'PATCH', ...Array<string>(6).fill('DELETE')]);
    const rules = cf.state.rulesets[KEY] ?? [];
    expect(rules.map((r) => r.id)).toEqual(AVAROK.slice(0, 3).map((r) => r.id));
    expect(hostsServed(rules)).toEqual(['avarok.net', 'geo.avarok.net', 'vortex.avarok.net', 'www.avarok.net']);
    expect(io.slept).toEqual([5000]);
    cf.requests.length = 0;
    await write(cf, ['avarok.net', 'www.avarok.net']);
    expect(mutations(cf.requests)).toEqual([]);
  });

  it('keeps a foreign rule edited while this deploy writes (per-rule writes never resend it)', async () => {
    cf = await startFakeCf({ zones: [CF_ZONE], rulesets: { [KEY]: [FOREIGN] } });
    const fake = cf;
    fake.beforeRoute = (method) => {
      if (method !== 'POST') return;
      fake.state.rulesets[KEY] = (fake.state.rulesets[KEY] ?? []).map((r) => (r.id === 'site-1' ? { ...r, description: 'edited meanwhile' } : r));
      fake.beforeRoute = undefined;
    };
    await write(fake, ['vortex.avarok.net']);
    expect((fake.state.rulesets[KEY] ?? [])[0]).toMatchObject({ id: 'site-1', description: 'edited meanwhile' });
  });

  it('notices a concurrent deploy that wrote the shared rules from an older read, and merges again', async () => {
    cf = await startFakeCf({ zones: [CF_ZONE], rulesets: { [KEY]: AVAROK } });
    const fake = cf;
    let writes = 0;
    fake.beforeRoute = (method) => {
      if (method !== 'GET' && method !== 'PUT') writes += 1;
      if (method !== 'GET' || writes < 9) return;
      // geo.avarok.net's deploy read before ours and now writes its merge: every host but vortex.avarok.net.
      fake.state.rulesets[KEY] = (fake.state.rulesets[KEY] ?? []).map((r) => ({ ...r, expression: String(r.expression).replace('"vortex.avarok.net" ', '') }));
      fake.beforeRoute = undefined;
    };
    const { io } = await write(fake, ['vortex.avarok.net']);
    expect(io.log.lines.some((l) => l.startsWith('WARN') && l.includes('vortex.avarok.net') && l.includes('merging again'))).toBe(true);
    expect(hostsServed(fake.state.rulesets[KEY])).toEqual(['avarok.net', 'geo.avarok.net', 'vortex.avarok.net', 'www.avarok.net']);
    expect(io.slept).toEqual([5000, 5000]);
  });

  it('fails, naming the missing host, when the shared rules keep losing it', async () => {
    cf = await startFakeCf({ zones: [CF_ZONE], rulesets: { [KEY]: [FOREIGN] } });
    const fake = cf;
    fake.beforeRoute = (method) => {
      if (method !== 'GET') return;
      fake.state.rulesets[KEY] = (fake.state.rulesets[KEY] ?? []).filter((r) => r.id === 'site-1');
    };
    await expect(write(fake, ['vortex.avarok.net'])).rejects.toThrow(/still miss vortex\.avarok\.net .* after 3 writes/);
  });

  it('takes a host out only through zone-remove-hosts', async () => {
    cf = await startFakeCf({ zones: [CF_ZONE], rulesets: { [KEY]: AVAROK } });
    await write(cf, ['vortex.avarok.net'], ['geo.avarok.net']);
    expect(hostsServed(cf.state.rulesets[KEY])).toEqual(['avarok.net', 'vortex.avarok.net', 'www.avarok.net']);
  });

  it('refuses a shared rule edited outside GeoHarness and writes nothing', async () => {
    cf = await startFakeCf({ zones: [CF_ZONE], rulesets: { [KEY]: [{ ...FOREIGN, id: 'x', description: 'geoharness:* markdown twin (directory)' }] } });
    await expect(write(cf, ['vortex.avarok.net'])).rejects.toThrow(/edited outside GeoHarness/);
    expect(mutations(cf.requests)).toEqual([]);
  });
});
