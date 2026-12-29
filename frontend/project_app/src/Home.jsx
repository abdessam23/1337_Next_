import { useEffect, useRef, useState } from "react";
import ThemeToggle from "./ui/ThemeToggle";
import Notifications from "./ui/Notifications";
import { useLocale, LanguageSwitcher } from "./i18n/Locale";
import { api } from "./lib/api";
import s from "./Home.module.css";
import LegalFooterLinks from "./legal/LegalFooterLinks";
export default function Home({ onAccount, onPreview, user, onLogout, busy }) {
  const { t, number } = useLocale();
  const [contactOpen, setContactOpen] = useState(false);
  const scrollTo = (id) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  const pillars = [
    ["Read community reviews", "Read and share honest reviews with your community.", "reviews"],
    ["Find opportunities", "Explore internships and jobs relevant to your next career step.", "offers"],
    ["Grow together", "Connect with the 1337 community and share what you learn.", "reviews"],
  ];
  return <div className={s.home}>
    <a className={s.skip} href="#home-main" onClick={(event) => { event.preventDefault(); document.getElementById("home-main").focus(); }}>{t("Skip to content")}</a>
    <header className={s.header}><div className={s.headerInner}>
      <a href="#home" className={s.brand} aria-label={t("1337 Next home")} dir="ltr"><span>1337</span> next<span className={s.dot}>.</span></a>
      <nav className={s.nav} aria-label={t("Home navigation")}><button onClick={() => scrollTo("about")}>{t("About")}</button><button onClick={() => setContactOpen(true)}>{t("Contact")}</button></nav>
      <div className={s.headerActions}><ThemeToggle /><Notifications key={user?.id || "guest"} user={user} /><LanguageSwitcher /><button className={s.primary} onClick={() => onAccount("login")}>{t(user ? "Your account" : "Sign in")}</button>{user && <button className={s.secondary} disabled={busy} onClick={onLogout}>{t(busy ? "Signing out…" : "Sign out")}</button>}</div>
    </div></header>
    <main id="home-main" tabIndex={-1}>
      <section className={s.hero} aria-labelledby="home-title">
        <p className={s.eyebrow}><span aria-hidden="true">●</span> {t("YOUR NEXT CHAPTER")}</p>
        <h1 id="home-title">{t("Your community.")}<br /><span>{t("Your next opportunity.")}</span></h1>
        <p className={s.lead}>{t("Discover community reviews and opportunities for your next step.")}</p>
        <div className={s.actions}><button className={s.primary} onClick={() => onPreview("offers")}>{t("Explore opportunities")}</button></div>
      </section>
      <section id="about" className={s.cards} aria-label={t("About")}>
        <div className={s.aboutIntro}>
          <h2>{t("About 1337 Next")}</h2>
          <h3>{t("Connecting Talent, Opportunities, and the Future.")}</h3>
          <p><strong>1337 Next</strong> {t("is a student-driven platform born within the 1337 (42 Network) community, built with one clear mission: to bridge the gap between learning and professional opportunities.")}</p>
          <p>{t("We believe that the transition from education to the professional world should be more accessible, transparent, and meaningful.")}</p>
          <p>{t("For many students, finding the right internship or first job is not just about discovering vacancies. It is about understanding the job market, identifying opportunities that match their skills, learning from the experiences of others, and knowing how to take the next step.")}</p>
          <p>{t("That is why we created 1337 Next.")}</p>
          <h3>{t("More Than Just an Opportunity Platform")}</h3>
          <p>{t("1337 Next brings together the essential tools students need throughout their early-career journey.")}</p>
          <p>{t("Students can explore internship and job opportunities, filter listings by position, location, required skills, and work arrangement, and discover opportunities that align with their professional interests and ambitions.")}</p>
          <p>{t("Beyond job listings, the platform encourages transparency and knowledge sharing through workplace reviews, allowing students to share honest experiences and learn from others who have already taken their first steps into the professional world.")}</p>
          <p>{t("Each student can build a personalized profile highlighting their education, technical skills, experience, and career goals. They can also upload their CV, receive recommendations tailored to their interests, and manage their applications while keeping track of their progress throughout the recruitment process.")}</p>
          <h3>{t("A Bridge Between Students and Recruiters")}</h3>
          <p>{t("We aim to create a space where students and companies can connect through a more organized and accessible recruitment experience.")}</p>
          <p>{t("Recruiters can submit their company information for review and, once their accounts are approved by platform administrators, publish opportunities and reach students looking for internships and early-career positions.")}</p>
          <p>{t("To maintain the reliability of the platform, recruiter accounts and company submissions go through an approval process before opportunities can be published.")}</p>
          <h3>{t("Built by Students, for the Community")}</h3>
          <p>{t("1337 Next is not simply another job board. It is an initiative developed by students who understand the challenges of navigating the professional world while still learning, building projects, and developing their skills.")}</p>
          <p>{t("Inspired by the collaborative and project-based learning environment of 1337 and the 42 Network, the platform reflects the values of initiative, collaboration, continuous improvement, and knowledge sharing.")}</p>
          <p>{t("We believe that every student deserves access to opportunities, that every experience can help someone else make a better decision, and that the right connection can make a real difference in someone's career.")}</p>
          <h3>{t("Looking Ahead")}</h3>
          <p>{t("1337 Next is an evolving project and part of our ongoing learning journey at 42. We continuously work to improve the platform, introduce useful features, and make the experience better for students and recruiters alike.")}</p>
          <p>{t("Our ambition goes beyond helping students find their first internship or job. We want to contribute to a stronger, more connected community where opportunities are easier to discover, experiences are shared openly, and talent has a better chance to reach its potential.")}</p>
          <p className={s.aboutTagline}><strong>{t("1337 Next — Your next opportunity starts here.")}</strong></p>
        </div>
        {pillars.map(([title, body, page], i) => <article className={s.card} key={title}><span className={s.number} aria-hidden="true">{number(0)}{number(i + 1)}</span><h2><button onClick={() => onPreview(page)}>{t(title)}</button></h2><p>{t(body)}</p></article>)}
      </section>
    </main>
    <footer className={s.footer}><span><bdi>1337 next.</bdi> · {t("A student community project.")}</span><LegalFooterLinks /></footer>
    {contactOpen && <ContactDialog onClose={() => setContactOpen(false)} />}
  </div>;
}


