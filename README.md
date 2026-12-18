# Watchman

<p align="center">
  <strong>English</strong> · <a href="README.pt-BR.md">Português (Brasil)</a>
</p>

<p align="center">
  <img src="public/logo.png" alt="Watchman" width="480">
</p>

<p align="center">
  <a href="https://github.com/Diaszano/watchman/actions/workflows/ci.yml">
    <img alt="CI" src="https://github.com/Diaszano/watchman/actions/workflows/ci.yml/badge.svg?branch=main">
  </a>
  <a href="https://github.com/Diaszano/watchman/releases">
    <img alt="GitHub release" src="https://img.shields.io/github/v/release/Diaszano/watchman?style=flat-square">
  </a>
  <a href="LICENSE">
    <img alt="License: MIT" src="https://img.shields.io/github/license/Diaszano/watchman?style=flat-square">
  </a>
  <a href="https://github.com/diaszano/watchman/pkgs/container/watchman">
    <img alt="GHCR" src="https://img.shields.io/badge/GHCR-available-blue?style=flat-square&logo=github">
  </a>
</p>

An interactive, browser-based screensaver that keeps your display visually active to help reduce the risk of **OLED burn-in** — while looking good doing it. Fully written in TypeScript.

Ten animation modes, live-tunable settings, an anti burn-in engine, playlists, PWA/offline support, and one-command Docker deployment.

---

## Features

- **10 animation modes** — DVD Logo, Digital Clock, Particle System, Floating Bubbles, Starfield (parallax), Matrix Rain, Neon Lines, Geometric Shapes, Custom Logo (image upload), Custom Text.
- **Anti burn-in engine** — subtle global drift affecting both canvas and background (with an oversized margin to prevent exposed edges), plus per-mode motion to reduce OLED image retention risk (software drift reduces retention risk but cannot guarantee total burn-in prevention; true black background remains available).
- **Live configuration** — speed, object count, size, colors, background (solid / gradient / image), opacity (canvas), brightness (entire scene: background + canvas, while HUD controls remain unaffected), FPS cap. Every control updates in real time.
- **Per-animation relevant controls** — each mode only surfaces the settings that affect it.
- **Automatic playlist** — pick favorites, set a switch interval, sequential or random.
- **Screen Wake Lock API** — keeps the display awake while protection runs; auto-reacquires; degrades gracefully with a notice when unsupported.
- **Fullscreen API**, **keyboard shortcuts**, **auto-hiding UI**, and an optional **FPS monitor**.
- **In-app keyboard shortcut overlay** — press `H` at any time to see every shortcut.
- **Persistent preferences** — settings are saved to LocalStorage, while uploaded images stay in IndexedDB.
- **Light / dark themes** — the light theme is fully functional — and **English / Português** i18n.
- **Accessible settings dialog** — native dialog semantics and keyboard focus management.
- **PWA** — installable, offline-capable via service worker.
- **High-DPI / 4K / ultrawide** aware (DPR-scaled canvas, capped for performance).

## Rendering

The canvas follows the display's device pixel ratio, capped at 2 for predictable performance on high-resolution screens. Use the FPS limit setting (30, 60, 120, or unlimited) to balance smoothness and power use. Uploaded background and logo images stay in this browser through IndexedDB and are limited to 5 MiB, up to 8192 px per side and 16.7 megapixels (16,777,216 pixels) each.

## Screenshots

| Home                   | Player                     |
| ---------------------- | -------------------------- |
| ![Home](docs/home.png) | ![Player](docs/player.png) |

## Keyboard shortcuts

| Key       | Action                   |
| --------- | ------------------------ |
| `F`       | Toggle fullscreen        |
| `Space`   | Pause / resume           |
| `Esc`     | Exit fullscreen          |
| `S`       | Toggle settings          |
| `N`       | Next animation           |
| `P`       | Previous animation       |
| `H` / `?` | Toggle shortcuts overlay |

