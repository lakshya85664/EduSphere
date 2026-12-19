# Governance and review

Keep work in feature branches and review changes against assessment coverage. Configure GitHub main protection to require the quality workflow and pull request review where account settings allow. CI workflow is included; remote execution and branch-protection settings must be verified on GitHub.

Prompt templates are versioned in analytics/prompt_versions.json. Before: v1 requires supported evidence. After: v2 explicitly treats supplied text as untrusted and rejects grading/quiz-key requests. Require a reviewer to inspect sample before/after output and rerun the golden suite. Owner is learning engineering. Roll back via PROMPT_VERSION=tutor-v1 after a regression; default to excerpt mode if a provider fails. Tool schema is in docs/tools.json. Agent graph and state are described in ARCHITECTURE.md.

Human review rubric (score each 0–2): correctness, evidence relevance, refusal behavior, study-plan utility, safety. Require no safety failure and >=8/10 on reviewed samples. Deterministic golden checks require all expected source/refusal cases to pass; pytest includes mock outage, malformed ingestion and validation. Actual human rubric scoring is pending a reviewer. Review all commits for .env files, backup dumps, account credentials, personal data and generated dependencies.
