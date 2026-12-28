import { useState } from "react";
import { Layers } from "lucide-react";
import { post } from "../../services/api.ts";

type Mode = "login" | "register" | "forgot" | "reset" | "verify";

export function AuthForm({ set }: { set: (name: string) => void }) {
  const [mode, setMode] = useState<Mode>("login");
  const [error, warn] = useState("");
  const [notice, notify] = useState("");
  const [busy, lock] = useState(false);
  const [email, setEmail] = useState("");
  const isRegister = mode === "register";
  const isRecovery = mode === "forgot" || mode === "reset";
  function navigate(next: Mode) {
    warn(""); notify(""); setMode(next);
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); lock(true); warn(""); notify("");
    const body = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const path = isRegister ? "register" : mode === "login" ? "login" : mode === "forgot" ? "forgot-password" : mode === "reset" ? "reset-password" : "verify-email";
      const r = await post(path, body);
      if (r.ok && isRegister) {
        const data = await r.json();
        if (data.verificationToken) { notify(`Demo verification token: ${data.verificationToken}`); setMode("verify"); }
        else if (data.verificationRequired) { notify("Check your email to verify this account before signing in."); setMode("verify"); }
        else set(data.factory);
      } else if (r.ok && mode === "login") {
        const data = await r.json();
        if (data.verificationRequired) { setMode("verify"); notify("Verify your email to continue. You can request another verification email below."); }
        else set(data.factory);
      }
      else if (r.ok && mode === "forgot") {
        const data = await r.json().catch(() => ({}));
        notify(data.resetToken ? `Demo token: ${data.resetToken}` : "If the account exists, a password reset email has been requested. Check your inbox and spam folder."); setMode("reset");
      } else if (r.ok && mode === "verify") { notify("Email verified. You can sign in now."); setMode("login"); }
      else if (r.ok) { notify("Password updated. You can sign in with the new password."); setMode("login"); }
      else warn(r.status === 429 ? "Try again in one minute." : "Check the entered details.");
    } catch { warn("Connection failed."); } finally { lock(false); }
  }
  const title = isRegister ? "Create your mill" : mode === "forgot" ? "Reset your password" : mode === "reset" ? "Choose a new password" : mode === "verify" ? "Verify your email" : "Welcome back";
  return <main className="auth">
    <article><strong><Layers /> LoomSlot</strong><label>MILL OPERATIONS</label></article>
    <form onSubmit={submit}>
      <h2>{title}</h2><p>{isRecovery ? "Use the secure reset flow for your account." : isRegister ? "Set up your factory owner account." : "Sign in to plan your production shifts."}</p>
      {isRegister && <label>FACTORY NAME<input required name="factory" minLength={2} maxLength={50} /></label>}
      <label>EMAIL<input type="email" name="email" value={email} onChange={e => setEmail(e.target.value)} required /></label>
      {mode === "verify" && <label>VERIFICATION TOKEN<input name="token" required autoComplete="one-time-code" /></label>}
      {mode === "reset" && <label>RESET TOKEN<input name="token" required autoComplete="one-time-code" /></label>}
      {mode !== "forgot" && mode !== "verify" && <label>{mode === "reset" ? "NEW PASSWORD" : "PASSWORD"}<input type="password" name="password" placeholder="At least 10 characters" minLength={10} maxLength={128} required /></label>}
      {error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
      <button disabled={busy}>{mode === "forgot" ? "Request reset" : mode === "reset" ? "Update password" : mode === "verify" ? "Verify email" : isRegister ? "Create account" : "Sign in"}</button>
      {mode === "login" && <><button type="button" disabled={busy} onClick={() => navigate("forgot")}>Forgot password?</button><button type="button" disabled={busy} onClick={() => navigate("register")}>Register a factory</button></>}
      {mode === "forgot" && <button type="button" disabled={busy} onClick={() => navigate("reset")}>I already have a reset token</button>}
      {mode === "verify" && <button type="button" disabled={busy || !email} onClick={async () => { lock(true); try { const r = await post("resend-verification", { email }); notify(r.ok ? "If verification is needed, a new email has been requested. Check your inbox and spam folder." : "Unable to resend verification email."); } catch { warn("Connection failed. Please retry."); } finally { lock(false); } }}>Resend verification email</button>}
      {mode !== "login" && <button type="button" disabled={busy} onClick={() => navigate("login")}>Back to sign in</button>}
      <footer>Portfolio demo · Use fictional business data only.</footer>
    </form>
  </main>;
}
