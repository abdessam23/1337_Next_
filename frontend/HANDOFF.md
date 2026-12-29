# Frontend handoff

## Current backend integration

On `integration/mohdahma-frontend`, the frontend is now combined with mohdahma's authentication/profile backend. The account screen supports persistent student/recruiter profile edits and student CV upload, with EN/FR/AR labels. Compose networking and startup are integrated. See [the current integration guide](../INTEGRATION.md) for setup, tests and remaining scope.

The sections below document the original frontend-only branch; statements about missing backend/networking describe that earlier baseline.

## Original frontend-only handoff

Branch: `frontend/student-foundation`, based on main `79e10cd`.

This is a frontend-only change set in the existing monorepo. All additions and changes live under `frontend/`. Backend, database, root Compose and Makefile files remain on the main baseline. Merge this branch normally after review; do not replace the entire repository or copy build output.

## Run and review in WSL

```sh
cd frontend/project_app
source ~/.nvm/nvm.sh
nvm install
nvm use
npm ci
npm run dev
```

Open the URL printed by Vite and select **Preview student workspace**. There is no need to register or run Django to inspect the preview.

Use a single operating system for dependency installation. Windows and WSL need different native packages; rerun `npm ci` after switching, preferably using separate checkouts.

## Implemented in this phase

- Earlier registration/login/account UI and API client preserved.
- Explicit, isolated student preview: experiences, offers, and applications.
- Experience categories, helpful toggle, comments, and anonymous/named post creation.
- Offer search across title/company/location/skills, type and work-arrangement filters, detail dialog.
- Add a fictional offer to a local application tracker; duplicate applications prevented.
- Application status filtering using **Pending / Accepted / Rejected** from the approved diagram. Students cannot make HR decisions.
- Keyboard-friendly native dialogs, responsive sidebar/navigation, empty states, preview notices.
- Shared button, badge, dialog and empty-state components. This is not a completed design-system module.

## Preview versus live behavior

Preview data in `src/workspace/data.js` is fictional and stored in React state. It is never sent to an API or silently substituted after API failure. Leaving preview or refreshing discards changes. Preview can be entered without authentication and is separate from the live account screen. Hash navigation supports Back/Forward while the preview is open; refreshing returns to authentication.

The retained authentication client calls `/api/auth/{register,login,me,refresh,logout}/`. Those endpoints exist on the inspected `zineb` branch, not on current main. Do not expect login to work against a fresh main backend until that backend is integrated. Auth tokens remain memory-only. Subject-required email login still needs coordination because the known API uses username login.

## DevOps integration

- `frontend/Dockerfile` uses Node 24 and a writable temporary npm cache.
- `frontend/tools/scrept.sh` installs the committed lockfile before launching Vite, instead of generating a new project at startup.
- Keep source and the lockfile; exclude `node_modules`, `dist`, and local environment files through the project `.gitignore`.
- For host development copy `project_app/.env.example` to `.env`; the default API target is `http://localhost:8000`.
- For Compose set `API_PROXY_TARGET=http://backend:8000` in the frontend environment. Root Compose currently places backend on `testnetwork` but leaves front on the default network; the DevOps owner must connect them to a shared network for this target to resolve. Root Compose was not changed here.
- Vite's proxy is development-only. Production requires HTTPS and a reverse proxy that serves the built frontend and forwards `/api` to Django.
- Current main requires local conf/secrets and database directory setup. Full Compose deployment has not been validated by this frontend phase.

## Pending decisions / backend contracts

Use the approved PDFs as the product baseline, not as proof of implemented API endpoints. Agree on pagination, validation errors, author anonymity, who can see CVs, chat eligibility, and role mapping (`HR` in the diagrams versus `CEO` in the existing model).

Future work: real experience/offer/application endpoints, profile/CV/skills, friends/chat, HR and admin interfaces, OAuth UI, RAG/recommendation interfaces, translation/RTL coverage for future screens, browser compatibility verification, Privacy Policy and Terms pages. No new module points are claimed by this preview alone.

## Verification

```sh
npm run build
npm run lint
npm test
```

API tests use mock HTTP responses. Workspace tests cover combined offer filters and duplicate-application prevention. Locale tests check catalog coverage, message parameters, UI message references, date/number formatting, and backend-error translations. These do not replace live integration tests.

Validated in WSL with Node 24: production build, zero-warning lint, and all eleven tests pass. Browser checks covered desktop and 390px mobile, offer search, adding an application, anonymous post creation, comments, and Escape-to-close dialogs. No console warnings/errors appeared during these checks. Backend integration, full cross-browser coverage, and Docker deployment remain unverified.

## English, French and Arabic (current screens)

- A shared language selector covers login, registration, account summary and the three student preview pages, including dialogs, filters, empty states and notices.
- The selected language is saved as `1337-next.language` in local storage. Only the language preference is stored there; authentication tokens remain in memory. Blocked storage falls back to English without stopping the app.
- The document's `lang`, `dir` and page title update on selection. Arabic uses logical layout spacing and borders, mirrored navigation arrows, and automatic direction for authored content. Company names, technical skills, usernames and email addresses preserve their reading direction.
- Filter and application status values remain the original API-facing enum values. Changing language preserves current form input and preview state. Dates and counts use `Intl`.
- `src/i18n/messages.js` contains the catalogs. Use `useLocale().t()` for interface text; use `LocalizedForm` for native required/format validation. Add every new screen's labels and accessible names to all three languages.
- User-authored text and sample offer/post content keep their original language. This feature does not automatically translate posts or job descriptions.
- Known backend error prose maps to translated messages in `src/i18n/errors.js`; unknown errors use a general translated fallback. Agree on stable backend error codes before expanding the integration.

These are implementations toward the **multiple languages** and **RTL** minor modules for the current interface. Final module completion requires the same coverage throughout the finished platform and evaluation against the subject. Additional-browser support remains unverified.

Language checks covered switching all three languages, a preference surviving reload, filters and a mock application surviving language changes, French password-mismatch feedback, Arabic required/whitespace validation, and adding an Arabic experience. Desktop and 390px mobile layouts were checked in the available browser; this is not a cross-browser certification.
