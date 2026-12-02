import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { vi } from "vitest";
import { AuthContext } from "../../contexts/AuthContext";
import { ThemeProvider } from "../../contexts/ThemeContext";
import Authentication from "../authentication";

const mockNavigate = vi.fn();

vi.mock("react-router", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    useLocation: () => ({ pathname: "/register" }),
    useNavigate: () => mockNavigate,
  };
});

vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    useLocation: () => ({ pathname: "/register" }),
    useNavigate: () => mockNavigate,
    Link: ({ children, to, ...props }) => (
      <a href={to} {...props}>
        {children}
      </a>
    ),
  };
});

const mockAuthContext = {
  handleRegister: jest.fn(),
  handleVerifyEmail: jest.fn(),
  handleResendVerification: jest.fn(),
  handleLogin: jest.fn().mockResolvedValue({
    accessToken: "mock-access-token",
    refreshToken: "mock-refresh-token",
    token: "mock-access-token",
    user: { id: "user-1", name: "User", email: "user@example.com" },
  }),
  handleLogout: jest.fn().mockResolvedValue({}),
  pendingVerifyEmail: "",
};

function renderAuth() {
  return render(
    <ThemeProvider>
      <AuthContext.Provider value={mockAuthContext}>
        <Authentication />
      </AuthContext.Provider>
    </ThemeProvider>
  );
}

describe("Authentication Page Theme & Interaction", () => {
  beforeEach(() => {
    localStorage.clear();
    jest.clearAllMocks();
  });

  test("renders the centered studio card and widgets", () => {
    renderAuth();

    expect(screen.getByRole("heading", { name: /Create your account/i })).toBeInTheDocument();
    expect(screen.queryByText("TLS 1.3")).not.toBeInTheDocument();
    expect(screen.getByText("Edge Routing")).toBeInTheDocument();
    expect(screen.getByText("Active Stage")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Free 25m Call/i })).toBeInTheDocument();
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
  });

  test("switches between Sign In and Create Account modes", () => {
    renderAuth();

    fireEvent.click(screen.getByRole("tab", { name: /Sign In/i }));
    expect(screen.getByRole("heading", { name: /Welcome Back/i })).toBeInTheDocument();
    expect(screen.getByText(/Keep me signed in/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Sign In/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /Create Account/i }));
    expect(screen.getByRole("heading", { name: /Create your account/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Full Name/i)).toBeInTheDocument();
  });

  test("submits credentials to handleLogin", () => {
    renderAuth();

    fireEvent.click(screen.getByRole("tab", { name: /Sign In/i }));
    fireEvent.change(screen.getByLabelText("Email Address"), { target: { value: "user@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "secret123" } });
    fireEvent.click(screen.getByRole("button", { name: /^Sign In$/ }));
    expect(mockAuthContext.handleLogin).toHaveBeenCalledWith("user@example.com", "secret123");
  });

  test("has no theme switcher", () => {
    renderAuth();
    expect(screen.queryByLabelText(/Switch to (dark|light) theme/i)).toBeNull();
  });
});
