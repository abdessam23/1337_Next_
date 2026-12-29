# Student recommended offers (frontend)

The Opportunities page includes All opportunities and Recommended for you filters. Recommended cards follow the API ranking and work with search, saved offers, hiding and applications. Guests do not request private recommendations.

GET /api/ai/recommendations/ supplies a matches array with offer_id, offer_title and score. The frontend joins IDs to the public offers feed and excludes unpublished or expired offers. Today remains eligible. It supports the original matches-only response and optional status values ready, cv_required and processing.

Failures offer retry without blocking normal browsing. Matching scores are not presented as hiring probabilities.

The backend ranking, embedding jobs, eligibility filtering and response changes introduced in this chat have been reverted. The frontend consumes the team's API as supplied; it cannot guarantee completeness or correctness of server-side ranking.

Run npm test, npm run lint and npm run build from frontend/project_app. tools/frontend-recommendations-smoke.cjs uses explicit API fixtures for browser regression tests.
