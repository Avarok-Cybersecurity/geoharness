# Changelog

All notable changes to GeoHarness are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- Project sites: `.avarok/site.json` may carry `dependencies`, the measured number of packages that reach the user's
  machine with the project and with each one it replaces. It is checked (whole numbers that add up, a date, counts of
  the listed packages and versions, one per replaced package) and both numbers are shown with their versions, platform
  and date; a count that is a lower bound says "at least" and why. A file without the key builds as before. The reason
  kind `supply-chain` has a label.

- Project sites: the new adapter `project` builds a software project's site with a generator shipped in the action
  (`generator/`, bundled as `dist/generator.mjs`), so a repository carries no copy of it and installs nothing. One
  input, `site_design.template` in the repository's generated `.avarok/site.json`, picks one of four templates, each
  its own layout: `aurora` (frosted glass tiles over a seeded field), `reeded` (a wall of fluted glass panes),
  `gazette` (a broadsheet) and `blueprint` (a technical drawing). The design block also sets a seed, the first-visit
  theme, an accent and a brand hue per theme, a neutral family, one of seven type pairings, the hero's lead object,
  grain, the background field, glass blur, tint and pattern, corner radius, border weight, density and motion. Every
  key is required; an unknown key or value fails with its dotted path, and nothing has a default. Text colours are
  derived from the palette and measured (7:1 for body text, 4.5:1 on every surface, glass over the strongest point of
  the field included); a palette that cannot hold them stops the build. Seventeen SIL OFL 1.1 faces are vendored with
  their licences and local fallbacks measured to their metrics. `.github/workflows/generator.yml` builds the fixture
  project in every template and holds each to the Lighthouse gate. See `docs/project-sites.md`.

- Probe redirects (new required input `probe-redirect`: an https URL, or `off`). Scanners request paths such as
  `/.env`, `/.git/config`, `/.pypirc`, `/config.yml`, `/secrets.json` or `/wp-login.php` on every host. A path on the
  list in `edge/probes.mjs` (the one source: dotfiles and tool state, secrets and configuration files, keys, CMS and
  server endpoints, dumps and backups) that the site does not serve now answers a 302 to `probe-redirect` with
  `X-Robots-Tag: noindex`. A real file is never shadowed (the assets are asked first, and only their 404 is replaced),
  `.well-known/` never matches, and any other unknown path keeps its real 404, so there are no soft 404s. The generated
  Worker gains a small script that runs only for those paths (`assets.run_worker_first`, derived from the same list,
  54 of the 100 entries allowed); the negotiate fallback composes with it. The new check `probes.served` runs on the
  pre-deploy local server and after deploy: `/.env` must answer the 302 with noindex, and an unknown path a 404. The
  pages target, a repo-owned wrangler config and a single-page application must set `off`.

- Certificate renewal: `[[certificates]]` in geoharness.toml names a TLS pair the site serves as `<path>.pem` and
  `<path>.key` (`domain`, `path`, `renewWithinDays`, `keyType`, `acmeDirectory`, `acmeEmail`, all required). A new
  `certificates` stage, between build and process, keeps the live pair byte for byte while it has more than
  `renewWithinDays` left, its one SAN is `domain` and its key matches; otherwise it renews with a pinned lego
  (4.35.2, sha256-checked) through Cloudflare DNS-01, the token passed only as lego's `CF_DNS_API_TOKEN`. A failed
  renewal while the live certificate is still valid warns and ships the live pair; it fails the run only when the
  live pair is expired, missing or unusable. Dry runs never issue. The new input `certificate-renewal` (`auto` or
  `force`, for a hand-started run) is required exactly when `[[certificates]]` is present. Preflight probes Zone Read
  and DNS Write on each certificate's zone (feature `certificates`), and after deploy the live check
  `certificates.served` compares the served certificate's SHA-256 fingerprint with the deployed one, with
  `rollback-on-failure` applying. A site without `[[certificates]]` is unaffected.
- HTTP `Link` headers in `_headers`, as the head tags already promised: every page declares its markdown twin
  (`rel="alternate"; type="text/markdown"`) and llms.txt (`rel="describedby"`), every twin its page
  (`rel="canonical"`). Directory-style sites use two generic `:splat` rules whatever their size (exact rules where a
  generic one would be wrong); the rules are written all or none within Cloudflare's 100-rule cap (warning
  `headers.link_skipped`).
- Generated JSON-LD is one `@graph`: a top-level Organization or Person node (`@id` `<identity.url>#organization`
  or `#person`, with `sameAs`), a `WebSite` node on the home page and the `WebPage`, linked by `@id`. Author JSON-LD
  is still never replaced. New optional `identity.logo` and `identity.email`.
