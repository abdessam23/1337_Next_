# Admin screens — 3 November 2026

The first frontend pass follows the four approved screenshots in the workspace's `frame2/admin` folder. Sign in with an existing ADMIN account: the account route opens the admin overview automatically. Direct entry: `/#admin`.

Routes: `/#admin`, `/#admin/users`, `/#admin/users/<id>`, `/#admin/recruiter`, `/#admin/moderation`.

The user directory calls the existing authenticated GET `/api/profiles/admin/users/`. It supports username/email search and role filtering. Overview counts are calculated from that directory; CEO/HR accounts are labelled Recruiter. Non-admin sessions do not request the directory. Server permission enforcement remains authoritative.

The API exposes only id, username, email and role. Account status and audit history are therefore shown as unavailable. Invitations, role/status changes, deletion and moderation need agreed backend endpoints. Their screens do not issue mutations or claim successful saves. Recruiter fields allow design review, but submission is disabled and inputs are not persisted. No sample metrics or fictional users are inserted into live screens.

This first pass is English, matching the screenshots. French and Arabic translations remain outstanding. Backend features, migrations and teammate branches were not merged or changed.

Validation: 24 frontend tests and production build passed. `tools/frontend-admin-smoke.cjs` uses mocked API responses to verify admin routing, search, disabled mutation controls, error/retry, non-admin denial and overflow at 1280, 390 and 320 pixels. Run against Vite on port 5193; PLAYWRIGHT_MODULE and PLAYWRIGHT_BROWSERS_PATH can point to an existing Playwright installation. Live backend/browser integration remains to be checked with a real administrator session.
