import AuditHistory from "./AuditHistory";
import RecruiterRequests from "./RecruiterRequests";
import RecruiterRequestSummary from "./RecruiterRequestSummary";
import Reports from "./Reports";
import ThemeToggle from "../ui/ThemeToggle";
import Notifications from "../ui/Notifications";
import { useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
import { useLocale, LanguageSwitcher, LocalizedForm } from "../i18n/Locale";
import { errorKey } from "../i18n/errors";
import s from "./AdminWorkspace.module.css";
import LegalFooterLinks from "../legal/LegalFooterLinks";

const roles = { STUDENT: "Student", CEO: "Recruiter", ADMIN: "Admin" };
function userStatus(user) {
  if (user.email_verification_status !== "verified") return "Unverified";
  return user.is_active ? "Active" : "Suspended";
}
function failureText(error) {
  if (error.status === 401) return "Your session expired. Sign in again.";
  if (error.status === 403) return "Administrator access required";
  return errorKey(Object.values(error.fields || {})[0] || "Something went wrong. Please try again.");
}
function LoadError({ error, retry }) {
  const { t } = useLocale();
  return <div role="alert"><p>{t(failureText(error))}</p><button onClick={retry}>{t("Retry")}</button></div>;
}

function ManageUser({ user, actor, onSaved, onDeleted }) {
  const { t } = useLocale();
  const [role, setRole] = useState(user.role);
  const [active, setActive] = useState(user.is_active);
  const [password, setPassword] = useState("");
  const [reason, setReason] = useState("");
  const [confirm, setConfirm] = useState("");
  const [auditVersion, setAuditVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const pending = useRef(false);
  const self = user.id === actor.id;
  const protectedAdmin = user.is_staff || user.is_superuser || user.role === "ADMIN";
  // Backend admin demotion is broken; do not offer ineffective access removal.
  const canChangeRole = !self && !protectedAdmin;
  async function save(event) {
    event.preventDefault();
    if (pending.current) return;
    if (password && password !== confirm) { setMessage("Passwords do not match."); return; }
    const body = { reason: reason.trim() };
    if (canChangeRole && role !== user.role) body.role = role;
    if (active !== user.is_active && !self) body.is_active = active;
    if (password) body.password = password;
    pending.current = true; setBusy(true); setMessage("");
    try {
      const updated = await api.patchUser(user.id, body);
      setRole(updated.role); setActive(updated.is_active);
      setPassword(""); setConfirm(""); setMessage("Saved."); setAuditVersion(n => n + 1); onSaved(updated);
    } catch (error) { setMessage(failureText(error)); }
    finally { pending.current = false; setBusy(false); }
  }
  async function remove() {
    if (pending.current || !window.confirm(t("Delete {name}? This cannot be undone.", { name: user.username }))) return;
    if (window.prompt(t("Type {name} to confirm", { name: user.username })) !== user.username) return;
    pending.current = true; setBusy(true); setMessage("");
    try { await api.deleteUser(user.id); onDeleted(); }
    catch (error) { setMessage(failureText(error)); }
    finally { pending.current = false; setBusy(false); }
  }
  return <section className={s.card}>
    <h1>{user.username}</h1><p dir="auto">{user.email}</p><h2>{t("Access controls")}</h2>
    <LocalizedForm className={s.form} onSubmit={save}>
      <label>{t("Application role")}<select value={role} disabled={busy || !canChangeRole} onChange={e => setRole(e.target.value)}>
        {!roles[role] && <option value={role} disabled>{t("Unknown role")}</option>}
        {Object.entries(roles).map(([value, label]) => <option key={value} value={value} disabled={value === "ADMIN" && !actor.is_superuser}>{t(label)}</option>)}
      </select></label>
      {protectedAdmin && <p className={s.notice}>{t("Administrator role changes require support.")}</p>}
      <label>{t("Account access")}<select value={active ? "active" : "suspended"} disabled={busy || self || user.is_superuser || (protectedAdmin && !actor.is_superuser)} onChange={e => setActive(e.target.value === "active")}>
        <option value="active">{t("Active")}</option><option value="suspended">{t("Suspended")}</option>
      </select></label>
      <label>{t("Reason")}<textarea maxLength={1000} value={reason} onChange={e => setReason(e.target.value)} disabled={busy} dir="auto" /></label>
      <label>{t("New password")}<input type="password" autoComplete="new-password" value={password} disabled={busy} onChange={e => setPassword(e.target.value)} /></label>
      <label>{t("Confirm password")}<input type="password" autoComplete="new-password" value={confirm} disabled={busy} onChange={e => setConfirm(e.target.value)} /></label>
      {message && <p role="status">{t(message)}</p>}
      <div className={s.actions}><button disabled={busy}>{t(busy ? "Please wait…" : "Save access change")}</button><button type="button" className={s.danger} disabled={busy || self || user.is_superuser || (protectedAdmin && !actor.is_superuser)} onClick={remove}>{t("Delete user")}</button></div>
    </LocalizedForm>
    <AuditHistory key={`${user.id}-${auditVersion}`} id={user.id} />
  </section>;
}

function UserDetail({ id, actor, go }) {
  const { t } = useLocale();
  const [user, setUser] = useState(null);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    api.adminUser(id).then(data => { if (current) setUser(data); }).catch(e => { if (current) setError(e); });
    return () => { current = false; };
  }, [id, attempt]);
  return <><button className={s.secondary} onClick={() => go("users")}>{t("Back to users")}</button>
    {error?.status === 404 ? <h1>{t("User not found")}</h1> : error ? <LoadError error={error} retry={() => { setError(null); setAttempt(x => x + 1); }} /> : user ?
      <ManageUser user={user} actor={actor} onSaved={setUser} onDeleted={() => go("users")} /> : <p role="status">{t("Loading users.")}</p>}
  </>;
}

