import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { api, ApiError } from "./api.js";
const originalFetch = globalThis.fetch;
let calls;

test("contact info uses the public auth endpoint", async () => {
  const info = { whatsapp_number: "+212 703923971", email: "contact@example.test" };
  responses({ body: info });
  assert.deepEqual(await api.contactInfo(), info);
  assert.equal(calls[0].url, "/api/auth/contact-info/");
  assert.equal(calls[0].method, "GET");
  assert.equal(calls[0].headers.Authorization, undefined);
});

test("recruiter offer deletion accepts an empty success and preserves application errors", async () => {
  responses({ body: { id: 1, role: "CEO" } }, { status: 204 }, {
    status: 400, body: ["This offer has applications. Close it instead of deleting it."],
  });
  await api.loginWithTokens({ access: "recruiter-access", refresh: "recruiter-refresh" });
  assert.equal(await api.deleteOffer(8), null);
  assert.equal(calls[1].url, "/api/profiles/ceo/offers/8/");
  assert.equal(calls[1].method, "DELETE");
  assert.equal(calls[1].headers.Authorization, "Bearer recruiter-access");
  await assert.rejects(api.deleteOffer(9), error => error.status === 400
    && error.fields.form === "This offer has applications. Close it instead of deleting it.");
});
test("account updates whitelist fields and adopt rotated session tokens", async () => {
  const user = { id: 1, username: "updated", role: "STUDENT" };
  responses({ body: user }, { body: { user, tokens: { access: "new-access", refresh: "new-refresh" } } }, { body: user });
  await api.loginWithTokens({ access: "old-access", refresh: "old-refresh" });
  await api.updateAccount({ username: "updated", new_password: "test-new", current_password: "test-old", first_name: "Ignored", last_name: "Ignored", role: "ADMIN", profile_details: "should not send" });
  assert.equal(calls[1].url, "/api/auth/me/");
  assert.equal(calls[1].method, "PATCH");
  assert.deepEqual(JSON.parse(calls[1].body), { username: "updated", new_password: "test-new", current_password: "test-old" });
  await api.me();
  assert.equal(calls[2].headers.Authorization, "Bearer new-access");
});
test("account updates accept the backend's direct user response", async () => {
  const user = { id: 1, username: "updated", role: "STUDENT" };
  responses({ body: user }, { body: user }, { body: user });
  await api.loginWithTokens({ access: "valid-access", refresh: "valid-refresh" });
  assert.deepEqual(await api.updateAccount({ username: "updated" }), { user });
  await api.me();
  assert.equal(calls[2].headers.Authorization, "Bearer valid-access");
});

