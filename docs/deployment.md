# Deployment

DevPulse is a stateless Next.js application. Vercel is the public demo target. Docker is an independent way to run the same production build. Do not deploy the Dockerfile through Vercel.

Nothing below creates a GitHub repository, a Vercel project, or a live deployment. Run the commands only after that approval.

## 1. Prepare local secrets

```bash
cp .env.example .env.local
openssl rand -base64 32
```

Put the random value in `SESSION_SECRET`. Set `MOCK_USER_PASSWORD` to a password of at least 12 characters. Keep `AI_PROVIDER=mock` until a Gemini key is available. Do not commit `.env.local`.

For a local HTTP container, keep:

```dotenv
APP_URL=http://localhost:3000
```

For the public HTTPS site, `APP_URL` must be the `https://` origin. Vercel also sets `VERCEL=1`, and the app forces the `Secure` cookie flag in that environment. Local HTTP Docker does not, so the session cookie is stored.

## 2. Publish the repository to GitHub

From the project root, after the release commit exists:

```bash
git status
git remote add origin git@github.com:OWNER/devpulse.git
git push -u origin HEAD
```

Or create the empty GitHub repository and push with the GitHub CLI:

```bash
gh repo create OWNER/devpulse --private --source=. --remote=origin
git push -u origin HEAD
```

Use `--public` instead of `--private` only if the assessment requires a public repository. Confirm `.env.local` is untracked before the push. The committed `.env.example` contains empty secret values.

## 3. Configure Vercel

1. In Vercel, choose **Add New Project** and import the GitHub repository.
2. Framework preset: **Next.js**.
3. Build command: `npm run build`.
4. Install command: `npm ci`.
5. Output directory: leave the framework default. Do not set it to `.next/standalone` and do not select the Dockerfile.
6. Node.js version: **22.x**.
7. Add the environment variables below to **Production**, **Preview**, and **Development** as appropriate. Mark every secret as Sensitive.

| Name                     | Environments                     | Notes                                                                                             |
| ------------------------ | -------------------------------- | ------------------------------------------------------------------------------------------------- |
| `APP_URL`                | Production, Preview              | Public origin, for example `https://devpulse.vercel.app`. Use `https://` in production.           |
| `NEXT_PUBLIC_APP_NAME`   | Production, Preview, Development | `DevPulse`. This is public and is inlined at build time.                                          |
| `AUTH_MODE`              | All                              | `mock`                                                                                            |
| `SESSION_SECRET`         | All                              | Sensitive. At least 32 characters. Different values per environment are safer.                    |
| `MOCK_USER_EMAIL`        | All                              | Sensitive enough to treat as server-only. Example: `demo@example.com`.                            |
| `MOCK_USER_PASSWORD`     | All                              | Sensitive. At least 12 characters. Share it with assessors outside Git.                           |
| `AI_PROVIDER`            | All                              | `mock` or `gemini`.                                                                               |
| `GEMINI_API_KEY`         | All, when using Gemini           | Sensitive. Leave empty in mock mode.                                                              |
| `GEMINI_MODEL`           | All, when using Gemini           | Required only when `AI_PROVIDER=gemini`. Example: `gemini-2.5-flash`.                             |
| `GITHUB_TOKEN`           | All                              | Sensitive, optional. Fine-grained token with public repository read access. Improves rate limits. |
| `GITHUB_MODE`            | All                              | `live` for the real demo. `offline` only for a labelled fixture demo.                             |
| `GITHUB_API_BASE_URL`    | All                              | `https://api.github.com`                                                                          |
| `LOG_LEVEL`              | All                              | `info`                                                                                            |
| `MOOD_MOCK_LATENCY_MS`   | All                              | `600`, or `0` in automated tests.                                                                 |
| `NEXT_PUBLIC_SENTRY_DSN` | Optional                         | Leave empty. Sentry is not initialized.                                                           |

`GITHUB_TOKEN`, `GEMINI_API_KEY`, `SESSION_SECRET`, and `MOCK_USER_PASSWORD` must not use a `NEXT_PUBLIC_` prefix.

Changing `NEXT_PUBLIC_APP_NAME` or any other `NEXT_PUBLIC_` variable requires a new deployment because Next.js inlines it during the build.

## 4. Deploy

Deploy by pushing the release commit to the branch connected to Vercel, or choose **Deploy** in the Vercel project.

Production URL shape:

```text
https://<project>.vercel.app
```

The pull request review route uses the default Node.js runtime. Next.js 16 rejects an explicit `runtime` export while `cacheComponents` is enabled. `maxDuration` is 60 seconds for Vercel Fluid Compute or a plan that allows that duration. `REVIEW_TIMEOUT_MS` defaults to 45000 and cannot exceed 50000. The browser waits about 58 seconds, so a controlled server timeout is returned before the function limit. A Hobby plan that rejects `maxDuration` above 10 seconds cannot host live Gemini reviews; use `AI_PROVIDER=mock` there. Only public GitHub repositories are reviewed, even when `GITHUB_TOKEN` is set. The token needs public repository read access only.

