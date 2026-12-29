import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";
import { useLocale } from "../i18n/Locale";
import { useResource } from "../recruiter/useResource";
import { loadRequestSummary } from "./requestSummary";
import s from "./AdminWorkspace.module.css";

export default function RecruiterRequestSummary({ go }) {
  const { t, number, date } = useLocale();
  const [version, setVersion] = useState(0);
  const load = useCallback(() => {
    // A version change refreshes this resource when the dashboard becomes active.
    void version;
    return loadRequestSummary(api.recruiterRequests);
  }, [version]);
  const resource = useResource(load);
  useEffect(() => {
    const refresh = () => { if (document.visibilityState === "visible") setVersion(value => value + 1); };
    const timer = window.setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", refresh); document.removeEventListener("visibilitychange", refresh); };
  }, []);
  return <section className={`${s.card} ${s.requestSummary}`} aria-labelledby="recruiter-request-summary-title">
    <div className={s.titleRow}><div><p className={s.eyebrow}>{t("ACCOUNT REQUESTS")}</p><h2 id="recruiter-request-summary-title">{t("Recruiter account requests")}</h2></div><button className={s.secondary} disabled={resource.loading} onClick={resource.retry}>{t("Refresh requests")}</button></div>
    {resource.loading && <p role="status">{t("Loading recruiter requests.")}</p>}
    {resource.error && <div role="alert"><p>{t("Could not load recruiter requests.")}</p><button className={s.secondary} onClick={resource.retry}>{t("Try again")}</button></div>}
    {resource.data && <>
      <p className={s.requestCount} role="status"><strong className={s.metric}>{number(resource.data.count)}</strong><span>{t(resource.data.count === 1 ? "Recruiter waiting for approval" : "Recruiters waiting for approval")}</span></p>
      {resource.data.count === 0 ? <p className={s.subtitle}>{t("No pending recruiter account requests.")}</p> : <>
        <p className={s.subtitle}>{t("Review these requests before granting recruiter access.")}</p>
        <ul className={s.requestPreview}>{resource.data.results.map(item => <li key={item.id}><div><strong dir="auto">{item.company_name || item.username}</strong><p><bdi>{item.username}</bdi> · <bdi>{item.email}</bdi></p></div>{item.date_joined && <time dateTime={item.date_joined}>{date(item.date_joined.slice(0, 10))}</time>}</li>)}</ul>
      </>}
    </>}
    <div className={s.actions}><button onClick={() => go("recruiter-requests")}>{t("Review requests")}</button></div>
  </section>;
}
