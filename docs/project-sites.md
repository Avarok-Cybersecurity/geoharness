# Project sites

GeoHarness can build a software project's site itself. The repository holds no generator and installs nothing:
`adapter: project` runs the generator shipped with the action (`generator/`, bundled as `dist/generator.mjs`) on the
repository's own files, and the rest of GeoHarness then adds markdown twins, `llms.txt`, the sitemap and `robots.txt`,
gates the result and deploys it.

The site says only what the repository says. Text comes from `README.md` and the docs, numbers from committed
benchmark results, package facts from the manifest, and how the site looks from one generated file,
`.avarok/site.json`.

## What the generator reads

| File | What it supplies |
|------|------------------|
| `.avarok/site.json` | The design (`site_design`, below), the project's identity and category, what it replaces and why, its packages, and the other projects the footer lists. Generated from the portfolio's source of truth; never edited in the repository. |
| `refresh.toml` | Hero copy, the three stats, the chart, optional feature tiles, the nav, the docs directories. [Keys](#refreshtoml). |
| `geoharness.toml` | `[site]`, `[identity]` (a person with an organization; `sameAs` must include the author's `https://x.com/<handle>`) and `[content.sources]`, which dates every page. |
| `README.md` | A header block closed by `---` (`# name`, a bold tagline, an intro), then `##` sections, which become the home page's panels. At least one ```` ```diff ```` block holds the migration lines the hero shows. |
| `docs/**/*.md` | One page per file in the directories `refresh.toml` names (`docs/X.md` is `/docs/x/`). Each needs a `# Title` and a first paragraph; front matter `title` and `description` override the page's. |
| `package.json`, `Cargo.toml` or `pyproject.toml` | Name, version, licence (`MIT` and/or `Apache-2.0`), description, repository, homepage (equal to `site.origin`), keywords, runtime. |
| `assets/` | `mark.svg`, `mark-ondark.svg` (the mark, light and dark) and `og-image.png` (1200×630). Every SVG needs `width` and `height`. Only web media is served. |
| benchmark results | JSON Lines files named in `refresh.toml`; stats and the chart are medians read from them, so a number cannot go stale. |

A missing file or key stops the build with a message naming it.

## The design: `site_design`

Every key is required. An unknown key or value is an error that names its dotted path and the allowed values, and
nothing has a default.

```json
{
  "template": "aurora",
  "seed": 2847561093,
  "mode": "auto",
  "palette": {
    "accent": { "light": "#08745a", "dark": "#3fd6a8" },
    "brand": { "light": "#5b47a0", "dark": "#a998f7" },
    "neutral": "cool"
  },
  "type": "bricolage",
  "hero": "chart",
  "texture": { "grain": "fine", "field": "mesh" },
  "glass": { "blur": "high", "tint": "clear", "pattern": "plain" },
  "shape": { "radius": "round", "border": "hairline" },
  "density": "regular",
  "motion": "subtle"
}
```

| Key | Values | What it changes |
|-----|--------|-----------------|
| `template` | `aurora`, `reeded`, `gazette`, `blueprint` | The whole layout: see [Templates](#templates). |
| `seed` | integer 0 to 4294967295 | The geometry of the background field, the grain, and each template's layout picks (aurora: which side the lead card sits on, its tilt, the stat order; reeded: flute width; gazette: which column is wide; blueprint: the drawing number). The same seed always builds the same bytes. |
| `mode` | `auto`, `light`, `dark` | The theme a first visit gets. `auto` follows the operating system. Every page has a light / system / dark control, and the visitor's choice wins. |
| `palette.accent` | `{ light, dark }`, `#rrggbb` each | Buttons, the project's own bar, links, emphasis. |
| `palette.brand` | `{ light, dark }`, `#rrggbb` each | The second hue: the background field, kickers, the chart's gradient. |
| `palette.neutral` | `cool`, `warm` | The ground and ink family. |
| `type` | `bricolage`, `fraunces`, `newsreader`, `martian`, `sora`, `unbounded`, `syne` | A pairing of display, body and mono faces chosen together: see [Type](#type). |
| `hero` | `chart`, `code`, `number`, `logo` | What leads the hero: the benchmark chart, the install command and migration diff, the first stat as one large figure, or the mark. A `number` hero drops that stat from the stats row; a `chart` hero is the page's only chart. |
| `texture.grain` | `none`, `fine`, `coarse` | A grain tile over panels and paper, generated from the seed. |
| `texture.field` | `mesh`, `aurora`, `contour`, `grid`, `rays`, `none` | The generative background, in CSS gradients only. |
| `glass.blur` | `low`, `mid`, `high` | Backdrop blur: 8, 20 or 38 px. |
| `glass.tint` | `clear`, `milk`, `smoke` | How much the glass covers what is behind it, and whether it lightens or darkens. |
| `glass.pattern` | `plain`, `reeded`, `frosted` | Flutes or a frosted texture on the glass. Frosted glass thins the grain over it. |
| `shape.radius` | `sharp`, `soft`, `round` | Corner radii. |
| `shape.border` | `none`, `hairline`, `strong` | Rule and border weight. |
| `density` | `compact`, `regular`, `airy` | Spacing. |
| `motion` | `none`, `subtle`, `lively` | How much moves. `prefers-reduced-motion` always stops everything. |

`glass` is required by the glass templates (`aurora`, `reeded`) and is an error for the others.

### Templates

| Template | Layout |
|----------|--------|
| `aurora` | Frosted glass tiles floating over the field, in a bento grid. The hero's lead card tilts and the install card overlaps it. |
| `reeded` | One framed wall of fluted glass panes divided by mullions. The first stat glows through the reeded pane of the hero; rows carry vertical rail labels; the chart is vertical bars; features are tall slats. |
| `gazette` | A broadsheet: dateline, masthead, a lead story beside its figure, a drop cap, ruled columns, numbered reasons with their sources. No glass, no shadows. |
| `blueprint` | A technical drawing: grid paper, a double-framed sheet, a title block, corner ticks, hatched bars, numbered sections. The sheet is drawn in the accent's hue. |

Each template lays out the same blocks: hero, stats, benchmark chart, install commands per registry, the migration
diff, what the project replaces (one block per replaced package, each reason linked to its source), optional feature
tiles, the README's sections, documentation links and the other projects. Documentation pages and the 404 page use the
same template.

### Type

Every face is the latin-subset variable `woff2` of an `@fontsource-variable` package pinned in `package.json`, licensed
under the SIL Open Font License 1.1, and vendored into `generator/fonts` with its licence file. A site ships only its
pairing's files and their licences, from its own origin.

| `type` | Display | Body | Mono |
|--------|---------|------|------|
| `bricolage` | Bricolage Grotesque | Instrument Sans | JetBrains Mono |
| `fraunces` | Fraunces | Source Serif 4 | Source Code Pro |
| `newsreader` | Newsreader | Hanken Grotesk | Source Code Pro |
| `martian` | Martian Mono | Geist | Martian Mono |
| `sora` | Sora | Manrope | Geist Mono |
| `unbounded` | Unbounded | Figtree | Red Hat Mono |
| `syne` | Syne | Instrument Sans | JetBrains Mono |

Fonts load with `font-display: swap` over local fallbacks resized to each face's measured metrics, so the swap moves no
text. `npm run fonts -- --chrome <path>` re-vendors and re-measures after a version bump; `npm run check:fonts` (CI)
fails when `generator/fonts` is not exactly the pinned packages' files.

### Contrast

A palette is two hues per theme; every colour text is drawn in is derived from them and measured. Body text holds 7:1
on the page, and all text holds 4.5:1 on every surface it can sit on, including a glass panel over the strongest point
of the field. Text colours move toward the ink as far as that needs, and a field too strong for the ink is weakened
until it reads. A palette that still cannot work, for example an accent too close to the ground, stops the build
with the pair and its ratio.

## The rest of `.avarok/site.json`

```json
{
  "generated": "…",
  "generated_from": "<commit>",
  "identity": { "id": "…", "name": "…", "repo": "https://…", "site": "https://…", "category": { "id": "…", "title": "…" } },
  "site_design": { },
  "replaces": [
    { "name": "…", "url": "https://…", "registry": "…", "license": "…", "reference_version": "…",
      "benchmark": { "headline": "…", "source": "https://…" },
      "reasons_obsoleted": [ { "kind": "license", "text": "…", "source": "https://…" } ] }
  ],
  "packages": [ { "registry": "crates.io", "name": "…", "url": "https://…", "version": "…" } ],
  "dependencies": {
    "ours": { "registry": "crates.io", "name": "…", "version": "…", "total": 0, "installed": 0, "compiled_in": 0 },
    "target": { "registry": "crates.io", "name": "…", "version": "…", "total": 2, "installed": 2, "compiled_in": null },
    "other_targets": [], "platform": "x86_64-unknown-linux-gnu", "measured_at": "2027-01-01", "summary": "…"
  },
  "network": [ { "id": "…", "name": "…", "tagline": "…", "headline": "…", "site": "https://…" } ]
}
```

Every key except `dependencies` is required and unknown keys are errors. `site_design` may be `null` (the project has no site, and the build
stops saying so) and a `benchmark` may be `null` (no benchmark line is shown). `replaces`, `packages` and `network` may
be empty. `packages[].registry` is `crates.io`, `npm`, `pypi` or `docker`, and gives the install command; with no packages,
`refresh.toml` must name `installCommand`.
Every reason's `source` is an absolute https URL and is shown as a link beside the reason.

### The version shown

`packages[].version` is the version the registry has, and the manifest can be ahead of it between a merge and a release.
So the version badge, the page footer, the structured data and the install commands all use `packages[].version`, and the
commands pin it exactly: `npm install --save-exact name@1.2.3`, `cargo add name@=1.2.3`, `pip install name==1.2.3`
(`docker pull name` has no version). A package that is not in `packages` keeps the manifest's version, and the badge
names no registry. Text from `README.md` and `docs/` is shown as it is written, its install commands included.

### Dependency counts

`dependencies` says how many other packages reach the user's machine, on all levels, with the project's package (`ours`)
and with each one it replaces: `target` for the first entry of `replaces`, `other_targets` for the rest, in order. The
page shows both numbers beside each replaced package, with their versions, the platform and the date, and nothing that
is not in this table. It shows them as they are, also when ours is the larger one.

- `total` is the number shown; `null` shows "not counted", and then `installed` and `compiled_in` are `null` too.
- `compiled_in` is `null` when what is built into the package is not published in full. The total is then a lower bound:
  the page says "at least" and why.
- `ours` must be one of `packages`, in the same version, and there must be one count per entry of `replaces`; anything
  else stops the build.
- The key may be absent or `null`: the page then has no such block. `target` is `null` for a project that replaces
  nothing.

## refresh.toml

Every key is required unless marked optional; unknown keys are errors, each reported with its dotted path.

| Key | Meaning |
|-----|---------|
| `manifest` | Optional: the manifest to describe, when the root has several. |
| `installCommand` | Only when `.avarok/site.json` lists no packages (an error otherwise). |
| `contact` | The footer's contact address. |
| `docsDirs` | Directories whose `*.md` files are pages: `docs` or under `docs/`. |
| `docsDescription` | Meta description of `/docs/`. Placeholders `{name}`, `{replaces.name}`, `{replaces.version}`, `{replaces.license}` (the first entry of `replaces`). |
| `homeCards` | README `##` headings shown side by side as cards after the other sections. |
| `addon` | Optional: a module in the repository that adds to the pages, such as a live demo. |
| `[software]` | `programmingLanguage` (array) and `applicationSubCategory`, for the JSON-LD. |
| `[hero]` | `headline`, `lede` (placeholders `{replaces.name}`, emphasised, and `{stat1}` to `{stat3}`); `actions`: one or two `{ label, href }`; `migration`: code lines whose `- ` and `+ ` lines must appear in a README diff block. |
| `[[stats]]` | Exactly three: `label`, `sub`, and one of `value` (a fact no data file holds) or `from` (derived from benchmark results). |
| `[bench]` | The chart: `file`, `key`, `where`, `metric`, `title`, `caption`, `unit`, and 2 to 12 `rows` of `{ match, label, ours }`. |
| `[[features]]` | Optional: 2 to 9 tiles, each `title` and `text`. Absent: no tiles. |
| `[[nav]]` | `label`, `href` for the header. `href` placeholders `{repo}`, `{registry}`, `{apiDocs}`. |

The accent and what the project replaces are not set here: they come from `.avarok/site.json`, their one source.

## The workflow

```yaml
- uses: actions/checkout@v7
  with:
    fetch-depth: 0   # pages are dated from git
- uses: Avarok-Cybersecurity/geoharness@<sha>
  with:
    site-path: .
    adapter: project
    output-dir: site-dist
    # … the other inputs as for any site
```

There is no install step and no build command. Add the output directory to `.gitignore`.

### Moving a site from a copied generator

1. Delete the repository's `site/` directory and the workflow's `npm ci --prefix site` and `npm test --prefix site`
   steps.
2. In the workflow, replace `adapter: command`, `build-command` and `output-dir: site/dist` with `adapter: project`
   and an `output-dir`; pin the action to a commit that has the adapter.
3. In `refresh.toml`, remove `[accent]` and `[replaces]`.
4. Commit the generated `.avarok/site.json`.

## Add-ons (a live demo)

A page add-on, such as a live comparison that runs in the browser, is a module in the project's repository named by
`refresh.toml` `addon = "demo/addon.mjs"`. Its default export gets `{ root, config, refresh, pkg }` (the repository
root, geoharness.toml, refresh.toml and the manifest), may do its own I/O, and returns every one of these keys; a
missing or unknown one is an error:

```js
export default async function addon({ root, pkg }) {
  return {
    css: '.live { … }',                    // joins the one inline stylesheet (one hash)
    home: { afterStats: '<section …>', endOfMain: '<dialog …>' }, // home page, inside <main>, in every template
    script: "import('/demo/boot.mjs');",   // one inline module script on the home page, by hash
    files: { 'demo/boot.mjs': 'demo/boot.mjs', 'demo/x_bg.wasm': 'demo/.build/x_bg.wasm' },
    csp: { selfScripts: true, wasm: true, workers: true }, // 'self' scripts, 'wasm-unsafe-eval', worker-src 'self'
  };
}
```

Empty strings, `{}` and `false` say "none". `files` maps a served path to a repository path; it may not serve HTML or
leave the site. The add-on's markup is laid out by the site's template and can use its custom properties (`--ink`,
`--muted`, `--accent-ink`, `--surface`, `--line`, `--r1`, `--fb`, `--fm`), so it follows the theme. Lighthouse is
measured with a demo unopened, so its markup must load nothing until it is used.

## Security

The generator writes one inline stylesheet and one inline script (the theme control and copy buttons) per page, and
the site's `_headers` admits each by its SHA-256 hash: no `'unsafe-inline'`, no style attributes, no script files.
Fonts, images and the grain tile come only from the site. An add-on can widen the policy only to `'self'` scripts,
`'wasm-unsafe-eval'` and `worker-src 'self'`, and only by asking.

## Working on the generator

`generator/lib` is pure; `generator/build.mjs` does the I/O. `npm run test:generator` builds the fixture project
(`generator/fixtures/project`) in every template, checks the schema and measures contrast across palettes.
`node generator/tools/preview.mjs <template> <directory>` writes the fixture in one template, for looking at.
`.github/workflows/generator.yml` runs the action on the fixture once per template, Lighthouse included. After a
change, `npm run bundle` rebuilds `dist/generator.mjs`.
