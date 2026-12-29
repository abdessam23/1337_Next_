# HR deadlines and admin requests (frontend)

Offer creation and editing use today as the minimum date, including today itself. The date input and submit guard use UTC, matching the existing backend date convention. Closing an expired offer bypasses form validation. Deadlines remain optional.

The admin overview displays a pending recruiter request count, up to three company previews and a Review requests action. It refreshes every 30 seconds while visible and when focus returns. It reads the existing paginated inactive-recruiter API and filters inactive, unverified recruiters on the frontend. Suspended approved accounts are excluded from the summary.

English, French and Arabic are supported, including mobile layouts. Loading failures are distinct from an empty queue.

All backend changes from this chat were reverted. Date enforcement on direct API requests is the backend team's responsibility. No admin API changes are required for the frontend summary.
