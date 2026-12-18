import React from "react";
type Loom = { name: string; status: string };
export type Mill = {
  factory: string;
  role: string;
  looms: Loom[];
  team: { email: string; name: string; role: string }[];
};
export type Booking = {
  slot: number;
  date: string;
  job: string;
  metres?: number;
};
export function Operations({
  page,
  mill,
  rows,
  date,
  save,
}: {
  page: string;
  mill: Mill;
  rows: Booking[];
  date: string;
  save: (path: string, body: object) => Promise<boolean>;
}) {
  const { looms, team, factory, role } = mill;
  const roles = ["Manager", "Supervisor", "Worker"].map((x) => (
    <option key={x}>{x}</option>
  ));
  function form(
    path: string,
    build: (data: FormData) => object,
    reset = false,
  ) {
    return async (e: React.SyntheticEvent<HTMLFormElement>) => {
      e.preventDefault();
      const target = e.currentTarget;
      if ((await save(path, build(new FormData(target)))) && reset)
        target.reset();
    };
  }
  if (page === "Team")
    return (
      <div className="ops">
        <h3>Add employee</h3>
        <form onSubmit={form("team", (d) => Object.fromEntries(d), true)}>
          <input name="name" placeholder="Full name" required minLength={2} />
          <input type="email" name="email" placeholder="Work email" required />
          <input
            name="password"
            type="password"
            placeholder="Password (10+ characters)"
            minLength={10}
            required
            autoComplete="new-password"
          />
          <select name="role" defaultValue="Worker">
            {roles}
          </select>
          <button>Add employee</button>
        </form>
        <p>
          Managers manage looms. Managers and supervisors can book shifts and
          record output. Workers can view schedules and reports.
        </p>
        {team.map((m) => (
          <div key={m.email}>
            <h4>{m.email}</h4>
            <form
              onSubmit={form("member", (d) => ({
                ...m,
                ...Object.fromEntries(d),
              }))}
            >
              <input name="name" defaultValue={m.name} required minLength={2} />
              <select name="role" defaultValue={m.role}>
                {roles}
              </select>
              <button>Save</button>
              <button
                type="button"
                onClick={() => {
                  if (confirm("Remove access for " + m.email + "?"))
                    save("member", { ...m, remove: true });
                }}
              >
                Remove
              </button>
            </form>
          </div>
        ))}
      </div>
    );
  if (page === "Factory")
    return (
      <div className="ops">
        {role === "Owner" && (
          <form
            onSubmit={form("settings", (d) => ({
              factory: d.get("factory"),
              looms,
            }))}
          >
            <label>
              FACTORY NAME
              <input
                name="factory"
                required
                minLength={2}
                defaultValue={factory}
              />
            </label>
            <button>Rename factory</button>
          </form>
        )}
        <h3>Machine register</h3>
        <form
          onSubmit={form(
            "settings",
            (d) => ({
              factory,
              looms: [...looms, { name: d.get("name"), status: "Ready" }],
            }),
            true,
          )}
        >
          <input
            required
            name="name"
            placeholder="Unique loom name"
            maxLength={30}
          />
          <button>Add loom</button>
        </form>
        <p>
          Maintenance and archived looms keep their reservations and block new
          bookings. Keep at least one loom ready.
        </p>
        {looms.map((m, i) => (
          <form
            key={i + m.name + m.status}
            onSubmit={form("settings", (d) => ({
              factory,
              looms: looms.map((x, j) => (i === j ? Object.fromEntries(d) : x)),
            }))}
          >
            <b>LM-{i + 1}</b>
            <input name="name" required maxLength={30} defaultValue={m.name} />
            <select name="status" defaultValue={m.status}>
              <option>Ready</option>
              <option>Maintenance</option>
              <option>Archived</option>
            </select>
            <button>Save</button>
          </form>
        ))}
      </div>
    );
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
