# Upsolve It: backend

The API for [Upsolve It](https://upsolve-it.hnuicpc.tech). It is a NestJS 11 app on MongoDB (Mongoose). The web app is in [`../frontend`](../frontend), in the same repository.

To run it on your machine, follow [`../CONTRIBUTING.md`](../CONTRIBUTING.md). You need no database and no secrets. The root [`../README.md`](../README.md) covers the environment variables, the architecture and deployment.

## How the API is laid out

- Every route starts with `/api`.
- Swagger docs are served at `/docs` while the API runs. Locally that is http://localhost:5000/docs. Set `SWAGGER_USER` and `SWAGGER_PASSWORD` to put them behind a password.
- Sign-in uses two HttpOnly cookies: an access token and a refresh token.
- Rate limits are set per route in `src/common/guards/rate-limiter.guard.ts`.
- Environment variables are checked at start by `src/config/env.validation.ts`.
- Calls to Codeforces and AtCoder go through the helpers in `src/common/utils/`.

## Modules

Each folder in `src/modules/` is one module.

| Module | Routes | What it does |
| --- | --- | --- |
| `auth` | `/api/auth`, `PATCH /api/users/me/profile` | Sign-up, email confirmation, login, token refresh, logout, password reset, connecting and verifying Codeforces and AtCoder handles, profile sync and profile editing. |
| `trainings` | `/api/trainings`, `/api/training-sessions`, `/api/users/me/streaks`, `/api/users/me/weaknesses` | Saved training history, running sessions (create, sync verdicts, end, abandon, re-check for late AtCoder results, review), streaks and weak topics. |
| `training-levels` | `/api/levels` | The ladder levels the training page reads. Seeded at start when the collection is empty. |
| `upsolve` | `/api/upsolve` | The upsolve queue: list, add (also by problem link), remove, notes, sync with Codeforces and AtCoder, and the re-solve schedule (7 days after a problem is marked solved, then 30 days after that re-solve passes). |
| `daily` | `/api/daily` | One problem of the day per judge, and the streak kept by solving one each day. |
| `rooms` | `/api/rooms` | Rooms for training on the same set with other people: create, join, start, report progress, vote to end, leave. |
| `friends` | `/api/friends` | Friend requests, the friend list, a friend's stats and the upsolve problems two friends share. |
| `presence` | WebSocket at `/api/presence` | Who is online, pushed to that account's friends and to admins. It has no controller. |
| `problems` | `/api/problems` | The public problem catalogue and topic list, and a problem's statement and samples for the solve workspace. |
| `runner` | `/api/run`, `/api/run/try` | Runs a user's code on sample inputs. The code is sent to an outside sandbox service and never runs in this process. `/api/run/try` is the public version, with a few fixed problems. |
| `atcoder` | `/api/atcoder` | AtCoder problems for training sets, and the caller's own AtCoder submissions. |
| `contests` | `/api/contests` | Upcoming Codeforces and AtCoder rounds. Public. |
| `reminders` | `/api/reminders` | The weekly upsolve email: status, on, off, and the links inside the emails. An hourly timer in the process sends it. |
| `public-profile` | `/api/public-profile` | The opt-in public profile and its on/off setting. |
| `announcements` | `/api/announcements`, `/api/admin/announcements` | The announcements on show, and their editing by admins. |
| `admin` | `/api/admin`, `POST /api/users/me/delete` | Admin pages: platform stats, user list, roles, lock and unlock, sign-out, delete, Codeforces sync and the audit log. Also a member deleting their own account, with their username and password, because it uses the same deletion. |
| `audit-logs` | none | Records admin and security events. They are read through `GET /api/admin/logs`. |
| `user-stats` | none | Streaks, active days and the consistency score. Other modules use it. |
| `health` | `/api/health` | Health check, plus `/ready` and `/live`. |

The route lists are in each module's `*.controller.ts`, and in Swagger.

## Sign-up and judge handles

An account has its own username and email. A Codeforces or AtCoder handle is connected as the last step.

1. `POST /api/auth/register` takes `username`, `email` and `password`. A 6-digit code is mailed to the address. It lasts 10 minutes.
2. `POST /api/auth/email/confirm` takes the code. `POST /api/auth/email/resend` sends a new one. `POST /api/auth/email` changes the address while it is not confirmed yet. A confirmed address is changed with `POST /api/auth/email/change` (`email` and the current `password`): the new address gets the code, and the old one stays the account's email until `email/confirm` takes that code. `POST /api/auth/email/change/cancel` drops the change.
3. `POST /api/auth/connect-codeforces` or `POST /api/auth/connect-atcoder` stores a handle.
4. `POST /api/auth/generate-verification-code` gives a code that lasts 10 minutes. The user saves it in the **First name** field of their Codeforces profile, or the **Affiliation** field of their AtCoder profile.
5. `POST /api/auth/verify-codeforces-profile` or `POST /api/auth/verify-atcoder-profile` reads the code back from the judge and marks the handle as verified.

A verified handle is changed with the same calls. The new one is kept as `pendingCodeforces` or `pendingAtcoder`, and the old one stays verified until step 5 passes. `POST /api/auth/cancel-handle-change` drops the change. `POST /api/auth/remove-handle` takes a judge off, never the last verified one. A member sends `password` to add, change or remove a verified Codeforces handle, because it can reset the password.

Login (`POST /api/auth/login`) takes the username or the confirmed email.

## Password reset

1. `POST /api/auth/initiate-reset` takes the username or email in `handle`.
   - An account with a confirmed email gets a 6-digit code by mail. This is the main way.
   - An account with no confirmed email gets a code to save in the **First name** field of its Codeforces profile. An account with a confirmed email and a verified Codeforces handle can ask for this way too, with `via: "codeforces"`.
2. `POST /api/auth/verify-reset-email` takes `verificationToken` and `code`. For the Codeforces way, `POST /api/auth/verify-reset-profile` takes `verificationToken` only.
3. `POST /api/auth/reset-password` takes `resetToken` and `newPassword`.

A reset code lasts 10 minutes. A new password ends every session that was signed in with the old one.

A logged-in user changes their password with the same `reset-password` route, sending `oldPassword` and `newPassword`. The old `POST /api/auth/verify-submission` route is switched off and answers `410 Gone`.

## Trusted origins

CORS allows `FRONTEND_ORIGIN` and, when set, the comma-separated list in `CORS_ORIGINS`. The presence WebSocket checks the same list.

## Scripts

Run these inside `backend/`.

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the API in watch mode. Needs `backend/.env` and your own MongoDB replica set. |
| `npm run dev:memory -- <Codeforces handle>` | Starts the API in watch mode on a throwaway in-memory MongoDB with one demo account. No email is sent: mail is printed in the terminal. See [`../CONTRIBUTING.md`](../CONTRIBUTING.md). |
| `npm run debug` | Watch mode with the Node debugger. |
| `npm run start` | Starts the API once, without watching. |
| `npm run build` | Compiles to `dist/`. |
| `npm run prod` | Runs the compiled build: `node dist/main`. |
| `npm run lint` | ESLint over `src/`, with no warnings allowed. |
| `npm run lint:fix` | The same, fixing what it can. |
| `npm run format` | Prettier over `src/` and `test/`. |
| `npm run typecheck` | Type check with `tsconfig.check.json`. |
| `npm test` | Unit tests (`*.spec.ts` beside the code). |
| `npm run test:watch` | Unit tests in watch mode. |
| `npm run test:cov` | Unit tests with coverage. |
| `npm run test:debug` | Unit tests under the Node debugger. |
| `npm run test:e2e` | End-to-end tests in `test/`. |
| `npm run references:check` | Read-only report of stored ID references. See below. |
| `npm run references:normalize` | Applies the fix that the report describes. See below. |

Before a pull request, run what CI runs:

```bash
npm run lint && npm test -- --runInBand && npm run test:e2e -- --runInBand && npm run typecheck && npm run build
```

The end-to-end tests start their own in-memory MongoDB replica set.

## Reference repair

Some old records store an ID reference as text where the schema wants an ObjectId.

- `npm run references:check` prints a report and changes nothing.
- `npm run references:normalize` converts the valid ones in one transaction. If the report shows a collision or an invalid ID, it stops and changes nothing. It never deletes records. The original values are saved first to a file in `.tmp/`.

Both read the database address from `MONGODB_URI_PROD`, then `MONGODB_URI`, then `MONGO_URL`. They are maintainer tools for the live database. You do not need them for local work.
