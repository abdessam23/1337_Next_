import { useEffect, useState } from "react";
import { api } from "./lib/api";
import { useLocale, LocalizedForm } from "./i18n/Locale";
import { errorKey } from "./i18n/errors";
import s from "./App.module.css";

export default function Profile({ user }) {
  const { t } = useLocale();
  return user.role === "STUDENT" ? <a className={s.primary} href="#profile">{t("Open Profile & CV")}</a> : <AccountProfile user={user} />;
}

function AccountProfile({ user }) {
  const { t } = useLocale();
  const [profile, setProfile] = useState(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [uploadNotice, setUploadNotice] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setBusy(true);
    setError("");
    api.profile(user.role).then(
      (data) => { if (active) setProfile(data); },
      () => { if (active) setError("Could not load your profile. Please try again."); },
    ).finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [user.role, attempt]);

  async function save(event) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const body = new FormData(form);
    const cvFile = body.get("cv_file");
    body.delete("cv_file");
    setBusy(true); setError(""); setSaved(false); setUploadNotice("");
    let detailsSaved = false;
    try {
      setProfile(await api.updateProfile(user.role, body));
      detailsSaved = true;
      if (cvFile?.size) {
        const cvData = new FormData();
        cvData.append("cv_file", cvFile);
        await api.uploadCV(cvData);
        form.elements.cv_file.value = "";
        setUploadNotice("CV uploaded. Processing results are not available yet.");
        try { setProfile(await api.profile(user.role)); }
        catch { setUploadNotice("CV uploaded, but its status could not be refreshed. Reload your profile to check."); }
      }
      setSaved(true);
    } catch (failure) {
      if (detailsSaved) setUploadNotice("Profile details were saved. The CV upload could not be confirmed; check your profile before retrying.");
      setError(errorKey(Object.values(failure.fields || {})[0] || "Please check your details."));
    } finally { setBusy(false); }
  }

  return <section className={s.profile} aria-labelledby="profile-title">
    <h3 id="profile-title">{t("Your profile")}</h3>
    {error && <p className={s.error} role="alert">{t(error)}</p>}
    {!profile ? busy ? <p role="status">{t("Loading profile.")}</p> :
      <button className={s.textButton} onClick={() => setAttempt(attempt + 1)}>{t("Try again")}</button> :
      <LocalizedForm onSubmit={save}>
        <fieldset className={s.fieldset} disabled={busy}>
          {user.role === "CEO" && <div className={s.field}>
            <label htmlFor="company-name">{t("Company name")}</label>
            <input id="company-name" name="company_name" defaultValue={profile.company_name} maxLength={150} required dir="auto" />
          </div>}
          <div className={s.field}>
            <label htmlFor="profile-details">{t(user.role === "STUDENT" ? "About you" : "Company description")}</label>
            <textarea id="profile-details" name={user.role === "STUDENT" ? "profile_details" : "company_description"}
              defaultValue={profile.profile_details ?? profile.company_description ?? ""} rows={4} dir="auto" />
          </div>
          {user.role === "STUDENT" && <div className={s.field}>
            <label htmlFor="cv-file">{t("Upload CV")}</label>
            <input id="cv-file" name="cv_file" type="file" />
            {!uploadNotice && <p>{t(profile.cv_file ? "A CV is saved to your profile." : "No CV uploaded yet.")}</p>}
          </div>}
          <button className={s.primary} type="submit">{t(busy ? "Please wait." : "Save profile")}</button>
        </fieldset>
        {uploadNotice && <p className={s.notice} role="status">{t(uploadNotice)}</p>}
        {saved && <p className={s.notice} role="status">{t("Profile saved.")}</p>}
      </LocalizedForm>}
  </section>;
}
