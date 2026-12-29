# Frame2 application redesign

Implemented on 3 November 2026 using the homepage, login, registration, admin and HR screenshots in the workspace's frame2 folder.

- Public homepage: centered headline, teal primary actions, pink accent, white feature cards, compact navigation.
- Login and registration: native modal dialogs over a blurred homepage, focus containment, Escape/close controls, loading and validation states. Existing username login, student registration and 42 OAuth are preserved.
- Student workspace and profile: updated typography, surfaces, borders, focus styling and teal palette. No student screenshots were supplied, so the existing information layout remains.
- Recruiter: overview, offers/form, applicants, messages placeholder and company profile under `/#recruiter`. CEO/HR accounts reach it from the account route. CEO company profile reads/saves through the existing API.
- Admin: the existing frame2 screens use the same shared colors and surfaces.

Backend limits remain explicit. Username/email login, password recovery and public recruiter creation are not implemented by the current backend. Login therefore requests a username, omits a nonfunctional recovery link, and recruiter registration shows the form disabled with administrator-provisioning guidance. HR offer publication, applicant processing and messages remain unavailable; no mock candidates or statistics are presented as live records. Admin account mutations also remain disabled.

New public/auth/recruiter text is translated into English, French and Arabic. Existing admin screens remain English, as documented in ADMIN_SCREENS.md. The logo uses the shared 1337 next. wordmark; the HR screenshots contain several differing logo variants.

Validation: all 24 frontend tests passed; production build and lint commands completed successfully. Browser checks with mocked API/provider responses cover registration mismatch/success, login errors/success, 42 redirect/callback/conflict, keyboard focus, company profile save, disabled unsupported actions, and public/recruiter layouts at 1440/390/320 pixels in English/French/Arabic. Existing admin smoke checks also passed. Desktop screenshots were visually reviewed. No live provider/backend mutation testing or remote push was performed.

Run `tools/frontend-design-smoke.cjs` against Vite on port 5193 (override DESIGN_TEST_URL). Set PLAYWRIGHT_MODULE and PLAYWRIGHT_BROWSERS_PATH if using an external Playwright installation. DESIGN_SCREENSHOT_DIR optionally saves fixture-based screenshots.
