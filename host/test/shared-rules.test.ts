// Shared URL Rewrite rules: the expression format and the merge, on the real core's rules (the goldens) and on
// avarok.net's live transform rules as GeoHarness 1d44cf1 left them (fixtures/zone, read-only capture).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { RewriteRule } from '../src/core/types-index.js';
import type { CfRule } from '../src/io/cloudflare/rulesets.js';
import { coverageGaps, planSharedRules, type RuleOp } from '../src/lib/shared-plan.js';
import { coverage, kindKey, kindOfCoreRule, parseLegacy, parseShared, renderShared, REWRITE_RULES, SHARED_TAG } from '../src/lib/shared-rules.js';
import { ownSite } from '../src/stages/zone-rules.js';
import { expectedJson, REPO } from './helpers/real-core.js';

const golden = expectedJson('rewrite-rules.json') as RewriteRule[];
const KINDS = ownSite(['example.com', 'www.example.com'], golden).kinds;
const AVAROK = JSON.parse(readFileSync(join(REPO, 'fixtures', 'zone', 'avarok-net-transform-2026-11-28.json'), 'utf8')) as CfRule[];
const FOREIGN: CfRule = { id: 'site-1', description: 'site owner: legacy rewrite', expression: '(http.request.uri.path eq "/old")', action: 'rewrite', action_parameters: { uri: { path: { value: '/new' } } }, enabled: true };
const site = (...hosts: string[]) => ({ kinds: KINDS, hosts });

/** Runs the ops as Cloudflare would and returns every intermediate rule list (the first is the starting one). */
function steps(start: CfRule[], ops: RuleOp[]): CfRule[][] {
  const out = [start];
  let n = 0;
  for (const o of ops) {
    const prev = out[out.length - 1] ?? [];
    n += 1;
    if (o.op === 'post') out.push([...prev, { ...o.rule, id: `p${n}` }]);
    if (o.op === 'patch') out.push(prev.map((r) => (r.id === o.id ? { ...o.rule, id: o.id } : r)));
    if (o.op === 'delete') out.push(prev.filter((r) => r.id !== o.id));
  }
  return out;
}
const served = (rules: CfRule[]): Record<string, string[]> =>
  Object.fromEntries([...coverage(rules)].map(([k, hosts]) => [KINDS.find((x) => kindKey(x) === k)?.label ?? k, [...hosts].sort()]));
const deploy = (rules: CfRule[] | undefined, hosts: string[], remove: string[] = []) => planSharedRules(REWRITE_RULES, rules, site(...hosts), remove);

describe('shared rule expressions', () => {
  it('match exactly what the per-host rules matched, with the host test widened to a set', () => {
    for (const r of golden) {
      const host = r.description.startsWith('geoharness:www.') ? 'www.example.com' : 'example.com';
      const shared = renderShared(kindOfCoreRule(r, host), [host]);
      expect(shared.expression).toBe(r.expression.replace(`http.host eq "${host}"`, `http.host in {"${host}"}`));
      expect(shared.action_parameters).toEqual({ uri: { path: { expression: r.pathExpression } } });
      expect(shared.description).toBe(`${SHARED_TAG} ${r.description.slice(`geoharness:${host} `.length)}`);
    }
  });

  it('sort and de-duplicate hosts, so a re-add renders the same rule', () => {
    const k = KINDS[0];
    if (k === undefined) throw new Error('no kinds');
    expect(renderShared(k, ['www.a.com', 'a.com', 'a.com']).expression).toBe(`(http.host in {"a.com" "www.a.com"} and ${k.tail}`);
    expect(parseShared({ ...renderShared(k, ['b.com', 'a.com']), id: 'x' })).toMatchObject({ id: 'x', hosts: ['a.com', 'b.com'], tail: k.tail });
  });

  it('avarok.net\'s live per-host rules are the kinds this core renders', () => {
    const live = AVAROK.map(parseLegacy);
    expect(live.every((l) => l !== undefined)).toBe(true);
    expect(new Set(live.map((l) => (l === undefined ? '' : kindKey(l))))).toEqual(new Set(KINDS.map(kindKey)));
  });

  it('a rule with the shared tag in another shape is refused, never merged into (negative control)', () => {
    const good = { ...renderShared(KINDS[0] ?? { label: '', tail: '', pathExpression: '' }, ['a.com']), id: 'x' };
    expect(parseShared(good)).toBeDefined();
    for (const bad of [{ ...good, enabled: false }, { ...good, expression: 'http.host eq "a.com"' },
      { ...good, action_parameters: { uri: { path: { value: '/x' } } } }, { ...good, expression: '(http.host in {} and true' }]) {
      expect(() => parseShared(bad)).toThrow(/edited outside GeoHarness/);
    }
  });

  it('a per-host rule whose guard names another host is not GeoHarness\'s', () => {
    const r = AVAROK[0] ?? {};
    expect(parseLegacy({ ...r, description: 'geoharness:geo.avarok.net.evil markdown twin (directory)' })).toBeUndefined();
    expect(parseLegacy({ ...r, enabled: false })).toBeUndefined();
  });
});

