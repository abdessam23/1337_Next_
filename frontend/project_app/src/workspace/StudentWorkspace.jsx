import StudentApplications from "./StudentApplications";
import { isStudentDemo, studentDemo } from "../lib/studentDemo";
import FrameIcon from "./FrameIcon";
import f from "./StudentFrames.module.css";
import ReviewActions from "./ReviewActions";
import ReportButton from "../ui/ReportButton";
import ThemeToggle from "../ui/ThemeToggle";
import Notifications from "../ui/Notifications";
import { useEffect, useRef, useState } from "react";
import LiveOffers from "./LiveOffers";
import StudentProfile from "./StudentProfile";
import { api } from "../lib/api";
import { Badge, Button, Dialog, EmptyState } from "./components";
import { useLocale, LanguageSwitcher, LocalizedForm } from "../i18n/Locale";
import s from "./Workspace.module.css";
import LegalFooterLinks from "../legal/LegalFooterLinks";

const pages = {
  profile: ["Profile & CV", "Your experience. Your next opportunity."],
  applications: ["Applications", "Your next steps, in one place"],
  reviews: ["Experiences", "Read and share honest reviews with your community."],
  offers: ["Explore Opportunities", "Explore opportunities to put your skills into practice."],
};
function readPage() {
  const hash = window.location.hash.slice(1);
  return Object.hasOwn(pages, hash) ? hash : isStudentDemo ? "offers" : "reviews";
}

