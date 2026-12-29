# Frontend + mohdahma backend

Current delivery branch: `frontend/student-foundation`. See [the 22 October merge handoff](docs/MERGE_HANDOFF_2026-10-22.md) for current status and verification limits. The original integration milestone below was prepared on `integration/mohdahma-frontend`.

Combines `frontend/student-foundation` (`f45e2dd`) with `mohdahma` (`a7a79a4`). The multilingual frontend is preserved, replacing mohdahma's starter frontend. Backend authentication, profile models, role permissions and migrations come from mohdahma, which already includes zineb.

## Run locally in WSL/Linux

From this repository root, with Docker running, Python 3 and Make installed:

```sh
export COMPOSE_PROJECT_NAME=transcendence-integration
make setup
make up
```

Open http://localhost:5173. Create a student account, then sign in with its **username**, not email. The account screen loads the real student profile. Edit About you, optionally upload a CV, and save. Sign out and back in to verify persistence. Recruiters with an existing CEOProfile see their company fields; registration always creates a student. There is no recruiter self-registration or admin UI in this change.

`make setup` generates missing ignored configuration and private local secret files, adds missing backend settings, and preserves existing values. It does not reset database passwords or alter existing databases. If you already have local configuration, keep DB_NAME/DB_USER consistent with MYSQL_DATABASE/MYSQL_USER. Never commit generated conf/secrets.

The Makefile uses `docker compose` when installed, otherwise `docker-compose`. To stop the stack without deleting data, keep the same COMPOSE_PROJECT_NAME and run `make down`.

**MySQL storage:** the stack now uses the project-scoped `mysql_data` Docker volume. Windows/OneDrive bind mounts failed MySQL's required permission operations during validation. Existing DB_transcendence directories are left untouched and are not automatically imported. If you have important data there, export/import it explicitly before using the new database as your primary environment. Do not remove Docker volumes containing data you need.

## What is connected

| Frontend action | Backend endpoint |
|---|---|
| Register student | POST `/api/auth/register/` |
| Sign in | POST `/api/auth/login/`, then GET `/api/auth/me/` |
| Renew expired profile request | POST `/api/auth/refresh/`, then retry once |
| Sign out | Refresh access, then POST `/api/auth/logout/` |
| Student profile / CV | GET/PATCH `/api/profiles/student/profile/` |
| Recruiter company profile | GET/PATCH `/api/profiles/ceo/profile/` |
| Student experiences | GET/POST `/api/profiles/experiences/` |

Profile updates use multipart requests for CV files. Profile owner fields are read-only in the API; registration behavior follows the backend owner’s implementation. The incoming experiences update stores tokens in localStorage and restores the account on reload. If browser storage is blocked, the session works in memory. Logout clears local tokens even when the server is unavailable. The saved profile and uploaded CV persist on the backend. Student CV downloads and recruiter access to candidate CVs use authenticated endpoints; uploaded CVs are not exposed through a public media route.

Guests and non-student accounts see the explicitly labeled sample workspace. Signed-in students load and create real experiences; loading and failure states do not fall back to sample records. Offers and applications remain sample data. Comments and helpful reactions work only in the guest preview and are disabled on real stories pending backend support. Chat and AI are not connected. Apply migrations and install the backend requirements before testing experiences or OAuth.

## 42 login and model integration (23 October)

The frontend supports the original OAuth callback from Zineb's `bbb29cd`. Our later backend OAuth implementation, registration change, migration workaround and added backend tests have been removed. Imported teammate identity, Offer/Skill models and migrations remain. Earlier validation below describes historical versions, not a fresh validation of this restored backend.

- Configure `FORTY_TWO_CLIENT_ID`, `FORTY_TWO_CLIENT_SECRET`, and `FORTY_TWO_REDIRECT_URL` in the private backend environment. These values are currently absent in the local running environment; 42 login returns 503 until configured. Never commit credentials.
- For local Vite development, register `http://localhost:5173/api/auth/42/callback/` with 42 and use that exact redirect URL. Start login from the same host so the OAuth session cookie reaches the callback.
- The original backend redirects successful login to the hardcoded `http://localhost:5173/#oauth?access=...&refresh=...`. It does not read `FRONTEND_URL`. The frontend removes the token fragment, validates the user through `/api/auth/me/`, and stores the session. Backend failures may display directly on the backend response page.
- Backend-owner follow-up: review existing-account linking, inactive-account handling, and the original case-only skills migration on SQLite. These backend issues are intentionally left unchanged. Do not roll back or fake already-applied database migrations to perform this source cleanup.
- Imported migrations remain `auth_app.0003` and `profiles.0005`/`0006`; the personal repository also includes the prerequisite email-uniqueness migration. Check existing duplicate emails before upgrading an older database.
- Offers and skills remain model/admin foundations. Offers, applications, and AI are not connected to the frontend.

Frontend checks: `npm test`, `npm run lint`, and `npm run build`. The Playwright smoke scripts mock provider/API responses; they do not establish that real 42 authentication works. Backend owners should validate their original implementation before the team merge.

## Runtime changes

- Frontend and backend share a Compose network; Vite proxies `/api` to `http://backend:8000`.
- Backend health check uses `/api/auth/health/`; the MySQL health check escapes its shell expression for Compose.
- Backend startup applies committed migrations and starts the committed Django application, rather than generating a new project.
- Docker image includes backend source; startup scripts tolerate Windows line endings.
- Backend reads its key, debug flag and allowed hosts from the environment. A missing secret is only allowed with DJANGO_DEBUG=1, where a temporary key is generated. Setup creates a stable private local key.
- MySQL remains the default database. DJANGO_DB_ENGINE=sqlite enables a separate `local.sqlite3` for lightweight local checks; the incoming tracked db.sqlite3 is not used.
- Environment files, SQLite databases, Python caches and incoming scratch notes were not added to the integration commit.

## Validation

Validated during integration on 2026-10-01:

- 10 Django tests passed on SQLite and on isolated MySQL 8.4: registration, atomic rollback, login/me, refresh/logout revocation, duplicate/invalid credentials, profile persistence/CV upload, ownership protection, role access and missing profiles.
- Django system checks passed; `makemigrations --check --dry-run` found no missing migrations.
- 13 frontend tests passed, including multipart profile requests and token refresh behavior.
- Frontend production build passed; lint reported zero warnings/errors.
- Backend Docker image built with its declared dependencies; Compose configuration validated.
- Complete Compose stack started successfully: MySQL and backend healthy; frontend `/api/auth/health/` returned `{"status":"ok"}` through the shared-network proxy. MySQL readiness uses TCP to avoid treating its temporary initialization socket as ready.
- Browser checks against the running backend passed for registration, login, profile save, logout and persisted profile after another login. Arabic profile labels and RTL direction were checked with no horizontal overflow or browser console warnings/errors.

For frontend checks (Node 24 recommended):

```sh
cd frontend/project_app
npm ci
npm test
npm run build
npm run lint
```

For backend checks without MySQL, use Python 3.12+ in a virtual environment with Django 6.1.1, djangorestframework and djangorestframework-simplejwt installed:

```sh
DJANGO_DEBUG=1 DJANGO_DB_ENGINE=sqlite python backend/project/manage.py test auth_app profiles
DJANGO_DEBUG=1 DJANGO_DB_ENGINE=sqlite python backend/project/manage.py makemigrations --check --dry-run
```

This is a development integration, not a production deployment. Production serving, HTTPS, private CV retrieval/scanning/limits, broader security hardening and complete product features remain separate work.
