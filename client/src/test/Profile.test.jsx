import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Profile from "../Pages/Profile";

const account = { id: "user-123", name: "Test User", email: "test@example.com" };
const marker = "test-session-marker";
const report = {
  recommendedCareer: "Data Science & AI", skillMatch: 55, careerInterest: "Data Science & AI",
  roadmap: [{ step: 1, title: "Learn Data Science" }, { step: 2, title: "Learn SQL" }],
};
let request;
let history;
let originalScrollIntoView;
function response(status, data) {
  return { status, ok: status >= 200 && status < 300, json: async () => data };
}
function mutations() {
  return request.mock.calls.filter(([, options]) => /^(POST|PUT|PATCH|DELETE)$/i.test(options?.method || ""));
}
async function openProfile() {
  render(<Profile />);
  expect(await screen.findByRole("heading", { name: "Data Science & AI" })).toBeInTheDocument();
}

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("skillPathSessionMarker", marker);
  localStorage.setItem("skillPathUser", JSON.stringify(account));
  // JSDOM does not implement scrollIntoView on every version.
  vi.stubGlobal("fetch", vi.fn());
  request = globalThis.fetch;
  history = response(200, { success: true, reports: [{ report, completedSteps: [1] }] });
  request.mockImplementation(async (url, options) => {
    const path = new URL(url, window.location.origin).pathname;
    if (path === "/api/assessments/reports/history") return history;
    if (path === "/api/auth/profile" && options?.method === "PUT") {
      return response(200, { success: true, user: { ...account, name: "Updated User" } });
    }
    throw new Error(`Unexpected test request: ${path}`);
  });
  originalScrollIntoView = Object.getOwnPropertyDescriptor(Element.prototype, "scrollIntoView");
  Object.defineProperty(Element.prototype, "scrollIntoView", { configurable: true, writable: true, value: vi.fn() });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  if (originalScrollIntoView) Object.defineProperty(Element.prototype, "scrollIntoView", originalScrollIntoView);
  else delete Element.prototype.scrollIntoView;
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("Profile page", () => {
  it("renders user information, server-confirmed career and roadmap progress", async () => {
    await openProfile();
    expect(screen.getByText("YOUR SKILLPATH PROFILE")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Test User", exact: true })).toBeInTheDocument();
    expect(screen.getByText(account.email)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "55%" })).toBeInTheDocument();
    expect(screen.getByText("50%")).toBeInTheDocument();
    expect(screen.getByText("1 / 2")).toBeInTheDocument();
    expect(request).toHaveBeenCalledWith(expect.stringMatching(/\/reports\/history\?accountId=user-123$/), expect.objectContaining({
      credentials: "include", headers: { "X-SkillPath-Request": "1", "X-SkillPath-Session": marker },
    }));
  });

  it("updates the user's profile name using one authenticated mutation", async () => {
    const user = userEvent.setup();
    await openProfile();
    await user.click(screen.getByRole("button", { name: /Edit Profile/i }));
    const input = screen.getByLabelText("Full Name");
    await user.clear(input);
    await user.type(input, "Updated User");
    await user.click(screen.getByRole("button", { name: /Save Changes/i }));
    expect(await screen.findByText("Profile updated successfully.")).toBeInTheDocument();
    expect(mutations()).toHaveLength(1);
    expect(request).toHaveBeenCalledWith(expect.stringMatching(/\/api\/auth\/profile$/), expect.objectContaining({
      method: "PUT", credentials: "include", body: JSON.stringify({ name: "Updated User" }),
      headers: { "Content-Type": "application/json", "X-SkillPath-Request": "1", "X-SkillPath-Session": marker },
    }));
    expect(JSON.parse(localStorage.getItem("skillPathUser"))).toEqual({ ...account, name: "Updated User" });
  });

  it("rejects mismatched new passwords without sending a mutation", async () => {
    const user = userEvent.setup();
    await openProfile();
    await user.click(screen.getAllByRole("button", { name: "Change Password" })[0]);
    await user.type(screen.getByLabelText("Current Password"), "oldpassword");
    await user.type(screen.getByLabelText("New Password"), "newpassword123");
    await user.type(screen.getByLabelText("Confirm New Password"), "different123");
    const save = screen.getByRole("button", { name: "Save Password" });
    expect(save).toBeEnabled();
    await user.click(save);
    expect(screen.getByText("New password and confirm password do not match.")).toBeInTheDocument();
    expect(mutations()).toHaveLength(0);
  });

  it("requires exact DELETE confirmation before enabling account deletion", async () => {
    const user = userEvent.setup();
    await openProfile();
    await user.click(screen.getByRole("button", { name: "Delete Account" }));
    const button = screen.getByRole("button", { name: "Delete Permanently" });
    expect(button).toBeDisabled();
    await user.type(screen.getByLabelText("Current Password"), "password123");
    const confirmation = screen.getByLabelText("Type DELETE to confirm");
    await user.type(confirmation, "WRONG");
    expect(button).toBeDisabled();
    await user.clear(confirmation);
    await user.type(confirmation, "DELETE");
    expect(button).toBeEnabled();
    expect(mutations()).toHaveLength(0);
  });

  it("does not treat a failed server history request as a completed assessment", async () => {
    history = response(503, { success: false });
    localStorage.setItem(`skillPathAssessment:${account.id}`, JSON.stringify(report));
    render(<Profile />);
    expect(await screen.findByRole("heading", { name: "Unavailable" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Data Science & AI" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "55%" })).not.toBeInTheDocument();
    expect(mutations()).toHaveLength(0);
  });
});
