import React from "react";
import { render, screen } from "@testing-library/react";
import { ThemeProvider, useTheme, THEME_COLOR } from "../ThemeContext";

function TestConsumer() {
  const { theme, isDark, toggleTheme, setTheme } = useTheme();
  return (
    <div>
      <span data-testid="current-theme">{theme}</span>
      <span data-testid="is-dark">{String(isDark)}</span>
      <button onClick={toggleTheme} data-testid="toggle-btn">Toggle</button>
      <button onClick={() => setTheme("light")} data-testid="set-light-btn">Set Light</button>
    </div>
  );
}

const renderTheme = () =>
  render(
    <ThemeProvider>
      <TestConsumer />
    </ThemeProvider>
  );

describe("ThemeContext (single Midnight brass theme)", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute("data-theme");
    document.head.innerHTML = '<meta name="theme-color" content="#000000">';
  });

  test("always provides the one theme and marks the document", () => {
    renderTheme();
    expect(screen.getByTestId("current-theme").textContent).toBe("dark");
    expect(screen.getByTestId("is-dark").textContent).toBe("true");
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    expect(document.querySelector('meta[name="theme-color"]').getAttribute("content")).toBe(THEME_COLOR);
  });

  test("ignores a stale light preference and clears it", () => {
    localStorage.setItem("sangam_theme", "light");
    renderTheme();
    expect(screen.getByTestId("current-theme").textContent).toBe("dark");
    expect(localStorage.getItem("sangam_theme")).toBeNull();
  });

  test("toggleTheme and setTheme do nothing", () => {
    renderTheme();
    screen.getByTestId("toggle-btn").click();
    screen.getByTestId("set-light-btn").click();
    expect(screen.getByTestId("current-theme").textContent).toBe("dark");
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
  });
});
