<div align="center">

<a href="https://upsolve-it.hnuicpc.tech">
  <img src="frontend/public/brand/mark.svg" alt="Upsolve It mark" width="72" height="72" />
</a>

# Upsolve It

**Make your next solve count. Competitive programming practice, with a plan.**

Timed problem sets built around your rating, an upsolve queue that keeps every problem you miss, weekly email reminders, and progress analytics, built for competitive programmers who want every attempt to pay off. Works with Codeforces and AtCoder.

[![Live App](https://img.shields.io/badge/Live-upsolve--it.hnuicpc.tech-c8f52a?style=flat-square&labelColor=0b0c0a)](https://upsolve-it.hnuicpc.tech)
[![CI](https://github.com/Mohamediibra7im/upsolve-it/actions/workflows/ci.yml/badge.svg)](https://github.com/Mohamediibra7im/upsolve-it/actions/workflows/ci.yml)
![Node 24](https://img.shields.io/badge/Node.js-24-339933?style=flat-square&logo=nodedotjs&logoColor=white)
![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![NestJS 11](https://img.shields.io/badge/NestJS-11-E0234E?style=flat-square&logo=nestjs&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose_9-47A248?style=flat-square&logo=mongodb&logoColor=white)
![Docker](https://img.shields.io/badge/Deploy-Docker_Compose-2496ED?style=flat-square&logo=docker&logoColor=white)

[Features](#features) · [Pages](#pages) · [Architecture](#architecture) · [Quick Start](#quick-start) · [Environment Variables](#environment-variables) · [API Overview](#api-overview) · [Deployment](#deployment--cicd) · [Contributing](#contributing)

</div>

---

## Why Upsolve It?

Most rating growth in competitive programming happens **after** the contest timer hits zero. Upsolve It connects deliberate practice with consistent follow-through:

1. **Train with structure**: generate problem sets tailored to your rating, target level, and weak topics.
2. **Never lose an unsolved problem**: automatically collect unsolved training problems and failed attempts from recent contests.
3. **Keep showing up**: sync solved status straight from your judge, get weekly email nudges for lingering problems, and track streaks and consistency over time.

> **Platforms:** Upsolve It works with **Codeforces** and **AtCoder**. Connect one or both. Training sets, the upsolve queue, the daily problem and the contest calendar use both. Topics are Codeforces tags, so a set drawn by topic is Codeforces only.

---

## Features

### Five Training Modes

| Mode | Set Size | Duration | Purpose |
| --- | --- | --- | --- |
| **Ladder** | 4 problems | 120 min | Climb across 110 progression levels (target ratings `900`–`4050` in 100-point bands) |
| **Weakness** | 4 problems | 120 min | Focus on algorithm tags where your session history shows room to grow |
| **Speed Round** | 4 problems | 52 min | Shorter set (`rating - 400` to `rating - 100`) to sharpen speed and clean implementation |
| **Contest** | 4 problems | 120 min | Contest simulation (`rating - 200` to `rating + 200`) with ratings and details hidden |
| **Endurance** | 6–8 problems | 180–240 min | Extended sets around your current rating to build stamina |

Pick a mode on the training page and its lane opens with everything it needs. Sessions support tag filtering, per-problem timers, verdicts read from the judge, a 15-minute break budget, and post-session reviews. With an AtCoder username saved, AtCoder problems are mixed into a set, with ratings estimated on the Codeforces scale.

### Automated Upsolve Queue & Judge Sync
- **Grouped by round**: The queue is organised by the session or contest each problem was missed in. Every round shows its problem set, what you solved, and what is still open, so you can finish what each round started.
- **Contest import**: Pulls problems you attempted and did not solve in recent Codeforces contests (90-day window across live, virtual, and out-of-competition participations, excluding gym contests), and in AtCoder contests over the same 90 days when your AtCoder username is saved.
- **One-click status refresh**: Checks your submissions on the judge and marks tracked problems solved automatically once an accepted verdict appears.
- **Solve it again**: A solved problem comes back 7 days later, and once more 30 days after that re-solve, so the idea stays with you.
- **Persistent dismissals**: Removing a problem records it as dismissed so future syncs will not re-import it.

### Weekly Upsolve Email Reminders
- Opt-in verified email reminders, switched on from the upsolve page.
- An in-process hourly scheduler refreshes your submissions before emailing (so solved problems are never nagged about) and sends at most one digest per week.
- Confirmation and one-click unsubscribe links use signed JWT tokens handled at `/email`.

### Solve Workspace, Daily Problem, Rooms & Contests
- **Solve workspace**: Read the statement, write code, and run it on the samples without leaving the site. Languages: C++ 20, C++ 17, Python, Java, Go and TypeScript. Code runs in an outside sandbox service, never on the API. Submitting still happens on the judge. `/try` shows it with no account.
- **Daily problem and streak**: One Codeforces and one AtCoder problem a day, the same for everyone. Solve either one that UTC day to keep your streak.
- **Rooms**: Up to 8 people train on the same set with one shared clock and live standings.
- **Problem catalogue and contest calendar**: Public pages that list Codeforces and AtCoder problems (`/problems`, `/topics`), open any of them in the site’s own editor, and list every upcoming round (`/contests`).

### Profiles
- **Your profile**: Display name, bio, links (GitHub, LinkedIn, website and more), and a generated avatar picked from [glyph-avatar](https://github.com/nilbuild/glyph-avatar) or your Codeforces photo. Account, email, privacy, and session controls live on a separate **Settings** page.
- **Public profile (`/u/<handle>`, or `/u/atcoder/<handle>`)**: Opt-in and only for verified handles. Shows your identity, rating, training stats, and a 53-week activity heatmap, with its own share image.

### Analytics, Streaks & Friends
- **Dashboard & Statistics**: Activity heatmap, training and upsolve streaks, 7-day consistency score, performance charts, per-mode breakdowns, session history, and weakness detection.
- **Friends**: Send, accept, decline, cancel, and remove friend requests, and view friends' training statistics.

### Security & Administration
- **Cookie-based JWT Auth**: HttpOnly access (`15m`) and rotating refresh (`7d`) cookies. Tokens are never stored in `localStorage`.
- **Accounts**: An account has its own username and email, confirmed by a 6-digit emailed code. Password reset uses an emailed code too.
- **Handle Ownership Verification**: An expiring code placed in the *First name* field of your Codeforces profile, or the *Affiliation* field of your AtCoder profile, proves a handle is yours. The Codeforces proof also resets the password of an account with no confirmed email.
- **Hardened HTTP Layer**: Helmet CSP, exact-origin CORS allowlist (no wildcard preview origins), global DTO whitelist validation, Zod startup env validation, and per-endpoint rate limiting (`X-RateLimit-*` & `Retry-After` headers).
- **Admin Console (`/admin`)**: Five areas. *Today*: what needs a look and how the site is used. *People*: search, one page per account, roles, locks, sign-ins, stuck sign-ups and security. *Training*: sessions (end one, the chosen ones or all left open), rooms, the daily problem and which problems people fail. *Messages*: announcements, weekly reminders and feedback. *System*: health and the audit log, with how long it is kept (7 days to a year). On a phone every row is a card.
- **Feedback**: Anyone can write from any page (footer, account menu, `/contact`); messages land in the admin area, and one address may send five an hour. An admin answers a member there in Markdown: the member's bell shows it at once, and it opens over the page they are on. No email is sent. A visitor who left an address is answered by email.
- **Announcements**: Admins write an announcement with an optional start and end time and a call to action; every live one takes its turn in a bar under the menu, for visitors, members, or both, and its title opens the whole message. Each change is audit-logged.

---

## Pages

| Area | Routes |
| --- | --- |
| **Public** | `/` landing, `/modes`, `/ladder`, `/how-it-works`, `/faq`, `/about`, `/contact`, `/problems`, `/problems/<judge>/<contest>/<index>` (one problem in the editor), `/topics`, `/contests`, `/try`, `/u/<handle>`, `/u/atcoder/<handle>`, `/privacy`, `/terms` |
| **Account** | `/login`, `/signup`, `/reset-password`, `/email` (reminder links) |
| **App** | `/dashboard`, `/training`, `/training/reviews`, `/upsolve`, `/daily`, `/room/<code>`, `/statistics`, `/friends`, `/profile`, `/settings` |
| **Admin** | `/admin/dashboard`, `/admin/users`, `/admin/users/<id>`, `/admin/stuck`, `/admin/security`, `/admin/sessions`, `/admin/rooms`, `/admin/daily`, `/admin/problems`, `/admin/announcements`, `/admin/reminders`, `/admin/feedback`, `/admin/health`, `/admin/logs` |

Every public page has its own metadata and a generated share image (`opengraph-image.tsx`, one shared template in `frontend/lib/og.tsx`). Pages behind an account, and every other page search engines are told to skip, use the site's main image.

### Design System

The interface is one design, "Track": a black ground (or a chalk one in the light theme), a single volt accent, uppercase condensed headings (Barlow Condensed), Barlow for text, and JetBrains Mono for numbers. Tokens and the `u-*` component classes live in [`frontend/app/globals.css`](frontend/app/globals.css); small React pieces are in [`frontend/components/ui/kit.tsx`](frontend/components/ui/kit.tsx). Navigation is a top bar on every screen, with a full-screen menu on phones.

---

## Architecture

Both apps live in one repository and ship in a **single Docker image** that runs as two containers:

```mermaid
flowchart LR
  Browser["Browser (Single Origin)"] -->|HTTPS| App["web · Next.js 16\n(Public · :3000)"]
  App -->|"/api/profile-image\n(24h validated cache)"| CFAvatars["userpic.codeforces.org"]
  App -->|"/api/* proxy\nprivate Docker network"| Api["api · NestJS 11\n(Private · :3000)"]
  Api --> Mongo["MongoDB"]
  Api --> CF["Codeforces API"]
  Api --> AC["AtCoder"]
  Api -->|"Code runs"| Runner["onlinecompiler.io sandbox"]
  Api -->|"Weekly reminders"| SMTP["Gmail SMTP"]
```

In production, the browser only talks to one origin. Next.js rewrites `/api/*` to the private `api` container (`API_INTERNAL_URL`), eliminating cross-origin browser requests while keeping the NestJS API off the public internet. Next.js's own `/api/profile-image` route takes precedence over the rewrite to validate and cache Codeforces avatars.

### Monorepo Layout

| Path | Description | Stack |
| --- | --- | --- |
| [`frontend/`](frontend/) | Web application (App Router, standalone output) | Next.js 16, React 19, TypeScript 5, Tailwind CSS 3 |
| [`backend/`](backend/) | REST API, Codeforces sync, & reminder scheduler | NestJS 11, TypeScript 5.9, MongoDB (Mongoose 9) |
| [`Dockerfile`](Dockerfile) | Multi-stage `node:24-slim` image containing both services | Docker |
| [`compose.yaml`](compose.yaml) | Runs the image as `web` and `api` on the server | Docker Compose |
| [`deploy/deploy.sh`](deploy/deploy.sh) | Updates the server to the newest `main` | Bash |
| [`.github/workflows/ci.yml`](.github/workflows/ci.yml) | Parallel frontend/backend checks on pull requests | GitHub Actions |

<details>
<summary><strong>Explore directory structure</strong></summary>

```text
upsolve-it/
├── frontend/
│   ├── app/
│   │   ├── (marketing)/     # Landing, /modes, /ladder, /how-it-works, /faq, /about, /contact, /problems, /topics, /contests, /try, /u/[handle], /u/atcoder/[handle], /email, /privacy, /terms
│   │   ├── (solve)/         # /problems/[judge]/[contestId]/[index]: one problem in the editor
│   │   ├── (auth)/          # /login, /signup, /reset-password
│   │   ├── (main)/          # /dashboard, /training, /upsolve, /daily, /room/[code], /statistics, /friends, /profile, /settings
│   │   ├── admin/           # /admin/*: today, people, training, messages, system
│   │   └── api/             # /api/profile-image avatar validation proxy
│   ├── components/          # Feature modules, shared widgets, layout shell, UI primitives
│   ├── hooks/               # SWR data, auth, training, social, and admin hooks
│   ├── services/            # Codeforces API helpers & training mode/rating calculations
│   ├── lib/                 # Cookie-aware API client, SEO metadata, share image template, utilities
│   └── vendor/braces/       # Security-hardened local backport of braces 3.0.3
├── backend/
│   └── src/
│       ├── config/          # Zod environment validation
│       ├── common/          # Auth/rate-limit guards, Helmet/CORS setup, filters, CF API client
│       └── modules/
│           ├── auth/            # JWT cookies, sign-up with emailed code, handle verification, password reset, profile editing
│           ├── trainings/       # Training sessions, reviews, streaks & weakness endpoints
│           ├── training-levels/ # 110 seeded canonical rating levels
│           ├── upsolve/         # Queue CRUD, contest import, solved-status sync & re-solve schedule
│           ├── daily/           # One problem of the day per judge & the daily streak
│           ├── rooms/           # Training on one set with other people
│           ├── presence/        # WebSocket: who is online
│           ├── problems/        # Public catalogue, topics & problem statements
│           ├── runner/          # Runs code on samples in an outside sandbox
│           ├── atcoder/         # AtCoder problems & the caller's submissions
│           ├── contests/        # Upcoming Codeforces & AtCoder rounds
│           ├── reminders/       # Weekly digest scheduler & signed email links
│           ├── user-stats/      # Streaks, active days & 7-day consistency
│           ├── friends/         # Friend requests & friend stats
│           ├── public-profile/  # Opt-in public profiles for verified handles
│           ├── announcements/   # Admin-written announcements shown in a bar
│           ├── admin/           # User management, batch sync & what each admin page shows (`pages/`)
│           ├── feedback/        # Messages people send from the site
│           ├── audit-logs/      # Administrative & security event trail
│           └── health/          # /api/health, /ready, /live probes
├── Dockerfile
├── compose.yaml
├── deploy/deploy.sh
└── .github/workflows/ci.yml
```

</details>

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | Next.js 16 (App Router, Turbopack, standalone output), React 19, TypeScript 5, Tailwind CSS 3, Radix UI, SWR 2, Recharts 3, Lucide React, glyph-avatar |
| **Backend** | NestJS 11, TypeScript 5.9, Mongoose 9, `@nestjs/jwt`, Zod 4, `class-validator`, `nestjs-pino`, Helmet, `rate-limiter-flexible`, Nodemailer 10, Swagger |
| **Testing & Quality** | Jest 30, React Testing Library, Supertest, `mongodb-memory-server` (isolated replica set), ESLint 9, Prettier, `npm audit` |
| **Infrastructure** | Docker (`node:24-slim`), Docker Compose, nginx, Jenkins, GitHub Actions, Cloudflare Web Analytics |

---

## Quick Start

> [!TIP]
> Here to contribute? You need no database and no secrets: `npm run dev:memory` in `backend` starts the API on a throwaway in-memory MongoDB with a demo account. The steps are in [CONTRIBUTING.md](CONTRIBUTING.md).

### Prerequisites
- **Node.js 24+** (matches CI and Docker; Node `22.12+` minimum for frontend test dependencies) and **npm**
- **MongoDB** as a replica set (MongoDB Atlas clusters are). The API uses transactions, which a single plain `mongod` refuses.

### 1. Clone the repository

```bash
git clone https://github.com/Mohamediibra7im/upsolve-it.git
cd upsolve-it
```

### 2. Configure environment variables

Create `backend/.env` from [`backend/.env.example`](backend/.env.example).

> [!TIP]
> Next.js runs on port `3000` and `backend/.env.example` sets `PORT=5000`, so the two dev servers do not collide. Keep it that way, and use secrets of **at least 32 characters** for `JWT_SECRET` and `JWT_REFRESH_SECRET` (validated at startup by Zod).

```env
# backend/.env
PORT=5000
NODE_ENV=development
FRONTEND_ORIGIN=http://localhost:3000
MONGODB_URI_DEV=mongodb://localhost:27017/training-tracker-dev
JWT_SECRET=replace-with-a-random-string-at-least-32-chars
JWT_REFRESH_SECRET=replace-with-another-random-string-at-least-32-chars
```

Create `frontend/.env.local` (or `frontend/.env`) from [`frontend/.env.example`](frontend/.env.example):

```env
# frontend/.env.local
NEXT_PUBLIC_API_BASE_URL=http://localhost:5000
```

### 3. Install dependencies and start both services

In one terminal (backend):

```bash
cd backend && npm ci && npm run dev
```

In a second terminal (frontend):

```bash
cd frontend && npm ci && npm run dev
```

### 4. Open locally

| Service | URL |
| --- | --- |
| **Web App** | http://localhost:3000 |
| **REST API** | http://localhost:5000/api |
| **Swagger Docs** | http://localhost:5000/docs |

---

## Environment Variables

<details>
<summary><strong>Backend (<code>backend/.env</code>)</strong></summary>

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `MONGODB_URI_DEV` / `MONGODB_URI_PROD` | One DB URI required | - | Environment-specific MongoDB URIs (`MONGODB_URI` / `MONGO_URL` work as fallbacks) |
| `JWT_SECRET` | Yes | - | Signing key for access tokens (minimum 32 characters) |
| `JWT_REFRESH_SECRET` | Yes | - | Signing key for refresh tokens (minimum 32 characters) |
| `PORT` | No | `3000` | Port the NestJS server binds to (on `::`) |
| `NODE_ENV` | No | `development` | `development`, `production`, or `test` |
| `FRONTEND_ORIGIN` | No | `http://localhost:3001` | Primary trusted frontend origin for CORS and email links |
| `APP_URL` | No | - | Public app base URL used in reminder email links (falls back to `FRONTEND_ORIGIN`) |
| `CORS_ORIGINS` | No | - | Comma-separated list of additional exact `http(s)://` origins |
| `JWT_EXPIRATION` / `JWT_REFRESH_EXPIRATION` | No | `15m` / `7d` | Token lifetimes |
| `SMTP_EMAIL` / `SMTP_PASSWORD` | No | - | Gmail SMTP credentials enabling weekly upsolve reminder emails |
| `CODEFORCES_API_BASE` | No | `https://codeforces.com/api` | Codeforces API base URL |
| `CODEFORCES_API_KEY` / `CODEFORCES_API_SECRET` | No | - | Optional Codeforces API credentials |
| `ONLINECOMPILER_API_KEY` | Production only | - | Key for the sandbox that runs code in the solve workspace ([onlinecompiler.io](https://onlinecompiler.io)). Without it, development uses the service's small public allowance, and in production every run answers `503` |
| `LOG_LEVEL` | No | `info` | Pino log level (`fatal`, `error`, `warn`, `info`, `debug`, `trace`) |

</details>

<details>
<summary><strong>Frontend (<code>frontend/.env.local</code> / Docker build args)</strong></summary>

| Variable | Scope | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_API_BASE_URL` | Client (build-time / dev) | Direct API origin for local dev (e.g. `http://localhost:5000`). Leave empty `""` in production so the browser calls `/api/*` on its own origin. |
| `API_INTERNAL_URL` | Server (build-time) | Private backend origin for Next.js `/api/*` rewrites in production (e.g. `http://api:3000`). Leave unset locally. |

</details>

---

## API Overview

All API endpoints are served under `/api`, and interactive OpenAPI documentation is available at `/docs` in development.

| Prefix | Responsibilities |
| --- | --- |
| `/api/auth` | Registration, email confirmation, login, refresh token rotation, logout, connecting & verifying Codeforces and AtCoder handles, profile sync, password reset |
| `/api/trainings` | Historical training CRUD |
| `/api/training-sessions` | Active session creation, problem timers, live Codeforces sync, session completion, a re-check for late AtCoder results (`POST /api/training-sessions/recheck`) & reviews |
| `/api/levels` | 110 seeded canonical training levels |
| `/api/upsolve` | Upsolve list CRUD, dismissal tracking, Codeforces & AtCoder contest/status sync (`POST /api/upsolve/sync`) and the re-solve schedule |
| `/api/daily` | One problem of the day per judge and the streak kept by solving one each day |
| `/api/rooms` | Rooms: create, join, start, report progress, vote to end, leave |
| `/api/presence` | WebSocket: who is online, pushed to that account’s friends and to admins, and word to the members of a room that it changed |
| `/api/problems` | Public problem catalogue and topic list, and a problem's statement and samples |
| `/api/run` | Runs a user's code on sample inputs in an outside sandbox (`/api/run/try` is the public version) |
| `/api/atcoder` | AtCoder problems for training sets, the caller's own AtCoder submissions, and the problems they say they solved while the result is on its way (`/claims`, kept two days) |
| `/api/contests` | Upcoming Codeforces and AtCoder rounds (public) |
| `/api/reminders` | Weekly email subscription status, opt-in/out & signed link redemption (`POST /api/reminders/redeem`) |
| `/api/users/me/*` | Streaks & consistency (`/streaks`), weak-topic analysis (`/weaknesses`), profile editing (`PATCH /profile`) and deleting your own account (`POST /delete`) |
| `/api/public-profile` | Public profile by Codeforces handle, or `atcoder/<handle>` (opt-in, verified handles only) and your own visibility setting |
| `/api/announcements` | The announcements currently on show (`GET /current`) |
| `/api/friends` | Friend requests lifecycle, friend list & friend statistics |
| `/api/admin` | One endpoint per admin page (`/today`, `/users`, `/stuck`, `/security`, `/sessions`, `/rooms`, `/daily`, `/problems`, `/reminders`, `/feedback`, `/health`), user roles/lock/unlock, batch CF sync, announcements & audit logs |
| `/api/feedback` | Takes a message from anyone (`POST`, five an hour per address); a member's own answers (`GET /replies`, `POST /replies/:id/read`) |
| `/api/health` | Liveness (`/live`), readiness (`/ready`) & combined health checks (exempt from rate limits) |

---

## Scripts & Testing

### Frontend (`cd frontend`)

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Next.js dev server on port `3000` |
| `npm run build` | Build production standalone bundle |
| `npm run lint` | Run ESLint (`--max-warnings=0`) |
| `npm test` | Run local dependency security tests (`vendor/braces`) + Jest / RTL suite |
| `npm run test:coverage` | Run Jest with coverage report |
| `npx tsc --noEmit --incremental false` | Strict TypeScript check |

### Backend (`cd backend`)

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start NestJS in watch mode |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm run prod` | Run compiled production server (`node dist/main`) |
| `npm run lint` | Run ESLint (`--max-warnings=0`) |
| `npm run typecheck` | Type-check all entrypoints via `tsconfig.check.json` |
| `npm test -- --runInBand` | Run unit tests |
| `npm run test:e2e -- --runInBand` | Run isolated E2E tests against a disposable `mongodb-memory-server` replica set |

> [!NOTE]
> Backend E2E tests spin up an isolated in-memory MongoDB replica set and never connect to your development or production database.

---

## Deployment & CI/CD

### One Image, Two Containers

The site runs on our own server with Docker Compose. [`Dockerfile`](Dockerfile) builds one image and [`compose.yaml`](compose.yaml) runs it twice:

| Container | Command | Exposure |
| --- | --- | --- |
| `web` | `node frontend/server.js` | `127.0.0.1:3010`, behind the server's nginx (HTTPS) |
| `api` | `node backend/dist/main` | Private: only `web` can reach it |

Each container may use 1 GB of memory and keeps 30 MB of logs, because the server runs other sites too.

Run exactly one `api`: login limits and the weekly reminder timer live in its memory. Its settings are in `.env.api` on the server, which is never committed. nginx must send `X-Forwarded-For $remote_addr`, or every visitor shares one login limit. It must also let the live socket through, or online status stays off and rooms only update every 4 seconds:

```nginx
location = /api/presence {
    proxy_pass http://127.0.0.1:3010;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $remote_addr;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_read_timeout 1h;
}
```

To check it, open a WebSocket to `/api/presence` without a session: the answer is 401, and 404 means nginx dropped the `Upgrade` header.

nginx also holds back anyone who reads the problem list like a machine. Every mix of filters there is another page, and `robots.txt` only stops crawlers that ask. The first line goes above `server {`:

```nginx
limit_req_zone $binary_remote_addr zone=upsolve_problems:10m rate=5r/s;

location /problems {
    limit_req zone=upsolve_problems burst=60 nodelay;
    limit_req_status 429;
    proxy_pass http://127.0.0.1:3010;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $remote_addr;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```

Optional: `web` passes every `/api` call on to `api`, and nginx can do that itself. Publish the API to the server alone, in a `compose.override.yaml` beside `compose.yaml` (Git ignores it, and a deploy keeps it). Check first that nothing uses the port: `ss -ltn | grep 3011` prints nothing.

```yaml
services:
  api:
    ports: ["127.0.0.1:3011:3000"]
```

Then send `/api/presence` above to port 3011 as well, and add:

```nginx
location /api/ {
    proxy_pass http://127.0.0.1:3011;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $remote_addr;
    proxy_set_header X-Forwarded-Proto $scheme;
    gzip on;
    gzip_proxied any;
    gzip_types application/json;
}

# The one address under /api that the web app answers.
location = /api/profile-image {
    proxy_pass http://127.0.0.1:3010;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $remote_addr;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```

[`deploy/deploy.sh`](deploy/deploy.sh) pulls `main`, builds the image on the server, restarts, and goes back to the previous image if the new one is not healthy. A failed build leaves the running site as it was. The image holds no secrets: `.env` files never enter it. The server runs its own copy of the script, so after changing it install it again:

```bash
sudo install -m 755 deploy/deploy.sh /usr/local/sbin/deploy-upsolve
```

### Jenkins Deploys `main`

Jenkins runs on the same server. Its job `upsolve-it` looks for a new commit on `main` every two minutes and then:

1. **Checks the frontend**: `npm ci`, `npm audit`, `npm run lint`, `npm test -- --runInBand`, and `tsc --noEmit`.
2. **Checks the backend**: `npm ci`, `npm run lint`, `npm test -- --runInBand`, `npm run test:e2e -- --runInBand`, `npm run typecheck`, and `npm audit`.
3. **Deploys**, only when every check passed: runs `deploy/deploy.sh` over SSH, with a key that can run nothing else. Both production builds happen here.

The job is `/var/lib/jenkins/pipelines/upsolve-it.groovy` on the server. Jenkins reads it when it starts. It runs one build at a time for every project on the server, so a deploy can wait in the queue.

### GitHub Actions Checks Pull Requests

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs the same checks and both builds on every pull request and once a week. It deploys nothing.

`npm audit --audit-level=moderate` runs in Jenkins and in the weekly run, not on pull requests, so a new advisory never fails a contributor's change.

---

## Contributing

Bug reports, ideas and pull requests are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) has the one-command local setup, the commit format and the checks to run. Issues marked [`good first issue`](https://github.com/Mohamediibra7im/upsolve-it/labels/good%20first%20issue) are a good place to start. Report security problems privately: see [SECURITY.md](SECURITY.md).

---

## Contributors

Thank you to the people who gave their time to make Upsolve It better:

[Arpit Agarwal](https://github.com/Aarpit688), [Brian Dicky](https://github.com/briandicky09), [Hosam Zakaria](https://github.com/hosam-zakaria) and [Pesres Kabo](https://github.com/2389400626lh-ops).

Everyone with a merged pull request appears on the [About page](https://upsolve-it.hnuicpc.tech/about#contributors) with what they made. The page reads it from GitHub once a day.

---

## Community & Credits

Built under the **[HNU - FCSIT ICPC Community](https://hnuicpc.tech)** by **[Mohamed Ibrahim](https://mohamediibrahim.dev/)**.

- **Live App**: [upsolve-it.hnuicpc.tech](https://upsolve-it.hnuicpc.tech)
- **Issues & Feedback**: [GitHub Issues](https://github.com/Mohamediibra7im/upsolve-it/issues)
- **License**: [MIT](LICENSE)
