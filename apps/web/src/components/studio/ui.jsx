// Page chrome shared by the studio screens.
import React, { useEffect } from "react";
import { X } from "lucide-react";
import { useStudioTheme } from "./theme";
import { AmbientBackdrop } from "./artifacts";
import SangamLogo from "../SangamLogo";

export function StudioPage({ className = "", children, ...props }) {
  const t = useStudioTheme();
  return (
    <div className={`sgm-root relative w-full flex flex-col antialiased ${t.bg} ${className}`} {...props}>
      <AmbientBackdrop />
      {children}
    </div>
  );
}

export function Brand({ onClick, tag }) {
  const t = useStudioTheme();
  return (
    <button type="button" onClick={onClick} className="flex items-center gap-2.5 p-0 cursor-pointer min-w-0">
      <SangamLogo size={28} />
      {tag && (
        <span className={`hidden sm:inline text-[10px] font-mono px-2 py-0.5 rounded border ${t.hairline} ${t.muted}`}>{tag}</span>
      )}
    </button>
  );
}

export function Modal({ title, icon: Icon, onClose, children }) {
  const t = useStudioTheme();
  useEffect(() => {
    if (!onClose) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="sgm-overlay fixed inset-0 z-50 bg-[#0E1622]/55 backdrop-blur-md flex items-center justify-center p-4">
      <div role="dialog" aria-modal="true" aria-label={title} className={`sgm-dialog w-full max-w-md rounded-2xl border p-6 ${t.card}`} style={{ backgroundColor: "var(--bg-card)" }}>
        <div className="flex items-center justify-between gap-3 mb-3">
          <h2 className="m-0 flex items-center gap-2 text-base font-semibold tracking-tight">
            {Icon && <Icon className={`w-4 h-4 ${t.accentText}`} />}
            {title}
          </h2>
          {onClose && (
            <button type="button" onClick={onClose} aria-label="Close dialog" className={`p-1.5 rounded-lg cursor-pointer ${t.hover}`}>
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}
