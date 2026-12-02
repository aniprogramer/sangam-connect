import React from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import PublicOnly from "../PublicOnly";

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/" element={<PublicOnly><p>Landing</p></PublicOnly>} />
        <Route path="/home" element={<p>Dashboard</p>} />
      </Routes>
    </MemoryRouter>
  );
}

describe("PublicOnly", () => {
  beforeEach(() => localStorage.clear());

  test("shows the public page to visitors", () => {
    renderAt("/");
    expect(screen.getByText("Landing")).toBeInTheDocument();
  });

  test("sends signed-in users to the dashboard", () => {
    localStorage.setItem("accessToken", "abc");
    renderAt("/");
    expect(screen.getByText("Dashboard")).toBeInTheDocument();
    expect(screen.queryByText("Landing")).toBeNull();
  });
});
