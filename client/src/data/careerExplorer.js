// Educational role examples, not vacancies or employer requirements.
const role = (id, career, title, description, skills, project) => ({ id, career, title, description, skills, project });
export const careerRoles = [
  role('software', 'Software Development', 'Software Developer', 'Design, build, test and maintain software applications.', ['Java', 'Python', 'Git', 'SQL'], 'Create a small library inventory application with tests.'),
  role('backend', 'Software Development', 'Backend Developer', 'Build application logic, APIs and data storage.', ['JavaScript', 'REST APIs', 'SQL', 'Git'], 'Build a local book catalog API with sample data.'),
  role('analyst', 'Data Science & AI', 'Data Analyst', 'Explore datasets and communicate findings using charts and reports.', ['Python', 'SQL', 'Data Science'], 'Analyze a public weather dataset and summarize patterns.'),
  role('ml', 'Data Science & AI', 'Machine Learning Developer', 'Experiment with models and evaluate their predictions.', ['Python', 'Data Science', 'Machine Learning', 'Git'], 'Train and evaluate a simple model on a public flower dataset.'),
  role('frontend', 'Web Development', 'Frontend Developer', 'Build accessible, responsive website interfaces.', ['HTML / CSS', 'JavaScript', 'React', 'Git'], 'Create a responsive educational portfolio with keyboard navigation.'),
  role('fullstack', 'Web Development', 'Full Stack Developer', 'Connect website interfaces with application APIs and databases.', ['HTML / CSS', 'JavaScript', 'React', 'REST APIs', 'SQL', 'Git'], 'Build a local task tracker with sample accounts and data.'),
  role('security', 'Cybersecurity', 'Security Analyst', 'Help organizations monitor security and identify protective improvements.', ['Cybersecurity', 'Networking', 'Linux'], 'Create a fictional organization security-awareness checklist.'),
  role('governance', 'Cybersecurity', 'Security Governance Analyst', 'Document security policies, risks and protective practices.', ['Cybersecurity', 'Networking'], 'Draft a security policy for a fictional school library.'),
  role('cloud', 'Cloud & DevOps', 'Cloud Engineer', 'Plan and maintain computing infrastructure and services.', ['Cloud Computing', 'Networking', 'Linux'], 'Draw a cloud architecture for a fictional learning website; no paid services needed.'),
  role('devops', 'Cloud & DevOps', 'DevOps Engineer', 'Help teams automate software testing and delivery.', ['Linux', 'Git', 'Cloud Computing', 'Python'], 'Write a local script that runs tests for a practice project.'),
  role('mobile', 'Mobile App Development', 'Mobile App Developer', 'Create applications designed for phones and tablets.', ['Java', 'REST APIs', 'Git'], 'Prototype a study planner with fictional tasks.'),
  role('crossplatform', 'Mobile App Development', 'Cross-platform App Developer', 'Develop interfaces and features for multiple device platforms.', ['JavaScript', 'React', 'REST APIs', 'Git'], 'Create a responsive study planner prototype.'),
  role('ui', 'UI/UX Design', 'UI Designer', 'Design clear, accessible visual interfaces and components.', ['Figma', 'HTML / CSS'], 'Design a consistent set of screens for a learning dashboard.'),
  role('ux', 'UI/UX Design', 'UX Designer', 'Explore user needs, design workflows and evaluate usability.', ['Figma'], 'Sketch a fictional library borrowing flow and write a usability checklist.'),
];
export const careerCategories = [...new Set(careerRoles.map(item => item.career))];

export function filterRoles({ query = '', category = '', recommendedOnly = false, recommendedCareer = '' } = {}) {
  const terms = String(query).toLowerCase().trim().split(/\s+/).filter(Boolean);
  return careerRoles.filter(item => {
    if (category && item.career !== category) return false;
    if (recommendedOnly && item.career !== recommendedCareer) return false;
    const haystack = [item.title, item.career, item.description, ...item.skills].join(' ').toLowerCase();
    return terms.every(term => haystack.includes(term));
  });
}

export function getRoleSkillComparison(role, report) {
  if (!Array.isArray(report?.technicalSkills) || !Array.isArray(role?.skills) || !role.skills.length) return null;
  const known = new Set(report.technicalSkills.filter(skill => typeof skill === 'string').map(skill => skill.trim().toLowerCase()));
  const matched = role.skills.filter(skill => known.has(skill.toLowerCase()));
  const missing = role.skills.filter(skill => !known.has(skill.toLowerCase()));
  return { matched, missing, total: role.skills.length };
}

export function toggleComparison(ids, id) {
  if (!careerRoles.some(item => item.id === id)) return ids;
  if (ids.includes(id)) return ids.filter(value => value !== id);
  if (ids.length >= 2) return ids;
  return [...ids, id];
}
