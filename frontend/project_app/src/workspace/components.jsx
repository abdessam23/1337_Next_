import { useEffect, useId, useRef } from "react";
import { useLocale } from "../i18n/Locale";
import s from "./Workspace.module.css";

export function Button({ children, secondary = false, ...props }) {
  return (
    <button className={secondary ? s.secondary : s.button} {...props}>
      {children}
    </button>
  );
}
export function Badge({ children }) {
  return <span className={s.badge}>{children}</span>;
}
export function EmptyState({ title, children }) {
  return (
    <div className={s.empty}>
      <h3>{title}</h3>
      <p>{children}</p>
    </div>
  );
}
export function Dialog({ title, children, onClose, eyebrow, className = "", busy = false }) {
  const titleId = useId();
  const { t } = useLocale();
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    const previous = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      previous?.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={`${s.dialog} ${className}`}
      aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
    >
      {eyebrow && <p className={s.eyebrow}>{eyebrow}</p>}
      <div className={s.dialogHeader}>
        <h2 dir="auto" id={titleId}>
          {title}
        </h2>
        <button
          className={s.close}
          type="button"
          disabled={busy}
          onClick={onClose}
          aria-label={t("Close dialog")}
        >
          ×
        </button>
      </div>
      {children}
    </dialog>
  );
}
