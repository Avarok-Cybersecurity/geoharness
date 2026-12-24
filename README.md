<p align="center">
  <a href="https://geo.avarok.net">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="brand/wordmark-dark.svg">
      <img src="brand/wordmark-light.svg" alt="GeoHarness" width="420">
    </picture>
  </a>
</p>

<p align="center">
  <a href="https://github.com/Avarok-Cybersecurity/geoharness/actions/workflows/core.yml"><img alt="core" src="https://github.com/Avarok-Cybersecurity/geoharness/actions/workflows/core.yml/badge.svg"></a>
  <a href="https://github.com/Avarok-Cybersecurity/geoharness/actions/workflows/host.yml"><img alt="host" src="https://github.com/Avarok-Cybersecurity/geoharness/actions/workflows/host.yml/badge.svg"></a>
  <a href="https://github.com/Avarok-Cybersecurity/geoharness/actions/workflows/dist.yml"><img alt="dist" src="https://github.com/Avarok-Cybersecurity/geoharness/actions/workflows/dist.yml/badge.svg"></a>
  <a href="https://github.com/Avarok-Cybersecurity/geoharness/actions/workflows/deploy.yml"><img alt="deploy" src="https://github.com/Avarok-Cybersecurity/geoharness/actions/workflows/deploy.yml/badge.svg"></a>
  <a href="#license"><img alt="License: Apache-2.0 OR MIT" src="https://img.shields.io/badge/license-Apache--2.0%20OR%20MIT-blue"></a>
</p>

