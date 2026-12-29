import FrameIcon from "./FrameIcon";
import f from "./StudentFrames.module.css";
import { useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
import { useLocale, LocalizedForm } from "../i18n/Locale";
import { Button, Dialog } from "./components";
import s from "./Workspace.module.css";
export default function ReviewActions({ review, onUpdated, onDeleted }) {
  const { t } = useLocale();
  const [mode, setMode] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  const menu = useRef(null);
  const restoreFocus = useRef(false);
  useEffect(() => { if (!mode && restoreFocus.current) { menu.current?.querySelector("summary")?.focus(); restoreFocus.current = false; } }, [mode]);
  function open(value) { restoreFocus.current = true; if (menu.current) menu.current.open = false; setError(""); setMode(value); }
  async function submit(event) {
    event.preventDefault(); if (pending.current) return;
    const data = Object.fromEntries(new FormData(event.currentTarget));
    pending.current = true; setBusy(true); setError("");
    try {
      if (mode === "delete") { await api.deleteReview(review.id); onDeleted(); }
      else { const updated = await api.updateReview(review.id, {title:data.title.trim(), company:data.company.trim(), content:data.content.trim(), is_anonymous: data.anonymous === "on"}); onUpdated(updated); }
      setMode(null);
    } catch { setError("Could not save this change. Your review has not been confirmed as updated."); }
    finally { pending.current = false; setBusy(false); }
  }
  return <><details ref={menu} className={f.postMenu} onKeyDown={event => { if (event.key === "Escape") { event.currentTarget.open = false; event.currentTarget.querySelector("summary").focus(); } }}><summary aria-label={t("Experience actions")}><FrameIcon name="more" /></summary><div><button onClick={() => open("edit")}>{t("Edit review")}</button><button onClick={() => open("delete")}>{t("Delete review")}</button></div></details>
    {mode && <Dialog title={t(mode === "edit" ? "Edit review" : "Delete review")} onClose={() => { if (!pending.current) setMode(null); }}>
      <LocalizedForm className={s.form} onSubmit={submit}>
        {mode === "edit" ? <>
          <label>{t("Title")}<input name="title" defaultValue={review.title} required maxLength={120} pattern=".*\S.*" disabled={busy} dir="auto" /></label>
          <label>{t("Company")}<input name="company" defaultValue={review.company} required maxLength={80} pattern=".*\S.*" disabled={busy} dir="auto" /></label>
          <label>{t("Your review")}<textarea name="content" defaultValue={review.content} required maxLength={4000} rows={6} disabled={busy} dir="auto" /></label>
          <label><input type="checkbox" name="anonymous" defaultChecked={review.is_anonymous} disabled={busy} />{t("Show as anonymous")}</label>
        </> : <p>{t("Delete this review permanently? This cannot be undone.")}</p>}
        {error && <p role="alert">{t(error)}</p>}
        <div className={s.actions}><Button secondary type="button" disabled={busy} onClick={() => setMode(null)}>{t("Cancel")}</Button><Button type="submit" disabled={busy}>{t(busy ? "Please wait." : mode === "edit" ? "Save review" : "Delete review")}</Button></div>
      </LocalizedForm>
    </Dialog>}
  </>;
}
