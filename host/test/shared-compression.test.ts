// The zone's one shared Compression Rule: format, merge and migration, on avarok.net's live compression rules as
// GeoHarness 19fab44 left them (fixtures/zone, read-only capture): ten per-host rules, the zone's limit.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { CfRule } from '../src/io/cloudflare/rulesets.js';
import { COMPRESSION_RULES, ZSTD } from '../src/lib/shared-compression.js';
import { coverageGaps, coverageOf, planSharedRules, type RuleOp } from '../src/lib/shared-plan.js';
import { isTagged, ruleTag } from '../src/lib/tagged-rules.js';
import { REPO } from './helpers/real-core.js';

const LIVE = JSON.parse(readFileSync(join(REPO, 'fixtures', 'zone', 'avarok-net-compression-2026-12-24.json'), 'utf8')) as CfRule[];
const LIVE_HOSTS = ['avarok.net', 'geo.avarok.net', 'glance.avarok.net', 'heapdex.avarok.net', 'heic-rs.avarok.net', 'leafmark.avarok.net',
  'perennial.avarok.net', 'swath.avarok.net', 'tinto.avarok.net', 'vortex.avarok.net', 'www.avarok.net'];
const FOREIGN: CfRule = { id: 'site-1', description: 'site owner: gzip api', expression: '(http.request.uri.path wildcard "/api/*")', action: 'compress_response', action_parameters: { algorithms: [{ name: 'gzip' }] }, enabled: true };
const KEY = COMPRESSION_RULES.key(ZSTD);

const deploy = (rules: CfRule[] | undefined, hosts: string[], remove: string[] = []) =>
  planSharedRules(COMPRESSION_RULES, rules, { kinds: [ZSTD], hosts }, remove);
const served = (rules: CfRule[]): string[] => [...(coverageOf(COMPRESSION_RULES, rules).get(KEY) ?? [])].sort();

function steps(start: CfRule[], ops: RuleOp[]): CfRule[][] {
  const out = [start];
  for (const [n, o] of ops.entries()) {
    const prev = out[out.length - 1] ?? [];
    if (o.op === 'post') out.push([...prev, { ...o.rule, id: `p${n}` }]);
    if (o.op === 'patch') out.push(prev.map((r) => (r.id === o.id ? { ...o.rule, id: o.id } : r)));
    if (o.op === 'delete') out.push(prev.filter((r) => r.id !== o.id));
  }
  return out;
}

describe('the shared compression rule', () => {
  it('has the action and parameters of the per-host rules it replaces, with the hosts as one sorted set', () => {
    const rule = COMPRESSION_RULES.render(ZSTD, ['b.com', 'a.com', 'a.com']);
    expect(rule).toEqual({
      description: 'geoharness:* zstd', expression: '(http.host in {"a.com" "b.com"})', action: 'compress_response',
      action_parameters: { algorithms: [{ name: 'zstd' }, { name: 'brotli' }, { name: 'gzip' }] }, enabled: true,
    });
    for (const live of LIVE) {
      expect([live.action, live.action_parameters, live.enabled]).toEqual([rule.action, rule.action_parameters, rule.enabled]);
    }
  });

  it('every live rule is a per-host rule of an earlier GeoHarness, of the one kind this version writes', () => {
    const parsed = LIVE.map((r) => COMPRESSION_RULES.parseLegacy(r));
    expect(parsed.every((p) => p !== undefined && COMPRESSION_RULES.key(p) === KEY)).toBe(true);
    expect(parsed.find((p) => p?.owner === 'avarok.net')?.hosts).toEqual(['avarok.net', 'www.avarok.net']);
    expect(served(LIVE)).toEqual(LIVE_HOSTS);
  });

  it('is never owned by a 19fab44 deploy, which replaces only `geoharness:<host>` rules', () => {
    const shared = COMPRESSION_RULES.render(ZSTD, LIVE_HOSTS);
    for (const h of [...LIVE_HOSTS, 'scribal.avarok.net']) expect(isTagged(shared.description, ruleTag(h))).toBe(false);
  });

  it('a rule with the shared tag in another shape is refused, never merged into (negative control)', () => {
    const good = { ...COMPRESSION_RULES.render(ZSTD, ['a.com']), id: 'x' };
    expect(COMPRESSION_RULES.parseShared(good)).toMatchObject({ id: 'x', hosts: ['a.com'] });
    for (const bad of [{ ...good, enabled: false }, { ...good, action: 'rewrite' }, { ...good, expression: '(http.host eq "a.com")' },
      { ...good, action_parameters: { algorithms: [{ name: 'gzip', level: 9 }] } }, { ...good, expression: '(http.host in {})' }]) {
      expect(() => COMPRESSION_RULES.parseShared(bad)).toThrow(/edited outside GeoHarness/);
    }
  });

  it('a per-host rule in another shape is not GeoHarness\'s, and is kept', () => {
    const r = LIVE[0] ?? {};
    expect(COMPRESSION_RULES.parseLegacy({ ...r, enabled: false })).toBeUndefined();
    expect(COMPRESSION_RULES.parseLegacy({ ...r, expression: '(http.host eq "geo.avarok.net")' })).toBeUndefined();
    const edited = { ...r, id: 'edited', enabled: false };
    expect(deploy([edited], ['a.com']).final).toContainEqual(edited);
  });
});

