import { useCallback, useRef, useState } from "react";
import { api } from "../lib/api";
import { useLocale, LocalizedForm } from "../i18n/Locale";
import { useResource } from "../recruiter/useResource";
import { recruiterApprovalsEnabled } from "../recruiter/approvalConfig";
import { Button, Dialog } from "../workspace/components";
import s from "./AdminWorkspace.module.css";

export default function RecruiterRequests() {
  const { t } = useLocale();
  return <><h1>{t("Recruiter requests")}</h1><p className={s.subtitle}>{t("Review company accounts before granting recruiter access.")}</p>
    {recruiterApprovalsEnabled ? <RequestList /> : <section className={s.card}><p>{t("Recruiter approval requests are not available yet.")}</p></section>}
  </>;
}
function RequestList() {
  const { t, date } = useLocale();
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const [notice, setNotice] = useState("");
  const [deletingId, setDeletingId] = useState(null);
  const deletePending = useRef(false);
  const load = useCallback(() => api.recruiterRequests({ page }).then(data => {
    if (!Array.isArray(data?.results)) throw new Error("Unexpected requests response");
    return data;
  }), [page]);
  const resource = useResource(load);
  async function cancelRequest(item) {
    if (deletePending.current || !window.confirm(t("Delete {name}? This cannot be undone.", { name: item.username }))) return;
    deletePending.current = true;
    setDeletingId(item.id);
    setNotice("");
    try {
      await api.cancelRecruiterRequest(item.id);
      setNotice("Recruiter request canceled and account deleted.");
      resource.retry();
    } catch {
      setNotice("Could not cancel recruiter request. Please refresh and try again.");
    } finally {
      deletePending.current = false;
      setDeletingId(null);
    }
  }
  return <>
    <div className={s.filters}><button className={s.secondary} disabled={resource.loading} onClick={resource.retry}>{t("Refresh")}</button></div>
    {notice && <p className={s.notice} role="status">{t(notice)}</p>}
    {resource.loading && <p role="status">{t("Please wait.")}</p>}
    {resource.error && <section className={s.card} role="alert"><p>{t("Could not load recruiter requests.")}</p><button onClick={resource.retry}>{t("Try again")}</button></section>}
    {resource.data && <section className={s.card}>
      {!resource.data.results.length && <p>{t("No recruiter requests match this view.")}</p>}
      {resource.data.results.map(item => <article key={item.id} className={s.row}><div><h2 dir="auto">{item.company_name}</h2><strong dir="auto">{item.username}</strong><p dir="auto">{item.email}</p>{item.date_joined && <p>{date(item.date_joined.slice(0, 10))}</p>}</div>
        {!item.verified && <div className={s.actions}>
          <button disabled={deletingId !== null} onClick={() => setSelected({ item })}>{t("Approve")}</button>
          <button className={s.danger} disabled={deletingId !== null} onClick={() => cancelRequest(item)}>{t(deletingId === item.id ? "Please wait." : "Cancel")}</button>
        </div>}
      </article>)}
      <div className={s.actions}><button className={s.secondary} disabled={!resource.data.previous} onClick={() => setPage(n => n - 1)}>{t("Previous")}</button><button className={s.secondary} disabled={!resource.data.next} onClick={() => setPage(n => n + 1)}>{t("Next")}</button></div>
    </section>}
    {selected && <Decision selected={selected} onClose={() => setSelected(null)} onSaved={(result) => { setNotice(result.email_sent === false ? "Recruiter approved, but the notification email could not be sent." : "Recruiter approved."); setSelected(null); resource.retry(); }} />}
  </>;
}
function Decision({ selected: { item }, onClose, onSaved }) {
  const { t } = useLocale();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  async function submit(event) {
    event.preventDefault(); if (pending.current) return;
    pending.current = true; setBusy(true); setError("");
    try {
      const result = await api.approveRecruiter(item.id);
      if (result?.user?.verified !== true || result?.user?.is_active !== true) throw new Error("Unconfirmed decision");
      onSaved(result);
    } catch (failure) { setError(failure.status === 409 ? "This request has already been reviewed. Refresh the list." : "Could not confirm the decision. Refresh the list before trying again."); }
    finally { pending.current = false; setBusy(false); }
  }
  return <Dialog title={t("Approve recruiter")} onClose={() => { if (!pending.current) onClose(); }}>
    <p dir="auto">{item.company_name} · {item.username}</p><p>{t("Approval grants access to the recruiter workspace.")}</p>
    <LocalizedForm className={s.form} onSubmit={submit}>
      {error && <p role="alert">{t(error)}</p>}
      <div className={s.actions}><Button secondary type="button" disabled={busy} onClick={onClose}>{t("Cancel")}</Button><Button type="submit" disabled={busy || Boolean(error)}>{t(busy ? "Please wait." : "Confirm decision")}</Button></div>
    </LocalizedForm>
  </Dialog>;
}
