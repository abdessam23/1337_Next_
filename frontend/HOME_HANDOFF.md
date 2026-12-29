# Public home page - frontend handoff

Date: 2026-10-13. Scope confirmed by the user: public landing page.

## Delivered

The application opens on a public home page before authentication. It introduces the platform, links to the experiences/offers/applications preview, explains account/profile setup, and provides registration and sign-in actions. English, French and Arabic use the existing catalog; Arabic uses RTL. Layouts adapt to mobile.

Main files: frontend/project_app/src/Home.jsx and Home.module.css. App.jsx handles hash navigation. Existing authentication, profiles and student preview are reused.

## Run and review

Use Node 24 (or the version range in package.json), then from frontend/project_app:

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 5183
```

Open http://127.0.0.1:5183. The home page and preview work without a backend; real registration, sign-in and profiles need the existing backend/proxy.

Routes: / or #home = public page; #login and #register = account forms; #experiences, #offers and #applications = existing student preview. #discover and #how-it-works are home-page section anchors. Browser Back/Forward works with these hash destinations. A logged-in user can return home and use Your account without discarding the in-memory session.

## What backend work does this require?

No new home-page endpoint is required for this version. Its editorial copy and feature descriptions are static. It does not display invented user counts, real companies, live offers, testimonials or AI results.

Existing account/profile endpoints remain unchanged. Preview features are explicitly temporary sample data; they do not fall back to samples after an API error.

## Proposed next contracts - for team agreement, not existing endpoints

The linked preview gives the backend team concrete flows to implement next. Names and fields below are proposals; agree ownership, permissions and examples before coding against them.

| Resource | Frontend needs | Suggested operations |
|---|---|---|
| Experiences | id, display author, anonymous flag, company, category, title, content, tags, helpful count and current-user reaction | List/detail/create; comments and helpful toggle |
| Offers | id, company, title, location, work arrangement, offer type, skills, description, requirements and date | Search/filter list and detail; HR management separately |
| Applications | id, offer reference, submitted date, status | Authenticated student's list and create; prevent duplicate application server-side |

Agree on pagination, error response shape, validation, authenticated/public visibility and empty results. Anonymous public responses must not reveal author identifiers. Confirm Pending/Accepted/Rejected versus an additional Interview stage. The backend must enforce owners and role permissions independently of the UI.

For every flow, provide an example success response, empty response and validation/permission error. Frontend can then replace sample state one feature at a time. Recommendations, RAG and recruiter/admin dashboards remain separate milestones.

## Validation

- 13 frontend tests passed; existing catalog coverage check now includes Home.jsx.
- Production build passed with locked dependencies and supported Node 24.
- Oxlint completed successfully.
- Headless Chromium checks passed: landing, registration/sign-in navigation, browser Back, all three preview destinations, EN/FR/AR and no horizontal overflow at 1440/390/320px.
- Desktop and Arabic mobile screenshots reviewed. No browser page errors during these checks.
- Real auth/backend flows were not rerun for this frontend change.

No changes to tracked package dependencies, backend or database schema. This handoff is local; no teammate message or GitHub push was performed.
