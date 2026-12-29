# Student frontend: new frames

The reference images in `docs/design/new_frames` replace the earlier student designs for these routes:

- `/#reviews`: experiences feed, search, share form, full experience dialog, owner edit/delete menu and reporting.
- `/#offers`: opportunities list, search, browser-local saved jobs, reversible hiding and application preview.
- `/#profile`: personal information, skills section, profile status, CV file card and right-side bio editor.

Existing review CRUD, offers, profile, CV upload and report APIs remain connected. Text is localized in English, French and Arabic; layouts support RTL, small screens and dark mode. Sample names, salary, recommendations and verification claims from the references are not inserted into live records.

## Integration boundaries

- Application submission is not exposed by the student API. The preview shows the actual applicant and CV, keeps Submit Application disabled and explicitly states that nothing has been sent.
- Saved and hidden offers are stored by account ID in this browser, with storage failures shown to the user. They are not synchronized across devices. The saved view can recover an offer hidden from the main feed.
- Structured personal fields, editable skills and extracted CV skills still need backend support. The bio editor and PDF upload remain functional. Profile status measures the presence of username, email, bio and CV only; it is not a recruiter visibility score.
- Review likes, comments, categories and additional offer metadata are omitted until real values/actions are available.
- The running Docker frontend uses its own source volume. This Git update does not replace that volume or change the database.

## Validation

Run `npm ci`, `npm test` and `npm run build` in `frontend/project_app` with Node 20.19+ or 22.12+.

49 tests cover the existing API/catalog contracts and the new preference parsing, account separation, hide/save independence and search rules. Browser verification with temporary sample data covered desktop cards, full experiences, owner editing, empty search, saved jobs across reloads, hiding/undo, application preview and disabled submission, guest access, error/empty states, and 320px Arabic navigation without horizontal overflow. No real reviews or applications were submitted during QA.
