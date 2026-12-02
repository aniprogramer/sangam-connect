import React, { useState } from "react";
import { useStudioTheme } from "./studio/theme";

const QUICK_EMOJIS = ["👍", "❤️", "😂", "🎉", "👏", "🔥", "🙌", "🚀", "💡", "👋"];

const EMOJI_CATEGORIES = {
  Reactions: ["👍", "👎", "❤️", "🔥", "🎉", "👏", "🙌", "✨", "💯", "🚀"],
  Smiles: ["😀", "😃", "😄", "😁", "😆", "😅", "😂", "🤣", "😊", "😇", "🙂", "😉", "😍", "🥰", "😘", "😎"],
  Gestures: ["👋", "✋", "👌", "🤌", "✌️", "🤞", "🤟", "🤘", "🤙", "👈", "👉", "👆", "👇", "🙏"],
  Objects: ["💡", "💻", "📱", "🔔", "⭐", "☕", "🍕", "🎯", "📊", "🔒", "🔑", "⚡"],
};

export { parseEmojiShortcodes } from "@sangam/shared";

export default function EmojiPicker({ onSelectEmoji, isOpen, onClose }) {
  const [activeTab, setActiveTab] = useState("Reactions");
  const [search, setSearch] = useState("");
  const t = useStudioTheme();

  if (!isOpen) return null;

  const emojiButton = `p-1 rounded-md text-base cursor-pointer ${t.hover}`;
  const currentList = EMOJI_CATEGORIES[activeTab] || [];
  const filteredList = search
    ? Object.values(EMOJI_CATEGORIES)
        .flat()
        .filter((e) => e.includes(search))
    : currentList;

  return (
    <div className={`sgm-pop origin-bottom-left absolute bottom-full left-2 right-2 mb-2 z-40 rounded-xl border p-2 ${t.card}`} role="dialog" aria-label="Emoji Picker">
      <div className="flex flex-wrap gap-0.5">
        {QUICK_EMOJIS.map((emoji) => (
          <button
            key={emoji}
            type="button"
            className={emojiButton}
            onClick={() => onSelectEmoji(emoji)}
          >
            {emoji}
          </button>
        ))}
      </div>

      <div className="my-1.5">
        <input
          type="text"
          className={`w-full box-border px-2 py-1 rounded-lg border text-xs outline-none ${t.input}`}
          placeholder="Search emoji..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {!search && (
        <div className="flex gap-1 mb-1.5">
          {Object.keys(EMOJI_CATEGORIES).map((cat) => (
            <button
              key={cat}
              type="button"
              className={`px-2 py-0.5 rounded-md text-[11px] cursor-pointer ${activeTab === cat ? `border ${t.accentSoft}` : t.muted}`}
              onClick={() => setActiveTab(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-8 max-h-32 overflow-y-auto">
        {filteredList.map((emoji, index) => (
          <button
            key={`${emoji}-${index}`}
            type="button"
            className={emojiButton}
            onClick={() => onSelectEmoji(emoji)}
          >
            {emoji}
          </button>
        ))}
      </div>
    </div>
  );
}
