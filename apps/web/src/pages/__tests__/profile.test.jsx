import React from "react";
import { render, screen, fireEvent, act, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { AuthContext } from "../../contexts/AuthContext";
import { ThemeProvider } from "../../contexts/ThemeContext";
import ProfilePage from "../profile";

const user = {
  name: "Aniket Sharma",
  email: "aniket@example.com",
  username: "aniket-de-7x92",
  isEmailVerified: true,
  createdAt: "2026-03-01T00:00:00Z",
};

function renderProfile(overrides = {}) {
  const auth = {
    userData: user,
    handleLogout: vi.fn(),
    getHistoryOfUser: vi.fn().mockResolvedValue([
      { meetingCode: "a", date: new Date().toISOString() },
      { meetingCode: "a", date: "2025-01-01" },
      { meetingCode: "b", date: "2025-01-02" },
    ]),
    updateProfile: vi.fn().mockResolvedValue(user),
    changePassword: vi.fn().mockResolvedValue({}),
    logoutEverywhere: vi.fn().mockResolvedValue(),
    deleteAccount: vi.fn().mockResolvedValue(),
    ...overrides,
  };
  render(
    <ThemeProvider>
      <MemoryRouter>
        <AuthContext.Provider value={auth}>
          <ProfilePage />
        </AuthContext.Provider>
      </MemoryRouter>
    </ThemeProvider>
  );
  return auth;
}

describe("Profile page", () => {
  beforeEach(() => localStorage.setItem("accessToken", "jwt"));

  it("shows who the user is and their meeting stats", async () => {
    renderProfile();
    expect(screen.getByRole("heading", { level: 1, name: "Aniket Sharma" })).toBeInTheDocument();
    expect(screen.getAllByText("/@aniket-de-7x92").length).toBeGreaterThan(0);
    expect(screen.getByText("Verified")).toBeInTheDocument();
    const stats = screen.getByLabelText("Meeting stats");
    await waitFor(() => expect(stats).toHaveTextContent("3Meetings joined"));
    expect(stats).toHaveTextContent("2Unique rooms");
    expect(stats).toHaveTextContent("1This month");
  });

  it("saves only what changed and validates the handle", async () => {
    const auth = renderProfile();
    const save = screen.getByRole("button", { name: "Save changes" });
    expect(save).toBeDisabled();

    fireEvent.change(screen.getByLabelText("Personal room handle"), { target: { value: "-x" } });
    expect(screen.getByText(/At least 3 characters/)).toBeInTheDocument();
    expect(save).toBeDisabled();

    fireEvent.change(screen.getByLabelText("Personal room handle"), { target: { value: "Aniket" } });
    expect(screen.getByText(/Your room will move to \/@aniket/)).toBeInTheDocument();
    await act(async () => fireEvent.click(save));
    expect(auth.updateProfile).toHaveBeenCalledWith({ username: "aniket" });
  });

  it("changes the password only when the two new entries match", async () => {
    const auth = renderProfile();
    const submit = screen.getByRole("button", { name: "Update password" });
    fireEvent.change(screen.getByLabelText("Current password"), { target: { value: "old" } });
    fireEvent.change(screen.getByLabelText("New password"), { target: { value: "new-secret" } });
    fireEvent.change(screen.getByLabelText("Confirm new password"), { target: { value: "different" } });
    expect(screen.getByText("Passwords do not match.")).toBeInTheDocument();
    expect(submit).toBeDisabled();

    fireEvent.change(screen.getByLabelText("Confirm new password"), { target: { value: "new-secret" } });
    await act(async () => fireEvent.click(submit));
    expect(auth.changePassword).toHaveBeenCalledWith("old", "new-secret");
  });

  it("asks for the password before deleting the account", async () => {
    const auth = renderProfile();
    fireEvent.click(screen.getByRole("button", { name: /Delete account/ }));
    const confirm = screen.getByRole("button", { name: "Delete forever" });
    expect(confirm).toBeDisabled();
    fireEvent.change(within(screen.getByRole("dialog")).getByLabelText("Password"), { target: { value: "secret" } });
    await act(async () => fireEvent.click(confirm));
    expect(auth.deleteAccount).toHaveBeenCalledWith("secret");
  });

  it("signs out of every device", async () => {
    const auth = renderProfile();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Sign out everywhere" })));
    expect(auth.logoutEverywhere).toHaveBeenCalled();
  });
});
