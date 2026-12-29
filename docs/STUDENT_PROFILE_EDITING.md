# Student profile editing (frontend)

Personal Information > Edit contains username, email and password fields. First and last name are neither displayed nor sent. Password inputs start empty; current-password and confirmation checks remain in the UI. Failed submissions retain the entered values.

Skills > Add skill opens one skill input. A confirmed save closes it; reopening starts empty. The isolated student demo supports these interactions without storing passwords or sending email.

Backend changes introduced in this chat have been reverted. The original API does not implement account updates or manual skill creation. The frontend shows an unavailable message for unsupported requests instead of reporting a successful save.

Integration contracts for the backend team:

- PATCH /api/auth/me/: username, email, current_password and optional new_password. Expected response: { user, tokens? }. Existing authentication/token storage is reused.
- POST /api/profiles/student/skills/: { name }. Expected response: updated student profile, including skills and optionally manual_skills.
- Credential validation, persistence, email verification, session revocation and manual-skill storage belong to the backend team. No implementation of these is included in the frontend-only changes.

Run npm test, npm run lint and npm run build from frontend/project_app. Browser tests using API fixtures verify frontend behavior; the older integration smoke scripts require backend support and must only run against disposable test accounts.
