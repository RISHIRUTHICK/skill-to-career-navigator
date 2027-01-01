import { getSessionMarker, getSavedUser } from "./auth";

const API_BASE_URL = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/+$/, "");
const REPORTS_URL = `${API_BASE_URL}/api/assessments/reports`;
const activeSyncs = new Map();

// Compare JSON data without depending on object property order. Do not treat
// a matching timestamp alone as proof that the contents were saved.
function stableJson(value) {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${stableJson(value[key])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

function sameReport(a, b) {
  return validReport(a) && validReport(b) && stableJson(a) === stableJson(b);
}

// Only remove a redundant copy for the verified account. Keep unknown,
// unmatched or concurrently changed data for explicit recovery/review.
function removeConfirmedCache(auth, remote) {
  if (!sameSession(auth)) return;
  const key = reportKey(auth.id);
  const snapshot = localStorage.getItem(key);
  if (!snapshot) return;
  try {
    if (sameReport(JSON.parse(snapshot), remote) && sameSession(auth) &&
        localStorage.getItem(key) === snapshot) localStorage.removeItem(key);
  } catch { /* Retain unreadable or unconfirmed data. */ }
}

function session() {
  try {
    const user = getSavedUser();
    const marker = getSessionMarker();
    return user?.id && marker ? { id: String(user.id), marker } : null;
  } catch {
    return null;
  }
}

function sameSession(auth) {
  const current = session();
  return current?.id === auth.id && current.marker === auth.marker;
}

function reportKey(id) {
  return `skillPathAssessment:${id}`;
}

function pendingPrefix(id) {
  return `skillPathSyncPending:${id}:`;
}

function validReport(report) {
  return Boolean(report && typeof report.recommendedCareer === "string" &&
    Number.isFinite(Date.parse(report.completedAt)) && Array.isArray(report.roadmap));
}

export function queueAssessmentSync(report, userId) {
  const auth = session();
  if (!auth || auth.id !== String(userId) || !validReport(report)) {
    throw new Error("A valid account and career report are required.");
  }
  const serialized = JSON.stringify(report);
  const key = pendingPrefix(auth.id) + report.completedAt;
  const previous = localStorage.getItem(key);
  if (previous && previous !== serialized) throw new Error("A different report is already queued for this timestamp.");
  localStorage.setItem(key, serialized);
  return key;
}

async function request(auth, path, options = {}) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 15000);
  try {
    return await fetch(REPORTS_URL + path, {
      ...options,
      credentials: "include",
      cache: "no-store",
      headers: { "X-SkillPath-Request": "1",
        "X-SkillPath-Session": auth.marker,
        ...(options.body ? { "Content-Type": "application/json" } : {}),
      },
      signal: controller.signal,
    });
  } finally {
    window.clearTimeout(timer);
  }
}

async function performSync(auth) {
  let synced = false;
  let assessmentId = null;
  try {
    const prefix = pendingPrefix(auth.id);
    const keys = Object.keys(localStorage).filter((key) => key.startsWith(prefix)).sort();
    for (const key of keys) {
      if (!sameSession(auth)) return { success: false, synced, reason: "session-changed" };
      const snapshot = localStorage.getItem(key);
      if (!snapshot) continue;
      const report = JSON.parse(snapshot);
      if (!validReport(report) || key !== prefix + report.completedAt) {
        return { success: false, synced, reason: "invalid-local-data" };
      }
      const response = await request(auth, "", {
        method: "POST",
        body: JSON.stringify({ accountId: auth.id, report }),
      });
      if (!sameSession(auth)) return { success: false, synced, reason: "session-changed" };
      if (!response.ok) return { success: false, synced, reason: `http-${response.status}` };
      const data = await response.json();
      if (!data.success || !data.assessmentId || !sameReport(data.assessment, report)) {
        return { success: false, synced, reason: "invalid-response" };
      }
      if (!sameSession(auth)) return { success: false, synced, reason: "session-changed" };
      // A request must not remove data queued or edited after it began.
      if (localStorage.getItem(key) === snapshot) localStorage.removeItem(key);
      removeConfirmedCache(auth, data.assessment);
      assessmentId = data.assessmentId;
      synced = true;
    }
    return { success: true, synced, assessmentId, reason: synced ? "saved" : "nothing-pending" };
  } catch (error) {
    console.warn("Career report sync is still pending:", error.message);
    return { success: false, synced, reason: "sync-failed" };
  }
}

export function syncPendingAssessment() {
  const auth = session();
  if (!auth) return Promise.resolve({ success: false, synced: false, reason: "not-authenticated" });
  const active = activeSyncs.get(auth.id);
  if (active?.marker === auth.marker) return active.promise;
  const entry = { marker: auth.marker };
  entry.promise = performSync(auth).finally(() => {
    if (activeSyncs.get(auth.id) === entry) activeSyncs.delete(auth.id);
  });
  activeSyncs.set(auth.id, entry);
  return entry.promise;
}

// Verify that this particular queue entry was processed, not merely that
// a different in-flight upload completed successfully.
export async function saveCareerReport(report, userId) {
  const auth = session();
  const key = queueAssessmentSync(report, userId);
  await syncPendingAssessment();
  if (!sameSession(auth)) return { success: false };
  if (localStorage.getItem(key) !== null) {
    await syncPendingAssessment();
  }
  return { success: sameSession(auth) && localStorage.getItem(key) === null };
}

// MongoDB is authoritative. An unavailable API is not an empty account.
export async function fetchLatestCareerReport(userId) {
  const auth = session();
  if (!auth || auth.id !== String(userId)) throw new Error("Account verification required.");
  const sync = await syncPendingAssessment();
  if (!sameSession(auth)) throw new Error("Your session changed. Log in again.");
  const response = await request(auth, `/latest?accountId=${encodeURIComponent(auth.id)}`);
  if (!sameSession(auth)) throw new Error("Your session changed. Log in again.");
  const data = await response.json();
  if (!sameSession(auth)) throw new Error("Your session changed. Log in again.");
  let report = null;
  if (response.status === 404 && data?.success === false && data.message === "No career report found.") {
    // A verified account may have no saved report yet.
  } else {
    if (!response.ok) throw new Error("Unable to load your saved report. Please retry.");
    if (!data?.success || !validReport(data.assessment)) throw new Error("Invalid career report response.");
    report = data.assessment;
    removeConfirmedCache(auth, report);
  }
  return {
    report,
    pending: !sync.success || Object.keys(localStorage).some(key => key.startsWith(pendingPrefix(auth.id))),
    unconfirmedCache: localStorage.getItem(reportKey(auth.id)) !== null,
  };
}
