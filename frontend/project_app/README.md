
# 1337 Next Frontend

This directory contains the React 19 and Vite frontend for the 1337 Next student-community platform.

## Run

The supported full-stack command is from the repository root:

```bash
make setup
make up
```

For host-side frontend development:

```bash
cd frontend/project_app
nvm use
npm ci
npm run dev
npm test
npm run lint
npm run build
```

The frontend container is available behind Nginx at `https://localhost`. The Vite development server is exposed on port `5173`.

## Source Map

- `src/App.jsx`: application routing and role-based workspace selection
- `src/AuthDialog.jsx`: authentication screens
- `src/lib/api.js`: backend request helpers and API contracts
- `src/lib/session.js`: in-memory JWT session handling
- `src/workspace/`: student profile, offers, applications, CV, reviews, and recommendations
- `src/recruiter/`: recruiter dashboard, offers, applicants, and decisions
- `src/admin/`: administration, reports, moderation, audit, and analytics
- `src/chatbot/`: Gemini/RAG assistant interface and built-in guide
- `src/i18n/`: English, French, and Arabic translations and RTL locale context
- `src/legal/`: Privacy Policy and Terms of Use pages
- `src/ui/`: notifications and reusable interface elements

## Internationalization

The locale provider supports `en`, `fr`, and `ar`, persists the selection in local storage, and changes `document.documentElement.lang` and `dir`. Arabic uses RTL layout adjustments.

## Validation

```bash
npm test
npm run lint
npm run build
```

The test script exercises API contracts, session handling, recommendation behavior, localization, recruiter flows, and workspace data.

### Student navigation guide

The floating **Ask your guide** panel is available on student pages and guest
workspace previews. It stays mounted across student navigation, including the
account/profile page. It offers contextual help and direct links for offers,
reviews, applications, and profile/CV updates in English, French, and Arabic.

Signed-in students can send typed questions to the team's `/api/ai/chatbot/`
endpoint. It uses Gemini and relevant visible community reviews. Suggested topic
buttons still provide instant built-in navigation help. Guests only use built-in
answers. AI requests have loading, retry, empty-response, and failure handling.

The backend requires a student login, validates a 1–500 character question, and
uses the selected UI language. It requires the team's AI dependencies, spaCy model,
review migrations, and `GEMINI_API_KEY` environment setting. Never commit that key.
The AI endpoint currently answers each question independently; it does not receive
conversation history. Clearing the chat discards late responses.

The last 30 exchanges remain in component memory across student navigation and
reset on reload, sign-out, account changes, or Clear chat. Questions sent to Gemini
are subject to the provider's data handling; clearing the UI is not provider deletion.
Escape closes the panel and returns focus to the launcher.

Run `npm test`, `npm run lint`, and `npm run build` for frontend validation.
Run `python -m unittest ai_engine.test_chatbot_contract` from `backend/project`
for isolated endpoint tests with mocked AI dependencies (no key or live calls).

For a manual live Gemini smoke test from the repository root, run:

```powershell
.\.venv\Scripts\python.exe scripts\smoke_chatbot.py
```

This reads `GEMINI_API_KEY` from the process environment or `conf/.env.backend`,
without displaying it. It makes live provider calls using a fictional review and
an in-memory SQLite database, checking migrations, JWT access, input validation,
embeddings, and a review-grounded answer. It does not change the existing database.
The backend AI packages and spaCy `en_core_web_sm` model must be installed first.

### Recruiter API integration

Recruiter accounts use the backend `CEO` role. The dashboard, offer list/editor,
applicant list, candidate details, and application decisions use authenticated
`/api/profiles/ceo/` endpoints from AI_part. Offer forms contain only title,
location, description, and deadline; draft/publish/close buttons send the matching
status. Student offer cards also show location and deadline from the same API.

Requests include loading, empty, permission/error, and retry states. Applicant
filters use the backend offer and decision filters. Decisions send only `decision`
and `internal_reason`. Messages remain unavailable because this branch does not
expose a recruiter messaging API. The frontend never fabricates applicants.

Unit tests cover API payloads, authentication, filtering, validation errors, the
four-field offer contract, and safe CV links. The recruiter UI has also been tested
with synthetic data for draft/publish, decisions, retry, and mobile Arabic layout.
