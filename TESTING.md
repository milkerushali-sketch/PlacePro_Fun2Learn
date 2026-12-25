# Fun2Learn Testing Strategy

## Document status

- **Implemented:** Health, not-found, CORS, malformed JSON and authentication foundation tests.
- **Database integration:** Blocked until a local PostgreSQL instance and credentials are available.
- **PlacePro integration:** Blocked until the official authentication API, OAuth/SSO configuration and demo account access method are available.

## 1. Test levels

### Unit tests

Cover pure services and validation:

- Password policy and authentication helpers.
- Assessment scoring.
- Deadline calculation.
- Topic result aggregation.
- Roadmap unlock rules.
- Achievement criteria.
- AI provider adapter mapping.

### Integration tests

Cover API behavior and database transactions:

- Registration and login.
- Role authorization.
- Student record isolation.
- Roadmap progress.
- Lesson progress.
- Practice attempts.
- Assessment start, save and submit.
- Coding submission lifecycle.
- Conversation ownership.
- Admin authorization.

### Database tests

Use an isolated PostgreSQL test database:

- Constraints and foreign keys.
- Unique and composite keys.
- Transaction rollback.
- Migration up and down behavior.
- Important query indexes.

### End-to-end tests

Cover actual browser workflows:

- Student login.
- Dashboard loading.
- Roadmap expansion.
- Lesson progress.
- Practice answer submission.
- Assessment timer and submission.
- Coding problem viewing.
- AI conversation.
- Admin content operations.

## 2. Test commands

The following commands are proposed pnpm workspace commands:

```text
pnpm install --frozen-lockfile
pnpm run lint
pnpm run test
pnpm --filter frontend run build
pnpm --filter backend run build
pnpm --filter backend run test:integration
pnpm --filter frontend run test:e2e
```

Exact scripts must be added during implementation approval.

## 3. Security tests

Every protected endpoint must test:

- Missing authentication.
- Invalid session or token.
- Wrong role.
- Missing permission.
- Cross-student access.
- Invalid or missing IDs.
- Pagination limits.
- Request size limits.
- Rate limiting.

Coding execution tests must verify:

- Main Express process does not execute code.
- Provider credentials are server-only.
- Time and memory limits are enforced.
- Network access is disabled.
- Hidden test details are not returned.
- Source and result size limits are enforced.

## 4. AI tests

- Provider unavailable.
- Invalid provider response.
- Timeouts.
- Usage limit exceeded.
- Conversation ownership.
- Prompt and context size limits.
- No provider credential in frontend.
- No fabricated fallback response when real AI is unavailable.

Fallback behavior must be an explicit error or disabled state, never fake AI content.

## 5. Build verification

Before Stage 12:

- Frontend production build succeeds.
- Backend production build or process start succeeds.
- Database migrations apply to clean test PostgreSQL.
- Environment variables are validated at startup.
- Health endpoints respond.
- API smoke tests pass.
- Browser smoke tests pass.

## 6. Reporting

At the end of each stage, report:

- Command executed.
- Actual exit status.
- Passed and failed counts.
- Build result.
- Known warnings.
- Known issues.
- Manual browser steps.
- Files changed.
- Git status.
