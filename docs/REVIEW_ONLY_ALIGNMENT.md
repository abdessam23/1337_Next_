# Review-only frontend alignment — 5 November 2026

## Repository baseline

Fetched `AHMED0606/ft_transcendence` on 5 November 2026 via its configured Git remote (the GitHub connector returned 404). Fast-forwarded this checkout's `frontend/admin` branch to `7efdd46`, retaining the local Docker volume/permissions changes and untracked design assets. The autostash remains as a backup of those pre-existing tracked changes.

Relevant backend commit: `fdd8821` (4 November), which removes categories from student posts. Also inspected `AI_part` at `9ee5825`; its profiles implementation matches `frontend/admin`. AI-specific changes were not merged into this frontend branch.

## Implemented contract

- UI: **Reviews**, with `#reviews` navigation. Existing `#experiences` links still open reviews.
- Backend URL remains `GET/POST /api/profiles/experiences/`.
- Access: authenticated students only, matching `IsStudent`.
- POST fields: `title` (required, max 120), `content` (required, max 4000), `company` (optional, max 80), `is_anonymous` (boolean).
- Responses display `author`, `title`, `content`, optional company, anonymity, and `created_at`. The backend supplies anonymous author text and filters out hidden/removed records.
- No category selector/filter/badge, ratings, comments, reactions, or simulated review creation. The API client explicitly excludes unsupported write fields.
- Removed the student workspace's sample application tracker. Public offers remain connected to the existing offers endpoint.
- Updated home navigation/copy and review messages in English, French, and Arabic. Removed unused categorized post fixtures.

The team backend and admin work was retained. Two upstream frontend integration problems needed repair: committed CSS conflict markers prevented production builds, and a duplicate OAuth handler overrode the existing validated-token implementation. Added translations for upstream password-reset labels to satisfy the existing catalog checks.

## Validation

- All 24 existing frontend tests pass, including the updated API contract test: the legacy backend URL is retained, anonymity is preserved, and category/rating/tag fields are excluded from POST requests.
- Vite production build passes using bundled Node 24.
- Chromium checks pass for list/create, exact payload, anonymous publishing, failed-submit retry with draft preservation, list error/retry/empty states, guest access restrictions, legacy links, and English/French/Arabic layouts at 1440, 390, and 320 pixels. No browser runtime errors.
- Browser checks use mocked HTTP responses based on the inspected backend source. Live database integration and migrations were not executed.

Changes are local and have not been pushed.

## Team feedback follow-up — 5 November 2026

Restored the Applications sidebar link and `#applications` route. The page explicitly states that applications are not available yet because the inspected backend has no application-tracking endpoint; no fictional records are shown. Added navbar sign-out to Home and all student pages, using the existing shared logout function. Account, admin, and recruiter navbar sign-out remain available. Header controls wrap on narrow screens.

Validation: all 24 frontend tests and production build pass. Chromium checks with mocked APIs verify Applications navigation, logout/token removal on Home, Reviews, Offers, Applications, Account, Admin, and Recruiter screens, and EN/FR/AR layouts at 390/320 pixels.