test("account validation retains field errors and malformed success does not replace session", async () => {
  responses({ body: { id: 1 } }, { status: 400, body: { current_password: ["Enter your correct current password."] } }, { body: { user: { id: 1 }, tokens: {} } }, { body: { id: 1 } });
  await api.loginWithTokens({ access: "valid-access", refresh: "valid-refresh" });
  await assert.rejects(api.updateAccount({ email: "new@example.test" }), error => error.fields.current_password === "Enter your correct current password.");
  await assert.rejects(api.updateAccount({ username: "name" }), ApiError);
  await api.me();
  assert.equal(calls[3].headers.Authorization, "Bearer valid-access");
});
test("add skill sends exactly one name to the authenticated student endpoint", async () => {
  responses({ body: { id: 1 } }, { body: { skills: ["React"], manual_skills: ["React"] } });
  await api.loginWithTokens({ access: "student-access", refresh: "student-refresh" });
  assert.deepEqual((await api.addSkill("React")).skills, ["React"]);
  assert.equal(calls[1].url, "/api/profiles/student/skills/");
  assert.equal(calls[1].method, "POST");
  assert.deepEqual(JSON.parse(calls[1].body), { name: "React" });
});
test("student submissions whitelist fields, expose duplicate codes and list own applications", async () => {
  responses({ body: { id: 1, role: "STUDENT" } }, { body: [] }, { status: 201, body: { id: 7, decision: "IN_PROGRESS" } }, { status: 409, body: { code: "already_applied", detail: "Already applied" } });
  await api.loginWithTokens({ access: "student-access", refresh: "student-refresh" });
  await api.studentApplications();
  await api.applyToOffer({ offer: 12, introduction: "Hello", student: 99, decision: "ACCEPTED" });
  assert.equal(calls[1].url, "/api/profiles/student/applications/");
  assert.deepEqual(JSON.parse(calls[2].body), { offer: 12, introduction: "Hello" });
  assert.equal(calls[2].headers.Authorization, "Bearer student-access");
  await assert.rejects(api.applyToOffer({ offer: 12 }), error => error.status === 409 && error.code === "already_applied");
});
test("private CV download refreshes expired credentials and returns a blob", async () => {
  responses({ body: { id: 1, role: "STUDENT" } });
  await api.loginWithTokens({ access: "expired-access", refresh: "student-refresh" });
  calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url, ...options });
    if (calls.length === 1) return new Response(JSON.stringify({ detail: "Expired" }), { status: 401 });
    if (url === "/api/auth/refresh/") return new Response(JSON.stringify({ access: "renewed-access" }));
    return new Response("%PDF-1.4 test", { headers: { "Content-Type": "application/pdf" } });
  };
  const cv = await api.downloadCV();
  assert.equal(await cv.text(), "%PDF-1.4 test");
  assert.equal(calls[0].url, "/api/profiles/student/cv/");
  assert.equal(calls[2].headers.Authorization, "Bearer renewed-access");
});
function responses(...items) {
  calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url, ...options });
    const next = items.shift();
    if (next instanceof Error) throw next;
    assert.ok(next, "Unexpected HTTP request");
    return new Response(next.status === 204 ? null : JSON.stringify(next.body), {
      status: next.status || 200,
      headers: { "Content-Type": "application/json" },
    });
  };
}
afterEach(() => {
  globalThis.fetch = originalFetch;
});

test("admin users require authentication and propagate permission denial", async () => {
  const admin = { id: 1, username: "admin", role: "ADMIN" };
  responses({ body: admin }, { body: [admin] }, { status: 403, body: { detail: "Forbidden" } });
  await api.loginWithTokens({ access: "admin-access", refresh: "admin-refresh" });
  assert.deepEqual(await api.adminUsers(), [admin]);
  assert.equal(calls[1].url, "/api/admin/users/");
  assert.equal(calls[1].headers.Authorization, "Bearer admin-access");
  await assert.rejects(api.adminUsers(), (error) => error.status === 403);
});

test("offers use the public database endpoint and propagate failures", async () => {
  const offer = { id: 12, title: "Backend intern", company: "Team", description: "Build APIs", requirements: "Python" };
  responses({ body: [offer] }, { status: 503, body: {} });
  assert.deepEqual(await api.offers(), [offer]);
  assert.equal(calls[0].url, "/api/profiles/offers/");
  assert.equal(calls[0].headers.Authorization, undefined);
  await assert.rejects(api.offers(), ApiError);
});

test("recommendations use the authenticated AI endpoint and preserve retryable failures", async () => {
  const result = { status: "ready", matches: [{ offer_id: 12, score: 85 }] };
  responses({ body: { id: 1, role: "STUDENT" } }, { body: result }, { status: 503, body: { detail: "Unavailable" } });
  await api.loginWithTokens({ access: "student-recommendations", refresh: "refresh" });
  assert.deepEqual(await api.recommendations(), result);
  assert.equal(calls[1].url, "/api/ai/recommendations/");
  assert.equal(calls[1].headers.Authorization, "Bearer student-recommendations");
  await assert.rejects(api.recommendations(), error => error.status === 503);
});

test("recommendation feedback is saved and can be removed for the signed-in student", async () => {
  responses({ body: { id: 1, role: "STUDENT" } }, { status: 204 }, { status: 204 });
  await api.loginWithTokens({ access: "student-feedback", refresh: "refresh" });
  await api.setOfferDismissed(12, true);
  await api.setOfferDismissed(12, false);
  assert.equal(calls[1].url, "/api/ai/recommendations/12/dismiss/");
  assert.equal(calls[1].method, "POST");
  assert.equal(calls[1].headers.Authorization, "Bearer student-feedback");
  assert.equal(calls[2].url, "/api/ai/recommendations/12/dismiss/");
  assert.equal(calls[2].method, "DELETE");
});

