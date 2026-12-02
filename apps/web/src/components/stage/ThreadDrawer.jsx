// Slide-over drawer with the room thread and the participant roster.
import React, { useEffect, useRef, useState } from "react";
import { Paperclip, Send, Smile, X } from "lucide-react";
import EmojiPicker from "../EmojiPicker";
import { useStudioTheme } from "../studio/theme";

function Attachment({ item }) {
  const t = useStudioTheme();
  if (item.fileType?.startsWith("image/") || item.data?.startsWith("[Image:")) {
    return (
      <a href={item.fileUrl} target="_blank" rel="noreferrer">
        <img src={item.fileUrl} alt={item.fileName || "attachment"} className="mt-1.5 max-w-full max-h-44 rounded-md block" />
      </a>
    );
  }
  return (
    <a href={item.fileUrl} download={item.fileName || "file"} className={`mt-1.5 inline-flex items-center gap-1.5 text-xs ${t.accentText}`}>
      <Paperclip className="w-3.5 h-3.5" />
      {item.fileName || "Attachment"}
    </a>
  );
}

function Thread({ messages, username, onSend, onSendFile }) {
  const t = useStudioTheme();
  const [draft, setDraft] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const listRef = useRef(null);
  const fileRef = useRef(null);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages]);

  const send = () => {
    if (!draft.trim()) return;
    onSend(draft);
    setDraft("");
  };
  const tool = `shrink-0 p-1.5 rounded-lg cursor-pointer ${t.hover}`;

  return (
    <>
      <div ref={listRef} className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-3">
        {messages.length === 0 && <p className={`m-0 mt-10 text-center text-xs ${t.muted}`}>No chat messages yet. Send a greeting.</p>}
        {messages.map((item) => (
          <div key={item.id} className={`rounded-xl border px-3 py-2 ${item.sender === (username || "You") ? t.accentSoft : t.surface}`}>
            <div className="text-[11px] font-semibold">{item.sender}</div>
            <div className="text-xs leading-relaxed break-words">{item.data}</div>
            {item.fileUrl && <Attachment item={item} />}
          </div>
        ))}
      </div>

      <div className={`relative p-2.5 border-t flex items-center gap-1 ${t.strip}`}>
        <EmojiPicker
          isOpen={pickerOpen}
          onClose={() => setPickerOpen(false)}
          onSelectEmoji={(emoji) => {
            setDraft((prev) => prev + emoji);
            setPickerOpen(false);
          }}
        />
        <input
          type="file"
          ref={fileRef}
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onSendFile(file);
            e.target.value = "";
          }}
        />
        <button type="button" className={tool} title="Attach file or image" onClick={() => fileRef.current?.click()}>
          <Paperclip className="w-4 h-4" />
        </button>
        <button type="button" className={tool} title="Insert emoji" onClick={() => setPickerOpen((o) => !o)}>
          <Smile className="w-4 h-4" />
        </button>
        <input
          type="text"
          aria-label="Message"
          placeholder="Type a message or :emoji:..."
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          className={`flex-1 min-w-0 px-3 py-2 rounded-lg border text-xs outline-none ${t.input}`}
        />
        <button type="button" title="Send message" onClick={send} className={`shrink-0 p-2 rounded-lg cursor-pointer ${t.accentBg}`}>
          <Send className="w-3.5 h-3.5" />
        </button>
      </div>
    </>
  );
}

export default function ThreadDrawer({ tab, onTab, onClose, peopleCount, people, ...thread }) {
  const t = useStudioTheme();
  if (!tab) return null;
  const tabClass = (name) => `px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${tab === name ? `border ${t.accentSoft}` : t.muted}`;

  return (
    <aside aria-label="Thread and people" className={`sgm-drawer fixed lg:static inset-y-0 right-0 z-40 w-[min(320px,100vw)] shrink-0 border-l flex flex-col min-h-0 ${t.card}`}>
      <div className={`h-12 shrink-0 px-3.5 border-b flex items-center justify-between ${t.strip}`}>
        <div role="tablist" className="flex items-center gap-1">
          <button type="button" role="tab" aria-selected={tab === "chat"} className={tabClass("chat")} onClick={() => onTab("chat")}>Thread</button>
          <button type="button" role="tab" aria-selected={tab === "people"} className={tabClass("people")} onClick={() => onTab("people")}>People ({peopleCount})</button>
        </div>
        <button type="button" onClick={onClose} title="Close panel" className={`p-1 rounded-lg cursor-pointer ${t.hover}`}>
          <X className="w-4 h-4" />
        </button>
      </div>
      {tab === "chat" ? <Thread {...thread} /> : people}
    </aside>
  );
}