**GeoHarness** is a GitHub Action that makes any website agent-ready on Cloudflare's free plan. It builds your site, gives every page a markdown twin that AI agents receive when they send `Accept: text/markdown` (what Cloudflare's Markdown for Agents does on Pro and above), writes `llms.txt`, a sitemap and a robots.txt with Content Signals, gates the build on an evidence-graded GEO score and Lighthouse 99–100, deploys to Cloudflare Workers or Pages, and verifies the live site with real AI user agents. Its own site, [geo.avarok.net](https://geo.avarok.net), is built and deployed by this repository's action.

## Contents

- [Quick start](#quick-start)
- [How it works](#how-it-works)
- [Inputs and outputs](#inputs-and-outputs)
- [geoharness.toml](#geoharnesstoml)
- [Adapters and runtime detection](#adapters-and-runtime-detection)
- [Cloudflare setup and permissions](#cloudflare-setup-and-permissions)
- [Moving from Pages to Workers](#moving-from-pages-to-workers)
- [Free-tier limits](#free-tier-limits)
- [GEO score](#geo-score)
- [Lighthouse gate](#lighthouse-gate)
- [AI search with LatticeDB](#ai-search-with-latticedb)
- [Security model](#security-model)
- [FAQ](#faq)
- [Contributing](#contributing)
- [License](#license)
- [Citations](#citations)

## Quick start

1. Create a Cloudflare API token with the [permission groups below](#cloudflare-setup-and-permissions) and add the repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
2. Add `geoharness.toml` to your site directory:

```toml
[site]
origin = "https://www.example.com"
name = "Example"
language = "en"

[identity]
kind = "organization"
name = "Example Inc"
url = "https://www.example.com/"

[contentSignal]
search = true
aiInput = true
aiTrain = false

[[bots]]
group = "search"
tokens = ["OAI-SearchBot", "Claude-SearchBot", "PerplexityBot"]
allow = ["/"]

[content]
mainSelector = "main"

[llms]
summary = "Example makes examples."
sections = []
```

3. Add the workflow:

```yaml
name: deploy
on:
  push:
    branches: [main]
  pull_request:
jobs:
  site:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
        with:
          # lastmod is a git date; a shallow clone (the default depth 1) would date every page by the tip commit,
          # so GeoHarness refuses one whenever git dates a page.
          fetch-depth: 0
      - uses: Avarok-Cybersecurity/geoharness@v1
        with:
          cloudflare-api-token: ${{ secrets.CLOUDFLARE_API_TOKEN }}
          cloudflare-account-id: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
          site-path: site
          project-name: my-site
          domains: www.example.com
          geo-min-score: 80
          lighthouse-max-urls: 5
          # Zone-wide Cloudflare settings (every host on the zone); opt out of any your other hosts rely on.
          extra-optimizations: all -email_obfuscation -rocket_loader
          # Pull requests build, audit and run Lighthouse without deploying or touching the zone.
          deploy: ${{ github.event_name == 'push' }}
          # Required when deploying: put the previous version back if the live checks fail.
          rollback-on-failure: true
```

A site with `[[certificates]]` also states `certificate-renewal`. Renewal runs on every deploy (only certificates
within `renewWithinDays` of expiry are renewed); to renew at will, start the same workflow by hand:

```yaml
on:
  push:
    branches: [main]
  pull_request:
  workflow_dispatch:
    inputs:
      force-renew:
        description: Renew every certificate now, whatever its expiry
        type: boolean
        default: false
# … the same job and step as above, with these inputs changed or added:
          # A hand-started run deploys too (github.event_name is workflow_dispatch, not push).
          deploy: ${{ github.event_name != 'pull_request' }}
          certificate-renewal: ${{ inputs.force-renew && 'force' || 'auto' }}
```

## How it works

A pure Rust core, compiled to WebAssembly, makes every decision; a TypeScript host performs every I/O and asks the core what to do ([contract](docs/architecture/contract.md)).

```mermaid
flowchart LR
  P[preflight<br/>inputs + token probes] --> B[build<br/>adapter, no shell]
  B --> C[certificates<br/>keep or renew, lego DNS-01]
  C --> PR[process<br/>twins, llms.txt, sitemap,<br/>robots, _headers, head tags]
  PR --> A{audit<br/>GEO score}
  A -->|blocking failure| X[stop: nothing deployed]
  A --> L{Lighthouse<br/>99 / 100 x 3, median}
  L -->|below 100| X
  L --> D[deploy<br/>Workers or Pages]
  D --> Z[zone<br/>3 rewrite rules shared by every site on the zone,<br/>free speed settings]
  Z --> V{verify<br/>live audit, 8 AI agents}
  V --> I[IndexNow] --> S[summary]
  L -. deploy: false .-> S
```

Requests whose `Accept` header contains `text/markdown` are rewritten by a free URL Rewrite rule to the page's twin (`/docs/` → `/docs/index.md`); everything else gets the HTML. Responses carry `Vary: Accept`.

## Inputs and outputs

Composite actions do not enforce `required`, so GeoHarness validates every input in preflight and lists every problem at once.

<!-- generated:inputs -->
### Inputs

| Input | Required | Default | Description |
|---|---|---|---|
| `cloudflare-api-token` | no | — | Cloudflare API token. Permission groups per feature are listed in cloudflare-permissions.json. Required when deploy is true. |
| `cloudflare-account-id` | no | — | Cloudflare account ID (32 hex characters). Required when deploy is true. |
| `site-path` | yes | — | Directory of the site inside the repository; it must contain geoharness.toml. With content.sources set, check the repository out with fetch-depth 0 (a shallow clone is refused). |
| `adapter` | no | `auto` | Build adapter: auto (detect), static, command, project, npm, sveltekit-static, python, make, vite-prerender, worker-assets. |
| `build-command` | no | — | Build command, run without a shell (quotes group words; pipes, redirects, ; & $ are rejected — use a script). |
| `output-dir` | no | — | Build output directory relative to site-path. Required by static, command, project, python and make. |
| `target` | no | `workers` | Deploy target: workers (assets-only Worker on Custom Domains) or pages. |
| `project-name` | yes | — | Worker or Pages project name (lower-case letters, digits, hyphens). |
| `domains` | yes | — | Newline-separated host names to serve the site on. The host of site.origin in geoharness.toml must be one of them. |
| `lighthouse` | no | `true` | Run the Lighthouse gates (performance 99, accessibility, best practices and SEO 100, median of 3 runs; a URL that misses is measured 6 more times and judged on the median of all 9): before deploy against the output served locally by wrangler with the deploy's own config, and after deploy against the live site. false skips both. |
| `lighthouse-max-urls` | no | — | How many URLs from the generated sitemap Lighthouse audits, locally and live. Required when lighthouse is true. |
| `geo-min-score` | yes | — | Minimum GEO score (0–100) for the build audit and the live audit. |
| `extra-optimizations` | yes | — | Free zone optimizations, as tokens applied left to right: all, none, &lt;id>, -&lt;id>. Ids: email_obfuscation, rocket_loader, early_hints, http3, brotli, smart_tiered_cache, zstd, bot_fight_mode, ai_bots_protection. Example: "all -rocket_loader". Zone-wide: they apply to every host on the zone, not only this site, so each site states its choice; there is no default. |
| `probe-redirect` | yes | — | workers target: an absolute https URL, or "off". A request for a path scanners probe (/.env, /.git/config, /wp-login.php, /secrets.json, ...: the list in edge/probes.mjs) that the site does not serve gets a 302 to this URL with X-Robots-Tag: noindex, so scanners read public information; a real file is never shadowed and other unknown paths keep their 404. A small Worker runs for those paths only. "off" for the pages target. No default. |
| `deploy` | no | `true` | true deploys, configures the zone, verifies live and pings IndexNow. false is a dry run for pull requests: build, process, GEO audit and Lighthouse only, with no Cloudflare API call. |
| `rollback-on-failure` | no | — | Required when deploy is true (no default). true: when the post-deploy verification (live GEO audit or the production Lighthouse gate) fails or cannot complete, put production back on the version it served before this deploy (wrangler rollback for workers, the Pages rollback API for pages), then fail. false: fail and leave the new build live. A first deploy has nothing to roll back to and just fails. |
| `takeover-dns` | no | — | workers target only; no default. When a domain still has its own A, AAAA or CNAME records (e.g. a CNAME to a Pages project), Cloudflare cannot bind it to the Worker (error 100117) and preflight fails before the build, explaining the move. true: after uploading the Worker, GeoHarness deletes those records and at once attaches the host as a Worker Custom Domain, host by host (zero downtime); then remove the host from the old Pages project. false: never touch them; do the move by hand. Not needed when no domain has such records. |
| `zone-remove-hosts` | no | — | Newline-separated host names to take out of the zone's shared URL Rewrite and Compression rules, for a site retired from another repository or run; never one of domains. Every GeoHarness site on a zone shares one set of rules, and a deploy only ever adds its own hosts to it, so this is the only way a host leaves. Not needed otherwise. |
| `certificate-renewal` | no | — | Required when geoharness.toml has [[certificates]], an error otherwise; no default. auto: renew a certificate whose notAfter is within renewWithinDays (or that is missing, expired or unusable); force: renew every one now. Map a workflow_dispatch boolean input to it (force when set, auto otherwise; see the README). Renewal runs only when deploy is true; a dry run reports "would renew" and ships the live pair. |
| `rag` | no | `false` | Coming in v1.1 (RAG index export). Not implemented yet; setting it to true fails the run. |

### Outputs

| Output | Description |
|---|---|
| `geo-score` | GEO score of the live site (the build audit's when the run stopped before verify). |
| `url` | The deployed URL. |
| `markdown-count` | Number of markdown twins generated. |
<!-- /generated:inputs -->

## geoharness.toml

The full reference is in [docs/config.md](docs/config.md) and on [geo.avarok.net/docs/config/](https://geo.avarok.net/docs/config/). In short:

- `[site]` origin, name and language; `[identity]` the person or organization behind the site, with `sameAs` profiles.
- `[contentSignal]` `search`, `aiInput`, `aiTrain`: required, never defaulted; written to robots.txt and `_headers`.
- `[[bots]]` user-agent groups (`search`, `user`, `training`, `other`) with allow/disallow paths.
- `[content]` the main-content selector, excluded routes and `sources` (route → source files, for the sitemap `lastmod` of built pages); `[llms]` the llms.txt summary and sections.
- `env` the only environment variables templates may read; `[headers]` immutable asset paths; `[prerender]` routes for SPA prerendering.
- `[[certificates]]` TLS pairs the site serves as `<path>.pem` / `<path>.key`, renewed with Let's Encrypt (DNS-01 through Cloudflare) when within `renewWithinDays` of expiry; see [Certificates](docs/config.md#certificates).
- `[analytics]` `cloudflareWebAnalytics`: true extends the site's own CSP in `_headers` so the beacon Cloudflare injects can load and report (the only edit GeoHarness makes to the site's headers); false or absent makes verify fail if Cloudflare injects it anyway.

Unknown keys are errors, and each default is documented with its reason. This repository's own file is [site/geoharness.toml](site/geoharness.toml).

## Adapters and runtime detection

Every adapter inspects the site directory and returns a confidence with evidence; the most confident wins and its evidence is logged. A tie fails naming both, and the `adapter` input overrides detection.

<!-- generated:adapters -->
| Adapter | Detected when | What it does |
|---|---|---|
| `worker-assets` | A wrangler config with `assets.directory` | Builds, writes into the assets directory and deploys with your own wrangler config, so your Worker code and bindings stay in charge |
| `sveltekit-static` | A Svelte config using `@sveltejs/adapter-static` | Runs the build; output is adapter-static's directory |
| `vite-prerender` | A Vite config and an empty SPA mount point in `index.html` | Builds, then renders `/` and every llms route (or `prerender.routes`) with headless Chromium so pages carry real text |
| `project` | `.avarok/site.json` beside `refresh.toml` | Builds a project site with GeoHarness's own generator, in the template `site.json` names; reads `output-dir` ([project sites](https://github.com/Avarok-Cybersecurity/geoharness/blob/main/docs/project-sites.md)) |
| `command` | The `build-command` input is set | Runs it (no shell) and reads `output-dir`; works for any language |
| `python` | `tools/build.py`, or `pyproject.toml` with a `build-command` | Runs the build; attaches markdown sources it finds to their pages |
| `npm` | `package.json` with a `build` script | Runs the script; output from `output-dir` or the generator's config |
| `make` | A Makefile with a `build` target | Runs `make build`; reads `output-dir` |
| `static` | `output-dir/index.html` exists and no `build-command` | Nothing to build: the committed output is used as is |
<!-- /generated:adapters -->

## Cloudflare setup and permissions

Create the token in the Cloudflare dashboard:

1. **My Profile → API Tokens → Create Token → Create Custom Token.**
2. Add the permission groups your target and optimizations need from the table below (account groups under *Account*, zone groups under *Zone*).
3. Limit **Account Resources** to your account and **Zone Resources** to the zone that serves your domains.
4. Save the token as `CLOUDFLARE_API_TOKEN` and your account ID as `CLOUDFLARE_ACCOUNT_ID`.

Preflight probes each enabled feature and fails listing every missing group before anything changes. Opting out of an optimization (`extra-optimizations: all -zstd`) drops its requirement. Source: [cloudflare-permissions.json](cloudflare-permissions.json).

<!-- generated:permissions -->
| Permission group | Scope | Needed for |
|---|---|---|
| Cloudflare Pages Write | account | `pages-deploy`, `pages-custom-domain` |
| Workers Scripts Write | account | `workers-deploy` |
| Bot Management Write | zone | `bot_fight_mode`, `ai_bots_protection` |
| DNS Write | zone | `workers-custom-domain`, `pages-custom-domain`, `certificates` |
| Response Compression Write | zone | `zstd` |
| Workers Routes Write | zone | `workers-custom-domain` |
| Zone Read | zone | `zone-read`, `certificates` |
| Zone Settings Write | zone | `email_obfuscation`, `rocket_loader`, `early_hints`, `http3`, `brotli`, `smart_tiered_cache` |
| Zone Transform Rules Write | zone | `rewrite-rules` |
<!-- /generated:permissions -->

## Moving from Pages to Workers

A Worker Custom Domain cannot take a host name that still has its own A, AAAA or CNAME record, such as the proxied CNAME to `<project>.pages.dev` a Pages custom domain uses: wrangler uploads the Worker and then fails with Cloudflare error 100117 ("already has externally managed DNS records"). Preflight checks every domain before the build and stops with the records it found and the steps below; a domain that is a Custom Domain of another Worker is never taken.

The move, without downtime, per host and back to back (proven on thomaspbraun.com: no non-200 response in about 1,100 probes per host):

1. `DELETE /zones/{zone_id}/dns_records/{record_id}` for the host's A/AAAA/CNAME records (MX and TXT stay).
2. Immediately `PUT /accounts/{account_id}/workers/domains` with `{"hostname", "service": <project-name>, "zone_id", "environment": "production"}`. The Worker must exist.
3. When every host is moved, remove the hosts from the Pages project's custom domains; until then the edge can still send some requests to Pages. Keep the Pages project as your way back: deleting the Worker domains, recreating the CNAME and re-adding the Pages domains restores it.

`takeover-dns: true` makes GeoHarness do steps 1 and 2: it uploads the Worker without routes, moves each host, puts a host's records back if its bind fails, then deploys normally; the job summary lists what moved and the Pages project left to clean up (step 3 stays yours: GeoHarness does not touch Pages for a workers deploy). `takeover-dns: false` never changes DNS. Not stating it is fine until a domain has such records.

`rollback-on-failure` rolls back only to an earlier version of this Worker that served one of the domains. On the first run of a move there is none, so a failed verification leaves the new build live and says so: the old Pages production is not something GeoHarness can roll back to.

## Several sites on one zone

Every GeoHarness site on a Cloudflare zone shares one set of URL Rewrite rules, described `geoharness:* markdown twin (…)` and guarded by `http.host in {"a.example.com" "b.example.com"}`, so a zone on the Free plan (10 rules) serves any number of sites with 3 of them. A site whose pages are mostly `x.html` rather than `x/index.html` maps bare paths differently and has its own bare-path rule, a fourth. What a rule matches and rewrites is otherwise exactly what the per-host rules of earlier versions did.

- **Adding.** Each deploy reads the zone's rules, adds its own hosts to the shared set and writes only the rules that change, with Cloudflare's per-rule endpoints (`POST`, `PATCH`, `DELETE …/rulesets/{id}/rules/{rule_id}`); rules of other sites and the zone's own rules are never resent. A host is never removed as a side effect: it leaves only when a run names it in `zone-remove-hosts` (a site retired elsewhere; never one of `domains`).
- **Migration.** The first run of this version on a zone folds every per-host `geoharness:<host>` rule into the shared set: one per-host rule of each kind is rewritten in place into the shared rule, then the other per-host rules, now covered, are deleted. No host is ever without its rules between two writes, and folding adds no rule. A site that is not redeployed keeps working. A site still pinned to an older version writes its per-host rules back on its next deploy (old versions keep shared rules verbatim); the next deploy of this version folds them again. Pin every site on the zone to this version to stop that.
- **Concurrent deploys.** Cloudflare's rulesets API has no conditional write (no version or `If-Match` precondition), so two deploys that read the zone at the same moment and both change one shared rule can each write a host set without the other's new host. To catch that, a deploy waits 5 s after its last write, re-reads the zone and checks that every one of its hosts is served; if not, it warns, merges again from the fresh read and writes again (3 attempts, then it fails naming the missing host). What remains racy: a deploy whose check ran before the other deploy's late write finishes unaware, and its host stays unserved until its next deploy (a run still verifying would see its live check `delivery.live_negotiation` fail). Running deploys for one zone one at a time avoids it.

## Free-tier limits

| Resource | Free plan | GeoHarness use |
|---|---|---|
| Transform Rules (URL Rewrite) | 10 per zone, no regex | 3 per zone, shared by every GeoHarness site on it (`concat`, `wildcard_replace`; a site with file-style pages adds a fourth); checked before deploy against the zone's other rules |
| Workers static asset requests | Free, unlimited | Every page, twin and file |
| Workers requests | 100,000/day | None, unless the zone is not accessible |
| `_headers` rules | 100 | Site's own plus GeoHarness's; more is a build error |
| Markdown for Agents | Pro and above | Not used; reproduced with twins and rules |

**Fail modes.** Missing permissions fail preflight. Without zone access GeoHarness falls back to a negotiate Worker that runs first; it counts against the 100,000 requests/day of Workers Free and past that Cloudflare answers HTTP 429 (error 1027) until the daily reset; the run warns. A zone whose rules would exceed its plan's URL Rewrite limit fails before deploy, naming the rules it counted. A failed audit or pre-deploy Lighthouse gate stops before deploy, so the live site keeps its previous build. Verify waits up to 5 minutes for the edge to serve the new build; a failed live audit or production Lighthouse gate then rolls back when `rollback-on-failure` is true, and so does a verification that cannot complete (the build never goes live, or a live request still fails after 3 tries 2 s apart). Only rules tagged `geoharness:*` (shared) or `geoharness:<host>` (older versions) are ever changed, one rule per write.

## GEO score

80 of 100 points sit on access, indexability and markdown delivery, backed by grade A platform documentation; those checks are **blocking**. The other 20 points are advisory: heuristics from grade B/C/D measurements and prior art, and grade A documentation with no measured AI-citation effect (entity JSON-LD, contact and trust links, `Link` headers), because the research does not show content tactics move citations reliably. They lower the score when missing and never block. How each [geo.new](https://geo.new/) check maps onto this list: [docs/geo-new-parity.md](docs/geo-new-parity.md). Methodology: [geo.avarok.net/docs/geo-score/](https://geo.avarok.net/docs/geo-score/).

<!-- generated:geo-score -->
| Category | Id | Weight |
|---|---|---:|
| AI access | `access` | 30 |
| Indexability | `indexability` | 25 |
| Markdown delivery | `delivery` | 25 |
| Extractability (advisory) | `extractability` | 12 |
| Signals (advisory) | `signals` | 8 |

| Check | What it verifies | Category | Severity | Evidence grade | Citations |
|---|---|---|---|---|---|
| `access.spa_shell` | Page has server-rendered text | access | blocking | A, C | [peec-how-deep-research-reads-2026](#citations), [google-ai-guide-2026](#citations) |
| `access.robots_bots` | robots.txt admits search and user agents | access | blocking | A | [openai-bots](#citations), [anthropic-bots](#citations), [perplexity-bots](#citations), [google-ai-guide-2026](#citations) |
| `access.live_ai_agents` | AI user agents get HTTP 200, not a challenge | access | blocking | A | [cf-bot-fight-mode](#citations), [openai-bots](#citations), [anthropic-bots](#citations), [perplexity-bots](#citations) |
| `index.title` | Page has a &lt;title> | indexability | blocking | A | [google-ai-guide-2026](#citations) |
| `index.description` | Page has a meta description | indexability | blocking | A | [google-ai-guide-2026](#citations) |
| `index.canonical` | Page has a canonical link | indexability | blocking | A | [google-ai-guide-2026](#citations) |
| `index.broken_links` | Internal links resolve | indexability | blocking | A | [google-ai-guide-2026](#citations) |
| `index.live_build` | Live site serves this build | indexability | blocking | A | [cf-workers-static-assets](#citations) |
| `index.build_meta_early` | Build meta sits where the live check reads | indexability | blocking | A | [cf-workers-static-assets](#citations) |
| `index.csp_robots` | CSP lets the page fetch /robots.txt (Lighthouse SEO) | indexability | blocking | A, A (spec) | [lighthouse-robots-txt](#citations), [w3c-csp3](#citations) |
| `index.live_beacon` | No Cloudflare Web Analytics beacon the CSP was not extended for | indexability | blocking | A | [cf-web-analytics](#citations), [lighthouse-errors-in-console](#citations) |
| `delivery.twin` | Markdown twin exists and matches the page | delivery | blocking | A, A (spec) | [google-spam-policies](#citations), [llmstxt-spec](#citations), [htmlrag-2025](#citations) |
| `delivery.live_negotiation` | Accept: text/markdown gets markdown with Vary: Accept | delivery | blocking | A, C | [cf-markdown-for-agents](#citations), [cf-transform-rules](#citations), [checkly-2026](#citations) |
| `delivery.live_files` | HTML pages, robots.txt, llms.txt and sitemap.xml are served correctly | delivery | blocking | A (spec) | [cf-content-signals](#citations), [llmstxt-spec](#citations) |
| `extract.link_count` | Few links (&lt;20) so the first read covers the page | extractability | advisory | C | [peec-reading-budget-2026](#citations) |
| `extract.front_loaded` | Main content starts within the first ~5,700 characters | extractability | advisory | C | [peec-reading-budget-2026](#citations) |
| `extract.entity_early` | Entity named in the first 30% of the content | extractability | advisory | C | [indig-2026](#citations) |
| `extract.question_headings` | A heading is phrased as a question | extractability | advisory | A, B (preprint) | [what-gets-cited-2026](#citations), [sageo-2026](#citations) |
| `extract.visible_date` | A date is visible in the content | extractability | advisory | B (preprint) | [what-gets-cited-2026](#citations) |
| `extract.tables_kept` | Tables survive into the twin | extractability | advisory | A | [htmlrag-2025](#citations) |
| `extract.quotable_sections` | Sections are quotable: two or more 10–25-word sentences, or a list | extractability | advisory | D | [geo-new](#citations) |
| `signals.llms_txt` | llms.txt is present and well-formed | signals | advisory | A (spec), B | [llmstxt-spec](#citations), [ahrefs-llmstxt-2026](#citations), [seranking-llmstxt-2026](#citations) |
| `signals.json_ld` | JSON-LD is present and valid | signals | advisory | A, B | [ahrefs-schema-2026](#citations), [google-ai-guide-2026](#citations) |
| `signals.description_length` | Meta description fits a search snippet (≤160 characters) | signals | advisory | A, D | [google-snippet](#citations), [geo-new](#citations) |
| `signals.entity_node` | Home page JSON-LD has an Organization or Person node with sameAs | signals | advisory | A, B | [google-organization](#citations), [ahrefs-schema-2026](#citations) |
| `signals.website_node` | Home page JSON-LD has a WebSite node | signals | advisory | A, B | [google-site-names](#citations), [ahrefs-schema-2026](#citations) |
| `signals.contact` | Home page declares a contact (JSON-LD email or contactPoint, or a mailto:, tel: or contact link) | signals | advisory | A, D | [google-organization](#citations), [geo-new](#citations) |
| `signals.trust_links` | Home page links to an about page, a contact and a privacy policy | signals | advisory | A, D | [google-helpful-content](#citations), [geo-new](#citations) |
| `signals.live_link_header` | HTTP Link header names the markdown twin (pages) or the canonical page (twins) | signals | advisory | A, A (spec) | [rfc-8288](#citations), [llmstxt-spec](#citations), [google-canonical-header](#citations) |
<!-- /generated:geo-score -->

## Lighthouse gate

`lighthouse: true` requires **99 in performance and 100 in accessibility, best practices and SEO**, as the **median of 3 runs** per URL, for the first `lighthouse-max-urls` URLs of the generated sitemap — twice. When a URL misses, it is measured 6 more times, once, and judged on the median of all 9 runs, the first 3 included:

1. **Before deploy**, against the processed output served locally by `wrangler dev --local` (wrangler 4.156.0) with **the same wrangler config the deploy uses** (`wrangler pages dev` for `target: pages`), so `_headers` (CSP included), `html_handling` and 404 handling are what production serves. No Cloudflare account is involved. Lighthouse CI's own static server ignores all three, which once let a CSP that blocks Lighthouse's `robots.txt` fetch pass the gate and score 92 in production.
2. **After deploy**, against the live URLs, once the live build meta equals the commit on the very requests the live check makes (polled every 10 s for up to 5 minutes until 3 consecutive rounds serve it, so an edge still answering with the previous build while the new version propagates is waited out rather than judged). Only production shows what the edge adds, such as the Cloudflare Web Analytics beacon. On failure, `rollback-on-failure: true` puts production back on the version it served before (`wrangler rollback <version>` for workers, the Pages rollback API for pages); a first deploy has nothing to roll back to. The run then fails with the failing audits in the job summary.

The job summary shows, for each gate, a table of every audited URL × the four categories (median of the runs) with the ids of the failing audits. Reports go to Lighthouse CI's temporary public storage and are linked from the job summary.

## AI search with LatticeDB

**Status: coming in v1.1.** `rag: true` fails clearly today rather than being ignored.

The design: GeoHarness already emits the inputs (`ragInputs`: a sidecar of URL/title/lastmod per twin and `child_of`/`links_to` edges). In v1.1 it builds a [LatticeDB](https://github.com/Avarok-Cybersecurity/lattice-db) v0.5.0 index from the twins and ships it with the site, so search runs **in the visitor's browser**: BM25 lexical search with no API key by default, optional embeddings from Workers AI or any OpenAI-compatible endpoint fused with reciprocal rank fusion, a service worker that caches the index, and an optional edge Worker for agents that query over HTTP.

## Security model

- **Pure core.** The WebAssembly core (`wasm32-unknown-unknown`) has no filesystem, network, clock, environment or process access.
- **Least privilege.** The token needs only the groups of enabled features, probed before any change.
- **Tagged changes only.** Zone rules are matched by the `geoharness:*` or `geoharness:<host>` prefix and guarded by `http.host`; they are written one rule at a time, so others are never resent and stay verbatim.
- **No shell.** Inputs are passed as environment variables; build commands run as argv and shell metacharacters are rejected.
- **Secrets redacted** from streamed logs; templates read only declared `env` names; output paths cannot leave the build directory.
- **Pinned supply chain.** Actions by commit SHA, tools by exact version, and `dist/` rebuilt byte for byte in CI.

See [SECURITY.md](SECURITY.md) to report a vulnerability.

## FAQ

**Is serving markdown to agents cloaking?** No. GeoHarness never varies content by user agent. Markdown is selected only by the `Accept` header, responses carry `Vary: Accept`, and the audit's equivalence check fails a twin that does not carry the page's words, so a crawler and a browser always get the same HTML.

**Why not just llms.txt?** Large studies find llms.txt is rarely fetched and does not correlate with AI citations. Agents that want markdown ask for the page they are reading with `Accept: text/markdown`; GeoHarness answers that request and still writes llms.txt because it is free.

**Why the median of 3 Lighthouse runs?** A single run varies by several points on the same page with network and CPU noise. The median of three is Lighthouse CI's recommended aggregation.

**Why 99 for performance, and 6 more runs?** Measured on GitHub-hosted runners (630 runs, 21 live pages of an unchanged site, Lighthouse 13.6 via Lighthouse CI 0.16.1, simulated throttling): performance scored 100 in 82% of runs, 99 in 17% and 98 in 1%; every page scored 99 at least once. The 99s came from simulated first contentful paint jumping from about 0.8 s to 1.5–1.75 s, and from total blocking time over 100 ms, with the same requests and bytes. At that rate a median of 3 at 100 fails a 20-page gate about 5 times in 6, and even a median of 19 runs fails it 1 time in 30, so 100 cannot be told from 99. At 99, the median of 3 passes 95% of gates on an unchanged site, and measuring a missing URL 6 more times raises that to 99.8%; a page below 99 in most runs still fails. Accessibility, best practices and SEO never varied, and stay at 100.

**Does it need a paid Cloudflare plan?** No. Everything runs on the free plan; the only quota that can apply is the Workers request quota in the no-zone-access fallback.

**Can I try it without deploying?** Yes: `deploy: false` builds, processes, audits and runs Lighthouse with no Cloudflare call and no credentials.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). In short: `cargo test --workspace`, `npm test`, and after changing `action.yml`, `cloudflare-permissions.json`, `CITATIONS.md`, `docs/config.md` or the audit catalog, run `cargo run -p xtask -- gen-checks` and `npm run docs`; CI fails when generated sections are stale.

## License

Dual-licensed under either of [Apache License, Version 2.0](LICENSE-APACHE) or [MIT license](LICENSE-MIT) at your option. Unless you explicitly state otherwise, any contribution intentionally submitted for inclusion in GeoHarness by you, as defined in the Apache-2.0 license, shall be dual licensed as above, without any additional terms or conditions.

## Citations

Generated from [CITATIONS.md](CITATIONS.md).

<!-- generated:citations -->
**Evidence grades**

| Grade | Meaning |
|---|---|
| A | Peer-reviewed, or a primary platform specification/documentation |
| B | Large-sample industry study with published method |
| C | Vendor log analysis or small-sample measurement |
| D | Commentary or single observation; used for context only |

Accessed dates are when the source was read for GeoHarness.

### Research papers

| ID | Source | Grade | Supports |
|---|---|---|---|
| aggarwal-2024 | Aggarwal et al., "GEO: Generative Engine Optimization", KDD 2024. https://arxiv.org/abs/2311.09735 (accessed 2026-11-19) | A | Original GEO lab result: quotations, statistics and citations raise visibility inside a fixed retrieved context; keyword stuffing hurts. Scored as advisory only. |
| cseo-bench-2025 | "C-SEO Bench: Does Conversational SEO Work?", NeurIPS 2025 Datasets & Benchmarks. https://arxiv.org/abs/2506.11097 (accessed 2026-11-19) | A | Most content-rewrite methods are ineffective; classic SEO is more reliable. Why GeoHarness never rewrites prose. |
| sageo-2026 | "SAGEO Arena", KDD 2026. https://arxiv.org/abs/2602.12187 (accessed 2026-11-19) | A | Structural information helps retrieval and reranking; several GEO methods hurt it. |
| martinez-2026 | Martinez, survey of 45 GEO studies, arXiv 2607.14035 (2026). https://arxiv.org/abs/2607.14035 (accessed 2026-11-19) | B (preprint) | No technique shows a stable cross-platform causal effect; relevance and position are the reproducible levers. Basis for weighting access and extractability above content heuristics. |
| what-gets-cited-2026 | "What Gets Cited", arXiv 2605.25517 (2026). https://arxiv.org/abs/2605.25517 (accessed 2026-11-19) | B (preprint) | Relevance and list position dominate; explicit price and a recent timestamp help; formatting-only edits barely matter. Basis for the visible-date check. |
| htmlrag-2025 | Tan et al., "HtmlRAG", WWW 2025. https://arxiv.org/abs/2411.02959 (accessed 2026-11-19) | A | Keeping structure (headings, tables) beats flattening to plain text. Why markdown twins keep tables and headings. |
| cormack-2009 | Cormack, Clarke and Büttcher, "Reciprocal Rank Fusion outperforms Condorcet and individual rank learning methods", SIGIR 2009. https://doi.org/10.1145/1571941.1572114 (accessed 2026-11-19) | A | RRF with k = 60, used for LatticeDB hybrid search. |
| robertson-2009 | Robertson and Zaragoza, "The Probabilistic Relevance Framework: BM25 and Beyond", Foundations and Trends in IR, 2009. https://doi.org/10.1561/1500000019 (accessed 2026-11-19) | A | BM25 scoring and the k1/b constants used by LatticeDB's lexical index. |

### Industry studies

| ID | Source | Grade | Supports |
|---|---|---|---|
| ahrefs-schema-2026 | Ahrefs, "We Tracked 1,885 Pages Adding Schema. AI Citations Barely Moved", May 2026. https://ahrefs.com/blog/schema-ai-citations/ (accessed 2026-11-19) | B | JSON-LD gave no significant AI-citation lift. GeoHarness emits minimal JSON-LD for classic search only. |
| ahrefs-llmstxt-2026 | Ahrefs, "We Analyzed 137K Sites: 97% of llms.txt Files Never Get Read", June 2026. https://ahrefs.com/blog/llmstxt-study/ (accessed 2026-11-19) | B | llms.txt is rarely fetched, mostly by coding agents. Generated because it is free, scored as speculative. |
| seranking-llmstxt-2026 | SE Ranking, "LLMs.txt: Why Brands Rely On It and Why It Doesn't Work", 2026. https://seranking.com/blog/llms-txt/ (accessed 2026-11-19) | B | No correlation between llms.txt and AI citations across ~300K domains. |
| peec-reading-budget-2026 | Peec AI, "Deep Research reading budget", June 2026. https://docs.peec.ai/research/deep-research-reading-budget.md (accessed 2026-11-19) | C | First read covers ~78% of content on pages with fewer than 20 links and ~33% with 60 or more; ~5.7K-character first window. Basis for the link-density and front-loading checks (advisory). |
| peec-how-deep-research-reads-2026 | Peec AI, "How Deep Research reads your site", 2026. https://docs.peec.ai/research/how-deep-research-reads-your-site.md (accessed 2026-11-19) | C | Agents read text only and re-read after an in-page match. Basis for the empty-SPA-shell check. |
| indig-2026 | Kevin Indig, "The science of how AI picks its sources", Growth Memo, Feb 2026. https://www.growth-memo.com/p/the-science-of-how-ai-picks-its-sources (accessed 2026-11-19, paywalled) | C | 44.2% of ChatGPT citations come from the first 30% of a page. Sometimes misattributed to SparkToro. |
| checkly-2026 | Checkly, "State of AI agent content negotiation", Feb 2026. https://www.checklyhq.com/blog/state-of-ai-agent-content-negotation/ (accessed 2026-11-19) | C | Which agents send `Accept: text/markdown` (Claude Code, Cursor, OpenCode) and which do not. |
| evilmartians-2026 | Evil Martians, "Which AI actually reads your site: two months of LLM traffic measured", 2026. https://evilmartians.com/chronicles/which-ai-actually-reads-your-site-two-months-of-llm-traffic-measured (accessed 2026-11-19) | C | Claude Code received markdown 88% of the time; ChatGPT-User 0.7%. |

### Platform documentation and specifications

| ID | Source | Grade | Supports |
|---|---|---|---|
| google-ai-guide-2026 | Google Search Central, "AI features and your website" optimization guide, May 2026. https://developers.google.com/search/docs/fundamentals/ai-optimization-guide (accessed 2026-11-19) | A | Generative features rest on core Search eligibility; markdown/AI text files are neither required nor used by Google Search. |
| google-spam-policies | Google Search Central, "Spam policies: cloaking". https://developers.google.com/search/docs/essentials/spam-policies (accessed 2026-11-19) | A | Why GeoHarness negotiates on `Accept`, never on search-crawler user agents, and checks markdown/HTML equivalence. |
| google-snippet | Google Search Central, "Control your snippets in search results". https://developers.google.com/search/docs/appearance/snippet (accessed 2026-11-19) | A | There is no limit on a meta description's length; snippets are truncated as needed, typically to fit the device width. Why `signals.description_length` is advisory. |
| google-organization | Google Search Central, "Organization (`Organization`) structured data". https://developers.google.com/search/docs/appearance/structured-data/organization (accessed 2026-11-19) | A | Organization markup belongs on the home page or a single page about the organization; no required properties; recommended `name`, `url`, `logo`, `sameAs`, `email`, `contactPoint`. Basis for the generated entity node and `signals.entity_node`/`signals.contact`. |
| google-site-names | Google Search Central, "Provide a site name to Google Search". https://developers.google.com/search/docs/appearance/site-names (accessed 2026-11-19) | A | `WebSite` structured data must be on the home page (the domain or subdomain root), with `name` and `url`; it is not needed on every page, and a second `WebSite` block on the home page should be avoided. Why the full `WebSite` node is generated on `/` only. |
| google-helpful-content | Google Search Central, "Creating helpful, reliable, people-first content". https://developers.google.com/search/docs/fundamentals/creating-helpful-content (accessed 2026-11-19) | A | A self-assessment, not a ranking rule: it asks whether content gives "background about the author or the site that publishes it, such as through links to an author page or a site's About page". Basis for `signals.trust_links` (advisory). |
| google-canonical-header | Google Search Central, "How to specify a canonical URL with rel="canonical" and other methods". https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls (accessed 2026-11-19) | A | Google Search supports a `Link: <url>; rel="canonical"` HTTP header, including for non-HTML documents, with absolute URLs; use the header or the HTML element, not both. Why twins (markdown, no `<head>`) carry the header and HTML pages do not. |
| google-faq-2023 | Google Search Central Blog, "Changes to HowTo and FAQ rich results", August 2023. https://developers.google.com/search/blog/2023/08/howto-faq-changes (accessed 2026-11-19) | A | FAQ rich results are shown only for well-known government and health sites; unused structured data causes no problems. Why GeoHarness does not require `FAQPage` markup. |
| rfc-8288 | Nottingham, "Web Linking", RFC 8288, IETF, 2017. https://www.rfc-editor.org/rfc/rfc8288.html (accessed 2026-11-19) | A (spec) | The `Link` header syntax: comma-separated link-values, each `<URI>` with `;` parameters; the `type` hint; equivalence of one combined header and several. Basis for the generated `Link` headers and their live parser. |
| llmstxt-spec | llms.txt proposal. https://llmstxt.org/ (accessed 2026-11-19) | A (spec) | llms.txt format; per-page `.md` convention; `rel="alternate" type="text/markdown"`. |
| cf-content-signals | Cloudflare, "Content Signals Policy". https://blog.cloudflare.com/content-signals-policy/ (accessed 2026-11-19) | A (spec) | `Content-Signal: search, ai-input, ai-train` in robots.txt and headers. |
| cf-markdown-for-agents | Cloudflare docs, "Markdown for Agents". https://developers.cloudflare.com/fundamentals/reference/markdown-for-agents/ (accessed 2026-11-19) | A | Plan availability (Pro+), headers (`Vary: Accept`, Content-Signal), 6 MiB limit; GeoHarness reproduces this for free. |
| cf-transform-rules | Cloudflare docs, Transform Rules availability and URL Rewrite parameters. https://developers.cloudflare.com/rules/transform/ and https://developers.cloudflare.com/rules/transform/url-rewrite/reference/parameters/ (accessed 2026-11-19) | A | 10 free rules, `concat` and `wildcard_replace` on all plans, no regex on Free. |
| cf-rulesets-api | Cloudflare docs, Rulesets API: endpoints and updating rulesets. https://developers.cloudflare.com/ruleset-engine/rulesets-api/endpoints/ and https://developers.cloudflare.com/ruleset-engine/rulesets-api/update/ (accessed 2026-11-28) | A | `PUT` on an entrypoint replaces the whole rule list; per-rule `POST`, `PATCH` and `DELETE` change one rule. No conditional write (version or `If-Match` precondition) is documented. Why shared rules are written one rule at a time and verified by re-reading. |
| cf-rules-functions | Cloudflare docs, Rules language functions and header fields. https://developers.cloudflare.com/ruleset-engine/rules-language/functions/ (accessed 2026-11-19) | A | Matching `http.request.headers["accept"]`. |
| cf-phases | Cloudflare docs, Ruleset Engine phases list. https://developers.cloudflare.com/ruleset-engine/reference/phases-list/ (accessed 2026-11-19) | A | Transform runs before cache. |
| cf-workers-static-assets | Cloudflare docs, Workers static assets billing, routing, headers. https://developers.cloudflare.com/workers/static-assets/ and https://developers.cloudflare.com/workers/static-assets/headers/ (accessed 2026-11-19) | A | Free unlimited asset requests, `run_worker_first`, `_headers` (100 rules, 2,000 characters a line; one splat per pattern, referenced as `:splat` in header values; a request inherits the headers of every matching rule, a header set twice is joined with a comma, and `! Name` removes what earlier rules added). |
| cf-workers-limits | Cloudflare docs, Workers platform limits. https://developers.cloudflare.com/workers/platform/limits/ (accessed 2026-11-19) | A | 100k requests/day, 10 ms CPU, 128 MB memory on Free. |
| cf-pages-limits | Cloudflare docs, Pages limits and Functions pricing. https://developers.cloudflare.com/pages/platform/limits/ (accessed 2026-11-19) | A | Pages Functions share the Workers quota; fail-open option. |
| cf-workers-ai | Cloudflare docs, Workers AI pricing and OpenAI-compatible embeddings. https://developers.cloudflare.com/workers-ai/ (accessed 2026-11-19) | A | 10k free neurons/day; embedding models and dimensions. |
| cf-bot-fight-mode | Cloudflare docs, Bot Fight Mode and verified bots. https://developers.cloudflare.com/bots/get-started/bot-fight-mode/ (accessed 2026-11-19) | A | Why GeoHarness turns it off and verifies AI bots get HTTP 200. |
| cf-managed-robots | Cloudflare docs, managed robots.txt and AI crawler policies. https://developers.cloudflare.com/bots/additional-configurations/managed-robots-txt/ (accessed 2026-11-19) | A | AI crawler policy defaults. |
| cf-speed | Cloudflare docs, Early Hints, Speed Brain, Tiered Cache, Compression Rules. https://developers.cloudflare.com/speed/ (accessed 2026-11-19) | A | Free speed settings GeoHarness enables. |
| cf-api-permissions | Cloudflare docs, API token permissions. https://developers.cloudflare.com/fundamentals/api/reference/permissions/ (accessed 2026-11-19) | A | `cloudflare-permissions.json`. |
| indexnow | IndexNow documentation. https://www.indexnow.org/documentation (accessed 2026-11-19) | A (spec) | Key file and submission endpoint. |
| openai-bots | OpenAI, "Overview of OpenAI crawlers". https://developers.openai.com/api/docs/bots (accessed 2026-11-19) | A | GPTBot, OAI-SearchBot, ChatGPT-User tokens. |
| anthropic-bots | Anthropic, "Does Anthropic crawl data from the web". https://support.claude.com/en/articles/8896518-what-is-claudebot (accessed 2026-11-19) | A | ClaudeBot, Claude-SearchBot, Claude-User tokens. |
| perplexity-bots | Perplexity, "Perplexity crawlers". https://docs.perplexity.ai/guides/bots (accessed 2026-11-19) | A | PerplexityBot, Perplexity-User tokens. |
| lighthouse-robots-txt | Chrome for Developers, Lighthouse "robots.txt is not valid". https://developer.chrome.com/docs/lighthouse/seo/invalid-robots-txt/ (accessed 2026-11-19) | A | The SEO audit fails when Lighthouse cannot download robots.txt; Lighthouse fetches it from the audited page's context, so the page's CSP `connect-src` must admit the origin (observed with Lighthouse 13: "Fetch of robots.txt failed" under `default-src 'none'`). Basis for `index.csp_robots`. |
| lighthouse-errors-in-console | Chrome for Developers, Lighthouse "Browser errors were logged to the console". https://developer.chrome.com/docs/lighthouse/best-practices/errors-in-console/ (accessed 2026-11-19) | A | Any console error, including a CSP violation, fails the Best Practices audit. Why a blocked beacon is a blocking live finding. |
| w3c-csp3 | W3C, Content Security Policy Level 3. https://www.w3.org/TR/CSP3/ (accessed 2026-11-19) | A (spec) | Directive parsing, the `script-src`/`connect-src` → `default-src` fallback, multiple policies in one header, source matching. |
| cf-web-analytics | Cloudflare docs, Web Analytics get started (automatic setup, Manage site → Disable) and FAQ (CSP: `static.cloudflareinsights.com` in `script-src`; `'self'` in `connect-src` for automatic injection, `cloudflareinsights.com` for manual embedding). https://developers.cloudflare.com/web-analytics/get-started/ and https://developers.cloudflare.com/web-analytics/faq/ (accessed 2026-11-19) | A | `analytics.cloudflareWebAnalytics` and the live beacon check. |
| cf-workers-rollbacks | Cloudflare docs, Workers rollbacks. https://developers.cloudflare.com/workers/configuration/versions-and-deployments/rollbacks/ (accessed 2026-11-19) | A | `wrangler rollback <version-id>` sends 100% of traffic to that version; only the 100 latest versions. |
| cf-pages-rollback | Cloudflare docs, Pages rollbacks and the API's "Rollback deployment" (`POST /accounts/{account_id}/pages/projects/{project_name}/deployments/{deployment_id}/rollback`, Pages Write). https://developers.cloudflare.com/pages/configuration/rollbacks/ and https://developers.cloudflare.com/api/resources/pages/subresources/projects/subresources/deployments/methods/rollback/ (accessed 2026-11-19) | A | Only successful production deployments are rollback targets. |
| qdrant-query-api | Qdrant docs, hybrid queries, sparse vectors, inference. https://qdrant.tech/documentation/concepts/hybrid-queries/ (accessed 2026-11-19) | A | Request shapes LatticeDB's text, sparse and fusion queries follow. |

### Tools and prior art

| ID | Source | Grade | Supports |
|---|---|---|---|
| markdown-new | markdown.new. https://markdown.new/ (accessed 2026-11-19) | D | Prior art: three-tier HTML-to-markdown conversion, `x-markdown-tokens`, `vary: accept`. |
| geo-new | GEO.new, https://geo.new/, and its audit of https://geo.avarok.net/ (rules `geo-new-rules-v23`, audit `aud_27a112f1949c50fa71b7a1f003c70522`). (accessed 2026-11-19) | D | Prior art: category weights for a GEO audit (AI Citability 22%, Content/E-E-A-T 22%, Brand/Entity 20%, AI Access 15%, Schema 13%, Platform 8%) and the check list mapped in `docs/geo-new-parity.md`. Its CIT-02 rule (a quotable section has two or more sentences of 10–25 words, or a list), its CORE-04 warning on a 173-character description (threshold not published) and its A02 count of HTTP `Link` declarations are the basis of three advisory checks. No published validation of any threshold. |
| lighthouse-ci | Google, Lighthouse CI. https://github.com/GoogleChrome/lighthouse-ci (accessed 2026-11-19) | A | The Lighthouse gate. |
| htmd | htmd crate. https://crates.io/crates/htmd (accessed 2026-11-19) | A | HTML-to-markdown engine. |
| lol-html | Cloudflare lol_html. https://github.com/cloudflare/lol-html (accessed 2026-11-19) | A | Streaming head injection and link rewriting. |

### Rejected sources

Cited in research GeoHarness was given, checked, and not relied on.

| Claim | Why rejected |
|---|---|
| "Bajemon and Rochet (Sept 2026)" re-evaluation of GEO tactics | No such paper could be found. |
| "SparkToro, January 2026: 44.2% of citations from the first 30% of a page" | The figure is Kevin Indig's (see `indig-2026`), not SparkToro's. |
<!-- /generated:citations -->
