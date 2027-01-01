import {
  ArrowLeft,
  ArrowRight,
  GraduationCap,
  Code2,
  Briefcase,
  Brain,
  Target,
  ClipboardCheck,
  CheckCircle2,
  Compass,
} from "lucide-react";
import { generateCareerRecommendations } from "../utils/careerEngine.js";
import { useRef, useState } from "react";
import { getSavedUser } from "../utils/auth";
import { saveCareerReport } from "../utils/syncAssessment";
import LearningProgress from "../components/LearningProgress.jsx";
import { getLearningResources } from "../data/learningResources.js";
import "../App.css";

const educationOptions = [
  "Computer Science",
  "Information Technology",
  "Electronics / ECE",
  "Mechanical Engineering",
  "Other",
];

const technicalSkills = [
  "Python",
  "Java",
  "JavaScript",
  "React",
  "SQL",
  "HTML / CSS",
  "C / C++",
  "Data Science",
  "Machine Learning",
  "Cloud Computing",
  "Cybersecurity",
  "Networking",
  "Git",
  "Linux",
  "Figma",
  "REST APIs",
  "No technical skills yet",
];

const experienceOptions = [
  "No experience yet",
  "Internship experience",
  "Less than 1 year",
  "1–2 years",
  "More than 2 years",
];

const problemSolvingOptions = [
  "Beginner",
  "Basic",
  "Intermediate",
  "Advanced",
  "Expert",
];

const careerOptions = [
  "Software Development",
  "Data Science & AI",
  "Web Development",
  "Cybersecurity",
  "Cloud & DevOps",
  "Mobile App Development",
  "UI/UX Design",
  "Not sure yet",
];

const stepDetails = [
  {
    icon: GraduationCap,
    title: "Let's understand where you are.",
    description: "Tell us about your educational background.",
    question: "What are you currently studying?",
  },
  {
    icon: Code2,
    title: "Which technical skills do you have?",
    description: "Select all the skills you are comfortable with.",
    question: "Select your technical skills",
  },
  {
    icon: Briefcase,
    title: "Tell us about your experience.",
    description: "Help us understand your professional background.",
    question: "What is your current experience level?",
  },
  {
    icon: Brain,
    title: "Understand your problem-solving ability.",
    description: "Choose the level that best describes you.",
    question: "How would you rate your problem-solving skills?",
  },
  {
    icon: Target,
    title: "Discover your career direction.",
    description: "Choose the career area that interests you most.",
    question: "What type of career interests you?",
  },
  {
    icon: ClipboardCheck,
    title: "Your career journey starts here.",
    description: "Review your answers before generating your roadmap.",
    question: "Review your assessment",
  },
];

