import { isStudentDemo, studentDemo } from "./studentDemo.js";

export class ApiError extends Error {
  constructor(fields, status = 0, code = null) {
    super(fields.form || "Please check your details.");
    this.fields = fields;
    this.status = status;
    this.code = code;
  }
}
const STORAGE_KEY = "zineb_tokens";
function loadTokens() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const { access: a, refresh: r } = JSON.parse(raw);
      if (typeof a === "string" && typeof r === "string") return { access: a, refresh: r };
    }
  } catch {
    /* ignore */
  }
  return { access: null, refresh: null };
}
function saveTokens(access, refresh) {
  try {
    if (access && refresh) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ access, refresh }));
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  } catch { /* Storage may be blocked; keep this session in memory. */ }
}
let { access, refresh } = loadTokens();
let refreshing = null;
async function request(path, { method = "GET", body, token, base = "/api/auth", query, timeout = 15000, responseType = "json" } = {}) {
  let response;
  try {
    const options = {
      method,
      headers: {
        ...(body && !(body instanceof FormData) ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      signal: AbortSignal.timeout(timeout),
    };
    if (body && method !== "GET" && method !== "HEAD")
      options.body = body instanceof FormData ? body : JSON.stringify(body);
    const search = new URLSearchParams(query || {}).toString();
    response = await fetch(`${base}/${path}/${search ? `?${search}` : ""}`, options);
  } catch {
    throw new ApiError({
      form: "We couldn’t reach the server. Please try again in a moment.",
    });
  }
  if (response.ok && responseType === "blob") return response.blob();
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status >= 500 || !data)
      throw new ApiError({
        form: "The server is temporarily unavailable. Please try again.",
      }, response.status);
    const fields = {};
    for (const [key, value] of Object.entries(data)) {
      if (key === "code") continue;
      fields[["username", "first_name", "last_name", "email", "password", "current_password", "new_password", "company_name", "name", "title", "location", "description", "deadline", "status", "decision", "internal_reason"].includes(key) ? key : "form"] =
        Array.isArray(value) ? value.join(" ") : String(value);
    }
    throw new ApiError(
      Object.keys(fields).length
        ? fields
        : { form: "The request could not be completed." },
      response.status,
      data?.code ?? null,
    );
  }
  return data;
}
async function authenticated(path, options = {}) {
  if (!access) throw new ApiError({ form: "Please sign in again." }, 401);
  const attemptedToken = access;
  try {
    return await request(path, { ...options, token: attemptedToken });
  } catch (error) {
    if (error.status !== 401 || !refresh) throw error;
    if (access === attemptedToken) {
      refreshing ||= request("refresh", { method: "POST", body: { refresh } })
        .then((tokens) => {
          access = tokens.access;
          refresh = tokens.refresh || refresh;
          saveTokens(access, refresh);
        }).catch((error) => {
          if (error.status === 401 || error.status === 403) {
            access = refresh = null;
            saveTokens(null, null);
          }
          throw error;
        }).finally(() => { refreshing = null; });
      await refreshing;
    }
    return request(path, { ...options, token: access });
  }
}
function profilePath(role) {
  if (role === "STUDENT") return "student/profile";
  if (role === "CEO") return "ceo/profile";
  throw new ApiError({ form: "No editable profile is available for this role." });
}
function recordId(id) {
  if (!/^[1-9]\d*$/.test(String(id))) throw new ApiError({ form: "Invalid record." }, 400);
  return String(id);
}
const liveApi = {
  addSkill: name => authenticated("student/skills", { base: "/api/profiles", method: "POST", body: { name } }),
  async updateAccount({ username, email, current_password, new_password }) {
    const response = await authenticated("me", { method: "PATCH", body: { username, email, current_password, new_password } });
    const result = response?.user ? response : response?.id ? { user: response } : response;
    if (!result?.user?.id) throw new ApiError({ form: "Could not confirm your account changes." });
    if (result.tokens) {
      if (typeof result.tokens.access !== "string" || !result.tokens.access || typeof result.tokens.refresh !== "string" || !result.tokens.refresh) throw new ApiError({ form: "Could not confirm your account changes." });
      access = result.tokens.access; refresh = result.tokens.refresh;
      saveTokens(access, refresh);
    }
    return result;
  },
  recommendations: () => authenticated("recommendations", { base: "/api/ai" }),
  setOfferDismissed: (id, dismissed) => authenticated(`recommendations/${recordId(id)}/dismiss`, {
    base: "/api/ai", method: dismissed ? "POST" : "DELETE",
  }),
  studentApplications: () => authenticated("student/applications", { base: "/api/profiles" }),
  applyToOffer: ({ offer, introduction }) => authenticated("student/applications", { base: "/api/profiles", method: "POST", body: { offer, introduction } }),
  saveOffer: (id) => authenticated(`student/offers/${recordId(id)}/save`, { base: "/api/profiles", method: "POST" }),
  downloadCV: () => authenticated("student/cv", { base: "/api/profiles", responseType: "blob" }),
  deleteCV: () => authenticated("student/cv", { base: "/api/profiles", method: "DELETE" }),
  avatarFile: () => authenticated("avatar", { responseType: "blob" }),
  requestRecruiterAccount: ({ username, email, password, company_name }) => request("register", { method: "POST", body: { username, email, password, company_name, role: "CEO" } }),
  recruiterRequests: ({ page = 1, page_size } = {}) => authenticated("recruiters/inactive", { base: "/api/admin", query: { page, ...(page_size ? { page_size } : {}) } }),
  approveRecruiter: (id) => authenticated(`recruiters/${recordId(id)}/approve`, { base: "/api/admin", method: "POST" }),
  cancelRecruiterRequest: (id) => authenticated(`recruiters/${recordId(id)}/cancel`, { base: "/api/admin", method: "DELETE" }),
  notifications: () => authenticated("student/notifications", { base: "/api/profiles" }),
  readNotification: (id) => authenticated(`student/notifications/${recordId(id)}/read`, { base: "/api/profiles", method: "POST" }),
  report: ({ target_type, target_id, reason, description = "" }) => {
    const reported_item = { review: "STUDENT_REVIEW", offer: "INTERNSHIP_OFFER" }[target_type];
    if (!reported_item) throw new ApiError({ form: "Invalid record." }, 400);
    return authenticated("reports", { base: "/api", method: "POST", body: {
      reported_item, [target_type]: Number(recordId(target_id)), message: `${reason}: ${description}`.trim(),
    } });
  },
  adminReports: ({ status = "pending" } = {}) => {
    if (!["all", "pending", "resolved"].includes(status)) throw new ApiError({ form: "Invalid record." }, 400);
    return authenticated(`reports/${status}`, { base: "/api" });
  },
  actOnReport: (id, action) => {
    if (!["resolve", "dismiss", "hide", "delete-post", "delete-report"].includes(action)) throw new ApiError({ form: "Invalid record." }, 400);
    const endpoint = action === "delete-report" ? "delete" : action;
    return authenticated(`reports/${recordId(id)}/${endpoint}`, { base: "/api", method: ["delete-post", "delete-report"].includes(action) ? "DELETE" : "PATCH" });
  },
  recruiterDashboard: () => authenticated("ceo/dashboard", { base: "/api/profiles" }),
  recruiterOffers: () => authenticated("ceo/offers", { base: "/api/profiles" }),
  recruiterOffer: (id) => authenticated(`ceo/offers/${recordId(id)}`, { base: "/api/profiles" }),
  createOffer: ({ title, location, description, deadline, status }) => authenticated("ceo/offers", {
    base: "/api/profiles", method: "POST", body: { title, location, description, deadline, status },
  }),
  updateOffer: (id, { title, location, description, deadline, status }) => authenticated(`ceo/offers/${recordId(id)}`, {
    base: "/api/profiles", method: "PATCH", body: { title, location, description, deadline, status },
  }),
  recruiterApplications: (query) => authenticated("ceo/applications", { base: "/api/profiles", query }),
  recruiterApplication: (id) => authenticated(`ceo/applications/${recordId(id)}`, { base: "/api/profiles" }),
  recruiterApplicationCV: (id) => authenticated(`ceo/applications/${recordId(id)}/cv`, { base: "/api/profiles", responseType: "blob" }),
  decideApplication: (id, { decision, internal_reason }) => authenticated(`ceo/applications/${recordId(id)}`, {
    base: "/api/profiles", method: "PATCH", body: { decision, internal_reason },
  }),
  adminAudit: (id, page = 1) => authenticated("audit-log", { base: "/api/admin", query: { target_user: recordId(id), page } }),
  adminUsers: (query) => authenticated("users", { base: "/api/admin", query }),
  adminUser: (id) => authenticated(`users/${id}`, { base: "/api/admin" }),
  adminOverview: () => authenticated("overview", { base: "/api/admin" }),
  requestPasswordReset: (email) => request("password-reset", { method: "POST", body: { email } }),
  resendVerification: (identifier) => request("resend-verification", { method: "POST", body: { identifier } }),
  contactInfo: () => request("contact-info"),
  completeAccountLink: (action, body) => request({
    "reset-password": "password-reset/confirm", "verify-email": "verify-email", "reject-email": "reject-email",
  }[action], { method: "POST", body }),
  patchUser: (id, body) => authenticated(`users/${id}/update`, { base: "/api/admin", method: "PATCH", body }),
  deleteUser: (id) => authenticated(`users/${id}/delete`, { base: "/api/admin", method: "DELETE" }),
  createRecruiter: (body) => authenticated("recruiters", { base: "/api/admin", method: "POST", body }),
  async loginWithTokens(tokens) {
    access = refresh = null;
    saveTokens(null, null);
    if (typeof tokens?.access !== "string" || !tokens.access || typeof tokens?.refresh !== "string" || !tokens.refresh) {
      throw new ApiError({ form: "42 sign-in failed. Please try again." });
    }
    const user = await request("me", { token: tokens.access });
    access = tokens.access;
    refresh = tokens.refresh;
    saveTokens(access, refresh);
    return user;
  },
  profile: (role) => authenticated(profilePath(role), { base: "/api/profiles" }),
  updateProfile: (role, body) => authenticated(profilePath(role), {
    base: "/api/profiles", method: "PATCH", body,
  }),
  //add by AI_PART
  uploadCV: (body) => authenticated("upload-cv", {base: "/api/ai", method: "POST", body,}),
  async chat(question, locale) {
    const data = await authenticated("chatbot", {
      base: "/api/ai", method: "POST", body: { question, locale }, timeout: 60000,
    });
    if (typeof data?.answer !== "string" || !data.answer.trim())
      throw new ApiError({ form: "The assistant returned an empty answer." });
    return data.answer.trim();
  },
  offers: () => request("offers", { base: "/api/profiles" }),
  updateReview: (id, { title, content, company, is_anonymous }) => authenticated(`experiences/${recordId(id)}`, { base: "/api/profiles", method: "PATCH", body: { title, content, company, is_anonymous } }),
  deleteReview: (id) => authenticated(`experiences/${recordId(id)}`, { base: "/api/profiles", method: "DELETE" }),
  closeOffer: (id) => authenticated(`ceo/offers/${recordId(id)}/close`, { base: "/api/profiles", method: "POST" }),
  deleteOffer: (id) => authenticated(`ceo/offers/${recordId(id)}`, { base: "/api/profiles", method: "DELETE" }),
  reviews: () => authenticated("experiences", { base: "/api/profiles" }),
  reviewAvatar: (id) => authenticated(`experiences/${recordId(id)}/avatar`, {
    base: "/api/profiles", responseType: "blob",
  }),
  createReview: ({ title, content, company, is_anonymous }) => authenticated("experiences", {
    base: "/api/ai", method: "POST",
    body: { title, content, company, is_anonymous },
  }),
  me: () => authenticated("me", { base: "/api/auth" }),
  // Avatar upload — multipart, only the logged-in user's image
  uploadAvatar: (formData) =>
    authenticated("avatar", { base: "/api/auth", method: "PATCH", body: formData }),
  register: (body) => request("register", { method: "POST", body }),
 // login after OTP
  async login(username, password) {
    access = refresh = null;
    saveTokens(null, null);
    
    // 1. Send the initial request to Django
    const response = await request("login", {
      method: "POST",
      body: { username, password },
    });

    // 2. THE INTERCEPT: If Django says we need 2FA, stop right here!
    // We send this flag straight back to App.jsx so it can change the UI.
    if (response.requires_email_otp) {
      return response; 
    }

    // 3. STANDARD LOGIN: If no 2FA is needed, proceed as normal
    const user = await request("me", { token: response.access });
    access = response.access;
    refresh = response.refresh;
    saveTokens(access, refresh);
    return user;
  },
  async verifyEmailOTP(user_id, code) {
    // 1. Send the 6 digits to Django
    const response = await request("login/verify-email", {
      method: "POST",
      body: { user_id, code },
    });

    // 2. Django verified the code and gave us the JWTs. Save them and fetch the user.
    const user = await request("me", { token: response.access });
    access = response.access;
    refresh = response.refresh;
    saveTokens(access, refresh);
    return user;
  },
  async logout() {
    let revoked = false;
    try {
      const tokens = await request("refresh", {
        method: "POST",
        body: { refresh },
      });
      access = tokens.access;
      refresh = tokens.refresh || refresh;
      await request("logout", {
        method: "POST",
        token: access,
        body: { refresh },
      });
      revoked = true;
    } catch {
      /* End the local session even when the server is unavailable. */
    } finally {
      access = refresh = null;
      saveTokens(null, null);
    }
    return revoked;
  },
};
export const api = isStudentDemo ? new Proxy(liveApi, {
  get(_target, name) {
    // Fail closed: demo actions must never reach an authenticated live account.
    return (...args) => Promise.resolve().then(() => {
      if (typeof studentDemo[name] !== "function") throw new ApiError({ form: "This action is unavailable in the student demo." });
      return studentDemo[name](...args);
    });
  },
}) : liveApi;
export async function verifyEmailOTP(user_id, code) {
  // Matches the API helper format you are already using in lib/api.js
  return request("/api/auth/login/verify-email/", {
    method: "POST",
    body: JSON.stringify({ user_id, code }),
  });
}
