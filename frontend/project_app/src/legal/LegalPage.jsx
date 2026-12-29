import LegalFooterLinks from "./LegalFooterLinks";
import s from "./LegalPage.module.css";
import { useLocale } from "../i18n/Locale";

const documents = {
  "privacy-policy": {
    title: "Privacy Policy",
    introduction:
      "This Privacy Policy explains how 1337 Next handles personal information when students, recruiters, and administrators use the platform.",
    sections: [
      {
        title: "1. Who operates the platform",
        paragraphs: [
          "The platform is operated by 1337 Student Project Team in Morocco. For privacy questions or requests, contact dealkalr@gmail.com.",
          "This policy is informed by Moroccan Law No. 09-08 and the role of the Commission Nationale de contrôle de la protection des Données à caractère Personnel (CNDP).",
        ],
      },
      {
        title: "2. Information we handle",
        lists: [
          {
            label: "Account information",
            items: [
              "Username or name, email address, account role, email-verification status, optional 42 identity and profile-picture details, and a hashed password.",
            ],
          },
          {
            label: "Student information",
            items: [
              "Profile and project details, uploaded CV files, extracted technical skills, saved opportunities, applications, and internship experience reviews.",
              "Reviews may be displayed anonymously when that option is selected, but details in the review itself may still identify its author.",
            ],
          },
          {
            label: "Recruiter information",
            items: [
              "Company and recruiter profile details, job or internship offers, and information submitted by students applying to those offers.",
            ],
          },
          {
            label: "Browser storage",
            items: [
              "The current web app stores access and refresh tokens in browser localStorage to maintain a signed-in session. Access tokens are sent to the server in an Authorization header. These are not HttpOnly cookies and can be accessed by scripts running in the page.",
              "The app also stores preferences such as language, theme, and saved or hidden opportunities in browser storage.",
            ],
          },
        ],
      },
      {
        title: "3. How information is used",
        paragraphs: [
          "We use information to create and secure accounts, provide student and recruiter features, manage applications, display and moderate offers and reviews, provide support, and maintain the platform.",
          "Profile skills and offer details are used to suggest opportunities that may be relevant to a student. Recommendations are informational only and do not make or determine hiring decisions.",
        ],
      },
      {
        title: "4. AI features and Google Gemini",
        paragraphs: [
          "CV files and offer descriptions are processed by the platform to extract technical skills. The extracted skill text, rather than the original CV PDF or full offer, is sent to the Google Gemini API to create numerical embeddings used for matching recommendations.",
          "Review text is indexed for the platform's internal Q&A advisor. When the advisor is used, a student's question and relevant visible review text may be sent to Google Gemini to generate a response. Review text may also be sent to Gemini when its embedding is created.",
          "AI-generated recommendations and answers can be incomplete or inaccurate. They are not employment decisions and should be checked independently.",
          "Google is an external service provider. Information sent to Google Gemini may be processed outside Morocco under Google's applicable terms.",
        ],
      },
      {
        title: "5. When information is shared",
        paragraphs: [
          "Information is available to authorized administrators to operate, secure, and moderate the service. When a student applies to an offer, information included in the application, including a submitted CV where applicable, may be available to the recruiter responsible for that offer.",
          "Information may be shared with Google Gemini for the purposes described above, with 42 when you choose 42 sign-in, and with the email delivery provider to send account and security messages. We do not use third-party advertising trackers or sell personal information for advertising.",
          "We do not use third-party advertising trackers or sell personal information for advertising.",
        ],
      },
      {
        title: "6. Cookies, storage, and tracking",
        paragraphs: [
          "The current frontend stores authentication tokens in localStorage; it does not use HttpOnly authentication cookies. Browser scripts can access localStorage, so this is different from the HttpOnly-cookie design described in some security guidance. The platform also uses browser storage for user preferences.",
          "The current web app does not include third-party advertising trackers. We will update this policy if our tracking practices change.",
        ],
      },
      {
        title: "7. Retention and deletion",
        paragraphs: [
          "We retain personal information only for as long as necessary for the purposes described in this policy or as required by law. Retention depends on the type of information and the reason it is held.",
          "Students can remove an uploaded CV through the available profile controls. To request account deletion or removal, contact dealkalr@gmail.com. We retain records after a deletion request only when required by law or needed for legitimate security and dispute-resolution purposes, and limit that retention to what is necessary.",
        ],
      },
      {
        title: "8. Your rights and contact",
        paragraphs: [
          "Subject to applicable requirements and verification of your identity, you may ask to be informed about, access, or correct your personal information, request its deletion, or object to processing. These rights are described with reference to Moroccan Law No. 09-08.",
          "Send requests to dealkalr@gmail.com with enough information for us to locate your account. You may also contact the CNDP where appropriate. We will handle requests in accordance with applicable law.",
        ],
      },
      {
        title: "9. Changes to this notice",
        paragraphs: [
          "We may update this notice when the platform or its data practices change. The effective date above identifies the current version; we will explain material changes when we publish an update.",
        ],
      },
    ],
  },
  "terms-of-use": {
    title: "Terms of Use",
    introduction:
      "These Terms of Use govern your use of 1337 Next, a student-community platform for career opportunities and internship experiences.",
    sections: [
      {
        title: "1. Operator and contact",
        paragraphs: [
          "The platform is operated by 1337 Student Project Team in Morocco. Contact: dealkalr@gmail.com. These terms are governed by the laws of Morocco, subject to mandatory protections and rules on jurisdiction that apply to you.",
        ],
      },
      {
        title: "2. The platform",
        paragraphs: [
          "1337 Next provides features for students to maintain profiles, explore job and internship offers, submit applications, and share internship experiences. Recruiters and HR users can manage company details, offers, and applicants. Administrators operate and moderate the service.",
          "The platform helps users discover and manage opportunities. It does not guarantee that an offer is available, that an application will be reviewed, or that a user will receive an interview, internship, or job.",
        ],
      },
      {
        title: "3. Accounts and responsibilities",
        paragraphs: [
          "Provide accurate account and profile information, keep your sign-in credentials private, and promptly report suspected unauthorized access. Do not impersonate another person or use an account or role you are not authorized to use.",
          "Recruiter accounts and company submissions may be subject to review. Recruiters are responsible for keeping offers accurate and lawful and for using applicant information only for appropriate recruitment purposes.",
        ],
      },
      {
        title: "4. Acceptable use",
        paragraphs: [
          "Do not use the platform to violate the law, threaten or harass others, discriminate unlawfully, publish misleading offers, interfere with the service, access another user's information without authorization, or upload malicious code.",
          "Do not include passwords, financial details, government identifiers, or other sensitive information in public reviews or chatbot questions unless the platform specifically requires it.",
        ],
      },
      {
        title: "5. Reviews and other content",
        paragraphs: [
          "You are responsible for content you submit and must have the right to share it. Do not post confidential information, personal data about others without permission, defamatory material, or content that violates another person's rights.",
          "You retain your rights in your content. To operate the platform, you grant the platform owner a limited, non-exclusive permission to host, display, moderate, and process your content for platform features, including skill extraction, recommendations, and the internal Q&A advisor. This permission ends when the content is removed, except for copies retained as required by law or in backups.",
          "Reviews may be moderated or removed. Choosing anonymous display hides your account name in the review interface, but does not guarantee that the review cannot identify you from its details.",
        ],
      },
      {
        title: "6. AI recommendations and advisor",
        paragraphs: [
          "Automated matching uses extracted skills to suggest potentially relevant opportunities. It is advisory only and does not make binding hiring decisions. Recruiters make their own decisions, and students should review offers and recommendations themselves.",
          "The Q&A advisor generates answers from available internship reviews and may be inaccurate or incomplete. Do not rely on it as professional, legal, or employment advice, and avoid submitting sensitive personal information in questions.",
        ],
      },
      {
        title: "7. Moderation and account restrictions",
        paragraphs: [
          "Administrators may review reports and content, restrict access, or remove content when reasonably necessary to protect users, enforce these terms, or comply with law. Questions about a moderation action may be sent to dealkalr@gmail.com.",
        ],
      },
      {
        title: "8. Availability and platform changes",
        paragraphs: [
          "The service may change, be temporarily unavailable, or be discontinued. We cannot promise uninterrupted access or that all content will always remain available.",
        ],
      },
      {
        title: "9. Liability",
        paragraphs: [
          "To the extent permitted by applicable law, the platform is provided without a guarantee that it will meet every user's expectations or produce a particular employment result. Nothing in these terms excludes rights or liabilities that cannot lawfully be excluded or limited.",
        ],
      },
      {
        title: "10. Governing law and contact",
        paragraphs: [
          "These terms are governed by the laws of Morocco, subject to mandatory protections and rules on jurisdiction that apply to you. Questions about the terms can be sent to dealkalr@gmail.com.",
        ],
      },
    ],
  },
};

