import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { describe, it, expect, beforeEach } from "vitest";
import { ThemeProvider } from "../../contexts/ThemeContext";
import { getGuestSession } from "../../lib/guestSession";
import LandingPage from "../landing";

const Path = () => <div data-testid="path">{useLocation().pathname}</div>;
const renderLanding = () =>
  render(
    <ThemeProvider>
      <MemoryRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="*" element={<Path />} />
        </Routes>
      </MemoryRouter>
    </ThemeProvider>
  );
const path = () => screen.getByTestId("path").textContent;

describe("landing routing", () => {
  beforeEach(() => localStorage.clear());

  it.each([
    ["Sign In", "/login"],
    ["Get Started", "/register"],
    ["Create Account", "/register"],
  ])("%s goes to %s", (name, target) => {
    renderLanding();
    fireEvent.click(screen.getByRole("button", { name }));
    expect(path()).toBe(target);
  });

  it("joins a pasted invite link without creating a guest limit", () => {
    renderLanding();
    fireEvent.change(screen.getByLabelText("Room code or invite link"), { target: { value: "https://x.test/sangam-abc123" } });
    fireEvent.click(screen.getByRole("button", { name: "Join" }));
    expect(path()).toBe("/sangam-abc123");
    expect(getGuestSession("sangam-abc123")).toBeNull();
  });

  it.each([
    ["Video Call", false],
    ["Audio Only", true],
  ])("starts a free %s", (mode, audioOnly) => {
    renderLanding();
    fireEvent.click(screen.getByRole("button", { name: "Start Free 25-Min Call" }));
    fireEvent.click(screen.getByRole("button", { name: mode }));
    fireEvent.click(screen.getByRole("button", { name: "Launch 25m Call" }));
    const code = path().slice(1);
    expect(code).toMatch(/^sangam-/);
    expect(getGuestSession(code)).toMatchObject({ audioOnly, deadline: null });
  });
});