The session cookie is `HttpOnly`, `SameSite=Lax`, and `Secure` when `VERCEL=1` or `APP_URL` is `https`. `SameSite=Lax` sends the cookie on same-site requests from this app. Mutation bodies must be `application/json`. When the browser sends `Origin`, it must match the allowed origin. Requests without `Origin`, such as curl, are still accepted.

On Vercel production, set `APP_URL` to the canonical `https` origin, for example `https://<project>.vercel.app`. An `http` production URL is rejected. Preview deployments keep that same `APP_URL`. Vercel sets `VERCEL_ENV=preview` and `VERCEL_URL` for each preview, and the app allows `https://$VERCEL_URL` as the mutation origin. Do not point a preview's `APP_URL` at a different site, and do not reuse a preview URL as the production origin.

There is no database, blob store, cron job, or background worker to provision.

## 5. Test the live URL

Replace the origin and the demo password before running these checks.

```bash
curl -fsS https://<project>.vercel.app/api/health
```

Expected body:

```json
{ "status": "ok", "service": "devpulse" }
```

Then, in a browser:

1. Open `/dashboard` and confirm the app redirects to `/login`.
2. Sign in with `MOCK_USER_EMAIL` and `MOCK_USER_PASSWORD`.
3. Confirm the dashboard says the statistics are a demonstration snapshot and are not historical analytics.
4. On `/mood`, submit a sentence and confirm exactly three suggestion cards. Use **Preview error state**, then **Retry** with a normal sentence.
5. On `/focus`, build a plan and confirm the blocks change when the estimates or available time change. Mark a block done, reload, and build the plan again. The checkbox is unchecked. Added tasks have Remove; the three starter tasks do not.
6. On `/pr-review`, submit a public pull request URL such as a small public GitHub PR. Confirm the page says the review is not saved.
7. With `GITHUB_MODE=live` and `AI_PROVIDER=gemini`, confirm the badges say **Live GitHub data** and **Gemini review**.
8. With `AI_PROVIDER=mock`, confirm the badge says **Mock AI demonstration** and that a GitHub failure is shown as an error.
9. In the browser developer tools, confirm `devpulse_session` is HttpOnly and, on the HTTPS site, Secure.
10. Sign out and confirm `/dashboard` returns to `/login`.

Manual live GitHub and Gemini checks are separate from CI. CI uses mocked external calls and does not receive real tokens.

## 6. Roll back a failed release

A bad deployment and a bad environment variable are rolled back differently.

### Application deployment

1. Open the Vercel project and go to **Deployments**.
2. Find the last deployment that was known to be healthy. Do not promote a deployment whose build failed.
3. Open that deployment and choose **Promote to Production** (Instant Rollback when Vercel offers it).
4. Or, with the Vercel CLI authenticated against this project:

```bash
vercel ls
vercel rollback
```

`vercel rollback` promotes the previous production deployment. To promote a specific one:

```bash
vercel promote <deployment-url>
```

5. Repeat the health and sign-in checks from section 5.
6. If the bad commit is on the Git branch, revert it in Git and push the revert so the next automatic deployment does not recreate the failure:

```bash
git revert <bad-commit-sha>
git push origin HEAD
```

### Environment variables

Promoting an older deployment does not restore environment variables that were edited afterwards. If the failure came from configuration:

1. In **Project Settings → Environment Variables**, restore the previous values.
2. Redeploy the known-good deployment so the corrected variables are applied.
3. Remember that `NEXT_PUBLIC_*` changes are applied only after a new build.

## Docker, independent of Vercel

Create `.env.local` as in section 1, then:

```bash
docker compose up --build -d
curl -fsS http://127.0.0.1:3000/api/health
```

Or build and run the image directly:

```bash
docker build -t devpulse:local .

docker run --rm \
  --env-file .env.local \
  -p 3000:3000 \
  devpulse:local
```

The image does not contain `.env` files. Secrets are injected when the container starts. The runtime user is `nextjs`, the process listens on port 3000, and the image health check calls `/api/health`.

`docker compose` runs with an init process so `SIGTERM` is forwarded. The standalone Next.js server handles termination when that signal is supported by the server build. Stop the compose stack with:

```bash
docker compose down
```

## Rate limits and quotas

The public demo uses one shared account. Authentication does not protect the Gemini quota.

- Sign-in: 8 attempts per 15 minutes per client address.
- Mood: 30 requests per 10 minutes per signed-in user and address.
- Pull request review: 5 requests per 10 minutes per signed-in user.

Those limits are in-memory and best-effort. They reset when the process restarts and they are not shared across Vercel instances. Keep `AI_PROVIDER=mock` when live AI usage must be restricted. A managed distributed limiter can be added later without adding a database; it is not required to run the demo.

## Monitoring

`@sentry/nextjs` is installed and intentionally not initialized. `NEXT_PUBLIC_SENTRY_DSN` is reserved and should stay empty until that optional integration is implemented. Logs are JSON on stdout through Pino and do not include passwords, tokens, or API keys.
