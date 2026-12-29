import { useId, useRef, useState } from "react";
import { api } from "../lib/api";
import { useLocale, LocalizedForm } from "../i18n/Locale";
import { Button, Dialog } from "../workspace/components";
import s from "./Controls.module.css";

import { reportReasons } from "./reportReasons";
export default function ReportButton({ targetType, targetId, title }) {
  const { t } = useLocale();
  const reasonId = useId();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const pending = useRef(false);
  async function submit(event) {
    event.preventDefault();
    if (pending.current) return;
    const data = new FormData(event.currentTarget);
    pending.current = true; setBusy(true); setError("");
    try {
      await api.report({ target_type: targetType, target_id: targetId, reason: data.get("reason"), description: data.get("description").trim() });
      setSent(true);
    } catch (failure) {
      setError(failure.fields?.form === "You already have an open report for this target." ? "You already have an open report for this item." : "Could not send the report. Please try again.");
    } finally { pending.current = false; setBusy(false); }
  }
  return <><Button secondary onClick={() => { setOpen(true); setError(""); setSent(false); }}>{t("Report")}</Button>
    {open && <Dialog title={t("Report content")} onClose={() => { if (!pending.current) setOpen(false); }}>
      <p dir="auto">{title}</p>
      {sent ? <p className={s.success} role="status">{t("Report sent. An administrator will review it.")}</p> : <LocalizedForm className={s.form} onSubmit={submit}>
        <label htmlFor={reasonId}>{t("Reason")}</label><select id={reasonId} name="reason" required disabled={busy}><option value="">{t("Choose a reason")}</option>{Object.entries(reportReasons).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}</select>
        <label htmlFor={`report-description-${targetType}-${targetId}`}>{t("Additional details (optional)")}</label><textarea id={`report-description-${targetType}-${targetId}`} name="description" rows={4} maxLength={1000} dir="auto" disabled={busy} />
        {error && <p role="alert" className={s.error}>{t(error)}</p>}
        <Button type="submit" disabled={busy}>{t(busy ? "Please wait." : "Send report")}</Button>
      </LocalizedForm>}
    </Dialog>}
  </>;
}

