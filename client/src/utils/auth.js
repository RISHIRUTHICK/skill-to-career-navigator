const API_BASE_URL = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/+$/, "");
const SESSION_TIMEOUT_MS = 15000;
let logoutInProgress = false;

// Migration: never use or transmit a JWT left by an older frontend.
localStorage.removeItem("skillPathAuthToken");
export function getSessionMarker() {
  return localStorage.getItem("skillPathSessionMarker");
}
export function getSavedUser() {
  try {
    const user = JSON.parse(localStorage.getItem("skillPathUser") || "null");
    return user?.id ? user : null;
  } catch { return null; }
}
export function hasAuthSession() {
  return Boolean(getSessionMarker() && getSavedUser()?.id);
}
export function clearAuthSession() {
  localStorage.removeItem("skillPathSessionMarker");
  localStorage.removeItem("skillPathAuthToken");
  localStorage.removeItem("skillPathUser");
}
function failedSession(reason, message, offline = false) {
  return { success: false, user: null, offline, reason, message };
}
export async function verifyAuthSession() {
  const marker = getSessionMarker();
  const id = getSavedUser()?.id;
  if (!marker || !id) return failedSession("missing-session", "Please log in again.");
  const sameSession = () => getSessionMarker() === marker && String(getSavedUser()?.id) === String(id);
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), SESSION_TIMEOUT_MS);
  try {
    const response = await fetch(`${API_BASE_URL}/api/auth/me`, {
      credentials: "include", headers: { "X-SkillPath-Request": "1", "X-SkillPath-Session": marker },
      cache: "no-store", signal: controller.signal,
    });
    if (!sameSession()) return failedSession("session-changed", "Your session changed. Please verify again.");
    if ([401, 403, 404].includes(response.status)) {
      clearAuthSession();
      return failedSession("authentication-expired", "Please log in again.");
    }
    if (!response.ok) return failedSession("server-unavailable", "Unable to verify your account. Please retry.", true);
    const data = await response.json();
    if (!sameSession()) return failedSession("session-changed", "Your session changed. Please verify again.");
    if (data?.success !== true || !data.user?.id) return failedSession("invalid-response", "Invalid authentication response.");
    if (String(data.user.id) !== String(id)) {
      clearAuthSession();
      return failedSession("account-mismatch", "Account verification failed.");
    }
    localStorage.setItem("skillPathUser", JSON.stringify(data.user));
    return { success: true, user: data.user, offline: false, reason: "verified" };
  } catch (error) {
    return failedSession(error?.name === "AbortError" ? "request-timeout" : "network-unavailable", "Unable to verify your account. Please retry.", true);
  } finally { window.clearTimeout(timeout); }
}
export async function logoutUser() {
  if (logoutInProgress) return;
  logoutInProgress = true;
  const marker = getSessionMarker();
  clearAuthSession();
  let revoked = !marker;
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 5000);
  try {
    if (marker) {
      const response = await fetch(`${API_BASE_URL}/api/auth/logout`, {
        method: "POST", credentials: "include", headers: { "X-SkillPath-Request": "1", "X-SkillPath-Session": marker, "Content-Type": "application/json" },
        body: "{}", cache: "no-store", signal: controller.signal, keepalive: true,
      });
      revoked = response.ok && (await response.json())?.success === true;
    }
  } catch { /* The browser marker is cleared; the server may still have a session. */ }
  finally {
    window.clearTimeout(timeout);
    logoutInProgress = false;
    if (!getSessionMarker()) {
      if (!revoked) window.alert("Local sign-in data was cleared, but server logout could not be confirmed. Reconnect and change your password if you need to revoke all previous sessions.");
      window.location.replace("/login");
    }
  }
}