- Advisory audit checks for gaps an independent geo.new audit found and GeoHarness scored as perfect:
  `extract.quotable_sections`, `signals.description_length`, `signals.entity_node`, `signals.website_node`,
  `signals.contact`, `signals.trust_links` and the live `signals.live_link_header` (also in the config-less
  `geoharness audit <url>`). [docs/geo-new-parity.md](docs/geo-new-parity.md), generated by `npm run docs`, maps all
  192 geo.new checks onto GeoHarness with the evidence for each decision.

### Changed

- Project sites show the version the registry has. The badge, the footer line, the structured data and the install
  commands use `packages[].version` of `.avarok/site.json`, not the manifest, so a merge before the release no longer
  advertises a version nobody can install. Install commands pin it exactly (`npm install --save-exact name@1.2.3`,
  `cargo add name@=1.2.3`, `pip install name==1.2.3`) and wrap instead of scrolling out of view. A package no registry
  lists yet no longer shows "on npm".

- Lighthouse gate: performance must reach 99 (accessibility, best practices and SEO stay at 100), and a URL that
  misses any minimum after its 3 runs is measured 6 more times (`lhci collect --additive`, once) and judged on the
  median of all 9, the first 3 included. Measured on GitHub-hosted runners against an unchanged live site (630 runs,
  21 pages, Lighthouse 13.6, simulated throttling): performance was 100 in 82% of runs, 99 in 17%, 98 in 1%; every page
  dipped at least once, through simulated FCP moving from about 0.8 s to 1.5–1.75 s or TBT over 100 ms with the same
  requests and bytes. A median of 3 at 100 failed a 20-page gate about 5 times in 6 on that data (median of 19: 1 in
  30); at 99 with the extra runs it passes 99.8%. The other three categories did not vary.
- URL Rewrite rules are shared by every GeoHarness site on a zone: 3 per zone (a fourth for a site with file-style
  pages) instead of 3 per host, described `geoharness:* markdown twin (…)` and guarded by `http.host in {…}`, so
  matching and rewriting are unchanged for every host. A deploy reads the zone, adds its own hosts and writes only
  the rules that change, one rule per call (Rulesets API `POST`/`PATCH`/`DELETE …/rules/{id}`, citation
  `cf-rulesets-api`), never resending other rules. Per-host `geoharness:<host>` rules of earlier versions are folded
  in on the first run (each kind's first per-host rule rewritten in place, then the covered ones deleted), so no host
  is unserved between writes and folding adds no rule. Cloudflare has no conditional write, so after writing the run
  waits 5 s, re-reads and re-merges if a concurrent deploy dropped one of its hosts (3 attempts). The budget
  preflight counts the shared rules and the peak while migrating. New input `zone-remove-hosts` is the only way a
  host leaves the shared rules.
- `extra-optimizations` is required and has no default (it was `all`). Its settings are zone-wide — Bot Fight Mode,
  AI-bot blocking, email obfuscation and Rocket Loader change for every host on the zone, APIs included — so a site
  that left the input out silently changed its neighbours. Workflows that omit it now fail at input validation.

- The advisory category `signals` is titled "Signals (advisory)"; scores of sites without entity JSON-LD, contact
  and trust links or `Link` headers drop accordingly (geo.avarok.net: see the pull request).

- The pre-deploy Lighthouse gate audits the output served by `wrangler dev --local` (or `wrangler pages dev`)
  with the deploy's own config, so `_headers`, `html_handling` and 404 handling apply; lhci's static server
  ignored them and passed a CSP that scored SEO 92 in production.
- `_headers`: a GeoHarness rule whose URL pattern the site already uses is merged into that site rule, so
  `wrangler dev` (last rule per pattern wins) serves the same headers as production.
- Generated Worker `compatibility_date` is 2026-10-30, the newest the pinned wrangler's runtime supports.

### Fixed

- Lighthouse stage: when another program takes a port before the local server has it, the server is started on others,
  five times at most.
- Project sites: a word longer than the line, such as a chain of calls in a benchmark title, breaks instead of making a
  narrow page scroll sideways.
- A site with probe redirects on could not issue its first certificate. `.pem` and `.key` are paths scanners probe,
  so a site that serves no certificate yet answers the 302 to `probe-redirect` for them, not a 404, and the
  certificates stage stopped on the unexpected status. That redirect now reads as "no certificate served", exactly as
  a 404 does; a redirect to anywhere else, or from a site without `probe-redirect`, still stops the run.

- An eleventh GeoHarness site on a Free zone failed at the zone stage ("11 out of 10"): each site wrote its own
  Compression Rule. Every site on a zone now shares one, `geoharness:* zstd`, with the same action and parameters and
  the zone's hosts in one `http.host in {...}` set; a deploy adds its own hosts to it idempotently, one rule per
  write, the same way as the shared URL Rewrite rules (the planner is now one, parameterised by rule family). The
  first deploy folds the per-host rules of earlier versions into it, never holding more rules than the zone already
  did; `zone-remove-hosts` takes a host out of it too. Sites still on an earlier version keep deploying: they add back
  their own per-host rule beside the shared one, and the next deploy of this version folds it in.

- Post-deploy verification waits for the new build to be served steadily, not once. While a new Worker version
  propagates, the edge can answer the same request with the new build and then the previous one: heapdex.avarok.net
  (run 51402146040) passed the poll at once, and the audit's identical request for `/` two seconds later read the
  previous build, so `index.live_build` failed and the deploy rolled back (the failure is printed after the live
  Lighthouse gate, eleven minutes later, but was observed four seconds after deploy). The HTML was already sent with
  `Cache-Control: public, max-age=0, must-revalidate`. The poll now needs 3 consecutive rounds, 10 s apart, in which
  every build request serves the build; a stale answer restarts the count, and the 5-minute bound still fails and
  rolls back a build that never holds.
- Post-deploy verification no longer reads a cached previous build after its poll said the new one was live. The
  poll fetched `/?geoharness-poll=<id>`: a query string misses the edge cache and reaches the new version at once,
  while `/` itself was still served from cache, so `index.live_build` saw the previous build seconds later and the
  deploy rolled back (avarok.net run 51367678543, thomaspbraun.com run 51370725763). The poll now sends the live
  check plan's own build-meta requests (same URL, user agent and Accept, redirects not followed) until every one
  serves the deployed build, within the same bound (10 s apart, 5 min); a build that never appears still fails and
  rolls back.
- The Lighthouse gate could fail a healthy site with NO_NAVSTART. Each run navigated from about:blank to a page
  sent with `Cross-Origin-Opener-Policy`, which Chrome must commit in a fresh renderer; on a loaded runner that
  renderer sometimes emitted the page's navigationStart before it joined the trace (3 of 112 runs on
  ubuntu-latest, 0 of 112 with COOP removed). lhci retries a failed run twice, so this stayed hidden until one
  run lost all three attempts. Runs now start from the first audited page (lhci `settings.blankPage`), a
  same-origin HTML page with the same COOP, so the audited navigation stays in the traced renderer.

