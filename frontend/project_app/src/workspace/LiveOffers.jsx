import ReportButton from "../ui/ReportButton";
import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { isStudentDemo } from "../lib/studentDemo";
import { useLocale } from "../i18n/Locale";
import ApplicationDialog from "./ApplicationDialog";
import { Button, EmptyState } from "./components";
import FrameIcon from "./FrameIcon";
import { readOfferPreferences, toggleOfferPreference, filterOpportunities } from "./offerPreferences";
import f from "./StudentFrames.module.css";
import r from "./Recommendations.module.css";
import { recommendedOffers } from "./recommendations";
import { useRecommendations } from "./useRecommendations";

export default function LiveOffers({ canReport = false, user }) {
  const { t, number, date } = useLocale();
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reload, setReload] = useState(0);
  const [recommendationReload, setRecommendationReload] = useState(0);
  const [recommendedOnly, setRecommendedOnly] = useState(false);
  const recommendations = useRecommendations(user, recommendationReload);
  const [feedbackBusy, setFeedbackBusy] = useState(false);
  const [feedbackError, setFeedbackError] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [today, setToday] = useState(() => new Date().toISOString().slice(0, 10));
  useEffect(() => {
    const timer = setInterval(() => setToday(new Date().toISOString().slice(0, 10)), 60000);
    return () => clearInterval(timer);
  }, []);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(null);
  const [applied, setApplied] = useState([]);
  useEffect(() => {
    if (user?.role !== "STUDENT") return;
    let active = true;
    api.studentApplications().then(items => { if (active && Array.isArray(items)) setApplied(items.map(item => item.offer)); }).catch(() => {});
    return () => { active = false; };
  }, [user?.id, user?.role]);
  const [savedOnly, setSavedOnly] = useState(false);
  const preferenceKey = `1337-next.offer-preferences.v1.${user?.id || "guest"}`;
  const [preferences, setPreferences] = useState(() => {
    try { return readOfferPreferences(localStorage, preferenceKey); } catch { return { saved: [], hidden: [] }; }
  });
  const [storageError, setStorageError] = useState(false);
  const [hiddenOffer, setHiddenOffer] = useState(null);
  function savePreferences(next) {
    setPreferences(next);
    try { localStorage.setItem(preferenceKey, JSON.stringify(next)); setStorageError(false); }
    catch { setStorageError(true); }
  }
  function toggle(kind, id) { savePreferences(toggleOfferPreference(preferences, kind, id)); }
  function toggleSavedOffer(id) {
    const saving = !preferences.saved.includes(id);
    toggle("saved", id);
    setSaveError(false);
    if (saving && user?.role === "STUDENT" && !isStudentDemo)
      Promise.resolve().then(() => api.saveOffer(id)).catch(() => setSaveError(true));
  }
  async function setOfferDismissed(offerIds, dismissed) {
    setFeedbackBusy(true);
    setFeedbackError(false);
    try {
      const isStudent = user?.role === "STUDENT";
      if (isStudent) {
        await Promise.all(offerIds.map(id => api.setOfferDismissed(id, dismissed)));
      }
      const hidden = dismissed
        ? [...new Set([...preferences.hidden, ...offerIds])]
        : preferences.hidden.filter(id => !offerIds.includes(id));
      savePreferences({ ...preferences, hidden });
      setHiddenOffer(dismissed ? offerIds[0] : null);
      if (isStudent) setRecommendationReload(value => value + 1);
    } catch {
      setFeedbackError(true);
    } finally {
      setFeedbackBusy(false);
    }
  }
  function refresh() { setLoading(true); setError(false); setReload(value => value + 1); setRecommendationReload(value => value + 1); }
  useEffect(() => {
    let active = true;
    api.offers().then(data => {
      if (!Array.isArray(data)) throw new Error("Unexpected offers response");
      if (active) setOffers(data);
    }).catch(() => { if (active) setError(true); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [reload]);
  const recommended = recommendedOffers(offers, recommendations.matches, today);
  const recommendedIds = new Set(recommended.map(offer => offer.id));
  const recommendationScores = new Map(recommendations.matches.map(match => [match.offer_id, match.score]));
  const visible = filterOpportunities(recommendedOnly ? recommended : offers, query, preferences, savedOnly);
  const savedCount = offers.filter(offer => preferences.saved.includes(offer.id)).length;
  return <section className={f.opportunities} aria-label={t("Opportunities")} aria-busy={loading}>
    <div className={f.hero}><div><p className={f.eyebrow}>{t("TAILORED FOR 1337 TALENT")}</p><h2>{t("Explore Opportunities")}</h2><p>{t("Discover internships and opportunities for your next chapter.")}</p></div><button className={f.savedToggle} aria-pressed={savedOnly} onClick={() => setSavedOnly(value => !value)}><FrameIcon name="bookmark" />{t("Saved Jobs")}<span>{number(savedCount)}</span></button></div>
    <div className={f.searchCard}><label className={f.search}><span className={f.srOnly}>{t("Search opportunities")}</span><FrameIcon name="search" /><input type="search" dir="auto" value={query} onChange={event => setQuery(event.target.value)} placeholder={t("Search by job title, company, skills, or location…")} /></label><div className={f.searchMeta}><strong>{t(savedOnly ? "Saved opportunities" : "Available opportunities")}</strong><button className={f.textButton} disabled={loading} onClick={refresh}>{t("Refresh offers")}</button></div><p className={f.localNote}>{t(user?.role === "STUDENT" ? "Saved jobs are stored only in this browser; “Not interested” feedback is linked to your account." : "Saved and hidden jobs are stored only in this browser.")}</p></div>
    {user?.role === "STUDENT" && <>
      <div className={r.filters} role="group" aria-label={t("Opportunity filters")}><button aria-pressed={!recommendedOnly} onClick={() => setRecommendedOnly(false)}>{t("All opportunities")}</button><button aria-pressed={recommendedOnly} onClick={() => setRecommendedOnly(true)}>{t("Recommended for you")}</button></div>
      {recommendations.status === "loading" && <p role="status">{t("Finding recommendations for you.")}</p>}
      {recommendations.status === "error" && <div className={r.notice} role="alert"><p>{t("Could not load recommendations. You can still browse all opportunities.")}</p><Button secondary onClick={() => setRecommendationReload(value => value + 1)}>{t("Retry recommendations")}</Button></div>}
      {recommendations.status === "cv_required" && <div className={r.notice}><p>{t("Add your CV to get recommendations based on your experience.")}</p><a href="#profile">{t("Upload CV")}</a></div>}
      {recommendations.status === "processing" && <div className={r.notice}><p>{t("Your CV has not been processed yet. Check back for recommendations.")}</p><Button secondary onClick={() => setRecommendationReload(value => value + 1)}>{t("Refresh recommendations")}</Button></div>}
      {recommendations.status === "ready" && !loading && !error && !recommended.length && <div className={r.notice}><p>{t("No recommendations yet. You can still explore all opportunities.")}</p></div>}
    </>}
    {feedbackError && <p role="alert">{t("Could not save your recommendation feedback. Please try again.")}</p>}
    {saveError && <p role="alert">{t("Could not record this saved opportunity. Please try again.")}</p>}
    {storageError && <p className={f.integrationNote} role="status">{t("Browser storage is unavailable. These preferences will last only while this page is open.")}</p>}
    {hiddenOffer && <div className={f.undo} role="status"><span>{t("Opportunity hidden.")}</span><button className={f.textButton} disabled={feedbackBusy} onClick={() => setOfferDismissed([hiddenOffer], false)}>{t("Undo")}</button></div>}
    {loading && <p role="status">{t("Loading offers.")}</p>}
    {error && <div className={f.card} role="alert"><p>{t("Could not load offers. Please try again.")}</p><Button onClick={refresh}>{t("Try again")}</Button></div>}
    {!loading && !error && <>
      <p className={f.resultCount} role="status">{t("{count} opportunities", { count: number(visible.length) })}</p>
      {visible.map(offer => <article className={f.card} key={offer.id}>
        {recommendedIds.has(offer.id) && <span className={r.badge}>{t("Recommended")}<span className={r.score} aria-label={t("Recommendation match: {score}%", { score: number(Math.round(recommendationScores.get(offer.id))) })}>{number(Math.round(recommendationScores.get(offer.id)))}%</span></span>}
        <div className={f.offerHeader}><span className={f.avatar}>{(offer.company || "?").slice(0, 3).toUpperCase()}</span><div><h2 dir="auto">{offer.title}</h2><p className={f.company} dir="auto">{offer.company}</p></div>{canReport && <ReportButton targetType="offer" targetId={offer.id} title={offer.title} />}</div>
        <div className={f.metadata}>{offer.location && <span><FrameIcon name="pin" /><bdi>{offer.location}</bdi></span>}<span><FrameIcon name="calendar" />{t("Deadline")}: {offer.deadline ? date(offer.deadline) : t("No deadline")}</span></div>
        <p className={f.excerpt} dir="auto">{offer.description}</p>{offer.skills?.length > 0 && <div className={f.skillTags}>{offer.skills.map(skill => <span key={skill}>{skill}</span>)}</div>}
        <div className={f.offerActions}><button className={f.quietButton} disabled={feedbackBusy} onClick={() => setOfferDismissed([offer.id], !preferences.hidden.includes(offer.id))}><FrameIcon name="hide" />{t(preferences.hidden.includes(offer.id) ? "Show opportunity" : "Not interested")}</button><button className={f.saveButton} aria-pressed={preferences.saved.includes(offer.id)} onClick={() => toggleSavedOffer(offer.id)}><FrameIcon name="bookmark" />{t(preferences.saved.includes(offer.id) ? "Saved" : "Save")}</button><button className={f.primaryButton} onClick={() => setSelected(offer)}>{t(applied.includes(offer.id) ? "View application" : "Apply now")}</button></div>
      </article>)}
      {!offers.length ? <EmptyState title={t("No offers in this database yet")}><span>{t("Offers added to the connected database will appear here.")}</span></EmptyState> : !visible.length && (!recommendedOnly || (recommendations.status === "ready" && recommended.length > 0)) && <EmptyState title={t(recommendedOnly ? "No recommended opportunities match your filters." : savedOnly ? "No saved opportunities match your search." : "No matching opportunities")}><button onClick={() => { setQuery(""); setSavedOnly(false); setRecommendedOnly(false); savePreferences({ ...preferences, hidden: [] }); setHiddenOffer(null); }}>{t("Reset filters")}</button></EmptyState>}
      {preferences.hidden.length > 0 && <button className={f.textButton} disabled={feedbackBusy} onClick={() => setOfferDismissed(preferences.hidden, false)}>{t("Show hidden opportunities")}</button>}
    </>}
    {selected && <ApplicationDialog offer={selected} user={user} onApplied={id => setApplied(items => [...new Set([...items, id])])} onClose={() => setSelected(null)} />}
  </section>;
}
