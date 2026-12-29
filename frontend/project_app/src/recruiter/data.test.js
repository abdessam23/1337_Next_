import test from "node:test";
import assert from "node:assert/strict";
import { offerToday } from "./data.js";

test("offer deadline minimum follows the API UTC date across local midnight", () => {
  assert.equal(offerToday(new Date("2026-12-03T00:30:00+03:00")), "2026-12-02");
  assert.equal(offerToday(new Date("2026-12-03T23:30:00-03:00")), "2026-12-04");
});
import { offerPayload, listResponse } from "./data.js";

test("offer payload contains only the four agreed fields and publication status", () => {
  assert.deepEqual(offerPayload({ title: " Role ", location: " Remote ", description: " Build APIs ", deadline: "", skills: "ignored", requirements: "ignored" }, "DRAFT"), { title: "Role", location: "Remote", description: "Build APIs", deadline: null, status: "DRAFT" });
  assert.equal(offerPayload({ title: "A", location: "B", description: "C", deadline: "2027-01-02" }, "PUBLISHED").deadline, "2027-01-02");
});
test("invalid list responses surface a loading failure instead of hiding missing data", () => {
  assert.deepEqual(listResponse([]), []);
  assert.throws(() => listResponse(null));
  assert.throws(() => listResponse({ detail: "not a list" }));
});
