# GitHub branch report

Repository: [AHMED0606/ft_transcendence](https://github.com/AHMED0606/ft_transcendence)  
Checked: 2026-10-01 UTC

## Scope and confidence

All six current GitHub branch heads were enumerated using `git ls-remote`, then fetched into the existing `new_ft_transcendence` checkout. This report examines committed remote branch snapshots, commit ancestry, changed paths, selected implementation files, and simulated merges. Local uncommitted work was not included or modified. No branches were checked out, merged, pushed, or deleted.

GitHub's connector returned access errors. Git access succeeded, so branch inventory and commit comparisons are current; pull request status, reviews, protection rules, and hosted CI results could not be verified. No application builds, runtime tests, or deployment tests were run for this report. References to prior frontend validation are documentation claims, not fresh test results. No tracked `.github` workflow files were found on the six branch tips.

## Inventory

Ahead/behind counts compare each branch with current `main`. Changed-file counts compare each feature branch with its merge base with main, not with main's final tree. Dates are the latest commit's UTC date, not necessarily the latest push date.

| Branch | Tip | Latest commit | Ahead | Behind | Changed files | Assessment |
|---|---|---|---:|---:|---:|---|
| `main` | `79e10cd` | Sep 22 | 0 | 0 | 0 | Default branch; infrastructure baseline |
| `AI_part` | `142cec7` | Oct 1 | 10 | 0 | 37 | Active AI prototype; implementation blockers |
| `frontend/student-foundation` | `f45e2dd` | Sep 23 | 2 | 0 | 35 | Student UI preview, authentication client, localization |
| `medel` | `e8999b1` | Sep 20 | 13 | 8 | 48 | Older authentication/frontend work; diverged |
| `mohdahma` | `a7a79a4` | Sep 30 | 7 | 8 | 65 | Latest combined authentication/profile work; diverged |
| `zineb` | `eb54af1` | Sep 28 | 6 | 8 | 62 | Profile/role work; fully included in mohdahma |

No non-main branch tip is already contained in main. `zineb` is exactly one commit behind `mohdahma`, with zero unique commits relative to it. None should be called abandoned based on these dates alone; medel is the oldest feature branch and should be reviewed for remaining unique work.

## Branch findings

### main

- Latest commit records merge of PR #1 from `devops-branch`; that branch is no longer advertised by the remote. Other PR states are unknown.
- Contains Docker/Compose, Makefile, requirements, startup scripts, and environment examples. It does not contain a committed `backend/project` or `frontend/project_app` application tree. Startup scripts generate starter applications if missing.
- Main is therefore not the integrated product represented by the feature branches.
- Compose puts backend on `testnetwork` but leaves front on the default network. A frontend server proxy targeting `http://backend:8000` needs a shared network.
- Compose requires local `conf`, secret files, and database directory setup. Those prerequisites are not a turnkey tracked deployment.

### AI_part

- Adds Celery, Redis and Ollama infrastructure, CV parsing, skill extraction and embeddings, and offer parsing. Also adds backend/frontend scaffolding that overlaps other branches.
- Both parsers import `.models`, but the branch's `ai_model` directory has only three Python files and no `models.py`. These imports cannot resolve within the committed package as written.
- Compose still uses `celery -A YOUR_PROJECT_NAME worker --loglevel=info`; the worker configuration is unfinished.
- Requirements remain the main baseline (`Django`, `mysqlclient`, DRF, gunicorn), with no declarations for Celery, spaCy, requests, or PyMuPDF despite imports in the AI code. Model installation/provisioning also needs integration.
- Offer parsing passes a Python set returned by skill extraction to the requests JSON payload. A set is not JSON serializable, so this embedding path fails as written. Its save call also uses `update_field` instead of Django's `update_fields`.
- Offer/model names and fields need reconciliation: AI expects Student/Skill/offers plus embedding fields; the profile branch currently defines StudentProfile/CEOProfile without those AI fields.
- Contains a tracked SQLite database. Root `test.py` contains commented experiments, not executable validation of the pipeline.
- Assessment: keep active, but fix and test before attempting integration.

### frontend/student-foundation

- Adds authentication UI/client and a separate student preview for experiences, offers, and applications.
- Adds English/French/Arabic catalogs, language selection, and RTL support for current screens.
- All branch changes are under `frontend/`, with explicit handoff documentation and API, workspace-data, and localization test files.
- Preview data is fictional React state and is not a persistent backend feature. Main lacks the required authentication implementation.
- Handoff documents earlier build/lint/test and browser checks. These were not rerun during this report.
- Assessment: focused frontend integration candidate; requires backend contracts and Compose networking alignment.

### medel

- Contains authentication backend work and an earlier authentication/account frontend with API-client tests.
- Eight commits behind main and thirteen ahead; includes frontend upload/delete/restructure history.
- Tracks generated frontend `dist` output, a SQLite database, environment files, and password-file paths.
- Strong frontend overlap with the student-foundation branch produces many conflicts. Do not delete until unique behavior is reviewed and preserved where needed.
- Assessment: compare for useful differences, then consolidate; avoid treating it as a separate long-term frontend baseline.

### mohdahma

- Contains all zineb commits plus one commit for registration/profile creation and not-found handling.
- Implements registration, JWT routes, current-user/logout endpoints, student/CEO profiles, and role-restricted profile/admin views.
- Registration creates a student user and corresponding StudentProfile. Profiles expose CV upload and profile details, but do not implement the AI branch's expected skills/vector schema.
- Authentication and profile `tests.py` files are Django placeholders, not substantive tests.
- Tracks SQLite, Python bytecode caches, environment files, and password-file paths.
- Assessment: most complete authentication/profile candidate among these branches, but requires main reconciliation and real tests.

### zineb

- Adds authentication, profiles, roles and permissions.
- Its entire tip is an ancestor of mohdahma; there is no unique work at this snapshot that requires a separate merge after mohdahma.
- Shares the tracked-artifact and placeholder-test concerns above.
- Assessment: retain until backend integration is accepted; then consider cleanup with the owner.

## Merge simulations

`git merge-tree --write-tree --name-only` simulated the following pairs without changing the working tree or creating merge commits. These results detect textual conflicts, not functional compatibility. AI and frontend both descend from main, so each can advance main individually without textual conflicts; combining their work still conflicts.

| Pair | Conflicted paths | Main conflict areas |
|---|---:|---|
| main + medel | 1 | Modified environment file deleted by main |
| main + mohdahma | 2 | Root ignore rules and environment file |
| main + zineb | 2 | Root ignore rules and environment file |
| AI_part + frontend/student-foundation | 9 | Competing frontend scaffolding and configuration |
| AI_part + mohdahma | 10 | Auth files, Django configuration, Compose, environment, lockfile |
| frontend/student-foundation + mohdahma | 10 | Frontend files, root ignore rules, environment |
| frontend/student-foundation + medel | 13 | Frontend implementation/assets/client plus environment |

These are pairwise results at the listed commits; later integration order or edits may change the conflict set.

## Priorities and recommended integration order

1. Address repository hygiene. Main removed sensitive-file tracking, but medel, mohdahma and zineb still contain `conf/.env.*` and `secrets/*password.txt` paths. Their values were not inspected or reproduced. Keep runtime configuration out of the integrated tree and rotate any real credentials committed in history. Remove tracked SQLite databases, bytecode caches and build output where they are development artifacts.
2. Use mohdahma as the backend candidate, since it includes zineb. Reconcile it with main's infrastructure and configuration cleanup, and test registration, login, refresh/logout, profile access, role restrictions and migrations.
3. Integrate student-foundation as the frontend candidate. Resolve competing frontend scaffolding intentionally, retain any needed medel differences, and align authentication behavior, proxy networking and health checks. Run its build/lint/tests and live API integration checks.
4. Finish AI on the integrated backend contracts: models/migrations, dependency declarations, actual Celery application and task discovery, embedding input types, save arguments, and model provisioning. Test the complete CV/offer pipelines, including failure cases.
5. Add automated build/test checks before routine integration. After acceptance, consolidate redundant branches with their owners; zineb is the clearest ancestry-based cleanup candidate, while medel still has unique commits.

## Overall conclusion

The repository contains several meaningful components, but current main is an infrastructure scaffold rather than the assembled application. The next milestone should be a tested backend/frontend integration. AI is active but not ready to merge as a working feature. Divergent scaffolding, missing backend tests, and configuration history are more pressing than branch age.
