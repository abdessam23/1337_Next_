*This project has been created as part of the 42 curriculum by abhimi, alamiri, moel-yag, zait-err, mohdahma.*

# 1337 Next

1337 Next is a student-community career platform for discovering internship opportunities, sharing student experiences, applying for offers, and administering the platform.

## Description

The application has separate student, recruiter (CEO), and platform-administrator workspaces. Students can maintain profiles and CVs, save and apply to offers, publish experiences, receive application notifications, ask the AI guide questions, and switch the interface between English, French, and Arabic. Recruiters can manage company profiles and offers, review applicants, make application decisions, and maintain notifications. Administrators can manage users and recruiter approvals, resolve reports, moderate content, and view audit history.

Key features:

- Role-based student, recruiter, and administrator experiences
- Registration, email verification, password reset, JWT login, logout, and avatar upload
- 42 OAuth login
- Student profiles, CV upload, skills, offers, applications, reviews, and notifications
- Recruiter offer management and application decisions
- Reports, moderation, audit logs, and platform analytics
- Gemini-backed RAG chatbot grounded in community reviews
- Embedding-based CV/review/offer processing and personalized offer recommendations
- English, French, and Arabic interface with Arabic RTL layout
- Docker Compose deployment, MySQL, Redis, Celery, HTTPS through Nginx, Prometheus, and Grafana

## Team Information

The repository identifiers below are taken from Git history. The team should confirm the formal role assignments during final evaluation.

| Repository member | Assigned role(s) | Responsibilities |
| --- | --- | --- |
| `zait-err` | Product Owner | Defines the product vision, prioritizes features and backlog items, validates completed work, and communicates with stakeholders. |
| `alamiri` | Project Manager | Organizes meetings and planning, tracks progress and deadlines, manages blockers, and coordinates team communication. |
| `mohdahma` | Technical Lead, Backend Developer | Defines the backend architecture, integrates Django APIs and database features, reviews critical backend changes, and implements backend modules. |
| `moel-yag` | Frontend Developer | Implements interface components, responsive layouts, authentication screens, and frontend API integration. |
| `abhimi` | AI Developer | Implements AI and data-processing features, embeddings, recommendations, and chatbot integration. |

## Project Management

- Work is organized in Git branches and merged through pull requests or integration branches.
- GitHub Issues or the repository's issue workflow is used to track work; branch and merge handoff notes are kept under `docs/`.
- Communication is coordinated through the team channel (Discord/Slack as agreed by the team).
- Contributors should document important architecture decisions, run relevant tests, and request review for important changes.

## Instructions

### Prerequisites

- Docker Engine and Docker Compose
- GNU Make
- Node.js 20.19+ or 22.12+ for host-side frontend commands
- Python 3.12+ for host-side backend commands
- A Gemini API key for AI chatbot and embedding features
- 42 OAuth application credentials for 42 sign-in
- SMTP credentials are optional; local development can use the Django console email backend

### Configure and run

```bash
make setup
# Add secrets and provider credentials to ignored configuration files:
# conf/.env.backend
# conf/.env.db
# conf/.env.front
# conf/.env.garafana
make up
```

`make setup` creates missing local environment files and Docker secret files while preserving existing values. Never commit `conf/`, `secrets/`, or real API keys.

Use the tracked templates under `conf/*.example` when preparing a new machine:

```bash
cp conf/.env.backend.example conf/.env.backend
cp conf/.env.db.example conf/.env.db
cp conf/.env.front.example conf/.env.front
cp conf/.env.garafana.example conf/.env.garafana
```

Minimum backend variables:

```dotenv
DJANGO_DEBUG=1
DJANGO_SECRET_KEY=<generated-secret>
DJANGO_ALLOWED_HOSTS=localhost,127.0.0.1,backend
DB_NAME=transcendence
DB_USER=transcendence
DB_HOST=database
DB_PORT=3306
GEMINI_API_KEY=<gemini-api-key>
CELERY_BROKER_URL=redis://redis:6379/0
CELERY_RESULT_BACKEND=redis://redis:6379/0
```

For 42 OAuth, set `FORTY_TWO_CLIENT_ID`, `FORTY_TWO_CLIENT_SECRET`, and `FORTY_TWO_REDIRECT_URL`. The 42 callback currently requires valid provider credentials.

The local stack exposes:

