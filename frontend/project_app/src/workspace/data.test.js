import { test } from "node:test";
import assert from "node:assert/strict";
import { offers, filterOffers, addApplication } from "./data.js";
test("search combines case-insensitive skill matching and filters", () => {
  assert.deepEqual(
    filterOffers(offers, {
      query: " REACT ",
      type: "Internship",
      mode: "Hybrid",
    }).map((item) => item.id),
    ["o1"],
  );
  assert.equal(
    filterOffers(offers, { query: "React", mode: "On-site" }).length,
    0,
  );
  assert.equal(filterOffers(offers, { query: "no-such-role" }).length, 0);
});
test("an application is unique per offer and begins Pending", () => {
  const result = addApplication([], "o1", "2026-09-23");
  assert.equal(result[0].status, "Pending");
  assert.equal(result[0].appliedAt, "2026-09-23");
  assert.equal(addApplication(result, "o1", "2026-09-24"), result);
  assert.equal(addApplication(result, "o2", "2026-09-24").length, 2);
  assert.equal(result.length, 1);
});
