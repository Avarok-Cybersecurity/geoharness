import type { CfRule } from '../io/cloudflare/rulesets.js';
import { canonicalJson, isObject } from './json.js';
import type { LegacyOf, RuleFamily, RuleKind, SharedOf } from './shared-plan.js';
import { HOST_LIST, isSharedDescription, legacyDescription, parseHostList, renderHostList, SHARED_TAG } from './shared-rules.js';

/**
 * One Compression Rule (phase http_response_compression) for every GeoHarness site on the zone. Each site used to
 * write its own, and a Free zone allows ten: an eleventh site's deploy failed. Sharing keeps the zone at one rule.
 */
export interface CompressionKind extends RuleKind { algorithms: string[] }

/** zstd, then brotli, then gzip (citation cf-speed). */
export const ZSTD: CompressionKind = { label: 'zstd', algorithms: ['zstd', 'brotli', 'gzip'] };

const EXPR = new RegExp(`^\\(http\\.host in \\{(${HOST_LIST})\\}\\)$`);

function render(kind: CompressionKind, hosts: Iterable<string>): CfRule {
  return {
    description: `${SHARED_TAG} ${kind.label}`,
    expression: `(http.host in {${renderHostList(hosts, kind.label)}})`,
    action: 'compress_response',
    action_parameters: { algorithms: kind.algorithms.map((name) => ({ name })) },
    enabled: true,
  };
}

/** The algorithms of an enabled compress_response rule shaped exactly as GeoHarness writes it; undefined otherwise. */
function ownShapeAlgorithms(rule: CfRule): string[] | undefined {
  if (rule.action !== 'compress_response' || rule.enabled !== true || !isObject(rule.action_parameters)) return undefined;
  const params = rule.action_parameters;
  if (Object.keys(params).length !== 1 || !Array.isArray(params.algorithms) || params.algorithms.length === 0) return undefined;
  const names: string[] = [];
  for (const a of params.algorithms) {
    if (!isObject(a) || Object.keys(a).length !== 1 || typeof a.name !== 'string') return undefined;
    names.push(a.name);
  }
  return names;
}

function hostsOf(rule: CfRule): string[] | undefined {
  const m = typeof rule.expression === 'string' ? EXPR.exec(rule.expression) : null;
  return m === null ? undefined : parseHostList(m[1] ?? '');
}

function parseShared(rule: CfRule): SharedOf<CompressionKind> | undefined {
  if (!isSharedDescription(rule.description)) return undefined;
  const hosts = hostsOf(rule);
  const algorithms = ownShapeAlgorithms(rule);
  if (hosts === undefined || algorithms === undefined || typeof rule.id !== 'string') {
    const id = typeof rule.id === 'string' ? rule.id : '?';
    throw new Error(`Compression rule ${id} ("${String(rule.description)}") carries the ${SHARED_TAG} tag but not the shape ` +
      'GeoHarness writes (an enabled compress_response, guarded by http.host in {...}); it was edited outside GeoHarness. ' +
      'Restore it or delete it, then rerun. Nothing was changed.');
  }
  return { id: rule.id, hosts, label: String(rule.description).slice(SHARED_TAG.length + 1), algorithms };
}

function parseLegacy(rule: CfRule): LegacyOf<CompressionKind> | undefined {
  const d = legacyDescription(rule.description);
  const hosts = hostsOf(rule);
  const algorithms = ownShapeAlgorithms(rule);
  if (d === undefined || hosts === undefined || algorithms === undefined || typeof rule.id !== 'string') return undefined;
  return { id: rule.id, owner: d.owner, hosts, label: d.label, algorithms };
}

export const COMPRESSION_RULES: RuleFamily<CompressionKind> = {
  key: (k) => canonicalJson({ algorithms: k.algorithms }),
  render,
  parseShared,
  parseLegacy,
};
