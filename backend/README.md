# 1337 Next Backend

The backend is a Django 6.1 application using Django REST Framework, Simple JWT, MySQL, Redis, Celery, and Google Gemini.

## Main Applications

| App | Responsibility |
| --- | --- |
| `project/auth_app` | Custom user model, JWT authentication, email verification, password reset, avatars, 42 OAuth |
| `project/profiles` | Student and CEO profiles, skills, offers, applications, reviews, reports, notifications |
| `project/adminpanel` | Platform administration, recruiter approval, moderation, audit logs, analytics |
| `project/ai_engine` | RAG chatbot, embeddings, CV/offer/review processing, recommendations |
| `project/core` | Django settings, root routes, Celery and WSGI/ASGI configuration |

## Run

From the repository root:

```bash
make setup
make up
docker compose exec backend python project/manage.py migrate
```

For host-side Django tests:

```bash
DJANGO_DEBUG=1 DJANGO_DB_ENGINE=sqlite GEMINI_API_KEY=offline-test-placeholder \
  python backend/project/manage.py test auth_app profiles adminpanel ai_engine
```

Use `DJANGO_DB_ENGINE=sqlite` only for isolated tests or local development. The normal Docker deployment uses MySQL.

## API Areas

| Area | Prefix |
| --- | --- |
| Authentication and users | `/api/auth/` |
| Profiles, offers, applications, reviews, reports | `/api/profiles/` |
| AI recommendations, CV processing, chatbot | `/api/ai/` |
| Platform administration | `/api/admin/` |
| Report endpoints | `/api/reports/` |

The API uses JWT bearer authentication:

```http
Authorization: Bearer <access-token>
```

Anonymous and role-specific endpoints are protected with DRF permissions and throttle settings. Credentials and provider keys must come from environment variables or Docker secrets.

## Background Jobs

Redis brokers Celery tasks that extract CV content, generate embeddings, process reviews and offers, and update recommendations. The Celery container runs the same backend image with `SERVICE=celery`.

## Health

The Docker backend health check calls:

```text
/api/auth/health/
```

The Nginx edge routes `/api/` traffic to the backend over the internal Docker network and serves the public application over HTTPS.

## Validation

```bash
cd backend/project
DJANGO_DEBUG=1 DJANGO_DB_ENGINE=sqlite GEMINI_API_KEY=offline-test-placeholder \
  python manage.py check
DJANGO_DEBUG=1 DJANGO_DB_ENGINE=sqlite GEMINI_API_KEY=offline-test-placeholder \
  python manage.py makemigrations --check --dry-run
```
