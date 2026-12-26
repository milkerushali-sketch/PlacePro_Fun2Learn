# Fun2Learn Deployment

## Document status

- **Prepared:** Vercel (`Frontend/vercel.json`) and Render (`render.yaml`) configuration files aligned with actual workspace scripts, routes, and environment variables.
- **Not yet deployed:** No live Vercel, Render, or production deployment verification has occurred.

## 1. Architecture

- **Frontend:** Vercel (`Frontend/`, Vite + React 19 SPA)
- **Backend:** Render (Node.js 24, Express 5, pure ESM)
- **Database:** PostgreSQL (Drizzle ORM migrations in `Backend/migrations/`)
- **AI Provider:** Google Gemini (`@google/genai`, backend-only)

## 2. pnpm & Runtime Requirements

- Node.js: `>=24 <25` (declared in root `package.json`)
- Package manager: `pnpm@11.12.0` (`packageManager` in root `package.json`)
- Workspace packages: `Frontend` and `Backend` (`pnpm-workspace.yaml`)
- Lockfile install command:

```text
pnpm install --frozen-lockfile
```

Standard workspace verification commands:

```text
pnpm run test
pnpm run build
pnpm run db:check
```

## 3. Vercel Frontend (`Frontend/vercel.json`)

Recommended Vercel project settings:

- **Framework Preset:** Vite
- **Root Directory:** `Frontend`
- **Install Command:** `pnpm install --frozen-lockfile` *(Vercel runs workspace install from repo root when detected)*
- **Build Command:** `pnpm run build`
- **Output Directory:** `dist`
- **SPA Fallback:** Configured in `Frontend/vercel.json` (`/(.*) -> /index.html`) so direct navigation/refresh on `/roadmap`, `/practice`, `/assessments`, `/coding`, `/ai`, `/interviews`, `/performance`, and `/signin` serves the React app.

### Frontend Environment Variables (public only — names verified from `Frontend/src`)

- `VITE_API_BASE_URL` — Public HTTPS URL of the deployed Render backend (no trailing slash). Defaults to `http://localhost:5000` locally.
- `VITE_PLACEPRO_URL` — Optional valid `http(s)` URL for the "Back to PlacePro" link in the sidebar.
- `VITE_AUTH_REQUIRED` — Local development only (`false` or `true`). Production Vite builds always enforce authentication via `import.meta.env.PROD`.

Never put `GEMINI_API_KEY`, `DATABASE_URL`, or any backend secret in Vite environment variables.

## 4. Render Backend (`render.yaml`)

Recommended Render Web Service settings (from repository root so pnpm workspace resolution works cleanly):

- **Runtime:** Node (`>=24 <25`)
- **Root Directory:** *(leave empty / repository root)*
- **Build Command:** `pnpm install --frozen-lockfile`
- **Start Command:** `pnpm --filter backend run start`
- **Health Check Path:** `/api/health`
- **Auto-Deploy:** Disabled (`autoDeploy: false`) until staging/production verification is approved.

The server binds to Render's `PORT` environment variable automatically via `Backend/src/server.js`.

### Backend Environment Variables (names verified from `Backend/src/config/env.js`)

**Required for production:**
- `NODE_ENV` (`production`)
- `AUTH_REQUIRED` (`true` — production refuses `false` on startup)
- `TRUST_PROXY` (`true` — required behind Render's proxy for accurate rate limiting)
- `DATABASE_URL` (PostgreSQL connection string; store only in Render secrets)
- `FRONTEND_URL` (single valid HTTPS origin of the Vercel frontend, e.g. `https://<app>.vercel.app`; no trailing slash)

**Authentication:**
- `AUTH_PROVIDER` (`demo` or `placepro`)
- `SESSION_COOKIE_NAME` (optional, default `fun2learn_session`)
- `CSRF_COOKIE_NAME` (optional, default `fun2learn_csrf`)
- `SESSION_TTL_HOURS` (optional, default `12`)
- When `AUTH_PROVIDER=demo`: `DEMO_STUDENT_EMAIL`, `DEMO_STUDENT_PASSWORD`, `DEMO_STUDENT_EXTERNAL_ID`, `DEMO_STUDENT_NAME`
- When `AUTH_PROVIDER=placepro`: `PLACEPRO_AUTH_URL`, `PLACEPRO_AUTH_LOGIN_PATH`, `PLACEPRO_AUTH_ME_PATH`, `PLACEPRO_AUTH_LOGOUT_PATH`

**Centralized Google Gemini AI (backend-only):**
- `GEMINI_API_KEY`
- `GEMINI_MODEL` (use an active supported Gemini model ID)
- `GEMINI_TIMEOUT_MS` (optional, default `25000`)
- `GEMINI_MAX_RETRIES` (optional, default `2`)
- `AI_RATE_LIMIT_PER_MIN` (optional, default `20`)

## 5. Health Check

- **Implemented route:** `GET /api/health`
  - Returns HTTP `200` with `{ success: true, data: { service, status: "ok", database: "connected" | "not_configured", timestamp } }`
  - Returns HTTP `503` with `status: "degraded"` and `database: "unreachable"` when `DATABASE_URL` is configured but unreachable.
  - Never exposes credentials, URLs, or internal paths.
- Note: `/health` and `/health/ready` are **not** mounted; configure Render to poll `/api/health`.

## 6. Database Migration Strategy

1. Verify migrations against a development/staging PostgreSQL database first.
2. Apply migrations explicitly (never automatically inside server startup):
   ```text
   pnpm run db:migrate
   ```
3. Verify connectivity:
   ```text
   pnpm run db:check
   ```
4. Seed roadmap nodes only when initializing a fresh environment:
   ```text
   pnpm --filter backend run db:seed-roadmap
   ```

## 7. Known Pre-Deployment Blockers (Require Stage 3 Approval)

1. **Cross-origin cookies:** `Backend/src/routes/authRoutes.js` currently hardcodes `SameSite=Lax`. Separate Vercel (`*.vercel.app`) and Render (`*.onrender.com`) origins require `SameSite=None; Secure` (or a shared custom domain / reverse proxy) for session cookies to work in production browsers.
2. **CSRF cookie TTL mismatch:** `GET /api/auth/csrf` sets a 15-minute cookie while sessions last 12 hours.
3. **`FRONTEND_URL` validation:** `Backend/src/config/env.js` validates `FRONTEND_URL` with `.url()`, so only a single origin URL works (comma-separated origins fail startup validation).
4. **Gemini model verification:** Confirm `GEMINI_MODEL` is set to a currently active Gemini model ID (not a retired `1.5` model) and verify one live API call after deployment.

## 8. Rollback

- **Vercel:** Promote the previous successful deployment in the Vercel dashboard.
- **Render:** Roll back to the previous known-good deploy revision in the Render dashboard.
- **Database:** Restore from backup or run a verified safe down migration only after explicit data review.