- HTTPS application: `https://localhost`
- Frontend: `http://localhost:5173` on the frontend container
- Backend health: `https://localhost/api/auth/health/`
- Grafana: `http://127.0.0.1:3000`
- Prometheus: internal container network only

Stop or remove the stack:

```bash
make down
make clean
```

### Host-side validation

Frontend:

```bash
cd frontend/project_app
npm ci
npm test
npm run lint
npm run build
```

Backend with an isolated SQLite database:

```bash
DJANGO_DEBUG=1 DJANGO_DB_ENGINE=sqlite GEMINI_API_KEY=offline-test-placeholder \
  python backend/project/manage.py test auth_app profiles adminpanel ai_engine
```

Run Django migrations:

```bash
docker compose exec backend python project/manage.py migrate
```

## Technical Stack

| Area | Technology | Why it is used |
| --- | --- | --- |
| Frontend | React 19, Vite 8 | Component-based SPA with fast local development and build tooling |
| Styling | CSS modules and reusable JSX components | Reusable, responsive UI primitives with component-scoped CSS |
| Backend | Django 6.1, Django REST Framework | Structured MVC/API framework, authentication, permissions, and migrations |
| Authentication | Simple JWT, Django password validation | Stateless API sessions and server-side account security |
| Database | MySQL 8.4 | Durable relational storage with Django migrations and ORM support |
| Cache/tasks | Redis 7, Celery | Cache, rate limiting, and background AI processing |
| AI | Google Gemini, NumPy, SciPy, spaCy, PyMuPDF | Review-grounded chatbot, embeddings, PDF extraction, and similarity ranking |
| Reverse proxy | Nginx | HTTPS termination and routing to frontend/backend |
| Containers | Docker and Docker Compose | Reproducible single-command application deployment |
| Monitoring | Prometheus, cAdvisor, node exporter, blackbox exporter, Grafana | Infrastructure and HTTP/container metrics and dashboards |

## Database Schema

The primary relational schema is managed by Django migrations and ORM models. Important entities include:

- `auth_app.User`: custom user, email, role (`STUDENT`, `CEO`, `ADMIN`), 42 identity, verification state, avatar
- `profiles.StudentProfile`: one-to-one user profile, CV file and embedding, profile details, skills
- `profiles.CEOProfile`: one-to-one recruiter profile, company name and description, verification state
- `profiles.Offer`: recruiter offer, description, location, deadline, status, moderation state, embedding
- `profiles.Application`: unique student/offer application, introduction, decision, and timestamps
- `profiles.ApplicationNotification`: per-student application decision notification
- `profiles.Review`: student experience, company, content, moderation state, embedding
- `profiles.OfferInteraction`: view/save/apply behavior used by recommendation ranking
- `profiles.Report`: submitted report linked to a user, review, offer, or website issue
- `adminpanel.AdminAuditLog`: administrator action audit record

Relationships use foreign keys and Django `OneToOneField`/`ManyToManyField` relations. Deleting a user cascades its profile through the profile foreign-key relationship. Applications enforce one application per student/offer pair.

## Features

| Feature | Implemented functionality | Primary areas |
| --- | --- | --- |
| Authentication | Registration, verification, password reset, JWT login/refresh/logout, account recovery | `auth_app`, frontend auth |
| Student profiles | Profile editing, avatar and CV uploads, skills and interests | `profiles`, `frontend/project_app/src/workspace` |
| Recruiter workspace | Company profile, offer CRUD/status, applicant review, application decisions | `profiles`, recruiter frontend |
| Offers and applications | Offer browsing, save, apply, decision tracking, notifications | `profiles`, frontend workspaces |
| Reviews | Publish and browse community reviews | `profiles`, frontend reviews |
| Admin workspace | User CRUD/status/role management, recruiter approval, reports, moderation, analytics | `adminpanel`, admin frontend |
| AI chatbot | Review-grounded Gemini/RAG responses with validation and frontend error/loading states | `ai_engine/tasks_ai` |
| Recommendations | CV and offer embeddings with weighted offer interaction behavior | `ai_engine/services.py` |
| Monitoring | Prometheus exporters, Grafana dashboards, Nginx metrics, health checks | `docker-compose.yml`, `devops/` |
| Privacy and terms | Accessible footer pages containing platform-specific draft policy and terms | `src/legal/LegalPage.jsx` |

## Modules



