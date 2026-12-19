# EduSphere

**Project 05 | Learning Management, Course Authoring & Assessment Platform**

[![Quality workflow](https://github.com/lakshya85664/EduSphere/actions/workflows/quality.yml/badge.svg)](https://github.com/lakshya85664/EduSphere/actions/workflows/quality.yml)

EduSphere is an educational full-stack LMS developed for the Technical Skills Evaluation cohort. It brings together course creation, enrollment, lesson progression, online assessments, assignment grading, certificates, learning analytics, and a source-grounded AI tutor with human-supervised study-plan recommendations.

**Developer:** Lakshya Paliwal  
**Assessment release:** 19 December 2026  
**Verified implementation commit:** [f09ca6a](https://github.com/lakshya85664/EduSphere/commit/f09ca6a9479a01386148033c7be2e58b2aa9f5a4)  
**Verified CI run:** [EduSphere quality — run #1](https://github.com/lakshya85664/EduSphere/actions/runs/50448439094)

| Resource | Address |
| --- | --- |
| GitHub repository | [lakshya85664/EduSphere](https://github.com/lakshya85664/EduSphere) |
| Local application | [http://localhost:3400](http://localhost:3400) |
| Temporary HTTPS demonstration | [quartered-justifier-alone.ngrok-free.dev](https://quartered-justifier-alone.ngrok-free.dev) |
| API health | `/api/v1/health` |
| API contracts | [OpenAPI](docs/openapi.json) and [Postman](docs/postman.json) |

> This is a synthetic-data educational prototype. The recorded HTTPS health check passed on 19 December 2026. The demonstration URL depends on the local Docker stack and ngrok tunnel remaining active. Payments, email delivery and video integration are simulated or local. Live external provider integration and persistent cloud hosting have not been verified.

## Contents

- [Key features](#key-features)
- [Technology stack](#technology-stack)
- [System architecture](#system-architecture)
- [Roles and permissions](#roles-and-permissions)
- [Getting started](#getting-started)
- [Configuration](#configuration)
- [Application walkthrough](#application-walkthrough)
- [Data model and integrity](#data-model-and-integrity)
- [AI tutor and agentic workflow](#ai-tutor-and-agentic-workflow)
- [API reference](#api-reference)
- [Testing and evidence](#testing-and-evidence)
- [CI/CD and deployment](#cicd-and-deployment)
- [Recovery and incident response](#recovery-and-incident-response)
- [Assessment coverage](#assessment-coverage)
- [Project structure](#project-structure)
- [Security and limitations](#security-and-limitations)

## Key features

### Learner experience

- Responsive course catalog, course detail pages and learner dashboard.
- Enrollment, prerequisites and sequential lesson unlocking.
- Three-option quiz with a maximum of three attempts and server-side grading.
- Text assignment submission, review feedback and rubric-based assessment.
- Certificate display and revocation when eligibility changes.
- Course progress visualization, risk indicators and notification inbox.

### Course authoring and staff workflows

- Course publishing by instructors, authors and administrators.
- Course editing before enrollment, with revision history and assessment snapshots.
- Configurable prerequisites, deadlines and sandbox paid enrollment.
- Protected text learning resources, a synthetic study-guide video and downloadable calendar events.
- Scoped grading and study-plan review.
- Administrative metrics for tutoring activity and background job state.

### AI and automation

- Course- and tenant-scoped retrieval over approved, unlocked lesson content.
- Sparse word-count features, cosine similarity, source references and abstention.
- Versioned prompts, deterministic mock responses and optional OpenAI-compatible model calls.
- Structured evidence validation, provider fallback and feedback capture.
- Bounded study-plan workflow with read-only tools, persisted state and human approval.
- Authenticated JSON-RPC MCP tool subset.
- Transactional notification outbox and timestamped, signed sandbox payment webhook.

## Technology stack

| Layer | Technology | Responsibility |
| --- | --- | --- |
| Frontend | Next.js 16, React 19, TypeScript 5 | App Router, responsive UI, same-origin API proxy |
| Styling and state | Tailwind CSS 4, TanStack React Query 5, Lucide | Layout, navigation, server-state refresh |
| Business API | Node.js 24, Express 5, Zod 4 | Authentication, course actions, authorization, integrations |
| Database | PostgreSQL 16, node-postgres | Canonical learning and operational state |
| Cache | Redis 7 | Short-lived analytics report cache |
| Analytics and AI | Python 3.13, FastAPI, Pydantic, HTTPX | Reports, tutor, structured model response validation |
| Worker | Node.js and PostgreSQL outbox | Polling and retry-safe simulated delivery |
| Automated tests | Node test runner, Supertest, PGlite, pytest, Playwright | API, data, migration, AI safety and browser checks |
| Operations | Docker Compose, Git, GitHub Actions, ngrok | Local services, CI quality checks and temporary HTTPS demo |

## System architecture

```mermaid
flowchart TD
    B[Browser] --> W[Next.js web]
    W --> A[Express API]
    A --> P[(PostgreSQL)]
    A --> F[FastAPI analytics and tutor]
    A --> R[(Redis)]
    J[Delivery worker] --> P
    F --> M[Optional model provider]
```

The Express API is responsible for authentication, authorization and business transactions. PostgreSQL holds authoritative data. FastAPI receives the scoped inputs needed for analytics and tutoring. Redis caches analytics reports by input hash for 60 seconds. The background worker consumes a transactional outbox.

The browser reaches the API through the Next.js same-origin proxy. Only the web service publishes a host port in the default Compose configuration.

| Compose service | Internal port | Host exposure |
| --- | ---: | --- |
| web | 3000 | `127.0.0.1:3400` |
| api | 4400 | Internal network |
| analytics | 8400 | Internal network |
| postgres | 5432 | Internal network |
| redis | 6379 | Internal network |
| worker | None | Internal network |

The HTTPS tunnel forwards to the web service. The PostgreSQL volume is retained across container restarts and normal application upgrades.

## Roles and permissions

| Account | Scope |
| --- | --- |
| learner | Enroll, complete own lessons, attempt quizzes, submit assignments, view own grades, certificates and tutor suggestions |
| instructor | Create courses, edit owned unenrolled courses, publish resources, set policies, grade authorized submissions and review relevant recommendations |
| author | Create courses and manage owned content/resources |
| assessor | Review submissions and study-plan proposals within the authorized tenant |
| administrator | Tenant-scoped administrative operations, course controls, grading, review and operational metrics |

Staff capabilities are checked on the server. The seeded users are fixed demonstration identities, and the prototype does not provide public registration or independent tenant administration.

## Getting started

### Prerequisites

- Windows 11 and Command Prompt (commands below use CMD).
- Git, Python 3 and Docker Desktop with Docker Compose v2.
- Node.js 24 and npm if running Node checks outside containers.
- Free local port 3400. Other Tayana projects can stay stopped.

### Fresh installation

Start Docker Desktop, then clone to your project directory.

```cmd
cd /d E:\Tayana_Major_Projects
git clone https://github.com/lakshya85664/EduSphere.git
cd EduSphere
start.cmd
```

`start.cmd` runs `setup.py` to generate missing local credentials, builds and starts the services, waits for health checks, runs isolated Node API tests, and verifies the web-proxied health endpoint.

Open [http://localhost:3400](http://localhost:3400).

On a fresh, local-only database, the five seeded accounts share the generated `DEMO_PASSWORD` initially. View it privately in `.env` and never publish it. This value is only used for seeding new accounts.

> Existing installations keep their stored credentials. After the public-demo password rotation, use the role-specific password in `backups/public-demo-credentials.json` or the password you subsequently set in Account. Changing or recreating the .env file does not reset existing account passwords.

### Existing installation and restart

```cmd
cd /d E:\Tayana_Major_Projects\EduSphere
docker compose start --wait
docker compose ps
curl.exe -fsS http://localhost:3400/api/v1/health
```

To stop only EduSphere without deleting its data:

```cmd
docker compose stop
```

For upgrades from Batch 02 to Batch 03, see [BATCH03.md](BATCH03.md). Run `finalize.cmd` with the existing database service available. It backs up data, applies additive schema changes, runs grouped checks and performs a restore drill. Avoid `docker compose down -v` on a database containing valuable progress.

## Configuration

`setup.py` generates the required local secrets. [The environment example](.env.example) contains configuration keys and placeholders.

| Key | Purpose |
| --- | --- |
| `DB_PASSWORD` | Private PostgreSQL password |
| `DEMO_PASSWORD` | Initial seed credential for new demonstration identities |
| `SERVICE_KEY` | Shared private service authentication and sandbox webhook secret |
| `SECURE_COOKIE` | Set `true` for HTTPS public demo; default is `false` for local development |
| `TUTOR_ENABLED` | `1` enables tutor; `0` pauses it |
| `TUTOR_PROVIDER` | `excerpt` for deterministic local retrieval, `mock` for simulated model behavior, `openai` for an OpenAI-compatible provider |
| `PROMPT_VERSION` | `tutor-v2` by default; `tutor-v1` is available for rollback |
| `TUTOR_BASE_URL` | Optional provider base URL |
| `TUTOR_MODEL` | Optional model identifier |
| `OPENAI_API_KEY` | Private optional provider API key; leave empty to use offline excerpt mode |
| `MOCK_OUTAGE` | Set `1` with mock mode to exercise provider failure |

For the offline demo, keep `TUTOR_PROVIDER=excerpt` and `OPENAI_API_KEY` empty. A configured provider key can activate the external model path. Do not send personal or sensitive course data to external models.

Keep the database password, service key, demo passwords, backups and any provider key outside Git. Do not copy generated credentials into a report or Loom recording.

## Application walkthrough

### Learner workflow on a fresh database

1. Sign in as **learner**.
2. From Catalog, select **Python foundations** and enroll.
3. Open the first unlocked lesson and ask a tutor question about variables. The default tutor provides a lesson excerpt and its source.
4. Request a study plan and check the Inbox for pending status or reviewer feedback.
5. Complete the lessons in sequence, attempt the quiz and submit the text assignment after passing.
6. Check Insights and return after grading to view feedback and the certificate when eligible.

Existing enrollments may already have completed steps. Avoid re-running state-changing demonstrations against important course data.

### Instructor or author workflow

1. Sign in using the corresponding account.
2. Create a course with title, topic, lesson lines, quiz question/options/key and assignment.
3. Edit an owned course before any enrollments exist.
4. Configure the prerequisite and UTC assessment deadline if needed.
5. Publish a text resource. Instructors may grade authorized submissions; authors focus on content management.

### Assessor and administrator workflow

- Assessors review the pending study plan, approve or decline it, and grade submissions using accuracy and clarity.
- Administrators use Insights, Inbox and Operations to inspect aggregated learning progress, tutoring latency, token counts, fallback requests, tool steps and sandbox delivery jobs.
- A new grade of at least 60 can issue a certificate. A later grade below 60 removes the certificate from the application. Copies printed previously cannot be revoked.

## Data model and integrity

Representative data entities from [api/schema.sql](api/schema.sql):

| Entity | Purpose |
| --- | --- |
| users, sessions | Accounts, roles, tenant metadata and hashed expiring sessions |
| courses, learning_units, quiz_versions, course_changes | Canonical course, normalized lesson units, quiz snapshots and revision history |
| enrollments, attempts, quiz_requests | Progress, bounded quiz attempts and request replay detection |
| submissions, evaluations | Assignment response, current score, rubric history, feedback and certificate identifier |
| knowledge | Tenant, source, scope, revision, revocation and sparse feature version |
| coaching, coach_steps, inbox | Persisted proposal, validated tool outputs and human decision notifications |
| files | Access-controlled database-backed text resources |
| sandbox_receipts, payment_events | Synthetic receipts and idempotent verified sandbox events |
| delivery_jobs, sandbox_delivery | Transactional outbox and local delivery records |
| ai_audit, tutor_feedback | Tutoring metadata and helpfulness feedback |

### Transaction and access rules

- Course-level locks protect revision and enrollment operations; enrollment locks serialize progression and quiz attempts.
- Duplicate enrollments are handled safely. A quiz request key can replay the original outcome, and reuse with a different choice is rejected.
- A prerequisite certificate is required when the course has one configured.
- Quizzes and assignment submissions require completed lessons and a valid deadline. Assignment submission requires a passed quiz.
- Course revisions are restricted to unenrolled courses to preserve active learners' assessment consistency.
- Grading, evaluation history, notification job creation and certificate eligibility update transactionally.
- SQL queries use parameter binding. Authoritative permission and eligibility checks are performed in the API.

## AI tutor and agentic workflow

### Grounded retrieval

1. The learner submits a question for an enrolled course.
2. Express selects only approved, unrevoked knowledge rows in the current tenant and revision, limited to unlocked lesson positions.
3. FastAPI ranks lesson chunks using normalized word counts and cosine similarity.
4. The default provider returns a matching excerpt with source position, or abstains when evidence is insufficient.
5. The optional model-provider path validates structured evidence and falls back on provider failure.
6. Audit metadata records mode, latency, similarity and token count when available. Learners can record response feedback.

The ingestion utility in `analytics/pipeline.py` validates input, normalizes text, deduplicates samples and generates reproducible sparse features. Vector features are computed for the small educational lesson corpus. This uses sparse lexical retrieval. A dedicated semantic-vector database is outside the implementation.

### Human-supervised study plan

```mermaid
flowchart TD
    Q[Request study plan] --> P[Read progress]
    P --> A[Read assessment]
    A --> V[Validate and propose]
    V --> H{Authorized decision}
    H -->|Approve| D[Deliver plan]
    H -->|Decline| N[Deliver decision]
```

Both tools have typed arguments and outputs. A learner can only query their own eligible course. The workflow persists the suggestion and tool trace, then waits for staff approval or rejection. A repeated decision cannot create duplicate inbox delivery.

The same constrained tools are exposed through `POST /api/v1/mcp`. See [tools.json](docs/tools.json). The JSON-RPC subset supports initialization, tool listing and tool calls. Full remote-client interoperability has not been verified.

## API reference

All public business routes are under `/api/v1`. The OpenAPI document and Postman collection describe request bodies and examples.

| Method | Path (relative to /api/v1) | Function |
| --- | --- | --- |
| GET | `/health` | Database health |
| POST | `/login`, `/logout`, `/password` | Session and account password management |
| GET | `/studio` | Catalog and scoped progress |
| POST | `/courses` | Publish course |
| GET, POST | `/author/{cid}` | Read and revise owned, unenrolled course |
| POST | `/courses/{cid}/enroll` | Enroll, optionally confirm sandbox checkout |
| POST | `/courses/{cid}/complete` | Complete the next lesson |
| POST | `/courses/{cid}/attempt` | Attempt quiz with optional idempotency key |
| POST | `/courses/{cid}/submit` | Submit assignment |
| POST | `/courses/{cid}/grade` | Authorized rubric grading |
| POST | `/policy` | Configure enrollment and assessment policies |
| GET | `/insights` | Scoped learning analytics |
| POST | `/tutor`, `/feedback` | Tutor and response feedback |
| POST | `/coach`, `/decision` | Propose and review a study plan |
| GET | `/messages` | Inbox and review queue |
| GET, POST | `/resources/{cid}` | List or publish authorized resources |
| GET | `/file/{id}` | Download protected resource |
| POST | `/calendar` | Obtain ICS deadline event |
| GET | `/deliveries` | Own sandbox email deliveries |
| POST | `/mcp` | Constrained JSON-RPC tool interface |
| POST | `/webhooks/payment` | Signed sandbox event notification |
| GET | `/metrics` | Administrator operational measures |

Session-based endpoints use an HTTP-only `edu` cookie. JSON POST operations require `X-Edu: 1`, except the signed sandbox webhook, which authenticates `X-Sandbox-Signature` with an HMAC and a fresh timestamp. Login is rate limited to 30 requests per minute, while tutoring is limited to 20 requests per minute. These are basic per-IP limits.

The internal FastAPI service exposes `GET /health`, `POST /report`, `POST /ask` and its generated OpenAPI specification. Report and ask routes require the private service key. They are not published on a host port.

```cmd
curl.exe -fsS http://localhost:3400/api/v1/health
```

Expected response:

```json
{"ok":true}
```

Regenerate contract files after intentional endpoint changes:

```cmd
python scripts\contracts.py
```

## Testing and evidence

### Verified assessment release

| Verification | Recorded result |
| --- | --- |
| Node.js API and migration tests | **14 passed, 0 failed** |
| Python analytics, ingestion and tutor tests | **11 passed, 0 failed** |
| Next.js production build | Passed |
| Playwright browser journey | Passed, including mobile certificate |
| Dependency vulnerability audit | 0 known npm vulnerabilities reported during development |
| Docker services | 6 running; five services with health checks healthy |
| Database restoration | 3 courses, 1 enrollment, 3 quiz versions restored |
| Redis and API | PONG and health OK |
| Mock provider outage exercise | 1 targeted test passed; 10 deselected |
| GitHub Actions | Run #1 passed all steps |
| Public HTTPS health check | Passed on 19 December 2026 |

The Node tests use an isolated PGlite database and do not modify the live learner database. Native PostgreSQL was exercised during Docker startup, additive migration and the separate restore drill. The Python suite uses deterministic excerpt/mock modes. The browser workflow was verified with isolated demonstration data and in CI on a fresh Compose stack.

### Execute grouped tests without rebuilding

With the existing EduSphere containers running:

```cmd
docker compose exec -T api npm test
docker compose exec -T analytics python -m pytest -q -p no:cacheprovider
docker compose exec -T redis redis-cli ping
```

For local source development without using containers for tests:

```cmd
npm ci
npm test
npm run build
python -m pip install -r analytics\requirements.txt
cd analytics
python -m pytest -q
cd ..
```

The browser test creates an enrollment, quiz attempt and graded assignment. Execute `tests/browser.py` only on a **fresh synthetic stack** with initial shared seed credentials, such as a clean CI environment. It should not be run against the deployed instance with rotated passwords or an already-progressed course.

### Evidence locations

| File | Evidence |
| --- | --- |
| [verification/node03.txt](verification/node03.txt) | Development Node regression |
| [verification/python03.txt](verification/python03.txt) | Development Python regression |
| [verification/build03.txt](verification/build03.txt) | Production build |
| [verification/browser03.txt](verification/browser03.txt) | Verified browser workflow |
| [verification/audit03.json](verification/audit03.json) | Dependency audit |
| `evidence/batch03_containers.txt` | Local container status |
| `evidence/batch03_node.txt`, `batch03_python.txt` | Local Docker tests |
| `evidence/batch03_integrity.txt`, `batch03_restore.txt` | Database and recovery evidence |
| `evidence/batch03_incident.txt`, `batch03_worker.txt` | Targeted outage test and worker log |

The development verification directory is committed with the implementation. The local evidence directory is generated by the Windows scripts and ignored by Git. GitHub Actions also uploads the CI evidence artifact.

## CI/CD and deployment

### Automated quality workflow

[.github/workflows/quality.yml](.github/workflows/quality.yml) runs on pushes and pull requests. The verified run performed dependency installation, Node regression, production build, Python regression, npm audit, API contract drift check, Docker Compose build/start, health verification, Playwright browser regression, artifact upload and cleanup.

The repo's [Actions tab](https://github.com/lakshya85664/EduSphere/actions) shows subsequent runs. Branch-protection and formal review procedures are described in [GOVERNANCE.md](docs/GOVERNANCE.md); they are not claimed as configured.

### Temporary public HTTPS demonstration

Before publishing a fresh synthetic demo, run the one-time password rotation script and enter the original seed password privately.

```cmd
python scripts\public_demo.py
```

This changes the five accounts to distinct passwords and writes the generated values to the ignored `backups/public-demo-credentials.json`. Do not rerun it for an already rotated database. If users need a password change, use Account settings.

Enable HTTPS-only session cookies before creating the tunnel. For a persistent deployment configuration, set `SECURE_COOKIE=true` in the private .env file. In the CMD session, the following also overrides the Compose setting:

```cmd
set SECURE_COOKIE=true
docker compose up -d --no-deps --force-recreate --wait api
```

Launch ngrok in another terminal:

```cmd
ngrok http 3400
```

Use the supplied HTTPS forwarding origin. The previously verified origin was:

```cmd
python scripts\https_check.py https://quartered-justifier-alone.ngrok-free.dev
```

Expected verification output is `HTTPS PASS` followed by the origin. This checks the health response over verified HTTPS; it does not establish permanent cloud availability. Keep the tunnel and Docker services active for a demonstration. For local-only HTTP, set `SECURE_COOKIE=false` in the private configuration and recreate the API.

## Recovery and incident response

### Backup and restore

The upgrade script creates a PostgreSQL custom-format dump under ignored `backups/`. `finalize.cmd` takes a new snapshot and restores it into a separate temporary database, then checks course, enrollment and quiz-version counts. On success it removes only the temporary drill database. If restoration fails it retains that temporary database for investigation.

```cmd
finalize.cmd
```

Run this against an existing installation with its PostgreSQL container running. It includes the upgrade and Docker rebuild; routine restarts do not require it.

### AI outage drill and graceful degradation

```cmd
docker compose exec -T analytics python -m pytest -q -k mock_outage -p no:cacheprovider
```

The test validates initial mock response, injected model failure, excerpt fallback, instructor support message/feature disable and report availability. In a real incident, inspect Operations metrics and service logs, switch to offline excerpt mode or disable the tutor, and then rerun the evaluation suite before re-enabling external model calls.

Detailed runbooks are in [ARCHITECTURE.md](docs/ARCHITECTURE.md) and [INCIDENT.md](docs/INCIDENT.md).

## Assessment coverage

The following mapping reports the verified prototype scope. It supersedes earlier batch-specific pending status notes in historical documentation.

| No. | Assessment | Implementation / evidence |
| ---: | --- | --- |
| 01 | LMS learner and author frontend | Interactive learner/staff views and browser verification |
| 02 | LMS backend APIs | Express route validation, session authentication and scoped actions |
| 03 | Learning data model | PostgreSQL schema, revision and knowledge snapshots, additive migration |
| 04 | Learning authorization | Role, ownership, tenant and enrollment filters with negative tests |
| 05 | Python grading and content utilities | CSV, rubric, metadata, certificate and sparse-ingestion checks |
| 06 | FastAPI learning analytics | Progress and risk reports, grounded tutor and fallback |
| 07 | Progress and assessment engine | Sequential completion, eligibility, replay protection, grading and approval |
| 08 | EdTech integrations | Local video, protected text files, ICS, payment/email sandbox and constrained tools |
| 09 | Docker LMS environment | Six services running locally and successful CI startup |
| 10 | Git and course-content governance | Versioned source/prompts and course revision history; formal approval unverified |
| 11 | LMS CI/CD | Verified GitHub Actions workflow |
| 12 | Learning workflow testing | 14 Node and 11 Python tests, browser regression and local recovery evidence |
| 13 | LMS API documentation | OpenAPI, Postman, architecture and tool definitions |
| 14 | LMS deployment | Temporary public HTTPS health verification; managed hosting not established |
| 15 | LMS incident simulation | Controlled model outage, fallback, duplicate handling and database restore drill |

The AI engineering extensions are incorporated in the relevant implementation areas. The initial requirements and limitations are documented in [REQUIREMENTS.md](docs/REQUIREMENTS.md).

## Project structure

```text
EduSphere/
  app/                      Next.js application and styling
  api/
    app.mjs                 Express routes and learning transactions
    schema.sql              PostgreSQL schema and additive migrations
    seed.mjs                Synthetic users and course samples
    server.mjs              API bootstrap and database pool
    learning.mjs            Reports, tutor, coaching and review
    extensions.mjs          Course revision, resources, metrics, passwords
    tools.mjs               Scoped tools and JSON-RPC endpoint
    webhook.mjs             Signed sandbox notification
    deliver.mjs             Transactional delivery logic
    worker.mjs              Background outbox consumer
  analytics/
    main.py                 FastAPI report and tutor
    pipeline.py             Sparse-feature ingestion
    test_learning.py        Python regression suite
    eval_cases.json         Versioned deterministic evaluation cases
    prompt_versions.json    Versioned prompt definitions
    requirements.txt        Python dependencies
  public/video.mp4          Original synthetic learning clip
  tests/                    API, migrations and Playwright checks
  docs/                     Architecture, governance, incident and contracts
  scripts/                  Contract generation, HTTPS check, credential rotation
  verification/             Committed development verification outputs
  .github/workflows/        Automated quality workflow
  compose.yaml              Six-service Docker environment
  Dockerfile                Multi-stage Node images
  setup.py                  Local credential bootstrap
  start.cmd                 Fresh startup and isolated Node tests
  upgrade.cmd               Backup and upgraded service verification
  finalize.cmd              Local release and recovery verification
  .env.example              Configuration placeholders
  README.md                 Release documentation
```

## Security and limitations

### Implemented safeguards

- Salted scrypt-based password hashing and hashed session tokens with eight-hour expiry and revocation on logout.
- HTTP-only, SameSite-strict cookies and configurable HTTPS Secure flag.
- Server-side Zod and Pydantic validation, scoped resource checks and parameterized SQL.
- Dedicated bounded read-only tool definitions; the tutor cannot grade students or execute an arbitrary shell or URL.
- Prompt injection screening, provider timeouts, bounded model concurrency and validated evidence with fallback.
- HMAC signature and timestamp checks for sandbox payment events.
- Isolated Compose service networking and private credential/backup files excluded from Git.

### Prototype limitations

- Synthetic users and course examples only; public registration and real multi-organization administration are outside the verified scope.
- Each course uses a single-topic/simple-quiz structure and text assignments. Existing enrolled course content is protected from edits.
- Local DB-backed resource files, synthetic video, mock payment and local email delivery do not demonstrate live third-party provider operations.
- Sparse lexical retrieval does not include semantic embeddings. Prompt screening is defense in depth, and evidence validation cannot guarantee correctness of every generated statement.
- External hosted-model calls, full MCP compatibility, automatic production alerts, managed object storage and continuous cloud deployment remain unverified.
- The dependency audit reflects the verification date and does not guarantee future absence of vulnerabilities.
- The public demo must use synthetic material only, distinct role passwords and HTTPS. Keep credentials and backups private.

---

Developed by **Lakshya Paliwal** as Project 05 of the Technical Skills Evaluation.

The final PDF report and VS Code-only Loom walkthrough accompany the release submission.
