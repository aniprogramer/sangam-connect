// Full-page notice for rooms that cannot be entered yet or any more.
import React from "react";
import { Brand, StudioPage } from "../studio/ui";
import { useStudioTheme } from "../studio/theme";

export default function RoomGate({ tag, icon: Icon, title, message, actions, onHome }) {
  const t = useStudioTheme();
  return (
    <StudioPage className="min-h-screen">
      <header className="relative z-10 h-16 px-5 flex items-center">
        <Brand onClick={onHome} tag={tag} />
      </header>
      <main className="relative z-10 flex-1 flex items-center justify-center p-5">
        <div className={`w-full max-w-md box-border text-center rounded-3xl border p-8 ${t.card}`}>
          <div className={`mx-auto mb-4 w-12 h-12 rounded-xl border flex items-center justify-center ${t.accentSoft}`}>
            <Icon className="w-5 h-5" />
          </div>
          <h1 className="m-0 text-xl font-semibold">{title}</h1>
          <p className={`m-0 mt-2 mb-6 text-sm leading-relaxed ${t.muted}`}>{message}</p>
          <div className="flex flex-col gap-2">
            {actions.map(({ label, onClick, primary }) => (
              <button key={label} type="button" onClick={onClick} className={`w-full py-3 rounded-xl text-sm cursor-pointer ${primary ? t.accentBg : `border ${t.surface} ${t.hover}`}`}>
                {label}
              </button>
            ))}
          </div>
        </div>
      </main>
    </StudioPage>
  );
}
