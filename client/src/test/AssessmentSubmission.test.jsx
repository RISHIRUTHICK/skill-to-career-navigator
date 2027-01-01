import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Assessment from "../Pages/Assessment";

const account = { id: "user-123", name: "Test User" };
const marker = "test-session-marker";
const prefix = `skillPathSyncPending:${account.id}:`;
let request;
let acknowledged;

function response(status, data) {
  return { status, ok: status >= 200 && status < 300, json: async () => data };
}
function pendingKeys() {
  return Object.keys(localStorage).filter(key => key.startsWith(prefix));
}
function reportPosts() {
  return request.mock.calls.filter(([url, options]) => String(url).endsWith("/api/assessments/reports") && options?.method === "POST");
}
async function completeAssessment(user) {
  for (const choices of [
    ["Computer Science"], ["Python", "Machine Learning"],
    ["Internship experience"], ["Intermediate"], ["Data Science & AI"],
  ]) {
    for (const name of choices) await user.click(screen.getByRole("button", { name }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
  }
  expect(screen.getByText("STEP 6 OF 6")).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Review your assessment" })).toBeInTheDocument();
  const generate = screen.getByRole("button", { name: "Generate Roadmap" });
  expect(generate).toBeEnabled();
  await user.click(generate);
}

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("skillPathUser", JSON.stringify(account));
  localStorage.setItem("skillPathSessionMarker", marker);
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  acknowledged = null;
  request = vi.fn(async (url, options) => {
    const path = new URL(url, window.location.origin).pathname;
    if (path === "/api/assessments/reports" && options?.method === "POST") {
      const { report } = JSON.parse(options.body);
      acknowledged = report;
      return response(201, { success: true, assessmentId: "assessment-123", assessment: report });
    }
    if (path.endsWith("/progress") && options?.method === "GET" && acknowledged) {
      return response(200, { success: true, reportId: acknowledged.completedAt, completedSteps: [] });
    }
    throw new Error(`Unexpected test request: ${path}`);
  });
  vi.stubGlobal("fetch", request);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("Assessment submission", () => {
  it("sends an account-scoped weighted report and removes its recovery copy after exact confirmation", async () => {
    const user = userEvent.setup();
    render(<Assessment />);
    await completeAssessment(user);
    expect(await screen.findByRole("heading", { name: "Your career roadmap is ready." })).toBeInTheDocument();
    expect(await screen.findByRole("progressbar", { name: "Learning progress" })).toHaveAttribute("aria-valuenow", "0");
    expect(reportPosts()).toHaveLength(1);
    const [, options] = reportPosts()[0];
    expect(options).toEqual(expect.objectContaining({
      credentials: "include", cache: "no-store",
      headers: { "Content-Type": "application/json", "X-SkillPath-Request": "1", "X-SkillPath-Session": marker },
    }));
    const body = JSON.parse(options.body);
    expect(body.accountId).toBe(account.id);
    expect(body.report).toEqual(expect.objectContaining({
      education: "Computer Science", technicalSkills: ["Python", "Machine Learning"],
      experience: "Internship experience", problemSolving: "Intermediate",
      careerInterest: "Data Science & AI", recommendedCareer: "Data Science & AI",
      skillMatch: 55, matchedSkills: ["Python", "Machine Learning"],
      missingSkills: ["Data Science", "SQL"], roadmap: expect.arrayContaining([expect.objectContaining({ title: "Learn SQL" })]),
    }));
    expect(Number.isFinite(Date.parse(body.report.completedAt))).toBe(true);
    expect(pendingKeys()).toHaveLength(0);
    expect(localStorage.getItem("skillPathAssessment")).toBeNull();
    expect(localStorage.getItem(`skillPathAssessment:${account.id}`)).toBeNull();
  }, 20000);

  it("refuses to store or upload an assessment without an authenticated session marker", async () => {
    localStorage.removeItem("skillPathSessionMarker");
    const user = userEvent.setup();
    render(<Assessment />);
    await completeAssessment(user);
    expect(await screen.findByRole("alert")).toHaveTextContent(/could not be confirmed or queued/i);
    expect(screen.getByRole("heading", { name: "Review your assessment" })).toBeInTheDocument();
    expect(request).not.toHaveBeenCalled();
    expect(Object.keys(localStorage).filter(key => /^skillPath(Assessment|SyncPending)/.test(key))).toHaveLength(0);
  }, 20000);

  it("keeps an account-scoped recovery copy when the network is unavailable", async () => {
    request.mockRejectedValue(new TypeError("Network unavailable"));
    const user = userEvent.setup();
    render(<Assessment />);
    await completeAssessment(user);
    expect(await screen.findByText(/recovery copy is queued on this browser/i)).toBeInTheDocument();
    expect(await screen.findByText(/progress has not been confirmed/i)).toBeInTheDocument();
    expect(reportPosts().length).toBeGreaterThan(0);
    const [key] = pendingKeys();
    expect(pendingKeys()).toHaveLength(1);
    const queued = JSON.parse(localStorage.getItem(key));
    expect(queued).toEqual(JSON.parse(reportPosts()[0][1].body).report);
    expect(key).toBe(prefix + queued.completedAt);
    expect(localStorage.getItem("skillPathAssessment")).toBeNull();
    expect(localStorage.getItem("skillPathSyncPending")).toBeNull();
  }, 20000);
});
