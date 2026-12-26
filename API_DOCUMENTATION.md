# Fun2Learn API Contract

## Document status

- **Implemented:** Authentication endpoints and the roadmap endpoints listed as implemented below.
- **Proposed:** The learning, practice, assessment, coding, AI and analytics endpoint inventory.
- **Response convention:** Use JSON and one centralized error format.

## 1. Conventions

All protected endpoints require an authenticated user.

Success response example:

```json
{
  "success": true,
  "data": {},
  "meta": {}
}
```

Error response example:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "A request value is invalid.",
    "details": []
  }
}
```

Pagination query: `page`, `pageSize`, `sortBy`, `sortDirection`, optional filters.

## 2. Authentication

Temporary local development access is controlled by `AUTH_REQUIRED=false` in the backend and `VITE_AUTH_REQUIRED=false` in the frontend. Roadmap content is non-sensitive and publicly readable. Student progress always requires a real authenticated session, and admin operations use `requireRole("ADMIN")` regardless of the login-free setting.

The provider-independent demo authentication contract is:

- `AUTH_PROVIDER=demo` selects the demo provider.
- `AUTH_PROVIDER=placepro` reserves the future verified PlacePro adapter.
- Demo credentials are read only from backend environment variables.
- Frontend authentication APIs do not expose provider-specific behavior.

The authentication endpoints remain separate from the login-free student route flow. Demo login requires the configured demo provider and database. Registration is disabled. The PlacePro adapter is not connected.

| Method | Path | Purpose | Auth / Role | Key validation | Database entities |
|---|---|---|---|---|---|
| POST | `/api/auth/register` | Create a student account | Public, CSRF and rate-limited | Email, password, names | users, student_profiles |
| POST | `/api/auth/login` | Authenticate | Public, CSRF and rate-limited | Email and password | users, student_profiles, sessions |
| POST | `/api/auth/logout` | End session | Student/Admin, CSRF | Session | sessions |
| GET | `/api/auth/me` | Restore authenticated account | Student/Admin | None | users, student_profiles, sessions |
| GET | `/api/auth/csrf` | Return a CSRF token for state changes | Public | None | session cookie |

Error codes include `UNAUTHORIZED`, `FORBIDDEN`, `VALIDATION_ERROR`, `EMAIL_EXISTS`, `INVALID_CREDENTIALS`, `RATE_LIMITED`, `RESET_TOKEN_INVALID` and `NOT_FOUND`.

## 3. Dashboard

| Method | Path | Purpose | Auth / Role | Parameters | Database entities |
|---|---|---:|---|---|---|
| GET | `/api/v1/dashboard` | Return own summary | Student | None | progress, attempts, achievements |
| GET | `/api/v1/dashboard/recent-activity` | Return own recent activity | Student | Pagination | progress, attempts, submissions |

## 4. Roadmap

| Method | Path | Purpose | Auth / Role | Parameters | Database entities |
|---|---|---|---|---|---|
| GET | `/api/roadmap` | Return the published roadmap tree without private student data | Public, read-only | None | roadmap_nodes |
| GET | `/api/roadmap/progress` | Return the authenticated student's own roadmap progress | Student session required | None | roadmap_progress |
| POST | `/api/roadmap/nodes/:nodeId/progress` | Record an explicit start of a published topic | Student session and CSRF required | UUID node ID, `{ "status": "IN_PROGRESS" }` | roadmap_nodes, roadmap_progress |
| GET | `/api/admin/roadmap/nodes` | List published and unpublished roadmap items | Admin session required | None | roadmap_nodes |
| POST | `/api/admin/roadmap/nodes` | Add a branch, domain, company or topic under a valid parent | Admin session and CSRF required | Parent UUID, type, slug, title; optional description, order and publication state | roadmap_nodes |
| PATCH | `/api/admin/roadmap/nodes/:nodeId` | Edit title, description, order or publication state | Admin session and CSRF required | UUID node ID and at least one editable field | roadmap_nodes |
| DELETE | `/api/admin/roadmap/nodes/:nodeId` | Unpublish a roadmap item without deleting its record | Admin session and CSRF required | UUID node ID | roadmap_nodes |

The supplied roadmap inventory is maintained in `Backend/src/data/roadmapInventory.json`; synchronize it into PostgreSQL with `pnpm --filter backend run db:seed-roadmap` after migrations. Only labels included in that file are seeded. Its expected counts and missing-label counts are returned as public inventory metadata. No unprovided topic, company assessment label, lesson, AI response, completion state or student progress is fabricated. The progress start API records only explicit `IN_PROGRESS` actions; completion is not exposed until real learning activity and server-side completion rules exist. Admin creation accepts future topics and subtopics; slugs must be unique under their parent, and unpublished records remain hidden from the student tree.

## 5. Learning domains, topics and lessons

| Method | Path | Purpose | Auth / Role |
|---|---|---|---|
| GET | `/api/v1/learning/domains` | List published domains | Student |
| GET | `/api/v1/learning/domains/:domainId/topics` | List published topics | Student |
| GET | `/api/v1/learning/topics/:topicId` | Return topic and lesson list | Student |
| GET | `/api/v1/learning/lessons/:lessonId` | Return one lesson | Student |
| PUT | `/api/v1/learning/lessons/:lessonId/progress` | Save own lesson progress | Student |

Request body for progress:

```json
{
  "status": "IN_PROGRESS",
  "progressPercent": 45,
  "lastPosition": "section-2"
}
```

`progressPercent` is an integer from 0 to 100. Status is `NOT_STARTED`, `IN_PROGRESS` or `COMPLETED`.

## 6. Aptitude and programming MCQs

| Method | Path | Purpose | Auth / Role |
|---|---|---|---|
| GET | `/api/v1/practice/categories` | List practice categories | Student |
| GET | `/api/v1/practice/questions` | Create a paginated practice set | Student |
| POST | `/api/v1/practice/attempts` | Start a practice attempt | Student |
| PUT | `/api/v1/practice/attempts/:attemptId/answers/:questionId` | Save an answer | Student |
| POST | `/api/v1/practice/attempts/:attemptId/submit` | Evaluate and complete own attempt | Student |
| GET | `/api/v1/practice/attempts/:attemptId` | Return own result | Student |

Practice questions use topic, difficulty and category filters. Question payloads exclude `isCorrect`.

## 4A. Implemented AI & CBT Assessment Endpoints

All AI calls route through one centralized backend Gemini service (`Backend/src/services/geminiService.js`) configured via `GEMINI_API_KEY` and `GEMINI_MODEL`.

| Method | Endpoint | Purpose | Auth |
|---|---|---|---|
| GET | `/api/ai/status` | Non-sensitive Gemini capability availability (never exposes keys) | Public |
| GET | `/api/assessments` | List published assessments (supports `?topicId=` filter; no answer keys) | Public |
| GET | `/api/assessments/:id` | Assessment metadata including `negativeMarks` | Public |
| POST | `/api/assessments/generate` | Generate & deterministically validate questions into PostgreSQL | Student + CSRF + Rate limit |
| POST | `/api/assessments/:id/attempts` | Start shuffled CBT attempt (`visitedQuestionIds`, `markedReviewIds`) | Student + CSRF |
| GET | `/api/assessments/attempts` | Paginated own attempt history | Student |
| GET | `/api/assessments/attempts/:attemptId` | Active sanitized CBT attempt or completed review with explanations | Student (owner only) |
| PUT | `/api/assessments/attempts/:attemptId/answers/:questionId` | Save/update answer (clears if empty/null) | Student + CSRF |
| DELETE | `/api/assessments/attempts/:attemptId/answers/:questionId` | Clear saved response | Student + CSRF |
| PUT | `/api/assessments/attempts/:attemptId/state` | Persist `visitedQuestionId` / `markedForReview` CBT palette state | Student + CSRF |
| POST | `/api/assessments/attempts/:attemptId/submit` | Lock attempt & run deterministic server-side grading (supports negative marking) | Student + CSRF |
| GET | `/api/admin/questions` | List question bank items including `NEEDS_REVIEW` / `REJECTED` | Admin |
| PATCH | `/api/admin/questions/:questionId` | Approve, queue, or reject a question | Admin + CSRF |
| GET | `/api/chat/conversations` | List student's own AI conversations | Student |
| POST | `/api/chat/conversations` | Start conversation with optional roadmap topic context | Student + CSRF |
| GET | `/api/chat/conversations/:conversationId` | Fetch own conversation messages | Student (owner only) |
| POST | `/api/chat/conversations/:conversationId/messages` | Send message to centralized Gemini tutor | Student + CSRF + Rate limit |
| POST | `/api/coding/assist` | Explain/hint/complexity/review coding guidance (no server code execution) | Student + CSRF + Rate limit |
| GET | `/api/interviews/sessions` | List student's mock interview sessions | Student |
| POST | `/api/interviews/sessions` | Start role-based mock interview session | Student + CSRF + Rate limit |
| GET | `/api/interviews/sessions/:sessionId` | Load session turns and AI-assisted rubric evaluations | Student (owner only) |
| POST | `/api/interviews/sessions/:sessionId/turns/:turnId/answer` | Submit answer for rubric evaluation and follow-up | Student + CSRF + Rate limit |
| POST | `/api/interviews/sessions/:sessionId/complete` | Generate AI-assisted interview summary | Student + CSRF + Rate limit |
| GET | `/api/analytics/me` | Deterministic analytics computed from submitted assessments | Student |
| POST | `/api/analytics/recommendations` | AI explanation of verified backend analytics | Student + CSRF + Rate limit |
| POST | `/api/auth/register` | Independent Fun2Learn Argon2id student registration + session creation | Public + CSRF + Rate limit |
| GET | `/api/auth/profile` | Fetch authenticated student profile | Student |
| PATCH | `/api/auth/profile` | Update authenticated student display name | Student + CSRF |
| GET | `/api/practice/history` | Student's persisted PostgreSQL lesson history | Student |
| PUT | `/api/practice/topics/:topicSlug/lessons/:lessonSlug/position` | Save lesson read position (`0-100`) | Student + CSRF |
| POST | `/api/practice/topics/:topicSlug/lessons/:lessonSlug/complete` | Mark lesson completed (enforces activity + `>=80%` reviewed) | Student + CSRF |
| GET | `/api/coding/problems` | Curated coding problem bank (honest `executionSandboxAvailable: false`) | Public |
| GET | `/api/coding/submissions` | Authenticated student's saved coding submissions | Student |
| POST | `/api/coding/submissions` | Save code submission safely (`SAVED_PENDING_SANDBOX`) | Student + CSRF |
| GET | `/api/companies` | List all 9 target company preparation guides with student progress | Public / optional auth |
| GET | `/api/companies/:slug` | Detailed hiring pattern, rounds, checklist, and resources | Public / optional auth |
| PUT | `/api/companies/:slug/checklist/:itemKey` | Toggle persisted company preparation checklist item | Student + CSRF |
| GET | `/api/achievements/me` | Compute, persist newly unlocked, and return real DB milestones | Student |
| POST | `/api/assessments/attempts/:attemptId/proctoring-consent` | Persist transparent proctoring consent timestamp | Student + CSRF |
| POST | `/api/assessments/attempts/:attemptId/proctoring-events` | Persist transparent focus/camera events | Student + CSRF |

## 7. Timed assessments

| Method | Path | Purpose | Auth / Role |
|---|---|---|---|
| GET | `/api/v1/assessments` | List available assessments | Student |
| GET | `/api/v1/assessments/:assessmentId` | Return instructions and metadata | Student |
| POST | `/api/v1/assessments/:assessmentId/start` | Create a server-timed attempt | Student |
| GET | `/api/v1/assessment-attempts/:attemptId` | Return own attempt state and safe questions | Student |
| PUT | `/api/v1/assessment-attempts/:attemptId/answers/:questionId` | Save or update an answer | Student |
| POST | `/api/v1/assessment-attempts/:attemptId/submit` | Evaluate submission server-side | Student |
| POST | `/api/v1/assessment-attempts/:attemptId/auto-submit` | Finalize an expired attempt | Student |
| GET | `/api/v1/assessment-attempts/:attemptId/result` | Return own result | Student |
| GET | `/api/v1/assessment-attempts/:attemptId/review` | Return own answer review | Student |

The server calculates deadline, score, maximum score and topic performance. It ignores client-supplied scores.

## 8. Coding

| Method | Path | Purpose | Auth / Role |
|---|---|---|---|
| GET | `/api/v1/coding/problems` | List published problems | Student |
| GET | `/api/v1/coding/problems/:problemId` | Return problem statement | Student |
| GET | `/api/v1/coding/problems/:problemId/languages` | List enabled languages | Student |
| POST | `/api/v1/coding/problems/:problemId/run` | Queue sample test execution | Student, rate-limited |
| POST | `/api/v1/coding/problems/:problemId/submissions` | Submit code for hidden tests | Student, rate-limited |
| GET | `/api/v1/coding/submissions/:submissionId` | Return own submission status | Student |
| GET | `/api/v1/coding/submissions/:submissionId/results` | Return own bounded result | Student |
| GET | `/api/v1/coding/problems/:problemId/submissions` | Return own submission history | Student |

Run and submit payloads include `languageId` and bounded source code. Source code size and concurrent submissions are limited server-side.

## 9. Company preparation

| Method | Path | Purpose | Auth / Role |
|---|---|---|---|
| GET | `/api/v1/companies` | List enabled company preparations | Student |
| GET | `/api/v1/companies/:companyId/preparation` | Return preparation path | Student |
| POST | `/api/v1/companies/:companyId/start` | Start own preparation path | Student |
| GET | `/api/v1/companies/:companyId/progress` | Return own progress | Student |
| GET | `/api/v1/companies/:companyId/assessments` | List available company assessments | Student |

## 10. AI learning assistant

| Method | Path | Purpose | Auth / Role |
|---|---|---|---|
| GET | `/api/v1/ai/conversations` | List own conversations | Student |
| POST | `/api/v1/ai/conversations` | Create a conversation | Student |
| GET | `/api/v1/ai/conversations/:conversationId/messages` | Read own messages | Student |
| POST | `/api/v1/ai/conversations/:conversationId/messages` | Send a message | Student, rate-limited |
| PATCH | `/api/v1/ai/conversations/:conversationId` | Rename or archive | Student |

Message context is allowlisted and validated. An AI provider is required for these endpoints to produce real responses.

## 11. Mock interviews

| Method | Path | Purpose | Auth / Role |
|---|---|---|---|
| POST | `/api/v1/mock-interviews` | Start an interview | Student |
| GET | `/api/v1/mock-interviews` | List own interviews | Student |
| GET | `/api/v1/mock-interviews/:interviewId` | Return own interview state | Student |
| POST | `/api/v1/mock-interviews/:interviewId/turns` | Submit a response | Student, rate-limited |
| POST | `/api/v1/mock-interviews/:interviewId/complete` | Generate or retrieve final summary | Student |

## 12. Analytics, history and achievements

| Method | Path | Purpose | Auth / Role |
|---|---|---|---|
| GET | `/api/v1/analytics/performance` | Return own performance summary | Student |
| GET | `/api/v1/analytics/topics` | Return own topic performance | Student |
| GET | `/api/v1/history` | Return own chronological learning history | Student |
| GET | `/api/v1/achievements` | Return own achievements | Student |

Aggregations use persisted attempts and progress only.

## 13. Admin APIs

| Method | Path | Purpose | Permission |
|---|---|---|---|
| POST/PATCH/DELETE | `/api/v1/admin/domains` | Manage domains | learning.manage |
| POST/PATCH/DELETE | `/api/v1/admin/topics` | Manage topics | learning.manage |
| POST/PATCH/DELETE | `/api/v1/admin/lessons` | Manage lessons | learning.manage |
| POST/PATCH/DELETE | `/api/v1/admin/questions` | Manage MCQs | assessment.manage |
| POST/PATCH/DELETE | `/api/v1/admin/assessments` | Manage assessments | assessment.manage |
| POST/PATCH/DELETE | `/api/v1/admin/coding/problems` | Manage coding problems | coding.manage |
| POST/PATCH/DELETE | `/api/v1/admin/companies` | Manage company content | company.manage |
| GET | `/api/v1/admin/students/:studentId/activity` | View authorized student activity | students.view |
| GET | `/api/v1/admin/assessments/:assessmentId/results` | View authorized assessment results | assessment.view |

Admin routes are not student-owned shortcuts. Each route validates permissions and logs sensitive administrative actions.

