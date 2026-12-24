import type { CfRule } from '../io/cloudflare/rulesets.js';
import { isTagged, ruleFingerprint, ruleTag } from './tagged-rules.js';

/** One kind of rule of a family, without its hosts: rules of the same kind for different hosts merge into one. */
export interface RuleKind { label: string }
/** A rule every GeoHarness site on the zone shares (`geoharness:* <label>`), serving `hosts`. */
export type SharedOf<K extends RuleKind> = K & { id: string; hosts: string[] };
/** A rule an earlier GeoHarness wrote for one site: tagged `geoharness:<owner> <label>`, serving `hosts`. */
export type LegacyOf<K extends RuleKind> = K & { id: string; owner: string; hosts: string[] };

/** How one phase's GeoHarness rules are recognised and written. The merge below is the same for every family. */
export interface RuleFamily<K extends RuleKind> {
  key(kind: K): string;
  render(kind: K, hosts: Iterable<string>): CfRule;
  /** undefined for a rule that is not shared; throws for one carrying the shared tag in a shape GeoHarness never writes. */
  parseShared(rule: CfRule): SharedOf<K> | undefined;
  /** undefined unless the rule is exactly one an earlier GeoHarness version wrote for one site. */
  parseLegacy(rule: CfRule): LegacyOf<K> | undefined;
}

/** One write to one rule. Per-rule writes never resend, and so can never revert, a rule they do not name. */
export type RuleOp =
  | { op: 'patch'; id: string; rule: CfRule; note: string }
  | { op: 'post'; rule: CfRule; note: string }
  | { op: 'delete'; id: string; note: string };

export interface SharedPlan {
  ops: RuleOp[];
  /** The rule list once every op has run. */
  final: CfRule[];
  /** Most rules the zone holds at any point while the ops run (the budget must allow this, not just `final`). */
  peak: number;
  /** Hosts each kind must serve afterwards (key: family.key). Verification checks the live zone against this. */
  desired: Map<string, Set<string>>;
  /** Rules GeoHarness does not own; never written. */
  others: CfRule[];
  /** Hosts of other sites whose per-host rules are folded into the shared ones. */
  folded: string[];
}

export interface OwnSite<K extends RuleKind> { kinds: K[]; hosts: string[] }

interface Group<K extends RuleKind> { kind: K; hosts: Set<string>; shared: SharedOf<K>[]; legacy: LegacyOf<K>[] }

function groupOf<K extends RuleKind>(family: RuleFamily<K>, groups: Map<string, Group<K>>, kind: K): Group<K> {
  const key = family.key(kind);
  const g = groups.get(key) ?? { kind, hosts: new Set<string>(), shared: [], legacy: [] };
  groups.set(key, g);
  return g;
}

/** Which hosts each kind of rule serves on the zone, from shared and per-host rules alike. */
export function coverageOf<K extends RuleKind>(family: RuleFamily<K>, rules: readonly CfRule[]): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  for (const r of rules) {
    const parsed = family.parseShared(r) ?? family.parseLegacy(r);
    if (parsed === undefined) continue;
    const key = family.key(parsed);
    const set = out.get(key) ?? new Set<string>();
    for (const h of parsed.hosts) set.add(h);
    out.set(key, set);
  }
  return out;
}

/**
 * Merges this deploy's hosts into the zone's shared rules. Hosts of other sites are kept (and their per-host rules
 * folded in); a host leaves only when it is in `remove`, or when it is this deploy's own and its kind changed.
 * Ops run in five phases so that no host is ever without its rules and the rule count peaks as low as possible:
 * patches that only add hosts (a per-host rule is converted in place when no shared rule exists yet), deletes of
 * per-host rules now covered, posts of kinds no rule had, patches that drop hosts, then the remaining deletes.
 */
