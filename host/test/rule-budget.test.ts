// Every GeoHarness site on a zone shares three URL Rewrite rules, and the zone's budget (10 on Free) is checked before
// deploy, counting the zone's other rules; and every domain must be in the zone whose rules GeoHarness writes.
import { describe, expect, it } from 'vitest';
import { ruleBudgetProblem } from '../src/lib/rule-budget.js';
import { planSharedRules } from '../src/lib/shared-plan.js';
import { REWRITE_RULES } from '../src/lib/shared-rules.js';
import { runAll } from '../src/stages/index.js';
import { mutations } from './helpers/cf-server.js';
import { currentCf, harness, HOST, wranglerCalls, ZONE } from './helpers/harness.js';

const WWW = 'www.example.com';
const bound = [HOST, WWW].map((hostname) => ({ hostname, service: 'geo-site', zone_id: ZONE.id }));
const foreign = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `f${i}`, description: `site rule ${i}`, expression: 'true', action: 'rewrite', enabled: true }));
const zoneWith = (plan: string, others: number) => ({
  zones: [{ ...ZONE, plan: { legacy_id: plan } }], workerDomains: bound,
  rulesets: { [`${ZONE.id}:http_request_transform`]: foreign(others) },
});

describe('URL Rewrite budget', () => {
  it('fails before uploading when the zone\'s other rules plus the shared three exceed the Free plan\'s 10', async () => {
    const h = await harness({ cfState: zoneWith('free', 8), inputs: { domains: [HOST, WWW] } });
    const err = await runAll(h.ctx).then(() => '', (e: unknown) => (e instanceof Error ? e.message : String(e)));
    expect(err).toContain(`zone ${ZONE.name} (free plan) allows 10 URL Rewrite rules, but this deploy needs 11`);
    expect(err).toContain('3 shared rules for the zone\'s 2 hosts, 0 per-host rules');
    expect(err).toContain('8 other rules (site rule 0, site rule 1,');
    expect(wranglerCalls(h).filter((c) => c.args.includes('deploy'))).toEqual([]);
    expect(mutations(currentCf().requests)).toEqual([]);
  });

  it('deploys when they fit: two domains take three rules, not six', async () => {
    const h = await harness({ cfState: zoneWith('free', 7), inputs: { domains: [HOST, WWW] } });
    await runAll(h.ctx);
    const rules = currentCf().state.rulesets[`${ZONE.id}:http_request_transform`] ?? [];
    expect(rules).toHaveLength(10);
    expect(rules.filter((r) => String(r.description).startsWith('geoharness:* '))).toHaveLength(3);
  });

  it('counts the peak while migrating: per-host rules are converted in place, so a full zone still fits', async () => {
    const legacy = ['dir', 'bare', 'html'].map((k) => ({
      id: `old-${k}`, description: `geoharness:other.example.com ${k}`, action: 'rewrite', enabled: true,
      expression: `(http.host eq "other.example.com" and any(http.request.headers["accept"][*] contains "text/markdown") and ${k})`,
      action_parameters: { uri: { path: { expression: `concat(http.request.uri.path, "${k}")` } } },
    }));
    const state = zoneWith('free', 7);
    const h = await harness({ cfState: { ...state, rulesets: { [`${ZONE.id}:http_request_transform`]: [...foreign(7), ...legacy] } }, inputs: { domains: [HOST, WWW] } });
    await runAll(h.ctx);
    const rules = currentCf().state.rulesets[`${ZONE.id}:http_request_transform`] ?? [];
    expect(rules.map((r) => r.id)).toEqual([...foreign(7).map((r) => r.id), 'old-dir', 'old-bare', 'old-html']);
    expect(rules.slice(7).every((r) => String(r.expression).startsWith(`(http.host in {"${HOST}" "other.example.com" "${WWW}"} and `))).toBe(true);
  });

  it('a larger plan allows more', async () => {
    const h = await harness({ cfState: zoneWith('pro', 15), inputs: { domains: [HOST, WWW] } });
    await runAll(h.ctx);
  });
});

describe('preflight: every domain in the zone', () => {
  it('fails before the build when a domain is served by another zone', async () => {
    const h = await harness({ cfState: { zones: [ZONE, { id: 'zone2', name: 'example.org' }], workerDomains: bound }, inputs: { domains: [HOST, 'www.example.org'] } });
    await expect(runAll(h.ctx)).rejects.toThrow(`www.example.org is not in zone ${ZONE.name}`);
    expect(h.proc.calls).toEqual([]);
  });
});

describe('URL Rewrite budget at the peak', () => {
  it('counts a rule posted before the one it replaces is deleted, even when the end state fits', () => {
    const kind = (k: string, path: string) => ({ label: k, tail: `any(x) and ${k})`, pathExpression: path });
    const index = [kind('dir', 'd'), kind('bare', 'concat(p, "/index.md")'), kind('html', 'h')];
    const sibling = [kind('dir', 'd'), kind('bare', 'concat(p, ".md")'), kind('html', 'h')];
    const start = planSharedRules(REWRITE_RULES, foreign(7), { kinds: index, hosts: [HOST] }, []).final.map((r, i) => ({ ...r, id: `s${i}` }));
    const moved = planSharedRules(REWRITE_RULES, start, { kinds: sibling, hosts: [HOST] }, []);
    expect([moved.final.length, moved.peak]).toEqual([10, 11]);
    const zone = { ...ZONE, plan: 'free' };
    expect(ruleBudgetProblem(zone, moved)).toContain('needs 11 (10 once done, 11 at once while it migrates)');
    expect(ruleBudgetProblem(zone, planSharedRules(REWRITE_RULES, start, { kinds: index, hosts: [HOST] }, []))).toBeUndefined();
  });
});
