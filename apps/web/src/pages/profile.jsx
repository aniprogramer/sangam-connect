import React, { useContext, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { ArrowRight, BadgeCheck, Camera, Copy, KeyRound, LogOut, ShieldAlert, Trash2, UserRound } from "lucide-react";
import { getUserInitials } from "@sangam/shared";
import withAuth from "../utils/withAuth";
import { AuthContext } from "../contexts/AuthContext";
import DeviceSettingsModal from "../components/DeviceSettingsModal";
import TopCommandBar from "../components/stage/TopCommandBar";
import { Modal } from "../components/studio/ui";
import s from "../styles/profile.module.css";

// Mirrors the API's handle rule (validators/index.js).
const HANDLE_PATTERN = /^[a-z0-9](?:[a-z0-9-]{1,28})[a-z0-9]$/;

const errorMessage = (err, fallback) =>
  err?.response?.data?.errors?.[0]?.message || err?.response?.data?.message || fallback;

const handleProblem = (value) => {
  if (!value) return "Pick a handle for your personal room.";
  if (value.length < 3) return "At least 3 characters.";
  if (value.length > 30) return "At most 30 characters.";
  if (!HANDLE_PATTERN.test(value) || value.includes("--")) return "Use letters, numbers and single hyphens, not at the start or end.";
  return "";
};

function SecretField({ id, label, value, onChange, autoComplete }) {
  return (
    <div className={s.field}>
      <label htmlFor={id}>{label}</label>
      <input id={id} type="password" value={value} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} />
    </div>
  );
}

