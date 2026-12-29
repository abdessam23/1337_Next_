import { useRef, useState } from "react";
import { api } from "../lib/api";
import { useLocale } from "../i18n/Locale";

export default function CVDownload({ filename = "CV.pdf" }) {
  const { t } = useLocale();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const pending = useRef(false);
  async function download() {
    if (pending.current) return;
    pending.current = true; setBusy(true); setError(false);
    try {
      const file = await api.downloadCV();
      const url = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url; link.download = filename.split(/[\\/]/).pop() || "CV.pdf";
      document.body.append(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch { setError(true); }
    finally { pending.current = false; setBusy(false); }
  }
  return <span><button type="button" onClick={download} disabled={busy}>{t(busy ? "Preparing CV…" : "Download CV")}</button>{error && <span role="alert">{t("Could not download your CV. Please try again.")}</span>}</span>;
}
