# Frontend fixes — 10 November 2026

Delivery branch: `frontend/student-foundation2`, based on `d915cfe` (5 November, Applications navigation and persistent navbar sign-out). This branch preserves that commit and adds frontend fixes; it does not merge remote student commit `45d50fd` or AI_part `7b2bf15`.

## Changes

- Added password-reset, email-verification and registration-rejection screens for backend path links and equivalent hash links. Mutations require explicit submission; invalid/expired links and password validation have feedback.
- Added server pagination/search, direct user detail requests and the overview API to admin screens.
- Added invitation delivery feedback, pending-submit protection, and existing-account guidance when delivery is unconfirmed.
- Removed the unsupported HR option. Existing administrator role changes are disabled pending the backend demotion fix; server authorization remains authoritative.
- Added French/Arabic admin and account-link translations and inherited RTL.
- Refresh profile after CV upload and distinguish stored/uploaded status from unavailable processing results.
- Added API, email-link parsing and translation regression coverage.

## Verification

27 frontend tests passed; production build passed with Node 24.22.1. Lint completed with warnings. Browser verification of these changes remains outstanding: starting the test preview was blocked by automatic approval review because of a usage limit. The existing admin browser smoke script still targets the older read-only UI and needs updating.

## Integration still required

- Reconcile the latest remote student/backend work while preserving the navigation and sign-out behavior.
- Agree the review-create endpoint: this branch retains `/api/profiles/experiences/`; AI_part uses `/api/ai/experiences/` to queue embeddings.
- Backend fixes remain necessary for administrator demotion/profile transitions, invitation resend, moderation serialization, OAuth account linking and AI permissions/data handling.
- Verify real email links and configure deployed SPA path fallback for `/reset-password/...`, `/verify-email/...` and `/reject-email/...`.
- Run current browser smoke tests and combined backend/frontend verification before merging.

Unrelated local Docker changes, databases, virtual environments and design artifacts are not part of this delivery.
