import React from "react";
import { Sunrise, Sun, Moon, Plus } from "lucide-react";
import { shifts } from "../../../../shared/model.mjs";
import type { MillState } from "../../hooks/useMill.ts";
export function ShiftPlanner({
  machines,
  rows,
  busy,
  ready,
  writable,
  say,
  pick,
}: MillState) {
  return (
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
                <div key={j} className={"order c" + (job.charCodeAt(0) % 3)}>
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
        Refresh for latest bookings · Select an open shift to reserve it.
      </footer>
    </>
  );
}
