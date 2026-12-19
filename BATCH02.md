# EduSphere • Batch 02 upgrade

Keep the original .env and PostgreSQL volume. From the running Batch 01 project, run upgrade.cmd after extracting the archive over the project. This creates a private pg_dump, checks its table of contents, builds the updated containers, waits for health, runs tests and queries live counts. This is not a restore drill. For a fresh install use start.cmd instead. Only localhost:3400 is published. Do not expose the shared demo credentials publicly.

## Try the new features

- Open Python foundations as the enrolled learner. Ask about variables, request a study plan and check Insights. The first unlocked lesson is available before marking it complete.
- Sign out via the account name. As assessor, open Inbox to approve or decline. Review work accepts accuracy out of 70 and clarity out of 30. The grade and feedback are added to the learner inbox. Regrading appends a history record.
- As instructor open a course via Catalog. Set an earlier course as prerequisite, a UTC deadline or simulated checkout. Prerequisites and checkout apply to new enrollments only. The deadline applies to quiz attempts and assignment submission. Existing grades remain reviewable.
- Risk flags reflect zero completed lessons, two or more unsuccessful attempts without a pass, or a grade below 60. Progress measures lessons. Completion also requires a passed quiz and passing assignment. Redis caches reports by input hash for 60 seconds. PostgreSQL remains authoritative.

## Scope and evidence

Read verification/ for the development run. The browser used Next production mode, Express, PGlite and FastAPI with no provider key. Sandbox network interface discovery was bypassed for Next startup. Tests use isolated data. Do not run the fresh-data browser script against an in-progress course.

Local retrieval ranks unlocked lessons by sparse word-count cosine similarity. Excerpts and abstentions work without credentials. Optional OPENAI_API_KEY in .env enables a provider call sending the matched lesson and question externally. Use synthetic content only. This path is unverified. Study plans use deterministic rules with a persisted pending decision and one atomic inbox delivery. Checkout only simulates confirmation and a receipt. CSV, assignment metadata and certificate preparation are standalone utilities. Course rows remain canonical with learning unit and initial quiz version snapshots. Multiple version editing is pending.

Further work includes full content management, object storage, streaming, email/calendar and payment provider sandbox integrations, asynchronous recovery, model evaluation, semantic embeddings, agent tools and MCP, production authentication, CI, OpenAPI/Postman, deployment, incident drills and final submission documentation. The Batch 01 README describes the original baseline. Use this guide for updated behavior.
