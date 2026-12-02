import React from "react";
import fs from "node:fs";
import path from "node:path";
import { render } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { ThemeProvider } from "../../contexts/ThemeContext";
import { studioTheme } from "../studio/theme";
import { AudioEqualizer, LatencySparkline, SfuTopologyDiagram } from "../studio/artifacts";

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const luminance = (color) => {
  const [r, g, b] = color.map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (fg, bg, alpha = 1) => {
  const mixed = fg.map((v, i) => v * alpha + bg[i] * (1 - alpha));
  const [hi, lo] = [luminance(mixed), luminance(bg)].sort((a, b) => b - a);
  return (hi + 0.05) / (lo + 0.05);
};
/** First `text-[#hex]/NN` in a class string. */
const textColor = (classes) => {
  const [, hex, alpha = "100"] = classes.match(/(?:^|\s)text-\[(#[0-9A-Fa-f]{6})\](?:\/(\d+))?/);
  return [rgb(hex), Number(alpha) / 100];
};
const background = (classes) => rgb(classes.match(/bg-\[(#[0-9A-Fa-f]{6})\]/)[1]);

describe("studio contrast tokens (Midnight brass)", () => {
  const theme = studioTheme;
  const page = background(theme.bg);

  it.each(["bg", "muted", "subtle", "accentText"])("%s text reaches 4.5:1 on the page and card colours", (token) => {
    const [color, alpha] = textColor(theme[token]);
    expect(contrast(color, page, alpha)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(color, background(theme.card), alpha)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(["accentBg", "rustBg"])("%s button label reaches 4.5:1", (token) => {
    const [color, alpha] = textColor(theme[token]);
    expect(contrast(color, background(theme[token]), alpha)).toBeGreaterThanOrEqual(4.5);
  });

  it("palette.css muted text reaches 4.5:1 on every surface", () => {
    const css = fs.readFileSync(path.resolve(__dirname, "../../styles/palette.css"), "utf8");
    const [, r, g, b, a] = css.match(/--text-muted: rgba\((\d+), (\d+), (\d+), ([\d.]+)\)/);
    for (const surface of ["#0E1622", "#16222F", "#1B2632"]) {
      expect(contrast([+r, +g, +b], rgb(surface), +a)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("palette.css defines one theme only", () => {
    const css = fs.readFileSync(path.resolve(__dirname, "../../styles/palette.css"), "utf8");
    expect(css).not.toMatch(/data-theme="light"/);
  });

  it("never uses OS-driven dark: classes", () => {
    expect(JSON.stringify(studioTheme)).not.toMatch(/[\s"]dark:/);
  });
});

describe("studio artifacts", () => {
  const wrap = (node) => render(<ThemeProvider>{node}</ThemeProvider>);

  it("plots one point per latency sample, including flat and single-sample series", () => {
    for (const values of [[10, 30, 20], [5, 5, 5], [12], []]) {
      const { container, unmount } = wrap(<LatencySparkline values={values} />);
      const points = container.querySelector("polyline").getAttribute("points");
      expect(points).not.toMatch(/NaN|Infinity/);
      expect(points.split(" ")).toHaveLength(Math.max(values.length, 2));
      unmount();
    }
  });

  it("draws the peers it is given", () => {
    const { getByText, queryByText } = wrap(<SfuTopologyDiagram peers={[{ label: "Asha", sub: "720p" }]} />);
    expect(getByText("Asha")).toBeInTheDocument();
    expect(queryByText("Peer A")).not.toBeInTheDocument();
  });

  it("stops the equalizer bars when inactive", () => {
    const { container } = wrap(<AudioEqualizer active={false} />);
    expect(container.querySelector(".sgm-bar-1")).toBeNull();
  });
});
