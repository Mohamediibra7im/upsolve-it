# Contributing to Upsolve It

Thanks for wanting to help. This page is everything you need to go from a fresh clone to a merged pull request.

## 1. Pick something to work on

- Look at the [open issues](https://github.com/Mohamediibra7im/upsolve-it/issues). `good first issue` is small and fully described. `help wanted` is bigger.
- Comment on the issue before you start, so two people do not do the same work.
- Have your own idea? Open an issue first and wait for a reply. A pull request nobody asked for may be closed.
- Ask in an issue before touching any of these: sign-in and accounts, judge handle verification, email sending, deployment (`Dockerfile`, `compose.yaml`, `deploy/`, `.github/`).

## 2. Run the site on your machine

You need **Node.js 24** and npm. You do not need MongoDB, Docker or any secret.

```bash
git clone https://github.com/<your-username>/upsolve-it.git
cd upsolve-it
npm install          # once, sets up the git hooks
```

Terminal 1, the API:

```bash
cd backend
npm ci
npm run dev:memory -- <your Codeforces handle>
```

Terminal 2, the web app:

```bash
cd frontend
npm ci
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000 and log in with the username and password that terminal 1 printed.

What `dev:memory` does:

- Starts a throwaway MongoDB in memory. The first run downloads a MongoDB build, which takes a minute. Everything is gone when you stop it.
- Creates one demo account from your handle's public Codeforces profile. Add `DEMO_ROLE=admin` in front of the command to open the admin pages.
- Sends no email. Codes and messages are printed in terminal 1 as `[email not sent]`.
- Restarts the API when you save a backend file. The data stays.

To use your own MongoDB instead, copy `backend/.env.example` to `backend/.env` and run `npm run dev`. The database must be a replica set.

## 3. Branches and commits

Branch from `main`: `fix/short-name`, `feat/short-name`, `docs/short-name`.

Commit messages follow this shape, and a git hook checks it:

```
type(scope): what changed
```

- `type` is one of `feat`, `fix`, `refactor`, `chore`, `docs`, `style`, `perf`, `design`, `test`, `ci`, `build`.
- `scope` is optional: the area you touched, in lower case (`nav`, `daily`, `upsolve`).
- Examples from this repository: `fix(nav): the account and streak menus fit a phone screen`, `docs: update the setup steps`.

A second hook lints the side you changed (`frontend/` or `backend/`) before each commit.

## 4. Before you open a pull request

Run the checks for the side you changed. CI runs the same ones.

```bash
# frontend
cd frontend && npm run lint && npm test -- --runInBand && npx tsc --noEmit --incremental false && npm run build

# backend
cd backend && npm run lint && npm test -- --runInBand && npm run test:e2e -- --runInBand && npm run typecheck && npm run build
```

Then:

- One issue per pull request. Keep it small.
- Write `Closes #123` in the description.
- For anything you can see, add screenshots at phone width and desktop width.
- Logic you add or change comes with a test. Backend unit tests sit next to the file as `*.spec.ts`; frontend tests sit in a `__tests__` folder.
- The first CI run on your first pull request waits for the maintainer to approve it.

Merging to `main` deploys to the live site, so a review can take a few days.

## 5. Code rules

**Everywhere**

- TypeScript. No `any` unless there is no other way.
- Do not add a dependency for something a few lines can do.
- Text the user reads is plain, in sentence case, and has no long dash.

**Frontend**

- Use the design system in `frontend/app/globals.css`: the `u-*` and `t-*` classes and the token colour classes (`bg-surface`, `border-line`, `text-ink-muted`). No hex colours in components.
- Navigation is the top bar. There is no sidebar and no mascot.
- The site has a dark and a light theme. A new colour is a token with a value in both, in `frontend/app/globals.css`. The volt `--accent` is for fills only; text and thin lines use `--accent-ink`. Look at your page in both themes.
- Numbers (ratings, ids, clocks) use the mono face: `t-num`.
- Every page must work on a phone.
- More detail: [`frontend/AGENTS.md`](frontend/AGENTS.md).

**Backend**

- Every request body has a DTO that validates it.
- Nothing private (email, tokens, password hashes) leaves the API.
- Outside calls to Codeforces and AtCoder go through the helpers in `backend/src/common/utils/`.

## 6. Security problems

Do not open a public issue. See [SECURITY.md](SECURITY.md).

## 7. License

The project is under the [MIT License](LICENSE). By sending a pull request you agree that your work is published under it.
