import test from "node:test";
import assert from "node:assert/strict";
import { answerQuestion, topics } from "./guide.js";
import { translate } from "../i18n/messages.js";

test("recognizes student tasks in English, French, and Arabic", () => {
  for (const [question, topic] of [
    ["Where can I find internships?", "offers"],
    ["Comment chercher un stage ?", "offers"],
    ["أين أجد فرص تدريب؟", "offers"],
    ["How do I write a review?", "reviews"],
    ["Publier un avis anonyme", "reviews"],
    ["كيف أكتب تقييم؟", "reviews"],
    ["Where can I upload my CV?", "profile"],
    ["How do I apply to an offer?", "applications"],
    ["هل يمكن تقديم طلبات؟", "applications"],
    ["Are my messages stored?", "privacy"],
  ]) assert.equal(answerQuestion(question, "reviews"), topic, question);
});
test("context and follow-ups use the current page and previous topic", () => {
  assert.equal(answerQuestion("What can I do here?", "applications"), "applications");
  assert.equal(answerQuestion("Tell me more", "reviews", "profile"), "profile");
  assert.equal(answerQuestion("How?", "offers"), "offers");
  assert.equal(answerQuestion("What can I do here?", "profile"), "profile");
});
test("empty and unsupported questions do not fabricate answers", () => {
  assert.equal(answerQuestion("   ", "offers"), null);
  assert.equal(answerQuestion("What is the weather?", "offers"), "unknown");
  assert.equal(answerQuestion("<script>alert(1)</script>", "reviews"), "unknown");
  assert.match(topics.applications.text, /apply once per offer/);
});
test("every answer is localized and navigation stays in known app routes", () => {
  for (const topic of Object.values(topics)) {
    for (const locale of ["fr", "ar"]) assert.notEqual(translate(locale, topic.text), topic.text);
    for (const link of topic.links) assert.ok(["offers", "reviews", "applications", "login", "profile"].includes(link));
  }
});
