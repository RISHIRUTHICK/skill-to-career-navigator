import { lazy, Suspense, useEffect } from "react";

import {
  ArrowRight,
  Brain,
  Briefcase,
  CheckCircle2,
  Compass,
  Sparkles,
  Target,
} from "lucide-react";

import "./App.css";

import ProtectedRoute from "./components/ProtectedRoute";

import {
  syncPendingAssessment,
} from "./utils/syncAssessment";

const Assessment = lazy(() => import("./Pages/Assessment"));
const Dashboard = lazy(() => import("./Pages/Dashboard"));
const AssessmentHistory = lazy(() => import("./Pages/AssessmentHistory.jsx"));
const Login = lazy(() => import("./Pages/Login"));
const Profile = lazy(() => import("./Pages/Profile"));
const Register = lazy(() => import("./Pages/Register"));
const Privacy = lazy(() => import("./Pages/Privacy.jsx"));

/* ======================================
   CHECK LOGIN SESSION
====================================== */

function hasValidAuthSession() {
  try {
    const marker =
      localStorage.getItem(
        "skillPathSessionMarker"
      );

    const savedUser =
      localStorage.getItem(
        "skillPathUser"
      );

    if (
      !marker ||
      !savedUser
    ) {
      return false;
    }

    const parsedUser =
      JSON.parse(savedUser);

    return Boolean(
      parsedUser &&
        typeof parsedUser ===
          "object" &&
        parsedUser.id
    );
  } catch (error) {
    console.error(
      "Unable to check login session:",
      error
    );

    return false;
  }
}

/* ======================================
   LANDING PAGE
====================================== */

