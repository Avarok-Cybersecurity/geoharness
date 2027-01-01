// .avarok/site.json `dependencies`: how many other packages reach the user's machine with ours and
// with each one it replaces, counted the same way by the portfolio. The site shows these numbers
// and no others: the schema, the rules between its keys, and the block a page shows. Pure.
import { escapeHtml as esc } from './markdown.mjs';
import { isTable, list, string } from './config.mjs';

const isWhole = (v) => Number.isInteger(v) && v >= 0;
const whole = (v) => (v === null || isWhole(v) ? undefined : 'must be a whole number, or null when it was not counted');
const day = (v) => {
  const date = typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T00:00:00Z`) : undefined;
  return date !== undefined && !Number.isNaN(date.getTime()) && date.toISOString().startsWith(v) ? undefined : 'must be a date, YYYY-MM-DD';
};

/** `total` null: not counted. `compiled_in` null beside a total: what is built in is not published in full, so the total is a lower bound. */
const COUNT = { registry: string, name: string, version: string, total: whole, installed: whole, compiled_in: whole };

/** `target` is null for a project that replaces nothing; `other_targets` follow `replaces` after its first entry. */
export const dependenciesSchema = (nullable) => ({
  ours: { table: COUNT }, target: nullable(COUNT), other_targets: list(COUNT, 0, Infinity),
  platform: string, measured_at: day, summary: string,
});

const targets = (d) => (d.target === null ? d.other_targets : [d.target, ...d.other_targets]);

function countErrors(count, path) {
  const { total, installed, compiled_in: compiled } = count;
  if (total === null) return installed === null && compiled === null ? [] : [`${path}: installed and compiled_in must be null when total is`];
  return installed > total ? [`${path}: ${installed} installed are more than the total of ${total}`] : [];
}

/** The rules between keys, for a site.json whose schema holds: sums, and counts of the packages and projects it lists. */
export function dependenciesRule({ dependencies, packages, replaces }) {
  if (!isTable(dependencies)) return [];
  const { ours } = dependencies, counted = targets(dependencies), errors = countErrors(ours, 'dependencies.ours');
  counted.forEach((c, i) => errors.push(...countErrors(c, i === 0 ? 'dependencies.target' : `dependencies.other_targets[${i - 1}]`)));
  if (!packages.some((p) => p.registry === ours.registry && p.name === ours.name && p.version === ours.version)) {
    errors.push(`dependencies.ours: ${ours.registry}:${ours.name}@${ours.version} is not one of the packages`);
  }
  if (counted.length !== replaces.length) errors.push(`dependencies: counts ${counted.length} replaced packages, but replaces lists ${replaces.length}`);
  return errors;
}

const isLowerBound = (c) => c.total !== null && c.compiled_in === null;
const figure = (c) => (c.total === null ? 'not counted' : isLowerBound(c) ? `at least ${c.total}` : String(c.total));
const entry = (c, cls) => `<div${cls}><dt>${esc(c.name)} ${esc(c.version)}</dt><dd class="num">${figure(c)}</dd></div>`;

/** Both counts for the i-th replaced package; '' for a site.json without counts. */
export function dependencyCounts(dependencies, i) {
  if (!isTable(dependencies)) return '';
  const { ours, platform, measured_at: date } = dependencies, theirs = targets(dependencies)[i];
  const why = isLowerBound(ours) || isLowerBound(theirs) ? ' “At least”: what is built into the package is not published in full.' : '';
  return `<div class="deps"><p class="deps-t">Dependencies, all levels</p><dl>${entry(ours, ' class="ours"')}${entry(theirs, '')}</dl>` +
    `<p class="deps-n">Counted for ${esc(platform)}, <time datetime="${date}">${date}</time>.${why}</p></div>`;
}
