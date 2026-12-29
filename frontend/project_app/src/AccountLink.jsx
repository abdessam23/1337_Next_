import { useRef, useState } from "react";
import { api } from "./lib/api";
import { useLocale, LanguageSwitcher, LocalizedForm } from "./i18n/Locale";
import { errorKey } from "./i18n/errors";
import s from "./App.module.css";

export default function AccountLink({ link, onExit }) {
  const { t } = useLocale();
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const reset = link.action === "reset-password";
  const title = reset ? "Reset your password" : link.action === "verify-email" ? "Verify your email" : "Reject account registration";
  async function submit(event) {
    event.preventDefault();
    if (pending.current || done || !link.valid) return;
    const form = new FormData(event.currentTarget);
    if (reset && form.get("new_password") !== form.get("confirm")) { setError("Passwords do not match."); return; }
    pending.current = true; setBusy(true); setError("");
    try {
      const result = await api.completeAccountLink(link.action, {
        uid: link.uid, token: link.token, ...(reset ? { new_password: form.get("new_password") } : {}),
      });
      if (link.action === "reject-email" && result.detail === "Account is already active.") {
        setError("This account is already active. Contact support for help.");
      } else {
        setDone(true);
        window.history.replaceState(null, "", "/#login");
      }
    } catch (failure) {
      const message = Object.values(failure.fields || {})[0] || "Something went wrong. Please try again.";
      setError(message === "Invalid or expired link." ? "This link is invalid or has expired. Request a new email." : errorKey(message));
    } finally { pending.current = false; setBusy(false); }
  }
  return <div className={s.app}>
    <header className={s.header}><a className={s.brand} href="/#home" dir="ltr">1337 next.</a><LanguageSwitcher /></header>
    <main className={s.accountMain}><section className={s.panel}>
      <h1>{t(title)}</h1>
      {!link.valid ? <p role="alert">{t("This link is invalid or has expired. Request a new email.")}</p> : done ?
        <p role="status">{t(reset ? "Your password has been reset. You can now sign in." : link.action === "verify-email" ? "Your email is verified. You can now sign in." : "The unverified registration has been removed.")}</p> :
        <LocalizedForm onSubmit={submit}>
          <fieldset disabled={busy} className={s.fieldset}>
            {reset ? <><label className={s.field}>{t("New password")}<input name="new_password" type="password" autoComplete="new-password" required /></label><label className={s.field}>{t("Confirm password")}<input name="confirm" type="password" autoComplete="new-password" required /></label></> :
              <p>{t(link.action === "verify-email" ? "Confirm that this email address belongs to you." : "Only continue if you did not request this account. This removes the unverified registration.")}</p>}
            {error && <p className={s.error} role="alert">{t(error)}</p>}
            <button className={s.primary} type="submit">{t(busy ? "Please wait…" : reset ? "Save new password" : link.action === "verify-email" ? "Verify email" : "Remove unverified registration")}</button>
          </fieldset>
        </LocalizedForm>}
      <button className={s.textButton} disabled={busy} onClick={onExit}>{t("Back to login")}</button>
    </section></main>
  </div>;
}
