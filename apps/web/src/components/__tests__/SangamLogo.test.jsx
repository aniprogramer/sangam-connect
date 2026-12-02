import React from "react";
import { render, screen } from "@testing-library/react";
import SangamLogo from "../SangamLogo";

describe("SangamLogo", () => {
  test("multiple instances never share a gradient id", () => {
    const { container } = render(
      <>
        <SangamLogo />
        <SangamLogo />
      </>
    );
    const [a, b] = [...container.querySelectorAll("linearGradient")].map((g) => g.id);
    expect(a).not.toBe(b);
    expect(container.querySelectorAll("path")[1].getAttribute("fill")).toBe(`url(#${a})`);
  });

  test("standalone mark is labelled, lockup mark is hidden", () => {
    const { container, rerender } = render(<SangamLogo variant="mark" size="xs" />);
    expect(screen.getByRole("img", { name: "Sangam Connect" })).toHaveAttribute("width", "16");
    rerender(<SangamLogo />);
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(container.textContent).toBe("Sangam connect");
  });

  test("theme prop picks ink; monochrome uses one fill", () => {
    const { container } = render(<SangamLogo variant="monochrome" theme="light" />);
    const fills = [...container.querySelectorAll("path")].map((p) => p.getAttribute("fill"));
    expect(fills).toEqual(["#0E1622", "#0E1622"]);
  });
});

test("defaults to the brass palette for midnight surfaces", () => {
  const { container } = render(<SangamLogo variant="mark" />);
  expect(container.querySelectorAll("path")[0].getAttribute("fill")).toBe("#F1EBDD");
  expect([...container.querySelectorAll("stop")].map((s) => s.getAttribute("stop-color"))).toEqual(["#F1D29A", "#A9793A"]);
});
