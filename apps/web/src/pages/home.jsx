import React, { useContext, useEffect, useState, useCallback, useRef } from "react";
import { useNavigate, Link } from "react-router-dom";
import toast from "react-hot-toast";
import { ArrowRight, Copy, History, KeyRound, Plus, Settings, Trash2, Video } from "lucide-react";
import { formatDate } from "@sangam/shared";
import withAuth from "../utils/withAuth";
import { AuthContext } from "../contexts/AuthContext";
import { createRoomCode } from "../lib/guestSession";
import DeviceSettingsModal from "../components/DeviceSettingsModal";
import NetworkStatusBadge from "../components/NetworkStatusBadge";
import Skeleton from "../components/ui/Skeleton";
import LiveRoomsStrip from "../components/stage/LiveRoomsStrip";
import TopCommandBar from "../components/stage/TopCommandBar";
import SangamLogo from "../components/SangamLogo";
import s from "../styles/home.module.css";

// Decorative gyroscope: three rings, each carrying a few seats.
const RINGS = [
  { tilt: "rotateX(72deg)", size: 420, speed: "28s", seats: ["AK", "JT", "SO"] },
  { tilt: "rotateX(72deg) rotateY(58deg)", size: 340, speed: "22s", seats: ["MR", "LP"], reverse: true },
  { tilt: "rotateX(72deg) rotateY(-58deg)", size: 270, speed: "18s", seats: ["DV", "NE"] },
];

