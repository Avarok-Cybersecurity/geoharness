# Project-site generator

Builds a software project's site from its own repository, in the template its `.avarok/site.json` names. GeoHarness
runs it as `adapter: project`; the shipped copy is `dist/generator.mjs`, bundled from this directory by
`npm run bundle`. What a repository must contain, every design parameter and the templates are documented in
[docs/project-sites.md](../docs/project-sites.md).

| Path | What it does |
|------|--------------|
| `build.mjs` | All file, git and directory I/O: reads the repository, writes the site. |
| `lib/assemble.mjs` | The whole site from the contents of its inputs; pure, so tests build without a disk. |
| `lib/design.mjs`, `lib/sitejson.mjs`, `lib/config.mjs` | The schemas of the design, `.avarok/site.json` and `refresh.toml`: required keys, unknown keys, dotted paths, no defaults. |
| `lib/dependencies.mjs` | The dependency counts of `.avarok/site.json`: their schema, their rules and the block a page shows. |
| `lib/tokens.mjs`, `lib/colour.mjs` | The colours of a theme derived from the palette, and the contrast gate. |
| `lib/field.mjs`, `lib/grain.mjs` | The seeded background field (CSS gradients) and grain tile (PNG). |
| `lib/fonts.mjs`, `lib/font-data.mjs`, `fonts/` | The type pairings, their measured fallback metrics, and the vendored files with their licences. |
| `lib/templates/` | One module per template: its tokens, its CSS, its frame and its home page. |
| `lib/parts.mjs`, `lib/chrome.mjs`, `lib/css.mjs` | The content blocks, header and footer parts, and rules every template shares. |
| `lib/pages.mjs`, `lib/page.mjs`, `lib/docs.mjs`, `lib/toc.mjs` | The home, docs and 404 pages and the HTML document around them. |
| `lib/markdown.mjs`, `lib/links.mjs`, `lib/frontmatter.mjs` | Markdown to HTML, links written for the repository mapped to site routes, docs front matter. |
| `lib/manifest.mjs`, `lib/bench.mjs`, `lib/jsonld.mjs`, `lib/headers.mjs`, `lib/addon.mjs`, `lib/assets.mjs` | Package facts, derived numbers, structured data, the CSP, the add-on contract, served assets. |
| `fixtures/` | The sample project every test and the CI Lighthouse job build, with a design for each template. |
| `tools/` | `fonts.mjs` (vendor and measure fonts), `preview.mjs` (build the fixture to look at), `use-design.mjs` (CI). |
| `test/` | `node --test` suites: `npm run test:generator`. |

Adding a template: a module in `lib/templates/` exporting `tune`, `css`, `frame` and `home`, its id in
`lib/design.mjs` and `lib/templates/index.mjs`, a design in `fixtures/designs/`, and a row in the docs.
The tests then build it, measure its contrast across palettes, and CI measures it with Lighthouse.
