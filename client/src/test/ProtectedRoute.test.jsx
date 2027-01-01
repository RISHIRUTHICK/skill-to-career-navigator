import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ProtectedRoute from "../components/ProtectedRoute";

const account = { id: "user-123", name: "Test User" };
const marker = "test-session-marker";
let request;

function response(status, data) {
  return { status, ok: status >= 200 && status < 300, json: async () => data };
}

function openRoute() {
  return render(<ProtectedRoute><div>Protected Dashboard</div></ProtectedRoute>);
}

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("skillPathSessionMarker", marker);
  localStorage.setItem("skillPathUser", JSON.stringify(account));
  request = vi.fn().mockRejectedValue(new Error("Unexpected request"));
  vi.stubGlobal("fetch", request);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("ProtectedRoute", () => {
  it("allows access only after a valid cookie session is verified", async () => {
    request.mockResolvedValue(response(200, { success: true, user: account }));
    openRoute();
    expect(screen.queryByText("Protected Dashboard")).not.toBeInTheDocument();
    expect(await screen.findByText("Protected Dashboard")).toBeInTheDocument();
    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith(expect.stringMatching(/\/api\/auth\/me$/), expect.objectContaining({
      credentials: "include", cache: "no-store",
      headers: { "X-SkillPath-Request": "1", "X-SkillPath-Session": marker },
    }));
    expect(localStorage.getItem("skillPathSessionMarker")).toBe(marker);
  });

  it("blocks access and clears the rejected session on HTTP 401", async () => {
    request.mockResolvedValue(response(401, { success: false }));
    openRoute();
    await waitFor(() => expect(localStorage.getItem("skillPathSessionMarker")).toBeNull());
    expect(localStorage.getItem("skillPathUser")).toBeNull();
    expect(screen.queryByText("Protected Dashboard")).not.toBeInTheDocument();
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("does not call the backend without a session marker", () => {
    localStorage.removeItem("skillPathSessionMarker");
    openRoute();
    expect(request).not.toHaveBeenCalled();
    expect(screen.queryByText("Protected Dashboard")).not.toBeInTheDocument();
  });

  it("blocks a mismatched account even when the server returns success", async () => {
    request.mockResolvedValue(response(200, { success: true, user: { id: "other-user" } }));
    openRoute();
    expect(await screen.findByText(/saved session does not match your account/i)).toBeInTheDocument();
    expect(screen.queryByText("Protected Dashboard")).not.toBeInTheDocument();
  });

  it("fails closed on network errors and allows a verified retry", async () => {
    request.mockRejectedValueOnce(new TypeError("Network unavailable"));
    const user = userEvent.setup();
    openRoute();
    expect(await screen.findByRole("heading", { name: "Account verification required" })).toBeInTheDocument();
    expect(screen.queryByText("Protected Dashboard")).not.toBeInTheDocument();
    expect(localStorage.getItem("skillPathSessionMarker")).toBe(marker);
    request.mockResolvedValueOnce(response(200, { success: true, user: account }));
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("Protected Dashboard")).toBeInTheDocument();
  });
});
