import type { RewriteRule } from '../core/types-index.js';
import { deleteRule, getEntrypoint, patchRule, postRule, putEntrypointRules, type Entrypoint, type RulesetPhase } from '../io/cloudflare/rulesets.js';
import type { Zone } from '../io/cloudflare/zones.js';
import { ruleBudgetProblem } from '../lib/rule-budget.js';
import { coverageGaps, coverageOf, planSharedRules, type OwnSite, type RuleFamily, type RuleKind, type RuleOp, type SharedPlan } from '../lib/shared-plan.js';
import { kindKey, kindOfCoreRule, REWRITE_RULES, type RewriteKind } from '../lib/shared-rules.js';
import type { StageContext } from './context.js';

/** Writes to verify: the first plus two re-plans when a concurrent deploy rewrote a rule between our read and write. */
const ATTEMPTS = 3;
/**
 * Wait after the last write before re-reading. A deploy racing ours writes within its own read-to-write window;
 * waiting lets such a write land before we look, so we see it and re-merge instead of finishing unaware.
 */
const SETTLE_MS = 5000;

/** This deploy's hosts and the kinds of rule the core rendered for them (the same kinds for every host). */
export function ownSite(domains: readonly string[], rules: readonly RewriteRule[]): OwnSite<RewriteKind> {
  const perHost = domains.map((h) => rules.filter((r) => r.description.startsWith(`geoharness:${h} `)).map((r) => kindOfCoreRule(r, h)));
  const kinds = perHost[0] ?? [];
  const key = (ks: typeof kinds): string => ks.map(kindKey).join('\n');
  if (perHost.some((ks) => key(ks) !== key(kinds)) || rules.length !== kinds.length * domains.length) {
    throw new Error('core rewrite rules differ between hosts; GeoHarness can only share rules of the same kinds');
  }
  return { kinds, hosts: [...domains] };
}

export interface PlannedRules { entrypoint: Entrypoint | undefined; plan: SharedPlan }

/** One phase whose GeoHarness rules every site on the zone shares. */
export interface SharedPhase<K extends RuleKind> {
  phase: RulesetPhase;
  /** As Cloudflare's dashboard names the rules, for logs and errors. */
  name: string;
  family: RuleFamily<K>;
  /** Why the plan would not fit the zone's limit for this phase; undefined when it fits or no limit is known. */
  budget: (zone: Zone, plan: SharedPlan) => string | undefined;
}

export const REWRITE_PHASE: SharedPhase<RewriteKind> = { phase: 'http_request_transform', name: 'URL Rewrite', family: REWRITE_RULES, budget: ruleBudgetProblem };

export async function planPhase<K extends RuleKind>(ctx: StageContext, zoneId: string, p: SharedPhase<K>, own: OwnSite<K>): Promise<PlannedRules> {
  const entrypoint = await getEntrypoint(ctx.cf, zoneId, p.phase);
  const plan = planSharedRules(p.family, entrypoint?.rules, own, ctx.inputs.zoneRemoveHosts);
  return { entrypoint, plan };
}

export async function planZoneRules(ctx: StageContext, zoneId: string, rules: readonly RewriteRule[]): Promise<PlannedRules> {
  return planPhase(ctx, zoneId, REWRITE_PHASE, ownSite(ctx.inputs.domains, rules));
}

async function apply(ctx: StageContext, zoneId: string, rulesetId: string, op: RuleOp): Promise<void> {
  if (op.op === 'post') await postRule(ctx.cf, zoneId, rulesetId, op.rule);
  if (op.op === 'patch') await patchRule(ctx.cf, zoneId, rulesetId, op.id, op.rule);
  if (op.op === 'delete') await deleteRule(ctx.cf, zoneId, rulesetId, op.id);
}

/** Verification checks this deploy's hosts: another site's host leaves the shared rules only by an explicit removal. */
function onlyHosts(desired: ReadonlyMap<string, ReadonlySet<string>>, hosts: readonly string[]): Map<string, Set<string>> {
  return new Map([...desired].map(([k, set]) => [k, new Set([...set].filter((h) => hosts.includes(h)))]));
}

/**
 * Merges this deploy's hosts into the zone's shared rules of one phase, one rule per write, then re-reads the zone and
 * checks that every host the plan serves is still served. Cloudflare offers no conditional write on rulesets, so a
 * deploy that rewrote a shared rule from an older read shows up only here; the run re-merges and writes again.
 */
export async function writeSharedRules<K extends RuleKind>(ctx: StageContext, zone: Zone, p: SharedPhase<K>, own: OwnSite<K>): Promise<string[]> {
  const changes: string[] = [];
  let planned = await planPhase(ctx, zone.id, p, own);
  for (let attempt = 1; ; attempt += 1) {
    const { entrypoint, plan } = planned;
    if (plan.ops.length === 0) return changes;
    const problem = p.budget(zone, plan);
    if (problem !== undefined) throw new Error(problem);
    if (entrypoint === undefined) {
      await putEntrypointRules(ctx.cf, zone.id, p.phase, plan.final);
      changes.push(`${p.name} entrypoint created with ${plan.final.length} shared rules`);
    } else {
      for (const op of plan.ops) {
        await apply(ctx, zone.id, entrypoint.id, op);
        changes.push(`${p.name} ${op.op} ${op.op === 'post' ? 'new rule' : op.id}: ${op.note}`);
      }
    }
    if (plan.folded.length > 0) changes.push(`folded per-host ${p.name} rules of ${plan.folded.join(', ')} into the shared rules`);
    await ctx.io.clock.sleep(SETTLE_MS);
    planned = await planPhase(ctx, zone.id, p, own);
    const gaps = coverageGaps(onlyHosts(plan.desired, own.hosts), coverageOf(p.family, planned.entrypoint?.rules ?? []));
    if (gaps.length === 0) return changes;
    if (attempt === ATTEMPTS) {
      throw new Error(`${p.name} rules still miss ${gaps.join(', ')} after ${ATTEMPTS} writes: another deploy keeps ` +
        'rewriting the zone\'s shared rules. Rerun when it has finished.');
    }
    ctx.io.log.warn(`${p.name} rules changed under this deploy (now missing ${gaps.join(', ')}); merging again`);
  }
}

export async function writeZoneRules(ctx: StageContext, zone: Zone, rules: readonly RewriteRule[]): Promise<string[]> {
  return writeSharedRules(ctx, zone, REWRITE_PHASE, ownSite(ctx.inputs.domains, rules));
}
