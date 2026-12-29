import test from "node:test";
import assert from "node:assert/strict";
import { messages, translate, formatDate, formatNumber } from "./messages.js";
import { errorKey } from "./errors.js";

const placeholders = (value) =>
  [...value.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
test("every supported language covers the catalog and preserves interpolation parameters", () => {
  for (const locale of ["fr", "ar"]) {
    assert.deepEqual(Object.keys(messages[locale]), Object.keys(messages.en));
    for (const [key, value] of Object.entries(messages[locale])) {
      assert.ok(value.trim(), `${locale}: ${key}`);
      assert.deepEqual(
        placeholders(value),
        placeholders(key),
        `${locale}: ${key}`,
      );
    }
  }
});
test("translated notices interpolate user text literally and keep unknown content intact", () => {
  const name = "<img src=x> {count}";
  assert.equal(
    translate("fr", "Welcome, {name}.", { name }),
    `Bienvenue, ${name}.`,
  );
  assert.equal(translate("ar", "My own post"), "My own post");
  assert.equal(translate("unsupported", "Sign in"), "Sign in");
  assert.equal(
    translate("fr", "Comments ({count})", { count: 0 }),
    "Commentaires (0)",
  );
});
test("dates use the selected locale without shifting a date-only application record", () => {
  for (const locale of ["en", "fr", "ar"]) {
    assert.equal(
      formatDate(locale, "2026-09-20"),
      new Intl.DateTimeFormat(locale, {
        dateStyle: "medium",
        timeZone: "UTC",
      }).format(new Date("2026-09-20T00:00:00Z")),
    );
    assert.equal(
      formatNumber(locale, 1234),
      new Intl.NumberFormat(locale).format(1234),
    );
  }
});
test("known backend validation errors map to translatable messages with a safe fallback", () => {
  const cases = [
    [
      "No active account found with the given credentials",
      "Invalid username or password.",
    ],
    [
      "A user with that username already exists.",
      "This username is already taken.",
    ],
    ["This password is too common.", "Please choose a stronger password."],
    ["Enter a valid email address.", "Enter a valid email address."],
    ["Something not documented by the backend", "Please check your details."],
    ["Passwords do not match.", "Passwords do not match."],
  ];
  for (const [message, expected] of cases) {
    assert.equal(errorKey(message), expected);
    assert.notEqual(translate("ar", errorKey(message)), expected);
  }
});
import { readFileSync } from "node:fs";
test("literal UI message keys resolve to the catalog", () => {
  for (const file of [
    "../App.jsx", "../chatbot/StudentChatbot.jsx",
    "../AccountLink.jsx",
    "../admin/AdminWorkspace.jsx", "../admin/AuditHistory.jsx", "../admin/AuditHistory.jsx",
    "../Home.jsx",
    "../AuthDialog.jsx",
    "../recruiter/RecruiterWorkspace.jsx", "../recruiter/Offers.jsx", "../recruiter/Applicants.jsx", "../recruiter/Dashboard.jsx", "../recruiter/shared.jsx",
    "../ui/ThemeToggle.jsx", "../ui/Notifications.jsx", "../ui/ReportButton.jsx", "../admin/Reports.jsx", "../recruiter/Signup.jsx", "../recruiter/ApprovalGate.jsx", "../admin/RecruiterRequests.jsx", "../Profile.jsx", "../workspace/StudentProfile.jsx",
    "../workspace/StudentWorkspace.jsx", "../workspace/ReviewActions.jsx", "../workspace/LiveOffers.jsx",
    "../workspace/ApplicationDialog.jsx", "../workspace/StudentApplications.jsx", "../workspace/CVDownload.jsx", "../workspace/components.jsx", "../workspace/FrameIcon.jsx",
    "./Locale.jsx", "../workspace/ProfileEditors.jsx", "../admin/RecruiterRequestSummary.jsx",
    "../legal/LegalPage.jsx", "../legal/LegalFooterLinks.jsx",
  ]) {
    const source = readFileSync(new URL(file, import.meta.url), "utf8");
    for (const match of source.matchAll(/\bt\(\s*(["'])(.*?)\1/gs)) {
      assert.ok(
        Object.hasOwn(messages.en, match[2]),
        `${file}: missing ${match[2]}`,
      );
    }
  }
});
