import { useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
import { isStudentDemo } from "../lib/studentDemo";
import { useLocale, LocalizedForm } from "../i18n/Locale";
import { Button, Dialog } from "./components";
import CVDownload from "./CVDownload";
import f from "./StudentFrames.module.css";

export default function ApplicationDialog({ offer, user, onClose, onApplied }) {
  const { t } = useLocale();
  const [profile, setProfile] = useState(null);
  const [checking, setChecking] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [existing, setExisting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  useEffect(() => {
    if (user?.role !== "STUDENT") return;
    let current = true;
    setChecking(true); setLoadError(false);
    Promise.all([api.profile("STUDENT"), api.studentApplications()]).then(([data, applications]) => {
      if (!Array.isArray(applications)) throw new Error("Unexpected applications response");
      if (current) { setProfile(data); setExisting(applications.some(item => item.offer === offer.id)); }
    }).catch(() => { if (current) setLoadError(true); }).finally(() => { if (current) setChecking(false); });
    return () => { current = false; };
  }, [user?.id, user?.role, offer.id, attempt]);
  async function submit(event) {
    event.preventDefault();
    if (pending.current || !profile?.cv_file || checking || existing) return;
    pending.current = true; setBusy(true); setError("");
    try {
      await api.applyToOffer({ offer: offer.id, introduction: new FormData(event.currentTarget).get("introduction").trim() });
      setSubmitted(true); onApplied(offer.id);
    } catch (failure) {
      if (failure.code === "already_applied") { setExisting(true); onApplied(offer.id); }
      else setError(failure.code === "cv_required" ? "Upload a CV before applying." : failure.code === "offer_unavailable" ? "This offer is no longer accepting applications." : failure.status === 401 ? "Please sign in again." : "We could not confirm your application. Check Applications before trying again.");
    } finally { pending.current = false; setBusy(false); }
  }
  return <Dialog title={offer.title} onClose={() => { if (!pending.current) onClose(); }} busy={busy} eyebrow={t("YOUR APPLICATION")} className={f.applicationDialog}>
    <div className={f.application}>
      <p className={f.company} dir="auto">{offer.company}{offer.location && <> · {offer.location}</>}</p>
      {submitted || existing ? <div className={f.successPanel} role="status"><strong>{t(submitted ? "Application submitted" : "You have already applied")}</strong><p>{t(isStudentDemo ? "Saved in this demo only. No employer has been contacted." : submitted ? "Your application is saved. Follow its progress in Applications." : "Follow this application in your applications list.")}</p><div className={f.dialogActions}><Button secondary onClick={onClose}>{t("Close")}</Button><a className={f.primaryButton} href="#applications" onClick={onClose}>{t("View applications")}</a></div></div> : <>
        <div className={f.applicationDescription} dir="auto">{offer.description}</div>
        {user?.role === "STUDENT" ? <LocalizedForm onSubmit={submit} aria-busy={busy || checking}>
          <dl className={f.applicationDetails}><div><dt>{t("Applicant")}</dt><dd dir="auto">{[user.first_name, user.last_name].filter(Boolean).join(" ") || user.username}</dd></div><div><dt>{t("Your CV")}</dt><dd>{checking ? <span role="status">{t("Loading profile.")}</span> : loadError ? <span>{t("Could not load your application details.")}</span> : profile?.cv_file ? <CVDownload filename={profile.cv_file} /> : <a href="#profile" onClick={onClose}>{t("Upload CV")}</a>}</dd></div></dl>
          {loadError && <div role="alert"><p>{t("Could not load your application details.")}</p><Button secondary type="button" onClick={() => setAttempt(value => value + 1)}>{t("Try again")}</Button></div>}
          {!checking && !loadError && <><label className={f.applicationField}>{t("Introduction (optional)")}<textarea name="introduction" rows={4} maxLength={2000} disabled={busy} dir="auto" placeholder={t("Tell the team why this opportunity interests you.")} /></label><p className={f.localNote}>{t("Your introduction and current profile CV will be visible to this recruiter.")}</p>{!profile?.cv_file && <p className={f.integrationNote}>{t("Upload a CV before applying.")}</p>}</>}
          {isStudentDemo && <p className={f.integrationNote}>{t("Demo application. Nothing will be sent to an employer.")}</p>}
          {error && <p className={f.error} role="alert">{t(error)} <a href="#applications" onClick={onClose}>{t("View applications")}</a></p>}
          <div className={f.dialogActions}><Button secondary type="button" disabled={busy} onClick={onClose}>{t("Cancel")}</Button><Button type="submit" disabled={busy || checking || loadError || !profile?.cv_file}>{t(busy ? "Submitting…" : "Submit Application")}</Button></div>
        </LocalizedForm> : <><p>{t("Sign in with a student account to apply.")}</p><div className={f.dialogActions}><Button secondary onClick={onClose}>{t("Cancel")}</Button><a className={f.primaryButton} href="#login" onClick={onClose}>{t("Sign in")}</a></div></>}
      </>}
    </div>
  </Dialog>;
}
