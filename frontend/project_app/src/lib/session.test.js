import test from "node:test";
import assert from "node:assert/strict";
import { consumeOAuthCallback } from "./session.js";
import { messages } from "../i18n/messages.js";

test("OAuth callback removes credentials from browser history before returning them", () => {
  const calls = [];
  const result = consumeOAuthCallback({ hash: "#oauth?access=access-token&refresh=refresh-token", pathname: "/", search: "" }, {
    replaceState: (...args) => calls.push(args),
  });
  assert.deepEqual(calls, [[null, "", "/#login"]]);
  assert.deepEqual(result.tokens, { access: "access-token", refresh: "refresh-token" });
});

test("OAuth failures and malformed callbacks produce localized safe messages", () => {
  for (const fragment of ["#oauth", "#oauth?access=only-one", ...['not_configured', 'denied', 'invalid_state', 'account_conflict', 'inactive_account', '<script>'].map(error => `#oauth?error=${error}`)]) {
    const result = consumeOAuthCallback({ hash: fragment, pathname: "/", search: "" }, { replaceState() {} });
    assert.ok(result.error);
    assert.equal(result.tokens, undefined);
    for (const locale of ['en', 'fr', 'ar']) assert.ok(messages[locale][result.error]);
  }
});

test("ordinary navigation does not consume session data", () => {
  assert.equal(consumeOAuthCallback({ hash: '#experiences' }, { replaceState() { assert.fail(); } }), null);
});
