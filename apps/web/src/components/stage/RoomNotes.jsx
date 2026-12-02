// Per-room scratchpad. ponytail: the API has no notes model, so this stays in this browser.
import React, { useState } from "react";
import { useStudioTheme } from "../studio/theme";

export default function RoomNotes({ roomCode, onClose }) {
  const t = useStudioTheme();
  const key = `sangam_notes_${roomCode}`;
  const [notes, setNotes] = useState(() => localStorage.getItem(key) || "");
  return (
    <div className={`flex-1 min-h-0 w-full max-w-4xl mx-auto box-border rounded-2xl border p-5 sm:p-8 flex flex-col gap-3 ${t.card}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="m-0 text-lg font-semibold">Room Notes</h2>
          <p className={`m-0 text-xs ${t.muted}`}>Saved in this browser only. Other participants do not see them.</p>
        </div>
        <button type="button" onClick={onClose} className={`px-3.5 py-1.5 rounded-lg text-xs cursor-pointer ${t.accentBg}`}>Back to Stage</button>
      </div>
      <textarea
        aria-label="Room notes"
        value={notes}
        onChange={(e) => {
          setNotes(e.target.value);
          localStorage.setItem(key, e.target.value);
        }}
        className={`flex-1 min-h-[200px] w-full box-border rounded-xl border p-4 text-sm leading-relaxed outline-none resize-none ${t.input}`}
      />
    </div>
  );
}