function ProfilePage() {
  const navigate = useNavigate();
  const { userData, handleLogout, getHistoryOfUser, updateProfile, changePassword, logoutEverywhere, deleteAccount } = useContext(AuthContext);

  const currentHandle = userData?.username || userData?.publicCallId || "";
  const [name, setName] = useState("");
  const [handle, setHandle] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const [savingPw, setSavingPw] = useState(false);

  const [history, setHistory] = useState(null);
  const [devicesOpen, setDevicesOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePw, setDeletePw] = useState("");
  const [deleting, setDeleting] = useState(false);

  // Fill the form once the profile arrives (and again after a save).
  useEffect(() => {
    setName(userData?.name || "");
    setHandle(currentHandle);
  }, [userData?.name, currentHandle]);

  useEffect(() => {
    let cancelled = false;
    getHistoryOfUser?.()
      .then((items) => !cancelled && setHistory(Array.isArray(items) ? items : []))
      .catch(() => !cancelled && setHistory([]));
    return () => {
      cancelled = true;
    };
  }, [getHistoryOfUser]);

  const stats = useMemo(() => {
    if (!history) return null;
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);
    return {
      total: history.length,
      rooms: new Set(history.map((m) => m.meetingCode)).size,
      month: history.filter((m) => new Date(m.date) >= monthStart).length,
    };
  }, [history]);

  const cleanHandle = handle.trim().toLowerCase();
  const handleError = cleanHandle !== currentHandle ? handleProblem(cleanHandle) : "";
  const nameChanged = name.trim() !== (userData?.name || "");
  const handleChanged = cleanHandle !== currentHandle;
  const canSaveProfile = (nameChanged || handleChanged) && name.trim() && !handleError && !savingProfile;

  const saveProfile = async (e) => {
    e.preventDefault();
    if (!canSaveProfile) return;
    setSavingProfile(true);
    try {
      await updateProfile({
        ...(nameChanged ? { name: name.trim() } : {}),
        ...(handleChanged ? { username: cleanHandle } : {}),
      });
      toast.success(handleChanged ? `Your room is now /@${cleanHandle}` : "Profile updated");
    } catch (err) {
      toast.error(errorMessage(err, "Could not update your profile."));
    } finally {
      setSavingProfile(false);
    }
  };

  const pwError =
    pw.next && pw.next.length < 6 ? "At least 6 characters." : pw.confirm && pw.confirm !== pw.next ? "Passwords do not match." : "";
  const canSavePw = pw.current && pw.next.length >= 6 && pw.next === pw.confirm && !savingPw;

  const savePassword = async (e) => {
    e.preventDefault();
    if (!canSavePw) return;
    setSavingPw(true);
    try {
      await changePassword(pw.current, pw.next);
      setPw({ current: "", next: "", confirm: "" });
      toast.success("Password updated. Other devices were signed out.");
    } catch (err) {
      toast.error(errorMessage(err, "Could not change your password."));
    } finally {
      setSavingPw(false);
    }
  };

  const personalLink = currentHandle ? `${window.location.origin}/@${currentHandle}` : "";
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(personalLink);
      toast.success("Room link copied");
    } catch {
      toast.error("Could not copy the link");
    }
  };

  const signOutEverywhere = async () => {
    try {
      await logoutEverywhere();
      toast.success("Signed out of every device.");
    } catch (err) {
      toast.error(errorMessage(err, "Could not sign out other devices."));
    }
  };

  const confirmDelete = async (e) => {
    e.preventDefault();
    if (!deletePw) return;
    setDeleting(true);
    try {
      await deleteAccount(deletePw);
      toast.success("Your account was deleted.");
    } catch (err) {
      toast.error(errorMessage(err, "Could not delete your account."));
      setDeleting(false);
    }
  };

  const displayName = userData?.name || "Your profile";
  const memberSince = userData?.createdAt
    ? new Date(userData.createdAt).toLocaleDateString(undefined, { month: "long", year: "numeric" })
    : null;

  return (
    <div className={`sgm-root ${s.page}`}>
      <div className={s.top}>
        <TopCommandBar
          user={userData || { name: "Member" }}
          workspaceName="Profile"
          onSignOut={async () => {
            await handleLogout();
            navigate("/login");
          }}
        />
      </div>
      <DeviceSettingsModal isOpen={devicesOpen} onClose={() => setDevicesOpen(false)} />

      <main id="main-content" className={s.main}>
        <section className={s.hero}>
          <div className={s.badgeScene} aria-hidden="true">
            <div className={s.ring} />
            <div className={s.ring2} />
            <div className={s.avatar}>
              <span className={s.disp}>{getUserInitials(displayName)}</span>
            </div>
          </div>
          <div className={s.heroText}>
            <p className={s.eyebrow}>Profile &amp; settings</p>
            <h1 className={`${s.disp} ${s.h1}`}>{displayName}</h1>
            <div className={s.metaRow}>
              {currentHandle && <span className={s.pill}>/@{currentHandle}</span>}
              {userData?.email && <span className={s.metaText}>{userData.email}</span>}
              {userData?.isEmailVerified && (
                <span className={s.verified}>
                  <BadgeCheck size={14} /> Verified
                </span>
              )}
              {memberSince && <span className={s.metaText}>Member since {memberSince}</span>}
            </div>
          </div>
        </section>

        <div className={s.grid}>
          <div className={s.col}>
            <form className={s.card} onSubmit={saveProfile} aria-labelledby="profile-heading">
              <h2 id="profile-heading" className={s.cardTitle}>
                <UserRound size={16} /> Profile
              </h2>
              <p className={s.cardCopy}>Your name is what people see in calls. Your handle is the address of your personal room.</p>

              <div className={s.field}>
                <label htmlFor="profile-name">Display name</label>
                <input id="profile-name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} autoComplete="name" />
              </div>

              <div className={s.field}>
                <label htmlFor="profile-handle">Personal room handle</label>
                <div className={`${s.prefixed} ${handleError ? s.invalid : ""}`}>
                  <span>/@</span>
                  <input
                    id="profile-handle"
                    value={handle}
                    maxLength={30}
                    onChange={(e) => setHandle(e.target.value.toLowerCase().replace(/\s+/g, "-"))}
                    aria-invalid={Boolean(handleError)}
                    aria-describedby="handle-hint"
                    autoCapitalize="none"
                    spellCheck={false}
                  />
                </div>
                <p id="handle-hint" className={handleError ? s.hintError : s.hint}>
                  {handleError || (handleChanged ? `Your room will move to /@${cleanHandle}. The old link stops working.` : `${window.location.host}/@${currentHandle}`)}
                </p>
              </div>

              <div className={s.actions}>
                <button type="submit" className={s.btnBrass} disabled={!canSaveProfile}>
                  {savingProfile ? "Saving..." : "Save changes"}
                </button>
                {(nameChanged || handleChanged) && !savingProfile && (
                  <button type="button" className={s.btnGhost} onClick={() => { setName(userData?.name || ""); setHandle(currentHandle); }}>
                    Cancel
                  </button>
                )}
              </div>
            </form>

            <form className={s.card} onSubmit={savePassword} aria-labelledby="password-heading">
              <h2 id="password-heading" className={s.cardTitle}>
                <KeyRound size={16} /> Password
              </h2>
              <p className={s.cardCopy}>Changing your password signs you out everywhere else.</p>
              <SecretField id="pw-current" label="Current password" value={pw.current} onChange={(v) => setPw({ ...pw, current: v })} autoComplete="current-password" />
              <div className={s.pair}>
                <SecretField id="pw-new" label="New password" value={pw.next} onChange={(v) => setPw({ ...pw, next: v })} autoComplete="new-password" />
                <SecretField id="pw-confirm" label="Confirm new password" value={pw.confirm} onChange={(v) => setPw({ ...pw, confirm: v })} autoComplete="new-password" />
              </div>
              {pwError && <p className={s.hintError}>{pwError}</p>}
              <div className={s.actions}>
                <button type="submit" className={s.btnBrass} disabled={!canSavePw}>
                  {savingPw ? "Updating..." : "Update password"}
                </button>
              </div>
            </form>
          </div>

          <div className={s.col}>
            <div className={s.stats} aria-label="Meeting stats">
              {[
                ["Meetings joined", stats?.total],
                ["Unique rooms", stats?.rooms],
                ["This month", stats?.month],
              ].map(([label, value]) => (
                <div key={label} className={s.stat}>
                  <span className={`${s.disp} ${s.statNum}`}>{value ?? "–"}</span>
                  <span className={s.statLabel}>{label}</span>
                </div>
              ))}
            </div>

            {currentHandle && (
              <div className={`${s.card} ${s.roomCard}`}>
                <p className={s.cardLabel}>Personal room</p>
                <p className={`${s.disp} ${s.handle}`}>/@{currentHandle}</p>
                <p className={s.cardCopy}>You are always the host here, and it never expires.</p>
                <div className={s.actions}>
                  <button type="button" className={s.btnBrassSm} onClick={() => navigate(`/@${currentHandle}`)}>
                    Open room <ArrowRight size={14} />
                  </button>
                  <button type="button" className={s.btnGhost} onClick={copyLink}>
                    <Copy size={14} /> Copy link
                  </button>
                </div>
              </div>
            )}

            <div className={s.card}>
              <h2 className={s.cardTitle}>
                <Camera size={16} /> Camera &amp; microphone
              </h2>
              <p className={s.cardCopy}>Choose the devices Sangam uses when you join a call.</p>
              <div className={s.actions}>
                <button type="button" className={s.btnGhost} onClick={() => setDevicesOpen(true)}>
                  Choose devices
                </button>
              </div>
            </div>

            <div className={s.card}>
              <h2 className={s.cardTitle}>
                <LogOut size={16} /> Sessions
              </h2>
              <p className={s.cardCopy}>Signed in on a shared or lost device? Sign out of every session, including this one.</p>
              <div className={s.actions}>
                <button type="button" className={s.btnGhost} onClick={signOutEverywhere}>
                  Sign out everywhere
                </button>
              </div>
            </div>

            <div className={`${s.card} ${s.danger}`}>
              <h2 className={s.cardTitle}>
                <ShieldAlert size={16} /> Delete account
              </h2>
              <p className={s.cardCopy}>Permanently removes your account, personal room and meeting history.</p>
              <div className={s.actions}>
                <button type="button" className={s.btnDanger} onClick={() => setDeleteOpen(true)}>
                  <Trash2 size={14} /> Delete account
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>

      {deleteOpen && (
        <Modal title="Delete your account?" onClose={() => !deleting && setDeleteOpen(false)}>
          <form onSubmit={confirmDelete} className={s.modalForm}>
            <p className={s.modalCopy}>This cannot be undone. Enter your password to confirm.</p>
            <SecretField id="delete-password" label="Password" value={deletePw} onChange={setDeletePw} autoComplete="current-password" />
            <div className={s.modalActions}>
              <button type="button" className={s.btnGhost} disabled={deleting} onClick={() => setDeleteOpen(false)}>
                Keep my account
              </button>
              <button type="submit" className={s.btnDanger} disabled={!deletePw || deleting}>
                {deleting ? "Deleting..." : "Delete forever"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

export default withAuth(ProfilePage);
