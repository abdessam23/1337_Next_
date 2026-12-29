# Frontend delivery status — 25 November 2026

This supersedes the earlier frame checklist for features listed below. Working checkout: `new_trancendence/ft_transcendence`, branch `integration/student-chatbot`. Existing local work is preserved; nothing has been committed or pushed.

## Completed in this delivery

- Recruiter signup remains enabled, validates password confirmation and submits a fixed CEO role. Admin approval and email-failure feedback are connected.
- Student reviews support text search across title, company and content, with empty/reset states. Anonymous authors are excluded from search.
- Recruiter applicants support name/offer search alongside the existing status and offer filters.
- Reports now use the team's new backend and show totals, all/pending/resolved/dismissed views, reporter and reported-user identities, item type, search, sorting and ten-row pagination. The frame's Hide content action replaces permanent deletion in the UI; confirmation, cancel, failure and retry states are present.
- Hiding content resolves its report, records an audit event and excludes the content from public lists, chatbot retrieval and offer recommendations.
- Administrator user details include change reasons and paginated audit history scoped to the selected user; directory rows show Active/Suspended status.
- New messages are localized in English, French and Arabic. Report tables scroll within their container on narrow screens; the document itself does not overflow in tested RTL layouts.

## Backend integration

The report changes from team commit `4c8ec5d` are integrated without replacing local recruiter/auth work. Added the combined queue and hide endpoints required by the frames. Fixed a cached-related-object error in the team's delete-report handler discovered by its tests.

Migrations merge the existing migration branches, create the new report schema and copy legacy adminpanel reports, preserving originals, timestamps, status and moderator notes. The admin overview now counts the new pending reports. The migration chain was tested on a fresh SQLite database and applied successfully to the running local MySQL backend.

## Verification

- 45 frontend unit/contract/catalog tests passed.
- 50 backend report, permission, audit and legacy-report migration tests passed with real migrations on an isolated SQLite test database.
- Production build passed with the supported bundled Node runtime.
- Browser fixtures passed signup/password mismatch, approval/email failure, report hide/cancel/status/search, queue failure/retry, review search/reset, applicant search and audit refresh.
- Arabic RTL checks passed at 1280, 390 and 320 pixels.
- Restarted the stale local frontend container and repeated the signup/approval/report browser fixture checks successfully against port 5173.
- No live invitations or report mutations were sent. The local database had no reports or staff administrator when checked; authenticated real-account acceptance remains outstanding.

## Still outside the completed frontend/API scope

The following are not complete and should not be represented as delivered:

1. Student application creation/list/detail/status history and saved offers require student-owned APIs. The current backend exposes recruiter application APIs only.
2. Structured personal details, education, work history, editable skills, CV processing status and profile-completion rules require profile model/API extensions.
3. Review categories, likes and comments require backend support.
4. Friends, messages and presence require their service/API implementation. Recruiter messaging remains explicitly unavailable.
5. Extended offer metadata (type, work arrangement, salary, requirements/skills editors) needs an agreed write contract.
6. Privacy/Terms content and the final scope of settings/equal-employment fields need product decisions.

The current source contains genuine incomplete states for these features; this delivery does not replace them with fake successful actions.

## Repeat validation

From `frontend/project_app`: `npm test` and `npm run build -- --configLoader runner`.

From the checkout root: run `tools/test_reports_flow.py` with the project's Python environment. It uses a disposable in-memory test database.

With Vite running on port 5197, run `tools/frontend-contracts-smoke.cjs` and `tools/frontend-delivery-smoke.cjs` with Playwright. `ADMIN_TEST_URL`, `PLAYWRIGHT_MODULE` and `PLAYWRIGHT_BROWSERS_PATH` can select an existing runtime. Browser API responses are fixtures.
