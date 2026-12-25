
# Fun2Learn

Fun2Learn is an independent learning and placement preparation platform under staged development. It currently includes a React/Vite foundation, an Express health/API foundation and PostgreSQL-backed student authentication infrastructure.

## Objectives

Fun2Learn will provide:

- A structured student learning dashboard.
- A progressive, topic-based learning roadmap.
- Learning domains and lesson content.
- Aptitude and programming MCQ practice.
- Programming coding practice.
- Personality development and communication practice.
- Timed assessments with server-side evaluation.
- Company-specific preparation and mock assessments.
- Floating and dedicated AI learning assistance.
- AI mock interviews.
- Student performance analytics.
- Learning history and achievements.
- Authorized administration of learning and assessment content.

These modules are planned. Folder placeholders or documentation do not mean they are operational.

## Technology stack

| Area             | Planned technology      |
| ---------------- | ----------------------- |
| Frontend         | React, Vite, JavaScript |
| Backend          | Node.js, Express.js     |
| Database         | PostgreSQL              |
| Package manager  | pnpm workspace          |
| Frontend hosting | Vercel                  |
| Backend hosting  | Render                  |
| Source control   | GitHub                  |

Authentication uses PostgreSQL session storage, Argon2id password hashing and CSRF protection.

## Repository structure

```text
Fun2Learn/
├── Frontend/                 React and Vite application
├── Backend/                  Express and PostgreSQL application
├── ARCHITECTURE.md           System and module architecture
├── API_DOCUMENTATION.md      Proposed REST API inventory
├── DATABASE_SCHEMA.md        Proposed PostgreSQL schema
├── DEPLOYMENT.md             Deployment and rollback design
├── TESTING.md                Testing strategy
└── README.md                 Project overview
```

## Documentation

- [Architecture](./ARCHITECTURE.md)
- [API documentation](./API_DOCUMENTATION.md)
- [Database schema](./DATABASE_SCHEMA.md)
- [Deployment plan](./DEPLOYMENT.md)
- [Testing strategy](./TESTING.md)

## Roadmap reference

The initial roadmap structure includes:

- Your Career Journey
- Learning Domains
- Target Companies

Learning domains include Personality, Aptitude, Programming (MCQ), Programming (Coding), Assessment / Interview and Communication.

Target companies include Infosys, Capgemini, HCLTech, Cognizant, Wipro, Deloitte, Accenture, IBM and Tata Consultancy Services (TCS).

The supplied roadmap PDF was not available during the audit. Exact nested topics will remain pending until the PDF is provided.

## Development status

The current development mode is login-free so work can continue on student-facing pages without creating accounts. Existing learning pages are navigation shells only; roadmap content, practice, assessments, coding execution, analytics, and AI services are not implemented yet.

Authentication services and PostgreSQL session storage are preserved. Authentication is required by default for production builds and production backend configuration.

## Temporary login-free mode

For local development, set:

```text
Backend/.env: AUTH_REQUIRED=false
Frontend/.env: VITE_AUTH_REQUIRED=false
```

The checked-in `.env.example` files contain placeholders/settings only. Copy them to ignored `.env` files for local use. Do not put credentials in the frontend environment.

To re-enable route guards during local development, set `AUTH_REQUIRED=true` in the backend environment and `VITE_AUTH_REQUIRED=true` when building the frontend. Production frontend builds always require authentication; the backend rejects production startup if `AUTH_REQUIRED=false`.

This mode does not create an anonymous account or student identity. There are currently no learning-data APIs. Do not use login-free mode with private student data or administrative APIs.

## Package management

This repository requires pnpm. Proposed workspace commands will use:

```text
pnpm install
pnpm install --frozen-lockfile
pnpm run build
pnpm --filter <workspace> run <script>
```

Do not mix npm or Yarn with pnpm. Do not install dependencies until the relevant implementation stage is approved.

## Security

- Never commit `.env` files or credentials.
- Keep provider API keys and database credentials server-side.
- Do not execute untrusted coding submissions in the Express process.
- Student-owned records require backend authorization and ownership checks.
- Assessment scores must be calculated on the backend.
- Root documentation must not contain real secrets.


