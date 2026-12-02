import React, { createContext, useContext, useEffect } from "react";

// Sangam ships a single theme: Midnight brass. The context stays so existing
// consumers keep working, but there is nothing to switch.
export const THEME = "dark";
export const THEME_COLOR = "#0E1622";
const LEGACY_STORAGE_KEY = "sangam_theme";

const value = { theme: THEME, isDark: true, toggleTheme: () => {}, setTheme: () => {} };

export const ThemeContext = createContext(value);

export const useTheme = () => useContext(ThemeContext);

export const ThemeProvider = ({ children }) => {
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", THEME);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLOR);
    try {
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    } catch {
      // storage unavailable (private mode): nothing to clean up
    }
  }, []);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};
