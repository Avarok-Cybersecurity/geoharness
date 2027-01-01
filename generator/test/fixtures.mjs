// Inputs shaped like a real project's, shared by the tests. vortex's values, so a test reads as
// the site that ships; nothing here is imported by build.mjs or lib/.
export const geoharness = {
  site: { origin: 'https://vortex.avarok.net', name: 'vortex', language: 'en' },
  identity: {
    kind: 'person', name: 'Thomas Braun', url: 'https://thomaspbraun.com',
    sameAs: ['https://github.com/tbraun96', 'https://x.com/tbraun96'],
    organization: { name: 'Avarok', url: 'https://avarok.net' },
  },
};

const BENCH = 'bench/results/cores-t4.jsonl';
const rec = (impl, workload, rep, value) => ({
  impl, workload, threads: 4, rep, valid: true, cpu: 'Apple M4 Pro', node: 'v22.23.3',
  ...(workload === 'latency' ? { p50us: value } : { tasksPerSec: value }),
});

/** Five repetitions per cell; medians 686000 (ours) and 131000 (piscina) for echo, 4.4 and 11.7 µs p50. */
export const benchData = {
  [BENCH]: [
    ...[686000, 680000, 690000, 700000, 600000].map((v, i) => rec('vortex@ce:rust', 'echo', i, v)),
    ...[131000, 130000, 132000, 140000, 120000].map((v, i) => rec('piscina', 'echo', i, v)),
    ...[4.4, 4.3, 4.5, 4.6, 4.2].map((v, i) => rec('vortex@ce:rust', 'latency', i, v)),
    ...[11.7, 11.6, 11.8, 12, 11].map((v, i) => rec('piscina', 'latency', i, v)),
    { ...rec('piscina', 'echo', 9, 1), valid: false },
  ].map((r) => JSON.stringify(r)).join('\n'),
};

const selection = (workload, metric, better) => ({
  file: BENCH, key: 'impl', where: { workload, threads: 4, valid: true }, metric, ours: 'vortex@ce:rust', theirs: 'piscina', better,
});

/** A complete, valid refresh.toml (parsed). Tests clone it and break one key. */
export function refresh() {
  return {
    manifest: 'package.json',
    contact: 'contact@avarok.net',
    docsDirs: ['docs', 'docs/design'],
    docsDescription: 'The {name} documentation: compatibility with {replaces.name} {replaces.version}.',
    homeCards: ['How it works'],
    software: { programmingLanguage: ['TypeScript', 'Rust'], applicationSubCategory: 'Node.js library' },
    hero: {
      headline: 'A drop-in replacement for {replaces.name}, up to {stat1} faster.',
      lede: 'Same API & options.',
      actions: [{ label: 'Get started', href: '/#quick-start' }, { label: 'Source', href: '{repo}' }],
      migration: ['// one line', "- import { Piscina } from 'piscina';", "+ import { Piscina } from '@avarok/vortex';", '', 'const pool = new Piscina();'],
    },
    stats: [
      { label: 'throughput', sub: '{ours} vs {theirs} tasks/s', from: selection('echo', 'tasksPerSec', 'higher') },
      { label: 'lower p50 latency', sub: '{ours} vs {theirs} µs', from: selection('latency', 'p50us', 'lower') },
      { label: 'on the suite', sub: '154 tests', value: '0 fail' },
    ],
    bench: {
      file: BENCH, key: 'impl', where: { workload: 'echo', threads: 4, valid: true }, metric: 'tasksPerSec',
      title: 'Throughput, echo', caption: 'Median of {runs} runs on an {cpu}, Node {node}.', unit: 'tasks per second',
      rows: [{ match: 'vortex@ce:rust', label: 'vortex', ours: true }, { match: 'piscina', label: 'piscina 5.3.2', ours: false }],
    },
    nav: [{ label: 'Docs', href: '/docs/' }, { label: 'GitHub', href: '{repo}' }, { label: 'npm', href: '{registry}' }],
  };
}

/** A valid site design; tests clone it and change one key. */
export function design() {
  return {
    template: 'aurora', seed: 2847561093, mode: 'auto',
    palette: { accent: { light: '#08745a', dark: '#3fd6a8' }, brand: { light: '#5b47a0', dark: '#a998f7' }, neutral: 'cool' },
    type: 'bricolage', hero: 'chart', texture: { grain: 'fine', field: 'mesh' },
    glass: { blur: 'high', tint: 'clear', pattern: 'plain' },
    shape: { radius: 'round', border: 'hairline' }, density: 'regular', motion: 'subtle',
  };
}

/** A complete, valid .avarok/site.json (parsed). */
export function siteJson() {
  return {
    generated: 'Generated from city.yaml. Do not edit.',
    generated_from: '0123456789abcdef0123456789abcdef01234567',
    identity: { id: 'vortex', name: 'vortex', repo: 'https://github.com/Avarok-Cybersecurity/vortex', site: 'https://vortex.avarok.net', category: { id: 'performance', title: 'Performance and systems' } },
    site_design: design(),
    replaces: [{
      name: 'piscina', url: 'https://github.com/piscinajs/piscina', registry: 'npm:piscina', license: 'MIT', reference_version: '5.3.2',
      benchmark: { headline: 'up to 5.2× faster than piscina', source: 'https://github.com/Avarok-Cybersecurity/vortex/blob/HEAD/bench/results/cores-t4.jsonl' },
      reasons_obsoleted: [{ kind: 'speed', text: '686k against 131k tasks per second.', source: 'https://github.com/Avarok-Cybersecurity/vortex/blob/HEAD/bench/results/cores-t4.jsonl' }],
    }],
    packages: [{ registry: 'npm', name: '@avarok/vortex', url: 'https://www.npmjs.com/package/@avarok/vortex', version: '0.1.1' }],
    network: [{ id: 'tinto', name: 'tinto', tagline: 'Terminal colours', headline: '5.11× faster than colored', site: 'https://tinto.avarok.net' }],
  };
}

/** site.json `dependencies`: ours against the replaced package, whose count is a lower bound. Absent from siteJson(). */
export function dependencies() {
  return {
    ours: { registry: 'npm', name: '@avarok/vortex', version: '0.1.1', total: 0, installed: 0, compiled_in: 0 },
    target: { registry: 'npm', name: 'piscina', version: '5.3.2', total: 2, installed: 2, compiled_in: null },
    other_targets: [], platform: 'x86_64-unknown-linux-gnu', measured_at: '2027-01-01', summary: 'dependencies: 0, piscina at least 2',
  };
}

export const packageJson = JSON.stringify({
  name: '@avarok/vortex', version: '0.1.1', license: 'MIT OR Apache-2.0',
  description: 'Drop-in replacement for piscina 5.3.2', homepage: 'https://vortex.avarok.net',
  repository: { type: 'git', url: 'git+https://github.com/Avarok-Cybersecurity/vortex.git' },
  keywords: ['piscina', 'worker-threads'], engines: { node: '>=20' },
});
