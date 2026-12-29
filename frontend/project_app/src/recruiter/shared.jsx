import { useLocale } from "../i18n/Locale";
import s from "../admin/AdminWorkspace.module.css";

import { recruiterError } from "./data";

export function ResourceState({ resource }) {
  const { t } = useLocale();
  if (resource.loading) return <p role="status">{t("Loading recruiter data...")}</p>;
  if (resource.error) return <div className={s.card} role="alert"><p>{t(recruiterError(resource.error))}</p><button onClick={resource.retry}>{t("Try again")}</button></div>;
  return null;
}
