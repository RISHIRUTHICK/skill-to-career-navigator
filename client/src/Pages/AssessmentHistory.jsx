import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, History, CheckCircle2 } from "lucide-react";
import { getSavedUser, getSessionMarker } from "../utils/auth";
import "../App.css";

const API = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/+$/, "");

function sessionNow() {
  try {
    const user = getSavedUser();
    const marker = getSessionMarker();
    return user?.id && marker ? { id: String(user.id), marker } : null;
  } catch { return null; }
}
function sameSession(session) {
  const current = sessionNow();
  return Boolean(session && current?.id === session.id && current.marker === session.marker);
}
function dateLabel(value) {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toLocaleString() : "Unknown date";
}
function list(value) { return Array.isArray(value) ? value : []; }
function score(value) { return Number.isInteger(value) && value >= 0 && value <= 100 ? value : null; }

async function loadPage(session, before, signal) {
  if (!sameSession(session)) throw new Error("Your session changed. Please log in again.");
  const query = new URLSearchParams({ accountId: session.id });
  if (before) query.set("before", before);
  const response = await fetch(`${API}/api/assessments/reports/history?${query}`, {
    credentials: "include",
    headers: { "X-SkillPath-Request": "1", "X-SkillPath-Session": session.marker }, cache: "no-store", signal,
  });
  if (!sameSession(session)) throw new Error("Your session changed. Please log in again.");
  if (response.status === 401 || response.status === 403) throw new Error("Your account could not be verified. Please log in again.");
  if (!response.ok) throw new Error("Unable to load assessment history. Please retry.");
  const data = await response.json();
  if (!sameSession(session)) throw new Error("Your session changed. Please log in again.");
  if (!data?.success || !Array.isArray(data.reports) ||
      !data.reports.every((entry) => typeof entry?.reportId === "string" &&
        entry.report?.completedAt === entry.reportId && Array.isArray(entry.report.roadmap)) ||
      (data.nextCursor !== null && typeof data.nextCursor !== "string")) {
    throw new Error("Invalid history response. Please retry.");
  }
  return data;
}

// Compare only saved scores for the same career path.
function skillTrend(reports, career) {
  return reports
    .filter((entry) => entry.report.recommendedCareer === career &&
      score(entry.report.skillMatch) !== null && Number.isFinite(Date.parse(entry.reportId)))
    .map((entry) => ({ id: entry.reportId, time: Date.parse(entry.reportId), score: entry.report.skillMatch }))
    .sort((a, b) => a.time - b.time);
}