| Module | Points | Implementation and justification |
| --- | --- | --- |
| **Major - framework for frontend and backend** | 2 | React 19/Vite SPA and Django 6.1 REST backend. |
| **Minor - ORM for the database** | 1 | Django ORM models, relations, constraints, and migrations with MySQL. |
| **Major - advanced permissions** | 2 | STUDENT, CEO, and ADMIN role permissions; role-specific APIs, admin user CRUD/status/role management, and audit logging. |
| **Minor - OAuth 2.0 (42)** | 1 | 42 login/callback endpoints and account linking. Configuration is required by the deployment environment. |
| **Minor - multiple languages** | 1 | Complete English, French, and Arabic message sets with a persisted language switcher. |
| **Minor - RTL support** | 1 | Arabic sets `dir="rtl"` and RTL-specific layout and spacing adjustments. |
| **Minor - file upload and management** | 1 | Student CV and profile avatar upload, server validation, replacement/deletion behavior, and stored-file access. |
| **Minor - notification system** | 1 | Application notifications are persisted and exposed as read/unread API resources in the student UI. |
| **Minor - custom design system** | 1 | Reusable React components and shared CSS modules provide a consistent palette, typography, icons, forms, cards, and navigation. |
| **Minor - complete 2FA** | 1 | Login validates the password, sends a 6-digit email OTP, stores it in Redis for five minutes, requires OTP verification before issuing JWT tokens, rejects expired or invalid codes, and deletes the code after successful use. |
| **Major - complete RAG system** | 2 | The chatbot retrieves relevant community-review context, combines it with the user question and selected language, and generates Gemini responses. |
| **Major - recommendation system** | 2 | CV, offer, and review embeddings are combined with view/save/apply behavior and cosine-similarity ranking. |
| **Major - monitoring with Prometheus and Grafana** | 2 | Prometheus scrapes Nginx, container, node, and blackbox targets; Grafana provisioning contains dashboards and alert rules. |
| **Major - custom module: CI/CD automation** | 2 | GitLab CI/CD pipelines automate frontend/backend quality and build jobs, Docker image creation and registry pushes, development and production Compose tests, image promotion, Git synchronization, cleanup, and manual SSH deployment to the production VM. This is substantial because it provides repeatable build, test, release, promotion, and deployment workflows rather than a single deployment script. Implemented in `.gitlab-ci.yml` and `devops/git-lab-*.yml` pipeline files. |



Modules not evidenced as complete, and therefore not claimed, include WebSockets, basic friend/chat user interaction, PWA, SSR, organization management, public API-key access, and blockchain features.

## Individual Contributions

This breakdown is based on repository branches and commit history. Final evaluation owners should be updated by the team from issue assignments and code review records.

| Member | Current repository contribution |
| --- | --- |
| `alamiri` | CI/CD, project integration,  and Docker/DevOps work |
| `mohdahm` | Backend integration, repository merge work, authentication/API maintenance |
| `zait-err` | Backend and feature branches, profile/data processing work |
| `moel-yag` | Frontend interface and integration branches |
| `abhimi` | AI and documentation integration, including chatbot/recommendation system ,2FA |

Challenges and current limitations:

- 42 OAuth needs real provider credentials and callback configuration.
- Email delivery is console-only unless SMTP variables are configured.
- The current AI chatbot sends each question independently and does not persist conversation history on the server.
- Several frontend experiences include preview data where a backend contract is not yet implemented.
- WebSocket real-time chat/multiplayer and PWA/SSR features are not implemented.
- Privacy and Terms pages are substantive drafts and should receive final legal review before production use.

## Resources

- [Django documentation](https://docs.djangoproject.com/)
- [Django REST Framework documentation](https://www.django-rest-framework.org/)
- [React documentation](https://react.dev/)
- [Vite documentation](https://vite.dev/)
- [Django REST framework Simple JWT](https://django-rest-framework-simplejwt.readthedocs.io/)
- [Celery documentation](https://docs.celeryq.dev/)
- [MySQL 8.4 documentation](https://dev.mysql.com/doc/)
- [Prometheus documentation](https://prometheus.io/docs/)
- [Grafana documentation](https://grafana.com/docs/)
- [Google Gemini API](https://ai.google.dev/gemini-api/docs)
- [42 API OAuth documentation](https://api.intra.42.fr/apidoc)
- [WCAG 2.1 Quick Reference](https://www.w3.org/WAI/WCAG21/quickref/)

AI was used as a development aid for repository documentation, test/refactor suggestions, and identifying implementation evidence. It was not used to replace repository review or final peer validation.
