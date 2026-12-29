import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { useLocale } from "../i18n/Locale";
import { Button, Dialog, EmptyState } from "./components";
import FrameIcon from "./FrameIcon";
import f from "./StudentFrames.module.css";

const statuses = { IN_PROGRESS: "In progress", ACCEPTED: "Accepted", REJECTED: "Rejected" };
export default function StudentApplications() {
  const { t, date, number } = useLocale();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [filter, setFilter] = useState("");
  const [selected, setSelected] = useState(null);
  useEffect(() => {
    let current = true; setLoading(true); setError(false);
    api.studentApplications().then(data => { if (!Array.isArray(data)) throw new Error("Unexpected applications response"); if (current) setItems(data); }).catch(() => { if (current) setError(true); }).finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [attempt]);
  const visible = items.filter(item => !filter || item.decision === filter);
  return <section className={f.opportunities} aria-label={t("Applications")} aria-busy={loading}>
    <div className={f.hero}><div><p className={f.eyebrow}>{t("YOUR NEXT CHAPTER")}</p><h2>{t("Your applications")}</h2><p>{t("Keep track of the opportunities you have applied to.")}</p></div><a className={f.primaryButton} href="#offers">{t("Explore opportunities")}</a></div>
    <div className={f.applicationStats}>{Object.entries(statuses).map(([value, label]) => <div key={value}><span>{t(label)}</span><strong>{loading ? "—" : number(items.filter(item => item.decision === value).length)}</strong></div>)}</div>
    <div className={f.applicationFilters}><div role="group" aria-label={t("Application status")}><button aria-pressed={!filter} onClick={() => setFilter("")}>{t("All")}</button>{Object.entries(statuses).map(([value, label]) => <button key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>{t(label)}</button>)}</div><button className={f.textButton} disabled={loading} onClick={() => setAttempt(value => value + 1)}>{t("Refresh")}</button></div>
    {loading ? <p role="status">{t("Loading applications…")}</p> : error ? <div className={f.card} role="alert"><p>{t("Could not load applications. Please try again.")}</p><Button onClick={() => setAttempt(value => value + 1)}>{t("Try again")}</Button></div> : visible.length ? visible.map(item => <article className={f.card} key={item.id}><div className={f.offerHeader}><span className={f.avatar}>{item.company_name.slice(0, 2).toUpperCase()}</span><div><h2 dir="auto">{item.offer_title}</h2><p className={f.company} dir="auto">{item.company_name}</p></div><span className={f.status} data-status={item.decision}>{t(statuses[item.decision] || "In progress")}</span></div><div className={f.metadata}><span><FrameIcon name="pin" /><bdi>{item.location}</bdi></span><span><FrameIcon name="calendar" />{t("Applied on {date}", { date: date(item.applied_at.slice(0, 10)) })}</span></div><div className={f.cardFooter}><span className={f.company}>{t(item.decision === "ACCEPTED" ? "Check notifications for the recruiter's next steps." : item.decision === "REJECTED" ? "Keep exploring. Your next opportunity is ahead." : "Your application is awaiting the recruiter's decision.")}</span><button className={f.textButton} onClick={() => setSelected(item)}>{t("View application")}</button></div></article>) : <EmptyState title={t(items.length ? "No applications with this status." : "Your first application starts here.")}><a href="#offers">{t("Explore opportunities")}</a></EmptyState>}
    {selected && <Dialog title={selected.offer_title} onClose={() => setSelected(null)}><p className={f.company}>{selected.company_name}</p><p><span className={f.status} data-status={selected.decision}>{t(statuses[selected.decision])}</span></p><h3>{t("Your introduction")}</h3><p className={f.fullText} dir="auto">{selected.introduction || t("No introduction provided.")}</p><p className={f.company}>{t("Applied on {date}", { date: date(selected.applied_at.slice(0, 10)) })}</p><div className={f.dialogActions}><Button secondary onClick={() => setSelected(null)}>{t("Close")}</Button></div></Dialog>}
  </section>;
}
