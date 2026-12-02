// One-click rooms. `rooms` come from real data only: the personal room, history and the current call.
import React from "react";
import { Plus, Radio, Volume2 } from "lucide-react";
import { useStudioTheme } from "../studio/theme";

export default function LiveRoomsStrip({ rooms, activeCode, activeDuration, onJoin, onCreate }) {
  const t = useStudioTheme();
  return (
    <section aria-label="Rooms" className={`relative z-20 shrink-0 px-3 sm:px-5 py-2 border-b flex items-center gap-2.5 overflow-x-auto ${t.strip}`}>
      <span className={`flex items-center gap-1.5 shrink-0 text-[10px] font-mono uppercase tracking-widest ${t.muted}`}>
        <Radio className={`w-3.5 h-3.5 ${t.accentText}`} />
        Rooms
      </span>
      {rooms.map(({ code, label }) => {
        const active = code === activeCode;
        return (
          <button
            key={code}
            type="button"
            aria-current={active ? "true" : undefined}
            onClick={() => !active && onJoin(code)}
            className={`shrink-0 px-3 py-1.5 rounded-xl border flex items-center gap-2 cursor-pointer ${active ? t.cardActive : `${t.card} ${t.hover}`}`}
          >
            <Volume2 className={`w-3.5 h-3.5 ${active ? t.accentText : t.muted}`} />
            <span className="text-xs font-semibold whitespace-nowrap">{label || code}</span>
            {active && activeDuration && (
              <span className={`text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded border ${t.accentSoft}`}>{activeDuration}</span>
            )}
          </button>
        );
      })}
      {onCreate && (
        <button type="button" onClick={onCreate} className={`shrink-0 px-3 py-1.5 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer ${t.accentBg}`}>
          <Plus className="w-3.5 h-3.5" />
          New Room
        </button>
      )}
    </section>
  );
}
