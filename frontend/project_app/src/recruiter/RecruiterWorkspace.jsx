import RecruiterApprovalGate from "./ApprovalGate";
import { recruiterApprovalsEnabled } from "./approvalConfig";
import ThemeToggle from "../ui/ThemeToggle";
import Notifications from "../ui/Notifications";
import { useEffect, useState } from "react";
import { useLocale, LanguageSwitcher } from "../i18n/Locale";
import Profile from "../Profile";
import RecruiterDashboard from "./Dashboard";
import { RecruiterOffers, OfferEditor } from "./Offers";
import { Applicants, Candidate } from "./Applicants";
import s from "../admin/AdminWorkspace.module.css";
import LegalFooterLinks from "../legal/LegalFooterLinks";

function Workspace({ user, route, navigate, onLogout, busy }) {
  const { t } = useLocale();
  const allowed = user?.role === "CEO";
  const page = route.startsWith("recruiter/") ? route.slice(10) : "overview";
  const [notice, setNotice] = useState("");
  const go = next => { setNotice(""); navigate(next === "overview" ? "recruiter" : `recruiter/${next}`); };
  useEffect(() => { document.title = `1337 next · ${t("Recruiter workspace")}`; }, [t]);
  const edit = /^offers\/([1-9]\d*)\/edit$/.exec(page);
  const filtered = /^applicants\/offer\/([1-9]\d*)$/.exec(page);
  const candidate = /^applicants\/([1-9]\d*)$/.exec(page);
  const saved = message => { setNotice(message); navigate("recruiter/offers"); };
  let content;
  if (!allowed) content = <><h1>{t("Recruiter access required")}</h1><p>{t("Sign in with a recruiter account to continue.")}</p><button onClick={() => navigate("login")}>{t("Sign in")}</button></>;
  else if (page === "company") content = <><p className={s.eyebrow}>{t("YOUR COMPANY")}</p><h1>{t("Introduce your team.")}</h1><p className={s.subtitle}>{t("Help students understand where they could contribute.")}</p><div className={s.form}><Profile user={user} /></div></>;
  else if (page === "offer-new" || edit) content = <OfferEditor key={page} id={edit?.[1]} go={go} onSaved={saved} />;
  else if (page === "offers") content = <RecruiterOffers go={go} notice={notice} />;
  else if (page === "applicants" || filtered) content = <Applicants key={page} offerId={filtered?.[1]} go={go} />;
  else if (candidate) content = <Candidate key={page} id={candidate[1]} go={go} />;
  else if (page === "overview") content = <RecruiterDashboard go={go} />;
  else content = <><h1>{t("This record is no longer available.")}</h1><button onClick={() => go("overview")}>{t("Overview")}</button></>;
  return <div className={s.app}>
    <a className={s.skip} href="#recruiter-main" onClick={event => { event.preventDefault(); document.getElementById("recruiter-main").focus(); }}>{t("Skip to content")}</a>
    <header className={s.header}><a className={s.brand} href="#recruiter" dir="ltr"><span>1337</span> next.</a><div className={s.actions}><ThemeToggle /><Notifications key={user?.id || "guest"} user={user} /><LanguageSwitcher />{allowed && <span className={s.badge}>{t("HR / RECRUITER")}</span>}{user && <button className={s.secondary} disabled={busy} onClick={onLogout}>{t("Sign out")}</button>}</div></header>
    <div className={s.layout}>{allowed && <nav aria-label={t("Recruiter workspace")}><p className={s.eyebrow}>{t("HR / RECRUITER")}</p>{[["overview", "Overview"], ["offers", "My offers"], ["applicants", "Applicants"], ["company", "Company profile"]].map(([id, label]) => <a key={id} href={id === "overview" ? "#recruiter" : `#recruiter/${id}`} aria-current={page === id || page.startsWith(`${id}/`) || (id === "offers" && page === "offer-new") ? "page" : undefined}>{t(label)}</a>)}</nav>}
      <main id="recruiter-main" tabIndex={-1} className={s.main}>{content}</main>
    </div><footer className={s.footer}><span>1337 next. · {t("A student community project.")}</span><LegalFooterLinks /></footer>
  </div>;
}

export default function RecruiterWorkspace(props) {
  if (recruiterApprovalsEnabled && props.user?.role === "CEO") return <RecruiterApprovalGate onLogout={props.onLogout}><Workspace {...props} /></RecruiterApprovalGate>;
  return <Workspace {...props} />;
}
