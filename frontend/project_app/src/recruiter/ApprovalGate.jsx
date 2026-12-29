import { useCallback } from "react";
import { api } from "../lib/api";
import { useLocale } from "../i18n/Locale";
import { useResource } from "./useResource";
import s from "../admin/AdminWorkspace.module.css";

export default function RecruiterApprovalGate({ children, onLogout }) {
  const { t } = useLocale();
  const load = useCallback(() => api.profile("CEO"), []);
  const resource = useResource(load);
  if (resource.data?.verified === true) return children;
  return <div className={s.app}><main className={s.main}>
    <h1>{t("Recruiter account approval")}</h1>
    {resource.loading ? <p role="status">{t("Please wait.")}</p> : resource.error ? <p role="alert">{t("Could not check your approval status. Please try again.")}</p> : <p role="status">{t(resource.data?.approval_status === "rejected" ? "Your recruiter request was rejected. Please contact the campus team." : "Your recruiter account is waiting for administrator approval. You cannot access the recruiter workspace yet.")}</p>}
    <div className={s.actions}><button disabled={resource.loading} onClick={resource.retry}>{t("Refresh")}</button><button className={s.secondary} onClick={onLogout}>{t("Sign out")}</button></div>
  </main></div>;
}
