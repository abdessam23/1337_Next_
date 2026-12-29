import test from "node:test";
import assert from "node:assert/strict";
import { readRecommendations, recommendedOffers } from "./recommendations.js";
import { filterOpportunities } from "./offerPreferences.js";

test("recommendations join ranked IDs to available offers and preserve the deadline day", () => {
  const offers = [
    { id: 1, status: "PUBLISHED", deadline: "2026-12-01", title: "React" },
    { id: 2, status: "PUBLISHED", deadline: null, title: "Python" },
    { id: 3, status: "PUBLISHED", deadline: "2026-11-30" },
    { id: 4, status: "CANCEL" }, { id: 5, status: "DRAFT" },
  ];
  const data = readRecommendations({ matches: [1, 2, 3, 4, 5, 999].map((id, i) => ({ offer_id: id, score: i * 10 })) });
  assert.deepEqual(recommendedOffers(offers, data.matches, "2026-12-01").map(o => o.id), [2, 1]);
  assert.equal(recommendedOffers(offers, data.matches, "2026-12-02").length, 1);
});
test("recommendations remain compatible with search, saved and hidden preferences", () => {
  const offers = [{ id: 1, title: "React", company: "Atlas", status: "PUBLISHED" }, { id: 2, title: "Python", status: "PUBLISHED" }];
  const ranked = recommendedOffers(offers, [{ offer_id: 2 }, { offer_id: 1 }]);
  const preferences = { hidden: [2], saved: [2] };
  assert.deepEqual(filterOpportunities(ranked, "atlas", preferences, false).map(o => o.id), [1]);
  assert.deepEqual(filterOpportunities(ranked, "", preferences, true).map(o => o.id), [2]);
});
test("invalid payloads fail visibly and unusable or duplicate matches cannot become badges", () => {
  for (const value of [null, [], {}, { matches: {}, status: "ready" }, { matches: [], status: "unknown" }]) assert.throws(() => readRecommendations(value));
  const result = readRecommendations({ matches: [{ offer_id: 1, score: 70 }, { offer_id: 1, score: 80 }, { offer_id: 2, score: "90" }, null, { offer_id: 3, score: Infinity }] });
  assert.deepEqual(result.matches, [{ offer_id: 1, score: 70 }]);
});
test("CV state responses never expose stale recommendations", () => {
  for (const status of ["cv_required", "processing"]) assert.deepEqual(readRecommendations({ status, matches: [{ offer_id: 1, score: 80 }] }), { status, matches: [] });
});
