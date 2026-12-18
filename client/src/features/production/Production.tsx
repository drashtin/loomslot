import { submission } from "../../components/forms/submission.ts";
import type { OperationProps } from "../../layouts/Operations.tsx";
export function Production({
  mill: { role, looms },
  save,
  date,
  rows,
}: OperationProps) {
  const form = submission(save);
  const total = rows.reduce((sum, r) => sum + (r.metres ?? 0), 0);
  return (
    <div className="ops">
      <h3>
        {total.toLocaleString("en-IN")} m woven ·{" "}
        {rows.filter((r) => r.metres != null).length} of {rows.length} shifts
        reported
      </h3>
      {["Morning", "Afternoon", "Night"].map((label, i) => {
        const value = rows
          .filter((x) => x.slot % 3 === i)
          .reduce((sum, x) => sum + (x.metres ?? 0), 0);
        return (
          <div key={label}>
            <section>
              <b>{label}</b>
              <span>{value.toLocaleString("en-IN")} m</span>
            </section>
            <progress
              aria-label={label}
              max={total || 1}
              value={Math.min(value, total)}
            />
          </div>
        );
      })}
      <p>
        Enter the total metres woven per booked shift for {date} IST. Saving
        replaces the previous total.
      </p>
      {!rows.length && (
        <p>Book a shift in the planner to start recording production.</p>
      )}
      {rows.map((r) => (
        <form
          key={date + r.slot + "-" + r.metres}
          onSubmit={form("output", (d) => ({
            date,
            slot: r.slot,
            metres: Number(d.get("metres")),
          }))}
        >
          <b>
            {looms[Math.floor(r.slot / 3)]?.name} ·{" "}
            {["Morning", "Afternoon", "Night"][r.slot % 3]} · {r.job}
          </b>
          {role === "Worker" ? (
            <span>
              {r.metres ?? "Pending"} {r.metres != null && "m"}
            </span>
          ) : (
            <>
              <input
                name="metres"
                type="number"
                min="0"
                max="1000000"
                step="0.01"
                required
                placeholder="Metres"
                defaultValue={r.metres}
              />
              <button>Save output</button>
            </>
          )}
        </form>
      ))}
    </div>
  );
}
