import { useLocation, useNavigate } from "react-router-dom";
import { authPaths } from "../../routes/paths.ts";
import { useEffect, useState } from "react";
import { Eye, EyeOff, Layers } from "lucide-react";
import { post } from "../../services/api.ts";

type Mode = "login" | "register" | "forgot" | "reset" | "verify";

export function AuthForm({ set }: { set: (name: string) => void }) {
  const location = useLocation();
  const go = useNavigate();
  const mode =
    (Object.keys(authPaths) as Mode[]).find(
      (key) => authPaths[key] === location.pathname,
    ) || "login";
  function setMode(next: Mode) {
    go(authPaths[next], { state: location.state });
  }
  useEffect(() => {
    revealPassword(false);
    warn("");
  }, [mode]);
  const [error, warn] = useState("");
  const [notice, notify] = useState("");
  const [busy, lock] = useState(false);
  const [email, setEmail] = useState("");
  const [showPassword, revealPassword] = useState(false);
  const isRegister = mode === "register";
  const isRecovery = mode === "forgot" || mode === "reset";
  function navigate(next: Mode) {
    warn("");
    notify("");
    revealPassword(false);
    setMode(next);
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    lock(true);
    warn("");
    notify("");
    revealPassword(false);
    const body = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const path = isRegister
        ? "register"
        : mode === "login"
          ? "login"
          : mode === "forgot"
            ? "forgot-password"
            : mode === "reset"
              ? "reset-password"
              : "verify-email";
      const r = await post(path, body);
      if (r.ok && isRegister) {
        const data = await r.json();
        if (data.verificationToken) {
          notify(`Demo verification OTP: ${data.verificationToken}`);
          setMode("verify");
        } else if (data.verificationRequired) {
          notify("Check your email to verify this account before signing in.");
          setMode("verify");
        } else set(data.factory);
      } else if (r.ok && mode === "login") {
        const data = await r.json();
        if (data.verificationRequired) {
          setMode("verify");
          notify(
            "Verify your email to continue. You can request another verification email below.",
          );
        } else set(data.factory);
      } else if (r.ok && mode === "forgot") {
        const data = await r.json().catch(() => ({}));
        notify(
          data.resetToken
            ? `Demo OTP: ${data.resetToken}`
            : "If the account exists, a 6-digit OTP has been requested. Check your inbox and spam folder. The code expires in 10 minutes.",
        );
        setMode("reset");
      } else if (r.ok && mode === "verify") {
        notify("Email verified. You can sign in now.");
        setMode("login");
      } else if (r.ok) {
        notify("Password updated. You can sign in with the new password.");
        setMode("login");
      } else
        warn(
          r.status === 429
            ? "Try again in one minute."
            : mode === "reset" || mode === "verify"
              ? "Invalid or expired OTP. After 5 attempts, request a new code."
              : "Check the entered details.",
        );
    } catch {
      warn("Connection failed.");
    } finally {
      lock(false);
    }
  }
  const title = isRegister
    ? "Create your mill"
    : mode === "forgot"
      ? "Reset your password"
      : mode === "reset"
        ? "Choose a new password"
        : mode === "verify"
          ? "Verify your email"
          : "Welcome back";
  return (
    <main className="auth-shell">
      <div className="auth-visual">
        <img
          src="/images/textile-mill.webp"
          alt="Sunlight falling across cotton threads and weaving looms in a textile mill"
          fetchPriority="high"
        />
        <div className="auth-visual-brand">
          <Layers size={30} /> LoomSlot <span>MILL OPERATIONS</span>
        </div>
        <div className="auth-visual-copy">
          <span>BUILT FOR THE FACTORY FLOOR</span>
          <h1>
            Every thread.
            <br /> Every shift.
            <br />
            <em>In sync.</em>
          </h1>
          <p>
            Bring your people, production and business together in one
            workspace.
          </p>
          <div className="auth-visual-tags">
            <span>Plan shifts</span>
            <span>Track production</span>
            <span>Stay in control</span>
          </div>
        </div>
      </div>
      <div className="auth auth-card">
        <article>
          <strong>
            <Layers /> LoomSlot
          </strong>
          <label>MILL OPERATIONS</label>
        </article>
        <form key={mode} onSubmit={submit}>
          <h2>{title}</h2>
          <p>
            {isRecovery
              ? "Use the secure reset flow for your account."
              : isRegister
                ? "Set up your factory owner account."
                : "Sign in to plan your production shifts."}
          </p>
          {isRegister && (
            <label>
              FACTORY NAME
              <input required name="factory" minLength={2} maxLength={50} />
            </label>
          )}
          <label>
            EMAIL
            <input
              type="email"
              name="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>
          {(mode === "verify" || mode === "reset") && (
            <label>
              {mode === "reset" ? "RESET OTP" : "VERIFICATION OTP"}
              <input
                name="token"
                required
                inputMode="numeric"
                pattern="[0-9]{6}"
                minLength={6}
                maxLength={6}
                placeholder="6-digit code"
                autoComplete="one-time-code"
              />
            </label>
          )}
          {mode !== "forgot" && mode !== "verify" && (
            <label>
              {mode === "reset" ? "NEW PASSWORD" : "PASSWORD"}
              <span className="password-field">
                <input
                  type={showPassword ? "text" : "password"}
                  name="password"
                  placeholder="At least 10 characters"
                  minLength={10}
                  maxLength={128}
                  autoComplete={
                    mode === "login" ? "current-password" : "new-password"
                  }
                  required
                />
                <button
                  className="password-toggle"
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  onClick={() => revealPassword(!showPassword)}
                >
                  {showPassword ? (
                    <EyeOff aria-hidden="true" size={20} />
                  ) : (
                    <Eye aria-hidden="true" size={20} />
                  )}
                </button>
              </span>
            </label>
          )}
          {error && <p role="alert">{error}</p>}
          {notice && <p role="status">{notice}</p>}
          <button disabled={busy}>
            {mode === "forgot"
              ? "Request reset"
              : mode === "reset"
                ? "Update password"
                : mode === "verify"
                  ? "Verify email"
                  : isRegister
                    ? "Create account"
                    : "Sign in"}
          </button>
          {mode === "login" && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => navigate("forgot")}
              >
                Forgot password?
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => navigate("register")}
              >
                Register a factory
              </button>
            </>
          )}
          {mode === "forgot" && (
            <button
              type="button"
              disabled={busy}
              onClick={() => navigate("reset")}
            >
              I already have an OTP
            </button>
          )}
          {mode === "reset" && (
            <button
              type="button"
              disabled={busy}
              onClick={() => navigate("forgot")}
            >
              Request a new OTP
            </button>
          )}
          {mode === "verify" && (
            <button
              type="button"
              disabled={busy || !email}
              onClick={async () => {
                lock(true);
                try {
                  const r = await post("resend-verification", { email });
                  notify(
                    r.ok
                      ? "If verification is needed, a new email has been requested. Check your inbox and spam folder."
                      : "Unable to resend verification email.",
                  );
                } catch {
                  warn("Connection failed. Please retry.");
                } finally {
                  lock(false);
                }
              }}
            >
              Resend verification email
            </button>
          )}
          {mode !== "login" && (
            <button
              type="button"
              disabled={busy}
              onClick={() => navigate("login")}
            >
              Back to sign in
            </button>
          )}
          <footer>Portfolio demo · Use fictional business data only.</footer>
        </form>
      </div>
    </main>
  );
}
