import RecruiterSignup from "./recruiter/Signup";
import { useEffect, useRef, useState } from "react";
import { useLocale, LocalizedForm } from "./i18n/Locale";
import { errorKey } from "./i18n/errors";
import s from "./App.module.css";

export default function AuthDialog({ mode, busy: appBusy, errors, notice, show, setShow, field, submit, change, onClose, resendEmail, onResend }) {
  const { t } = useLocale();
  const ref = useRef(null);
  const [membership, setMembership] = useState("STUDENT");
  const [recruiterBusy, setRecruiterBusy] = useState(false);
  const busy = appBusy || recruiterBusy;
  
  const register = mode === "register";
  const isOtp = mode === "otp"; // NEW: Determine if we are in the 2FA flow
  const recruiter = register && membership === "CEO";

  useEffect(() => {
    const dialog = ref.current;
    const previous = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.showModal();
    return () => { dialog.close(); document.body.style.overflow = overflow; previous?.focus(); };
  }, []);

  useEffect(() => { ref.current?.querySelector("input")?.focus(); }, [mode]);

  function trapFocus(event) {
    if (event.key !== "Tab") return;
    const controls = [...ref.current.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled), a[href]')];
    const first = controls[0], last = controls.at(-1);
    if (!first) { event.preventDefault(); return; }
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }

  return <dialog ref={ref} className={s.authDialog} aria-labelledby="auth-title" aria-describedby="auth-subtitle" onKeyDown={trapFocus} onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}>
    <button className={s.close} type="button" aria-label={t("Close dialog")} onClick={onClose} disabled={busy}>×</button>
    
    {/* NEW: Dynamic Title & Subtitle based on OTP mode */}
    <h1 id="auth-title">{t(isOtp ? "Security Verification" : register ? "Join the community." : "Welcome back.")}</h1>
    <p id="auth-subtitle" className={s.subtitle}>{t(isOtp ? "We sent a 6-digit code to your email." : register ? "Choose your membership type to get started." : "Sign in to your 1337 next. account")}</p>
    
    {register && !isOtp && <div className={s.membership} role="group" aria-label={t("Account role")}><button type="button" aria-pressed={!recruiter} disabled={busy} onClick={() => setMembership("STUDENT")}>{t("Student")}<span>●</span></button><button type="button" aria-pressed={recruiter} disabled={busy} onClick={() => setMembership("CEO")}>{t("HR (Recruiter)")}</button></div>}
    
    {!recruiter && notice && <p className={s.notice} role="status">{t(notice)}</p>}
    {!recruiter && Object.keys(errors).length > 0 && <div className={s.error} role="alert">{errors.form ? t(errors.form) : t(errorKey("Please check the highlighted fields."))}</div>}
    {!register && resendEmail && (
      <p className={s.notice} role="status">
        <button className={s.resendVerification} type="button" disabled={busy} onClick={onResend}>
          {t("Resend verification email to {email}?", { email: resendEmail })}
        </button>
      </p>
    )}
    
    {recruiter ? <RecruiterSignup onBusyChange={setRecruiterBusy} /> : <LocalizedForm key={mode} onSubmit={submit}>
      <fieldset disabled={busy || recruiter} className={s.fieldset}>
        
        {isOtp ? (
          /* NEW: The 2FA Form Inputs */
          <>
            <input 
              name="otp_code"
              type="text" 
              maxLength="6" 
              placeholder="000000" 
              autoComplete="one-time-code"
              style={{ width: '100%', letterSpacing: '0.5em', textAlign: 'center', fontSize: '1.5rem', padding: '0.75rem', borderRadius: '0.375rem', border: '1px solid #E5E5E5', marginBottom: '1rem', color: '#0A0A0A', boxSizing: 'border-box', outlineColor: '#007BA7' }}
              required 
            />
            <button className={s.primary} type="submit" style={{ backgroundColor: '#007BA7' }}>
              {t(busy ? "Verifying…" : "Verify & Login")}
            </button>
          </>
        ) : (
          /* EXISTING: The Standard Login/Register Inputs */
          <>
            {field("username", "Username", "text", "username")}
            {register && field("email", "Email address", "email", "email")}
            {field("password", "Password", show ? "text" : "password", register ? "new-password" : "current-password")}
            {register && field("confirmPassword", "Confirm password", show ? "text" : "password", "new-password")}
            <label className={s.checkbox}><input type="checkbox" checked={show} onChange={(event) => setShow(event.target.checked)} />{t("Show password")}</label>
            {!register && <p className={s.forgotLink}><a href="#forgot-password" aria-disabled={busy} tabIndex={busy ? -1 : undefined} onClick={event => { event.preventDefault(); if (!busy) change("forgot-password"); }}>{t("Forgot your password?")}</a></p>}
            <button className={s.primary} type="submit">{t(busy ? "Please wait…" : recruiter ? "Create recruiter account" : register ? "Create account" : "Sign in")}</button>
          </>
        )}

      </fieldset>
    </LocalizedForm>}

    {/* NEW: Hide OAuth and Switch Links during the OTP flow */}
    {!register && !isOtp && <><div className={s.authDivider}><span>{t("or")}</span></div><button type="button" className={s.fortyTwoButton} disabled={busy} onClick={() => window.location.assign("/api/auth/42/login/")}><span className={s.fortyTwoMark} aria-hidden="true">42</span>{t("Sign in with 42")}</button></>}
    {!isOtp && <p className={s.authSwitch}>{t(register ? "Already registered?" : "Don't have an account?")} <button disabled={busy} onClick={() => change(register ? "login" : "register")}>{t(register ? "Sign in" : "Create account")}</button></p>}
  </dialog>;
}
