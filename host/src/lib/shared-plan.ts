import type { CfRule } from '../io/cloudflare/rulesets.js';
import { kindKey, parseLegacy, parseShared, renderShared, type LegacyRule, type RuleKind, type SharedRule } from './shared-rules.js';
import { isTagged, ruleFingerprint, ruleTag } from './tagged-rules.js';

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
  /** Hosts each kind must serve afterwards (key: kindKey). Verification checks the live zone against this. */
  desired: Map<string, Set<string>>;
  /** Rules GeoHarness does not own; never written. */
  others: CfRule[];
  /** Hosts of other sites whose per-host rules are folded into the shared ones. */
  folded: string[];
}

export interface OwnSite { kinds: RuleKind[]; hosts: string[] }

interface Group { kind: RuleKind; hosts: Set<string>; shared: SharedRule[]; legacy: LegacyRule[] }

function groupOf(groups: Map<string, Group>, kind: RuleKind): Group {
  const key = kindKey(kind);
  const g = groups.get(key) ?? { kind, hosts: new Set<string>(), shared: [], legacy: [] };
  groups.set(key, g);
  return g;
}

/**
 * Merges this deploy's hosts into the zone's shared rules. Hosts of other sites are kept (and their per-host rules
 * folded in); a host leaves only when it is in `remove`, or when it is this deploy's own and its kind changed.
 * Ops run in five phases so that no host is ever without its rules and the rule count peaks as low as possible:
 * patches that only add hosts (a per-host rule is converted in place when no shared rule exists yet), deletes of
 * per-host rules now covered, posts of kinds no rule had, patches that drop hosts, then the remaining deletes.
 */
export function planSharedRules(existing: readonly CfRule[] | undefined, own: OwnSite, remove: readonly string[]): SharedPlan {
  const current = existing ?? [];
  const ownSet = new Set(own.hosts);
  const removed = new Set(remove);
  const ownKeys = new Set(own.kinds.map(kindKey));
  const groups = new Map<string, Group>();
  const others: CfRule[] = [];
  const stray: string[] = [];
  const folded = new Set<string>();
  for (const r of current) {
    const s = parseShared(r);
    const l = s === undefined ? parseLegacy(r) : undefined;
    if (s !== undefined) groupOf(groups, s).shared.push(s);
    else if (l !== undefined) groupOf(groups, l).legacy.push(l);
    else if (typeof r.id === 'string' && own.hosts.some((h) => isTagged(r.description, ruleTag(h)))) stray.push(r.id);
    else others.push(r);
  }
  for (const k of own.kinds) groupOf(groups, k);
  for (const [key, g] of groups) {
    for (const s of g.shared) for (const h of s.hosts) g.hosts.add(h);
    for (const l of g.legacy) if (!ownSet.has(l.host)) { g.hosts.add(l.host); if (!removed.has(l.host)) folded.add(l.host); }
    for (const h of own.hosts) { if (ownKeys.has(key)) g.hosts.add(h); else g.hosts.delete(h); }
    for (const h of removed) g.hosts.delete(h);
  }

  const phases: RuleOp[][] = [[], [], [], [], []];
  for (const g of groups.values()) planGroup(g, phases);
  for (const id of stray) phases[4]?.push({ op: 'delete', id, note: 'unrecognised rule tagged for this deploy\'s host' });
  const ops = phases.flat();
  const { final, peak } = simulate(current, ops);
  const desired = new Map([...groups].map(([k, g]) => [k, g.hosts]));
  return { ops, final, peak, desired, others, folded: [...folded].filter((h) => !ownSet.has(h)).sort() };
}

function planGroup(g: Group, phases: RuleOp[][]): void {
  const [addPatch, coveredDelete, post, dropPatch, rest] = phases as [RuleOp[], RuleOp[], RuleOp[], RuleOp[], RuleOp[]];
  const label = g.kind.label;
  const hostsOf = (r: SharedRule | LegacyRule): string[] => ('hosts' in r ? r.hosts : [r.host]);
  const coveredAfter = (r: SharedRule | LegacyRule): boolean => hostsOf(r).every((h) => g.hosts.has(h));
  const list = (hosts: Iterable<string>): string => [...hosts].sort().join(', ');
  const wanted = g.hosts.size > 0 ? renderShared(g.kind, g.hosts) : undefined;
  const anchor = wanted === undefined ? undefined : (g.shared[0] ?? g.legacy.find(coveredAfter) ?? g.legacy[0]);
  if (wanted !== undefined && anchor === undefined) post.push({ op: 'post', rule: wanted, note: `shared ${label}: ${list(g.hosts)}` });
  if (wanted !== undefined && anchor !== undefined) {
    const before = hostsOf(anchor);
    const from = 'host' in anchor ? ` (was ${anchor.host}'s per-host rule)` : '';
    const unchanged = 'hosts' in anchor && ruleFingerprint(wanted) === ruleFingerprint(renderShared(anchor, before));
    if (!unchanged && coveredAfter(anchor)) addPatch.push({ op: 'patch', id: anchor.id, rule: wanted, note: `shared ${label}: ${list(g.hosts)}${from}` });
    if (!unchanged && !coveredAfter(anchor)) {
      // It drops a host and may add others: add first, drop last, so no kept host is ever unserved in between.
      const union = new Set([...before, ...g.hosts]);
      if (union.size > before.length) addPatch.push({ op: 'patch', id: anchor.id, rule: renderShared(g.kind, union), note: `shared ${label}: ${list(union)}${from}` });
      dropPatch.push({ op: 'patch', id: anchor.id, rule: wanted, note: `shared ${label}: ${list(g.hosts)} (without ${list(before.filter((h) => !g.hosts.has(h)))})` });
    }
  }
  for (const r of [...g.shared, ...g.legacy]) {
    if (r === anchor) continue;
    const note = 'host' in r ? `per-host ${r.label} of ${r.host}` : `duplicate shared ${r.label}`;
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
