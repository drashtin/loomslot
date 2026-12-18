import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  Layers,
  ChevronLeft,
  ChevronRight,
  Sunrise,
  Sun,
  Moon,
  Plus,
  Download,
} from "lucide-react";
import { day, machines, shifts, validJob } from "./model.mjs";
import {
  PanelLeft,
  LayoutDashboard,
  CalendarDays,
  RefreshCw,
} from "lucide-react";
function App({ factory }: { factory: string }) {
  const [overview, show] = useState(true),
    [compact, collapse] = useState(false);
  const [loaded, mark] = useState("");
  const [offset, move] = useState(0),
    [rows, set] = useState<{ slot: number; date: string; job: string }[]>([]),
    [slot, pick] = useState<number | null>(null),
    [msg, say] = useState(""),
    [busy, lock] = useState(false);
  const date = day(offset);
  async function refresh() {
    lock(true);
    say("");
    try {
      {
        const r = await fetch("/api/" + date);
        if (!r.ok) throw Error();
        set(await r.json());
        mark(date);
      }
    } catch {
      mark("");
      say("Could not load schedule. Please refresh.");
    } finally {
      lock(false);
    }
  }
  useEffect(() => {
    set([]);
    refresh();
  }, [date]);
  async function save(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    if (slot === null) return;
    const row = { slot, date, job: e.currentTarget.job.value.trim() };
    if (!validJob(row)) {
      say("Use 2–32 letters, numbers, spaces, dots, underscores or hyphens.");
      return;
    }
    lock(true);
    try {
      {
        const r = await fetch("/api", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(row),
        });
        if (r.status === 409) {
          pick(null);
          await refresh();
          say("Someone just booked that shift. Choose another.");
          return;
        }
        if (!r.ok) throw Error();
        set([...rows, row]);
      }
      pick(null);
    } catch {
      say("Booking could not be confirmed. Refresh to check.");
    } finally {
      lock(false);
    }
  }
  const pct = Math.round((rows.length / 18) * 100);
  const csv = [
    "Machine,Shift IST,Order",
    ...machines.flatMap((m, i) =>
      shifts.map((s, j) =>
        [
          m,
          s,
          "'" + (rows.find((x) => x.slot === i * 3 + j)?.job || "Available"),
        ].join(","),
      ),
    ),
  ].join("\n");
  return (
    <>
      <div className={compact ? "workspace compact" : "workspace"}>
        <aside>
          <button
            aria-label="Toggle sidebar"
            aria-expanded={!compact}
            onClick={() => collapse(!compact)}
          >
            <PanelLeft size={19} />
            <span>Workspace</span>
          </button>
          <button
            aria-label="Overview"
            aria-pressed={overview}
            onClick={() => show(true)}
          >
            <LayoutDashboard size={19} />
            <span>Overview</span>
          </button>
          <button
            aria-label="Shift planner"
            aria-pressed={!overview}
            onClick={() => show(false)}
          >
            <CalendarDays size={19} />
            <span>Shift planner</span>
          </button>
        </aside>
        <div className="content">
          <header>
            <strong>
              <Layers /> LoomSlot
            </strong>
            <span>{factory}</span>
            <button
              onClick={async () => {
                await post("logout", {});
                location.reload();
              }}
            >
              Sign out
            </button>
          </header>
          <main>
            <section>
              <div>
                <label>PRODUCTION / WEAVING</label>
                <h1>{overview ? "Mill overview" : "Shift planner"}</h1>
              </div>
              {loaded === date && (
                <a
                  download={date + ".csv"}
                  href={
                    "data:text/csv;charset=utf-8," + encodeURIComponent(csv)
                  }
                >
                  <Download size={16} /> Export CSV
                </a>
              )}
            </section>
            {loaded === date && (
              <article>
                <div>
                  <label>CAPACITY BOOKED</label>
                  <h2>{pct}%</h2>
                  <progress max="18" value={rows.length} />
                </div>
                <div>
                  <label>BOOKED</label>
                  <h2>
                    {rows.length} <em>/ 18</em>
                  </h2>
                </div>
                <div>
                  <label>OPEN SHIFTS</label>
                  <h2>{18 - rows.length}</h2>
                </div>
              </article>
            )}
            <section>
              <div className="nav">
                <button
                  aria-label="Previous day"
                  disabled={!offset || busy}
                  onClick={() => move(offset - 1)}
                >
                  <ChevronLeft />
                </button>
                <b>
                  {new Date(date + "T00:00Z").toLocaleDateString("en-GB", {
                    timeZone: "UTC",
                    weekday: "short",
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </b>
                <button
                  aria-label="Next day"
                  disabled={offset === 30 || busy}
                  onClick={() => move(offset + 1)}
                >
                  <ChevronRight />
                </button>
              </div>
              <button
                disabled={busy}
                aria-label="Refresh schedule"
                onClick={refresh}
              >
                <RefreshCw size={15} /> IST
              </button>
            </section>
            {slot === null && msg && <p role="alert">{msg}</p>}
            {loaded !== date ? (
              busy && <p>Loading shifts…</p>
            ) : overview ? (
              <div className="summary">
                <div>
                  <h3>Shift coverage</h3>
                  {shifts.map((shift, i) => {
                    const count = rows.filter((r) => r.slot % 3 === i).length;
                    return (
                      <div key={shift}>
                        <section>
                          <b>{["Morning", "Afternoon", "Night"][i]}</b>
                          <span>{shift} IST</span>
                          <b>{count}/6</b>
                        </section>
                        <progress max={6} value={count} />
                      </div>
                    );
                  })}
                  <button onClick={() => show(false)}>
                    Plan shifts <ChevronRight size={16} />
                  </button>
                </div>
                <div>
                  <h3>Loom availability</h3>
                  {machines.map((m, i) => {
                    const count = rows.filter(
                      (r) => Math.floor(r.slot / 3) === i,
                    ).length;
                    return (
                      <section key={m}>
                        <span>LM-0{i + 1}</span>
                        <b>{m}</b>
                        <small>
                          {count === 3 ? "Fully booked" : 3 - count + " open"}
                        </small>
                      </section>
                    );
                  })}
                </div>
              </div>
            ) : (
              <>
                <div className="grid">
                  <label>LOOM</label>
                  {[Sunrise, Sun, Moon].map((Icon, i) => (
                    <label key={i}>
                      <Icon size={16} />
                      {shifts[i]}
                    </label>
                  ))}
                  {machines.map((m, i) => (
                    <React.Fragment key={m}>
                      <b>
                        <small>LM-0{i + 1}</small>
                        {m}
                      </b>
                      {shifts.map((s, j) => {
                        const n = i * 3 + j,
                          job = rows.find((x) => x.slot === n)?.job;
                        return job ? (
                          <div
                            key={j}
                            className={"order c" + (job.charCodeAt(0) % 3)}
                          >
                            {job}
                          </div>
                        ) : (
                          <button
                            disabled={busy}
                            key={j}
                            aria-label={m + " " + s}
                            onClick={() => {
                              say("");
                              pick(n);
                            }}
                          >
                            <Plus size={16} />
                            Book
                          </button>
                        );
                      })}
                    </React.Fragment>
                  ))}
                </div>
                <footer>
                  Refresh for latest bookings · Select an open shift to reserve
                  it.
                </footer>
              </>
            )}
          </main>
        </div>
      </div>
      {slot !== null && (
        <dialog
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onCancel={(e) => {
            e.preventDefault();
            if (!busy) pick(null);
          }}
        >
          <form onSubmit={save}>
            <h2>Book {machines[Math.floor(slot / 3)]}</h2>
            <p>
              {date} · {shifts[slot % 3]} IST
            </p>
            <label>
              ORDER NAME
              <input
                name="job"
                required
                maxLength={32}
                placeholder="e.g. Coral silk"
                autoFocus
              />
            </label>
            {msg && <p role="alert">{msg}</p>}
            <section>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  pick(null);
                  say("");
                }}
              >
                Cancel
              </button>
              <button disabled={busy}>Confirm booking</button>
            </section>
          </form>
        </dialog>
      )}
    </>
  );
}
function post(path: string, body: object) {
  return fetch("/api/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
function Portal() {
  const [factory, set] = useState<string | null>(null),
    [register, toggle] = useState(false),
    [error, warn] = useState(""),
    [busy, lock] = useState(false);
  useEffect(() => {
    fetch("/api/me")
      .then(async (r) => set(r.ok ? (await r.json()).factory : ""))
      .catch(() => set(""));
    document.body.classList.toggle("night", localStorage.theme === "night");
  }, []);
  return (
    <>
      <button
        className="theme"
        aria-label="Switch theme"
        onClick={() =>
          (localStorage.theme = document.body.classList.toggle("night")
            ? "night"
            : "light")
        }
      >
        <Moon size={17} />
      </button>
      {factory === null ? null : factory ? (
        <App factory={factory} />
      ) : (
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
          </form>
        </main>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<Portal />);
