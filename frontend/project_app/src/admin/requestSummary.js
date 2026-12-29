// The existing endpoint also returns suspended, previously approved accounts.
// Count unverified requests across all pages instead of changing the backend.
export async function loadRequestSummary(fetchPage) {
  const requests = new Map();
  for (let page = 1; ; page++) {
    const data = await fetchPage({ page, page_size: 100 });
    if (!Array.isArray(data?.results) || !Number.isInteger(data.count) || data.count < 0) throw new Error("Unexpected requests response");
    for (const item of data.results) {
      if (item.verified === false && item.is_active === false) requests.set(item.id, item);
    }
    if (!data.next) break;
    if (!data.results.length || page >= data.count) throw new Error("Invalid request pagination");
  }
  return { count: requests.size, results: [...requests.values()].slice(0, 3) };
}
