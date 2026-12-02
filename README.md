<div align="center">

<img src="apps/web/public/favicon.svg" alt="Sangam Connect logo: a brass and ivory S mark on midnight" width="100" />

# Sangam Connect

**Where Voices Converge**

Video meetings for small teams and large webinar-style rooms, built on a LiveKit SFU with a React + Node.js stack.

[![React](https://img.shields.io/badge/React-19.2.7-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8.3.4-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vite.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-5.2.1-000000?style=flat-square&logo=express&logoColor=white)](https://expressjs.com/)
[![Socket.IO](https://img.shields.io/badge/Socket.IO-4.8.3-010101?style=flat-square&logo=socket.io&logoColor=white)](https://socket.io/)
[![MongoDB](https://img.shields.io/badge/Mongoose-9.7.4-47A248?style=flat-square&logo=mongodb&logoColor=white)](https://mongoosejs.com/)
[![LiveKit](https://img.shields.io/badge/LiveKit-SFU-FF5E36?style=flat-square)](https://livekit.io/)
[![License](https://img.shields.io/badge/License-ISC-blue?style=flat-square)](LICENSE)

[Features](#key-features) · [Design system](#design-system) · [Architecture](#system-architecture) · [Quick Start](#getting-started) · [API](#api-reference) · [Contributing](#contributing)

</div>

---

## Table of Contents

- [Overview](#overview)
- [Screenshots](#screenshots)
- [Key Features](#key-features)
- [Design System](#design-system)
- [System Architecture](#system-architecture)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Usage Guide](#usage-guide)
- [API Reference](#api-reference)
- [Testing and Quality](#testing-and-quality)
- [Deployment](#deployment)
- [Troubleshooting](#troubleshooting)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [License](#license)

---

## Overview

Sangam Connect is a video conferencing app. A LiveKit SFU forwards the audio and video. A Node.js API issues LiveKit tokens and handles accounts, room state and moderation. Socket.IO carries chat, reactions, hand-raise, captions and the waiting room.

Each room has server-assigned roles: host, co-host, speaker and attendee. Once a room grows past a set size, new joiners come in as listen-only attendees. A host can then let them speak live, without a rejoin. The web client uses a single dark "Midnight brass" design system. Signed-in users get a dashboard and a profile page, and guests can start a 25-minute call without an account.

---

## Screenshots

> No screenshots are in the repository yet. Add images under `docs/screenshots/` and replace the placeholders below.

| Landing | Sign in | Home |
| :---: | :---: | :---: |
| _TODO: landing.png_ | _TODO: auth.png_ | _TODO: home.png_ |

| Profile | Meeting room |
| :---: | :---: |
| _TODO: profile.png_ | _TODO: meeting.png_ |

---

## Key Features

### Accounts and security
- Email and password sign-up with a 6-digit email OTP (expires in 10 minutes, attempt-limited, resend cooldown).
- JWT access tokens (15 min) with rotating refresh tokens and refresh-token reuse detection.
- Rate limits on the login, register, OTP, refresh, password-change and account-deletion endpoints. Request validation uses `zod`, plus `helmet`, an origin allow-list for CORS, and structured `pino` logs.

- **Profile page (`/profile`):** edit the display name and the personal-room handle (checked for format, reserved words and availability; meeting history moves with it), change the password (other devices are signed out), sign out everywhere, and delete the account with a password check. It also shows meeting stats, the personal room link and camera and mic settings.
- **Signed-in routing:** signed-in users are redirected from the public pages (`/`, `/auth`, `/login`, `/register`) to `/home`, and the logo goes to `/home`. Only guests see the landing page link.
- **Token refresh before joining:** the client refreshes an expired 15-minute access token before requesting a LiveKit token, so a signed-in host never silently joins as a guest.

### Meetings
- **LiveKit SFU media:** camera, microphone and screen share go through the SFU, not peer-to-peer.
- **Roles:** host, co-host, speaker and attendee are resolved on the server. The room creator is host, and the owner of a personal room is always its host. Guests keep a stable per-browser guest key, so a refresh does not lose their role.
- **Large rooms:** above `LARGE_ROOM_THRESHOLD` (default 50), new joiners are listen-only attendees. `MAX_PARTICIPANTS` (default 500) caps a room with `ROOM_FULL`.
- **Hand-raise to speak:** attendees raise a hand, and hosts approve them from the participants panel. Permissions change live through the LiveKit server API.
- **Host controls:** mute all (skips the person who pressed it), mute one person, remove (also kicks the person on the SFU), lock or unlock the room, waiting room on/off toggle with admit or deny, transfer host (the old host becomes co-host), and promote or demote. Every control is checked on the server against the caller's LiveKit token.
- **End for everyone:** the host's Leave button offers "Leave" or "End for everyone". Ending closes the LiveKit room and tells everyone the host ended the meeting.
- **Adaptive media:** `adaptiveStream`, `dynacast`, simulcast (180p and 360p layers), and Opus DTX/RED. Web and mobile share these settings in `packages/shared`.
- **In-call tools:** persistent chat with history replay, file and image attachments (sent inline as data URLs, 2.5 MB limit with a clear error), emoji reactions, live captions (browser Web Speech API; a message shows in browsers without it), gallery and speaker views with pages of 25 tiles, picture-in-picture, a device settings modal and keyboard shortcuts.
- **Local recording:** the host or co-host records the call tab in their own browser (everyone's audio plus the host's mic) with `MediaRecorder` and `getDisplayMedia`. A `.webm` file downloads when recording stops. Server-side recording through LiveKit Egress is not built yet.
- **Room lifecycle:** an empty room expires after a 15-minute grace period (`ROOM_GRACE_PERIOD_MS`). The creator can reopen an expired room, and personal rooms never expire.
- **Personal rooms:** `/@username` links map to a permanent `user-<username>` room owned by that user.
- **Meeting history:** any successful join is recorded, including joins from a shared link.
- **Network diagnostics:** a badge on the dashboard and lobby, and a popover in the call. Outside a call it measures real latency, jitter and loss with timed requests to the API (`/health/probe`) and real download and upload speed (shown in Mbps) every 10 seconds. In a call it reads live WebRTC statistics. It shows "Reconnecting" while LiveKit reconnects.
- **Breakout rooms:** server routes and broadcasts only. There is no UI to create them yet (see [Roadmap](#roadmap)).

### Interface
- **Midnight brass design system:** one dark theme, no theme switch. See [Design System](#design-system).
- **Landing page:** a sticky, translucent navbar over a 3D hero (a ring of participant tiles around the logo) built with CSS 3D transforms, with sections for the engine, big rooms, in-call tools and host control.
- **Sign-in and create-account page:** a split layout with a 3D tile wall, tabs for sign in and create account, the 6-digit OTP step and the free 25-minute guest call.
- **Dashboard (`/home`):** a hero with the user's name sized to fit any width (container queries), recent meetings, the personal room card and stats.
- **Guest pass:** calls started from the landing or sign-in page have a 25-minute countdown. It is enforced in the browser only, not by the API.
- **Meeting history (`/history`):** list, delete and clear past meeting codes.
- **Responsive and accessible:** every page works from phones to wide desktops, and the 3D motion respects `prefers-reduced-motion`.

---

## Design System

**Midnight brass** is a single dark palette. Tokens live in `apps/web/src/styles/palette.css` and `components/studio/theme.js`.

| Token | Value | Use |
| --- | --- | --- |
| Midnight | `#0E1622` | Page background |
| Ink 2 | `#131D2B` | Raised surfaces |
| Card | `#16222F` | Cards and panels |
| Ivory | `#F1EBDD` | Primary text |
| Steel | `#BCC4CF` | Secondary text |
| Dim | `#8A94A3` | Muted text and labels |
| Brass | `#D9A55B` | Accent |
| Brass high | `#F1D29A` | Accent highlights |

**Type:** Archivo (wide, up to 125% stretch) for display text, Plus Jakarta Sans for body text, JetBrains Mono for labels and numbers, and Instrument Serif italic for accents. All load from Google Fonts in `apps/web/index.html`.

### Logo

The mark is an "S" built from two stacked strokes that meet in the middle (the confluence of voices): an ivory upper stroke and a brass-gradient lower stroke on a midnight rounded square. The drawing is unchanged from the original; only the colors were updated to the palette above.

| File | Use |
| --- | --- |
| `apps/web/public/favicon.svg` | Favicon and README logo (midnight tile, ivory and brass) |
| `apps/web/public/sangam-mark-dark.svg` | Mark for dark backgrounds |
| `apps/web/public/sangam-mark-light.svg` | Mark for light backgrounds |
| `apps/web/public/apple-touch-icon.png` | iOS home screen icon |
| `apps/web/src/components/SangamLogo.jsx` | React component with the wordmark ("Sangam" with italic brass "connect") |

---

## System Architecture

### High-level overview

```mermaid
flowchart LR
    subgraph Clients
        WEB["Web app<br/>React 19 + Vite"]
        MOB["Mobile app<br/>Expo scaffold"]
    end

    subgraph API["apps/api - Node.js"]
        REST["Express REST<br/>/api/v1"]
        SIO["Socket.IO<br/>chat and presence"]
    end

    DB[("MongoDB")]
    RDS[("Redis<br/>optional")]
    LK["LiveKit SFU"]
    TURN["TURN<br/>coturn or LiveKit"]

    WEB -->|"HTTPS: auth, token, moderation"| REST
    MOB -->|"HTTPS: token"| REST
    WEB <-->|"WebSocket events"| SIO
    WEB <-->|"WebRTC media"| LK
    MOB <-->|"WebRTC media"| LK
    LK -.->|"relay when NAT blocks UDP"| TURN
    REST --> DB
    SIO --> DB
    SIO -.->|"adapter when REDIS_URL set"| RDS
    REST -->|"RoomService: list, update permissions"| LK
    LK -->|"webhooks"| REST
```

### Call lifecycle

```mermaid
sequenceDiagram
    autonumber
    participant C as Web client
    participant A as REST API
    participant S as Socket.IO
    participant L as LiveKit SFU
    participant P as Other participants

    C->>A: POST /api/v1/livekit/token
    A->>L: listParticipants for role and capacity
    A-->>C: token, url, identity, role
    C->>L: connect with token, publish if allowed
    L-->>C: subscribe to remote tracks
    C->>S: join-call with room and identity
    S-->>C: room-participants
    S-->>P: participant-joined and user-joined
    S-->>C: chat-message history replay
    C->>S: chat-message
    S-->>P: chat-message
    C->>S: hand-raise
    S-->>P: hand-raise
    P->>A: POST participants identity role as host
    A->>L: updateParticipant permissions
    A-->>S: room-moderation role-changed
    S-->>C: room-moderation role-changed
    C->>S: leave-call
    S-->>P: user-left
    C->>L: disconnect
    L->>A: webhook participant_left
    A->>A: mark room empty, start grace period
```

### Data model

```mermaid
erDiagram
    USER ||--o{ REFRESH_TOKEN : owns
    USER ||--o{ MEETING : "history of"
    ROOM ||--o{ MESSAGE : contains

    USER {
        string name
        string email
        string username
        string publicCallId
        string password
        bool isEmailVerified
        string verificationCodeHash
        date verificationExpiresAt
    }
    REFRESH_TOKEN {
        objectId userId
        string tokenHash
        date expiresAt
        date revokedAt
    }
    MEETING {
        string user_id
        string meetingCode
        date date
    }
    ROOM {
        string roomId
        string creatorId
        map roles
        number participantCount
        string status
        bool waitingRoomEnabled
        bool isLocked
        bool isRecording
    }
    MESSAGE {
        string roomId
        string senderId
        string senderName
        string text
        date createdAt
    }
```

### Design decisions and limitations

- **SFU instead of mesh.** In a mesh, each client uploads one stream per peer, so upload grows with room size. With the SFU, each publisher uploads once and LiveKit forwards a suitable simulcast layer to each viewer. Large rooms work by keeping most people as attendees.
- **Server-side roles.** The server never trusts a client's identity or role. A logged-in user gets the identity `u-<userId>-<random>`, so two tabs don't kick each other. A guest gets `g-<guestKey>-<random>`, where the guest key is stable per browser, so a refresh keeps the guest's role.
- **Per-process socket state.** The Redis adapter exists, but `socketManager.js` keeps room membership in memory. Running more than one API process needs Phase 4 of `docs/livekit-migration-plan.md`.
- **Remove is enforced.** "Remove participant" notifies the client and also calls LiveKit `removeParticipant`, so a modified browser cannot ignore it.
- **Recording is local.** It runs in the host's browser and saves a file there. It is not stored on the server.
- **Webhook URL.** `livekit.yaml` posts webhooks to `127.0.0.1:8002`. It must match the API `PORT`.

---

## Tech Stack

| Domain | Technology | Version | Purpose |
| --- | --- | --- | --- |
| Web UI | React / React DOM | 19.2.7 | Component UI |
| Routing | React Router DOM | 7.18.1 | Client routes |
| Build | Vite | 8.3.4 | Dev server and bundler |
| Styling | Tailwind CSS (no preflight) | 4.3.5 | Utility classes |
| Icons | lucide-react | 1.85.0 | Icons |
| Media client | livekit-client | 2.23.0 | WebRTC to the SFU |
| Media UI | @livekit/components-react | 2.9.24 | Room context and hooks |
| Realtime client | socket.io-client | 4.8.3 | Chat and presence |
| HTTP client | axios | 1.18.1 | API calls (`packages/api-client`) |
| API server | Express | 5.2.1 | REST API |
| Realtime server | Socket.IO | 4.8.3 | Events |
| Database | MongoDB + Mongoose | 9.7.4 | Users, rooms, messages, history |
| Cache / scale-out | ioredis + @socket.io/redis-adapter | 6.0.0 / 8.3.0 | Optional adapter |
| Media server | LiveKit server (Docker) | v1.7 | SFU |
| Media server API | livekit-server-sdk | 2.19.2 | Live permission updates |
| Auth | jsonwebtoken / bcrypt | 9.0.3 / 6.0.0 | Tokens and password hashing |
| Validation | zod | 4.6.7 | Request schemas |
| Security | helmet / express-rate-limit | 8.3.0 / 8.7.1 | Headers and rate limits |
| Email | nodemailer | 9.0.5 | OTP delivery |
| Logging | pino / pino-http | 10.4.0 / 11.x | Structured logs |
| Tests | node:test / Vitest + Testing Library | built-in / 5.0.5 | API and web tests |
| Mobile | Expo + @livekit/react-native | ~52 / ^2.7 | Scaffold (see Roadmap) |

---

## Project Structure

```text
.
├── apps/
│   ├── api/                          # Node.js API (Express + Socket.IO)
│   │   ├── .env.example              # API environment template
│   │   ├── MIGRATIONS.md             # Auth and security migration notes
│   │   └── src/
│   │       ├── app.js                # Server bootstrap, middleware, routes, shutdown
│   │       ├── config/               # Env validation (index.js) and CORS allow-list (cors.js)
│   │       ├── controllers/
│   │       │   ├── socketManager.js  # Socket.IO events: chat, presence, hand-raise, captions
│   │       │   └── user.controller.js# Auth, OTP, refresh rotation, history, profile, account deletion
│   │       ├── middlewares/error.js  # 404 and JSON error handler
│   │       ├── models/               # user, refreshToken, meeting, room, message
│   │       ├── routes/
│   │       │   ├── users.routes.js   # /api/v1/users (auth, profile, history)
│   │       │   ├── livekit.routes.js # /api/v1/livekit (token, webhook)
│   │       │   ├── room.routes.js    # /api/v1/rooms (state, moderation, roles)
│   │       │   └── health.routes.js  # /health, /health/probe and /ready
│   │       ├── services/
│   │       │   ├── livekit.service.js# Token minting, roles, RoomService client
│   │       │   ├── roomState.service.js # Redis or in-memory room state
│   │       │   └── email.service.js  # SMTP, Ethereal or console OTP delivery
│   │       ├── validators/index.js   # zod request schemas
│   │       ├── utils/logger.js       # pino logger
│   │       └── __tests__/            # node:test suites
│   ├── web/                          # React 19 + Vite client
│   │   ├── .env.example              # Web environment template
│   │   ├── index.html
│   │   ├── vite.config.js            # Port 5173, proxy to :8002
│   │   ├── public/                   # favicon.svg, sangam-mark-*.svg, apple-touch-icon.png, assets/
│   │   └── src/
│   │       ├── App.jsx               # Route map
│   │       ├── environment.js        # API base URL
│   │       ├── components/           # studio/, stage/, ParticipantsPanel, NetworkStatusBadge, ui/
│   │       ├── contexts/             # AuthContext, ThemeContext
│   │       ├── hooks/                # useNetworkDiagnostics, useRoomSocket, useLocalRecorder, useStageShortcuts
│   │       ├── lib/                  # api.js (axios + token refresh), socket.js (Socket.IO singleton), guestSession.js (guest key and pass)
│   │       ├── pages/                # landing, authentication, home, profile, history, VideoMeet
│   │       ├── styles/               # CSS modules and palette.css theme tokens
│   │       └── utils/                # withAuth and PublicOnly route guards, room and audio helpers
│   └── mobile/                       # Expo / React Native scaffold
│       ├── App.tsx
│       └── src/screens/              # AuthScreen, HomeScreen, RoomScreen
├── packages/
│   ├── shared/                       # Shared helpers and LiveKit ROOM_OPTIONS
│   ├── api-client/                   # axios client with token refresh
│   └── tokens/                       # Design tokens (colors) for mobile
├── docs/
│   ├── livekit-migration-plan.md     # SFU migration and large-room plan
│   ├── local-testing-guide.md
│   ├── qa-manual-matrix.md
│   └── turn-configuration.md
├── docker-compose.yml                # LiveKit, Redis, coturn, Egress
├── livekit.yaml                      # LiveKit server config (dev keys)
├── package.json                      # npm workspaces and root scripts
├── CHANGELOG.md
└── LICENSE
```

---

## Getting Started

### Prerequisites

| Tool | Version | Notes |
| --- | --- | --- |
| Node.js | 18 or later | Developed on Node 22. No `engines` field is set. |
| npm | 9 or later | Workspaces support |
| MongoDB | Local or Atlas | Connection URI in `DATABASE_URL` |
| Docker + Compose | Any recent | Runs LiveKit and Redis |

### 1. Clone

```bash
git clone <your-fork-url> sangam-connect
cd sangam-connect
```

### 2. Configure environment

```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
```

Edit `apps/api/.env`. At minimum, set `DATABASE_URL`, `JWT_SECRET` and `JWT_REFRESH_SECRET`. Generate the secrets with `openssl rand -hex 32`.

### 3. Start LiveKit and Redis

```bash
docker compose up -d livekit redis
```

> Do not run a plain `docker compose up`. The `livekit-egress` service mounts an `egress.yaml` that is not in the repository, so that service fails to start.

### 4. Install dependencies

`apps/mobile` pins `@livekit/react-native-webrtc@^124.0.0`, a version that does not exist, so the workspace install fails. Bump it once to the version `@livekit/react-native` expects, then install from the root:

```bash
npm pkg set "dependencies.@livekit/react-native-webrtc=^144.1.2" -w apps/mobile
npm install
```

> The web app depends on the local `@sangam/*` packages, so install from the root. Do not install inside `apps/web` alone.

### 5. Run

```bash
npm run dev
```

This starts the API (`nodemon`, port **8002**) and the web app (Vite, port **5173**).

> **Windows:** `npm run dev` uses `&`, which `cmd.exe` does not run in parallel. Use two terminals instead: `npm run dev -w apps/api` and `npm run dev -w apps/web`.

### 6. Verify

- Open <http://localhost:8002/health>. It should return `{"status":"ok","ts":...}`.
- Open <http://localhost:5173>. You should see the landing page with the room preview.
- <http://localhost:8002/ready> returns `503` until MongoDB is connected.

### Environment variables

#### API (`apps/api/.env`)

| Variable | Required | Default | Description |
| --- | :---: | --- | --- |
| `DATABASE_URL` | Yes | – | MongoDB connection string. The server exits without it. |
| `JWT_SECRET` | Yes | – | Access-token secret, at least 32 characters |
| `JWT_REFRESH_SECRET` | Yes | – | Refresh-token secret, at least 32 characters |
| `PORT` | No | `8002` | API port |
| `NODE_ENV` | No | `development` | `production` turns on `trust proxy` and webhook signature checks |
| `CLIENT_ORIGINS` | No | `http://localhost:5173,http://localhost:3000` | Comma-separated CORS allow-list |
| `LIVEKIT_URL` | No | `ws://localhost:7880` | LiveKit WebSocket URL |
| `LIVEKIT_API_KEY` | No | `devkey` | Must match `keys:` in `livekit.yaml` |
| `LIVEKIT_API_SECRET` | No | `devsecret` | Must match `livekit.yaml`. The dev config there uses `secret`. |
| `LARGE_ROOM_THRESHOLD` | No | `50` | New joiners become attendees at or above this count |
| `MAX_PARTICIPANTS` | No | `500` | Token requests beyond this get `403 ROOM_FULL` |
| `ROOM_GRACE_PERIOD_MS` | No | `900000` | How long an empty room lives before it expires |
| `REDIS_URL` | No | – | Turns on the Socket.IO Redis adapter |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` | No | port `587` | OTP email. `EMAIL_*` names also work. |
| `LOG_LEVEL` | No | `info` | pino log level |

#### Web (`apps/web/.env`)

| Variable | Required | Default | Description |
| --- | :---: | --- | --- |
| `VITE_API_URL` | No | `http://localhost:8002` in dev | API base URL |
| `VITE_ADAPTIVE_MEDIA` | No | `true` | Set `false` to drop the shared LiveKit options |

---

## Usage Guide

1. **Sign up** at `/register`. In development without SMTP, the API console prints the OTP:
   ```text
   Verification OTP: 123456
   ```
2. **Verify** the code at `/verify-email`, then sign in at `/login`.
3. **Start or join** a meeting from `/home`, or open `/<room-code>` directly. `/@username` opens that user's personal room. Open `/profile` from the avatar menu to change your name or handle, change your password or delete your account.
4. **Lobby:** preview your camera and mic, pick devices, enter a name and join. The first person to join a room becomes host.
5. **Share** the room code with the copy button in the meeting header.
6. **In the meeting:**

| Control | Shortcut | Who |
| --- | :---: | --- |
| Microphone | `M` | Speakers and above |
| Camera | `V` | Speakers and above |
| Screen share | `S` | Speakers and above |
| Raise hand | `H` | Everyone |
| Chat | `C` | Everyone |
| Participants panel | `P` | Everyone |
| Leave confirmation | `Esc` | Everyone |
| Captions, reactions, view mode, settings | – | Everyone |
| Record (local), lock, mute all, waiting room on/off | – | Host and co-host |
| End for everyone | – | Host (from the Leave button) |
| Allow to speak, Audience, Co-host, Transfer host | – | From the participants panel (co-host changes are host only) |

---

## API Reference

Base URL: `http://localhost:8002`. All bodies are JSON.

### Users: `/api/v1/users`

| Method | Path | Auth | Body | Response |
| --- | --- | --- | --- | --- |
| POST | `/register` | – (rate-limited) | `name`, `email`, `password`, `acceptTerms: true` | `201` + message, then OTP sent |
| POST | `/verify-email` | – (rate-limited) | `email`, `code` or `otp` | `200` + message |
| POST | `/resend-verification` | – (rate-limited) | `email` | `200`, or `429` during cooldown |
| POST | `/login` | – (rate-limited) | `email` or `username`, `password` | `accessToken`, `refreshToken`, `user` (`403` if not verified) |
| POST | `/refresh` | – (30 per 15 min) | `refreshToken` | New `accessToken` + `refreshToken` (rotated) |
| POST | `/logout` | – | `refreshToken` (optional) | Revokes the refresh token |
| GET | `/me` | Bearer access token | – | `user` (`id`, `name`, `email`, `username`, `publicCallId`, `isEmailVerified`, `createdAt`) |
| PATCH | `/me` | Bearer access token | `name` and/or `username` (3 to 30 lowercase letters, digits or hyphens) | Updated `user`. `409` if the handle is taken or reserved. |
| POST | `/me/password` | Bearer access token (rate-limited) | `currentPassword`, `newPassword` | `200`. Other sessions are signed out. |
| POST | `/me/logout-all` | Bearer access token | – | Revokes every refresh token |
| DELETE | `/me` | Bearer access token (rate-limited) | `password` | Deletes the account and its data |
| POST | `/add_to_activity` | Bearer access token | `meeting_code` or `meetingCode` | `201` |
| GET / POST | `/get_all_activity` | Bearer access token | – | Meeting history |
| DELETE / POST | `/delete_activity` and `/delete_activity/:id` | Bearer access token | – | Deletes one entry |
| DELETE / POST | `/clear_activity` | Bearer access token | – | Clears history |
| GET | `/@:username/room` | – | – | `roomId`, `roomUrl`, `isPersonalRoom` |

### LiveKit: `/api/v1/livekit`

| Method | Path | Auth | Body | Response |
| --- | --- | --- | --- | --- |
| POST | `/token` | Optional Bearer access token | `roomName`, `name`, `avatar`, `guestKey` (guests only; client `identity` and `roomAdmin` are ignored) | `token`, `url`, `identity`, `role`, `isHost`, `isWaiting`, `isLocked`, `isRecording`. `403` with `ROOM_EXPIRED`, `ROOM_LOCKED` or `ROOM_FULL`. |
| POST | `/webhook` | LiveKit signature (enforced in production) | LiveKit event (`application/webhook+json`) | Updates room status and `participantCount` |

### Rooms: `/api/v1/rooms/:roomId`

"LiveKit token" means `Authorization: Bearer <the caller's LiveKit token>` for the same room. The role is read from the server.

| Method | Path | Auth | Body | Response |
| --- | --- | --- | --- | --- |
| GET | `/messages` | – | Query `limit` (max 100), `before` | Chat history, oldest first |
| GET | `/state` | – | – | Lock, waiting room, recording, creator and breakout state |
| POST | `/moderation` | LiveKit token, host or co-host | `action` (`mute-all`, `mute-individual`, `remove-participant`, `lock-room`, `unlock-room`, `transfer-host`, `toggle-waiting-room`), `targetIdentity` | Broadcasts `room-moderation`. `transfer-host` is host only (the old host becomes co-host). `remove-participant` also kicks on the SFU. |
| POST | `/participants/:identity/role` | LiveKit token, host or co-host | `role` (`speaker`, `attendee`, `cohost`) | `{ identity, role, live }`. Co-host changes are host only. |
| POST | `/end` | LiveKit token, host only | – | Emits `room-ended` and closes the LiveKit room |
| POST | `/recording/start` and `/recording/stop` | LiveKit token, host or co-host | – | Recording state and `recording-status` broadcast |
| POST | `/breakout/create` | LiveKit token, host or co-host | `rooms: [{ name, participants }]` | `breakout-broadcast` |
| POST | `/breakout/close` | LiveKit token, host or co-host | – | `breakout-broadcast` |
| POST | `/upload` | – | `fileName`, `fileType`, `fileData` (data URL) | Echoes the file back (no storage) |

### Health

| Method | Path | Response |
| --- | --- | --- |
| GET | `/health` | `200 { status: "ok" }` |
| GET | `/health/probe?bytes=N` | `N` bytes of filler (capped at 256 KB). The web client times it to measure download speed. |
| POST | `/health/probe` | `application/octet-stream` body up to 256 KB. Used to measure upload speed. |
| GET | `/ready` | `200` or `503` with MongoDB, Redis and LiveKit checks |

### Socket.IO events

| Event | Direction | Payload |
| --- | --- | --- |
| `join-call` | client to server | `roomPath`, `{ username, identity, userId, isGuest, mediaState }` |
| `room-participants` | server to joiner | Map of the room's participants |
| `participant-joined` | server to room | Participant metadata |
| `user-joined` | server to room | `socketId`, member list, metadata |
| `room-error` | server to client | `{ code: "ROOM_EXPIRED", message }` |
| `leave-call` | client to server | – |
| `user-left` | server to room | `socketId` |
| `media-state` / `media-state-changed` | client to server / server to room | `{ camera, mic, screenSharing, isSpeaking }` |
| `chat-message` | both | `data`, `sender`, `socketId`, `messageId` (history replays on join) |
| `reaction` | both | Emoji / `{ emoji, senderId, senderName, timestamp }` |
| `hand-raise` | both | `{ raised, roomId }` / `{ socketId, identity, raised }` |
| `transcription-chunk` | both | `{ text, speaker, isFinal, roomId }` |
| `waiting-room-join` | client to server | `{ roomId, identity, name }` |
| `waiting-room-request` | server to room | `{ identity, name, socketId, roomId }` |
| `waiting-room-decision` / `waiting-room-response` | host to server / server to guest | `{ approved, roomId, targetIdentity }` |
| `room-ended` | server to room (REST only) | `{ roomId }` when the host ends the meeting |
| `room-moderation` | server to room (REST only) | `{ action, targetIdentity, callerIdentity, role }` |
| `recording-status` | server to room | `{ isRecording, recordingId }` |
| `breakout-broadcast` | server to room | `{ action, breakoutRooms }` |

---

## Testing and Quality

```bash
npm test          # API (node:test) then web (Vitest)
npm run build     # Production build of apps/web to apps/web/dist
```

| Suite | Covers |
| --- | --- |
| `apps/api/src/__tests__/auth_security.test.js` | Env validation, CORS, JWT shape, refresh rotation and reuse detection, logout, rate limits |
| `apps/api/src/__tests__/backend.test.js` | Token claims, socket reaction relay, join dedup, multi-tab, room expiry |
| `apps/api/src/__tests__/backend_hardening.test.js` | zod validators, `/health`, `/ready`, error handlers |
| `apps/api/src/__tests__/livekit_sfu.test.js` | Token grants, webhook signatures, `ROOM_EXPIRED`, message history |
| `apps/api/src/__tests__/phase6_features.test.js` | Room state, moderation, recording, breakout, upload, personal rooms, locked rooms |
| `apps/api/src/__tests__/call_lifecycle.test.js` | Guest keys, end meeting, transfer host, SFU kick, room reopen, personal rooms, profile API |
| `apps/api/src/__tests__/roles.test.js` | Role grants, threshold, `ROOM_FULL`, promote and demote, co-host rules, webhook parsing |
| `apps/web/src/pages/__tests__/*` | Auth page, profile page, history page, VideoMeet stage (join, end for everyone, mute all, transfer host, waiting room), layout, media lifecycle, tiles, screen share |
| `apps/web/src/utils/__tests__/PublicOnly.test.jsx` | Signed-in redirect from public pages |
| `apps/web/src/contexts/__tests__/*` | AuthContext, ThemeContext |
| `apps/web/src/components/__tests__/NetworkStatusBadge.test.jsx` | Reconnecting state |
| `apps/web/src/hooks/__tests__/useNetworkDiagnostics.test.js` | Quality metrics, real latency, loss and throughput probing |
| `apps/web/src/utils/__tests__/*` | Room code helpers, audio context safety, shared LiveKit options |

There is no CI pipeline yet.

---

## Deployment

The repository has no deployment scripts. The code shows these production requirements:

- Set `NODE_ENV=production`. Express then trusts one reverse proxy (for correct rate-limit IPs), and the server rejects LiveKit webhooks without a valid signature.
- Set `CLIENT_ORIGINS` to your web origin(s). Requests from other origins are rejected.
- Set `LIVEKIT_URL`, `LIVEKIT_API_KEY` and `LIVEKIT_API_SECRET`. Without `LIVEKIT_URL`, production falls back to `wss://sangam.livekit.cloud`.
- Build the web app with `npm run build`, then serve `apps/web/dist`. Set `VITE_API_URL` at build time. Without it, production builds use `https://antarsetubackend.onrender.com`.
- For users behind strict NAT, configure TURN. See [`docs/turn-configuration.md`](docs/turn-configuration.md).
- `livekit.yaml` and `docker-compose.yml` contain development keys and passwords. Replace them before deploying.

---

## Troubleshooting

| Problem | Fix |
| --- | --- |
| Camera or mic not working | Allow the permission in the browser. If another app holds the camera, the lobby falls back to audio only. Browsers allow media only on `localhost` or HTTPS. |
| Web app can't reach the API | The web app and the Vite proxy expect port **8002**. Set `PORT=8002` in `apps/api/.env`, or set `VITE_API_URL` to your port. |
| CORS error | Add your web origin to `CLIENT_ORIGINS`. |
| API exits on start | `DATABASE_URL`, `JWT_SECRET` or `JWT_REFRESH_SECRET` is missing, or a secret is shorter than 32 characters. |
| `/ready` returns 503 | MongoDB isn't reachable. Check the URI and the Atlas IP allow-list. |
| No OTP email | Without SMTP, the code is printed in the API console. |
| Video fails on some networks | Configure TURN, because WebRTC cannot cross restrictive NATs without a relay. |
| Promote or demote returns `live: false` | `LIVEKIT_API_KEY` and `LIVEKIT_API_SECRET` don't match `livekit.yaml`, or LiveKit isn't running. |
| Room status never changes | The `livekit.yaml` webhook URL must point to the API's real port. |
| White screen on `localhost:5173` | Stop Vite, run `rm -rf node_modules/.vite`, start it with `npm run dev -- --force`, then hard refresh (Ctrl+Shift+R). Check the browser console and the Vite terminal for errors. |
| Network panel shows 0 Mbps or "Poor" | The API is not running or not reachable from the browser. Restart the API so `/health/probe` exists, and check `VITE_API_URL` and `CLIENT_ORIGINS`. |
| Recording asks which screen to share | That is expected. Pick the call tab and tick "Share tab audio" so everyone's audio is recorded. |
| Root `npm install` fails with `notarget @livekit/react-native-webrtc` | Apply the version bump in step 4. |

---

## Roadmap

- [ ] Tile virtualization with active-speaker ordering, and no subscriptions for off-screen tiles (Phase 3)
- [ ] Socket.IO room state in Redis, per-socket rate limits, reaction batching (Phase 4)
- [ ] Production `livekit.yaml` and Compose: env-based keys, TLS, built-in TURN, `egress.example.yaml` (Phase 5)
- [ ] Staged load tests at 25 to 300 participants (Phase 6)
- [ ] Server-side recording through LiveKit Egress (local recording works today)
- [ ] Breakout rooms UI (server routes exist)
- [ ] Persist chat attachments (they are sent inline and not stored)
- [ ] Remove the unused `components/ui/ThemeToggle.*` files
- [ ] A full two-browser end-to-end test against a live LiveKit server
- [ ] Verify the Socket.IO handshake token
- [ ] Commit the mobile `@livekit/react-native-webrtc` bump and test the Expo build
- [ ] CI pipeline running `npm test` and `npm run build`
- [ ] Add screenshots

---

## Contributing

1. Fork the repo and create a branch: `git checkout -b feat/short-description`.
2. Make your change and add tests.
3. Run `npm test` and `npm run build`.
4. Use [Conventional Commits](https://www.conventionalcommits.org/), for example `feat(web): add speaker ordering`.
5. Open a pull request that describes the change and how you tested it.

Never commit `.env` files, credentials or connection strings.

---

## License

Distributed under the ISC License. See [LICENSE](LICENSE).

---

<div align="center">

Built by **aniket** · Sangam Connect: Where Voices Converge

</div>
