import { useState } from "react";
import { Layers } from "lucide-react";
import { post } from "../../services/api.ts";
export function AuthForm({ set }: { set: (name: string) => void }) {
  const [register, toggle] = useState(false),
    [error, warn] = useState(""),
    [busy, lock] = useState(false);
  return (
    <main className="auth">
      <article>
        <strong>
          <Layers /> LoomSlot
        </strong>
        <label>MILL OPERATIONS</label>
      </article>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          lock(true);
          try {
            const r = await post(
              register ? "register" : "login",
              Object.fromEntries(new FormData(e.currentTarget)),
            );
            if (r.ok) set((await r.json()).factory);
            else
              warn(
                r.status === 409
                  ? "Email already registered."
                  : r.status === 429
                    ? "Try again in one minute."
                    : "Check your details and try again.",
              );
          } catch {
            warn("Connection failed.");
          } finally {
            lock(false);
          }
        }}
      >
        <h2>{register ? "Create your mill" : "Welcome back"}</h2>
        <p>
          {register
            ? "Set up your factory owner account."
            : "Sign in to plan your production shifts."}
        </p>
        {register && (
          <label>
            FACTORY NAME
            <input required name="factory" minLength={2} maxLength={50} />
          </label>
        )}
        <label>
          EMAIL
          <input type="email" name="email" required />
        </label>
        <label>
          PASSWORD
          <input
            type="password"
            name="password"
            placeholder="At least 10 characters"
            minLength={10}
            maxLength={128}
            required
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button disabled={busy}>
          {register ? "Create account" : "Sign in"}
        </button>
        <button
          type="button"
          onClick={() => {
            toggle(!register);
            warn("");
          }}
        >
          {register ? "Back to sign in" : "Register a factory"}
        </button>
        <footer>Portfolio demo · Use fictional business data only.</footer>
      </form>
    </main>
  );
}
