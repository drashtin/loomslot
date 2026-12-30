import { Link, useLocation } from "react-router-dom";
import { allowed, pages } from "../routes/paths.ts";
import { Header } from "../components/common/Header.tsx";
import { Download, ChevronLeft, ChevronRight, RefreshCw } from "lucide-react";
import { useMill } from "../hooks/useMill.ts";
import { scheduleCSV } from "../utils/csv.ts";

import { Sidebar } from "./Sidebar.tsx";
import { Overview } from "../features/dashboard/Overview.tsx";
import { ShiftPlanner } from "../features/machines/ShiftPlanner.tsx";
import { BookingDialog } from "../components/forms/BookingDialog.tsx";
import { sections } from "../routes/sections.ts";
import { Desk } from "./Desk.tsx";
import { Operations } from "./Operations.tsx";
export function Workspace({ factory }: { factory: string }) {
  const state = useMill();
  const location = useLocation();
  const {
    mill,
    page,
    overview,
    compact,
    loaded,
    date,
    machines,
    ready,
    rows,
    offset,
    move,
    busy,
    refresh,
    msg,
    slot,
    change,
  } = state;
  const csv = scheduleCSV(state);
  const capacity = machines.filter((_, i) => ready(i)).length;
  const booked = rows.filter((r) => ready(Math.floor(r.slot / 3)));
  const pct = Math.round((booked.length * 100) / (capacity * 3)) || 0;
  const route = pages.find((p) => p.path === location.pathname);
  if (!route || (mill && !allowed(location.pathname, mill.role)))
    return (
      <main className="auth">
        <h1>{route ? "Access denied" : "Page not found"}</h1>
        <p>
          {route
            ? "Your role cannot access this page."
            : "This page does not exist."}
        </p>
        <Link to="/dashboard">Back to dashboard</Link>
      </main>
    );
  if (!mill)
    return (
      <main className="auth">
        <p role="status">{msg || "Loading workspace…"}</p>
        <button onClick={refresh}>Retry</button>
      </main>
    );
  return (
    <>
      <div className={compact ? "workspace compact" : "workspace"}>
        <Sidebar {...state} />{" "}
        <div className="content">
          <Header mill={mill} factory={factory} />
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
                  <Overview {...state} />
                ) : (
                  <ShiftPlanner {...state} />
                )}
              </>
            )}
          </main>
        </div>
      </div>
      <BookingDialog {...state} />{" "}
    </>
  );
}
