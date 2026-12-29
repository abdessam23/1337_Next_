// Curated app guidance: never infer live offers, application status, or account data.
export const topics = {
  offers: { text: "Open Opportunities to browse offers. Search by title, company, skills, or location. Save an offer for later or choose Apply now. If nothing matches, reset the filters.", links: ["offers"] },
  reviews: { text: "In Reviews, students can read community experiences or choose Write a review. Add a title, company name and your review. Choose Show as anonymous if you prefer, then Publish review.", links: ["reviews"] },
  applications: { text: "Open Opportunities, choose Apply now, review your CV, and submit an optional introduction. Track the result in Applications. You can apply once per offer.", links: ["offers", "applications"] },
  profile: { text: "Open Profile & CV to edit your introduction, change your photo, or upload a PDF CV. You can download or remove your CV and refresh the profile to see extracted skills.", links: ["profile"] },
  privacy: { text: "App guide shortcuts use built-in answers. For signed-in students, typed questions are sent to Gemini with relevant community reviews. The visible chat is cleared when you sign out or reload. Do not share sensitive personal information.", links: [] },
  help: { text: "I can help you find offers, write a review, update your profile, or understand what is available in the app. Choose a topic below or ask a question.", links: ["offers", "reviews", "profile"] },
  unknown: { text: "I do not have an answer for that. I am an app navigation guide, so I cannot check live listings, recommend a specific company, or answer general questions. Try one of these topics.", links: ["offers", "reviews", "profile"] },
};

export const pageTopics = { offers: "offers", reviews: "reviews", applications: "applications", login: "profile", profile: "profile", home: "help" };
export const linkLabels = { offers: "Offers", reviews: "Reviews", applications: "Applications", login: "Your profile", profile: "Profile & CV" };

const normalize = (text) => text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[أإآ]/g, "ا");
const rules = [
  ["privacy", /\b(privacy|private|data|confidential|store|stored|history|donnees|confidentialite)\b|خصوص|بيانات|محادث/],
  ["applications", /\b(apply|application[s]?|applied|track|status|postuler|candidature[s]?|suivi)\b|تقديم|طلبات|ترشح/],
  ["profile", /\b(cv|resume|profile|account|upload|profil|compte|televerser)\b|سيرة|ملف|حساب/],
  ["reviews", /\b(review[s]?|anonymous|anonymously|community|avis|anonyme|communaute)\b|مراجع|تقييم|تجارب|مجهول/],
  ["offers", /\b(offer[s]?|internship[s]?|job[s]?|opportunit\w*|search|offre[s]?|stage[s]?|emploi|chercher|recherche)\b|عروض|فرص|تدريب|وظيف|بحث/],
  ["help", /^(hi|hello|hey|help|thanks|thank you|bonjour|salut|merci|aide|مرحبا|شكرا|مساعدة)[!?.\s]*$/],
];

export function answerQuestion(question, page, previousTopic) {
  const text = normalize(question.trim().slice(0, 500));
  if (!text) return null;
  if (/^(where am i|what can i do here|help me here|ou suis.je|ماذا افعل هنا)[?؟.\s]*$/.test(text)) return pageTopics[page] || "help";
  if (/^(how|how do i do that|tell me more|more|comment|plus|كيف)[?؟.\s]*$/.test(text)) return Object.hasOwn(topics, previousTopic) ? previousTopic : pageTopics[page] || "help";
  return rules.find(([, pattern]) => pattern.test(text))?.[0] || "unknown";
}
