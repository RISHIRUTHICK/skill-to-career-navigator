import { useState } from 'react';
import { Briefcase, Search, CheckCircle2, BookOpen } from 'lucide-react';
import { careerRoles, careerCategories, filterRoles, getRoleSkillComparison, toggleComparison } from '../data/careerExplorer.js';
import { getLearningResources } from '../data/learningResources.js';
import './CareerExplorer.css';

function RoleSkills({ role, report }) {
  const comparison = getRoleSkillComparison(role, report);
  return (
    <div className="sp-explorer-skills">
      {comparison && <p className="sp-explorer-overlap"><CheckCircle2 size={16} aria-hidden="true" /> {comparison.matched.length} of {comparison.total} example skills selected in your assessment</p>}
      <div className="sp-explorer-tags">
        {role.skills.map(skill => (
          <span key={skill} className={comparison?.matched.includes(skill) ? 'sp-explorer-tag sp-explorer-tag-matched' : 'sp-explorer-tag'}>
            {comparison?.matched.includes(skill) && <CheckCircle2 size={13} aria-hidden="true" />}{skill}
          </span>
        ))}
      </div>
    </div>
  );
}

export default function CareerExplorer({ report }) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [recommendedOnly, setRecommendedOnly] = useState(false);
  const [selected, setSelected] = useState([]);
  const recommendedCareer = report?.recommendedCareer || '';
  const canFilterRecommended = careerCategories.includes(recommendedCareer);
  const roles = filterRoles({ query, category, recommendedOnly: recommendedOnly && canFilterRecommended, recommendedCareer });
  const compared = selected.map(id => careerRoles.find(role => role.id === id)).filter(Boolean);
  const resetFilters = () => { setQuery(''); setCategory(''); setRecommendedOnly(false); };

  return (
    <section className="sp-explorer" id="career-explorer" aria-labelledby="sp-explorer-heading">
      <header className="sp-explorer-header">
        <Briefcase size={25} aria-hidden="true" />
        <span>CAREER EXPLORATION</span>
        <h2 id="sp-explorer-heading">Discover your next direction.</h2>
        <p>Explore example professional roles, compare starter skills and try practice projects. These are learning examples, not job vacancies or hiring requirements.</p>
      </header>
      <div className="sp-explorer-filters">
        <label htmlFor="sp-role-search">Search roles or skills
          <span className="sp-explorer-search"><Search size={18} aria-hidden="true" /><input id="sp-role-search" type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="e.g. React, Python, designer" /></span>
        </label>
        <label htmlFor="sp-career-category">Career path
          <select id="sp-career-category" value={category} onChange={event => { setCategory(event.target.value); setRecommendedOnly(false); }}>
            <option value="">All career paths</option>
            {careerCategories.map(career => <option key={career}>{career}</option>)}
          </select>
        </label>
        {canFilterRecommended && <label className="sp-explorer-check"><input type="checkbox" checked={recommendedOnly} onChange={event => { setRecommendedOnly(event.target.checked); setCategory(''); }} /> Only my recommended career</label>}
        <button type="button" className="sp-explorer-button" onClick={resetFilters}>Reset filters</button>
      </div>
      <p className="sp-explorer-note" role="status">{roles.length} of {careerRoles.length} example roles · {selected.length}/2 selected for comparison</p>
      <p className="sp-explorer-note">Skill overlap counts self-reported selections only. It is not your weighted assessment score, a measure of ability, or a prediction of hiring.</p>
      {compared.length > 0 && <section className="sp-explorer-compare" aria-labelledby="sp-compare-heading">
        <div className="sp-explorer-row"><h3 id="sp-compare-heading">Compare roles</h3><button type="button" className="sp-explorer-button" onClick={() => setSelected([])}>Clear comparison</button></div>
        {compared.length < 2 && <p>Select one more role to compare.</p>}
        <div className="sp-explorer-grid">
          {compared.map(role => <article key={role.id} className="sp-explorer-card">
            <span className="sp-explorer-kicker">{role.career}</span><h4>{role.title}</h4><p>{role.description}</p>
            <RoleSkills role={role} report={report} />
            <p><strong>Practice project:</strong> {role.project}</p>
            <button type="button" className="sp-explorer-button" onClick={() => setSelected(old => toggleComparison(old, role.id))}>Remove {role.title}</button>
          </article>)}
        </div>
      </section>}
      {roles.length === 0 && <p className="sp-explorer-empty">No matching roles. Try another search or reset the filters.</p>}
      <div className="sp-explorer-grid">
        {roles.map(role => {
          const comparison = getRoleSkillComparison(role, report);
          const resources = getLearningResources(comparison ? comparison.missing : role.skills);
          const isSelected = selected.includes(role.id);
          return <article className="sp-explorer-card" key={role.id}>
            <div className="sp-explorer-row"><span className="sp-explorer-kicker">{role.career}</span>{role.career === recommendedCareer && <span className="sp-explorer-recommended">Your recommended path</span>}</div>
            <h3>{role.title}</h3><p>{role.description}</p>
            <h4>Example starter skills</h4><RoleSkills role={role} report={report} />
            <details className="sp-explorer-details"><summary><BookOpen size={17} aria-hidden="true" /> Practice and learning resources</summary>
              <p><strong>Try this project:</strong> {role.project}</p>
              {resources.length > 0 ? <ul>{resources.map(resource => <li key={resource.skill}><a href={resource.url} target="_blank" rel="noopener noreferrer">{resource.skill}: {resource.title}</a></li>)}</ul> : <p>No additional starter resources suggested. Try the practice project or explore more advanced concepts.</p>}
            </details>
            <button type="button" className="sp-explorer-button" aria-pressed={isSelected} disabled={!isSelected && selected.length >= 2} onClick={() => setSelected(old => toggleComparison(old, role.id))}>{isSelected ? 'Remove from comparison' : 'Add to comparison'}</button>
          </article>;
        })}
      </div>
    </section>
  );
}
