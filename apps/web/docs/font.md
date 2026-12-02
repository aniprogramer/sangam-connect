# Font Palette

A type system for a community-focused voice and video app. The display face has some character, the body face stays legible at small sizes in dense chat and member lists, and a monospace face handles timestamps, room codes, and invite links.

## Font Stack

| Role | Font | Why |
|---|---|---|
| UI and headings | Plus Jakarta Sans | One sans for body, controls and headlines. |
| Display accent | Instrument Serif (italic) | Single emphasised words in headlines. Scaled to 1.16em with the `sgm-serif` class. |
| Mono | JetBrains Mono | Telemetry, room codes and timers, with tabular numbers. |

All three are available on Google Fonts.

## Type Scale

| Token | Size / Line height | Use |
|---|---|---|
| `display` | 40px / 1.05 | Landing and join screens |
| `h1` | 28px / 1.15 | Page or server title |
| `h2` | 20px / 1.2 | Modal and panel titles |
| `body` | 15px / 1.5 | Chat messages, descriptions |
| `ui` | 13px / 1.4 | Channel names, member names, buttons |
| `caption` | 11px / 1.3 | Timestamps, status labels, uppercase section labels with 0.06em tracking |

## Pairing Notes

- **Use the `ui` size for dense lists.** Member and channel lists read cleaner at 13px with medium weight (500) than at body size.
- **Keep Instrument Serif to accents.** Never use it for body or control text.
- **Use tabular numbers for counts and timers.** Add `font-variant-numeric: tabular-nums` to call durations and participant counts so they don't shift as digits change.
