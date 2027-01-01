import { useEffect, useRef, useState } from "react";
import { Sparkles, BookOpen } from "lucide-react";
import { getSessionMarker, getSavedUser } from "../utils/auth";

const API = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/+$/, "");
const examples = [
  ["web", "Web Development"],
  ["data", "Data Science & AI"],
  ["design", "UI/UX Design"],
];
function strings(value) {
  return Array.isArray(value) ? [...new Set(value.filter((item) => typeof item === "string" && item.trim()))] : [];
}

function CareerGuidance({ report, accountId }) {
  const [example, setExample] = useState("web");
  const [guidance, setGuidance] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const request = useRef(null);

  useEffect(() => () => request.current?.abort(), []);

  const matched = strings(report?.matchedSkills);
  const missing = strings(report?.missingSkills);
  const projects = strings(report?.projects);
  const career = report?.recommendedCareer || "Career Exploration";
  const nextSkills = missing.slice(0, 3);

  async function generateDemo() {
    if (request.current) return;
    const marker = getSessionMarker();
    const user = getSavedUser();
    if (!marker || String(user?.id) !== accountId) {
      setMessage("Your session changed. Please log in again.");
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 40000);
    setLoading(true);
    setMessage("");
    setGuidance("");
    try {
      const response = await fetch(`${API}/api/assessments/reports/guidance/demo`, {
        method: "POST",
        credentials: "include",
        headers: { "X-SkillPath-Request": "1", "X-SkillPath-Session": marker, "Content-Type": "application/json" },
        body: JSON.stringify({ accountId, example, confirmDemo: true }),
        signal: controller.signal,
        cache: "no-store",
      });
      const data = await response.json();
      if (String(getSavedUser()?.id) !== accountId || getSessionMarker() !== marker) {
        throw new Error("Your session changed. Please log in again.");
      }
      if (!response.ok || data?.success !== true || data.source !== "ai-demo" || typeof data.guidance !== "string") {
        throw new Error(typeof data?.message === "string" ? data.message : "AI demo is unavailable.");
      }
      setGuidance(data.guidance);
    } catch (error) {
      setMessage(error?.name === "AbortError" ? "The request ended or timed out. Please retry." : error.message || "AI demo is unavailable.");
    } finally {
      window.clearTimeout(timeout);
      request.current = null;
      setLoading(false);
    }
  }

  return (
    <div className="question-card" style={{ marginBottom: "24px" }}>
      <div className="question-number"><BookOpen size={18} /> CAREER GUIDANCE</div>
      <h2>Your next learning steps</h2>
      <p className="question-description">Personalized from your saved assessment, not an AI prediction.</p>
      <div className="result-section">
        <h3>{career}</h3>
        <p>{matched.length ? `Build on your selected skills: ${matched.join(", ")}.` : "Start with a beginner-friendly foundation at your own pace."}</p>
        <div className="roadmap-list">
          {nextSkills.map((skill, index) => (
            <div className="roadmap-item" key={skill}>
              <span className="roadmap-number">{index + 1}</span>
              <div><strong>Practice {skill}</strong><p>Use a recommended learning resource and try a small exercise.</p></div>
            </div>
          ))}
          {nextSkills.length === 0 && <p>{report.skillMatch === null ? "Explore introductory topics to decide which direction interests you." : "Try applying your selected starter skills in a practical project."}</p>}
          {projects.length > 0 && <div className="roadmap-item"><div><strong>Project idea: {projects[0]}</strong><p>Build a small first version and improve it as you learn.</p></div></div>}
        </div>
        <p className="question-description">These suggestions are a starting point, not a guarantee of job readiness or career success.</p>
      </div>
      <div className="result-section">
        <h3><Sparkles size={18} /> Optional AI career guidance demo</h3>
        <p className="question-description">Choose a fictional example. If the server enables this demo, pressing Generate sends only the selected prewritten fictional profile to OpenAI, not your name, email, assessment or progress. AI output can be inaccurate.</p>
        <label htmlFor="guidance-example">Fictional career example</label>
        <select id="guidance-example" value={example} disabled={loading} onChange={(event) => { setExample(event.target.value); setGuidance(""); setMessage(""); }} style={{ display: "block", margin: "12px auto", maxWidth: "100%", padding: "10px", background: "#191b2c", color: "#fff", border: "1px solid #6b5ca5", borderRadius: "8px" }}>
          {examples.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
        <button type="button" className="continue-button" disabled={loading} onClick={generateDemo}>
          <Sparkles size={17} /> {loading ? "Generating..." : "Generate fictional AI example"}
        </button>
        {message && <p role="status" className="question-description">{message}</p>}
        {guidance && <div className="roadmap-item" role="status" style={{ marginTop: "16px" }}><div style={{ minWidth: 0 }}><strong>AI-generated fictional example</strong><p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{guidance}</p></div></div>}
      </div>
    </div>
  );
}
export default CareerGuidance;
