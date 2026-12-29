# Recruiter registration and administrator approval

Frontend aligned on 25 November 2026 with team commit `7a0ec55` (also included in remote AI_part and frontend/admin).

- Public registration: POST `/api/auth/register/` with username, email, password, company_name and fixed role `CEO`. No automatic login. The response echoes username/email; it does not include a request status.
- Pending administrator queue: GET `/api/admin/recruiters/inactive/?page=1`, using the paginated `results`, `next`, `previous` response.
- Approval: POST `/api/admin/recruiters/{user_id}/approve/`, no request body. Success requires returned `user.is_active` and `user.verified`. An `email_sent:false` result displays approval success with an email-failure notice.
- The backend has no rejection endpoint, review-note storage or approved/rejected request-history list. These controls are not offered.
- The approval confirmation prevents duplicate submission. After an uncertain failure, close and refresh the queue before trying again.

Recruiter submission and the admin queue are enabled by default. The local backend now includes the team’s recruiter registration and approval code from `7a0ec55`; no feature flag is needed. Registration creates an inactive CEO account and a company profile. Approval activates it. No database schema changes are required.

Frontend visibility is not an authorization control. Backend permissions, account activation and verification remain authoritative. Student registration and administrator-created recruiters retain their existing flows.

Validation: API contract tests cover fixed-role registration, authenticated pagination and approval, email failure and already-approved errors. `tools/frontend-contracts-smoke.cjs` checks the enabled flow using synthetic responses only. Live SMTP, registration and approval require the updated backend and have not been exercised here.

Follow-up validation: `tools/test_recruiter_flow.py` checks actual Django registration, admin queue, approval and authentication with an in-memory database, including permission denial, duplicate signup, invalid roles/company, email failure and student registration. Browser checks verify that the default build enables the form and submits it without signing in automatically.