describe('merging into the shared compression rule', () => {
  it('an empty zone gets one rule', () => {
    const plan = deploy(undefined, ['a.com', 'www.a.com']);
    expect(plan.ops.map((o) => o.op)).toEqual(['post']);
    expect(served(plan.final)).toEqual(['a.com', 'www.a.com']);
  });

  it('a second site adds its host to the same rule, and a re-deploy changes nothing', () => {
    const a = deploy([FOREIGN], ['a.com']).final.map((r) => ({ ...r, id: String(r.id) }));
    const ab = deploy(a, ['b.com']);
    expect(ab.ops.map((o) => o.op)).toEqual(['patch']);
    expect(ab.final).toHaveLength(2);
    expect(ab.final[0]).toEqual(FOREIGN);
    expect(served(ab.final)).toEqual(['a.com', 'b.com']);
    expect(deploy(ab.final, ['b.com']).ops).toEqual([]);
    expect(deploy(ab.final, ['a.com']).ops).toEqual([]);
  });

  it('takes a host out only through zone-remove-hosts', () => {
    const ab = deploy(undefined, ['a.com', 'b.com']).final.map((r) => ({ ...r, id: 's' }));
    expect(served(deploy(ab, ['a.com']).final)).toEqual(['a.com', 'b.com']);
    expect(served(deploy(ab, ['a.com'], ['b.com']).final)).toEqual(['a.com']);
  });
});

describe('migration of avarok.net (ten per-host rules, the zone\'s limit)', () => {
  const plan = deploy(LIVE, ['scribal.avarok.net']);

  it('converts one rule in place and deletes the other nine: the zone never holds more than the ten it had', () => {
    expect(plan.ops.map((o) => `${o.op} ${o.op === 'post' ? '' : o.id}`)).toEqual([
      `patch ${String(LIVE[0]?.id)}`, ...LIVE.slice(1).map((r) => `delete ${String(r.id)}`)]);
    expect([plan.peak, plan.final.length]).toEqual([10, 1]);
    expect(served(plan.final)).toEqual([...LIVE_HOSTS, 'scribal.avarok.net'].sort());
    expect(plan.folded).toEqual(LIVE_HOSTS);
  });

  it('never leaves a host uncompressed between two writes', () => {
    for (const [i, rules] of steps(LIVE, plan.ops).entries()) {
      expect(coverageGaps(new Map([[KEY, new Set(LIVE_HOSTS)]]), coverageOf(COMPRESSION_RULES, rules)), `after op ${i}`).toEqual([]);
    }
  });

  it('a per-host rule a 19fab44 deploy writes back is folded by the next deploy', () => {
    const again = [...plan.final, ...LIVE.slice(2, 4).map((r) => ({ ...r, id: `again-${String(r.id)}` }))];
    const next = deploy(again, ['scribal.avarok.net']);
    expect(next.ops.map((o) => o.op)).toEqual(['delete', 'delete']);
    expect(next.final).toHaveLength(1);
  });
});
