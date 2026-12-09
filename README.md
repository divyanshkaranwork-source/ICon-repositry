<p align="center"><img src="extensions/chrome/icons/icon128.png" width="72" height="72" alt="" /></p>

# Quire

File and folder icons for **VS Code** and **GitHub**.

*A quire is a gathering of folded sheets, the unit a book is bound from.*

Every icon is a solid pictogram drawn on the 16-pixel grid it is seen at. Shapes are flat; detail is cut out as
negative space. Color comes from a fixed set of twelve muted inks, so the whole set reads as one printed system.
There are no gradients, glows or shadows.

<p align="center"><img src="assets/preview-editions.png" alt="Quire editions: Ink, Graphite and Primary, on dark and light backgrounds" /></p>

| | |
| --- | --- |
| File icons | 454 |
| Folder icons | 233, each with an open state |
| Names matched | 1,400+ file names, 1,300+ extensions, 7,700+ folder names |
| Editions | Ink, Graphite, Primary, each with a dark and a light set |
| Color themes | Quire Dark, Quire Light |

## Editions

- **Ink**: twelve muted inks. Related things share a hue: TypeScript and its configs are cobalt, Rust is rust.
- **Graphite**: monochrome. Shape does all the work.
- **Primary**: red, blue and yellow, after Bauhaus posters.

<p align="center"><img src="assets/preview-explorer-dark.png" alt="Explorer at actual size, dark" /></p>
<p align="center"><img src="assets/preview-explorer-light.png" alt="Explorer at actual size, light" /></p>

## Details

<p align="center"><img src="assets/preview-construction.png" alt="Construction grid with keylines, and the named ink palette" /></p>

- **Pictograms, not logos.** Glyphs describe the idea (a database, a build, a test) rather than copy vendor marks.
  Language monograms are set in IBM Plex Sans Condensed and converted to outlines, so they never depend on
  installed fonts.
- **Folders** have a single emblem cut through the front panel. Open folders tilt forward.
- **Badges.** `tsconfig.json`, `vite.config.ts` and similar files carry a small gear; lockfiles carry a lock. The badge
  is separated from the main glyph by a cut ring rather than an outline.
- **Conventions covered:** Next.js route files (`page.tsx`, `layout.tsx`, `loading.tsx`…), semantic suffixes
  (`*.service.ts`, `*.store.ts`, `*.schema.ts`, `*.job.ts`, `*.repository.ts`, `*.validator.ts`…), test files in
  their language's hue, and agent files (`CLAUDE.md`, `AGENTS.md`, `.cursorrules`, `.mcp.json`).
- **Wide coverage:** databases (Postgres, MySQL, Redis, MongoDB, Elasticsearch), observability (Prometheus,
  Grafana, OpenTelemetry), data pipelines (Airflow, dbt, Snakemake, Nextflow), hardware (KiCad, device trees,
  firmware, G-code), art and game tools (Procreate, Krita, Aseprite, Tiled), infrastructure (Packer, Nomad, Vault,
  SOPS), and folders for accessibility, onboarding, incidents, roadmaps, evals, model weights and more.
- **Light and dark.** Flat colors are tuned per background; VS Code switches sets automatically, and the browser
  extension follows GitHub's theme.
- **Pixel-sharp.** Folders, the paper sheet and the rectangular glyphs sit on whole pixels, so they stay crisp on
  1× screens as well as HiDPI ones.
- **Named inks.** Vermilion, Clay, Ochre, Olive, Moss, Jade, Teal, Azure, Cobalt, Iris, Plum and Rose, plus Slate for
  neutrals. The plain file icon carries Quire's signature: a vermilion folded corner.

## Install

### VS Code

<p align="center"><img src="assets/preview-vscode-dark.png" alt="VS Code with Quire Ink icons in the Quire Dark color theme" /></p>

1. Download [`release/quire-icons-1.0.0.vsix`](release/quire-icons-1.0.0.vsix).
2. **Extensions** → `…` → **Install from VSIX…** (or `code --install-extension quire-icons-1.0.0.vsix`).
3. Run **Quire: Choose Edition** from the Command Palette. Each edition previews as you move through the list, and
   `Esc` puts back what you had.

