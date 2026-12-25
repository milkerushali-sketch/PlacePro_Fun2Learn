# Fun2Learn

Fun2Learn is a planned SaaS-style learning and placement preparation platform for students. It is being developed as an independent platform with a React frontend and an Express backend using PostgreSQL.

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

## Planned technology stack

| Area             | Planned technology      |
| ---------------- | ----------------------- |
| Frontend         | React, Vite, JavaScript |
| Backend          | Node.js, Express.js     |
| Database         | PostgreSQL              |
| Package manager  | pnpm workspace          |
| Frontend hosting | Vercel                  |
| Backend hosting  | Render                  |
| Source control   | GitHub                  |

The exact dependency versions and migration tooling have not been installed.

## Repository structure

```text
Fun2Learn/
├── Frontend/                 Planned; create only in an approved implementation stage
├── Backend/                  Planned; create only in an approved implementation stage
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

Development has not started. The following are not available yet:

- Local setup commands.
- Frontend or backend start commands.
- Database migration commands.
- Test commands.
- Deployment commands.
- Working API endpoints.
- Working student authentication.

Installation and setup commands will be added after implementation approval and actual package configuration.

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
