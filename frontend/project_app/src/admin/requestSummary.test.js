import test from "node:test";
import assert from "node:assert/strict";
import { loadRequestSummary } from "./requestSummary.js";

test("request summary counts only pending recruiters across existing API pages", async () => {
  const item = (id, verified = false) => ({ id, verified, is_active: false });
  const pages = [
    { count: 6, next: "page2", results: [item(1), item(2, true), item(3)] },
    { count: 6, next: null, results: [item(4), item(5), { id: 6, is_active: false }] },
  ];
  const calls = [];
  const summary = await loadRequestSummary(async query => { calls.push(query); return pages[query.page - 1]; });
  assert.equal(summary.count, 4);
  assert.deepEqual(summary.results.map(item => item.id), [1, 3, 4]);
  assert.deepEqual(calls, [{ page: 1, page_size: 100 }, { page: 2, page_size: 100 }]);
});

test("request summary never presents a failed later page as a complete count", async () => {
  await assert.rejects(loadRequestSummary(async ({ page }) => {
    if (page === 2) throw new Error("offline");
    return { count: 2, results: [{ id: 1, verified: false, is_active: false }], next: "page2" };
  }), /offline/);
  assert.deepEqual(await loadRequestSummary(async () => ({ count: 0, results: [], next: null })), { count: 0, results: [] });
});
