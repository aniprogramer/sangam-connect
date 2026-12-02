import React, { useState, useContext, useRef, useEffect, useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Clock, Eye, EyeOff, Lock, Radio, Wifi } from "lucide-react";
import { AuthContext } from "../contexts/AuthContext";
import SangamLogo from "../components/SangamLogo";
import { createGuestSession } from "../lib/guestSession";
import s from "../styles/auth.module.css";

// Decorative preview only. These people never appear in a real call.
const COLS = 12;
const ROWS = [-104, 0, 104];
const NAMES = ["AK", "JT", "SO", "MR", "LP", "DV", "NE", "RB", "IQ", "HW", "CM", "YS"];
const WALL = ROWS.flatMap((y, r) =>
  Array.from({ length: COLS }, (_, c) => {
    const i = r * COLS + c;
    return { key: i, y, angle: (360 / COLS) * c + r * 15, initials: NAMES[(c * 5 + r * 7) % 12], live: i % 5 === 0, host: i === 13 };
  })
);
const METER = [40, 90, 60, 100, 30];

function Field({ id, label, secret, ...input }) {
  const [show, setShow] = useState(false);
  return (
    <div className={s.field}>
      <label htmlFor={id}>{label}</label>
      <div className={s.inputWrap}>
        <input id={id} required {...input} type={secret ? (show ? "text" : "password") : input.type || "text"} className={secret ? s.hasEye : undefined} />
        {secret && (
          <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Hide password" : "Show password"} className={s.eye}>
            {show ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        )}
      </div>
    </div>
  );
}

export default function Authentication() {

  // Mode: 0 = LOGIN, 1 = REGISTER, 2 = VERIFY_EMAIL
  const [mode, setMode] = useState(1);

  // Form inputs
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  // OTP inputs (6 digits)
  const [otpDigits, setOtpDigits] = useState(["", "", "", "", "", ""]);
  const otpRef0 = useRef(null);
  const otpRef1 = useRef(null);
  const otpRef2 = useRef(null);
  const otpRef3 = useRef(null);
  const otpRef4 = useRef(null);
  const otpRef5 = useRef(null);
  const otpRefs = [otpRef0, otpRef1, otpRef2, otpRef3, otpRef4, otpRef5];

  // Resend OTP countdown
  const [cooldown, setCooldown] = useState(0);

  // UI state
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [devOtp, setDevOtp] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    handleRegister,
    handleVerifyEmail,
    handleResendVerification,
    handleLogin,
    pendingVerifyEmail,
  } = useContext(AuthContext);

  const location = useLocation();
  const navigate = useNavigate();

  // Sync mode with route path (defaults to Register per reference design)
  useEffect(() => {
    if (location.pathname === "/login") {
      setMode(0);
    } else if (location.pathname === "/verify-email") {
      setMode(2);
    } else {
      setMode(1);
    }
  }, [location.pathname]);

  // Auto-populate pending email if returning to verification
  useEffect(() => {
    if (pendingVerifyEmail && mode === 2) {
      setEmail(pendingVerifyEmail);
    }
  }, [pendingVerifyEmail, mode]);

  // Handle Resend Cooldown timer
  useEffect(() => {
    let timer;
    if (cooldown > 0) {
      timer = setInterval(() => {
        setCooldown((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [cooldown]);

  const clearMessages = () => {
    setError("");
    setSuccess("");
  };

  const resetFormFields = useCallback(() => {
    setName("");
    setPassword("");
    setConfirmPassword("");
    setAcceptTerms(false);
    setOtpDigits(["", "", "", "", "", ""]);
  }, []);

  const handleModeSwitch = (newMode) => {
    clearMessages();
    resetFormFields();
    setMode(newMode);
    if (newMode === 0) {
      navigate("/login");
    } else if (newMode === 2) {
      navigate("/verify-email");
    } else {
      navigate("/register");
    }
  };

  // Input validation
  const validateRegister = () => {
    if (!name.trim()) {
      setError("Please enter your full name.");
      return false;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("Please enter a valid email address.");
      return false;
    }
    if (!password || password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return false;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return false;
    }
    if (!acceptTerms) {
      setError("Please agree to Sangam's Terms and Privacy Policy.");
      return false;
    }
    return true;
  };

  const validateLogin = () => {
    if (!email.trim()) {
      setError("Please enter your email address.");
      return false;
    }
    if (!password) {
      setError("Please enter your password.");
      return false;
    }
    return true;
  };

  // Submit Register
  const onSubmitRegister = async (e) => {
    e.preventDefault();
    clearMessages();
    if (!validateRegister()) return;

    setIsSubmitting(true);
    try {
      const res = await handleRegister(name, email, password, acceptTerms);
      setSuccess(
        res.message || "Registration successful! Verification code sent to email."
      );
      if (res?.devOtp) setDevOtp(res.devOtp);
      resetFormFields();
      navigate("/verify-email");
      setCooldown(60);
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        "Registration failed. Please check your details and try again.";
      setError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Submit Login
  const onSubmitLogin = async (e) => {
    e.preventDefault();
    clearMessages();
    if (!validateLogin()) return;

    setIsSubmitting(true);
    try {
      await handleLogin(email, password);
      resetFormFields();
      setEmail("");
    } catch (err) {
      const isUnverified = err?.response?.data?.unverified;
      const msg =
        err?.response?.data?.message || "Login failed. Invalid email or password.";
      setError(msg);

      if (isUnverified) {
        if (err?.response?.data?.email) {
          setEmail(err.response.data.email);
        }
        setTimeout(() => {
          navigate("/verify-email");
          setSuccess("Please enter the verification code sent to your email.");
        }, 1500);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // OTP Handling
  const handleOtpChange = (index, value) => {
    if (!/^\d*$/.test(value)) return;

    const newOtp = [...otpDigits];
    newOtp[index] = value.slice(-1);
    setOtpDigits(newOtp);

    // Auto-advance focus
    if (value && index < 5 && otpRefs[index + 1].current) {
      otpRefs[index + 1].current.focus();
    }
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === "Backspace" && !otpDigits[index] && index > 0 && otpRefs[index - 1].current) {
      otpRefs[index - 1].current.focus();
    }
  };

  const handleOtpPaste = (e) => {
    e.preventDefault();
    const pasteData = e.clipboardData.getData("text").trim();
    if (/^\d{6}$/.test(pasteData)) {
      const digits = pasteData.split("");
      setOtpDigits(digits);
      if (otpRefs[5].current) otpRefs[5].current.focus();
    }
  };

  // Submit OTP Verification
  const onSubmitVerify = async (e) => {
    e.preventDefault();
    clearMessages();
    const code = otpDigits.join("");
    if (code.length !== 6) {
      setError("Please enter the complete 6-digit verification code.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await handleVerifyEmail(email, code);
      setSuccess(res.message || "Email verified! Redirecting to sign in...");
      resetFormFields();
      setTimeout(() => {
        navigate("/login");
        setSuccess("Account verified. Please sign in with your credentials.");
      }, 1500);
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        "Verification failed. The code may be invalid or expired.";
      setError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Resend OTP
  const onResendOtp = async () => {
    if (cooldown > 0) return;
    clearMessages();
    try {
      const res = await handleResendVerification(email);
      setSuccess(res.message || "A fresh verification code has been sent.");
      if (res?.devOtp) setDevOtp(res.devOtp);
      setCooldown(60);
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        "Could not resend code. Please try again.";
      setError(msg);
    }
  };

  const submit = (label) => (
    <button type="submit" disabled={isSubmitting} className={s.submit}>
      <span>{label}</span>
      <ArrowRight size={16} />
    </button>
  );
  const heading = [
    { before: "Welcome", accent: "Back", sub: "Sign in to rejoin your rooms." },
    { before: "Create your", accent: "account", sub: "Set up your profile and your personal room." },
    { before: "Verify your", accent: "email", sub: `Enter the 6-digit verification code sent to ${email || "your email"}.` },
  ][mode];
  const pitch = [
    ["Back on", "stage."],
    ["Your room", "awaits."],
    ["One code", "away."],
  ][mode];

  return (
    <div className={`sgm-root ${s.page}`}>
      {/* Left: 3D stage */}
      <aside className={s.stage} aria-hidden="true">
        <div className={s.stageTop}>
          <SangamLogo size={32} />
        </div>

        <div className={s.scene}>
          <div className={s.floor} />
          <div className={s.origin}>
            <div className={s.wallTilt}>
              <div className={s.wall}>
                {WALL.map((tile) => (
                  <div
                    key={tile.key}
                    className={`${s.tile} ${tile.host ? s.tileHost : ""}`}
                    style={{ transform: `rotateY(${tile.angle}deg) translateZ(262px) translateY(${tile.y}px)` }}
                  >
                    <span className={`${s.dot} ${tile.live ? s.dotLive : ""}`} />
                    <span className={s.initials}>{tile.initials}</span>
                    {tile.live && (
                      <span className={s.meter}>
                        {METER.map((h, i) => <span key={i} style={{ height: `${h}%`, animationDelay: `${i * 0.12}s` }} />)}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Floating glass widgets: illustrative preview data only */}
          <div className={`${s.widget} ${s.widgetA}`}>
            <div className={s.widgetHead}>
              <span><Wifi size={12} />Edge Routing</span>
              <span>Preview</span>
            </div>
            <svg viewBox="0 0 160 34" className={s.spark} preserveAspectRatio="none">
              <polyline points="0,24 14,20 28,22 42,14 56,18 70,10 84,16 98,12 112,20 126,8 140,14 160,11" />
            </svg>
            <div className={s.widgetFoot}>
              <span><Lock size={11} />DTLS-SRTP</span>
              <span>RTT 23 ms</span>
            </div>
          </div>
          <div className={`${s.widget} ${s.widgetB}`}>
            <div className={s.widgetHead}>
              <span><Radio size={12} />Active Stage</span>
              <span>Preview</span>
            </div>
            <div className={s.stageRow}>
              <span>Daily Standup</span>
              <span className={s.avatars}>
                {["AS", "PN", "RK"].map((x) => <span key={x}>{x}</span>)}
              </span>
            </div>
          </div>
        </div>

        <div className={s.pitch}>
          <h2 className={s.disp}>
            {pitch[0]}<br /><span className={s.brass}>{pitch[1]}</span>
          </h2>
          <p>Video and voice rooms for up to 100 people, with chat, captions and host controls built in.</p>
        </div>
      </aside>

      {/* Right: form */}
      <main className={s.panel}>
        <header className={s.panelTop}>
          <button type="button" onClick={() => navigate("/")} className={s.back}>
            <ArrowLeft size={14} />
            Back to site
          </button>
        </header>

        <div className={s.formWrap}>
          <h1 className={s.title}>
            {heading.before} <span className={s.brass}>{heading.accent}</span>
          </h1>
          <p className={s.sub}>{heading.sub}</p>

          {mode !== 2 && (
            <div role="tablist" className={s.tabs} data-mode={mode}>
              <span className={s.tabThumb} aria-hidden="true" />
              {[[0, "Sign In"], [1, "Create Account"]].map(([value, label]) => (
                <button key={value} type="button" role="tab" aria-selected={mode === value} onClick={() => handleModeSwitch(value)} className={mode === value ? s.tabOn : undefined}>
                  {label}
                </button>
              ))}
            </div>
          )}

          {error && <div role="alert" className={s.alert}>{error}</div>}
          {success && <div role="status" className={s.notice}>{success}</div>}

          {mode === 1 && (
            <form onSubmit={onSubmitRegister} noValidate className={s.form}>
              <Field id="reg-name" label="Full Name" placeholder="Aniket Sharma" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
              <Field id="reg-email" label="Email Address" type="email" placeholder="you@company.com" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              <div className={s.pair}>
                <Field id="reg-password" label="Password" secret placeholder="Min. 6 characters" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
                <Field id="reg-confirm" label="Confirm Password" secret placeholder="Re-enter" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
              </div>
              <label className={s.check}>
                <input type="checkbox" checked={acceptTerms} onChange={(e) => setAcceptTerms(e.target.checked)} />
                <span>I agree to Sangam&apos;s Terms and Privacy Policy</span>
              </label>
              {submit(isSubmitting ? "Creating Account..." : "Create Account")}
            </form>
          )}

          {mode === 0 && (
            <form onSubmit={onSubmitLogin} noValidate className={s.form}>
              <Field id="login-email" label="Email Address" type="email" placeholder="you@company.com" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              <Field id="login-password" label="Password" secret placeholder="••••••••" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
              <div className={s.row}>
                <label className={s.check}>
                  <input type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} />
                  <span>Keep me signed in</span>
                </label>
                <button
                  type="button"
                  className={s.link}
                  onClick={() => {
                    clearMessages();
                    setError("Password reset is not available yet.");
                  }}
                >
                  Forgot password?
                </button>
              </div>
              {submit(isSubmitting ? "Signing In..." : "Sign In")}
            </form>
          )}

          {mode === 2 && (
            <form onSubmit={onSubmitVerify} className={s.form}>
              {devOtp && (
                <div className={s.notice}>Dev Code: <strong className={s.mono}>{devOtp}</strong></div>
              )}
              <div className={s.otp} onPaste={handleOtpPaste}>
                {otpDigits.map((digit, idx) => (
                  <input
                    key={idx}
                    ref={otpRefs[idx]}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleOtpChange(idx, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                    autoFocus={idx === 0}
                    aria-label={`Digit ${idx + 1}`}
                  />
                ))}
              </div>
              {submit(isSubmitting ? "Verifying..." : "Verify & Continue")}
              <div className={s.row}>
                <button type="button" className={s.link} onClick={() => handleModeSwitch(0)}>&larr; Back to Sign In</button>
                <button type="button" className={s.link} disabled={cooldown > 0} onClick={onResendOtp}>
                  {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend Code"}
                </button>
              </div>
            </form>
          )}

          <div className={s.divider}><span>or</span></div>
          <button type="button" onClick={() => navigate(`/${createGuestSession()}`)} className={s.guest}>
            <Clock size={15} />
            Free 25m Call
            <small>no account needed</small>
          </button>

          <p className={s.fine}>LiveKit SFU media · JWT refresh auth · Encrypted in transit</p>
        </div>
      </main>
    </div>
  );
}