function ReviewAvatar({ review, revision }) {
  const [avatar, setAvatar] = useState(null);
  useEffect(() => {
    let active = true;
    let objectUrl;
    setAvatar(null);
    if (review.author_avatar) {
      api.reviewAvatar(review.id).then(file => {
        if (active) {
          objectUrl = URL.createObjectURL(file);
          setAvatar(objectUrl);
        }
      }).catch(() => {
        if (active) setAvatar(null);
      });
    }
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [review.id, review.author_avatar, revision]);

  return <span className={f.avatar}>{avatar
    ? <img src={avatar} alt="" />
    : review.is_anonymous ? "?" : (review.author || "?").slice(0, 1)}</span>;
}

export default function StudentWorkspace({ onExit, user, onLogout, busy, onUserChange }) {
  const { t, date } = useLocale();
  const [page, setPage] = useState(readPage);
  const allowed = user?.role === "STUDENT";
  const [reviews, setReviews] = useState([]);
  const [query, setQuery] = useState("");
  const visibleReviews = reviews.filter(review => [review.title, review.company, review.content, review.is_anonymous ? "" : review.author].join(" ").toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const [loading, setLoading] = useState(allowed);
  const [loadError, setLoadError] = useState("");
  const [reload, setReload] = useState(0);
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState("");
  const [dialog, setDialog] = useState(false);
  const [reading, setReading] = useState(null);
  const [notice, setNotice] = useState("");
  const submitting = useRef(false);
  const heading = useRef(null);
  const [sidebarAvatar, setSidebarAvatar] = useState(null);

  useEffect(() => {
    let active = true;
    let objectUrl;
    setSidebarAvatar(null);
    if (user?.profile_picture) {
      api.avatarFile().then(file => {
        if (active) {
          objectUrl = URL.createObjectURL(file);
          setSidebarAvatar(objectUrl);
        }
      }).catch(() => {
        if (active) setSidebarAvatar(null);
      });
    }
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [user?.id, user?.profile_picture]);

  useEffect(() => {
    if (!allowed || page !== "reviews") return;
    let active = true;
    setLoading(true);
    setLoadError("");
    api.reviews().then((data) => {
      if (!Array.isArray(data)) throw new Error("Unexpected reviews response");
      if (active) setReviews(data);
    }).catch((error) => {
      if (active) setLoadError(error.status === 401 ? "Please sign in again." : error.status === 403 ? "Reviews are available to student accounts." : "Could not load reviews. Please try again.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [allowed, page, reload]);

  useEffect(() => {
    const update = () => {
      setPage(readPage());
      setReading(null);
      setDialog(false);
      setNotice("");
    };
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  useEffect(() => {
    document.title = `${t(page === "profile" ? "Profile & CV" : page === "reviews" ? "Experiences" : page === "offers" ? "Opportunities" : "Applications")} · 1337 next`;
  }, [page, t]);
  useEffect(() => { heading.current?.focus(); }, [page]);

  async function publish(event) {
    event.preventDefault();
    if (!allowed || submitting.current) return;
    const data = new FormData(event.currentTarget);
    const payload = {
      title: data.get("title").trim(), content: data.get("content").trim(),
      company: data.get("company").trim(), is_anonymous: data.has("anonymous"),
    };
    submitting.current = true;
    setPublishing(true);
    setPublishError("");
    try {
      const created = await api.createReview(payload);
      setReviews((items) => [created, ...items]);
      setDialog(false);
      setNotice("Review published successfully.");
    } catch (error) {
      setPublishError(error.status === 401 ? "Please sign in again." : error.status === 403 ? "Reviews are available to student accounts." : "Could not publish your review. Please try again.");
    } finally {
      submitting.current = false;
      setPublishing(false);
    }
  }

  return <div className={f.workspace} data-page={page}>
    <a className={s.skip} href="#workspace-main" onClick={(event) => { event.preventDefault(); document.getElementById("workspace-main").focus(); }}>{t("Skip to content")}</a>
    <aside className={f.sidebar}>
      <a href="#reviews" className={f.brand} dir="ltr"><span>1337</span> next.</a>
      <nav aria-label={t("Student navigation")}>
        <a href="#reviews" aria-current={page === "reviews" ? "page" : undefined}><FrameIcon name="book" />{t("Experiences")}</a>
        <a href="#offers" aria-current={page === "offers" ? "page" : undefined}><FrameIcon name="briefcase" />{t("Opportunities")}</a>
        <a href="#profile" aria-current={page === "profile" ? "page" : undefined}><FrameIcon name="user" />{t("Profile & CV")}</a>
        <a href="#applications" aria-current={page === "applications" ? "page" : undefined}><FrameIcon name="calendar" />{t("Applications")}</a>
      </nav>
      <div className={f.account}><span className={f.avatar}>{sidebarAvatar ? <img src={sidebarAvatar} alt="" /> : user ? user.username.slice(0, 2).toUpperCase() : "?"}</span><div><strong dir="auto">{user ? user.username : t("Guest")}</strong><small>{t("Student workspace")}</small></div></div>
      <button className={f.back} onClick={onExit}>{t("Back to account")}</button>
    </aside>
    <div className={f.body}>
      <header className={f.topbar}><a href="#reviews" className={f.mobileBrand} dir="ltr"><span>1337</span> next.</a><span className={f.hub}>{t(page === "offers" ? "1337 NEXT. CAREER HUB" : "1337 NEXT. COMMUNITY HUB")}</span><div className={f.headerActions}>{allowed && <span className={f.studentView}>{t("Student View")}</span>}<ThemeToggle /><Notifications key={user?.id || "guest"} user={user} /><LanguageSwitcher />{user ? <Button secondary disabled={busy} onClick={onLogout}>{t(isStudentDemo ? "Exit demo" : busy ? "Signing out…" : "Sign out")}</Button> : <a className={f.primaryButton} href="#login">{t("Sign in")}</a>}</div></header>
      <main id="workspace-main" tabIndex={-1} className={f.main}>
        {isStudentDemo && <div className={f.demoBanner}><div><strong>{t("Student demo")}</strong><span>{t("Fictional data. Changes stay in this demo; no real applications are sent.")}</span></div><button onClick={() => { studentDemo.reset(); try { localStorage.removeItem("1337-next.offer-preferences.v1.demo-student"); } catch { /* Optional preferences. */ } window.location.reload(); }}>{t("Reset demo")}</button><button onClick={onExit}>{t("Exit demo")}</button></div>}
        <h1 className={f.srOnly} ref={heading} tabIndex={-1}>{t(pages[page][0])}</h1>
        {notice && <div className={s.notice} role="status">{t(notice)}<button aria-label={t("Dismiss message")} onClick={() => setNotice("")}>×</button></div>}
        {page === "reviews" && <section className={f.feed} aria-label={t("Experiences")} aria-busy={loading && allowed}>
          <div className={f.searchCard}><label className={f.search}><span className={f.srOnly}>{t("Search reviews")}</span><FrameIcon name="search" /><input type="search" value={query} onChange={e => setQuery(e.target.value)} dir="auto" placeholder={t("Search experiences by title, company, or content…")} /></label></div>
          <div className={f.hero}><div><p className={f.eyebrow}>{t("COMMUNITY KNOWLEDGE FEED")}</p><h2>{t("A little experience. A lot to share.")}</h2><p>{t("Learn from people who went first.")}</p></div>{allowed ? <button className={f.pinkButton} disabled={loading || Boolean(loadError)} onClick={() => { setPublishError(""); setDialog(true); }}><FrameIcon name="plus" />{t("Share an experience")}</button> : <a className={f.pinkButton} href="#login">{t("Share an experience")}</a>}</div>
          {!allowed ? <EmptyState title={t("Reviews are available to student accounts.")}>{!user && <a href="#login">{t("Sign in")}</a>}</EmptyState> : <>
            {loading && <p role="status">{t("Loading reviews.")}</p>}
            {loadError && <div className={f.card} role="alert"><p>{t(loadError)}</p><Button onClick={() => setReload(value => value + 1)}>{t("Try again")}</Button></div>}
            {!loading && !loadError && !reviews.length && <EmptyState title={t("No reviews yet")}><span>{t("Be the first to write a review.")}</span></EmptyState>}
            {!loading && !loadError && reviews.length > 0 && !visibleReviews.length && <EmptyState title={t("No matching reviews")}><button onClick={() => setQuery("")}>{t("Clear search")}</button></EmptyState>}
            {!loading && !loadError && visibleReviews.map(review => <article key={review.id} className={f.card}>
              <div className={f.postHeader}><ReviewAvatar review={review} revision={user?.profile_picture} /><div className={f.author}><strong dir="auto">{review.is_anonymous ? t("Anonymous student") : review.author}</strong><small><bdi>{review.company}</bdi>{review.created_at && <> · <time dateTime={review.created_at}>{date(review.created_at.slice(0, 10))}</time></>}</small></div>{review.is_anonymous && <Badge>{t("Anonymous")}</Badge>}{review.is_owner && <ReviewActions review={review} onUpdated={updated => setReviews(items => items.map(item => item.id === updated.id ? updated : item))} onDeleted={() => setReviews(items => items.filter(item => item.id !== review.id))} />}</div>
              <h2 dir="auto">{review.title}</h2><p dir="auto" className={f.excerpt}>{review.content}</p>
              <div className={f.cardFooter}>{!review.is_owner && <ReportButton targetType="review" targetId={review.id} title={review.title} />}<button className={f.textButton} onClick={() => setReading(review)}>{t("Read experience")}</button></div>
            </article>)}
          </>}
        </section>}
        {page === "offers" && <LiveOffers key={user?.id || "guest"} canReport={allowed} user={user} />}
        {page === "profile" && (allowed ? <StudentProfile user={user} onUserChange={onUserChange} /> : <EmptyState title={t("Sign in with a student account to view your profile.")}><a href="#login">{t("Sign in")}</a></EmptyState>)}
        {page === "applications" && (allowed ? <StudentApplications /> : <EmptyState title={t("Sign in with a student account to apply.")}><a href="#login">{t("Sign in")}</a></EmptyState>)}
        <footer className={f.footer}>1337 next. <span>{t("A student community in the making.")}</span><LegalFooterLinks /></footer>
      </main>
    </div>
    {reading && <Dialog title={reading.title} onClose={() => setReading(null)}><p className={f.company} dir="auto">{reading.company}</p><p className={f.fullText} dir="auto">{reading.content}</p><Button secondary onClick={() => setReading(null)}>{t("Close")}</Button></Dialog>}
    {dialog && <Dialog title={t("Write a review")} onClose={() => { if (!submitting.current) setDialog(false); }}>
      <LocalizedForm className={s.form} onSubmit={publish} aria-busy={publishing}>
        {publishError && <p role="alert">{t(publishError)}</p>}
        <label>{t("Title")}<input dir="auto" name="title" required maxLength={120} pattern=".*\S.*" disabled={publishing} /></label>
        <label>{t("Company")}<input dir="auto" name="company" required pattern=".*\S.*" maxLength={80} disabled={publishing} /></label>
        <label>{t("Your review")}<textarea dir="auto" name="content" required maxLength={4000} rows={6} disabled={publishing} /></label>
        <label className={s.check}><input name="anonymous" type="checkbox" disabled={publishing} /> {t("Show as anonymous")}</label>
        <Button type="submit" disabled={publishing}>{t(publishing ? "Publishing review." : "Publish review")}</Button>
      </LocalizedForm>
    </Dialog>}
  </div>;
}