function ContactDialog({ onClose }) {
  const { t } = useLocale();
  const dialogRef = useRef(null);
  const [contact, setContact] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    api.contactInfo().then(info => {
      if (active) setContact(info);
    }).catch(() => {
      if (active) setFailed(true);
    });
    return () => {
      active = false;
      if (dialog?.open) dialog.close();
    };
  }, []);


  return <dialog ref={dialogRef} className={s.contactDialog} aria-labelledby="contact-title" onCancel={event => { event.preventDefault(); onClose(); }}>
    <button className={s.contactClose} type="button" aria-label={t("Close")} onClick={onClose}>×</button>
    <h2 id="contact-title">{t("Contact us")}</h2>
    {failed ? <p role="alert">{t("Could not load contact details.")}</p> : !contact ? <p role="status">{t("Loading contact details.")}</p> : <div className={s.contactLinks}>
      {contact.whatsapp_number && <a className={s.contactLink} href={`https://wa.me/${contact.whatsapp_number.replace(/\D/g, "")}`} target="_blank" rel="noreferrer">
        <span className={`${s.contactIcon} ${s.whatsappIcon}`} aria-hidden="true" />
        <span><strong>{t("WhatsApp")}</strong><small dir="ltr">{contact.whatsapp_number}</small></span>
      </a>}
      {contact.email && <a className={s.contactLink} href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(contact.email)}`} target="_blank" rel="noreferrer">
        <span className={`${s.contactIcon} ${s.gmailIcon}`} aria-hidden="true" />
        <span><strong>{t("Gmail")}</strong><small dir="ltr">{contact.email}</small></span>
      </a>}
    </div>}
  </dialog>;
}