test("saving an offer records a student save interaction", async () => {
  responses({ body: { id: 1, role: "STUDENT" } }, { status: 204 });
  await api.loginWithTokens({ access: "student-save", refresh: "refresh" });
  await api.saveOffer(12);
  assert.equal(calls[1].url, "/api/profiles/student/offers/12/save/");
  assert.equal(calls[1].method, "POST");
  assert.equal(calls[1].headers.Authorization, "Bearer student-save");
});

test("admin pagination encodes filters and loads details independently", async () => {
  responses({ body: { id: 1, role: "ADMIN" } }, { body: { count: 21, results: [], next: null } }, { body: { id: 21, username: "last" } });
  await api.loginWithTokens({ access: "a", refresh: "r" });
  await api.adminUsers({ page: 2, search: "a&b", role: "CEO" });
  assert.equal(calls[1].url, "/api/admin/users/?page=2&search=a%26b&role=CEO");
  assert.equal((await api.adminUser(21)).id, 21);
  assert.equal(calls[2].url, "/api/admin/users/21/");
});

test("account email actions are public POSTs and preserve validation errors", async () => {
  responses({ body: {} }, { body: {} }, { body: {} }, { body: {} }, { status: 400, body: { new_password: ["This password is too common."] } });
  await api.requestPasswordReset("student@example.test");
  await api.resendVerification("integration_student");
  await api.completeAccountLink("verify-email", { uid: "MQ", token: "token" });
  await api.completeAccountLink("reject-email", { uid: "MQ", token: "token" });
  await assert.rejects(api.completeAccountLink("reset-password", { uid: "MQ", token: "token", new_password: "bad" }), error => error.fields.new_password === "This password is too common.");
  assert.deepEqual(calls.map(c => c.url), ["/api/auth/password-reset/", "/api/auth/resend-verification/", "/api/auth/verify-email/", "/api/auth/reject-email/", "/api/auth/password-reset/confirm/"]);
  assert.deepEqual(JSON.parse(calls[1].body), { identifier: "integration_student" });
  assert.ok(calls.every(c => c.method === "POST" && !c.headers.Authorization));
});

test("OAuth validates identity before saving tokens and rejects incomplete credentials", async () => {
  responses({ body: { id: 42, username: "student42", role: "STUDENT" } }, { body: [] });
  const user = await api.loginWithTokens({ access: "oauth-access", refresh: "oauth-refresh" });
  assert.equal(user.id, 42);
  assert.equal(calls[0].url, "/api/auth/me/");
  assert.equal(calls[0].headers.Authorization, "Bearer oauth-access");
  await api.reviews();
  assert.equal(calls[1].headers.Authorization, "Bearer oauth-access");
  await assert.rejects(api.loginWithTokens({ access: "incomplete" }), ApiError);
});

test("rejected OAuth tokens cannot authenticate subsequent requests", async () => {
  responses({ status: 401, body: { detail: "Invalid token" } });
  await assert.rejects(api.loginWithTokens({ access: "invalid", refresh: "invalid" }), ApiError);
  await assert.rejects(api.me(), (error) => error.status === 401);
  assert.equal(calls.length, 1);
});

test("reviews keep the backend URL, preserve anonymity, and omit unsupported fields", async () => {
  const payload = { title: "Team review", content: "Supportive team", company: "", is_anonymous: true };
  const created = { ...payload, id: 9, author: "Anonymous student", tags: [], comments: [] };
  responses(
    { body: { access: "a", refresh: "r" } },
    { body: { id: 7, role: "STUDENT" } },
    { body: [created] }, { body: created, status: 201 },
  );
  await api.login("student", "password");
  assert.deepEqual(await api.reviews(), [created]);
  assert.deepEqual(await api.createReview({ ...payload, category: "Advice", rating: 5, tags: ["legacy"] }), created);
  assert.equal(calls[2].url, "/api/profiles/experiences/");
  assert.equal(calls[3].url, "/api/ai/experiences/");
  assert.equal(calls[3].headers.Authorization, "Bearer a");
  assert.equal(calls[3].method, "POST");
  assert.deepEqual(JSON.parse(calls[3].body), payload);
});

