# Architecture

DevPulse deliberately uses a database-free modular monolith because its core operations are request-response workflows that do not require durable persistence. Authentication uses signed sessions, the mood module uses mock responses, the focus planner uses deterministic business logic, and the PR review module integrates directly with GitHub and Gemini.

The Data Access Layer abstracts data sources and access control without introducing unnecessary database infrastructure.

This reduces operational complexity, deployment time and hosting requirements while preserving clear architectural boundaries.

Future database integration can be introduced if persistent user profiles, review history, analytics or collaboration features become actual business requirements. Those features are not implemented.

## Boundaries

- Route handlers validate HTTP input, call the DAL for authorization, invoke a feature service, and map the result.
- The DAL verifies the signed session and enforces a fixed role permission map.
- Repositories read the mock user or the GitHub REST API. The focus planner has no repository because it is a calculation.
- Providers are replaceable. `AI_PROVIDER=mock` is deterministic and does not call Gemini. `AI_PROVIDER=gemini` calls Gemini and returns an error when that call fails. Mock output is never substituted for a failed Gemini call.
- `GITHUB_MODE=live` reads public GitHub pull requests. `GITHUB_MODE=offline` is an explicitly labelled fixture path for tests and offline demonstrations. A live GitHub failure stays an error.

## What is not stored

- Sessions live in an HttpOnly cookie, not on the server.
- Mood messages, focus plans, and generated reviews are not written to disk or a database.
- Focus completion checkboxes live in page memory. Reloading the page clears them. The three starter tasks cannot be removed; tasks added in the form can.
- Generated reviews stay in the TanStack Query mutation state for the current browser session.
- The in-memory rate limiter is process-local. On Vercel it does not provide a global limit across serverless instances.

## Deployment shapes

Vercel builds the Next.js application from Git. Docker builds the same application with `output: 'standalone'` and runs `node server.js`. The Dockerfile is not the Vercel deployment path.
