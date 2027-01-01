const resource = (title, provider, url, description) => ({
  title,
  provider,
  url,
  description,
});

export const learningResources = {
  Python: resource(
    "Python Tutorial",
    "Python.org",
    "https://docs.python.org/3/tutorial/",
    "Learn Python syntax, functions and data structures."
  ),

  Java: resource(
    "Learn Java",
    "Java",
    "https://dev.java/learn/",
    "Learn Java programming and object-oriented concepts."
  ),

  JavaScript: resource(
    "JavaScript Guide",
    "MDN",
    "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide",
    "Learn JavaScript fundamentals and programming concepts."
  ),

  React: resource(
    "React Quick Start",
    "React",
    "https://react.dev/learn",
    "Learn components, state, hooks and events."
  ),

  SQL: resource(
    "Interactive SQL Lessons",
    "SQLBolt",
    "https://sqlbolt.com/",
    "Practice SQL queries, joins and aggregations."
  ),

  "HTML / CSS": resource(
    "Web Development Fundamentals",
    "MDN",
    "https://developer.mozilla.org/en-US/docs/Learn_web_development",
    "Build responsive and accessible websites."
  ),

  "C / C++": resource(
    "C++ Programming",
    "LearnCpp",
    "https://www.learncpp.com/",
    "Learn C++ programming fundamentals."
  ),

  "Data Science": resource(
    "Data Science Tutorials",
    "Kaggle Learn",
    "https://www.kaggle.com/learn",
    "Practice data analysis and visualization."
  ),

  "Machine Learning": resource(
    "Machine Learning Crash Course",
    "Google",
    "https://developers.google.com/machine-learning/crash-course",
    "Understand machine learning fundamentals."
  ),

  "Cloud Computing": resource(
    "Azure Training",
    "Microsoft Learn",
    "https://learn.microsoft.com/en-us/training/azure/",
    "Understand cloud computing concepts and services."
  ),

  Cybersecurity: resource(
    "Cybersecurity Fundamentals",
    "CISA",
    "https://www.cisa.gov/secure-our-world",
    "Learn defensive cybersecurity and online safety."
  ),

  Networking: resource(
    "Networking Fundamentals",
    "Cloudflare",
    "https://www.cloudflare.com/learning/network-layer/what-is-a-computer-network/",
    "Understand computer networks and protocols."
  ),

  Git: resource(
    "Pro Git",
    "Git",
    "https://git-scm.com/book/en/v2",
    "Learn version control, commits and branches."
  ),

  Linux: resource(
    "Linux Command Line",
    "Ubuntu",
    "https://ubuntu.com/tutorials/command-line-for-beginners",
    "Learn terminal commands and file management."
  ),

  Figma: resource(
    "Get Started with Figma",
    "Figma Learn",
    "https://help.figma.com/hc/en-us/categories/360002051613-Get-started",
    "Learn interface design and prototyping."
  ),

  "REST APIs": resource(
    "Using the Fetch API",
    "MDN",
    "https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch",
    "Learn HTTP requests and API integration."
  ),
};

export function getLearningResources(skills = []) {
  if (!Array.isArray(skills)) return [];

  return [...new Set(skills)]
    .filter((skill) =>
      Object.hasOwn(learningResources, skill)
    )
    .map((skill) => ({
      skill,
      ...learningResources[skill],
    }));
}