test("review avatars use the authenticated review-specific image endpoint", async () => {
  const image = new Blob(["avatar"], { type: "image/png" });
  responses(
    { body: { access: "a", refresh: "r" } },
    { body: { id: 7, role: "STUDENT" } },
    { body: image },
  );
  await api.login("student", "password");
  assert.equal(await (await api.reviewAvatar(9)).text(), "avatar");
  assert.equal(calls[2].url, "/api/profiles/experiences/9/avatar/");
  assert.equal(calls[2].headers.Authorization, "******");
});

test("concurrent expired requests share one refresh", async () => {
  responses({ body: { access: "old", refresh: "r" } }, { body: { id: 7 } });
  await api.login("student", "password");
  let refreshCount = 0;
  globalThis.fetch = async (url, options) => {
    if (url.endsWith("/refresh/")) {
      refreshCount++;
      await new Promise((resolve) => setTimeout(resolve, 10));
      return Response.json({ access: "new", refresh: "rotated" });
    }
    if (options.headers.Authorization === "Bearer old") return Response.json({ detail: "Expired" }, { status: 401 });
    assert.equal(options.headers.Authorization, "Bearer new");
    return Response.json({ id: 7 });
  };
  await Promise.all([api.me(), api.me()]);
  assert.equal(refreshCount, 1);
});

test("rejected refresh clears the expired session", async () => {
  responses(
    { body: { access: "old", refresh: "expired" } }, { body: { id: 7 } },
    { status: 401, body: { detail: "Expired" } },
    { status: 401, body: { detail: "Expired refresh" } },
  );
  await api.login("student", "password");
  await assert.rejects(api.me(), (error) => error.status === 401);
  await assert.rejects(api.me(), (error) => error.status === 401);
  assert.equal(calls.length, 4);
});

test("blocked storage does not prevent login or local logout", async () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", { configurable: true, get() { throw new Error("Storage blocked"); } });
  try {
    responses({ body: { access: "a", refresh: "r" } }, { body: { id: 7 } }, new Error("offline"));
    assert.equal((await api.login("student", "password")).id, 7);
    assert.equal(await api.logout(), false);
  } finally {
    if (descriptor) Object.defineProperty(globalThis, "localStorage", descriptor);
    else delete globalThis.localStorage;
  }
});
test("login resolves the actual user and logout refreshes before revoking", async () => {
  const user = {
    id: 7,
    username: "student",
    email: "student@example.test",
    role: "STUDENT",
  };
  responses(
    { body: { access: "a1", refresh: "r1" } },
    { body: user },
    { body: { access: "a2" } },
    { body: { message: "Successfully logged out." } },
  );
  assert.deepEqual(await api.login("student", "example-password"), user);
  assert.equal(calls[1].headers.Authorization, "Bearer a1");
  assert.equal(await api.logout(), true);
  assert.equal(calls[2].url, "/api/auth/refresh/");
  assert.equal(calls[3].headers.Authorization, "Bearer a2");
  assert.deepEqual(JSON.parse(calls[3].body), { refresh: "r1" });
});
test("registration sends fields and preserves backend validation errors", async () => {
  responses({
    status: 400,
    body: { username: ["A user with that username already exists."] },
  });
  await assert.rejects(
    api.register({
      username: "existing",
      email: "a@example.test",
      password: "example-password",
    }),
    (error) =>
      error instanceof ApiError &&
      error.fields.username.includes("already exists"),
  );
  assert.equal(calls[0].url, "/api/auth/register/");
});
test("invalid credentials become a readable form error", async () => {
  responses({
    status: 401,
    body: { detail: "No active account found", code: "no_active_account" },
  });
  await assert.rejects(
    api.login("student", "wrong"),
    (error) => error.fields.form === "No active account found",
  );
});
test("network failures are recoverable and logout still completes locally", async () => {
  responses(new Error("offline"), new Error("offline"));
  await assert.rejects(api.login("student", "password"), (error) =>
    error.fields.form.includes("reach the server"),
  );
  assert.equal(await api.logout(), false);
});
test("profile retries an expired access token and sends multipart updates", async () => {
  const user = { id: 7, username: "student", role: "STUDENT" };
  const profile = { id: 1, user: 7, profile_details: "Hello" };
  responses(
    { body: { access: "expired", refresh: "refresh" } }, { body: user },
    { status: 401, body: { detail: "Token expired" } },
    { body: { access: "renewed" } }, { body: profile }, { body: profile },
  );
  await api.login("student", "password");
  assert.deepEqual(await api.profile("STUDENT"), profile);
  assert.equal(calls[2].url, "/api/profiles/student/profile/");
  assert.equal(calls[4].headers.Authorization, "Bearer renewed");
  const body = new FormData();
  body.set("profile_details", "Hello");
  body.set("cv_file", new Blob(["%PDF-1.4"], { type: "application/pdf" }), "cv.pdf");
  await api.updateProfile("STUDENT", body);
  assert.equal(calls[5].method, "PATCH");
  assert.equal(calls[5].body, body);
  assert.equal(calls[5].headers["Content-Type"], undefined);
});
test("profile permission failures are not retried as token expiry", async () => {
  responses(
    { body: { access: "a1", refresh: "r1" } },
    { body: { id: 7, username: "student", role: "STUDENT" } },
    { status: 403, body: { detail: "Permission denied" } },
  );
  await api.login("student", "password");
  await assert.rejects(api.profile("CEO"), (error) => error.status === 403);
  assert.equal(calls.length, 3);
  assert.equal(calls[2].url, "/api/profiles/ceo/profile/");
});

 test("student chat sends an authenticated question and rejects empty answers", async () => {
  responses({ body: { id: 7, role: "STUDENT" } }, { body: { answer: "Useful answer" } }, { body: { answer: " " } }, { status: 503, body: {} });
  await api.loginWithTokens({ access: "student-access", refresh: "r" });
  assert.equal(await api.chat("Hello", "fr"), "Useful answer");
  assert.equal(calls[1].url, "/api/ai/chatbot/");
  assert.equal(calls[1].headers.Authorization, "Bearer student-access");
  assert.deepEqual(JSON.parse(calls[1].body), { question: "Hello", locale: "fr" });
  await assert.rejects(api.chat("Hello", "en"), ApiError);
  await assert.rejects(api.chat("Hello", "en"), ApiError);
});

