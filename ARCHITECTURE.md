# Fun2Learn Architecture

## Document status

- **Proposed:** Technology stack and module design.
- **Pending approval:** Product scope, AI provider, coding execution provider, and roadmap PDF.
- **Not implemented:** All application source code, database objects, APIs, authentication, and deployment.

## 1. System summary

Fun2Learn is an independent SaaS-style learning platform for students. It combines structured learning, practice, assessments, placement preparation, analytics and AI assistance.

The system is divided into:

- A React/Vite student and admin frontend.
- An Express REST API backend.
- A managed PostgreSQL database.
- Optional provider-independent AI integration.
- An isolated coding execution provider.

The modules share user identity, learning content, progress, attempts, assessments and analytics through the backend database. The frontend must not contain business rules or ownership decisions.

## 2. Module architecture

| Module | Responsibility | Shared data |
|---|---|---|
| Student dashboard | Summarize learning, tests, achievements and recommendations | Student, progress, attempts, achievements |
| Progressive roadmap | Store and render the hierarchy and unlock state | Roadmap nodes, prerequisites, progress |
| Learning domains and lessons | Display domain/topic content and record progress | Domains, topics, lessons, progress |
| Aptitude practice | Present aptitude questions and evaluate answers | Questions, attempts, responses |
| Programming MCQs | Present programming MCQs and explain answers | Questions, attempts, responses |
| Personality development | Host content and activities | Domains, topics, lessons, progress |
| Communication practice | Host prompts and recorded or written practice | Activities, attempts, feedback |
| Timed assessments | Control assessment lifecycle and submission | Assessments, questions, attempts, results |
| Automatic evaluation | Score server-side and generate results | Responses, options, test cases, results |
| Company preparation | Organize company-specific material | Companies, paths, topics, progress |
| Company mock assessments | Schedule company-style assessments | Assessments, attempts, results |
| Floating chatbot | Provide contextual help throughout student pages | Conversation, messages, page context |
| Dedicated assistant | Provide a full chat and conversation workspace | Conversation, messages |
| AI mock interviews | Generate interviews and summarize responses | Interview sessions, messages, feedback |
| Performance analytics | Aggregate actual student activity | Attempts, progress, results |
| Learning history | Show completed activity chronologically | Progress and attempt records |
| Achievements | Award recorded accomplishments | Achievement definitions and awards |
| Admin management | Authorize content and review authorized activity | Content and audit records |

## 3. Proposed technology stack

| Area | Recommendation | Reason |
|---|---|---|
| Frontend | React 19, Vite 7, JavaScript | Modern, widely compatible SPA stack with clear build output |
| Styling | Responsive CSS and reusable components | Avoids a framework-specific styling dependency unless the project later requires one |
| Backend | Node.js 24 LTS-compatible runtime, Express 5 | Stable asynchronous REST API runtime; Express matches project conventions |
| Database | PostgreSQL 17 | Managed PostgreSQL support, relational constraints and ACID transactions |
| Query/migrations | Drizzle ORM and Drizzle Kit migrations | TypeScript is not proposed, while SQL-first migrations remain explicit and reviewable |
| Package management | pnpm 11 workspace | Required by project instructions and suitable for separate frontend/backend workspaces |
| Source control | GitHub | Pull requests and GitHub Actions provide CI |
| Frontend hosting | Vercel | Approved platform for SPA hosting |
| Backend hosting | Render | Approved platform for the Node.js API |
| Database hosting | Managed PostgreSQL compatible with Render | Avoids self-managed database infrastructure |

Node.js 24.13.0 and pnpm 11.12.0 are available in the audit environment. A final package engine range should be approved at implementation time. Proposed baseline:

- `node`: `>=24 <25`
- `packageManager`: the exact pnpm version in `package.json`

Framework versions must be pinned after approval and a lockfile-generating `pnpm install` is authorized.

## 4. Repository architecture

```text
Fun2Learn/
├── Frontend/
│   ├── public/
│   ├── src/
│   │   ├── api/
│   │   ├── components/
│   │   │   ├── common/
│   │   │   ├── layout/
│   │   │   ├── learning/
│   │   │   ├── assessment/
│   │   │   ├── coding/
│   │   │   └── ai/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── layouts/
│   │   ├── pages/
│   │   │   ├── dashboard/
│   │   │   ├── roadmap/
│   │   │   ├── learning/
│   │   │   ├── practice/
│   │   │   ├── assessments/
│   │   │   ├── company/
│   │   │   ├── coding/
│   │   │   ├── ai/
│   │   │   ├── analytics/
│   │   │   ├── achievements/
│   │   │   └── admin/
│   │   ├── routes/
│   │   ├── styles/
│   │   └── utils/
│   └── README.md
├── Backend/
│   ├── src/
│   │   ├── config/
│   │   ├── database/
│   │   │   ├── migrations/
│   │   │   └── repositories/
│   │   ├── features/
│   │   │   ├── auth/
│   │   │   ├── students/
│   │   │   ├── roadmap/
│   │   │   ├── learning/
│   │   │   ├── practice/
│   │   │   ├── assessments/
│   │   │   ├── companies/
│   │   │   ├── coding/
│   │   │   ├── ai/
│   │   │   ├── analytics/
│   │   │   └── achievements/
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── validators/
│   │   └── app.js
│   ├── tests/
│   │   ├── unit/
│   │   └── integration/
│   └── README.md
├── ARCHITECTURE.md
├── API_DOCUMENTATION.md
├── DATABASE_SCHEMA.md
├── DEPLOYMENT.md
├── TESTING.md
├── README.md
├── package.json
├── pnpm-workspace.yaml
└── pnpm-lock.yaml
```

