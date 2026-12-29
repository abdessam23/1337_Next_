import test from "node:test";
import assert from "node:assert/strict";
import { createStudentDemo, isStudentDemo, samplePDF } from "./studentDemo.js";

const memory = () => { const values = new Map(); return { getItem: key => values.get(key) || null, setItem: (key, value) => values.set(key, value) }; };
test("manual demo skills are deduplicated, survive CV removal and persist on reload", () => {
  const storage = memory(), demo = createStudentDemo(storage);
  demo.addSkill("react");
  demo.addSkill(" Project   management ");
  demo.addSkill("PROJECT MANAGEMENT");
  assert.equal(demo.profile().skills.filter(value => value === "React").length, 1);
  demo.deleteCV();
  assert.deepEqual(createStudentDemo(storage).profile().skills, ["React", "Project management"]);
  demo.reset();
  assert.deepEqual(demo.profile().manual_skills, []);
});
test("demo account changes persist without storing passwords or privilege fields", () => {
  const storage = memory(), demo = createStudentDemo(storage);
  demo.updateAccount({ username: "new-name", email: "new@example.test", current_password: "secret-old", new_password: "secret-new", role: "ADMIN" });
  const user = createStudentDemo(storage).me();
  assert.equal(user.username, "new-name");
  assert.equal(user.email, "new@example.test");
  assert.equal(user.role, "STUDENT");
  assert.equal(storage.getItem("1337-next.student-demo.v1").includes("secret-"), false);
});
test("sample data is opt-in and includes useful application states", () => {
  assert.equal(isStudentDemo, false);
  const demo = createStudentDemo(memory());
  assert.equal(demo.offers().length, 6);
  assert.deepEqual(new Set(demo.studentApplications().map(item => item.decision)), new Set(["IN_PROGRESS", "ACCEPTED", "REJECTED"]));
  assert.equal(demo.profile().skills.length, 6);
});
test("demo applications persist in their own storage and reject duplicates", () => {
  const storage = memory(); storage.setItem("zineb_tokens", "real-session-unchanged");
  const demo = createStudentDemo(storage);
  const result = demo.applyToOffer({ offer: 1, introduction: "My React project" });
  assert.equal(result.decision, "IN_PROGRESS");
  assert.throws(() => demo.applyToOffer({ offer: 1 }), error => error.code === "already_applied");
  assert.equal(createStudentDemo(storage).studentApplications()[0].introduction, "My React project");
  assert.equal(storage.getItem("zineb_tokens"), "real-session-unchanged");
  demo.reset(); assert.equal(demo.studentApplications().length, 3);
  assert.equal(storage.getItem("zineb_tokens"), "real-session-unchanged");
});
test("missing CV prevents applications and demo review edits respect ownership", () => {
  const demo = createStudentDemo(memory());
  demo.deleteCV();
  assert.throws(() => demo.applyToOffer({ offer: 1 }), error => error.code === "cv_required");
  assert.throws(() => demo.updateReview(101, { title: "Not mine" }), error => error.status === 404);
  demo.updateReview(102, { title: "My update" });
  assert.equal(demo.reviews().find(item => item.id === 102).title, "My update");
});
test("blocked browser storage still allows an isolated in-memory demo", () => {
  const demo = createStudentDemo({ getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); } });
  demo.applyToOffer({ offer: 1 }); assert.equal(demo.studentApplications().length, 4);
});
test("sample CV is a PDF with a cross-reference table", async () => {
  const pdf = await samplePDF().text();
  assert.ok(pdf.startsWith("%PDF-1.4"));
  const offset = Number(pdf.match(/startxref\n(\d+)/)[1]);
  assert.equal(pdf.slice(offset, offset + 4), "xref");
});

test("demo recommendations stay local and disappear when the CV is removed", () => {
  const demo = createStudentDemo(memory());
  assert.equal(demo.recommendations().status, "ready");
  assert.ok(demo.recommendations().matches.every(match => demo.offers().some(offer => offer.id === match.offer_id)));
  demo.deleteCV();
  assert.deepEqual(demo.recommendations(), { status: "cv_required", matches: [] });
});

test("demo recommendation feedback persists and restores dismissed offers", () => {
  const storage = memory(), demo = createStudentDemo(storage);
  const offerId = demo.recommendations().matches[0].offer_id;
  demo.setOfferDismissed(offerId, true);
  assert.equal(demo.recommendations().matches.some(match => match.offer_id === offerId), false);
  assert.equal(createStudentDemo(storage).recommendations().matches.some(match => match.offer_id === offerId), false);
  demo.setOfferDismissed(offerId, false);
  assert.equal(demo.recommendations().matches[0].offer_id, offerId);
});