| Command | |
| --- | --- |
| **Quire: Choose Edition** | Ink, Graphite or Primary, with live preview |
| **Quire: Choose Color Theme** | Quire Dark or Quire Light, with live preview |
| **Quire: Open Icon Index** | The full index in a VS Code panel; choosing an edition there applies it |

A **Get started with Quire** walkthrough appears under **Help → Welcome**. The extension also runs in the browser
(vscode.dev, github.dev), and the standard **Preferences: File Icon Theme** picker works as usual.

<p align="center"><img src="assets/preview-vscode-light.png" alt="VS Code with Quire Ink icons in the Quire Light color theme" /></p>

### Chrome, Edge, Brave, Arc

1. Open `chrome://extensions` and turn on **Developer mode**.
2. **Load unpacked** and select [`extensions/chrome`](extensions/chrome)
   (or unzip [`release/quire-chrome-1.0.0.zip`](release/quire-chrome-1.0.0.zip)).
3. Open any repository on GitHub. Choose an edition from the toolbar button.

<p align="center"><img src="assets/preview-popup.png" width="340" alt="Quire popup" /></p>

The extension covers the repository file table, the code-view file tree, the pull-request file tree and the older
file list. It paints onto GitHub's existing icon elements instead of inserting new ones, so it doesn't interfere with
GitHub's rendering. It needs only the `storage` permission.

### Icon index

[`docs/index.html`](docs/index.html) lists every icon with the names it matches, in every edition, on paper or ink.
It is also the extension's options page. Enable **GitHub Pages** for `/docs` to publish it.

<p align="center"><img src="assets/preview-index.png" alt="Quire icon index" /></p>

## Security and privacy

- **Chrome extension:** a single permission (`storage`), and it runs only on `https://github.com/*`, in the top
  frame, in Chrome's isolated world. Its pages run under a closed Content Security Policy. It makes no network
  requests, never parses HTML, validates its stored settings, and exposes nothing to websites.
- **VS Code extension:** one 10 KB dependency-free bundle that only writes the icon-theme and color-theme settings.
  It runs no commands or shells and makes no requests. Its icon index webview is sealed by a nonce-locked CSP and
  accepts nothing but an edition name. It works in Restricted Mode.
- **Supply chain:** dependencies install without running scripts, are pinned to exact versions, and pass
  `npm audit` with no findings. CI uses a read-only token and verifies registry signatures; Dependabot keeps
  dependencies and Actions current.
- **Privacy:** nothing is collected.

These guarantees are enforced by [`tests/security.test.js`](tests/security.test.js). See [SECURITY.md](SECURITY.md)
for the full model and how to report a vulnerability.

## Development

```bash
npm install
npm run build      # render every edition, write the VS Code themes, bundle the extension and index
npm test           # theme checks, security invariants, Chrome extension end-to-end tests
npm run package    # release/quire-icons-<v>.vsix and release/quire-chrome-<v>.zip
```

```
src/core/
  glyphs.js       pictogram library (16-unit grid)
  files.js        file icons and the names/extensions they match
  folders.js      folder icons and the directory names they match
  editions.js     Ink, Graphite and Primary palettes (OKLCH)
  render.js       flat SVG renderer shared by VS Code and the browser
  resolve.js      name → icon resolution (VS Code precedence)
src/runtime/      browser runtime: on-demand rendering and caching
src/gallery/      the icon index page
src/themes/       Quire Dark and Quire Light color themes
extensions/vscode VS Code extension: src/extension.js (commands, icon index); icons, themes, dist, media are generated
extensions/chrome Manifest V3 extension (dist/ is generated and committed so Load unpacked works)
scripts/          build, packaging and preview rendering
tests/            theme validation, security invariants and browser end-to-end tests
```

### Adding an icon

1. Draw or reuse a glyph in `src/core/glyphs.js`: `f`/`f2` fill in the main/secondary tone, `s`/`s2` stroke,
   `k`/`ks` cut through everything drawn before.
2. Add an entry to `src/core/files.js` or `src/core/folders.js` with a `hue` and its names or extensions.
3. `npm run build && npm test`. The build fails on duplicate associations or missing glyphs, and the tests fail if
   any icon picks up a gradient, filter or opacity.

## License

MIT. Monograms derive from IBM Plex Sans Condensed; the index and popup use IBM Plex Sans and Mono
(SIL Open Font License 1.1).
