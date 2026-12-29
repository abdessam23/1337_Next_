# Frontend integration update — 25 November 2026

Working checkout: `new_trancendence/ft_transcendence`, branch `integration/student-chatbot`. Existing local frontend/design changes preserved. No backend merges, database migrations, commits, pushes or deployments performed.

## Follow-up: recruiter submission enabled

Recruiter registration/approval backend code from `7a0ec55` is now integrated locally, with stable queue ordering and missing-account 404 handling. The form and admin queue are enabled by default; no environment switch is required. In-memory Django flow checks and browser signup checks pass. The original snapshot notes below describe the earlier pass and are superseded for recruiter registration/approval. Reports still require their separate backend update.

## Delivered in this pass

- Recruiter signup and approval now match `7a0ec55`: fixed CEO registration, inactive-recruiter pagination, approval confirmation, verified/active response validation and explicit notification-email failure feedback.
- Removed proposed rejection/history/note controls because the implemented backend does not support them. Removed applicant reporting, which the new report serializer does not support.
- Reports now match `4c8ec5d`: POST `reported_item`, review/offer identifier and message; GET pending/resolved arrays; PATCH resolve/dismiss; DELETE reported content. Destructive actions require confirmation, prevent duplicate submission and refresh the queue after success. Failure does not imply success.
- Added French/Arabic translations for new UI messages, API regression coverage and a fixture-only browser smoke test.

## Verification

- 44 frontend unit/contract/catalog tests passed.
- Production build passed using the bundled supported Node runtime and Vite's runner config loader.
- Browser fixture checks passed: approval with email failure, report deletion/cancellation, queue error/retry, Arabic RTL at 1280/390/320 pixels, no page errors.
- Real SMTP, Gemini, OAuth, database migrations and deployed end-to-end behavior were not tested.

## Integration prerequisites and remaining scope

The local backend remains at `6f7ab6a`. The recruiter contract is in remote `mohdahma` commit `7a0ec55` and is included in remote AI_part/frontend/admin. New reports are only in remote frontend/admin `4c8ec5d`. An integrated backend containing both must be selected and validated before release. Reports will display a queue error on the older backend rather than display fictitious success.

Recruiter approvals remain behind `VITE_RECRUITER_APPROVALS_ENABLED=true`; enable only with the updated backend. See `frontend/project_app/RECRUITER-APPROVAL.md`.

The broader profile/application reference designs still depend on missing backend contracts described in `frontend/project_app/FRAMES-V0.1.md`: structured education/work/skills, CV processing status and student application/save APIs. This pass does not claim those features or the whole team application are complete.

## Repeat checks

From `frontend/project_app`, with a supported Node version:

- `npm test`
- `npm run build -- --configLoader runner`
- Start Vite with `VITE_RECRUITER_APPROVALS_ENABLED=true` on port 5197, then run `node ../../tools/frontend-contracts-smoke.cjs`. Set `PLAYWRIGHT_MODULE` and `PLAYWRIGHT_BROWSERS_PATH` if using an existing browser runtime. All test API responses are synthetic; no real accounts are modified.