test("recruiter API uses owned offer endpoints and limits editable offer fields", async () => {
  responses({ body: { id: 3, role: "CEO" } }, { body: { stats: {} } }, { body: [] }, { body: { id: 8 } }, { body: { id: 8 } }, { body: { id: 8 } });
  await api.loginWithTokens({ access: "ceo-token", refresh: "r" });
  await api.recruiterDashboard();
  await api.recruiterOffers();
  await api.recruiterOffer(8);
  const offer = { title: "Intern", location: "Rabat", description: "Build APIs", deadline: null, status: "DRAFT", ceo: 999, requirements: "unsupported" };
  await api.createOffer(offer);
  await api.updateOffer(8, offer);
  assert.deepEqual(calls.slice(1).map(call => call.url), ["/api/profiles/ceo/dashboard/", "/api/profiles/ceo/offers/", "/api/profiles/ceo/offers/8/", "/api/profiles/ceo/offers/", "/api/profiles/ceo/offers/8/"]);
  assert.ok(calls.every(call => call.headers.Authorization === "Bearer ceo-token"));
  assert.deepEqual(JSON.parse(calls[4].body), { title: "Intern", location: "Rabat", description: "Build APIs", deadline: null, status: "DRAFT" });
  assert.equal(calls[4].method, "POST");
  assert.equal(calls[5].method, "PATCH");
  assert.throws(() => api.recruiterOffer("../users"), ApiError);
});
test("application filters and decisions follow the recruiter API contract", async () => {
  responses({ body: { id: 3, role: "CEO" } }, { body: [] }, { body: { id: 4 } }, { body: { decision: "ACCEPTED", internal_reason: "Good fit" } }, { status: 403, body: { detail: "Forbidden" } });
  await api.loginWithTokens({ access: "ceo", refresh: "r" });
  await api.recruiterApplications({ offer: 8, decision: "IN_PROGRESS" });
  await api.recruiterApplication(4);
  await api.decideApplication(4, { decision: "ACCEPTED", internal_reason: "Good fit", student: 99 });
  assert.equal(calls[1].url, "/api/profiles/ceo/applications/?offer=8&decision=IN_PROGRESS");
  assert.equal(calls[2].url, "/api/profiles/ceo/applications/4/");
  assert.equal(calls[3].method, "PATCH");
  assert.deepEqual(JSON.parse(calls[3].body), { decision: "ACCEPTED", internal_reason: "Good fit" });
  await assert.rejects(api.recruiterDashboard(), error => error.status === 403);
});
test("candidate CV uses an authenticated application-scoped endpoint", async () => {
  responses({ body: { id: 3, role: "CEO" } }, { body: "%PDF-1.4 test" });
  await api.loginWithTokens({ access: "ceo-cv", refresh: "r" });
  const file = await api.recruiterApplicationCV(4);
  assert.ok(file instanceof Blob);
  assert.equal(calls[1].url, "/api/profiles/ceo/applications/4/cv/");
  assert.equal(calls[1].headers.Authorization, "Bearer ceo-cv");
});
test("offer validation errors retain their field names", async () => {
  responses({ body: { id: 3, role: "CEO" } }, { status: 400, body: { title: ["This field is required."], deadline: ["Invalid date."] } });
  await api.loginWithTokens({ access: "ceo", refresh: "r" });
  await assert.rejects(api.createOffer({ title: "", deadline: "bad" }), error => error.fields.title === "This field is required." && error.fields.deadline === "Invalid date.");
});
test("OTP challenge does not authenticate until verification completes", async () => {
  responses({ body: { requires_email_otp: true, user_id: 3 } }, { body: { access: "otp-access", refresh: "otp-refresh" } }, { body: { id: 3, role: "CEO" } });
  assert.deepEqual(await api.login("recruiter", "password"), { requires_email_otp: true, user_id: 3 });
  await assert.rejects(api.me(), error => error.status === 401);
  assert.deepEqual(await api.verifyEmailOTP(3, "123456"), { id: 3, role: "CEO" });
  assert.equal(calls[1].url, "/api/auth/login/verify-email/");
  assert.deepEqual(JSON.parse(calls[1].body), { user_id: 3, code: "123456" });
  assert.equal(calls[2].headers.Authorization, "Bearer otp-access");
});

