import { useCallback, useState } from "react";
import { api } from "../lib/api";
import { useLocale } from "../i18n/Locale";
import { useResource } from "../recruiter/useResource";
import s from "./AdminWorkspace.module.css";
export default function AuditHistory({ id }) {
  const { t, date } = useLocale();
  const [page, setPage] = useState(1);
  const load = useCallback(() => api.adminAudit(id, page).then(data => {
    if (!Array.isArray(data?.results)) throw new Error("Unexpected audit response");
    return data;
  }), [id, page]);
  const resource = useResource(load);
  return <section aria-label={t("Audit history")}><h2>{t("Audit history")}</h2>
    {resource.loading && <p role="status">{t("Please wait.")}</p>}
    {resource.error && <p role="alert">{t("Could not load audit history.")} <button onClick={resource.retry}>{t("Try again")}</button></p>}
    {resource.data && <>{!resource.data.results.length && <p>{t("No recorded changes.")}</p>}
      {resource.data.results.map(event => <article className={s.row} key={event.id}><div><strong dir="auto">{event.action}</strong><p><bdi>{event.actor || t("Not provided")}</bdi> · {event.created_at && date(event.created_at.slice(0,10))}</p>{event.details?.reason && <p dir="auto">{event.details.reason}</p>}</div></article>)}
      <div className={s.actions}><button disabled={!resource.data.previous} onClick={() => setPage(n => n - 1)}>{t("Previous")}</button><button disabled={!resource.data.next} onClick={() => setPage(n => n + 1)}>{t("Next")}</button></div>
    </>}
  </section>;
}
