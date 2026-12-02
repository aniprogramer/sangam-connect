import React, { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Clock, Mic, Video } from "lucide-react";
import SangamLogo from "../components/SangamLogo";
import { Modal } from "../components/studio/ui";
import { useStudioTheme } from "../components/studio/theme";
import { createGuestSession } from "../lib/guestSession";
import s from "../styles/landing.module.css";

// Marketing preview only. These people never appear in a real call.
const ORBIT = [
  ["AK", "HOST"], ["JT", "CO-HOST"], ["SO", "SPEAKER"], ["MR", "ATTENDEE"], ["LP", "ATTENDEE"], ["DV", "SPEAKER"], ["NE", "ATTENDEE"],
  ["RB", "ATTENDEE"], ["IQ", "SPEAKER"], ["HW", "ATTENDEE"], ["CM", "ATTENDEE"], ["YS", "ATTENDEE"], ["TF", "SPEAKER"], ["GO", "ATTENDEE"],
];
const METER = [40, 90, 60, 100, 30];
const SLAB_LAYERS = Array.from({ length: 13 }, (_, i) => 13 - i);

const STACK = [
  { z: 0, label: "data", name: "MongoDB", style: { background: "#16222F" } },
  { z: 100, label: "chat · presence", name: "Socket.IO", style: { background: "#1B2632" } },
  { z: 200, label: "media", name: "LiveKit SFU", style: { background: "#D9A55B", color: "#0E1622", borderColor: "transparent", boxShadow: "0 0 80px rgba(217,165,91,0.45)" } },
  { z: 300, label: "React 19", name: "Web client", style: { background: "rgba(241,235,221,0.94)", color: "#0E1622", borderColor: "transparent" } },
];
const PACKETS = [[-90, -40, 0], [40, 10, 0.6], [-20, 50, 1.3], [90, -60, 2], [0, -10, 2.6]];
const RINGS = [0, 1, 2, 3, 4, 5].map((i) => ({ size: 150 + i * 70, z: i * 16, color: i % 2 ? "#D9A55B" : "#5B6573" }));

const RING_WORDS = ["Screen share", "Chat", "Captions", "Reactions", "Hand-raise", "Files", "Picture-in-picture", "Gallery view", "Shortcuts", "Waiting room"];

const IN_CALL = [
  ["Chat that remembers", "History replays for anyone who joins late. Drop in files and images."],
  ["Live captions", "Speech becomes text in the browser while people talk."],
  ["Gallery or speaker", "Pages of 25 tiles, or one big face. Pop out picture-in-picture."],
  ["Reactions and hands", "React with emoji or raise a hand without talking over anyone."],
  ["Network badge", "See connection quality, and know when it's reconnecting."],
  ["Shortcuts and devices", "Keyboard shortcuts and a settings panel for camera and mic."],
];

const HOST_CONTROLS = [
  ["Waiting room", "Admit or deny each person at the door."],
  ["Lock the room", "Close it once everyone's in. Reopen any time."],
  ["Mute one or all", "Quiet a noisy line or the whole room."],
  ["Promote and demote", "Move people between speaker, co-host and attendee."],
  ["Remove", "Ask a disruptive participant to leave."],
  ["Transfer host", "Hand the room over and leave cleanly."],
];

const ACCESS = [
  ["25 min", "Guest pass. Start a call from this page, no sign-up."],
  ["/@you", "A permanent personal room at your own username link."],
  ["6-digit", "Email code to verify sign-up, with rotating refresh tokens and rate-limited logins."],
  ["History", "Past meeting codes, ready to reopen, delete or clear."],
];

