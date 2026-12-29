import { useEffect, useState } from "react";
import { api } from "./lib/api";
import { useLocale, LanguageSwitcher } from "./i18n/Locale";
import s from "./App.module.css";

export default function CheckYourEmailPage({ email, onResend, onGoToLogin }) {
  const { t } = useLocale();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!email) {
      onGoToLogin();
    }
  }, [email, onGoToLogin]);

  async function resend() {
    setBusy(true);
    setNotice("");
    try {
      await api.resendVerification(email);
      setNotice(t("If this account exists and is not verified, a new email was sent."));
    } catch {
      setNotice(t("Could not resend the email. Please try again."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`${s.app} ${s.emailCheckPage}`}>
      <header className={s.header}>
        <a className={s.brand} href="#home" dir="ltr">1337 next.</a>
        <LanguageSwitcher />
      </header>
      <main className={s.emailCheckMain}>
        <section className={`${s.panel} ${s.emailCheckPanel}`}>
          <h1>{t("Check your email")}</h1>
          <p>{t("We sent a confirmation link to {email}.", { email })}</p>
          <p>{t("Open your inbox and click \"Yes, it's me\" to activate your account.")}</p>
          {notice && <p className={s.notice} role="status">{notice}</p>}
          <div className={s.emailCheckActions}>
            <button className={s.primary} disabled={busy} onClick={resend}>
              {busy ? t("Please wait…") : t("Resend email")}
            </button>
            <button className={s.textButton} type="button" onClick={onGoToLogin}>
              {t("Go to login")}
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
