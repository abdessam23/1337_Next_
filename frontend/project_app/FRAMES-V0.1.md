# Product design review: frames-v0.1

Update: see `../../docs/FRONTEND_DELIVERY_2026-11-25.md` for the current delivery status. Review search, applicant search, recruiter password confirmation, report management and account audit details have since been implemented. The backend-dependent profile/application gaps below remain.

Reviewed the 15 PNG references supplied by the product owner. The source folder is outside the frontend repository; screenshots contain example records and some Gemini editor chrome, not production data or app controls.

## Implemented locally

- Dedicated student `#profile` route and Profile & CV navigation, also linked from the account screen.
- Personal profile card using authenticated username/email/avatar; editable About you in a modal side drawer.
- CV card with real upload/replace, safe view link, failure/retry feedback and refresh after upload.
- Responsive layout, keyboard modal behavior, English/French/Arabic and RTL support.
- Uses existing student profile and AI CV upload endpoints. No backend changes.

## API requirements for the remaining designs

| Area | Required support or product decision |
| --- | --- |
| Personal information | Structured names, phone/type, address, country/state/city, campus and LinkedIn. Existing user response supplies username, email, role, email verification and avatar; profile supplies free-text description and CV. |
| Education | Multiple records with school, major, degree, GPA and start/end months; validation, ownership and CRUD. |
| Work experience | Multiple records with title, company, employment type, location, dates and current-role flag; CRUD. |
| Skills | Student API for retrieving, adding and removing skills; distinguish extracted suggestions from confirmed skills. Existing profile serializer does not expose skills. |
| CV/status rail | Processing status, extracted results, file metadata, and an agreed completion formula before showing counts, dates or percentages. |
| Equal employment | Product requirements and approved fields; only a tab appears in the references. |
| Opportunities | Student apply/save/unsave and saved-list APIs. Agreed offer fields remain title, location, description, deadline; extra salary/type/work-mode fields in mockups are not implemented. |
| Applications | Student application list/detail/create and status history. Recruiter endpoints exist but cannot substitute for student authorization. |
| Experiences | Current reviews support title, company, content and anonymity. Categories, likes, comments and detail actions need supporting APIs. Search can be implemented against the existing list. |
| Additional navigation | Frames disagree on Messages/Friends/Overview versus Applications. Keep existing routes until product confirms scope. |

Do not save structured records inside `profile_details`, show sample completion/verification claims, or imply CV extraction has succeeded without returned results. Education/work/skills editors remain pending rather than accepting unsaved data. Recruiter-only visibility claims require backend verification before using that copy.

Other previously requested frontend work remains separate: dark mode, notification controls, report actions and admin report navigation.

## Local validation

- Frontend unit/contract/catalog suite: 39 passing tests; production build succeeds.
- Browser checks with synthetic API responses: profile load/retry, failed save retaining edits, successful save surviving reload, CV failure/refresh/retry, safe CV link, Escape and focus restoration, desktop layout and mobile Arabic RTL without overflow or JavaScript errors.
- Live profile persistence and CV extraction against the team's running backend have not been tested in this design pass.