export function planSharedRules<K extends RuleKind>(
  family: RuleFamily<K>, existing: readonly CfRule[] | undefined, own: OwnSite<K>, remove: readonly string[],
): SharedPlan {
  const current = existing ?? [];
  const ownSet = new Set(own.hosts);
  const removed = new Set(remove);
  const ownKeys = new Set(own.kinds.map((k) => family.key(k)));
  const groups = new Map<string, Group<K>>();
  const others: CfRule[] = [];
  const stray: string[] = [];
  const folded = new Set<string>();
  for (const r of current) {
    const s = family.parseShared(r);
    const l = s === undefined ? family.parseLegacy(r) : undefined;
    if (s !== undefined) groupOf(family, groups, s).shared.push(s);
    else if (l !== undefined) groupOf(family, groups, l).legacy.push(l);
    else if (typeof r.id === 'string' && own.hosts.some((h) => isTagged(r.description, ruleTag(h)))) stray.push(r.id);
    else others.push(r);
  }
  for (const k of own.kinds) groupOf(family, groups, k);
  for (const [key, g] of groups) {
    for (const s of g.shared) for (const h of s.hosts) g.hosts.add(h);
    for (const l of g.legacy) {
      if (ownSet.has(l.owner)) continue;
      for (const h of l.hosts) { g.hosts.add(h); if (!removed.has(h)) folded.add(h); }
    }
    for (const h of own.hosts) { if (ownKeys.has(key)) g.hosts.add(h); else g.hosts.delete(h); }
    for (const h of removed) g.hosts.delete(h);
  }

  const phases: RuleOp[][] = [[], [], [], [], []];
  for (const g of groups.values()) planGroup(family, g, phases);
  for (const id of stray) phases[4]?.push({ op: 'delete', id, note: 'unrecognised rule tagged for this deploy\'s host' });
  const ops = phases.flat();
  const { final, peak } = simulate(current, ops);
  const desired = new Map([...groups].map(([k, g]) => [k, g.hosts]));
  return { ops, final, peak, desired, others, folded: [...folded].filter((h) => !ownSet.has(h)).sort() };
}

function planGroup<K extends RuleKind>(family: RuleFamily<K>, g: Group<K>, phases: RuleOp[][]): void {
  const [addPatch, coveredDelete, post, dropPatch, rest] = phases as [RuleOp[], RuleOp[], RuleOp[], RuleOp[], RuleOp[]];
  const label = g.kind.label;
  const isLegacy = (r: SharedOf<K> | LegacyOf<K>): r is LegacyOf<K> => 'owner' in r;
  const coveredAfter = (r: SharedOf<K> | LegacyOf<K>): boolean => r.hosts.every((h) => g.hosts.has(h));
  const list = (hosts: Iterable<string>): string => [...hosts].sort().join(', ');
  const wanted = g.hosts.size > 0 ? family.render(g.kind, g.hosts) : undefined;
  const anchor = wanted === undefined ? undefined : (g.shared[0] ?? g.legacy.find(coveredAfter) ?? g.legacy[0]);
  if (wanted !== undefined && anchor === undefined) post.push({ op: 'post', rule: wanted, note: `shared ${label}: ${list(g.hosts)}` });
  if (wanted !== undefined && anchor !== undefined) {
    const before = anchor.hosts;
    const from = isLegacy(anchor) ? ` (was ${anchor.owner}'s per-host rule)` : '';
    const unchanged = !isLegacy(anchor) && ruleFingerprint(wanted) === ruleFingerprint(family.render(anchor, before));
    if (!unchanged && coveredAfter(anchor)) addPatch.push({ op: 'patch', id: anchor.id, rule: wanted, note: `shared ${label}: ${list(g.hosts)}${from}` });
    if (!unchanged && !coveredAfter(anchor)) {
      // It drops a host and may add others: add first, drop last, so no kept host is ever unserved in between.
      const union = new Set([...before, ...g.hosts]);
      if (union.size > before.length) addPatch.push({ op: 'patch', id: anchor.id, rule: family.render(g.kind, union), note: `shared ${label}: ${list(union)}${from}` });
      dropPatch.push({ op: 'patch', id: anchor.id, rule: wanted, note: `shared ${label}: ${list(g.hosts)} (without ${list(before.filter((h) => !g.hosts.has(h)))})` });
    }
  }
  for (const r of [...g.shared, ...g.legacy]) {
    if (r === anchor) continue;
    const note = isLegacy(r) ? `per-host ${r.label} of ${r.owner}` : `duplicate shared ${r.label}`;
    (wanted !== undefined && coveredAfter(r) ? coveredDelete : rest).push({ op: 'delete', id: r.id, note });
  }
}

function simulate(current: readonly CfRule[], ops: readonly RuleOp[]): { final: CfRule[]; peak: number } {
  let rules = [...current];
  let peak = rules.length;
  let n = 0;
  for (const o of ops) {
    if (o.op === 'post') { n += 1; rules = [...rules, { ...o.rule, id: `planned-${n}` }]; }
    if (o.op === 'patch') rules = rules.map((r) => (r.id === o.id ? { ...o.rule, id: o.id } : r));
    if (o.op === 'delete') rules = rules.filter((r) => r.id !== o.id);
    peak = Math.max(peak, rules.length);
  }
  return { final: rules, peak };
}

/** Hosts the zone must serve per kind (from `desired`) that its live rules do not; empty when every host is served. */
export function coverageGaps(desired: ReadonlyMap<string, ReadonlySet<string>>, live: ReadonlyMap<string, ReadonlySet<string>>): string[] {
  const gaps: string[] = [];
  for (const [key, hosts] of desired) {
    const have = live.get(key) ?? new Set<string>();
    for (const h of hosts) if (!have.has(h)) gaps.push(`${h} (${key})`);
  }
  return gaps;
}
