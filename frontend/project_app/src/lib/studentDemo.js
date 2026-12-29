// Explicit, isolated demo. Never substitute sample data for a failed live request.
export const isStudentDemo = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("demo") === "student";
const KEY = "1337-next.student-demo.v1";
export const demoUser = { id: "demo-student", username: "sara.dev", first_name: "Sara", last_name: "Amrani", email: "sara@example.test", role: "STUDENT", profile_picture: null };
const copy = value => structuredClone(value);
const day = offset => { const date = new Date(); date.setUTCDate(date.getUTCDate() + offset); return date.toISOString().slice(0, 10); };
const timestamp = offset => `${day(offset)}T10:00:00Z`;
export function samplePDF() {
  const content = "BT /F1 18 Tf 50 760 Td (Sara Amrani - Sample CV) Tj 0 -34 Td /F1 12 Tf (Fictional student profile for the 1337 next demo.) Tj 0 -28 Td (Skills: Python, Django, React, PostgreSQL, Docker) Tj 0 -28 Td (Projects: ft_transcendence, minishell, webserv) Tj ET";
  const objects = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>", "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>", `<< /Length ${content.length} >>\nstream\n${content}\nendstream`];
  let pdf = "%PDF-1.4\n"; const offsets = [0];
  objects.forEach((object, i) => { offsets.push(pdf.length); pdf += `${i + 1} 0 obj\n${object}\nendobj\n`; });
  const xref = pdf.length;
  pdf += `xref\n0 6\n0000000000 65535 f \n${offsets.slice(1).map(offset => `${String(offset).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Blob([pdf], { type: "application/pdf" });
}
function seed() {
  const offers = [
    [1, "Atlas Studio", "Frontend engineering intern", "Casablanca · Hybrid", "Build accessible React interfaces alongside a small product team. You will own a feature from prototype to release, pair with a mentor, and write tests for the work you ship.", ["React", "TypeScript", "Accessibility"]],
    [2, "Northstar Labs", "Backend engineering intern", "Rabat · On-site", "Design Django APIs for a learning platform. Work with PostgreSQL, background tasks, and integration tests. Bring your curiosity and a project you can walk us through.", ["Python", "Django", "PostgreSQL"]],
    [3, "Olive Digital", "Junior full-stack developer", "Remote · Morocco", "Create useful tools for small businesses with a distributed team. Help turn customer feedback into thoughtful improvements across the interface and API.", ["React", "Node.js", "SQL"]],
    [4, "Cedar Systems", "DevOps internship", "Benguerir · Hybrid", "Improve local development environments and deployment pipelines. Learn container monitoring, incident investigation, and reliable releases with an experienced mentor.", ["Linux", "Docker", "CI/CD"]],
    [5, "Blue Dune AI", "Applied AI internship", "Casablanca · Hybrid", "Prototype search and recommendation features. Evaluate model results, build reproducible experiments, and connect Python services to a real product.", ["Python", "Embeddings", "Testing"]],
    [6, "Tanger Cloud", "Software engineering intern", "Tangier · On-site", "Build reliable services in a collaborative engineering team. Practice code review, automated testing, and clean API design on customer-facing features.", ["Java", "Spring", "Git"]],
  ].map(([id, company, title, location, description, skills]) => ({ id, company, title, location, description, skills, deadline: day(21 + id), created_at: timestamp(-id), status: "PUBLISHED" }));
  const application = (id, offerId, decision, ago) => { const offer = offers.find(item => item.id === offerId); return { id, offer: offerId, offer_title: offer.title, company_name: offer.company, location: offer.location, decision, introduction: "I would love to bring my 1337 projects and collaborative mindset to your team.", applied_at: timestamp(ago), updated_at: timestamp(-1) }; };
  return {
    version: 1, user: copy(demoUser), offers, dismissedOfferIds: [],
    profile: { id: 1, user: demoUser.id, profile_details: "1337 student who enjoys building thoughtful web products. I have worked on minishell, webserv, and ft_transcendence, and I am looking for a team where I can learn through code reviews and ship useful features.", cv_file: "Sara_Amrani_CV.pdf", cv_embedding: [1, 0], skills: ["Python", "Django", "React", "PostgreSQL", "Docker", "Git"] },
    applications: [application(201, 2, "IN_PROGRESS", -3), application(202, 4, "ACCEPTED", -9), application(203, 6, "REJECTED", -15)],
    reviews: [
      { id: 101, title: "My first production release: what actually helped", company: "Atlas Studio", author: "Youssef · student", is_owner: false, is_anonymous: false, content: "My mentor asked me to start with a small accessibility fix. It was the perfect way to understand the codebase without getting overwhelmed. By week three I shipped a reusable search component.\n\nThe most useful habit was writing down questions before our daily check-in. Bring a project you can explain, ask about the review process, and do not be afraid to request feedback early.", created_at: timestamp(-2) },
      { id: 102, title: "From minishell to my first backend internship", company: "Northstar Labs", author: "sara.dev · student", is_owner: true, is_anonymous: false, content: "The debugging habits I learned at 1337 transferred better than I expected. I spent the first week reading API tests, then built a small endpoint with my mentor.\n\nIf you are preparing for interviews, practice explaining trade-offs in your own projects. Knowing why you made a decision mattered more than memorizing framework trivia.", created_at: timestamp(-5) },
      { id: 103, title: "Questions I wish I had asked before joining", company: "Cedar Systems", author: "Anonymous student", is_owner: false, is_anonymous: true, content: "Ask who will review your work, how often you will meet your mentor, and what success looks like after one month. These questions made my expectations much clearer.\n\nOur team kept a weekly learning log. Looking back at it was a good reminder of how much progress can happen through small tasks.", created_at: timestamp(-8) },
    ],
    notifications: [{ id: 301, offer_title: "DevOps internship", message: "Your application to Cedar Systems was accepted. The team would like to arrange an introductory call.", contact_email: "careers@cedar.example.test", created_at: timestamp(-1), is_read: false }],
  };
}
export function createStudentDemo(storage) {
  let state;
  try { const saved = JSON.parse(storage?.getItem(KEY)); if (saved?.version === 1 && saved.profile && saved.user && [saved.offers, saved.applications, saved.reviews, saved.notifications].every(Array.isArray)) state = saved; } catch { /* Fresh demo when storage is unavailable. */ }
  state ||= seed();
  state.profile.manual_skills ||= [];
  state.dismissedOfferIds ||= [];
  let uploadedCV = null;
  const persist = () => { try { storage?.setItem(KEY, JSON.stringify(state)); } catch { /* Keep this demo in memory. */ } };
  const fail = (code, status = 400) => { throw Object.assign(new Error(code), { code, status }); };
  return {
    me: () => copy(state.user), profile: () => copy(state.profile), offers: () => copy(state.offers),
    recommendations: () => ({
      status: !state.profile.cv_file ? "cv_required" : !state.profile.cv_embedding?.length ? "processing" : "ready",
      matches: state.profile.cv_file && state.profile.cv_embedding?.length ? [2, 1, 5]
        .filter(id => !state.dismissedOfferIds.includes(id))
        .map((id, index) => ({ offer_id: id, offer_title: state.offers.find(offer => offer.id === id)?.title, score: 90 - index * 10 })) : [],
    }),
    setOfferDismissed: (id, dismissed) => {
      state.dismissedOfferIds ||= [];
      state.dismissedOfferIds = dismissed
        ? [...new Set([...state.dismissedOfferIds, id])]
        : state.dismissedOfferIds.filter(offerId => offerId !== id);
      persist();
    },
    studentApplications: () => copy(state.applications),
    applyToOffer: ({ offer: id, introduction = "" }) => {
      if (state.applications.some(item => item.offer === id)) fail("already_applied", 409);
      const offer = state.offers.find(item => item.id === id);
      if (!offer) fail("offer_unavailable");
      if (!state.profile.cv_file) fail("cv_required");
      const item = { id: Date.now(), offer: id, offer_title: offer.title, company_name: offer.company, location: offer.location, introduction, decision: "IN_PROGRESS", applied_at: new Date().toISOString(), updated_at: new Date().toISOString() };
      state.applications.unshift(item); persist(); return copy(item);
    },
    updateProfile: (_role, body) => { state.profile.profile_details = body.profile_details; persist(); return copy(state.profile); },
    updateAccount: ({ username, email }) => {
      for (const [key, value] of Object.entries({ username, email })) {
        if (typeof value === "string") state.user[key] = value.trim();
      }
      persist(); return { user: copy(state.user) };
    },
    addSkill: value => {
      const name = value.trim().replace(/\s+/g, " ");
      if (!name || name.length > 100) fail("invalid_skill");
      const skill = state.profile.skills.find(item => item.toLowerCase() === name.toLowerCase()) || name;
      if (!state.profile.manual_skills.some(item => item.toLowerCase() === skill.toLowerCase())) state.profile.manual_skills.push(skill);
      if (!state.profile.skills.includes(skill)) state.profile.skills.push(skill);
      persist(); return copy(state.profile);
    },
    uploadCV: async body => { uploadedCV = body.get("cv_file"); state.cvData = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = reject; reader.readAsDataURL(uploadedCV); }); state.profile.cv_file = uploadedCV.name; state.profile.cv_embedding = null; state.profile.skills = [...state.profile.manual_skills]; persist(); return { processing_queued: false }; },
    downloadCV: async () => { if (!state.profile.cv_file) fail("cv_required", 404); return uploadedCV || (state.cvData ? (await fetch(state.cvData)).blob() : samplePDF()); },
    deleteCV: () => { state.profile.cv_file = null; state.profile.cv_embedding = null; state.profile.skills = [...state.profile.manual_skills]; state.cvData = null; uploadedCV = null; persist(); },
    uploadAvatar: async body => { const file = body.get("profile_picture"); state.user.profile_picture = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = reject; reader.readAsDataURL(file); }); persist(); return copy(state.user); },
    avatarFile: async () => { if (!state.user.profile_picture) fail("no_avatar", 404); return (await fetch(state.user.profile_picture)).blob(); },
    reviews: () => copy(state.reviews),
    createReview: body => { const item = { ...body, id: Date.now(), author: body.is_anonymous ? "Anonymous student" : "sara.dev · student", is_owner: true, created_at: new Date().toISOString() }; state.reviews.unshift(item); persist(); return copy(item); },
    updateReview: (id, body) => { const item = state.reviews.find(item => item.id === id && item.is_owner); if (!item) fail("not_found", 404); Object.assign(item, body); persist(); return copy(item); },
    deleteReview: id => { state.reviews = state.reviews.filter(item => item.id !== id || !item.is_owner); persist(); },
    report: () => ({ id: Date.now(), status: "PENDING" }),
    notifications: () => copy(state.notifications),
    readNotification: id => { const item = state.notifications.find(item => item.id === id); if (!item) fail("not_found", 404); item.is_read = true; persist(); return copy(item); },
    chat: (_question, locale) => ({ en: "Demo answer: students at Atlas Studio describe pairing with a mentor and starting with small features. Open Experiences to read the fictional reviews, or Opportunities to try an application.", fr: "Réponse de démonstration : les étudiants d’Atlas Studio décrivent un accompagnement par un mentor. Consultez les expériences fictives ou essayez une candidature.", ar: "إجابة تجريبية: يصف طلاب Atlas Studio العمل مع مرشد والبدء بمهام صغيرة. اقرأ التجارب الخيالية أو جرّب تقديم طلب." }[locale] || "Demo answer: explore the sample experiences and opportunities."),
    reset: () => { state = seed(); state.profile.manual_skills = []; uploadedCV = null; persist(); },
  };
}
let storage;
try { if (isStudentDemo) storage = window.sessionStorage; } catch { /* Memory-only demo. */ }
export const studentDemo = isStudentDemo ? createStudentDemo(storage) : null;
