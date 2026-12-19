# EduSphere — Batch 03

Upgrade from the running Batch 02 project by extracting the archive over EduSphere and executing finalize.cmd in Windows CMD. The script backs up first, creates the new worker, applies schema changes at API startup, runs grouped tests, restores a fresh backup into a disposable database and removes only that temporary database after successful verification. The original database, .env, and other projects remain untouched.

Open http://localhost:3400. The existing password remains unchanged. Learner: try resources, tutor and insights. Instructor: edit an unenrolled course, upload a text resource, set deadline and prerequisite. Assessor: approve a study plan, grade a submission. Administrator: inspect Operations. Account allows password change.

Development evidence is under verification/. Node tests use PGlite, Python tests use the mock/excerpt provider, and browser test runs with synthetic data. Native Docker startup and restore are verified by finalize.cmd on Windows. The video is a local synthetic mock, payment and email are simulated, and external model/provider activation remains optional. The API docs are in docs/openapi.json, Postman in docs/postman.json. The internal analytics service serves /openapi.json.

Git: first review git status and confirm .env/backups are ignored. Create local commits, configure a repository remote, and push. Observe quality workflow and configure branch protection where supported. Do not publish private credentials, backups or personal data. Deploy synthetic demo through an HTTPS tunnel after rotating the shared account credentials using scripts/public_demo.py or Account settings; set SECURE_COOKIE=true in .env and recreate only api. Then access through HTTPS, run scripts/https_check.py with the public origin and capture proof. For local HTTP use SECURE_COOKIE=false and recreate api.

The next stage is local verification, repository, HTTPS proof and final PDF/Loom. Do not claim a public deployment until the URL is verified.