The root README is preserved. Each feature folder will contain code or tests, but no additional README files.

## 5. Request flow

```text
React page
  -> Central API service
  -> Express route
  -> Validator
  -> Authorization middleware
  -> Controller
  -> Service
  -> Repository
  -> PostgreSQL
```

- Routes define HTTP contracts.
- Middleware enforces authentication, roles and request limits.
- Validators validate request shape and values.
- Controllers translate HTTP requests and responses.
- Services implement business rules.
- Repositories isolate database queries.
- Express responses use one centralized error format.

## 6. Module communication rules

- Identity and permissions come from the authenticated account.
- Roadmap and learning progress reference the same topic and node entities.
- Practice attempts reference questions and must be owned by the student.
- Assessment attempts reference server-side assessment snapshots.
- Coding submissions reference problems and are evaluated by a separate execution provider.
- Analytics read only persisted attempts and progress.
- AI receives context from authenticated backend services, never untrusted direct database IDs.
- Admin content operations use role and permission checks.

## 7. Data and ownership model

Students are represented by a `users` record with a `student_profiles` record. A student must never provide ownership through a trusted-looking URL parameter. The backend obtains `account_id` from the authenticated session and applies it to every owned-record query.

For each student-owned resource:

- Store `student_profile_id` or `account_id`.
- Require the backend to verify that it belongs to the authenticated account.
- Use database joins or predicates with the authenticated student ID.
- Reject missing, mismatched or unauthorized ownership.

## 8. Security boundaries

- The frontend never receives service credentials.
- Passwords are hashed with Argon2 or bcrypt.
- AI credentials remain server-side.
- Coding service credentials remain server-side.
- Database credentials remain server-side.
- Production secrets come from Render environment settings.
- Public endpoints use rate limiting.
- CORS allows only approved frontend origins.
- Internal errors are never returned to clients.
- Files and uploads require allowlisted types and limits.

## 9. Roadmap architecture

The roadmap uses a parent-child hierarchy:

- `roadmap_nodes`
- `roadmap_node_prerequisites`
- `student_roadmap_progress`

The initial known hierarchy is the root, two main branches and the listed learning domains and companies. Detailed PDF topics remain unresolved.

The frontend renders nodes from API data. Progressive expansion is a UI operation backed by stored node and progress states. Lock status is derived server-side from prerequisite progress or a controlled unlock rule.

## 10. Assessment and coding architecture

Assessments use immutable attempt snapshots:

1. Start creates an assessment attempt and server-side deadline.
2. Responses are saved by question ID.
3. Submission uses server-side question data and answer keys.
4. Evaluation creates a result and topic breakdown.
5. Expired attempts are finalized on the server.

Coding uses a separate provider or service. The backend sends the code only through authenticated provider requests, while the provider:

- Has no database credentials.
- Has no application secrets.
- Has CPU, wall time and memory limits.
- Cannot access private network resources.
- Accepts allowlisted languages.
- Returns only bounded output.

## 11. AI architecture

The backend owns an AI provider interface:

```text
AIController
  -> AIService
  -> AIProviderAdapter
  -> External provider
```

Provider-specific SDK behavior is isolated in the adapter. Conversation messages and contexts are stored for authorized users. Credentials and usage limits are server-only.

No provider is considered configured until a credential is supplied and a live provider request is verified in a future approved stage.

## 12. Deployment architecture

```text
Development
  -> GitHub pull request
  -> GitHub Actions CI
  -> Lint, tests and builds
  -> Approval
  -> Vercel frontend
  -> Render backend
  -> Managed PostgreSQL
  -> Health and connectivity checks
```

CI is automatic. Deployment remains approval-controlled. Database migrations are reviewed and explicitly applied.

## 13. Authentication and authorization design

The proposed authentication strategy is:

- Session cookies for browser-based student and admin sessions.
- HttpOnly, Secure and SameSite cookies.
- Server-side session records or a signed short-lived token with a separately stored refresh record.
- Argon2 password hashing when available, or bcrypt as an approved fallback.
- A short access-token lifetime and rotation of refresh credentials.
- Logout revokes or invalidates the session.
- Password reset links expire and are single-use.
- Public auth endpoints are rate-limited.

The final session or token choice should be approved at implementation time. The backend will enforce it independently of the frontend.

Authorization flow:

1. Authentication middleware loads the account and active status.
2. The account's roles and permissions are loaded server-side.
3. Route middleware requires the role or permission.
4. Student-owned routes compare the requested record against the authenticated student profile.
5. Admin-owned routes compare the assigned permission.
6. Sensitive actions are written to the audit event table.

