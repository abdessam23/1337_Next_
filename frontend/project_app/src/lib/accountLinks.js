// Support current backend email URLs and equivalent hash links.
export function readAccountLink(location) {
  const hash = location.hash?.slice(1) || "";
  const candidate = /^(reset-password|verify-email|reject-email)(\/|$)/.test(hash) ? hash : location.pathname;
  const parts = (candidate || "").replace(/^\/+|\/+$/g, "").split("/");
  if (!["reset-password", "verify-email", "reject-email"].includes(parts[0])) return null;
  const valid = parts.length === 3 && /^[A-Za-z0-9_-]+$/.test(parts[1]) && /^[A-Za-z0-9_-]+$/.test(parts[2]);
  return { action: parts[0], uid: valid ? parts[1] : "", token: valid ? parts[2] : "", valid };
}
