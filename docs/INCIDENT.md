# Incident exercise — model outage

Scenario: mock provider returns a failure during a tutor question.
Impact: generated tutoring response unavailable. The student can continue lessons, assessments, and human review. No grade/approval mutation is reachable from the tutor.
Exercise: analytics/test_learning.py::test_mock_outage first checks a successful mock response, sets MOCK_OUTAGE, checks excerpt fallback, disables tutor, and verifies report availability. The Node suite independently checks unauthorized tool requests, duplicate approvals, attempt replay and migration preservation.
Root cause in this controlled scenario is injected provider failure. Fallback uses approved lesson text. Production response: inspect Operations for fallback count and latency, disable the provider feature, review audit metadata, restore default excerpt mode and run the evaluation suite before reenabling a provider.
The incident test is automated and deterministic. It is not evidence of an actual external outage. A native PostgreSQL backup restoration drill is run by finalize.cmd and recorded separately. The live model path and public tunnel remain unverified until local deployment.
