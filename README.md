# Fun2Learn by PlacePro

**Learn. Practice. Improve. Get Placed.**

Fun2Learn is a full-stack learning and career-preparation platform designed to help students develop technical knowledge, strengthen problem-solving skills, and prepare for placement assessments through structured learning and practice.

The platform brings learning resources, coding practice, assessments, career development, and AI-powered assistance together in one place.

## Key Modules

### 1. Learning Roadmap
Organized learning paths that help students navigate domains, topics, and subtopics through a structured roadmap.

### 2. Aptitude Preparation
Practice in quantitative aptitude, logical reasoning, and other placement-oriented aptitude topics.

### 3. Programming Preparation
Programming MCQs and coding problems covering different programming concepts, data structures, and algorithms.

### 4. Communication Skills
Learning and practice activities focused on grammar, vocabulary, reading, listening, and speaking.

### 5. Personality Development
Resources covering career development, professional skills, leadership, and project management.

### 6. Tests & Assessments
Assessment experiences designed to evaluate student knowledge and track performance through examination-style tests.

### 7. AI Assistant
AI-powered assistance for learning support, explanations, and student queries.

### 8. Interview Preparation
Career and interview preparation features designed to help students prepare for recruitment processes.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React.js, Vite, JavaScript |
| Backend | Node.js, Express.js |
| Database | PostgreSQL |
| ORM / Database Tools | Drizzle ORM / Drizzle Kit |
| APIs | RESTful APIs |
| Generative AI | Google Gemini API |
| Package Management | pnpm |
| Version Control | Git, GitHub |
| Deployment | Vercel, Render |

*The technology list should be reconciled with the repository's actual dependencies before publication.*

## REST API Endpoints

The backend provides API services for platform operations, including authentication, student-related functionality, learning resources, assessments, and other application modules.

Detailed endpoint documentation should be maintained separately, including:

- HTTP method and endpoint
- Request and response format
- Authentication requirements
- Validation rules
- Database dependencies
- Error responses

## Authentication & Authorization

Authentication is handled through the backend and database-backed user management.

The authentication layer is responsible for:

- User registration and login.
- Session management.
- Protected application routes.
- Authorization for restricted operations.
- Secure handling of user-related information.

Production authentication and session-security settings must be configured through environment variables. Sensitive credentials must never be exposed in frontend code or committed to the repository.

## System Architecture

```mermaid
flowchart TD
    A[Student] --> B[React Frontend]
    B --> C[Node.js and Express Backend]

    C --> D[Authentication and Authorization]
    C --> E[Application Services]

    E --> F[PostgreSQL Database]
    E --> G[Gemini AI Integration]

    F --> H[Student Progress and Results]
    G --> I[AI Assistance and Learning Support]

    H --> J[Student Dashboard]
    I --> J
```

## Project Workflow

```mermaid
flowchart TD
    A[Student Registration / Login] --> B[Student Dashboard]
    B --> C[Explore Learning Roadmap]

    C --> D[Select Domain]
    D --> E[Select Topic]
    E --> F[Learn and Practice]

    F --> G[Take Assessments]
    G --> H[Evaluate Performance]

    H --> I[Review Results]
    I --> J[Identify Areas for Improvement]
    J --> C

    B --> K[AI Assistant]
    B --> L[Interview Preparation]
    B --> M[Communication and Personality Development]
```

## Project Structure

```text
Fun2Learn/
│
├── Frontend/
│   └── React application
│
├── Backend/
│   └── Express application
│
├── package.json
├── pnpm-lock.yaml
├── pnpm-workspace.yaml
├── .gitignore
└── README.md
```

The frontend and backend contain their respective application components, services, configuration, and supporting files.

## Run Locally

### Prerequisites

- Node.js
- pnpm
- PostgreSQL
- Google Gemini API key

### 1. Clone the Repository

```bash
git clone <repository-url>
cd Fun2Learn
```

### 2. Install Dependencies

```bash
pnpm install
```

### 3. Configure Environment Variables

Create the required environment files using the repository's example configuration files.

Configure the database connection, authentication settings, frontend/backend URLs, and Gemini API credentials as required by the application.

Do not commit `.env` files or expose API keys.

### 4. Configure the Database

Create the PostgreSQL database and apply the database migrations using the project's configured migration scripts.

### 5. Start the Application

Run the frontend and backend using the development scripts defined in their respective package manifests.

Refer to the repository's package scripts for the exact commands.

## AI Integration

Fun2Learn integrates Google Gemini to support AI-powered learning experiences.

AI capabilities may include:

- Learning assistance and explanations.
- Student question support.
- Programming concept explanations.
- Assessment question generation.
- Interview preparation assistance.

AI-generated content must be validated before being used in assessments. Assessment scoring, answer validation, timing, and result calculations remain controlled by backend application logic.

## Assessment & Evaluation System

The assessment system is designed to provide a structured examination experience.

Key responsibilities include:

- Configurable assessment duration.
- Question navigation and response management.
- Answer persistence during an attempt.
- Automatic submission when the configured time expires.
- Result calculation and performance tracking.
- Review of completed assessments.

Practice activities and formal assessments serve different purposes: practice supports learning, while assessments evaluate performance under configured examination conditions.

## CI/CD & Deployment

| Component | Platform |
|---|---|
| Frontend | Vercel |
| Backend API | Render |
| Database | PostgreSQL |
| Source Control | GitHub |
| Package Management | pnpm |

Deployment configurations and environment variables should be maintained separately for development and production.

## Platform Capabilities

- Structured learning roadmap.
- Topic-based learning and practice.
- Programming and aptitude preparation.
- Assessment and performance evaluation.
- Student progress tracking.
- AI-assisted learning support.
- Career and interview preparation.
- Responsive application interface.

## Project Objectives

- Provide students with a structured placement-preparation environment.
- Bring technical and non-technical learning resources together.
- Improve problem-solving and programming skills.
- Help students identify learning gaps through assessments.
- Support continuous learning through AI-assisted guidance.
- Make career preparation more organized and accessible.

## Future Scope

- Expanded company-specific preparation paths.
- Additional assessment categories and question banks.
- More advanced student performance analytics.
- Enhanced interview simulation.
- Additional learning integrations.

## Project Information

- **Project:** Fun2Learn by PlacePro
- **Domain:** Full-Stack Development, EdTech & Artificial Intelligence
- **Project Type:** Academic CSE Project
- **Status:** In Development
- **Package Manager:** pnpm

---

**Fun2Learn — Learn. Practice. Improve. Get Placed.**