function Assessment() {
  const [step, setStep] = useState(1);

  const [selectedEducation, setSelectedEducation] = useState("");
  const [selectedSkills, setSelectedSkills] = useState([]);
  const [selectedExperience, setSelectedExperience] = useState("");
  const [selectedProblemSolving, setSelectedProblemSolving] = useState("");
  const [selectedCareer, setSelectedCareer] = useState("");

  const [result, setResult] = useState(null);
  const [storageWarning, setStorageWarning] = useState("");
  const [generationError, setGenerationError] = useState("");
  const [saving, setSaving] = useState(false);
  const saveInProgress = useRef(false);

  const currentStep = stepDetails[step - 1];
  const StepIcon = currentStep.icon;

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  // Technical skill selection
  const toggleSkill = (skill) => {
    setSelectedSkills((previous) => {
      if (previous.includes(skill)) {
        return previous.filter((item) => item !== skill);
      }

      if (skill === "No technical skills yet") {
        return [skill];
      }

      return [
        ...previous.filter(
          (item) => item !== "No technical skills yet"
        ),
        skill,
      ];
    });
  };

  // Validate each assessment step
  const canContinue = [
    Boolean(selectedEducation),
    selectedSkills.length > 0,
    Boolean(selectedExperience),
    Boolean(selectedProblemSolving),
    Boolean(selectedCareer),
    Boolean(
      selectedEducation &&
      selectedSkills.length > 0 &&
      selectedExperience &&
      selectedProblemSolving &&
      selectedCareer
    ),
  ][step - 1];

  // Generate weighted career recommendations using the shared engine.
  const generateRoadmap = async () => {
    if (!canContinue || saveInProgress.current) return;

    setGenerationError("");

    const answers = {
      education: selectedEducation,
      technicalSkills: selectedSkills.filter(
        (skill) => skill !== "No technical skills yet"
      ),
      experience: selectedExperience,
      problemSolving: selectedProblemSolving,
      careerInterest: selectedCareer,
    };

    let recommendations;

    try {
      recommendations = generateCareerRecommendations(answers);
    } catch (error) {
      console.error("SkillPath recommendation generation failed:", error);
      setGenerationError(
        "We could not generate your roadmap. Please try again. Your answers are still available."
      );
      return;
    }

    const bestMatch = recommendations[0];

    const assessmentResult = {
      ...answers,
      recommendedCareer: bestMatch?.title ?? "Career Exploration",
      matchedSkills: bestMatch?.matchedSkills ?? [],
      missingSkills: bestMatch?.missingSkills ?? [],
      skillMatch: bestMatch?.skillMatch ?? null,
      roadmap: bestMatch?.roadmap ?? [
        {
          step: 1,
          title: "Explore career options",
          description:
            "Try introductory lessons in programming, data and design to discover your interests.",
        },
        {
          step: 2,
          title: "Try a small beginner project",
          description:
            "Create a simple web page or organize a small dataset, then choose a topic you enjoy.",
        },
      ],
      projects: bestMatch?.projects ?? [],
      recommendations,
      completedAt: new Date().toISOString(),
    };

    // Keep a recovery queue only until MongoDB confirms the exact report.
    saveInProgress.current = true;
    setSaving(true);
    try {
      const user = getSavedUser();
      if (!user?.id) throw new Error("Account ID unavailable");
      const saved = await saveCareerReport(assessmentResult, user.id);
      setStorageWarning(saved.success ? "" : "Your results are not yet confirmed by MongoDB. A recovery copy is queued on this browser. Reconnect and open the dashboard to retry. Do not clear browser storage yet.");
    } catch {
      setGenerationError("Your results could not be confirmed or queued. Your answers are still here. Retry before leaving this page.");
      return;
    } finally {
      setSaving(false);
      saveInProgress.current = false;
    }
    setResult(assessmentResult);
    scrollToTop();
  };

  // Continue navigation
  const handleContinue = () => {
    if (!canContinue || saveInProgress.current) return;

    setGenerationError("");

    if (step < stepDetails.length) {
      setStep((previous) => Math.min(previous + 1, stepDetails.length));
      scrollToTop();
    } else {
      void generateRoadmap();
    }
  };

  // Previous navigation
  const handleBack = () => {
    if (saveInProgress.current) return;
    setGenerationError("");

    if (result) {
      setResult(null);
      setStorageWarning("");
      scrollToTop();
      return;
    }

    if (step > 1) {
      setStep((previous) => Math.max(previous - 1, 1));
      scrollToTop();
    } else {
      window.location.assign("/");
    }
  };

  // Reusable single-choice options
  const renderOptions = (options, selected, setSelected) => (
    <div className="options-list">
      {options.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={selected === option}
          className={`option ${
            selected === option ? "selected" : ""
          }`}
          onClick={() => setSelected(option)}
        >
          <span className="option-radio">
            {selected === option && (
              <span className="option-radio-dot" />
            )}
          </span>

          <span>{option}</span>
        </button>
      ))}
    </div>
  );

  const summary = [
    ["Education", selectedEducation],
    ["Technical Skills", selectedSkills.join(", ")],
    ["Experience", selectedExperience],
    ["Problem Solving", selectedProblemSolving],
    ["Career Interest", selectedCareer],
  ];

  // Results screen
  if (result) {
    const resources = getLearningResources(
      result.skillMatch === null
        ? ["Python", "HTML / CSS", "SQL"]
        : result.missingSkills
    );

    return (
      <div className="assessment-page">
        <div className="assessment-container">

          <button
            type="button"
            className="back-button"
            onClick={handleBack}
          >
            <ArrowLeft size={17} />
            Edit Answers
          </button>

          <div className="assessment-header">
            <div className="assessment-badge">
              <CheckCircle2 size={24} />
            </div>

            <span className="assessment-step">
              ASSESSMENT COMPLETED
            </span>

            <h1>Your career roadmap is ready.</h1>

            <p>
              Explore your suggested career direction
              and the skills you can develop next.
            </p>
          </div>

          <div className="question-card">

            <div className="question-number">
              RECOMMENDED CAREER
            </div>

            <h2>{result.recommendedCareer}</h2>

            {result.recommendations[0] && (
              <p className="question-description">
                {result.recommendations[0].description}
                {result.recommendations[0].preferredCareer && (
                  <> This path is prioritized because you selected it as your career interest.</>
                )}
              </p>
            )}

            {result.skillMatch !== null && (
              <>
                <div className="result-score">
                  {result.skillMatch}%
                </div>

                <p className="question-description">
                  Weighted starter-skill match
                </p>

                <div
                  className="assessment-progress"
                  role="progressbar"
                  aria-label="Weighted starter-skill match"
                  aria-valuenow={result.skillMatch}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="assessment-progress-fill"
                    style={{
                      width: `${result.skillMatch}%`,
                    }}
                  />
                </div>
              </>
            )}

            <p className="question-description">
              Matches are based on weighted starter skills and your
              selected career interest. They are not job-readiness scores,
              hiring probabilities or predictions of career success.
            </p>

            <div className="result-section">
              <h3>Career recommendations</h3>

              {result.recommendations.length > 0 ? (
                <div className="assessment-summary">
                  {result.recommendations.map((career, index) => (
                    <div className="summary-row" key={career.id}>
                      <div>
                        <span className="summary-label">
                          {index === 0 ? "Recommended path" : `Alternative ${index}`}
                          {career.preferredCareer ? " · Your preference" : ""}
                        </span>
                        <strong>{career.title}</strong>
                        <p className="question-description">
                          {career.description}
                        </p>
                        {career.missingSkills.length > 0 && (
                          <p className="question-description">
                            Skills to develop: {career.missingSkills.join(", ")}
                          </p>
                        )}
                        <div
                          className="assessment-progress"
                          role="progressbar"
                          aria-label={`${career.title} weighted skill match`}
                          aria-valuenow={career.skillMatch}
                          aria-valuemin={0}
                          aria-valuemax={100}
                        >
                          <div
                            className="assessment-progress-fill"
                            style={{ width: `${career.skillMatch}%` }}
                          />
                        </div>
                      </div>
                      <strong>{career.skillMatch}%</strong>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="question-description">
                  No starter-skill matches or specific career preference yet.
                  Explore a few areas before choosing a direction.
                </p>
              )}
            </div>

            <div className="result-section">
              <h3>Your matching skills</h3>

              <div className="result-tags">
                {result.matchedSkills.length > 0 ? (
                  result.matchedSkills.map((skill) => (
                    <span
                      key={skill}
                      className="result-tag matched"
                    >
                      <CheckCircle2 size={16} />
                      {skill}
                    </span>
                  ))
                ) : (
                  <p>
                    You can start by building your foundations.
                  </p>
                )}
              </div>
            </div>

            <div className="result-section">
              <h3>Skills to develop</h3>

              <div className="result-tags">
                {result.missingSkills.length > 0 ? (
                  result.missingSkills.map((skill) => (
                    <span
                      key={skill}
                      className="result-tag missing"
                    >
                      {skill}
                    </span>
                  ))
                ) : (
                  <p>
                    {result.skillMatch === null
                      ? "Explore different career areas first."
                      : "You have selected all the starter skills for this path."}
                  </p>
                )}
              </div>
            </div>

            <div className="result-section">
              <h3>Your starter learning roadmap</h3>

              <div className="roadmap-list">

                {result.roadmap.map((item) => (
                  <div className="roadmap-item" key={item.step}>
                    <span className="roadmap-number">
                      {item.step}
                    </span>
                    <div>
                      <strong>{item.title}</strong>
                      <p>{item.description}</p>
                    </div>
                  </div>
                ))}

              </div>
            </div>

            <LearningProgress
              key={result.completedAt}
              roadmap={result.roadmap}
              reportId={result.completedAt}
            />

            <div className="result-section">
              <h3>Recommended learning resources</h3>
              <p className="question-description">
                {result.skillMatch === null
                  ? "Try these introductory resources to explore your interests."
                  : "Use these resources to develop your missing starter skills."}
              </p>

              {resources.length > 0 ? (
                <div className="roadmap-list">
                  {resources.map((resource) => (
                    <div className="roadmap-item" key={resource.skill}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <strong>{resource.skill} — {resource.title}</strong>
                        <p>{resource.provider}</p>
                        <p>{resource.description}</p>
                        <a
                          href={resource.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="summary-edit"
                          style={{ display: "inline-block", marginTop: "12px", textDecoration: "none" }}
                        >
                          Start Learning (opens in a new tab)
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="question-description">
                  {result.missingSkills.length === 0
                    ? "No missing starter skills for this path. Try a recommended project next."
                    : "No curated resources are available for these skills yet."}
                </p>
              )}
            </div>

            <div className="result-section">
              <h3>Recommended projects</h3>

              {result.projects.length > 0 ? (
                <div className="roadmap-list">
                  {result.projects.map((project, index) => (
                    <div className="roadmap-item" key={project}>
                      <span className="roadmap-number">{index + 1}</span>
                      <div>
                        <strong>{project}</strong>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="question-description">
                  Choose a career direction to see more specific project ideas.
                </p>
              )}
            </div>

            {storageWarning && (
              <p role="status" className="question-description">
                {storageWarning}
              </p>
            )}

            <div className="question-footer">
              <span>Keep learning. Keep improving.</span>

              <button
                type="button"
                className="continue-button"
                onClick={() => window.location.assign("/")}
              >
                Back to Home
                <ArrowRight size={18} />
              </button>
            </div>

          </div>
        </div>
      </div>
    );
  }

  // Assessment screen
  return (
    <div className="assessment-page">
      <div className="assessment-container">

        <button
          type="button"
          className="back-button"
          onClick={handleBack}
        >
          <ArrowLeft size={17} />
          {step === 1 ? "Back to Home" : "Previous"}
        </button>

        <div className="assessment-header">

          <div className="assessment-badge">
            <StepIcon size={22} />
          </div>

          <span className="assessment-step">
            STEP {step} OF {stepDetails.length}
          </span>

          <h1>{currentStep.title}</h1>

          <p>{currentStep.description}</p>

        </div>

        <div
          className="assessment-progress"
          role="progressbar"
          aria-label="Assessment progress"
          aria-valuenow={step}
          aria-valuemin={0}
          aria-valuemax={stepDetails.length}
        >
          <div
            className="assessment-progress-fill"
            style={{
              width: `${(step / stepDetails.length) * 100}%`,
            }}
          />
        </div>

        <div className="question-card">

          <div className="question-number">
            Question {step}
          </div>

          <h2>{currentStep.question}</h2>

          {/* STEP 1 — EDUCATION */}
          {step === 1 &&
            renderOptions(
              educationOptions,
              selectedEducation,
              setSelectedEducation
            )}

          {/* STEP 2 — TECHNICAL SKILLS */}
          {step === 2 && (
            <div className="skills-grid">
              {technicalSkills.map((skill) => (
                <button
                  key={skill}
                  type="button"
                  aria-pressed={selectedSkills.includes(skill)}
                  className={`skill-option ${
                    selectedSkills.includes(skill)
                      ? "selected"
                      : ""
                  }`}
                  onClick={() => toggleSkill(skill)}
                >
                  <span className="skill-check">
                    {selectedSkills.includes(skill) ? "✓" : ""}
                  </span>

                  <span>{skill}</span>
                </button>
              ))}
            </div>
          )}

          {/* STEP 3 — EXPERIENCE */}
          {step === 3 &&
            renderOptions(
              experienceOptions,
              selectedExperience,
              setSelectedExperience
            )}

          {/* STEP 4 — PROBLEM SOLVING */}
          {step === 4 &&
            renderOptions(
              problemSolvingOptions,
              selectedProblemSolving,
              setSelectedProblemSolving
            )}

          {/* STEP 5 — CAREER INTEREST */}
          {step === 5 &&
            renderOptions(
              careerOptions,
              selectedCareer,
              setSelectedCareer
            )}

          {/* STEP 6 — REVIEW */}
          {step === 6 && (
            <div className="assessment-summary">
              {summary.map(([label, value], index) => (
                <div className="summary-row" key={label}>
                  <div>
                    <span className="summary-label">
                      {label}
                    </span>

                    <strong>{value || "Not selected"}</strong>
                  </div>

                  <button
                    type="button"
                    className="summary-edit"
                    onClick={() => {
                      if (saveInProgress.current) return;
                      setGenerationError("");
                      setStep(index + 1);
                      scrollToTop();
                    }}
                  >
                    Edit
                  </button>
                </div>
              ))}
            </div>
          )}

          {generationError && (
            <p role="alert" className="question-description">
              {generationError}
            </p>
          )}

          <div className="question-footer">

            <span aria-live="polite">
              {!canContinue
                ? "Select an option to continue"
                : step === 6
                ? "Ready to generate your roadmap"
                : step === 2
                ? selectedSkills.includes("No technical skills yet")
                  ? "Beginner option selected"
                  : `${selectedSkills.length} skills selected`
                : "Selection confirmed"}
            </span>

            <button
              type="button"
              className="continue-button"
              disabled={!canContinue || saving}
              onClick={handleContinue}
            >
              {saving ? "Saving your report…" : step === 6
                ? "Generate Roadmap"
                : "Continue"}

              <ArrowRight size={18} />
            </button>

          </div>

        </div>

        <div className="assessment-tip">
          <strong>
            <Compass size={16} />
            {" "}Your career, your direction
          </strong>

          <span>
            Your answers help us suggest a learning path
            based on your current skills and interests.
          </span>
        </div>

      </div>
    </div>
  );
}

export default Assessment;
