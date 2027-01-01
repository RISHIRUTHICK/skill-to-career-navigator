// Local career FAQ: no network, storage, or generative AI calls.
export const careerQuestions = [
  { id: "career", text: "Why was this career recommended?" },
  { id: "score", text: "What does my skill match mean?" },
  { id: "skills", text: "Which skills should I learn?" },
  { id: "roadmap", text: "Show my learning roadmap" },
  { id: "projects", text: "Suggest projects" },
  { id: "resources", text: "Show learning resources" },
  { id: "alternatives", text: "Show alternative careers" },
];

const patterns = {
  career: /^(why (was this career recommended|this career|was my career recommended)|what (is my recommended career|career was recommended)|show (my )?(recommended career|career recommendation))$/,
  score: /^(what (does my skill match mean|is my (skill match|score))|explain (my )?(skill match|score)|why is my score (low|high))$/,
  skills: /^(which skills should i learn|what (skills should i learn|should i learn (first|next)|are my missing skills)|show (my )?(skill gaps|missing skills))$/,
  roadmap: /^(show (my )?(learning )?roadmap|what is my roadmap|how do i start learning|what is my next step)$/,
  projects: /^(suggest (me )?(some )?projects|show (my )?(recommended )?projects|what projects (should|can) i build)$/,
  resources: /^(show (my )?(learning )?resources|recommend (learning )?(resources|courses)|where can i learn|show (me )?(courses|tutorials))$/,
  alternatives: /^(show (my )?alternative careers|what (are my alternative careers|other careers can i explore)|compare (my )?careers)$/,
};

function cleanStrings(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter(item => typeof item === "string" && item.trim()).map(item => item.trim().slice(0, 160)))].slice(0, 20);
}
function scoreOf(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 100 ? Math.round(value) : null;
}
function answer(text, items = [], links = []) {
  return { text, items, links };
}
function trustedResources(skills, lookup) {
  if (typeof lookup !== "function") return [];
  try {
    const resources = lookup(skills);
    if (!Array.isArray(resources)) return [];
    return resources.filter(item => {
      if (!item || !skills.includes(item.skill) || typeof item.title !== "string" || typeof item.url !== "string") return false;
      try { return new URL(item.url).protocol === "https:"; } catch { return false; }
    }).slice(0, 12).map(item => ({ title: `${item.skill}: ${item.title}`, url: item.url }));
  } catch { return []; }
}

export function getCareerChatReply(question, report, lookupResources) {
  const normalized = typeof question === "string" ? question.trim().toLowerCase().replace(/[?!.,]+$/g, "").replace(/\s+/g, " ") : "";
  const intent = Object.keys(patterns).find(key => patterns[key].test(normalized));
  if (!intent) return answer("I am a limited, rule-based career assistant. Please choose a suggested question about your career report, skills, roadmap, projects or learning resources.");
  if (!report || typeof report.recommendedCareer !== "string") {
    if (intent === "resources") return answer("You can explore a few starter topics before choosing a career.", [], trustedResources(["Python", "HTML / CSS", "SQL"], lookupResources));
    return answer("Complete an assessment to receive a personalized career report. You can explore different paths before deciding which one interests you.");
  }
  const career = report.recommendedCareer.slice(0, 160);
  const matched = cleanStrings(report.matchedSkills);
  const missing = cleanStrings(report.missingSkills);
  const projects = cleanStrings(report.projects);
  const score = scoreOf(report.skillMatch);
  const preferred = Array.isArray(report.recommendations) && report.recommendations.some(item => item?.title === career && item.preferredCareer === true);
  switch (intent) {
    case "career":
      return answer(score === null ? "Your report suggests exploring career options before choosing a direction." : `${career} is your saved recommendation. ${preferred ? "Your stated career interest was prioritized." : "The engine compares weighted starter skills."} This is a starting point, not a prediction of success.`, matched.length ? [`Matching starter skills: ${matched.join(", ")}`] : []);
    case "score":
      return answer(score === null ? "There is no weighted match score for this exploration report yet." : `Your saved weighted starter-skill match for ${career} is ${score}%. It measures the share of starter-skill weights covered by your selected skills, not your ability, job readiness or hiring probability.`);
    case "skills":
      return answer(missing.length ? "Here are the starter skills to develop, in your report's suggested order." : score === null ? "Explore introductory programming, data and design topics to find an area you enjoy." : "No missing starter skills are listed. Practice applying your skills in a small project.", missing);
    case "roadmap": {
      const tasks = Array.isArray(report.roadmap) ? report.roadmap.filter(task => typeof task?.title === "string").slice(0, 25).map(task => task.title.slice(0, 160)) : [];
      return answer(tasks.length ? "Here is your saved roadmap in order. Check your progress tracker for completed tasks; this chat does not read live completion status." : "No roadmap is available in this report. Retake the assessment to generate one.", tasks);
    }
    case "projects":
      return answer(projects.length ? "Choose one of these saved project ideas. Start small, then improve it as you learn." : "No career-specific project ideas are listed yet. Try a simple beginner project in a topic you enjoy.", projects);
    case "resources": {
      const links = trustedResources(score === null ? ["Python", "HTML / CSS", "SQL"] : missing, lookupResources);
      return answer(links.length ? "Here are curated starter resources. Some providers may require an account or offer paid extras; start with freely accessible lessons." : "No additional curated links are available for the missing skills in this report.", [], links);
    }
    case "alternatives": {
      const alternatives = Array.isArray(report.recommendations) ? report.recommendations.filter(item => typeof item?.title === "string" && item.title !== career).slice(0, 3).map(item => { const match = scoreOf(item.skillMatch); return `${item.title.slice(0, 160)}${match === null ? "" : ` — ${match}% starter-skill match`}`; }) : [];
      return answer(alternatives.length ? "These are the other paths in your saved report. Scores measure different starter-skill sets, not the relative value of careers." : "Your report does not list alternative careers. Explore other paths by retaking the assessment with your current interests.", alternatives);
    }
    default: return answer("Choose a suggested career question.");
  }
}
