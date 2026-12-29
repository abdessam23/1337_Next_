import s from "./LegalFooterLinks.module.css";
import { useLocale } from "../i18n/Locale";

export default function LegalFooterLinks() {
  const { t } = useLocale();
  return (
    <nav className={s.links} aria-label={t("Legal information")}>
      <a href="#privacy-policy">{t("Privacy Policy")}</a>
      <a href="#terms-of-use">{t("Terms of Use")}</a>
    </nav>
  );
}
