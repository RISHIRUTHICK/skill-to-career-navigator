
import { Target, BookOpen, FolderCode, ArrowRight, CheckCircle2, Compass } from "lucide-react";
import LearningProgress from "./LearningProgress.jsx";
import { getLearningResources } from "../data/learningResources.js";

function EmptyReport() {
  return (
    <div className="question-card sp-empty-report">
      <div className="assessment-badge"><Compass size={24} aria-hidden="true" /></div>
      <h2>Discover your career path</h2>
      <p className="question-description">Complete your career assessment to receive personalized recommendations, learning resources and a career roadmap.</p>
      <a href="/assessment" className="continue-button">Start Assessment <ArrowRight size={18} aria-hidden="true" /></a>
    </div>
  );
}

function CareerDashboardPanel({ report = null, activeView = "overview", onViewChange }) {
  const matchedSkills = Array.isArray(report?.matchedSkills) ? report.matchedSkills : [];
  const missingSkills = Array.isArray(report?.missingSkills) ? report.missingSkills : [];
  const projects = Array.isArray(report?.projects) ? report.projects : [];
  const roadmap = Array.isArray(report?.roadmap) ? report.roadmap : [];
  const skillMatch = Number.isFinite(report?.skillMatch) ? Math.max(0, Math.min(100, report.skillMatch)) : null;
  const resources = report ? getLearningResources(skillMatch === null ? ["Python", "HTML / CSS", "SQL"] : missingSkills) : [];
  const stats = [
    { icon: Target, label: "Weighted skill match", value: skillMatch === null ? "N/A" : `${skillMatch}%` },
    { icon: CheckCircle2, label: "Matching skills", value: matchedSkills.length },
    { icon: BookOpen, label: "Skills to develop", value: missingSkills.length },
    { icon: FolderCode, label: "Recommended projects", value: projects.length },
  ];

  return (
    <div className="career-dashboard-panel" hidden={activeView !== "overview" && activeView !== "roadmap"}>
      <section id="sp-view-overview" className="sp-view" hidden={activeView !== "overview"} aria-labelledby="sp-overview-title">
        <div className="sp-section-heading"><p className="sp-kicker">YOUR ASSESSMENT</p><h2 id="sp-overview-title">Career overview</h2><p>Understand your selected skills and recommended career direction.</p></div>
        {!report ? <EmptyReport /> : <>
          <div className="sp-stat-grid">
            {stats.map(({ icon: Icon, label, value }) => (
              <div className="sp-stat" key={label}>
                <span className="sp-stat-icon"><Icon size={21} aria-hidden="true" /></span>
                <p>{label}</p><strong>{value}</strong>
              </div>
            ))}
          </div>
          <article className="question-card sp-career-summary">
            <div className="sp-career-intro">
              <div><p className="sp-kicker">YOUR RECOMMENDED CAREER</p><h2>{report.recommendedCareer || "Career Exploration"}</h2><p className="question-description">This score compares your selected skills with the starter skills for this career. It does not predict hiring success.</p></div>
              {skillMatch !== null && <div className="sp-match"><strong>{skillMatch}%</strong><span>Weighted skill match</span></div>}
            </div>
            {skillMatch !== null && <div className="assessment-progress" role="progressbar" aria-label="Weighted skill match" aria-valuenow={skillMatch} aria-valuemin={0} aria-valuemax={100}><div className="assessment-progress-fill" style={{ width: `${skillMatch}%` }} /></div>}
            <div className="sp-skill-grid">
              <div className="result-section"><h3>Your matching skills</h3><div className="result-tags">{matchedSkills.length ? matchedSkills.map(skill => <span key={skill} className="result-tag matched"><CheckCircle2 size={16} aria-hidden="true" />{skill}</span>) : <p>Start by developing your foundations.</p>}</div></div>
              <div className="result-section"><h3>Skills to develop</h3><div className="result-tags">{missingSkills.length ? missingSkills.map(skill => <span key={skill} className="result-tag missing">{skill}</span>) : <p>{skillMatch === null ? "Explore different career areas first." : "All starter skills matched. Try a practical project."}</p>}</div></div>
            </div>
          </article>
          <div className="sp-next-card"><div><h3>Take your next step</h3><p>Open your roadmap to track progress, find study resources and build projects.</p></div><button type="button" className="continue-button" onClick={() => onViewChange?.("roadmap")}><BookOpen size={18} aria-hidden="true" /> Open roadmap <ArrowRight size={16} aria-hidden="true" /></button></div>
        </>}
      </section>
      <section id="sp-view-roadmap" className="sp-view" hidden={activeView !== "roadmap"} aria-labelledby="sp-roadmap-title">
        <div className="sp-section-heading"><p className="sp-kicker">BUILD YOUR SKILLS</p><h2 id="sp-roadmap-title">Learning roadmap</h2><p>Track your completed tasks, explore resources and practice with projects.</p></div>
        {!report ? <EmptyReport /> : <>
          <article className="question-card sp-roadmap-progress">
            {roadmap.length > 0 && report.completedAt ? <LearningProgress key={report.completedAt} roadmap={roadmap} reportId={report.completedAt} /> : <><h3>No learning tasks yet</h3><p className="question-description">Explore the suggested resources or retake your assessment.</p></>}
          </article>
          <div className="sp-learning-grid">
            <article className="question-card"><h2>Recommended learning resources</h2><div className="roadmap-list">{resources.length ? resources.map(resource => (
              <div className="roadmap-item" key={resource.skill}><BookOpen size={22} color="#a78bfa" aria-hidden="true" /><div><strong>{resource.skill} — {resource.title}</strong><p>{resource.provider}</p><p>{resource.description}</p><a href={resource.url} target="_blank" rel="noopener noreferrer" className="summary-edit sp-resource-link">Start learning <ArrowRight size={14} aria-hidden="true" /></a></div></div>
            )) : <p className="question-description">No additional starter resources recommended at this time.</p>}</div></article>
            <article className="question-card"><h2>Recommended projects</h2><div className="roadmap-list">{projects.length ? projects.map((project, index) => <div className="roadmap-item" key={`${index}:${project}`}><span className="roadmap-number">{index + 1}</span><div><strong>{project}</strong></div></div>) : <p className="question-description">Explore a career area to receive relevant project recommendations.</p>}</div></article>
          </div>
        </>}
      </section>
    </div>
  );
}

export default CareerDashboardPanel;
