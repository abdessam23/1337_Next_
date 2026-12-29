import { useSyncExternalStore } from "react";
import { useLocale } from "../i18n/Locale";
import s from "./Controls.module.css";

const key = "1337-next.theme";
const media = window.matchMedia("(prefers-color-scheme: dark)");
let preference;
try { preference = localStorage.getItem(key); } catch { /* Storage is optional. */ }
let theme = ["dark", "light"].includes(preference) ? preference : media.matches ? "dark" : "light";
const listeners = new Set();
function apply() { document.documentElement.dataset.theme = theme; listeners.forEach(fn => fn()); }
apply();
media.addEventListener("change", () => { if (!preference) { theme = media.matches ? "dark" : "light"; apply(); } });
window.addEventListener("storage", event => {
  if (event.key !== key && event.key !== null) return;
  preference = ["dark", "light"].includes(event.newValue) ? event.newValue : null;
  theme = preference || (media.matches ? "dark" : "light"); apply();
});
const subscribe = fn => { listeners.add(fn); return () => listeners.delete(fn); };
export default function ThemeToggle() {
  const { t } = useLocale();
  const value = useSyncExternalStore(subscribe, () => theme);
  function toggle() {
    preference = theme = value === "dark" ? "light" : "dark";
    try { localStorage.setItem(key, theme); } catch { /* Keep the choice for this session. */ }
    apply();
  }
  return <button className={s.iconButton} type="button" onClick={toggle} aria-label={t("Dark mode")} aria-pressed={value === "dark"} title={t("Dark mode")}>
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M20.5 13A8.5 8.5 0 0 1 11 3.5 8.5 8.5 0 1 0 20.5 13Z" /></svg>
  </button>;
}