function LandingPage() {
  const isLoggedIn =
    hasValidAuthSession();

  // The landing page is public. Do not inspect stored assessment data.
  const hasDashboardAccess = isLoggedIn;

  const goToDashboard = () => {
    window.location.href =
      "/dashboard";
  };

  const goToLogin = () => {
    window.location.href =
      "/login";
  };

  const goToRegister = () => {
    window.location.href =
      "/register";
  };

  const handlePrimaryAction =
    () => {
      if (!isLoggedIn) {
        goToRegister();
        return;
      }

      goToDashboard();
    };

  return (
    <div className="app">

      {/* ================= NAVBAR ================= */}

      <nav className="navbar">

        <div className="logo">

          <div className="logo-icon">
            <Compass
              size={21}
            />
          </div>

          <span>
            SkillPath
          </span>

        </div>

        <div className="nav-links">

          <a href="#features">
            Features
          </a>

          <a href="#how-it-works">
            How It Works
          </a>

          <a href="#about">
            About
          </a>

          {hasDashboardAccess && (
            <button
              type="button"
              className="nav-dashboard-link"
              onClick={
                goToDashboard
              }
            >
              Dashboard
            </button>
          )}

          {!isLoggedIn && (
            <button
              type="button"
              className="nav-dashboard-link"
              onClick={
                goToLogin
              }
            >
              Log In
            </button>
          )}

        </div>

        <button
          type="button"
          className="nav-button"
          onClick={
            handlePrimaryAction
          }
        >
          {!isLoggedIn
            ? "Create Account"
            : "My Dashboard"}

          <ArrowRight
            size={17}
          />
        </button>

      </nav>

      {/* ================= MAIN ================= */}

      <main>

        {/* ================= HERO ================= */}

        <section className="hero">

          <div className="hero-content">

            <div className="badge">

              <Sparkles
                size={15}
              />

              AI-powered career guidance

            </div>

            <h1>
              Turn your skills into

              <span>
                {" "}
                your career path.
              </span>
            </h1>

            <p>
              Discover what you're good
              at, identify the skills
              you're missing, and get a
              personalized roadmap to
              reach your dream career.
            </p>

            <div className="hero-actions">

              <button
                type="button"
                className="primary-button"
                onClick={
                  handlePrimaryAction
                }
              >
                {!isLoggedIn
                  ? "Create My Account"
                  : "Open My Dashboard"}

                <ArrowRight
                  size={19}
                />
              </button>

              <a
  href="#features"
  className="secondary-button"
  style={{
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    textAlign: "center",
    lineHeight: 1.4,
  }}
>
  Explore Careers
</a>
            </div>

          </div>

          {/* ================= CAREER CARD ================= */}


<div className="hero-visual">
  <div className="visual-glow" aria-hidden="true" />

  <div className="career-card">
    <div className="card-header">
      <div>
        <span className="small-label">
          ILLUSTRATIVE CAREER PREVIEW
        </span>

        <h3>Software Engineer</h3>
      </div>

      <div className="target-icon">
        <Target size={22} aria-hidden="true" />
      </div>
    </div>

    <div className="readiness">
      <div className="readiness-top">
        <span>Example skill match</span>
        <strong>74%</strong>
      </div>

      <div
        className="progress-bar"
        role="progressbar"
        aria-label="Illustrative skill match"
        aria-valuenow={74}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className="progress-fill" />
      </div>
    </div>

    <div className="skill-list">
      <div className="skill-item">
        <div className="skill-icon">
          <Brain size={21} aria-hidden="true" />
        </div>

        <div className="skill-info">
          <strong>Technical Skills</strong>
          <span>Strong foundation</span>
        </div>

        <span className="skill-score">82%</span>
      </div>

      <div className="skill-item">
        <div className="skill-icon">
          <Briefcase size={21} aria-hidden="true" />
        </div>

        <div className="skill-info">
          <strong>Projects</strong>
          <span>Needs improvement</span>
        </div>

        <span className="skill-score">65%</span>
      </div>

      <div className="skill-item">
        <div className="skill-icon">
          <Target size={21} aria-hidden="true" />
        </div>

        <div className="skill-info">
          <strong>Problem Solving</strong>
          <span>Good progress</span>
        </div>

        <span className="skill-score">76%</span>
      </div>
    </div>

    <div className="next-step">
      <div className="next-icon">
        <ArrowRight size={19} aria-hidden="true" />
      </div>

      <div>
        <span>EXAMPLE NEXT STEP</span>
        <strong>Master React &amp; REST APIs</strong>
      </div>
    </div>

    <p className="career-preview-note">
      Sample scores for demonstration only.
    </p>
  </div>
</div>

        </section>

        {/* ================= FEATURES ================= */}

        <section
          id="features"
          className="features"
        >

          <div className="section-heading">

            <span className="eyebrow">
              WHAT YOU GET
            </span>

            <h2>
              A clearer path from

              <span>
                {" "}
                skills to career.
              </span>
            </h2>

            <p>
              SkillPath helps you
              understand where you are
              today and what you should
              do next.
            </p>

          </div>

          <div className="feature-grid">

            <div className="feature-card">

              <div className="feature-icon">

                <Brain
                  size={22}
                />

              </div>

              <h3>
                Skill Analysis
              </h3>

              <p>
                Understand your
                strengths and identify
                the skills that need
                improvement.
              </p>

            </div>

            <div className="feature-card">

              <div className="feature-icon">

                <Target
                  size={22}
                />

              </div>

              <h3>
                Career Matching
              </h3>

              <p>
                Discover career paths
                that match your
                interests, abilities
                and goals.
              </p>

            </div>

            <div className="feature-card">

              <div className="feature-icon">

                <Briefcase
                  size={22}
                />

              </div>

              <h3>
                Skill Gap Detection
              </h3>

              <p>
                Find out exactly what
                you need to learn for
                your target career.
              </p>

            </div>

            <div className="feature-card">

              <div className="feature-icon">

                <CheckCircle2
                  size={22}
                />

              </div>

              <h3>
                Personal Roadmap
              </h3>

              <p>
                Follow a practical
                step-by-step roadmap
                toward your chosen
                career.
              </p>

            </div>

          </div>

        </section>

        {/* ================= HOW IT WORKS ================= */}

        <section
          id="how-it-works"
          className="how-section"
        >

          <div className="section-heading">

            <span className="eyebrow">
              HOW IT WORKS
            </span>

            <h2>
              Your journey in

              <span>
                {" "}
                four simple steps.
              </span>
            </h2>

          </div>

          <div className="steps">

            <div className="step">

              <span>
                01
              </span>

              <h3>
                Tell us about yourself
              </h3>

              <p>
                Share your education,
                experience, skills and
                interests.
              </p>

            </div>

            <div className="step">

              <span>
                02
              </span>

              <h3>
                Analyze your skills
              </h3>

              <p>
                We'll identify your
                current strengths and
                skill gaps.
              </p>

            </div>

            <div className="step">

              <span>
                03
              </span>

              <h3>
                Choose your direction
              </h3>

              <p>
                Explore careers that
                align with your
                profile.
              </p>

            </div>

            <div className="step">

              <span>
                04
              </span>

              <h3>
                Follow your roadmap
              </h3>

              <p>
                Get actionable
                learning
                recommendations and
                next steps.
              </p>

            </div>

          </div>

        </section>

        {/* ================= ABOUT ================= */}

        <section
          id="about"
          className="about-section"
        >

          <div className="about-card">

            <div>

              <span className="eyebrow">
                ABOUT SKILLPATH
              </span>

              <h2>
                Stop guessing.
                <br />
                Start building.
              </h2>

            </div>

            <p>
              SkillPath is designed to
              help students and
              early-career
              professionals turn their
              existing skills into a
              clear, practical career
              direction.
            </p>

          </div>

        </section>

        {/* ================= CTA ================= */}

        <section className="final-cta">

          <div className="cta-content">

            <span className="eyebrow">

              {!isLoggedIn
                ? "CREATE YOUR SKILLPATH ACCOUNT"
                : "CONTINUE YOUR JOURNEY"}

            </span>

            <h2>

              {!isLoggedIn
                ? "Save and continue your"
                : "Continue building your"}

              <span>

                {!isLoggedIn
                  ? " career journey."
                  : " career path."}

              </span>

            </h2>

            <p>

              {!isLoggedIn
                ? "Create an account to keep your career assessment, roadmap, and recommendations connected to you."
                : "Return to your dashboard to review your career report or start an assessment."}

            </p>

            <button
              type="button"
              className="primary-button"
              onClick={
                handlePrimaryAction
              }
            >

              {!isLoggedIn
                ? "Create Account"
                : "Go to Dashboard"}

              <ArrowRight
                size={19}
              />

            </button>

          </div>

        </section>

      </main>

      {/* ================= FOOTER ================= */}

      <footer id="footer">

        <div className="footer-brand">

          <div className="logo">

            <div className="logo-icon">

              <Compass
                size={19}
              />

            </div>

            <span>
              SkillPath
            </span>

          </div>

          <p>
            Turn your skills into
            your career path.
          </p>

        </div>

        <div className="footer-links">
          <a href="/privacy">Privacy &amp; data</a>

          <a href="#features">
            Features
          </a>

          <a href="#how-it-works">
            How It Works
          </a>

          <a href="#about">
            About
          </a>

          {hasDashboardAccess && (
            <button
              type="button"
              className="footer-dashboard-link"
              onClick={
                goToDashboard
              }
            >
              Dashboard
            </button>
          )}

          {!isLoggedIn && (
            <button
              type="button"
              className="footer-dashboard-link"
              onClick={
                goToLogin
              }
            >
              Log In
            </button>
          )}

        </div>

        <div className="footer-copy">
          © 2026 SkillPath. Built
          for better career
          decisions.
        </div>

      </footer>

    </div>
  );
}

