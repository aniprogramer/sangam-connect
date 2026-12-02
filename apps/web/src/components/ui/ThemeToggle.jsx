import React from "react";
import { flushSync } from "react-dom";
import { useTheme } from "../../contexts/ThemeContext";
import styles from "./ThemeToggle.module.css";

const SunIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2" />
    <path d="M12 20v2" />
    <path d="m4.93 4.93 1.41 1.41" />
    <path d="m17.66 17.66 1.41 1.41" />
    <path d="M2 12h2" />
    <path d="M20 12h2" />
    <path d="m6.34 17.66-1.41 1.41" />
    <path d="m19.07 4.93-1.41 1.41" />
  </svg>
);

const MoonIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
  </svg>
);

export default function ThemeToggle({ className = "", style }) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  // The new theme grows as a circle out of the button. Plain swap without View Transitions.
  const handleClick = (event) => {
    if (!document.startViewTransition || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      toggleTheme();
      return;
    }
    const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
    const x = left + width / 2;
    const y = top + height / 2;
    const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));

    document.startViewTransition(() => flushSync(toggleTheme)).ready.then(
      () =>
        document.documentElement.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
          { duration: 550, easing: "cubic-bezier(0.77, 0, 0.175, 1)", pseudoElement: "::view-transition-new(root)" }
        ),
      () => {} // skipped by a newer click: the theme is already applied
    );
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={`Switch to ${isDark ? "light" : "dark"} theme`}
      aria-pressed={!isDark}
      title={`Switch to ${isDark ? "light" : "dark"} theme`}
      className={`${styles.themeToggleBtn} ${className}`}
      style={style}
    >
      <span className={styles.iconWrapper}>
        {isDark ? <SunIcon /> : <MoonIcon />}
      </span>
    </button>
  );
}
