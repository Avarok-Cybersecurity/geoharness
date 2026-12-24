import type { CfRule } from '../io/cloudflare/rulesets.js';
import { canonicalJson } from './json.js';

/** `geoharness:<host>` — the only marker by which GeoHarness recognises rules it owns. */
export function ruleTag(host: string): string {
  return `geoharness:${host}`;
}

/** True when the description starts with the tag and the host name ends there (so a.com never owns a.com.evil). */
export function isTagged(description: unknown, tag: string): boolean {
  if (typeof description !== 'string' || !description.startsWith(tag)) return false;
  const next = description.charAt(tag.length);
  return next === '' || !/[a-z0-9.-]/i.test(next);
}

const COMPARED = ['description', 'expression', 'action', 'action_parameters', 'enabled'] as const;

export function ruleFingerprint(rule: CfRule): string {
  const picked: Record<string, unknown> = {};
  for (const k of COMPARED) picked[k] = rule[k];
  return canonicalJson(picked);
}
