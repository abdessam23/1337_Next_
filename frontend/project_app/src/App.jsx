import { isStudentDemo, studentDemo } from "./lib/studentDemo";
import ThemeToggle from "./ui/ThemeToggle";
import Notifications from "./ui/Notifications";
import { useEffect, useRef, useState } from "react";
import { api, ApiError } from "./lib/api";
import { initializeSession } from "./lib/session";
import { useLocale, LanguageSwitcher, LocalizedForm } from "./i18n/Locale";
import { errorKey } from "./i18n/errors";
import s from "./App.module.css";
import StudentWorkspace from "./workspace/StudentWorkspace";
import Profile from "./Profile";
import Home from "./Home";
import AuthDialog from "./AuthDialog";
import RecruiterWorkspace from "./recruiter/RecruiterWorkspace";
import AdminWorkspace from "./admin/AdminWorkspace";
import AccountLink from "./AccountLink";
import EmailVerificationPage from "./EmailVerificationPage";
import CheckYourEmailPage from "./CheckYourEmailPage";
import StudentChatbot from "./chatbot/StudentChatbot";
import { readAccountLink } from "./lib/accountLinks";
import LegalFooterLinks from "./legal/LegalFooterLinks";
import LegalPage from "./legal/LegalPage";

const isAdmin = (u) =>
  Boolean(u && (String(u.role || "").toUpperCase() === "ADMIN" || u.is_staff || u.is_superuser));

function readRoute() {
  const raw = window.location.hash.slice(1);
  const hash = raw === "experiences" ? "reviews" : raw;
  if (hash === "recruiter" || hash.startsWith("recruiter/")) return hash;
  if (hash === "admin" || hash.startsWith("admin/")) return hash;
  return [
    "login",
    "register",
    "forgot-password",
    "check-your-email",
    "reviews",
    "offers",
    "applications",
    "profile",
    "privacy-policy",
    "terms-of-use",
  ].includes(hash) ? hash : "home";
}



// Email verification links can be reached as a path

