import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as h from '../lib/parts.mjs';
import { makeSite } from '../lib/site.mjs';
import { readManifest } from '../lib/manifest.mjs';
import { NO_ADDON } from '../lib/addon.mjs';
import { benchData, geoharness as config, packageJson, refresh, siteJson } from './fixtures.mjs';
import { assemble } from '../lib/assemble.mjs';
import { designs, projectInputs } from './project.mjs';

const ahead = readManifest('package.json', JSON.stringify({ ...JSON.parse(packageJson), version: '9.9.9' }));
const make = (json, pkg = ahead, r = refresh()) => makeSite({ config, refresh: r, siteJson: json, pkg, data: benchData, addon: NO_ADDON });

test('install commands pin the published version exactly, per registry', () => {
  const on = (registry, name, version) => h.installSnippets([{ registry, name, url: 'https://example.com', version }], undefined)[0].command;
  assert.equal(on('npm', '@avarok/vortex', '0.1.1'), 'npm install --save-exact @avarok/vortex@0.1.1');
  assert.equal(on('crates.io', 'heapdex', '0.1.1'), 'cargo add heapdex@=0.1.1');
  assert.equal(on('pypi', 'hueline', '0.1.0'), 'pip install hueline==0.1.0');
  assert.equal(on('docker', 'avarok/vortex', 'latest'), 'docker pull avarok/vortex');
});

test('a repository whose manifest is ahead of the registry still shows the published version', () => {
  const site = make(siteJson());
  assert.equal(site.pkg.version, '0.1.1');
  assert.match(h.chips(site), /v0\.1\.1 on npm/);
});

test('no page of any template names the unpublished version as the package\'s', () => {
  for (const [id, design] of Object.entries(designs())) {
    const inputs = projectInputs(design);
    const built = assemble({ ...inputs, pkg: { ...inputs.pkg, version: '9.9.9' } });
    for (const page of built.pages) assert.doesNotMatch(page.html, /9\.9\.9/, `${id} ${page.route}`);
    assert.match(built.pages.find((p) => p.route === '/').html, /"softwareVersion":"0\.3\.0"/, id);
  }
});

test('PyPI and crates.io names are matched as the registry matches them', () => {
  const json = { ...siteJson(), packages: [{ registry: 'pypi', name: 'scribal-md', url: 'https://example.com', version: '0.1.1' }] };
  assert.equal(make(json, { ...ahead, registry: 'pypi', name: 'scribal_md' }).pkg.version, '0.1.1');
});

test('a package no registry has yet keeps the manifest\'s version and does not claim a registry', () => {
  const site = make({ ...siteJson(), packages: [] }, ahead, { ...refresh(), installCommand: 'make install' });
  assert.equal(site.pkg.version, '9.9.9');
  assert.match(h.chips(site), /<span class="chip live">v9\.9\.9<\/span>/);
  assert.doesNotMatch(h.chips(site), /on npm/);
});