export default function LandingPage() {
  const t = useStudioTheme();
  const navigate = useNavigate();
  const orbRef = useRef(null);
  const [code, setCode] = useState("");
  const [guestOpen, setGuestOpen] = useState(false);
  const [guestName, setGuestName] = useState("");
  const [audioOnly, setAudioOnly] = useState(false);

  const startGuestCall = () => navigate(`/${createGuestSession({ name: guestName, audioOnly })}`);

  const joinByCode = (e) => {
    e.preventDefault();
    const target = code.trim().split("/").filter(Boolean).pop();
    if (target) navigate(`/${target}`);
  };

  // Tilt the hero scene with the pointer, without re-rendering React.
  const tilt = (e) => {
    const el = orbRef.current;
    if (!el) return;
    const x = e.clientX / window.innerWidth - 0.5;
    const y = e.clientY / window.innerHeight - 0.5;
    el.style.setProperty("--rx", `${-y * 16}deg`);
    el.style.setProperty("--ry", `${x * 30}deg`);
  };
  const resetTilt = () => {
    orbRef.current?.style.setProperty("--rx", "0deg");
    orbRef.current?.style.setProperty("--ry", "0deg");
  };

  return (
    <div className={`sgm-root ${s.page}`}>
      <a href="#main-content" className="skip-link">Skip to main content</a>

      <header className={s.bar}>
        <div className={s.header}>
          <button type="button" onClick={() => navigate("/")} className="p-0 cursor-pointer" aria-label="Sangam Connect home">
            <SangamLogo size={34} />
          </button>
          <nav aria-label="Main Navigation" className={s.nav}>
            <a href="#engine">Engine</a>
            <a href="#rooms">Big rooms</a>
            <a href="#tools">In-call</a>
            <a href="#control">Host control</a>
            <button type="button" className={s.navLink} onClick={() => navigate("/login")}>Sign In</button>
            <button type="button" className={`${s.btn} ${s.btnIvory} ${s.btnSmall}`} onClick={() => navigate("/register")}>Get Started</button>
          </nav>
        </div>
      </header>

      <main id="main-content">
      <section className={s.hero} onMouseMove={tilt} onMouseLeave={resetTilt}>
        <div>
          <div className={s.heroText}>
            <p className={s.eyebrow}>Video · Voice · Chat · one room</p>
            <h1 className={`${s.disp} ${s.h1}`}>Where voices <span className={s.brass}>converge</span></h1>
          </div>

          <div className={s.scene} role="img" aria-label="The Sangam logo as a thick 3D tile, circled by a spinning ring of live call tiles">
            <div className={s.floor} />
            <div className={s.orb} ref={orbRef}>
              <div className={`${s.origin} ${s.rock}`}>
                <div className={s.glow} />
                {SLAB_LAYERS.map((i) => (
                  <div key={i} className={s.slab} style={{ transform: `translateZ(${-i * 3}px)`, background: i > 10 ? "#080D14" : "#101A26" }} />
                ))}
                <div className={s.face}>
                  <SangamLogo variant="mark" size={112} className="pointer-events-none" />
                </div>
              </div>
              <div className={`${s.origin} ${s.ringTilt}`}>
                <div className={`${s.origin} ${s.spin}`}>
                  {ORBIT.map(([init, role], i) => (
                    <div key={init} className={`${s.tile} ${i === 0 ? s.tileHost : ""}`} style={{ transform: `rotateY(${(i * 360) / ORBIT.length}deg) translateZ(400px)` }}>
                      <div className={s.tileTop}>
                        <span>{role}</span>
                        <span className={`${s.dot} ${role === "ATTENDEE" ? "" : s.dotLive}`} />
                      </div>
                      <div className={s.tileBottom}>
                        <span className={`${s.disp} ${s.initials}`}>{init}</span>
                        <span className={s.meter}>
                          {METER.map((h, j) => (
                            <span key={j} style={{ height: `${h}%`, animationDelay: `${(i + j) * -0.17}s` }} />
                          ))}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className={s.heroFoot}>
            <p className={s.heroCopy}>
              Video meetings for small teams and webinar-sized rooms. A LiveKit SFU carries the media, and the server decides who can speak.
            </p>
            <div className={s.heroActions}>
              <div className={s.btnRow}>
                <button type="button" className={`${s.btn} ${s.btnBrass}`} onClick={() => setGuestOpen(true)}>Start Free 25-Min Call</button>
                <button type="button" className={`${s.btn} ${s.btnGhost}`} onClick={() => navigate("/register")}>Create Account</button>
              </div>
              <form onSubmit={joinByCode} className={s.join}>
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  aria-label="Room code or invite link"
                  placeholder="Room code or invite link"
                />
                <button type="submit" disabled={!code.trim()}>Join</button>
              </form>
              <p className={s.fine}>Guest calls · 25 minutes · no account</p>
            </div>
          </div>
        </div>
      </section>

      <section id="engine" aria-labelledby="h-engine" className={s.section}>
        <div className={`${s.wrap} ${s.sectionInner}`}>
          <div className={s.col}>
            <p className={s.eyebrow}>01 · The engine</p>
            <h2 id="h-engine" className={`${s.disp} ${s.h2}`}>Upload once. Reach everyone.</h2>
            <p className={s.lede}>
              In a peer-to-peer call, your upload grows with every new face. Sangam routes camera, mic and screen share through a LiveKit SFU instead: you publish one stream, and each viewer gets the layer their connection can take.
            </p>
            <div className={s.chips}>
              {["simulcast 180p / 360p", "dynacast", "adaptive stream", "Opus DTX / RED"].map((c) => (
                <span key={c} className={s.chip}>{c}</span>
              ))}
            </div>
          </div>
          <div className={s.stage3d} role="img" aria-label="An exploded stack of four layers: web client, LiveKit SFU, Socket.IO and MongoDB, with data rising between them">
            <div className={s.stackBase}>
              {STACK.map((p) => (
                <div key={p.name} className={s.plate} style={{ ...p.style, transform: `translateZ(${p.z}px)` }}>
                  <div className={s.plateLabel}>{p.label}</div>
                  <div className={`${s.disp} ${s.plateName}`}>{p.name}</div>
                </div>
              ))}
              {PACKETS.map(([x, y, d]) => (
                <div key={`${x}${y}`} className={s.packet} style={{ left: x, top: y, animationDelay: `${d}s` }} />
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="rooms" aria-labelledby="h-rooms" className={`${s.section} ${s.alt}`}>
        <div className={`${s.wrap} ${s.sectionInner}`} style={{ flexWrap: "wrap-reverse" }}>
          <div className={s.amph} role="img" aria-label="An amphitheatre of listeners in rising rings around a glowing speaker">
            <div className={s.amphBase}>
              <div className={`${s.origin} ${s.amphSpin}`}>
                {RINGS.map((r) => (
                  <div key={r.size} className={s.ring} style={{ left: -r.size / 2, top: -r.size / 2, width: r.size, height: r.size, borderColor: r.color, transform: `translateZ(${r.z}px)` }} />
                ))}
              </div>
              <div className={s.speaker} />
              <div className={s.speakerCore} />
            </div>
          </div>
          <div className={s.col}>
            <p className={s.eyebrow}>02 · Big rooms</p>
            <h2 id="h-rooms" className={`${s.disp} ${s.h2}`}>A stage, not a grid of chaos.</h2>
            <p className={s.lede}>
              Every room has a host, co-hosts, speakers and attendees, decided on the server. Past 50 people, newcomers join listen-only. They raise a hand, the host lets them speak, and their mic goes live with no rejoin.
            </p>
            <div className={s.stats}>
              <div><div className={`${s.disp} ${s.statNum}`}>50</div><div className={s.statLabel}>listen-only after</div></div>
              <div><div className={`${s.disp} ${s.statNum}`} style={{ color: "#D9A55B" }}>500</div><div className={s.statLabel}>per room</div></div>
              <div><div className={`${s.disp} ${s.statNum}`}>25</div><div className={s.statLabel}>tiles per page</div></div>
            </div>
            <p className={s.statLabel} style={{ marginTop: 16 }}>Defaults, configurable per deployment.</p>
          </div>
        </div>
      </section>

      <section id="tools" aria-labelledby="h-tools" className={s.section}>
        <div className={s.wrap} style={{ paddingBlock: 120 }}>
          <div className={s.sectionInner} style={{ paddingBlock: 0 }}>
            <div className={s.col}>
              <p className={s.eyebrow}>03 · In the call</p>
              <h2 id="h-tools" className={`${s.disp} ${s.h2}`}>Everything orbits the conversation.</h2>
            </div>
            <div className={s.wordStage} role="img" aria-label="A rolling drum of in-call features">
              <div className={s.wordBase}>
                <div className={`${s.origin} ${s.spinFast}`}>
                  {RING_WORDS.map((w, i) => (
                    <span key={w} className={`${s.disp} ${s.word}`} style={{ color: i % 3 === 0 ? "#D9A55B" : "#F1EBDD", transform: `rotateX(${i * 36}deg) translateZ(140px)` }}>{w}</span>
                  ))}
                </div>
              </div>
            </div>
          </div>
          <div className={s.grid}>
            {IN_CALL.map(([title, body]) => (
              <div key={title} className={s.card}>
                <h3 className={`${s.disp} ${s.cardTitle}`}>{title}</h3>
                <p className={s.cardBody}>{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="control" aria-labelledby="h-control" className={`${s.section} ${s.dark2}`}>
        <div className={s.wrap} style={{ paddingBlock: 120 }}>
          <p className={s.eyebrow}>04 · Host control</p>
          <h2 id="h-control" className={`${s.disp} ${s.h2}`}>The server checks every move.</h2>
          <p className={s.lede}>Each host action is verified against the caller's LiveKit token. A tampered browser can't promote itself.</p>
          <div className={s.cells}>
            {HOST_CONTROLS.map(([title, body], i) => (
              <div key={title} className={s.cell}>
                <div className={s.cellNum}>{String(i + 1).padStart(2, "0")}</div>
                <h3 className={`${s.disp} ${s.cellTitle}`}>{title}</h3>
                <p className={s.cardBody} style={{ marginTop: 8 }}>{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="h-access" className={s.section}>
        <div className={s.wrap} style={{ paddingBlock: 120 }}>
          <p className={s.eyebrow}>05 · Getting in</p>
          <h2 id="h-access" className={`${s.disp} ${s.h2}`}>No account? Still welcome.</h2>
          <div className={s.access}>
            {ACCESS.map(([big, body]) => (
              <div key={big} className={s.accessItem}>
                <div className={`${s.disp} ${s.accessBig}`}>{big}</div>
                <p className={s.cardBody}>{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="h-start" className={s.cta}>
        <div className={`${s.wrap} ${s.ctaInner}`}>
          <h2 id="h-start" className={`${s.disp} ${s.ctaTitle}`}>Open a room</h2>
          <p className={s.ctaCopy}>Bring two people or two hundred. Guests get 25 minutes, free.</p>
          <div className={s.ctaRow}>
            <button type="button" className={`${s.btn} ${s.btnBrass}`} onClick={() => setGuestOpen(true)}>
              Start a free call <ArrowRight className="w-4 h-4" />
            </button>
            <button type="button" className={`${s.btn} ${s.btnGhost}`} onClick={() => navigate("/register")}>Create your account</button>
          </div>
        </div>
      </section>
      </main>

      <footer className={s.footer}>
        <div className={`${s.wrap} ${s.footerInner}`}>
          <span>Sangam Connect · Where Voices Converge</span>
          <span>ISC License</span>
        </div>
      </footer>

      {guestOpen && (
        <Modal title="Start 25-Min Free Call" icon={Clock} onClose={() => setGuestOpen(false)}>
          <p className={`m-0 text-xs mb-4 leading-relaxed ${t.muted}`}>No account required. Up to 25 minutes of audio or video.</p>
          <div role="group" aria-label="Call type" className={`p-1 rounded-xl border grid grid-cols-2 gap-1 mb-4 ${t.surface}`}>
            {[
              { audio: false, label: "Video Call", icon: Video },
              { audio: true, label: "Audio Only", icon: Mic },
            ].map(({ audio, label, icon: Icon }) => (
              <button key={label} type="button" aria-pressed={audioOnly === audio} onClick={() => setAudioOnly(audio)} className={`py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${audioOnly === audio ? `border ${t.card}` : t.muted}`}>
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              startGuestCall();
            }}
          >
            <label htmlFor="guest-name" className={`block text-xs font-medium mb-1.5 ${t.muted}`}>Display Name (optional)</label>
            <input id="guest-name" value={guestName} onChange={(e) => setGuestName(e.target.value)} placeholder="Guest Speaker" className={`w-full box-border px-3.5 py-2.5 rounded-xl border text-sm outline-none mb-5 ${t.input}`} />
            <div className="flex items-center justify-between gap-2">
              <button type="button" onClick={() => navigate("/register")} className={`p-0 text-xs font-medium underline cursor-pointer ${t.muted}`}>
                Need unlimited time? Sign up
              </button>
              <button type="submit" className={`px-5 py-2.5 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer ${t.rustBg}`}>
                Launch 25m Call
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