export default function LegalPage({ type }) {
  const { locale, t, date } = useLocale();
  const document = documents[type] || documents["privacy-policy"];

  return (
    <div className={s.page} lang={locale} dir={locale === "ar" ? "rtl" : "ltr"}>
      <header className={s.header}>
        <a className={s.brand} href="#home">
          <span>1337</span> next.
        </a>
        <LegalFooterLinks />
      </header>
      <main className={s.main} aria-labelledby="legal-title">
        <p className={s.eyebrow}>{t("1337 NEXT · LEGAL INFORMATION")}</p>
        <p className={s.effectiveDate}>{t("Effective date: {date}", { date: date("2026-12-12") })}</p>
        <h1 id="legal-title">{t(document.title)}</h1>
        <p className={s.introduction}>{t(document.introduction)}</p>
        <div className={s.sections}>
          {document.sections.map((section) => (
            <section key={section.title}>
              <h2>{t(section.title)}</h2>
              {section.paragraphs?.map((paragraph) => (
                <p key={paragraph}>{t(paragraph)}</p>
              ))}
              {section.lists?.map((list) => (
                <div key={list.label}>
                  <h3>{t(list.label)}</h3>
                  <ul>
                    {list.items.map((item) => (
                      <li key={item}>{t(item)}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </section>
          ))}
        </div>
      </main>
      <footer className={s.footer}>
        <span>1337 next. · {t("A student community project.")}</span>
        <LegalFooterLinks />
      </footer>
    </div>
  );
}
