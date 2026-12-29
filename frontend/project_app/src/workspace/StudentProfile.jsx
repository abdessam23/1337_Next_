import { useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
import { useLocale, LocalizedForm } from "../i18n/Locale";
import CVDownload from "./CVDownload";
import { AboutEditor, PersonalEditor, SkillEditor } from "./ProfileEditors";
import { Button, Dialog } from "./components";
import s from "./StudentProfile.module.css";

export default function StudentProfile({ user, onUserChange }) {
  const { t } = useLocale();
  const [avatar, setAvatar] = useState(null);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarError, setAvatarError] = useState("");
  const avatarPending = useRef(false);
  const [removing, setRemoving] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);
  const removePending = useRef(false);
  useEffect(() => {
    let current = true, url;
    setAvatar(null);
    if (user.profile_picture) api.avatarFile().then(file => {
      if (current) { url = URL.createObjectURL(file); setAvatar(url); }
    }).catch(() => {});
    return () => { current = false; if (url) URL.revokeObjectURL(url); };
  }, [user.profile_picture]);
  async function uploadPhoto(event) {
    const file = event.target.files[0]; event.target.value = "";
    if (!file || avatarPending.current) return;
    if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type) || file.size > 2 * 1024 * 1024) { setAvatarError("Choose a JPG, PNG, WebP or GIF no larger than 2 MB."); return; }
    avatarPending.current = true; setAvatarBusy(true); setAvatarError("");
    try { const body = new FormData(); body.append("profile_picture", file); const updated = await api.uploadAvatar(body); onUserChange?.(updated); }
    catch { setAvatarError("Could not update your photo. Please try again."); }
    finally { avatarPending.current = false; setAvatarBusy(false); }
  }
  async function removeCV() {
    if (removePending.current) return;
    removePending.current = true; setRemoving(true); setUploadError("");
    try { await api.deleteCV(); setProfile(value => ({ ...value, cv_file: null, cv_embedding: null, skills: value.manual_skills || [] })); setRemoveOpen(false); setNotice("CV removed."); }
    catch { setUploadError("Could not remove your CV. Please try again."); }
    finally { removePending.current = false; setRemoving(false); }
  }
  const [profile, setProfile] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [section, setSection] = useState("personal");
  const personalSection = useRef(null);
  const skillsSection = useRef(null);
  const [editing, setEditing] = useState(false);
  const [editingAbout, setEditingAbout] = useState(false);
  const [addingSkill, setAddingSkill] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [notice, setNotice] = useState("");
  const [file, setFile] = useState(null);
  const [refreshFailed, setRefreshFailed] = useState(false);
  const input = useRef(null);
  const submitting = useRef(false);
  const active = useRef(true);
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  useEffect(() => {
    let current = true;
    api.profile("STUDENT").then((data) => {
      if (current) { setProfile(data); setLoadError(false); setRefreshFailed(false); }
    }).catch(() => { if (current) setLoadError(true); });
    return () => { current = false; };
  }, [attempt]);
  async function upload(event) {
    event.preventDefault();
    if (!file || submitting.current) return;
    if (!/\.pdf$/i.test(file.name) || file.size > 5 * 1024 * 1024) { setUploadError("Choose a PDF no larger than 5 MB."); return; }
    submitting.current = true;
    setUploading(true); setUploadError(""); setNotice("");
    const body = new FormData(); body.append("cv_file", file);
    try {
      const result = await api.uploadCV(body);
      if (!active.current) return;
      setFile(null); input.current.value = "";
      setNotice(result?.processing_queued === false ? "CV saved. Skill extraction is currently unavailable; you can still apply." : "CV uploaded. Skills are processing; refresh your profile shortly.");
      try { const data = await api.profile("STUDENT"); if (active.current) { setProfile(data); setRefreshFailed(false); } }
      catch { if (active.current) { setRefreshFailed(true); setNotice("CV uploaded, but its status could not be refreshed. Reload your profile to check."); } }
    } catch { if (active.current) setUploadError("The CV upload could not be confirmed. Check your profile before retrying."); }
    finally { submitting.current = false; if (active.current) setUploading(false); }
  }
  if (!profile) return loadError ? <div className={s.card} role="alert"><p>{t("Could not load your profile. Please try again.")}</p><Button onClick={() => { setLoadError(false); setAttempt((n) => n + 1); }}>{t("Try again")}</Button></div> : <p role="status">{t("Loading profile.")}</p>;
  const cv = profile.cv_file;
  const skills = Array.isArray(profile.skills) ? profile.skills : [];
  const complete = [Boolean(user.username), Boolean(user.email), Boolean(skills.length), Boolean(cv)].filter(Boolean).length;
  const fullName = user.username;
  let filename = "CV.pdf";
  try { if (cv) filename = decodeURIComponent(new URL(cv, window.location.origin).pathname.split("/").pop()); } catch { /* Keep a generic file label. */ }
  function jump(target) {
    setSection(target);
    const node = target === "skills" ? skillsSection.current : personalSection.current;
    node?.scrollIntoView({ block: "start" }); node?.focus({ preventScroll: true });
  }
  return <>
    {notice && <p className={s.notice} role="status">{t(notice)}</p>}
    <div className={s.layout}>
      <div className={s.primary}>
        <nav className={s.tabs} aria-label={t("Profile sections")}>
          <button type="button" aria-current={section === "personal" ? "location" : undefined} onClick={() => jump("personal")}>{t("Personal")}</button>
          <button type="button" aria-current={section === "skills" ? "location" : undefined} onClick={() => jump("skills")}>{t("Skills")}</button>
        </nav>
        <section ref={personalSection} tabIndex={-1} className={s.card} aria-labelledby="personal-title">
          <div className={s.cardHeader}><h2 id="personal-title">{t("Personal Information")}</h2><Button secondary onClick={() => setEditing(true)}><span aria-hidden="true">✎</span> {t("Edit")}</Button></div>
          <div className={s.identity}>{avatar ? <img className={s.avatar} src={avatar} alt="" /> : <span className={s.avatar} aria-hidden="true">{user.username.slice(0, 2).toUpperCase()}</span>}<div className={s.identityText}><div className={s.nameRow}><h3 dir="auto">{fullName}</h3><span className={s.badge}>{t("Student")}</span></div><p className={s.muted} dir="auto">@{user.username}</p><p className={s.contact}><span aria-hidden="true">✉</span> <bdi>{user.email || t("Not provided")}</bdi></p></div></div>
          <div className={s.photoControls}><label>{t(avatarBusy ? "Uploading photo…" : "Change photo")}<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={avatarBusy} onChange={uploadPhoto} /></label><span>{t("JPG, PNG, WebP or GIF · up to 2 MB")}</span></div>{avatarError && <p role="alert" className={s.error}>{t(avatarError)}</p>}
          <div className={s.about}><div className={s.cardHeader}><h3>{t("About you")}</h3><Button secondary aria-label={t("Edit about you")} onClick={() => setEditingAbout(true)}>{t("Edit")}</Button></div><p dir="auto">{profile.profile_details || t("Tell recruiters about your interests, experience, and goals.")}</p></div>
        </section>
        <section ref={skillsSection} tabIndex={-1} className={s.card} aria-labelledby="skills-title"><div className={s.cardHeader}><h2 id="skills-title">{t("Skills")}</h2><Button secondary onClick={() => setAddingSkill(true)}><span aria-hidden="true">+</span> {t("Add skill")}</Button></div>{skills.length ? <><div className={s.skills}>{skills.map(skill => <span key={skill}>{skill}</span>)}</div><p className={s.muted}>{t("Skills from your CV and skills you add. Added skills stay when you replace your CV.")}</p></> : <p className={s.muted}>{t("Add your first skill or upload a CV to extract skills.")}</p>}</section>
      </div>
      <aside className={s.rail}>
        <section className={s.card} aria-labelledby="status-title">
          <div className={s.cardHeader}><h2 id="status-title" className={s.railTitle}>{t("Profile status")}</h2><span className={s.completion}>{t("{percent}% complete", { percent: complete * 25 })}</span></div>
          <progress className={s.progress} value={complete} max={4} aria-labelledby="status-title" />
          <p className={s.muted}>{t("Based on your username, email, skills, and CV.")}</p>
          <Button secondary onClick={() => !user.username || !user.email ? setEditing(true) : !skills.length ? setAddingSkill(true) : !cv ? input.current?.click() : jump("personal")}>{t(complete === 4 ? "Review profile" : "Complete profile")}</Button>
        </section>
        <section className={s.card} aria-labelledby="cv-title">
          <h2 id="cv-title" className={s.railTitle}>{t("CV / Resume file")}</h2>
          <div className={s.document}><svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 17H5a4 4 0 0 1-1-8 8 8 0 0 1 15-2 5 5 0 0 1 0 10h-2M12 22V10m-4 4 4-4 4 4" /></svg><strong dir="auto">{cv ? filename : t("No CV uploaded yet.")}</strong><span className={s.muted}>{t("PDF, up to 5 MB")}</span><div className={s.documentActions}><button type="button" disabled={uploading} onClick={() => input.current?.click()}>{t(profile.cv_file ? "Replace CV" : "Upload CV")}</button>{cv && <><CVDownload filename={filename} /><button type="button" disabled={uploading || removing} onClick={() => { setUploadError(""); setRemoveOpen(true); }}>{t("Remove CV")}</button></>}</div></div>
          <LocalizedForm onSubmit={upload} aria-busy={uploading}>
            <input className={s.fileInput} ref={input} type="file" name="cv_file" accept=".pdf,application/pdf" aria-label={t("Upload CV")} disabled={uploading} required onChange={(event) => { setFile(event.target.files[0] || null); setUploadError(""); }} />
            {file && <div className={s.selectedFile}><p dir="auto">{file.name}</p><Button type="submit" disabled={uploading}>{t(uploading ? "Please wait." : "Upload CV")}</Button></div>}
          </LocalizedForm>
          {uploadError && <p className={s.error} role="alert">{t(uploadError)}</p>}
          {(uploadError || refreshFailed) && <Button secondary disabled={uploading} onClick={() => setAttempt((n) => n + 1)}>{t("Refresh profile")}</Button>}
          {loadError && <p role="alert">{t("Could not load your profile. Please try again.")}</p>}
        </section>
        <section className={s.card} aria-labelledby="extracted-title"><h2 id="extracted-title" className={s.railTitle}>{t("CV status")}</h2><p className={s.muted}>{t(!cv ? "Upload a CV before applying." : profile.cv_embedding?.length ? "Your CV is ready for applications and matching." : "Your CV is saved and ready for applications. Skills may still be processing.")}</p><Button secondary disabled={uploading} onClick={() => setAttempt(n => n + 1)}>{t("Refresh profile")}</Button></section>
      </aside>
    </div>
    {removeOpen && <Dialog title={t("Remove CV")} busy={removing} onClose={() => { if (!removePending.current) setRemoveOpen(false); }}><p>{t("Recruiters will no longer have access to this CV. Upload another CV before applying again.")}</p>{uploadError && <p role="alert" className={s.error}>{t(uploadError)}</p>}<div className={s.actions}><Button secondary disabled={removing} onClick={() => setRemoveOpen(false)}>{t("Cancel")}</Button><Button disabled={removing} onClick={removeCV}>{t(removing ? "Please wait." : "Remove CV")}</Button></div></Dialog>}
    {editing && <PersonalEditor user={user} onClose={() => setEditing(false)} onSave={(result) => { onUserChange?.(result.user); setEditing(false); setNotice(result.email_verification_sent === false ? "Profile saved, but the verification email could not be sent." : result.email_verification_sent ? "Profile saved. Check your new email address to verify it." : "Profile saved."); }} />}
    {editingAbout && <AboutEditor profile={profile} onClose={() => setEditingAbout(false)} onSave={data => { setProfile(current => ({ ...current, ...data })); setEditingAbout(false); setNotice("Profile saved."); }} />}
    {addingSkill && <SkillEditor onClose={() => setAddingSkill(false)} onSave={(data) => { setProfile(data); setAddingSkill(false); setNotice("Skill added."); }} />}
  </>;
}