function Directory({ go }) {
  const { t, number } = useLocale();
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("");
  const [filters, setFilters] = useState({ page: 1, search: "", role: "" });
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    api.adminUsers(filters).then(data => { if (current) setResult(Array.isArray(data) ? { results: data, count: data.length } : data); }).catch(e => { if (current) setError(e); });
    return () => { current = false; };
  }, [filters, attempt]);
  const load = next => { setResult(null); setError(null); setFilters(next); };
  return <>
    <div className={s.titleRow}><h1>{t("Manage community access.")}</h1><button onClick={() => go("recruiter")}>{t("Create recruiter")}</button></div>
    <form className={s.filters} onSubmit={event => { event.preventDefault(); load({ page: 1, search: query.trim(), role }); }}>
      <input aria-label={t("Search users")} placeholder={t("Search users")} value={query} onChange={e => setQuery(e.target.value)} />
      <select aria-label={t("Application role")} value={role} onChange={e => setRole(e.target.value)}><option value="">{t("All")}</option>{Object.entries(roles).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}</select>
      <button>{t("Search")}</button>
    </form>
    <section className={s.card}>
      {error ? <LoadError error={error} retry={() => { setError(null); setAttempt(x => x + 1); }} /> : !result ? <p role="status">{t("Loading users.")}</p> : <>
        <p role="status">{t("Users: {count}", { count: number(result.count) })}</p>
        {result.results.length ? result.results.map(item => <div className={s.row} key={item.id}><div><strong dir="auto">{item.username}</strong><p>{t(roles[item.role] || "Unknown role")} · {t(userStatus(item))}</p></div><button className={s.secondary} onClick={() => go(`users/${item.id}`)} aria-label={t("Manage {name}", { name: item.username })}>{t("Manage")}</button></div>) : <p>{t("No users match your search.")}</p>}
        <div className={s.actions}><button disabled={!result.previous} onClick={() => load({ ...filters, page: filters.page - 1 })}>{t("Previous")}</button><span>{t("Page {page}", { page: number(filters.page) })}</span><button disabled={!result.next} onClick={() => load({ ...filters, page: filters.page + 1 })}>{t("Next")}</button></div>
      </>}
    </section>
  </>;
}

