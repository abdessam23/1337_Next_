const validIds = values => Array.isArray(values) ? [...new Set(values.filter(value => Number.isSafeInteger(value) && value > 0))] : [];
export function readOfferPreferences(storage, key) {
  try {
    const value = JSON.parse(storage.getItem(key));
    return { saved: validIds(value?.saved), hidden: validIds(value?.hidden) };
  } catch { return { saved: [], hidden: [] }; }
}
export function toggleOfferPreference(current, kind, id) {
  if (!["saved", "hidden"].includes(kind) || !Number.isSafeInteger(id) || id <= 0) return current;
  return { ...current, [kind]: current[kind].includes(id) ? current[kind].filter(value => value !== id) : [...current[kind], id] };
}
export function filterOpportunities(offers, query, preferences, savedOnly) {
  const needle = query.trim().toLocaleLowerCase();
  return offers.filter(offer => (savedOnly ? preferences.saved.includes(offer.id) : !preferences.hidden.includes(offer.id)) &&
    [offer.title, offer.company, offer.description, offer.location].join(" ").toLocaleLowerCase().includes(needle));
}
