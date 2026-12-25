# Fun2Learn Deployment

## Document status

- **Proposed:** Deployment architecture.
- **Not configured:** Vercel, Render and managed PostgreSQL.
- **No deployment has occurred.**

## 1. Intended pipeline

```text
Development
  -> GitHub
  -> Pull request or push
  -> GitHub Actions
  -> pnpm frozen lockfile install
  -> Lint
  -> Unit and integration tests
  -> Frontend build
  -> Backend build
  -> Migration validation
  -> Manual deployment approval
  -> Vercel frontend deployment
  -> Render backend deployment
  -> PostgreSQL migration
  -> Health check
  -> Browser/API smoke test
  -> Database connectivity verification
```

## 2. pnpm requirements

Production builds use:

```text
pnpm install --frozen-lockfile
pnpm run lint
pnpm run test
pnpm run build
```

Workspace-specific commands use `pnpm --filter`.

No deployment until a real synchronized `pnpm-lock.yaml` exists.

## 3. GitHub Actions

Future CI should:

- Run on pull requests and pushes to the main branch.
- Install pnpm using Corepack or a pinned pnpm action.
- Install dependencies with the frozen lockfile.
- Run linting and tests.
- Build frontend and backend.
- Validate migrations without applying production changes.
- Upload build summaries and test reports.
- Never contain secrets in workflow source.

Deployment jobs are approval-controlled and do not run from arbitrary pull requests.

## 4. Vercel frontend

Future settings:

- Root directory: `Frontend`
- Install command: `pnpm install --frozen-lockfile`
- Build command: approved workspace build script
- Output: Vite `dist`
- SPA fallback: route all application paths to `index.html`
- Environment: public API base URL only

No private key or database secret is placed in Vite environment variables.

## 5. Render backend

Future settings:

- Root directory: `Backend`
- Install command: `pnpm install --frozen-lockfile`
- Build command: approved backend build script
- Start command: approved Node.js start script
- Health check path: `/health`
- Required network: outbound access to managed PostgreSQL and approved providers

The backend should listen on Render's `PORT` environment variable.

## 6. Managed PostgreSQL

Future requirements:

- TLS connection configuration.
- Least-privilege application role.
- Automated backups.
- Separate development and production databases.
- Migration role separate from runtime role when practical.
- Connection pooling.
- Verified migrations and rollback scripts.

Connection credentials must only be stored in Render environment settings.

## 7. Environment variables

Common categories:

- `NODE_ENV`
- `PORT`
- `DATABASE_URL`
- `SESSION_SECRET`
- `FRONTEND_URL`
- `AI_PROVIDER`
- `AI_API_KEY`
- `AI_MODEL`
- `CODING_EXECUTION_URL`
- `CODING_EXECUTION_API_KEY`

Only public, non-secret values are placed in frontend environment files.

The repository should eventually contain `.env.example` files with placeholders only. Real `.env` files remain ignored.

## 8. Health checks

At minimum:

- `/health`: process and application status
- `/health/ready`: database connectivity and required configuration

Health endpoints must not expose credentials or internal paths.

## 9. Migration strategy

Approved migrations:

1. Validate migration against a disposable copy or development database.
2. Run migration through a controlled deployment role.
3. Verify schema and application compatibility.
4. Start or deploy the backend.
5. Run smoke checks.

Rollback is file and data dependent. Destructive rollback is not assumed and requires data review.

## 10. Rollback

Frontend rollback:

- Promote the previous Vercel deployment.

Backend rollback:

- Deploy the previous known-good Render revision.
- Stop traffic if schema compatibility is not preserved.

Database rollback:

- Use a migration down script only when verified safe.
- Restore from backup for data-loss scenarios, with explicit approval.

## 11. Secrets

GitHub Actions secrets, Render secrets and provider credentials must not be placed in source code or logs.

No credential is reported in documentation or screenshots.