function RecruiterForm({ go }) {
  const { t } = useLocale();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState(null);
  const pending = useRef(false);
  async function submit(event) {
    event.preventDefault();
    if (pending.current || created) return;
    const data = Object.fromEntries(new FormData(event.currentTarget));
    pending.current = true; setBusy(true); setError("");
    try { setCreated(await api.createRecruiter(data)); }
    catch (failure) { setError(failureText(failure)); }
    finally { pending.current = false; setBusy(false); }
  }
  return <><h1>{t("Create a recruiter account.")}</h1>{created ? <section className={s.card}>
    <p role="status">{t(created.email_sent === true ? "Recruiter created and invitation sent." : "Recruiter created, but invitation delivery was not confirmed. Contact support; do not create this account again.")}</p>
    {created.user?.id && <button onClick={() => go(`users/${created.user.id}`)}>{t("Manage")}</button>}
    <button className={s.secondary} onClick={() => go("users")}>{t("Back to users")}</button>
  </section> : <LocalizedForm className={s.form} onSubmit={submit}>
    <fieldset className={s.formFields} disabled={busy}>
      <label>{t("Username")}<input name="username" autoComplete="off" maxLength={150} /></label>
      <label>{t("Work email")}<input name="email" type="email" autoComplete="off" maxLength={254} required /></label>
      <label>{t("Company name")}<input name="company_name" maxLength={150} required /></label>
      <label>{t("Company description")}<textarea name="company_description" rows={4} /></label>
      {error && <p role="alert">{t(error)}</p>}
      <div className={s.actions}><button>{t(busy ? "Please wait…" : "Create and invite recruiter")}</button><button type="button" className={s.secondary} onClick={() => go("users")}>{t("Cancel")}</button></div>
    </fieldset>
  </LocalizedForm>}</>;
}

function Overview({ go }) {
  const { t, number } = useLocale();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    api.adminOverview().then(value => { if (current) setData(value); }).catch(e => { if (current) setError(e); });
    return () => { current = false; };
  }, [attempt]);
  return <><h1>{t("A healthy community starts here.")}</h1>{error ? <LoadError error={error} retry={() => { setError(null); setAttempt(x => x + 1); }} /> : !data ? <p role="status">{t("Please wait…")}</p> :
    <div className={s.metrics}>{[["Users", data.users_by_role?.students], ["Recruiters", data.users_by_role?.recruiters], ["Open reports", data.pending_reports]].map(([label, value]) => <section className={s.card} key={label}><p>{t(label)}</p><strong className={s.metric}>{Number.isFinite(value) ? number(value) : "—"}</strong></section>)}</div>}
    <RecruiterRequestSummary go={go} />
    <section className={s.card}><h2>{t("Users & access")}</h2><div className={s.actions}><button onClick={() => go("users")}>{t("Manage")}</button><button onClick={() => go("recruiter")}>{t("Create recruiter")}</button></div></section>
  </>;
}

export default function AdminWorkspace({ user, route, navigate, onLogout, busy }) {
  const { t } = useLocale();
  const allowed = Boolean(user?.is_staff || user?.is_superuser || user?.role === "ADMIN");
  const page = route.startsWith("admin/") ? route.slice(6) : "overview";
  const go = next => navigate(next === "overview" ? "admin" : `admin/${next}`);
  useEffect(() => { document.title = `1337 next · ${t("Admin")}`; }, [t]);
  let content;
  if (!allowed) content = <><h1>{t("Administrator access required")}</h1><button onClick={() => navigate("login")}>{t("Sign in")}</button></>;
  else if (page === "users") content = <Directory go={go} />;
  else if (/^users\/\d+$/.test(page)) content = <UserDetail key={page} id={page.slice(6)} actor={user} go={go} />;
  else if (page === "recruiter-requests") content = <RecruiterRequests />;
  else if (page === "recruiter") content = <RecruiterForm go={go} />;
  else if (page === "reports" || page === "moderation") content = <Reports />;
  else content = <Overview go={go} />;
  return <div className={s.app}>
    <a className={s.skip} href="#admin-main" onClick={event => { event.preventDefault(); document.getElementById("admin-main").focus(); }}>{t("Skip to content")}</a>
    <header className={s.header}><a className={s.brand} href="#admin" dir="ltr"><span>1337</span> next.</a><div className={s.actions}><ThemeToggle /><Notifications key={user?.id || "guest"} user={user} /><LanguageSwitcher />{allowed && <span className={s.badge}>{t("Admin")}</span>}{user && <button className={s.secondary} disabled={busy} onClick={onLogout}>{t("Sign out")}</button>}</div></header>
    <div className={s.layout}>{allowed && <nav aria-label={t("Admin")}>{[["overview", "Overview"], ["users", "Users & access"], ["recruiter", "Create recruiter"], ["recruiter-requests", "Recruiter requests"], ["reports", "Reports"]].map(([id, label]) => <a key={id} href={id === "overview" ? "#admin" : `#admin/${id}`} aria-current={page === id || (id === "users" && page.startsWith("users/")) ? "page" : undefined}>{t(label)}</a>)}</nav>}<main id="admin-main" tabIndex={-1} className={s.main}>{content}</main></div>
    <footer className={s.footer}><span>1337 next. · {t("A student community project.")}</span><LegalFooterLinks /></footer>
  </div>;
}
