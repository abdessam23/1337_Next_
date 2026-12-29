import { useEffect, useRef, useState } from "react";
import { api } from "./lib/api";
import { useLocale, LanguageSwitcher } from "./i18n/Locale";
import s from "./App.module.css";

export default function EmailVerificationPage({ link, onExit }) {
  const { t } = useLocale();
  const [state, setState] = useState("loading"); // "loading" | "success" | "error"
  const [message, setMessage] = useState("");
  const settled = useRef(false);

  useEffect(() => {
    // React StrictMode in development runs effects twice; call the backend once.
    if (settled.current) return;
    let cancelled = false;
    (async () => {
      try {
        const result = await api.completeAccountLink(link.action, {
          uid: link.uid,
          token: link.token,
        });
        if (cancelled) return;
        settled.current = true;
        setState("success");
        setMessage(result.detail || "");
      } catch (failure) {
        if (cancelled) return;
        settled.current = true;
        setState("error");
        setMessage(
          Object.values(failure.fields || {})[0] ||
            t("This link is invalid or has expired. Request a new email."),
        );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [link.action, link.uid, link.token]);

  function goLogin() {
    window.history.replaceState(null, "", "/");
    onExit();
  }

  const verifying = link.action === "verify-email";
  return (
    <div className={s.app}>
      <header className={s.header}>
        <a className={s.brand} href="#home" dir="ltr">1337 next.</a>
        <LanguageSwitcher />
      </header>
      <main className={s.accountMain}>
        <section className={s.panel}>
          <h1>{t(verifying ? "Verify your email" : "Reject account registration")}</h1>
          {state === "loading" && <p role="status">{t("Please wait…")}</p>}
          {state === "success" && (
            <>
              <p role="status">
                {message ||
                  t(
                    verifying
                      ? "Your email is verified. You can now sign in."
                      : "The account will not be activated.",
                  )}
              </p>
              <button className={s.primary} type="button" onClick={goLogin}>
                {t("Go to login")}
              </button>
            </>
          )}
          {state === "error" && (
            <>
              <p role="alert">{message}</p>
              <button className={s.textButton} type="button" onClick={goLogin}>
                {t("Back to login")}
              </button>
            </>
          )}
        </section>
      </main>
    </div>
  );
}
