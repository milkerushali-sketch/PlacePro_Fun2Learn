# Fun2Learn API Contract

## Document status

- **Proposed:** REST endpoint inventory.
- **Not implemented:** No endpoint exists.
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

Temporary local development access is controlled by `AUTH_REQUIRED=false` in the backend and `VITE_AUTH_REQUIRED=false` in the frontend. Existing student feature APIs should use `requireStudentAccess`; that middleware allows unauthenticated access only while the backend flag is false. Admin operations must continue to use `requireRole("ADMIN")`. There are currently no learning or admin APIs implemented.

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
| GET | `/api/v1/roadmap` | Return known hierarchy and own progress | Student | Optional root or branch | roadmap_nodes, progress |
| GET | `/api/v1/roadmap/nodes/:nodeId` | Return node detail | Student | Valid node ID | roadmap_nodes, prerequisites |
| POST | `/api/v1/roadmap/nodes/:nodeId/start` | Record that the student started a node | Student | Node ID | student_roadmap_progress |
| POST | `/api/v1/roadmap/nodes/:nodeId/complete` | Record completion after server rules pass | Student | Node ID | progress, topics, lessons |
| GET | `/api/v1/roadmap/progress` | Return own roadmap progress summary | Student | None | student_roadmap_progress |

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

