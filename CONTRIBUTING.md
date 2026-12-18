# Contributing to Watchman

Thank you for your interest in contributing to Watchman! This guide will help
you get started.

## Table of Contents

- [Development Setup](#development-setup)
- [Coding Standards](#coding-standards)
- [Commit Convention](#commit-convention)
- [Branch Strategy](#branch-strategy)
- [Pull Request Guidelines](#pull-request-guidelines)
- [Testing](#testing)
- [Docker Development](#docker-development)
- [Architecture Notes](#architecture-notes)

## Development Setup

1. **Fork** the repository and clone your fork:

   ```bash
   git clone https://github.com/<your-username>/watchman.git
   cd watchman
   ```

2. **Install the tools pinned in `mise.toml`** (`mise install`), then **install the locked dependencies** (this also installs the Lefthook git hooks):

   ```bash
   bun install --frozen-lockfile
   ```

   Use a plain `bun install` only when intentionally changing dependencies and the lockfile.

3. **Start the dev server:**

   ```bash
   bun run dev        # Astro dev server at http://localhost:4321
   ```

## Coding Standards

- **TypeScript** — strict mode, no `any` unless absolutely necessary
- **ESLint** — run `bun run lint` to check for issues (`bun run lint:fix` fixes what it can)
- **Prettier** — run `bun run format` to auto-format code
- Configurations are in [eslint.config.mjs](eslint.config.mjs) and
  [.prettierrc.json](.prettierrc.json)

Please ensure both pass before submitting a PR. Use `format` to fix files and
`format:check` to run the same non-modifying check used by CI:

```bash
bun run lint
bun run format:check
```

## Commit Convention

This project follows [Conventional Commits](https://www.conventionalcommits.org/).
Lefthook hooks check your work automatically: the branch name, Prettier and ESLint before each
commit, commitlint on the message, and typecheck and tests before each push. Branch names follow
`<type>/<kebab-case-description>` (for example, `feat/add-clock-mode`), and commits to `main` are
blocked. In a clone made before the move from Husky, run `git config --unset core.hooksPath` once.

### Format

```
<type>(<optional scope>): <description>
```

### Examples

```
feat: add starfield animation mode
fix(canvas): correct DPI scaling on ultrawide monitors
docs: update Docker deployment instructions
chore(ci): upgrade Bun to v1.4
test: add unit tests for playlist shuffle
refactor(store): simplify settings persistence logic
perf: reduce particle system memory allocations
```

### Types

| Type       | When to use                             |
| ---------- | --------------------------------------- |
| `feat`     | A new feature                           |
| `fix`      | A bug fix                               |
| `docs`     | Documentation only                      |
| `style`    | Formatting, missing semicolons, etc.    |
| `refactor` | Code change that neither fixes nor adds |
| `perf`     | Performance improvement                 |
| `test`     | Adding or updating tests                |
| `build`    | Build system or external dependencies   |
| `ci`       | CI configuration                        |
| `chore`    | Maintenance tasks                       |
| `revert`   | Reverting a previous commit             |

## Branch Strategy

1. **Fork** the repository
2. Add the original repository as `upstream`, fetch its `main` branch, and
   create a focused branch:
   ```bash
   git remote add upstream https://github.com/Diaszano/watchman.git
   git fetch upstream main
   git switch -c feat/my-new-feature upstream/main
   ```
   `origin` points to your fork; `upstream` points to the original repository.
   If `upstream` already exists, check its URL with `git remote -v` and skip
   `git remote add` when it already points to the original repository.
3. Make your changes and commit using Conventional Commits
4. Push to your fork and **open a Pull Request** against the original
   repository's `main` branch:
   ```bash
   git push -u origin feat/my-new-feature
   ```

To update an existing working branch, first commit or stash local changes,
then fetch and merge the original repository's latest `main`:

```bash
git fetch upstream main
git merge upstream/main
```

Resolve any merge conflicts before continuing; this workflow does not require
a force-push.

Branch names follow `<type>/<kebab-case-description>` (for example
`feat/clock-mode`), using the Conventional Commits types plus `hotfix`; CI
validates the branch name, the pull request title and every commit.

Every push to `main` runs semantic-release: when the commits include a `feat`,
a `fix` or a breaking change, it commits the changelog and the version as
`chore(release): X.Y.Z [skip ci]`, tags `vX.Y.Z`, publishes the GitHub Release
and the container image. There is no release pull request.

## Pull Request Guidelines

- **PR titles** must follow Conventional Commits (validated by CI)
- **CI must pass** — formatting, lint, tests, build, release configuration,
  dependency review, and container security checks
- Include a clear **description** of your changes
- Reference related issues (e.g., `Closes #42`)
- Keep PRs focused — one feature or fix per PR
- Add/update tests when applicable

## Testing

Run the test suite:

```bash
bun run test          # Run tests once
bun run typecheck     # astro sync + tsc
bun run test:e2e      # Playwright smoke test (builds under /watchman/)
bun run test:release  # Validate semantic-release configuration
bun run audit:production # Audit runtime dependencies
bun run build         # Build the production site to dist/
```

Unit tests for `src/lib` and `src/scripts` live in `tests/` and run with
`bun test`. The browser smoke test is `tests/e2e/smoke.e2e.ts`
([Playwright](https://playwright.dev/)); install the browser once with
`bunx playwright install chromium`. `bun run test:e2e` builds the site under
`/watchman/` (as GitHub Pages serves it); set `E2E_ORIGIN` (for example
`http://127.0.0.1:8080`) to run the same tests against a running container.

When adding new features, please include relevant tests.

## Docker Development

Run the Astro dev server inside a container:

```bash
docker compose --profile dev up --build   # http://localhost:4321
```

Run the production image locally:

```bash
docker compose up --build                 # http://localhost:8080
```

Both services bind to `127.0.0.1` by default for security.

## Architecture Notes

Watchman is a static Astro site (`/` and `/play/`) with a **canvas-first** approach:

- **`src/pages`** and **`src/layouts`** render the pages; **`src/components`** are `.astro` markup only (no `<script>`)
- **`src/scripts`** is the browser code; **`src/lib`** holds pure rules and never imports from `src/scripts` or `zustand`
- **`src/styles`** has `theme.css` (tokens) and `global.css` (named classes, no inline `style=""`: the CSP forbids it)
- A single `requestAnimationFrame` loop owns all pixel rendering
- **`src/scripts/animation-loop.ts`** reads settings each frame via `zustand`'s `getState()`
  for instant tuning
- Links and `public/` files always go through `withBase()`: `BASE_PATH` is `/` in Docker and `/watchman/` on GitHub Pages
- Each **animation is an independent module** exposing a factory
  `() => { draw(frame) }` — state lives in the closure

### Adding an animation

1. Create a module in `src/lib/animations/` exporting a factory that returns an
   `Animation` with `draw(frame: AnimationFrame): void`; import these types
   from `../types`.
2. Import the factory and add an entry with a unique `id` and `create` in
   `src/lib/animations/index.ts`. Set `controls` to the relevant subset of
   `speed`, `count`, `size`, `opacity`, `brightness`, and `color`; omitting it
   exposes all these controls.
3. Add `anim.<id>` to both the `en` and `pt` dictionaries in
   `src/lib/i18n.ts`. Missing translations display the raw key.
4. Optionally add an entry to the `previews` map in `src/lib/animations/previews.ts`
   to customize the icon and category (`classic`, `effects`, or `custom`).
   Without one, the selector uses the `✦` icon and `effects` category.

For example, `clock` connects `createClock` to its registry entry, has
`anim.clock` in both dictionaries, and exposes only speed, size, brightness,
and color controls.

### Tooling notes

- `bunfig.toml` sets `[run] bun = true`, so package binaries (`astro`, `eslint`, ...) run on Bun even when Node is on `PATH`. Node is not needed; for a direct call use `bunx --bun <bin>`.
- The CSP is an Astro `<meta>` with hashes plus a reduced header in `nginx.conf`.
- `patches/` holds two `bun patch` patches, for `@vite-pwa/workbox-build` and `@unplugin-pwa/core` (they work around Bun lacking `findPackageJSON` from `node:module`). When either package is bumped, `bun install --frozen-lockfile` fails until the patch is regenerated with `bun patch <pkg>` and `bun patch --commit`; check `patchedDependencies` in `package.json`.

See the [README](README.md) for the full architecture overview.

---

Thank you for helping make Watchman better! 🎬
