# Frontend handoff for the evening merge

Delivery branch: `frontend/student-foundation`, based on incoming commit `4c1c72c`.

## Included

- Integrated the incoming persistent experiences API/client changes without losing the multilingual homepage or local 42 sign-in placeholder.
- Fixed committed conflict markers and the undefined `setPreview` handler in App.jsx.
- Renamed the incoming Windows-incompatible report path to `BACKEND_REPORT_2026-10-13.md`, preserving its contents in a separate commit.
- Guest preview remains local sample data. Signed-in students use GET/POST `/api/profiles/experiences/`; non-student accounts keep the labeled preview.
- Added loading, retry, empty and localized form-error states. Failed submissions preserve input. Pending submissions cannot be repeated or dismissed with Escape.
- Real experiences retain anonymous posting. Comments/reactions on real records are disabled because no persistence endpoints exist; preview interactions remain available for guests.
- Restored sessions wait before choosing the workspace mode. Blocked browser storage no longer breaks login/logout. Concurrent expired requests share one refresh; rejected refresh tokens are cleared.
- Offers and applications remain visibly labeled previews. The 42 sign-in button remains disabled pending the backend OAuth flow.

## Verification on 22 October

- 17 Node tests passed: API authentication, experience payloads, token refresh concurrency, invalid sessions, blocked storage, translation coverage and preview data behavior.
- Vite production build passed using Node 24.19.0.
- Oxlint command exited successfully; git diff whitespace check passed.
- Headless Chromium checks passed: guest preview makes no experiences API calls; login; list failure/retry; form failure preserves input; pending submission/Escape handling; anonymous POST; reload/session restoration; logout; English/French/Arabic at 1440, 390 and 320 pixels; no browser runtime errors.
- Browser API responses were mocked. This is frontend verification, not proof that the combined backend/worker/database deployment works. Backend tests and the real Docker stack were not run during this preparation.

## Merge checklist for tonight

1. Preserve this branch's App/Home/locale/profile/experience work when reconciling the team integration branch. Do not replace the frontend directory wholesale with the AI branch.
2. Install `django-filter`, preserve migrations `profiles.0003_studentprofile_cv_embedding` and `profiles.0004_experience`, and apply migrations on the agreed database.
3. Keep the auth and profile routes mounted, including `/api/profiles/experiences/`. The inspected AI branch's active core URL configuration omits profile routes; recommendations and chatbot routes are commented out there.
4. Against the real merged backend, register/login, open experiences, create named and anonymous stories, reload, and verify another student can see them. Check empty/error states, session expiry, profile/CV upload and logout. Verify unauthenticated/non-student callers are denied by the server.
5. Confirm anonymous author protection on API responses, not only in the UI. Agree the session-storage policy with the auth owner; the incoming localStorage approach is preserved here.
6. Run the combined backend tests, frontend tests/build/lint, and pipeline. CI configuration commits alone do not establish a green deployment.
7. Agree offers/applications, comments/reactions, OAuth and AI response contracts before wiring those remaining features.

## Reproduce frontend checks

From `frontend/project_app`, use a supported Node version (Node 24 was used here):

```sh
npm test
npm run lint
npm run build
```

Browser smoke check: start Vite on port 5187, then run `node tools/frontend-merge-smoke.cjs` from the repository root with Playwright available. `PLAYWRIGHT_MODULE` can point to an installed Playwright package; `PLAYWRIGHT_BROWSERS_PATH` can point to its browser cache. The smoke check uses isolated browser state and mocked API responses.

