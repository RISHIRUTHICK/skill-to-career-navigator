import {
  ArrowLeft,
  ArrowRight,
  Compass,
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  Mail,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { getSessionMarker, hasAuthSession, verifyAuthSession } from "../utils/auth";
import "../App.css";

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");
const REQUEST_TIMEOUT_MS = 60000;

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [checkingSession, setCheckingSession] = useState(() => hasAuthSession());
  const [loadingMessage, setLoadingMessage] = useState("");
  const [error, setError] = useState("");
  const activeRequest = useRef(null);

  useEffect(() => {
    let active = true;

    // A restored browser-history snapshot must not retain a visible password
    // or an outdated loading state. Reload and verify the session again.
    function handlePageShow(event) {
      if (event.persisted) window.location.reload();
    }
    window.addEventListener("pageshow", handlePageShow);

    async function checkExistingSession() {
      if (!hasAuthSession()) return;
      try {
        const result = await verifyAuthSession();
        if (!active) return;
        if (result?.success === true && !result.offline && result.user?.id) {
          window.location.replace("/dashboard");
          return;
        }
      } catch {
        // A failed verification never grants access to a private page.
      }
      if (active) setCheckingSession(false);
    }
    void checkExistingSession();

    return () => {
      active = false;
      activeRequest.current?.abort();
      window.removeEventListener("pageshow", handlePageShow);
    };
  }, []);

  const cleanEmail = email.trim().toLowerCase();
  const busy = isSubmitting || checkingSession;
  const canSubmit = cleanEmail.length > 0 && password.length > 0 && !busy;

  async function handleSubmit(event) {
    event.preventDefault();
    if (!canSubmit || activeRequest.current) return;

    setError("");
    setLoadingMessage("");
    const at = cleanEmail.indexOf("@");
    const domain = cleanEmail.slice(at + 1);
    if (cleanEmail.length > 254 || /\s/.test(cleanEmail) || at < 1 ||
        at !== cleanEmail.lastIndexOf("@") || domain.lastIndexOf(".") < 1 ||
        domain.endsWith(".")) {
      setError("Please enter a valid email address.");
      return;
    }

    const previousMarker = getSessionMarker();
    const controller = new AbortController();
    activeRequest.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    setShowPassword(false);
    setIsSubmitting(true);
    setLoadingMessage("Connecting securely to SkillPath...");
    let navigating = false;

    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
        method: "POST",
        credentials: "include",
        headers: { "X-SkillPath-Request": "1", "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanEmail, password }),
        signal: controller.signal,
        cache: "no-store",
      });
      let data;
      try {
        data = await response.json();
      } catch (parseError) {
  if (controller.signal.aborted) throw parseError;

  throw new Error("The server returned an invalid response.", {
    cause: parseError,
  });
      }
      if (controller.signal.aborted) return;
      if (!response.ok) {
        throw new Error(data?.message || "Unable to login.");
      }
      if (data?.success !== true || typeof data.sessionMarker !== "string" ||
          !/^[a-f0-9-]{36}$/i.test(data.sessionMarker) || !data.user?.id) {
        throw new Error("Invalid login response.");
      }
      if (getSessionMarker() !== previousMarker) {
        throw new Error("Your session changed in another tab. Please reload and try again.");
      }

      localStorage.setItem("skillPathUser", JSON.stringify(data.user));
      localStorage.removeItem("skillPathAuthToken");
      localStorage.setItem("skillPathSessionMarker", data.sessionMarker);
      setPassword("");
      setShowPassword(false);
      setLoadingMessage("Opening your dashboard...");
      // Dashboard verifies the session, syncs the account's pending reports,
      // and loads the account-specific report and learning progress.
      window.location.replace("/dashboard");
      navigating = true;
    } catch (requestError) {
      setPassword("");
      setShowPassword(false);
      setError(controller.signal.aborted || requestError?.name === "AbortError"
        ? "SkillPath is taking longer than expected. Please try again."
        : requestError instanceof TypeError
          ? "Unable to connect to SkillPath. Check that the backend is running."
          : requestError?.message || "Unable to login.");
    } finally {
      window.clearTimeout(timeout);
      if (activeRequest.current === controller) activeRequest.current = null;
      if (!navigating) {
        setLoadingMessage("");
        setIsSubmitting(false);
      }
    }
  }

  return (
    <div className="auth-page">

      <div className="auth-background-glow" />

      <div className="auth-container">

        {/* ======================================
            BACK
        ====================================== */}

        <button
          type="button"
          className="auth-back-button"
          disabled={
            busy
          }
          onClick={() => {
            window.location.href =
              "/";
          }}
        >
          <ArrowLeft
            size={17}
          />

          Home
        </button>

        {/* ======================================
            BRAND
        ====================================== */}

        <div className="auth-brand">

          <div className="logo-icon">

            <Compass
              size={21}
            />

          </div>

          <span>
            SkillPath
          </span>

        </div>

        {/* ======================================
            LOGIN CARD
        ====================================== */}

        <div className="auth-card">

          <div className="auth-heading">

            <span className="auth-label">
              WELCOME BACK
            </span>

            <h1>
              Continue your
              <span>
                {" "}
                career journey.
              </span>
            </h1>

            <p>
              Log in to access your
              SkillPath dashboard,
              assessments, career
              recommendations, and
              roadmap.
            </p>

          </div>

          <form
            className="auth-form"
            onSubmit={
              handleSubmit
            }
            noValidate
          >

            {/* ======================================
                EMAIL
            ====================================== */}

            <div className="auth-field">

              <label
                htmlFor="loginEmail"
              >
                Email Address
              </label>

              <div className="auth-input-wrapper">

                <Mail
                  size={18}
                />

                <input
                  id="loginEmail"
                  type="email"
                  value={email}
                  required
                  disabled={
                    busy
                  }
                  placeholder="you@example.com"
                  autoComplete="username"
                  onChange={(
                    event
                  ) => {
                    setEmail(
                      event.target
                        .value
                    );

                    if (error) {
                      setError("");
                    }
                  }}
                />

              </div>

            </div>

            {/* ======================================
                PASSWORD
            ====================================== */}

            <div className="auth-field">

              <label
                htmlFor="loginPassword"
              >
                Password
              </label>

              <div className="auth-input-wrapper">

                <LockKeyhole
                  size={18}
                />

                <input
                  id="loginPassword"
                  type={
                    showPassword
                      ? "text"
                      : "password"
                  }
                  value={
                    password
                  }
                  required
                  disabled={
                    busy
                  }
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  onChange={(
                    event
                  ) => {
                    setPassword(
                      event.target
                        .value
                    );

                    if (error) {
                      setError("");
                    }
                  }}
                />

                <button
                  type="button"
                  className="auth-password-toggle"
                  disabled={
                    busy
                  }
                  aria-label={
                    showPassword
                      ? "Hide password"
                      : "Show password"
                  }
                  onClick={() => {
                    setShowPassword(
                      (current) =>
                        !current
                    );
                  }}
                >
                  {showPassword ? (
                    <EyeOff
                      size={18}
                    />
                  ) : (
                    <Eye
                      size={18}
                    />
                  )}
                </button>

              </div>

            </div>

            {/* ======================================
                LOADING STATUS
            ====================================== */}

            {busy &&
              (checkingSession || loadingMessage) && (
                <div className="auth-loading-message" role="status">

                  <LoaderCircle
                    size={18}
                    className="auth-loading-spinner"
                  />

                  <span>
                    {checkingSession ? "Verifying your existing session..." : loadingMessage}
                  </span>

                </div>
              )}

            {/* ======================================
                ERROR
            ====================================== */}

            {error && (
              <div className="auth-message auth-error" role="alert">
                {error}
              </div>
            )}

            {/* ======================================
                LOGIN BUTTON
            ====================================== */}

            <button
              type="submit"
              className="auth-submit-button"
              disabled={
                !canSubmit
              }
            >
              {busy ? (
                <>
                  <LoaderCircle
                    size={18}
                    className="auth-loading-spinner"
                  />

                  Please wait...
                </>
              ) : (
                <>
                  Log In

                  <ArrowRight
                    size={18}
                  />
                </>
              )}
            </button>

          </form>

          {/* ======================================
              REGISTER
          ====================================== */}

          <div className="auth-switch">

            <span>
              Don't have an account?
            </span>

            <button
              type="button"
              disabled={
                busy
              }
              onClick={() => {
                window.location.href =
                  "/register";
              }}
            >
              Create account
            </button>

          </div>

        </div>

      </div>

    </div>
  );
}

export default Login;
