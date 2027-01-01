import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Dashboard from "../Pages/Dashboard";
import { logoutUser } from "../utils/auth";

vi.mock("../utils/auth", async importOriginal => ({
  ...await importOriginal(), logoutUser: vi.fn(),
}));

const account = { id: "user-123", name: "Test User", email: "test@example.com" };
const marker = "test-session-marker";
const report = {
  education: "Computer Science", technicalSkills: ["Python", "Machine Learning"],
  experience: "Internship experience", problemSolving: "Intermediate", careerInterest: "Data Science & AI",
  recommendedCareer: "Data Science & AI", skillMatch: 55,
  matchedSkills: ["Python", "Machine Learning"], missingSkills: ["Data Science", "SQL"],
  roadmap: [{ step: 1, title: "Learn Data Science", description: "Practice with data." }, { step: 2, title: "Learn SQL", description: "Practice queries." }],
  projects: ["Student Performance Analysis"], recommendations: [], completedAt: "2026-01-01T00:00:00.000Z",
};
let request;
let latest;
let completed;
function response(status, data) {
  return { status, ok: status >= 200 && status < 300, json: async () => data };
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  localStorage.setItem("skillPathUser", JSON.stringify(account));
  localStorage.setItem("skillPathSessionMarker", marker);
  latest = response(200, { success: true, assessment: report });
  completed = [1];
  request = vi.fn(async (url, options) => {
    const path = new URL(url, window.location.origin).pathname;
    if (path === "/api/auth/me") return response(200, { success: true, user: account });
    if (path === "/api/assessments/reports/latest") return latest;
    if (path.endsWith("/progress") && options?.method === "GET") return response(200, { success: true, reportId: report.completedAt, completedSteps: completed });
    throw new Error(`Unexpected test request: ${path}`);
  });
  vi.stubGlobal("fetch", request);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("Dashboard page", () => {
  it("shows an empty dashboard only when the server confirms no assessment exists", async () => {
    latest = response(404, { success: false, message: "No career report found." });
    render(<Dashboard />);
    expect(await screen.findByRole("heading", { name: "Discover your career path" })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /Start assessment/i }).length).toBeGreaterThan(0);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("displays the server-confirmed career report and restores roadmap progress", async () => {
    const user = userEvent.setup();
    render(<Dashboard />);
    const overview = await screen.findByRole("region", { name: "Career overview" });
    expect(within(overview).getByRole("heading", { name: "Data Science & AI" })).toBeInTheDocument();
    expect(within(overview).getByRole("progressbar", { name: "Weighted skill match" })).toHaveAttribute("aria-valuenow", "55");
    expect(within(overview).getByText("Python")).toBeInTheDocument();
    expect(within(overview).getByText("SQL")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Privacy & Data" })).toHaveAttribute("href", "/privacy");
    expect(request).toHaveBeenCalledWith(expect.stringMatching(/\/latest\?accountId=user-123$/), expect.objectContaining({
      credentials: "include", headers: { "X-SkillPath-Request": "1", "X-SkillPath-Session": marker },
    }));
    await user.click(within(overview).getByRole("button", { name: /Open roadmap/i }));
    expect(await screen.findByRole("progressbar", { name: "Learning progress" })).toHaveAttribute("aria-valuenow", "50");
    expect(screen.getByRole("checkbox", { name: /Learn Data Science/i })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: /Learn SQL/i })).not.toBeChecked();
  });

  it("shows a recovery screen rather than an empty account when loading fails", async () => {
    latest = response(503, { success: false });
    render(<Dashboard />);
    expect(await screen.findByRole("heading", { name: "Career report unavailable" })).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(/Unable to load your saved report/i);
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Discover your career path" })).not.toBeInTheDocument();
  });

  it("calls logout from the normal dashboard", async () => {
    latest = response(404, { success: false, message: "No career report found." });
    const user = userEvent.setup();
    render(<Dashboard />);
    await user.click(await screen.findByRole("button", { name: /Log out/i }));
    expect(logoutUser).toHaveBeenCalledTimes(1);
  });

  it("retains unconfirmed browser data without presenting it as a verified report", async () => {
    latest = response(404, { success: false, message: "No career report found." });
    const key = `skillPathAssessment:${account.id}`;
    localStorage.setItem(key, JSON.stringify({ ...report, recommendedCareer: "Unconfirmed career" }));
    render(<Dashboard />);
    expect(await screen.findByText(/This dashboard shows only server-saved reports/i)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Discover your career path" })).toBeInTheDocument();
    expect(screen.queryByText("Unconfirmed career")).not.toBeInTheDocument();
    expect(localStorage.getItem(key)).not.toBeNull();
  });
});