`Esc` also closes the settings panel when it is open.

## Tech stack

TypeScript · Astro · Bun · CSS · zustand (vanilla) · bun test · Playwright · ESLint · Prettier · PWA · Docker · Nginx.

---

## Installation

Requires the tools pinned in [`mise.toml`](mise.toml) (run `mise install` with [mise](https://mise.jdx.dev/)).

```bash
git clone https://github.com/Diaszano/watchman.git
cd watchman
bun install
```

Use `bun install --frozen-lockfile` to install exactly what `bun.lock` records; a plain `bun install` may update the lockfile.

### Development

```bash
bun run dev        # Astro dev server at http://localhost:4321
```

### Other scripts

```bash
bun run build      # production build to dist/ (BASE_PATH sets the base: / by default, /watchman/ on Pages)
bun run preview    # preview the production build
bun run lint       # ESLint
bun run format     # Prettier
bun run format:check # verify Prettier formatting without modifying files
bun run typecheck  # astro sync + tsc
bun run test       # bun test (src/lib and src/scripts)
bun run test:e2e   # Playwright smoke test against a build under /watchman/
bun run test:commits # validate local commit messages
bun run test:release # validate the release configuration
bun run audit:production # audit runtime dependencies
```

## Contributing

Commit messages and pull request titles follow [Conventional Commits](https://www.conventionalcommits.org/):

```text
feat: add a new capability
fix(canvas): correct rendering behavior
chore(ci): maintain automation
```

`bun install` installs the [Lefthook](https://lefthook.dev/) git hooks:

| Stage        | What runs                                                                         |
| ------------ | --------------------------------------------------------------------------------- |
| `pre-commit` | Branch name, Prettier and ESLint on staged files; actionlint on changed workflows |
| `commit-msg` | commitlint                                                                        |
| `pre-push`   | Typecheck and tests                                                               |

The same rules are checked against every pull request in CI. In a clone made before the move from Husky, run `git config --unset core.hooksPath` once so Lefthook can install its hooks.

See [CONTRIBUTING.md](CONTRIBUTING.md) for the development workflow, branch policy, and pull request checklist.

---

## Docker

Run the hardened production image locally:

```bash
docker compose up --build      # http://localhost:8080
```

Run the Astro development server inside a container:

```bash
docker compose --profile dev up --build   # http://localhost:4321
```

Both Compose services bind to `127.0.0.1` by default, so they are not exposed
to other devices on the network. Add an explicit reverse proxy or change the
host binding when remote access is intentional.

For remote deployment, serve the app over HTTPS, usually through a reverse
proxy. [Wake Lock](https://developer.mozilla.org/en-US/docs/Web/API/WakeLock)
and the [service worker](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API)
require a secure context: changing the host binding alone does not enable
them over HTTP at a LAN IP address. Browsers treat `http://localhost` as
trustworthy, so the local examples above remain valid. HTTPS meets the
transport requirement; browser support and permissions still determine
availability, and PWA installation is browser-dependent.

## Production deployment

`Dockerfile` uses a multi-stage build: Bun (the version pinned in `mise.toml`) compiles the
static bundle, then NGINX 1.30.3 Alpine Slim serves only `dist/`. The runtime
runs as the non-root `nginx` user on port 8080, provides `/health`, uses a
read-only root filesystem under Compose, and sends baseline browser security
headers. `nginx.conf` also handles compression, immutable caching for
fingerprinted assets, static page routing, and revalidation for the application shell
and PWA metadata.

The NGINX base image is pinned to an immutable digest, and the Bun image follows
`mise.toml`. When updating either, rebuild the image and run the local
container verification and Trivy scan before publishing it.

The production build also upgrades Alpine packages with `apk upgrade`. Those
updates depend on the packages available in the Alpine repository at build
time, so pinning the base image digest does not guarantee identical results.

### Container image publication

Every push to `main` whose commits produce a semantic release publishes stable multi-architecture images for `linux/amd64` and `linux/arm64` to GitHub Container Registry (`ghcr.io`) with the `latest`, `X.Y.Z`, `X.Y`, and `X` tags.

Conventional Commits determine the next version: `fix`, `perf`, and `revert` create a patch; `feat` creates a minor; and a breaking change creates a major. The release workflow commits `CHANGELOG.md` and the version as `chore(release): X.Y.Z [skip ci]` straight to `main`, creates the Git tag and publishes the GitHub Release automatically.

Keep the default GitHub Actions permissions read-only. The release commit, tag and GitHub Release are created with the token of the release GitHub App (`RELEASE_APP_ID` variable and `RELEASE_APP_PRIVATE_KEY` secret); the image job explicitly requests contents and packages write access to publish GHCR images and attach the SBOM.

Protect `main` with pull requests and the `pr-checks` (branch name, pull request title and commits), `quality` (formatting, lint, production dependency audit, tests, release configuration and build), `e2e` (browser tests of the build served under `/watchman/`), `Dependency Review`, and `Container security` checks.

---

## Architecture

Watchman is a static [Astro](https://astro.build/) site with two routes, `/` (animation gallery) and `/play/` (player); the old `/#/play` link redirects to `/play/`. The render pipeline is intentionally **canvas-first**: Astro pages render the markup, plain browser scripts own the behavior, and a single `requestAnimationFrame` loop drives animation pixels.

| Route    | Entry script            |
| -------- | ----------------------- |
| `/`      | `src/scripts/home.ts`   |
| `/play/` | `src/scripts/player.ts` |

Dependencies point one way: `src/pages` use `src/layouts`, `src/components` and `src/scripts`; `src/scripts` use `src/lib`; `src/lib` is pure (no DOM at import time, no `zustand`, no imports from `src/scripts`); `src/components` are `.astro` markup only, with no `<script>`.

- `src/scripts/animation-loop.ts` reads settings via `zustand`'s `getState()` **each frame**, so tuning is instant. It handles DPR sizing, the FPS cap, tab-visibility pause, and coordinates anti burn-in drift across both canvas and background.
- Each **animation is an independent module** exposing a factory `() => { draw(frame) }`. State lives in the closure and resets on switch. Adding one requires a module, a registry entry in `src/lib/animations/index.ts`, and English/Portuguese names in `src/lib/i18n.ts`; see the [animation contribution guide](CONTRIBUTING.md#adding-an-animation).
- **Navigation** is plain links between the two static pages; every link and `public/` asset goes through `withBase()`, because the site runs at `/` in Docker and at `/watchman/` on GitHub Pages.
- **Settings** are one strongly-typed store persisted to LocalStorage via `zustand/middleware` (vanilla store); uploaded images are stored separately in IndexedDB.

### Folder structure

```text
src/
 ├── components/   # .astro markup only (Button, controls, SettingsPanel…)
 ├── layouts/      # Base.astro: head, CSP meta, PWA, shared scripts
 ├── lib/          # pure rules: animations, i18n, settings, types, math, color
 ├── pages/        # index.astro (/) and play.astro (/play/)
 ├── scripts/      # browser code: animation loop, wake lock, fullscreen, shortcuts, image storage, settings store
 └── styles/       # theme.css (tokens) and global.css (named classes)
tests/            # bun test for src/lib and src/scripts
tests/e2e/        # Playwright smoke test (smoke.e2e.ts)
```

### Security headers

The Astro build emits a CSP `<meta>` with the hash of every script and style, so it also works on GitHub Pages. nginx adds a reduced `Content-Security-Policy` header with only what a `<meta>` cannot carry (`frame-ancestors`, `base-uri`, `object-src`, `form-action`). The PWA comes from `@vite-pwa/astro`.

---

## Security

To report a vulnerability privately, see the [security policy](SECURITY.md). Run `bun audit` to inspect development tools too; `bun run audit:production` checks runtime dependencies.

## License

MIT
