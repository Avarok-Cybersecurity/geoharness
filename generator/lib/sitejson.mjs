// .avarok/site.json: the project's entry in the portfolio's single source of truth, generated into
// the repository and never edited there. It carries the design (lib/design.mjs), what the project
// replaces with sourced reasons, its packages and the other projects the footer lists. Pure.
// Every key but `dependencies` is required and unknown keys are errors; `site_design`, `dependencies`
// and a `benchmark` may be null.
import { checkTable, isTable, list, oneOf, string } from './config.mjs';
import { DESIGN, glassRule } from './design.mjs';
import { dependenciesRule, dependenciesSchema } from './dependencies.mjs';

export const SITE_JSON = '.avarok/site.json';

const https = (v) => (typeof v === 'string' && /^https:\/\/[^\s"<>]+$/.test(v) ? undefined : 'must be an absolute https URL');
// A key that is always present but may be null. The checker sees it as optional once dropNulls has
// taken the nulls out; dropNulls itself reports the key when it is absent altogether.
const nullable = (fields) => ({ nullable: true, optional: true, table: fields });
// A version is pinned in an install command, so it holds no range and nothing a shell reads.
const version = (v) => (typeof v === 'string' && /^[0-9A-Za-z][0-9A-Za-z.+_-]*$/.test(v) ? undefined : 'must be an exact version');

const SCHEMA = {
  generated: string,
  generated_from: string,
  identity: { table: { id: string, name: string, repo: https, site: https, category: { table: { id: string, title: string } } } },
  site_design: nullable(DESIGN),
  replaces: list({
    name: string, url: https, registry: string, license: string, reference_version: string,
    benchmark: nullable({ headline: string, source: https }),
    reasons_obsoleted: list({ kind: string, text: string, source: https }, 1, Infinity),
  }, 0, Infinity),
  packages: list({ registry: oneOf('crates.io', 'npm', 'pypi', 'docker'), name: string, url: https, version }, 0, Infinity),
  // Files generated before the counts existed lack this key: the one that may be absent.
  dependencies: { ...nullable(dependenciesSchema(nullable)), absent: true },
  network: list({ id: string, name: string, tagline: string, headline: string, site: https }, 0, Infinity),
};

/** `value` without its null nullable keys, at any depth; a nullable key that is absent is an error. */
function dropNulls(value, fields, prefix, errors) {
  if (!isTable(value)) return value;
  for (const [key, rule] of Object.entries(fields)) {
    if (rule.nullable === true && rule.absent !== true && value[key] === undefined) errors.push(`${prefix}${key}: required (null when there is none)`);
  }
  return Object.fromEntries(Object.entries(value)
    .filter(([key, v]) => !(fields[key]?.nullable === true && v === null))
    .map(([key, v]) => {
      const rule = fields[key];
      if (rule?.list !== undefined && Array.isArray(v)) return [key, v.map((item, i) => dropNulls(item, rule.list, `${prefix}${key}[${i}].`, errors))];
      return [key, rule?.table === undefined ? v : dropNulls(v, rule.table, `${prefix}${key}.`, errors)];
    }));
}

/** The parsed file, validated. Throws one error listing every failure by dotted path. */
export function validateSiteJson(raw) {
  if (!isTable(raw)) throw new Error(`${SITE_JSON}: must be a JSON object`);
  const errors = [];
  checkTable(SCHEMA, dropNulls(raw, SCHEMA, '', errors), '', errors);
  if (isTable(raw.site_design)) errors.push(...glassRule(raw.site_design, 'site_design'));
  if (errors.length === 0) errors.push(...dependenciesRule(raw));
  if (errors.length > 0) throw new Error(`${SITE_JSON}:\n  ${errors.join('\n  ')}`);
  if (raw.site_design === null) throw new Error(`${SITE_JSON}: site_design is null, so this project has no site to build; give it a design in city.yaml first`);
  return raw;
}
