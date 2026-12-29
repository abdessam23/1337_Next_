import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
import { LocalizedForm, useLocale } from "../i18n/Locale";
import { listResponse, offerPayload, offerStatuses, offerToday, recruiterError } from "./data";
import { errorKey } from "../i18n/errors";
import { ResourceState } from "./shared";
import { useResource } from "./useResource";
import s from "../admin/AdminWorkspace.module.css";
import r from "./Recruiter.module.css";

export function RecruiterOffers({ go, notice }) {
  const { t, date } = useLocale();
  const load = useCallback(() => api.recruiterOffers().then(listResponse), []);
  const resource = useResource(load);
  const [deleting, setDeleting] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const pending = useRef(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  async function remove(offer) {
    if (pending.current || offer.status !== "CANCEL" || !window.confirm(t('Delete "{title}" permanently? This cannot be undone.', { title: offer.title }))) return;
    pending.current = true; setDeleting(offer.id); setMessage(""); setError("");
    try {
      await api.deleteOffer(offer.id);
      if (mounted.current) { setMessage("Offer deleted."); resource.retry(); }
    } catch (failure) {
      if (mounted.current) setError(failure.fields?.form === "This offer has applications. Close it instead of deleting it."
        ? "This offer has applications and cannot be deleted. It will remain closed."
        : recruiterError(failure));
    } finally { pending.current = false; if (mounted.current) setDeleting(null); }
  }
  return <>
    <div className={s.titleRow}><div><p className={s.eyebrow}>{t("YOUR OPPORTUNITIES")}</p><h1>{t("My offers")}</h1><p className={s.subtitle}>{t("Manage opportunities for your team.")}</p></div><button onClick={() => go("offer-new")}>{t("Publish an offer")}</button></div>
    {(message || notice) && <p className={s.notice} role="status">{t(message || notice)}</p>}
    {error && <p className={s.notice} role="alert">{t(error)}</p>}
    <ResourceState resource={resource} />
    {resource.data && (resource.data.length ? <div className={r.grid}>{resource.data.map(offer => <article key={offer.id} className={s.card}>
      <div className={r.cardHeading}><h2 dir="auto">{offer.title}</h2><span className={r.status}>{t(offerStatuses[offer.status] || "Not provided")}</span></div>
      <p className={r.meta} dir="auto">{offer.location}</p><p className={r.description} dir="auto">{offer.description}</p>
      <p className={r.meta}>{t("Deadline")}: {offer.deadline ? date(offer.deadline) : t("No deadline")}</p>
      <div className={s.actions}><button className={s.secondary} disabled={deleting !== null} onClick={() => go(`offers/${offer.id}/edit`)}>{t("Edit offer")}</button><button className={s.secondary} onClick={() => go(`applicants/offer/${offer.id}`)}>{t("View applicants")}</button>{offer.status === "CANCEL" && <button className={s.danger} disabled={deleting !== null} onClick={() => remove(offer)}>{t(deleting === offer.id ? "Deleting offer..." : "Delete offer")}</button>}</div>
    </article>)}</div> : <section className={s.card}><h2>{t("No offers yet")}</h2><p>{t("Create your first opportunity for students.")}</p></section>)}
  </>;
}

export function OfferEditor({ id, go, onSaved }) {
  const { t } = useLocale();
  const load = useCallback(() => id ? api.recruiterOffer(id) : Promise.resolve({ title: "", location: "", description: "", deadline: "", status: "DRAFT" }), [id]);
  const resource = useResource(load);
  return <><h1>{t(id ? "Edit offer" : "Publish an offer")}</h1><p className={s.subtitle}>{t("Clear expectations make better applications.")}</p>
    <ResourceState resource={resource} />
    {resource.data && <OfferForm key={`${id || "new"}/${resource.data.updated_at || "loaded"}`} offer={resource.data} id={id} go={go} onSaved={onSaved} />}
  </>;
}
function OfferForm({ offer, id, go, onSaved }) {
  const { t } = useLocale();
  const [values, setValues] = useState({ title: offer.title || "", location: offer.location || "", description: offer.description || "", deadline: offer.deadline || "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fields, setFields] = useState({});
  const sending = useRef(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  async function submit(event) {
    event.preventDefault();
    await save(event.nativeEvent.submitter?.value || offer.status || "DRAFT");
  }
  async function save(status) {
    if (sending.current) return;
    if (status !== "CANCEL" && values.deadline && values.deadline < offerToday()) {
      setFields({ deadline: "Choose today or a future date." });
      setError("Please check your details.");
      return;
    }
    sending.current = true; setSaving(true); setError(""); setFields({});
    try {
      const payload = offerPayload(values, status);
      if (id && status === "CANCEL") await api.closeOffer(id);
      else if (id) await api.updateOffer(id, payload); else await api.createOffer(payload);
      if (mounted.current) onSaved(status === "PUBLISHED" ? "Offer published." : status === "CANCEL" ? "Offer closed." : "Offer saved as draft.");
    } catch (failure) {
      if (mounted.current) {
        setFields(failure.status === 400 ? failure.fields || {} : {});
        setError(failure.status === 400 ? "Please check your details." : recruiterError(failure));
      }
    } finally { sending.current = false; if (mounted.current) setSaving(false); }
  }
  function field(name, label, type = "text") {
    const props = { id: `offer-${name}`, name, value: values[name], onChange: e => setValues({ ...values, [name]: e.target.value }), required: name !== "deadline", dir: name === "deadline" ? "ltr" : "auto", "aria-invalid": Boolean(fields[name]), "aria-describedby": fields[name] ? `offer-${name}-error` : undefined };
    return <label htmlFor={props.id}>{t(label)}{name === "description" ? <textarea {...props} rows={7} maxLength={4000} /> : <input {...props} type={type} min={name === "deadline" ? offerToday() : undefined} data-range-underflow-key={name === "deadline" ? "Choose today or a future date." : undefined} maxLength={type === "text" ? 150 : undefined} />}{name === "deadline" && <small>{t("Deadline must be today or later (UTC).")}</small>}{fields[name] && <span className={r.fieldError} id={`offer-${name}-error`}>{t(errorKey(fields[name]))}</span>}</label>;
  }
  return <LocalizedForm className={s.form} onSubmit={submit} aria-busy={saving}>
    {error && <p role="alert" className={s.notice}>{t(error)}</p>}
    <fieldset className={s.formFields} disabled={saving}>
      <div className={s.formColumns}>{field("title", "Title")}{field("location", "Location")}</div>
      {field("description", "Description")}{field("deadline", "Deadline", "date")}
      <div className={s.actions}>
        <button type="submit" value="PUBLISHED">{t(saving ? "Saving offer..." : offer.status === "PUBLISHED" ? "Save changes" : "Publish offer")}</button>
        {offer.status !== "PUBLISHED" && <button type="submit" value="DRAFT" className={s.secondary}>{t("Save draft")}</button>}
        {id && offer.status === "PUBLISHED" && <button type="button" onClick={() => save("CANCEL")} className={s.secondary}>{t("Close offer")}</button>}
        <button type="button" className={s.secondary} onClick={() => go("offers")}>{t("Cancel")}</button>
      </div>
    </fieldset>
  </LocalizedForm>;
}