/* ======================================
   APP ROUTING + AUTOMATIC SYNC
====================================== */

function AppRoutes() {
  useEffect(() => {
    const attemptPendingSync =
      async () => {
        try {
          await syncPendingAssessment();
        } catch (error) {
          console.error(
            "Automatic assessment sync failed:",
            error
          );
        }
      };

    /*
      Attempt pending assessment
      synchronization immediately
      when SkillPath loads.
    */

    attemptPendingSync();

    /*
      Retry when the browser comes
      back online.
    */

    window.addEventListener(
      "online",
      attemptPendingSync
    );

    /*
      Retry every 30 seconds while
      SkillPath remains open.
    */

    const syncInterval =
      window.setInterval(
        attemptPendingSync,
        30000
      );

    return () => {
      window.removeEventListener(
        "online",
        attemptPendingSync
      );

      window.clearInterval(
        syncInterval
      );
    };
  }, []);

  /*
    Normalize paths.

    Example:

    /login/
       ↓
    /login
  */

  const currentPath =
    window.location.pathname ===
    "/"
      ? "/"
      : window.location.pathname.replace(
          /\/+$/,
          ""
        );

  // ======================================
  // PUBLIC AUTH ROUTES
  // ======================================

  if (currentPath === "/privacy") return <Privacy />;

  if (
    currentPath ===
    "/register"
  ) {
    return (
      <Register />
    );
  }

  if (
    currentPath ===
    "/login"
  ) {
    return (
      <Login />
    );
  }

  // ======================================
  // PROTECTED SKILLPATH ROUTES
  // ======================================

  if (
    currentPath ===
    "/assessment"
  ) {
    return (
      <ProtectedRoute>

        <Assessment />

      </ProtectedRoute>
    );
  }

  if (
    currentPath ===
    "/results"
  ) {
    return (
      <ProtectedRoute>

        <LegacyDashboardRedirect />

      </ProtectedRoute>
    );
  }

  if (
    currentPath ===
    "/roadmap"
  ) {
    return (
      <ProtectedRoute>

        <LegacyDashboardRedirect />

      </ProtectedRoute>
    );
  }

  if (
    currentPath ===
    "/dashboard"
  ) {
    return (
      <ProtectedRoute>

        <Dashboard />

      </ProtectedRoute>
    );
  }
  if (currentPath === "/history") {
    return (
      <ProtectedRoute>
        <AssessmentHistory />
      </ProtectedRoute>
    );
  }
  if (currentPath === "/profile") {
  return (
    <ProtectedRoute>
      <Profile />
    </ProtectedRoute>
  );
}

  // ======================================
  // PUBLIC LANDING PAGE
  // ======================================

  return (
    <LandingPage />
  );
}

function LegacyDashboardRedirect() {
  useEffect(() => { window.location.replace("/dashboard"); }, []);
  return <p role="status">Opening your account dashboard…</p>;
}

function App() {
  return <Suspense fallback={<div className="dashboard-page"><p role="status">Loading SkillPath…</p></div>}><AppRoutes /></Suspense>;
}

export default App;
