import { useCallback, useRef, useState } from "react";
import { useLocale } from "../i18n/Locale";
import { api } from "../lib/api";
import { useResource } from "../recruiter/useResource";
import { Button, Dialog } from "../workspace/components";
import s from "./Controls.module.css";

function StudentNotifications() {
  const { t, date, number } = useLocale();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(false);
  const pending = useRef(false);
  const load = useCallback(() => api.notifications().then(data => {
    if (!Array.isArray(data)) throw new Error("Unexpected notifications response");
    return data;
  }), []);
  const resource = useResource(load);
  const unread = resource.data?.filter(item => !item.is_read).length || 0;
  async function markRead(id) {
    if (pending.current) return;
    pending.current = true; setBusy(id); setError(false);
    try { await api.readNotification(id); resource.retry(); }
    catch { setError(true); }
    finally { pending.current = false; setBusy(null); }
  }
  return <><Bell onClick={() => { setOpen(true); setError(false); resource.retry(); }} unread={unread} />
    {open && <Dialog title={t("Notifications")} onClose={() => setOpen(false)}>
      <div className={s.actions}><Button secondary disabled={resource.loading || busy !== null} onClick={() => { setError(false); resource.retry(); }}>{t("Refresh")}</Button></div>
      {resource.loading && <p role="status">{t("Please wait.")}</p>}
      {(resource.error || error) && <p role="alert" className={s.error}>{t("Could not load or update notifications. Please try again.")}</p>}
      {resource.data && <><p className={s.muted}>{t("Unread notifications: {count}", { count: number(unread) })}</p>
        {!resource.data.length && <p>{t("You have no notifications yet.")}</p>}
        <ul className={s.list}>{resource.data.map(item => <li className={s.item} key={item.id}>
          <strong dir="auto">{item.offer_title}</strong><p dir="auto">{item.message}</p>
          {item.contact_email && <p><span>{t("Contact email")}: </span><bdi>{item.contact_email}</bdi></p>}
          {item.created_at && <time dateTime={item.created_at}>{date(item.created_at.slice(0, 10))}</time>}
          <div className={s.actions}>{item.is_read ? <span className={s.muted}>{t("Read")}</span> : <Button secondary disabled={busy !== null} onClick={() => markRead(item.id)}>{t(busy === item.id ? "Please wait." : "Mark as read")}</Button>}</div>
        </li>)}</ul></>}
    </Dialog>}
  </>;
}
function Bell({ onClick, unread = 0 }) {
  const { t } = useLocale();
  return <button type="button" className={s.iconButton} onClick={onClick} aria-label={t("Notifications")} aria-description={t("Unread notifications: {count}", { count: unread })} title={t("Notifications")}>
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M9 21h6" /></svg>
    {unread > 0 && <span className={s.count} aria-hidden="true">{unread > 99 ? "99+" : unread}</span>}
  </button>;
}
export default function Notifications({ user }) {
  const { t } = useLocale();
  const [open, setOpen] = useState(false);
  if (!user) return null;
  if (user.role === "STUDENT" && !user.is_staff && !user.is_superuser) return <StudentNotifications key={user.id} />;
  return <><Bell onClick={() => setOpen(true)} />{open && <Dialog title={t("Notifications")} onClose={() => setOpen(false)}><p>{t("Notifications are not available for this account type yet.")}</p></Dialog>}</>;
}
