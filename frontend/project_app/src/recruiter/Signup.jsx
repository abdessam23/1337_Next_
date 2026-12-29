import { useRef, useState } from "react";
import { api } from "../lib/api";
import { useLocale, LocalizedForm } from "../i18n/Locale";
import { errorKey } from "../i18n/errors";
import s from "../App.module.css";

export default function RecruiterSignup({ onBusyChange }) {
  const { t } = useLocale();
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errors, setErrors] = useState({});
  const [show, setShow] = useState(false);
  const pending = useRef(false);
  async function submit(event) {
    event.preventDefault();
    if (pending.current || submitted) return;
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    if (data.password !== data.confirm_password) { setErrors({ confirm_password: "Passwords do not match." }); return; }
    pending.current = true; setBusy(true); onBusyChange(true); setErrors({});
    try {
      const result = await api.requestRecruiterAccount({ username: data.username.trim(), email: data.email.trim(), password: data.password, company_name: data.company_name.trim() });
      if (result?.user?.username !== data.username.trim() || result?.user?.email !== data.email.trim()) throw new Error("Unconfirmed approval request");
      form.reset(); setSubmitted(true);
    } catch (error) { setErrors(error.fields || { form: "Your request could not be confirmed. Please contact support before trying again." }); }
    finally { pending.current = false; setBusy(false); onBusyChange(false); }
  }
  if (submitted) return <div className={s.notice} role="status"><h2>{t("Request submitted")}</h2><p>{t("The manager will process your request")}</p></div>;
  return <>
    <p className={s.subtitle}>{t("Submit your company details. An administrator must approve your account before you can recruit.")}</p>
    <LocalizedForm onSubmit={submit}>
      <fieldset className={s.fieldset} disabled={busy}>
        {[["username", "Username", "text", "username", 150], ["email", "Email address", "email", "email", 254], ["password", "Password", show ? "text" : "password", "new-password", undefined], ["confirm_password", "Confirm password", show ? "text" : "password", "new-password", undefined], ["company_name", "Company name", "text", "organization", 150]].map(([name, label, type, autocomplete, max]) => <div className={s.field} key={name}>
          <label htmlFor={`recruiter-${name}`}>{t(label)}</label><input id={`recruiter-${name}`} name={name} type={type} autoComplete={autocomplete} maxLength={max} required dir={name === "email" ? "ltr" : "auto"} aria-invalid={Boolean(errors[name])} aria-describedby={errors[name] ? `recruiter-${name}-error` : undefined} />
          {errors[name] && <span id={`recruiter-${name}-error`} className={s.fieldError}>{t(errorKey(errors[name]))}</span>}
        </div>)}
        <label className={s.checkbox}><input type="checkbox" checked={show} onChange={e => setShow(e.target.checked)} />{t("Show password")}</label>
        {errors.form && <p className={s.error} role="alert">{t(errorKey(errors.form))}</p>}
        <button className={s.primary} type="submit" disabled={busy || submitted}>{t(busy ? "Please wait." : "Submit for approval")}</button>
      </fieldset>
    </LocalizedForm>
  </>;
}
