// Probe redirects as the generated Worker runs them, against a stand-in for env.ASSETS.
import { describe, expect, it } from 'vitest';
import { isProbe, PROBES, probeResponse, probeRoutes } from './probes.mjs';

const TARGET = 'https://example.com/projects.json';
/** Paths scanners were seen requesting, and their usual variants. */
const PROBE_PATHS = ['/.pypirc', '/config.yml', '/secrets.json', '/.env', '/.env.production', '/api/.env', '/.git/config', '/.git/HEAD',
  '/.npmrc', '/.aws/credentials', '/.ssh/id_rsa', '/.DS_Store', '/credentials.json', '/config.yaml', '/config.json', '/server.key',
  '/certs/cert.pem', '/id_ed25519', '/wp-admin/', '/wp-login.php', '/blog/wp-login.php', '/xmlrpc.php', '/phpinfo.php',
  '/server-status', '/backup.sql', '/db.sql.gz', '/site.bak', '/.ENV', '/%2Eenv'];
const PAGES = ['/', '/about/', '/docs/install/', '/robots.txt', '/sitemap.xml', '/llms.txt', '/projects.json', '/tsconfig.json',
  '/.well-known/security.txt', '/assets/app.js', '/environment/', '/keys/', '/configuration/'];

/**
 * env.ASSETS for a site serving `files` with its 404 page for everything else.
 * @param {string[]} files
 * @returns {(path: string) => Response}
 */
function assets(files) {
  return (path) => (files.includes(path) ? new Response('page', { status: 200 }) : new Response('<h1>Not found</h1>', { status: 404 }));
}
/** @param {string} path @param {string[]} [files] */
const serve = (path, files = []) => probeResponse(new Request(`https://site.example${path}`), assets(files)(path), TARGET);

describe('probe redirects', () => {
  it('send each probe path the site does not serve to the target: 302, its Location, noindex', () => {
    for (const p of PROBE_PATHS) {
      const r = serve(p);
      expect([p, r.status, r.headers.get('location'), r.headers.get('x-robots-tag')]).toEqual([p, 302, TARGET, 'noindex']);
    }
  });

  it('leave a real page alone (200, no redirect)', async () => {
    for (const p of PAGES) {
      const r = serve(p, [p]);
      expect([p, r.status, r.headers.get('location'), await r.text()]).toEqual([p, 200, null, 'page']);
    }
  });

  it('keep a real 404 for an unknown path that is not a probe', () => {
    const random = `/no-such-page-${Math.random().toString(36).slice(2)}`;
    for (const p of [random, ...PAGES]) {
      const r = serve(p);
      expect([p, r.status, r.headers.get('location')]).toEqual([p, 404, null]);
    }
  });

  it('never shadow a file the site really serves, even one on the list', () => {
    for (const p of ['/config.json', '/config.yml', '/secrets.json']) expect(serve(p, [p]).status).toBe(200);
  });

  it('never match .well-known', () => {
    for (const p of ['/.well-known/security.txt', '/.well-known/acme-challenge/x', '/.well-known/']) expect(isProbe(p)).toBe(false);
  });
});

describe('run_worker_first patterns', () => {
  /** Cloudflare's glob: `*` matches any characters, none included. */
  /** @param {string} glob @param {string} path */
  const globMatches = (glob, path) => new RegExp(`^${glob.split('*').map((/** @type {string} */ s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`).test(path);

  it('stay within the 100 entries Cloudflare allows', () => {
    expect(probeRoutes().length).toBeLessThanOrEqual(100);
  });

  it('send every lower-case probe path to the Worker', () => {
    for (const p of PROBE_PATHS.filter((x) => x === x.toLowerCase() && !x.includes('%'))) {
      expect(probeRoutes().some((g) => globMatches(g, p)), p).toBe(true);
    }
  });

  it('come from the one list: an entry added there is routed and matched', () => {
    expect(PROBES.length).toBeGreaterThan(0);
    for (const entry of PROBES) {
      const sample = `/x/${entry.replace(/\*/g, 'z')}`;
      expect(isProbe(sample), sample).toBe(true);
      expect(probeRoutes().some((g) => globMatches(g, sample)), sample).toBe(true);
    }
  });
});