describe('merging into the shared set', () => {
  it('adds a host to an empty zone with one rule per kind', () => {
    const plan = deploy(undefined, ['a.com']);
    expect(plan.ops.map((o) => o.op)).toEqual(['post', 'post', 'post']);
    expect(served(plan.final)).toEqual(Object.fromEntries(KINDS.map((k) => [k.label, ['a.com']])));
  });

  it('is idempotent: re-adding a host already present plans nothing', () => {
    const once = deploy([FOREIGN], ['a.com', 'www.a.com']).final;
    expect(deploy(once, ['a.com', 'www.a.com']).ops).toEqual([]);
    expect(deploy(once, ['www.a.com', 'a.com']).ops).toEqual([]);
  });

  it('two sites from two deploys share three rules, and neither deploy removes the other\'s host', () => {
    const a = deploy([FOREIGN], ['a.com']).final;
    const ab = deploy(a, ['b.com']);
    expect(ab.ops.map((o) => o.op)).toEqual(['patch', 'patch', 'patch']);
    expect(ab.final).toHaveLength(4);
    expect(ab.final[0]).toEqual(FOREIGN);
    expect(served(ab.final)).toEqual(Object.fromEntries(KINDS.map((k) => [k.label, ['a.com', 'b.com']])));
    expect(deploy(ab.final, ['a.com']).ops).toEqual([]);
  });

  it('removes a host only when told to, and never this deploy\'s own', () => {
    const ab = deploy(undefined, ['a.com', 'b.com']).final;
    const out = deploy(ab, ['a.com'], ['b.com']);
    expect(served(out.final)).toEqual(Object.fromEntries(KINDS.map((k) => [k.label, ['a.com']])));
    expect(served(deploy(out.final, ['b.com'], ['a.com']).final)).toEqual(Object.fromEntries(KINDS.map((k) => [k.label, ['b.com']])));
  });

  it('merges duplicate shared rules left by two first deploys racing', () => {
    const a = deploy(undefined, ['a.com']).final.map((r, i) => ({ ...r, id: `a${i}` }));
    const b = deploy(undefined, ['b.com']).final.map((r, i) => ({ ...r, id: `b${i}` }));
    const plan = deploy([...a, ...b], ['a.com']);
    expect(plan.final).toHaveLength(3);
    expect(served(plan.final)).toEqual(Object.fromEntries(KINDS.map((k) => [k.label, ['a.com', 'b.com']])));
  });
});

describe('migration from per-host rules (avarok.net)', () => {
  const hosts = ['avarok.net', 'geo.avarok.net', 'www.avarok.net'];
  const plan = deploy(AVAROK, ['vortex.avarok.net']);

  it('converts three per-host rules in place, then deletes the six now covered: 9 rules become 3', () => {
    const ops = plan.ops.map((o) => `${o.op} ${o.op === 'post' ? '' : o.id}`);
    expect(ops.slice(0, 3)).toEqual(AVAROK.slice(0, 3).map((r) => `patch ${String(r.id)}`));
    expect(ops.slice(3).sort()).toEqual(AVAROK.slice(3).map((r) => `delete ${String(r.id)}`).sort());
    expect(plan.folded).toEqual(hosts);
    expect([plan.peak, plan.final.length]).toEqual([9, 3]);
    expect(served(plan.final)).toEqual(Object.fromEntries(KINDS.map((k) => [k.label, [...hosts, 'vortex.avarok.net'].sort()])));
  });

  it('never leaves a host without its rules between two writes', () => {
    for (const [i, rules] of steps(AVAROK, plan.ops).entries()) {
      const gaps = coverageGaps(new Map(KINDS.map((k) => [kindKey(k), new Set(hosts)])), coverage(rules));
      expect(gaps, `after op ${i}`).toEqual([]);
    }
  });

  it('a per-host rule an older GeoHarness writes back is folded again by the next deploy', () => {
    const oldVersionRun = [...plan.final, ...AVAROK.slice(3, 9).map((r) => ({ ...r, id: `again-${String(r.id)}` }))];
    expect(oldVersionRun).toHaveLength(9);
    const next = deploy(oldVersionRun, ['geo.avarok.net']);
    expect(next.ops.map((o) => o.op)).toEqual(Array<string>(6).fill('delete'));
    expect(next.final).toHaveLength(3);
  });

  it('a site whose layout differs gets its own bare-path rule, added before its old one is dropped', () => {
    const sibling = KINDS.map((k) => (k.pathExpression.endsWith('"/index.md")') ? { ...k, pathExpression: 'concat(http.request.uri.path, ".md")' } : k));
    const moved = planSharedRules(REWRITE_RULES, plan.final, { kinds: sibling, hosts: ['vortex.avarok.net'] }, []);
    expect(moved.ops.map((o) => o.op)).toEqual(['post', 'patch']);
    expect(moved.final).toHaveLength(4);
    const bare = sibling.find((k) => k.pathExpression.endsWith('".md")'));
    expect(bare === undefined ? undefined : coverage(moved.final).get(kindKey(bare))).toEqual(new Set(['vortex.avarok.net']));
    const bareKeys = [...KINDS, ...sibling].filter((k) => k.label.includes('bare')).map(kindKey);
    for (const rules of steps(plan.final, moved.ops)) {
      const live = coverage(rules);
      expect(bareKeys.some((k) => live.get(k)?.has('vortex.avarok.net') === true)).toBe(true);
    }
  });
});
