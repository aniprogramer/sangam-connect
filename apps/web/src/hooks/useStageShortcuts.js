import { useEffect, useRef } from "react";

/** Calls `actions[KEY]` (uppercase letter or "Escape") unless the user is typing. */
export function useStageShortcuts(actions) {
  const latest = useRef(actions);
  latest.current = actions;
  useEffect(() => {
    const onKeyDown = (e) => {
      const { tagName, isContentEditable } = e.target;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(tagName) || isContentEditable) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      latest.current[e.key === "Escape" ? "Escape" : e.key.toUpperCase()]?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
