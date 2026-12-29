import { test } from "node:test";
import assert from "node:assert/strict";
import { readAccountLink } from "./accountLinks.js";
test("email links accept backend paths and hash routes without accepting extra segments", () => {
  for (const action of ["reset-password", "verify-email", "reject-email"]) {
    for (const location of [{ pathname: `/${action}/MQ/a-b/`, hash: "" }, { pathname: "/", hash: `#${action}/MQ/a-b` }]) {
      assert.deepEqual(readAccountLink(location), { action, uid: "MQ", token: "a-b", valid: true });
    }
    assert.equal(readAccountLink({ pathname: `/${action}/MQ/`, hash: "" }).valid, false);
    assert.equal(readAccountLink({ pathname: `/${action}/MQ/token/extra`, hash: "" }).valid, false);
  }
  assert.equal(readAccountLink({ pathname: "/", hash: "#login" }), null);
});
