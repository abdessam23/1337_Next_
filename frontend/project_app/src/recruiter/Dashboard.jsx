import { useLocale } from "../i18n/Locale";
import { api } from "../lib/api";
import { ResourceState } from "./shared";
import { useResource } from "./useResource";
import s from "../admin/AdminWorkspace.module.css";

export default function RecruiterDashboard({ go }) {
  const { t, number } = useLocale();
  const resource = useResource(api.recruiterDashboard);
  const data = resource.data;
  return <>
    <div className={s.titleRow}><div><p className={s.eyebrow}>{t("YOUR RECRUITING SPACE")}</p><h1>{t("Find the next person for your team.")}</h1><p className={s.subtitle} dir="auto">{data?.company_name}</p></div><button onClick={() => go("offer-new")}>{t("Publish an offer")}</button></div>
    <ResourceState resource={resource} />
    {data && <><div className={s.metrics}>{[["Open offers", "open_offers"], ["Applications", "total_applications"], ["Accepted candidates", "accepted_candidates"]].map(([label, key]) => <section className={s.card} key={key}><p>{t(label)}</p><strong className={s.metric}>{Number.isFinite(data.stats?.[key]) ? number(data.stats[key]) : "—"}</strong></section>)}</div>
      <section className={s.card}><h2>{t("Needs your attention")}</h2>
        {data.attention?.length ? data.attention.map(item => <div className={s.row} key={`${item.type}/${item.id}`}><div><strong dir="auto">{item.title}</strong><p>{t(item.type === "draft" ? "Draft" : "Applications")}{item.type === "applications" && `: ${number(item.count)}`}</p></div><button className={s.secondary} onClick={() => go(item.type === "draft" ? `offers/${item.id}/edit` : `applicants/offer/${item.id}`)}>{t("Review")}</button></div>) : <p>{t("You are all caught up.")}</p>}
      </section></>}
  </>;
}
