import { Desk, sections } from "./desk.tsx";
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
import { day, shifts, validJob } from "./model.mjs";
import {
  PanelLeft,
  LayoutDashboard,
  CalendarDays,
  RefreshCw,
} from "lucide-react";
import { Operations, type Mill, type Booking } from "./operations.tsx";
import { Factory, Users, ChartColumn } from "lucide-react";
function App({ factory }: { factory: string }) {
  const [mill, update] = useState<Mill | null>(null),
    [page, open] = useState("");
  const machines = mill?.looms.map((x) => x.name) ?? [];
  const ready = (i: number) => mill?.looms[i]?.status === "Ready";
  const writable = mill?.role !== "Worker";
  async function change(path: string, body: object) {
    if (busy) return false;
    lock(true);
    try {
      const r = await post(path, body);
      if (r.status === 401) location.reload();
      if (!r.ok) {
        say(
          r.status === 409
            ? "Already in use."
            : r.status === 403
              ? "Permission denied."
              : "Check your entries. Loom names must be unique and at least one loom must be ready.",
        );
        return false;
      }
      await refresh();
      say("Saved");
      return true;
    } catch {
      say("Unable to save. Refresh and try again.");
      return false;
    } finally {
      lock(false);
    }
  }
  const [overview, show] = useState(true),
    [compact, collapse] = useState(false);
  const [loaded, mark] = useState("");
  const [offset, move] = useState(0),
    [rows, set] = useState<Booking[]>([]),
    [slot, pick] = useState<number | null>(null),
    [msg, say] = useState(""),
    [busy, lock] = useState(false);
  const date = day(offset);
  async function refresh() {
    lock(true);
    say("");
    try {
      {
        const info = await fetch("/api/workspace");
        if (info.status === 401) location.reload();
        if (!info.ok) throw Error();
        update(await info.json());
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
  const capacity = machines.filter((_, i) => ready(i)).length;
  const booked = rows.filter((r) => ready(Math.floor(r.slot / 3)));
  const pct = Math.round((booked.length * 100) / (capacity * 3)) || 0;
  const csv = [
    "Machine,Shift IST,Order,Metres",
    ...machines.flatMap((m, i) =>
      shifts.map((s, j) =>
        [
          m,
          s,
          "'" +
            (rows.find((x) => x.slot === i * 3 + j)?.job ||
              (ready(i) ? "Available" : "Offline")),
          rows.find((x) => x.slot === i * 3 + j)?.metres ?? "",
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
            aria-pressed={!page && overview}
            onClick={() => {
              open("");
              show(true);
              say("");
            }}
          >
            <LayoutDashboard size={19} />
            <span>Overview</span>
          </button>
          <button
            aria-label="Shift planner"
            aria-pressed={!page && !overview}
            onClick={() => {
              open("");
              show(false);
              say("");
            }}
          >
            <CalendarDays size={19} />
            <span>Shift planner</span>
          </button>
          {[
            "Production",
            ...(["Owner", "Manager"].includes(mill?.role || "")
              ? ["Factory"]
              : []),
            ...(mill?.role === "Owner" ? ["Team"] : []),
          ].map((name, i) => {
            const Icon = [ChartColumn, Factory, Users][i];
            return (
              <button
                key={name}
                aria-label={name}
                aria-pressed={page === name}
                onClick={() => {
                  open(name);
                  move(0);
                  say("");
                }}
              >
                <Icon size={19} />
                <span>{name}</span>
              </button>
            );
          })}
          {mill?.role === "Owner" &&
            Object.entries(sections).map(([name, Icon]) => (
              <button
                key={name}
                aria-label={name}
                aria-pressed={name === page}
                onClick={() => {
                  open(name);
                  say("");
                }}
              >
                <Icon size={19} />
                <span>{name}</span>
              </button>
            ))}
        </aside>
        <div className="content">
          <header>
            <strong>
              <Layers /> LoomSlot
            </strong>
            <span>
              {mill?.factory || factory} · {mill?.role}
            </span>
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
                <label>
                  {page in sections
                    ? "BUSINESS / OWNER"
                    : "PRODUCTION / WEAVING"}
                </label>
                <h1>
                  {page || (overview ? "Mill overview" : "Shift planner")}
                </h1>
              </div>
              {!(page in sections) && loaded === date && (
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
            {page in sections && mill?.role === "Owner" ? (
              <Desk key={page} page={page} mill={mill} />
            ) : (
              <>
                {loaded === date && (
                  <article>
                    <div>
                      <label>CAPACITY BOOKED</label>
                      <h2>{pct}%</h2>
                      <progress max={capacity * 3} value={booked.length} />
                    </div>
                    <div>
                      <label>BOOKED</label>
                      <h2>
                        {booked.length} <em>/ {capacity * 3}</em>
                      </h2>
                    </div>
                    <div>
                      <label>OPEN SHIFTS</label>
                      <h2>{capacity * 3 - booked.length}</h2>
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
                      disabled={!!page || offset === 30 || busy}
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
                ) : page && mill ? (
                  <Operations
                    page={page}
                    mill={mill}
                    rows={rows}
                    date={date}
                    save={change}
                  />
                ) : overview ? (
                  <>
                    <div className="summary">
                      <div>
                        <h3>Shift coverage</h3>
                        {shifts.map((shift, i) => {
                          const count = booked.filter(
                            (r) => r.slot % 3 === i,
                          ).length;
                          return (
                            <div key={shift}>
                              <section>
                                <b>{["Morning", "Afternoon", "Night"][i]}</b>
                                <span>{shift} IST</span>
                                <b>
                                  {count}/{capacity}
                                </b>
                              </section>
                              <progress max={capacity} value={count} />
                            </div>
                          );
                        })}
                        <button
                          onClick={() => {
                            open("");
                            show(false);
                            say("");
                          }}
                        >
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
                                {!ready(i)
                                  ? mill?.looms[i].status
                                  : count === 3
                                    ? "Fully booked"
                                    : 3 - count + " open"}
                              </small>
                            </section>
                          );
                        })}
                      </div>
                    </div>
                    {mill?.role === "Owner" && (
                      <div className="shortcuts">
                        {Object.entries(sections).map(([name, Icon]) => (
                          <button
                            key={name}
                            aria-label={"Open " + name}
                            onClick={() => {
                              open(name);
                              say("");
                            }}
                          >
                            <Icon size={19} />
                            {name}
                          </button>
                        ))}
                      </div>
                    )}
                  </>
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
                                disabled={busy || !ready(i) || !writable}
                                key={j}
                                aria-label={m + " " + s}
                                onClick={() => {
                                  say("");
                                  pick(n);
                                }}
                              >
                                {!ready(i) ? (
                                  "Offline"
                                ) : !writable ? (
                                  "Open"
                                ) : (
                                  <>
                                    <Plus size={16} />
                                    Book
                                  </>
                                )}
                              </button>
                            );
                          })}
                        </React.Fragment>
                      ))}
                    </div>
                    <footer>
                      Refresh for latest bookings · Select an open shift to
                      reserve it.
                    </footer>
                  </>
                )}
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
            <footer>Portfolio demo · Use fictional business data only.</footer>
          </form>
        </main>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<Portal />);