test("student notification reads stay authenticated and use the owned read endpoint", async () => {
  responses({body:{id:8,role:"STUDENT"}}, {body:[{id:2,is_read:false}]}, {body:{id:2,is_read:true}});
  await api.loginWithTokens({access:"notification-access",refresh:"notification-refresh"});
  assert.equal((await api.notifications())[0].is_read,false);
  assert.equal((await api.readNotification(2)).is_read,true);
  assert.equal(calls[1].url,"/api/profiles/student/notifications/");
  assert.equal(calls[2].url,"/api/profiles/student/notifications/2/read/");
  assert.equal(calls[2].method,"POST");
  assert.equal(calls[2].headers.Authorization,"Bearer notification-access");
  assert.throws(()=>api.readNotification("../3"),ApiError);
});

test("reports map review and offer targets to the new report serializer", async () => {
  responses({body:{id:9,role:"CEO"}}, {status:201,body:{id:3,status:"PENDING"}}, {status:400,body:{message:["Invalid report"]}});
  await api.loginWithTokens({access:"report-access",refresh:"report-refresh"});
  const body={target_type:"review",target_id:7,reason:"spam",description:"Unsolicited content"};
  await api.report({...body,reporter:99,status:"RESOLVED"});
  assert.equal(calls[1].url,"/api/reports/");
  assert.deepEqual(JSON.parse(calls[1].body),{reported_item:"STUDENT_REVIEW",review:7,message:"spam: Unsolicited content"});
  await assert.rejects(api.report({...body,target_type:"offer"}),e=>e.status===400);
  assert.deepEqual(JSON.parse(calls[2].body),{reported_item:"INTERNSHIP_OFFER",offer:7,message:"spam: Unsolicited content"});
  assert.throws(()=>api.report({...body,target_type:"application"}),ApiError);
  assert.throws(()=>api.report({...body,target_id:"../users"}),ApiError);
});
test("report queues and actions use the new endpoints and reject unsupported actions", async () => {
  responses({body:{id:1,role:"ADMIN"}}, {body:[]}, {body:[]}, {body:{message:"resolved"}}, {body:{}}, {body:{}}, {body:{}}, {status:204,body:null}, {status:500,body:{detail:"internal"}});
  await api.loginWithTokens({access:"reports-admin",refresh:"r"});
  await api.adminReports({status:"pending"}); await api.adminReports({status:"resolved"});
  await api.actOnReport(4,"resolve"); await api.actOnReport(5,"dismiss"); await api.actOnReport(6,"hide"); await api.actOnReport(7,"delete-post"); await api.actOnReport(8,"delete-report");
  assert.deepEqual(calls.slice(1).map(c=>[c.url,c.method]),[
    ["/api/reports/pending/","GET"],["/api/reports/resolved/","GET"],
    ["/api/reports/4/resolve/","PATCH"],["/api/reports/5/dismiss/","PATCH"],["/api/reports/6/hide/","PATCH"],["/api/reports/7/delete-post/","DELETE"],["/api/reports/8/delete/","DELETE"]]);
  assert.ok(calls.every(c=>c.headers.Authorization==="Bearer reports-admin"));
  await assert.rejects(api.adminReports(),ApiError);
  assert.throws(()=>api.adminReports({status:"dismissed"}),ApiError);
  assert.throws(()=>api.actOnReport(4,"anything"),ApiError);
});
test("recruiter registration fixes the role to CEO and does not authenticate", async () => {
  const body={username:"hr_fixture",email:"hr@example.invalid",password:"test-only-password",company_name:"Fixture company"};
  responses({status:201,body:{username:body.username,email:body.email,company_name:body.company_name}});
  const result=await api.requestRecruiterAccount({...body,role:"ADMIN",verified:true,is_staff:true});
  assert.equal(result.username,body.username);
  assert.equal(calls[0].url,"/api/auth/register/");
  assert.deepEqual(JSON.parse(calls[0].body),{...body,role:"CEO"});
  assert.equal(calls[0].headers.Authorization,undefined);
});
test("admin approval preserves email failure and uses real recruiter endpoints", async () => {
  responses({body:{id:1,role:"ADMIN"}}, {body:{results:[],next:null,previous:null}}, {body:{email_sent:false,user:{id:5,is_active:true,verified:true}}}, {status:400,body:{detail:"Recruiter is already approved."}});
  await api.loginWithTokens({access:"approval-admin",refresh:"r"});
  await api.recruiterRequests({status:"pending",page:2});
  assert.equal(calls[1].url,"/api/admin/recruiters/inactive/?page=2");
  const result=await api.approveRecruiter(5);
  assert.equal(result.email_sent,false);
  assert.equal(calls[2].url,"/api/admin/recruiters/5/approve/");
  assert.equal(calls[2].method,"POST"); assert.equal(calls[2].body,undefined);
  await assert.rejects(api.approveRecruiter(5),e=>e.status===400);
  assert.throws(()=>api.approveRecruiter("../users"),ApiError);
});
test("admin audit history stays scoped to the selected account", async () => {
  responses({body:{id:1,role:"ADMIN"}}, {body:{results:[],next:null}}, {body:[]}, {body:{message:"hidden"}});
  await api.loginWithTokens({access:"audit-admin",refresh:"r"});
  await api.adminAudit(7,2);
  assert.equal(calls[1].url,"/api/admin/audit-log/?target_user=7&page=2");
  await api.adminReports({status:"all"});
  assert.equal(calls[2].url,"/api/reports/all/");
  await api.actOnReport(3,"hide");
  assert.equal(calls[3].url,"/api/reports/3/hide/");
  assert.equal(calls[3].method,"PATCH");
  assert.throws(()=>api.adminAudit("../users"),ApiError);
});
test("review updates omit ownership fields and close uses the dedicated endpoint", async () => {
  responses({body:{id:2,role:"STUDENT"}}, {body:{id:8,is_owner:true}}, {status:204,body:null}, {body:{id:9,status:"CANCEL"}});
  await api.loginWithTokens({access:"owner",refresh:"r"});
  await api.updateReview(8,{title:"Title",company:"Company",content:"Text",is_anonymous:true,student:99,is_owner:true});
  assert.equal(calls[1].url,"/api/profiles/experiences/8/");
  assert.deepEqual(JSON.parse(calls[1].body),{title:"Title",company:"Company",content:"Text",is_anonymous:true});
  await api.deleteReview(8);assert.equal(calls[2].method,"DELETE");
  await api.closeOffer(9);assert.equal(calls[3].url,"/api/profiles/ceo/offers/9/close/");assert.equal(calls[3].method,"POST");
  assert.throws(()=>api.deleteReview("../users"),ApiError);
});