// (http://localhost:5173/verify-email/<uid>/<token>) or as a hash
// (#verify-email/<uid>/<token>).
function readEmailLink() {
  const hash = window.location.hash.slice(1);
  const match =
    hash.match(/^(verify-email|reject-email)\/([^\/#?]+)\/([^\/#?]+)/) ||
    window.location.pathname.match(/(?:^|\/)(verify-email|reject-email)\/([^\/#?]+)\/([^\/#?]+)/);
  if (!match) return null;
  return { action: match[1], uid: match[2], token: match[3] };
}

function exitDemo() { const url = new URL(window.location.href); url.searchParams.delete("demo"); url.hash = "home"; window.location.assign(url); }

export default function App() {
  const { t } = useLocale();
  const [route, setRoute] = useState(readRoute);
  const [accountLink, setAccountLink] = useState(() => readAccountLink(window.location));
  const preview = ["reviews", "offers", "applications", "profile"].includes(route);
// <<<<<<< HEAD

//   const [mode, setMode] = useState(() => (readRoute() === "register" ? "register" : "login"));
//   const [user, setUser] = useState(null);
// =======
  
  const [mode, setMode] = useState(() => readRoute() === "register" ? "register" : "login");
  const [user, setUser] = useState(() => isStudentDemo ? studentDemo.me() : null);
// >>>>>>> medel
  const [busy, setBusy] = useState(false);
  const [restoring, setRestoring] = useState(!isStudentDemo);
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState("");
  const [show, setShow] = useState(false);

const [forgotBusy, setForgotBusy] = useState(false);
const [forgotError, setForgotError] = useState("");
const forgotPending = useRef(false);
const [tempUserId, setTempUserId] = useState(null);
const [checkEmail, setCheckEmail] = useState("");
const [resendEmail, setResendEmail] = useState("");

  useEffect(() => {
    if (route === "privacy-policy") document.title = `${t("Privacy Policy")} — 1337 next`;
    else if (route === "terms-of-use") document.title = `${t("Terms of Use")} — 1337 next`;
    else if (!preview) document.title = `1337 next — ${t("Your next chapter")}`;
  }, [preview, route, t]);

  useEffect(() => {
    const sync = () => {
      setAccountLink(readAccountLink(window.location));
      const next = readRoute();
      setRoute(next);
      if (next === "login" || next === "register") setMode(next);
    };
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  useEffect(() => {
    if (route === "admin" && user && !isAdmin(user)) {
      navigate(["CEO", "HR", "RECRUITER"].includes(user.role) ? "recruiter" : "reviews");
    }
  }, [route, user]);

  useEffect(() => {
    const heading = document.querySelector("main h1");
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
    window.scrollTo(0, 0);
  }, [route]);

  function navigate(next) {
    window.location.hash = next;
    setRoute(next);
  }

  useEffect(() => {
    let active = true;
// <<<<<<< HEAD
//     if (readAccountLink(window.location)) {
//       setRestoring(false);
//       return;
//     }
//     initializeSession()
//       .then(({ user: restored, error, oauth }) => {
//         if (!active) return;
//         if (restored) {
//           setUser(restored);
//           if (isAdmin(restored) && !readRoute().startsWith("admin")) navigate("admin");
//         }
//         if (error) setErrors({ form: error });
//         if (oauth) {
//           setRoute("login");
//           setMode("login");
//         }
//       })
//       .finally(() => {
//         if (active) setRestoring(false);
//       });
//     return () => {
//       active = false;
//     };
// =======
    if (isStudentDemo) return;
    if (readAccountLink(window.location)) { setRestoring(false); return; }
    initializeSession().then(({ user: restored, error, oauth }) => {
      if (!active) return;
      if (restored) {
        setUser(restored);
        if (isAdmin(restored) && !readRoute().startsWith("admin")) navigate("admin");
      }
      if (error) setErrors({ form: error });
      if (oauth) {
        setRoute("login");
        setMode("login");
      }
    }).finally(() => {
      if (active) setRestoring(false);
    });
    return () => { active = false; };
// >>>>>>> medel
  }, []);

  function change(next) {
    navigate(next);
    setMode(next);
    setErrors({});
    setNotice("");
    setShow(false);
    setTempUserId(null);
    setForgotError("");
  }

  async function submit(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));

    if (mode === "register" && data.password !== data.confirmPassword) {
      setErrors({ confirmPassword: "Passwords do not match." });
      return;
    }

    setBusy(true);
    setErrors({});
    setNotice("");
    setResendEmail("");

    try {
      if (mode === "otp") {
        const u = await api.verifyEmailOTP(tempUserId, data.otp_code.trim());
        setUser(u);
        setMode("login");
        setTempUserId(null);
        if (isAdmin(u)) navigate("admin");
      } else if (mode === "register") {
        await api.register({
          username: data.username.trim(),
          email: data.email.trim(),
          password: data.password,
        });
        setCheckEmail(data.email.trim());
        navigate("check-your-email");
        setShow(false);
      } else {
        const response = await api.login(data.username.trim(), data.password);

        if (response.requires_email_otp) {
          setTempUserId(response.user_id);
          setMode("otp");
          return;
        }

        setUser(response);
        if (isAdmin(response)) navigate("admin");
      }
    } catch (error) {
      if (error instanceof ApiError && error.code === "too_many_failed_logins") {
        setErrors({});
        setNotice("");
        navigate("forgot-password");
        setMode("forgot-password");
        return;
      }
      if (error instanceof ApiError && error.code === "login_blocked") {
        setErrors({ form: error.fields.form });
        return;
      }
      if (error instanceof ApiError && error.status === 403) {
        setErrors({ form: error.fields.form || error.message });
        if (error.fields.form === "Please verify your email first. Check your inbox.") {
          setResendEmail(data.username.trim());
        }
        return;
      }
      // if (error instanceof ApiError && (error.status === 429 || error.code === "throttled")) {
      //   setErrors({ form: "Too many login attempts. Please wait a moment and try again." });
      //   return;
      // }
      setErrors(
        error instanceof ApiError
          ? error.fields
          : { form: "Something went wrong. Please try again." },
      );
    } finally {
      setBusy(false);
    }
  }

  async function submitForgot(event) {
    event.preventDefault();
    if (forgotPending.current) return;
    const data = Object.fromEntries(new FormData(event.currentTarget));
    forgotPending.current = true;
    setForgotBusy(true);
    setForgotError("");
    try {
      await api.requestPasswordReset(data.email.trim());
      navigate("login");
      setMode("login");
      setErrors({});
      setShow(false);
      setNotice(
        "If an account exists with this email, a reset link has been sent. Please check your email (and your spam folder).",
      );
    } catch (error) {
      setForgotError(
        error instanceof ApiError && error.code === "password_reset_blocked"
          ? error.fields.form || "Too many attempts. Please try again in 15 minutes."
          : "Something went wrong. Please try again.",
      );
    } finally {
      forgotPending.current = false;
      setForgotBusy(false);
    }
  }

  async function resendVerification(email) {
    try {
      await api.resendVerification(email);
      setNotice("If this account exists and is not verified, a new email was sent.");
    } catch {
      setNotice("Could not resend the email. Please try again.");
    }
  }

  async function logout() {
    setBusy(true);
    let revoked = false;
    try {
      revoked = await api.logout();
    } catch (error) {
      console.error("Logout failed:", error);
    } finally {
      setUser(null);
      setTempUserId(null);
      setErrors({});
      setMode("login");
      navigate("login");
      setNotice(
        revoked
          ? "You have signed out."
          : "Signed out on this device. The server could not confirm token revocation.",
      );
      setBusy(false);
    }
  }

  function field(name, label, type = "text", autoComplete = name) {
    return (
      <div className={s.field}>
        <label htmlFor={name}>{t(label)}</label>
        <input
          id={name}
          name={name}
          type={type}
          autoComplete={autoComplete}
          required
          dir={name === "username" || name === "email" ? "ltr" : "auto"}
          maxLength={name === "username" ? 150 : name === "email" ? 254 : undefined}
          pattern={name === "username" ? "[A-Za-z0-9_@.+\\-]+" : undefined}
          title={name === "username" ? t("Use letters, numbers, or @ . + - _") : undefined}
          aria-invalid={Boolean(errors[name])}
          aria-describedby={errors[name] ? `${name}-error` : undefined}
        />
        {errors[name] && (
          <span className={s.fieldError} id={`${name}-error`}>
            {t(errorKey(errors[name]))}
          </span>
        )}
      </div>
    );
  }

  const userKey = user?.id ?? "guest";

  function renderPage() {
    if (route === "privacy-policy" || route === "terms-of-use") {
      return <LegalPage type={route} />;
    }
// <<<<<<< HEAD
//     if (accountLink) {
//       return (
//         <AccountLink
//           key={`${accountLink.action}/${accountLink.uid}/${accountLink.token}`}
//           link={accountLink}
//           onExit={() => {
//             window.history.replaceState(null, "", "/#login");
//             setAccountLink(null);
//             change("login");
//           }}
//         />
//       );
//     }
//     if (restoring) {
//       return (
//         <main className={s.loading} role="status">
//           {t("Please wait…")}
//         </main>
//       );
//     }
//     if (route === "admin" || route.startsWith("admin/") || (isAdmin(user) && route === "login")) {
//       return (
//         <AdminWorkspace
//           key={`admin-${userKey}`}
//           user={user}
//           route={route}
//           navigate={navigate}
//           onLogout={logout}
//           busy={busy}
//         />
//       );
//     }
//     if (
//       route === "recruiter" ||
//       route.startsWith("recruiter/") ||
//       (["CEO", "HR"].includes(user?.role) && route === "login")
//     ) {
//       return (
//         <RecruiterWorkspace
//           key={`recruiter-${userKey}`}
//           user={user}
//           route={route}
//           navigate={navigate}
//           onLogout={logout}
//           busy={busy}
//         />
//       );
//     }
//     if (preview) {
//       return (
//         <StudentWorkspace
//           key={`student-${userKey}`}
//           user={user}
//           onLogout={logout}
//           busy={busy}
//           onExit={() => navigate(user ? "login" : "home")}
//         />
//       );
//     }
// =======
  if (isStudentDemo) return <StudentWorkspace key={user.id} user={user} onUserChange={setUser} onLogout={exitDemo} onExit={exitDemo} busy={false} />;
  const emailLink = readEmailLink();
  if (emailLink) return <EmailVerificationPage key={`${emailLink.action}/${emailLink.uid}/${emailLink.token}`} link={emailLink} onExit={() => { window.history.replaceState(null, "", "/"); change("login"); }} />;
  if (accountLink) return <AccountLink key={`${accountLink.action}/${accountLink.uid}/${accountLink.token}`} link={accountLink} onExit={() => { window.history.replaceState(null, "", "/#login"); setAccountLink(null); change("login"); }} />;
  if (restoring) return <main className={s.loading} role="status">{t("Please wait…")}</main>;
  if (route === "admin" || route.startsWith("admin/") || (isAdmin(user) && route === "login")) return <AdminWorkspace key={user?.id || "guest"} user={user} route={route} navigate={navigate} onLogout={logout} busy={busy} />;
  if (route === "recruiter" || route.startsWith("recruiter/") || (["CEO", "HR"].includes(user?.role) && route === "login")) return <RecruiterWorkspace key={user?.id || "guest"} user={user} route={route} navigate={navigate} onLogout={logout} busy={busy} />;
  if (preview) return <StudentWorkspace key={user?.id || "guest"} user={user} onUserChange={setUser} onLogout={logout} busy={busy} onExit={() => navigate(user ? "login" : "home")} />;
// >>>>>>> medel

    if (route === "forgot-password" && !user) {
      return (
        <div className={s.app}>
          <header className={s.header}><a className={s.brand} href="#home" dir="ltr">1337 next.</a><div className={s.headerActions}><ThemeToggle /><LanguageSwitcher /></div></header>
          <main id="main" className={s.resetMain}>
            <section className={s.panel}>
              <h1>{t("Forgot your password?")}</h1>
              <p>{t("Enter your email and we will send you a link to reset your password")}</p>
              <LocalizedForm onSubmit={submitForgot} aria-busy={forgotBusy}>
                <fieldset disabled={forgotBusy} className={s.fieldset}>
                  <div className={s.field}>
                    <label htmlFor="email">{t("Email address")}</label>
                    <input
                      id="email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      dir="ltr"
                      maxLength={254}
                      required
                    />
                  </div>
                  {forgotError && (
                    <div className={s.error} role="alert">
                      {t(forgotError)}
                    </div>
                  )}
                  <button className={s.primary} type="submit">
                    {forgotBusy ? t("Please wait…") : t("Send reset link")}
                  </button>
                </fieldset>
              </LocalizedForm>
              <p>
                <a href="#login" onClick={() => change("login")}>
                  {t("Back to login")}
                </a>
              </p>
            </section>
          </main>
        </div>
      );
    }

    if (route === "check-your-email") {
      return (
        <CheckYourEmailPage
          email={checkEmail}
          onResend={() => resendVerification(checkEmail)}
          onGoToLogin={() => change("login")}
        />
      );
    }

    if (route === "home" || !user) {
      return (
        <>
          <Home user={user} onLogout={logout} busy={busy} onAccount={change} onPreview={navigate} />
          {route !== "home" && (
            <AuthDialog
              mode={mode}
              busy={busy}
              errors={errors}
              notice={notice}
              show={show}
              setShow={setShow}
              field={field}
              submit={submit}
              change={change}
              resendEmail={resendEmail}
              onResend={() => resendVerification(resendEmail)}
              onClose={() => navigate("home")}
            />
          )}
        </>
      );
    }

    return (
      <div className={`${s.app} ${s.accountPage}`}>
        <header className={s.header}>
          <a className={s.brand} href="#home" dir="ltr">
            <span className={s.mark}>1337</span> next.
          </a>
          <div className={s.headerActions}>
            <ThemeToggle />
            <Notifications key={`notifications-${userKey}`} user={user} />
            <LanguageSwitcher />
            <button className={s.textButton} disabled={busy} onClick={logout}>
              {t(busy ? "Signing out…" : "Sign out")}
            </button>
          </div>
        </header>
        <main className={s.accountMain}>
          <section className={s.accountIntro}>
            <p className={s.eyebrow}>{t("YOUR ACCOUNT")}</p>
            <h1>{t("Welcome, {name}.", { name: user.username })}</h1>
            <p className={s.subtitle}>{t("You're part of the next chapter.")}</p>
            {user.role === "STUDENT" && (
              <button className={s.primary} onClick={() => navigate("reviews")}>
                {t("Open student workspace")}
              </button>
            )}
          </section>
          <section className={s.panel} aria-label={t("Your profile")}>
            <dl className={s.details}>
              <dt>{t("Username")}</dt>
              <dd>{user.username}</dd>
              <dt>{t("Email")}</dt>
              <dd>{user.email || t("Not provided")}</dd>
              <dt>{t("Account role")}</dt>
              <dd>
                {t(
                  { STUDENT: "Student", ADMIN: "Admin", CEO: "Recruiter", HR: "Recruiter" }[
                    user.role
                  ] || "Not provided",
                )}
              </dd>
            </dl>
            {["STUDENT", "CEO"].includes(user.role) && <Profile key={user.id} user={user} />}
          </section>
        </main>
        <footer className={s.footer}><span>1337 next. · {t("A student community project.")}</span><LegalFooterLinks /></footer>
      </div>
    );
  }

  const showGuide =
    !restoring &&
    !accountLink &&
    !route.startsWith("admin") &&
    !route.startsWith("recruiter") &&
    (user?.role === "STUDENT" || (!user && preview));
// <<<<<<< HEAD

//   return (
//     <>
//       {renderPage()}
//       {showGuide && (
//         <StudentChatbot key={`chatbot-${userKey}`} page={route} signedIn={Boolean(user)} />
//       )}
//     </>
//   );
// }
// =======
  return <>{renderPage()}{showGuide && <StudentChatbot key={`guide-${user?.id || "guest"}`} page={route} signedIn={Boolean(user)} />}</>;
}
// >>>>>>> medel
