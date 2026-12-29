import { api } from "./api.js";

const oauthErrors = {
  not_configured: "42 sign-in is not configured yet. Use your username and password.",
  denied: "42 sign-in was cancelled. You can try again.",
  invalid_state: "Your 42 sign-in request expired. Please try again.",
  account_conflict: "An account already uses this username or email. Sign in with your password or contact an administrator.",
  inactive_account: "This account is inactive. Contact an administrator.",
};
export function consumeOAuthCallback(location, history) {
  if (!location.hash.startsWith("#oauth")) return null;
  const params = new URLSearchParams(location.hash.startsWith("#oauth?") ? location.hash.slice(7) : "");
  // Remove credentials before any API call, rendering or further navigation.
  history.replaceState(null, "", location.pathname + location.search + "#login");
  if (params.has("error")) return { error: oauthErrors[params.get("error")] || "42 sign-in failed. Please try again." };
  const access = params.get("access"), refresh = params.get("refresh");
  if (!access || !refresh) return { error: "42 sign-in failed. Please try again." };
  return { tokens: { access, refresh } };
}

// React StrictMode runs effects twice in development. Consume a callback and
// validate its credentials only once, sharing the result between subscribers.
let initialization;
export function initializeSession() {
  if (!initialization) {
    const callback = consumeOAuthCallback(window.location, window.history);
    initialization = (async () => {
      if (callback?.error) return { error: callback.error, oauth: true };
      try {
        const user = callback ? await api.loginWithTokens(callback.tokens) : await api.me();
        return { user, oauth: Boolean(callback) };
      } catch {
        return callback ? { error: "42 sign-in failed. Please try again.", oauth: true } : {};
      }
    })();
  }
  return initialization;
}
