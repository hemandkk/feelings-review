# DevPulse

DevPulse is a database-free Next.js demo for developer check-ins, focus planning, and pull request review.

Mood suggestions come from a mock service. Focus plans are calculated from the tasks you submit. Pull request review reads a public GitHub pull request, builds a bounded code context, and asks either a deterministic mock provider or Gemini for a structured review. Sessions are signed cookies. Nothing in the product path writes a database or a server-side review history.

## Architecture

DevPulse deliberately uses a database-free modular monolith because its core operations are request-response workflows that do not require durable persistence. Authentication uses signed sessions, the mood module uses mock responses, the focus planner uses deterministic business logic, and the PR review module integrates directly with GitHub and Gemini.

The Data Access Layer abstracts data sources and access control without introducing unnecessary database infrastructure.

This reduces operational complexity, deployment time and hosting requirements while preserving clear architectural boundaries.

Future database integration can be introduced if persistent user profiles, review history, analytics or collaboration features become actual business requirements. Those features are not part of this application.

See [docs/architecture.md](docs/architecture.md).

## Local development

Requirements: Node.js 22 and npm.

```bash
cp .env.example .env.local
```

Fill `SESSION_SECRET` with at least 32 characters and `MOCK_USER_PASSWORD` with at least 12 characters. `openssl rand -base64 32` is a suitable secret. Leave `AI_PROVIDER=mock` to run without Gemini.

```bash
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and sign in with `MOCK_USER_EMAIL` and `MOCK_USER_PASSWORD`.

## Quality gates

```bash
npm run check
npm run build
node scripts/scan-client-bundle.mjs
npm run test:e2e
```

`npm run check` runs Prettier, ESLint, TypeScript, and Vitest. End-to-end tests use Playwright. CI does not need a database, a GitHub token, or a Gemini key.

## Docker

```bash
docker compose up --build -d
```

```bash
docker build -t devpulse:local .

docker run --rm \
  --env-file .env.local \
  -p 3000:3000 \
  devpulse:local
```

The production image uses the Next.js standalone output, runs as a non-root user, and exposes `GET /api/health`.

## Vercel

Vercel should build the Next.js app from GitHub. Do not point Vercel at the Dockerfile. Publishing, project creation, and production deploy steps are in [docs/deployment.md](docs/deployment.md), including environment variables, the live smoke test, and rollback.

## Environment

| Variable                 | Purpose                                                                    |
| ------------------------ | -------------------------------------------------------------------------- |
| `APP_URL`                | Public origin. `http://localhost:3000` locally. `https://…` in production. |
| `NEXT_PUBLIC_APP_NAME`   | Public application name.                                                   |
| `AUTH_MODE`              | `mock` only.                                                               |
| `SESSION_SECRET`         | HMAC secret for the session JWT. Server-only.                              |
| `MOCK_USER_EMAIL`        | Demo account email. Server-only.                                           |
| `MOCK_USER_PASSWORD`     | Demo account password. Server-only.                                        |
| `AI_PROVIDER`            | `mock` or `gemini`.                                                        |
| `GEMINI_API_KEY`         | Required only for Gemini mode. Server-only.                                |
| `GEMINI_MODEL`           | Required only for Gemini mode. Server-only.                                |
| `GITHUB_TOKEN`           | Optional GitHub token. Server-only.                                        |
| `GITHUB_MODE`            | `live` or labelled `offline` fixtures.                                     |
| `GITHUB_API_BASE_URL`    | GitHub REST origin. Must be `https`.                                       |
| `REVIEW_TIMEOUT_MS`      | Review budget, 5000–50000. Default 45000.                                  |
| `LOG_LEVEL`              | Pino level.                                                                |
| `MOOD_MOCK_LATENCY_MS`   | Artificial mood latency, 0–5000.                                           |
| `NEXT_PUBLIC_SENTRY_DSN` | Reserved. Sentry is not initialized.                                       |

There is no `DATABASE_URL`.

## Limitations

- The architecture is database-free. There is no review history on the server. A review stays in the browser until the page is reloaded.
- Authentication is one shared demo account. It is not a user directory.
- Rate limits are in-memory and apply only to the current server process. They are not shared across Vercel instances and reset on restart.
- `AI_PROVIDER=mock` returns a labelled demonstration review and does not call Gemini. `AI_PROVIDER=gemini` calls Gemini and does not fall back to the mock review when Gemini fails. `GITHUB_MODE=offline` is a labelled fixture. `GITHUB_MODE=live` reads public GitHub data.
- Approve, Comment, and Request changes are AI recommendations. They are not GitHub review actions, and a person must verify the findings before acting on them.
- The review function limit is 60 seconds. The browser waits about 58 seconds. `REVIEW_TIMEOUT_MS` defaults to 45 seconds and cannot be set above 50 seconds. A Vercel Hobby project that rejects a 60 second function should use mock mode.
- Only public GitHub repositories are reviewed. Sentry is installed and not configured.
- Docker and Vercel are separate deployment targets. Vercel builds the Next.js app. Docker runs the standalone image. CI does not deploy either one.
- Dashboard figures are labelled demonstration data. They are not analytics.