- The Lighthouse gates audited the sitemap's first `lighthouse-max-urls` entries whatever they were, so a site whose
  own sitemap lists `/llms.txt` failed with `NOT_HTML`. Both gates now audit only pages GeoHarness processed, in
  sitemap order: not text files, not `content.exclude` routes.
- A link to a `content.exclude` route failed `index.broken_links`, although the excluded page is in the output
  (excluding `/app/` failed every page that linked to it). `processSite` now reports the routes it passed through as
  `excludedRoutes`, the audit takes them as the required `AuditInput.excludedRoutes`, and links to them resolve; a
  link that only matches an exclude glob, with no page behind it, is still broken.
- `[content] sources` in a shallow clone (`actions/checkout`'s default `fetch-depth: 1`) dated every page by the tip
  commit, silently. GeoHarness now refuses a shallow checkout when `sources` is set and says to use `fetch-depth: 0`;
  the Quick start workflow sets it (#8).
- The adapters' own page dates (the last commit of a tracked output file or its source markdown) had the same
  flaw in a shallow clone. Once git dates any page, a shallow checkout is now refused with the same message; a site
  whose output git does not track is unaffected.
- A site `_headers` rule that already sets a different `Content-Signal` got GeoHarness's as well, so responses
  carried two conflicting signals. That is now the error `headers.conflict`; an identical value is fine.
- Rewrite rules for every domain, not only the host of `site.origin`: `www.` and other listed hosts answered
  `Accept: text/markdown` with HTML. The zstd Compression Rule covers every domain too. Before deploy, the zone's
  URL Rewrite budget (10 on Free, 25 Pro, 50 Business, 300 Enterprise) is checked against GeoHarness's 3 rules per
  domain plus the zone's other rules, naming them; every domain must be in the zone of `site.origin`'s host.
- A domain that still has its own A/AAAA/CNAME records (a Pages → Workers move) failed only after upload, as
  "wrangler deploy exited with 1". Preflight now finds them before the build and explains the zero-downtime move;
  wrangler and lhci failures report the tool's own `[ERROR]` block and Cloudflare error codes (e.g. 100117).
- Rollback on a migration's first run "rolled back" to the Worker's own earlier failed upload. A version counts as
  the previous production only if one of the domains was a Custom Domain of the Worker before the run; otherwise the
  run says there is no prior production version on the Worker and that the previous host (e.g. Pages) is not
  something GeoHarness can roll back to. Rolling back to the version serving now is refused.
- A local run without `GITHUB_STEP_SUMMARY` and `GITHUB_OUTPUT` built, deployed and verified, then failed writing
  the summary. Both are required inputs of the run now, checked with the others before anything starts.
- sitemap lastmod was missing for built output (gitignored, so git had no date): see `content.sources`.
- `<meta name="build">` is injected at the top of `<head>` (after a charset declaration) instead of its end. The
  live build check reads the first 8,192 characters, so a page with a large inline `<style>` or JSON-LD failed
  verification after deploying and was rolled back, though it served the right build. Found migrating
  thomaspbraun.com (build meta at offset 15,466).
- Markdown twins: icon-only links keep a label (`aria-label`, then `title`, then an inner image's `alt`)
  instead of converting to `[](url)`, and fragment-only links (`#experience`) become `<canonical>#experience`
  in the twin and in `llms-full.txt` instead of pointing into the markdown.
- robots.txt: the site's own groups now carry the configured `Content-Signal` too. A configured group the
  site's file already had (its `User-agent: *` included) was absorbed without the line, so the crawlers that
  read that group never saw the signal. A site group stating a different signal is a `robots.conflict`.
- Security: child processes no longer inherit the action inputs (`INPUT_*`), so the Cloudflare API token no longer
  reaches the site's build command or the install scripts of its dependencies; wrangler still gets it, passed
  explicitly. Found migrating thomaspbraun.com, GeoHarness's first external consumer.
- Verify: a network error on a live request (a reset, refused connection or timeout) is retried 3 times, 2 s
  apart; one that persists names the request and its cause (`GET <url> (<user-agent>, Accept: …): fetch failed:
  read ECONNRESET`) instead of a bare `fetch failed`. A verification that cannot complete, including a build that
  never goes live, now goes through the rollback like a failed one; before, a thrown error skipped the rollback.

### Added

- `takeover-dns` input (workers target, no default, needed only when a domain still has its own DNS records):
  `true` uploads the Worker, then per host deletes those records and at once binds the host as a Worker Custom
  Domain (zero downtime; the records are put back if the bind fails); `false` leaves the move to you. README:
  "Moving from Pages to Workers".
- Blocking static check `index.build_meta_early`: every page's `<meta name="build">` must end within the first
  8,192 characters, the window the live check reads, so a site's own late build meta fails before deploy. The core
  owns the window (`BODY_PREFIX_CHARS`, generated into the host's types).
- `[content] sources`: route glob → source path globs; a built page's lastmod is the newest commit of its sources.
  Pages left without a lastmod are named in a `page.no_lastmod` warning.
- Job summary: a Lighthouse table per gate, URL × performance, accessibility, best practices and SEO (median of the
  runs), with the failing audit ids.
- Post-deploy Lighthouse gate on the live URLs; on a failed live audit or gate, `rollback-on-failure: true`
  (required when deploying, no default) rolls production back to the version it served before.
- `[analytics] cloudflareWebAnalytics`: extends the site's CSP for the injected Web Analytics beacon; without
  it the live audit fails when the beacon is injected (`index.live_beacon`).
- Blocking static check `index.csp_robots`: the site's CSP must let the page fetch `/robots.txt`.

## [1.0.0] - Unreleased

### Added

- Composite GitHub Action `Avarok-Cybersecurity/geoharness@v1`: preflight, build, process, audit, Lighthouse,
  deploy, zone, verify, IndexNow and summary stages.
- Pure Rust core compiled to WebAssembly, shipped in `dist/core/`: markdown twins, fill-only head injection,
  robots.txt with Content Signals, `llms.txt`, `llms-full.txt`, `sitemap.xml`, `_headers`, IndexNow key,
  tagged URL Rewrite rules for `Accept: text/markdown`, live check plan and RAG inputs.
- Evidence-graded GEO audit with blocking access, indexability and delivery checks; config-less live audit
  (`geoharness audit <url>`).
- Adapters: static, command, npm, sveltekit-static, python, make, vite-prerender and worker-assets, with
  confidence-based detection.
- Lighthouse gate: 100 in all four categories, median of 3 runs.
- `deploy: false` dry run for pull requests: no Cloudflare API call, no credentials needed.
- Negotiate Worker fallback when the token has no zone access.
- `cloudflare-permissions.json`: permission groups per feature, probed in preflight.
- Product site and documentation at https://geo.avarok.net, built and deployed by GeoHarness itself.
- `rag` input reserved for v1.1 (LatticeDB in-browser search); `rag: true` fails clearly.