function SkillDevelopmentGraph({ reports, selected, hasOlder }) {
  const career = selected.report.recommendedCareer;
  const points = skillTrend(reports, career);
  const width = 640;
  const left = 55;
  const right = 610;
  const top = 25;
  const bottom = 195;
  const x = (index) => points.length === 1 ? (left + right) / 2 : left + index * (right - left) / (points.length - 1);
  const y = (value) => bottom - (bottom - top) * value / 100;
  const first = points[0];
  const last = points[points.length - 1];
  const delta = points.length > 1 ? last.score - first.score : null;
  const labels = points.length <= 7 ? points.map((_, index) => index) : [0, Math.floor((points.length - 1) / 2), points.length - 1];

  return (
    <section className="question-card" style={{ marginBottom: "24px" }} aria-labelledby="skill-development-title">
      <h2 id="skill-development-title">Skill development</h2>
      <p className="question-description">{career} · Weighted starter-skill match</p>
      {points.length === 0 ? (
        <p>No comparable numeric scores are available for this career yet.</p>
      ) : (
        <>
          <p>{points.length} saved {points.length === 1 ? "assessment" : "assessments"} with a score · Latest match: <strong>{last.score}%</strong></p>
          {delta !== null && <p>Change from earliest loaded report: <strong>{delta > 0 ? "+" : ""}{delta} percentage points</strong></p>}
          <div style={{ overflowX: "auto", margin: "16px 0" }}>
            <svg viewBox={`0 0 ${width} 240`} role="img" aria-labelledby="skill-trend-svg-title skill-trend-svg-desc" style={{ display: "block", width: "100%", minWidth: "420px", height: "auto", background: "#10121c", borderRadius: "12px" }}>
              <title id="skill-trend-svg-title">Weighted skill-match scores for {career}</title>
              <desc id="skill-trend-svg-desc">{points.length} saved scores in assessment order. {delta === null ? "One score is shown." : `First score ${first.score} percent, latest score ${last.score} percent.`} All scores are also listed below the chart.</desc>
              {[0, 25, 50, 75, 100].map((tick) => (
                <g key={tick}>
                  <line x1={left} x2={right} y1={y(tick)} y2={y(tick)} stroke="#454154" strokeDasharray="4 4" />
                  <text x={left - 9} y={y(tick) + 4} textAnchor="end" fontSize="12" fill="#ddd6e9">{tick}%</text>
                </g>
              ))}
              {points.length > 1 && <polyline points={points.map((point, index) => `${x(index)},${y(point.score)}`).join(" ")} fill="none" stroke="#a78bfa" strokeWidth="3" strokeLinejoin="round" />}
              {points.map((point, index) => (
                <g key={point.id}>
                  <circle cx={x(index)} cy={y(point.score)} r={point.id === selected.reportId ? 6 : 4} fill={point.id === selected.reportId ? "#f4edff" : "#a78bfa"} stroke="#7c3aed" strokeWidth="1.5"><title>{dateLabel(point.id)}: {point.score}%</title></circle>
                  {labels.includes(index) && <text x={x(index)} y={y(point.score) - 10} fill="#ede9fe" fontSize="12" textAnchor="middle">{point.score}%</text>}
                </g>
              ))}
              {labels.map((index) => <text key={index} x={x(index)} y={bottom + 19} fontSize="11" fill="#ddd6e9" textAnchor="middle">#{index + 1}</text>)}
              <text x={(left + right) / 2} y={bottom + 37} fontSize="11" fill="#ddd6e9" textAnchor="middle">Assessment order (oldest to newest)</text>
            </svg>
          </div>
          {points.length === 1 && <p className="question-description">Complete another assessment for this career to see a trend line.</p>}
          <details style={{ textAlign: "left" }}>
            <summary style={{ cursor: "pointer" }}>View graph data</summary>
            <ol style={{ paddingLeft: "24px" }}>{points.map((point) => <li key={point.id}>{dateLabel(point.id)} — {point.score}%</li>)}</ol>
          </details>
        </>
      )}
      <p className="question-description">The graph compares self-reported starter skills, not job readiness. Scores may change if scoring rules change. {hasOlder ? "Load older reports to extend the graph." : "Only loaded reports are included."}</p>
    </section>
  );
}

function ReportDetails({ entry, older }) {
  const report = entry.report;
  const tasks = list(report.roadmap);
  const completed = new Set(list(entry.completedSteps));
  const count = tasks.filter((task) => completed.has(task.step)).length;
  const progress = tasks.length ? Math.round(count / tasks.length * 100) : 0;
  const previousScore = score(older?.report.skillMatch);
  const currentScore = score(report.skillMatch);
  const delta = older && previousScore !== null && currentScore !== null ? currentScore - previousScore : null;
  const added = older ? list(report.technicalSkills).filter((skill) => !list(older.report.technicalSkills).includes(skill)) : [];
  return (
    <div className="question-card">
      <div className="question-number">SAVED CAREER REPORT</div>
      <h2>{report.recommendedCareer}</h2>
      <p className="question-description">{dateLabel(entry.reportId)}</p>
      <div className="result-score">{currentScore === null ? "N/A" : `${currentScore}%`}</div>
      <p className="question-description">Weighted starter-skill match — not a job-readiness score.</p>
      <div className="result-section">
        <h3>Compare skill development</h3>
        {delta !== null ? (
          <>
            <p>Earlier report: {dateLabel(older.reportId)}</p>
            <p>{previousScore}% → {currentScore}% ({delta > 0 ? "+" : ""}{delta} percentage points)</p>
            <p>Newly selected skills: {added.length ? added.join(", ") : "None"}</p>
            <p className="question-description">Comparison uses the nearest earlier loaded report for the same career. Scores reflect self-reported skills and may change if the scoring rules change.</p>
          </>
        ) : <p className="question-description">No earlier comparable report is loaded. Complete another assessment for the same career, or load older reports.</p>}
      </div>
      <div className="result-section">
        <h3>Skills to develop</h3>
        <div className="result-tags">{list(report.missingSkills).map((skill) => <span key={skill} className="result-tag missing">{skill}</span>)}</div>
        {!list(report.missingSkills).length && <p>No missing starter skills listed.</p>}
      </div>
      <div className="result-section">
        <h3>Saved learning roadmap</h3>
        <p>{count} of {tasks.length} tasks completed · {progress}%</p>
        <div className="assessment-progress" role="progressbar" aria-label="Saved learning progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
          <div className="assessment-progress-fill" style={{ width: `${progress}%` }} />
        </div>
        <div className="roadmap-list">{tasks.map((task) => (
          <div className="roadmap-item" key={task.step}>
            <span className="roadmap-number">{completed.has(task.step) ? <CheckCircle2 size={16} /> : task.step}</span>
            <div><strong>{task.title}</strong><p>{task.description}</p><p>{completed.has(task.step) ? "Completed" : "Not completed"}</p></div>
          </div>
        ))}</div>
      </div>
      <div className="result-section">
        <h3>Recommended projects</h3>
        {list(report.projects).length ? <div className="roadmap-list">{report.projects.map((project) => <div key={project} className="roadmap-item">{project}</div>)}</div> : <p>No projects listed.</p>}
      </div>
    </div>
  );
}

function AssessmentHistory() {
  const [session] = useState(sessionNow);
  const [reports, setReports] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [cursor, setCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [request, setRequest] = useState({ before: null });
  const lock = useRef(false);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 15000);
    lock.current = true;
    async function run() {
      try {
        const data = await loadPage(session, request.before, controller.signal);
        if (!active) return;
        setReports((old) => request.before ? [...new Map([...old, ...data.reports].map((entry) => [entry.reportId, entry])).values()] : data.reports);
        setSelectedId((old) => request.before ? old : data.reports[0]?.reportId ?? null);
        setCursor(data.nextCursor);
        setError("");
      } catch (err) {
        if (active) setError(err?.name === "AbortError" || err instanceof TypeError ? "The backend is unavailable. Please retry." : err.message);
      } finally {
        if (active) { lock.current = false; setLoading(false); }
        window.clearTimeout(timer);
      }
    }
    void run();
    return () => { active = false; controller.abort(); window.clearTimeout(timer); };
  }, [session, request]);

  function reload(before = null) {
    if (lock.current) return;
    lock.current = true;
    setLoading(true);
    setError("");
    setRequest({ before });
  }

  const selected = reports.find((entry) => entry.reportId === selectedId);
  const older = selected && reports.find((entry) => entry.reportId < selected.reportId && entry.report.recommendedCareer === selected.report.recommendedCareer && score(entry.report.skillMatch) !== null);
  return (
    <div className="dashboard-page">
      <div className="dashboard-container">
        <div className="dashboard-topbar">
          <button type="button" className="back-button" onClick={() => window.location.assign("/dashboard")}><ArrowLeft size={17} /> Dashboard</button>
          <button type="button" className="dashboard-retake-button" disabled={loading} onClick={() => reload()}>Refresh History</button>
        </div>
        <div className="dashboard-header">
          <div className="dashboard-header-icon"><History size={25} /></div>
          <span className="dashboard-label">ASSESSMENT HISTORY</span>
          <h1>Your career journey over time.</h1>
          <p>Review reports saved to your account. Older reports are read-only and do not replace your current dashboard.</p>
        </div>
        {!sameSession(session) ? <p role="alert">Your session changed. <a href="/login">Log in again</a>.</p> : <>
          {loading && <p role="status">Loading saved assessments...</p>}
          {error && <div role="alert" className="question-card"><p>{error}</p><button type="button" className="summary-edit" disabled={loading} onClick={() => reload(request.before)}>Retry</button></div>}
          {!loading && !error && !reports.length && <div className="question-card"><h2>No saved assessments yet</h2><p>Complete and synchronize an assessment to start your history.</p><a href="/assessment" className="continue-button" style={{ display: "inline-flex", textDecoration: "none" }}>Start Assessment <ArrowRight size={18} /></a></div>}
          {selected && <SkillDevelopmentGraph reports={reports} selected={selected} hasOlder={Boolean(cursor)} />}
          {reports.length > 0 && <div className="question-card" style={{ marginBottom: "24px" }}>
            <h2>Saved reports ({reports.length} loaded)</h2>
            <div className="assessment-summary">{reports.map((entry) => (
              <div className="summary-row" key={entry.reportId}>
                <div><span className="summary-label">{dateLabel(entry.reportId)}</span><strong>{entry.report.recommendedCareer}</strong><p>{score(entry.report.skillMatch) === null ? "No score" : `${entry.report.skillMatch}% weighted match`}</p></div>
                <button type="button" className="summary-edit" aria-pressed={entry.reportId === selectedId} onClick={() => setSelectedId(entry.reportId)}>{entry.reportId === selectedId ? "Viewing" : "View report"}</button>
              </div>
            ))}</div>
            {cursor && <button type="button" className="continue-button" disabled={loading} onClick={() => reload(cursor)}>Load older reports <ArrowRight size={18} /></button>}
          </div>}
          {selected && <ReportDetails entry={selected} older={older} />}
        </>}
      </div>
    </div>
  );
}

export default AssessmentHistory;
