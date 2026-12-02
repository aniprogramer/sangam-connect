// Top bar shared by the workspace home and the live stage.
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronDown, History, Home, LayoutDashboard, LogOut, Shield, UserRound } from "lucide-react";
import { getUserInitials } from "@sangam/shared";
import { useStudioTheme } from "../studio/theme";
import SangamLogo from "../SangamLogo";

function Menu({ label, trigger, align = "left", children }) {
  const t = useStudioTheme();
  const [open, setOpen] = useState(false);
  return (
    <div className="relative" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      {trigger({ open, toggle: () => setOpen((o) => !o), label })}
      {open && (
        <div role="menu" aria-label={label} className={`sgm-pop absolute ${align === "right" ? "right-0 origin-top-right" : "left-0 origin-top-left"} top-full mt-1.5 w-60 rounded-xl border p-1.5 z-40 ${t.card}`}>
          {children}
        </div>
      )}
    </div>
  );
}

function MenuItem({ icon: Icon, onClick, className = "", children }) {
  const t = useStudioTheme();
  return (
    <button type="button" role="menuitem" onClick={onClick} className={`w-full px-2.5 py-2 rounded-lg text-left text-xs flex items-center gap-2 cursor-pointer ${t.hover} ${className}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" />
      {children}
    </button>
  );
}

/**
 * `user` is null for guests. `center` and `actions` hold screen-specific controls.
 * `onNavigate` lets the stage leave the call before moving away.
 */
export default function TopCommandBar({ user, guestName, onSignOut, onNavigate, workspaceName = "My Studio", center, actions }) {
  const t = useStudioTheme();
  const navigate = useNavigate();
  const go = onNavigate || navigate;
  const name = user?.name || guestName || "Guest";

  return (
    <header className={`min-h-14 py-2 shrink-0 px-3 sm:px-5 border-b flex flex-wrap md:flex-nowrap items-center justify-between gap-2 relative z-30 ${t.header}`}>
      <div className="flex items-center gap-2 min-w-0">
        <button type="button" onClick={() => go(user ? "/home" : "/")} aria-label={user ? "Sangam Connect dashboard" : "Sangam Connect"} className={`w-8 h-8 shrink-0 p-0 rounded-lg flex items-center justify-center cursor-pointer ${t.hover}`}>
          <SangamLogo variant="mark" size={32} />
        </button>
        <span className={`text-sm ${t.subtle}`} aria-hidden="true">/</span>
        <Menu
          label="Workspace"
          trigger={({ open, toggle }) => (
            <button type="button" onClick={toggle} aria-haspopup="menu" aria-expanded={open} className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-2 cursor-pointer ${t.card} ${t.hover}`}>
              <span className="truncate max-w-[110px] sm:max-w-[200px]">{workspaceName}</span>
              <ChevronDown className={`w-3.5 h-3.5 ${t.muted}`} />
            </button>
          )}
        >
          {!user && <MenuItem icon={Home} onClick={() => go("/")}>Landing page</MenuItem>}
          {user && <MenuItem icon={LayoutDashboard} onClick={() => go("/home")}>Dashboard</MenuItem>}
          {user && <MenuItem icon={History} onClick={() => go("/history")}>Meeting history</MenuItem>}
        </Menu>
      </div>

      {center && <div className="order-last md:order-none w-full md:w-auto flex items-center justify-center gap-2">{center}</div>}

      <div className="flex items-center gap-1.5">
        {actions}
        <Menu
          label="Account"
          align="right"
          trigger={({ open, toggle }) => (
            <button type="button" onClick={toggle} aria-haspopup="menu" aria-expanded={open} aria-label={`Account: ${name}`} title={name} className="w-8 h-8 p-0 rounded-full bg-[#8A6020] text-[#F1EBDD] text-[11px] font-semibold flex items-center justify-center cursor-pointer">
              {getUserInitials(name)}
            </button>
          )}
        >
          <div className={`px-2.5 py-2 border-b mb-1 ${t.hairline}`}>
            <p className="m-0 text-xs font-semibold truncate">{name}</p>
            <p className={`m-0 text-[11px] truncate ${t.muted}`}>{user?.email || "No account"}</p>
          </div>
          {user ? (
            <>
              <MenuItem icon={UserRound} onClick={() => go("/profile")}>Profile &amp; settings</MenuItem>
              {onSignOut && <MenuItem icon={LogOut} onClick={onSignOut} className={t.danger}>Sign Out</MenuItem>}
            </>
          ) : (
            <MenuItem icon={Shield} onClick={() => go("/register")}>Save &amp; Unlock Unlimited</MenuItem>
          )}
        </Menu>
      </div>
    </header>
  );
}
