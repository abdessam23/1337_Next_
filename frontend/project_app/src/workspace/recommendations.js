const states = ["ready", "cv_required", "processing"];

export function readRecommendations(data) {
  if (!data || !Array.isArray(data.matches) || (data.status && !states.includes(data.status))) {
    throw new Error("Unexpected recommendations response");
  }
  const seen = new Set();
  const matches = data.matches.filter(match => {
    if (!Number.isSafeInteger(match?.offer_id) || match.offer_id <= 0 ||
        !Number.isFinite(match.score) || seen.has(match.offer_id)) return false;
    seen.add(match.offer_id);
    return true;
  }).sort((a, b) => b.score - a.score);
  const status = data.status || "ready";
  return { status, matches: status === "ready" ? matches : [] };
}

// Join against the public feed: IDs never substitute for an available offer.
// The backend's UTC deadline includes the whole calendar day.
export function recommendedOffers(offers, matches, today = new Date().toISOString().slice(0, 10)) {
  const available = new Map(offers.filter(offer => offer.status === "PUBLISHED" &&
    (!offer.deadline || offer.deadline >= today)).map(offer => [offer.id, offer]));
  return matches.map(match => available.get(match.offer_id)).filter(Boolean);
}
