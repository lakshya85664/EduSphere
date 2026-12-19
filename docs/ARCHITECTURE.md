# EduSphere architecture and operations

## Topology

Browser → Next.js (port 3400 bound to loopback) → Express → PostgreSQL.
Express → FastAPI over private Compose DNS; Redis caches computed reports for 60 seconds.
Worker consumes the PostgreSQL transactional outbox. It inserts sandbox deliveries and updates job state in one transaction. Transient database faults retry on the next poll, and oversized payloads enter failed state. No actual email, payment or calendar service is contacted.

PostgreSQL owns course, enrollment, account, session, quiz, progress, grading, knowledge, approval, resource and delivery state. Analytics owns computation and model calls. No course grade or money mutation is exposed as a tool. The video is an original synthetic static clip; text resources use database bytea as a local object-storage substitute to avoid a separate storage dependency. Calendar events are downloaded as ICS files. Paid enrollments produce mock receipts; a timestamped HMAC webhook confirms only existing receipts with unique event IDs.

## Course integrity

Course rows are canonical for the current revision, with normalized lesson units and versioned quiz snapshots. Revisions are permitted only before enrollment; use a new course for existing cohorts. Course-level shared locks prevent simultaneous edits/enrollments. Enrollment-level row locks serialize progression and quiz attempts. User-supplied UUID keys allow safe attempt retries; reuse with a different answer fails. Learners cannot bypass enrollment, unlock order, quiz pass or submission checks. Staff grade authorized submissions, append rubric history and issue/revoke certificates atomically. Existing printed certificates are not revocable. Database migrations are additive and tested against the first batch.

## AI data and permissions

Demo tenant is the default; tenant metadata and filters protect scoped catalog, tool and retrieval access. Demo accounts are provisioned locally; administration across real organizations and user registration are outside this prototype. A knowledge snapshot records tenant, scope, revision, revocation, source and sparse vector feature version. A short lesson is a chunk. The Python ingestion helper validates, normalizes and deduplicates sample text and computes sparse word-count vectors. Retrieval computes cosine similarity on selected eligible chunks in Python; no semantic embedding provider or pgvector is required for this small dataset. Revisions revoke older chunks. The service receives only content from the current course and unlocked lesson positions; never credentials or answer keys. Source indices map back to actual lesson positions.

The tutor supports excerpt (default), mock and configurable OpenAI-compatible modes. When configured to call an external provider, only synthetic lesson material should be submitted. Its structured answer includes evidence which must be a substring of the lesson, though this does not guarantee every generated claim is supported. Basic injection screening is defense in depth, not a comprehensive guarantee. UI renders plain text. No tool capable of data export, shell, arbitrary URLs or SQL exists. A tutor failure falls back to excerpts or an availability message; course progression remains usable.

Request → authenticated course scope → retrieval → optional provider draft → validate source/output → display with source and feedback.
Study-plan agent → read_progress → read_assessment → validated deterministic suggestion → persisted pending checkpoint → authorized reviewer approves/declines once → inbox delivery. Read-only tools share a constrained tool implementation exposed via authenticated JSON-RPC MCP subset. Client retains session cookie and sends X-Edu on POST. Supports initialize, initialized notification, tools/list and tools/call. Does not implement streaming/SSE or remote MCP client compatibility testing.

## Reliability and security

- Service secrets in private .env, never in Git. API auth cookie is HTTP-only with strict SameSite; secure flag is enabled for HTTPS-only demonstration. Login and tutor have basic per-IP rate limits. Public deployment needs distinct demo passwords, HTTPS and no sensitive data.
- The provider/model, prompt version, feature flag and outage simulation are environment-driven. Four concurrent provider requests, eight-hour sessions, bounded provider retry and timeout. Prompt and audit metadata avoid raw question logging. Model cost is tracked by token count only; actual billing depends on the chosen provider.
- Metrics available to administrator in Operations (requests, mean latency, tokens, fallback count, tool steps, queue status). Suggested investigation thresholds: mean latency > 2 seconds, fallback > 20% after at least 10 requests, failed jobs > 0. Set token budget per deployment according to provider costs; no automatic billing alarm configured.
- Rollback prompt version to tutor-v1, set TUTOR_ENABLED=0 during incident, or use TUTOR_PROVIDER=excerpt. Restart analytics after .env changes: docker compose up -d --force-recreate analytics. Insecure direct app HTTP should stay loopback.
- Backup before each upgrade and test restore into a separate randomly named database. Retain dumps privately, rotate and delete according to local policy. Audit and course data retained until local administrative deletion.
