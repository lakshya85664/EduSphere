# EduSphere • Project 05 • Batch 01
Local educational prototype using synthetic users. Run from Windows CMD with Docker Desktop running, Python 3 and port 3400 free.

    start.cmd

Open http://localhost:3400 and choose an account. Use the generated DEMO_PASSWORD in .env for all five local accounts. Never publish this shared demo or commit .env. Existing accounts retain their original password. Keep .env when restarting. Stop with docker compose stop and resume with docker compose start. Use start.cmd after source changes.

## Walkthrough on a fresh database

1. Sign in as learner. Explore Python foundations, enroll and complete both lessons. Choose 7. Submit an explanation of items[-1].
2. Click the account name to sign out. Select assessor, open Review work and grade the response with feedback.
3. Return as learner. Open Python foundations to print the certificate. A regrade below 60 removes it from the application. Previously printed copies cannot be withdrawn.
4. Choose instructor, author or administrator to publish a new course with a topic, lesson lines, a single three-option question and a text assignment. Administrators can see aggregate enrollment counts and the grading queue.

## Boundaries and tests

Next.js App Router, TypeScript, Tailwind and TanStack Query use the same-origin /api/v1 proxy. Express owns all writes. PostgreSQL 16 is internal to Compose. Parameterized pg queries allow explicit enrollment row locking to serialize progression and attempts. Enrollment is retry-safe. A quiz permits three attempts and closes on success. A single submission follows success. Session tokens are hashed, expire after eight hours and are revoked on logout. The custom request header and strict same-site cookie are intended for local use.

The evidence folder records the development run. npm ci, npm test and npm run build require Node 24. The four ordered Supertest checks share an isolated PGlite database. The browser run used the production Next build, Express and PGlite with Chromium. The sandbox required a temporary network-interface discovery workaround for Next startup. Compose and native PostgreSQL were not run in that environment. start.cmd checks the live proxy and database connectivity and repeats isolated tests. It does not run the browser test.

Optional browser test on a fresh Compose database only (creates a graded submission). Install Playwright with python -m pip install playwright and python -m playwright install chromium. Set DEMO_PASSWORD in the terminal from .env then run python tests/browser.py. Do not use personal data.

## Remaining assessment work

This is partial work on 01–04, 07, 09 and 12. Current limits include one topic and quiz question per course, create-only course publishing, text-only submissions, fixed demo identities and no detailed learner reporting. Before public hosting replace shared accounts, harden authentication and configure HTTPS.

Batch 02 covers normalized content and assessment versions, prerequisites, deadlines, rubrics, more management and reporting controls, the FastAPI utilities and analytics, integrations, Redis jobs, notifications, AI retrieval and approval workflows. Batch 03 covers remaining tests, governance, CI/CD, OpenAPI and Postman, hosting, backups, monitoring, incident drills and submission evidence. No external integrations or hosting are claimed.

## Current version

See BATCH03.md for installation and current operational guidance. Earlier walkthroughs describe the original batch and are historical. See docs/REQUIREMENTS.md for scope and remaining proof.
