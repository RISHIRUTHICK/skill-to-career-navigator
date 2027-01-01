import { useEffect, useState } from "react";
import { getSessionMarker, getSavedUser } from "../utils/auth";

const API = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/+$/, "");

export default function ProtectedRoute({ children }) {
  const [state, setState] = useState("checking");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 15000);
    const reloadOnSessionChange = (event) => {
      if (event.key === null || event.key === "skillPathSessionMarker") {
        window.location.reload();
      } else if (event.key === "skillPathUser") {
        try {
          if (JSON.parse(event.oldValue)?.id !== JSON.parse(event.newValue)?.id) window.location.reload();
        } catch { window.location.reload(); }
      }
    };
    window.addEventListener("storage", reloadOnSessionChange);
    const checkRestoredPage = (event) => { if (event.persisted) window.location.reload(); };
    window.addEventListener("pageshow", checkRestoredPage);
    async function check() {
      try {
        const marker = getSessionMarker();
        const id = getSavedUser()?.id;
        if (!marker || !id) { window.location.replace("/login"); return; }
        const response = await fetch(`${API}/api/auth/me`, {
          credentials: "include",
          headers: { "X-SkillPath-Request": "1", "X-SkillPath-Session": marker },
          cache: "no-store", signal: controller.signal,
        });
        if (!active) return;
        if (response.status === 401 || response.status === 403 || response.status === 404) {
          // Remove only the rejected session, never a newer login from another tab.
          if (getSessionMarker() === marker && String(getSavedUser()?.id) === String(id)) {
            localStorage.removeItem("skillPathSessionMarker");
            localStorage.removeItem("skillPathUser");
          }
          window.location.replace("/login"); return;
        }
        if (!response.ok) throw new Error("Session verification unavailable");
        const data = await response.json();
        if (!active) return;
        if (!data.success || String(data.user?.id) !== String(id) ||
            getSessionMarker() !== marker || String(getSavedUser()?.id) !== String(id)) {
          setState("mismatch"); return;
        }
        setState("verified");
      } catch {
        if (active) setState("unavailable");
      } finally { window.clearTimeout(timeout); }
    }
    void check();
    return () => {
      active = false;
      controller.abort();
      window.clearTimeout(timeout);
      window.removeEventListener("storage", reloadOnSessionChange);
      window.removeEventListener("pageshow", checkRestoredPage);
    };
  }, [attempt]);

  if (state === "verified") return children;
  return <div className="dashboard-page"><div className="dashboard-container"><div className="dashboard-empty" role="status">
    <h1>{state === "checking" ? "Verifying your account…" : "Account verification required"}</h1>
    {state !== "checking" && <><p>{state === "mismatch" ? "The saved session does not match your account. Please log in again." : "Start the SkillPath backend and retry. Your private dashboard cannot be opened without verification."}</p>
    <button type="button" className="dashboard-retake-button" onClick={() => { setState("checking"); setAttempt(n => n + 1); }}>Retry</button>
    <button type="button" className="dashboard-retake-button" onClick={() => window.location.replace("/login")}>Log in</button></>}
  </div></div></div>;
}
