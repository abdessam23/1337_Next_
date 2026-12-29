import { useCallback, useRef, useState } from "react";
import { api } from "../lib/api";
import { useLocale } from "../i18n/Locale";
import { useResource } from "../recruiter/useResource";
import { Button, Dialog } from "../workspace/components";
import s from "./AdminWorkspace.module.css";

const types = { STUDENT_REVIEW: "Student review", INTERNSHIP_OFFER: "Internship offer", WEBSITE_ISSUE: "Website issue", OTHER_CONTENT: "Other" };
const statuses = { PENDING: "Pending", RESOLVED: "Resolved", DISMISSED: "Dismissed" };
const pageSize = 10;
export default function Reports() {
  const { t, number, date } = useLocale();
  const [status, setStatus] = useState("PENDING");
  const [type, setType] = useState("");
  const [query, setQuery] = useState("");
  const [order, setOrder] = useState("newest");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const [notice, setNotice] = useState("");
  const load = useCallback(() => api.adminReports({ status: "all" }).then(data => {
    if (!Array.isArray(data)) throw new Error("Unexpected reports response");
    return data;
  }), []);
  const resource = useResource(load);
  const reports = resource.data || [];
  const filtered = reports.filter(report => (!status || report.status === status) && (!type || report.reported_item === type) &&
    [report.id, report.reporter_name, report.reported_user_name, report.message].join(" ").toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
    .sort((a, b) => (order === "newest" ? -1 : 1) * (String(a.created_at || "").localeCompare(String(b.created_at || "")) || a.id - b.id));
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pages);
  function filter(setter, value) { setter(value); setPage(1); setNotice(""); }
  return <><h1>{t("Reports")}</h1><p className={s.subtitle}>{t("Review reports submitted by students and recruiters.")}</p>
    {resource.data && <div className={s.reportMetrics}>{[["Total reports", reports.length], ...Object.entries(statuses).map(([key, label]) => [label, reports.filter(r => r.status === key).length])].map(([label, count]) => <section key={label} className={s.card}><p>{t(label)}</p><strong className={s.metric}>{number(count)}</strong></section>)}</div>}
    <div className={s.filters}>
      <label>{t("Search reports")}<input type="search" value={query} onChange={e => filter(setQuery, e.target.value)} dir="auto" /></label>
      <label>{t("Item type")}<select aria-label={t("Item type")} value={type} onChange={e => filter(setType, e.target.value)}><option value="">{t("All")}</option>{Object.entries(types).map(([key, label]) => <option key={key} value={key}>{t(label)}</option>)}</select></label>
      <label>{t("Status")}<select aria-label={t("Status")} value={status} onChange={e => filter(setStatus, e.target.value)}><option value="">{t("All")}</option>{Object.entries(statuses).map(([key, label]) => <option key={key} value={key}>{t(label)}</option>)}</select></label>
      <label>{t("Sort reports")}<select aria-label={t("Sort reports")} value={order} onChange={e => filter(setOrder, e.target.value)}><option value="newest">{t("Newest first")}</option><option value="oldest">{t("Oldest first")}</option></select></label>
      <button disabled={resource.loading} onClick={resource.retry}>{t("Refresh")}</button>
    </div>
    {notice && <p role="status">{t(notice)}</p>}
    {resource.loading && <p role="status">{t("Please wait.")}</p>}
    {resource.error && <section className={s.card} role="alert"><h2>{t("Report queue unavailable")}</h2><p>{t("Reports could not be loaded. Please try again later.")}</p><button onClick={resource.retry}>{t("Try again")}</button></section>}
    {resource.data && <section className={s.card}>
      {!filtered.length ? <p>{t("No reports match this view.")}</p> : <div className={s.tableScroll} role="region" aria-label={t("Reports")} tabIndex={0}><table className={s.reportTable}>
        <thead><tr>{["Reporter", "Reported user", "Item type", "Message", "Status", "Actions"].map(label => <th scope="col" key={label}>{t(label)}</th>)}</tr></thead>
        <tbody>{filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize).map(report => <tr key={report.id}>
          <td><bdi>{report.reporter_name || report.reporter}</bdi><small>{t("Report #{id}", { id: report.id })}</small>{report.created_at && <small>{date(report.created_at.slice(0, 10))}</small>}</td>
          <td><bdi>{report.reported_user_name || report.reported_user || t("Not provided")}</bdi></td>
          <td>{t(types[report.reported_item] || "Other")}{report.content_status === "hidden" && <small>{t("Content hidden")}</small>}</td>
          <td className={s.reportMessage} dir="auto">{report.message}</td><td>{t(statuses[report.status] || "Not provided")}</td>
          <td>{report.status === "PENDING" && <div className={s.actions}>
            {report.reported_content && ["STUDENT_REVIEW", "INTERNSHIP_OFFER"].includes(report.reported_item)
              ? <>
                <button className={s.secondary} onClick={() => setSelected({ report, action: "dismiss" })}>{t("Dismiss report")}</button>
                <button onClick={() => setSelected({ report, action: "hide" })}>{t("Hide content")}</button>
                <button className={s.danger} onClick={() => setSelected({ report, action: "delete-post" })}>{t("Delete reported content")}</button>
              </>
              : <>
                <button onClick={() => setSelected({ report, action: "resolve" })}>{t("Resolve report")}</button>
                <button className={s.secondary} onClick={() => setSelected({ report, action: "dismiss" })}>{t("Dismiss report")}</button>
              </>}
          </div>}</td>
        </tr>)}</tbody>
      </table></div>}
      <div className={s.actions}><button className={s.secondary} disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>{t("Previous")}</button><span>{t("Page {page} of {pages}", {page: number(currentPage), pages: number(pages)})}</span><button className={s.secondary} disabled={currentPage === pages} onClick={() => setPage(currentPage + 1)}>{t("Next")}</button></div>
    </section>}
    {selected && <ReportAction selected={selected} onClose={() => setSelected(null)} onSaved={() => { setNotice("Report updated."); setSelected(null); resource.retry(); }} />}
  </>;
}
function ReportAction({ selected: { report, action }, onClose, onSaved }) {
  const { t } = useLocale();
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  async function submit() {
    if (pending.current) return;
    pending.current = true; setBusy(true); setError(false);
    try { await api.actOnReport(report.id, action); onSaved(); }
    catch { setError(true); }
    finally { pending.current = false; setBusy(false); }
  }
  return <Dialog title={t("Report #{id}", { id: report.id })} onClose={() => { if (!pending.current) onClose(); }}>
    <p>{t(action === "delete-post"
      ? report.reported_item === "INTERNSHIP_OFFER"
        ? "Delete this offer and its applications permanently, and resolve this report?"
        : "This permanently deletes the reported content and resolves the report."
      : action === "hide"
        ? "Hide this content from public view and resolve the report? The content will not be deleted."
      : action === "resolve"
        ? "Mark this report as resolved without deleting its content?"
        : "Dismiss this report without deleting its content?")}</p>
    {["resolve", "hide", "delete-post"].includes(action) && report.reported_content && <section className={s.reportContent}>
      <h2>{t("Reported content")}</h2>
      <p><strong>{t("Reported user")}: </strong><bdi>{report.reported_content.author || report.reported_user_name || t("Not provided")}</bdi></p>
      {report.reported_content.title && <p><strong>{t("Title")}: </strong><span>{report.reported_content.title}</span></p>}
      {report.reported_content.company && <p><strong>{t("Company")}: </strong><span>{report.reported_content.company}</span></p>}
      {report.reported_content.location && <p><strong>{t("Location")}: </strong><span>{report.reported_content.location}</span></p>}
      {report.reported_content.text && <p className={s.reportContentText}><strong>{t("Content")}: </strong><span>{report.reported_content.text}</span></p>}
    </section>}
    <p dir="auto">{report.message}</p>
    {error && <p role="alert">{t("Could not update the report. Refresh the list before trying again.")}</p>}
    <div className={s.actions}><Button secondary disabled={busy} onClick={onClose}>{t("Cancel")}</Button><Button disabled={busy || error} onClick={submit}>{t(busy ? "Please wait." : action === "hide" ? "Hide content" : action === "delete-post" ? "Delete reported content" : "Confirm decision")}</Button></div>
  </Dialog>;
}
