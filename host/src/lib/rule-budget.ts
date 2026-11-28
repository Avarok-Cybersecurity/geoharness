import type { Zone } from '../io/cloudflare/zones.js';
import type { SharedPlan } from './shared-plan.js';
import { isSharedDescription, parseLegacy } from './shared-rules.js';

/** URL Rewrite (Transform) rules per zone by plan (`cf-transform-rules`). */
export const REWRITE_RULE_LIMITS: Readonly<Record<string, number>> = { free: 10, pro: 25, business: 50, enterprise: 300 };

/**
 * Why the planned rules would not fit the zone's plan; undefined when they fit or the plan is not known. Counts the
 * most rules the zone holds while the plan runs: the shared rules every GeoHarness site on the zone uses, per-host
 * rules older GeoHarness versions keep writing, and the zone's other rules.
 */
export function ruleBudgetProblem(zone: Zone, plan: SharedPlan): string | undefined {
  const limit = zone.plan === undefined ? undefined : REWRITE_RULE_LIMITS[zone.plan];
  if (limit === undefined || plan.peak <= limit) return undefined;
  const shared = plan.final.filter((r) => isSharedDescription(r.description)).length;
  const legacy = plan.final.filter((r) => parseLegacy(r) !== undefined).length;
  const hosts = new Set([...plan.desired.values()].flatMap((s) => [...s])).size;
  const names = plan.others.map((r) => (typeof r.description === 'string' && r.description !== '' ? r.description : (typeof r.id === 'string' ? r.id : '?')));
  const during = plan.peak > plan.final.length ? ` (${plan.final.length} once done, ${plan.peak} at once while it migrates)` : '';
  return `zone ${zone.name} (${zone.plan} plan) allows ${limit} URL Rewrite rules, but this deploy needs ${plan.peak}${during}: ` +
    `GeoHarness's ${shared} shared rules for the zone's ${hosts} hosts, ${legacy} per-host rules of older GeoHarness versions, ` +
    `and the zone's ${plan.others.length} other rules (${names.join(', ')}). Remove rules you no longer need and rerun. Nothing was deployed.`;
}
