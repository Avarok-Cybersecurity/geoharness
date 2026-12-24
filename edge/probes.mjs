// GeoHarness probe redirects for Cloudflare Workers with static assets.
//
// Scanners request paths such as /.env, /.git/config, /wp-login.php or /secrets.json on every host. A path on this
// list that the site does not serve (the assets answer 404) is answered with a 302 to a public page the site names,
// marked noindex, so the scanner reads public information. Every other path is served as it is: a real file on this
// list (a site that publishes /config.json) is never shadowed, and an ordinary unknown path keeps its real 404, so
// search engines see no soft 404s.
//
// This list is the single source of truth: the Worker matches paths against it, and the deploy derives
// `assets.run_worker_first` from it, so the Worker runs only for paths that can match.

/**
 * File or directory names scanners probe, matched case-insensitively at the root or below any directory.
 * `*` matches any characters, `/` included. Keep entries specific: `.well-known/` must never match.
 */
export const PROBES = Object.freeze([
  // Dotfiles and tool state
  '.env', '.env.*', '.git', '.git/*', '.gitconfig', '.git-credentials', '.svn/*', '.hg/*',
  '.pypirc', '.npmrc', '.yarnrc', '.yarnrc.yml', '.netrc', '.pgpass', '.htpasswd', '.htaccess',
  '.aws/*', '.ssh/*', '.docker/*', '.kube/*', '.config/*', '.vscode/*', '.idea/*',
  '.DS_Store', '.bash_history', '.zsh_history',
  // Secrets and configuration
  'secrets.*', 'secret.*', 'credentials', 'credentials.*', 'config.yml', 'config.yaml', 'config.json',
  'id_rsa*', 'id_dsa*', 'id_ecdsa*', 'id_ed25519*', '*.pem', '*.key',
  // Common CMS and server endpoints
  'wp-admin', 'wp-admin/*', 'wp-login.php', 'wp-config.php*', 'xmlrpc.php', 'wp-content/*', 'wp-includes/*',
  'phpinfo.php', 'server-status', 'server-info',
  // Dumps and backups
  '*.sql', '*.sql.gz', '*.sql.zip', '*.bak', '*.dump',
]);

/** @param {string} glob */
function globSource(glob) {
  return glob.split('*').map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*');
}

/** undefined for an empty list: an empty alternation would match every path. */
const PROBE_RE = PROBES.length === 0 ? undefined : new RegExp(`(?:^|/)(?:${PROBES.map(globSource).join('|')})$`, 'i');

/**
 * True when a request path (as in `new URL(request.url).pathname`) is one scanners probe.
 * @param {string} pathname
 */
export function isProbe(pathname) {
  let path = pathname;
  try { path = decodeURIComponent(pathname); } catch { /* keep the raw path when it is not valid percent-encoding */ }
  return PROBE_RE !== undefined && PROBE_RE.test(path);
}

/**
 * The `assets.run_worker_first` patterns that send every probe path to the Worker: `/*<entry>`, whose `*` also matches
 * nothing, so one pattern covers the root and every directory (the array allows 100 entries). They are wider than the
 * list (`/*config.json` also matches /tsconfig.json); the Worker re-checks with `isProbe` and serves those as before.
 * Upper-case variants are not listed: a probe that differs only in case is served by the assets as before.
 * @returns {string[]}
 */
export function probeRoutes() {
  return [...new Set(PROBES.map((p) => (p.startsWith('*') ? `/${p}` : `/*${p}`)))];
}

/**
 * The response for a request: the redirect when the path is a probe the assets do not serve, else the assets' own.
 * @param {Request} request
 * @param {Response} assetResponse what env.ASSETS.fetch(request) answered
 * @param {string} target absolute URL of the public page probes are sent to
 */
export function probeResponse(request, assetResponse, target) {
  if (assetResponse.status !== 404 || !isProbe(new URL(request.url).pathname)) return assetResponse;
  return new Response(null, {
    status: 302,
    headers: { location: target, 'x-robots-tag': 'noindex', 'cache-control': 'public, max-age=3600' },
  });
}
