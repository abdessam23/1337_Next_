import { useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
import { isStudentDemo } from "../lib/studentDemo";
import { LocalizedForm, useLocale } from "../i18n/Locale";
import { errorKey } from "../i18n/errors";
import { Button } from "./components";
import s from "./StudentProfile.module.css";

function Drawer({ title, submitLabel, busy, onClose, onSubmit, children }) {
  const { t } = useLocale();
  const dialog = useRef(null);
  useEffect(() => {
    const node = dialog.current, previous = document.activeElement;
    node.showModal();
    return () => { node.close(); previous?.focus(); };
  }, []);
  return <dialog ref={dialog} className={s.drawer} aria-labelledby="profile-editor-title" onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}>
    <LocalizedForm onSubmit={onSubmit} aria-busy={busy}>
      <header className={s.drawerHeader}><button className={s.drawerBack} type="button" onClick={onClose} disabled={busy} aria-label={t("Close dialog")}><span aria-hidden="true">‹</span></button><h2 id="profile-editor-title">{t(title)}</h2><Button type="submit" disabled={busy}>{t(busy ? "Please wait." : submitLabel)}</Button></header>
      {children}
      <div className={s.actions}><Button secondary type="button" disabled={busy} onClick={onClose}>{t("Cancel")}</Button></div>
    </LocalizedForm>
  </dialog>;
}

export function PersonalEditor({ user, onSave, onClose }) {
  const { t } = useLocale();
  const [values, setValues] = useState({ username: user.username || "", email: user.email || "", current_password: "", new_password: "", confirm_password: "" });
  const [busy, setBusy] = useState(false);
  const [fields, setFields] = useState({});
  const [error, setError] = useState("");
  const submitting = useRef(false);
  const hasPassword = user.has_password !== false;
  const sensitive = values.email.trim().toLowerCase() !== (user.email || "").toLowerCase() || Boolean(values.new_password);
  async function submit(event) {
    event.preventDefault();
    if (submitting.current) return;
    if (values.new_password !== values.confirm_password) { setFields({ confirm_password: "Passwords do not match." }); return; }
    submitting.current = true; setBusy(true); setFields({}); setError("");
    const body = { username: values.username.trim(), email: values.email.trim() };
    if (sensitive) body.current_password = values.current_password;
    if (values.new_password) body.new_password = values.new_password;
    try { onSave(await api.updateAccount(body)); }
    catch (failure) {
      setFields(failure.status === 400 ? failure.fields || {} : {});
      setError([404, 405, 501].includes(failure.status) ? "Account changes are not available yet. Your changes are still here." : failure.status === 400 ? "Please check your details." : "Could not save your account. Your changes are still here.");
    } finally { submitting.current = false; setBusy(false); }
  }
  function field(name, label, { type = "text", required = false, autoComplete, disabled = false, maxLength = 150 } = {}) {
    return <div className={s.field}><label htmlFor={`personal-${name}`}>{t(label)}</label><input id={`personal-${name}`} name={name} type={type} value={values[name]} required={required} autoComplete={autoComplete} maxLength={maxLength} disabled={busy || disabled} dir={name === "email" || name === "username" ? "ltr" : "auto"} onChange={event => setValues(current => ({ ...current, [name]: event.target.value }))} aria-invalid={Boolean(fields[name])} aria-describedby={fields[name] ? `personal-${name}-error` : undefined} />{fields[name] && <span id={`personal-${name}-error`} className={s.error}>{t(errorKey(fields[name]))}</span>}</div>;
  }
  return <Drawer title="Personal" submitLabel="Update" busy={busy} onSubmit={submit} onClose={() => { if (!submitting.current) onClose(); }}>
    <p className={s.muted}>{t("Keep your personal information up to date for future applications.")}</p>
    {field("username", "Username", { required: true, autoComplete: "username" })}
    {field("email", "Email address", { type: "email", required: true, autoComplete: "email", disabled: !hasPassword, maxLength: 254 })}
    <section className={s.passwordSection} aria-labelledby="password-section-title"><h3 id="password-section-title">{t("Change password")}</h3>
      {hasPassword ? <><p className={s.muted}>{t("Leave the new password blank to keep your current password. Your current password is required to change your email or password.")}</p>
        {field("current_password", "Current password", { type: "password", required: sensitive, autoComplete: "current-password", maxLength: 128 })}
        {field("new_password", "New password", { type: "password", autoComplete: "new-password", maxLength: 128 })}
        {field("confirm_password", "Confirm new password", { type: "password", required: Boolean(values.new_password), autoComplete: "new-password", maxLength: 128 })}
      </> : <p className={s.muted}>{t("Sign out and use password recovery to set a password before changing your email or password.")}</p>}
    </section>
    {isStudentDemo && <p className={s.muted}>{t("Demo mode: no password will be changed or email sent.")}</p>}
    {fields.form && <p role="alert" className={s.error}>{t(errorKey(fields.form))}</p>}
    {error && <p role="alert" className={s.error}>{t(error)}</p>}
  </Drawer>;
}

export function AboutEditor({ profile, onSave, onClose }) {
  const { t } = useLocale();
  const [details, setDetails] = useState(profile.profile_details || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submitting = useRef(false);
  async function submit(event) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true; setBusy(true); setError("");
    try { onSave(await api.updateProfile("STUDENT", { profile_details: details.trim() })); }
    catch { setError("Could not save About you. Your changes are still here."); }
    finally { submitting.current = false; setBusy(false); }
  }
  return <Drawer title="Edit about you" submitLabel="Update" busy={busy} onSubmit={submit} onClose={() => { if (!submitting.current) onClose(); }}>
    <p className={s.muted}>{t("Tell recruiters about your interests, experience, and goals.")}</p>
    <div className={s.field}><label htmlFor="student-about">{t("About you")}</label><textarea id="student-about" name="profile_details" rows={7} value={details} disabled={busy} dir="auto" onChange={event => setDetails(event.target.value)} aria-describedby={error ? "student-about-error" : undefined} /></div>
    {error && <p id="student-about-error" role="alert" className={s.error}>{t(error)}</p>}
  </Drawer>;
}

export function SkillEditor({ onSave, onClose }) {
  const { t } = useLocale();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submitting = useRef(false);
  async function submit(event) {
    event.preventDefault();
    if (submitting.current) return;
    const name = new FormData(event.currentTarget).get("name").trim();
    if (!name) { setError("Enter a skill name."); return; }
    submitting.current = true; setBusy(true); setError("");
    try { onSave(await api.addSkill(name)); }
    catch (failure) { setError([404, 405, 501].includes(failure.status) ? "Adding skills is not available yet. Your skill has not been saved." : "Could not add this skill. Please try again."); }
    finally { submitting.current = false; setBusy(false); }
  }
  return <Drawer title="Add a skill" submitLabel="Add skill" busy={busy} onSubmit={submit} onClose={() => { if (!submitting.current) onClose(); }}>
    <p className={s.muted}>{t("Add a skill you want recruiters to see. Skills you add stay when you replace your CV.")}</p>
    <div className={s.field}><label htmlFor="student-skill-name">{t("Skill name")}</label><input id="student-skill-name" name="name" required maxLength={100} disabled={busy} dir="auto" autoComplete="off" placeholder={t("For example, React or project management")} aria-invalid={Boolean(error)} aria-describedby={error ? "student-skill-error" : undefined} /></div>
    {error && <p id="student-skill-error" role="alert" className={s.error}>{t(error)}</p>}
  </Drawer>;
}
