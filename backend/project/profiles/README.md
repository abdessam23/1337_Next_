# Profiles App

The `profiles` Django app owns student and recruiter profile models, offers, applications, reviews, notifications, reports, and role-specific API views.

## Main Models

- `StudentProfile`: one-to-one with a student `User`, CV file and embedding, profile details, skills, interests, and dismissal state
- `CEOProfile`: one-to-one with a CEO `User`, company information and verification state
- `Offer`: recruiter offer with location, deadline, status, moderation state, and embedding
- `Application`: unique student/offer application with introduction and decision state
- `ApplicationNotification`: read/unread application notification
- `Review`: community experience with moderation and embedding state
- `OfferInteraction`: view/save/apply interaction used by recommendations
- `Report`: moderation report against a user, review, offer, or website issue

Deleting a user cascades to its profile. Django model constraints ensure one application per student/offer pair.

## Permissions

The app defines role permissions for `STUDENT`, `CEO`, and `ADMIN` users. Endpoints use these permissions plus JWT authentication to separate profile editing, recruiter operations, and platform moderation.

## API Groups

Student:

- Profile, CV, skills, offers, applications, saved offers, and notifications

Recruiter:

- Company profile, offer CRUD/status, applicants, and application decisions

Platform:

- Reviews, reports, moderation actions, and admin offer/review deletion

The complete route list is in `urls.py` and `report_urls.py`.

## Files

- `models.py`: relational models
- `serializers.py`: API serialization and validation
- `permissions.py`: role checks
- `views.py` and `student_views.py`: profile and role workflows
- `urls.py` and `report_urls.py`: API route declarations
- `migrations/`: database schema history
- `tests.py`, `test_*.py`, `tests/`: focused Django tests
