import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Trophy } from "lucide-react";
import { getSessionMarker, getSavedUser } from "../utils/auth";
import { syncPendingAssessment } from "../utils/syncAssessment";

const API_BASE_URL = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/+$/, "");

function getSession() {
  try {
    const user = getSavedUser();
    const marker = getSessionMarker();
    return user?.id && marker ? { id: String(user.id), marker } : null;
  } catch {
    return null;
  }
}

function sameSession(session) {
  const current = getSession();
  return Boolean(session && current?.id === session.id && current.marker === session.marker);
}

async function requestProgress(session, reportId, operation) {
  if (!sameSession(session)) throw new Error("Your session changed. Log in again.");
  const url = `${API_BASE_URL}/api/assessments/reports/${encodeURIComponent(reportId)}/progress`;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(operation ? url : `${url}?accountId=${encodeURIComponent(session.id)}`, {
      method: operation ? "PUT" : "GET",
      credentials: "include",
      headers: { "X-SkillPath-Request": "1",
        "X-SkillPath-Session": session.marker,
        ...(operation ? { "Content-Type": "application/json" } : {}),
      },
      ...(operation ? { body: JSON.stringify({ accountId: session.id, ...operation }) } : {}),
      cache: "no-store",
      signal: controller.signal,
    });
    if (!sameSession(session)) throw new Error("Your session changed. Log in again.");
    if (response.status === 401 || response.status === 403) throw new Error("Your account could not be verified. Log in again.");
    if (response.status === 404) throw new Error("Your career report is not available on the server yet. Retry after it synchronizes.");
    if (!response.ok) throw new Error("The server could not confirm your progress. Retry to reload it.");
    const data = await response.json();
    if (!sameSession(session)) throw new Error("Your session changed. Log in again.");
    if (!data.success || data.reportId !== reportId || !Array.isArray(data.completedSteps) ||
        !data.completedSteps.every(Number.isInteger)) throw new Error("Invalid progress response. Retry to reload it.");
    return [...new Set(data.completedSteps)];
  } finally {
    window.clearTimeout(timer);
  }
}

function readableError(error) {
  if (error?.name === "AbortError" || error instanceof TypeError) {
    return "The backend is unavailable. Reconnect and retry. Your progress has not been confirmed.";
  }
  return error?.message || "Unable to synchronize learning progress.";
}

function ProgressTracker({ tasks, reportId }) {
  const [session] = useState(getSession);
  const [completed, setCompleted] = useState([]);
  const [status, setStatus] = useState("loading");
  const [message, setMessage] = useState("");
  const [reload, setReload] = useState(0);
  const busy = useRef(false);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        if (!sameSession(session)) throw new Error("Log in to load your learning progress.");
        // Wait for the existing report upload, including a newly generated report.
        await syncPendingAssessment();
        if (!active) return;
        const steps = await requestProgress(session, reportId);
        if (active) {
          setCompleted(steps);
          setMessage("");
          setStatus("ready");
        }
      } catch (error) {
        if (active) {
          setMessage(readableError(error));
          setStatus("error");
        }
      }
    }
    void load();
    return () => { active = false; };
  }, [reportId, reload, session]);

  const completedCount = tasks.filter((task) => completed.includes(task.step)).length;
  const progress = Math.round((completedCount / tasks.length) * 100);
  const editable = status === "ready";

  async function update(operation) {
    if (!editable || busy.current) return;
    busy.current = true;
    setStatus("saving");
    setMessage("");
    try {
      const steps = await requestProgress(session, reportId, operation);
      if (mounted.current) {
        setCompleted(steps);
        setStatus("ready");
      }
    } catch (error) {
      if (mounted.current) {
        setMessage(readableError(error));
        setStatus("error");
      }
    } finally {
      busy.current = false;
    }
  }

  function refresh() {
    if (busy.current || status === "loading" || status === "saving") return;
    setStatus("loading");
    setMessage("");
    setReload((previous) => previous + 1);
  }

  return (
    <div className="result-section">
      <h3>Track your learning progress</h3>
      <p className="question-description" role="status">
        {status === "loading" ? "Loading saved progress…" :
          status === "saving" ? "Saving to MongoDB…" :
          status === "ready" ? "Progress synchronized with your account." : message}
      </p>
      <div className="result-score">{status === "loading" || status === "error" ? "—" : `${progress}%`}</div>
      <p className="question-description">
        {status === "loading" || status === "error" ? "Progress is not currently verified." : `${completedCount} of ${tasks.length} tasks completed`}
      </p>
      {(status === "ready" || status === "saving") && (
        <div className="assessment-progress" role="progressbar" aria-label="Learning progress" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
          <div className="assessment-progress-fill" style={{ width: `${progress}%` }} />
        </div>
      )}
      <div className="roadmap-list">
        {tasks.map((task) => {
          const isCompleted = completed.includes(task.step);
          return (
            <label key={task.step} className="roadmap-item" style={{ cursor: editable ? "pointer" : "default" }}>
              <input type="checkbox" checked={isCompleted} disabled={!editable}
                onChange={(event) => void update({ action: event.target.checked ? "complete" : "uncomplete", step: task.step })}
                style={{ width: "20px", height: "20px", accentColor: "#9172ff", flexShrink: 0 }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <strong style={{ textDecoration: isCompleted ? "line-through" : "none" }}>{task.title}</strong>
                <p>{task.description}</p>
              </div>
              {isCompleted && <CheckCircle2 size={22} color="#6ee7b7" />}
            </label>
          );
        })}
      </div>
      {status === "ready" && progress === 100 && (
        <div className="assessment-tip">
          <strong><Trophy size={20} /> Congratulations!</strong>
          <span>You have completed your learning roadmap.</span>
        </div>
      )}
      <div className="question-footer" style={{ flexWrap: "wrap", gap: "12px" }}>
        <button type="button" className="summary-edit" onClick={refresh} disabled={status === "loading" || status === "saving"}>
          {status === "error" ? "Retry Sync" : "Refresh Progress"}
        </button>
        <button type="button" className="summary-edit" disabled={!editable || completedCount === 0}
          onClick={() => { if (window.confirm("Reset all completed tasks for this report?")) void update({ action: "reset" }); }}>
          Reset Progress
        </button>
      </div>
    </div>
  );
}

export default function LearningProgress({ roadmap = [], reportId }) {
  const tasks = Array.isArray(roadmap) ? roadmap : [];
  if (!tasks.length || !reportId) return null;
  const accountId = getSession()?.id || "signed-out";
  return <ProgressTracker key={`${accountId}:${reportId}`} tasks={tasks} reportId={reportId} />;
}
