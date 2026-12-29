# Upsolve It: frontend

The web app for [Upsolve It](https://upsolve-it.hnuicpc.tech). It is a Next.js 16 app (App Router) with React 19, TypeScript and Tailwind CSS. The API is in [`../backend`](../backend), in the same repository.

## Run it

The full steps, including how to start the API with no database, are in [`../CONTRIBUTING.md`](../CONTRIBUTING.md). The short version, inside `frontend/`:

```bash
cp .env.example .env.local
npm ci
npm run dev
```

- `.env.example` sets `NEXT_PUBLIC_API_BASE_URL=http://localhost:5000`, the address of the local API.
- Use `npm ci` as it is. `.npmrc` already holds the install settings this project needs.
- The site opens at http://localhost:3000.

## Scripts

| Command                     | What it does                                              |
| --------------------------- | --------------------------------------------------------- |
| `npm run dev`               | Starts the development server.                            |
| `npm run build`             | Builds for production.                                    |
| `npm run start`             | Runs `next start`.                                        |
| `npm run lint`              | ESLint, with no warnings allowed.                         |
| `npm test`                  | Runs the dependency security tests, then the Jest suites. |
| `npm run test:watch`        | Jest in watch mode.                                       |
| `npm run test:coverage`     | Jest with coverage.                                       |
| `npm run test:dependencies` | Only the dependency security tests.                       |

Before a pull request, run what CI runs:

```bash
npm run lint && npm test -- --runInBand && npx tsc --noEmit --incremental false && npm run build
```

## Design

The site has one design, called "Track", in dark (the default) and light. `data-theme` on `<html>` picks the set of token values in `app/globals.css`; `lib/theme.ts` sets it before the first paint.

- One top bar on public pages, the app and the admin pages.
- Wide frame: content sits in one wide container. Its width is the `--container` token.
- Lines, not shadows: panels are a surface with a hairline. Shadows are only for things that float.
- Numbers in mono: every rating, problem id, duration and clock.
- Colour never stands alone: solved, failed and pending always come with a word and an icon.
- Tokens and component classes live in `app/globals.css`. Shared pieces are in `components/ui/kit.tsx`.

More rules for contributors are in [`AGENTS.md`](AGENTS.md) and [`../CONTRIBUTING.md`](../CONTRIBUTING.md).

## Folders

### Routes (`app/`)

- `app/(marketing)/`: public pages. The landing page, `/modes`, `/ladder`, `/how-it-works`, `/faq`, `/about`, `/contact`, `/problems`, `/topics`, `/contests`, `/try`, `/u/[handle]`, `/u/atcoder/[handle]`, `/email`, `/privacy` and `/terms`.
- `app/(auth)/`: `/login`, `/signup` and `/reset-password`.
- `app/(main)/`: pages for signed-in users. `/dashboard`, `/training`, `/upsolve`, `/daily`, `/room/[code]`, `/statistics`, `/friends`, `/profile` and `/settings`.
- `app/admin/`: admin pages. `/admin/dashboard`, `/admin/users`, `/admin/announcements` and `/admin/logs`.
- `app/api/profile-image/`: the avatar route described below.

### Components (`components/`)

- `components/features/<area>/`: components that belong to one area: `admin`, `auth`, `catalog`, `contests`, `daily`, `dashboard`, `landing`, `profile`, `solve`, `statistics`, `training` and `upsolve`.
- `components/layout/`: the top bar, the footer and the page shell.
- `components/shared/`: pieces used by several areas, such as dialogs, the avatar and the activity heatmap.
- `components/ui/`: small building blocks such as buttons, inputs, dialogs and `kit.tsx`.
- `components/providers/`: the auth guard and the toast provider.

### The rest

- `hooks/`: React hooks for data, auth, training, rooms, friends and the admin pages.
- `services/`: Codeforces helpers, training set logic and the solve workspace helpers.
- `lib/`: the API client, SEO metadata, the share image template and utilities.
- `utils/`: small helpers such as password checks and rank names.
- `types/`: shared TypeScript types.
- `test/dependencies/`: the dependency security tests.
- `vendor/braces/`: the local package described below.

## Notes for maintainers

### Profile photos

Codeforces avatars use `/api/profile-image`, which accepts only public image paths on `userpic.codeforces.org`, validates image bytes, and caches successful photos for 24 hours with stale delivery during revalidation. Failed downloads are not cached. Avatars show initials during failures and retry twice; unavailable upstream photos cannot be recreated.

### Local dependency security backport

`vendor/braces` is an MIT-licensed local backport of braces 3.0.3 with bounded nesting and AST cycle checks. It is installed as an explicit local dependency and override; `.npmrc` packs local dependencies so CI installs their dependencies correctly. `npm run test:dependencies` checks the actual chokidar and micromatch consumers. Replace this backport only after verifying an upstream fix against those tests. CI audits development dependencies as well as production dependencies, on pushes to `main` and in the weekly run.

### Test dependency compatibility

Tests use the SWC transformer supplied by `next/jest`. The test dependency overrides use jsdom 27.4 and test-exclude 8 to replace deprecated encoding and glob packages. Use Node 22.12 or newer; CI runs Node 24.

The coverage configuration loader uses the compatible `js-yaml` 4 `load()` API, and brace-expansion 1 is pinned to its patched release. Native install-script approvals are limited to the reviewed versions in `allowScripts`; review a new version before approving its installer with npm 12's `npm install-scripts approve <package>`.
