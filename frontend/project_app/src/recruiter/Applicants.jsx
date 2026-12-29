import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
import { LocalizedForm, useLocale } from "../i18n/Locale";
import { decisions, listResponse, recruiterError } from "./data";
import { ResourceState } from "./shared";
import { useResource } from "./useResource";
import s from "../admin/AdminWorkspace.module.css";
import r from "./Recruiter.module.css";

export function Applicants({ offerId, go }) {
  const { t, date } = useLocale();
  const [decision, setDecision] = useState("");
  const [query, setQuery] = useState("");
  const load = useCallback(() => api.recruiterApplications({ ...(offerId ? { offer: offerId } : {}), ...(decision ? { decision } : {}) }).then(listResponse), [offerId, decision]);
  const resource = useResource(load);
  const visible = resource.data?.filter(item => [item.student_name, item.offer_title].join(" ").toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())) || [];
  return <><p className={s.eyebrow}>{t("APPLICANTS")}</p><h1>{t("Meet your applicants.")}</h1><p className={s.subtitle}>{t("Candidate data is visible only to authorized recruiters.")}</p>
    <div className={s.filters}><label>{t("Search applicants")}<input type="search" value={query} onChange={e => setQuery(e.target.value)} dir="auto" /></label><label>{t("Status")}<select value={decision} onChange={event => setDecision(event.target.value)}><option value="">{t("All")}</option>{Object.entries(decisions).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}</select></label>{offerId && <button className={s.secondary} onClick={() => go("applicants")}>{t("All applicants")}</button>}</div>
    <ResourceState resource={resource} />
    {resource.data && <section className={s.card}>{visible.length ? visible.map(application => <div className={s.row} key={application.id}><div><strong dir="auto">{application.student_name}</strong><p dir="auto">{application.offer_title}</p><p>{t(decisions[application.decision] || "Not provided")} · {application.applied_at && date(application.applied_at.slice(0, 10))}</p></div><button className={s.secondary} onClick={() => go(`applicants/${application.id}`)}>{t("View candidate")}</button></div>) : <p>{t("No applicants match this view.")}</p>}</section>}
  </>;
}
export function Candidate({ id, go }) {
  const { t } = useLocale();
  const load = useCallback(() => api.recruiterApplication(id), [id]);
  const resource = useResource(load);
  return <><button className={s.secondary} onClick={() => go("applicants")}>{t("Back to applicants")}</button><ResourceState resource={resource} />{resource.data && <CandidateDetails application={resource.data} />}</>;
}
function CandidateDetails({ application }) {
  const { t } = useLocale();
  const [decision, setDecision] = useState(application.decision);
  const [reason, setReason] = useState(application.internal_reason || "");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [cvBusy, setCvBusy] = useState(false);
  const [cvError, setCvError] = useState("");
  const sending = useRef(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  async function openCandidateCV() {
    const cvWindow = window.open("about:blank", "_blank");
    if (!cvWindow) {
      setCvError("Allow pop-ups to open the candidate CV.");
      return;
    }
    cvWindow.opener = null;
    setCvBusy(true);
    setCvError("");
    let cvUrl;
    try {
      const file = await api.recruiterApplicationCV(application.id);
      cvUrl = URL.createObjectURL(file);
      cvWindow.location.replace(cvUrl);
      window.setTimeout(() => URL.revokeObjectURL(cvUrl), 60000);
    } catch {
      cvWindow.close();
      if (cvUrl) URL.revokeObjectURL(cvUrl);
      if (mounted.current) setCvError("Could not open candidate CV. Please try again.");
    } finally {
      if (mounted.current) setCvBusy(false);
    }
  }
  async function save(event) {
    event.preventDefault();
    if (sending.current) return;
    sending.current = true; setSaving(true); setError(""); setMessage("");
    try {
      await api.decideApplication(application.id, { decision, internal_reason: reason.trim() });
      if (mounted.current) setMessage("Application decision saved.");
    } catch (failure) { if (mounted.current) setError(recruiterError(failure)); }
    finally { sending.current = false; if (mounted.current) setSaving(false); }
  }
  return <>
    <section className={s.card}><div className={r.cardHeading}><h1 dir="auto">{application.student_name}</h1></div><p className={s.subtitle} dir="auto">{application.offer_title}</p>
      <h2>{t("About the candidate")}</h2><p className={r.description} dir="auto">{application.student_details || t("Not provided")}</p>
      <h2>{t("Skills")}</h2><p dir="auto">{application.student_skills?.join(", ") || t("Not provided")}</p>
      <h2>{t("Introduction")}</h2><p className={r.description} dir="auto">{application.introduction || t("Not provided")}</p>
      {application.student_has_cv ? <><button type="button" className={s.secondary} disabled={cvBusy} onClick={openCandidateCV}>{t(cvBusy ? "Opening candidate CV..." : "Open candidate CV")}</button>{cvError && <p role="alert">{t(cvError)}</p>}</> : <p>{t("No CV uploaded yet.")}</p>}
    </section>
    <LocalizedForm className={s.form} onSubmit={save} aria-busy={saving}>
      <h2>{t("Application decision")}</h2>
      {message && <p className={s.notice} role="status">{t(message)}</p>}{error && <p className={s.notice} role="alert">{t(error)}</p>}
      <fieldset className={s.formFields} disabled={saving}>
        <label>{t("Status")}<select value={decision} onChange={e => { setDecision(e.target.value); setMessage(""); }}>{Object.entries(decisions).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}</select></label>
        <label>{t("Internal reason")}<textarea rows={3} value={reason} onChange={e => { setReason(e.target.value); setMessage(""); }} dir="auto" /></label>
        <p className={s.subtitle}>{t("Accepting an in-progress application notifies the student.")}</p>
        <button type="submit">{t(saving ? "Saving decision..." : "Save decision")}</button>
      </fieldset>
    </LocalizedForm>
  </>;
}
