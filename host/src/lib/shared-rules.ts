import type { RewriteRule } from '../core/types-index.js';
import type { CfRule } from '../io/cloudflare/rulesets.js';
import { canonicalJson, isObject } from './json.js';
import { coverageOf, type LegacyOf, type RuleFamily, type RuleKind, type SharedOf } from './shared-plan.js';

/**
 * Description prefix of the URL Rewrite rules that every GeoHarness site on a zone shares. `*` is not a host name,
 * so `isTagged(…, ruleTag(host))` never mistakes a shared rule for one host's rule, and older GeoHarness versions
 * (which replace only `geoharness:<host>` rules) keep shared rules verbatim.
 */
export const SHARED_TAG = 'geoharness:*';

/**
 * One kind of markdown-twin rule, without its host guard: `tail` is everything after the guard's `<host clause> and `,
 * so a per-host rule `(http.host eq "a" and T` and the shared rule `(http.host in {"a" "b"} and T` have the same kind.
 */
export interface RewriteKind extends RuleKind { tail: string; pathExpression: string }
export type SharedRule = SharedOf<RewriteKind>;
/** A per-host rule as GeoHarness before shared rules wrote it (`geoharness:<host> <label>`, guarded by `http.host eq`). */
export type LegacyRule = LegacyOf<RewriteKind>;

const HOST = '[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?';
/** `"a" "b"` as in `http.host in {"a" "b"}`; capture it and read it back with `parseHostList`. */
export const HOST_LIST = `"${HOST}"(?: "${HOST}")*`;
const SHARED_EXPR = new RegExp(`^\\(http\\.host in \\{(${HOST_LIST})\\} and (.+)$`, 's');
const LEGACY_DESC = new RegExp(`^geoharness:(${HOST}) (.+)$`, 's');

/** The hosts of an `http.host in {...}` set, sorted and de-duplicated so the same set always renders the same text. */
export function renderHostList(hosts: Iterable<string>, label: string): string {
  const set = [...new Set(hosts)].sort();
  if (set.length === 0) throw new Error(`shared rule "${label}" needs at least one host`);
  return set.map((h) => `"${h}"`).join(' ');
}

export function parseHostList(list: string): string[] {
  return list.split(' ').map((h) => h.slice(1, -1));
}

/** The owner host and label of a `geoharness:<host> <label>` description; undefined for any other. */
export function legacyDescription(description: unknown): { owner: string; label: string } | undefined {
  const d = typeof description === 'string' ? LEGACY_DESC.exec(description) : null;
  return d === null ? undefined : { owner: d[1] ?? '', label: d[2] ?? '' };
}

export function kindKey(k: RewriteKind): string {
  return canonicalJson({ tail: k.tail, path: k.pathExpression });
}

function legacyPrefix(host: string): string {
  return `(http.host eq "${host}" and `;
}

/** The host-free kind of a rule the core rendered for `host` (contract: guarded by `http.host eq "<host>"`). */
export function kindOfCoreRule(r: RewriteRule, host: string): RewriteKind {
  const desc = `geoharness:${host} `;
  const prefix = legacyPrefix(host);
  if (!r.description.startsWith(desc) || !r.expression.startsWith(prefix)) {
    throw new Error(`core rewrite rule "${r.description}" is not tagged and guarded for ${host}`);
  }
  return { label: r.description.slice(desc.length), tail: r.expression.slice(prefix.length), pathExpression: r.pathExpression };
}

/** The shared rule of `kind` for `hosts`, sorted so that the same set always renders the same expression. */
export function renderShared(kind: RewriteKind, hosts: Iterable<string>): CfRule {
  return {
    description: `${SHARED_TAG} ${kind.label}`,
    expression: `(http.host in {${renderHostList(hosts, kind.label)}} and ${kind.tail}`,
    action: 'rewrite',
    action_parameters: { uri: { path: { expression: kind.pathExpression } } },
    enabled: true,
  };
}

/** The path expression of an enabled rewrite rule shaped exactly as GeoHarness writes it; undefined otherwise. */
function ownShapePath(rule: CfRule): string | undefined {
  if (rule.action !== 'rewrite' || rule.enabled !== true || !isObject(rule.action_parameters)) return undefined;
  const params = rule.action_parameters;
  if (Object.keys(params).length !== 1 || !isObject(params.uri) || Object.keys(params.uri).length !== 1) return undefined;
  const path = params.uri.path;
  if (!isObject(path) || Object.keys(path).length !== 1 || typeof path.expression !== 'string') return undefined;
  return path.expression;
}

export function isSharedDescription(description: unknown): boolean {
  return typeof description === 'string' && description.startsWith(`${SHARED_TAG} `);
}

/**
 * undefined for a rule that is not shared. A rule carrying the shared tag in any other shape was edited outside
 * GeoHarness: merging into it could serve the wrong twin on another site, so this throws instead of guessing.
 */
export function parseShared(rule: CfRule): SharedRule | undefined {
  if (!isSharedDescription(rule.description)) return undefined;
  const id = typeof rule.id === 'string' ? rule.id : '?';
  const m = typeof rule.expression === 'string' ? SHARED_EXPR.exec(rule.expression) : null;
  const pathExpression = ownShapePath(rule);
  if (m === null || pathExpression === undefined || typeof rule.id !== 'string') {
    throw new Error(`URL Rewrite rule ${id} ("${String(rule.description)}") carries the ${SHARED_TAG} tag but not the shape ` +
      'GeoHarness writes (an enabled rewrite of the path, guarded by http.host in {...}); it was edited outside GeoHarness. ' +
      'Restore it or delete it, then rerun. Nothing was changed.');
  }
  const hosts = parseHostList(m[1] ?? '');
  const label = String(rule.description).slice(SHARED_TAG.length + 1);
  return { id: rule.id, hosts, label, tail: m[2] ?? '', pathExpression };
}

/** undefined unless the rule is exactly a per-host markdown-twin rule of an earlier GeoHarness version. */
export function parseLegacy(rule: CfRule): LegacyRule | undefined {
  const d = legacyDescription(rule.description);
  if (d === undefined || typeof rule.id !== 'string' || typeof rule.expression !== 'string') return undefined;
  const prefix = legacyPrefix(d.owner);
  const pathExpression = ownShapePath(rule);
  if (!rule.expression.startsWith(prefix) || pathExpression === undefined) return undefined;
  return { id: rule.id, owner: d.owner, hosts: [d.owner], label: d.label, tail: rule.expression.slice(prefix.length), pathExpression };
}

/** The zone's shared URL Rewrite rules (phase http_request_transform), one per markdown-twin kind. */
export const REWRITE_RULES: RuleFamily<RewriteKind> = { key: kindKey, render: renderShared, parseShared, parseLegacy };

/** Which hosts each kind of URL Rewrite rule serves on the zone, from shared and per-host rules alike. */
export function coverage(rules: readonly CfRule[]): Map<string, Set<string>> {
  return coverageOf(REWRITE_RULES, rules);
}
