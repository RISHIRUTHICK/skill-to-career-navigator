import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Compass,
  Eye,
  EyeOff,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Mail,
  Map,
  Pencil,
  Save,
  ShieldCheck,
  Target,
  Trash2,
  TrendingUp,
  UserRound,
  X,
} from "lucide-react";

import { useEffect, useState } from "react";

import "../App.css";

import {
  clearAuthSession,
  getSessionMarker,
  getSavedUser,
  logoutUser,
} from "../utils/auth";

const API_BASE_URL = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/+$/, "");

function Profile() {
  const [user, setUser] =
    useState(getSavedUser());

  // ======================================
  // PROFILE EDIT STATES
  // ======================================

  const [isEditing, setIsEditing] =
    useState(false);

  const [editedName, setEditedName] =
    useState(user?.name || "");

  const [isSaving, setIsSaving] =
    useState(false);

  const [
    profileError,
    setProfileError,
  ] = useState("");

  const [
    profileSuccess,
    setProfileSuccess,
  ] = useState("");

  // ======================================
  // PASSWORD STATES
  // ======================================

  const [
    isPasswordEditing,
    setIsPasswordEditing,
  ] = useState(false);

  const [
    currentPassword,
    setCurrentPassword,
  ] = useState("");

  const [
    newPassword,
    setNewPassword,
  ] = useState("");

  const [
    confirmPassword,
    setConfirmPassword,
  ] = useState("");

  const [
    showCurrentPassword,
    setShowCurrentPassword,
  ] = useState(false);

  const [
    showNewPassword,
    setShowNewPassword,
  ] = useState(false);

  const [
    showConfirmPassword,
    setShowConfirmPassword,
  ] = useState(false);

  const [
    isPasswordSaving,
    setIsPasswordSaving,
  ] = useState(false);

  const [
    passwordError,
    setPasswordError,
  ] = useState("");

  const [
    passwordSuccess,
    setPasswordSuccess,
  ] = useState("");

  // ======================================
  // DELETE ACCOUNT STATES
  // ======================================

  const [
    isDeleteOpen,
    setIsDeleteOpen,
  ] = useState(false);

  const [
    deletePassword,
    setDeletePassword,
  ] = useState("");

  const [
    deleteConfirmation,
    setDeleteConfirmation,
  ] = useState("");

  const [
    showDeletePassword,
    setShowDeletePassword,
  ] = useState(false);

  const [
    isDeleting,
    setIsDeleting,
  ] = useState(false);

  const [
    deleteError,
    setDeleteError,
  ] = useState("");

  // Read only server-confirmed reports belonging to the current account.
  const accountId = user?.id;
  const [careerData, setCareerData] = useState({ status: "loading", assessment: null, completedSteps: [] });
  useEffect(() => {
    const marker = getSessionMarker();
    const controller = new AbortController();
    let active = true;
    const timeout = window.setTimeout(() => controller.abort(), 15000);
    const sameSession = () => getSessionMarker() === marker && String(getSavedUser()?.id) === String(accountId);
    async function loadCareerData() {
      try {
        if (!marker || !accountId || !sameSession()) throw new Error("Session unavailable.");
        const response = await fetch(`${API_BASE_URL}/api/assessments/reports/history?accountId=${encodeURIComponent(String(accountId))}`, {
          credentials: "include",
          headers: { "X-SkillPath-Request": "1", "X-SkillPath-Session": marker }, cache: "no-store", signal: controller.signal,
        });
        if (!active || !sameSession()) return;
        if (response.status === 401) {
          clearAuthSession();
          window.location.replace("/login");
          return;
        }
        if (!response.ok) throw new Error("Career data unavailable.");
        const data = await response.json();
        if (!active || !sameSession()) return;
        if (data?.success !== true || !Array.isArray(data.reports)) throw new Error("Invalid career data.");
        const latest = data.reports[0];
        if (latest && (!latest.report || !Array.isArray(latest.report.roadmap) || !Array.isArray(latest.completedSteps))) throw new Error("Invalid saved report.");
        setCareerData({ status: "ready", assessment: latest?.report ?? null, completedSteps: latest?.completedSteps ?? [] });
      } catch {
        if (active && sameSession()) setCareerData({ status: "error", assessment: null, completedSteps: [] });
      } finally {
        window.clearTimeout(timeout);
      }
    }
    void loadCareerData();
    return () => { active = false; controller.abort(); window.clearTimeout(timeout); };
  }, [accountId]);

  const { assessment, completedSteps, status: careerStatus } = careerData;
  const recommendedCareer = assessment?.recommendedCareer || (careerStatus === "loading" ? "Loading…" : careerStatus === "error" ? "Unavailable" : "Assessment not completed");
  const skillMatch = Number.isFinite(assessment?.skillMatch) ? Math.max(0, Math.min(100, assessment.skillMatch)) : null;
  const roadmap = Array.isArray(assessment?.roadmap) ? assessment.roadmap : [];
  const totalRoadmapSkills = roadmap.length;
  const allowedSteps = new Set(roadmap.map(task => task.step));
  const completedRoadmapItems = new Set(completedSteps.filter(step => allowedSteps.has(step))).size;
  const roadmapPercentage = totalRoadmapSkills ? Math.round(completedRoadmapItems / totalRoadmapSkills * 100) : null;

  // ======================================
  // PROFILE EDIT
  // ======================================

  const handleEdit = () => {
    setEditedName(
      user?.name || ""
    );

    setProfileError("");
    setProfileSuccess("");

    setIsPasswordEditing(false);
    setPasswordError("");
    setPasswordSuccess("");

    setIsDeleteOpen(false);
    setDeleteError("");

    setIsEditing(true);
  };

  const handleCancel = () => {
    setEditedName(
      user?.name || ""
    );

    setProfileError("");
    setIsEditing(false);
  };

  // ======================================
  // SAVE PROFILE
  // ======================================

  const handleSaveProfile =
    async () => {
      if (isSaving) {
        return;
      }

      setProfileError("");
      setProfileSuccess("");

      const cleanName =
        editedName.trim();

      if (
        cleanName.length < 2
      ) {
        setProfileError(
          "Name must contain at least 2 characters."
        );

        return;
      }

      if (
        cleanName.length > 60
      ) {
        setProfileError(
          "Name cannot contain more than 60 characters."
        );

        return;
      }

      if (
        cleanName === user?.name
      ) {
        setIsEditing(false);

        return;
      }

      const marker =
        getSessionMarker();

      if (String(getSavedUser()?.id) !== String(user?.id)) {
        window.location.replace("/login");
        return;
      }
      if (!marker) {
        clearAuthSession();

        window.location.replace(
          "/login"
        );

        return;
      }

      setIsSaving(true);

      try {
        const response =
          await fetch(
            `${API_BASE_URL}/api/auth/profile`,
            {
              method: "PUT",

              credentials: "include",
              headers: { "X-SkillPath-Request": "1",
                "Content-Type":
                  "application/json",

                "X-SkillPath-Session": marker,
              },

              body:
                JSON.stringify({
                  name: cleanName,
                }),
            }
          );

        const data =
          await response.json();
        if (getSessionMarker() !== marker || String(getSavedUser()?.id) !== String(user?.id)) return;

        if (
          response.status === 401
        ) {
          clearAuthSession();

          window.location.replace(
            "/login"
          );

          return;
        }

        if (!response.ok) {
          throw new Error(
            data?.message ||
              "Unable to update profile."
          );
        }

        if (!data?.user || String(data.user.id) !== String(user?.id)) {
          throw new Error(
            "Updated user data is missing."
          );
        }

        localStorage.setItem(
          "skillPathUser",
          JSON.stringify(
            data.user
          )
        );

        setUser(
          data.user
        );

        setEditedName(
          data.user.name
        );

        setIsEditing(false);

        setProfileSuccess(
          "Profile updated successfully."
        );
      } catch (error) {
        console.error(
          "Profile update failed:",
          error
        );

        setProfileError(
          error.message ||
            "Unable to update profile."
        );
      } finally {
        setIsSaving(false);
      }
    };

  // ======================================
  // START PASSWORD CHANGE
  // ======================================

  const handleStartPasswordEdit =
    () => {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");

      setPasswordError("");
      setPasswordSuccess("");

      setShowCurrentPassword(false);
      setShowNewPassword(false);
      setShowConfirmPassword(false);

      setIsEditing(false);
      setProfileError("");
      setProfileSuccess("");

      setIsDeleteOpen(false);
      setDeleteError("");

      setIsPasswordEditing(true);

      setTimeout(() => {
        document
          .getElementById(
            "account-security"
          )
          ?.scrollIntoView({
            behavior: "smooth",
            block: "center",
          });
      }, 50);
    };

  // ======================================
  // CANCEL PASSWORD CHANGE
  // ======================================

  const handleCancelPassword =
    () => {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");

      setPasswordError("");

      setShowCurrentPassword(false);
      setShowNewPassword(false);
      setShowConfirmPassword(false);

      setIsPasswordEditing(false);
    };

  // ======================================
  // CHANGE PASSWORD
  // ======================================

  const handleChangePassword =
    async () => {
      if (isPasswordSaving) {
        return;
      }

      setPasswordError("");
      setPasswordSuccess("");

      if (!currentPassword) {
        setPasswordError(
          "Please enter your current password."
        );

        return;
      }

      if (
        newPassword.length < 8
      ) {
        setPasswordError(
          "New password must contain at least 8 characters."
        );

        return;
      }

      if (
        newPassword !==
        confirmPassword
      ) {
        setPasswordError(
          "New password and confirm password do not match."
        );

        return;
      }

      if (
        currentPassword ===
        newPassword
      ) {
        setPasswordError(
          "New password must be different from your current password."
        );

        return;
      }

      const marker =
        getSessionMarker();

      if (String(getSavedUser()?.id) !== String(user?.id)) {
        window.location.replace("/login");
        return;
      }
      if (!marker) {
        clearAuthSession();

        window.location.replace(
          "/login"
        );

        return;
      }

      setIsPasswordSaving(true);

      try {
        const response =
          await fetch(
            `${API_BASE_URL}/api/auth/change-password`,
            {
              method: "PUT",

              credentials: "include",
              headers: { "X-SkillPath-Request": "1",
                "Content-Type":
                  "application/json",

                "X-SkillPath-Session": marker,
              },

              body:
                JSON.stringify({
                  currentPassword,
                  newPassword,
                }),
            }
          );

        const data =
          await response.json();
        if (getSessionMarker() !== marker || String(getSavedUser()?.id) !== String(user?.id)) return;

        if (
          response.status === 401 &&
          data?.message ===
            "Current password is incorrect."
        ) {
          setPasswordError(
            data.message
          );

          return;
        }

        if (
          response.status === 401
        ) {
          clearAuthSession();

          window.location.replace(
            "/login"
          );

          return;
        }

        if (!response.ok) {
          throw new Error(
            data?.message ||
              "Unable to change password."
          );
        }

        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");

        setShowCurrentPassword(false);
        setShowNewPassword(false);
        setShowConfirmPassword(false);

        setIsPasswordEditing(false);

        // The server revoked all earlier sessions, including this one.
        if (getSessionMarker() === marker) {
          clearAuthSession();
          window.location.replace("/login");
        }
      } catch (error) {
        console.error(
          "Password change failed:",
          error
        );

        setPasswordError(
          error.message ||
            "Unable to change password."
        );
      } finally {
        setIsPasswordSaving(false);
      }
    };

  // ======================================
  // START DELETE ACCOUNT
  // ======================================

  const handleStartDeleteAccount =
    () => {
      setDeletePassword("");
      setDeleteConfirmation("");
      setDeleteError("");

      setShowDeletePassword(false);

      setIsEditing(false);
      setIsPasswordEditing(false);

      setProfileError("");
      setProfileSuccess("");

      setPasswordError("");
      setPasswordSuccess("");

      setIsDeleteOpen(true);

      setTimeout(() => {
        document
          .getElementById(
            "danger-zone"
          )
          ?.scrollIntoView({
            behavior: "smooth",
            block: "center",
          });
      }, 50);
    };

  // ======================================
  // CANCEL DELETE ACCOUNT
  // ======================================

  const handleCancelDeleteAccount =
    () => {
      if (isDeleting) {
        return;
      }

      setDeletePassword("");
      setDeleteConfirmation("");
      setDeleteError("");

      setShowDeletePassword(false);

      setIsDeleteOpen(false);
    };

  // ======================================
  // DELETE ACCOUNT
  // ======================================

  const handleDeleteAccount =
    async () => {
      if (isDeleting) {
        return;
      }

      setDeleteError("");

      if (!deletePassword) {
        setDeleteError(
          "Please enter your current password."
        );

        return;
      }

      if (
        deleteConfirmation
          .trim()
          .toUpperCase() !==
        "DELETE"
      ) {
        setDeleteError(
          "Type DELETE to confirm permanent account deletion."
        );

        return;
      }

      const marker =
        getSessionMarker();

      if (String(getSavedUser()?.id) !== String(user?.id)) {
        window.location.replace("/login");
        return;
      }
      if (!marker) {
        clearAuthSession();

        window.location.replace(
          "/login"
        );

        return;
      }

      setIsDeleting(true);

      try {
        const response =
          await fetch(
            `${API_BASE_URL}/api/auth/account`,
            {
              method: "DELETE",

              credentials: "include",
              headers: { "X-SkillPath-Request": "1",
                "Content-Type":
                  "application/json",

                "X-SkillPath-Session": marker,
              },

              body:
                JSON.stringify({
                  currentPassword:
                    deletePassword,
                }),
            }
          );

        let data = null;

        try {
          data =
            await response.json();
        } catch {
          throw new Error(
            "The server returned an invalid response."
          );
        }

        if (getSessionMarker() !== marker || String(getSavedUser()?.id) !== String(user?.id)) return;

        // ======================================
        // WRONG PASSWORD
        // DO NOT LOG OUT
        // ======================================

        if (
          response.status === 401 &&
          data?.message ===
            "Current password is incorrect."
        ) {
          setDeleteError(
            data.message
          );

          return;
        }

        // ======================================
        // EXPIRED / INVALID JWT
        // ======================================

        if (
          response.status === 401
        ) {
          clearAuthSession();

          window.location.replace(
            "/login"
          );

          return;
        }

        // ======================================
        // OTHER API ERROR
        // ======================================

        if (!response.ok) {
          throw new Error(
            data?.message ||
              "Unable to delete account."
          );
        }

        // Remove only this deleted account's account-specific report/queue.
        const deletedId = String(user.id);
        localStorage.removeItem(`skillPathAssessment:${deletedId}`);
        for (const key of Object.keys(localStorage)) {
          if (key.startsWith(`skillPathSyncPending:${deletedId}:`)) localStorage.removeItem(key);
        }

        // ======================================
        // CLEAR AUTH SESSION
        // ======================================

        clearAuthSession();

        // ======================================
        // REDIRECT
        // ======================================

        window.location.replace(
          "/register"
        );
      } catch (error) {
        console.error(
          "Account deletion failed:",
          error
        );

        setDeleteError(
          error.message ||
            "Unable to delete account."
        );
      } finally {
        setIsDeleting(false);
      }
    };

  return (
    <div className="dashboard-page">

      <div className="dashboard-container">

        {/* ======================================
            TOP BAR
        ====================================== */}

        <div className="dashboard-topbar">

          <button
            type="button"
            className="back-button"
            onClick={() => {
              window.location.href =
                "/dashboard";
            }}
          >
            <ArrowLeft
              size={17}
            />

            Dashboard
          </button>

          <button
            type="button"
            className="dashboard-logout-button"
            onClick={
              logoutUser
            }
          >
            <LogOut
              size={16}
            />

            Log Out
          </button>

        </div>

        {/* ======================================
            HEADER
        ====================================== */}

        <div className="dashboard-header">

          <div className="dashboard-header-icon">

            <UserRound
              size={25}
            />

          </div>

          <span className="dashboard-label">
            YOUR SKILLPATH PROFILE
          </span>

          <h1>
            Welcome,
            <strong>
              {" "}
              {user?.name ||
                "SkillPath User"}
            </strong>
          </h1>

          <p>
            Manage your account,
            security, career
            assessment and roadmap
            progress in one place.
          </p>

        </div>

        {/* ======================================
            ACCOUNT INFORMATION
        ====================================== */}

        <div className="dashboard-career-card profile-account-card">

          <div className="profile-account-content">

            <span className="dashboard-small-label">
              ACCOUNT INFORMATION
            </span>

            {!isEditing ? (
              <>
                <h2>
                  {user?.name ||
                    "SkillPath User"}
                </h2>

                <p className="profile-email">

                  <Mail
                    size={16}
                  />

                  {user?.email ||
                    "Email unavailable"}

                </p>

                <div className="profile-edit-actions">

                  <button
                    type="button"
                    className="profile-edit-button"
                    onClick={
                      handleEdit
                    }
                  >
                    <Pencil
                      size={16}
                    />

                    Edit Profile
                  </button>

                  <button
                    type="button"
                    className="profile-edit-button"
                    onClick={
                      handleStartPasswordEdit
                    }
                  >
                    <KeyRound
                      size={16}
                    />

                    Change Password
                  </button>

                </div>
              </>
            ) : (
              <div className="profile-edit-form">

                <label
                  htmlFor="profileName"
                >
                  Full Name
                </label>

                <div className="auth-input-wrapper">

                  <UserRound
                    size={18}
                  />

                  <input
                    id="profileName"
                    type="text"
                    value={
                      editedName
                    }
                    maxLength={60}
                    disabled={
                      isSaving
                    }
                    autoComplete="name"
                    onChange={(
                      event
                    ) => {
                      setEditedName(
                        event.target
                          .value
                      );

                      setProfileError(
                        ""
                      );
                    }}
                  />

                </div>

                <div className="profile-edit-actions">

                  <button
                    type="button"
                    className="profile-cancel-button"
                    disabled={
                      isSaving
                    }
                    onClick={
                      handleCancel
                    }
                  >
                    <X
                      size={16}
                    />

                    Cancel
                  </button>

                  <button
                    type="button"
                    className="profile-save-button"
                    disabled={
                      isSaving ||
                      editedName
                        .trim()
                        .length < 2
                    }
                    onClick={
                      handleSaveProfile
                    }
                  >
                    <Save
                      size={16}
                    />

                    {isSaving
                      ? "Saving..."
                      : "Save Changes"}
                  </button>

                </div>

              </div>
            )}

            {profileError && (
              <div className="auth-message auth-error profile-message">
                {profileError}
              </div>
            )}

            {profileSuccess && (
              <div className="auth-message auth-success profile-message">
                {profileSuccess}
              </div>
            )}

          </div>

          <div className="dashboard-career-icon">

            <Compass
              size={28}
            />

          </div>

        </div>

        {/* ======================================
            ACCOUNT SECURITY
        ====================================== */}

        <div
          id="account-security"
          className="dashboard-career-card profile-security-card"
        >

          <div className="profile-account-content">

            <span className="dashboard-small-label">
              ACCOUNT SECURITY
            </span>

            <h2>
              Password
            </h2>

            <p>
              Keep your SkillPath
              account secure by using
              a strong password.
            </p>

            {!isPasswordEditing ? (
              <button
                type="button"
                className="profile-edit-button"
                onClick={
                  handleStartPasswordEdit
                }
              >
                <KeyRound
                  size={16}
                />

                Change Password
              </button>
            ) : (
              <div className="profile-password-form">

                {/* CURRENT PASSWORD */}

                <div className="profile-password-field">

                  <label
                    htmlFor="currentPassword"
                  >
                    Current Password
                  </label>

                  <div className="profile-password-input-wrapper">

                    <KeyRound
                      size={18}
                    />

                    <input
                      id="currentPassword"
                      type={
                        showCurrentPassword
                          ? "text"
                          : "password"
                      }
                      value={
                        currentPassword
                      }
                      disabled={
                        isPasswordSaving
                      }
                      autoComplete="current-password"
                      placeholder="Enter current password"
                      onChange={(
                        event
                      ) => {
                        setCurrentPassword(
                          event.target
                            .value
                        );

                        setPasswordError(
                          ""
                        );
                      }}
                    />

                    <button
                      type="button"
                      className="profile-password-toggle"
                      onClick={() => {
                        setShowCurrentPassword(
                          (value) =>
                            !value
                        );
                      }}
                    >
                      {showCurrentPassword ? (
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

                {/* NEW PASSWORD */}

                <div className="profile-password-field">

                  <label
                    htmlFor="newPassword"
                  >
                    New Password
                  </label>

                  <div className="profile-password-input-wrapper">

                    <KeyRound
                      size={18}
                    />

                    <input
                      id="newPassword"
                      type={
                        showNewPassword
                          ? "text"
                          : "password"
                      }
                      value={
                        newPassword
                      }
                      disabled={
                        isPasswordSaving
                      }
                      autoComplete="new-password"
                      placeholder="Minimum 8 characters"
                      onChange={(
                        event
                      ) => {
                        setNewPassword(
                          event.target
                            .value
                        );

                        setPasswordError(
                          ""
                        );
                      }}
                    />

                    <button
                      type="button"
                      className="profile-password-toggle"
                      onClick={() => {
                        setShowNewPassword(
                          (value) =>
                            !value
                        );
                      }}
                    >
                      {showNewPassword ? (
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

                {/* CONFIRM PASSWORD */}

                <div className="profile-password-field">

                  <label
                    htmlFor="confirmPassword"
                  >
                    Confirm New Password
                  </label>

                  <div className="profile-password-input-wrapper">

                    <KeyRound
                      size={18}
                    />

                    <input
                      id="confirmPassword"
                      type={
                        showConfirmPassword
                          ? "text"
                          : "password"
                      }
                      value={
                        confirmPassword
                      }
                      disabled={
                        isPasswordSaving
                      }
                      autoComplete="new-password"
                      placeholder="Confirm new password"
                      onChange={(
                        event
                      ) => {
                        setConfirmPassword(
                          event.target
                            .value
                        );

                        setPasswordError(
                          ""
                        );
                      }}
                    />

                    <button
                      type="button"
                      className="profile-password-toggle"
                      onClick={() => {
                        setShowConfirmPassword(
                          (value) =>
                            !value
                        );
                      }}
                    >
                      {showConfirmPassword ? (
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

                <div className="profile-password-hint">
                  Password must contain
                  at least 8 characters
                  and must be different
                  from your current
                  password.
                </div>

                <div className="profile-edit-actions">

                  <button
                    type="button"
                    className="profile-cancel-button"
                    disabled={
                      isPasswordSaving
                    }
                    onClick={
                      handleCancelPassword
                    }
                  >
                    <X
                      size={16}
                    />

                    Cancel
                  </button>

                  <button
                    type="button"
                    className="profile-save-button"
                    disabled={
                      isPasswordSaving ||
                      !currentPassword ||
                      newPassword.length <
                        8 ||
                      confirmPassword.length <
                        8
                    }
                    onClick={
                      handleChangePassword
                    }
                  >
                    <Save
                      size={16}
                    />

                    {isPasswordSaving
                      ? "Changing..."
                      : "Save Password"}
                  </button>

                </div>

              </div>
            )}

            {passwordError && (
              <div className="auth-message auth-error profile-message">
                {passwordError}
              </div>
            )}

            {passwordSuccess && (
              <div className="auth-message auth-success profile-message">
                {passwordSuccess}
              </div>
            )}

          </div>

          <div className="dashboard-career-icon">

            <ShieldCheck
              size={28}
            />

          </div>

        </div>

        {/* ======================================
            DANGER ZONE
        ====================================== */}

        <div
          id="danger-zone"
          className="dashboard-career-card profile-danger-card"
        >

          <div className="profile-account-content">

            <span className="profile-danger-label">
              DANGER ZONE
            </span>

            <h2>
              Delete Account
            </h2>

            <p>
              Permanently delete your
              SkillPath account,
              assessments and roadmap
              progress. This action
              cannot be undone.
            </p>

            {!isDeleteOpen ? (
              <button
                type="button"
                className="profile-danger-button"
                onClick={
                  handleStartDeleteAccount
                }
              >
                <Trash2
                  size={16}
                />

                Delete Account
              </button>
            ) : (
              <div className="profile-delete-form">

                <div className="profile-delete-warning">

                  <AlertTriangle
                    size={20}
                  />

                  <div>

                    <strong>
                      This action is permanent.
                    </strong>

                    <p>
                      Your account,
                      assessments and
                      roadmap progress
                      will be permanently
                      deleted.
                    </p>

                  </div>

                </div>

                {/* CURRENT PASSWORD */}

                <div className="profile-password-field">

                  <label
                    htmlFor="deletePassword"
                  >
                    Current Password
                  </label>

                  <div className="profile-password-input-wrapper">

                    <KeyRound
                      size={18}
                    />

                    <input
                      id="deletePassword"
                      type={
                        showDeletePassword
                          ? "text"
                          : "password"
                      }
                      value={
                        deletePassword
                      }
                      disabled={
                        isDeleting
                      }
                      autoComplete="current-password"
                      placeholder="Enter your current password"
                      onChange={(
                        event
                      ) => {
                        setDeletePassword(
                          event.target
                            .value
                        );

                        setDeleteError(
                          ""
                        );
                      }}
                    />

                    <button
                      type="button"
                      className="profile-password-toggle"
                      onClick={() => {
                        setShowDeletePassword(
                          (value) =>
                            !value
                        );
                      }}
                    >
                      {showDeletePassword ? (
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

                {/* DELETE CONFIRMATION */}

                <div className="profile-password-field">

                  <label
                    htmlFor="deleteConfirmation"
                  >
                    Type DELETE to confirm
                  </label>

                  <input
                    id="deleteConfirmation"
                    type="text"
                    className="profile-delete-confirm-input"
                    value={
                      deleteConfirmation
                    }
                    disabled={
                      isDeleting
                    }
                    autoComplete="off"
                    placeholder="DELETE"
                    onChange={(
                      event
                    ) => {
                      setDeleteConfirmation(
                        event.target
                          .value
                      );

                      setDeleteError(
                        ""
                      );
                    }}
                  />

                </div>

                {deleteError && (
                  <div className="auth-message auth-error profile-message">
                    {deleteError}
                  </div>
                )}

                <div className="profile-delete-actions">

                  <button
                    type="button"
                    className="profile-cancel-button"
                    disabled={
                      isDeleting
                    }
                    onClick={
                      handleCancelDeleteAccount
                    }
                  >
                    <X
                      size={16}
                    />

                    Cancel
                  </button>

                  <button
                    type="button"
                    className="profile-danger-button"
                    disabled={
                      isDeleting ||
                      !deletePassword ||
                      deleteConfirmation
                        .trim()
                        .toUpperCase() !==
                        "DELETE"
                    }
                    onClick={
                      handleDeleteAccount
                    }
                  >
                    <Trash2
                      size={16}
                    />

                    {isDeleting
                      ? "Deleting..."
                      : "Delete Permanently"}
                  </button>

                </div>

              </div>
            )}

          </div>

          <div className="profile-danger-icon">

            <AlertTriangle
              size={28}
            />

          </div>

        </div>

        {/* ======================================
            CAREER STATS
        ====================================== */}

        <div className="dashboard-stats">

          <div className="dashboard-stat-card">

            <div className="dashboard-stat-heading">

              <div>

                <span>
                  RECOMMENDED CAREER
                </span>

                <h2>
                  {recommendedCareer}
                </h2>

              </div>

              <Target
                size={24}
              />

            </div>

            <p>
              Your career
              recommendation based
              on your latest
              SkillPath assessment.
            </p>

          </div>

          <div className="dashboard-stat-card">

            <div className="dashboard-stat-heading">

              <div>

                <span>
                  WEIGHTED SKILL MATCH
                </span>

                <h2>
                  {skillMatch === null ? "—" : `${skillMatch}%`}
                </h2>

              </div>

              <TrendingUp
                size={24}
              />

            </div>

            <div className="dashboard-progress">

              <div
                className="dashboard-progress-fill"
                style={{
                  width:
                    `${skillMatch ?? 0}%`,
                }}
              />

            </div>

            <p>
              Selected starter-skill match, not a prediction of hiring success.
            </p>

          </div>

        </div>

        {/* ======================================
            PROFILE INFORMATION
        ====================================== */}

        <div className="dashboard-info-grid">

          <div className="dashboard-info-card">

            <CheckCircle2
              size={22}
            />

            <div>

              <span>
                ASSESSMENT
              </span>

              <strong>
                {careerStatus === "loading" ? "Loading…" : careerStatus === "error" ? "Unavailable" : assessment ? "Completed" : "Not completed"}
              </strong>

            </div>

          </div>

          <div className="dashboard-info-card">

            <Map
              size={22}
            />

            <div>

              <span>
                ROADMAP PROGRESS
              </span>

              <strong>
                {roadmapPercentage === null ? "—" : `${roadmapPercentage}%`}
              </strong>

            </div>

          </div>

          <div className="dashboard-info-card">

            <LayoutDashboard
              size={22}
            />

            <div>

              <span>
                COMPLETED ITEMS
              </span>

              <strong>
                {careerStatus === "ready" && assessment ? `${completedRoadmapItems} / ${totalRoadmapSkills}` : "—"}
              </strong>

            </div>

          </div>

          <div className="dashboard-info-card">

            <Target
              size={22}
            />

            <div>

              <span>
                CAREER INTEREST
              </span>

              <strong>
                {assessment?.careerInterest || "Not available"}
              </strong>

            </div>

          </div>

        </div>

      </div>

    </div>
  );
}

export default Profile;