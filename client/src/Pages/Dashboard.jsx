
import {
  ArrowLeft,
  BookOpen,
  Compass,
  MessageCircle,
  Briefcase,
  LayoutDashboard,
  History,
  LogOut,
  RefreshCw,
  UserRound,
  ShieldCheck,
} from "lucide-react";

import { useEffect, useState } from "react";

import CareerDashboardPanel from "../components/CareerDashboardPanel.jsx";
import CareerGuidance from "../components/CareerGuidance.jsx";
import CareerChatbot from "../components/CareerChatbot.jsx";
import CareerExplorer from "../components/CareerExplorer.jsx";

import { logoutUser, verifyAuthSession } from "../utils/auth";
import { fetchLatestCareerReport } from "../utils/syncAssessment";

import "../App.css";
import "./DashboardWorkspace.css";

const views = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "roadmap", label: "Learning roadmap", icon: BookOpen },
  { id: "assistant", label: "Career assistant", icon: MessageCircle },
  { id: "explore", label: "Explore careers", icon: Briefcase },
];

function Dashboard() {
  const [currentUser, setCurrentUser] = useState(null);
  const [report, setReport] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [activeView, setActiveView] = useState("overview");
  const [reportError, setReportError] = useState("");
  const [storageNotice, setStorageNotice] = useState("");

  useEffect(() => {
    let isActive = true;

    async function checkAuthentication() {
      try {
        const result = await verifyAuthSession();

        if (!isActive) return;

        if (!result?.success || !result?.user?.id) {
          window.location.replace("/login");
          return;
        }

        setCurrentUser(result.user);

        try {
          const saved = await fetchLatestCareerReport(
            result.user.id
          );

          if (isActive) {
            setReport(saved.report);

            setStorageNotice(
              saved.pending || saved.unconfirmedCache
                ? "Some browser-stored assessment data has not been confirmed against MongoDB. It has been retained. This dashboard shows only server-saved reports. Do not clear browser storage until recovery is complete."
                : ""
            );
          }
        } catch (error) {
          if (isActive) {
            setReportError(
              error?.message ||
                "Unable to load your saved career report."
            );
          }
        } finally {
          if (isActive) {
            setAuthChecking(false);
          }
        }
      } catch (error) {
        console.error(
          "Dashboard authentication check failed:",
          error
        );

        if (isActive) {
          window.location.replace("/login");
        }
      }
    }

    checkAuthentication();

    return () => {
      isActive = false;
    };
  }, []);

  /* ======================================
     AUTHENTICATION LOADING
  ====================================== */

  if (authChecking || !currentUser) {
    return (
      <div className="dashboard-page">
        <div className="dashboard-container">
          <div className="dashboard-empty" role="status">
            <LayoutDashboard size={48} />

            <h1>Loading your dashboard...</h1>

            <p>Verifying your SkillPath account.</p>
          </div>
        </div>
      </div>
    );
  }

  /* ======================================
     REPORT ERROR
  ====================================== */

  if (reportError) {
    return (
      <div className="dashboard-page">
        <div className="dashboard-container">
          <div className="dashboard-empty" role="alert">
            <h1>Career report unavailable</h1>

            <p>{reportError}</p>

            <button
              type="button"
              className="dashboard-retake-button"
              onClick={() => window.location.reload()}
            >
              Retry
            </button>

            <a
              className="dashboard-retake-button"
              href="/history"
            >
              Assessment history
            </a>

            <a
              className="dashboard-retake-button"
              href="/profile"
            >
              Profile
            </a>

            <a
              className="dashboard-retake-button"
              href="/privacy"
            >
              <ShieldCheck size={17} aria-hidden="true" />
              Privacy &amp; Data
            </a>

            <button
              type="button"
              className="dashboard-logout-button"
              onClick={() => logoutUser()}
            >
              Log out
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ======================================
     DASHBOARD WORKSPACE
  ====================================== */

  return (
    <div className="dashboard-page sp-workspace">
      <a
        className="sp-skip-link"
        href="#sp-workspace-main"
      >
        Skip to content
      </a>

      <div className="sp-workspace-shell">

        {/* SIDEBAR */}

        <aside
          className="sp-workspace-sidebar"
          aria-label="Dashboard navigation"
        >
          <a className="sp-brand" href="/">
            <span className="sp-brand-icon">
              <Compass size={24} aria-hidden="true" />
            </span>

            <span>
              SkillPath
              <small>Career workspace</small>
            </span>
          </a>

          {/* WORKSPACE NAVIGATION */}

          <nav
            className="sp-workspace-nav"
            aria-label="Workspace sections"
          >
            <span className="sp-nav-label">
              WORKSPACE
            </span>

            {views.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                className="sp-nav-item"
                aria-pressed={activeView === id}
                aria-controls={`sp-view-${id}`}
                onClick={() => setActiveView(id)}
              >
                <Icon size={19} aria-hidden="true" />

                <span>{label}</span>
              </button>
            ))}
          </nav>

          {/* ACCOUNT NAVIGATION */}

          <nav
            className="sp-workspace-nav sp-account-nav"
            aria-label="Account links"
          >
            <span className="sp-nav-label">
              ACCOUNT
            </span>

            <a className="sp-nav-item" href="/history">
              <History size={19} aria-hidden="true" />

              <span>Assessment history</span>
            </a>

            <a className="sp-nav-item" href="/profile">
              <UserRound size={19} aria-hidden="true" />

              <span>Profile</span>
            </a>

            {/* PRIVACY AND DATA */}

            <a className="sp-nav-item" href="/privacy">
              <ShieldCheck
                size={19}
                aria-hidden="true"
              />

              <span>Privacy &amp; Data</span>
            </a>

            <a className="sp-nav-item" href="/">
              <ArrowLeft size={19} aria-hidden="true" />

              <span>Home</span>
            </a>

            <button
              type="button"
              className="sp-nav-item sp-logout"
              onClick={() => logoutUser()}
            >
              <LogOut size={19} aria-hidden="true" />

              <span>Log out</span>
            </button>
          </nav>

          {/* ACCOUNT SUMMARY */}

          <div className="sp-account-summary">
            <UserRound size={20} aria-hidden="true" />

            <div>
              <strong>
                {currentUser.name || "SkillPath User"}
              </strong>

              <small>Your SkillPath account</small>
            </div>
          </div>
        </aside>

        {/* MAIN CONTENT */}

        <main
          id="sp-workspace-main"
          className="sp-workspace-main"
          tabIndex={-1}
        >
          <header className="sp-workspace-header">
            <div>
              <p className="sp-kicker">
                YOUR CAREER WORKSPACE
              </p>

              <h1>
                Welcome back
                {currentUser.name
                  ? `, ${currentUser.name}`
                  : ""}
                .
              </h1>

              <p>
                Track your career journey and continue
                learning.
              </p>
            </div>

            <a
              className="continue-button sp-assessment-action"
              href="/assessment"
            >
              <RefreshCw size={17} aria-hidden="true" />

              {report
                ? "Retake assessment"
                : "Start assessment"}
            </a>
          </header>

          {/* STORAGE RECOVERY NOTICE */}

          {storageNotice && (
            <div className="question-card" role="status">
              <p>{storageNotice}</p>

              <button
                type="button"
                className="summary-edit"
                onClick={() => window.location.reload()}
              >
                Retry sync
              </button>
            </div>
          )}

          <div className="sp-workspace-content">

            {/* OVERVIEW AND LEARNING ROADMAP */}

            <CareerDashboardPanel
              report={report}
              activeView={activeView}
              onViewChange={setActiveView}
            />

            {/* CAREER ASSISTANT */}

            <section
              className="sp-view"
              id="sp-view-assistant"
              aria-labelledby="sp-assistant-title"
              hidden={activeView !== "assistant"}
            >
              <div className="sp-section-heading">
                <p className="sp-kicker">
                  LEARN WITH GUIDANCE
                </p>

                <h2 id="sp-assistant-title">
                  Career assistant
                </h2>

                <p>
                  Explore your next learning steps and ask
                  about your saved report.
                </p>
              </div>

              {report && (
                <CareerGuidance
                  key={`guidance:${currentUser.id}:${report.completedAt}`}
                  report={report}
                  accountId={String(currentUser.id)}
                />
              )}

              <CareerChatbot
                key={`chatbot:${currentUser.id}:${report?.completedAt || "no-report"}`}
                report={report}
              />
            </section>

            {/* CAREER EXPLORER */}

            <section
              className="sp-view"
              id="sp-view-explore"
              aria-label="Explore careers"
              hidden={activeView !== "explore"}
            >
              <CareerExplorer
                key={`explorer:${currentUser.id}`}
                report={report}
              />
            </section>
          </div>

          {/* FOOTER */}

          <div className="sp-workspace-footer">
            SkillPath · Build your skills at your own pace.
          </div>
        </main>
      </div>
    </div>
  );
}

export default Dashboard;