function HomeComponent() {
  const navigate = useNavigate();
  const gyroRef = useRef(null);
  const [meetingCode, setMeetingCode] = useState("");
  const [history, setHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const {
    user,
    userData = user,
    handleLogout,
    getHistoryOfUser,
    deleteUserHistoryItem,
  } = useContext(AuthContext);

  const fetchHistory = useCallback(async () => {
    try {
      const items = await getHistoryOfUser();
      if (Array.isArray(items)) setHistory(items);
    } catch (err) {
      console.warn("Could not load user history:", err);
    } finally {
      setLoadingHistory(false);
    }
  }, [getHistoryOfUser]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const recentMeetings = history.slice(0, 5);

  const handleDeleteItem = async (meetingId) => {
    if (!meetingId) return;
    try {
      await deleteUserHistoryItem(meetingId);
      setHistory((prev) => prev.filter((m) => m._id !== meetingId));
    } catch (err) {
      console.error("Failed to delete history item:", err);
    }
  };

  const handleJoinVideoCall = async (codeToJoin) => {
    let targetCode = (codeToJoin || meetingCode).trim();
    if (!targetCode) return;

    // Handle full URL pasted (e.g. http://localhost:3001/sangam-123 -> sangam-123)
    if (targetCode.includes("/")) {
      const parts = targetCode.split("/").filter(Boolean);
      targetCode = parts[parts.length - 1] || targetCode;
    }

    // The room records itself in history once the join succeeds.
    navigate(`/${targetCode}`);
  };

  const handleCreateInstantMeeting = async () => {
    await handleJoinVideoCall(createRoomCode());
  };

  const username = userData?.username || userData?.publicCallId;
  const personalLink = username ? `${window.location.origin}/@${username}` : "";
  const copyPersonalLink = async () => {
    try {
      await navigator.clipboard.writeText(personalLink);
      toast.success("Room link copied");
    } catch {
      toast.error("Could not copy the link");
    }
  };

  const displayName = userData?.name || "there";
  const firstName = displayName.split(" ")[0];
  const uniqueCodes = new Set(history.map((m) => m.meetingCode)).size;
  const lastMet = history[0]?.date;
  const today = new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
  const rooms = [
    ...(username ? [{ code: `@${username}`, label: "Personal room" }] : []),
    ...[...new Set(recentMeetings.map((m) => m.meetingCode))].filter((code) => code !== `@${username}`).map((code) => ({ code })),
  ];

  // Tilt the gyroscope with the pointer, without re-rendering React.
  const tilt = (e) => {
    const el = gyroRef.current;
    if (!el) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty("--rx", `${-y * 14}deg`);
    el.style.setProperty("--ry", `${x * 22}deg`);
  };
  const resetTilt = () => {
    gyroRef.current?.style.setProperty("--rx", "0deg");
    gyroRef.current?.style.setProperty("--ry", "0deg");
  };

  return (
    <div className={`sgm-root ${s.page}`}>
      <div className={s.top}>
        <TopCommandBar
          user={userData || { name: "Member" }}
          onSignOut={async () => {
            await handleLogout();
            navigate("/login");
          }}
          actions={
            <>
              <NetworkStatusBadge />
              <button type="button" onClick={() => setSettingsOpen(true)} title="Device Settings" aria-label="Device Settings" className={s.iconBtn}>
                <Settings size={16} />
              </button>
            </>
          }
        />
        <LiveRoomsStrip rooms={rooms} onJoin={handleJoinVideoCall} onCreate={handleCreateInstantMeeting} />
      </div>
      <DeviceSettingsModal isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} />

      <main id="main-content" className={s.main}>
        <section className={s.hero} onMouseMove={tilt} onMouseLeave={resetTilt}>
          <div className={s.heroText}>
            <p className={s.eyebrow}>Dashboard · {today}</p>
            <h1 className={`${s.disp} ${s.h1}`}>
              <span className={s.greet}>Welcome back,</span>{" "}
              <span className={`${s.brass} ${s.name}`} style={{ "--chars": Math.max(firstName.length, 4) }}>{firstName}</span>
            </h1>
            <p className={s.lede}>Start an instant room or join with a code or link.</p>

            <div className={s.actions}>
              <button type="button" onClick={handleCreateInstantMeeting} className={s.btnBrass}>
                <Video size={18} />
                Create Instant Meeting
              </button>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleJoinVideoCall();
                }}
                className={s.join}
              >
                <KeyRound size={16} className={s.joinIcon} />
                <input value={meetingCode} onChange={(e) => setMeetingCode(e.target.value)} aria-label="Meeting code or link" placeholder="Enter meeting code..." />
                <button type="submit" disabled={!meetingCode.trim()}>
                  Join Call
                </button>
              </form>
            </div>
          </div>

          <div className={s.gyro} aria-hidden="true">
            <div className={s.gyroGlow} />
            <div className={s.gyroTilt} ref={gyroRef}>
              {RINGS.map((ring, i) => (
                <div key={i} className={s.ringPlane} style={{ transform: ring.tilt }}>
                  <div
                    className={`${s.ring} ${ring.reverse ? s.reverse : ""}`}
                    style={{ width: ring.size, height: ring.size, marginLeft: -ring.size / 2, marginTop: -ring.size / 2, animationDuration: ring.speed }}
                  >
                    {ring.seats.map((seat, j) => (
                      <span key={seat} className={`${s.seat} ${i === 0 && j === 0 ? s.seatHost : ""}`} style={{ transform: `rotate(${(360 / ring.seats.length) * j}deg) translateY(${-ring.size / 2}px)` }}>
                        <i />
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div className={s.core}>
              <SangamLogo variant="mark" size={64} />
            </div>
          </div>
        </section>

        <section className={s.grid}>
          <div aria-label="Recent Meetings" role="region" className={s.card}>
            <div className={s.cardHead}>
              <h2 className={s.cardTitle}>
                <History size={16} />
                Recent Meetings
              </h2>
              <Link to="/history" className={s.more}>
                View Full History <ArrowRight size={14} />
              </Link>
            </div>
            {loadingHistory ? (
              <div aria-busy="true" aria-label="Loading recent meetings" className={s.skeletons}>
                {[1, 2, 3].map((n) => <Skeleton key={n} width="100%" height="3.25rem" borderRadius="14px" />)}
              </div>
            ) : recentMeetings.length === 0 ? (
              <div className={s.empty}>
                <p>No past meeting history yet.</p>
                <button type="button" onClick={handleCreateInstantMeeting} className={s.ghostBtn}>
                  <Plus size={14} /> Start your first room
                </button>
              </div>
            ) : (
              <ul className={s.list}>
                {recentMeetings.map((item, idx) => (
                  <li key={item._id || idx} className={s.item}>
                    <span className={s.itemIcon}><Video size={15} /></span>
                    <span className={s.itemText}>
                      <span className={s.code}>{item.meetingCode}</span>
                      <span className={s.date}>{formatDate(item.date)}</span>
                    </span>
                    <button type="button" onClick={() => handleJoinVideoCall(item.meetingCode)} className={s.rejoin}>
                      Re-join Call
                    </button>
                    <button type="button" onClick={() => handleDeleteItem(item._id)} title="Delete meeting record" aria-label={`Delete meeting ${item.meetingCode}`} className={s.del}>
                      <Trash2 size={15} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className={s.side}>
            {username && (
              <div className={`${s.card} ${s.roomCard}`}>
                <p className={s.cardLabel}>Personal room</p>
                <p className={`${s.disp} ${s.handle}`}>/@{username}</p>
                <p className={s.cardCopy}>Always open at the same link. Share it once, use it forever.</p>
                <div className={s.roomBtns}>
                  <button type="button" onClick={() => handleJoinVideoCall(`@${username}`)} className={s.smallBrass}>
                    Open room <ArrowRight size={14} />
                  </button>
                  <button type="button" onClick={copyPersonalLink} className={s.ghostBtn}>
                    <Copy size={14} /> Copy link
                  </button>
                </div>
              </div>
            )}

            <div className={s.stats}>
              <div className={s.stat}>
                <span className={`${s.disp} ${s.statNum}`}>{loadingHistory ? "–" : history.length}</span>
                <span className={s.statLabel}>Meetings joined</span>
              </div>
              <div className={s.stat}>
                <span className={`${s.disp} ${s.statNum}`}>{loadingHistory ? "–" : uniqueCodes}</span>
                <span className={s.statLabel}>Unique rooms</span>
              </div>
              <div className={`${s.stat} ${s.statWide}`}>
                <span className={s.statLabel}>Last meeting</span>
                <span className={s.statText}>{lastMet ? formatDate(lastMet) : "Nothing yet"}</span>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

export default withAuth(HomeComponent);
